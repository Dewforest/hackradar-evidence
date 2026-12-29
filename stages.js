'use strict'

function openTrial() {
  openCase(OMEGA_TRIAL.continued, true)
  draft.stage = { ...OMEGA_TRIAL.first, recorded: true, reader: 'codex' }
  draft.mode = 'omega'
}

function omegaBrief() {
  const { name, sources, registered, effort, replay, sampleTime } = draft
  const { team, hours, kvm } = prefs
  return {
    name, sources, registered, effort, profile: { team, hours, kvm },
    demo: replay, clock: replay ? new Date(sampleTime).toISOString() : null,
  }
}

function showStage() {
  render()
  if (view === 'check') $('stage').focus()
}

function stagePanel() {
  const s = draft.stage
  if (!s) return ''
  const done = s.status === 'completed'
  const saved = done ? draft.sources.length : (s.source || 0)
  const heading = s.recorded ? t('实测回放 · 虚构案例', 'Recorded run · Fictional case') :
    s.reader === 'codex' ? 'Omega + Codex' : t('Omega · 本机运行', 'Omega · On this device')
  const progress = draft.sources.map((_, i) => {
    const label = i >= saved ? t('待核验', 'Pending') : s.recorded
      ? (done && i > 0 ? t('恢复后读取', 'Read on resume') : t('已保存', 'Saved'))
      : s.reads.includes(i + 1) ? t('本次读取', 'Read now') : t('已复用', 'Reused')
    return '<li class="' + (i < saved ? 'checked-source' : '') + '"><b>S' + (i + 1) + '</b> ' + label + '</li>'
  }).join('')
  const resume = s.recorded ? t('继续回放', 'Resume recording') : s.reader === 'codex'
    ? t('继续使用 Codex', 'Resume with Codex') : t('继续核验', 'Resume review')
  const action = s.status === 'interrupted' ?
    tool('omega-retry', s.reader === 'codex' ? t('用 Codex 重试', 'Retry with Codex') : t('重试', 'Retry'), 'solid') +
    tool('omega-local', t('仅看规则', 'Rules only'), 'outline') :
    s.status === 'paused' ? tool('omega-resume', icon('next') + resume, 'solid') :
    s.recorded ? tool('omega-restart', icon('refresh') + t('重新回放', 'Replay'), 'outline') : ''
  const notes = s.threadId ? tool('omega-detail', t('查看运行记录', 'Run details'), 'small') : ''
  return '<section id="stage" tabindex="-1" aria-label="Omega">' +
    '<div class="rule-top"><strong>' + heading + '</strong><b>' + saved + ' / ' + draft.sources.length + '</b></div>' +
    '<ol>' + progress + '</ol><div class="rule-tools">' + action + notes + '</div></section>'
}

function stageNotes() {
  const s = draft.stage
  const explanation = s.recorded
    ? t('这次录制使用三段虚构公告。Omega 保存了来源 1 的结果。新进程继续处理其余两段，发现报名时间相差一小时。点击下方原始记录可对照同一个任务编号。回放不会向模型发送内容。',
      'Omega saved the first workshop notice. A second process checked the other two and found two signup times an hour apart. Compare the run ID in both files. This replay sends nothing to a model.')
    : t('读取标记对应本次实际执行的来源。已复用的证据来自这台电脑保存的同一任务。可在项目内的 omega/.runs/ 查看本机记录。',
      'Read now marks work performed by this process. Reused sources came from its saved checkpoint in omega/.runs/ on this device.')
  modal('<h2>' + t('运行记录', 'Run details') + '</h2><p>' + explanation + '</p><code>' +
    escapeHTML(s.threadId) + '</code><p class="rule-links">' + (s.recorded ?
      link('omega/evidence/first.json', t('暂停时', 'Paused JSON')) +
      link('omega/evidence/continued.json', t('恢复后', 'Final JSON')) : '') +
      link('https://github.com/Dewforest/hackradar-evidence/tree/main/omega', t('本地复现', 'Reproduce')) + '</p>')
}

function reviewOptions() {
  const available = draft.name.trim() && draft.sources.every(s => s.text.trim())
  const local = tool('omega-start', t('仅用本机规则', 'Use local rules'), 'outline', 'data-reader="rules"')
  const cloud = tool('omega-start', t('同意并用 Codex 核验', 'Approve Codex review'), 'solid', 'data-reader="codex"')
  const install = '<code>npm ci --prefix omega --ignore-scripts\npython3 radar.py serve --open</code>' +
    link('https://github.com/Dewforest/hackradar-evidence/tree/main/omega', t('查看安装步骤', 'Setup guide'))
  const ready = !available ? '<p>' + t('请填写比赛名和每段原文。', 'Enter a name and fill each source first.') + '</p>' :
    '<p>' + (draft.sources.length > 1 ?
      t('先在第一条来源后暂停。继续时会读取余下来源。', 'Pause after the first source. Resume to review the rest.') :
      t('只有一条来源，本次会直接完成。', 'A single source finishes in one pass.')) + ' ' +
    t('Omega 会在本机保存原文及核验记录。选择 Codex 会逐条发送公开原文，消耗账号额度。请勿输入私密资料。',
      'Omega stores excerpts and results locally. Choosing Codex sends each public excerpt separately using your CLI quota. Exclude private material.') +
    '</p><div class="rule-tools">' + local + cloud + '</div>'
  modal('<h2>' + t('分步核验公开规则', 'Review in stages') + '</h2>' +
    '<p>' + t('实测案例将替换当前输入。要保留它，请先选择「在本机保存」。', 'Opening the recorded case replaces this draft. Use Save locally first to keep it.') + '</p>' +
    tool('omega-trial', t('查看暂停的案例', 'Open paused case'), 'outline') +
    '<h3>' + t('核验你的输入', 'Check your own excerpts') + '</h3>' + (isServer ? ready : install))
}

async function startStage(reader, pause) {
  const target = draft
  // Keep the acquisition request stable. The verdict always uses the current profile and clock.
  const brief = draft.stage?.reader === reader && draft.stage.brief || omegaBrief()
  resetReview()
  const pending = { status: 'reading', brief, reader, pause, reads: [] }
  draft.stage = pending
  draft.mode = 'omega'
  busy = 'omega'
  showStage()
  try {
    const response = await fetch('/omega', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Radar': '1' },
      body: JSON.stringify({ brief, reader, consent: reader === 'codex', pause }),
    })
    if (!response.ok) throw Error('HTTP ' + response.status)
    const { result, reads } = await response.json()
    if (target !== draft || draft.stage !== pending) {
      toast(t('输入已变。本次核验结果未采用。', 'Inputs changed. The result was discarded.'))
      return
    }
    draft.stage = { ...result, reader, reads, brief, recorded: false }
  } catch (error) {
    if (target.stage === pending) pending.status = 'interrupted'
    toast(t('分步核验未完成。请核对依赖和授权，完成的来源可在重试时复用。',
      'Review interrupted. Check the local setup and reader access. Completed sources can be reused. ') + error.message)
  } finally {
    busy = ''
    if (target === draft && draft.stage) showStage()
    else render()
  }
}
