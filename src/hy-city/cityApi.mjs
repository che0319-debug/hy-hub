// HY City 後端呼叫。所有請求都帶呼叫端給的 Authorization header。
import { loadMapObjectUrl } from './mapBlob.mjs'

function qs(params) {
  const q = new URLSearchParams()
  for (const [key, value] of Object.entries(params || {})) {
    if (value == null || value === '') continue
    q.set(key, String(value))
  }
  const text = q.toString()
  return text ? `?${text}` : ''
}

async function readJson(res) {
  return res.json().catch(() => ({}))
}

export async function cityRequest(path, {
  method = 'GET',
  body,
  fetchImpl = fetch,
  base = '',
  headers = {},
} = {}) {
  const res = await fetchImpl(`${base}${path}`, {
    method,
    headers: {
      ...headers,
      ...(body != null ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body != null ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })
  return res
}

export async function fetchWeekScheduleApi(opts = {}, ctx = {}) {
  const res = await cityRequest(`/api/hy-city/week-schedule${qs({
    start: opts.start,
    days: opts.days,
    refresh: opts.refresh ? '1' : '',
  })}`, ctx)
  if (!res.ok) {
    const err = new Error(`fetchWeekSchedule failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

export async function fetchLifeLogApi(opts = {}, ctx = {}) {
  const res = await cityRequest(`/api/hy-city/life-log${qs({
    from: opts.from,
    to: opts.to,
    since: opts.since,
  })}`, ctx)
  if (!res.ok) {
    const err = new Error(`fetchLifeLog failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

export async function postLifeLogApi(payload, ctx = {}) {
  const res = await cityRequest('/api/hy-city/life-log', { ...ctx, method: 'POST', body: payload })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || `postLifeLog failed: ${res.status}`)
    err.status = res.status
    err.payload = data
    throw err
  }
  return data
}

export async function deleteLifeLogApi(id, ctx = {}) {
  const res = await cityRequest(`/api/hy-city/life-log/${encodeURIComponent(id)}`, { ...ctx, method: 'DELETE' })
  if (!res.ok) {
    const err = new Error(`deleteLifeLog failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json().catch(() => ({ ok: true, id }))
}

export async function fetchWishlistApi(ctx = {}) {
  const res = await cityRequest('/api/hy-city/wishlist', ctx)
  if (!res.ok) {
    const err = new Error(`fetchWishlist failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

export async function postWishlistApi(payload, ctx = {}) {
  const res = await cityRequest('/api/hy-city/wishlist', { ...ctx, method: 'POST', body: payload })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || `postWishlist failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return data
}

export async function patchWishlistApi(id, payload, ctx = {}) {
  const res = await cityRequest(`/api/hy-city/wishlist/${encodeURIComponent(id)}`, { ...ctx, method: 'PATCH', body: payload })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || `patchWishlist failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return data
}

export async function deleteWishlistApi(id, ctx = {}) {
  const res = await cityRequest(`/api/hy-city/wishlist/${encodeURIComponent(id)}`, { ...ctx, method: 'DELETE' })
  if (!res.ok) {
    const err = new Error(`deleteWishlist failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json().catch(() => ({ ok: true, id }))
}

export async function fetchDailyBriefApi(opts = {}, ctx = {}) {
  const res = await cityRequest(`/api/hy-city/daily-brief${qs({
    date: opts.date,
    from: opts.from,
    to: opts.to,
  })}`, ctx)
  if (res.status === 404) return { missing: true, status: 404 }
  if (!res.ok) {
    const err = new Error(`fetchDailyBrief failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

export async function fetchRecommendationsApi(opts = {}, ctx = {}) {
  const res = await cityRequest(`/api/hy-city/recommendations${qs({ date: opts.date })}`, ctx)
  if (res.status === 404) return { missing: true, status: 404 }
  if (!res.ok) {
    const err = new Error(`fetchRecommendations failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

export async function postCalendarApproveApi(payload, ctx = {}) {
  if (payload?.confirmed_by_user !== true) {
    const err = new Error('尚未確認，不會寫入主曆')
    err.status = 400
    throw err
  }
  const res = await cityRequest('/api/hy-city/calendar-approve', { ...ctx, method: 'POST', body: payload })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || `calendar-approve failed: ${res.status}`)
    err.status = res.status
    err.payload = data
    throw err
  }
  return data
}

export async function fetchQuotaStatusApi(ctx = {}) {
  try {
    const res = await cityRequest('/api/hy-city/quota-status', ctx)
    if (res.status === 404 || res.status === 501 || res.status === 502 || res.status === 503) {
      return { missing: true, status: res.status, has_data: false }
    }
    if (!res.ok) return { missing: true, status: res.status, has_data: false }
    return res.json()
  } catch {
    return { missing: true, status: 0, has_data: false }
  }
}

export async function fetchWeekSummaryApi(opts = {}, ctx = {}) {
  try {
    const res = await cityRequest(`/api/hy-city/week-summary${qs({
      start: opts.start,
      week: opts.week,
    })}`, ctx)
    if (res.status === 404 || res.status === 501 || res.status === 502 || res.status === 503) {
      return { missing: true, status: res.status }
    }
    if (!res.ok) return { missing: true, status: res.status }
    return res.json()
  } catch {
    return { missing: true, status: 0 }
  }
}

export async function fetchDailyMapUrl(date, ctx = {}) {
  return loadMapObjectUrl({ ...ctx, kind: 'daily', date })
}

export async function fetchWeeklyMapUrl(week, ctx = {}) {
  return loadMapObjectUrl({ ...ctx, kind: 'weekly', week })
}

function missingPayload(status) {
  return { missing: true, status }
}

function isSoftMiss(status) {
  return status === 404 || status === 501 || status === 502 || status === 503
}

export async function fetchNpcStageApi(opts = {}, ctx = {}) {
  try {
    const res = await cityRequest(`/api/hy-city/npc-stage${qs({ date: opts.date })}`, ctx)
    if (isSoftMiss(res.status) || !res.ok) return missingPayload(res.status)
    return res.json()
  } catch {
    return missingPayload(0)
  }
}

export async function fetchRpgStateApi(opts = {}, ctx = {}) {
  try {
    const res = await cityRequest(`/api/hy-city/rpg-state${qs({ date: opts.date })}`, ctx)
    if (isSoftMiss(res.status) || !res.ok) return missingPayload(res.status)
    return res.json()
  } catch {
    return missingPayload(0)
  }
}

export async function postClaimEggApi(payload, ctx = {}) {
  const res = await cityRequest('/api/hy-city/rpg-state/claim-egg', { ...ctx, method: 'POST', body: payload })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || `claim-egg failed: ${res.status}`)
    err.status = res.status
    err.payload = data
    throw err
  }
  return data
}

export async function fetchDiaryApi(opts = {}, ctx = {}) {
  try {
    const res = await cityRequest(`/api/hy-city/diary${qs({ date: opts.date })}`, ctx)
    if (isSoftMiss(res.status) || !res.ok) return missingPayload(res.status)
    return res.json()
  } catch {
    return missingPayload(0)
  }
}

export async function postDiaryApi(payload, ctx = {}) {
  const res = await cityRequest('/api/hy-city/diary', { ...ctx, method: 'POST', body: payload })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || `postDiary failed: ${res.status}`)
    err.status = res.status
    err.payload = data
    throw err
  }
  return data
}

export async function postCityMediaApi(payload, ctx = {}) {
  const fetchImpl = ctx.fetchImpl || fetch
  const base = ctx.base || ''
  const headers = { ...(ctx.headers || {}) }
  let body
  if (payload?.file) {
    body = new FormData()
    body.append('photo', payload.file)
  } else {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify({
      image_base64: payload?.image_base64,
      content_type: payload?.content_type || 'image/jpeg',
    })
  }
  const res = await fetchImpl(`${base}/api/hy-city/media`, {
    method: 'POST',
    headers,
    body,
    cache: 'no-store',
  })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || `postCityMedia failed: ${res.status}`)
    err.status = res.status
    err.payload = data
    throw err
  }
  return data
}

export async function fetchCityMediaBlob(mediaId, ctx = {}) {
  const fetchImpl = ctx.fetchImpl || fetch
  const base = ctx.base || ''
  const res = await fetchImpl(`${base}/api/hy-city/media/${encodeURIComponent(mediaId)}`, {
    headers: { ...(ctx.headers || {}) },
    cache: 'no-store',
  })
  if (!res.ok) {
    const err = new Error(`fetchCityMedia failed: ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.blob()
}

export async function postLifeLogTranscribeApi(payload, ctx = {}) {
  const fetchImpl = ctx.fetchImpl || fetch
  const base = ctx.base || ''
  const headers = { ...(ctx.headers || {}) }
  let body
  if (payload?.file) {
    body = new FormData()
    body.append('audio', payload.file)
  } else {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify({
      audio_base64: payload?.audio_base64,
      filename: payload?.filename || 'clip.webm',
      content_type: payload?.content_type || 'audio/webm',
    })
  }
  const res = await fetchImpl(`${base}/api/hy-city/life-log/transcribe`, {
    method: 'POST',
    headers,
    body,
    cache: 'no-store',
  })
  const data = await readJson(res)
  if (!res.ok) {
    const err = new Error(data.message || data.error || '語音轉文字暫時無法使用，請改用文字隨手記')
    err.status = res.status
    err.payload = data
    throw err
  }
  return data
}
