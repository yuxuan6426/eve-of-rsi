// A project owns the evidence. The suite owns a rebuildable, bounded reminder index.
// Neither user input nor notes are executed. Run under the existing suite + task locks.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, relative, resolve } from 'node:path';
import { digest, ensure, exclusive, git, hashFile, json, label, line, read, safe, save, within } from './io.mjs';
import { verifiedLearning } from './knowledge.mjs';
import { assertCompatible, assertPrior, execution } from './execution.mjs';

const clock = () => new Date().toISOString();
const indexPath = root => safe(root, '.local/reviews.json');
const windowSize = 128;
function index(root) {
  const path = indexPath(root);
  if (!existsSync(path)) return {schema:1, items:{}, withheld:{}};
  const bag = read(path);
  ensure(bag.schema === 1 && bag.items && bag.withheld, 'Review index damaged');
  return bag;
}
function ref(project, name) {
  const path = safe(project, line(name));
  return {path:relative(project, path).replaceAll('\\','/'), sha256:hashFile(path)};
}
function verify(project, file) {
  ensure(file?.sha256 && ref(project, file.path).sha256 === file.sha256, 'Evidence changed or missing');
}

export function summary(root, detail = false) {
  try {
    const bag = index(root);
    const items = Object.values(bag.items);
    const pending = items.filter(x=>x.state !== 'closed' && (x.delivered || x.failures || x.signals.length))
      .sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
    const count = fn => items.filter(fn).length;
    return {tracked:items.length, closedWindow:windowSize, pending:pending.length,
      oldest:pending[0]?.createdAt ?? null, repeatedFailures:count(x=>x.failures>1),
      offered:count(x=>x.offered), used:count(x=>x.used), learned:count(x=>x.decision==='learned'),
      compared:count(x=>x.impact), improved:count(x=>x.impact==='better'),
      counterexamples:count(x=>x.decision==='counterexample'), withheld:Object.keys(bag.withheld).length,
      ...(detail && {items:pending})};
  } catch { return {unknown:true, warning:'Inspect .local/reviews.json and reload project receipts'}; }
}

// Explicit tags and domain-authored phrases only. Never treat an arbitrary OKF page as a command.
export function recall(root, skill, opts) {
  const goal = (opts.goal || '').toLowerCase();
  const tags = new Set(opts.tags ? opts.tags.split(',').map(label) : []);
  const hits = [];
  const {withheld} = index(root);
  for (const name of skill.files) {
    if (!/^okf\/[a-z0-9-]+\.md$/.test(name)) continue;
    const body = readFileSync(safe(root, 'domain', name),'utf8');
    const header = body.replaceAll('\r\n','\n').match(/^---\n([\s\S]*?)\n---\n/);
    if (!header) continue;
    const meta = JSON.parse(header[1]);
    if (meta.type !== 'method' || meta.retired === true) continue;
    const id = name.slice(4,-3);
    const sha256 = digest(body);
    if (withheld[sha256]) continue;
    const phrases = Array.isArray(meta.triggers) ? meta.triggers : [];
    const match = [...new Set([id,meta.title,...(Array.isArray(meta.tags)?meta.tags:[]), ...phrases])]
      .filter(x=>typeof x==='string' && (tags.has(x) || (x.length>=2 && goal.includes(x.toLowerCase()))));
    if (!match.length) continue;
    hits.push({id,sha256,source:name,match,title:meta.title,when:meta.when||meta.description,
      unless:meta.unless,check:meta.check});
  }
  return hits.sort((a,b)=>b.match.length-a.match.length || a.id.localeCompare(b.id)).slice(0,3);
}

export function openReview(root, skill, record, opts) {
  const createdAt = clock();
  const key = digest(json([randomUUID(),skill.name,record.task,record.revision,record.input.sha256]));
  const owner = opts.owner ? label(opts.owner) : skill.name;
  let methods = [], warning;
  try { methods = recall(root, skill, opts); }
  catch { warning = 'Recall unavailable. Inspect OKF and local index.'; }
  return {key, owner, state:'pending', createdAt, updatedAt:createdAt, signals:warning?['recall-error']:[],
    methods, ...(warning && {warning})};
}

function signal(r, tag) {
  if (!r.signals.includes(tag)) r.signals.push(tag);
  if (r.state === 'closed') { r.state='pending'; delete r.decision; }
}

export function failed(record, stage, code) {
  const r = record.review;
  if (!r || record.status==='delivered') return;
  r.firstFailure ??= {stage, at:clock(), code:digest(String(code))};
  r.failures = (r.failures || 0)+1;
  signal(r,'failed');
}
export function delivered(root, record) {
  const r = record.review;
  if (r.firstFailure) signal(r,'recovered');
  if (!r.signals.length && !r.used && r.owner===record.suite) {
    try {
      const recent = Object.values(index(root).items);
      if (!recent.some(x=>x.runtime===record.runtime && x.delivered)) signal(r,'new-runtime');
      else if (parseInt(r.key.slice(0,4),16)%32===0) signal(r,'sample');
    } catch { signal(r,'index-error'); }
  }
  if ((!r.signals.length && !r.used) || r.owner !== record.suite) {
    r.state='closed'; r.decision=r.owner===record.suite?'routine':'delegated';
  }
}

function sync(root, project, record, block=false) {
  const r = record.review;
  const bag = index(root);
  const {key,state,createdAt,updatedAt,decision,signals,leaseUntil,failures} = r;
  ensure(/^[a-f0-9]{64}$/.test(key), 'Invalid review ID');
  const item = {key,project,task:record.task,state,createdAt,updatedAt,decision,signals,leaseUntil,failures,
    runtime:record.runtime,delivered:record.status==='delivered',offered:r.methods.length>0,
    used:!!r.used,impact:r.comparison?.outcome};
  if (block) bag.withheld[r.used.sha256] = {key,at:updatedAt};
  if (!block && json(bag.items[key]) === json(item)) return;
  bag.items[key] = item;
  const recent = Object.values(bag.items).filter(x=>x.state==='closed')
    .sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  for (const stale of recent.slice(windowSize)) delete bag.items[stale.key];
  save(indexPath(root), bag);
}

export function storeReview(root, project, file, record, {reload=false,block=false}={}) {
  if (!reload) {
    record.review.updatedAt = clock();
    save(file, record);
  }
  try { sync(root, project, record,block); }
  catch { record.review.indexWarning = 'Project saved. Repair the local index and call review again.'; }
  return record;
}

function validateClaim(r, opts) {
  if (r.state==='claimed' && Date.parse(r.leaseUntil)>Date.now()) {
    ensure(r.claim===opts.claim, 'Review claimed by another worker');
  }
}
function decide(ctx, opts, project, record) {
  const r = record.review;
  const action = opts.decision;
  validateClaim(r,opts);
  ensure(r.owner===record.suite, 'Only the delivery owner reviews this task');
  if (action==='claim') {
    ensure(r.state!=='closed', 'Review already closed');
    r.state='claimed'; r.claim=randomUUID(); r.leaseUntil=new Date(Date.now()+900000).toISOString();
    return;
  }
  if (action==='nominate' || action==='defer') {
    ensure(!r.commit && !r.comparison && r.decision!=='counterexample', 'Review already resolved');
    signal(r,action==='nominate'?'nominated':'deferred');
    r.reason=line(opts.reason,256);
    r.state='pending'; delete r.claim; delete r.leaseUntil;
    return;
  }
  if (action==='use') {
    ensure(record.status!=='delivered' && !r.used, 'Record use once before delivery');
    const m = r.methods.find(x=>x.id===opts.method);
    ensure(m && !index(ctx.root).withheld[m.sha256], 'Method not offered');
    verify(join(ctx.root,'domain'), {path:m.source,sha256:m.sha256});
    r.used = {id:m.id,sha256:m.sha256,at:line(opts.at,160),time:clock()};
    return;
  }
  ensure(['dismiss','reuse','learned','counterexample'].includes(action), 'Unknown review decision');
  ensure(record.status==='delivered' || (action==='dismiss' && r.firstFailure), 'No accepted result');
  if (record.result) {
    for (const file of [record.input,record.result,record.evidence,record.verifier].filter(Boolean)) verify(project,file);
  }
  if (r.state==='closed' && r.decision!=='routine') {
    ensure(r.decision===action && (!opts.method || r.topic===opts.method), 'Review already resolved');
    return;
  }
  if (action==='learned') {
    const note = verifiedLearning(ctx.root, label(opts.method));
    ensure(note?.commit && !r.methods.some(x=>x.id===opts.method), 'Use reuse for an existing method');
    assertPrior(ctx.root,record.revision,note.commit);
    r.commit=note.commit; r.topic=opts.method;
  }
  if (['reuse','counterexample'].includes(action)) {
    ensure(r.used, 'No recorded adoption before delivery');
    if (opts.comparison) {
      ensure(record.evidence && record.verifier && typeof ctx.adapter.compare==='function',
        'Comparison requires the domain verifier');
      assertCompatible(ctx.root,record,git(ctx.root,'rev-parse','HEAD'));
      const proof = ref(project,opts.comparison);
      const bytes = file=>readFileSync(safe(project,file.path));
      const outcome = ctx.adapter.compare({method:r.used.id,input:bytes(record.input),output:bytes(record.result),
        evidence:bytes(record.evidence),proof:bytes(proof),verifier:record.verifier.sha256});
      ensure(['better','same','worse'].includes(outcome), 'Invalid comparison');
      ensure(action!=='counterexample' || outcome!=='better','Conflicting comparison');
      r.comparison={proof,outcome};
    }
    if (action==='counterexample') {
      ensure(record.evidence || r.firstFailure, 'Counterexample needs evidence');
      verify(safe(ctx.root,'domain'),{path:'okf/'+label(r.used.id)+'.md',sha256:r.used.sha256});
    }
  }
  if (action!=='learned') r.reason=line(opts.reason,256);
  r.state='closed'; r.decision=action; delete r.leaseUntil; delete r.claim;
}

export async function reviewCommand(ctx, op, opts) {
  const {root,skill} = ctx;
  const project=realpathSync(resolve(line(opts.project)));
  ensure(!within(project,root) && !within(root,project), 'Choose a separate project');
  const task=label(opts.task);
  const folder=safe(project,'.asc','tasks',task);
  return exclusive(folder, ()=>{
    const standard=safe(folder,'task.json');
    const native=safe(folder,'observation-'+label(skill.name)+'.json');
    const file=existsSync(standard) && read(standard).suite===skill.name ? standard : native;
    let record;
    if (existsSync(file)) {
      record=read(file);
      ensure(record.task===task && record.suite===skill.name && record.review,'Wrong review or legacy task');
    }
    if (op==='review') {
      ensure(record,'Missing task');
      if (opts.decision) decide(ctx,opts,project,record);
      return storeReview(root,project,file,record,{reload:!opts.decision,block:opts.decision==='counterexample'});
    }
    ensure(file===native, 'Use run or resume for a standard task');
    const phase=opts.phase;
    if (!record) {
      ensure(phase==='start','Start observation before running tools');
      const revision=git(root,'rev-parse','HEAD');
      const installed=safe(root,'.local/runtime/installed.json');
      const runtime=read(installed).hash;
      record={schema:1,task,suite:skill.name,revision,runtime,rules:ctx.live.commit,
        execution:execution(root,revision),input:ref(project,opts.input), status:'observing'};
      if (opts.verifier) record.verifier=ref(project,opts.verifier);
      record.review=openReview(root,skill,record,opts);
      return storeReview(root,project,file,record);
    }
    verify(project,record.input);
    if (record.verifier) verify(project,record.verifier);
    if (phase==='start') {
      ensure(record.input.path===ref(project,opts.input).path, 'Task input mismatch');
      return storeReview(root,project,file,record,{reload:true});
    }
    ensure(['pass','fail'].includes(phase), 'Expected start, fail or pass');
    const evidence=ref(project,opts.evidence);
    if (record.status==='delivered') {
      ensure(phase==='pass' && json(record.evidence)===json(evidence) &&
        json(record.result)===json(ref(project,opts.output)), 'New result requires a new task ID');
      return storeReview(root,project,file,record,{reload:true});
    }
    if (phase==='fail') {
      if (record.review.lastFailure===evidence.sha256) return storeReview(root,project,file,record,{reload:true});
      failed(record,opts.stage?label(opts.stage):'verify',evidence.sha256);
      record.review.firstFailure.evidence ??= evidence;
      record.review.lastFailure=evidence.sha256;
    } else {
      assertCompatible(root,record,git(root,'rev-parse','HEAD'));
      ensure(record.runtime===read(safe(root,'.local/runtime/installed.json')).hash,'Runtime changed');
      record.result=ref(project,opts.output);
      record.evidence=evidence;
      record.status='delivered';
      record.acceptance='external';
      if (opts.signal) signal(record.review,label(opts.signal));
      delivered(root,record);
    }
    return storeReview(root,project,file,record);
  });
}
