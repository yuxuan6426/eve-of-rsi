import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
const defaultPy=existsSync('C:/ProgramData/miniconda3/python.exe')?'C:/ProgramData/miniconda3/python.exe':'python'
function plan(b) {
 const x=JSON.parse(b)
 assert.ok(typeof x.cmd==='string' && x.cmd.trim())
 assert.ok(Array.isArray(x.fetch)&&x.fetch.length&&x.fetch.every(n=>typeof n==='string'&&/^[\w.\/-]+$/.test(n)&&!n.startsWith('/')&&!n.split('/').includes('..')))
 return JSON.stringify({zone:x.zone??'metax',model:x.model??25,vram:x.vram??16,cmd:x.cmd,fetch:x.fetch})
}
export const steps=[{name:'validate',run:plan}]
export function verify(b){assert.equal(plan(b),b.toString())}
export function test({rules}){
 assert.equal(Object.keys(rules).length,0)
 const r=plan('{"cmd":"mx-smi","fetch":["log"]}')
 verify(r)
 assert.equal(JSON.parse(r).zone,'metax')
 assert.throws(()=>plan('{"cmd":"x","fetch":["../x"]}'))
 execFileSync(process.env.MOARK_PYTHON||defaultPy,['-B','-X','utf8',join(import.meta.dirname,'test_local.py')],{timeout:30000})
 return ['default-metax','reject-traversal','dpapi','mock-sftp-roundtrip','corruption-stop','interrupt-stop']
}
