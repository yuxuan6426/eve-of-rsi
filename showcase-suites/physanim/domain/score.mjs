import {mix,validatePlan} from './sound.mjs'
import {resolveCapability} from '../lib/resolve.mjs'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

export function route(f){
 const provider=f.provider??(f.music?'wav':'local')
 assert(['local','wav','sound'].includes(provider),'provider: local | wav | sound')
 assert([f.brief,f.score,f.music].filter(Boolean).length===1,'choose exactly one of --brief, --score or --music')
 if(provider==='local')assert(!f.music,'local requires --brief or --score')
 else assert(f.music&&!f.studio&&!f.config,'supply the finished WAV via --music, without studio settings')
 return provider
}
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
export function scoreMovie(video,plan,dir,f){
 const provider=route(f)
 validatePlan(plan)
 assert(!existsSync(dir),'Use a new output directory')
 const source=resolve(f.brief||f.score||f.music)
 const receipt={provider,inputSha256:hash(source)}
 let music=source
 if(provider==='local'){
  const explicitRoot=f.studio||process.env.PHYSANIM_MUSIC_ROOT||''
  let cli=''
  if(explicitRoot){
   cli=join(resolve(explicitRoot),'domain/cue.mjs')
  }else{
   const cap=resolveCapability(join(import.meta.dirname,'..'),{contract:'asc.audio.music-cue@1'})
   if(cap.available&&cap.entryPath)cli=cap.entryPath
  }
  assert(cli&&existsSync(cli),'Resolve asc.audio.music-cue@1 via workspace music-production, set --studio / PHYSANIM_MUSIC_ROOT, or pass WAV via --music.')
  if(f.brief)assert(JSON.parse(readFileSync(source)).duration===plan.duration,'brief duration must equal plan duration')
  mkdirSync(dir)
  const args=[cli,f.brief?'brief':'score',source,join(dir,'studio')]
  if(f.config)args.push(resolve(f.config))
  receipt.studio=JSON.parse(execFileSync(process.execPath,args,{windowsHide:true,encoding:'utf8'}))
  music=receipt.studio.master
  receipt.rendererSha256=hash(cli)
 }else mkdirSync(dir)
 receipt.wavSha256=hash(music)
 writeFileSync(join(dir,'source.json'),JSON.stringify(receipt,null,2),{flag:'wx'})
 const report=mix(video,plan,join(dir,'mix'),{music,effects:f.effects})
 return {provider,film:join(dir,'mix/lesson.mp4'),passed:report.passed,lufs:report.lufs,truePeak:report.truePeak}
}
