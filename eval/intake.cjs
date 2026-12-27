const fs = require('node:fs')
require('../engine.js')
require('../intake.js')
const { sources, profile, options, targets } = JSON.parse(fs.readFileSync(0, 'utf8'))
const answer = RuleAgent.inspect(sources, profile, options)
const { state, part, deadline, rows, issues, conditions, rejected } = answer
const exact = rows.every((r) => sources[r.source - 1]?.text.includes(r.quote))
const target_hits = targets.filter((target) => conditions.some((c) => c.quote.includes(target)))
const citations = rows.map((r) => ({
  source: r.source,
  field: r.field,
  proposed: r.proposed || false,
  start: sources[r.source - 1].text.indexOf(r.quote),
  length: r.quote.length,
  value: r.value,
}))
process.stdout.write(
  JSON.stringify({ state, part, deadline, issues, exact, target_hits, rejected, citations }),
)
