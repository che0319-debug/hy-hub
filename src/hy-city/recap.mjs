// 今日 3 行小報：只講真實非例行、非空檔行程。依台北時間拆成已完成／待會。
import { landmarkById } from './landmarks.mjs'
import { containsFailLabel } from './wishlist.mjs'
import { highlightEvents, isDailyRoutineEvent, isEmptySlotEvent } from './filters.mjs'
import { hmToMin } from './time.mjs'

export function buildDailyRecap({
  events = [], tomorrowEvents = [], activity = null, today = '', hm = '23:59',
} = {}) {
  const real = highlightEvents(events).filter(e => !e.allDay)
  const now = hmToMin(hm) ?? 23 * 60 + 59
  const done = real.filter(e => (hmToMin(e.start) ?? 0) <= now)
  const later = real.filter(e => (hmToMin(e.start) ?? 0) > now)
  const line1 = doneLine(done)
  const line2 = laterLine(later, activity, today)
  const line3 = tomorrowLine(tomorrowEvents)
  const lines = [line1, line2, line3]
  if (lines.some(containsFailLabel) || lines.some(l => /【空檔】|梳洗\/儀態|飲食：【空檔】/.test(l))) {
    return [
      '已完成：今天以居家／彈性安排為主',
      '待會行程：接下來沒有特別外出行程',
      '明天輕鬆提示：明天沒有特別外出行程，白天可自由安排',
    ]
  }
  return lines
}

function doneLine(events) {
  const outs = collectPlaces(events)
  if (!outs.length) return '已完成：目前還沒有已開始的外出行程'
  return `已完成：${outs.join('、')}`
}

function laterLine(events, activity, today) {
  const outs = collectPlaces(events)
  if (outs.length) return `待會行程：${outs.join('、')}`
  const live = todayActivityLines(activity, today)
  if (live.length) return `待會行程：接下來沒有排定行程。${live[0]}`
  return '待會行程：接下來沒有特別外出行程'
}

function collectPlaces(events) {
  const outs = []
  const seen = new Set()
  for (const ev of events) {
    if (isHomeLike(ev)) continue
    const place = placeLabel(ev)
    const key = `${ev.start}|${place}|${ev.title}`
    if (seen.has(key)) continue
    seen.add(key)
    outs.push(`${ev.start} ${place}・${shortTitle(ev.title)}`)
  }
  return outs
}

function tomorrowLine(tomorrowEvents) {
  const real = highlightEvents(tomorrowEvents).filter(e => !e.allDay && !/【空檔】/.test(e.title || ''))
  if (!real.length) return '明天輕鬆提示：明天沒有特別外出行程，白天可自由安排'
  return `明天輕鬆提示：第一場是 ${real[0].start} 的「${shortTitle(real[0].title)}」`
}

export function todayActivityLines(activity, today) {
  if (!activity || activity.offline) return []
  const rows = []
  for (const row of activity.feed || []) {
    const text = String(row.text || '').trim()
    if (!text) continue
    if (isEmptySlotEvent({ title: text }) || isDailyRoutineEvent({ title: text })) continue
    if (/目前沒有新動態/.test(text)) continue
    if (today && row.at && !String(row.at).startsWith(today) && !String(row.at).includes(today.slice(5))) {
      if (/^\d{4}-\d{2}-\d{2}/.test(String(row.at)) && !String(row.at).startsWith(today)) continue
    }
    rows.push(`${row.name ? `${row.name}：` : ''}${text}`)
  }
  if (!rows.length) {
    for (const [id, bot] of Object.entries(activity.bots || {})) {
      if (bot?.recency !== 'active' && bot?.recency !== 'recent') continue
      const text = String(bot.text || '').trim()
      if (!text || /目前沒有新動態/.test(text)) continue
      if (isEmptySlotEvent({ title: text }) || isDailyRoutineEvent({ title: text })) continue
      rows.push(`${bot.name || id}：${text}`)
    }
  }
  return rows.slice(0, 3)
}

function isHomeLike(ev) {
  if (ev.landmark === 'hall') return true
  if (ev.landmark === 'home' && /在家|居家|放空|留白/.test(ev.title || '')) return true
  return false
}

function placeLabel(ev) {
  if (ev.location) return ev.location
  return landmarkById(ev.landmark).short
}

function shortTitle(title) {
  return String(title || '').replace(/^【空檔】/, '').trim()
}

export function isEveningHour(hour) {
  return Number(hour) >= 20
}
