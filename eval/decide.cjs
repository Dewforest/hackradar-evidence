const fs = require('node:fs');
const path = require('node:path');
require(path.resolve(process.argv[2]));
const {event, profile, registered, now} = JSON.parse(fs.readFileSync(0, 'utf8'));
const {state, part, deadline, verified, conflict, gap, usable} =
  globalThis.Engine.decide(event, profile, registered, Date.parse(now));
console.log(JSON.stringify({state, part, deadline: new Date(deadline).toISOString(),
  verified, conflict, gap, usable}));
