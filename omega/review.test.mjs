import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readCase, runReview } from './review.mjs'

const sample = JSON.parse(await readFile(new URL('./notice.json', import.meta.url)))
test('the offline recording matches both CLI results and uses the displayed sources', async () => {
  await import('./trial.js')
  const { first, continued } = globalThis.OMEGA_TRIAL
  for (const name of ['first', 'continued']) {
    const file = new URL('./evidence/' + name + '.json', import.meta.url)
    assert.deepEqual(globalThis.OMEGA_TRIAL[name], JSON.parse(await readFile(file)))
  }
  assert.equal(first.status, 'paused')
  assert.equal(first.source, 1)
  assert.equal(first.threadId, continued.threadId)
  assert.equal(continued.status, 'completed')
  assert.deepEqual(first.verified.rows, continued.decision.rows.filter(r => r.source === 1))
  for (const row of continued.decision.rows)
    assert.ok(sample.sources[row.source - 1].text.includes(row.quote))
  assert.deepEqual(continued.decision.issues, ['registerConflict'])
  assert.equal(continued.decision.deadline, null)
})

async function isolated(t) {
  const directory = await mkdtemp(join(tmpdir(), 'hackradar-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  return { directory }
}

test('a fresh process completes a saved source without running the reader twice', async t => {
  const options = await isolated(t)
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', [
    'import { runReview } from "./review.mjs"',
    'const [brief, options] = JSON.parse(process.argv[1])',
    'await runReview(brief, {...options, progress(step) {',
    '  if (step.action === "checkpoint") process.kill(process.pid, "SIGKILL")',
    '}})',
  ].join('\n'), JSON.stringify([sample, options])], { cwd: new URL('.', import.meta.url) })
  assert.equal(child.signal, 'SIGKILL', child.stderr.toString())
  const work = []
  const continued = await runReview(sample, {
    ...options, progress: step => { if (step.action === 'reading') work.push(step.source) },
  })
  assert.deepEqual(work, [2, 3])
  assert.deepEqual(continued, await runReview(sample, await isolated(t)))
  assert.deepEqual(continued.decision.issues, ['registerConflict'])
  assert.equal(continued.decision.deadline, null)
})

test('model tasks resume, repeated invocations are free, and changes invalidate evidence', async t => {
  const reads = []
  const options = {
    ...await isolated(t), ai: true,
    research(text) { reads.push(text); return [] },
  }
  const paused = await runReview(sample, { ...options, pauseAfter: 2 })
  assert.equal(paused.status, 'paused')
  assert.equal(reads.length, 2)
  assert.equal(paused.verified.rows[0].source, 2)
  const result = await runReview(sample, options)
  assert.equal(result.threadId, paused.threadId)
  assert.deepEqual(await runReview(sample, options), result)
  assert.deepEqual(reads, sample.sources.map(s => s.text))
  const revised = structuredClone(sample)
  revised.sources[2].text = revised.sources[2].text.replace('17:00', '16:00')
  revised.decision = { state: 'fit' }
  revised.confirmed = [1]
  const fresh = await runReview(revised, options)
  assert.equal(reads.length, 6)
  assert.notEqual(fresh.threadId, result.threadId)
  assert.equal(fresh.decision.state, 'review')
  assert.equal(fresh.decision.conditions.length, 1)
})

test('only claims from the current excerpt count, including when a sibling has the exact words', async t => {
  const input = { ...sample, sources: sample.sources.slice(0, 2) }
  const result = await runReview(input, {
    ...await isolated(t), ai: true,
    research(text) {
      return text.includes('Solo') ? [] : [
        { source: 1, field: 'condition', quote: 'Solo only.' },
        { source: 2, field: 'submit', quote: text },
        { source: 1, field: 'condition', quote: 'Prize recipients must live in the host city.', question: 'Local?' },
      ]
    },
  })
  const d = result.decision
  assert.deepEqual(d.rejected.map(r => [r.source, r.reason]), [[2, 'quote'], [2, 'quote']])
  assert.equal(d.state, 'missing')
  assert.ok(d.rows.every(row => input.sources[row.source - 1].text.includes(row.quote)))
  assert.equal(d.conditions[0].question, 'Local?')
})

test('review failures stop before a decision and keep prior work', async t => {
  const options = { ...await isolated(t), ai: true }
  const reads = []
  const research = text => {
    reads.push(text)
    if (reads.length === 2) throw Error('reading interrupted')
    return []
  }
  await assert.rejects(runReview(sample, { ...options, research }), /reading interrupted/)
  const result = await runReview(sample, { ...options, research })
  assert.equal(result.status, 'completed')
  assert.deepEqual(reads, [0, 1, 1, 2].map(i => sample.sources[i].text))
})

test('live reviews discard saved clocks, confirmations and old decisions', async t => {
  const example = { ...sample, demo: false, confirmed: [1], decision: { state: 'fit' } }
  example.sources = [{text: 'Solo only. Registration closes on Jan 6, 2001 at 16:00 UTC. Submission closes on Jan 8, 2001 at 16:00 UTC.'}]
  example.clock = '2000-12-05T00:00:00Z'
  const result = await runReview(example, await isolated(t))
  assert.notEqual(result.clock, example.clock)
  assert.equal(result.decision.state, 'closed')
  assert.equal(result.confirmed, undefined)
})

test('input is bounded before model access', () => {
  for (const change of [{ sources: [] }, { sources: Array(5).fill({ text: 't' }) },
    { sources: [{ text: 'x'.repeat(3001) }] }, { clock: 'unknown' }, { effort: 0 },
    { profile: {} }, { sources: [{ text: 'public', url: 'file:///notes' }] }])
    assert.throws(() => readCase({ ...sample, ...change }))
})
