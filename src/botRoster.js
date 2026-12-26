// 小人名冊：全站唯一的「這是誰」設定（名稱、角色、所屬島、圖像、連結）。
// 「我的小幫手」分頁與 HY Life 島都讀這一份；狀態與數字不放這裡，見 life-island/useBotRoster.js。
// 3D 造型在 life-island/bots.js。新增或更名一位，改這個檔，再補造型。
//
// agent：Bot Office 的 owner_bot。四大核心的 agent 也是 memory-health 的 key。executor 沒有就是 null。
// Emma／Wade／Nana 與 K 組（CW／Tiffany／Frank／Terry）有自己的 Office 身分，但不進 HELPERS、待辦來源或記憶。
// persona：人設與記憶頁（/agent/:id）的 id。source：待辦資料裡的 _source 標記。
// ownerId：Wade 在 HY Life OS 既有的身分代號，與 agent 對齊為 fitness。
// staticInfo：Life 島卡片只顯示 intro，不讀待辦、記憶或 roster 狀態。
// dept／spot：K 組四人的部門資料與島上站位偏移（相對總部，世界座標，只是裝飾，不寫入任何資料）。島上名牌只顯示名稱，不帶 K100／K200／K300。
// parent：只決定 AI 軍團頁排在哪位核心底下。選核心篩專案時不含組員。
export const ROSTER = [
  { id: 'hy', group: 'helper', name: 'HY', role: '個人核心・總管', post: '隱地島隊長', island: 'life', zone: 'dojo', kind: 'hy',
    agent: 'hy', persona: 'hy', source: 'HY', board: '/line/hy' },
  { id: 'p950157', group: 'helper', name: '950157', role: 'ITRI 工作分身', post: '科研島隊長（ITRI 工作分身）', island: 'biz', zone: 'hq', kind: 'p950157',
    agent: '950157', persona: '950157', source: '950157', board: '/line/950157' },
  { id: 'xiaoyin', group: 'helper', name: '小因', role: '家庭守護者', post: '棲園島隊長', island: 'family', zone: 'home', kind: 'xiaoyin',
    agent: 'family', persona: 'xiaoyin', source: '家庭', board: '/line/family' },
  { id: 'sam', group: 'helper', name: 'Sam', role: '副業統籌', post: '金融島隊長', island: 'side', zone: 'sidehq', kind: 'sam',
    agent: 'sam', persona: 'sam', source: 'Sam', board: '/line/sam' },
  { id: 'atlas', group: 'coo', name: 'Atlas', role: '營運長 COO・系統維運（Grok bot）', post: '中央島營運長（COO）', island: 'central', zone: 'dispatch', kind: 'atlas', agent: null, board: null, parent: 'hy' },
  { id: 'claude', group: 'executor', name: 'Claude', role: 'AI 執行者', post: 'AI 執行者（Claude）', island: 'central', zone: 'dispatch', kind: 'claude', agent: null, board: null },
  { id: 'gpt', group: 'executor', name: 'GPT', role: 'AI 執行者', post: 'AI 執行者（GPT Chat，含工作）', island: 'central', zone: 'meeting', kind: 'gpt', agent: null, board: null },
  { id: 'grokbuild', group: 'executor', name: 'Grok Build', role: 'AI 執行者', post: 'AI 執行者（Grok Build 工作通道）', island: 'central', zone: 'syscenter', kind: 'grokbuild', agent: null, board: null },
  // 約聘健身教練。Office 身分是 fitness（沿用 ownerId）。不寫 HY OS 記憶。島上卡片只顯示介紹。軍團頁排在小因下面。
  { id: 'wade', group: 'coach', name: 'Wade', role: '健身教練', post: '健身教練', island: 'family', zone: 'gym', kind: 'wade',
    agent: 'fitness', persona: null, source: null, board: null, ownerId: 'fitness', staticInfo: true, parent: 'xiaoyin',
    intro: '使用者的專職健身教練，負責訓練課表、器材教學與進度追蹤。' },
  // 全身保養顧問。屬小因組，站在棲園島小因與 Wade 附近。沒有 Office 身分，不進待辦或記憶。
  { id: 'vita', group: 'care', name: 'Vita', role: '全身保養顧問', post: '全身保養顧問（營養＋美容）', island: 'family', zone: 'home', kind: 'vita',
    agent: null, persona: null, source: null, board: null, parent: 'xiaoyin', staticInfo: true,
    spot: { dx: 2.4, dz: 2.6 }, grokBotId: '945640bc-d3e8-4b4e-b41e-6833130f08b4',
    intro: '全身保養顧問，從營養師與美容師兩個角度看飲食、頭髮與抗老保養。' },
  // 島上身分介紹。Office 身分是 nana。不進待辦或記憶。軍團頁排在 Sam 下面。
  { id: 'nana', group: 'resident', name: 'Nana', role: '川泱購物 CEO', post: '川泱購物 CEO', island: 'side', zone: 'chuan', kind: 'nana',
    agent: 'nana', persona: null, source: null, board: null, staticInfo: true, parent: 'sam',
    intro: 'Nana 是川泱購物的 CEO。' },
  // 私人市場研究員。屬 Sam 組，站在金融島 Sam 附近。沒有 Office 身分，不進待辦或記憶。
  { id: 'buffett', group: 'research', name: 'Buffett', role: '私人市場研究員', post: '私人市場研究員', island: 'side', zone: 'sidehq', kind: 'buffett',
    agent: null, persona: null, source: null, board: null, parent: 'sam', staticInfo: true,
    spot: { dx: 2.6, dz: -1.8 }, grokBotId: 'aaecf486-8b9c-4083-87da-ced5d506bdc7',
    intro: '私人市場研究員，盯市場、講原因、預測走勢並對答案。不下單、不給明牌。' },
  // 英文小老師。Office 身分是 english。不進待辦或記憶。島上站在隱地島既有的人生修練館旁，不另蓋建築。
  { id: 'emma', group: 'tutor', name: 'Emma', role: '英文小老師', post: '英文小老師', island: 'life', zone: 'dojo', kind: 'emma',
    agent: 'english', persona: null, source: null, board: null, staticInfo: true, parent: 'hy',
    intro: '英文小老師，在隱地島人生修練館附近。' },
  // 劍心（成長維度）與阿樂（休閒維度）：隱地島上的兩位角色，頭像是側邊欄的黑色圓角五邊形與黑色水滴，不是 Atlas 的黑圓球。
  // 名冊裡沒有他們的 Office owner_bot，所以 agent 是 null，不編身分、不進待辦或記憶；軍團卡片的數字顯示「—」。
  // 劍心站在人生修練館旁（道場），阿樂站在湖畔小屋旁（休閒）。介紹只寫已知的分工。
  { id: 'jianxin', group: 'growth', name: '劍心', role: '成長維度・道場師父', post: '道場師父（成長）', island: 'life', zone: 'dojo', kind: 'jianxin',
    agent: null, persona: null, source: null, board: null, staticInfo: true, parent: 'hy',
    intro: '道場師父，負責成長維度，專管你「做」得夠不夠。' },
  { id: 'ale', group: 'leisure', name: '阿樂', role: '休閒維度', post: '休閒維度', island: 'life', zone: 'lakeside', kind: 'ale',
    agent: null, persona: null, source: null, board: null, staticInfo: true, parent: 'hy',
    intro: '負責休閒維度，在隱地島湖畔小屋附近。' },
  // K 組跟 950157 同一座科研島總部，不另開島。Office 身分與名冊 id 相同。
  // 四人各有自己的 3D kind 與頭像（第二批，依 Grok Bot 側邊欄頭像）；不再是靜態介紹，島上與軍團卡共用同一份 Office 狀態：CW 藍色傾斜圓角方、Tiffany 藍色橫橢圓軟糖、Frank 藍色小山形軟糖、Terry 藍色七角星（顏色同 950157 的藍）。不進待辦或記憶。
  { id: 'cw', group: 'kteam', name: 'CW', role: 'K100 電子皮膚 Leader Bot', post: 'K100 電子皮膚 Leader Bot', island: 'biz', zone: 'hq', kind: 'cw',
    agent: 'cw', persona: null, source: null, board: null, dept: 'K100', spot: { dx: -2.2, dz: 1.2 }, parent: 'p950157',
    intro: 'K100 電子皮膚 Leader Bot' },
  { id: 'tiffany', group: 'kteam', name: 'Tiffany', role: 'K100 觸覺計畫含 A+', post: 'K100 觸覺計畫含 A+', island: 'biz', zone: 'hq', kind: 'tiffany',
    agent: 'tiffany', persona: null, source: null, board: null, dept: 'K100', spot: { dx: -0.6, dz: 2.4 }, parent: 'p950157',
    intro: 'K100 觸覺計畫含 A+' },
  { id: 'frank', group: 'kteam', name: 'Frank', role: 'K200 AI／FEM／數位雙生', post: 'K200 AI／FEM／數位雙生', island: 'biz', zone: 'hq', kind: 'frank',
    agent: 'frank', persona: null, source: null, board: null, dept: 'K200', spot: { dx: 1.6, dz: 1.2 }, parent: 'p950157',
    intro: 'K200 AI／FEM／數位雙生' },
  { id: 'terry', group: 'kteam', name: 'Terry', role: 'K300 面板級封裝', post: 'K300 面板級封裝', island: 'biz', zone: 'hq', kind: 'terry',
    agent: 'terry', persona: null, source: null, board: null, dept: 'K300', spot: { dx: 3.0, dz: -0.4 }, parent: 'p950157',
    intro: 'K300 面板級封裝' },
]

export const HELPERS = ROSTER.filter(r => r.group === 'helper')
// 四大核心就是現有的小幫手。軍團頁一欄一位，成員用 parent 掛在該欄下面。
export const CORE_BOTS = HELPERS
export const rosterById = id => ROSTER.find(r => r.id === id) || null

export function armyGroups() {
  return CORE_BOTS.map(lead => ({
    lead,
    members: ROSTER.filter(r => r.parent === lead.id),
  }))
}

export function armyCardIds() {
  return armyGroups().flatMap(group => [group.lead.id, ...group.members.map(member => member.id)])
}

const zeroOffice = () => ({ asks: 0, total: 0, running: 0, review: 0, hyDecision: 0, waiting: 0, done: 0 })

// 軍團卡片的數字。有 Bot Office 歸屬就顯示那一份；沒有資料且已載入完，計數是 0，不留「—」。
export function armyMemberView(person, { byAgent = {}, todos = {}, memory = null, loaded = false } = {}) {
  const agent = person?.agent || null
  const row = agent ? byAgent[agent] : null
  // 沒有 Office 身分的靜態角色（劍心、阿樂）：沒有資料可讀，不顯示「名下還沒有專案」這種沒根據的斷言。
  if (!agent && person?.staticInfo) return { status: 'wait', doing: null, office: null, todos: null, memory: null }
  if (row?.counts) {
    return {
      status: row.status || 'wait',
      doing: row.doing || null,
      office: { asks: row.asks || 0, ...row.counts },
      todos: todos?.[agent] || (loaded ? { overdue: 0, today: 0 } : null),
      memory: (memory && agent && memory[agent]) || null,
    }
  }
  if (!loaded) return { status: 'wait', doing: null, office: null, todos: null, memory: null }
  return {
    status: 'wait',
    doing: '名下還沒有專案',
    office: zeroOffice(),
    todos: { overdue: 0, today: 0 },
    memory: null,
  }
}

export function armyCountText(office, loaded) {
  if (office) return `執行中 ${office.running}・待審 ${office.review}・完成 ${office.done}`
  return loaded ? '—' : '讀取中…'
}

// 小人圖像（由 3D 模型渲染，放在 public/avatars/）
export const avatarUrl = id => `${import.meta.env.BASE_URL}avatars/${id}.png`
