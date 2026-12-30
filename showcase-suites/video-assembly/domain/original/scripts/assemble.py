"""Build preview and a Jianying-ready media plan from prepared voice and mix."""
import argparse, hashlib, json, math, shutil, subprocess
from pathlib import Path

def read(path): return json.loads(path.read_text(encoding="utf-8-sig"))
def write(path, value): path.write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding="utf-8")
def sha(path):
    with Path(path).open("rb") as stream: return hashlib.file_digest(stream,"sha256").hexdigest()
def fingerprint(value): return hashlib.sha256(json.dumps(value,sort_keys=True,ensure_ascii=False).encode()).hexdigest()

def ff(args):subprocess.run(['ffmpeg','-v','error','-nostdin','-y',*map(str,args)],check=True)
def probe(path):return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))
def subtitle_ffmpeg():
    executable = shutil.which("ffmpeg")
    if not executable:
        raise RuntimeError("FFmpeg with subtitle support is required")
    result = subprocess.run([executable, "-hide_banner", "-h", "filter=subtitles"], capture_output=True)
    if b"force_style" not in result.stdout + result.stderr:
        raise RuntimeError("FFmpeg does not provide the libass subtitles filter")
    return executable
def hlg_to_709_filter(path):
    stream=next(s for s in probe(path)['streams'] if s['codec_type']=='video')
    if stream.get('color_transfer')!='arib-std-b67':return ''
    expected={'color_primaries':'bt2020','color_space':'bt2020nc','color_range':'tv'}
    if any(stream.get(k)!=v for k,v in expected.items()):
        raise ValueError('HLG conversion requires verified BT.2020 non-constant limited-range input tags')
    return 'zscale=primariesin=bt2020:transferin=arib-std-b67:matrixin=bt2020nc:rangein=limited:transfer=linear:npl=100,format=gbrpf32le,tonemap=tonemap=hable:desat=0,zscale=primaries=bt709:transfer=bt709:matrix=bt709:range=limited,format=yuv420p'
def validate_plan(plan,sources):
    assert plan.get('version')==1
    rows=plan['segments'];assert rows and len({r['id'] for r in rows})==len(rows)
    limits=plan.get('duration_range_seconds')
    duration=sum(r['frames']for r in rows)/plan.get('fps',60)
    assert duration>0
    if limits is not None:
        assert isinstance(limits,(list,tuple)) and len(limits)==2
        assert all(type(v) in (int,float) and math.isfinite(v) for v in limits)
        assert 0<limits[0]<=limits[1]
        assert limits[0]<=duration<=limits[1]
    for r in rows:
        assert type(r['frames']) is int and r['frames']>0
        assert bool(r.get('source_id'))!=bool(r.get('image_id'))
        if r.get('source_id'):
            s=sources[r['source_id']];assert 0<=r.get('source_start_us',0)<s['duration_us']
            assert r.get('speed',1)>0
            assert r.get('source_start_us',0)<r.get('source_end_us',s['duration_us'])<=s['duration_us']
            required=r['frames']/plan.get('fps',60)*1e6*r.get('speed',1)
            assert r.get('hold_tail') or r.get('source_start_us',0)+required<=r.get('source_end_us',s['duration_us'])
    return rows
def compose(p, voice, mix, cues):
    p=p.resolve(); eng=p/'engineering'; plan=read(p/'production-plan.json')
    sources={row['id']:row for row in read(p/'sources.json')}
    rows=validate_plan(plan,sources)
    images=plan.get('images',{}); fps=plan.get('fps',60)
    for source in sources.values():
        if sha(source['path'])!=source['sha256']: raise ValueError('Source changed')
    for image in images.values():
        if image['qa']!={'facts':'passed','text':'passed','visual':'passed'} or sha(p/image['path'])!=image['sha256']:
            raise ValueError('Image QA evidence differs')
    out=p/'delivery'; package=out/'剪映导入包'
    eng.mkdir(exist_ok=True)
    for name in ['video','audio','images','subtitles']:(package/name).mkdir(parents=True,exist_ok=True)
    for source,dest in [('dialogue.wav','旁白.wav'),('bgm.wav','音乐.wav'),('mix.wav','混音.wav')]:shutil.copy2(mix/source,package/'audio'/dest)
    shutil.copy2(voice/'captions.srt',package/'subtitles/captions.srt');write(package/'subtitles/cues.json',cues)
    write(p/'state.json',{'stage':'rendering','voice':str(voice)})
    cursor=0;visuals=[]
    for number,r in enumerate(rows,1):
        dest=package/'video'/f'{number:02}-{r["id"]}.mp4';signature=fingerprint({'render_profile':'contain-1080p-hlg709-v2','row':r,'source':sources.get(r.get('source_id')),'image':images.get(r.get('image_id'))});receipt=eng/(r['id']+'.render.json')
        if not (receipt.exists() and dest.exists() and read(receipt).get('signature')==signature and read(receipt).get('sha256')==sha(dest)):
            if r.get('image_id'):
                im=images[r['image_id']];source=p/im['path'];args=['-loop','1','-i',source];vf='scale=1690:950:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:white,fps='+str(fps);shutil.copy2(source,package/'images'/(r['image_id']+source.suffix))
            else:
                source=sources[r['source_id']]['path'];args=['-threads','2','-ss',r.get('source_start_us',0)/1e6,'-i',source];vf=f"trim=duration={(r.get('source_end_us',sources[r['source_id']]['duration_us'])-r.get('source_start_us',0))/1e6},setpts=(PTS-STARTPTS)/{r.get('speed',1)},scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:white,setsar=1,fps={fps}"
                color_filter=hlg_to_709_filter(source)
                if color_filter:vf=vf.replace(',pad=',','+color_filter+',pad=',1)
                if r.get('hold_tail'):vf+=f',tpad=stop_mode=clone:stop_duration={r["frames"]/fps}'
                if r.get('speed',1)!=1:vf+=",drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='"+str(r['speed'])+"x':x=80:y=80:fontsize=50:fontcolor=white:box=1:boxcolor=black@0.5"
            ff([*args,'-vf',vf,'-frames:v',r['frames'],'-an','-c:v','libx264','-preset','fast','-crf','20','-threads','2','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-map_metadata','-1',dest]);write(receipt,{'signature':signature,'sha256':sha(dest)})
        start=round(cursor/fps*1e6);cursor+=r['frames'];visuals.append({'id':r['id'],'path':str(dest.relative_to(package)).replace('\\','/'),'start_us':start,'duration_us':round(cursor/fps*1e6)-start,'volume':0})
    total=round(cursor/fps*1e6)
    draft={'schema_version':2,'project':{'width':1920,'height':1080,'fps':fps},'tracks':[{'id':'picture','type':'video','segments':visuals}]}
    for name,file in [('narration','旁白.wav'),('music','音乐.wav')]:draft['tracks'].append({'id':name,'type':'audio','segments':[{'id':name+'01','path':'audio/'+file,'start_us':0,'duration_us':total,'volume':1}]})
    draft['tracks'].append({'id':'captions','type':'text','segments':[{'id':f'C{i:03}','text':c['display_text'],'start_us':c['start_ms']*1000,'duration_us':(c['end_ms']-c['start_ms'])*1000,'style':{'size':7,'align':1},'clip_settings':{'transform_y':-.85},'border':{'color':[0,0,0],'width':20}} for i,c in enumerate(cues)]});write(package/'draft-plan.json',draft)
    timeline={'fps':fps,'total_frames':cursor,'duration_us':total,'sources':list(sources.values()),'segments':rows,'visuals':visuals,'cues':cues};write(package/'timeline.json',timeline)
    preview=out/'完整预览.mp4';signature=fingerprint({'draft':draft,'visuals':[sha(package/v['path']) for v in visuals],'mix':sha(package/'audio/混音.wav')});pr=eng/'preview.json'
    picture_signature=fingerprint({'visuals':[(v,sha(package/v['path'])) for v in visuals],'cues':cues})
    if not (pr.exists() and preview.exists() and read(pr).get('signature')==signature):
        if pr.exists() and preview.exists() and read(pr).get('picture_signature')==picture_signature:
            temp=eng/'remux.mp4'
            ff(['-i',preview,'-i',package/'audio/混音.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-map_metadata','-1',temp])
            temp.replace(preview);write(pr,{'signature':signature,'picture_signature':picture_signature})
        else:
            (eng/'concat.txt').write_text('\n'.join("file '"+(package/v['path']).as_posix()+"'" for v in visuals)+'\n',encoding='utf-8')
            ff(['-f','concat','-safe','0','-i',eng/'concat.txt','-i',package/'audio/混音.wav','-c:v','copy','-c:a','aac','-map_metadata','-1',eng/'preview-clean.mp4'])
            shutil.copy2(package/'subtitles/captions.srt',eng/'preview.srt')
            subprocess.run([subtitle_ffmpeg(),'-v','error','-nostdin','-y','-i','preview-clean.mp4','-vf',"subtitles=preview.srt:force_style='FontName=Microsoft YaHei,FontSize=20,Outline=1,MarginV=22'",'-c:v','libx264','-preset','fast','-crf','20','-threads','2','-c:a','copy','-map_metadata','-1',str(preview)],cwd=eng,check=True);write(pr,{'signature':signature,'picture_signature':picture_signature})
    return {'draft_plan':str(package/'draft-plan.json'),'timeline':str(package/'timeline.json'),
            'preview':str(preview),'duration_us':total}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    for flag in ("project","voice","music","cues"): parser.add_argument("--"+flag,type=Path,required=True)
    a=parser.parse_args()
    print(json.dumps(compose(a.project,a.voice,a.music,read(a.cues)),ensure_ascii=False))
if __name__=="__main__": main()
