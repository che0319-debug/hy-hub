// Contract v0: Drive 專案卡.md / 工作卡.md, 2026-10-24; HY's Office/Brain separation applies.
// All external field mapping lives here. Unknown fields are tolerated and not rendered.
import { OFFICE_TABS as AI_OFFICE_TABS } from './lib/aiOffice.mjs'
import { officeFailureMessage } from './lib/botOfficeView.mjs'
import { STAGE_KEYS, STAGE_LABEL, STAGE_TONE, normalizeStage } from './lib/projectStages.mjs'
import { decisionReviewView, projectFlow, shownStage } from './lib/officeFlow.mjs'
import { listedPendingTotal } from './lib/officeHomeList.mjs'
export const OFFICE_TABS = [['overview','報告'],['meeting','會議室'],['log','日誌']]
export const REFRESH_MS = 30000
// 只有 5 種階段，名稱與顏色見 lib/projectStages.mjs。
const STAGES = Object.fromEntries(Object.keys(STAGE_LABEL).map(key => [key, [STAGE_LABEL[key], STAGE_TONE[key]]]))
const CARD_GROUP = { meeting: 'meeting', note: 'meeting', execution: 'execution', plan: 'execution', output: 'outputs', log: 'log', decision: 'overview', review: 'outputs' }
const array = value => Array.isArray(value) ? value : []
const text = value => typeof value === 'string' ? value : ''
// 執行中與審查中都可以刪；名稱確認與後端備份保護仍在。
export function officeDeleteHold(_project) {
  return ''
}
export const safeDriveUrl = value => {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null } catch { return null }
}
const when = value => {
  const date = new Date(value)
  return value && !Number.isNaN(date.getTime()) ? date.toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false }) : '尚未提供'
}

export const OFFICE_NAMES = {hy: 'HY Bot', sam: 'Sam', family: '小因', '950157': '950157', english: 'Emma', fitness: 'Wade', nana: 'Nana', cw: 'CW', tiffany: 'Tiffany', frank: 'Frank', terry: 'Terry', 'grok-build': 'Grok Build', claude: 'Claude', gpt: 'GPT'}

export function officeTeam(building, figures = []) {
  const names = new Map(array(figures).filter(f => f && f.id && f.name).map(f => [f.id, text(f.name)]))
  const result = [], seen = new Set()
  const add = (role, id, name) => {
    if (!id || seen.has(`${role}:${id}`)) return
    seen.add(`${role}:${id}`)
    result.push({role, id, name: name || names.get(id) || OFFICE_NAMES[id] || id})
  }
  add('負責 Bot', text(building.owner_bot))
  for (const f of array(figures)) if (f && f.project === building.id && f.role === 'pi') add('PI', text(f.id), text(f.name))
  add('執行者', text(building.executor))
  add('審查者', text(building.reviewer))
  return result
}

export function mapOffice(state = {}, index = {}, metadata = {}) {
  const islands = new Map(array(state.islands).map(i => [i.id, text(i.name) || text(i.id)]))
  const reviewIds = new Set([...array(state.buildings).map(p => p?.review_card), ...array(index.cards).map(c => c?.review_card)].filter(v => typeof v === 'string'))
  const decisionIds = new Set(array(state.decisions).flatMap(d => [d?.card, d?.ref]).filter(v => typeof v === 'string'))
  const cards = array(index.cards).filter(c => c && typeof c === 'object').map(c => ({
    id: text(c.id), projectId: text(c.project), tab: decisionIds.has(c.id) ? 'overview' : reviewIds.has(c.id) ? 'outputs' : CARD_GROUP[c.type] || null,
    isReview: reviewIds.has(c.id) || c.type === 'review',
    title: text(c.title) || '未命名卡片', summary: text(c.summary) || '尚無摘要',
    date: reviewIds.has(c.id) || c.type === 'review' ? (text(c.drive_created_at) ? `Drive 建立：${when(c.drive_created_at)}` : 'Drive 建立時間待補') : text(c.date),
    driveCreatedAt: text(c.drive_created_at), driveUrl: safeDriveUrl(c.drive_url), type: text(c.type),
    reviewCard: text(c.review_card), createdAt: text(c.created_at) || text(c.date),
    verdict: text(c.verdict), round: Number.isInteger(c.round) ? c.round : null,
    criteria: array(c.criteria).map(item => typeof item === 'string' ? item : (item && typeof item.label === 'string' ? item.label : '')).filter(Boolean),
  }))
  const projectIds = new Set(array(state.buildings).map(p => p.id))
  const allDecisions = array(state.decisions).filter(d => d && ['open', 'answered'].includes(d.status)).map(d => ({
    needsAdvance: d.needs_advance === true, advance: d.advance && typeof d.advance === 'object' ? d.advance : null,
    status: d.status, answeredAt: text(d.answered_at), history: array(d.history).filter(h => h && typeof h === 'object'),
    id: text(d.id), title: text(d.title) || '待你處理', suggestion: text(d.suggestion),
    kind: text(d.kind), revision: Number.isInteger(d.revision) ? d.revision : 0,
    answer: d.answer, answerSource: text(d.answer_source), answeredBy: text(d.answered_by), basis: text(d.basis), confidence: text(d.confidence),
    why: text(d.why), askedAt: text(d.asked_at) || text(d.created_at), deadline: text(d.deadline), createdBy: text(d.created_by),
    evidence: array(d.evidence).filter(v => typeof v === 'string'),
    choiceOptions: array(d.options).map(o => typeof o === 'string' ? { label: o, impact: '' } : (o && typeof o.label === 'string' ? { label: o.label, impact: text(o.impact) } : null)).filter(Boolean),
    questions: array(d.questions).filter(q => q && Number.isInteger(q.no)).map(q => ({
      no: q.no, q: text(q.q), why: text(q.why), options: array(q.options).map(o => typeof o === 'string' ? o : (o && typeof o.label === 'string' ? o.label : '')).filter(Boolean), recommend: text(q.recommend),
      answer: text(q.answer), answeredBy: text(q.answered_by), answerSource: text(q.answer_source),
      basis: text(q.basis), confidence: text(q.confidence), confirmed: q.confirmed_by === 'hy',
      answeredAt: text(q.answered_at), confirmedAt: text(q.confirmed_at),
      suggestions: array(q.bot_suggestions).filter(v => v && typeof v === 'object').map(v => ({answer: text(v.answer), answeredBy: text(v.answered_by), basis: text(v.basis), confidence: text(v.confidence), at: text(v.at)})),
    })),
    projectId: (projectIds.has(d.project) ? d.project : null)
      || cards.find(c => c.id === d.card)?.projectId
      || (projectIds.has(d.ref) ? d.ref : cards.find(c => c.id === d.ref)?.projectId) || null,
    flow: d.flow && typeof d.flow === 'object' ? { version: d.flow.version ?? null, target: text(d.flow.target), kind: text(d.flow.kind) } : null,
    review: decisionReviewView(d.review),
    milestone: text(d.milestone),
    authority: text(d.authority),
    // 單一入口欄位：不掛專案的小案卡 project 為空。
    isItem: !d.project, ownerBot: text(d.owner_bot), category: text(d.category), source: text(d.source),
    sourceRef: text(d.source_ref), sourceUrl: safeDriveUrl(d.source_ref), light: d.light === true,
  }))
  const decisions = allDecisions.filter(d => d.status === 'open')
  // Decision summaries come from state; index may lag behind an answer.
  for (const c of cards) {
    const raw = array(state.decisions).find(d => d && (d.card === c.id || d.ref === c.id))
    const d = raw && allDecisions.find(d => d.id === raw.id)
    if (d) { c.title = d.title; c.summary = d.questions.length ? d.questions.map(q => `${q.no}. ${q.q}\n${q.answer || '尚未回答'}${q.confirmed ? '（HY 已確認）' : ''}`).join('\n\n') : typeof d.answer === 'string' ? d.answer : d.suggestion || '尚未回答' }
  }
  const cardLink = value => safeDriveUrl(value) || cards.find(c => c.id === value)?.driveUrl || null
  const projects = array(state.buildings).filter(p => p && typeof p === 'object').map(p => {
    // 舊資料的 unassigned／returned 讀取時換算成 5 種之一；階段標籤只顯示這 5 種名稱。
    const stage = normalizeStage(p.stage, p.owner_bot)
    const [stageLabel, tone] = STAGES[stage] || ['狀態待確認', 'wait']
    const planCard = cards.find(c => c.id === p.plan_card) || null
    const groups = Object.fromEntries(AI_OFFICE_TABS.map(([key]) => [key, cards.filter(c => c.projectId === p.id && c.tab === key)]))
    const projectDecisions = allDecisions.filter(d => d.projectId === p.id)
    // 顯示狀態只在讀取時算。舊後端沒給 display_stage 時，用跟後端同一套規則補上。
    const flow = projectFlow(p, { decisions: projectDecisions, stage })
    const displayStage = STAGE_KEYS.includes(flow.display_stage) ? flow.display_stage : stage
    const [displayLabel, displayTone] = STAGES[displayStage] || [stageLabel, tone]
    return {
      source: p, id: text(p.id), title: text(p.title) || '未命名專案', island: islands.get(p.island) || text(p.island) || '未分區',
      latestCardId: text(p.card), team: officeTeam(p, state.figures), reviewer: text(p.reviewer), reviewerBackup: text(p.reviewer_backup), planCard,
      ownerBot: text(p.owner_bot), planUrl: cardLink(p.plan_card), folderUrl: safeDriveUrl(p.drive_folder_url),
      kanbanSource: p.kanban_source && typeof p.kanban_source === 'object' ? {
        bot: text(p.kanban_source.bot), project_id: text(p.kanban_source.project_id), project_name: text(p.kanban_source.project_name),
      } : null,
      review: { verdict: text(p.last_review?.verdict) || text(p.last_review) || 'none',
        url: cardLink(p.review_card) || cards.filter(c => c.projectId === p.id).map(c => array(index.cards).find(raw => raw.id === c.id)?.review_card).map(cardLink).find(Boolean) || null,
        requiredChanges: array(p.required_changes || p.must_fix || p.last_review?.required_changes).filter(v => typeof v === 'string'),
        returnedCount: Number.isInteger(p.returned_count) && p.returned_count >= 0 ? p.returned_count : 0 },
      figures: array(state.figures).filter(f => f && f.project === p.id).map(f => ({ id: text(f.id), owner: text(f.owner), project: text(f.project), island: text(f.island), lookAs: text(f.look_as), status: text(f.status), role: text(f.role), name: text(f.name), startedAt: text(f.started_at), finishedAt: text(f.finished_at), card: text(f.card) })),
      // Live follow_ups may be plain strings; show them as open (closed only when the owner bot replies in the work log).
      followUps: array(p.follow_ups).map((v, i) => typeof v === 'string' ? (v.trim() ? {id: `${text(p.id)}-follow-up-${i + 1}`, text: v.trim(), status: 'open', source: ''} : null) : v).filter(v => v && typeof v === 'object').map(v => ({id: text(v.id), text: text(v.text), status: text(v.status), source: text(v.source), sourceUrl: cardLink(v.source)})),
      pendingAdvances: allDecisions.filter(d => d.projectId === p.id && d.needsAdvance),
      logs: array(state.logs).filter(l => l && l.project === p.id), requests: array(state.requests).filter(r => r && r.project === p.id),
      allDecisions: projectDecisions,
      stage, stageLabel, tone, displayStage, displayLabel, displayTone,
      blockedOnUser: flow.blocked_on_user === true,
      blockedMilestones: flow.blocked_milestones,
      executor: text(p.executor) || '尚未指定', executorBackup: text(p.executor_backup), ownerBot: text(p.owner_bot),
      revision: Number.isInteger(p.revision) && p.revision >= 0 ? p.revision : 0,
      decisions: decisions.filter(d => d.projectId === p.id), cards: groups,
      finished: stage === 'done', active: ['running', 'review'].includes(stage),
      pending: decisions.some(d => d.projectId === p.id),
    }
  }).sort((a, b) => Number(b.pending) - Number(a.pending))
  // 小案卡（未決＋已回覆待 Bot 結案）；結案（closed）的不再顯示，資料仍留在 state。
  const items = allDecisions.filter(d => d.isItem).map(d => ({ ...d, logs: array(state.logs).filter(l => l && l.card_id === d.id) }))
  return {
    projects, decisions, allDecisions, items, requests: array(state.requests), stale: Boolean(metadata.stale),
    settings: state.settings && typeof state.settings === 'object' ? state.settings : null,
    state, index, updatedRaw: text(state.updated),
    lastCheckedAt: metadata.stale ? null : metadata.lastCheckedAt || null,
    updated: when(metadata.stateUpdated || state.updated), updatedAt: metadata.stateUpdated || state.updated || null, indexUpdated: when(metadata.indexUpdated || index.updated),
    // stages：5 種階段各有幾個專案。needsYou 是首頁「待你決定」：各專案 open 核示的總和，與卡片「待你核示」同一套。
    // 沒掛上專案的舊 open 核示不進 needsYou。Life 島跟首頁都讀 needsYou，pending 仍保留全部待答題目數。
    totals: { pending: decisions.length, running: projects.filter(p => p.active).length, finished: projects.filter(p => p.finished).length, all: projects.length,
      stages: Object.fromEntries(STAGE_KEYS.map(key => [key, projects.filter(p => shownStage(p) === key).length])),
      needsYou: listedPendingTotal(projects, projects.flatMap(project => (project.decisions || []).map(() => ({ project_id: project.id, status: 'OPEN', assigned_to: 'HY' })))) },
  }
}

export class OfficeReadError extends Error {
  constructor(kind, message, code = '') { super(message); this.kind = kind; this.code = code }
}

export async function loadBotOffice({ headers = {}, signal, fetcher = fetch, base = import.meta.env?.VITE_API_BASE || '' } = {}) {
  const results = await Promise.all(['state', 'index'].map(async name => {
    // 後端預設只回最近 100 筆 logs；工作日誌與「最後活動」要完整 logs，所以明確要求 all。
    const query = name === 'state' ? '?logs_limit=all' : ''
    const response = await fetcher(`${base.replace(/\/$/, '')}/api/office/${name}${query}`, { method: 'GET', headers, signal, cache: 'no-store' })
    if (response.status === 401) throw new OfficeReadError('auth', '登入已過期，請重新登入。')
    let data
    try { data = await response.json() } catch { throw new OfficeReadError('error', '資料格式異常，請稍後重新整理。') }
    if (response.status === 404 && data.error === 'brain_data_not_ready') {
      if (name === 'index') return { data: { cards: [] }, updated: null, stale: false }
      throw new OfficeReadError('empty', '尚無資料')
    }
    if (!response.ok) throw new OfficeReadError('error', '讀取失敗，請稍後重新整理。')
    return { data, updated: response.headers.get('X-Brain-Updated'), stale: response.headers.get('X-Brain-Stale') === '1' }
  }))
  return mapOffice(results[0].data, results[1].data, {
    stateUpdated: results[0].updated, indexUpdated: results[1].updated, stale: results.some(r => r.stale),
    lastCheckedAt: new Date().toISOString(),
  })
}

export async function answerOfficeDecision(id, payload, { headers = {}, fetcher = fetch, base = import.meta.env?.VITE_API_BASE || '' } = {}) {
  const response = await fetcher(`${base.replace(/\/$/, '')}/api/office/decisions/${encodeURIComponent(id)}/answer`, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (response.status === 401) throw new OfficeReadError('auth', '登入已過期，請重新登入。')
  if (response.status === 409 && data?.error === 'office_project_deleting') throw new OfficeReadError('conflict', officeFailureMessage(409, data), data.error)
  if (response.status === 409) throw new OfficeReadError('conflict', '資料已更新，請重新讀取後確認再送出；你的輸入會保留。')
  if (!response.ok) throw new OfficeReadError('error', response.status === 413 ? '資料已達大小上限，請由 Atlas 整理後再試。' : '未儲存成功，請稍後重試。')
  return data
}


// 只給 GUI 已登入的 HY 設定負責 Bot。不帶 X-Brain-Write-Token，也不走 MCP。
export function ownerBotFailureMessage(status, body = {}) {
  const error = typeof body?.error === 'string' ? body.error : ''
  if (status === 401) return '登入已過期，請重新登入。'
  if (error === 'office_owner_changed' || error === 'office_revision_conflict') return '資料已被更新，請重新讀取'
  // 同一個 request_id 已寫入過；這次內容不同，後端不會覆寫。
  if (error === 'office_request_conflict') return '同一個要求編號已經寫入過，但這次內容不同，所以沒有再寫。請重新讀取。'
  if (status === 404 || status === 405) return '此功能尚未上線或專案不存在'
  if (status === 409) return officeFailureMessage(status, body)
  if (status === 400) {
    if (error === 'office_owner_bot_invalid') return '負責 Bot 不在可選名單裡，沒有寫入。'
    return '內容不符合規定，沒有寫入。'
  }
  // brain_write_failed 含連線中斷，結果可能已經寫入，不能說成沒有寫入。其餘 502 在寫入前就拒絕。
  if (status === 502) {
    if (error === 'brain_write_failed') return '儲存沒有完成確認，不確定有沒有寫入。請重新讀取確認。'
    return '後端資料異常，沒有寫入。'
  }
  if (!status) return '無法連線，請稍後重試。'
  return '沒有儲存成功，請稍後重試。'
}

export async function assignProjectOwnerBot(projectId, payload = {}, { headers = {}, fetcher = fetch, base = import.meta.env?.VITE_API_BASE || '' } = {}) {
  const body = {
    request_id: payload.request_id,
    owner_bot: payload.owner_bot,
    expected_owner_bot: typeof payload.expected_owner_bot === 'string' ? payload.expected_owner_bot : '',
    expected_revision: Number.isInteger(payload.expected_revision) && payload.expected_revision >= 0 ? payload.expected_revision : 0,
  }
  let response
  try {
    response = await fetcher(`${String(base || '').replace(/\/$/, '')}/api/office/hy/projects/${encodeURIComponent(projectId)}/owner-bot`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store',
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new OfficeReadError('network', ownerBotFailureMessage(0, {}))
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const code = typeof data?.error === 'string' ? data.error : ''
    // 結果不明時留重新讀取，不要當成一般失敗把按鈕拿掉。
    const uncertain = response.status === 502 && code === 'brain_write_failed'
    const kind = response.status === 401 ? 'auth' : (response.status === 409 || uncertain) ? 'conflict' : 'error'
    throw new OfficeReadError(kind, ownerBotFailureMessage(response.status, data), code)
  }
  return data
}

// 決策後續只說明核准結果要怎麼推進，不改專案 stage。
export function advanceFollowUpLabel(stage) {
  // 退回不是階段：規劃書被退回就回到規劃中。舊紀錄可能寫 returned，同樣處理。
  if (stage === 'assigned' || stage === 'returned') return '已退回規劃，待推進回規劃中。'
  if (stage === 'running') return '已核准規劃，待推進為執行中。'
  if (stage === 'done') return '已核准（舊規則，待推進）。'
  return '決策已作答，待推進。'
}

// HY 本人改 stage。answered_by 用專案的 owner_bot；GUI 映射後的欄位是 ownerBot。
export function projectStageBody(project = {}, patch = {}, requestId = '') {
  const owner = text(project?.ownerBot) || text(project?.owner_bot)
  const revision = project?.revision
  return {
    request_id: typeof requestId === 'string' ? requestId : '',
    answered_by: owner,
    expected_revision: Number.isInteger(revision) && revision >= 0 ? revision : 0,
    patch: patch && typeof patch === 'object' ? { ...patch } : {},
  }
}

export function projectStageRequestId(projectId, now = Date.now()) {
  return `hy-stage-${projectId}-${now}`
}

// context 為 return 時，只改「階段不允許」這一句；其他錯誤與未帶 context 的呼叫維持原句。
export function projectStageFailureMessage(status, body = {}, context = '') {
  const error = typeof body?.error === 'string' ? body.error : ''
  if (status === 401) return '登入已過期，請重新登入。'
  if (error === 'office_closure_summary_required') return '結案摘要不符合規定，沒有設為完成。'
  if (error === 'office_revision_conflict') return '資料已被更新，請重新讀取。沒有改階段。'
  if (error === 'office_stage_owner_only') return '只有 HY 本人可以改專案階段。沒有寫入。'
  if (error === 'office_stage_transition_denied') {
    return context === 'return' ? '這個階段不能退回規劃中。沒有寫入。' : '這個階段不能這樣改。沒有寫入。'
  }
  if (error === 'office_project_deleting') return officeFailureMessage(status, body)
  if (status === 404 || status === 405) return '此功能尚未上線或專案不存在。沒有改階段。'
  if (status === 409) return '資料已被更新，請重新讀取。沒有改階段。'
  if (status === 403) return '只有 HY 本人可以改專案階段。沒有寫入。'
  if (status === 400) return '內容不符合規定，沒有改階段。'
  if (status === 502) {
    if (error === 'brain_write_failed') return '儲存沒有完成確認，不確定有沒有寫入。請重新讀取確認。'
    return '後端資料異常，沒有改階段。'
  }
  if (!status) return '無法連線，請稍後重試。請重新讀取確認階段。'
  return '沒有改階段，請稍後重試。'
}

// 只給 GUI 已登入的 HY 改階段。不帶 X-Brain-Write-Token，也不走 proxy。
export async function setProjectStage(projectId, payload = {}, { headers = {}, fetcher = fetch, base = import.meta.env?.VITE_API_BASE || '' } = {}) {
  const body = projectStageBody(
    { ownerBot: payload.answered_by, revision: payload.expected_revision },
    payload.patch,
    payload.request_id,
  )
  let response
  try {
    response = await fetcher(`${String(base || '').replace(/\/$/, '')}/api/office/owner/projects/${encodeURIComponent(projectId)}/status`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store',
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new OfficeReadError('network', projectStageFailureMessage(0, {}))
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const code = typeof data?.error === 'string' ? data.error : ''
    const uncertain = response.status === 502 && code === 'brain_write_failed'
    const kind = response.status === 401 ? 'auth' : (response.status === 409 || uncertain) ? 'conflict' : 'error'
    throw new OfficeReadError(kind, projectStageFailureMessage(response.status, data), code)
  }
  return data
}

export function reassignApplyFailureMessage(status, body = {}) {
  const error = typeof body?.error === 'string' ? body.error : ''
  if (status === 401) return '登入已過期，請重新登入。'
  if (status === 403) return '只有你本人可以套用改派。'
  if (error === 'office_request_not_open') return '這筆改派已經套用，或不是待套用狀態。'
  if (error === 'office_request_not_reassign') return '這不是改派，不能套用。'
  if (error === 'office_reviewer_must_differ' || error === 'office_request_invalid') return '改派內容不符合規定，沒有套用。'
  if (error === 'office_project_deleting') return officeFailureMessage(status || 409, body)
  if (error === 'office_project_not_found' || error === 'office_request_not_found' || status === 404) return '找不到這筆改派或專案。'
  if (status === 409) return '資料已更新，請重新整理後再套用。'
  if (status === 400) return '改派內容不符合規定，沒有套用。'
  if (status === 413) return '資料已達大小上限，沒有套用。'
  if (status === 502) {
    if (error === 'brain_write_failed') return '儲存沒有完成確認，不確定有沒有套用。請重新整理。'
    return '後端資料異常，沒有套用。'
  }
  if (!status) return '無法連線，請稍後重試。'
  return '沒有套用，請稍後重試。'
}

export async function applyOfficeRequest(requestId, { headers = {}, fetcher = fetch, base = import.meta.env?.VITE_API_BASE || '' } = {}) {
  const id = encodeURIComponent(String(requestId || ''))
  let response
  try {
    response = await fetcher(`${String(base || '').replace(/\/$/, '')}/api/office/requests/${id}/apply`, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store',
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new OfficeReadError('network', reassignApplyFailureMessage(0, {}))
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const code = typeof data?.error === 'string' ? data.error : ''
    const uncertain = response.status === 502 && code === 'brain_write_failed'
    const kind = response.status === 401 ? 'auth' : (response.status === 409 || uncertain) ? 'conflict' : 'error'
    throw new OfficeReadError(kind, reassignApplyFailureMessage(response.status, data), code)
  }
  return data
}

export async function writeOffice(path, payload, { headers = {}, fetcher = fetch, base = import.meta.env?.VITE_API_BASE || '' } = {}) {
  const response = await fetcher(`${base.replace(/\/$/, '')}/api/office/${path}`, {
    method: 'POST', headers: {...headers, 'Content-Type': 'application/json'}, body: JSON.stringify(payload), cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (response.status === 401) throw new OfficeReadError('auth', '登入已過期，請重新登入。')
  if (response.status === 409 && data?.error === 'office_project_deleting') throw new OfficeReadError('conflict', officeFailureMessage(409, data), data.error)
  if (response.status === 409) throw new OfficeReadError('conflict', '資料已更新，請重新讀取後再送出；輸入已保留。')
  if (!response.ok) throw new OfficeReadError('error', response.status === 413 ? '資料已達大小上限，請由 Atlas 整理後再試。' : '未儲存成功，請稍後重試。')
  return data
}

const httpError = (kind, message, status, body, code = '') => {
  const data = body && typeof body === 'object' ? body : {}
  const error = new OfficeReadError(kind, message, code || (typeof data.error === 'string' ? data.error : ''))
  error.status = status
  error.body = data
  return error
}

export async function officeApi(path, { method = 'GET', headers = {}, body, fetcher = fetch, base = import.meta.env?.VITE_API_BASE || '', signal, expect = 'json', topic = 'office' } = {}) {
  const root = String(base || '').replace(/\/$/, '')
  let response
  try {
    const init = { method, headers: { ...headers }, signal, cache: 'no-store' }
    if (body instanceof FormData) init.body = body
    else if (body !== undefined) { init.headers = { ...init.headers, 'Content-Type': 'application/json' }; init.body = JSON.stringify(body) }
    response = await fetcher(`${root}/api/office/${path}`, init)
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw httpError('network', officeFailureMessage(0, {}, topic), 0, {})
  }
  if (response.status === 401) throw httpError('auth', '登入已過期，請重新登入。', 401, {})
  const type = response.headers?.get?.('content-type') || ''
  if (expect === 'html') {
    if (!response.ok || type.includes('json')) {
      const data = await response.json().catch(() => ({}))
      throw httpError('error', officeFailureMessage(response.status, data, topic), response.status, data, data?.error || '')
    }
    return response.text()
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || data == null) throw httpError(response.status === 409 ? 'conflict' : 'error', officeFailureMessage(response.status, data || {}, topic), response.status, data || {}, data?.error || '')
  return data
}

const projectPath = id => `projects/${encodeURIComponent(id)}`
export const loadOfficeReport = (id, opts) => officeApi(`${projectPath(id)}/report`, { ...opts, topic: 'report' })
export const loadOfficeReportHtml = (id, fileId, opts) => officeApi(`${projectPath(id)}/report/html${fileId ? `?file_id=${encodeURIComponent(fileId)}` : ''}`, { ...opts, expect: 'html', topic: 'report' })
export const loadOfficeDocument = (cardId, opts) => officeApi(`cards/${encodeURIComponent(cardId)}/document`, opts)
export const loadOfficeDriveDocument = (id, fileId, opts = {}) => {
  const version = Number.isInteger(opts.version) ? opts.version : null
  const query = `file_id=${encodeURIComponent(fileId)}${version == null ? '' : `&version=${version}`}${opts.snapshot ? `&snapshot=${encodeURIComponent(opts.snapshot)}` : ''}`
  const { version: _version, ...rest } = opts
  return officeApi(`${projectPath(id)}/drive-document?${query}`, { ...rest, topic: 'drive-document' })
}
export const loadOfficeFiles = (id, opts) => officeApi(`${projectPath(id)}/files`, opts)
export const deleteOfficeProject = (id, payload, opts) => officeApi(`${projectPath(id)}/delete`, { ...opts, method: 'POST', body: payload, topic: 'delete' })
export const uploadOfficeFile = (id, file, opts) => { const body = new FormData(); body.append('file', file); return officeApi(`${projectPath(id)}/files`, { ...opts, method: 'POST', body }) }
export const importOfficeReference = (id, fileId, opts) => officeApi(`${projectPath(id)}/drive-reference`, { ...opts, method: 'POST', body: { file_id: fileId } })

// 小案卡結案（HY 本人）。同一張卡用固定 request_id，重按不會重寫。
export const closeOfficeItem = (item, opts = {}) => officeApi(`items/${encodeURIComponent(item.id)}/close`, {
  ...opts, method: 'POST', topic: 'office',
  body: { request_id: `hy-close-${item.id}-r${item.revision}`, answered_by: item.ownerBot || 'hy', expected_revision: item.revision },
})
