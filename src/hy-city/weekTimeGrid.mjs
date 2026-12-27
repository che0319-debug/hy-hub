// 行事曆週時間格：08:00–23:00 × 7 天，事件依起迄精準定位。
import { hmToMin } from './time.mjs'
import { lifeDomainOf } from './filters.mjs'

export const GRID_START_MIN = 8 * 60
export const GRID_END_MIN = 23 * 60
export const GRID_HOURS = Array.from({ length: 16 }, (_, i) => 8 + i)

export function shortEventTitle(title, max = 4) {
  const raw = String(title || '').trim()
  if (/skin\s*bar/i.test(raw)) return 'skin'
  const text = raw.replace(/\s+/g, '')
  if (!text) return '行程'
  return text.length <= max ? text : text.slice(0, max)
}

export function isAllDayEvent(ev) {
  return !!(ev?.allDay || ev?.all_day)
}

function clampMin(value, fallback) {
  const n = hmToMin(value)
  return n == null ? fallback : n
}

export function eventBlockStyle(ev) {
  const start = clampMin(ev?.start, GRID_START_MIN)
  let end = clampMin(ev?.end, start + 60)
  if (end <= start) end = start + 30
  const clippedStart = Math.max(GRID_START_MIN, Math.min(GRID_END_MIN, start))
  const clippedEnd = Math.max(clippedStart, Math.min(GRID_END_MIN, end))
  const span = GRID_END_MIN - GRID_START_MIN
  return {
    top: `${((clippedStart - GRID_START_MIN) / span) * 100}%`,
    height: `${((clippedEnd - clippedStart) / span) * 100}%`,
  }
}

export function layoutDayBlocks(events = []) {
  const timed = (Array.isArray(events) ? events : [])
    .filter(ev => ev && !isAllDayEvent(ev))
    .map(ev => {
      const start = clampMin(ev.start, GRID_START_MIN)
      let end = clampMin(ev.end, start + 60)
      if (end <= start) end = start + 30
      return { ev, start, end }
    })
    .filter(row => row.end > GRID_START_MIN && row.start < GRID_END_MIN)
    .sort((a, b) => a.start - b.start || a.end - b.end)

  const placed = []
  for (const row of timed) {
    const overlap = placed.filter(item => item.start < row.end && row.start < item.end)
    const used = new Set(overlap.map(item => item.col))
    let col = 0
    while (used.has(col)) col += 1
    placed.push({ ...row, col })
  }
  const cols = Math.max(1, ...placed.map(item => item.col + 1), 1)
  return placed.map(item => ({
    id: item.ev.id || `${item.ev.date}-${item.ev.start}-${item.ev.title}`,
    event: item.ev,
    domain: lifeDomainOf(item.ev),
    title: shortEventTitle(item.ev.title),
    fullTitle: item.ev.title,
    style: {
      ...eventBlockStyle(item.ev),
      left: `${(item.col / cols) * 100}%`,
      width: `${100 / cols}%`,
    },
  }))
}

export function allDayEvents(events = []) {
  return (Array.isArray(events) ? events : []).filter(isAllDayEvent)
}
