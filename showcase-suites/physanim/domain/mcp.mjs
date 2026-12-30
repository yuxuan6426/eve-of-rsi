/** Optional stdio host. No automatic registration or shell execution.
 * Project calls accept inert JSON only. Outputs are created exclusively.
 */
import { createInterface } from "node:readline";
import { realpathSync, lstatSync, statSync } from "node:fs";
import { join, resolve, relative, isAbsolute, sep, extname } from "node:path";
import {
  version,
  formats,
  lib,
  prepare,
  summary,
  deliver,
  read,
} from "./core.mjs";
import { doctor } from "./render.mjs";
import { plan, mix, verifySound } from "./sound.mjs";
const root = realpathSync(resolve(process.argv[2] || "."));
if (!statSync(root).isDirectory()) throw Error("请指定项目目录");
function child(name) {
  if (
    typeof name !== "string" ||
    !name ||
    name.length > 512 ||
    isAbsolute(name) ||
    name.includes(":") ||
    name.includes("\0")
  )
    throw Error("需要工程相对路径");
  const file = resolve(root, name),
    rel = relative(root, file);
  if (!rel || rel.startsWith("..") || isAbsolute(rel))
    throw Error("输出必须位于指定项目内");
  let check = root;
  for (const part of rel.split(sep)) {
    if (part.startsWith(".") || part.endsWith(".") || part.endsWith(" "))
      throw Error("目录与文件名无效");
    check = join(check, part);
    if (lstatSync(check, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error("路径含符号链接");
  }
  return file;
}
const field = {
  type: "object",
  description: "完整工程 JSON，含 version:1、kind、params",
};
const tools = [
  ["physanim_doctor", "核验字体和渲染环境", {}],
  [
    "physanim_example",
    "取内置工程；此后可改参数调用 solve 或 render",
    {
      name: {
        type: "string",
        enum: [
          "helix",
          "motion",
          "interference",
          "pendulum",
          "projectile",
          "rotor",
          "optics",
          "sequence",
        ],
      },
    },
  ],
  ["physanim_solve", "计算数值和分镜事件", { scene: field }],
  [
    "physanim_render",
    "生成单一成果文件，路径相对项目目录，支持 " + formats.join(" "),
    { scene: field, output: { type: "string" } },
  ],
  ["physanim_soundplan","从工程事件建立可编辑声音时间表",{scene:field}],
  ["physanim_mix","混合项目内无声 MP4、WAV 配乐与动效时间表，写入新目录",{
    video:{type:"string"},music:{type:"string"},plan:{type:"object"},output:{type:"string"}
  }],
  ["physanim_verify_sound","复核有声 MP4 及其无声底片的视频流",{
    video:{type:"string"},source:{type:"string"}
  }],
].map(([name, description, properties]) => ({
  name,
  description,
  inputSchema: {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  },
}));
const reply = (data) => process.stdout.write(JSON.stringify(data) + "\n");
async function call({ name, arguments: a = {} }) {
  if (name === "physanim_doctor") return doctor();
  if (
    name === "physanim_example" &&
    tools[1].inputSchema.properties.name.enum.includes(a.name)
  )
    return read(join(import.meta.dirname, "examples", a.name + ".json"));
  if (name === "physanim_solve") return summary(prepare(a.scene));
  if(name==="physanim_soundplan")return plan(prepare(a.scene));
  if(name==="physanim_mix")return mix(child(a.video),a.plan,child(a.output),{music:child(a.music)});
  if(name==="physanim_verify_sound")return verifySound(child(a.video),child(a.source));
  if (name === "physanim_render") {
    const path = child(a.output);
    if (!formats.includes(extname(path).slice(1).toLowerCase()))
      throw Error("扩展名无效");
    return {
      output: a.output,
      verification: await deliver(prepare(a.scene), path),
    };
  }
  throw Error("工具或样例名无效");
}
const protocol = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
for await (const raw of createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
})) {
  let msg;
  try {
    msg = JSON.parse(raw);
    if (!Object.hasOwn(msg, "id")) continue;
    const { method, id, params = {} } = msg;
    let result;
    if (method === "initialize")
      result = {
        protocolVersion: protocol.includes(params.protocolVersion)
          ? params.protocolVersion
          : protocol[0],
        capabilities: { tools: {} },
        serverInfo: { name: "physanim", version },
      };
    else if (method === "tools/list") result = { tools };
    else if (method === "ping") result = {};
    else if (method === "tools/call") {
      try {
        result = {
          content: [{ type: "text", text: JSON.stringify(await call(params)) }],
        };
      } catch (e) {
        result = {
          isError: true,
          content: [{ type: "text", text: e.message }],
        };
      }
    } else {
      reply({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: "Unknown method" },
      });
      continue;
    }
    reply({ jsonrpc: "2.0", id, result });
  } catch (e) {
    reply({
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32700, message: "Invalid JSON" },
    });
  }
}
