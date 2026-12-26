// 睡前 3 行今日小報。固定三行，不含失敗／逾期。
import { landmarkById } from './landmarks.mjs'
import { containsFailLabel } from './wishlist.mjs'

export function buildDailyRecap({
  landmarks = [], rhythm = '', food = '', wishesDone = [], bots = [], events = [],
  draftsDone = [], tomorrowEvents = [],
} = {}) {
  const places = (landmarks.length ? landmarks : uniqueLandmarks(events)).map(id => landmarkById(id).short)
  const line1 = places.length ? `今天去了：${places.join('、')}` : '今天多半待在熟悉的地方，這樣也很好。'
  const done = [...(wishesDone || []), ...(draftsDone || [])].filter(Boolean)
  const highlight = done.length
    ? `小亮點：完成了「${done[0]}」`
    : (events[0] ? `小亮點：有走到「${events[0].title}」` : `小亮點：${rhythm || guessRhythm(events)}`)
  const foodText = food || guessFood(events)
  const line2 = `${highlight}；飲食：${foodText}`
  const tomorrow = (tomorrowEvents || []).filter(e => !e.allDay)
  const line3 = tomorrow.length
    ? `明天輕鬆提示：第一場是 ${tomorrow[0].start} 的「${tomorrow[0].title}」，今晚可以早點休息。`
    : '明天輕鬆提示：目前沒有排定行程，空白也可以慢慢用。'
  const lines = [line1, line2, line3]
  if (lines.some(containsFailLabel)) {
    return ['今天走過熟悉的街區。', '小亮點：有做事也有留白。', '明天輕鬆提示：空白也可以慢慢用。']
  }
  return lines
}

function uniqueLandmarks(events) {
  const ids = []
  for (const e of events || []) {
    if (e.landmark && !ids.includes(e.landmark)) ids.push(e.landmark)
  }
  return ids
}

function guessRhythm(events) {
  const n = (events || []).length
  if (n >= 5) return '行程比較滿，晚上適合留白'
  if (n <= 1) return '步調偏鬆，有空白可以補一個小願望'
  return '有做事也有空檔'
}

function guessFood(events) {
  const hit = (events || []).find(e => e.landmark === 'care' || e.landmark === 'home' || /吃|餐|營養|咖啡/.test(e.title || ''))
  return hit ? hit.title : '記得吃點東西'
}

export function isEveningHour(hour) {
  return Number(hour) >= 20
}
