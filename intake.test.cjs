const { test } = require('node:test')
const assert = require('node:assert/strict')
require('./engine.js')
require('./examples.js')
require('./recording.js')
require('./intake.js')
const cases = require('./eval/intake-cases.json')
const clock = Date.parse('2026-12-27T20:00:00+08:00')

for (const c of cases) {
  test(c.id + ' · ' + c.title, () => {
    const sources = c.texts?.map((text) => ({ text })) || SAMPLES[c.sample].sources
    const record = RECORDINGS.find(
      (r) => JSON.stringify(r.sources) === JSON.stringify(sources.map((s) => s.text)),
    )
    if (c.model) assert.ok(record)
    const actual = RuleAgent.inspect(
      sources,
      { team: c.team || 1, hours: c.hours || 16 },
      {
        now: clock,
        effort: 8,
        confirmed: c.confirmed,
        registered: c.registered,
        claims: c.model ? record.claims : c.claims,
      },
    )
    for (const key of ['state', 'part', 'deadline']) assert.equal(actual[key], c[key])
    if (c.issue) assert.ok(actual.issues.includes(c.issue))
    assert.equal(actual.rejected.length, c.reject || 0)
    for (const target of c.targets || []) assert.ok(actual.conditions.some((r) => r.quote.includes(target)))
    for (const row of actual.rows) assert.ok(sources[row.source - 1].text.includes(row.quote))
  })
}
test('Zone required, time required, dates validated, repeated and missing Paris times held', () => {
  for (const stamp of [
    '2027-01-01 15:00',
    '2027-01-01 UTC+08:00',
    '2027-01-01 15:00 IST',
    '2027-01-01 15:00 CST',
    '2027-01-01 15:00 UTC+14:30',
    '2027-02-29 10:10 GMT',
    '2027-01-01 25:00 UTC',
    '2027-01-01 24:10 UTC',
    '2027-01-01 15:00 UTC 17:00 GMT',
    '28 Mar 2027 02:30 Paris',
    '31 Oct 2027 02:30 Paris',
  ])
    assert.equal(RuleAgent.instant(stamp), null, stamp)
})
test('ISO offsets, Chinese midnight, summer time and AM/PM', () => {
  for (const stamp of [
    '2027-01-04T16:00:00+00:00',
    '2027-01-04T16:00Z',
    '2027-01-05T00:00+08:00',
    '2027年1月4日 24:00 北京时间',
    'Jan 4, 2027 4:00 PM UTC',
    'Jan 4, 2027 11:00 AM EST',
  ]) {
    assert.equal(RuleAgent.instant(stamp), '2027-01-04T16:00:00.000Z', stamp)
  }
  assert.equal(RuleAgent.instant('5 May 2027 23:45 Paris'), '2027-05-05T21:45:00.000Z')
})
test('Solo permission does not imply a maximum team size', () => {
  const answer = RuleAgent.inspect(
    SAMPLES[0].sources,
    { team: 2, hours: 16 },
    { now: clock, effort: 8, confirmed: true },
  )
  assert.equal(answer.state, 'missing')
  assert.deepEqual(answer.issues, ['team'])
})
test('An injected condition cannot cite the wrong source', () => {
  const claims = [{ source: 1, field: 'condition', quote: SAMPLES[0].sources[2].text }]
  const answer = RuleAgent.inspect(
    SAMPLES[0].sources,
    { team: 1, hours: 16 },
    { now: clock, effort: 8, confirmed: true, claims },
  )
  assert.equal(answer.state, 'missing')
  assert.equal(answer.rejected[0].reason, 'quote')
})
