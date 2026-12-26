// 日／週生活節奏：只用真實行程時數，不含空檔占位。重疊時段合併計算。
import { clusterOverlaps } from './conflicts.mjs'
import { highlightEvents, isEmptySlotEvent, lifeDomainOf, LIFE_DOMAINS, withoutEmptySlots } from './filters.mjs'
import { eventSpan } from './gaps.mjs'
import { hmToMin } from './time.mjs'

export const RHYTHM_START = '06:00'
export const RHYTHM_END = '21:30'

function round1(n) {
  return Math.round(n * 10) / 10
}

export function mergedBusyMinutes(events, { start = RHYTHM_START, end = RHYTHM_END } = {}) {
  const windowStart = hmToMin(start)
  const windowEnd = hmToMin(end)
  const spans = withoutEmptySlots(events)
    .filter(e => !e.allDay)
    .map(eventSpan)
    .filter(Boolean)
    .map(s => ({ start: Math.max(windowStart, s.start), end: Math.min(windowEnd, s.end) }))
    .filter(s => s.end > s.start)
    .sort((a, b) => a.start - b.start)
  const merged = []
  for (const span of spans) {
    const last = merged[merged.length - 1]
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end)
    else merged.push({ ...span })
  }
  return merged.reduce((n, s) => n + (s.end - s.start), 0)
}

export function dayRhythm(events, opts = {}) {
  const start = opts.start || RHYTHM_START
  const end = opts.end || RHYTHM_END
  const windowMin = Math.max(0, (hmToMin(end) ?? 0) - (hmToMin(start) ?? 0))
  const busyMin = mergedBusyMinutes(events, { start, end })
  const freeMin = Math.max(0, windowMin - busyMin)
  return {
    busyMin,
    freeMin,
    busyH: round1(busyMin / 60),
    freeH: round1(freeMin / 60),
    windowH: round1(windowMin / 60),
  }
}

export function formatHours(h) {
  const n = Number(h) || 0
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

export function dayHasConflict(events) {
  const real = highlightEvents(events).filter(e => !e.allDay)
  return clusterOverlaps(real).some(c => (c.events || []).length > 1)
}

export const ALL_DAY_HOUR_MIN = 16 * 60

export function isAllDayLike(row) {
  if (!row) return false
  if (row.allDay || row.all_day) return true
  const dur = Number(row.durationMin)
  if (dur >= ALL_DAY_HOUR_MIN) return true
  const span = eventSpan(row)
  return !!(span && span.end - span.start >= ALL_DAY_HOUR_MIN)
}

function timedSpan(row) {
  if (isAllDayLike(row)) return null
  const span = eventSpan(row)
  if (!span) return null
  const dur = Math.min(span.end - span.start, ALL_DAY_HOUR_MIN - 1)
  if (dur <= 0) return null
  return { start: span.start, end: span.start + dur }
}

function mergeMinutes(spans) {
  const list = [...spans].sort((a, b) => a.start - b.start)
  const merged = []
  for (const span of list) {
    const last = merged[merged.length - 1]
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end)
    else merged.push({ ...span })
  }
  return merged.reduce((n, s) => n + (s.end - s.start), 0)
}

export function domainHours(events = [], drafts = [], { dates = null } = {}) {
  const dateSet = dates ? new Set(dates) : null
  const inRange = row => !dateSet || dateSet.has(row.date)
  const rows = highlightEvents(events).filter(inRange)
  const extra = (Array.isArray(drafts) ? drafts : [])
    .filter(d => (d.status === 'draft' || d.status === 'done' || d.status === 'confirmed' || !d.status) && inRange(d) && !isEmptySlotEvent(d))
  const counts = { personal: 0, family: 0, work: 0, side: 0 }
  const spansByKey = { personal: {}, family: {}, work: {}, side: {} }
  for (const row of [...rows, ...extra]) {
    const id = lifeDomainOf(row)
    counts[id] += 1
    const span = timedSpan(row)
    if (!span) continue
    const day = row.date || '_'
    if (!spansByKey[id][day]) spansByKey[id][day] = []
    spansByKey[id][day].push(span)
  }
  const minutes = { personal: 0, family: 0, work: 0, side: 0 }
  for (const id of Object.keys(minutes)) {
    minutes[id] = Object.values(spansByKey[id]).reduce((n, spans) => n + mergeMinutes(spans), 0)
  }
  const dayCount = dateSet ? dateSet.size : 7
  const capMin = Math.max(60, dayCount * ((hmToMin(RHYTHM_END) ?? 0) - (hmToMin(RHYTHM_START) ?? 0)))
  const totalMin = Object.values(minutes).reduce((n, v) => n + v, 0)
  if (totalMin > capMin && totalMin > 0) {
    const scale = capMin / totalMin
    for (const id of Object.keys(minutes)) minutes[id] = Math.round(minutes[id] * scale)
  }
  const maxMin = Math.max(1, ...Object.values(minutes))
  return LIFE_DOMAINS.map(d => ({
    ...d,
    count: counts[d.id],
    minutes: minutes[d.id],
    hours: round1(minutes[d.id] / 60),
    pct: Math.round((minutes[d.id] / maxMin) * 100),
    allDayCount: [...rows, ...extra].filter(row => lifeDomainOf(row) === d.id && isAllDayLike(row)).length,
  }))
}

export function weekBalance(dayRowsList = []) {
  let busyMin = 0
  let freeMin = 0
  const all = []
  const dayCount = Math.max(1, (Array.isArray(dayRowsList) ? dayRowsList.length : 0) || 7)
  for (const rows of dayRowsList) {
    const rhythm = dayRhythm(rows)
    busyMin += rhythm.busyMin
    freeMin += rhythm.freeMin
    all.push(...highlightEvents(rows))
  }
  const domains = domainHours(all)
  const top = [...domains].sort((a, b) => b.minutes - a.minutes || b.count - a.count)[0]
  const freeH = round1(freeMin / 60)
  return {
    busyH: round1(busyMin / 60),
    freeH,
    dailyFreeH: round1(freeH / dayCount),
    dayCount,
    topDomain: top?.label || '個人',
    topCount: top?.count || 0,
    domains,
  }
}

export function weekDailyFreeHours(balance, dayCount = 7) {
  if (balance?.dailyFreeH != null) return balance.dailyFreeH
  const days = Math.max(1, Number(dayCount) || 7)
  return round1((Number(balance?.freeH) || 0) / days)
}

export function weekRhythmLine(balance) {
  if (!balance) return '這週節奏還在收集中。'
  if (!balance.busyH && !balance.topCount) return '這週行程還很鬆，空白可以慢慢排。'
  return `這週忙碌 ${formatHours(balance.busyH)} 小時、留白 ${formatHours(balance.freeH)} 小時，最重的是${balance.topDomain}。`
}

export function isFutureGap(gap, today, hm) {
  if (!gap?.date) return false
  if (gap.date > today) return true
  if (gap.date < today) return false
  const end = hmToMin(gap.end)
  const start = hmToMin(gap.start)
  const now = hmToMin(hm)
  if (end == null || now == null) return false
  if (end <= now) return false
  // 已開始超過半小時的空檔視為過去，不再推薦。
  if (start != null && start <= now - 30) return false
  return true
}
