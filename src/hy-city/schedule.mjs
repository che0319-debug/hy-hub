// 唯讀行程整理。只吃真實三曆資料；沒有連線就不塞假行程。
import { inferAction, inferBot, inferLandmark, resolveLandmarkId } from './landmarks.mjs'
import { hmToMin, minToHm, taipeiYmd } from './time.mjs'

export const OFFLINE_NOTE = '未連線'

function durationOf(start, end, fallback = 60) {
  const s = hmToMin(start)
  const e = hmToMin(end)
  if (s == null) return fallback
  if (e == null || e <= s) return fallback
  return e - s
}

function withMeta(event, date, calendar) {
  const title = String(event.title || '').trim() || '未命名行程'
  const start = event.start || event.start_time || event.time || ''
  const endHint = event.end || event.end_time || ''
  const durationMin = Number(event.durationMin) > 0 ? Number(event.durationMin) : durationOf(start, endHint, event.all_day ? 24 * 60 : 60)
  const startMin = hmToMin(start)
  const end = endHint || (startMin == null ? '' : minToHm(startMin + durationMin))
  const cal = event.calendar || calendar || 'personal'
  const landmark = resolveLandmarkId(event.landmark || inferLandmark(title, event.location || event.source || cal, cal))
  return {
    id: event.id || `${date}-${start}-${title}`,
    date: event.date || date,
    start,
    end,
    durationMin,
    title,
    location: event.location || '',
    calendar: cal,
    source: event.source || cal,
    landmark,
    bot: event.bot || inferBot(landmark, title),
    action: event.action || inferAction(landmark, title),
    allDay: !!event.all_day || !!event.allDay,
    draft: cal === 'draft' || !!event.draft,
    transparency: event.transparency || '',
    weekday_label: event.weekday_label || '',
    ical_uid: event.ical_uid || event.iCalUID || '',
    domain: event.domain || '',
  }
}

export function normalizeTodayPayload(payload, today = taipeiYmd()) {
  if (!payload || payload.error || !Array.isArray(payload.events)) return null
  const date = payload.date || today
  return payload.events.map(e => withMeta(e, date, e.calendar || 'personal'))
}

export function normalizeWeekPayload(payload) {
  if (!payload || payload.error || !Array.isArray(payload.events)) return null
  return payload.events.map(e => withMeta({
    ...e,
    start: e.start_time || e.start,
    end: e.end_time || e.end,
  }, e.date, e.calendar || 'personal'))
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
      draft: true,
    }, ymd, 'draft'))
  return [...eventsOn(events, ymd), ...extra].sort((a, b) => String(a.start).localeCompare(String(b.start)))
}

export function heroAt(events, hm) {
  const now = hmToMin(hm) ?? 12 * 60
  const list = Array.isArray(events) ? events : []
  let current = null
  for (const e of list) {
    if (e.allDay) continue
    const s = hmToMin(e.start)
    const en = hmToMin(e.end) ?? (s == null ? null : s + 60)
    if (s != null && now >= s && now < en) current = e
  }
  if (current) {
    return { landmark: current.landmark, action: current.action, event: current, moving: false }
  }
  const past = [...list].reverse().find(e => !e.allDay && (hmToMin(e.end) ?? 0) <= now)
  if (past) return { landmark: past.landmark, action: '走在路上，準備下一站', event: past, moving: true }
  return { landmark: 'hall', action: '在市政廳看看今天', event: null, moving: false }
}

export function trailOf(events) {
  const ids = []
  for (const e of Array.isArray(events) ? events : []) {
    if (e.allDay) continue
    if (!ids.length || ids[ids.length - 1] !== e.landmark) ids.push(e.landmark)
  }
  return ids
}

export function trailStops(events) {
  const stops = []
  for (const e of Array.isArray(events) ? events : []) {
    if (e.allDay) continue
    const last = stops[stops.length - 1]
    if (!last || last.landmark !== e.landmark) {
      stops.push({ landmark: e.landmark, start: e.start, title: e.title })
    }
  }
  return stops
}
