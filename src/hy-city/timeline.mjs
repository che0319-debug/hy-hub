// RPG 今日冒險路線：06:00–24:00 等距刻度、走過路段、錯層與空檔。
import { hmToMin } from './time.mjs'

export const TL_START_MIN = 6 * 60
export const TL_END_MIN = 24 * 60
export const TL_SPAN_MIN = TL_END_MIN - TL_START_MIN
export const TL_HOURS = Array.from({ length: 19 }, (_, i) => 6 + i)
export const NEAR_MIN = 70

export function clampMin(min) {
  if (min == null || Number.isNaN(min)) return TL_START_MIN
  return Math.max(TL_START_MIN, Math.min(TL_END_MIN, min))
}

export function timelinePct(hmOrMin) {
  const min = typeof hmOrMin === 'number' ? hmOrMin : hmToMin(hmOrMin)
  return ((clampMin(min) - TL_START_MIN) / TL_SPAN_MIN) * 100
}

export function nodeAnchor(pct) {
  const n = Number(pct)
  if (n > 90) return 'end'
  if (n < 8) return 'start'
  return 'center'
}

export function walkedPct(hm) {
  const min = hmToMin(hm)
  if (min == null) return 0
  if (min <= TL_START_MIN) return 0
  if (min >= TL_END_MIN) return 100
  return timelinePct(min)
}

export function eventCategory(ev) {
  const title = String(ev?.title || '')
  if (/飛|航班|機場|出國|高鐵|火車|移動|通勤/.test(title)) return 'move'
  if (/閱讀|讀書|書/.test(title)) return 'read'
  if (/吃|餐|飯|碗|午餐|晚餐|早餐|食/.test(title) || ev?.landmark === 'cafe') return 'food'
  if (/健檢|保養|skin/i.test(title) || ev?.landmark === 'care') return 'care'
  if (ev?.landmark === 'gym' || /健身|重訓|運動|跑步/.test(title)) return 'gym'
  if (ev?.calendar === 'family' || ev?.landmark === 'home' || /家庭|家人/.test(title)) return 'home'
  if (ev?.landmark === 'lab' || ev?.calendar === 'work' || /會議|站會|開發/.test(title)) return 'work'
  if (ev?.landmark === 'park' || ev?.landmark === 'dojo') return 'rest'
  return 'note'
}

export function eventGlyph(ev) {
  return eventCategory(ev)
}

export function clusterNearby(events, nearMin = NEAR_MIN) {
  const sorted = [...(events || [])].sort((a, b) => String(a.start).localeCompare(String(b.start)))
  const clusters = []
  for (const ev of sorted) {
    const start = hmToMin(ev.start)
    const last = clusters[clusters.length - 1]
    if (last && start != null && last.startMin != null && start - last.startMin <= nearMin) {
      last.items.push(ev)
    } else {
      clusters.push({ startMin: start, items: [ev] })
    }
  }
  return clusters
}

export function timedTimelineEvents(events) {
  return (Array.isArray(events) ? events : []).filter(ev => {
    if (!ev || ev.allDay || ev.all_day) return false
    const start = hmToMin(ev.start)
    if (start == null) return false
    const dur = Number(ev.durationMin)
    if (dur >= 16 * 60) return false
    return start >= TL_START_MIN
  })
}

export function layoutAdventureNodes(events, gaps, { nearMin = NEAR_MIN, nightRest = null } = {}) {
  const nodes = []
  for (const cluster of clusterNearby(timedTimelineEvents(events), nearMin)) {
    const primary = cluster.items[0]
    const extra = cluster.items.slice(1)
    const startMin = hmToMin(primary.start) ?? TL_START_MIN
    nodes.push({
      type: extra.length ? 'cluster' : 'event',
      id: primary.id,
      event: primary,
      extras: extra,
      start: primary.start,
      startMin,
      pct: timelinePct(startMin),
      glyph: eventGlyph(primary),
      category: eventCategory(primary),
    })
  }
  for (const gap of gaps || []) {
    const a = hmToMin(gap.start)
    const b = hmToMin(gap.end)
    if (a == null || b == null) continue
    if (a >= 21 * 60 + 30) continue
    const mid = (a + b) / 2
    nodes.push({
      type: 'gap',
      id: gap.id,
      gap,
      start: gap.start,
      startMin: mid,
      pct: timelinePct(mid),
      hours: gap.hours,
    })
  }
  if (nightRest) {
    const startMin = hmToMin(nightRest.start) ?? (21 * 60 + 30)
    nodes.push({
      type: 'night',
      id: nightRest.id,
      gap: nightRest,
      start: nightRest.start,
      startMin,
      pct: timelinePct(startMin + 40),
      hours: nightRest.hours,
      label: nightRest.label || '夜間休息段',
    })
  }
  nodes.sort((a, b) => a.startMin - b.startMin || String(a.id).localeCompare(String(b.id)))

  let lastMin = -999
  let lastLane = 1
  for (const node of nodes) {
    if (node.startMin - lastMin < nearMin) node.lane = lastLane === 0 ? 1 : 0
    else node.lane = 0
    lastMin = node.startMin
    lastLane = node.lane
  }
  return nodes
}

export function lanesOverlap(nodes) {
  const list = Array.isArray(nodes) ? nodes : []
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
      if (a.lane === b.lane && Math.abs(a.pct - b.pct) < 4.2) return true
    }
  }
  return false
}
