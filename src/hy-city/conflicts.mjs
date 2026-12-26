// 行事曆同時段衝突：只主顯最終會行動的一筆，其餘折疊。
import { eventSpan } from './gaps.mjs'
import { withoutEmptySlots } from './filters.mjs'

export const PRIMARY_KEY = 'hy_city_cal_primary_v1'

export function actionPriority(ev) {
  const title = String(ev?.title || '')
  if (/請假|健檢|健康檢查|家庭外出|預約/.test(title)) return 1
  if (/會議|站會|審查|會報|meeting/i.test(title)) return 2
  if (ev?.calendar === 'work' && /會|談|簡報/.test(title)) return 2
  return 3
}

export function spansOverlap(a, b) {
  if (!a || !b) return false
  return a.start < b.end && b.start < a.end
}

export function clusterOverlaps(events) {
  const list = withoutEmptySlots(events)
    .filter(e => !e.allDay)
    .map(e => ({ event: e, span: eventSpan(e) }))
    .filter(row => row.span)
    .sort((a, b) => a.span.start - b.span.start || actionPriority(a.event) - actionPriority(b.event))

  const clusters = []
  for (const row of list) {
    const hit = clusters.find(c => c.rows.some(other => spansOverlap(other.span, row.span)))
    if (hit) hit.rows.push(row)
    else clusters.push({ rows: [row] })
  }
  return clusters.map((c, i) => {
    const eventsIn = c.rows.map(r => r.event)
    const start = Math.min(...c.rows.map(r => r.span.start))
    const end = Math.max(...c.rows.map(r => r.span.end))
    const date = eventsIn[0]?.date
    return {
      id: `${date}-${start}-${i}`,
      date,
      start,
      end,
      events: eventsIn,
    }
  })
}

export function pickPrimaryEvent(events, overrideId) {
  const list = Array.isArray(events) ? events : []
  if (!list.length) return null
  if (overrideId) {
    const hit = list.find(e => e.id === overrideId)
    if (hit) return hit
  }
  return [...list].sort((a, b) => {
    const d = actionPriority(a) - actionPriority(b)
    if (d) return d
    return String(a.start).localeCompare(String(b.start)) || String(a.title).localeCompare(String(b.title))
  })[0]
}

export function loadPrimaryMap(store) {
  try {
    const raw = store?.getItem?.(PRIMARY_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function savePrimaryChoice(store, clusterId, eventId) {
  const next = { ...loadPrimaryMap(store), [clusterId]: eventId }
  try { store?.setItem?.(PRIMARY_KEY, JSON.stringify(next)) } catch { /* 無痕略過 */ }
  return next
}

export function clusterKey(cluster) {
  return `${cluster.date}|${cluster.events.map(e => e.id).sort().join(',')}`
}
