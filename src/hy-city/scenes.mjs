// 地圖疊層座標：一律對齊新竹像素底圖的地標站位。生成圖載入後仍用同一套疊層。
import { LANDMARKS, landmarkById } from './landmarks.mjs'

export const MAP_SPOTS = LANDMARKS.map(lm => ({
  id: lm.id,
  name: lm.name,
  short: lm.short,
  hint: lm.hint,
  label: lm.label,
  stand: lm.stand || lm.label,
}))

export function spotsOf() {
  return MAP_SPOTS
}

export function spotById(spotId) {
  return MAP_SPOTS.find(s => s.id === spotId) || MAP_SPOTS.find(s => s.id === 'hall') || MAP_SPOTS[0]
}

export function standOfSpot(spotId) {
  const spot = spotById(spotId)
  return spot.stand || spot.label
}

export function spotForEvent(event) {
  return landmarkById(event?.landmark).id
}

export function trailSpots(events = []) {
  const ids = []
  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.allDay) continue
    const id = spotForEvent(ev)
    if (!ids.length || ids[ids.length - 1] !== id) ids.push(id)
  }
  return ids
}

export function trailSpotStops(events = []) {
  const stops = []
  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.allDay) continue
    const landmark = spotForEvent(ev)
    const last = stops[stops.length - 1]
    if (!last || last.landmark !== landmark) {
      stops.push({ landmark, start: ev.start, title: ev.title })
    }
  }
  return stops
}

export function visitedSpotIds(events = []) {
  return [...new Set(trailSpots(events))]
}

export function heatEdges(dayTrails = []) {
  const counts = {}
  for (const trail of dayTrails) {
    const ids = Array.isArray(trail) ? trail : []
    for (let i = 1; i < ids.length; i++) {
      const a = ids[i - 1]
      const b = ids[i]
      if (!a || !b || a === b) continue
      const key = [a, b].sort().join('|')
      counts[key] = (counts[key] || 0) + 1
    }
  }
  const max = Math.max(1, ...Object.values(counts), 1)
  return Object.entries(counts).map(([key, count]) => {
    const [from, to] = key.split('|')
    return { from, to, count, weight: count / max }
  })
}

export function longestStaySpot(events = []) {
  const minutes = {}
  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.allDay) continue
    const id = spotForEvent(ev)
    minutes[id] = (minutes[id] || 0) + (Number(ev.durationMin) || 60)
  }
  let best = MAP_SPOTS[0]?.id
  let bestMin = -1
  for (const [id, n] of Object.entries(minutes)) {
    if (n > bestMin) {
      best = id
      bestMin = n
    }
  }
  return { id: best, minutes: Math.max(0, bestMin) }
}

export function stayNote(spotId) {
  const spot = spotById(spotId)
  return `這週在${spot.short}待最久，先在這裡歇一下。`
}

export function mapHeroSpot(hero) {
  if (!hero) return 'hall'
  return landmarkById(hero.landmark).id
}
