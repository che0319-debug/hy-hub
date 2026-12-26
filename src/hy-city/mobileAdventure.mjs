// 手機日景「今日冒險」橫滑卡：真實行程穿插空檔推薦。
import { formatSpanTime, hmToMin, isPointTime } from './time.mjs'
import { lifeDomainOf } from './filters.mjs'
import { landmarkById } from './landmarks.mjs'
import { personById } from './cast.mjs'

export function isEventLive(event, hm, isToday) {
  if (!isToday || !event || event.allDay) return false
  const now = hmToMin(hm)
  const start = hmToMin(event.start)
  const end = hmToMin(event.end) ?? (start == null ? null : start + 60)
  return now != null && start != null && end != null && now >= start && now < end
}

export function buildAdventureCards({
  events = [],
  gaps = [],
  recByGapId = {},
  hm = '12:00',
  isToday = true,
} = {}) {
  const cards = []
  for (const event of events) {
    if (!event || event.allDay) continue
    const domain = lifeDomainOf(event)
    const botId = event.bot || landmarkById(event.landmark).bot
    cards.push({
      type: 'event',
      id: event.id || `${event.start}-${event.title}`,
      start: event.start,
      end: event.end,
      title: event.title,
      landmark: event.landmark,
      place: landmarkById(event.landmark).short,
      domain,
      botId,
      botName: personById(botId)?.name || event.botName || 'HY',
      live: isEventLive(event, hm, isToday),
      lifeLog: !!event.lifeLog,
      point: isPointTime(event.start, event.end) || !!event.lifeLog,
      timeLabel: formatSpanTime(event.start, event.end),
      event,
    })
  }
  for (const gap of gaps) {
    const rec = recByGapId?.[gap.id] || null
    cards.push({
      type: 'gap',
      id: gap.id,
      start: gap.start,
      end: gap.end,
      hours: gap.hours,
      title: rec?.title || '這段可以留白',
      rec,
      gap,
    })
  }
  return cards.sort((a, b) => String(a.start).localeCompare(String(b.start)))
}

export function latestChatBubbles(bubbles = [], limit = 2) {
  const rows = Array.isArray(bubbles) ? bubbles : []
  return rows.slice(-Math.max(1, limit))
}

function normalizeSaid(text) {
  return String(text || '').replace(/\s+/g, '').trim()
}

function overlapsDigest(text, briefLines = []) {
  const needle = normalizeSaid(text)
  if (!needle) return true
  return (briefLines || []).some(line => {
    const hay = normalizeSaid(line)
    return hay && (hay === needle || hay.includes(needle) || needle.includes(hay))
  })
}

export function pickBotSaid({
  bubbles = [],
  briefLines = [],
  activity = null,
  limit = 2,
} = {}) {
  const digest = Array.isArray(briefLines) ? briefLines : []
  const picked = []
  const seen = new Set()
  const push = (row) => {
    if (!row?.text || overlapsDigest(row.text, digest)) return
    const key = `${row.botId || row.name}:${normalizeSaid(row.text)}`
    if (seen.has(key)) return
    seen.add(key)
    picked.push(row)
  }

  for (const bubble of Array.isArray(bubbles) ? bubbles : []) {
    if (!bubble || bubble.botId === 'hy' || bubble.name === 'HY') continue
    if (bubble.kind === 'brief' || bubble.kind === 'rule') continue
    push({
      id: bubble.id,
      botId: bubble.botId,
      name: bubble.name,
      text: bubble.text,
    })
  }

  for (const row of activity?.feed || []) {
    if (!row?.text) continue
    if (row.name === 'HY' || row.bot === 'hy' || row.bot === 'user') continue
    push({
      id: row.id || `feed-${row.name}`,
      botId: row.bot || '',
      name: row.name || 'Bot',
      text: row.text,
    })
  }

  if (picked.length) return picked.slice(-Math.max(1, limit))
  return [{
    id: 'bot-said-fallback',
    botId: 'vita',
    name: 'Vita',
    text: '今天還沒有其他 Bot 的新提醒。想說話可以點展開對話。',
  }]
}

export function adventureFocusIndex(cards = [], { isToday = true, hm = '12:00' } = {}) {
  const rows = Array.isArray(cards) ? cards : []
  if (!rows.length) return 0
  if (!isToday) return 0
  const live = rows.findIndex(card => card?.type === 'event' && isEventLive(card.event || card, hm, true))
  if (live >= 0) return live
  const now = hmToMin(hm)
  const next = rows.findIndex(card => {
    const start = hmToMin(card?.start)
    const end = hmToMin(card?.end)
    if (start == null || now == null) return false
    if (start >= now) return true
    return end != null && end > now
  })
  if (next >= 0) return next
  return Math.max(0, rows.length - 1)
}

export function latestOpenWishes(wishes = [], limit = 2) {
  return (Array.isArray(wishes) ? wishes : [])
    .filter(w => w && w.status !== 'done' && w.status !== 'scheduled')
    .slice(0, Math.max(1, limit))
}
