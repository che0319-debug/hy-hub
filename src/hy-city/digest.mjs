// 睡前日記與 07:30 推薦快取：有後端資料就用，404 才退回規則。
import { LOCATION_TO_LANDMARK, landmarkOfLocation } from './locations.mjs'
import { resolveLandmarkId } from './landmarks.mjs'

export function briefLinesFromPayload(payload) {
  const body = payload?.payload && typeof payload.payload === 'object' ? payload.payload : payload
  if (!body || typeof body !== 'object') return []
  if (Array.isArray(body.lines)) return body.lines.map(x => String(x || '').trim()).filter(Boolean).slice(0, 3)
  if (Array.isArray(body.items)) {
    return body.items.map(item => String(item?.text || item?.title || item || '').trim()).filter(Boolean).slice(0, 3)
  }
  return ['went', 'highlight', 'tomorrow']
    .map(key => String(body[key] || '').trim())
    .filter(Boolean)
}

export function recsFromPayload(payload) {
  const body = payload?.payload && typeof payload.payload === 'object' ? payload.payload : payload
  const items = Array.isArray(body?.items) ? body.items : (Array.isArray(body) ? body : [])
  return items.map((item, i) => ({
    id: item.id || `ai-rec-${i}`,
    title: item.title || item.name || '',
    minutes: Number(item.minutes) || Number(item.duration_min) || 45,
    landmark: resolveLandmarkId(LOCATION_TO_LANDMARK[item.landmark] || item.landmark || landmarkOfLocation(item.location) || item.place || 'hall'),
    bot: item.bot || 'HY',
    start: item.start || item.start_time || '',
    date: item.date || payload?.date || '',
    reason: item.reason || '',
  })).filter(item => item.title)
}

export function pickDigestView({ liveLines, fallbackLines, liveOk }) {
  if (liveOk && liveLines?.length) {
    return { lines: liveLines, source: 'live', label: '真實日記' }
  }
  return { lines: fallbackLines || [], source: 'rule', label: '規則估算' }
}

export function pickRecSource({ liveItems, liveOk }) {
  if (liveOk && liveItems?.length) return { source: 'live', label: 'AI 推薦' }
  return { source: 'rule', label: '規則估算' }
}
