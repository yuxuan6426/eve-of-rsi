import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  mkdtemp,
  readFile,
  readdir,
  rmdir,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { ingest } from "./materials.mjs";

function pdf() {
  const body = "BT /F1 20 Tf 25 60 Td (PhysAnim) Tj ET";
  const parts = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 150] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    "<< /Length " + body.length + " >>\nstream\n" + body + "\nendstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let data = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  for (const [i, text] of parts.entries()) {
    xref += String(data.length).padStart(10, "0") + " 00000 n \n";
    data += i + 1 + " 0 obj\n" + text + "\nendobj\n";
  }
  return (
    data +
    xref +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    data.length +
    "\n%%EOF\n"
  );
}
const archive = String.raw`
from zipfile import ZipFile
from pathlib import Path
import sys
folder=Path(sys.argv[1])
for ext,name,content in [
    ('docx','word/document.xml','<body><p><r><t>小球</t></r></p></body>'),
    ('pptx','ppt/slides/slide2.xml','<sld><p><t>小球</t></p></sld>'),
    ('xlsx','xl/worksheets/sheet1.xml','<worksheet><row><c r="A1" t="s"><v>0</v></c></row></worksheet>'),
    ('bad.docx','word/document.xml','<!DOCTYPE x><p/>')]:
    with ZipFile(folder/('test.'+ext),'x') as doc:
        doc.writestr(name,content)
        if ext=='xlsx': doc.writestr('xl/sharedStrings.xml','<sst><si><t>小球</t></si></sst>')
        doc.writestr('../escape','ignore')
`;
test("素材抽取与失败回执", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "材料 验收-"));
  t.after(async () => {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, item.name);
      if (item.isDirectory()) {
        for (const f of await readdir(path)) await unlink(join(path, f));
        await rmdir(path);
      } else await unlink(path);
    }
    await rmdir(dir);
  });
  const file = (ext) => join(dir, "test." + ext);
  const out = (ext) => join(dir, ext);
  const run = (exe, args) =>
    execFileSync(exe, args, { windowsHide: true, timeout: 30000 });
  run(process.env.PHYSANIM_PYTHON || "python", [
    "-I",
    "-B",
    "-X",
    "utf8",
    "-c",
    archive,
    dir,
  ]);
  await writeFile(file("pdf"), pdf());
  await writeFile(file("srt"), "1\n00:00:00,000 --> 00:00:01,000\n位置\n");
  for (const [ext, src] of [
    ["mp4", "testsrc2=size=160x90:duration=1"],
    ["jpg", "color=red:duration=0.03"],
    ["wav", "anullsrc=d=0.5"],
  ]) {
    run(process.env.PHYSANIM_FFMPEG || "ffmpeg", [
      "-nostdin",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      src,
      file(ext),
    ]);
  }
  for (const ext of [
    "pdf",
    "mp4",
    "jpg",
    "wav",
    "srt",
    "docx",
    "xlsx",
    "pptx",
  ]) {
    const result = await ingest(file(ext), out(ext));
    assert.equal(result.status, "ok");
    if (ext === "wav") assert.equal(result.metadata.duration, 0.5);
    else assert.ok(result.files.length);
    if (result.type === "office")
      assert.match(
        await readFile(join(out(ext), "sections.json"), "utf8"),
        /小球/,
      );
    if (ext === "pdf")
      assert.match(
        await readFile(join(out(ext), "text.txt"), "utf8"),
        /PhysAnim/,
      );
    await assert.rejects(ingest(file(ext), out(ext)), /EEXIST/);
  }
  await assert.rejects(ingest(file("bad.docx"), out("bad")), /DTD/);
  assert.equal(
    JSON.parse(await readFile(join(out("bad"), "manifest.json"), "utf8"))
      .status,
    "failed",
  );
  assert.equal((await readdir(dir)).includes("escape"), false);
});
