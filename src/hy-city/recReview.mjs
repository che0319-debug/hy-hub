// 行事曆推薦卡的審核狀態：待處理、已同意、已取消、使用者建議。只存在本機。
import { landmarkById } from './landmarks.mjs'
import { lifeDomainOf } from './filters.mjs'
import { hmToMin, minToHm } from './time.mjs'

export const REC_STATE_KEY = 'hy_city_rec_review_v1'

const BOT_ID_BY_NAME = {
  Wade: 'wade', Vita: 'vita', Emma: 'emma', 阿樂: 'ale', Sam: 'sam',
  小因: 'xiaoyin', '950157': 'p950157', HY: 'hy', Buffett: 'buffett', 劍心: 'jianxin',
}

const DOMAIN_LABEL = { personal: '個人', family: '家庭', work: '本業', side: '副業' }

export function botIdForRec(rec) {
  if (rec?.botId) return rec.botId
  if (BOT_ID_BY_NAME[rec?.bot]) return BOT_ID_BY_NAME[rec.bot]
  return landmarkById(rec?.landmark).bot
}

export function recEndTime(gap, rec) {
  const start = hmToMin(gap?.start)
  if (start == null) return gap?.end || ''
  const minutes = Math.max(15, Number(rec?.minutes) || 45)
  const gapEnd = hmToMin(gap?.end)
  const end = gapEnd != null ? Math.min(gapEnd, start + minutes) : start + minutes
  return minToHm(end)
}

export function recReason({ gap, rec, rhythmGaps = [] } = {}) {
  const hours = gap?.hours ?? Math.round(((Number(gap?.minutes) || 90) / 60) * 10) / 10
  const facet = (rhythmGaps || []).find(row => {
    if (row.id === 'move') return ['gym', 'care'].includes(rec?.landmark)
    if (row.id === 'rest') return ['park', 'cafe'].includes(rec?.landmark)
    if (row.id === 'family') return rec?.landmark === 'home'
    if (row.id === 'side') return rec?.landmark === 'biz'
    if (row.id === 'work') return rec?.landmark === 'lab'
    return false
  }) || (rhythmGaps || [])[0]
  const gapText = `這段 ${gap?.start || ''}–${gap?.end || ''} 有 ${hours} 小時空檔，長度夠排「${rec?.title || '這項推薦'}」。`
  const why = facet
    ? `本週「${facet.label}」偏少，先用這張卡補上。`
    : '用來補齊本週節奏，且不會寫進 Google 行事曆，除非你同意。'
  return `${gapText}${why}`
}

export function buildRecDetail({ gap, rec, rhythmGaps = [] } = {}) {
  if (!gap || !rec) return null
  const landmark = landmarkById(rec.landmark)
  const domain = lifeDomainOf({ title: rec.title, landmark: rec.landmark, calendar: rec.calendar || 'personal' })
  return {
    id: gap.id,
    title: rec.title,
    date: gap.date,
    start: gap.start,
    end: recEndTime(gap, rec),
    range: `${gap.date} ${gap.start}–${recEndTime(gap, rec)}`,
    bot: rec.bot,
    botId: botIdForRec(rec),
    landmark: landmark.id,
    place: landmark.short,
    domain,
    domainLabel: DOMAIN_LABEL[domain] || '個人',
    reason: recReason({ gap, rec, rhythmGaps }),
    minutes: rec.minutes,
  }
}

export function loadRecState(store) {
  try {
    const raw = store?.getItem?.(REC_STATE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveRecState(store, state) {
  try { store?.setItem?.(REC_STATE_KEY, JSON.stringify(state || {})) } catch { /* 無痕略過 */ }
  return state || {}
}

export function recStatus(state, id) {
  return state?.[id]?.status || 'pending'
}

export function pendingRecIds(ids, state) {
  return (ids || []).filter(id => recStatus(state, id) === 'pending')
}

export function nextPendingId(ids, current, state) {
  const pending = pendingRecIds(ids, state)
  if (!pending.length) return null
  const i = pending.indexOf(current)
  if (i < 0) return pending[0]
  return pending[(i + 1) % pending.length]
}

export function markRecAgreed(store, id, extra = {}) {
  const state = loadRecState(store)
  state[id] = { ...(state[id] || {}), ...extra, status: 'agreed' }
  return saveRecState(store, state)
}

export function markRecCancelled(store, id) {
  const state = loadRecState(store)
  state[id] = { ...(state[id] || {}), status: 'cancelled' }
  return saveRecState(store, state)
}

export function saveRecSuggestion(store, id, text) {
  const note = String(text || '').trim()
  if (!note) return loadRecState(store)
  const state = loadRecState(store)
  state[id] = { ...(state[id] || {}), status: state[id]?.status || 'pending', suggestion: note }
  return saveRecState(store, state)
}
