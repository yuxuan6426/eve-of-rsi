import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {existsSync,mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {plan,mix,validatePlan,synthesize,mux,soundPack,unpack,verifySound} from "./sound.mjs";
import {steps} from "./adapter.mjs";
import {sha} from "./core.mjs";
const source={scene:{duration:2,fps:30},model:{events:[
  {time:.1,label:"释放"},{time:.39,label:"弹性碰撞"},{time:.85,label:"结论"}]}};
test("声画事件按帧定位、末尾裁切与时间表边界",()=>{
  const p=plan(source);
  assert.equal(p.cues[1].type,"impact");
  assert.equal(p.cues[1].at,23/30);
  assert.equal(p.cues.at(-1).at+p.cues.at(-1).length,2);
  assert.equal(p.ducks.length,2);
  for(const patch of [{type:"custom"},{at:-1},{pan:2},{length:5},{file:"local"}])
    assert.throws(()=>validatePlan({...p,cues:[{...p.cues[0],...patch}]}));
  assert.throws(()=>validatePlan({...p,ducks:[{from:1,to:.9,db:-2}]}));
});
test("八类动效可重现，声像、起始静默与参数生效",()=>{
  for(const type of ["tick","impact","sweep","slide","roll","rise","glass","stop"]){
    const p={...plan(source),cues:[{at:.5,length:.15,type,pan:-1}]};
    const a=synthesize(p);
    assert.deepEqual(a,synthesize(p));
    assert(!a.slice(0,48000).some(Boolean));
    assert(a.some(v=>v>.001));
    assert(!a.some((v,i)=>i%2&&v!==0));
  }
});
test("音轨混合、MCP 工程边界、AAC 核验、ASC 快照恢复",async t=>{
  const temp=mkdtempSync(join(tmpdir(),"声画 test "));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const f=name=>join(temp,name);
  const ff=(...args)=>execFileSync(process.env.PHYSANIM_FFMPEG||"ffmpeg",["-v","error","-f","lavfi","-i",...args],{windowsHide:true});
  ff("testsrc2=size=192x108:duration=2:rate=30","-c:v","libx264",f("video.mp4"));
  ff("anoisesrc=color=pink:duration=2:sample_rate=48000:amplitude=0.1:seed=123","-ac","2",f("bed.wav"));
  ff("anullsrc=d=1",f("short.wav"));
  const p=plan(source),video=f("video.mp4"),music=f("bed.wav");
  assert.throws(()=>verifySound(video),/AAC/);
  assert.throws(()=>mix(video,p,f("no"),{}),/music/);
  assert.throws(()=>mix(video,p,f("no"),{music:f("short.wav")}),/长度/);
  assert.throws(()=>mux(video,f("short.wav"),f("reject.mp4")),/时长/);
  assert(!existsSync(f("reject.mp4")));
  const a=mix(video,p,f("out"),{music});
  assert.equal(a.frames,60);assert.equal(a.passed,true);
  assert(a.lufs<-12&&a.truePeak<=-.5);
  assert.throws(()=>mix(video,p,f("out"),{music}),/已存在/);
  soundPack(video,f("out/master.wav"),f("job.json"));
  let bytes=readFileSync(f("job.json"));
  const bad=JSON.parse(bytes);bad.master.sha256="bad";
  assert.throws(()=>unpack(bad),/指纹/);
  for(const step of steps)bytes=Buffer.from(await step.run(bytes,{temp}));
  assert.equal(sha(bytes),a.sha256);
  const requests=[["physanim_soundplan",{scene:{kind:"optics",version:1}}],
    ["physanim_mix",{video:"video.mp4",music:"bed.wav",plan:p,output:"mcp"}],
    ["physanim_verify_sound",{video:"mcp/lesson.mp4",source:"video.mp4"}],
    ["physanim_mix",{video:"video.mp4",music:"../bed.wav",plan:p,output:"bad"}]];
  const input=requests.map(([name,args],id)=>JSON.stringify({jsonrpc:"2.0",id,method:"tools/call",params:{name,arguments:args}})).join("\n")+"\n";
  const res=execFileSync(process.execPath,[join(import.meta.dirname,"mcp.mjs"),temp],{input,encoding:"utf8",windowsHide:true}).trim().split("\n").map(s=>JSON.parse(s).result);
  assert(JSON.parse(res[0].content[0].text).cues.length);
  assert(JSON.parse(res[1].content[0].text).passed);
  assert(JSON.parse(res[2].content[0].text).passed);
  assert(res[3].isError);
});
