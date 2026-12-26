// 唯讀行程整理。沒有真實資料時改用清楚標示的示範行程。
import { inferAction, inferLandmark } from './landmarks.mjs'
import { addDays, hmToMin, minToHm, taipeiYmd } from './time.mjs'

export const DEMO_NOTE = '示範行程（讀不到主曆／工作曆／家庭曆）'

function withMeta(event, date, calendar) {
  const title = String(event.title || '').trim() || '未命名行程'
  const start = event.start || event.time || ''
  const durationMin = Number(event.durationMin) > 0 ? Number(event.durationMin) : 60
  const startMin = hmToMin(start)
  const end = event.end || (startMin == null ? '' : minToHm(startMin + durationMin))
  const landmark = event.landmark || inferLandmark(title, event.source || calendar)
  return {
    id: event.id || `${date}-${start}-${title}`,
    date,
    start,
    end,
    durationMin,
    title,
    calendar: event.calendar || calendar || 'personal',
    source: event.source || calendar || 'personal',
    landmark,
    action: event.action || inferAction(landmark, title),
    demo: !!event.demo,
  }
}

export function normalizeTodayPayload(payload, today = taipeiYmd()) {
  if (!payload || payload.error || !Array.isArray(payload.events)) return null
  const date = payload.date || today
  return payload.events.map(e => withMeta(e, date, e.calendar || 'personal'))
}

export function demoDayEvents(ymd) {
  const weekend = [0, 6].includes(new Date(ymd + 'T00:00:00Z').getUTCDay())
  if (weekend) {
    return [
      withMeta({ start: '09:30', end: '10:30', title: '家庭早餐', calendar: 'family', demo: true }, ymd, 'family'),
      withMeta({ start: '14:00', end: '15:00', title: '街區散步', calendar: 'personal', demo: true }, ymd, 'personal'),
      withMeta({ start: '19:00', end: '20:00', title: '家庭時間', calendar: 'family', demo: true }, ymd, 'family'),
    ]
  }
  return [
    withMeta({ start: '09:00', end: '10:00', title: 'ITRI 團隊站會', calendar: 'work', demo: true }, ymd, 'work'),
    withMeta({ start: '12:00', end: '13:00', title: '輕食午餐', calendar: 'personal', demo: true }, ymd, 'personal'),
    withMeta({ start: '15:30', end: '17:00', title: '專案進度審查', calendar: 'work', demo: true }, ymd, 'work'),
    withMeta({ start: '19:30', end: '20:30', title: '家庭時間', calendar: 'family', demo: true }, ymd, 'family'),
  ]
}

export function demoWeekEvents(today) {
  const out = []
  for (let i = -3; i <= 10; i++) out.push(...demoDayEvents(addDays(today, i)))
  return out
}

export function eventsOn(events, ymd) {
  return (Array.isArray(events) ? events : [])
    .filter(e => e.date === ymd)
    .sort((a, b) => String(a.start).localeCompare(String(b.start)))
}

export function mergeDraftsIntoDay(events, drafts, ymd) {
  const extra = (Array.isArray(drafts) ? drafts : [])
    .filter(d => d.date === ymd && d.status !== 'returned')
    .map(d => withMeta({
      id: d.id,
      start: d.start,
      end: d.end,
      title: d.title,
      calendar: 'draft',
      landmark: d.landmark,
      durationMin: d.durationMin,
    }, ymd, 'draft'))
  return [...eventsOn(events, ymd), ...extra].sort((a, b) => String(a.start).localeCompare(String(b.start)))
}

export function heroAt(events, hm) {
  const now = hmToMin(hm) ?? 12 * 60
  const list = Array.isArray(events) ? events : []
  let current = null
  for (const e of list) {
    const s = hmToMin(e.start)
    const en = hmToMin(e.end) ?? (s == null ? null : s + 60)
    if (s != null && now >= s && now < en) current = e
  }
  if (current) {
    return { landmark: current.landmark, action: current.action, event: current, moving: false }
  }
  const past = [...list].reverse().find(e => (hmToMin(e.end) ?? 0) <= now)
  if (past) return { landmark: past.landmark, action: '走在路上，準備下一站', event: past, moving: true }
  return { landmark: 'home', action: '在家慢慢開始', event: null, moving: false }
}

export function trailOf(events) {
  const ids = []
  for (const e of Array.isArray(events) ? events : []) {
    if (!ids.length || ids[ids.length - 1] !== e.landmark) ids.push(e.landmark)
  }
  if (!ids.length) ids.push('home')
  return ids
}
