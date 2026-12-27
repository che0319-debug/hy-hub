// 點地標後沿街道走到目標：先靠最近路口，再走到站位。純前端、零額度。
import { standOfSpot } from './scenes.mjs'

const HUBS = [
  [50.0, 52.5],
  [50.0, 64.5],
  [38.0, 64.5],
  [61.0, 64.5],
  [50.0, 81.5],
]

function dist(a, b) {
  const dx = a[0] - b[0]
  const dy = a[1] - b[1]
  return Math.hypot(dx, dy)
}

export function streetWaypoints(from, to) {
  const start = Array.isArray(from) ? from : standOfSpot(from)
  const end = Array.isArray(to) ? to : standOfSpot(to)
  if (dist(start, end) < 1.2) return [end]
  let best = null
  let bestScore = Infinity
  for (const hub of HUBS) {
    const score = dist(start, hub) + dist(hub, end)
    if (score < bestScore && dist(start, hub) > 2 && dist(end, hub) > 2) {
      best = hub
      bestScore = score
    }
  }
  if (!best || bestScore > dist(start, end) * 1.55) return [end]
  return [best, end]
}

export function pointAlongPath(points, t) {
  const list = Array.isArray(points) && points.length ? points : [[50, 50]]
  if (list.length === 1) return list[0]
  const clamped = Math.max(0, Math.min(1, t))
  const scaled = clamped * (list.length - 1)
  const i = Math.min(list.length - 2, Math.floor(scaled))
  const local = scaled - i
  const a = list[i]
  const b = list[i + 1]
  return [a[0] + (b[0] - a[0]) * local, a[1] + (b[1] - a[1]) * local]
}
