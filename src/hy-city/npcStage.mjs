// 當日 NPC 舞台：正規化後端資料，404 時用預設 2–4 位角色降級。
import { cityBotId } from './locations.mjs'
import { landmarkOfLocation } from './locations.mjs'
import { personById } from './cast.mjs'
import { landmarkById } from './landmarks.mjs'

export const NPC_MOODS = ['happy', 'focused', 'teasing', 'sleepy', 'proud']
export const NPC_MOOD_LABEL = {
  happy: '開心',
  focused: '專注',
  teasing: '俏皮',
  sleepy: '想睡',
  proud: '得意',
}
export const NPC_MOOD_SHORT = {
  happy: '開',
  focused: '專',
  teasing: '俏',
  sleepy: '睏',
  proud: '傲',
}

const WEEKDAY_CAST = [
  ['jianxin', 'vita'],
  ['p950157', 'wade'],
  ['sam', 'ale'],
  ['xiaoyin', 'wade'],
  ['p950157', 'jianxin'],
  ['vita', 'ale'],
  ['xiaoyin', 'jianxin'],
]

const FALLBACK_PROFILES = {
  jianxin: {
    mood: 'proud',
    bubble: '今日心法',
    dialogue: '湖邊風剛好。把一件小事做完，心就會亮一點。',
    quick_replies: [{ id: 'jx-quote', label: '收心法', reply: '劍心把今日心法輕輕放到你手心。' }],
    deep_chat_hint: '想聽完整心法，可以去私訊劍心。',
    feature_card: {
      card_type: 'daily_quote',
      title: '劍心每日圖卡',
      quote: '先完成一件小事，再談遠方。',
      image_url: null,
    },
  },
  wade: {
    mood: 'happy',
    bubble: '動一下',
    dialogue: '身體記得你來過。今天不用完美，有到場就算贏。',
    quick_replies: [{ id: 'wade-go', label: '去練', reply: 'Wade 比了個讚：熱身先，其他交給節奏。' }],
    deep_chat_hint: '想調整課表，可以去私訊 Wade。',
  },
  xiaoyin: {
    mood: 'happy',
    bubble: '回家吧',
    dialogue: '家裡的燈還留著。忙完記得回來坐一下，我在。',
    quick_replies: [{ id: 'xy-home', label: '報平安', reply: '小因笑了：收到，晚上見。' }],
    deep_chat_hint: '想聊家裡的事，可以去私訊小因。',
  },
  vita: {
    mood: 'teasing',
    bubble: '先喝水',
    dialogue: '皮膚和心情都喜歡被好好對待。今天也留十分鐘給自己。',
    quick_replies: [{ id: 'vita-care', label: '去做保養', reply: 'Vita 眨眼：慢慢來，你值得。' }],
    deep_chat_hint: '想看保養節奏，可以去私訊 Vita。',
  },
  p950157: {
    mood: 'focused',
    bubble: '本業中',
    dialogue: '園區的燈還亮著。把眼前這件做完，晚上就輕了。',
    quick_replies: [{ id: 'job-focus', label: '收到', reply: '950157 點頭：專注這一檔就好。' }],
    deep_chat_hint: '想對齊本業進度，可以去私訊 950157。',
  },
  sam: {
    mood: 'focused',
    bubble: '副業檔',
    dialogue: '副業不是加班，是把喜歡的事做成作品。今天推一小步就好。',
    quick_replies: [{ id: 'sam-step', label: '推一步', reply: 'Sam 比了 OK：小步也算前進。' }],
    deep_chat_hint: '想談副業下一步，可以去私訊 Sam。',
  },
  ale: {
    mood: 'teasing',
    bubble: '來坐坐',
    dialogue: '城市這麼大，也要留一張桌子給好玩的事。',
    quick_replies: [{ id: 'ale-fun', label: '找樂子', reply: '阿樂眨眼：走，去發現今天的小確幸。' }],
    deep_chat_hint: '想找點生活樂趣，可以去私訊阿樂。',
  },
}

export function npcMoodOf(mood) {
  return NPC_MOODS.includes(mood) ? mood : 'happy'
}

export function cityNpcId(botId) {
  const id = cityBotId(botId)
  return id === 'hy' ? '' : id
}

export function npcLandmarkId(landmark) {
  if (!landmark) return 'hall'
  const fromLocation = landmarkOfLocation(landmark)
  if (fromLocation && fromLocation !== 'hall') return fromLocation
  return landmarkById(landmark).id
}

function normalizeReply(raw, index) {
  if (!raw) return null
  const label = String(raw.label || '').trim()
  const reply = String(raw.reply || '').trim()
  if (!label || !reply) return null
  return { id: String(raw.id || `q${index}`), label, reply }
}

function normalizeFeatureCard(raw) {
  if (!raw || typeof raw !== 'object') return null
  const title = String(raw.title || '').trim()
  const quote = String(raw.quote || '').trim()
  if (!title && !quote) return null
  return {
    card_type: raw.card_type || 'daily_quote',
    title: title || '今日圖卡',
    quote,
    image_url: raw.image_url || null,
  }
}

export function normalizeNpc(raw, date = '') {
  if (!raw || typeof raw !== 'object') return null
  const botId = cityNpcId(raw.bot_id || raw.id)
  if (!botId) return null
  const person = personById(botId)
  const replies = (Array.isArray(raw.quick_replies) ? raw.quick_replies : [])
    .map(normalizeReply)
    .filter(Boolean)
    .slice(0, 2)
  return {
    bot_id: botId,
    name: String(raw.name || person?.name || botId),
    landmark: npcLandmarkId(raw.landmark || person?.home),
    mood: npcMoodOf(raw.mood),
    bubble: String(raw.bubble || '').trim().slice(0, 8) || '在這裡',
    dialogue: String(raw.dialogue || '').trim() || `${person?.name || botId} 在這裡等你。`,
    quick_replies: replies.length ? replies : [{ id: `${botId}-hi`, label: '嗨', reply: `${person?.name || botId} 揮了揮手。` }],
    deep_chat_hint: String(raw.deep_chat_hint || `想深聊可以去私訊${person?.name || botId}。`),
    feature_card: normalizeFeatureCard(raw.feature_card),
    date: raw.date || date,
  }
}

export function fallbackNpcStage(date = '') {
  const weekday = (() => {
    const d = new Date(`${date || '2026-12-27'}T12:00:00+08:00`)
    return Number.isNaN(d.getTime()) ? 0 : d.getDay()
  })()
  const ids = WEEKDAY_CAST[weekday] || WEEKDAY_CAST[0]
  const npcs = ids.map(id => {
    const profile = FALLBACK_PROFILES[id]
    const person = personById(id)
    return normalizeNpc({
      bot_id: id,
      name: person?.name,
      landmark: person?.home,
      ...profile,
    }, date)
  }).filter(Boolean)
  return { date, source: 'fallback', npcs, missing: true }
}

export function normalizeNpcStage(payload, date = '') {
  if (!payload || payload.missing) return fallbackNpcStage(date || payload?.date || '')
  const npcs = (Array.isArray(payload.npcs) ? payload.npcs : [])
    .map(item => normalizeNpc(item, payload.date || date))
    .filter(Boolean)
  const uniq = []
  for (const npc of npcs) {
    if (!uniq.some(row => row.bot_id === npc.bot_id)) uniq.push(npc)
  }
  if (uniq.length < 2) return fallbackNpcStage(payload.date || date)
  return {
    date: payload.date || date,
    source: payload.source || 'live',
    npcs: uniq.slice(0, 4),
    missing: false,
  }
}

export function deepChatPath(botId) {
  const id = cityNpcId(botId) || botId
  if (id === 'xiaoyin') return '/line/family'
  if (id === 'p950157') return '/line/950157'
  if (id === 'sam') return '/line/sam'
  if (id === 'hy') return '/line/hy'
  return ''
}
