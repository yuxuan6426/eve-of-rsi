import {randomUUID} from "node:crypto";
import {cinema} from "./cinema.mjs";

export function summarize(rows,scene,screen,distance){
  const view=cinema(0).viewing({width:scene.width,height:scene.height,screen,distance});
  let ink=Infinity,sub=Infinity,stroke=Infinity,contrast=Infinity,peak=0,reported=0;
  const breaks=[],holds=new Map(),active=new Map();
  for(let i=0;i<rows.length;i++){
    const {labels,lines}=rows[i];
    if(!Array.isArray(labels))continue;
    reported++;
    const seen=new Set();
    peak=Math.max(peak,labels.length);
    for(const z of lines||[])if(z>0)stroke=Math.min(stroke,z);
    labels.forEach((m,j)=>{
      if(m.ink>0)ink=Math.min(ink,m.ink);
      if(m.sub>0)sub=Math.min(sub,m.sub);
      if(m.contrast>0)contrast=Math.min(contrast,m.contrast);
      if(m.role==="result"){
        seen.add(m.str);
        const run=(active.get(m.str)||0)+1;
        active.set(m.str,run);
        holds.set(m.str,Math.max(run,holds.get(m.str)||0));
      }
      if(!Array.isArray(m.box))return;
      const [x,y,X,Y]=m.box;
      if(x<0||y<0||X>scene.width||Y>scene.height)breaks.push([i,m.str,"edge"]);
      for(let k=0;k<j;k++){
        const box=labels[k].box;
        if(!box)continue;
        const [a,b,A,B]=box;
        if(x<A&&X>a&&y<B&&Y>b)breaks.push([i,m.str,labels[k].str]);
      }
    });
    for(const key of active.keys())if(!seen.has(key))active.delete(key);
  }
  const px=v=>Number.isFinite(v)?{px:v,mm:v*1000*screen/scene.width,arcmin:view.angle(v)}:null;
  return {screen,distance,frames:rows.length,reported,
    status:reported!==rows.length||!Number.isFinite(ink)?"unmeasured":breaks.length?"review":"measured",
    smallestInk:px(ink),smallestScript:px(sub),thinnestLine:px(stroke),
    minimumSourceContrast:Number.isFinite(contrast)?contrast:null,peakLabels:peak,
    longestContinuousSeconds:Object.fromEntries([...holds].map(([k,v])=>[k,v/scene.fps])),
    conflicts:breaks.length,firstConflicts:breaks.slice(0,20)};
}

function setup(draw,content){
  const {scene,model,screen,distance}=content;
  const $=id=>document.getElementById(id);
  const c=$("lesson"),box=$("stage"),seek=$("seek");
  c.width=scene.width;c.height=scene.height;
  $("width").value=screen;$("distance").value=distance;
  seek.max=Math.round(scene.duration*scene.fps)-1;
  const num=id=>Math.max(.001,Number($(id).value));
  let raf=0,origin=0,full=false;
  function position(){
    const cm=num("width")*num("eye")/num("distance");
    const width=cm*300/num("ruler");
    const room=Math.max(280,window.innerWidth-42);
    const desired=full?Math.min(room,.63*window.innerHeight*scene.width/scene.height):width;
    c.style.width=Math.min(room,desired)+"px";
    c.style.filter=($("wash").checked?"contrast(.57) brightness(1.17) ":"")+
      ($("soft").checked?"blur("+(.00115*Math.min(room,desired))+"px)":"");
    $("note").textContent=full?"原图适配窗口":width>room?"视角超出窗口，已缩小。请换大屏或调近眼距。":
      "等效画面宽 "+cm.toFixed(1)+" cm　·　水平视角 "+(360/Math.PI*Math.atan(num("width")/(2*num("distance")))).toFixed(1)+"°";
    $("full").setAttribute("aria-pressed",String(full));
    for(const el of document.querySelectorAll("[data-d]"))
      el.setAttribute("aria-pressed",String(!full&&num("distance")===Number(el.dataset.d)));
  }
  function frame(value){
    seek.value=String(Math.round(value));
    const u=Number(seek.value)/Number(seek.max);
    c.getContext("2d").reset();draw(c,u,model,scene);
    $("clock").textContent=(u*scene.duration).toFixed(1)+" / "+scene.duration+" s";
  }
  function pause(){cancelAnimationFrame(raf);raf=0;$("play").textContent="播放"}
  function loop(now){
    const n=(now-origin)*scene.fps/1000;
    frame(n);if(n>=Number(seek.max))pause();else raf=requestAnimationFrame(loop);
  }
  $("play").onclick=()=>{
    if(raf)return pause();
    if(seek.value===seek.max)frame(0);
    origin=performance.now()-Number(seek.value)/scene.fps*1000;
    $("play").textContent="暂停";raf=requestAnimationFrame(loop);
  };
  seek.oninput=()=>{pause();frame(seek.value)};
  for(const el of document.querySelectorAll("input[type=number]"))
    el.onchange=()=>{if(!el.checkValidity()||!el.value)return el.reportValidity();full=false;position()};
  for(const el of document.querySelectorAll("[data-d]"))el.onclick=()=>{
    $("distance").value=el.dataset.d;full=false;position()
  };
  for(const el of document.querySelectorAll("input[type=checkbox]"))el.onchange=position;
  $("full").onclick=()=>{full=!full;position()};
  for(const event of model.events){
    const b=document.createElement("button");b.textContent=event.label;
    b.onclick=()=>{pause();frame(event.time*Number(seek.max))};$("events").append(b);
  }
  box.onclick=()=>$("play").click();
  window.addEventListener("resize",position);position();frame(scene.at*Number(seek.max));
}
export function projection({scene,model,code},screen=3,distance=12){
  cinema(0).viewing({screen,distance});
  if(/<\/script/i.test(code))throw Error("绘图代码不能嵌入页面");
  const data=JSON.stringify({scene,model,screen,distance}).replaceAll("<","\\u003c");
  const nonce=randomUUID();
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'">
<title>课堂投影 · 观看距离预览</title>
<style>
*{box-sizing:border-box}body{max-width:1440px;margin:auto;padding:16px 20px;font:18px/1.5 "Times New Roman",SimSun;color:#161616}
h1{font-weight:400;font-size:26px;margin:0 auto 12px 0}nav{display:flex;align-items:center;flex-wrap:wrap;gap:9px;justify-content:center}
button,input{font:inherit;color:inherit;accent-color:#a00}button,input[type=number]{padding:4px 10px;background:white;border:1px solid #bbb;border-radius:4px}button{cursor:pointer}
button[aria-pressed=true],#play{background:#171717;color:white}input[type=number]{width:82px}#seek{flex:1;min-width:130px}
#stage{display:grid;place-items:center;min-height:32vh;background:#eee;margin:14px 0 4px;padding:12px 0;overflow:hidden}
canvas{display:block;cursor:pointer}#note{margin:6px auto 12px;text-align:center}#events{margin:14px 0}
details{border-top:1px solid #ccc;padding-top:12px}summary{cursor:pointer}
#rule{max-width:none;width:300px;border:solid #aa0000;border-width:0 2px 2px;height:15px;margin:13px 0}
</style><h1>课堂投影　·　观看距离预览</h1>
<nav><button id="full">原图</button><button data-d="4">前排 4 m</button><button data-d="8">中排 8 m</button><button data-d="12">后排 12 m</button>
<label>幕宽 m <input id="width" type="number" min=".1" max="40" step="any" required></label>
<label>距离 m <input id="distance" type="number" min=".1" max="100" step="any" required></label>
<label><input type="checkbox" id="wash">低对比度</label><label><input type="checkbox" id="soft">轻微失焦</label></nav>
<div id="stage"><canvas id="lesson"></canvas></div><div id="note"></div>
<nav><button id="play">播放</button><input type="range" id="seek" min="0" step="1" aria-label="播放位置"><span id="clock"></span></nav>
<nav id="events"></nav><details open><summary>校准屏幕比例</summary>
<div id="rule"></div>用直尺量红线两端的距离，修改下方读数。缩放页面或换屏后需要重测。
<nav><label>红线实长 cm <input id="ruler" type="number" value="7.94" min="1" max="50" required step="any"></label>
<label>眼睛距本屏 cm <input id="eye" type="number" value="60" min="10" max="500" required step="any"></label></nav>
<p>初值按 96 CSS 像素每英寸估算。校准后模拟正对幕布时的视角。低对比度和失焦用于压力测试，实际光照、视力和投影清晰度仍需现场确认。</p></details>
<script nonce="${nonce}">(${setup.toString()})((${code}),${data})</script></html>`;
}
