// 今日 3 行小報：只講真實非例行、非空檔行程與即時動態。
import { landmarkById } from './landmarks.mjs'
import { containsFailLabel } from './wishlist.mjs'
import { highlightEvents, isDailyRoutineEvent, isEmptySlotEvent } from './filters.mjs'

export function buildDailyRecap({
  events = [], tomorrowEvents = [], activity = null, today = '',
} = {}) {
  const real = highlightEvents(events).filter(e => !e.allDay)
  const line1 = wentLine(real)
  const line2 = highlightLine(real, activity, today)
  const line3 = tomorrowLine(tomorrowEvents)
  const lines = [line1, line2, line3]
  if (lines.some(containsFailLabel) || lines.some(l => /【空檔】|梳洗\/儀態|飲食：【空檔】/.test(l))) {
    return [
      '今天去了：今天以居家／彈性安排為主',
      '小亮點：今天步調偏鬆，空白可以慢慢用。',
      '明天輕鬆提示：明天沒有特別外出行程，白天可自由安排',
    ]
  }
  return lines
}

function wentLine(events) {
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
  if (!outs.length) return '今天去了：今天以居家／彈性安排為主'
  return `今天去了：${outs.join('、')}`
}

function highlightLine(events, activity, today) {
  const live = todayActivityLines(activity, today)
  if (live.length) return `小亮點：${live[0]}`
  if (events[0]) return `小亮點：${events[0].start} ${shortTitle(events[0].title)}`
  return '小亮點：今天沒有特別行程，空白可以慢慢用。'
}

function tomorrowLine(tomorrowEvents) {
  const real = highlightEvents(tomorrowEvents).filter(e => !e.allDay)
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
      // 沒有日期的動態仍可用；有日期但不是今天就略過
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
