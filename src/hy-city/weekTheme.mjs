// 本週每日主題、未來七天重點、節奏缺口。只用非空檔、非例行的真實行程。
import { highlightEvents, isDailyRoutineEvent, isEmptySlotEvent } from './filters.mjs'
import { addDays } from './time.mjs'
import { eventsOn } from './schedule.mjs'

export function dayTheme(events, ymd) {
  const highlights = highlightEvents(events).filter(e => !e.allDay)
  if (!highlights.length) {
    return {
      date: ymd,
      title: '🌿 自由探索日',
      items: [],
      count: 0,
      blank: '整天彈性留白',
    }
  }
  const blob = highlights.map(e => e.title).join(' ')
  let title = '🌿 自由探索日'
  if (/健檢|健康檢查/.test(blob)) title = '🩺 健檢日'
  else if (/請假/.test(blob)) title = '🩺 請假日'
  else if (highlights.some(e => e.landmark === 'care' || /保養|skin\s*bar/i.test(e.title))) title = '✨ 保養放鬆日'
  else if (highlights.some(e => e.landmark === 'lab' || e.calendar === 'work')) title = '💼 科技園衝刺'
  else if (highlights.some(e => e.calendar === 'family' || (e.landmark === 'home' && /家庭/.test(e.title)))) title = '🏠 家庭日'
  else if (highlights.some(e => e.landmark === 'gym' || /重訓|運動/.test(e.title))) title = '🌿 自由探索日'

  const items = highlights.slice(0, 2).map(e => `${e.start} ${e.title}`)
  return {
    date: ymd,
    title,
    items,
    count: highlights.length,
    blank: '',
  }
}

export function nextSevenHighlights(events, today, { coveredUntil = null } = {}) {
  const rows = []
  let missing = false
  for (let i = 1; i <= 7; i++) {
    const day = addDays(today, i)
    if (coveredUntil && day > coveredUntil) {
      missing = true
      continue
    }
    const hits = highlightEvents(eventsOn(events, day)).filter(e => !e.allDay)
    for (const ev of hits.slice(0, 2)) {
      rows.push({ date: day, start: ev.start, title: ev.title, id: ev.id, landmark: ev.landmark })
    }
  }
  return { rows, partial: missing, note: missing ? '目前只有本週資料，先列出本週剩餘重點。' : '' }
}

const FACETS = [
  { id: 'work', label: '本業', wish: '排一段本業專注時間', landmark: 'lab', minutes: 60, match: e => e.calendar === 'work' || e.landmark === 'lab' },
  { id: 'family', label: '家庭', wish: '留一段家庭時間', landmark: 'home', minutes: 60, match: e => e.calendar === 'family' || /家庭/.test(e.title || '') },
  { id: 'side', label: '副業', wish: '看一眼副業進度', landmark: 'biz', minutes: 45, match: e => e.landmark === 'biz' || /副業|樂川|川泱/.test(e.title || '') },
  { id: 'move', label: '運動保養', wish: '重訓或保養 45 分', landmark: 'gym', minutes: 45, match: e => ['gym', 'care'].includes(e.landmark) || /重訓|運動|保養|健檢|skin/i.test(e.title || '') },
  { id: 'rest', label: '充電放鬆', wish: '湖畔散步或留白', landmark: 'park', minutes: 45, match: e => ['park', 'cafe'].includes(e.landmark) || /休閒|散步|電影|放鬆/.test(e.title || '') },
]

export function weekFacetCounts(events) {
  const highlights = highlightEvents(events)
  return FACETS.map(f => ({ ...f, count: highlights.filter(f.match).length }))
}

export function weekRhythmGaps(events) {
  const scored = weekFacetCounts(events)
  const zero = scored.filter(f => f.count === 0)
  const low = scored.filter(f => f.count === 1)
  const picked = [...zero, ...low].slice(0, 2)
  return picked.map(f => ({
    id: f.id,
    label: f.label,
    count: f.count,
    text: f.count === 0
      ? (f.id === 'move' ? '這週還沒排到運動或保養' : `這週還沒排到${f.label}`)
      : `這週${f.label}只排了 1 次，還可以再補一點`,
    wish: { title: f.wish, landmark: f.landmark, minutes: f.minutes, category: f.id === 'work' ? 'work' : 'life' },
  }))
}

export const GAP_REC_POOL = [
  { title: '重訓 45 分', minutes: 45, landmark: 'gym', bot: 'Wade', facet: 'move' },
  { title: '保養／飲食檢視', minutes: 45, landmark: 'care', bot: 'Vita', facet: 'move' },
  { title: '英文口說 20 分', minutes: 20, landmark: 'cafe', bot: 'Emma', facet: 'rest' },
  { title: '湖畔散步 30 分', minutes: 30, landmark: 'park', bot: '阿樂', facet: 'rest' },
  { title: '副業點子整理', minutes: 45, landmark: 'biz', bot: 'Sam', facet: 'side' },
  { title: '家庭放鬆／採買', minutes: 45, landmark: 'home', bot: '小因', facet: 'family' },
  { title: '整理本業重點 45 分', minutes: 45, landmark: 'lab', bot: '950157', facet: 'work' },
]

export function recommendForGap({
  gap, wishes = [], rhythmGaps = [], facetCounts = [], usedTitles = [], slotIndex = 0,
} = {}) {
  const used = new Set(usedTitles || [])
  const fits = item => (Number(item.minutes) || 45) <= (gap?.minutes || 90)
  const wish = (wishes || []).find(w => fits(w) && !used.has(w.title))
  if (wish) {
    return {
      title: wish.title,
      minutes: wish.minutes || 45,
      landmark: wish.landmark,
      bot: botNameFor(wish.landmark),
      wishId: wish.id || null,
    }
  }

  const preferred = []
  for (const gapFacet of rhythmGaps || []) {
    preferred.push(...GAP_REC_POOL.filter(item => item.facet === gapFacet.id))
  }
  const move = (facetCounts || []).find(f => f.id === 'move')
  if (!move || move.count <= 1) preferred.push(...GAP_REC_POOL.filter(item => item.facet === 'move'))
  preferred.push(...GAP_REC_POOL)

  const rotated = rotate(preferred, slotIndex)
  const pick = rotated.find(item => fits(item) && !used.has(item.title))
    || GAP_REC_POOL.find(item => fits(item) && !used.has(item.title))
    || rotated.find(fits)
    || GAP_REC_POOL[slotIndex % GAP_REC_POOL.length]
  return { title: pick.title, minutes: pick.minutes, landmark: pick.landmark, bot: pick.bot }
}

export function assignGapRecommendations(gaps, ctx = {}) {
  const map = {}
  const used = []
  ;(gaps || []).forEach((gap, i) => {
    const rec = recommendForGap({ ...ctx, gap, usedTitles: used, slotIndex: i })
    map[gap.id] = rec
    used.push(rec.title)
  })
  return map
}

function rotate(list, slotIndex) {
  const rows = []
  const seen = new Set()
  for (const item of list || []) {
    const key = item.title
    if (seen.has(key)) continue
    seen.add(key)
    rows.push(item)
  }
  if (!rows.length) return []
  const start = ((slotIndex % rows.length) + rows.length) % rows.length
  return [...rows.slice(start), ...rows.slice(0, start)]
}

function botNameFor(landmark) {
  return ({ gym: 'Wade', cafe: 'Emma', care: 'Vita', park: '阿樂', lab: '950157', home: '小因', biz: 'Sam', finance: 'Buffett', dojo: '劍心', hall: 'HY' }[landmark] || 'HY')
}

export function isNoiseEvent(ev) {
  return isEmptySlotEvent(ev) || isDailyRoutineEvent(ev)
}
