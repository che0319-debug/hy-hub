// 全站共用資料過濾：【空檔】占位與每日固定例行。純函式，不碰畫面。

export const DAILY_ROUTINE_KEYS = [
  '梳洗/儀態',
  '梳洗／儀態',
  '梳洗',
  '儀態',
  '記帳',
  '復盤/安排明天行程',
  '復盤／安排明天行程',
  '復盤',
  '安排明天行程',
  '個人休閒',
  '盤點本+下月行程',
  '盤點本＋下月行程',
  '盤點本+下月',
  '(移動) 通勤/英文',
  '(移動) 通勤／英文',
  '(移動) 通勤',
  '通勤/英文',
  '通勤／英文',
]

export function eventTitle(ev) {
  return String(ev?.title || ev?.summary || '').trim()
}

export function isEmptySlotEvent(ev) {
  if (!ev) return false
  const title = eventTitle(ev)
  if (title.includes('【空檔】')) return true
  const transparent = ev.transparency === 'transparent' || ev.transparency === true
  if (transparent && title.includes('空檔')) return true
  return false
}

export function isDailyRoutineEvent(ev) {
  if (!ev || isEmptySlotEvent(ev)) return false
  const title = eventTitle(ev)
  if (!title) return false
  return DAILY_ROUTINE_KEYS.some(key => title.includes(key))
}

export function withoutEmptySlots(events) {
  return (Array.isArray(events) ? events : []).filter(ev => !isEmptySlotEvent(ev))
}

export function highlightEvents(events) {
  return withoutEmptySlots(events).filter(ev => !isDailyRoutineEvent(ev))
}

export function visibleDayEvents(events) {
  return withoutEmptySlots(events)
}

export function lifeDomainOf(ev) {
  const cal = String(ev?.calendar || ev?.source || '').toLowerCase()
  const title = eventTitle(ev)
  if (cal === 'family' || /家庭|家人|接送/.test(title)) return 'family'
  if (cal === 'work' || ev?.landmark === 'lab') return 'work'
  if (cal === 'side' || ev?.landmark === 'biz' || /副業|樂川|川泱|事業/.test(title)) return 'side'
  return 'personal'
}

export const LIFE_DOMAINS = [
  { id: 'personal', label: '個人', hint: '個人行程與草稿，不含空檔占位' },
  { id: 'family', label: '家庭', hint: '家庭行程與草稿，不含空檔占位' },
  { id: 'work', label: '本業', hint: '本業行程與草稿，不含空檔占位' },
  { id: 'side', label: '副業', hint: '副業行程與草稿，不含空檔占位' },
]

export function countLifeDomains(events = [], drafts = [], { dates = null } = {}) {
  const dateSet = dates ? new Set(dates) : null
  const inRange = row => !dateSet || dateSet.has(row.date)
  const rows = withoutEmptySlots(events).filter(inRange)
  const extra = (Array.isArray(drafts) ? drafts : [])
    .filter(d => (d.status === 'draft' || d.status === 'done' || !d.status) && inRange(d) && !isEmptySlotEvent(d))
  const counts = { personal: 0, family: 0, work: 0, side: 0 }
  for (const row of [...rows, ...extra]) counts[lifeDomainOf(row)] += 1
  return LIFE_DOMAINS.map(d => ({ ...d, count: counts[d.id] }))
}
