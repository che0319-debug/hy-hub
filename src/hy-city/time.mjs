// 台北時間工具。純函式，不碰畫面。
export const TZ_MS = 8 * 3600 * 1000

export function taipeiNow(now = Date.now()) {
  return new Date(now + TZ_MS)
}

export function taipeiYmd(now = Date.now()) {
  return taipeiNow(now).toISOString().slice(0, 10)
}

export function taipeiHm(now = Date.now()) {
  return taipeiNow(now).toISOString().slice(11, 16)
}

export function taipeiHour(now = Date.now()) {
  return taipeiNow(now).getUTCHours()
}

export function addDays(ymd, n) {
  const d = new Date(String(ymd) + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function weekdayUtc(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function isWeekend(ymd) {
  const w = weekdayUtc(ymd)
  return w === 0 || w === 6
}

export function isPointTime(start, end) {
  if (!start) return false
  if (!end) return true
  return String(start) === String(end)
}

export function formatSpanTime(start, end) {
  if (!start) return ''
  if (isPointTime(start, end)) return String(start)
  return `${start}–${end}`
}

export function hmToMin(hm) {
  const m = String(hm || '').match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

export function minToHm(min) {
  const n = Math.max(0, Math.min(24 * 60, Math.round(min)))
  const h = Math.floor(n / 60)
  const m = n % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function weekStartMonday(ymd) {
  const w = weekdayUtc(ymd)
  const delta = w === 0 ? -6 : 1 - w
  return addDays(ymd, delta)
}

export function monthGrid(ymd) {
  const [y, m] = String(ymd).split('-').map(Number)
  const first = `${y}-${String(m).padStart(2, '0')}-01`
  const start = weekStartMonday(first)
  const days = []
  for (let i = 0; i < 42; i++) days.push(addDays(start, i))
  return { year: y, month: m, days }
}

export function formatMdWeek(ymd) {
  const w = ['日', '一', '二', '三', '四', '五', '六'][weekdayUtc(ymd)]
  return `${String(ymd).slice(5).replace('-', '/')}（${w}）`
}
