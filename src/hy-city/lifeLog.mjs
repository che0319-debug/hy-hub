// Daily Life Log：正規化、增量合併、時間軸融合、足跡熱力。
import { cityBotId, landmarkOfLocation, locationOfLandmark } from './locations.mjs'
import { personById } from './cast.mjs'

export const LIFE_LOG_POLL_MS = 5 * 60 * 1000

export function normalizeLifeLogItem(raw) {
  if (!raw || typeof raw !== 'object') return null
  const id = String(raw.id || '').trim()
  if (!id) return null
  const location = raw.location || 'city_hall'
  const bot = cityBotId(raw.bot)
  return {
    id,
    dedupe_key: raw.dedupe_key || '',
    date: raw.date || '',
    time: raw.time || '',
    bot,
    apiBot: raw.bot || '',
    domain: raw.domain || 'personal',
    location,
    geo: raw.geo || null,
    landmark: landmarkOfLocation(location),
    title: String(raw.title || '').trim(),
    note: String(raw.note || '').trim(),
    mood: raw.mood || null,
    source_type: raw.source_type || 'bot_event',
    created_at: raw.created_at || '',
    updated_at: raw.updated_at || raw.created_at || '',
    media_id: raw.media_id || null,
    photo_url: raw.photo_url || null,
  }
}

export function normalizeLifeLogPayload(payload) {
  const items = Array.isArray(payload?.items) ? payload.items : (Array.isArray(payload) ? payload : [])
  return items.map(normalizeLifeLogItem).filter(Boolean)
}

export function lifeLogFingerprint(items) {
  return (Array.isArray(items) ? items : [])
    .map(item => `${item.id}:${item.updated_at}:${item.title}:${item.note}`)
    .sort()
    .join('|')
}

export function mergeLifeLogs(current, incoming, { replace = false } = {}) {
  const next = replace ? [] : [...(Array.isArray(current) ? current : [])]
  const byId = new Map(next.map(item => [item.id, item]))
  for (const item of Array.isArray(incoming) ? incoming : []) {
    if (!item?.id) continue
    byId.set(item.id, item)
  }
  return [...byId.values()].sort((a, b) => {
    const dateCmp = String(a.date).localeCompare(String(b.date))
    if (dateCmp) return dateCmp
    return String(a.time || '99:99').localeCompare(String(b.time || '99:99'))
  })
}

export function applyLifeLogDelta(current, incoming) {
  const merged = mergeLifeLogs(current, incoming)
  const changed = lifeLogFingerprint(current) !== lifeLogFingerprint(merged)
  return { items: changed ? merged : current, changed }
}

export function latestLifeLogStamp(items) {
  let stamp = ''
  for (const item of Array.isArray(items) ? items : []) {
    if (item?.updated_at && item.updated_at > stamp) stamp = item.updated_at
  }
  return stamp
}

export function lifeLogsOn(items, ymd) {
  return (Array.isArray(items) ? items : []).filter(item => item.date === ymd)
}

export function lifeLogHeat(items, dates) {
  const dateSet = dates ? new Set(dates) : null
  const counts = {}
  for (const item of Array.isArray(items) ? items : []) {
    if (dateSet && !dateSet.has(item.date)) continue
    const id = item.landmark
    if (!id) continue
    counts[id] = (counts[id] || 0) + 1
  }
  return counts
}

export function mergeHeat(base = {}, extra = {}) {
  const next = { ...base }
  for (const [id, n] of Object.entries(extra || {})) next[id] = (next[id] || 0) + n
  return next
}

export function lifeLogAsTimelineEvent(item) {
  const bot = personById(item.bot)
  return {
    id: `log-${item.id}`,
    date: item.date,
    start: item.time || '12:00',
    end: item.time || '12:00',
    title: item.title,
    note: item.note,
    landmark: item.landmark,
    bot: item.bot,
    botName: item.apiBot === 'user' ? 'HY' : (bot?.name || item.bot),
    calendar: 'life-log',
    source: 'life-log',
    lifeLog: true,
    mood: item.mood,
    durationMin: 20,
    allDay: !item.time,
  }
}

export function fuseTimelineEvents(events, logs, ymd) {
  const dayEvents = Array.isArray(events) ? events : []
  const extra = lifeLogsOn(logs, ymd)
    .filter(item => !dayEvents.some(ev => {
      const sameTime = item.time && ev.start === item.time
      const sameTitle = String(ev.title || '') === String(item.title || '')
      const samePlace = ev.landmark && ev.landmark === item.landmark
      return sameTitle || (sameTime && samePlace)
    }))
    .map(lifeLogAsTimelineEvent)
  return [...dayEvents, ...extra]
    .sort((a, b) => String(a.start).localeCompare(String(b.start)))
}

export function buildUserNotePayload({ text, date, time, landmark, mood, media_id, photo_url } = {}) {
  const title = String(text || '').trim().slice(0, 15)
  const note = String(text || '').trim().slice(0, 60)
  return {
    dedupe_key: `user:${date}:${time || 'note'}:${title}`,
    date,
    time: time || undefined,
    bot: 'user',
    domain: 'personal',
    location: locationOfLandmark(landmark || 'hall'),
    title: title || '感想',
    note,
    mood: mood || undefined,
    source_type: 'user_note',
    media_id: media_id || undefined,
    photo_url: photo_url || undefined,
  }
}

export function buildBlankEveningPayload({ date, time } = {}) {
  return {
    dedupe_key: `user:${date}:blank-evening`,
    date,
    time: time || '20:00',
    bot: 'user',
    domain: 'personal',
    location: 'home',
    title: '今晚留空',
    note: '晚上保留空檔，不排新行程',
    mood: 'chill',
    source_type: 'user_note',
  }
}
