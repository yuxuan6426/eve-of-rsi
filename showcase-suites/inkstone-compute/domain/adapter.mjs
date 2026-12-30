import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
const defaultPy=existsSync('C:/ProgramData/miniconda3/python.exe')?'C:/ProgramData/miniconda3/python.exe':'python'
function verifyPlan(b){
 const {name,seconds}=JSON.parse(b)
 assert.match(name,/^[a-z][a-z0-9-]{2,30}$/)
 assert.ok(Number.isInteger(seconds)&&seconds>=60)
 return JSON.stringify({name,seconds})
}
export const steps=[{name:'validate',run:verifyPlan}]
export function verify(b){assert.equal(verifyPlan(b),b.toString())}
export function test({rules}){
 assert.equal(Object.keys(rules).length,0)
 verify(verifyPlan('{"name":"demo","seconds":120}'))
 execFileSync(process.env.INKSTONE_PYTHON||defaultPy,['-B',join(import.meta.dirname,'test.py')],{stdio:'pipe'})
 return ['name','duplicate','duration','resolve-task-id','resource-image-pair','json-lines','monitor']
}
