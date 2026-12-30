// Deterministic Foley, score automation and stream-copy delivery. No provider credentials.
import {spawnSync} from "node:child_process";
import {readFileSync,mkdirSync,statSync,existsSync,mkdtempSync,linkSync,rmSync,copyFileSync,constants} from "node:fs";
import {resolve,join,basename,extname,dirname} from "node:path";
import {sha,save,json,version,object} from "./core.mjs";

const rate=48000,tau=2*Math.PI;
const gain=db=>10**(db/20);
const clip=x=>Math.max(0,Math.min(1,x));
function smooth(v){const x=clip(v);return x*x*(3-2*x)}
function check(ok,message){if(!ok)throw Error(message)}
const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
function keys(x,valid){
  object(x,"声音工程");
  for(const k of Object.keys(x))check(valid.split(" ").includes(k),"未知声音参数 "+k);
}
function run(tool,args,input){
  const cmd=process.env["PHYSANIM_"+tool.toUpperCase()]||tool;
  const r=spawnSync(cmd,args,{input,windowsHide:true,timeout:300000,maxBuffer:256*1024**2});
  if(r.error)throw r.error;
  check(r.status===0,tool+" 失败 "+r.stderr.toString().slice(-800));
  return r;
}
const ff=(...args)=>run("ffmpeg",["-nostdin","-hide_banner","-nostats","-n",...args]);
const mov=file=>["-protocol_whitelist","file","-f","mov","-i",resolve(file)];
const wav=file=>["-protocol_whitelist","file","-f","wav","-i",resolve(file)];
const types=["tick","impact","sweep","slide","roll","rise","glass","stop"];
const defaultLength={tick:.23,impact:.48,sweep:.74,slide:1.6,roll:2,rise:1.25,glass:1.24,stop:.31};
const defaultDb={tick:-24,impact:-11,sweep:-28,slide:-28,roll:-29,rise:-27,glass:-23,stop:-21};
export function validatePlan(p){
  keys(p,"version duration fps target seed cues ducks");
  check(p.version===1&&range(p.duration,.4,600)&&range(p.fps,1,120)&&Number.isInteger(p.fps),"声音工程需 0.4–600 秒与整数帧率");
  check(range(p.target??-18,-26,-14)&&Number.isSafeInteger(p.seed??14),"目标响度或种子无效");
  check(Array.isArray(p.cues)&&p.cues.length<=512&&Array.isArray(p.ducks)&&p.ducks.length<=256,"动效或避让窗口无效");
  let work=0;
  for(const c of p.cues){
    keys(c,"at type length db pan to hz label");
    check(types.includes(c.type),"未知动效 "+c.type);
    check(range(c.at,0,p.duration-.005)&&range(c.length,.005,Math.min(60,p.duration-c.at+.00001)),"动效时间越界 "+c.at);
    check(range(c.db??defaultDb[c.type],-60,-6)&&range(c.pan??0,-1,1)&&range(c.to??0,-1,1)&&range(c.hz??680,60,4000),"动效参数越界");
    check(c.label===undefined||typeof c.label==="string"&&c.label.length<240,"动效标签无效");
    work+=c.length;
  }
  for(const d of p.ducks){
    keys(d,"from to db");
    check(range(d.from,0,p.duration)&&range(d.to,d.from+.001,p.duration)&&range(d.db,-24,0),"配乐避让时间或增益无效");
    work+=d.to-d.from;
  }
  check(work<=p.duration*16+30,"声音重叠过多");
  return p;
}
export function plan({scene,model}){
  const {duration,fps}=scene,cues=[],ducks=[];
  for(const e of model.events){
    const label=e.label,at=Math.min(duration-.06,Math.round(e.time*duration*fps)/fps);
    const type=/碰撞|撞击|击中|命中/.test(label)?"impact":/滑动|摩擦|相对运动/.test(label)?"slide":
      /转动|滚动/.test(label)?"roll":/上升|爬升|升高/.test(label)?"rise":
      /揭晓|结论|答案|求得|结果|临界|极值|落点/.test(label)?"glass":/停下|共速|静止/.test(label)?"stop":
      /旋转|切换|展开|对照|俯视|下摆|入射/.test(label)?"sweep":"tick";
    if(cues.length&&at-cues.at(-1).at<.24)continue;
    cues.push({label,at,type,length:Math.min(defaultLength[type],duration-at),db:defaultDb[type],pan:0});
    if(["glass","impact","stop"].includes(type)||/求|能量|守恒|半径|公式/.test(label))
      ducks.push({from:Math.max(0,at-.1),to:Math.min(duration,at+1.35),db:-3});
  }
  return validatePlan({version:1,duration,fps,target:-18,seed:14,cues,ducks});
}
export function synthesize(p){
  validatePlan(p);
  const out=new Float32Array(2*Math.round(rate*p.duration));
  let seed=(p.seed??14)>>>0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
  for(const c of p.cues){
    const first=Math.round(rate*c.at),n=Math.min(out.length/2-first,Math.round(rate*c.length));
    const type=c.type,impact=type==="impact",glass=type==="glass",stop=type==="stop";
    const hz=c.hz??(glass?698:impact?181:stop?482:653);
    const a=new Float32Array(n);
    let low=0,high=0,peak=1e-7;
    for(let i=0;i<n;i++){
      const t=i/rate,x=i/n,noise=random();
      const f=type==="roll"?190:type==="slide"?1320-930*x:type==="rise"?220+1800*x:540+850*x;
      low+=(1-Math.exp(-tau*f/rate))*(noise-low);
      high+=.013*(low-high);
      const tone=(factor,decay)=>Math.sin(tau*t*hz*factor)*Math.exp(-t/decay);
      let value=0;
      if(impact) value=tone(1,.061)+.63*tone(2.29,.04)+.5*tone(5.24,.031)+.85*noise*Math.exp(-t/.008);
      else if(glass)value=tone(1,.29)+.34*tone(2.006,.22)+.14*tone(3.18,.077)+.31*tone(.501,.18);
      else if(stop||type==="tick")value=tone(1,stop?.075:.039)+.29*tone(2.1,.016)+.39*noise*Math.exp(-t/.006);
      else if(type==="slide")value=(low-high)*(1-x)**.86*(.8+.18*Math.sin(78*(2*x-x*x)))*smooth(x/.06);
      else if(type==="roll")value=(low-high)*smooth(x/.4)*smooth((1-x)/.22)*(.85+.14*Math.sin(x*x*243));
      else value=(low-high)*Math.sin(Math.PI*x)**3;
      value*=smooth(t/(glass?.003:.00065))*smooth((n-i-1)/Math.min(n*.22,rate*.08));
      a[i]=value;peak=Math.max(peak,Math.abs(value));
    }
    const amp=gain(c.db??defaultDb[type])/peak;
    for(let i=0;i<n;i++){
      const pan=(c.pan??0)+((c.to??c.pan??0)-(c.pan??0))*smooth(i/n);
      const phase=(pan+1)*Math.PI/4,j=(first+i)*2;
      out[j]+=amp*a[i]*Math.cos(phase);out[j+1]+=amp*a[i]*Math.sin(phase);
    }
  }
  return out;
}
export function videoInfo(file){
  const {streams}=JSON.parse(run("ffprobe",["-v","error","-count_frames","-show_entries",
    "stream=codec_type,codec_name,nb_read_frames,duration,start_time,channels,sample_rate,avg_frame_rate,width,height", "-of","json",...mov(file)]).stdout);
  const v=streams.find(x=>x.codec_type==="video"),audios=streams.filter(x=>x.codec_type==="audio");
  check(v?.codec_name==="h264"&&Number(v.nb_read_frames)>0&&Number(v.duration)>0,"需要有效 H.264 MP4");
  const [n,d]=v.avg_frame_rate.split("/").map(Number);
  return {duration:+v.duration,fps:n/d,frames:+v.nb_read_frames,width:v.width,height:v.height,start:+v.start_time||0,audios};
}
function meter(file,video=false){
  const r=ff(...(video?mov(file):wav(file)),"-vn","-af","loudnorm=I=-18:TP=-1.5:LRA=10:print_format=json","-f","null","-");
  const match=r.stderr.toString().match(/\{[^{}]*"input_i"[^{}]*\}/);
  check(match,"响度测量失败");
  const m=JSON.parse(match[0]);
  check(Number.isFinite(+m.input_i)&&Number.isFinite(+m.input_tp),"声轨静音或短于响度测量窗口");
  return {lufs:+m.input_i,truePeak:+m.input_tp,lra:+m.input_lra};
}
function fingerprint(file){
  return ff("-v","error",...mov(file),"-map","0:v:0","-c","copy","-f","hash","-hash","sha256","-").stdout.toString().trim();
}
export function verifySound(file,source){
  const v=videoInfo(file),a=v.audios[0];
  check(v.audios.length===1&&a.codec_name==="aac"&&+a.sample_rate===rate&&a.channels===2,"需要一条 48 kHz 双声道 AAC");
  check(Math.abs(v.duration-Number(a.duration))<=.025&&Math.abs(Number(a.start_time)-v.start)<=.025,"音画时长或起点偏差超过 25 ms");
  const videoHash=fingerprint(file),levels=meter(file,true);
  if(source)check(fingerprint(source)===videoHash,"封装改变了视频流");
  check(levels.truePeak<=-.5,"编码真峰值过高，请降低母带电平");
  ff("-v","error","-xerror",...mov(file),"-f","null","-");
  return {...v,videoHash,...levels,sha256:sha(readFileSync(file)),passed:true};
}
function decode(file,p){
  const n=Math.round(rate*p.duration);
  check(extname(file).toLowerCase()===".wav","请提供 WAV 原件，其他格式先用 FFmpeg 解码");
  const buf=ff("-v","error",...wav(file),"-t",String(p.duration+.1),"-vn","-ar",String(rate),"-ac","2","-f","f32le","-").stdout;
  check(Math.abs(buf.length/8-n)<=rate*.025,"声轨长度偏差超过 25 ms，请先按画面时长制作或修剪");
  const out=new Float32Array(n*2);
  out.set(new Float32Array(buf.buffer,buf.byteOffset,Math.min(buf.length/4,out.length)));
  return out;
}
function writeWave(file,x){
  const b=Buffer.alloc(44+x.length*3);
  b.write("RIFF");b.writeUInt32LE(b.length-8,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);
  b.writeUInt32LE(rate*6,28);b.writeUInt16LE(6,32);b.writeUInt16LE(24,34);b.write("data",36);b.writeUInt32LE(b.length-44,40);
  let peak=1;
  for(const v of x)peak=Math.max(peak,Math.abs(v));
  check(Number.isFinite(peak),"音频样本无效");
  for(let i=0;i<x.length;i++)b.writeIntLE(Math.round(x[i]*8388607/peak),44+i*3,3);
  save(file,b);
}
function adjust(file,out,db){
  ff("-v","error",...wav(file),"-af","volume="+db+"dB","-ar","48000","-ac","2","-c:a","pcm_s24le",out);
}
export function mux(video,master,out){
  check(!existsSync(out),"输出已存在");
  const meta=videoInfo(video);
  check(!meta.audios.length,"需要无声底片");
  check(meta.duration<=600&&Math.abs(meta.start)<.025,"视频起点或时长不适用");
  mkdirSync(dirname(out),{recursive:true});
  const tmp=mkdtempSync(join(dirname(out),".sound-"));
  try{
    const file=join(tmp,"candidate.mp4");
    ff("-v","error",...mov(video),...wav(master),"-map","0:v:0","-map","1:a:0","-c:v","copy",
      "-c:a","aac","-ar","48000","-ac","2","-b:a","256k","-movflags","+faststart",file);
    const report=verifySound(file,video);
    try{linkSync(file,out)}
    catch(e){
      if(!["EPERM","EACCES","EXDEV","ENOTSUP","ENOSYS"].includes(e.code))throw e;
      copyFileSync(file,out,constants.COPYFILE_EXCL);
    }
    return report;
  }finally{rmSync(tmp,{recursive:true,force:true})}
}
// ASC checkpoints contain only two immutable media objects. Never interpret a path in project JSON.
export function soundPack(video,master,out){
  check(statSync(video).size+statSync(master).size<=24*1024**2-4096,"超过 ASC 输入上限，请用 mix 或直接封装");
  const v=videoInfo(video);
  check(!v.audios.length,"需要无声底片");
  check(v.duration<=600,"影片时长超过上限");
  decode(master,v);meter(master);
  const asset=file=>{const b=readFileSync(file);return {sha256:sha(b),data:b.toString("base64")}};
  const task={kind:"sound-v1",video:asset(video),master:asset(master)};
  unpack(task);
  save(out,json(task));
  return {file:basename(out),video:task.video.sha256,master:task.master.sha256};
}
export function unpack(task,temp){
  keys(task,"kind video master");
  check(task.kind==="sound-v1","声音任务类型无效");
  for(const [k,name] of [["video","source.mp4"],["master","master.wav"]]){
    const x=task[k];
    keys(x,"data sha256");
    check(typeof x.data==="string","缺少媒体");
    const b=Buffer.from(x.data,"base64");
    check(sha(b)===x.sha256,"快照指纹不匹配");
    check(k==="video"?b.toString("ascii",4,8)==="ftyp":
      b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WAVE","快照媒体格式无效");
    if(temp)save(join(temp,name),b);
  }
  return task;
}
export function mix(video,p,dir,options={}){
  validatePlan(p);
  keys(options,"music effects effectsOnly");
  const info=videoInfo(video);
  check(!info.audios.length,"底片已有声音，请先准备单独的无声画面");
  check(Math.abs(info.start)<.025&&Math.abs(info.duration-p.duration)<.025&&Math.abs(info.fps-p.fps)<.001&&
    info.frames===Math.round(p.fps*p.duration),"画面和时间表的帧率、起点或长度不匹配");
  check((!!options.music)!==(options.effectsOnly===true),"请选择 --music 原创配乐.wav 或显式 --effects-only");
  check(!existsSync(dir),"输出目录已存在");
  const {music,effects}=options;
  const bed=music?decode(music,p):null,fx=effects?decode(effects,p):synthesize(p);
  check(!effects||!p.cues.length,"导入完整动效分轨时，时间表 cues 应为空，避免重复触发");
  check(!bed||bed.some(x=>Math.abs(x)>.0001),"配乐为空");
  const at=name=>join(dir,name);
  mkdirSync(dir,{recursive:true});
  const sources=[video,music,effects].filter(Boolean).map(file=>({name:basename(file),sha256:sha(readFileSync(file))}));
  save(at("plan.json"),json(p));
  writeWave(at("effects.wav"),fx);
  const sum=new Float32Array(fx);
  if(bed){
    const env=new Float32Array(bed.length/2);
    for(const {from,to,db} of p.ducks){
      for(let j=Math.max(0,Math.floor((from-.46)*rate));j<Math.min(env.length,(to+.44)*rate);j++)
        env[j]=Math.min(env[j],db*smooth((j/rate-from+.46)/.46)*smooth((to+.44-j/rate)/.44));
    }
    for(let i=0;i<env.length;i++){
      const a=gain(env[i])*smooth(i/(rate*.016))*smooth((env.length-i-1)/(rate*Math.min(.42,p.duration*.12)));
      bed[2*i]*=a;bed[2*i+1]*=a;sum[2*i]+=bed[2*i];sum[2*i+1]+=bed[2*i+1];
    }
    writeWave(at("music.wav"),bed);
  }
  writeWave(at("premix.wav"),sum);
  const m=meter(at("premix.wav")),db=Math.min((p.target??-18)-m.lufs,-2-m.truePeak);
  adjust(at("premix.wav"),at("master.wav"),db);
  const result=mux(video,at("master.wav"),at("lesson.mp4"));
  const report={version,sources,mode:bed?"score+foley":"effects-only",gainDb:db,
    events:p.cues.map(c=>({...c,frame:Math.round(c.at*p.fps)})),...result};
  save(at("sound.json"),json(report));
  return report;
}
