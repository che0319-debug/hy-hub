// 本週電量：純快取讀取。後端尚未部署或 has_data=false 時給待更新預設，不噴錯。
import { addDays, taipeiNow, taipeiYmd, weekdayUtc } from './time.mjs'

export const DEFAULT_QUOTA_TABLE = [
  { day_index: 1, day_label: '週日', daily_suggested_pct: 19, cumulative_cap_pct: 19 },
  { day_index: 2, day_label: '週一', daily_suggested_pct: 9, cumulative_cap_pct: 28 },
  { day_index: 3, day_label: '週二', daily_suggested_pct: 10, cumulative_cap_pct: 38 },
  { day_index: 4, day_label: '週三', daily_suggested_pct: 9, cumulative_cap_pct: 47 },
  { day_index: 5, day_label: '週四', daily_suggested_pct: 11, cumulative_cap_pct: 58 },
  { day_index: 6, day_label: '週五', daily_suggested_pct: 16, cumulative_cap_pct: 74 },
  { day_index: 7, day_label: '週六', daily_suggested_pct: 16, cumulative_cap_pct: 90 },
]

export const QUOTA_LIGHTS = ['GREEN', 'YELLOW', 'ORANGE', 'RED']

export function nextQuotaResetAt(now = Date.now()) {
  const local = taipeiNow(now)
  const ymd = taipeiYmd(now)
  const weekday = local.getUTCDay()
  const hm = local.toISOString().slice(11, 16)
  let daysUntilSunday = (7 - weekday) % 7
  if (weekday === 0 && hm >= '07:29') daysUntilSunday = 7
  if (weekday === 0 && hm < '07:29') daysUntilSunday = 0
  return `${addDays(ymd, daysUntilSunday)}T07:29:00+08:00`
}

export function quotaDayIndex(now = Date.now()) {
  const local = taipeiNow(now)
  const weekday = local.getUTCDay()
  const hm = local.toISOString().slice(11, 16)
  if (weekday === 0 && hm < '07:29') return 7
  return weekday === 0 ? 1 : weekday + 1
}

function num(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function clampPct(value, fallback = 0) {
  return Math.max(0, Math.min(100, num(value, fallback)))
}

export function fallbackQuotaStatus(now = Date.now()) {
  const dayIndex = quotaDayIndex(now)
  const row = DEFAULT_QUOTA_TABLE[dayIndex - 1] || DEFAULT_QUOTA_TABLE[0]
  return {
    has_data: false,
    pending: true,
    used_pct: 0,
    remaining_pct: 100,
    day_index: dayIndex,
    day_label: row.day_label,
    daily_suggested_pct: row.daily_suggested_pct,
    cumulative_cap_pct: row.cumulative_cap_pct,
    status_light: 'GREEN',
    consecutive_over_days: 0,
    reset_at: nextQuotaResetAt(now),
    updated_at: null,
    note: '本週電量待更新',
    quota_table: DEFAULT_QUOTA_TABLE,
    tz: 'Asia/Taipei',
  }
}

export function normalizeQuotaStatus(payload, now = Date.now()) {
  if (!payload || payload.missing || payload.error) return fallbackQuotaStatus(now)
  const table = Array.isArray(payload.quota_table) && payload.quota_table.length
    ? payload.quota_table.map((row, i) => ({
      day_index: num(row.day_index, i + 1),
      day_label: row.day_label || DEFAULT_QUOTA_TABLE[i]?.day_label || '',
      daily_suggested_pct: num(row.daily_suggested_pct, DEFAULT_QUOTA_TABLE[i]?.daily_suggested_pct || 0),
      cumulative_cap_pct: num(row.cumulative_cap_pct, DEFAULT_QUOTA_TABLE[i]?.cumulative_cap_pct || 0),
    }))
    : DEFAULT_QUOTA_TABLE
  const hasData = payload.has_data !== false
  const used = clampPct(payload.used_pct, 0)
  const remaining = payload.remaining_pct == null ? clampPct(100 - used, 100) : clampPct(payload.remaining_pct, 100 - used)
  const light = QUOTA_LIGHTS.includes(payload.status_light) ? payload.status_light : 'GREEN'
  const dayIndex = Math.max(1, Math.min(7, num(payload.day_index, quotaDayIndex(now))))
  const row = table[dayIndex - 1] || DEFAULT_QUOTA_TABLE[dayIndex - 1]
  return {
    has_data: hasData,
    pending: !hasData,
    used_pct: hasData ? used : 0,
    remaining_pct: hasData ? remaining : 100,
    day_index: dayIndex,
    day_label: payload.day_label || row?.day_label || '',
    daily_suggested_pct: num(payload.daily_suggested_pct, row?.daily_suggested_pct || 0),
    cumulative_cap_pct: num(payload.cumulative_cap_pct, row?.cumulative_cap_pct || 0),
    status_light: hasData ? light : 'GREEN',
    consecutive_over_days: num(payload.consecutive_over_days, 0),
    reset_at: payload.reset_at || nextQuotaResetAt(now),
    updated_at: payload.updated_at || null,
    note: payload.note || (hasData ? '' : '本週電量待更新'),
    quota_table: table,
    tz: payload.tz || 'Asia/Taipei',
  }
}

export function formatQuotaReset(resetAt) {
  const text = String(resetAt || '')
  const match = text.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!match) return '週日 07:29 台北'
  const ymd = `${match[1]}-${match[2]}-${match[3]}`
  const weekday = ['日', '一', '二', '三', '四', '五', '六'][weekdayUtc(ymd)]
  return `${Number(match[2])}/${Number(match[3])}（週${weekday}）${match[4]}:${match[5]} 台北`
}

export function quotaLightLabel(light) {
  if (light === 'YELLOW') return '黃燈'
  if (light === 'ORANGE') return '橘燈'
  if (light === 'RED') return '紅燈'
  return '綠燈'
}
