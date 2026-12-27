/* Portable decision functions. Every time is an ISO instant with its source offset. */
globalThis.Engine = (() => {
  const HOUR = 3600000
  function decide(e, profile, registered, now) {
    const registration = e.sources.map(s=>s.registration).filter(Boolean)
    if (e.register) registration.push(e.register)
    const dates = [...new Set(registration.map(Date.parse))]
    const policy = new Set(e.sources.map(s=>s.policy).filter(Boolean))
    const conflict = dates.length>1 ? 'date' : policy.size>1 ? 'tool' : null
    const submit = Date.parse(e.submit)
    const register = dates.length ? Math.min(...dates) : null
    const pending = !registered && register!==null
    const deadline = pending ? Math.min(register,submit) : submit
    const part = pending && register<=submit ? 'register' : 'submit'
    const gap = Math.max(e.team[0]-profile.team,0)
    const oversize = e.team[1] && profile.team>e.team[1]
    const missingKvm = e.kvm&&!profile.kvm
    const matches = e.tags.includes(profile.focus)
    const usable = Math.min(profile.hours,(submit-Math.max(now,e.start?Date.parse(e.start):0))/HOUR)
    const verified = e.sources.length>0 && e.sources.every(s=>s.review?.status==='matched')
    const state = now>=submit ? 'closed' :
      now>=deadline ? (conflict==='date' && now<Math.max(...dates) ? 'window' : 'late') :
      gap ? 'team' : oversize ? 'large' : missingKvm ? 'kvm' : !verified ? 'check' :
      usable<e.hours ? 'tight' : 'fit'
    const priority = ['fit','tight','check','window','team','large','kvm','late','closed'].indexOf(state)
    return {e,state,priority,deadline,part,conflict,register,submit,gap,matches,usable,registered,verified,
            urgent: deadline>now && deadline-now<24*HOUR}
  }
  function order(a,b) {
    return a.priority-b.priority || Number(b.matches)-Number(a.matches) ||
        Number(a.urgent)-Number(b.urgent) || a.deadline-b.deadline
  }
  function stamp(time) {
    return new Date(time).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z'
  }
  function calendar(d,now) {
    const items = []
    if(d.register>now && !d.registered) items.push(['register',d.register,'Register'])
    if(d.submit>now) items.push(['submit',d.submit,'Submit'])
    if(!items.length || ['window','late'].includes(d.state)) return ''
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HackRadar//Deadlines 1.0//EN','CALSCALE:GREGORIAN']
    for(const [key,time,label] of items) {
      const title = label+(key==='register'&&d.conflict==='date'?' (earlier cutoff)':'')+' - '+d.e.name
      lines.push('BEGIN:VEVENT','UID:'+d.e.id+'-'+key+'@hackradar.local','DTSTAMP:'+stamp(now),
        'DTSTART:'+stamp(time),'DTEND:'+stamp(time+60000),'SUMMARY:'+title,'URL:'+d.e.url,
        'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT'+(time-now>=24*HOUR?'24H':time-now>=HOUR?'1H':'0M'),
        'DESCRIPTION:'+title,'END:VALARM','END:VEVENT')
    }
    lines.push('END:VCALENDAR','')
    return lines.join('\r\n')
  }
  return {decide,order,calendar}
})()
