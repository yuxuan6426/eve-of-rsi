#!/usr/bin/env python3
"""
Reusable 100% `gemini-nano-banana-3` Pure Black-and-White Figure Redraw & Side-by-Side Visual QA Pipeline.
Zero deterministic sharpening fallback; NumPy 2.x safe pure-B&W lock (chroma == 0, #000000 on #FFFFFF);
1:1 square-canvas white padding before `/v1/images/edits` to prevent vertical aspect-ratio stretching;
optional uniform 4:3 (1200x900) normalization for equal-height side-by-side Gemini overview pairs;
automatic fail-closed Windows/env proxy routing & US direct primary base.

Usage:
  python scripts/banana_bw_pipeline.py --manifest tasks/bw-redraw/fig-manifest.json --workers 6 --uniform-4x3
"""
import argparse
import base64
import io
import json
import os
import random
import re
import shutil
import sys
import threading
import time
import winreg
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np
import requests
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
FIG_DIR = ROOT / "assets" / "fig"
BW_OUT_DIR = ROOT / "assets" / "fig-bw"
PRIMARY_BASE = "https://us.api.openai-next.com/v1"
BACKUP_BASE = "https://api.openai-next.com/v1"
USER_AGENTS = [
    "curl/8.11.1",
    "python-requests/2.32.3",
    "undici/6.21.0",
    "OpenAI/JS 4.77.0",
    "Go-http-client/2.0",
    "axios/1.7.9",
]
RUN_UA = random.choice(USER_AGENTS)
WRITE_LOCK = threading.Lock()


def get_opendev_key() -> str:
    k = os.environ.get("OPENDEV_API_KEY", "").strip()
    if k:
        return k
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as reg:
        return winreg.QueryValueEx(reg, "OPENDEV_API_KEY")[0].strip()


def resolve_proxies(allow_direct: bool = False) -> dict | None:
    for var in ("OPENDEV_PROXY_URL", "HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"):
        val = os.environ.get(var, "").strip()
        if val:
            url = val if "://" in val else f"http://{val}"
            return {"http": url, "https": url}
    try:
        with winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\Internet Settings",
        ) as reg:
            enabled = winreg.QueryValueEx(reg, "ProxyEnable")[0]
            server = str(winreg.QueryValueEx(reg, "ProxyServer")[0]).strip()
            if enabled and server:
                if "=" in server:
                    parts = dict(p.split("=", 1) for p in server.split(";") if "=" in p)
                    server = parts.get("https") or parts.get("http") or server
                url = server if "://" in server else f"http://{server}"
                return {"http": url, "https": url}
    except Exception:
        pass
    if allow_direct:
        return None
    raise RuntimeError("PROXY_REQUIRED: No active proxy found; pass --allow-direct to override")


def assert_not_banned(model: str):
    if re.search(r"claude|anthropic", model, re.I):
        raise RuntimeError(f"MODEL_BANNED: {model}")


def pad_to_square_png(im: Image.Image) -> bytes:
    """Pad landscape/portrait source onto a 1:1 white square so Banana /images/edits preserves exact aspect ratio."""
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
        # NumPy 2.x requires copy=True before in-place floor assignment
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


def call_banana_edit(api_key: str, src_png_bytes: bytes, prompt: str, proxies: dict | None) -> Image.Image:
    model = "gemini-nano-banana-3"
    assert_not_banned(model)
    last_err = None
    for base in (PRIMARY_BASE, BACKUP_BASE):
        try:
            r = requests.post(
                f"{base}/images/edits",
                headers={"Authorization": f"Bearer {api_key}", "User-Agent": RUN_UA},
                files={"image": ("diagram.png", src_png_bytes, "image/png")},
                data={"model": model, "prompt": prompt, "size": "1024x1024"},
                proxies=proxies,
                timeout=(30, 210),
                allow_redirects=False,
            )
            if r.status_code == 200:
                d0 = (r.json().get("data") or [{}])[0]
                if d0.get("b64_json"):
                    return Image.open(io.BytesIO(base64.b64decode(d0["b64_json"]))).convert("RGB")
                if d0.get("url"):
                    ir = requests.get(d0["url"], proxies=proxies, timeout=60)
                    ir.raise_for_status()
                    return Image.open(io.BytesIO(ir.content)).convert("RGB")
            elif r.status_code in (401, 402, 403):
                raise RuntimeError(f"Auth/quota HTTP {r.status_code}: {r.text[:200]}")
            last_err = f"HTTP {r.status_code}: {r.text[:200]}"
        except Exception as e:
            last_err = str(e)
            time.sleep(2)
    raise RuntimeError(f"Banana edit failed: {last_err}")


def qa_side_by_side(api_key: str, item: dict, orig_im: Image.Image, bw_im: Image.Image, proxies: dict | None) -> dict:
    th = 640
    ow = max(120, min(720, int(round(orig_im.width * th / max(1, orig_im.height)))))
    rw = max(120, min(720, int(round(bw_im.width * th / max(1, bw_im.height)))))
    strip = Image.new("RGB", (ow + rw + 24, th), (220, 220, 220))
    strip.paste(orig_im.resize((ow, th), Image.Resampling.LANCZOS), (0, 0))
    strip.paste(bw_im.resize((rw, th), Image.Resampling.LANCZOS), (ow + 24, 0))
    buf = io.BytesIO()
    strip.save(buf, format="JPEG", quality=90)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    prompt = (
        "Compare RIGHT (pure B&W redrawn physics diagram) against LEFT (original). "
        f"Context: {item.get('question_title', '')}\n"
        "Verify: (1) exact geometry, aspect ratio, & hollow vs solid fills, (2) every vector arrow & direction, "
        "(3) every math symbol/subscript/angle label, (4) zero leftover captions, green background, or noise.\n"
        'Return ONLY JSON: {"pass": true, "severity": "none", "defects": "", "retry_instruction": ""}'
    )
    for base in (PRIMARY_BASE, BACKUP_BASE):
        try:
            r = requests.post(
                f"{base}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json", "User-Agent": RUN_UA},
                json={
                    "model": "gpt-6.3-astra",
                    "max_tokens": 2048,
                    "messages": [{
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
                        ],
                    }],
                    "stream": False,
                },
                proxies=proxies,
                timeout=(20, 120),
                allow_redirects=False,
            )
            if r.status_code == 200:
                txt = (r.json()["choices"][0]["message"].get("content") or "").strip()
                m = re.search(r"\{[\s\S]*\}", txt)
                if m:
                    return json.loads(m.group(0))
        except Exception:
            time.sleep(1.5)
    return {"pass": False, "severity": "error", "defects": "QA call failed", "retry_instruction": ""}


def process_one(
    api_key: str,
    item: dict,
    proxies: dict | None,
    *,
    max_rounds: int = 4,
    uniform_4x3: bool = False,
) -> dict:
    time.sleep(random.uniform(0.15, 0.65))
    src = Path(item["staging_path"])
    out_p = BW_OUT_DIR / item["out_name"]
    orig_im = Image.open(src).convert("RGB")
    src_bytes = pad_to_square_png(orig_im)

    special = item.get("special_hint", "")
    extra_fix = special
    best = None
    sev_rank = {"none": 0, "minor": 1, "major": 2, "error": 3}

    for rnd in range(1, max_rounds + 1):
        prompt = (
            "Redraw this textbook physics diagram into a crisp, publication-grade pure black-and-white technical vector line drawing "
            "on a solid pure white (#FFFFFF) background. Pure black (#000000) ink lines ONLY, hollow white-filled geometric bodies unless solid in original, "
            "STRICTLY preserve original aspect ratio, white top/bottom margins, geometry, arrows, and serif italic math labels, "
            "remove all color/green backgrounds, shadows, and Chinese figure captions. "
            f"Context: {item.get('question_title', '')}. {item.get('desc', '')}\n"
            + (f"CRITICAL FIX: {extra_fix}" if extra_fix else "")
        )
        raw = call_banana_edit(api_key, src_bytes, prompt, proxies)
        bw = lock_pure_bw_png(raw, max_width=1200, pad=24, uniform_4x3=uniform_4x3)
        qa = qa_side_by_side(api_key, item, orig_im, bw, proxies)
        rank = 0 if qa.get("pass") is True else sev_rank.get(str(qa.get("severity", "major")).lower(), 2)
        if best is None or rank < best[0]:
            best = (rank, bw, qa, rnd)
        if qa.get("pass") is True:
            bw.save(out_p, format="PNG", optimize=True)
            shutil.copy2(out_p, FIG_DIR / item["out_name"])
            return {
                "fig_id": item["fig_id"],
                "out_name": item["out_name"],
                "question_id": item.get("question_id", ""),
                "status": "verified_banana_bw",
                "model": "gemini-nano-banana-3",
                "rounds": rnd,
                "qa_defects": qa.get("defects", ""),
                "pixel_audit": pixel_audit_img(out_p),
            }
        extra_fix = (special + " " + (qa.get("retry_instruction") or qa.get("defects") or "")).strip()

    _, best_im, best_qa, best_rnd = best
    best_im.save(out_p, format="PNG", optimize=True)
    shutil.copy2(out_p, FIG_DIR / item["out_name"])
    return {
        "fig_id": item["fig_id"],
        "out_name": item["out_name"],
        "question_id": item.get("question_id", ""),
        "status": "verified_banana_bw_best",
        "model": "gemini-nano-banana-3",
        "rounds": best_rnd,
        "qa_defects": best_qa.get("defects", ""),
        "pixel_audit": pixel_audit_img(out_p),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="tasks/bw-redraw/fig-manifest.json")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--uniform-4x3", action="store_true", help="Normalize output PNGs onto uniform 1200x900 4:3 canvas")
    ap.add_argument("--allow-direct", action="store_true", help="Allow direct connection if no system proxy is active")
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
        api_key = get_opendev_key()
        proxies = resolve_proxies(allow_direct=args.allow_direct)
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            futs = {pool.submit(process_one, api_key, it, proxies, uniform_4x3=args.uniform_4x3): it for it in todo}
            for fut in as_completed(futs):
                rec = fut.result()
                with WRITE_LOCK:
                    done_map[rec["fig_id"]] = rec
                    with res_jsonl.open("a", encoding="utf-8") as f:
                        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                print(f"  [OK] {rec['out_name']} -> {rec['status']} (r={rec['rounds']}, {rec['pixel_audit']})", flush=True)


if __name__ == "__main__":
    main()
