// 金色 ? 空檔：平日連續空白 >= 2 小時、週末 >= 3 小時。只看 07:00–22:00。
// 探索空檔（時間軸／行事曆推薦卡）看 09:00–21:00，連續空白 >= 1.5 小時。
// 06:00–09:00 屬晨間準備、21:00 之後屬夜間休息，兩端不產出金色推薦卡。
import { hmToMin, isWeekend, minToHm } from './time.mjs'

export const DAY_START = '07:00'
export const DAY_END = '22:00'
export const WEEKDAY_GAP_MIN = 120
export const WEEKEND_GAP_MIN = 180
export const EXPLORE_GAP_MIN = 90
export const EXPLORE_DAY_START = '09:00'
export const EXPLORE_DAY_END = '21:00'
export const NIGHT_REST_START = '21:00'
export const NIGHT_REST_END = '24:00'

export function gapThresholdMin(ymd) {
  return isWeekend(ymd) ? WEEKEND_GAP_MIN : WEEKDAY_GAP_MIN
}

export function eventSpan(event) {
  const start = hmToMin(event?.start || event?.time)
  if (start == null) return null
  let end = hmToMin(event?.end)
  if (end == null) end = start + (Number(event?.durationMin) > 0 ? Number(event.durationMin) : 60)
  if (end <= start) end = start + 60
  return { start, end }
}

export function findGaps(events, ymd, { dayStart = DAY_START, dayEnd = DAY_END } = {}) {
  const windowStart = hmToMin(dayStart)
  const windowEnd = hmToMin(dayEnd)
  const threshold = gapThresholdMin(ymd)
  const spans = (Array.isArray(events) ? events : [])
    .map(eventSpan)
    .filter(Boolean)
    .map(s => ({ start: Math.max(windowStart, s.start), end: Math.min(windowEnd, s.end) }))
    .filter(s => s.end > s.start)
    .sort((a, b) => a.start - b.start)

  const merged = []
  for (const span of spans) {
    const last = merged[merged.length - 1]
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end)
    else merged.push({ ...span })
  }

  const gaps = []
  let cursor = windowStart
  const pushGap = (from, to) => {
    const minutes = to - from
    if (minutes >= threshold) {
      gaps.push({
        id: `gap-${ymd}-${minToHm(from)}`,
        date: ymd,
        start: minToHm(from),
        end: minToHm(to),
        minutes,
        hours: Math.round((minutes / 60) * 10) / 10,
        gold: true,
        mark: '?',
      })
    }
  }
  for (const span of merged) {
    if (span.start > cursor) pushGap(cursor, span.start)
    cursor = Math.max(cursor, span.end)
  }
  if (windowEnd > cursor) pushGap(cursor, windowEnd)
  return gaps
}

export function countGaps(events, ymd) {
  return findGaps(events, ymd).length
}

export function findExploreGaps(events, ymd) {
  const windowStart = hmToMin(EXPLORE_DAY_START)
  const windowEnd = hmToMin(EXPLORE_DAY_END)
  const spans = (Array.isArray(events) ? events : [])
    .map(eventSpan)
    .filter(Boolean)
    .map(s => ({ start: Math.max(windowStart, s.start), end: Math.min(windowEnd, s.end) }))
    .filter(s => s.end > s.start)
    .sort((a, b) => a.start - b.start)

  const merged = []
  for (const span of spans) {
    const last = merged[merged.length - 1]
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end)
    else merged.push({ ...span })
  }

  const gaps = []
  let cursor = windowStart
  const pushGap = (from, to) => {
    const minutes = to - from
    if (minutes >= EXPLORE_GAP_MIN) {
      gaps.push({
        id: `explore-${ymd}-${minToHm(from)}`,
        date: ymd,
        start: minToHm(from),
        end: minToHm(to),
        minutes,
        hours: Math.round((minutes / 60) * 10) / 10,
        gold: true,
        mark: '?',
      })
    }
  }
  for (const span of merged) {
    if (span.start > cursor) pushGap(cursor, span.start)
    cursor = Math.max(cursor, span.end)
  }
  if (windowEnd > cursor) pushGap(cursor, windowEnd)
  return gaps
}

export function findNightRest(ymd) {
  const start = hmToMin(NIGHT_REST_START)
  const end = hmToMin(NIGHT_REST_END)
  const minutes = end - start
  return {
    id: `night-${ymd}`,
    date: ymd,
    start: NIGHT_REST_START,
    end: NIGHT_REST_END,
    minutes,
    hours: Math.round((minutes / 60) * 10) / 10,
    night: true,
    gold: false,
    mark: '休',
    label: '夜間休息段',
  }
}
