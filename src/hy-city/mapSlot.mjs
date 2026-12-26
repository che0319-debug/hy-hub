// 每日／每週生成地圖插槽。無圖、404 或後端尚未串接時安靜退回新竹底圖。
import { weekStartMonday } from './time.mjs'

export const FALLBACK_MAP_LABEL = '新竹・日常街景'
export const DAILY_MAP_LABEL = '新竹・今日街景'
export const WEEKLY_MAP_LABEL = '新竹・本週街景'
export const CHRISTMAS_MAP_LABEL = '🎄 耶誕街景'

export function isoWeekId(ymd) {
  const [y, m, d] = String(ymd || '').split('-').map(Number)
  if (!y || !m || !d) return ''
  const date = new Date(Date.UTC(y, m - 1, d))
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7)
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export function festivalMapLabel(festival) {
  if (!festival) return ''
  if (festival.id === 'christmas' || /聖誕|耶誕/.test(String(festival.name || ''))) return CHRISTMAS_MAP_LABEL
  if (festival.name) return `新竹・${festival.name}街景`
  return ''
}

export function dailyMapLabel(ymd, generated, festival = null) {
  if (!generated) return FALLBACK_MAP_LABEL
  return festivalMapLabel(festival) || DAILY_MAP_LABEL
}

export function weeklyMapLabel(generated, festival = null) {
  if (!generated) return FALLBACK_MAP_LABEL
  return festivalMapLabel(festival) || WEEKLY_MAP_LABEL
}

export function dailyMapCandidates({ date, apiBase = '', baseUrl = '/' } = {}) {
  const day = String(date || '')
  const base = String(baseUrl || '/').replace(/\/?$/, '/')
  const api = String(apiBase || '').replace(/\/$/, '')
  const urls = []
  if (api && day) urls.push(`${api}/api/hy-city/daily-map?date=${encodeURIComponent(day)}`)
  if (day) urls.push(`${base}hy-city-maps/${day}.png`)
  return urls
}

export function weeklyMapCandidates({ weekStart, apiBase = '', baseUrl = '/' } = {}) {
  const week = isoWeekId(weekStartMonday(weekStart) || weekStart)
  const base = String(baseUrl || '/').replace(/\/?$/, '/')
  const api = String(apiBase || '').replace(/\/$/, '')
  const urls = []
  if (api && week) urls.push(`${api}/api/hy-city/weekly-map?week=${encodeURIComponent(week)}`)
  if (week) urls.push(`${base}hy-city-maps/${week}.png`)
  return urls
}

function imageFromJson(data) {
  if (!data || typeof data !== 'object') return ''
  if (data.available === false) return ''
  return String(data.url || data.image || data.src || data.map_url || '')
}

export async function probeMapUrl(url, { fetchImpl = fetch, headers = {} } = {}) {
  if (!url) return ''
  try {
    const res = await fetchImpl(url, { headers, cache: 'no-store' })
    if (!res || !res.ok) return ''
    const type = String(res.headers?.get?.('content-type') || '')
    if (type.startsWith('image/')) {
      const blob = await res.blob()
      if (!blob || !blob.size) return ''
      return URL.createObjectURL(blob)
    }
    const data = await res.json().catch(() => null)
    return imageFromJson(data)
  } catch {
    return ''
  }
}

export async function readMapManifest({ baseUrl = '/', fetchImpl = fetch } = {}) {
  const base = String(baseUrl || '/').replace(/\/?$/, '/')
  try {
    const res = await fetchImpl(`${base}hy-city-maps/manifest.json`, { cache: 'no-store' })
    if (!res?.ok) return { daily: [], weekly: [] }
    const data = await res.json().catch(() => ({}))
    return {
      daily: Array.isArray(data.daily) ? data.daily : [],
      weekly: Array.isArray(data.weekly) ? data.weekly : [],
    }
  } catch {
    return { daily: [], weekly: [] }
  }
}

export async function resolveGeneratedMap(candidates, opts = {}) {
  for (const url of candidates || []) {
    const hit = await probeMapUrl(url, opts)
    if (hit) return hit
  }
  return ''
}

export async function resolveDailyMap({ date, apiBase = '', baseUrl = '/', fetchImpl = fetch, headers = {} } = {}) {
  const api = String(apiBase || '').replace(/\/$/, '')
  if (api && date) {
    const hit = await probeMapUrl(`${api}/api/hy-city/daily-map?date=${encodeURIComponent(date)}`, { fetchImpl, headers })
    if (hit) return hit
  }
  const manifest = await readMapManifest({ baseUrl, fetchImpl })
  if (date && manifest.daily.includes(date)) {
    const base = String(baseUrl || '/').replace(/\/?$/, '/')
    return probeMapUrl(`${base}hy-city-maps/${date}.png`, { fetchImpl })
  }
  return ''
}

export async function resolveWeeklyMap({ weekStart, apiBase = '', baseUrl = '/', fetchImpl = fetch, headers = {} } = {}) {
  const week = isoWeekId(weekStartMonday(weekStart) || weekStart)
  const api = String(apiBase || '').replace(/\/$/, '')
  if (api && week) {
    const hit = await probeMapUrl(`${api}/api/hy-city/weekly-map?week=${encodeURIComponent(week)}`, { fetchImpl, headers })
    if (hit) return hit
  }
  const manifest = await readMapManifest({ baseUrl, fetchImpl })
  if (week && manifest.weekly.includes(week)) {
    const base = String(baseUrl || '/').replace(/\/?$/, '/')
    return probeMapUrl(`${base}hy-city-maps/${week}.png`, { fetchImpl })
  }
  return ''
}
