// 手機日景「今日冒險」橫滑卡：真實行程穿插空檔推薦。
import { hmToMin } from './time.mjs'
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

export function latestOpenWishes(wishes = [], limit = 2) {
  return (Array.isArray(wishes) ? wishes : [])
    .filter(w => w && w.status !== 'done' && w.status !== 'scheduled')
    .slice(0, Math.max(1, limit))
}
