#!/usr/bin/env python3
"""
Reusable Plain-Prose + Academic Red/Blue/Black `gemini-task-pack/` Builder
natively aligned with the Gemini "一份两式 (.docx + .pdf)" typesetting contract:
  - Pure Chinese + digit numbering (`计算01`, `简答01`, `填空01`, `选择01`, `判断01`, `方法01`, `图01`)
  - Zero shaded blockquotes / zero background fills; clean `(红)/(蓝)/(黑)` color markers & three-line tables
  - Built-in one-click "一份两式" Gemini prompt inside `00-GEMINI-TASK-BRIEF.md`
  - Optional clean upload ZIP export (`--zip <path>`) after pixel & hygiene gates
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
CFG_PATH = ROOT / "course.config.json"
BANK_DIR = ROOT / "bank"
FIG_SRC = ROOT / "assets" / "fig"
PACK_DIR = ROOT / "gemini-task-pack"
PACK_FIG_DIR = PACK_DIR / "figures"

ZERO_WIDTH_RE = re.compile(
    r"[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\uffa0]"
)
QTYPE_PREFIX = {
    "calc": "计算",
    "proof": "证明",
    "essay": "论述",
    "design": "设计",
    "case": "案例",
    "short": "简答",
    "concept": "概念",
    "fill": "填空",
    "mcq": "选择",
    "tf": "判断",
}
QTYPE_ZH = {
    "calc": "计算题",
    "proof": "证明题",
    "short": "简答题",
    "concept": "概念题",
    "fill": "填空题",
    "mcq": "选择题",
    "tf": "判断题",
    "essay": "论述题",
    "design": "教学设计题",
    "case": "案例分析题",
}

PLAIN_REPLS = [
    ("S级", "核心必考"), ("S 级", "核心必考"), ("A级", "高频重点"), ("A 级", "高频重点"),
    ("B级", "常规补充"), ("B 级", "常规补充"), ("C级", "常规补充"), ("C 级", "常规补充"),
    ("X级", "未入卷参考"), ("X 级", "未入卷参考"), ("撞库", "重合统计"), ("绝杀", "重点掌握"),
    ("母题", "常见题型"), ("速记骨架", "要点总结"), ("骨架", "要点"), ("套路", "步骤"),
    ("高频陷阱", "易错提示"), ("雷区", "易错点"), ("实锤", "确认"), ("逆袭", "纳入"),
    ("秒杀", "快速求解"), ("硬核", "核心"), ("阅卷采分点", "解题步骤与评分要点"), ("采分点", "评分要点"),
]

ONE_FILE_TWO_FORMATS_PROMPT = """请解压并整合我上传的期末复习材料压缩包，静默完成排版并直接回传定稿 .docx 和 .pdf（跳过包内的任务说明/元文件，去重合并重合题目，保留全部核心内容、图表与公式）：

页面与字体：A4 竖版，全篇纯白无底纹（禁止任何色块、灰底或表格填充）；中文宋体（PDF 用思源宋体），西文与数字 Times New Roman；公式使用原生格式（DOCX 用 OMML，PDF 用 MathML），表格统一采用黑白三线表并合理分配列宽。
精简首尾：首页仅保留主标题，删除副标题、元信息、定位/使用说明/勘误提示框，以及全篇页眉，仅保留页脚居中页码（第 X 页 / 共 Y 页）。
编号与着色：将正文和表格中的所有英文/代码式编号（包括紧邻汉字的编号与路径）统一替换为“中文+数字”（如：设计01、案例01、论述01、计算01、概念01、简答01、填空01、选择01、判断01、方法01、模块01、图01等）；凡带有颜色括号标注（如 (红)/(蓝)/(黑)）的标签，删除括号并直接将对应文字设为深红、深蓝或纯黑字体（不加底纹）。
分页与插图：主观大题与独立模板严格“一页一题”，不得溢出至下一页；概念、简答、填空、选择、判断等小题须逐题整体绑定，绝不跨页截断。插图按原始宽高比与单页密度调控尺寸，相邻同级总览图采用双图并排等高居中，兼顾美观与分页完整。
交付方式：完成后自行核验无英文残留编号、无颜色括号残留、无跨页截断，静默回传最终 .docx 和 .pdf，无需汇报过程。"""


def clean_plain(text: str) -> str:
    if not isinstance(text, str):
        return ""
    s = ZERO_WIDTH_RE.sub("", text)
    s = re.sub(r"\s*\\tag\{[^}]*\}", "", s)
    s = re.sub(r"\\(?:mathbf|boldsymbol|bm)\{([^}]+)\}", r"\\mathrm{\1}", s)
    for old, new in PLAIN_REPLS:
        s = s.replace(old, new)
    return s


def priority_info(q: dict) -> tuple[str, str, str]:
    raw_tier = str(q.get("tier") or q.get("priority") or "")
    if raw_tier in ("S", "core", "核心必考", "核心必考(红)") or "核心必考" in raw_tier:
        return "核心必考", "red", "红"
    if raw_tier in ("A", "high", "高频重点", "高频重点(蓝)") or "高频重点" in raw_tier or q.get("teacherFocus"):
        return "高频重点", "blue", "蓝"
    return "常规补充", "black", "黑"


def pixel_audit(p: Path) -> tuple[float, float]:
    arr = np.asarray(Image.open(p).convert("RGB"), dtype=np.int16)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    chroma = np.max(arr, axis=2) - np.min(arr, axis=2)
    return (
        round(float(((g > r + 25) & (g > b + 15) & (g > 70)).mean() * 100.0), 2),
        round(float((chroma > 20).mean() * 100.0), 2),
    )


def assign_chinese_ids(active: list[dict], allow_english_ids: bool = False) -> dict[str, str]:
    counters: dict[str, int] = {}
    id_map: dict[str, str] = {}
    for q in active:
        qid = str(q.get("id", ""))
        if q.get("cn_id"):
            id_map[qid] = str(q["cn_id"])
            continue
        if allow_english_ids and qid:
            id_map[qid] = qid
            continue
        prefix = QTYPE_PREFIX.get(str(q.get("qtype", "")), "题")
        counters[prefix] = counters.get(prefix, 0) + 1
        id_map[qid] = f"{prefix}{counters[prefix]:02d}"
    return id_map


def render_q(
    q: dict,
    display_id: str,
    figs: list[tuple[str, str]],
    compact: bool = False,
) -> str:
    sol = q.get("solution") or {}
    pri, _, czh = priority_info(q)
    ftag = "；课堂重点" if q.get("teacherFocus") else ""
    qtype_lbl = QTYPE_ZH.get(q.get("qtype", ""), str(q.get("qtype", "")))
    title = clean_plain(q.get("title", ""))

    lines = [f"### {display_id} {title} {pri}({czh})"]
    meta_parts = [f"{qtype_lbl}", f"第{q.get('chapter', '1')}章"]
    if q.get("focusReasons"):
        meta_parts.append(clean_plain("；".join(q["focusReasons"][:2])))
    lines.append(f"考点定位(蓝)：{'；'.join(meta_parts)}{ftag}。")
    lines.append("")

    lines.append(f"**题干**：{clean_plain(q.get('prompt', ''))}")
    choices = q.get("choices") or []
    if choices:
        if compact:
            lines.append("选项：" + "　".join(clean_plain(c) for c in choices))
        else:
            for ch in choices:
                lines.append(f"- {clean_plain(ch)}")
    lines.append("")

    for fig_label, fp in figs:
        lines.append(f"![{fig_label}]({fp})")
        lines.append("")

    pts = sol.get("scoring_points") or []
    if pts and not compact:
        lines.append("解答过程：")
        for pt in pts:
            lines.append(f"- {clean_plain(pt)}")
        lines.append(f"**标准答案(蓝)**：{clean_plain(sol.get('answer', ''))}")
    else:
        ans_line = f"**标准答案(蓝)**：{clean_plain(sol.get('answer', ''))}"
        if pts:
            ans_line += f"；依据：{clean_plain('；'.join(pts[:2]))}"
        lines.append(ans_line)
    lines.append("")

    if sol.get("mnemonic") and not compact:
        lines.append(f"**要点总结(蓝)**：{clean_plain(sol['mnemonic'])}")
        lines.append("")
    if sol.get("traps"):
        lines.append(f"**易错提示(红)**：{clean_plain(sol['traps'])}")
        lines.append("")
    if not compact:
        lines.append("---")
        lines.append("")
    return "\n".join(lines)


def build_zip(pack_dir: Path, out_zip: Path) -> Path:
    out_zip.parent.mkdir(parents=True, exist_ok=True)
    if out_zip.exists():
        out_zip.unlink()
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for p in sorted(pack_dir.rglob("*")):
            if p.is_file() and not p.name.startswith(".") and p.name != "Thumbs.db":
                zf.write(p, arcname=str(p.relative_to(pack_dir)).replace("\\", "/"))
    return out_zip


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--allow-english-ids", action="store_true", help="Keep original English/code IDs for legacy packs")
    ap.add_argument("--zip", dest="zip_out", default="", help="Optional output ZIP path for clean Gemini upload")
    args = ap.parse_args()

    cfg = json.loads(CFG_PATH.read_text(encoding="utf-8"))
    master = json.loads((BANK_DIR / "master.json").read_text(encoding="utf-8"))
    templates = (
        json.loads((BANK_DIR / "templates.json").read_text(encoding="utf-8")).get("templates", [])
        if (BANK_DIR / "templates.json").exists()
        else []
    )

    if PACK_DIR.exists():
        shutil.rmtree(PACK_DIR)
    PACK_FIG_DIR.mkdir(parents=True, exist_ok=True)

    active = [q for q in master.get("questions", []) if not q.get("excluded") and q.get("tier") != "X"]
    cn_id_map = assign_chinese_ids(active, allow_english_ids=args.allow_english_ids)

    fig_idx_map: dict[str, str] = {}
    fig_map: dict[str, list[tuple[str, str]]] = {}
    for q in active:
        resolved = []
        for rf in q.get("figures") or []:
            fn = rf if rf.endswith(".png") else f"{Path(rf).stem}.png"
            src = FIG_SRC / fn
            if src.exists():
                dst = PACK_FIG_DIR / fn
                if not dst.exists():
                    shutil.copy2(src, dst)
                if fn not in fig_idx_map:
                    fig_idx_map[fn] = f"图{len(fig_idx_map) + 1:02d}"
                resolved.append((f"{fig_idx_map[fn]}：{clean_plain(q.get('title', '物理示意图'))}", f"./figures/{fn}"))
        fig_map[q["id"]] = resolved

    # Write pure-Chinese-ID, zero-shading markdown modules
    core_qs = [q for q in active if priority_info(q)[0] == "核心必考"]
    (PACK_DIR / "02-core-must-know.md").write_text(
        f"# {cfg['title']}期末核心复习讲义\n\n## 核心必考题汇编 核心必考(红)\n\n"
        + "\n".join(render_q(q, cn_id_map[q["id"]], fig_map[q["id"]]) for q in core_qs),
        encoding="utf-8",
    )

    sub_name = "04-lesson-design-and-essay.md" if cfg.get("track") == "pedagogy-essay" else "04-calc-and-proof.md"
    sub_qs = [q for q in active if q.get("qtype") in ("calc", "proof", "essay", "design", "case")]
    (PACK_DIR / sub_name).write_text(
        f"## 主观大题与精解单元\n\n"
        + "\n".join(render_q(q, cn_id_map[q["id"]], fig_map[q["id"]]) for q in sub_qs),
        encoding="utf-8",
    )

    sf_qs = [q for q in active if q.get("qtype") in ("short", "concept", "fill")]
    (PACK_DIR / "05-short-and-fill.md").write_text(
        f"## 概念简答与填空题汇编\n\n"
        + "\n".join(
            render_q(q, cn_id_map[q["id"]], fig_map[q["id"]], compact=(q.get("qtype") == "fill"))
            for q in sf_qs
        ),
        encoding="utf-8",
    )

    obj_qs = [q for q in active if q.get("qtype") in ("mcq", "tf")]
    (PACK_DIR / "06-mcq-and-tf.md").write_text(
        f"## 选择题与判断题汇编\n\n"
        + "\n".join(render_q(q, cn_id_map[q["id"]], fig_map[q["id"]], compact=True) for q in obj_qs),
        encoding="utf-8",
    )

    tpl_lines = [f"## 常见题型与通用解题方法", ""]
    for i, t in enumerate(templates, start=1):
        method_id = str(t.get("id")) if args.allow_english_ids and t.get("id") else f"方法{i:02d}"
        tpl_lines += [f"### {method_id} {clean_plain(t.get('title', ''))} 高频重点(蓝)", ""]
        for k, lbl in [
            ("trigger_signals", "题型识别特征"),
            ("core_formulas", "核心公式与规范"),
            ("three_step_method", "通用解法步骤"),
            ("pitfalls", "易错提示(红)"),
        ]:
            if t.get(k):
                tpl_lines.append(f"**{lbl}**：")
                tpl_lines += [f"- {clean_plain(x)}" for x in t[k]]
                tpl_lines.append("")
        tpl_lines += ["---", ""]
    (PACK_DIR / "03-common-methods.md").write_text("\n".join(tpl_lines), encoding="utf-8")

    # Copy teacher-final-focus & brief (with embedded "一份两式" Gemini prompt)
    tf = ROOT / "md" / "reports" / "teacher-final-focus.md"
    if tf.exists():
        (PACK_DIR / "00b-teacher-final-focus.md").write_text(clean_plain(tf.read_text(encoding="utf-8")), encoding="utf-8")

    brief_md = (
        f"# {cfg['title']}期末复习讲义排版输入包说明\n\n"
        f"- 赛道：`{cfg.get('track', 'stem-physics')}`\n"
        f"- 题目总数：**{len(active)} 题**，纯黑白插图：**{len(fig_idx_map)} 张**\n"
        "- 配色与版面规范：全篇纯白无底纹，采用黑白三线表与原生中文+数字编号；`(红)` 为核心必考与易错提示、`（蓝）` 为高频重点与标准答案、`(黑)` 为常规补充。\n\n"
        "## 一键复制给 Gemini 任务模式的「一份两式」排版提示词\n\n"
        "```text\n"
        f"{ONE_FILE_TWO_FORMATS_PROMPT}\n"
        "```\n"
    )
    (PACK_DIR / "00-GEMINI-TASK-BRIEF.md").write_text(brief_md, encoding="utf-8")

    compact_qs = []
    for q in active:
        pri, col, _ = priority_info(q)
        sol = q.get("solution") or {}
        compact_qs.append({
            "id": cn_id_map[q["id"]],
            "sourceId": q["id"],
            "priority": pri,
            "colorHint": col,
            "qtype": q.get("qtype", ""),
            "chapter": q.get("chapter", "1"),
            "title": clean_plain(q.get("title", "")),
            "prompt": clean_plain(q.get("prompt", "")),
            "choices": [clean_plain(c) for c in (q.get("choices") or [])],
            "figures": [fp for _, fp in fig_map[q["id"]]],
            "answer": clean_plain(sol.get("answer", "")),
            "scoringPoints": [clean_plain(x) for x in (sol.get("scoring_points") or [])],
            "summary": clean_plain(sol.get("mnemonic") or ""),
            "pitfalls": clean_plain(sol.get("traps") or ""),
        })
    (PACK_DIR / "compact-bank.json").write_text(
        json.dumps({"course": cfg["title"], "track": cfg.get("track"), "questions": compact_qs}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    # Pixel gate on all exported PNGs
    bad = []
    for p in sorted(PACK_FIG_DIR.glob("*.png")):
        g, c = pixel_audit(p)
        if g > 0.5 or c > 0.5:
            bad.append((p.name, g, c))
    if bad:
        print(f"[pack-builder FAIL] non-B&W PNGs detected: {bad}")
        sys.exit(1)

    zip_note = ""
    if args.zip_out:
        zp = build_zip(PACK_DIR, Path(args.zip_out))
        zip_note = f" | zip={zp.name} ({zp.stat().st_size / 1024:.1f} KB)"

    print(
        f"[pack-builder DONE] {cfg['title']} | questions={len(compact_qs)} | "
        f"pngs={len(list(PACK_FIG_DIR.glob('*.png')))} | pixel_bad=0{zip_note}"
    )


if __name__ == "__main__":
    main()
