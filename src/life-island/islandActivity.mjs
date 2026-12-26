// HY Life 島與 K 組 3D 共用的活動流轉換。純函式，不打 API、不碰畫面。
// 後端 bots 的 key 用 Office 慣用代號：950157、family；島上名冊是 p950157、xiaoyin。

export const ACTIVITY_ID = {
  hy: 'hy', p950157: '950157', xiaoyin: 'family', sam: 'sam',
  atlas: 'atlas', wade: 'wade', nana: 'nana', emma: 'emma',
  jianxin: 'jianxin', ale: 'ale', cw: 'cw', tiffany: 'tiffany',
  frank: 'frank', terry: 'terry', vita: 'vita', buffett: 'buffett',
  claude: 'claude', gpt: 'gpt', grokbuild: 'grokbuild',
}

export const RECENCY_INFO = {
  active: { label: '24小時內活躍', tone: 'done' },
  recent: { label: '近3天有動態', tone: 'ai' },
  idle: { label: '閒置', tone: 'wait' },
}

export const SOURCE_LABEL = {
  office: 'Bot Office',
  brain: '第二大腦',
  memory: '記憶',
  weekly: '週報',
  life_goals: '七維',
  feed: '開聊',
}

export const IDLE_TEXT = '目前沒有新動態'
export const BUBBLE_LIMIT = 3
export const BUBBLE_MAX = 22

const RECENCY_OK = new Set(['active', 'recent', 'idle'])

export function activityIdOf(rosterId) {
  return ACTIVITY_ID[rosterId] || rosterId
}

export function recencyTone(recency) {
  return RECENCY_INFO[recency]?.tone || 'wait'
}

export function recencyLabel(recency) {
  return RECENCY_INFO[recency]?.label || RECENCY_INFO.idle.label
}

export function sourceLabel(source) {
  const key = String(source || '').trim()
  return SOURCE_LABEL[key] || key || '動態'
}

export function clipBubble(text, n = BUBBLE_MAX) {
  const t = String(text || '').trim().replace(/\s+/g, ' ')
  if (!t) return ''
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}

function cleanRecent(list) {
  if (!Array.isArray(list)) return []
  return list.slice(0, 3).map(row => {
    if (!row || typeof row !== 'object') return null
    const text = String(row.text || '').trim()
    if (!text) return null
    return {
      at: typeof row.at === 'string' ? row.at : null,
      text,
      source: typeof row.source === 'string' ? row.source : null,
    }
  }).filter(Boolean)
}

function cleanBot(row, fallbackId) {
  if (!row || typeof row !== 'object') return null
  const recency = RECENCY_OK.has(row.recency) ? row.recency : 'idle'
  const text = String(row.text || '').trim() || IDLE_TEXT
  return {
    id: typeof row.id === 'string' && row.id ? row.id : fallbackId,
    name: typeof row.name === 'string' ? row.name : '',
    last_at: typeof row.last_at === 'string' ? row.last_at : null,
    text,
    source: typeof row.source === 'string' ? row.source : null,
    recency,
    active: recency === 'active',
    recent: cleanRecent(row.recent),
  }
}

export function normalizeActivity(payload) {
  if (!payload || typeof payload !== 'object' || !payload.bots || typeof payload.bots !== 'object') return null
  const bots = {}
  for (const [id, row] of Object.entries(payload.bots)) {
    const clean = cleanBot(row, id)
    if (clean) bots[id] = clean
  }
  if (!Object.keys(bots).length) return null
  return {
    updated_at: typeof payload.updated_at === 'string' ? payload.updated_at : null,
    bots,
    recent_feed: Array.isArray(payload.recent_feed) ? payload.recent_feed : [],
    brain_summary: payload.brain_summary && typeof payload.brain_summary === 'object' ? payload.brain_summary : null,
  }
}

export function botActivity(activity, rosterId) {
  if (!activity?.bots) return null
  return activity.bots[activityIdOf(rosterId)] || null
}

export function bubbleText(act) {
  if (!act || act.recency === 'idle') return ''
  const text = String(act.text || act.activityText || '').trim()
  if (!text || text === IDLE_TEXT) return ''
  return clipBubble(text)
}

// 同時最多 limit 顆，從有近期動態的人裡輪播。
export function pickBubbleIds(entries, { limit = BUBBLE_LIMIT, offset = 0 } = {}) {
  const ids = (Array.isArray(entries) ? entries : [])
    .filter(row => row && row.id && bubbleText(row))
    .map(row => row.id)
  if (!ids.length) return []
  const n = Math.min(limit, ids.length)
  const start = ((offset % ids.length) + ids.length) % ids.length
  const out = []
  for (let i = 0; i < n; i++) out.push(ids[(start + i) % ids.length])
  return out
}

export function mergeLiveWithActivity(live, act) {
  const base = live && typeof live === 'object' ? live : { status: 'wait', doing: null }
  if (!act) return base
  const office = base.status || 'wait'
  const status = office === 'you' || office === 'bad' ? office : recencyTone(act.recency)
  const doing = bubbleText(act) || (act.recency === 'idle' ? (base.doing || IDLE_TEXT) : (base.doing || act.text))
  return {
    ...base,
    status,
    doing,
    recency: act.recency,
    recencyLabel: recencyLabel(act.recency),
    activityText: act.text,
    recent: act.recent,
    lastAt: act.last_at,
    source: act.source,
  }
}

export function chatHref(person) {
  if (!person) return null
  if (person.grokBotId) return `https://grok.com/bot/${person.grokBotId}`
  if (person.board) return person.board
  if (person.persona) return `/agent/${person.persona}`
  return null
}

export function applyKActivity(view, activity) {
  const list = Array.isArray(view) ? view : []
  if (!activity?.bots) return list
  return list.map(person => {
    const act = activity.bots[person.key]
    if (!act) return person
    const officeYou = person.status === 'you'
    const status = officeYou ? 'you' : recencyTone(act.recency)
    const bubble = bubbleText(act)
    return {
      ...person,
      status,
      recency: act.recency,
      recencyLabel: recencyLabel(act.recency),
      bubble,
      recent: act.recent,
      activityText: act.text,
      statusLabel: officeYou ? person.statusLabel : recencyLabel(act.recency),
      detail: officeYou ? person.detail : (bubble || act.text || person.detail),
    }
  })
}

export function executorSummary(activity) {
  if (!activity?.bots) return []
  return ['claude', 'gpt', 'grokbuild'].map(id => {
    const act = activity.bots[id]
    return {
      id,
      name: act?.name || ({ claude: 'Claude', gpt: 'GPT', grokbuild: 'Grok Build' }[id]),
      recency: act?.recency || 'idle',
      recencyLabel: recencyLabel(act?.recency || 'idle'),
      text: act?.text || IDLE_TEXT,
    }
  })
}
