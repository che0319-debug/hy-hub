import test from 'node:test'
import assert from 'node:assert/strict'
import { ROSTER } from '../src/botRoster.js'
import { FIGURES, buildingWorld, figureHome } from '../src/life-island/data.js'
import { BOT_COLORS, makeBot } from '../src/life-island/bots.js'
import { MeshBasicMaterial, Box3 } from 'three'
import {
  activityIdOf, applyKActivity, botActivity, bubbleText, chatHref, mergeLiveWithActivity,
  normalizeActivity, pickBubbleIds, recencyLabel, recencyTone, sourceLabel,
} from '../src/life-island/islandActivity.mjs'

const sample = {
  updated_at: '2026-12-26T04:26:20Z',
  bots: {
    hy: { id: 'hy', name: 'HY', last_at: '2026-12-26T03:00:00Z', text: 'HY: 核准專案結案', source: 'office', recency: 'active', active: true, recent: [{ at: '2026-12-26T03:00:00Z', text: 'HY: 核准專案結案', source: 'office' }] },
    family: { id: 'family', name: '小因', last_at: '2026-12-26T02:00:00Z', text: '小因 更新了今日記憶', source: 'memory', recency: 'active', active: true, recent: [] },
    '950157': { id: '950157', name: '950157', last_at: '2026-12-25T02:00:00Z', text: '950157 交件', source: 'office', recency: 'recent', active: false, recent: [] },
    vita: { id: 'vita', name: 'Vita', last_at: null, text: '目前沒有新動態', source: null, recency: 'idle', active: false, recent: [] },
    buffett: { id: 'buffett', name: 'Buffett', last_at: '2026-12-26T01:00:00Z', text: 'Buffett 更新了七維「財務」', source: 'life_goals', recency: 'active', active: true, recent: [{ at: '2026-12-26T01:00:00Z', text: 'Buffett 更新了七維「財務」', source: 'life_goals' }] },
    wade: { id: 'wade', name: 'Wade', last_at: '2026-12-26T00:10:00Z', text: 'Wade 開聊', source: 'feed', recency: 'active', active: true, recent: [] },
    claude: { id: 'claude', name: 'Claude', last_at: '2026-12-26T03:10:00Z', text: 'Claude 執行中：整理', source: 'office', recency: 'active', active: true, recent: [] },
  },
}

test('活動流：名冊 id 對到後端 family／950157，失敗資料回 null', () => {
  assert.equal(activityIdOf('xiaoyin'), 'family')
  assert.equal(activityIdOf('p950157'), '950157')
  assert.equal(activityIdOf('vita'), 'vita')
  assert.equal(normalizeActivity(null), null)
  assert.equal(normalizeActivity({}), null)
  const act = normalizeActivity(sample)
  assert.equal(botActivity(act, 'xiaoyin').name, '小因')
  assert.equal(botActivity(act, 'p950157').recency, 'recent')
  assert.equal(botActivity(act, 'vita').recency, 'idle')
})

test('活動流：待你確認優先，其餘依 recency 亮燈；閒置不冒泡', () => {
  const act = normalizeActivity(sample)
  const you = mergeLiveWithActivity({ status: 'you', doing: '待你確認 1 件' }, botActivity(act, 'hy'))
  assert.equal(you.status, 'you')
  assert.equal(you.recency, 'active')
  const wade = mergeLiveWithActivity({ status: 'wait', doing: null }, botActivity(act, 'wade'))
  assert.equal(wade.status, 'done')
  assert.equal(wade.recencyLabel, '24小時內活躍')
  assert.equal(recencyTone('recent'), 'ai')
  assert.equal(recencyLabel('idle'), '閒置')
  assert.equal(bubbleText(botActivity(act, 'vita')), '')
  assert.match(bubbleText(botActivity(act, 'hy')), /核准專案結案/)
  const ids = pickBubbleIds([
    { id: 'hy', ...botActivity(act, 'hy') },
    { id: 'vita', ...botActivity(act, 'vita') },
    { id: 'wade', ...botActivity(act, 'wade') },
    { id: 'buffett', ...botActivity(act, 'buffett') },
    { id: 'claude', ...botActivity(act, 'claude') },
  ], { limit: 3, offset: 0 })
  assert.equal(ids.length, 3)
  assert.equal(ids.includes('vita'), false)
  assert.equal(sourceLabel('office'), 'Bot Office')
  assert.equal(sourceLabel('feed'), '開聊')
})

test('Vita 在棲園島小因附近，Buffett 在金融島 Sam 附近，造型與鄰近小人不同', () => {
  const vita = ROSTER.find(r => r.id === 'vita')
  const buffett = ROSTER.find(r => r.id === 'buffett')
  assert.equal(vita.parent, 'xiaoyin')
  assert.equal(vita.island, 'family')
  assert.equal(vita.grokBotId, '945640bc-d3e8-4b4e-b41e-6833130f08b4')
  assert.equal(buffett.parent, 'sam')
  assert.equal(buffett.island, 'side')
  assert.equal(buffett.grokBotId, 'aaecf486-8b9c-4083-87da-ced5d506bdc7')
  assert.equal(chatHref(vita), 'https://grok.com/bot/945640bc-d3e8-4b4e-b41e-6833130f08b4')
  assert.notEqual(BOT_COLORS.vita, BOT_COLORS.xiaoyin)
  assert.notEqual(BOT_COLORS.vita, BOT_COLORS.wade)
  assert.notEqual(BOT_COLORS.buffett, BOT_COLORS.sam)
  assert.notEqual(BOT_COLORS.buffett, BOT_COLORS.nana)
  const figV = FIGURES.find(f => f.id === 'vita')
  const figB = FIGURES.find(f => f.id === 'buffett')
  assert.deepEqual(figureHome(figV), buildingWorld('family', 'home'))
  assert.deepEqual(figureHome(figB), buildingWorld('side', 'sidehq'))
  assert.ok(vita.spot && Math.hypot(vita.spot.dx, vita.spot.dz) > 1.5, 'Vita 不站在小因腳下')
  assert.ok(buffett.spot && Math.hypot(buffett.spot.dx, buffett.spot.dz) > 1.5, 'Buffett 不站在 Sam 腳下')
  const mat = new MeshBasicMaterial()
  for (const kind of ['vita', 'buffett', 'xiaoyin', 'sam']) {
    const bot = makeBot(kind, mat, null)
    const box = new Box3().setFromObject(bot.mesh)
    assert.ok(box.max.y > box.min.y, kind)
    bot.root.traverse(o => { if (o.geometry) o.geometry.dispose() })
  }
  mat.dispose()
})

test('K 組活動流：待你確認仍走會議室狀態，其餘改 recency', () => {
  const view = applyKActivity([
    { key: 'cw', status: 'you', statusLabel: '待你確認', detail: '1 件等你確認' },
    { key: 'tiffany', status: 'wait', statusLabel: '待命', detail: '名下還沒有專案' },
  ], normalizeActivity({
    bots: {
      cw: { id: 'cw', recency: 'active', text: 'CW 交件', recent: [] },
      tiffany: { id: 'tiffany', recency: 'recent', text: 'Tiffany 更新專案', recent: [] },
    },
  }))
  assert.equal(view[0].status, 'you')
  assert.equal(view[1].status, 'ai')
  assert.equal(view[1].recencyLabel, '近3天有動態')
})
