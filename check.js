'use strict'
const replayTime = Date.parse('2026-12-27T12:00:00Z')
let draft
const emptySource = () => ({ url: '', text: '' })
const vault = 'hackradar-rules'
function localCases() {
  try {
    return JSON.parse(localStorage.getItem(vault) || '[]')
  } catch {
    return []
  }
}
function openCase(event, replay) {
  const sources = event.sources.map((s) => ({ ...s }))
  const recorded = RECORDINGS.find(
    (r) => JSON.stringify(sources.map((s) => s.text)) === JSON.stringify(r.sources),
  )
  draft = {
    name: event.name,
    sources,
    registered: event.registered || false,
    effort: event.effort || 8,
    checks: new Set(),
    replay,
    sampleTime: event.clock ? Date.parse(event.clock) : replayTime,
    claims: recorded ? recorded.claims : null,
    review: recorded ? { mode: 'recording', claims: recorded.claims } : null,
    mode: recorded ? 'recording' : 'local',
  }
}
function checkLink(url) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && !u.username && !u.password ? u : null
  } catch {
    return null
  }
}
function tool(action, text, cls = '', extra = '') {
  return `<button type="button" data-tool="${action}" class="${cls}" ${extra}>${text}</button>`
}
function publicCard(s, i) {
  const uri = checkLink(s.url)
  const sourceLink = uri
    ? link(uri.href, escapeHTML(uri.host + uri.pathname.replace(/\/$/, '')))
    : t('仅粘贴原文', 'Pasted excerpt')
  return `<section class="sourcebox">
    <div class="src-head"><b>S${i + 1}</b><span>${sourceLink}</span>
      ${tool('edit-url', t('编辑链接', 'Edit link'), 'small', `data-index="${i}"`)}
      ${draft.sources.length > 1 ? tool('remove', icon('close', 15), 'small', `aria-label="${t('移除', 'Remove')} S${i + 1}" data-index="${i}"`) : ''}
    </div>
    <textarea aria-label="${t('来源', 'Source')} ${i + 1}" data-src="${i}" rows="${Math.max(
      2,
      Math.min(
        6,
        s.text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 58)), 0),
      ),
    )}" maxlength="3000"
      placeholder="${t('在此粘贴公开原文。附上年份、时区、报名和提交标签。', 'Paste a public excerpt. Include year, time zone, signup and submission labels.')}">${escapeHTML(s.text)}</textarea>
  </section>`
}
function renderIntake() {
  if (!draft) {
    if (new URLSearchParams(location.search).get('run') === 'omega') openTrial()
    else openCase(SAMPLES[0], true)
  }
  const cases = localCases()
  const demo = SAMPLES.findIndex((s) => JSON.stringify(s.sources) === JSON.stringify(draft.sources))
  $('main').innerHTML = `<div class="pagehead rule-title"><div>
    <h2>${t('核验新赛事', 'Can I enter?')}</h2>
    <p>${t('粘贴公开原文，核对人数和时间。点击任意证据跳回出处。', 'Paste public rules, compare deadlines and trace each finding to its source.')}</p></div>
    <div class="rule-choices">
      <select aria-label="${t('切换样本', 'Load example')}" id="case-list"><option value="">${t('载入样本或收藏', 'Examples & saved checks')}</option>
      <optgroup label="${t('真实公开样本 · 2026-12-27', 'Public samples · 27 Dec 2026')}">
      <option value="0">FrontierOR · EST</option><option value="1">AI Community Days · Paris</option><option value="3">Beyond the Prompt · Prizes</option></optgroup>
      <option value="2">${t('模拟 · 时区冲突', 'Simulation · Time conflict')}</option>
      <option value="omega">${t('模拟 · 中断恢复', 'Trial · Resume a review')}</option>
      ${cases.length ? ' <optgroup label="' + t('本机收藏', 'Saved on this device') + '">' + cases.map((c, i) => '<option value="s' + i + '">' + escapeHTML(c.name) + '</option>').join('') + '</optgroup>' : ''}
      </select>
      ${tool('new', '+ ' + t('新比赛', 'New event'), 'solid')}
    </div></div>
  <div class="rule-grid${draft.stage ? ' staged' : ''}">
    <div class="rule-paper intake">
      <div class="rule-top"><div class="caps">01 &nbsp; ${t('来源', 'Public rules')}</div>
      <span class="sample-label">${demo === 2 || draft.stage?.recorded ? t('模拟数据', 'Synthetic sample') : demo >= 0 ? t('公开摘录 · 12 月 27 日', 'Public sample · Dec 27') : t('自填原文', 'Your excerpts')}</span>
      </div>
      <input id="case-name" maxlength="100" aria-label="${t('赛事名', 'Event name')}" value="${escapeHTML(draft.name)}" placeholder="${t('比赛名', 'Event name')}">
      ${draft.sources.map(publicCard).join('')}
      <div class="rule-tools">
        ${tool('add', '+ ' + t('添加来源', 'Add source'), 'outline', draft.sources.length >= 4 ? 'disabled' : '')}
        ${tool('model', icon('pin') + (draft.mode === 'running' ? t('核验中…', 'Reviewing…') : t('请求 AI 复核', 'Ask Codex to review')), 'solid', busy || !draft.sources.some((s) => s.text.trim()) ? 'disabled' : '')}
      </div>
      <p class="rule-hint">${t('编辑后自动在浏览器核验。链接仅作索引，不抓取站点。AI 仅在你同意后发送原文。', 'Edits run locally. Links provide context only. Sending text to Codex requires your approval.')}</p>
    </div>
    <div id="verdict" aria-live="polite"></div>
  </div>
  <div class="case-footer">
   <div class="rule-tools">${tool('save', icon('bookmark') + t('在本机保存', 'Save locally'), 'outline')}
    ${tool('export', icon('notes') + t('导出证据', 'Export evidence'), 'outline')}
    ${tool('omega', icon('refresh') + t('分步核验', 'Review in stages'), 'outline', busy ? 'disabled' : '')}
    ${cases.some((c) => c.name === draft.name) ? tool('delete', t('删除此收藏', 'Remove saved check'), 'small') : ''}
    </div><div class="rule-links">
     ${link('eval/intake-report.html', t('新规则评测', 'Intake traces'))}
     ${link('eval/report.html', t('16 题评测', '16-case replay'))}
    </div>
  </div>`
  showVerdict()
}
function issueText(key) {
  return {
    team: t('请补充适用于当前人数的组队范围。', 'Find a team-size rule covering this profile.'),
    register: t(
      '请补充报名截止时间，或确认已完成报名。',
      'Find the signup cutoff or confirm you already registered.',
    ),
    submit: t('补充带年份和时区的提交截止时间。', 'Find a submission deadline with a year and zone.'),
    time: t(
      '时间或用途有歧义。请提供单条带年份、时区和用途的原文。',
      'Ask for a single labelled cutoff with year, time and unambiguous zone.',
    ),
    model: t(
      '有模型内容未通过逐字或用途核查，需人工核对。',
      'A model claim failed a source or role check. Verify it manually.',
    ),
    registerConflict: t(
      '报名截止时间不一致。请向主办方核实。',
      'Signup deadlines disagree. Ask the organizer which one applies.',
    ),
    submitConflict: t(
      '提交截止时间不一致。请核实是否属于同一轮。',
      'Submission deadlines disagree. Check if both apply to this round.',
    ),
    teamConflict: t(
      '队伍人数限制冲突。请核对所报赛道。',
      'Team-size rules disagree. Check the selected track.',
    ),
    sequenceConflict: t(
      '报名晚于提交。请核实两者是否属于同一轮。',
      'Signup ends after submission. Check that the dates cover the same stage.',
    ),
  }[key]
}
function currentCheck() {
  const options = {
    name: draft.name,
    registered: draft.registered,
    effort: draft.effort,
    claims: draft.claims,
    now: draft.replay ? draft.sampleTime : Date.now(),
  }
  const stage = draft.stage
  if (stage?.status === 'paused') {
    const { rows, rejected } = stage.verified
    return { rows, rejected, state: 'paused', conditions: [], issues: [], part: null, deadline: null }
  }
  if (stage?.status === 'reading' || stage?.status === 'interrupted')
    return { rows: [], rejected: [], state: stage.status, conditions: [], issues: [], part: null, deadline: null }
  if (stage?.status === 'completed') {
    const conditions = stage.decision.conditions
    const confirmed = conditions.length > 0 && conditions.every((_, i) => draft.checks.has(i))
    return RuleAgent.decide(draft.sources, stage.decision, prefs, { ...options, confirmed })
  }
  const first = RuleAgent.inspect(draft.sources, prefs, options)
  const confirmed = first.conditions.length > 0 && first.conditions.every((_, i) => draft.checks.has(i))
  return confirmed ? RuleAgent.inspect(draft.sources, prefs, { ...options, confirmed }) : first
}
function shownTime(iso) {
  return tzDate(iso).slice(0, 16).replace('T', ' ')
}
function quoteButton(row, content, cls) {
  return tool('quote', content, cls, 'data-row="' + currentVerdict.rows.indexOf(row) + '"')
}
function evidenceRow(r) {
  const field = {
    register: t('报名', 'Sign up'),
    submit: t('提交', 'Submit'),
    team: t('人数', 'Team'),
    kvm: 'KVM',
    unclear: t('待核对', 'Unresolved'),
  }[r.field]
  const value =
    r.field === 'team'
      ? r.value[1] === null
        ? t('可单人', 'Solo allowed')
        : r.value[0] + '–' + r.value[1]
      : r.field === 'kvm'
        ? t('需要', 'Required')
        : r.value
          ? shownTime(r.value)
          : t('待核实', 'Ask organizer')
  return quoteButton(
    r,
    `<span class="src-no">S${r.source}</span><span>
    <span class="fact-line">${r.proposed ? t('待确认 · ', 'Proposed · ') : ''}${field} <b>${value}</b></span><span class="fact-quote">${escapeHTML(r.quote)}</span></span>${icon('next', 16)}`,
    'finding',
  )
}
function conditionRow(r, i) {
  return `<div class="confirm">
    <input type="checkbox" id="confirm-${i}" data-confirm="${i}" ${draft.checks.has(i) ? 'checked' : ''}>
    <div><label for="confirm-${i}">${escapeHTML(r.question || t('我已核对并满足此条件', 'I have checked this requirement and can meet it.'))}</label>
      ${quoteButton(r, 'S' + r.source + ' · ' + escapeHTML(r.quote), 'fact-quote')}</div>
    </div>`
}
let currentVerdict
function showVerdict() {
  const d = (currentVerdict = currentCheck())
  const mode = {
    omega: draft.stage?.recorded ? t('Omega 与 Codex 实测回放', 'Recorded · Omega + Codex') :
      draft.stage?.reader === 'codex' ? 'Omega + Codex' : t('Omega 本机规则', 'Omega · Local rules'),
    recording: t('Codex 记录回放', 'Recorded Codex review'),
    live: t('本次 Codex 核验', 'Live Codex review'),
    running: t('等待 Codex 复核', 'Awaiting Codex'),
    local: t('本地规则', 'Local rules'),
    failed: t('AI 失败 · 仅本地', 'Codex failed · local only'),
  }[draft.mode]
  const title =
    {
      paused: t('首条来源已保存', 'First source saved'),
      reading: t('正在核验来源', 'Checking sources'),
      interrupted: t('分步核验中断', 'Review interrupted'),
      conflict: t('来源冲突', 'Sources disagree'),
      missing: t('缺少可靠依据', 'Need more evidence'),
      review: t('先确认附加条件', 'Check the fine print'),
      fit: t('符合已核验条件', 'Profile fits these rules'),
      tight: t('工时不足', 'Tight schedule'),
    }[d.state] || stateText(d)
  const next = {
    paused: t('还有来源待读。继续后再判断能否报名。', 'More sources remain. Resume before deciding whether to enter.'),
    reading: t('已核验的来源会保存在本机。', 'Each verified source is saved on this computer.'),
    interrupted: t('请检查安装和授权。重试会复用已核验的来源。', 'Check setup and reader access. Retry to reuse any saved sources.'),
    review: t('确认下方每一条限制再继续。', 'Confirm each condition below to proceed.'),
    fit:
      d.part === 'register'
        ? t('前往官网核对资格并报名。', 'Verify full eligibility and register on the official site.')
        : t('核对轮次与交付清单，然后在官网提交。', 'Verify the round and deliverables before submitting.'),
    team: t('在报名前先找到队友。', 'Find a teammate before applying.'),
    large: t('请向主办方核实分队要求。', 'Ask the organizer about splitting your team.'),
    kvm: t('准备好支持 KVM 的主机。', 'Arrange a KVM host before committing.'),
    tight: t('请缩小作品范围或调整可投入时间。', 'Reduce the scope or increase available hours.'),
    late: t(
      '报名已截止。仅已报名时才切换状态。',
      'Signup closed. Only switch to submission if you registered.',
    ),
    closed: t('该轮已截止。', 'This submission round has ended.'),
  }[d.state]
  const modeTag =
    mode +
    (draft.claims
      ? ' · ' +
        (draft.claims.length - d.rejected.length) +
        '/' +
        draft.claims.length +
        ' ' +
        t('命中', 'matched')
      : '')
  $('verdict').innerHTML = `${stagePanel()}<div class="vhero ${d.state === 'conflict' ? 'warning' : ''}">
      <div class="rule-top"><span class="caps">02 &nbsp; ${t('建议', 'Decision')}</span>
        <button class="clock-switch" data-tool="clock">${icon('time', 13)} ${draft.replay ? t('演示时间', 'Demo clock') + ' · ' + tzDate(draft.sampleTime).slice(0,10) : t('当前时间', 'Live clock')} ${icon('refresh', 13)}</button>
      </div>
      <div class="outcome"><h2>${title}</h2>
        ${d.deadline ? `<span>${label(d)} · UTC+8<b>${shownTime(d.deadline)}</b></span>` : ''}
      </div>
      <p>${d.issues.length ? d.issues.map(issueText).join(' ') : next}</p>
    </div>
    <div class="rule-paper rule-facts">
      <div class="inline-profile">
        ${btn('profile', icon('sliders', 15) + teamLabel(prefs.team) + ' · ' + prefs.hours + 'h', 'edit-person')}
        <label>${t('预计', 'Build')} <input min="1" max="168" type="number" id="effort" value="${draft.effort}"> h</label>
        <label><input type="checkbox" id="done-signup" ${draft.registered ? 'checked' : ''}> ${t('已报名', 'Registered')}</label>
      </div>
      <div class="rule-top"><span class="caps">03 &nbsp; ${t('证据', 'Evidence')} · UTC+8</span>
        <div class="model-switch"><span class="model-tag">${modeTag}</span>
        ${draft.review ? tool('compare', draft.claims ? t('只看规则', 'Rules only') : t('恢复复核', 'Restore AI'), 'small') : ''}</div>
      </div>
      ${d.rows
        .filter((r) => r.field !== 'condition')
        .map(evidenceRow)
        .join('')}
      ${
        d.conditions.length
          ? `<div class="review-box"><div class="caps">${t('本人确认', 'Your confirmation')} · ${draft.checks.size}/${d.conditions.length}</div>
        ${d.conditions.map(conditionRow).join('')}</div>`
          : ''
      }
      ${d.rejected.length ? `<p class="rule-hint">${t('已拒绝', 'Rejected')} · ${d.rejected.map((r) => escapeHTML('S' + r.source + ' ' + r.field + ' (' + r.reason + ')')).join(', ')}</p>` : ''}
      ${d.issues.length ? tool('ask', icon('notes') + t('生成核实问题', 'Draft a clarification'), 'outline clarify') : ''}
      <p class="rule-hint">${t('只检查给定片段。确认完整资格需查官网。', 'Only the supplied excerpts are checked. Read the full rules before entering.')}</p>
    </div>`
}
function resetReview() {
  draft.checks.clear()
  draft.stage = null
  draft.claims = null
  draft.review = null
  draft.mode = 'local'
}
async function askCodex() {
  const requestFor = draft
  const sources = draft.sources.map((s) => s.text)
  busy = 'research'
  resetReview()
  draft.mode = 'running'
  render()
  try {
    const res = await fetch('/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Radar': '1' },
      body: JSON.stringify({ sources }),
    })
    if (!res.ok) throw Error('HTTP ' + res.status)
    const claims = await res.json()
    if (requestFor === draft && draft.mode === 'running') {
      draft.checks.clear()
      draft.claims = claims
      draft.mode = 'live'
      draft.review = { mode: 'live', claims }
      toast(t('AI 复核完成，已逐项比对原文。', 'Review complete. Claims checked against their sources.'))
    } else toast(t('输入已变，本次结果未采用。', 'Input changed. The response was discarded.'))
  } catch (err) {
    if (requestFor === draft && draft.mode === 'running') draft.mode = 'failed'
    toast(t('未完成 AI 复核，请检查本机 CLI。', 'Review failed. Check your local CLI. ') + err.message)
  } finally {
    busy = ''
    render()
  }
}
function saveCheck(remove) {
  const saved = localCases().filter((c) => c.name !== draft.name)
  if (!remove)
    saved.unshift({
      name: draft.name,
      sources: draft.sources,
      registered: draft.registered,
      effort: draft.effort,
    })
  try {
    localStorage.setItem(vault, JSON.stringify(saved))
    toast(
      remove
        ? t('已从本机移除', 'Removed from this device')
        : t('已保存原文。下次按实时时间重算。', 'Saved excerpts. Reopening uses the live clock.'),
    )
  } catch {
    toast(t('当前浏览器无法保存，请导出。', 'Storage unavailable. Export evidence instead.'))
  }
}
function exportCheck() {
  const { name, sources, registered, effort, claims, mode, replay } = draft
  const { team, hours, kvm } = prefs
  const record = {
    name,
    sources,
    registered,
    effort,
    profile: { team, hours, kvm },
    mode,
    claims,
    clock: new Date(replay ? draft.sampleTime : Date.now()).toISOString(),
    demo: replay,
    ...(draft.stage?.threadId && { checkpoint: {
      threadId: draft.stage.threadId, status: draft.stage.status,
      reader: draft.stage.reader, recorded: draft.stage.recorded, reads: draft.stage.reads,
    } }),
    confirmed: [...draft.checks].map((i) => i + 1),
    decision: currentCheck(),
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'HackRadar-evidence.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
document.addEventListener('input', (event) => {
  const el = event.target
  if (el.id === 'case-name') draft.name = el.value
  if (el.dataset.src === undefined) return
  draft.sources[+el.dataset.src].text = el.value
  el.rows = Math.max(2, Math.min(8, el.value.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 58)), 0)))
  resetReview()
  const sample = document.querySelector('.sample-label')
  sample.textContent = t('已编辑', 'Edited excerpts')
  document.querySelector('[data-tool=model]').disabled = busy || !draft.sources.some((s) => s.text.trim())
  showVerdict()
})
document.addEventListener('change', (event) => {
  const el = event.target
  if (el.id === 'case-list' && el.value) {
    if (el.value === 'omega') openTrial()
    else if (el.value[0] === 's') openCase(localCases()[+el.value.slice(1)], false)
    else openCase(SAMPLES[+el.value], true)
    render()
  } else if (el.id === 'done-signup') {
    draft.registered = el.checked
    showVerdict()
  } else if (el.id === 'effort') {
    if (el.value && el.validity.valid) draft.effort = +el.value
    showVerdict()
  } else if (el.dataset.confirm !== undefined) {
    const i = +el.dataset.confirm
    if (el.checked) draft.checks.add(i)
    else draft.checks.delete(i)
    showVerdict()
  }
})
document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-tool]')
  if (!el) return
  const i = Number(el.dataset.index)
  switch (el.dataset.tool) {
    case 'omega':
      return reviewOptions()
    case 'omega-trial':
      $('dialog').close()
      openTrial()
      return showStage()
    case 'omega-start':
      $('dialog').close()
      return startStage(el.dataset.reader, draft.sources.length > 1)
    case 'omega-resume':
      if (draft.stage.recorded) {
        draft.stage = { ...OMEGA_TRIAL.continued, recorded: true, reader: 'codex' }
        return showStage()
      }
      return startStage(draft.stage.reader, false)
    case 'omega-retry':
      return startStage(draft.stage.reader, draft.stage.pause)
    case 'omega-local':
      resetReview()
      return render()
    case 'omega-restart':
      openTrial()
      return showStage()
    case 'omega-detail':
      return stageNotes()
    case 'new':
      openCase({ name: '', sources: [emptySource()] }, false)
      render()
      return $('case-name').focus()
    case 'add':
      draft.sources.push(emptySource())
      resetReview()
      render()
      return document.querySelector('[data-src="' + (draft.sources.length - 1) + '"]').focus()
    case 'remove':
      draft.sources.splice(i, 1)
      resetReview()
      break
    case 'edit-url':
      return modal(
        `<h2>${t('公开来源', 'Public source')} S${i + 1}</h2><p>${t('可选。请输入 https 链接。', 'Optional HTTPS link. The app never fetches it.')}</p><input id="url-edit" maxlength="500" type="url" value="${escapeHTML(draft.sources[i].url)}" placeholder="https://…">${tool('update-url', t('完成', 'Done'), 'solid full', `data-index="${i}"`)}`,
      )
    case 'update-url': {
      const input = $('url-edit')
      const url = input.value.trim()
      if (url && !checkLink(url)) {
        input.setCustomValidity(t('请输入 HTTPS 链接', 'Use an HTTPS URL'))
        input.reportValidity()
        return
      }
      draft.sources[i].url = url
      if (draft.stage) resetReview()
      draft.checks.clear()
      $('dialog').close()
      break
    }
    case 'compare':
      draft.checks.clear()
      if (draft.claims) {
        draft.claims = null
        draft.mode = 'local'
      } else {
        draft.claims = draft.review.claims
        draft.mode = draft.review.mode
      }
      return showVerdict()
    case 'clock':
      draft.replay = !draft.replay
      return showVerdict()
    case 'model':
      if (!isServer) return localInstructions()
      return modal(`<h2>${t('复核公开规则', 'Review public rules')}</h2>
        <p>${t('仅将这些公开原文交给已登录的 Codex CLI，消耗账号额度。请勿发送私密信息。不会传递链接、档案或勾选结果。', 'Send these public excerpts through your signed-in Codex CLI using account quota. Omit private information. Links, profile and confirmations stay on this device.')}</p>
        <div class="caps">${draft.sources.length} ${t('个来源', 'sources')} · ${draft.sources.reduce((n, s) => n + s.text.length, 0)} ${t('字符', 'characters')}</div>
        ${tool('send', t('确认发送', 'Send to Codex'), 'solid full')}`)
    case 'send':
      $('dialog').close()
      return askCodex()
    case 'save':
      if (!draft.name.trim() || !draft.sources.some((s) => s.text.trim()))
        return toast(t('请填写名称和原文', 'Enter an event name and an excerpt.'))
      if (localCases().some((c) => c.name === draft.name))
        return modal(
          `<h2>${t('替换同名收藏？', 'Replace the saved check?')}</h2>${tool('replace', t('确认替换', 'Replace'), 'solid full')}`,
        )
      saveCheck(false)
      break
    case 'replace':
      $('dialog').close()
      saveCheck(false)
      break
    case 'delete':
      saveCheck(true)
      break
    case 'export':
      return exportCheck()
    case 'quote': {
      const row = currentVerdict.rows[+el.dataset.row]
      const node = document.querySelector('[data-src="' + (row.source - 1) + '"]')
      const start = node.value.indexOf(row.quote)
      node.focus()
      node.setSelectionRange(start, start + row.quote.length)
      node.scrollIntoView({ block: 'nearest' })
      return
    }
    case 'ask': {
      const d = currentCheck()
      const evidence = d.rows
        .filter((r) => r.field !== 'condition')
        .map((r) => 'S' + r.source + ' · ' + r.quote)
        .join('\n')
      const question = [
        draft.name,
        t(
          '请核实这几项规则并提供适用于本赛道的原文、时区和截止日期。',
          'Could you confirm the applicable rules, time zone and cutoffs for this track?',
        ),
        ...d.issues.map(issueText),
        evidence,
      ].join('\n\n')
      modal(
        '<h2>' +
          t('拟稿 · 不会发送', 'Draft only') +
          '</h2><textarea readonly rows="10">' +
          escapeHTML(question) +
          '</textarea>',
      )
      return $('dialog').querySelector('textarea').select()
    }
  }
  render()
})
