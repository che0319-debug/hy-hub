// 地圖影像必須帶 Bearer 取 blob，不能直接把 API URL 塞進 <img>。
export function dailyMapPath(date) {
  return `/api/hy-city/daily-map?date=${encodeURIComponent(date || '')}`
}

export function weeklyMapPath(week) {
  return `/api/hy-city/weekly-map?week=${encodeURIComponent(week || '')}`
}

export async function fetchMapBlob({
  kind = 'daily',
  date,
  week,
  fetchImpl = fetch,
  base = '',
  headers = {},
} = {}) {
  const path = kind === 'weekly' ? weeklyMapPath(week) : dailyMapPath(date)
  try {
    const res = await fetchImpl(`${base}${path}`, {
      headers: { ...headers },
      cache: 'no-store',
    })
    if (!res.ok) return { ok: false, status: res.status, blob: null }
    const blob = await res.blob()
    if (!blob || blob.size === 0) return { ok: false, status: res.status, blob: null }
    return { ok: true, status: res.status, blob }
  } catch (err) {
    return { ok: false, status: 0, blob: null, error: err }
  }
}

export function objectUrlFromBlob(blob, urlApi = URL) {
  if (!blob) return null
  return urlApi.createObjectURL(blob)
}

export function revokeObjectUrl(url, urlApi = URL) {
  if (url && typeof urlApi.revokeObjectURL === 'function') urlApi.revokeObjectURL(url)
}

export async function loadMapObjectUrl(opts = {}) {
  const result = await fetchMapBlob(opts)
  if (!result.ok) return { url: null, fallback: true, status: result.status }
  const url = objectUrlFromBlob(result.blob, opts.urlApi || URL)
  return { url, fallback: !url, status: result.status }
}
