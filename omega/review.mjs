import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import {
  entrypoint, task, interrupt, isFunctionalSuspended, FileOmegaDurableTaskJournalStore,
} from '@future-agi/omega-core'
import '../engine.js'
import '../intake.js'

const root = new URL('../', import.meta.url)
const standardDir = fileURLToPath(new URL('./.runs/', import.meta.url))
const within = (n, upper) => Number.isInteger(n) && n > 0 && n <= upper

// A saved result, model claims and checkboxes are never evidence for a new review.
export function readCase(input) {
  const { name, profile, sources, registered, effort, demo, clock } = input
  if (!Array.isArray(sources) || !within(sources.length, 4) ||
      sources.some(s => typeof s?.text !== 'string' || !s.text.trim() || s.text.length > 3000))
    throw Error('Supply one to four nonempty public excerpts, at most 3000 characters each.')
  if (typeof name !== 'string' || !name.trim() || !within(profile?.team, 100) ||
      !within(profile.hours, 168) || typeof profile.kvm !== 'boolean' ||
      !within(effort, 168) || typeof registered !== 'boolean')
    throw Error('Check the event name, team size, hours, KVM, signup status and effort.')
  const excerpts = sources.map(({ text, url = '' }) => {
    if (url) {
      const link = new URL(url)
      if (link.protocol !== 'https:' || link.username || link.password) throw Error('Use a public HTTPS link.')
    }
    return { text, url }
  })
  if (demo === true && (!Number.isFinite(Date.parse(clock)) || !/(Z|[+-]\d\d:\d\d)$/.test(clock)))
    throw Error('A demo clock needs a date, time and explicit zone.')
  const { team, hours, kvm } = profile
  return { name, profile: { team, hours, kvm }, registered, effort,
    sources: excerpts, demo: demo === true, clock: demo === true ? clock : null }
}

function codex(text) {
  const code = 'import json, sys, planner; print(json.dumps(planner.research([sys.stdin.read()])))'
  const proc = spawnSync('python3', ['-B', '-c', code], {
    cwd: root, input: text, encoding: 'utf8', timeout: 210_000,
  })
  if (proc.status !== 0) throw Error('Codex review failed. Check python3 and Codex sign-in, then rerun.')
  return JSON.parse(proc.stdout)
}

export async function runReview(input, {
  ai = false, pauseAfter = 0, directory = standardDir, research = codex, progress = () => {},
} = {}) {
  const brief = readCase(input)
  if (pauseAfter !== 0 && !within(pauseAfter, brief.sources.length))
    throw Error('Pause after an existing source, numbered from 1.')
  const digest = createHash('sha256').update(JSON.stringify({ ai, brief }))
  for (const file of ['omega/review.mjs', 'omega/package-lock.json', 'intake.js', 'engine.js', 'planner.py'])
    digest.update(await readFile(new URL(file, root)))
  const threadId = digest.digest('hex')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const journal = new FileOmegaDurableTaskJournalStore(join(directory, threadId + '.json'))
  const read = task('read-excerpt', async (index, text) => {
    progress({ action: 'reading', source: index })
    return ai ? await research(text) : []
  })
  const check = task('verify-citations', (index, source, claims) => {
    // The model saw exactly one source. Check its local citation before translating its index.
    const { rows, rejected } = RuleAgent.extract([source], claims)
    for (const row of [...rows, ...rejected]) row.source = index
    return { rows, rejected }
  })
  const flow = entrypoint({ name: 'hackradar-public-review', journal }, async ({ sources }) => {
    const rows = [], rejected = []
    for (const [i, source] of sources.entries()) {
      const claims = await read(i + 1, source.text)
      const verified = await check(i + 1, source, claims)
      rows.push(...verified.rows)
      rejected.push(...verified.rejected)
      interrupt({ source: i + 1, total: sources.length, verified })
    }
    return { rows, rejected }
  })
  const options = { threadId }
  let result = await flow.invoke(brief, options)
  while (isFunctionalSuspended(result)) {
    const { source, total, verified } = result.interrupts[0].payload
    progress({ action: 'checkpoint', source, total })
    if (source === pauseAfter)
      return { status: 'paused', threadId, source, total, verified }
    result = await flow.invoke(brief, { ...options, resume: 'next' })
  }
  // Live deadlines can pass while work is suspended. Only labelled demos freeze time.
  const now = brief.demo ? Date.parse(brief.clock) : Date.now()
  const decision = RuleAgent.decide(brief.sources, result, brief.profile, { ...brief, now, confirmed: false })
  return {
    status: 'completed', threadId, mode: ai ? 'codex' : 'local',
    ...brief, clock: new Date(now).toISOString(), decision,
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { ai: { type: 'boolean' }, 'pause-after': { type: 'string' } },
    allowPositionals: true,
  })
  if (positionals.length !== 1)
    throw Error('Usage: node review.mjs [--ai] [--pause-after 1] HackRadar-evidence.json')
  const input = JSON.parse(await readFile(positionals[0], 'utf8'))
  const result = await runReview(input, {
    ai: values.ai, pauseAfter: Number(values['pause-after'] ?? 0),
    progress({ action, source, total }) {
      console.error(action === 'reading' ? 'Reading source ' + source : 'Saved source ' + source + ' of ' + total)
    },
  })
  console.log(JSON.stringify(result, null, 2))
  if (result.status === 'paused') console.error('Paused. Repeat the command without --pause-after to continue.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
