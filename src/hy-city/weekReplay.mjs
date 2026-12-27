// 本週足跡重播：放慢到每天一步，並對上週幾、日期與當日重點。
export const REPLAY_STEP_MS = 2200

export function replayDayCount(days = []) {
  return Math.max(1, Array.isArray(days) ? days.length : 7)
}

export function replayDayIndex(progress, dayCount = 7) {
  const n = Math.max(1, dayCount)
  const t = Math.max(0, Math.min(1, Number(progress) || 0))
  if (t >= 1) return n - 1
  return Math.min(n - 1, Math.floor(t * n))
}

export function replayProgressForDay(dayIndex, dayCount = 7) {
  const n = Math.max(1, dayCount)
  const i = Math.max(0, Math.min(n - 1, Number(dayIndex) || 0))
  return i / n
}

export function replayDurationMs(dayCount = 7) {
  return replayDayCount(Array.from({ length: dayCount })) * REPLAY_STEP_MS
}

export function replayCaption({ day, footprint, fallbackHighlight = '' } = {}) {
  const weekday = footprint?.weekday_label || ''
  const date = String(day || footprint?.date || '')
  const md = date.length >= 10 ? `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}` : date
  const highlight = footprint?.highlight || fallbackHighlight || '這天行程較少'
  return {
    weekday,
    dateLabel: md,
    highlight,
    line: [weekday, md, highlight].filter(Boolean).join('・'),
  }
}
