// 小人資料的轉換層：純函式，不碰網路也不碰畫面。
// 來源：Bot Office（專案與決策，由 Atlas 寫入）、首頁待辦、memory-health。
// 「我的小幫手」分頁與 3D 世界都讀這裡整理好的格式；後端欄位改了只要改這裡。
import { HELPERS, ROSTER } from '../botRoster.js'
import { freshness } from '../lib/memoryFreshness.js'
import { shownStage } from '../lib/officeFlow.mjs'
import { hasOverdue, normalizeMilestones } from './projectBuilding.mjs'

const clip = (text, n) => { const t = String(text || '').trim().replace(/\s+/g, ' '); return t.length > n ? t.slice(0, n - 1) + '…' : t }
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const normDue = due => (due ? String(due).replace(/\//g, '-') : '')

// ---- 小幫手：Bot Office ----
// 狀態與 Bot Office 一致：有待你決定的 → 待你確認（橘）；專案執行中／待審 → AI 執行中（藍）；其他 → 等待（灰）。
// 專案歸屬看 owner_bot。核心四位各自一組，組員緊接在自己的核心後面。
// 選核心只對到該核心的卡，不含組員；要看成員就選該成員。沒有歸屬的專案另外回報 unowned。
// Atlas 沒有 Office 身分，不進這份名單。
export const OWNER_BOT_GROUPS = [
  { lead: 'sam', members: ['nana'] },
  { lead: 'family', members: ['fitness'] },
  { lead: '950157', members: ['cw', 'tiffany', 'frank', 'terry'] },
  { lead: 'hy', members: ['english'] },
]
export const OWNER_BOT_ORDER = OWNER_BOT_GROUPS.flatMap(group => [group.lead, ...group.members])

function ownerLabel(agent) {
  return ROSTER.find(person => person.agent === agent)?.name || agent
}

export function ownerBotChoices() {
  return OWNER_BOT_ORDER.map(agent => ({ value: agent, label: ownerLabel(agent) }))
}

export function ownerBotGroups() {
  return OWNER_BOT_GROUPS.map(group => ({
    lead: { value: group.lead, label: ownerLabel(group.lead) },
    members: group.members.map(agent => ({ value: agent, label: ownerLabel(agent) })),
  }))
}

export function matchesOwnerFilter(ownerBot, selected) {
  return selected === 'all' || ownerBot === selected
}

export function canonicalOwnerBot(value) {
  return OWNER_BOT_ORDER.includes(value) ? value : ''
}

export function unownedProjects(projects = []) {
  const list = Array.isArray(projects) ? projects : []
  return list.filter(p => p && typeof p === 'object' && !OWNER_BOT_ORDER.includes(p.ownerBot)).map(p => ({
    id: typeof p.id === 'string' ? p.id : '',
    title: typeof p.title === 'string' && p.title ? p.title : '未命名專案',
    stage: typeof p.stage === 'string' ? p.stage : '',
    stageLabel: typeof p.stageLabel === 'string' ? p.stageLabel : '',
    ownerBot: canonicalOwnerBot(p.ownerBot),
    revision: Number.isInteger(p.revision) && p.revision >= 0 ? p.revision : 0,
  }))
}

export function deriveOffice(office) {
  const byAgent = {}
  if (!office) return { byAgent, pending: null, unowned: 0 }
  const projects = office.projects || [], decisions = office.decisions || []
  for (const agent of OWNER_BOT_ORDER) {
    const mine = projects.filter(p => p.ownerBot === agent)
    const ids = new Set(mine.map(p => p.id))
    const n = stage => mine.filter(p => shownStage(p) === stage).length
    // 只有 5 種階段；顯示狀態已在 mapOffice 換算過。waiting＝規劃中。
    const counts = { total: mine.length, running: n('running'), review: n('review'), hyDecision: n('hy_decision'), waiting: n('assigned'), done: n('done') }
    const asks = decisions.filter(d => ids.has(d.projectId)).length
    const active = counts.running + counts.review
    const first = mine.find(p => shownStage(p) === 'running') || mine.find(p => shownStage(p) === 'review')
    byAgent[agent] = {
      status: asks > 0 || counts.hyDecision > 0 ? 'you' : active > 0 ? 'ai' : 'wait',
      asks, counts,
      doing: active ? `${[counts.running && `執行中 ${counts.running}`, counts.review && `待審 ${counts.review}`].filter(Boolean).join('・')}${first ? `：${clip(first.title, 24)}` : ''}`
        : counts.waiting ? `規劃中 ${counts.waiting}`
        : counts.total ? '目前沒有執行中的專案' : '名下還沒有專案',
    }
  }
  return { byAgent, pending: num(office.totals?.needsYou ?? office.totals?.pending), unowned: unownedProjects(projects).length }
}

// ---- 小幫手：待辦（逾期／今日） ----
export function deriveTodos(list, today) {
  const out = {}
  if (!Array.isArray(list)) return out
  for (const h of HELPERS) {
    const mine = list.filter(m => m._source === h.source)
    out[h.agent] = { overdue: mine.filter(m => normDue(m.due) && normDue(m.due) < today).length, today: mine.filter(m => normDue(m.due) === today).length }
  }
  return out
}

// ---- 執行者：後端 runner → 3D 小人 id ----
// GPT Chat 與 GPT Work 合為一位（GPT 小人含工作）；Grok 先接到 Grok Build；Atlas 還沒接。
export const RUNNER_FIG = { 'gpt-chat': 'gpt', 'chatgpt-work': 'gpt', 'claude-worker': 'claude', 'claude-review': 'claude', grok: 'grokbuild', 'grok-review': 'grokbuild' }
// K 組四人（第二批）與小幫手同一份 Office 狀態；Wade／Nana／Emma 仍是靜態介紹。
export const K_TEAM_IDS = ROSTER.filter(r => r.group === 'kteam').map(r => r.id)
export const LIVE_FIGS = new Set([...HELPERS.map(h => h.id), 'atlas', ...K_TEAM_IDS, ...Object.values(RUNNER_FIG)])

// 工作中＝有工作包執行中；其他＝等待。沒有資料就回空物件，不編造。
export function deriveRunners(activity) {
  if (!activity || typeof activity.runners !== 'object' || !activity.runners) return {}
  const out = {}
  for (const fig of new Set(Object.values(RUNNER_FIG))) out[fig] = { running: 0, ready: 0, inferred: 0, current: '' }
  for (const [runner, v] of Object.entries(activity.runners)) {
    const fig = RUNNER_FIG[runner]
    if (!fig) continue
    const o = out[fig]
    o.running += num(v?.running); o.ready += num(v?.ready); o.inferred += num(v?.inferred)
    if (!o.current && v?.current) o.current = clip(v.current, 40)
  }
  const res = {}
  for (const [fig, o] of Object.entries(out)) {
    const counts = [o.running && `${o.running} 件執行中`, o.ready && `${o.ready} 件排隊`].filter(Boolean).join('、')
    res[fig] = {
      status: o.running > 0 ? 'ai' : 'wait',
      doing: o.current ? `${o.current}${counts ? `（${counts}）` : ''}` : counts || '目前沒有工作',
      inferred: o.inferred > 0,
    }
  }
  return res
}

// Only Office projects contribute here. A project with multiple late
// milestones counts once. Unavailable data must remain distinguishable from zero.
export function overdueProjects(projects, today) {
  if (!Array.isArray(projects) || !today) return null
  const cancelled = value => ['cancelled', 'canceled', '已取消'].includes(String(value || '').toLowerCase())
  return projects.filter(project => {
    if (!project || project.finished || shownStage(project) === 'done' || cancelled(project.stage)) return false
    return hasOverdue(normalizeMilestones(project).filter(m => !cancelled(m.step) && !cancelled(m.status)), today)
  })
}

// ---- 狀態列 ----
//   待你確認：Bot Office 待你決定的題數（與 Bot Office 頁「待你決定」同一個數字）
//   系統：與 Atlas 同一份未通過檢查（deriveAtlas 的 attention）。0 代表正常；還沒載入完成時是 null。
//   讀取失敗已經在那些檢查裡，這裡不再另加 failedCount。
// 頭上提醒標：有問題（紅 !）或 Bot Office 待你確認（橘 !）。
// 個人待辦（今日／逾期，來自 personal-progress）是藍色，不跟 Bot Office 的橘／紅混在一起。
// 只有個人待辦時，小人顯示藍點；橘或紅同時存在時，驚嘆號旁再加一顆小藍點。
const ATTENTION_RANK = { bad: 3, you: 2, todo: 1 }

function attentionLevel(items) {
  let level = null
  for (const item of items) {
    if ((ATTENTION_RANK[item.level] || 0) > (ATTENTION_RANK[level] || 0)) level = item.level
  }
  return level
}

export function deriveAttention(bot, now = Date.now()) {
  if (!bot) return { level: null, reasons: [], items: [] }
  if (bot.attention) return { level: bot.attention.some(i => i.level === 'bad') ? 'bad' : bot.attention.length ? 'you' : null, reasons: bot.attention.map(i => i.text), items: bot.attention }
  const items = []   // { level, text, go }：go = 'office' | 'board' | 'memory'，由畫面決定連到哪
  const o = bot.office, t = bot.todos
  if (t?.overdue > 0) items.push({ level: 'todo', text: `逾期待辦 ${t.overdue} 件`, go: 'board' })
  const lt = bot.memory?.memory_last ? freshness(bot.memory.memory_last, now) : null
  if (lt?.level === 'stale') items.push({ level: 'bad', text: `長期記憶 ${lt.days} 天沒更新`, go: 'memory' })
  if (bot.status === 'bad') items.push({ level: 'bad', text: '執行異常', go: 'office' })
  if (bot.status === 'you' || o?.asks > 0 || o?.hyDecision > 0) { const n = o?.asks || o?.hyDecision; items.push({ level: 'you', text: n ? `待你確認 ${n} 件` : '待你確認', go: 'office' }) }
  if (t?.today > 0) items.push({ level: 'todo', text: `今日待辦 ${t.today} 件`, go: 'board' })
  return { level: attentionLevel(items), reasons: items.map(i => i.text), items }
}

// 小人頭上的標記。alert 寫進 data-alert；todoDot 為真時，橘／紅驚嘆號旁邊加一顆小藍點。
export function todoMarker(attention) {
  const items = Array.isArray(attention?.items) ? attention.items : []
  const personal = items.some(item => item && item.level === 'todo')
  const level = attention?.level || null
  if (level === 'bad' || level === 'you') return { alert: level, todoDot: personal }
  if (personal || level === 'todo') return { alert: 'todo', todoDot: false }
  return { alert: null, todoDot: false }
}

// attention：已經算好的 Atlas 未通過檢查。沒傳時用同一組輸入呼叫 deriveAtlas，避免和畫面各算一次又不一樣。
export function deriveSummary({ pending, loaded = false, attention, office, officeEmpty = false, failed = {}, todoFailed = false, unowned = 0 } = {}, now = Date.now()) {
  const needsYou = Number.isFinite(pending) ? pending : null
  if (!loaded) return { needsYou, systemIssues: null, systemReasons: [] }
  const items = Array.isArray(attention)
    ? attention
    : deriveAtlas({ office, officeEmpty, failed, todoFailed, unowned, loaded: true }, now).attention
  const systemReasons = items.map(item => item && item.text).filter(Boolean)
  return { needsYou, systemIssues: items.length, systemReasons }
}


// Atlas＝營運長（COO）：維運 HY Life OS。不做專案工作，只看「系統有沒有問題」。
// 只用前端讀得到的資料判斷；沒有問題就是待命（灰），有問題就是紅（會停在原地並出現「!」）。
export const ATLAS_STALE_HOURS = 24

export function officeTime(value) {
  const date = value && new Date(value)
  return date && Number.isFinite(date.getTime()) ? date.toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }) : '尚無紀錄'
}

export function deriveAtlas({ office, officeEmpty, failed = {}, todoFailed = false, unowned = 0, loaded = true }, now = Date.now()) {
  const checks = []
  const check = (label, ok, detail, go, handle) => checks.push({ label, ok, detail, go, ...(handle ? { handle } : {}) })
  if (!loaded) return { status: 'wait', doing: '正在檢查系統…', attention: [], checks: [], updatedAt: null }
  const ageH = (now - Date.parse(office?.updatedAt)) / 3600e3
  const service = failed.office ? '讀取失敗' : office?.stale ? '僅有快取，無法確認最新狀態'
    : officeEmpty ? '尚無 Office 資料' : '讀取正常'
  check('Bot Office 讀取', !failed.office && !office?.stale, service, 'office')
  const reminder = officeEmpty ? '尚無 Office 資料' : !Number.isFinite(ageH) ? '尚無資料更新時間'
    : ageH >= ATLAS_STALE_HOURS ? `Office 已 ${Math.floor(ageH)} 小時無更新` : null
  checks.push({ label: 'Office 資料更新', ok: true, reminder: !!reminder,
    detail: reminder || officeTime(office.updatedAt), go: 'office' })
  check('專案歸屬', !(unowned > 0), unowned > 0 ? `${unowned} 個專案沒有指定 owner_bot` : '全部有歸屬', 'office', 'assign-owner')
  check('記憶健康資料', !failed.memory, failed.memory ? '讀取失敗' : '正常')
  check('待辦資料', !todoFailed, todoFailed ? '讀取失敗' : '正常')
  const attention = checks.filter(c => !c.ok).map(c => ({ level: 'bad', text: `${c.label}：${c.detail}`, go: c.go, ...(c.handle ? { handle: c.handle } : {}) }))
  return {
    status: attention.length ? 'bad' : 'wait',
    doing: attention.length ? `${attention.length} 項系統問題待處理` : '系統運作正常，持續巡檢',
    attention, checks, service, reminder, lastCheckedAt: office?.lastCheckedAt || null,
    updatedAt: office?.updatedAt || null,
  }
}
