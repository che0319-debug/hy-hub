import test from 'node:test'
import assert from 'node:assert/strict'
import { deriveOffice, overdueProjects, deriveTodos, deriveRunners, deriveSummary, deriveAtlas, deriveAttention, todoMarker, RUNNER_FIG, LIVE_FIGS, OWNER_BOT_ORDER, ownerBotChoices, ownerBotGroups, matchesOwnerFilter, canonicalOwnerBot } from '../src/life-island/worldData.js'
import { ROSTER, HELPERS, armyMemberView, armyCountText } from '../src/botRoster.js'
import { mapOffice, officeTeam } from '../src/botOfficeData.js'
import { readFileSync } from 'node:fs'
import { FIGURES, FAMILY_ISLAND, buildingWorld, figureHome, figureFront, islandBotCard, botNameplateText } from '../src/life-island/data.js'
import { BOT_COLORS, WADE_LOOK, LEADER_BADGE_COLOR, makeBot } from '../src/life-island/bots.js'
import { MeshBasicMaterial, Box3 } from 'three'

const office = mapOffice({
  updated: '2026-10-25T08:00:00+08:00',
  buildings: [
    { id: 'a', title: '觸覺手套簡報', owner_bot: '950157', stage: 'running' },
    { id: 'b', title: '月報', owner_bot: '950157', stage: 'done' },
    { id: 'c', title: '補件卡', owner_bot: 'sam', stage: 'assigned' },
    { id: 'd', title: '家庭週末安排', owner_bot: 'family', stage: 'review' },
    { id: 'e', title: '沒有歸屬的專案', stage: 'running' },
    { id: 'f', title: '被退回', owner_bot: 'hy', stage: 'returned' },
  ],
  decisions: [{ id: 'd1', project: 'c', status: 'open', title: '要不要補件', kind: 'approval', questions: [] }],
}, { cards: [] })

test('名冊：四位小幫手＋執行者、Atlas、Emma、劍心、阿樂、Vita、Buffett 與 K 組，id 不重複', () => {
  assert.equal(HELPERS.length, 4)
  assert.equal(ROSTER.filter(r => r.group === 'executor').length, 3)
  assert.equal(ROSTER.filter(r => r.group === 'coo').length, 1)
  assert.equal(ROSTER.filter(r => r.group === 'tutor').length, 1)
  assert.equal(ROSTER.filter(r => r.group === 'kteam').length, 4)
  assert.equal(ROSTER.filter(r => r.group === 'growth').length, 1)
  assert.equal(ROSTER.filter(r => r.group === 'leisure').length, 1)
  assert.equal(ROSTER.filter(r => r.group === 'care').length, 1)
  assert.equal(ROSTER.filter(r => r.group === 'research').length, 1)
  assert.equal(ROSTER.length, 19)
  assert.equal(new Set(ROSTER.map(r => r.id)).size, 19)
  assert.deepEqual(HELPERS.map(h => h.agent), ['hy', '950157', 'family', 'sam'])
})

test('Wade 在 Life 島名單，駐在健身房，Office 身分是 fitness，卡片不讀即時資料', () => {
  const wade = ROSTER.find(r => r.id === 'wade')
  assert.ok(wade)
  assert.equal(wade.name, 'Wade')
  assert.equal(wade.ownerId, 'fitness')
  assert.equal(wade.role, '健身教練')
  assert.equal(wade.group, 'coach')
  assert.equal(wade.agent, 'fitness')
  assert.equal(wade.staticInfo, true)
  assert.equal(wade.parent, 'xiaoyin')
  assert.equal(HELPERS.some(h => h.id === 'wade' || h.agent === 'fitness' || h.ownerId === 'fitness'), false)
  assert.equal(OWNER_BOT_ORDER.includes('fitness'), true)
  assert.equal(OWNER_BOT_ORDER.includes('wade'), false)
  assert.equal(ownerBotChoices().some(c => c.value === 'fitness' && c.label === 'Wade'), true)
  assert.equal(ownerBotChoices().some(c => c.value === 'wade'), false)
  assert.equal(canonicalOwnerBot('fitness'), 'fitness')
  assert.equal(canonicalOwnerBot('wade'), '')
  assert.equal(LIVE_FIGS.has('wade'), true)
  assert.equal(LIVE_FIGS.has('fitness'), false)

  const fig = FIGURES.find(f => f.id === 'wade')
  assert.equal(fig.kind, 'wade')
  assert.equal(fig.island, 'family')
  assert.equal(fig.zone, 'gym')
  assert.equal(fig.staticInfo, true)
  const gym = buildingWorld('family', 'gym')
  const spot = figureHome(fig)
  assert.deepEqual(spot, gym)
  assert.deepEqual(gym, { x: FAMILY_ISLAND.c[0] + 4, z: FAMILY_ISLAND.c[1] })
  const index = FIGURES.findIndex(f => f.id === 'wade')
  const front = figureFront(spot, index)
  const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
  assert.ok(dist(front, gym) > 1.5 && dist(front, gym) < 6, `front ${front.x},${front.z}`)
  for (const b of FAMILY_ISLAND.buildings) {
    if (b.id === 'gym') continue
    const p = buildingWorld('family', b.id)
    assert.ok(dist(front, gym) < dist(front, p), b.id)
    assert.ok(dist(spot, gym) < dist(spot, p), b.id)
  }

  assert.equal(WADE_LOOK.body, 0xf63898)
  assert.equal(WADE_LOOK.eye, 0xffffff)
  assert.equal(WADE_LOOK.body, BOT_COLORS.xiaoyin)
  assert.notEqual(WADE_LOOK.body, BOT_COLORS.hy)
  assert.notEqual(WADE_LOOK.body, BOT_COLORS.gpt)
  const mesh = makeBot('wade', new MeshBasicMaterial(), null, 'wait')
  assert.equal(mesh.kind, 'wade')

  let reads = 0
  const live = new Proxy({ status: 'you', doing: 'LIVE_PROBE', office: { done: 1 }, todos: { overdue: 1, today: 1 }, memory: { memory_last: 'x' } }, {
    get(target, key) { reads += 1; return target[key] },
  })
  const card = islandBotCard(fig, live, false)
  assert.equal(reads, 0)
  assert.equal(card.staticInfo, true)
  assert.equal(card.name, 'Wade')
  assert.equal(card.role, '健身教練')
  assert.match(card.intro, /專職健身教練/)
  assert.match(card.intro, /訓練課表/)
  assert.equal(card.status, undefined)
  assert.equal(card.doing, undefined)
  assert.equal(JSON.stringify(card).includes('LIVE_PROBE'), false)
  assert.equal(JSON.stringify(card).includes('載入'), false)
  assert.equal(JSON.stringify(card).includes('讀不到'), false)

  const off = deriveOffice({ projects: [{ id: 'g', title: '課表', ownerBot: 'fitness', stage: 'running' }, { id: 'fam', title: '家庭', ownerBot: 'family', stage: 'assigned' }], decisions: [], totals: { pending: 0 } })
  assert.equal(off.byAgent.fitness.counts.running, 1)
  assert.equal(off.byAgent.fitness.counts.total, 1)
  assert.equal(off.byAgent.family.counts.running, 0)
  assert.equal(off.byAgent.family.counts.waiting, 1)
  assert.equal(off.byAgent.wade, undefined)
  assert.equal(off.unowned, 0)
  assert.equal(officeTeam({ id: 'g', owner_bot: 'fitness' }).find(m => m.role === '負責 Bot').name, 'Wade')
})

test('Nana 島上只介紹身分，Office 身分是 nana，不算 Sam 的專案', () => {
  const nana = ROSTER.find(r => r.id === 'nana')
  const fig = FIGURES.find(f => f.id === 'nana')
  assert.equal(nana.post, '川泱購物 CEO')
  assert.equal(nana.agent, 'nana')
  assert.equal(nana.board, null)
  assert.equal(nana.parent, 'sam')
  assert.equal(HELPERS.includes(nana), false)
  assert.equal(LIVE_FIGS.has('nana'), true)
  assert.equal(canonicalOwnerBot('nana'), 'nana')
  assert.equal(fig.island, 'side')
  assert.equal(fig.zone, 'chuan')
  assert.equal(fig.status, 'wait')
  assert.deepEqual(figureHome(fig), buildingWorld('side', 'chuan'))
  const live = new Proxy({}, { get() { throw new Error('Nana must not read live data') } })
  assert.deepEqual(islandBotCard(fig, live, false), {
    staticInfo: true, name: 'Nana', role: '川泱購物 CEO', intro: 'Nana 是川泱購物的 CEO。',
  })
  const office = deriveOffice({ projects: [{ id: 'p-002', ownerBot: 'sam', stage: 'running' }, { id: 'ny', title: '川泱', ownerBot: 'nana', stage: 'review' }], decisions: [], totals: { pending: 0 } })
  assert.equal(office.byAgent.sam.counts.running, 1)
  assert.equal(office.byAgent.nana.counts.review, 1)
  assert.equal(office.byAgent.nana.counts.running, 0)
  assert.equal(office.unowned, 0)
  assert.equal(officeTeam({ id: 'ny', owner_bot: 'nana' }).find(m => m.role === '負責 Bot').name, 'Nana')
})

test('Emma 在名冊與隱地島人生修練館旁，Office 身分是 english', () => {
  const emma = ROSTER.find(r => r.id === 'emma')
  const fig = FIGURES.find(f => f.id === 'emma')
  assert.equal(emma.name, 'Emma')
  assert.equal(emma.role, '英文小老師')
  assert.equal(emma.group, 'tutor')
  assert.equal(emma.agent, 'english')
  assert.equal(emma.persona, null)
  assert.equal(emma.source, null)
  assert.equal(emma.board, null)
  assert.equal(emma.ownerId, undefined)
  assert.equal(emma.staticInfo, true)
  assert.equal(emma.parent, 'hy')
  assert.equal(emma.island, 'life')
  assert.equal(emma.zone, 'dojo')
  assert.equal(HELPERS.some(h => h.id === 'emma'), false)
  assert.equal(OWNER_BOT_ORDER.includes('emma'), false)
  assert.equal(OWNER_BOT_ORDER.includes('english'), true)
  assert.equal(ownerBotChoices().some(c => c.value === 'english' && c.label === 'Emma'), true)
  assert.equal(ownerBotChoices().some(c => c.value === 'emma'), false)
  assert.equal(canonicalOwnerBot('emma'), '')
  assert.equal(canonicalOwnerBot('english'), 'english')
  assert.equal(LIVE_FIGS.has('emma'), true)
  assert.equal(fig.kind, 'emma')
  assert.equal(fig.island, 'life')
  assert.equal(fig.zone, 'dojo')
  assert.equal(fig.staticInfo, true)
  assert.deepEqual(figureHome(fig), buildingWorld('life', 'dojo'))
  const live = new Proxy({}, { get() { throw new Error('Emma must not read live data') } })
  assert.deepEqual(islandBotCard(fig, live, false), {
    staticInfo: true, name: 'Emma', role: '英文小老師', intro: '英文小老師，在隱地島人生修練館附近。',
  })
  const off = deriveOffice({ projects: [{ id: 'en', title: '英文課', ownerBot: 'english', stage: 'running' }, { id: 'raw', title: '名冊 id 不是身分', ownerBot: 'emma', stage: 'running' }], decisions: [], totals: { pending: 0 } })
  assert.equal(off.byAgent.english.counts.running, 1)
  assert.equal(off.byAgent.hy.counts.total, 0)
  assert.equal(off.byAgent.emma, undefined)
  assert.equal(off.unowned, 1)
  assert.equal(officeTeam({ id: 'en', owner_bot: 'english' }).find(m => m.role === '負責 Bot').name, 'Emma')
  assert.equal(BOT_COLORS.emma, 0x000000)
  assert.equal(BOT_COLORS.emma, BOT_COLORS.hy)
  const mat = new MeshBasicMaterial()
  const mesh = makeBot('emma', mat, null, 'wait')
  assert.equal(mesh.kind, 'emma')
  mesh.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== mat) o.material.dispose() })
  mat.dispose()
})

test('K 組掛在 950157 底下，各自計數，選核心不混進成員卡', () => {
  const ids = ['cw', 'tiffany', 'frank', 'terry']
  const posts = {
    cw: 'K100 電子皮膚 Leader Bot',
    tiffany: 'K100 觸覺計畫含 A+',
    frank: 'K200 AI／FEM／數位雙生',
    terry: 'K300 面板級封裝',
  }
  for (const id of ids) {
    const person = ROSTER.find(r => r.id === id)
    const fig = FIGURES.find(f => f.id === id)
    assert.equal(person.agent, id)
    assert.equal(person.name, id === 'cw' ? 'CW' : id[0].toUpperCase() + id.slice(1))
    assert.equal(person.post, posts[id])
    assert.equal(person.role, posts[id])
    assert.equal(person.intro, posts[id])
    assert.equal(person.parent, 'p950157')
    assert.equal(person.island, 'biz')
    assert.equal(person.zone, 'hq')
    assert.notEqual(person.staticInfo, true, '第二批 8：K 組不再是靜態介紹，島上疊即時狀態')
    assert.match(person.dept, /^K[123]00$/)
    assert.ok(person.spot && Number.isFinite(person.spot.dx) && Number.isFinite(person.spot.dz), '站位偏移')
    assert.equal(person.persona, null)
    assert.equal(person.source, null)
    assert.equal(person.board, null)
    assert.equal(person.kind, id)   // 第二批 6：四人各有自己的造型，不再借 950157
    assert.equal(HELPERS.includes(person), false)
    assert.equal(LIVE_FIGS.has(id), true)
    assert.equal(canonicalOwnerBot(id), id)
    assert.equal(fig.kind, id)
    assert.equal(fig.staticInfo, false)
    assert.equal(fig.dept, person.dept)
    assert.equal(botNameplateText(fig), person.name, '島上名牌只顯示名稱')
    assert.doesNotMatch(botNameplateText(fig), /K[123]00/)
    assert.deepEqual(figureHome(fig), buildingWorld('biz', 'hq'))
    assert.deepEqual(islandBotCard(fig, {}, false), { staticInfo: false }, '走即時卡片（角色＋正在做）')
    assert.equal(officeTeam({ id, owner_bot: id }).find(m => m.role === '負責 Bot').name, person.name)
  }
  const off = deriveOffice({
    projects: [
      { id: 'cw1', title: '電子皮膚', ownerBot: 'cw', stage: 'running' },
      { id: 'tf1', title: '觸覺', ownerBot: 'tiffany', stage: 'review' },
      { id: 'fr1', title: '雙生', ownerBot: 'frank', stage: 'assigned' },
      { id: 'te1', title: '封裝', ownerBot: 'terry', stage: 'done' },
      { id: 'core', title: '950157 自己的', ownerBot: '950157', stage: 'running' },
      { id: 'alias', title: '顯示名不是身分', ownerBot: 'CW', stage: 'running' },
    ],
    decisions: [{ id: 'd-cw', projectId: 'cw1', status: 'open', title: '要不要做' }],
    totals: { pending: 0 },
  })
  assert.equal(off.byAgent.cw.counts.running, 1)
  assert.equal(off.byAgent.cw.counts.total, 1)
  assert.equal(off.byAgent.cw.asks, 1)
  assert.equal(off.byAgent.tiffany.counts.review, 1)
  assert.equal(off.byAgent.frank.counts.waiting, 1)
  assert.equal(off.byAgent.terry.counts.done, 1)
  assert.equal(off.byAgent.terry.counts.running, 0)
  assert.equal(off.byAgent['950157'].counts.running, 1)
  assert.equal(off.byAgent['950157'].counts.total, 1)
  assert.equal(off.byAgent.CW, undefined)
  assert.equal(off.unowned, 1)
  assert.equal(matchesOwnerFilter('cw', '950157'), false)
  assert.equal(matchesOwnerFilter('frank', '950157'), false)
  assert.equal(matchesOwnerFilter('950157', '950157'), true)
  assert.equal(matchesOwnerFilter('terry', 'terry'), true)
  const cw = armyMemberView(ROSTER.find(r => r.id === 'cw'), { loaded: true, byAgent: off.byAgent })
  assert.equal(armyCountText(cw.office, true), '執行中 1・待審 0・完成 0')
  assert.equal(cw.office.total, 1)
  const terry = armyMemberView(ROSTER.find(r => r.id === 'terry'), { loaded: true, byAgent: off.byAgent })
  assert.equal(armyCountText(terry.office, true), '執行中 0・待審 0・完成 1')
})

test('HY 隊長徽章是側邊欄的橘色星，不是藍點', () => {
  assert.equal(LEADER_BADGE_COLOR, 0xf59312)
  const mat = new MeshBasicMaterial()
  const bot = makeBot('hy', mat, null, 'wait')
  const col = bot.mesh.geometry.attributes.color.array
  let blue = 0, orange = 0
  for (let i = 0; i < col.length; i += 3) {
    const r = col[i], g = col[i + 1], b = col[i + 2]
    if (b > 0.45 && b > r * 1.4 && r < 0.45) blue += 1
    if (r > 0.8 && g > 0.2 && g < 0.4 && b < 0.1) orange += 1
  }
  assert.ok(orange > 10, `orange vertices ${orange}`)
  assert.equal(blue, 0)
  bot.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== mat) o.material.dispose() })
  mat.dispose()
})

test('劍心與阿樂在隱地島：黑色圓角五邊形與黑色水滴，沒有 Office 身分，也不是 Atlas 的黑圓球', () => {
  for (const [id, name, zone, kind] of [['jianxin', '劍心', 'dojo', 'jianxin'], ['ale', '阿樂', 'lakeside', 'ale']]) {
    const r = ROSTER.find(x => x.id === id), fig = FIGURES.find(f => f.id === id)
    assert.equal(r.name, name)
    assert.equal(r.island, 'life')
    assert.equal(r.zone, zone)
    assert.equal(r.kind, kind)
    assert.equal(r.parent, 'hy')
    assert.equal(r.agent, null)
    assert.equal(r.staticInfo, true)
    assert.ok(r.intro.length > 0)
    assert.equal(HELPERS.some(h => h.id === id), false)
    assert.equal(OWNER_BOT_ORDER.includes(id), false)
    assert.equal(LIVE_FIGS.has(id), true)
    assert.equal(canonicalOwnerBot(id), '')
    assert.equal(BOT_COLORS[id], 0x000000)
    assert.equal(fig.zone, zone)
    assert.equal(fig.staticInfo, true)
    assert.ok(buildingWorld('life', zone), `${zone} 在隱地島上有建築`)
    const view = armyMemberView(r, { loaded: true })
    assert.equal(view.doing, null)
    assert.equal(view.office, null)
    assert.equal(armyCountText(view.office, true), '—')
  }
  // 三個黑色角色與 Atlas 的圓球是不同的 3D 外形（頂點數、形狀範圍都不同）
  const mat = new MeshBasicMaterial()
  const dims = {}
  for (const k of ['atlas', 'emma', 'jianxin', 'ale']) {
    const bot = makeBot(k, mat, null)
    const g = bot.mesh.geometry; g.computeBoundingBox()
    dims[k] = { n: g.attributes.position.count, w: +(g.boundingBox.max.x - g.boundingBox.min.x).toFixed(3), h: +(g.boundingBox.max.y - g.boundingBox.min.y).toFixed(3) }
    bot.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== mat) o.material.dispose() })
  }
  mat.dispose()
  for (const k of ['emma', 'jianxin', 'ale']) assert.notEqual(dims[k].n, dims.atlas.n, k)
  assert.notEqual(dims.emma.n + ':' + dims.emma.w, dims.jianxin.n + ':' + dims.jianxin.w)
  assert.notEqual(dims.ale.w + ':' + dims.ale.h, dims.jianxin.w + ':' + dims.jianxin.h)
})

test('所有名冊角色都可產生有效、可點選的 3D 模型', () => {
  const mat = new MeshBasicMaterial()
  for (const fig of FIGURES) {
    const bot = makeBot(fig.kind, mat, null)
    const g = bot.mesh.geometry
    assert.ok(g.attributes.position.count > 0, fig.id)
    assert.ok([...g.attributes.position.array].every(Number.isFinite), fig.id)
    assert.ok([...g.attributes.normal.array].every(Number.isFinite), fig.id)
    assert.ok(g.boundingBox.max.y < 0.65 && g.boundingBox.min.y >= 0, fig.id)
    assert.ok(g.boundingBox.max.z > g.boundingBox.min.z, fig.id)
    bot.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== mat) o.material.dispose() })
  }
  mat.dispose()
})

test('mapOffice 帶出 ownerBot', () => {
  assert.equal(office.projects.find(p => p.id === 'a').ownerBot, '950157')
  assert.equal(office.projects.find(p => p.id === 'e').ownerBot, '')
})

test('deriveOffice：狀態與 Bot Office 一致，歸屬看 owner_bot', () => {
  const r = deriveOffice(office)
  assert.equal(r.byAgent['950157'].status, 'ai')
  assert.equal(r.byAgent['950157'].counts.done, 1)
  assert.match(r.byAgent['950157'].doing, /^執行中 1：觸覺手套簡報/)
  assert.equal(r.byAgent.sam.status, 'you')            // 有待你決定的題目
  assert.equal(r.byAgent.sam.asks, 1)
  assert.equal(r.byAgent.family.status, 'ai')           // 待審也算 AI 執行中
  assert.equal(r.byAgent.hy.status, 'wait')
  assert.equal(r.byAgent.hy.counts.waiting, 1)               // 舊資料 returned 讀成規劃中
  assert.equal('returned' in r.byAgent.hy.counts, false)
  assert.equal(r.byAgent.sam.doing, '規劃中 1')
  assert.equal(r.pending, 1)
  assert.equal(r.unowned, 1)                            // 沒有 owner_bot 的專案不算在任何人身上
})

test('deriveOffice：只剩等你的執行中專案改計入待你決定', () => {
  const blocked = mapOffice({
    buildings: [
      { id: 'a', title: '觸覺手套簡報', owner_bot: '950157', stage: 'running' },
      { id: 'p-002', title: '川泱', owner_bot: '950157', stage: 'running', milestones: [{ id: 'M4', step: 'running' }] },
    ],
    decisions: [{ id: 'd1', project: 'p-002', status: 'open', kind: 'intake', authority: 'owner_only', milestone: 'M4', title: '銀角' }],
  }, { cards: [] })
  const row = deriveOffice(blocked).byAgent['950157']
  assert.equal(row.counts.running, 1)
  assert.equal(row.counts.hyDecision, 1)
  assert.equal(row.status, 'you')
  assert.match(row.doing, /^執行中 1/)
  assert.doesNotMatch(row.doing, /執行中 2/)
})

test('負責 Bot 篩選依核心分組，選核心不含組員', () => {
  const groups = ownerBotGroups()
  assert.deepEqual(groups.map(group => [group.lead.value, group.members.map(member => member.value)]), [
    ['sam', ['nana']],
    ['family', ['fitness']],
    ['950157', ['cw', 'tiffany', 'frank', 'terry']],
    ['hy', ['english']],
  ])
  assert.deepEqual(groups.map(group => [group.lead.label, group.members.map(member => member.label)]), [
    ['Sam', ['Nana']],
    ['小因', ['Wade']],
    ['950157', ['CW', 'Tiffany', 'Frank', 'Terry']],
    ['HY', ['Emma']],
  ])
  assert.equal(groups.some(group => group.lead.value === 'atlas' || group.members.some(member => member.value === 'atlas')), false)
  assert.equal(matchesOwnerFilter('english', 'hy'), false)
  assert.equal(matchesOwnerFilter('hy', 'hy'), true)
  assert.equal(matchesOwnerFilter('fitness', 'family'), false)
  assert.equal(matchesOwnerFilter('nana', 'sam'), false)
  assert.equal(matchesOwnerFilter('nana', 'nana'), true)
  assert.equal(matchesOwnerFilter('english', 'all'), true)
  assert.equal(matchesOwnerFilter('cw', '950157'), false)
  assert.equal(matchesOwnerFilter('950157', '950157'), true)
  assert.equal(matchesOwnerFilter('tiffany', 'tiffany'), true)
  const home = readFileSync(new URL('../src/pages/OfficeHome.jsx', import.meta.url), 'utf8')
  assert.match(home, /ownerBotGroups\(\)/)
  assert.match(home, /matchesOwnerFilter\(ownerOf\(p\), bot\)/)
  assert.match(home, /ao-owner-group/)
  assert.doesNotMatch(home, /atlas/i)
})

test('deriveOffice：沒有資料就是空，不編造', () => {
  const r = deriveOffice(null)
  assert.deepEqual(r.byAgent, {}); assert.equal(r.pending, null)
  assert.equal(deriveOffice({ projects: [], decisions: [], totals: { pending: 0 } }).byAgent.hy.doing, '名下還沒有專案')
})

test('deriveTodos：依來源算逾期與今日', () => {
  const list = [
    { _source: 'HY', due: '2026/10/23' }, { _source: 'HY', due: '2026-10-25' }, { _source: 'Sam', due: '2026-10-25' },
    { _source: '家庭', due: '2026/10/28' }, { _source: '950157', due: '' },
  ]
  const r = deriveTodos(list, '2026-10-25')
  assert.deepEqual(r.hy, { overdue: 1, today: 1 })
  assert.deepEqual(r.sam, { overdue: 0, today: 1 })
  assert.deepEqual(r.family, { overdue: 0, today: 0 })
  assert.deepEqual(deriveTodos(null, '2026-10-25'), {})
})

test('deriveRunners：runner 合併到三位執行者小人', () => {
  const r = deriveRunners({ runners: {
    'gpt-chat': { running: 1, ready: 2, inferred: 0, current: '整理文獻摘要' },
    'chatgpt-work': { running: 0, ready: 1, inferred: 1, current: null },
    'claude-review': { running: 0, ready: 0, inferred: 0, current: null },
    grok: { running: 2, ready: 0, inferred: 2, current: '跑測試' },
  } })
  assert.equal(r.gpt.status, 'ai'); assert.equal(r.gpt.doing, '整理文獻摘要（1 件執行中、3 件排隊）'); assert.equal(r.gpt.inferred, true)
  assert.equal(r.claude.status, 'wait'); assert.equal(r.claude.doing, '目前沒有工作')
  assert.equal(r.grokbuild.status, 'ai'); assert.equal(r.grokbuild.doing, '跑測試（2 件執行中）')
  assert.equal(r.atlas, undefined)
})

test('deriveRunners：沒有資料就是空物件；未知 runner 忽略', () => {
  assert.deepEqual(deriveRunners(null), {})
  const r = deriveRunners({ runners: { 'lane:CODEX': { running: 5, ready: 0 }, 'owner-bot:hy': { running: 1 } } })
  assert.equal(r.gpt.status, 'wait'); assert.equal(r.claude.status, 'wait')
})

test('LIVE_FIGS：名冊全員都接活動燈號', () => {
  for (const id of ['hy', 'p950157', 'xiaoyin', 'sam', 'atlas', 'cw', 'tiffany', 'frank', 'terry', 'gpt', 'claude', 'grokbuild', 'emma', 'wade', 'nana', 'jianxin', 'ale', 'vita', 'buffett']) assert.ok(LIVE_FIGS.has(id), id)
  assert.ok(!Object.values(RUNNER_FIG).includes('atlas'))   // Atlas 不再對應任何工作通道
  assert.equal(RUNNER_FIG['chatgpt-work'], 'gpt')
})

test('deriveSummary：系統異常數等於 Atlas 未通過的檢查', () => {
  const now = Date.parse('2026-10-25T04:00:00Z')
  const hrs = n => new Date(now - n * 3600e3).toISOString()
  const fresh = { office: { updatedAt: hrs(2), stale: false }, officeEmpty: false, failed: {}, todoFailed: false, unowned: 0, loaded: true }

  const ok = deriveSummary({ pending: 4, ...fresh }, now)
  assert.equal(ok.needsYou, 4)
  assert.equal(ok.systemIssues, 0)
  assert.deepEqual(ok.systemReasons, [])

  assert.deepEqual(deriveSummary({ pending: null, loaded: false }, now), { needsYou: null, systemIssues: null, systemReasons: [] })

  // Office 更新較慢時，保留資料提醒，不計為讀取失敗。
  const staleOffice = { updatedAt: hrs(25), stale: false }
  const stale = deriveSummary({ pending: 0, ...fresh, office: staleOffice }, now)
  const staleAtlas = deriveAtlas({ ...fresh, office: staleOffice }, now)
  assert.equal(staleAtlas.attention.length, 0)
  assert.equal(stale.systemIssues, 0)
  assert.match(staleAtlas.reminder, /25 小時無更新/)

  // 讀取失敗已在 Atlas 檢查內。狀態列用 attention 的數量，不再把 failedCount 加一次。
  const failed = { office: true, memory: true }
  const read = deriveSummary({ pending: 0, ...fresh, failed, todoFailed: true }, now)
  const readAtlas = deriveAtlas({ ...fresh, failed, todoFailed: true }, now)
  const failedCount = Object.values(failed).filter(Boolean).length + 1
  assert.equal(read.systemIssues, readAtlas.attention.length)
  assert.deepEqual(read.systemReasons, readAtlas.attention.map(item => item.text))
  assert.notEqual(read.systemIssues, readAtlas.attention.length + failedCount)
  const readLines = read.systemReasons.filter(text => text.includes('讀取失敗'))
  assert.equal(readLines.length, readAtlas.attention.filter(item => item.text.includes('讀取失敗')).length)
  assert.ok(readLines.length >= 1)

  // 呼叫端已帶入同一份 attention 時，旁邊的 failed 旗標不會再加進去。
  const shared = deriveSummary({ pending: 0, loaded: true, attention: readAtlas.attention, failed, todoFailed: true }, now)
  assert.equal(shared.systemIssues, readAtlas.attention.length)
})

test('deriveAttention：問題→紅、待你確認→琥珀、個人待辦→藍、無事→不顯示', () => {
  const now = Date.parse('2026-10-25T01:00:00Z'), day = n => new Date(now - n * 86400e3).toISOString()
  assert.deepEqual(deriveAttention(null), { level: null, reasons: [], items: [] })
  assert.equal(deriveAttention({ status: 'wait', office: { asks: 0, returned: 0 }, todos: { overdue: 0, today: 0 }, memory: { memory_last: day(1) } }, now).level, null)
  const you = deriveAttention({ status: 'you', office: { asks: 2, returned: 0 }, todos: { overdue: 0, today: 1 } }, now)
  assert.equal(you.level, 'you'); assert.deepEqual(you.reasons, ['待你確認 2 件', '今日待辦 1 件'])
  assert.equal(you.items.find(i => i.text.startsWith('今日待辦')).level, 'todo')
  assert.deepEqual(todoMarker(you), { alert: 'you', todoDot: true })
  const onlyTodo = deriveAttention({ status: 'wait', todos: { overdue: 1, today: 0 } }, now)
  assert.equal(onlyTodo.level, 'todo')
  assert.deepEqual(todoMarker(onlyTodo), { alert: 'todo', todoDot: false })
  assert.equal(deriveAttention({ status: 'wait', office: { returned: 1 } }, now).level, null)   // 退回不再亮紅
  const stale = deriveAttention({ status: 'wait', memory: { memory_last: day(25) } }, now)
  assert.equal(stale.level, 'bad'); assert.deepEqual(stale.reasons, ['長期記憶 25 天沒更新'])
  assert.equal(deriveAttention({ status: 'bad' }, now).level, 'bad')
  const both = deriveAttention({ status: 'you', todos: { overdue: 1, today: 0 }, memory: { memory_last: day(25) } }, now)
  assert.equal(both.level, 'bad')   // 系統問題仍優先於個人待辦
  assert.equal(todoMarker(both).todoDot, true)
  assert.equal(deriveAttention({ status: 'you', todos: { overdue: 1, today: 0 } }, now).level, 'you')
  assert.deepEqual(todoMarker(deriveAttention(null)), { alert: null, todoDot: false })
})

test('deriveAttention：items 帶層級與去處，供卡片列出原因', () => {
  const a = deriveAttention({ status: 'you', office: { asks: 1, returned: 1 }, todos: { overdue: 2, today: 0 } })
  assert.deepEqual(a.items.map(i => [i.level, i.text, i.go]), [['todo', '逾期待辦 2 件', 'board'], ['you', '待你確認 1 件', 'office']])
  assert.deepEqual(todoMarker(a), { alert: 'you', todoDot: true })
})

test('deriveAtlas：系統健康清單；有異常就是紅、全部正常是待命', async () => {
  const { deriveAtlas, deriveAttention: attn } = await import('../src/life-island/worldData.js')
  const now = Date.parse('2026-10-25T04:00:00Z'), hrs = n => new Date(now - n * 3600e3).toISOString()
  const base = { office: { updatedAt: hrs(2), stale: false }, officeEmpty: false, failed: {}, todoFailed: false, unowned: 0, loaded: true }
  const ok = deriveAtlas(base, now)
  assert.equal(ok.status, 'wait'); assert.deepEqual(ok.attention, []); assert.equal(ok.checks.length, 5); assert.ok(ok.checks.every(c => c.ok))
  assert.equal(deriveAtlas({ ...base, loaded: false }, now).checks.length, 0)
  const old = deriveAtlas({ ...base, office: { updatedAt: hrs(30), stale: false } }, now)
  assert.equal(old.status, 'wait'); assert.match(old.reminder, /30 小時無更新/)
  assert.equal(deriveAtlas({ ...base, unowned: 2 }, now).attention[0].text, '專案歸屬：2 個專案沒有指定 owner_bot')
  const failed = deriveAtlas({ ...base, failed: { office: true, memory: true, runners: true }, todoFailed: true }, now)
  assert.equal(failed.attention.length, 3)
  assert.equal(failed.status, 'bad')
  assert.equal(deriveAtlas({ ...base, office: null, officeEmpty: true }, now).status, 'wait')
  // 紅色提醒標與卡片共用同一份項目
  const a = attn({ status: 'bad', attention: failed.attention }, now)
  assert.equal(a.level, 'bad'); assert.equal(a.items, failed.attention)
})

test('K 組四人的外型與顏色依 Grok Bot 側邊欄頭像：同一個藍、輪廓各自不同、都做得出 3D', () => {
  const mat = new MeshBasicMaterial()
  const sizes = {}
  for (const id of ['cw', 'tiffany', 'frank', 'terry']) {
    assert.equal(BOT_COLORS[id], BOT_COLORS.p950157, id + ' 跟 950157 同一個藍')
    const bot = makeBot(id, mat, null, 'wait')
    assert.equal(bot.kind, id)
    const box = new Box3().setFromObject(bot.mesh)
    sizes[id] = [box.max.x - box.min.x, box.max.y - box.min.y].map(v => Math.round(v * 1000) / 1000).join('x')
    bot.root.traverse(o => { if (o.geometry) o.geometry.dispose() })
  }
  assert.equal(new Set(Object.values(sizes)).size, 4, '四個輪廓的外框各不相同：' + JSON.stringify(sizes))
  mat.dispose()
})

test('第二批 8：K 組四人的島上站位彼此錯開，且與 950157 不同；Wade／Nana／Emma 仍是靜態', () => {
  const ks = ROSTER.filter(r => r.group === 'kteam')
  assert.equal(ks.length, 4)
  const spots = ks.map(r => r.spot)
  for (let i = 0; i < spots.length; i++) {
    assert.ok(Math.hypot(spots[i].dx, spots[i].dz) > 0.5, ks[i].id + ' 不在 950157 腳下')
    for (let j = i + 1; j < spots.length; j++) assert.ok(Math.hypot(spots[i].dx - spots[j].dx, spots[i].dz - spots[j].dz) >= 1.2, '站位錯開')
  }
  assert.deepEqual(['K100', 'K100', 'K200', 'K300'], ['cw', 'tiffany', 'frank', 'terry'].map(id => ROSTER.find(r => r.id === id).dept))
  for (const id of ['wade', 'nana', 'emma']) { assert.equal(FIGURES.find(f => f.id === id).staticInfo, true); assert.equal(LIVE_FIGS.has(id), true) }
})

test('Life 島名牌只顯示名稱，不把 K100／K200／K300 接到 CW、Tiffany、Frank、Terry 後面', () => {
  const src = readFileSync(new URL('../src/life-island/scene.js', import.meta.url), 'utf8')
  assert.match(src, /botNameplateText/)
  assert.doesNotMatch(src, /p\.name \+ '・' \+ p\.dept/)
  assert.doesNotMatch(src, /p\.name \+ '（' \+ p\.dept/)
  for (const [id, name] of [['cw', 'CW'], ['tiffany', 'Tiffany'], ['frank', 'Frank'], ['terry', 'Terry']]) {
    assert.equal(botNameplateText(FIGURES.find(f => f.id === id)), name)
  }
})
test('第二批 8：K 組有 open 決策 → you（停在原地），沒專案 → 名下還沒有專案', async () => {
  const { armyMemberView } = await import('../src/botRoster.js')
  const off = deriveOffice({ projects: [{ id: 'tf1', title: '觸覺', ownerBot: 'tiffany', stage: 'running' }], decisions: [{ id: 'd1', projectId: 'tf1' }] })
  assert.equal(off.byAgent.tiffany.status, 'you')
  const v = armyMemberView(ROSTER.find(r => r.id === 'tiffany'), { byAgent: off.byAgent, loaded: true })
  assert.equal(v.status, 'you')
  assert.match(v.doing, /執行中/)
  const none = armyMemberView(ROSTER.find(r => r.id === 'frank'), { byAgent: {}, loaded: true })
  assert.equal(none.doing, '名下還沒有專案')
})


test('個人待辦零逾期時，Office 仍按未結案專案計數，排除已完成、取消及今天到期', () => {
  const today = '2026-12-17'
  const late = { id: 'm1', due: '2026/12/11', status: 'running' }
  const mapped = mapOffice({ buildings: [
    { id: 'one', stage: 'running', milestones: [late, { ...late, id: 'm2' }] },
    { id: 'two', stage: 'running', milestones: [{ ...late, step: 'done' }, { ...late, due: today }] },
    { id: 'closed', stage: 'done', milestones: [late] },
    { id: 'cancel', stage: 'assigned', milestones: [{ ...late, status: 'cancelled' }] },
  ], decisions: [{ id: 'd', project: 'one', status: 'open' }] })
  assert.equal(deriveTodos([], today).hy.overdue, 0)
  assert.deepEqual(overdueProjects(mapped.projects, today).map(p => p.id), ['one'])
  assert.equal(deriveOffice(mapped).pending, 1)
  assert.equal(deriveOffice({ ...mapped, totals: { needsYou: 1, pending: 2 } }).pending, 1)
  assert.equal(overdueProjects(null, today), null)
  assert.deepEqual(overdueProjects([], today), [])
})

test('Office 24 小時無更新是資料提醒，快取或讀取失敗保留最後成功時間', () => {
  const lastCheckedAt = '2026-12-17T00:00:00Z'
  const now = Date.parse(lastCheckedAt)
  const office = { updatedAt: '2026-12-16T00:00:00Z', lastCheckedAt }
  const normal = deriveAtlas({ office }, now)
  assert.equal(normal.attention.length, 0)
  assert.match(normal.reminder, /24 小時無更新/)
  assert.equal(normal.service, '讀取正常')
  assert.equal(deriveAtlas({ office }, now - 1).reminder, null)
  for (const info of [{ office: { ...office, stale: true } }, { office, failed: { office: true } }]) {
    const check = deriveAtlas(info, now)
    assert.equal(check.attention.length, 1)
    assert.equal(check.lastCheckedAt, lastCheckedAt)
    assert.equal(check.status, 'bad')
  }
})
