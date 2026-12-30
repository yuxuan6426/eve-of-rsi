import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cinema} from './cinema.mjs'
import {prepare,normalize} from './core.mjs'
import {render,inspectComposition} from './render.mjs'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {summarize,projection} from './projector.mjs'
test('可见性参数、对比度和观看视角',()=>{
 const {viewing}=cinema(0)
 assert.equal(viewing().result,118)
 assert.equal(viewing().contrast('#000000'),21)
 assert.ok(viewing({distance:4}).angle(64)>viewing({distance:12}).angle(64))
 assert.throws(()=>viewing({screen:0}))
 assert.throws(()=>viewing({mode:'other'}))
 assert.deepEqual(['mobile','desktop','classroom','lecture'].map(mode=>viewing({mode}).vector),[7,7,10,13])
})
test('投影回执区分缺测、冲突与可见时长',()=>{
 const scene={width:1920,height:1080,fps:60}
 const m={role:'result',str:'T',ink:64,sub:32,box:[6,7,69,80]}
 const good={labels:[m],lines:[6]}
 const r=summarize([good,good,{labels:[]},good],scene,3,12)
 assert.equal(r.longestContinuousSeconds.T,2/60)
 assert.equal(r.smallestInk.mm,100)
 assert.equal(r.smallestScript.mm,50)
 assert.equal(r.status,'measured')
 assert.equal(summarize([{}],scene,3,12).status,'unmeasured')
 assert.equal(summarize([{labels:[m,m]}],scene,3,12).status,'review')
})
test('投影预览保留数据与代码边界',()=>{
 const p={scene:{title:'</script><img src=x>'},model:{},code:'function draw(){}'}
 assert(!projection(p).includes('<img src=x>'))
 assert.throws(()=>projection({...p,code:'</script>'}))
})
test('CLI 新工程默认画幅、显式覆盖与双画幅独立导出',t=>{
  const dir=mkdtempSync(join(tmpdir(),'physanim-pair-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const cli=(...args)=>JSON.parse(execFileSync(process.execPath,[join(import.meta.dirname,"cli.mjs"),...args],{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']}))
  cli('init','helix','a.json')
  cli('init','helix','b.json','--size','1080x1920')
  assert.equal(cli('solve','a.json').height,1440)
  assert.equal(cli('solve','b.json').height,1920)
  const result=cli('pair','a.json','out','--formats','png','--duration','1')
  assert.deepEqual(result.files.map(x=>[x.width,x.height]),[[1080,1440],[1920,1080]])
  assert.throws(()=>cli('pair','a.json','out','--formats','png'))
})
test('画幅包围盒、轨迹聚焦、避让与四格对照',()=>{
  for(const [width,height] of [[1080,1440],[1920,1080]]){
    const l=cinema(0).layout(width,height,40)
    const fit=l.fit([[0,0],[10,10]])
    assert.equal(fit.scale,100)
    assert.equal(l.wide,width>height)
    assert.equal(l.grid(2,2,20).length,4)
    l.reserve('图形',[80,80,150,150])
    assert.deepEqual(l.label('公式',80,32,[[90,90],[360,400]]),[360,400])
    assert.equal(l.issues.length,0)
    l.label('越界',80,32,[[0,0]])
    assert.equal(l.inspect([[0,0],[1,1]]).issues.length,2)
    assert.throws(()=>l.fit([[1,1]]))
  }
})
test('构图扫描区分未测量、越界与合格',async()=>{
  const scene={version:1,width:320,height:240,duration:1,fps:3}
  const solve=()=>({answer:{},events:[{time:0,label:'起点'}],columns:['x'],samples:[[1]]})
  const draw=function(c,u,m,s,k){
    const l=k.layout(c.width,c.height)
    l.label('动点',15,20,[[s.params.bad?0:160,120]])
    return l.inspect([[30,30],[290,210]])
  }
  for(const bad of [true,false]){
    const r=await inspectComposition(prepare({...scene,params:{bad}},{solve,draw}))
    assert.equal(r.status,bad?'review':'clear')
    assert.equal(r.measured,4)
  }
  assert.equal((await inspectComposition(prepare(scene,{solve,draw:()=>{}}))).status,'unmeasured')
})
test('平滑变速的端点、单调性与插值',()=>{
  const {ease,ramp,sample}=cinema(1)
  assert.equal(ease(0,2),.5)
  assert.equal(sample([0,3,10],.75),6.5)
  assert.equal(sample([[0,3],[1,7]],.5,1),5)
  for(const [up,down] of [[.25,.2],[0,0],[.5,.5],[0,1]]){
    let p=0
    for(let i=-10;i<=1010;i++){
      const v=ramp(0,1,up,down,i/1000)
      assert(v>=p-1e-12 && v<=1+1e-12)
      p=v
    }
    assert.equal(p,1)
  }
  assert.throws(()=>ramp(0,1,.7,.4))
  assert.throws(()=>ease(1,0))
})
test('采样参数边界和旧工程默认值',()=>{
  const project={version:1,kind:'helix'}
  assert.equal(normalize(project).samples,1)
  for(const v of [{samples:3},{samples:0},{shutter:361},{shutter:-1}]){
    assert.throws(()=>normalize({...project,...v}))
  }
})
test('运动曝光平均与静止像素，HTML 与视频都能调用镜头函数',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'physanim-motion-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const plugin={
    solve(){return {answer:{},events:[{time:0,label:'开始'}],columns:['x'],samples:[[0],[1]]}},
    draw:function draw(c,u,m,s,k){
      const g=c.getContext('2d')
      g.fillStyle='white';g.fillRect(0,0,128,128)
      k.camera(g,0,0,1,0,0)
      g.fillStyle='black'
      if(k.t<.5)g.fillRect(0,0,64,128)
    }
  }
  for(const n of [1,8]){
    const payload=prepare({version:1,width:128,height:128,duration:1,fps:3,samples:n},plugin)
    const path=join(dir,n+'.mp4')
    assert.equal((await render(payload,path)).frames,3)
    const b=execFileSync(process.env.PHYSANIM_FFMPEG||'ffmpeg',['-loglevel','error','-i',path,'-pix_fmt','gray','-f','rawvideo','-'])
    const value=x=>b[128*128+64*128+x]
    assert(value(94)>245)
    assert(n===1 ? value(32)>245 : Math.abs(value(32)-128)<10)
    if(n===8)assert.equal((await render(payload,join(dir,'motion.html'))).frames,3)
  }
})
