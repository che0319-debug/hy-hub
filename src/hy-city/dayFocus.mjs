// 本日精簡重點時間軸：只留 2–4 個關鍵節點，細節交給行事曆。
import { highlightEvents, lifeDomainOf } from './filters.mjs'
import { hmToMin } from './time.mjs'

function scoreEvent(ev, hm, isToday) {
  let score = 1
  const title = String(ev.title || '')
  if (/健檢|會議|skin\s*bar|健身|檢測|家庭|工研院/i.test(title)) score += 4
  if (ev.calendar === 'family' || ev.calendar === 'work') score += 2
  if (isToday) {
    const now = hmToMin(hm)
    const start = hmToMin(ev.start)
    const end = hmToMin(ev.end) ?? (start == null ? null : start + 60)
    if (now != null && start != null && end != null && now >= start && now < end) score += 5
    else if (now != null && start != null && start >= now) score += 2
  }
  return score
}

export function pickDayKeyNodes(events = [], { hm = '12:00', isToday = true, min = 2, max = 4 } = {}) {
  const rows = highlightEvents(events).filter(ev => ev && !ev.allDay)
  if (!rows.length) return []
  const ranked = [...rows].sort((a, b) => {
    const diff = scoreEvent(b, hm, isToday) - scoreEvent(a, hm, isToday)
    if (diff) return diff
    return String(a.start).localeCompare(String(b.start))
  })
  const limit = Math.max(min, Math.min(max, ranked.length < min ? ranked.length : Math.min(max, Math.max(min, ranked.length))))
  const picked = ranked.slice(0, Math.min(max, Math.max(Math.min(min, ranked.length), Math.min(limit, ranked.length))))
  const uniq = []
  const seen = new Set()
  for (const ev of picked) {
    const key = ev.id || `${ev.start}-${ev.title}`
    if (seen.has(key)) continue
    seen.add(key)
    uniq.push({
      id: key,
      date: ev.date,
      start: ev.start,
      end: ev.end,
      title: ev.title,
      domain: lifeDomainOf(ev),
      landmark: ev.landmark,
    })
  }
  if (uniq.length < Math.min(min, rows.length)) {
    for (const ev of rows) {
      if (uniq.length >= Math.min(min, rows.length)) break
      const key = ev.id || `${ev.start}-${ev.title}`
      if (seen.has(key)) continue
      seen.add(key)
      uniq.push({
        id: key,
        date: ev.date,
        start: ev.start,
        end: ev.end,
        title: ev.title,
        domain: lifeDomainOf(ev),
        landmark: ev.landmark,
      })
    }
  }
  return uniq.sort((a, b) => String(a.start).localeCompare(String(b.start))).slice(0, max)
}

export function weekOverviewDays(days = [], rowsOnDate) {
  return (Array.isArray(days) ? days : []).map(day => {
    const rows = highlightEvents(rowsOnDate ? rowsOnDate(day) : []).filter(ev => !ev.allDay)
    return {
      date: day,
      highlights: rows.slice(0, 3).map(ev => ({
        id: ev.id,
        start: ev.start,
        title: ev.title,
        domain: lifeDomainOf(ev),
      })),
      domains: [...new Set(rows.map(ev => lifeDomainOf(ev)))],
      count: rows.length,
    }
  })
}
