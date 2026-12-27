const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./engine.js')
require('./snapshot.js')
require('./plans.js')
const events=Object.fromEntries(RADAR.events.map(e=>[e.id,e]))
const profile={hours:16,team:1,kvm:false,focus:'Agent'}
const now=Date.parse('2026-12-27T20:00:00+08:00')
function check(e,entered=false,clock=now) {
  return Engine.decide(e,profile,entered,clock)
}
test('Two calendar actions before signup, then just the submission',()=>{
  const first=Engine.calendar(check(events.future),now)
  assert.equal(first.match(/BEGIN:VEVENT/g).length,2)
  assert.match(first,/DTSTART:20261231T182900Z\r\n/)
  assert.match(first,/DTSTART:20270107T182900Z\r\n/)
  assert.equal(Engine.calendar(check(events.future,true),now).match(/BEGIN:VEVENT/g).length,1)
})
test('Expired and passed registration dates do not produce stale reminders',()=>{
  const clock=Date.parse('2027-01-02T12:00:00Z')
  assert.equal(Engine.calendar(check(events.future,false,clock),clock),'')
  assert.equal(Engine.calendar(check(events.sentry,false,clock),clock),'')
})
test('The two real SGLang date strings denote the same midnight',()=>{
  const d=check(events.sglang)
  assert.equal(d.conflict,null)
  assert.equal(d.deadline,Date.parse('2027-01-04T16:00:00Z'))
  assert.equal(d.gap,2)
})
test('Missing sources force review',()=>{
  assert.equal(check({...events.sentry,sources:[]}).state,'check')
})
test('Both language variants have a proposal for every event',()=>{
  for(const e of RADAR.events)for(const lang of ['zh','en'])
    assert.ok(PROPOSALS[e.id][lang].prove.length>4)
})
