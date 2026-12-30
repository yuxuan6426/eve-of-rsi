"""Model in millimetres and verify exported geometry before publishing."""
import argparse, hashlib, json, math, struct, subprocess, sys, tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import preview

BIN = Path(sys.argv[1])
DEMO = Path(__file__).with_name('flange.sculta')

def run(*args, data=None, mcp=False):
    p = subprocess.run([BIN / ('sculta-mcp.exe' if mcp else 'sculta.exe'), *args],
                       input=data, capture_output=True, encoding='utf-8', timeout=75)
    if p.returncode:
        raise ValueError((p.stderr or p.stdout)[-2000:])
    return p.stdout

def require(ok, detail):
    if not ok:
        raise ValueError(detail)

def inspect(file):
    doc = json.loads(run('inspect','--unit','mm','--json',file))
    obj = doc['invariants']
    require(doc['ok'] and obj['watertight'] and obj['consistent_winding'] and obj['volume'] > 0
            and not any(obj[k] for k in ('boundary_edges','degenerate_faces','nan_verts',
                                         'non_manifold_edges','non_manifold_verts')), str(obj))
    return obj, doc['features'].get('cylinders',[])

def confirm_flange(obj, cylinders):
    require(obj['genus']==9 and obj['components']==1 and
            all(abs(x-y)<.001 for x,y in zip(obj['size'],(100,100,30))), 'Flange size/topology mismatch')
    bores = [c for c in cylinders if c['kind']=='bore']
    for dia,h,z,count,r in [(8,6.5,3.25,8,38),(13,3.5,8.25,8,38),(24,24,12,1,0),(32,5,26.5,1,0)]:
        pts = [c['center'] for c in bores if abs(c['diameter']-dia)<.001 and abs(c['height']-h)<.001]
        require(len(pts)==count and all(any(math.dist(p,(r*math.cos(i*math.tau/count),
                r*math.sin(i*math.tau/count),z))<.001 for p in pts) for i in range(count)),f'Bore mismatch Ø{dia}')

def mcp_test(code):
    reqs = [('initialize',dict(protocolVersion='2024-11-05',capabilities={},clientInfo=dict(name='asc',version='1'))),
            ('notifications/initialized',{}),('tools/list',{}),
            ('tools/call',dict(name='eval',arguments=dict(code='units("mm")\n'+code,strict=True)))]
    data = ''.join(json.dumps(dict(jsonrpc='2.0',method=m,params=p,**({} if i==1 else {'id':i})))+'\n'
                   for i,(m,p) in enumerate(reqs))
    res = {r['id']:r['result'] for r in map(json.loads,run(data=data,mcp=True).splitlines())}
    require({'eval','inspect','tx','export'} <= {t['name'] for t in res[2]['tools']},'MCP tools')
    require(not res[3].get('isError') and 'g=9 ' in res[3]['content'][0]['text'],'MCP flange')
    return res[0]['serverInfo']

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    sub = cli.add_subparsers(dest='action',required=True)
    b = sub.add_parser('build')
    b.add_argument('source',type=Path)
    b.add_argument('destination',type=Path)
    b.add_argument('--size',type=int,default=1200,choices=range(256,4097),metavar='256..4096')
    preview.options(b)
    v = sub.add_parser('preview', help='Package an existing self-contained GLB as HTML')
    v.add_argument('source',type=Path)
    v.add_argument('--output',type=Path)
    preview.options(v)
    sub.add_parser('selftest').add_argument('destination',type=Path)
    sub.add_parser('single').add_argument('output',type=Path)
    args = cli.parse_args(sys.argv[2:])
    if args.action == 'preview':
        print(json.dumps(preview.render(args),ensure_ascii=False))
        return
    single = args.action=='single'
    code = (sys.stdin.read() if single else getattr(args,'source',DEMO).read_text(encoding='utf-8-sig'))
    base = ['eval','--unit','mm','--strict','--no-fs','--scene','--json']
    if single:
        require(not args.output.exists(),'Choose new GLB')
        run(*base,'--out',args.output,'-',data=code)
        inspect(args.output)
        return
    dest = args.destination.resolve()
    require(not dest.exists(),'Choose an unused output directory')
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        folder = Path(tmp)/'result'
        folder.mkdir()
        stem = args.source.stem if args.action=='build' else 'flange'
        def f(ext): return folder/(stem+'.'+ext)
        f('sculta').write_bytes(code.encode('utf8'))
        size = str(getattr(args,'size',384))
        result = json.loads(run(*base,'--out',f('glb'),'--out',f('stl'),'--draw',f('svg'),
                          '--view','iso','--render',f('png'),'--size',size,f('sculta')))
        require(result['ok'] and not result['boolean_approximate'],'Model failed strict check')
        run('render','--no-fs','--strict','--scene','--unit','mm','--view','quad',
            '--size',size,'--out',f('quad.png'),f('sculta'))
        report = dict(engine=run('--version').strip(),unit='mm',warnings=result.get('warnings',[]))
        demo = code==DEMO.read_text(encoding='utf8')
        for fmt in ('stl','glb'):
            obj,cylinders = inspect(f(fmt))
            if demo: confirm_flange(obj,cylinders)
            report[fmt] = obj
        a,b = report['stl'],report['glb']
        require(math.isclose(a['volume'],b['volume'],rel_tol=1e-4) and
                math.dist(a['size'],b['size'])<max(.001,max(a['size'])*1e-5),'GLB / STL dimensions or volume mismatch')
        if demo: report['verified_bores_mm'] = dict(center=24,through=8,count=8,pcd=76,counterbore=13,depth=3.5)
        for ext in ['png','quad.png']:
            raw = f(ext).read_bytes()
            require(raw.startswith(b'\x89PNG\r\n\x1a\n') and b'IEND' in raw[-12:], 'Invalid PNG')
            report[ext]=struct.unpack('>II',raw[16:24])
        require(ET.parse(f('svg')).getroot().tag.endswith('svg'),'Bad blueprint')
        if args.action=='selftest': report['mcp']=mcp_test(code)
        report['preview'] = preview.make_page(f('glb'), f('html'), getattr(args,'title',None), getattr(args,'note',''), code)
        report['sha256']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(folder.iterdir())}
        contents=json.dumps(report,indent=2)
        f('json').write_text(contents+'\n',encoding='utf8')
        folder.rename(dest)
        if args.action == 'build':
            report['browser'] = preview.launch(dest/f('html').name, report['preview'], args.no_open)
        print(json.dumps(report,indent=2,ensure_ascii=False))
if __name__=='__main__':
    try: main()
    except Exception as e: sys.exit(str(e))
