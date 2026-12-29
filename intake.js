/* One deterministic decision path for the browser, Node tests and Future AGI replays. */
globalThis.RuleAgent = (() => {
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
  const offsets = {
    Z: 0,
    UTC: 0,
    GMT: 0,
    EST: -300,
    EDT: -240,
    PST: -480,
    PDT: -420,
    CET: 60,
    CEST: 120,
    JST: 540,
    KST: 540,
    SGT: 480,
    HKT: 480,
    北京时间: 480,
    中国标准时间: 480,
  }
  const numeric = /\b(20\d{2})[-/年](\d{1,2})[-/月](\d{1,2})日?/
  const english = /\b(?:(\d{1,2}) ([a-z]{3,9})|([a-z]{3,9}) (\d{1,2})),? (20\d{2})\b/i
  const clock = /(?:^|[^\d])(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i
  const signup =
    /\b(?:registration|register|sign[ -]?up|apply|applications?|call for teams|entry)\b|报名|注册/i
  const submitLabel = /\b(?:submit|submission[s]?|deliverables?)\b|提交|交付/i
  const cutoff =
    /\b(?:due|ends?|clos(?:e[sd]?|ing)|deadline|cut[ -]?off|by|until|before|no later than)\b|截止|截至/i
  const review =
    /\b(?:must|only|cannot|prohibited|not allowed|ineligible|restricted|require[sd]?|students?|residents?|except|excluded)\b|仅限|必须|不得|不可|需要|禁止|限定/i

  function offset(text, local) {
    const clean = text.toUpperCase()
    const zone = clean.match(
      /(?:UTC|GMT)\s*([+-])(\d{1,2})(?::?(\d{2}))?(?![\d:])|([+-])(\d{2}):?(\d{2})(?!\d)/,
    )
    if (zone) {
      const hours = +(zone[2] || zone[5]),
        minutes = +(zone[3] || zone[6] || 0)
      if (minutes > 59 || hours * 60 + minutes > 840) return null
      return ((zone[1] || zone[4]) === '+' ? 1 : -1) * (hours * 60 + minutes)
    }
    if (/\b(?:UTC|GMT)\s*[+-]/.test(clean)) return null
    const named = clean.match(
      /\b(?:UTC|GMT|EST|EDT|PST|PDT|CET|CEST|JST|KST|SGT|HKT|PARIS)\b|北京时间|中国标准时间|(?<=\d)Z\b/g,
    )
    if (!named || named.length !== 1) return null
    if (named[0] !== 'PARIS') return offsets[named[0]]
    // Keep exactly one valid wall time. DST gaps or repeated hours require clarification.
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Paris',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    const correct = [60, 120].filter(
      (m) => fmt.format(local - m * 60000) === new Date(local).toISOString().slice(11, 16),
    )
    return correct.length === 1 ? correct[0] : null
  }
  function instant(text) {
    const iso = text.match(numeric),
      written = text.match(english)
    if (!iso && !written) return null
    const year = +(iso ? iso[1] : written[5])
    const month = iso ? +iso[2] : months.indexOf((written[2] || written[3]).toLowerCase().slice(0, 3)) + 1
    const day = +(iso ? iso[3] : written[1] || written[4])
    const stamp = Date.UTC(year, month - 1, day)
    if (month < 1 || month > 12 || day < 1 || new Date(stamp).getUTCMonth() !== month - 1) return null
    const timeText = text.replace(/(?:UTC|GMT)\s*[+-]\d{1,2}(?::?\d{2})?|[+-]\d{2}:?\d{2}\b/gi, '')
    const time = timeText.match(clock)
    if ((timeText.match(/\d{1,2}:\d{2}(?::\d{2})?/g) || []).length !== 1) return null
    if (!time) return null
    const minute = +time[2],
      second = +(time[3] || 0)
    let hour = +time[1]
    if (time[4]) {
      if (hour < 1 || hour > 12) return null
      hour = (hour % 12) + (time[4].toLowerCase() === 'pm' ? 12 : 0)
    }
    if (hour > 24 || minute > 59 || second > 59 || (hour === 24 && (minute || second))) return null
    const local = stamp + ((hour * 60 + minute) * 60 + second) * 1000
    const zone = offset(text, local)
    return zone === null ? null : new Date(local - zone * 60000).toISOString()
  }

  function teamRule(q) {
    if (/\b(?:no|not|except|prohibited|forbidden)\b|禁止|不允许|不得|不可/i.test(q)) return null
    const range =
      q.match(
        /(?:teams?(?: size)?\s*(?:of|:)?\s*|队伍人数\D{0,4}|组队\D{0,4})(\d{1,2})\s*(?:to|[-–—~至])\s*(\d{1,2})\b/i,
      ) || q.match(/(\d{1,2})\s*(?:[-–—~至])\s*(\d{1,2})\s*人(?:组队|一队|团队)?/)
    if (range)
      return +range[1] > 0 && +range[2] >= +range[1]
        ? [/\bsolo or\b|单人或/i.test(q) && +range[1] === 2 ? 1 : +range[1], +range[2]]
        : null
    const solo =
      /\b(?:solo|individually|individual[s]? allowed|team of one)\b|允许单人|个人参赛|单人参赛/i.test(q)
    const limit = q.match(
      /(?:up to|maximum of|max\.?|不超过|最多)\s*(\d{1,2})\s*(?:members?|participants?|people|人)/i,
    )
    if (solo && limit) return [1, +limit[1]]
    if (solo && /\b(?:solo|individual[s]?) only\b|仅限单人/i.test(q)) return [1, 1]
    if (solo) return [1, null]
    const fixed = q.match(/\bteams? of (\d{1,2})(?: people| members?)?[.!]?$/i)
    if (fixed && +fixed[1]) return [+fixed[1], +fixed[1]]
    return null
  }

  function scan(source, i) {
    const rows = []
    // Preserve the original spacing, including an adjacent date label.
    const chunks = Array.from(
      source.text.matchAll(/[^\n。；;!?]+?(?:\.(?=\s|$)|(?=[\n。；;!?]|$))/g),
      (m) => ({ q: m[0].trim(), start: m.index + m[0].length - m[0].trimStart().length }),
    ).filter((c) => c.q)
    const add = (field, quote, value) => rows.push({ source: i + 1, field, quote, value })
    for (let n = 0; n < chunks.length; ++n) {
      let q = chunks[n].q
      const hasDate = numeric.test(q) || english.test(q) || clock.test(q)
      const next = chunks[n + 1]?.q
      if (
        next &&
        ((hasDate &&
          !signup.test(q) &&
          !submitLabel.test(q) &&
          !clock.test(next) &&
          (signup.test(next) || submitLabel.test(next))) ||
          (!hasDate &&
            (signup.test(q) || submitLabel.test(q)) &&
            (cutoff.test(q) || /:$/.test(q)) &&
            clock.test(next) &&
            !signup.test(next) &&
            !submitLabel.test(next)))
      ) {
        const start = chunks[n].start
        const end = chunks[n + 1].start
        if (end > 0 && !source.text.slice(start + q.length, end).trim()) {
          q = source.text.slice(start, end + next.length)
          ++n
        }
      }
      const team = teamRule(q)
      if (team) add('team', q, team)
      const role =
        signup.test(q) && !submitLabel.test(q)
          ? 'register'
          : submitLabel.test(q) && !signup.test(q)
            ? 'submit'
            : null
      const deadline =
        cutoff.test(q) || /(?:registration|submission|register|submit|报名|提交)\s*[:：]/i.test(q)
      if (role && deadline && (hasDate || clock.test(q))) {
        const unsafe =
          /\b(?:not|except|opens?|starts?|from)\b|开始|不再|并非/i.test(q) ||
          (q.match(/20\d{2}(?!\d)/g) || []).length !== 1
        add(role, q, unsafe ? null : instant(q))
      } else if (hasDate && (role || deadline)) add('unclear', q, null)
      if (/KVM/i.test(q) && /requires?d?|需要|必须/i.test(q) && !/not|无需|不需要/i.test(q))
        add('kvm', q, true)
      else if (review.test(q) && !/\bsolo only\b/i.test(q)) add('condition', q, null)
    }
    return rows
  }

  function extract(sources, claims) {
    const rows = sources.flatMap(scan),
      rejected = []
    for (const candidate of claims || []) {
      const { field, source, quote, question } = candidate
      const text = sources[source - 1]?.text
      if (
        !Number.isInteger(source) ||
        typeof quote !== 'string' ||
        quote.length < 3 ||
        quote.length > 320 ||
        !text?.includes(quote)
      ) {
        rejected.push({ field, source, reason: 'quote' })
        continue
      }
      const row = rows.find(
        (r) =>
          r.source === source && r.field === field && (r.quote.includes(quote) || quote.includes(r.quote)),
      )
      if (row) {
        row.model = true
        if (field === 'condition' && !row.question) row.question = question
      } else if (field === 'condition')
        rows.push({ source, field, quote, value: null, model: true, question })
      else if (
        ['submit', 'register'].includes(field) &&
        !signup.test(quote) &&
        !submitLabel.test(quote) &&
        text.split('\n').some((line) => line.trim() === quote) &&
        instant(quote) &&
        (quote.match(/20\d{2}(?!\d)/g) || []).length === 1 &&
        !/\b(?:not|no|except|opens?|starts?|from|between)\b|开始|不再|并非/i.test(quote)
      ) {
        // An unfamiliar label can propose a role, but only a human can accept it.
        rows.push({ source, field, quote, value: instant(quote), model: true, proposed: true })
        rows.push({
          source,
          field: 'condition',
          quote,
          value: null,
          role: field,
          question:
            field === 'register'
              ? 'Does this line set the signup cutoff?'
              : 'Does this line set the submission cutoff?',
        })
      } else {
        // Never turn a language model's unsupported interpretation into a hard deadline.
        rows.push({ source, field: 'unclear', quote, value: null, model: true })
        rejected.push({ field, source, reason: 'role' })
      }
    }
    return { rows, rejected }
  }

  function decide(sources, { rows, rejected }, profile, opts) {
    const matches = (key) => rows.filter((r) => r.field === key)
    const values = (key) => [
      ...new Set(
        matches(key)
          .map((r) => r.value)
          .filter(Boolean),
      ),
    ]
    const register = values('register'),
      submit = values('submit'),
      teams = values('team')
    const issues = []
    const team = teams.find((t) => t[1] !== null) || teams[0]
    if (submit.length > 1) issues.push('submitConflict')
    if (register.length > 1) issues.push('registerConflict')
    if (team && teams.some(([lo, hi]) => lo !== team[0] || (hi !== null && hi !== team[1])))
      issues.push('teamConflict')
    if (register.length === 1 && submit.length === 1 && register[0] > submit[0])
      issues.push('sequenceConflict')
    const conflict = issues.length > 0
    if (matches('unclear').length || rows.some((r) => ['register', 'submit'].includes(r.field) && !r.value))
      issues.push('time')
    if (!submit.length && !matches('submit').length) issues.push('submit')
    if (!opts.registered && !register.length && !matches('register').length) issues.push('register')
    if (!team || (team[1] === null && profile.team > 1)) issues.push('team')
    if (rejected.length) issues.push('model')
    const conditions = matches('condition')
    const needsReview = conditions.length > 0 && !opts.confirmed
    const fact = { rows, issues, rejected, conditions, register, submit, team: team || null }
    if (issues.length)
      return { ...fact, state: conflict ? 'conflict' : 'missing', part: null, deadline: null }
    if (needsReview && conditions.some((c) => c.role))
      return { ...fact, state: 'review', part: null, deadline: null }
    const event = {
      name: opts.name,
      id: 'rule-check',
      tags: [],
      team,
      hours: opts.effort,
      register: register[0],
      submit: submit[0],
      kvm: matches('kvm').length > 0,
      sources: sources.filter((s) => s.text.trim()).map(() => ({ review: { status: 'matched' } })),
    }
    const decision = Engine.decide(event, profile, opts.registered, opts.now)
    const state = needsReview && ['fit', 'tight'].includes(decision.state) ? 'review' : decision.state
    return {
      ...fact,
      state,
      part: decision.part,
      deadline: new Date(decision.deadline).toISOString(),
      gap: decision.gap,
    }
  }
  function inspect(sources, profile, opts) {
    return decide(sources, extract(sources, opts.claims), profile, opts)
  }

  return { inspect, extract, decide, instant }
})()
