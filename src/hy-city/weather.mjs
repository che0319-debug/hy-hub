// 新竹即時天氣：Open-Meteo 免金鑰。sessionStorage 快取，失敗走離線 fallback。
export const HSINCHU = { lat: 24.8066, lon: 120.9686, name: '新竹' }
export const WEATHER_CACHE_KEY = 'hy_city_hsinchu_weather'
export const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=24.8066&longitude=120.9686&current=temperature_2m,weather_code,precipitation,is_day&timezone=Asia%2FTaipei'

const WMO = {
  0: { label: '晴朗', kind: 'clear' },
  1: { label: '大致晴朗', kind: 'clear' },
  2: { label: '局部多雲', kind: 'cloud' },
  3: { label: '陰天', kind: 'cloud' },
  45: { label: '有霧', kind: 'cloud' },
  48: { label: '霧凇', kind: 'cloud' },
  51: { label: '毛毛雨', kind: 'rain' },
  53: { label: '細雨', kind: 'rain' },
  55: { label: '較大細雨', kind: 'rain' },
  61: { label: '小雨', kind: 'rain' },
  63: { label: '下雨', kind: 'rain' },
  65: { label: '大雨', kind: 'rain' },
  71: { label: '小雪', kind: 'rain' },
  80: { label: '陣雨', kind: 'rain' },
  81: { label: '陣雨', kind: 'rain' },
  82: { label: '強陣雨', kind: 'rain' },
  95: { label: '雷雨', kind: 'rain' },
}

export function weatherKind(code, precipitation = 0) {
  const row = WMO[Number(code)]
  if (row) return row
  if (Number(precipitation) > 0) return { label: '下雨', kind: 'rain' }
  return { label: '天氣待更新', kind: 'cloud' }
}

export function fallbackWeather() {
  return {
    city: HSINCHU.name,
    temp: null,
    code: null,
    precipitation: 0,
    kind: 'cloud',
    label: '離線天氣',
    raining: false,
    sunny: false,
    source: 'fallback',
    note: '暫時讀不到新竹天氣，先用離線備援。',
  }
}

export function parseWeather(payload) {
  const cur = payload?.current
  if (!cur || typeof cur !== 'object') return null
  const info = weatherKind(cur.weather_code, cur.precipitation)
  const raining = info.kind === 'rain' || Number(cur.precipitation) > 0
  return {
    city: HSINCHU.name,
    temp: Number.isFinite(Number(cur.temperature_2m)) ? Number(cur.temperature_2m) : null,
    code: cur.weather_code ?? null,
    precipitation: Number(cur.precipitation) || 0,
    kind: raining ? 'rain' : info.kind,
    label: info.label,
    raining,
    sunny: !raining && info.kind === 'clear',
    source: 'open-meteo',
    note: '',
    at: cur.time || null,
  }
}

export function readWeatherCache(storage) {
  try {
    const raw = storage?.getItem?.(WEATHER_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && parsed.source ? parsed : null
  } catch {
    return null
  }
}

export function writeWeatherCache(storage, weather) {
  try { storage?.setItem?.(WEATHER_CACHE_KEY, JSON.stringify(weather)) } catch { /* 略過 */ }
}

export async function loadHsinchuWeather({ fetchImpl = fetch, storage = null } = {}) {
  const cached = readWeatherCache(storage)
  try {
    const res = await fetchImpl(WEATHER_URL)
    if (!res.ok) throw new Error('weather http ' + res.status)
    const parsed = parseWeather(await res.json())
    if (!parsed) throw new Error('weather payload')
    writeWeatherCache(storage, parsed)
    return parsed
  } catch {
    return cached || fallbackWeather()
  }
}
