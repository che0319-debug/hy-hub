// 輕量迷你對話流：便條紙＋快速排程，不呼叫 LLM。
import { personById } from './cast.mjs'
import { landmarkById } from './landmarks.mjs'
import { rosterById } from '../botRoster.js'
import { chatHref } from '../life-island/islandActivity.mjs'

export const MINI_CHAT_CHIPS = [
  { id: 'note', label: '記一句感想' },
  { id: 'wish', label: '加入許願' },
  { id: 'blank', label: '今晚留空' },
]

export function grokChatLink(botId) {
  const cityId = botId === '950157' ? 'p950157' : botId
  const person = rosterById(cityId) || rosterById(botId)
  const raw = chatHref(person) || (person?.board || '/line/hy')
  const href = raw.startsWith('http') ? raw : `#${raw}`
  const name = person?.name || personById(cityId)?.name || 'HY'
  return { href, name, label: `在 Grok Bot 開啟與 ${name} 的完整對話 ↗` }
}

export function isCacheQuestion(text) {
  return /今天缺什麼|缺什麼|推薦去哪|推薦去哪裡|去哪/.test(String(text || ''))
}

export function cacheShortAnswer({
  question, gaps = [], recs = [], rhythmGaps = [],
} = {}) {
  const q = String(question || '')
  if (/推薦去哪|去哪/.test(q)) {
    const rec = recs[0]
    if (rec?.title) {
      const place = landmarkById(rec.landmark).short
      return `可以去${place}，先排「${rec.title}」。`
    }
    if (gaps[0]) return `下一段空檔在 ${gaps[0].start}，可以先留白或散步。`
    return '今天行程還算滿，先維持現況就好。'
  }
  const miss = (rhythmGaps || [])[0]
  if (miss?.text) return `${miss.text}。想補的話可以先加入許願。`
  if (gaps[0]) return `今天還有 ${gaps[0].start} 起的空檔，可以補一段想做的事。`
  return '今天各面向都有排到，維持就好。'
}

export function buildMiniChatBubbles({
  speaker = 'hy',
  lifeLogs = [],
  briefLines = [],
  briefSource = 'rule',
  localNotes = [],
  answers = [],
  limit = 5,
} = {}) {
  const rows = []
  for (const log of lifeLogs) {
    const botName = log.apiBot === 'user' ? 'HY' : (personById(log.bot)?.name || log.bot)
    rows.push({
      id: `log-${log.id}`,
      botId: log.apiBot === 'user' ? 'hy' : log.bot,
      name: botName,
      text: log.note ? `${log.title}。${log.note}` : log.title,
      at: `${log.date} ${log.time || ''}`.trim(),
      kind: 'life-log',
    })
  }
  for (const [i, line] of (briefLines || []).entries()) {
    rows.push({
      id: `brief-${i}`,
      botId: 'hy',
      name: 'HY',
      text: line,
      at: '',
      kind: briefSource === 'live' ? 'brief' : 'rule',
    })
  }
  for (const note of localNotes) rows.push(note)
  for (const ans of answers) rows.push(ans)

  const filtered = speaker && speaker !== 'hy'
    ? rows.filter(row => row.botId === speaker || row.botId === 'hy' || row.kind === 'answer')
    : rows
  const picked = filtered.slice(-Math.max(3, Math.min(5, limit)))
  if (picked.length >= 3) return picked
  return picked
}

export function chipNeedsText(chipId) {
  return chipId === 'note' || chipId === 'wish'
}

export function confirmLabel(chipId) {
  if (chipId === 'note') return '確認寫入日記'
  if (chipId === 'wish') return '確認加入許願'
  if (chipId === 'blank') return '確認今晚留空'
  return '確認'
}
