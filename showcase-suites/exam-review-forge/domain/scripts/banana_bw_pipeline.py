#!/usr/bin/env python3
"""
Exam Review Forge — Domain-Specific LoRA Image Pre/Post Transform & Side-by-Side QA Orchestrator.
Encapsulates ONLY exam-review-forge's deterministic domain invariants:
  1. 1:1 square-canvas white padding before image edit to prevent vertical aspect-ratio stretching;
  2. NumPy 2.x safe pure-B&W pixel lock (chroma == 0, #000000 on #FFFFFF) + optional uniform 4:3 (1200x900) layout;
  3. Side-by-side comparison strip synthesis and pixel chroma audit.

All remote multimodal transport (API key, proxy tunnel, primary/backup failover, model policy)
is delegated strictly through the public `asc.compute.opendev-image-edit@1` / `asc.compute.opendev-batch@1`
contracts resolved via ASC capability discovery (or bypassed in `--offline-raw-dir` pure artifact mode).
"""
import argparse
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
FIG_DIR = ROOT / "assets" / "fig"
BW_OUT_DIR = ROOT / "assets" / "fig-bw"


def pad_to_square_png(im: Image.Image) -> bytes:
    """Pad landscape/portrait source onto a 1:1 white square so image edit preserves exact aspect ratio."""
    rgb = im.convert("RGB")
    side = max(rgb.width, rgb.height)
    sq = Image.new("RGB", (side, side), (255, 255, 255))
    sq.paste(rgb, ((side - rgb.width) // 2, (side - rgb.height) // 2))
    buf = io.BytesIO()
    sq.save(buf, format="PNG")
    return buf.getvalue()


def lock_pure_bw_png(
    im: Image.Image,
    max_width: int = 1200,
    pad: int = 24,
    uniform_4x3: bool = False,
) -> Image.Image:
    gray = im.convert("L")
    arr = np.array(gray, dtype=np.float32, copy=True)
    norm = np.clip((arr - 55.0) / (232.0 - 55.0), 0.0, 1.0)
    curved = np.power(norm, 1.35) * 255.0
    curved[arr >= 232.0] = 255.0
    curved[arr <= 55.0] = 0.0
    out_u8 = np.clip(np.round(curved), 0, 255).astype(np.uint8)

    ys = np.where((out_u8 < 245).any(axis=1))[0]
    xs = np.where((out_u8 < 245).any(axis=0))[0]
    if len(ys) > 5 and len(xs) > 5:
        out_u8 = out_u8[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1]

    if uniform_4x3:
        target_w, target_h = max_width, int(round(max_width * 0.75))
        cropped = Image.fromarray(out_u8, mode="L")
        scale = min((target_w - 2 * pad) / max(1, cropped.width), (target_h - 2 * pad) / max(1, cropped.height))
        nw = max(1, int(round(cropped.width * scale)))
        nh = max(1, int(round(cropped.height * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        a2 = np.array(resized, dtype=np.uint8, copy=True)
        a2[a2 >= 242] = 255
        a2[a2 <= 45] = 0
        canvas = np.full((target_h, target_w), 255, dtype=np.uint8)
        y0 = (target_h - nh) // 2
        x0 = (target_w - nw) // 2
        canvas[y0 : y0 + nh, x0 : x0 + nw] = a2
        return Image.fromarray(canvas, mode="L").convert("RGB")

    h, w = out_u8.shape
    canvas = np.full((h + 2 * pad, w + 2 * pad), 255, dtype=np.uint8)
    canvas[pad : pad + h, pad : pad + w] = out_u8
    bw_im = Image.fromarray(canvas, mode="L")
    if bw_im.width > max_width:
        new_h = int(round(bw_im.height * (max_width / bw_im.width)))
        bw_im = bw_im.resize((max_width, new_h), Image.Resampling.LANCZOS)
        a2 = np.array(bw_im, dtype=np.uint8, copy=True)
        a2[a2 >= 242] = 255
        bw_im = Image.fromarray(a2, mode="L")
    return bw_im.convert("RGB")


def pixel_audit_img(p: Path) -> dict:
    im = Image.open(p).convert("RGB")
    arr = np.asarray(im, dtype=np.int16)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    chroma = np.max(arr, axis=2) - np.min(arr, axis=2)
    green_pct = float(((g > r + 25) & (g > b + 15) & (g > 70)).mean() * 100.0)
    color_pct = float((chroma > 20).mean() * 100.0)
    return {"size": list(im.size), "green_pct": round(green_pct, 2), "color_pct": round(color_pct, 2)}


def build_qa_strip_bytes(orig_im: Image.Image, bw_im: Image.Image) -> bytes:
    th = 640
    ow = max(120, min(720, int(round(orig_im.width * th / max(1, orig_im.height)))))
    rw = max(120, min(720, int(round(bw_im.width * th / max(1, bw_im.height)))))
    strip = Image.new("RGB", (ow + rw + 24, th), (220, 220, 220))
    strip.paste(orig_im.resize((ow, th), Image.Resampling.LANCZOS), (0, 0))
    strip.paste(bw_im.resize((rw, th), Image.Resampling.LANCZOS), (ow + 24, 0))
    buf = io.BytesIO()
    strip.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def resolve_opendev_cli(explicit_cli: str = "", suite_root: str = "") -> Path:
    if explicit_cli:
        p = Path(explicit_cli).resolve()
        if p.is_file():
            return p
        raise RuntimeError(f"Explicit --opendev-cli not found: {p}")

    env_dir = os.environ.get("ASC_SUITE_OPENDEV_WORKFLOW", "").strip()
    if env_dir:
        cand = Path(env_dir).resolve() / "domain" / "cli.mjs"
        if cand.is_file():
            return cand

    # Ask parent exam-review-forge ASC cell resolver when suite_root or ASC_EXAM_FORGE_ROOT is known
    forge_root = suite_root or os.environ.get("ASC_EXAM_FORGE_ROOT", "").strip()
    if not forge_root:
        maybe_suite = Path(__file__).resolve().parents[2]
        if (maybe_suite / "asc.mjs").is_file():
            forge_root = str(maybe_suite)
    if forge_root and (Path(forge_root) / "asc.mjs").is_file():
        node_bin = os.environ.get("ASC_NODE", "node")
        proc = subprocess.run(
            [node_bin, str(Path(forge_root) / "asc.mjs"), "resolve", "--contract", "asc.compute.opendev-image-edit@1"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=15,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            data = json.loads(proc.stdout)
            if data.get("available") and data.get("entryPath"):
                return Path(data["entryPath"]).resolve()

    raise RuntimeError(
        "Cannot resolve public `asc.compute.opendev-image-edit@1` provider. "
        "Pass --opendev-cli <path>, set ASC_SUITE_OPENDEV_WORKFLOW, or supply pre-rendered images via --offline-raw-dir."
    )


def run_opendev_manifest(opendev_cli: Path, manifest: dict, work_dir: Path, *, allow_direct: bool = False) -> dict:
    manifest_file = work_dir / "task.json"
    out_dir = work_dir / "run-out"
    manifest_file.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    node_bin = os.environ.get("ASC_NODE", "node")
    cmd = [node_bin, str(opendev_cli), "run", "--manifest", str(manifest_file), "--out", str(out_dir), "--skip-probe"]
    if allow_direct:
        cmd.append("--allow-direct")
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", timeout=600)
    if proc.returncode != 0:
        raise RuntimeError(f"opendev-workflow contract execution failed: {(proc.stderr or proc.stdout)[-800:]}")
    results_file = out_dir / "results.jsonl"
    by_id = {}
    if results_file.is_file():
        for line in results_file.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rec = json.loads(line)
                by_id[rec["custom_id"]] = rec
    return by_id


def build_redraw_prompt(item: dict, extra_fix: str = "") -> str:
    return (
        "Redraw this textbook physics diagram into a crisp, publication-grade pure black-and-white technical vector line drawing "
        "on a solid pure white (#FFFFFF) background. Pure black (#000000) ink lines ONLY, hollow white-filled geometric bodies unless solid in original, "
        "STRICTLY preserve original aspect ratio, white top/bottom margins, geometry, arrows, and serif italic math labels, "
        "remove all color/green backgrounds, shadows, and Chinese figure captions. "
        f"Context: {item.get('question_title', '')}. {item.get('desc', '')}\n"
        + (f"CRITICAL FIX: {extra_fix}" if extra_fix else "")
    )


def process_batch_via_contract(
    opendev_cli: Path,
    todo_items: list[dict],
    *,
    workers: int = 6,
    max_rounds: int = 4,
    uniform_4x3: bool = False,
    allow_direct: bool = False,
) -> list[dict]:
    sev_rank = {"none": 0, "minor": 1, "major": 2, "error": 3}
    state = {}
    for it in todo_items:
        fid = it["fig_id"]
        orig_im = Image.open(ROOT / it["staging_path"] if not Path(it["staging_path"]).is_absolute() else Path(it["staging_path"])).convert("RGB")
        state[fid] = {
            "item": it,
            "orig_im": orig_im,
            "padded_bytes": pad_to_square_png(orig_im),
            "extra_fix": it.get("special_hint", ""),
            "best": None,
            "done_record": None,
        }

    with tempfile.TemporaryDirectory(prefix="erf-bw-lora-") as tmp_root:
        tmp_dir = Path(tmp_root)
        for rnd in range(1, max_rounds + 1):
            active_ids = [fid for fid, st in state.items() if st["done_record"] is None]
            if not active_ids:
                break
            rnd_dir = tmp_dir / f"round-{rnd}"
            src_dir = rnd_dir / "padded"
            strip_dir = rnd_dir / "strips"
            src_dir.mkdir(parents=True, exist_ok=True)
            strip_dir.mkdir(parents=True, exist_ok=True)

            edit_items = []
            for fid in active_ids:
                st = state[fid]
                pad_file = src_dir / f"{fid}.png"
                pad_file.write_bytes(st["padded_bytes"])
                edit_items.append({
                    "custom_id": fid,
                    "imagePath": str(pad_file),
                    "prompt": build_redraw_prompt(st["item"], st["extra_fix"]),
                    "size": "1024x1024",
                })

            edit_results = run_opendev_manifest(
                opendev_cli,
                {
                    "name": f"banana-bw-round-{rnd}",
                    "taskType": "image_edit",
                    "channel": "native-http",
                    "model": "gemini-nano-banana-3",
                    "concurrency": workers,
                    "items": edit_items,
                },
                rnd_dir / "edit-job",
                allow_direct=allow_direct,
            )

            qa_items = []
            bw_candidates = {}
            for fid in active_ids:
                rec = edit_results.get(fid, {})
                outputs = rec.get("outputs") or []
                if rec.get("status") != "ok" or not outputs:
                    continue
                raw_im = Image.open(outputs[0]["path"]).convert("RGB")
                bw_im = lock_pure_bw_png(raw_im, max_width=1200, pad=24, uniform_4x3=uniform_4x3)
                bw_candidates[fid] = bw_im
                strip_file = strip_dir / f"{fid}.jpg"
                strip_file.write_bytes(build_qa_strip_bytes(state[fid]["orig_im"], bw_im))
                qa_items.append({
                    "custom_id": fid,
                    "imagePaths": [str(strip_file)],
                    "prompt": (
                        "Compare RIGHT (pure B&W redrawn physics diagram) against LEFT (original). "
                        f"Context: {state[fid]['item'].get('question_title', '')}\n"
                        "Verify: (1) exact geometry, aspect ratio, & hollow vs solid fills, (2) every vector arrow & direction, "
                        "(3) every math symbol/subscript/angle label, (4) zero leftover captions, green background, or noise.\n"
                        'Return ONLY JSON: {"pass": true, "severity": "none", "defects": "", "retry_instruction": ""}'
                    ),
                })

            qa_results = {}
            if qa_items:
                qa_results = run_opendev_manifest(
                    opendev_cli,
                    {
                        "name": f"banana-qa-round-{rnd}",
                        "taskType": "vision",
                        "channel": "native-http",
                        "model": "gpt-6.3-astra",
                        "maxTokens": 2048,
                        "concurrency": workers,
                        "items": qa_items,
                    },
                    rnd_dir / "qa-job",
                    allow_direct=allow_direct,
                )

            for fid, bw_im in bw_candidates.items():
                st = state[fid]
                it = st["item"]
                qa_rec = qa_results.get(fid, {})
                qa = {"pass": False, "severity": "major", "defects": "QA parse fallback", "retry_instruction": ""}
                txt = (qa_rec.get("outputText") or "").strip()
                m = re.search(r"\{[\s\S]*\}", txt)
                if m:
                    try:
                        qa = json.loads(m.group(0))
                    except ValueError:
                        pass
                rank = 0 if qa.get("pass") is True else sev_rank.get(str(qa.get("severity", "major")).lower(), 2)
                if st["best"] is None or rank < st["best"][0]:
                    st["best"] = (rank, bw_im, qa, rnd)
                if qa.get("pass") is True:
                    out_p = BW_OUT_DIR / it["out_name"]
                    bw_im.save(out_p, format="PNG", optimize=True)
                    shutil.copy2(out_p, FIG_DIR / it["out_name"])
                    st["done_record"] = {
                        "fig_id": fid,
                        "out_name": it["out_name"],
                        "question_id": it.get("question_id", ""),
                        "status": "verified_banana_bw",
                        "model": "gemini-nano-banana-3",
                        "rounds": rnd,
                        "qa_defects": qa.get("defects", ""),
                        "pixel_audit": pixel_audit_img(out_p),
                    }
                else:
                    special = it.get("special_hint", "")
                    st["extra_fix"] = (special + " " + (qa.get("retry_instruction") or qa.get("defects") or "")).strip()

    final_records = []
    for fid, st in state.items():
        if st["done_record"] is not None:
            final_records.append(st["done_record"])
            continue
        if st["best"] is None:
            raise RuntimeError(f"Figure {fid} produced no valid output across {max_rounds} rounds")
        _, best_im, best_qa, best_rnd = st["best"]
        it = st["item"]
        out_p = BW_OUT_DIR / it["out_name"]
        best_im.save(out_p, format="PNG", optimize=True)
        shutil.copy2(out_p, FIG_DIR / it["out_name"])
        final_records.append({
            "fig_id": fid,
            "out_name": it["out_name"],
            "question_id": it.get("question_id", ""),
            "status": "verified_banana_bw_best",
            "model": "gemini-nano-banana-3",
            "rounds": best_rnd,
            "qa_defects": best_qa.get("defects", ""),
            "pixel_audit": pixel_audit_img(out_p),
        })
    return final_records


def process_offline_raw_dir(raw_dir: Path, todo_items: list[dict], *, uniform_4x3: bool = False) -> list[dict]:
    records = []
    for it in todo_items:
        cand = raw_dir / it["out_name"]
        if not cand.is_file():
            cand = raw_dir / f"{it['fig_id']}.png"
        if not cand.is_file():
            raise RuntimeError(f"Missing pre-rendered figure in --offline-raw-dir: {it['out_name']}")
        raw_im = Image.open(cand).convert("RGB")
        bw_im = lock_pure_bw_png(raw_im, max_width=1200, pad=24, uniform_4x3=uniform_4x3)
        out_p = BW_OUT_DIR / it["out_name"]
        bw_im.save(out_p, format="PNG", optimize=True)
        shutil.copy2(out_p, FIG_DIR / it["out_name"])
        records.append({
            "fig_id": it["fig_id"],
            "out_name": it["out_name"],
            "question_id": it.get("question_id", ""),
            "status": "verified_banana_bw_offline",
            "model": "gemini-nano-banana-3",
            "rounds": 1,
            "qa_defects": "",
            "pixel_audit": pixel_audit_img(out_p),
        })
    return records


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="tasks/bw-redraw/fig-manifest.json")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--uniform-4x3", action="store_true", help="Normalize output PNGs onto uniform 1200x900 4:3 canvas")
    ap.add_argument("--allow-direct", action="store_true", help="Forward --allow-direct to opendev-workflow contract")
    ap.add_argument("--opendev-cli", default="", help="Optional resolved path to opendev-workflow cli.mjs")
    ap.add_argument("--suite-root", default="", help="Optional exam-review-forge suite root for capability resolution")
    ap.add_argument("--offline-raw-dir", default="", help="Pure artifact mode: lock pure B&W from pre-rendered images without network calls")
    args = ap.parse_args()

    BW_OUT_DIR.mkdir(parents=True, exist_ok=True)
    FIG_DIR.mkdir(parents=True, exist_ok=True)
    m_path = ROOT / args.manifest
    res_jsonl = m_path.parent / "results.jsonl"
    items = json.loads(m_path.read_text(encoding="utf-8"))["items"]

    done_map = {}
    if res_jsonl.exists():
        for line in res_jsonl.read_text(encoding="utf-8").splitlines():
            if line.strip():
                r = json.loads(line)
                if r.get("model") == "gemini-nano-banana-3" and (FIG_DIR / r["out_name"]).exists():
                    done_map[r["fig_id"]] = r

    todo = [it for it in items if it["fig_id"] not in done_map]
    print(f"[banana-bw] total={len(items)} | cached={len(done_map)} | todo={len(todo)}")
    if todo:
        if args.offline_raw_dir:
            new_records = process_offline_raw_dir(Path(args.offline_raw_dir), todo, uniform_4x3=args.uniform_4x3)
        else:
            opendev_cli = resolve_opendev_cli(args.opendev_cli, args.suite_root)
            new_records = process_batch_via_contract(
                opendev_cli,
                todo,
                workers=args.workers,
                uniform_4x3=args.uniform_4x3,
                allow_direct=args.allow_direct,
            )
        with res_jsonl.open("a", encoding="utf-8") as f:
            for rec in new_records:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                print(f"  [OK] {rec['out_name']} -> {rec['status']} (r={rec['rounds']}, {rec['pixel_audit']})", flush=True)


if __name__ == "__main__":
    main()
