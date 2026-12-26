// 睡前 3 行今日小報。固定三行，不含失敗／逾期。
import { landmarkById } from './landmarks.mjs'
import { containsFailLabel } from './wishlist.mjs'

export function buildDailyRecap({ landmarks = [], rhythm = '', food = '', wishesDone = [], bots = [], events = [] } = {}) {
  const places = (landmarks.length ? landmarks : uniqueLandmarks(events)).map(id => landmarkById(id).short)
  const line1 = places.length ? `今天走過：${places.join('、')}` : '今天多半待在熟悉的地方，這樣也很好。'
  const rhythmText = rhythm || guessRhythm(events)
  const foodText = food || guessFood(events)
  const line2 = `節奏：${rhythmText}；飲食：${foodText}`
  const wishText = wishesDone.length ? wishesDone.join('、') : '還沒解鎖新的許願'
  const botText = bots.length ? bots.join('、') : '今天 Bot 們各自忙著'
  const line3 = `許願：${wishText}。來訪：${botText}`
  const lines = [line1, line2, line3]
  if (lines.some(containsFailLabel)) {
    return ['今天走過熟悉的街區。', '節奏：有做事也有留白；飲食：有好好吃飯。', '許願：還在清單裡等下一個空檔。來訪：Bot 們有來打招呼。']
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
  const hit = (events || []).find(e => e.landmark === 'bistro' || /吃|餐|咖啡/.test(e.title || ''))
  return hit ? hit.title : '記得吃點東西'
}

export function isEveningHour(hour) {
  return Number(hour) >= 20
}
