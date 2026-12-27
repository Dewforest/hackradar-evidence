'use strict'
const $ = (id) => document.getElementById(id)
const escapeHTML = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const symbols = {
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
  scan: '<circle cx="12" cy="12" r="9"/><path d="M12 12l7-7M12 7a5 5 0 1 0 5 5"/><circle cx="12" cy="12" r="1"/>',
  out: '<path d="M6 18 18 6m-10 0h10v10"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-4L3 10m0-6v6h6M4 13a8 8 0 0 0 14 4l3-3m0 6v-6h-6"/>',
  date: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18M8 15h3"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 5 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6m2 4q3 1 3 5"/>',
  alert: '<path d="M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v4M12 17v.1"/>',
  yes: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  sliders:
    '<path d="M3 7h10m4 0h4M3 17h4m4 0h10"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  pin: '<path d="m12 2 3.5 6.5L22 12l-6.5 3.5L12 22l-3.5-6.5L2 12l6.5-3.5z"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  notes: '<path d="M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3"/>',
}
const icon = (key, s = 17, fill = false) =>
  '<svg aria-hidden="true" width="' +
  s +
  '" height="' +
  s +
  '" viewBox="0 0 24 24" fill="' +
  (fill ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
  symbols[key] +
  '</svg>'
const artwork = {
  future: '<path d="M7 19 18 8m-7 18 15-15M9 34 34 9M15 36 36 15M24 36 36 24" stroke-width="4.2"/>',
  sentry:
    '<path d="M4 33h8a11 11 0 0 0-5-9l3-5a17 17 0 0 1 8 14h5A23 23 0 0 0 13 14l6-10 17 29h-8" stroke-width="2.7"/>',
  web: '<circle cx="20" cy="20" r="14"/><ellipse cx="20" cy="20" rx="6" ry="14"/><path d="M6 20h28M9 12h22M9 28h22"/>',
  sglang: '<path d="m5 14 14-8 16 8-16 8zM5 21l14 8 16-8M5 28l14 8 16-8" stroke-width="2.5"/>',
  virtax: '<path d="m6 13 14-8 14 8v15l-14 8-14-8zM6 13l14 8 14-8M20 36V21m-7-4 14-8" stroke-width="2.4"/>',
}
const emblem = (e) =>
  '<span class="emblem" style="background:' +
  e.accent +
  '"><svg aria-hidden="true" width="31" height="31" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">' +
  artwork[e.id] +
  '</svg></span>'
let prefs = {
  lang: navigator.language.startsWith('zh') ? 'zh' : 'en',
  team: 1,
  hours: 16,
  focus: 'Agent',
  kvm: false,
  saved: [],
  entered: [],
}
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem('hackradar-v1') || '{}'))
} catch {
  /* Storage can be unavailable for file previews. */
}
const requestedLanguage = new URLSearchParams(location.search).get('lang')
if (['en', 'zh'].includes(requestedLanguage)) prefs.lang = requestedLanguage
let current = '',
  view = location.hash === '#check' ? 'check' : 'board',
  tab = 'brief',
  sort = 'match',
  now = Date.now(),
  busy = '',
  messageTimer
let data = globalThis.RADAR
let evidenceReview = null
const personal = {}
const isServer = location.protocol === 'http:' && location.hostname === '127.0.0.1'
const t = (zh, en) => (prefs.lang === 'zh' ? zh : en)
const pair = (arr) => t(...arr)
const saved = (id) => prefs.saved.includes(id)
const label = (d) => (d.part === 'register' ? t('报名', 'Register') : t('提交', 'Submit'))
const teamLabel = (n) => (n === 1 ? t('单人', 'Solo') : n + t(' 人', ' people'))
const tzDate = (time) => new Date(+new Date(time) + 8 * 3600000).toISOString()
const date = (time) => tzDate(time).slice(5, 16).replace('-', '/').replace('T', ' ')
const year = (time) => tzDate(time).slice(0, 4)
const project = (d) => personal[d.e.id]?.[prefs.lang] || PROPOSALS[d.e.id][prefs.lang]
const link = (url, body, cls = '') =>
  '<a class="' +
  cls +
  '" href="' +
  escapeHTML(url) +
  '" target="_blank" rel="noopener noreferrer">' +
  body +
  icon('out', 16) +
  '</a>'
const btn = (action, html, cls = '', extra = '') =>
  '<button type="button" data-act="' + action + '" class="' + cls + '" ' + extra + '>' + html + '</button>'
function persist() {
  try {
    localStorage.setItem('hackradar-v1', JSON.stringify(prefs))
  } catch {
    toast(t('此浏览器仅保留本次设置', 'Preferences will last for this session only'))
  }
}
function toast(text) {
  $('message').textContent = text
  $('message').hidden = false
  clearTimeout(messageTimer)
  messageTimer = setTimeout(() => ($('message').hidden = true), 4500)
}
function decisions() {
  const ranked = data.events.map((e) => Engine.decide(e, prefs, prefs.entered.includes(e.id), now))
  return ranked.sort(
    sort === 'match'
      ? Engine.order
      : (a, b) => Number(a.deadline <= now) - Number(b.deadline <= now) || a.deadline - b.deadline,
  )
}
function stateText(d) {
  const states = {
    fit: t('条件匹配', 'Profile fits'),
    tight: t('时间偏紧', 'Tight schedule'),
    check: t('待核对', 'Check rules'),
    team: t('还缺 ' + d.gap + ' 人', 'Need ' + d.gap + ' more'),
    large: t('超过队伍上限', 'Team too big'),
    late: t('报名结束', 'Entry closed'),
    closed: t('已截止', 'Closed'),
    kvm: t('需要 KVM', 'Needs KVM'),
    window: t('请查报名状态', 'Check deadline'),
  }
  return states[d.state]
}
function remaining(d) {
  const n = Math.ceil((d.deadline - now) / 60000)
  if (n <= 0) return stateText(d)
  if (n < 60) return n + t(' 分钟', ' min')
  if (n < 1440) return Math.floor(n / 60) + t(' 小时 ', 'h ') + (n % 60) + t(' 分钟', 'm')
  return Math.floor(n / 1440) + t(' 天 ', 'd ') + Math.floor((n % 1440) / 60) + t(' 小时', 'h')
}
function sourceStatus(s) {
  const r = s.review
  if (r.status === 'matched') return t('原文命中', 'Text matched')
  if (r.status === 'changed') return t('部分字段未命中', 'Text not fully matched')
  return t('读取失败', 'Read failed') + ' · ' + r.reason
}
function profileBar() {
  return (
    '<section class="profile"><div class="caps">' +
    t('参赛条件', 'Your profile') +
    '</div><span>' +
    icon('people') +
    teamLabel(prefs.team) +
    '</span><span>' +
    icon('time') +
    prefs.hours +
    t(' 小时', ' h') +
    '</span><span>' +
    icon('pin') +
    prefs.focus +
    '</span><span class="subtle">' +
    (prefs.kvm ? 'Linux / KVM' : t('无 KVM 主机', 'No KVM host')) +
    '</span>' +
    btn('profile', icon('sliders') + t('调整条件', 'Edit profile'), 'outline') +
    '</section>'
  )
}
function card(d) {
  const e = d.e
  return btn(
    'event',
    '<span class="card-top">' +
      emblem(e) +
      '<span class="card-name">' +
      escapeHTML(e.name) +
      (saved(e.id) ? icon('bookmark', 14, true) : '') +
      '<small>' +
      escapeHTML(e.by) +
      '</small></span>' +
      icon('next', 17) +
      '</span>' +
      '<span class="card-line"><span class="badge b-' +
      d.state +
      '">' +
      stateText(d) +
      '</span><span class="money">' +
      e.prize +
      '</span><span class="card-date ' +
      (d.urgent ? 'urgent' : '') +
      '">' +
      (d.urgent ? icon('time', 13) : '') +
      label(d) +
      ' ' +
      date(d.deadline).slice(0, d.urgent ? 11 : 5) +
      '</span></span>',
    'card ' + (e.id === current ? 'active' : ''),
    'data-id="' + e.id + '" aria-pressed="' + (current === e.id) + '"',
  )
}
function signal() {
  return (
    '<svg class="signal" aria-hidden="true" viewBox="0 0 280 210"><defs><pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#b4e8bb" opacity=".26"/></pattern><linearGradient id="beam"><stop stop-color="#c7f96b" stop-opacity=".05"/><stop offset="1" stop-color="#c7f96b" stop-opacity=".6"/></linearGradient></defs><rect width="280" height="210" fill="url(#dots)"/><g transform="translate(164,102)"><g fill="none" stroke="#c6fad9" stroke-opacity=".26">' +
    [24, 49, 74, 99, 124, 149].map((r) => '<circle r="' + r + '"/>').join('') +
    '<path d="M-161 0h300M0-150v300M-120-120l240 240M-120 120l240-240" stroke-dasharray="3 5"/></g><path d="M0 0 33-120A124 124 0 0 1 108-61Z" fill="url(#beam)"/><path d="M0 0 108-61" stroke="#dafa91"/><g fill="#dafa91"><circle r="3"/><circle cx="68" cy="-38" r="5"/><circle cx="68" cy="-38" r="13" fill="none" stroke="#dafa91" stroke-opacity=".45"/><circle cx="-47" cy="30" r="3"/><circle cx="59" cy="67" r="3"/></g></g></svg>'
  )
}
function verdict(d) {
  const e = d.e
  const because = {
    fit: t('人数和时间预算符合初筛条件。', 'Team size and available time fit the first screen.'),
    tight: t(
      '预计需要 ' +
        e.hours +
        ' 小时，当前可用约 ' +
        Math.max(0, Math.floor(d.usable)) +
        ' 小时。建议缩小演示范围。',
      'Estimate: ' +
        e.hours +
        ' h. About ' +
        Math.max(0, Math.floor(d.usable)) +
        ' h available. Narrow the demo.',
    ),
    team: t(
      '主办方要求 ' + e.team[0] + '–' + e.team[1] + ' 人。组队完成才算报名成功。',
      'Teams must have ' + e.team[0] + '–' + e.team[1] + ' members. Form the team to finish registering.',
    ),
    large: t('人数上限为 ' + e.team[1] + ' 人。', 'Maximum team size is ' + e.team[1] + '.'),
    kvm: t(
      '先准备 Linux 6.17+ 与 KVM，缺少这台主机无法验证作品。',
      'Prepare a Linux 6.17+ host with KVM before building.',
    ),
    closed: t(
      '本轮投稿已结束，仍可查看证据和项目思路。',
      'Submissions have closed. Evidence and ideas remain available.',
    ),
    check: t(
      '关键规则本轮没有全部读到，请先核对主办方页面。',
      'Some key evidence is unavailable. Check the organizer’s page before entering.',
    ),
    late: t(
      '报名期已过。已在官网报名的用户可在这里标记，继续跟踪提交时间。',
      'Registration ended. If already registered, mark it here to track submission.',
    ),
    window: t(
      '较早的报名时间已过，另一来源仍在报名期内，请到报名页确认。',
      'The earlier cutoff passed. Verify registration on the live page.',
    ),
  }
  return (
    '<div class="reason"><div class="indicator ' +
    (d.state === 'fit' ? 'go' : '') +
    '">' +
    icon(d.state === 'fit' ? 'yes' : 'notes', 17) +
    '</div><div><strong>' +
    stateText(d) +
    (d.matches ? ' · ' + prefs.focus + t(' 方向', ' match') : '') +
    '</strong><p>' +
    because[d.state] +
    '</p></div></div>'
  )
}
function warning(d) {
  if (!d.conflict && d.verified) return ''
  let reason = !d.verified
    ? t(
        '本轮未能重新核实全部材料。请以原文为准。',
        'Some source checks were inconclusive. Verify against the original.',
      )
    : ''
  if (d.conflict === 'tool')
    reason = t(
      '官网要求使用 Future AGI，手册把追踪和评测列为加分项。建议接入并在演示中展示。',
      'The FAQ requires Future AGI. The guide treats tracing and evals as a bonus. Integrate both and show them.',
    )
  if (d.conflict === 'date')
    reason = t(
      '不同来源的报名时刻不一致。先按较早时间提醒，报名时确认原文时区。',
      'Two registration times differ. We use the earlier cutoff. Verify the time zones.',
    )
  return (
    '<aside>' +
    icon('alert', 19) +
    '<div><b>' +
    (d.conflict ? t('来源有分歧', 'Sources disagree') : t('需人工核对', 'Needs review')) +
    '</b><p>' +
    reason +
    '</p>' +
    btn('evidence', t('对照原文', 'Compare sources') + icon('next', 14), 'text') +
    '</div></aside>'
  )
}
function brief(d) {
  return (
    verdict(d) +
    warning(d) +
    '<h3>' +
    t('参赛清单', 'Entry checklist') +
    '</h3><ol>' +
    d.e.todo.map((v, i) => '<li><span>0' + (i + 1) + '</span>' + escapeHTML(pair(v)) + '</li>').join('') +
    '</ol>' +
    '<p class="note">' +
    t(
      '初筛只考虑你填写的条件。工时是原型估算，年龄、所在地和奖项资格需按原文确认。',
      'This screen uses your profile and estimated effort. Confirm age, country and prize eligibility in the rules.',
    ) +
    '</p>'
  )
}
function evidence(d) {
  return (
    '<h3>' +
    t('原文与核对状态', 'Evidence check') +
    '</h3>' +
    d.e.sources
      .map(
        (s) =>
          '<article class="source"><div>' +
          link(s.url, escapeHTML(s.label)) +
          '<small class="' +
          (s.review.status === 'matched' ? 'ok' : 'review') +
          '">' +
          escapeHTML(sourceStatus(s)) +
          '</small></div><blockquote lang="en">' +
          escapeHTML(s.quote) +
          '</blockquote>' +
          '<p>' +
          s.checks
            .map(
              (f, i) =>
                '<span class="' +
                (s.review.status === 'matched' || (s.review.missing && !s.review.missing.includes(i + 1))
                  ? 'found'
                  : 'unread') +
                '">' +
                escapeHTML(f) +
                '</span>',
            )
            .join('') +
          '</p></article>',
      )
      .join('') +
    '<p class="note">' +
    t(
      '原文摘录于 2026/12/27。每次刷新会核对摘录和关键字段是否仍出现。未命中可能来自网页变更或动态加载，不直接判为规则变更。',
      'Excerpts curated Dec 27, 2026. Refresh checks for the quoted phrases and key fields. A missing phrase may indicate a dynamic page, not a rule change.',
    ) +
    '</p>'
  )
}
function idea(d) {
  const p = project(d)
  return (
    '<div class="idea"><div class="caps">' +
    (personal[d.e.id] ? t('本次生成', 'Custom proposal') : t('预生成方案', 'Prepared proposal')) +
    ' · CODEX</div><h2>' +
    escapeHTML(p.title) +
    '</h2><p>' +
    escapeHTML(p.pitch) +
    '</p></div>' +
    ['build', 'prove', 'demo']
      .map(
        (k, i) =>
          '<div class="stage"><b>' +
          [t('实现', 'Build'), t('验收', 'Test'), t('演示', 'Demo')][i] +
          '</b><p>' +
          escapeHTML(p[k]) +
          '</p></div>',
      )
      .join('') +
    '<div class="actions">' +
    btn('copy', icon('copy') + t('复制方案', 'Copy plan'), 'outline') +
    btn(
      'generate',
      icon('pin') + (busy === 'plan' ? t('生成中…', 'Generating…') : t('按我的条件生成', 'Generate for me')),
      'solid',
      busy ? 'disabled' : '',
    ) +
    '</div><p class="note">' +
    t(
      '方案里的数字是验收目标。重新生成会调用本机 Codex，使用账号额度。',
      'Figures here are targets. Regenerating uses your local Codex account quota.',
    ) +
    '</p>'
  )
}
function detail(d) {
  const e = d.e
  const deadline = (s, time) =>
    '<div><small>' + s + ' · ' + year(time) + '</small><b>' + date(time) + '</b></div>'
  return (
    '<div id="detail"><div class="hero">' +
    signal() +
    '<div class="eyebrow"><i></i>' +
    escapeHTML(e.by) +
    '</div><h1>' +
    escapeHTML(e.name) +
    '</h1><p>' +
    escapeHTML(pair(e.topic)) +
    '</p><div class="hero-data"><b>' +
    e.prize +
    '</b><span>' +
    icon('people', 16) +
    (e.team[1] ? e.team[0] + '–' + e.team[1] + t(' 人', ' people') : t('可单人', 'Solo OK')) +
    '</span><span>' +
    icon('time', 16) +
    t('约 ', '~') +
    e.hours +
    ' h</span></div></div>' +
    '<section class="paper"><div class="schedule">' +
    (d.register ? deadline(t('报名', 'Apply by'), d.register) : '') +
    deadline(t('提交', 'Submit by'), d.submit) +
    '<div class="' +
    (d.urgent ? 'urgent' : '') +
    '"><small>' +
    label(d) +
    t('倒计时', ' · time left') +
    '</small><b>' +
    remaining(d) +
    '</b></div></div>' +
    '<div class="actions">' +
    link(e.url, t('前往赛事官网', 'Visit event'), 'solid') +
    btn(
      'calendar',
      icon('date') + t('导出日历', 'Calendar'),
      'outline',
      Engine.calendar(d, now) ? '' : 'disabled',
    ) +
    btn(
      'save',
      icon('bookmark', 17, saved(e.id)) + (saved(e.id) ? t('已收藏', 'Saved') : t('收藏', 'Save')),
      'outline',
    ) +
    '</div>' +
    (d.register
      ? '<label class="reg"><input type="checkbox" id="entered" ' +
        (d.registered ? 'checked' : '') +
        '>' +
        t('我已在官网报名，切换为提交倒计时', 'Already registered on the event site · track submission') +
        '</label>'
      : '') +
    '<div class="tabs">' +
    [
      ['brief', t('参赛判断', 'Decision')],
      ['evidence', t('规则证据', 'Evidence') + ' <sup>' + e.sources.length + '</sup>'],
      ['idea', t('作品方案', 'Project idea')],
    ]
      .map(([id, title]) => btn(id, title, tab === id ? 'active' : '', 'aria-pressed="' + (tab === id) + '"'))
      .join('') +
    '</div>' +
    '<section id="pane">' +
    { brief, evidence, idea }[tab](d) +
    '</section></section></div>'
  )
}
function render() {
  now = Date.now()
  document.documentElement.lang = t('zh-CN', 'en')
  document.title = 'HackRadar · ' + t('参赛雷达', 'Competition radar')
  const ranked = decisions()
  const rows = ranked.filter((d) => view !== 'saved' || saved(d.e.id))
  const active = rows.find((d) => d.e.id === current) || rows[0]
  current = active?.e.id || ''
  const leads = data.discovery.leads
  $('header').innerHTML =
    '<div class="nav"><a class="brand" href="#" data-act="board"><span>' +
    icon('scan', 25) +
    '</span>HackRadar</a><nav>' +
    [
      ['board', t('机会看板', 'Shortlist')],
      ['check', t('核验新赛事', 'Rule check')],
      ['discover', t('发现', 'Discover') + ' <sup>' + leads.length + '</sup>'],
      ['saved', t('收藏', 'Saved') + ' <sup>' + prefs.saved.length + '</sup>'],
    ]
      .map(([k, v]) => btn(k, v, view === k ? 'active' : ''))
      .join('') +
    '</nav><span class="grow"></span>' +
    btn(
      'sync',
      icon('refresh', 16) + (busy === 'refresh' ? t('核对中', 'Checking') : t('核对来源', 'Check sources')),
      'quiet',
      busy ? 'disabled' : '',
    ) +
    btn('lang', t('EN', '中文'), 'locale') +
    '</div>'
  if (view === 'check') return renderIntake()
  const top =
    '<div class="pagehead"><div><h2>' +
    {
      board: t('适合我的比赛', 'Your shortlist'),
      discover: t('发现新比赛', 'Discover events'),
      saved: t('我的收藏', 'Saved events'),
    }[view] +
    '</h2><p>' +
    (view === 'discover'
      ? t(
          'Devpost 提供的公开线索，参赛条件待核对。',
          'Public Devpost leads. Check eligibility at the source.',
        )
      : t(
          '共 ' + rows.length + ' 场 · ' + rows.filter((d) => d.state === 'fit').length + ' 场符合当前条件',
          '' +
            rows.length +
            ' events · ' +
            rows.filter((d) => d.state === 'fit').length +
            ' match your profile',
        )) +
    '</p></div>' +
    btn('check', icon('notes') + t('核验新赛事', 'Check new rules'), 'solid new-rules') +
    '<div class="stamp">' +
    '<span><i></i>' +
    t('北京时间', 'Beijing · UTC+8') +
    '</span>' +
    t('数据快照 ', 'Snapshot ') +
    date(view === 'discover' ? data.discovery.when : data.when) +
    '</div></div>'
  if (view === 'discover') {
    $('main').innerHTML =
      top +
      (data.discovery.error
        ? '<aside>' +
          escapeHTML(data.discovery.error) +
          t(' · 上次发现未成功，显示旧快照', ' · Refresh failed. Showing previous results.') +
          '</aside>'
        : '') +
      '<div class="finder"><label class="search"><input type="search" id="search" placeholder="' +
      t('搜索比赛名或方向', 'Filter by event or topic') +
      '"></label>' +
      btn(
        'review',
        icon('notes') +
          (busy === 'review' ? t('核对中…', 'Extracting…') : t('核对一段规则', 'Check an excerpt')),
        'solid',
        busy ? 'disabled' : '',
      ) +
      '</div><div id="quotes"></div><div class="leads">' +
      leads
        .map(
          (e, i) =>
            '<article><div class="caps">' +
            escapeHTML(e.tags.join(' · ')) +
            '</div><h3>' +
            escapeHTML(e.name) +
            '</h3><p>' +
            escapeHTML(e.period) +
            '</p><div><strong>' +
            escapeHTML(e.prize.replace('$ ', '$')) +
            '</strong>' +
            btn('inspect-lead', t('核验', 'Check'), 'text', 'data-id="' + i + '"') +
            link(e.url, 'Devpost') +
            '</div></article>',
        )
        .join('') +
      '</div><p id="empty" hidden>' +
      t('没有找到相关比赛', 'No matching events') +
      '</p>'
    if (evidenceReview) {
      $('quotes').innerHTML =
        '<h3>' +
        t('逐字引用 · 未命中时不推断', 'Verbatim excerpts · no guesses') +
        '</h3>' +
        Object.entries(evidenceReview)
          .map(
            ([key, value]) =>
              '<div class="stage"><b>' +
              {
                team: t('人数', 'Team'),
                region: t('地区', 'Region'),
                register: t('报名', 'Sign-up'),
                submit: t('提交', 'Submit'),
                requires: t('要求', 'Required'),
              }[key] +
              '</b><p>' +
              escapeHTML(value || t('未找到可核对的原文', 'No verified quote')) +
              '</p></div>',
          )
          .join('') +
        btn('clear', t('清除本次核对', 'Clear excerpts'), 'text')
    }
    return
  }
  $('main').innerHTML =
    top +
    profileBar() +
    (active
      ? '<div class="columns"><section class="left"><div class="sortline"><span>' +
        t('比赛', 'Events') +
        ' · ' +
        rows.length +
        '</span><label><select id="sort" aria-label="' +
        t('排序', 'Sort') +
        '"><option value="match">' +
        t('按匹配排序', 'Best fit first') +
        '</option><option value="date" ' +
        (sort === 'date' ? 'selected' : '') +
        '>' +
        t('最近截止', 'Deadline first') +
        '</option></select></label></div><div class="cards">' +
        rows.map(card).join('') +
        '</div></section>' +
        detail(active) +
        '</div>'
      : '<div class="empty">' +
        icon('bookmark', 32) +
        '<h3>' +
        t('还没收藏比赛', 'No saved events') +
        '</h3>' +
        btn('board', t('查看比赛', 'See all events'), 'solid') +
        '</div>') +
    '<footer>HackRadar · ' +
    t(
      '收藏与条件保存在当前浏览器。官方报名请前往赛事网站。',
      'Preferences stay in this browser. Enter on the organizer’s site.',
    ) +
    '</footer>'
  const strip = document.querySelector('.cards')
  if (strip && window.innerWidth <= 820)
    strip.scrollLeft = strip.querySelector('.active').offsetLeft - strip.offsetLeft
}
function modal(body) {
  $('dialog').innerHTML = btn('close', icon('close'), 'x', 'aria-label="' + t('关闭', 'Close') + '"') + body
  $('dialog').showModal()
}
function profileDialog() {
  modal(
    '<h2>' +
      t('我的参赛条件', 'Your profile') +
      '</h2><form id="profile">' +
      '<label>' +
      t('参赛人数', 'Team size') +
      '<select name="team">' +
      [1, 2, 3, 4, 5, 6]
        .map(
          (n) =>
            '<option ' +
            (n === prefs.team ? 'selected' : '') +
            ' value="' +
            n +
            '">' +
            teamLabel(n) +
            '</option>',
        )
        .join('') +
      '</select></label>' +
      '<label>' +
      t('能投入的总工时', 'Total hours available') +
      '<input type="number" name="hours" min="1" max="168" required value="' +
      prefs.hours +
      '"></label>' +
      '<label>' +
      t('首选技术方向', 'Preferred topic') +
      '<select name="focus">' +
      ['Agent', 'Web', 'Infra']
        .map((f) => '<option ' + (f === prefs.focus ? 'selected' : '') + '>' + f + '</option>')
        .join('') +
      '</select></label>' +
      '<label class="reg"><input name="kvm" type="checkbox" ' +
      (prefs.kvm ? 'checked' : '') +
      '>' +
      t('有支持 KVM 的 Linux 6.17+ 主机', 'Linux 6.17+ host with KVM available') +
      '</label>' +
      '<p class="note">' +
      t(
        '先检查时间、人数、硬件和证据，再按方向匹配。匹配度相同时，优先留出至少一天准备。',
        'Check deadlines, team, hardware and evidence first. Match the topic next, preferring at least a day of lead time.',
      ) +
      '</p><button class="solid full">' +
      t('更新推荐', 'Update matches') +
      '</button></form>',
  )
}
function localInstructions() {
  modal(
    '<h2>' +
      t('连接本机服务', 'Run locally') +
      '</h2><p>' +
      t(
        '当前是离线快照。双击项目里的「启动.command」，在自动打开的页面继续。或在项目目录运行',
        'This is a static preview. Open the Mac launcher or run this from the project folder.',
      ) +
      '</p><code>python3 radar.py serve --open</code><p class="note">' +
      t(
        '核对来源需要联网。生成方案还需要已登录的 Codex CLI。',
        'Live checks use public websites. Custom proposals need a signed-in Codex CLI.',
      ) +
      '</p>',
  )
}
function excerptDialog() {
  if (!isServer) return localInstructions()
  modal(
    '<h2>' +
      t('核对一段规则', 'Check an excerpt') +
      '</h2><form id="excerpt"><label>' +
      t('只粘贴公开赛事原文，30 到 10,000 字符。', 'Paste public contest rules only. 30–10,000 characters.') +
      '<textarea required minlength="30" maxlength="10000" rows="8" name="text"></textarea></label><p class="note">' +
      t(
        '确认后会把这段文字交给本机 Codex CLI，消耗账号额度。只显示可以在原文中逐字找到的摘录。',
        'This sends the pasted text to Codex CLI using your account quota. Only exact source matches are displayed.',
      ) +
      '</p><button class="solid full">' +
      t('确认发送并提取', 'Send to Codex and extract') +
      '</button></form>',
  )
}
async function request(action, excerpt) {
  if (!isServer) return localInstructions()
  if (busy) return
  const id = current,
    profile = { event: id, team: prefs.team, hours: prefs.hours, focus: prefs.focus }
  busy = action
  render()
  try {
    const res = await fetch('/' + action, {
      method: 'POST',
      headers: { 'X-Radar': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(action === 'plan' ? profile : action === 'review' ? { excerpt } : {}),
    })
    if (!res.ok) throw Error('HTTP ' + res.status)
    const reply = await res.json()
    if (action === 'review') {
      evidenceReview = reply
      toast(t('已核对原文', 'Source checked'))
    } else if (action === 'plan') {
      if (profile.team === prefs.team && profile.hours === prefs.hours && profile.focus === prefs.focus) {
        personal[id] = reply
        toast(t('已生成新方案', 'New plan ready'))
      } else toast(t('条件已变，未覆盖方案', 'Profile changed. Plan not replaced.'))
    } else {
      data = reply
      const n = data.events.flatMap((e) => e.sources).filter((s) => s.review.status !== 'matched').length
      toast(
        t('核对完成，' + n + ' 份来源仍需复核', n + ' sources need manual review') +
          (data.discovery.error ? ' · Devpost ' + data.discovery.error : ''),
      )
    }
  } catch (err) {
    toast(t('操作失败。请检查本机服务及命令行日志 ', 'Action failed. Check server logs. ') + err.message)
  } finally {
    busy = ''
    render()
  }
}
function toggle(key, id) {
  prefs[key] = prefs[key].includes(id) ? prefs[key].filter((k) => k !== id) : [...prefs[key], id]
  persist()
}
document.addEventListener('submit', (event) => {
  event.preventDefault()
  if (event.target.id === 'excerpt') {
    const text = new FormData(event.target).get('text')
    $('dialog').close()
    return request('review', text)
  }
  if (event.target.id !== 'profile') return
  const fd = new FormData(event.target)
  Object.assign(prefs, {
    team: Number(fd.get('team')),
    hours: Number(fd.get('hours')),
    focus: fd.get('focus'),
    kvm: fd.has('kvm'),
  })
  for (const id of Object.keys(personal)) delete personal[id]
  persist()
  $('dialog').close()
  current = ''
  tab = 'brief'
  sort = 'match'
  render()
})
document.addEventListener('input', (event) => {
  if (event.target.id !== 'search') return
  const key = event.target.value.trim().toLowerCase()
  let count = 0
  document.querySelectorAll('.leads article').forEach((row) => {
    row.hidden = !row.textContent.toLowerCase().includes(key)
    if (!row.hidden) count++
  })
  $('empty').hidden = Boolean(count)
})
document.addEventListener('change', (event) => {
  if (event.target.id === 'sort') {
    sort = event.target.value
    current = ''
    tab = 'brief'
    render()
  }
  if (event.target.id === 'entered') {
    toggle('entered', current)
    render()
  }
})
document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-act]')
  if (!button) return
  event.preventDefault()
  const action = button.dataset.act
  const selected = decisions().find((d) => d.e.id === current)
  switch (action) {
    case 'lang':
      prefs.lang = t('en', 'zh')
      persist()
      break
    case 'inspect-lead': {
      const lead = data.discovery.leads[Number(button.dataset.id)]
      openCase({ name: lead.name, sources: [{ url: lead.url, text: '' }] }, false)
      view = 'check'
      history.replaceState(null, '', '#check')
      window.scrollTo(0, 0)
      break
    }
    case 'check':
    case 'board':
    case 'discover':
    case 'saved':
      view = action
      history.replaceState(null, '', view === 'check' ? '#check' : '#')
      current = ''
      tab = 'brief'
      window.scrollTo(0, 0)
      break
    case 'close':
      return $('dialog').close()
    case 'profile':
      return profileDialog()
    case 'event':
      current = button.dataset.id
      tab = 'brief'
      break
    case 'brief':
    case 'evidence':
    case 'idea':
      tab = action
      break
    case 'save':
      toggle('saved', current)
      break
    case 'review':
      return excerptDialog()
    case 'clear':
      evidenceReview = null
      break
    case 'sync':
      return isServer ? request('refresh') : localInstructions()
    case 'generate':
      if (!isServer) return localInstructions()
      return modal(
        '<h2>' +
          t('生成我的项目方案', 'Generate a proposal') +
          '</h2><p>' +
          t(
            '本机会调用一次 Codex CLI，发送所选公开赛题、人数、工时和方向，消耗账号额度。结果只保留在本页。',
            'One local Codex CLI call will use account quota. Only the editorial brief, hours, team size and topic go to the model. The result stays in this page.',
          ) +
          '</p>' +
          btn('proceed', t('确认生成', 'Generate'), 'solid full'),
      )
    case 'proceed':
      $('dialog').close()
      return request('plan')
    case 'copy': {
      const text = [selected.e.name, ...Object.values(project(selected)), selected.e.url].join('\n\n')
      try {
        await navigator.clipboard.writeText(text)
        toast(t('已复制', 'Copied'))
      } catch {
        modal(
          '<h2>' +
            t('复制方案', 'Copy plan') +
            '</h2><textarea readonly rows="12">' +
            escapeHTML(text) +
            '</textarea>',
        )
        $('dialog').querySelector('textarea').select()
      }
      return
    }
    case 'calendar': {
      const ics = Engine.calendar(selected, Date.now())
      if (!ics) {
        render()
        return
      }
      const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'HackRadar-' + current + '.ics'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 3000)
      toast(t('已生成日历文件，请在日历中导入', 'Calendar file created. Import to your calendar.'))
      return
    }
  }
  render()
  if (action === 'event' && window.innerWidth < 821) $('detail').scrollIntoView({ block: 'start' })
})
render()
setInterval(() => {
  if (view === 'check') {
    if (!document.hidden) showVerdict()
    return
  }
  if (
    view !== 'discover' &&
    !$('dialog').open &&
    !document.hidden &&
    document.activeElement === document.body
  )
    render()
}, 60000)
