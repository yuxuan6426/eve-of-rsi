import {readFileSync,existsSync,readdirSync,mkdirSync,copyFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const domain=import.meta.dirname, root=resolve(domain,'..');
const digest=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
const exec=(cmd,args,opts={})=>execFileSync(cmd,args,{windowsHide:true,timeout:300000,encoding:'utf8',maxBuffer:16*1024*1024,...opts});
export function python(recipe,create=false){
  const lock=join(domain,'conda-win-64.lock');
  assert.equal(digest(lock),recipe.lock);
  // The creator renames its staging directory. Use an already locked build prefix there only.
  const stage=basename(root).startsWith('.asc-build-');
  const prefix=stage && process.env.SCULTA_BUILD_PREFIX ? resolve(process.env.SCULTA_BUILD_PREFIX) : join(root,'.local','conda','sculta');
  const meta=join(prefix,'conda-meta'), py=join(prefix,'python.exe');
  if(create && !existsSync(prefix)){
    mkdirSync(resolve(prefix,'..'),{recursive:true});
    exec('conda.exe',['create','-y','--copy','--no-shortcuts','--no-default-packages','--prefix',prefix,'--file',lock],{
      env:{...process.env,PYTHONUTF8:'1',CONDA_REGISTER_ENVS:stage?'false':process.env.CONDA_REGISTER_ENVS??'true',CONDA_NOTIFY_OUTDATED_CONDA:'false'}});
  }
  assert.ok(existsSync(join(meta,'history')),'Missing suite Conda prefix, run node domain/engine.mjs setup');
  const locked=readFileSync(lock,'utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split('#')[1]).sort();
  const actual=readdirSync(meta).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync(join(meta,f),'utf8')).sha256).sort();
  assert.deepEqual(actual,locked,'Conda packages differ from lock');
  assert.equal(exec(py,['-I','-B','-V']).trim(),'Python '+recipe.python);
  return py;
}
export function check(dir,recipe){
  for(const [name,sha] of Object.entries(recipe.binaries)) assert.equal(digest(join(dir,name)),sha);
  assert.equal(exec(join(dir,'sculta.exe'),['--version']).trim(),'sculta '+recipe.version);
}
export function install({dir,cache,recipe}){
  assert.equal(process.platform,'win32');assert.equal(process.arch,'x64');
  const zip=join(cache,'sculta.zip');
  if(process.env.SCULTA_ARCHIVE) copyFileSync(process.env.SCULTA_ARCHIVE,zip);
  else exec('curl.exe',['--proto','=https','--proto-redir','=https','-fsSL','--retry','2','--max-time','80','-o',zip,recipe.url]);
  assert.equal(digest(zip),recipe.sha256,'Unexpected archive checksum');
  exec(join(process.env.SystemRoot,'System32','tar.exe'),['-xf',zip,'-C',dir,...Object.keys(recipe.binaries)]);
  check(dir,recipe);
  python(recipe,true);
}
export function build(dir,recipe,args,opts={}){
  check(dir,recipe);
  return exec(python(recipe),['-I','-B','-X','utf8',join(domain,'model.py'),dir,...args],opts);
}
if(process.argv[1] && resolve(process.argv[1])===import.meta.filename){
  const recipe=JSON.parse(readFileSync(join(domain,'environment.json'),'utf8'));
  const args=process.argv.slice(2);
  if(args[0]==='setup') console.log(python(recipe,true));
  else {
    try {process.stdout.write(build(join(root,'.local','runtime'),recipe,args));}
    catch(e){console.error(e.stderr||e.message); process.exitCode=1;}
  }
}
