// 主角情緒：依行程密度與時段給自主反應。零懲罰，只用正向句子。
import { hmToMin } from './time.mjs'

export function dayDensity(events) {
  const list = Array.isArray(events) ? events : []
  const busyMin = list.reduce((n, e) => n + (Number(e.durationMin) || 60), 0)
  return { count: list.length, busyMin, hours: busyMin / 60 }
}

export function heroMood({ events = [], gaps = [], hm = '12:00', festival = null, weather = null } = {}) {
  const { count, hours } = dayDensity(events)
  const now = hmToMin(hm) ?? 12 * 60
  const next = (events || []).find(e => (hmToMin(e.start) ?? 0) > now)
  const soon = next && (hmToMin(next.start) - now) <= 90
  const longGap = (gaps || []).some(g => {
    const s = hmToMin(g.start), e = hmToMin(g.end)
    return s != null && now >= s && now < e
  })

  let id = 'calm'
  let line = '今天步調還可以。想做什麼，跟我說一聲就好。'
  if (hours >= 6 || count >= 5) {
    id = 'busy'
    line = '今天有點滿。我想留一段空白，等等再出發也來得及。'
  } else if (soon) {
    id = 'expect'
    line = `再一下子就是「${next.title}」。我先準備過去。`
  } else if (count <= 1 || (longGap && hours < 3)) {
    id = 'idle'
    line = '現在有點閒。要不要去喝杯手沖，或在家放空一下？'
  } else if (now >= 20 * 60) {
    id = 'rest'
    line = '晚上了。今天走得夠了，回家充電就好。'
  }

  if (festival?.line && id !== 'busy') line = `${festival.line} ${line}`
  if (weather?.raining) line += ' 外面在下雨，我撐傘。'
  else if (weather?.sunny) line += ' 新竹今天有太陽。'

  return { id, line, nextTitle: next?.title || null }
}

export function commandReply(parsed, weather) {
  if (!parsed) return '我在。你可以說想去哪，或把事情放進許願清單。'
  if (parsed.type === 'wish') return `好，我先把「${parsed.title}」放進許願清單。`
  if (parsed.landmark === 'cafe') return weather?.raining ? '下雨也沒關係，我撐傘去喝手沖。' : '走，去喝手沖咖啡。'
  if (parsed.landmark === 'home') return parsed.hours ? `好，在家放空 ${parsed.hours} 小時。` : '回家待一會兒。'
  if (parsed.landmark === 'gym') return '去活動一下身體。不想去也可以，沒有壓力。'
  if (parsed.landmark === 'bistro') return '去吃一頓剛好的餐。'
  if (parsed.landmark === 'lab') return '前往工研院。'
  if (parsed.landmark === 'plaza') return '去金融廣場看看。'
  return `好，我去「${parsed.title}」。`
}
