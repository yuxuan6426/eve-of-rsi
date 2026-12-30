"""Moark Windows CLI. All state stays under this Windows user."""
import argparse, hashlib, json, os, re, secrets, shlex, subprocess, sys, time
from pathlib import Path
_managed_deps=Path(__file__).resolve().parents[1]/'.local'/'vendor'/'deps'
_deps_dir=os.environ.get("MOARK_DEPS",str(_managed_deps)).strip()
if _deps_dir and Path(_deps_dir).is_dir():sys.path.insert(0,_deps_dir)
try:
    import requests
except ImportError:
    requests=None
try:
    import paramiko
except ImportError:
    paramiko=None

HOME=Path(os.environ.get('LOCALAPPDATA',str(Path.home())))/'moark-compute'
BASE='https://api.moark.com/v1/compute/'
def check(ok,msg):
    if not ok: raise ValueError(msg)
def key():
    k=os.getenv('MOARK_API_KEY')
    if not k:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,'Environment') as h:
            k=winreg.QueryValueEx(h,'MOARK_API_KEY')[0]
    check(k.strip(),'missing MOARK_API_KEY')
    return k.strip()
def api(path,body=None,**params):
    check(requests is not None,'missing requests; install requirements.txt into .local/vendor/deps or set MOARK_DEPS')
    with requests.Session() as client:
        client.trust_env=False
        r=client.request('GET' if body is None else 'POST',BASE+path,params=params,json=body,
            headers={'Authorization':'Bearer '+key()},allow_redirects=False,timeout=(8,30))
        check(r.status_code//100==2,'HTTP '+str(r.status_code)+' '+path)
        d=r.json()
        check(isinstance(d,list),'unexpected API response')
        return d
def select(specs,zone='metax',model=25,vram=16):
    matches=[s for s in specs if (s['zone'],s['gpu_model_id'],s['gpu_vram'])==(zone,model,vram)]
    check(len(matches)==1,'spec unavailable or ambiguous, inspect specs')
    return matches[0]
def protect(data,decode=False):
    script="""$ErrorActionPreference='Stop'
    $d=[Convert]::FromBase64String([Console]::In.ReadToEnd())
    [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::METHOD($d,$null,'CurrentUser'))"""
    import base64
    r=subprocess.run(['pwsh','-NoProfile','-NonInteractive','-Command',script.replace('METHOD','Unprotect' if decode else 'Protect')],input=base64.b64encode(data),capture_output=True,check=True)
    return base64.b64decode(r.stdout)
def state(uid):
    check(bool(re.fullmatch('[A-Za-z0-9_-]+',uid)),'bad ID')
    return HOME/(uid+'.dpapi')
def find(uid):
    return next((i for i in api('instances') if i['id']==uid),None)
def action(uid,op):
    rows=api('instances/'+op,{},ids=uid)
    check(any(r.get('id')==uid and r.get('success') for r in rows),op+' rejected')
    for _ in range(30):
        x=find(uid)
        if (op=='delete' and not x) or (op=='shutdown' and (not x or x['status']=='stopped')) or (op=='start' and x and x['status']=='running'):
            print(uid,op,'verified')
            return
        time.sleep(4)
    raise ValueError('unconfirmed '+op+' inspect list')
def cleanup(uid,remove):
    x=find(uid)
    if x and x['status']!='stopped': action(uid,'shutdown')
    if remove:
        if find(uid): action(uid,'delete')
        state(uid).unlink(missing_ok=True)
def create(a):
    spec=select(api('specs'),a.zone,a.model,a.vram)
    check(0<float(spec['hour_price'])<=a.max_rate,'hourly rate exceeds limit')
    images=api('images',zone=a.zone,gpu_model_id=a.model)
    img=next((i for i in images if (i['ident']==a.image if a.image else i['framework'].lower()=='pytorch')),None)
    check(img,'no matching image')
    print(spec['gpu_model'],a.vram,spec['hour_price'],img['ident'],flush=True)
    HOME.mkdir(parents=True,exist_ok=True)
    pw='Az9!'+secrets.token_hex(6)
    blob=protect(pw.encode())
    before={i['id'] for i in api('instances')}
    print('Submitting once. If interrupted inspect list before retry.',flush=True)
    rows=api('instances',dict(zone=a.zone,gpu_model_id=a.model,gpu_vram=a.vram,gpu_num=1,instance_count=1,image_ident=img['ident'],password=pw))
    check(len(rows)==1 and rows[0].get('success'),'creation rejected, inspect list')
    uid=rows[0]['id']
    check(uid not in before,'unexpected existing ID')
    print('created',uid,flush=True)
    try:
        with state(uid).open('xb') as f:f.write(blob)
    except BaseException:
        cleanup(uid,False)
        raise
    return uid
def connect(uid):
    check(paramiko is not None,'missing paramiko; install requirements.txt into .local/vendor/deps or set MOARK_DEPS')
    pw=protect(state(uid).read_bytes(),True).decode()
    for _ in range(75):
        x=find(uid)
        if x and x['status']=='failed': raise ValueError('instance failed')
        if x and x['status']=='running':
            s=x['ssh_props']
            c=paramiko.SSHClient()
            pin=state(uid).with_suffix('.host')
            if pin.exists():c.load_host_keys(str(pin))
            else:c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
            try:
                c.connect(s['ssh_host'],int(s['ssh_port']),s.get('ssh_user') or 'root',pw,timeout=8,banner_timeout=10,auth_timeout=10,look_for_keys=False,allow_agent=False)
                if not pin.exists():c.save_host_keys(str(pin))
                c.get_transport().set_keepalive(20)
                return c
            except (paramiko.BadHostKeyException,paramiko.AuthenticationException):
                c.close()
                raise
            except (OSError,paramiko.SSHException):c.close()
        time.sleep(4)
    raise ValueError('SSH readiness timeout')
def remote(c,cmd,limit=600,stream=False):
    ch=c.get_transport().open_session(timeout=15)
    ch.set_combine_stderr(True)
    ch.settimeout(limit)
    ch.exec_command('bash -lc '+shlex.quote(cmd))
    ch.shutdown_write()
    data=bytearray()
    end=time.monotonic()+limit
    try:
        while True:
            check(time.monotonic()<end,'command timed out')
            if ch.recv_ready():
                b=ch.recv(65536)
                if stream:sys.stdout.buffer.write(b);sys.stdout.buffer.flush()
                else:data.extend(b)
            elif ch.exit_status_ready():break
            else:time.sleep(.05)
        check(ch.recv_exit_status()==0,'remote command failed')
        return data.decode()
    finally:ch.close()
def transfer(c,local,remote_path,upload):
    p=Path(local)
    q=shlex.quote(remote_path)
    check(remote_path.startswith('/') and not any(ord(k)<32 or ord(k)==92 for k in remote_path),'use absolute Linux path')
    with c.open_sftp() as fs:
        fs.get_channel().settimeout(120)
        if upload:
            remote(c,'mkdir -p -- "$(dirname -- '+q+')"')
            tmp=remote_path+'.'+secrets.token_hex(6)
            fs.put(str(p),tmp)
            target=tmp
            source=p
        else:
            check(not p.exists(),'local destination exists')
            p.parent.mkdir(parents=True,exist_ok=True)
            target=remote_path
            source=p.with_name(p.name+'.'+secrets.token_hex(6)+'.part')
            fs.get(target,str(source))
        with source.open('rb') as f:h=hashlib.file_digest(f,'sha256').hexdigest()
        check(remote(c,'sha256sum -- '+shlex.quote(target)).split()[0]==h,'hash mismatch')
        if upload:fs.rename(tmp,remote_path)
        else:source.rename(p)
        print('verified',p,h,flush=True)
        return h
def job(a):
    src=Path(a.src).resolve(strict=True)
    out=Path(a.out).resolve()
    check(src.is_dir() and not out.is_relative_to(src) and not out.exists(),'use new output outside input')
    files=list(src.rglob('*'))
    check(all(not p.is_symlink() and not p.is_junction() and (p.is_dir() or p.is_file()) for p in files),'links unsupported')
    files=[p for p in files if p.is_file()]
    check(files and all(p.name not in ('.env','.git','id_rsa','id_ed25519') and '.git' not in p.parts for p in files),'check staged input')
    for name in a.fetch:
        check(name and not Path(name).drive and not Path(name).is_absolute() and '..' not in Path(name).parts and chr(92) not in name and ':' not in name and name!='verified.json','bad output path')
    out.mkdir(parents=True)
    uid=create(a)
    done=False
    try:
        root='/tmp/moark-'+uid
        with connect(uid) as c:
            for p in files:transfer(c,p,root+'/'+p.relative_to(src).as_posix(),True)
            remote(c,'cd '+root+' && (\n'+a.cmd+'\n)',a.timeout,True)
            hashes={n:transfer(c,out/n,root+'/'+n,False) for n in a.fetch}
            (out/'verified.json').write_text(json.dumps(dict(id=uid,sha256=hashes),indent=2))
            done=True
   
    finally:
        cleanup(uid,done and not a.keep)
def main():
    p=argparse.ArgumentParser()
    subs=p.add_subparsers(dest='op',required=True)
    for op in 'list specs images create run exec put get stop start delete'.split():
        s=subs.add_parser(op)
        if op in ('create','run','images'):
            s.add_argument('--zone',default='metax')
            s.add_argument('--model',type=int,default=25)
        if op in ('create','run'):
            s.add_argument('--vram',type=int,default=16)
            s.add_argument('--max-rate',type=float,default=2.5)
            s.add_argument('--image')
        if op in ('exec','put','get','stop','start','delete'):s.add_argument('id')
        if op in ('put','get'):
            s.add_argument('local')
            s.add_argument('remote')
        if op in ('exec','run'):
            s.add_argument('--cmd',required=True)
            s.add_argument('--timeout',type=int,default=600)
        if op=='run':
            for n in ['src','out']:s.add_argument('--'+n,required=True)
            s.add_argument('--fetch',nargs='+',required=True)
            s.add_argument('--keep',action='store_true')
        if op=='delete':s.add_argument('--confirmed',action='store_true',required=True)
    a=p.parse_args()
    if a.op=='run':return job(a)
    if a.op=='create':return create(a)
    if a.op=='list':
        rows=api('instances')
        print('instances',len(rows))
        for x in rows:print(x['id'],x['status'],x['gpu_model'],x['zone'],state(x['id']).exists())
        return
    if a.op in ('specs','images'):
        for x in api(a.op,**(dict(zone=a.zone,gpu_model_id=a.model) if a.op=='images' else {})):print(json.dumps(x,ensure_ascii=False))
        return
    check(state(a.id).exists(),'unmanaged ID')
    if a.op=='start':return action(a.id,'start')
    if a.op in ('stop','delete'):return cleanup(a.id,a.op=='delete')
    with connect(a.id) as c:
        if a.op=='exec':remote(c,a.cmd,a.timeout,True)
        else:transfer(c,a.local,a.remote,a.op=='put')
if __name__=='__main__':
    try:main()
    except Exception as e:
        print(type(e).__name__,str(e) if type(e)==ValueError else 'check connectivity, credentials and instance status',file=sys.stderr)
        sys.exit(1)
