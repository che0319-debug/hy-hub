import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  fetchDiaryApi, fetchNpcStageApi, fetchRpgStateApi, postCityMediaApi, postLifeLogTranscribeApi,
} from '../src/hy-city/cityApi.mjs'
import { fallbackNpcStage, normalizeNpcStage } from '../src/hy-city/npcStage.mjs'
import { applyXpDelta, fallbackRpgState, normalizeRpgState, unclaimedEggs, xpToastText } from '../src/hy-city/rpgState.mjs'
import { diaryFullLines, diaryPreviewLines, fallbackDiary, normalizeDiary } from '../src/hy-city/diary.mjs'
import { streetWaypoints } from '../src/hy-city/walkPath.mjs'
import { wishFromRemote } from '../src/hy-city/wishlistRemote.mjs'
import { buildUserNotePayload, normalizeLifeLogItem } from '../src/hy-city/lifeLog.mjs'

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

test('npc-stage／rpg-state／diary 404 時降級，不丟錯', async () => {
  const ctx = { fetchImpl: async () => jsonResponse({}, 404), base: 'https://example.test' }
  assert.equal((await fetchNpcStageApi({ date: '2026-12-27' }, ctx)).missing, true)
  assert.equal((await fetchRpgStateApi({ date: '2026-12-27' }, ctx)).missing, true)
  assert.equal((await fetchDiaryApi({ date: '2026-12-27' }, ctx)).missing, true)
  const npcs = normalizeNpcStage({ missing: true }, '2026-12-27')
  assert.ok(npcs.npcs.length >= 2 && npcs.npcs.length <= 4)
  assert.equal(fallbackNpcStage('2026-12-27').source, 'fallback')
  const rpg = normalizeRpgState({ missing: true }, '2026-12-27')
  assert.equal(rpg.xp.capability.value, 0)
  assert.equal(fallbackRpgState().world_state.weather, 'sunny')
  const diary = normalizeDiary({ missing: true }, { date: '2026-12-27', lifeLogs: [{ id: '1', date: '2026-12-27', title: '夜咖啡' }] })
  assert.equal(diary.missing, true)
  assert.ok(diaryPreviewLines(diary).length >= 1)
})

test('NPC 舞台只留 2 到 4 位，並對上心情與圖卡', () => {
  const live = normalizeNpcStage({
    date: '2026-12-27',
    source: 'default',
    npcs: [
      {
        bot_id: 'jianxin', name: '劍心', landmark: 'lake', mood: 'proud', bubble: '今日心法',
        dialogue: '湖邊風剛好。', quick_replies: [{ id: 'jx-quote', label: '收心法', reply: '劍心把今日心法輕輕放到你手心。' }],
        deep_chat_hint: '想聽完整心法，可以去私訊劍心。',
        feature_card: { card_type: 'daily_quote', title: '劍心每日圖卡', quote: '先完成一件小事，再談遠方。', image_url: null },
      },
      { bot_id: '950157', name: '950157', landmark: 'tech_park', mood: 'focused', bubble: '本業中', dialogue: '園區的燈還亮著。', quick_replies: [{ id: 'job-focus', label: '收到', reply: '專注這一檔就好。' }] },
      { bot_id: 'vita', name: 'Vita', landmark: 'wellness', mood: 'teasing', bubble: '先喝水', dialogue: '留十分鐘給自己。', quick_replies: [{ id: 'vita-care', label: '去做保養', reply: '慢慢來。' }] },
    ],
  })
  assert.equal(live.npcs.length, 3)
  assert.equal(live.npcs[0].landmark, 'park')
  assert.equal(live.npcs[0].mood, 'proud')
  assert.equal(live.npcs[0].feature_card.title, '劍心每日圖卡')
  assert.equal(live.npcs[1].bot_id, 'p950157')
})

test('經驗條可加上隨手記與支線完成的 xp_delta', () => {
  const start = normalizeRpgState({
    xp: {
      capability: { value: 4, progress_pct: 10, rank_label: '見習冒險者', weekly_cap: 40 },
      experience: { value: 6, progress_pct: 15, rank_label: '見習冒險者', weekly_cap: 40 },
    },
    world_state: { weather: 'light_rain', gym_cobweb: true, status_line: '小雨剛好把街道洗亮。' },
    easter_eggs: [{ egg_id: 'chest:2026-12-27', type: 'daily_chest', title: '角落閃光寶箱', description: '一句旁白', claimed: false }],
    diary_ready: true,
  })
  const afterNote = applyXpDelta(start.xp, { experience: 1, capability: 0 })
  assert.equal(afterNote.experience.value, 7)
  const afterQuest = applyXpDelta(afterNote, { experience: 2, capability: 1 })
  assert.equal(afterQuest.capability.value, 5)
  assert.equal(xpToastText({ experience: 1 }), '體驗 +1')
  assert.equal(xpToastText({ experience: 2, capability: 1 }), '體驗 +2、能力 +1')
  assert.equal(unclaimedEggs(start.easter_eggs).length, 1)
  assert.equal(start.world_state.gym_cobweb, true)
})

test('日記預覽兩行、完整最多五句，許願可讀 completed', () => {
  const diary = normalizeDiary({
    date: '2026-12-27',
    has_entry: true,
    summary: '今天走進城市。湖邊風很輕。晚上把足跡收成日記。還去喝了咖啡。最後回家。多出來的一句。',
    highlights: ['夜咖啡'],
    user_note: '我想把今天留住。',
    user_notes: ['我想把今天留住。'],
    preview: { life_logs: [{ id: '1', title: '夜咖啡', photo_url: '/api/hy-city/media/abc' }], photo_count: 1, log_count: 1 },
  })
  assert.equal(diaryPreviewLines(diary).length, 2)
  assert.ok(diaryFullLines(diary).length <= 5)
  const wish = wishFromRemote({ id: 'w1', title: '湖邊散步', completed: true, status: 'done', location: 'lake' })
  assert.equal(wish.completed, true)
  const log = normalizeLifeLogItem({ id: 'n1', title: '夜咖啡', photo_url: '/p', media_id: 'abc' })
  assert.equal(log.photo_url, '/p')
  const payload = buildUserNotePayload({ text: '夜咖啡', date: '2026-12-27', media_id: 'abc', photo_url: '/p' })
  assert.equal(payload.media_id, 'abc')
})

test('點地標會走出街道折點，畫面拿掉底部輸入列並接上 RPG 元件', () => {
  const hops = streetWaypoints([38, 41.5], [66, 64.5])
  assert.ok(hops.length >= 1)
  const map = readFileSync(new URL('../src/hy-city/CityMap.jsx', import.meta.url), 'utf8')
  const mobile = readFileSync(new URL('../src/hy-city/MobileHyCity.jsx', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  const api = readFileSync(new URL('../src/api.js', import.meta.url), 'utf8')
  assert.equal(map.includes('顯示全部 Bot'), false)
  assert.match(map, /is-npc/)
  assert.match(map, /hc-chest/)
  assert.match(map, /streetWaypoints/)
  assert.match(mobile, /RpgHud/)
  assert.match(mobile, /DiaryCard/)
  assert.match(mobile, /SideQuestList/)
  assert.equal(mobile.includes('隨手記一句'), false)
  assert.match(page, /LifeLogDrawer/)
  assert.match(page, /RpgDialog/)
  assert.match(page, /FeatureCard/)
  assert.match(page, /fetchNpcStage/)
  assert.match(page, /completed: true|\{ completed \}/)
  assert.match(api, /\/api\/hy-city\/npc-stage|fetchNpcStageApi/)
  assert.match(api, /fetchRpgStateApi/)
  assert.match(api, /postLifeLogTranscribeApi/)
})

test('媒體與轉寫 API 失敗時把繁中訊息丟出', async () => {
  await assert.rejects(
    () => postCityMediaApi({ image_base64: 'xx', content_type: 'image/png' }, {
      fetchImpl: async () => jsonResponse({ message: '照片太大' }, 400),
      base: 'https://example.test',
    }),
    /照片太大/,
  )
  await assert.rejects(
    () => postLifeLogTranscribeApi({ audio_base64: 'xx', filename: 'clip.webm', content_type: 'audio/webm' }, {
      fetchImpl: async () => jsonResponse({ message: '目前沒有可用的語音轉寫金鑰，請改用文字隨手記' }, 503),
      base: 'https://example.test',
    }),
    /語音轉寫金鑰/,
  )
})
