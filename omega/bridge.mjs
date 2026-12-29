// One short-lived process per click. Omega owns the durable state across processes.
import { json } from 'node:stream/consumers'
import { runReview } from './review.mjs'

const { brief, reader, pause } = await json(process.stdin)
const reads = []
const result = await runReview(brief, {
  ai: reader === 'codex',
  pauseAfter: pause ? 1 : 0,
  progress(step) {
    if (step.action === 'reading') reads.push(step.source)
  },
})
console.log(JSON.stringify({ result, reads }))
