#!/usr/bin/env python3
"""
Reusable Course Material Archiver, SHA-256 Incremental Photo Deduplicator,
EXIF Auto-Orienter, and Zero-Compute PyMuPDF Slide Indexer.

Usage:
  python scripts/archive_and_dedup.py --stage archive --src <raw-source-dir>
  python scripts/archive_and_dedup.py --stage ingest-photos --src <focus-photos-dir> [--prune-source]
  python scripts/archive_and_dedup.py --stage index-slides
"""
import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageOps

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw"
MANIFEST_JSON = RAW_DIR / "manifest.json"
MANIFEST_MD = RAW_DIR / "manifest.md"
UPRIGHT_DIR = ROOT / "assets" / "focus-upright"


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_manifest() -> dict:
    if MANIFEST_JSON.exists():
        return json.loads(MANIFEST_JSON.read_text(encoding="utf-8"))
    return {"total_files": 0, "total_pdfs": 0, "total_docxs": 0, "total_images": 0, "total_audios": 0, "total_pdf_pages": 0, "files": []}


def save_manifest(manifest: dict):
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    files = manifest["files"]
    manifest["total_files"] = len(files)
    manifest["total_pdfs"] = sum(1 for f in files if f["ext"] == "pdf")
    manifest["total_docxs"] = sum(1 for f in files if f["ext"] == "docx")
    manifest["total_images"] = sum(1 for f in files if f["ext"] in {"jpg", "jpeg", "png", "webp"})
    manifest["total_audios"] = sum(1 for f in files if f["ext"] in {"m4a", "mp3", "wav", "aac", "ogg"})
    manifest["total_pdf_pages"] = sum(int(f.get("pages") or 0) for f in files)
    MANIFEST_JSON.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lines = [
        "# Raw Material Archive Manifest",
        "",
        f"- Total archived files: **{manifest['total_files']}** "
        f"(PDF: {manifest['total_pdfs']}, DOCX: {manifest['total_docxs']}, "
        f"Images: {manifest['total_images']}, Audio: {manifest['total_audios']})",
        f"- Total PDF pages: **{manifest['total_pdf_pages']}**",
        "",
        "| Category | New Path | Pages | Size (KB) | Original Path | SHA-256 (12) |",
        "| :--- | :--- | ---: | ---: | :--- | :--- |",
    ]
    for f in files:
        pg = str(f["pages"]) if f.get("pages") is not None else "-"
        kb = f["size_bytes"] / 1024.0
        lines.append(f"| `{f['category']}` | `{f['new_relpath']}` | {pg} | {kb:.1f} | {f['orig_relpath']} | `{f['sha256'][:12]}` |")
    MANIFEST_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")


def classify_file(rel: str) -> str:
    low = rel.replace("\\", "/").lower()
    ext = Path(low).suffix
    if ext in {".jpg", ".jpeg", ".png", ".webp", ".m4a", ".mp3", ".wav", ".aac", ".ogg"}:
        return "focus-pack"
    if re.search(r"试卷|真题|exam|期末卷|考卷|样卷", low):
        return "exams"
    if re.search(r"题库|填空|选择|判断|bank|习题集", low):
        return "bank"
    if re.search(r"作业|习题解|hw|homework|课后", low):
        return "hw"
    if re.search(r"大纲|课标|课程标准|syllabus|标准|考纲", low):
        return "syllabus"
    return "slides"


def pdf_pages(p: Path):
    if p.suffix.lower() != ".pdf":
        return None
    try:
        with pymupdf.open(str(p)) as doc:
            return len(doc)
    except Exception:
        return None


def stage_ingest_photos(src_dir: Path, prune_source: bool):
    focus_dir = RAW_DIR / "focus-pack"
    focus_dir.mkdir(parents=True, exist_ok=True)
    UPRIGHT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = load_manifest()
    existing_sha = {e["sha256"]: e["new_relpath"] for e in manifest["files"]}

    existing_nums = [int(p.stem.split("-")[1]) for p in focus_dir.glob("photo-*.jpg") if p.stem.split("-")[1].isdigit()]
    next_photo = max(existing_nums, default=0) + 1
    existing_audios = list(focus_dir.glob("class-review*"))
    next_audio = len(existing_audios) + 1

    moved, dups = 0, 0
    for src in sorted([p for p in src_dir.rglob("*") if p.is_file()], key=lambda p: p.name):
        h = sha256_file(src)
        ext = src.suffix.lower()
        if h in existing_sha:
            dups += 1
            if prune_source:
                src.unlink()
            continue
        if ext in {".jpg", ".jpeg", ".png", ".webp"}:
            dst = focus_dir / f"photo-{next_photo:02d}{ext}"
            next_photo += 1
        elif ext in {".m4a", ".mp3", ".wav", ".aac", ".ogg"}:
            stem = "class-review" if next_audio == 1 else f"class-review-{next_audio}"
            dst = focus_dir / f"{stem}{ext}"
            next_audio += 1
        else:
            continue

        orig_rel = f"{src_dir.name}/{src.relative_to(src_dir).as_posix()}"
        if prune_source:
            shutil.move(str(src), str(dst))
        else:
            shutil.copy2(str(src), str(dst))
        moved += 1
        manifest["files"].append({
            "orig_relpath": orig_rel,
            "new_relpath": f"raw/focus-pack/{dst.name}",
            "category": "focus-pack",
            "group": "focus-pack",
            "ext": ext.lstrip("."),
            "pages": None,
            "size_bytes": dst.stat().st_size,
            "sha256": h,
        })
        existing_sha[h] = f"raw/focus-pack/{dst.name}"

        if ext in {".jpg", ".jpeg", ".png", ".webp"}:
            with Image.open(dst) as im:
                im_u = ImageOps.exif_transpose(im).convert("RGB")
                w, h_px = im_u.size
                if max(w, h_px) > 1600:
                    sc = 1600.0 / max(w, h_px)
                    im_u = im_u.resize((int(round(w * sc)), int(round(h_px * sc))), Image.Resampling.LANCZOS)
                im_u.save(UPRIGHT_DIR / f"{dst.stem}.jpg", format="JPEG", quality=92, optimize=True)

    if prune_source and src_dir.exists() and not any(src_dir.rglob("*")):
        src_dir.rmdir()
    save_manifest(manifest)
    print(f"[ingest-photos] new={moved} | sha256_duplicates_skipped={dups} | total_manifest={manifest['total_files']}")


def stage_archive(src_dir: Path):
    manifest = load_manifest()
    existing_sha = {e["sha256"]: e["new_relpath"] for e in manifest["files"]}
    counters = {}
    for e in manifest["files"]:
        counters[e["category"]] = counters.get(e["category"], 0) + 1

    added, dups = 0, 0
    for src in sorted([p for p in src_dir.rglob("*") if p.is_file()], key=lambda p: p.as_posix()):
        rel = src.relative_to(src_dir).as_posix()
        h = sha256_file(src)
        if h in existing_sha:
            dups += 1
            continue
        cat = classify_file(rel)
        counters[cat] = counters.get(cat, 0) + 1
        idx = counters[cat]
        ext = src.suffix.lower()
        pfx = {"exams": "exam", "bank": "bank", "hw": "hw", "slides": "slide", "syllabus": "syl", "focus-pack": "focus"}[cat]
        dst_dir = RAW_DIR / cat
        dst_dir.mkdir(parents=True, exist_ok=True)
        dst = dst_dir / f"{pfx}-{idx:02d}{ext}"
        shutil.copy2(str(src), str(dst))
        manifest["files"].append({
            "orig_relpath": rel,
            "new_relpath": f"raw/{cat}/{dst.name}",
            "category": cat,
            "group": f"{pfx}-{idx:02d}",
            "ext": ext.lstrip("."),
            "pages": pdf_pages(dst),
            "size_bytes": dst.stat().st_size,
            "sha256": h,
        })
        existing_sha[h] = f"raw/{cat}/{dst.name}"
        added += 1

    save_manifest(manifest)
    print(f"[archive] added={added} | duplicates={dups} | total_manifest={manifest['total_files']}")


def stage_index_slides():
    slides_dir = RAW_DIR / "slides"
    out_dir = ROOT / "md" / "slides-idx"
    out_dir.mkdir(parents=True, exist_ok=True)
    records = []
    for pdf in sorted(slides_dir.glob("*.pdf")):
        with pymupdf.open(str(pdf)) as doc:
            pages = []
            for i, page in enumerate(doc, start=1):
                txt = (page.get_text("text") or "").strip()
                first_line = next((ln.strip() for ln in txt.splitlines() if ln.strip()), "")[:90]
                pages.append({"page": i, "title": first_line, "chars": len(txt)})
            records.append({"slide": pdf.name, "total_pages": len(doc), "pages": pages})
    (out_dir / "slides-index.json").write_text(json.dumps({"slides": records}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[index-slides] zero-compute indexed {len(records)} slide PDFs ({sum(r['total_pages'] for r in records)} pages)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", required=True, choices=["archive", "ingest-photos", "index-slides"])
    ap.add_argument("--src", default="")
    ap.add_argument("--prune-source", action="store_true")
    args = ap.parse_args()
    if args.stage == "archive":
        stage_archive(Path(args.src))
    elif args.stage == "ingest-photos":
        stage_ingest_photos(Path(args.src), args.prune_source)
    else:
        stage_index_slides()


if __name__ == "__main__":
    main()
