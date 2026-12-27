// 許願清單與今日草稿：只存在前端 localStorage，絕不寫入 Google 行事曆。
import { addDays } from './time.mjs'
import { inferLandmark } from './landmarks.mjs'

export const WISH_KEY = 'hy_city_wishlist_v1'
export const DRAFT_KEY = 'hy_city_drafts_v1'
export const STATS_KEY = 'hy_city_stats_v1'
export const LOG_KEY = 'hy_city_daylog_v1'

export const WISH_CATEGORIES = [
  { id: 'food', label: '飲食' },
  { id: 'move', label: '活動' },
  { id: 'rest', label: '留白' },
  { id: 'work', label: '本業' },
  { id: 'life', label: '生活' },
]

const FAIL_WORDS = ['失敗', '逾期', '扣血', '懲罰']

export function containsFailLabel(text) {
  return FAIL_WORDS.some(w => String(text || '').includes(w))
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function memoryStore(seed = {}) {
  const data = { ...seed }
  return {
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v) },
  }
}

function readJson(store, key, fallback) {
  try {
    const raw = store?.getItem?.(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed == null ? fallback : parsed
  } catch {
    return fallback
  }
}

function writeJson(store, key, value) {
  try { store?.setItem?.(key, JSON.stringify(value)) } catch { /* 無痕模式略過 */ }
}

export function loadWishlist(store) {
  const list = readJson(store, WISH_KEY, [])
  return Array.isArray(list) ? list : []
}

export function saveWishlist(store, list) {
  writeJson(store, WISH_KEY, list)
  return list
}

export function addWish(store, input) {
  const title = String(input?.title || '').trim()
  if (!title) return loadWishlist(store)
  const item = {
    id: input.id || uid('wish'),
    title,
    category: WISH_CATEGORIES.some(c => c.id === input.category) ? input.category : 'life',
    minutes: Math.max(15, Number(input.minutes) || 60),
    landmark: input.landmark || inferLandmark(title),
    createdAt: input.createdAt || new Date().toISOString(),
    completed: !!input.completed,
    status: input.status || 'open',
  }
  const next = [...loadWishlist(store).filter(w => w.id !== item.id), item]
  return saveWishlist(store, next)
}

export function removeWish(store, id) {
  return saveWishlist(store, loadWishlist(store).filter(w => w.id !== id))
}

export function toggleWishCompleted(store, id, completed) {
  const next = loadWishlist(store).map(item => (
    item.id === id
      ? { ...item, completed: !!completed, status: completed ? 'done' : 'open', completed_at: completed ? new Date().toISOString() : null }
      : item
  ))
  return saveWishlist(store, next)
}

export function loadDrafts(store) {
  const list = readJson(store, DRAFT_KEY, [])
  return Array.isArray(list) ? list : []
}

export function saveDrafts(store, list) {
  writeJson(store, DRAFT_KEY, list)
  return list
}

export function addDraft(store, input) {
  const title = String(input?.title || '').trim()
  if (!title || !input?.date || !input?.start) return loadDrafts(store)
  const durationMin = Math.max(15, Number(input.durationMin) || Number(input.minutes) || 60)
  const item = {
    id: input.id || uid('draft'),
    wishId: input.wishId || null,
    title,
    date: input.date,
    start: input.start,
    end: input.end || null,
    durationMin,
    landmark: input.landmark || inferLandmark(title),
    status: input.status === 'confirmed' ? 'confirmed' : 'draft',
    note: input.status === 'confirmed' ? '已同意的本機確認行程，尚未寫入 Google 行事曆' : '本地草稿，尚未寫入 Google 行事曆',
  }
  return saveDrafts(store, [...loadDrafts(store).filter(d => d.id !== item.id), item])
}

export function completeDraft(store, id) {
  const drafts = loadDrafts(store).map(d => d.id === id ? { ...d, status: 'done' } : d)
  saveDrafts(store, drafts)
  const done = drafts.find(d => d.id === id)
  if (done?.wishId) removeWish(store, done.wishId)
  return drafts
}

export function returnDraftToWishlist(store, id) {
  const drafts = loadDrafts(store)
  const item = drafts.find(d => d.id === id)
  if (!item) return { drafts, wishes: loadWishlist(store) }
  const nextDrafts = drafts.map(d => d.id === id ? { ...d, status: 'returned' } : d)
  saveDrafts(store, nextDrafts)
  const wishes = addWish(store, {
    id: item.wishId || undefined,
    title: item.title,
    minutes: item.durationMin,
    landmark: item.landmark,
    category: 'life',
  })
  return { drafts: nextDrafts, wishes, returned: item }
}

// 跨日仍是草稿的項目，自動退回許願箱。不出現失敗／逾期字樣。
export function autoReturnUnfinished(store, today) {
  const drafts = loadDrafts(store)
  let wishes = loadWishlist(store)
  const returned = []
  const next = drafts.map(d => {
    if (d.status === 'draft' && d.date && d.date < today) {
      returned.push(d)
      const exists = wishes.some(w => w.id === d.wishId || w.title === d.title)
      if (!exists) {
        wishes = [...wishes, {
          id: d.wishId || uid('wish'),
          title: d.title,
          category: 'life',
          minutes: d.durationMin || 60,
          landmark: d.landmark,
          createdAt: new Date().toISOString(),
        }]
      }
      return { ...d, status: 'returned' }
    }
    return d
  })
  saveDrafts(store, next)
  saveWishlist(store, wishes)
  return { drafts: next, wishes, returned, labels: returned.map(() => '已回到許願箱，等下一個合適空檔') }
}

export function matchWishToGap(wishes, gap) {
  if (!gap) return null
  const list = Array.isArray(wishes) ? wishes : []
  return list.find(w => (Number(w.minutes) || 60) <= gap.minutes) || list[0] || null
}

export function defaultStats() {
  return { mood: 72, stamina: 70, food: 68, focus: 74, cheers: [] }
}

export function loadStats(store) {
  const s = readJson(store, STATS_KEY, null)
  return s && typeof s === 'object' ? { ...defaultStats(), ...s, cheers: Array.isArray(s.cheers) ? s.cheers : [] } : defaultStats()
}

export function bumpStats(store, patch, cheer) {
  const cur = loadStats(store)
  const next = {
    mood: clamp(cur.mood + (patch.mood || 0)),
    stamina: clamp(cur.stamina + (patch.stamina || 0)),
    food: clamp(cur.food + (patch.food || 0)),
    focus: clamp(cur.focus + (patch.focus || 0)),
    cheers: cheer ? [cheer, ...cur.cheers].slice(0, 5) : cur.cheers,
  }
  writeJson(store, STATS_KEY, next)
  return next
}

function clamp(n) {
  return Math.max(40, Math.min(100, Math.round(n)))
}

export function gentleSkipNote(kind) {
  if (kind === 'gym') return '今天先休息也很好。運動可以等下一個舒服的空檔。'
  if (kind === 'busy') return '行程比較滿。留一段空白，等等再出發也來得及。'
  return '沒關係，想做的事還在許願箱裡等你。'
}

export function loadDayLog(store, ymd) {
  const all = readJson(store, LOG_KEY, {})
  const row = all && typeof all === 'object' ? all[ymd] : null
  return {
    landmarks: Array.isArray(row?.landmarks) ? row.landmarks : [],
    wishesDone: Array.isArray(row?.wishesDone) ? row.wishesDone : [],
    bots: Array.isArray(row?.bots) ? row.bots : [],
    food: row?.food || '',
    rhythm: row?.rhythm || '',
  }
}

export function saveDayLog(store, ymd, log) {
  const all = readJson(store, LOG_KEY, {})
  const next = { ...(all && typeof all === 'object' ? all : {}), [ymd]: log }
  writeJson(store, LOG_KEY, next)
  return log
}

export function touchLandmark(store, ymd, landmarkId) {
  const log = loadDayLog(store, ymd)
  if (landmarkId && !log.landmarks.includes(landmarkId)) log.landmarks.push(landmarkId)
  return saveDayLog(store, ymd, log)
}

export function touchBot(store, ymd, botId) {
  const log = loadDayLog(store, ymd)
  if (botId && !log.bots.includes(botId)) log.bots.push(botId)
  return saveDayLog(store, ymd, log)
}

export function pruneOldReturned(store, today) {
  const keepAfter = addDays(today, -14)
  return saveDrafts(store, loadDrafts(store).filter(d => !(d.status === 'returned' && d.date < keepAfter)))
}
