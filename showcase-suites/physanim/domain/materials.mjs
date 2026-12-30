import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, readFile, writeFile, readdir } from "node:fs/promises";
import { extname, dirname, basename, isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";

const execute = promisify(execFile),
  env = process.env;
const types = {
  video: "mp4 mov m4v mkv webm avi mpg mpeg",
  image: "png jpg jpeg bmp tif tiff gif webp",
  audio: "wav mp3 flac aac m4a ogg opus",
  pdf: "pdf",
  office: "docx pptx xlsx",
  subtitles: "srt vtt",
  text: "txt md csv tsv json tex m py js",
};
const description = async (file) => {
  const h = createHash("sha256");
  let bytes = 0;
  for await (const part of createReadStream(file)) {
    bytes += part.length;
    h.update(part);
  }
  return { bytes, sha256: h.digest("hex") };
};
async function run(cmd, args, timeout = 90000) {
  try {
    return (
      await execute(cmd, args, {
        timeout,
        windowsHide: true,
        maxBuffer: 16 * 1024 ** 2,
      })
    ).stdout;
  } catch (e) {
    throw new Error(
      basename(cmd) +
        " · " +
        (e.stderr?.trim() || e.code || e.message).toString().slice(-750),
    );
  }
}

// Only known OpenXML parts are read directly from the archive. No unpacking,
// macros, external relationship targets, formula evaluation or embedded objects.
const officeReader = String.raw`
import json, re, sys, zipfile, xml.etree.ElementTree as ET
source, kind=sys.argv[1:3]
with zipfile.ZipFile(source) as z:
    if len(z.infolist())>10000: raise ValueError('archive contains too many entries')
    names=z.namelist()
    if len(set(names))!=len(names): raise ValueError('duplicate archive entry')
    total=0
    def part(name):
        global total
        info=z.getinfo(name)
        total+=info.file_size
        if total>32*1024**2 or info.file_size>12*1024**2: raise ValueError('Office XML too large')
        data=z.read(name)
        if b'<!DOCTYPE' in data.replace(bytes([0]),b'').upper() or b'<!ENTITY' in data.replace(bytes([0]),b'').upper():
            raise ValueError('DTD is prohibited')
        return ET.fromstring(data)
    def text(node):
        return ''.join((k.text or '') for k in node.findall('.//{*}t'))
    if kind=='docx':
        parts=['word/document.xml']
    else:
        prefix='ppt/slides/slide' if kind=='pptx' else 'xl/worksheets/sheet'
        parts=sorted([n for n in names if re.fullmatch(prefix+r'[0-9]+\.xml',n)],key=lambda s:int(re.search('[0-9]+',s)[0]))
    if not parts or len(parts)>300: raise ValueError('invalid number of document parts')
    shared=[]
    if kind=='xlsx' and 'xl/sharedStrings.xml' in names:
        shared=[text(k) for k in part('xl/sharedStrings.xml').findall('{*}si')]
    length=0
    sections=[]
    for filename in parts:
        root=part(filename)
        if kind!='xlsx':
            content=[text(node) for node in root.findall('.//{*}p')]
            section={'part':filename,'paragraphs':content}
        else:
            rows=[]
            for row in root.findall('.//{*}row'):
                cells=[]
                for cell in row.findall('{*}c'):
                    tag=cell.get('t','n')
                    value=cell.findtext('{*}v','')
                    if tag=='inlineStr':value=text(cell)
                    if tag=='s' and value:
                        if not value.isdigit() or int(value)>=len(shared):raise ValueError('invalid shared string index')
                        value=shared[int(value)]
                    length+=len(value)+48
                    if length>6000000:raise ValueError('worksheet text too large')
                    cells.append({'cell':cell.get('r'),'value':value,'formula':cell.findtext('{*}f')})
                rows.append(cells)
            section={'part':filename,'rows':rows}
        sections.append(section)
    print(json.dumps({'format':kind,'sections':sections},ensure_ascii=False))
`;

async function media(file, dir, type) {
  const flags = [
    "-v",
    "error",
    "-protocol_whitelist",
    "file,pipe",
    "-format_whitelist",
    "mov,matroska,webm,avi,mpeg,mpegvideo,mp3,flac,ogg,wav,aac,image2,image2pipe,png_pipe,jpeg_pipe,webp_pipe,tiff_pipe,bmp_pipe,gif",
  ];
  const source = JSON.parse(
    await run(env.PHYSANIM_FFPROBE || "ffprobe", [
      ...flags,
      "-show_entries",
      "format=duration:stream=index,codec_type,codec_name,duration,width,height,sample_rate,channels,avg_frame_rate",
      "-of",
      "json",
      "-i",
      file,
    ]),
  );
  const stream = source.streams.find(
    (s) => s.codec_type === (type === "audio" ? "audio" : "video"),
  );
  if (!stream) throw new Error("素材缺少所需媒体流");
  const duration = Number(stream.duration ?? source.format?.duration);
  const meta = {
    streams: source.streams,
    duration: Number.isFinite(duration) ? duration : null,
  };
  if (type === "audio") return meta;
  if (!stream.width || !stream.height || stream.width * stream.height > 80e6)
    throw new Error("原图像尺寸异常");
  let vf = "scale=1024:1024:force_original_aspect_ratio=decrease";
  let output = "thumbnail.png";
  if (type === "video") {
    if (!Number.isFinite(duration) || duration <= 0)
      throw new Error("无法获得视频时长");
    const portrait = stream.height > stream.width,
      cols = portrait ? 3 : 2,
      rows = 6 / cols;
    const step = duration / 6;
    meta.sampleSeconds = Array.from({ length: 6 }, (_, i) =>
      Number((i * step).toFixed(6)),
    );
    // Pad the last frame to cover very short clips; sample at t=0,d/6,...5d/6.
    vf =
      "setpts=PTS-STARTPTS,scale=" +
      (portrait ? "420:740" : "720:460") +
      ":force_original_aspect_ratio=decrease,tpad=stop_mode=clone:stop_duration=" +
      step.toFixed(6) +
      ",fps=fps=" +
      (6 / duration).toFixed(9) +
      ":round=up,tile=" +
      cols +
      "x" +
      rows +
      ":padding=4:color=white";
    output = "storyboard.png";
  }
  await run(
    env.PHYSANIM_FFMPEG || "ffmpeg",
    [
      "-nostdin",
      "-n",
      ...flags,
      "-i",
      file,
      "-map",
      "0:" + stream.index,
      "-an",
      "-vf",
      vf,
      "-frames:v",
      "1",
      join(dir, output),
    ],
    180000,
  );
  await stat(join(dir, output));
  return meta;
}

export async function ingest(file, dir) {
  if (!isAbsolute(file) || !isAbsolute(dir))
    throw new Error("素材和交付目录须为绝对路径");
  const ext = extname(file).slice(1).toLowerCase();
  const type =
    Object.keys(types).find((k) => types[k].split(" ").includes(ext)) ||
    "unknown";
  await mkdir(dirname(dir), { recursive: true });
  await mkdir(dir);
  const doc = {
    version: 1,
    status: "ok",
    source: { name: basename(file) },
    type,
    metadata: {},
    files: [],
  };
  const save = (name, data) => writeFile(join(dir, name), data, { flag: "wx" });
  let failure;
  try {
    if (!(await stat(file)).isFile()) throw new Error("需要普通文件");
    Object.assign(doc.source, await description(file));
    if (type === "unknown") throw new Error("未支持的素材扩展名 " + ext);
    if (type === "pdf") {
      const pages = ["-f", "1", "-l", "4"];
      await run(env.PHYSANIM_PDFTOTEXT || "pdftotext", [
        ...pages,
        "-enc",
        "UTF-8",
        "-layout",
        file,
        join(dir, "text.txt"),
      ]);
      await run(env.PHYSANIM_PDFTOPPM || "pdftoppm", [
        ...pages,
        "-scale-to",
        "1200",
        "-png",
        file,
        join(dir, "page"),
      ]);
      doc.metadata.pagesExtracted = (await readdir(dir)).filter((n) =>
        n.endsWith(".png"),
      ).length;
      if (!doc.metadata.pagesExtracted)
        throw new Error("没有可读取的 PDF 页面");
    } else if (type === "office") {
      const text = await run(env.PHYSANIM_PYTHON || "python", [
        "-I",
        "-B",
        "-X",
        "utf8",
        "-c",
        officeReader,
        file,
        ext,
      ]);
      const result = JSON.parse(text);
      doc.metadata = { format: ext, sections: result.sections.length };
      await save("sections.json", JSON.stringify(result, null, 2));
    } else if (type === "text" || type === "subtitles") {
      if (doc.source.bytes > 16 * 1024 ** 2) throw new Error("文本超过 16 MiB");
      const raw = await readFile(file);
      const bom = raw.length >= 2 ? raw.readUInt16LE(0) : 0;
      const encoding =
        bom === 0xfeff ? "utf-16le" : bom === 0xfffe ? "utf-16be" : "utf-8";
      const text = new TextDecoder(encoding, { fatal: true }).decode(raw);
      await save("text.txt", text);
      doc.metadata = { format: ext, encoding, characters: text.length };
    } else doc.metadata = await media(file, dir, type);
    if ((await description(file)).sha256 !== doc.source.sha256)
      throw new Error("提取过程中原件已变化");
    for (const path of (await readdir(dir)).sort())
      doc.files.push({ path, ...(await description(join(dir, path))) });
  } catch (e) {
    failure = e;
    doc.status = "failed";
    doc.error = e.message;
  }
  await save("manifest.json", JSON.stringify(doc, null, 2) + "\n");
  if (failure) throw failure;
  return doc;
}
