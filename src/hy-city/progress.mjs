// 本週生活進度：只加分、不倒扣。依真實行程與草稿分布計算。
import { LANDMARKS } from './landmarks.mjs'

function clamp(n) {
  return Math.max(18, Math.min(100, Math.round(n)))
}

export function weekLifeBars(events = [], drafts = []) {
  const rows = [...(events || []), ...(drafts || []).filter(d => d.status === 'draft' || d.status === 'done')]
  const count = id => rows.filter(e => e.landmark === id).length
  const food = clamp(28 + count('care') * 16 + count('home') * 6)
  const stamina = clamp(26 + count('gym') * 22 + count('park') * 8)
  const mood = clamp(30 + count('park') * 14 + count('cafe') * 12 + count('home') * 8)
  const focus = clamp(28 + count('lab') * 14 + count('dojo') * 12 + count('finance') * 8 + count('biz') * 8)
  return [
    { id: 'food', label: '飲食', value: food, tone: 'peach' },
    { id: 'stamina', label: '體力', value: stamina, tone: 'mint' },
    { id: 'mood', label: '心情', value: mood, tone: 'gold' },
    { id: 'focus', label: '專注', value: focus, tone: 'sky' },
  ]
}

export function weekDomainSpread(events = []) {
  const total = Math.max(1, (events || []).length)
  return LANDMARKS.map(lm => {
    const n = (events || []).filter(e => e.landmark === lm.id).length
    return { id: lm.id, label: lm.short, count: n, pct: Math.round(n / total * 100) }
  }).filter(row => row.count > 0)
}

export { countLifeDomains, LIFE_DOMAINS } from './filters.mjs'

export function weekHighlight({ events = [], wishes = [], drafts = [] } = {}) {
  const done = (drafts || []).filter(d => d.status === 'done').length
  const pending = (wishes || []).length
  const places = [...new Set((events || []).map(e => e.landmark))]
  const title = places.length
    ? `這週走過 ${places.length} 個地方，節奏可以慢慢排。`
    : '這週行程還很鬆，空白可以拿來補一個小願望。'
  return { title, done, pending, places: places.length }
}
