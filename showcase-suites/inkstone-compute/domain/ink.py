"""InkStone CLI. Windows user credentials are passed only to the official login."""
import hashlib,json,os,re,shutil,subprocess,sys,time,winreg
from pathlib import Path
def _resolve_ctl():
    override=os.environ.get('INKSTONE_CTL_BIN','').strip()
    if override:return Path(override)
    managed=Path(__file__).resolve().parents[1]/'.local'/'vendor'/'bin'/'discovery-ctl.exe'
    if managed.is_file():return managed
    found=shutil.which('discovery-ctl')
    return Path(found) if found else managed
exe=_resolve_ctl()
cfg=Path(os.environ['LOCALAPPDATA'])/'inkstone-compute'
expected='f591c22673ae60fe7300e1ecf292f443d45905cf52803fb8faf0bdef673cf0c6'
def require(ok,msg):
    if not ok: raise RuntimeError(msg)
def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def invoke(args,login=False):
    require(digest(exe)==expected,'CLI missing or changed')
    env={k:v for k,v in os.environ.items() if not k.startswith('DISCOVERY_')}
    cmd=[exe,'--config-dir',cfg,'--format','json',*args]
    if login:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,'Environment') as h:
            for name in ('DISCOVERY_ACCESS_KEY','DISCOVERY_SECRET_KEY'):
                val=winreg.QueryValueEx(h,name)[0].strip()
                require(val,'empty credential')
                cmd.extend([name,val])
    try:
        r=subprocess.run(cmd,env=env,capture_output=True,timeout=45 if login or "log" in args else 600,stdin=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        raise RuntimeError('CLI timeout. Check task list before any retry.') from None
    if login:
        require(r.returncode==0,'AK/SK login failed')
        return {'authenticated':True}
    if not r.returncode and tuple(args[:2])==('training','log'):
        return {'lines':[json.loads(line).get('content','') for line in r.stdout.splitlines() if line.strip()]}
    try:d=json.loads(r.stdout or r.stderr)
    except ValueError:raise RuntimeError('No JSON response. Check status before retry.') from None
    if r.returncode or d.get('success') is False:
        err=d.get('error',{})
        if err.get('code')=='UNAUTHORIZED':raise RuntimeError('Run auth then check task list')
        if 'entitlement' in str(err):raise RuntimeError('Accelerator entitlement pending or missing')
        raise RuntimeError('CLI failed: '+str(err.get('code','unknown'))+' '+str(err.get('request_id','')))
    require(not d.get('failed'),'partial file transfer')
    return d
def call(*args):
    return invoke(args)
def show(x):print(json.dumps(x,ensure_ascii=False),flush=True)
def lookup(name):
    return [x for x in call('training','list','--keyword',name,'--page-size','1000')['list'] if x['name']==name]
def validate(name):
    require(re.fullmatch('[a-z][a-z0-9-]{2,30}',name),'choose a unique lower-case name')
def submit(name,rid,mid,seconds,cmd):
    validate(name)
    require(int(seconds)>=60 and cmd.strip(),'invalid duration or command')
    require(not lookup(name),'task name exists')
    rows=call('training','resource')['resources']
    spec=next((s for s in rows if str(s['id'])==rid and any(str(m['id'])==mid for m in s['mirrors'])),None)
    require(spec,'invalid resource/mirror pair')
    require(any(x.startswith('/'+name+'/') for x in call('clouddisk','info')['file_paths']),'missing cloud folder')
    show({'name':name,'rate':spec['calc_point_per_hour'],'seconds':seconds})
    d=call('training','create','--name',name,'--code-from','cloud_disk','--code-path','/'+name,'--start-cmd',cmd,'--resource-id',rid,'--mirror-id',mid,'--expect-run-duration',seconds)
    require(d.get('created'),'creation unconfirmed')
    for _ in range(10):
        rows=lookup(name)
        if len(rows)==1:return {'id':rows[0]['id'],'name':name}
        time.sleep(3)
    raise RuntimeError('Check find before retrying')
def main(op,*a):
    if op=='auth':return invoke(['login','--auth-type','aksk'],True)
    if op=='info':
        d=call('clouddisk','info')
        return {k:d[k] for k in ['total_quota','free_quota']}
    if op=='resources':
        return [{k:s[k] for k in ('id','config_name','calc_point_per_hour','arch_name')}|{'images':[(x['id'],x['mirror_name']) for x in s['mirrors']]} for s in call('training','resource')['resources']]
    if op=='put':
        src=Path(a[0]).resolve(strict=True)
        validate(src.name)
        require(src.is_dir() and ',' not in str(src),'stage a folder')
        files=list(src.rglob('*'))
        require(files and all(not (p.is_symlink() or p.is_junction() or p.name.startswith('.') or p.suffix.lower() in ('.pem','.key')) for p in files),'check staged files')
        require(not any(x.startswith('/'+src.name+'/') for x in call('clouddisk','info')['file_paths']),'remote folder exists')
        return call('clouddisk','upload','--local',str(src),'--remote-path','/')
    if op=='get':
        remote,dest=a
        require(remote.startswith('/') and '..' not in remote and ',' not in remote and remote!='/','invalid cloud path')
        Path(dest).mkdir(parents=True,exist_ok=False)
        return call('clouddisk','download','--remote-path',remote,'--output',str(Path(dest).resolve()))
    if op=='find':return [{k:x.get(k) for k in ('id','name','status','used_points','run_duration')} for x in lookup(a[0])]
    if op=='submit':return submit(*a)
    if op=='wait':
        task,seconds=a
        require(task.isdigit() and int(seconds)>0,'wait ID seconds')
        until=time.monotonic()+int(seconds)
        previous=None
        while True:
            d=call('training','status','--id',task)
            status=d['status']
            if status in ('finished','failed','stopped'):return d
            if previous!=status:show(d);previous=status
            remaining=until-time.monotonic()
            require(remaining>0,'monitor timeout, remote job may still be active')
            time.sleep(min(20,remaining))
    if op in ('status','stop','log'):
        require(len(a)==1 and a[0].isdigit(),'numeric task ID required')
        return call('training',op,'--id',a[0])
    raise RuntimeError('auth info resources put get find submit status wait log stop')
if __name__=='__main__':
    try:show(main(*sys.argv[1:]))
    except Exception as e:
        sys.exit(str(e) if type(e)==RuntimeError else type(e).__name__)
