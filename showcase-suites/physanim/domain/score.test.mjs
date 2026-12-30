import {route} from './score.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
test('score local by default, explicit Sound file and standalone WAV',()=>{
 assert.equal(route({brief:'b'}),'local')
 assert.equal(route({score:'s'}),'local')
 assert.equal(route({music:'w'}),'wav')
 assert.equal(route({music:'w',provider:'sound'}),'sound')
})
test('never infer a remote fallback or combine inputs',()=>{
 for(const f of [{},{brief:'s',music:'w'},{provider:'sound',brief:'s'},{provider:'local',music:'w'},{provider:'other',music:'w'},{music:'w',config:'x'}])assert.throws(()=>route(f))
})
