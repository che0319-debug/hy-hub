// 主角冒險日記：預覽兩行、完整 3–5 句，404 時用當日足跡降級。

function clipLines(text, max = 5) {
  return String(text || '')
    .split(/[\n。！？]/)
    .map(line => line.trim())
    .filter(Boolean)
    .slice(0, max)
}

export function fallbackDiary({ date = '', lifeLogs = [] } = {}) {
  const logs = (Array.isArray(lifeLogs) ? lifeLogs : []).filter(item => item?.date === date)
  const titles = logs.map(item => item.title).filter(Boolean)
  const summary = titles.length
    ? `今天留下 ${titles.length} 筆足跡。${titles.slice(0, 3).join('、')}。`
    : ''
  return {
    date,
    missing: true,
    has_entry: false,
    summary,
    highlights: titles.slice(0, 4),
    mood: null,
    user_note: '',
    user_notes: [],
    preview: {
      life_logs: logs.map(item => ({
        id: item.id,
        title: item.title,
        time: item.time,
        location: item.location,
        photo_url: item.photo_url || null,
      })),
      photo_count: logs.filter(item => item.photo_url).length,
      log_count: logs.length,
    },
  }
}

export function normalizeDiary(payload, { date = '', lifeLogs = [] } = {}) {
  if (!payload || payload.missing) return fallbackDiary({ date: date || payload?.date || '', lifeLogs })
  const previewLogs = Array.isArray(payload?.preview?.life_logs) ? payload.preview.life_logs : []
  return {
    date: payload.date || date,
    missing: false,
    has_entry: !!payload.has_entry,
    summary: String(payload.summary || ''),
    highlights: Array.isArray(payload.highlights) ? payload.highlights.map(String) : [],
    mood: payload.mood || null,
    user_note: String(payload.user_note || ''),
    user_notes: Array.isArray(payload.user_notes) ? payload.user_notes.map(String) : [],
    preview: {
      life_logs: previewLogs,
      photo_count: Number(payload?.preview?.photo_count) || previewLogs.filter(item => item?.photo_url).length,
      log_count: Number(payload?.preview?.log_count) || previewLogs.length,
    },
  }
}

export function diaryPreviewLines(diary) {
  const summaryLines = clipLines(diary?.summary, 2)
  if (summaryLines.length) return summaryLines
  const notes = (diary?.user_notes || []).filter(Boolean)
  if (notes.length) return notes.slice(0, 2)
  const logs = diary?.preview?.life_logs || []
  if (logs.length) return logs.slice(0, 2).map(item => item.title).filter(Boolean)
  return []
}

export function diaryFullLines(diary) {
  const lines = []
  for (const line of clipLines(diary?.summary, 5)) lines.push(line)
  for (const item of diary?.highlights || []) {
    if (lines.length >= 5) break
    if (item && !lines.includes(item)) lines.push(item)
  }
  for (const note of diary?.user_notes || []) {
    if (lines.length >= 5) break
    if (note && !lines.includes(note)) lines.push(note)
  }
  if (!lines.length) {
    for (const log of diary?.preview?.life_logs || []) {
      if (lines.length >= 5) break
      if (log?.title) lines.push(log.title)
    }
  }
  return lines.slice(0, 5)
}

export function diaryPhotos(diary) {
  return (diary?.preview?.life_logs || []).map(item => item?.photo_url).filter(Boolean)
}
