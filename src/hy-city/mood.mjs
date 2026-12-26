// 主角情緒與像素表情：依行程密度與時段切換。零懲罰，只用正向句子。
import { hmToMin } from './time.mjs'

export const EXPRESSIONS = ['happy', 'focus', 'busy', 'idle']
export const EXPRESSION_LABEL = { happy: '開心', focus: '專注', busy: '忙碌', idle: '悠閒' }

export function dayDensity(events) {
  const list = Array.isArray(events) ? events : []
  const busyMin = list.reduce((n, e) => n + (Number(e.durationMin) || 60), 0)
  return { count: list.length, busyMin, hours: busyMin / 60 }
}

export function heroExpression({ events = [], gaps = [], hm = '12:00' } = {}) {
  const { count, hours } = dayDensity(events)
  const now = hmToMin(hm) ?? 12 * 60
  const current = (events || []).find(e => {
    if (e.allDay) return false
    const s = hmToMin(e.start)
    const en = hmToMin(e.end) ?? (s == null ? null : s + 60)
    return s != null && now >= s && now < en
  })
  if (hours >= 6 || count >= 5) return 'busy'
  if (current && (current.landmark === 'lab' || current.calendar === 'work')) return 'focus'
  if (current) return 'focus'
  if (now >= 20 * 60) return 'idle'
  const longGap = (gaps || []).some(g => {
    const s = hmToMin(g.start), e = hmToMin(g.end)
    return s != null && now >= s && now < e
  })
  if (count <= 1 || longGap) return hours < 2 ? 'idle' : 'happy'
  return 'happy'
}

export function heroMood({ events = [], gaps = [], hm = '12:00', festival = null, weather = null } = {}) {
  const { count, hours } = dayDensity(events)
  const now = hmToMin(hm) ?? 12 * 60
  const next = (events || []).find(e => !e.allDay && (hmToMin(e.start) ?? 0) > now)
  const soon = next && (hmToMin(next.start) - now) <= 90
  const longGap = (gaps || []).some(g => {
    const s = hmToMin(g.start), e = hmToMin(g.end)
    return s != null && now >= s && now < e
  })
  const expression = heroExpression({ events, gaps, hm })

  let id = 'calm'
  let line = liveHeroLine({ events, gaps, hm })
  if (hours >= 6 || count >= 5) id = 'busy'
  else if (soon) id = 'expect'
  else if (count <= 1 || (longGap && hours < 3)) id = 'idle'
  else if (now >= 20 * 60) id = 'rest'

  if (festival?.line && id !== 'busy') line = `${festival.line} ${line}`
  if (weather?.raining) line += ' 外面在下雨，我撐傘。'
  else if (weather?.sunny) line += ' 新竹今天有太陽。'

  return { id, line, nextTitle: next?.title || null, expression, expressionLabel: EXPRESSION_LABEL[expression] }
}

export function liveHeroLine({ events = [], gaps = [], hm = '12:00' } = {}) {
  const list = (events || []).filter(e => !e.allDay)
  const now = hmToMin(hm) ?? 12 * 60
  const current = list.find(e => {
    const s = hmToMin(e.start)
    const en = hmToMin(e.end) ?? (s == null ? null : s + 60)
    return s != null && now >= s && now < en
  })
  const next = list.find(e => (hmToMin(e.start) ?? 0) > now)
  const eveningGap = (gaps || []).find(g => (hmToMin(g.start) ?? 0) >= 17 * 60)
  if (!list.length) return '今天還沒有行程。空檔可以慢慢排，不急。'
  if (current) return `現在是「${current.title}」。結束後再決定下一步就好。`
  if (next) return `今天有 ${list.length} 件事。下一場是 ${next.start} 的「${next.title}」。`
  if (eveningGap) return `今天 ${list.length} 件事都過了。晚上 ${eveningGap.start} 之後有空檔，可以逛逛。`
  return `今天有 ${list.length} 件事。現在可以回家休息。`
}

export function commandReply(parsed, weather) {
  if (!parsed) return '我在。你可以說想去哪，或把事情放進許願清單。'
  if (parsed.type === 'wish') return `好，我先把「${parsed.title}」放進許願清單。`
  if (parsed.landmark === 'cafe') return weather?.raining ? '下雨也沒關係，我撐傘去英語咖啡廳。' : '走，去英語咖啡廳。'
  if (parsed.landmark === 'home') return parsed.hours ? `好，在家放空 ${parsed.hours} 小時。` : '回家待一會兒。'
  if (parsed.landmark === 'gym') return '去活動一下身體。不想去也可以，沒有壓力。'
  if (parsed.landmark === 'care' || parsed.landmark === 'bistro') return '去照顧一下飲食與保養。'
  if (parsed.landmark === 'lab') return '前往科技園。'
  if (parsed.landmark === 'finance' || parsed.landmark === 'plaza') return '去金融塔看看。'
  if (parsed.landmark === 'biz') return '去商業中心看看。'
  if (parsed.landmark === 'park') return '去湖畔公園走走。'
  if (parsed.landmark === 'dojo') return '去修練館一小段。'
  if (parsed.landmark === 'hall') return '回市政廳看看今天。'
  return `好，我去「${parsed.title}」。`
}
