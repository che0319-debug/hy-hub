import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ROSTER } from '../src/botRoster.js'
import { BOT_COLORS } from '../src/life-island/bots.js'
import { cityBots, cityCast, heroCast, botColor } from '../src/hy-city/cast.mjs'
import { findGaps, findExploreGaps, findNightRest, gapThresholdMin } from '../src/hy-city/gaps.mjs'
import {
  addDraft, addWish, autoReturnUnfinished, containsFailLabel, loadDrafts, loadWishlist,
  memoryStore, returnDraftToWishlist,
} from '../src/hy-city/wishlist.mjs'
import { fallbackWeather, parseWeather, weatherKind } from '../src/hy-city/weather.mjs'
import { detectFestival } from '../src/hy-city/festivals.mjs'
import { buildDailyRecap } from '../src/hy-city/recap.mjs'
import { parseHeroCommand } from '../src/hy-city/commands.mjs'
import { inferLandmark, inferBot } from '../src/hy-city/landmarks.mjs'
import { normalizeWeekPayload, trailStops } from '../src/hy-city/schedule.mjs'
import { pickMapPings, cityActivityFromPayload, emptyActivity } from '../src/hy-city/activity.mjs'
import { heroExpression, liveHeroLine } from '../src/hy-city/mood.mjs'
import { weekLifeBars, weekHighlight, countLifeDomains } from '../src/hy-city/progress.mjs'
import { isEmptySlotEvent, isDailyRoutineEvent, withoutEmptySlots, highlightEvents } from '../src/hy-city/filters.mjs'
import { clusterOverlaps, pickPrimaryEvent } from '../src/hy-city/conflicts.mjs'
import { assignGapRecommendations, dayTheme, nextSevenHighlights, recommendForGap, weekRhythmGaps } from '../src/hy-city/weekTheme.mjs'
import { layoutAdventureNodes, lanesOverlap, nodeAnchor, timelinePct, walkedPct, TL_HOURS, timedTimelineEvents } from '../src/hy-city/timeline.mjs'
import {
  buildRecDetail, loadRecState, markRecAgreed, markRecCancelled, nextPendingId,
  pendingRecIds, saveRecSuggestion,
} from '../src/hy-city/recReview.mjs'
import { heatEdges, trailSpots } from '../src/hy-city/scenes.mjs'
import {
  dailyMapCandidates, dailyMapLabel, isoWeekId, resolveDailyMap, weeklyMapCandidates, weeklyMapLabel,
} from '../src/hy-city/mapSlot.mjs'
import { dayHasConflict, dayRhythm, domainHours, isFutureGap, weekBalance, weekDailyFreeHours, weekRhythmLine } from '../src/hy-city/lifeStats.mjs'

test('角色一致：HY 是主角，Bot 全來自名冊，不另創角色', () => {
  const hero = heroCast()
  assert.equal(hero.id, 'hy')
  assert.equal(hero.name, 'HY')
  const bots = cityBots()
  assert.equal(bots.length, ROSTER.length - 1)
  assert.equal(cityCast().length, ROSTER.length)
  assert.ok(bots.some(b => b.id === 'vita'))
  assert.ok(bots.some(b => b.id === 'buffett'))
  assert.equal(bots.some(b => b.id === 'hy'), false)
  assert.equal(botColor('p950157'), '#2D85F7')
  assert.equal(botColor('vita'), '#3CB8A8')
  assert.notEqual(botColor('hy'), '#000000')
  assert.equal('#' + BOT_COLORS.p950157.toString(16).padStart(6, '0'), '#2d85f7')
})

test('金色 ? 空檔：平日連續空白 >= 2 小時才亮', () => {
  assert.equal(gapThresholdMin('2026-12-23'), 120) // 週三
  const short = findGaps([{ start: '09:00', end: '10:00' }, { start: '11:30', end: '12:30' }], '2026-12-23')
  assert.equal(short.some(g => g.start === '10:00' && g.end === '11:30'), false)
  const ok = findGaps([{ start: '09:00', end: '10:00' }, { start: '12:00', end: '13:00' }], '2026-12-23')
  const gap = ok.find(g => g.start === '10:00' && g.end === '12:00')
  assert.ok(gap)
  assert.equal(gap.gold, true)
  assert.equal(gap.mark, '?')
  assert.equal(gap.minutes, 120)
})

test('金色 ? 空檔：週末要連續空白 >= 3 小時', () => {
  assert.equal(gapThresholdMin('2026-12-26'), 180) // 週六
  const twoHalf = findGaps([{ start: '09:00', end: '10:00' }, { start: '12:30', end: '13:30' }], '2026-12-26')
  assert.equal(twoHalf.some(g => g.start === '10:00'), false)
  const three = findGaps([{ start: '09:00', end: '10:00' }, { start: '13:00', end: '14:00' }], '2026-12-26')
  const gap = three.find(g => g.start === '10:00' && g.end === '13:00')
  assert.ok(gap)
  assert.equal(gap.minutes, 180)
})

test('未完成草稿跨日自動退回許願箱，且不出現失敗／逾期字樣', () => {
  const store = memoryStore()
  addWish(store, { id: 'w1', title: '去喝手沖咖啡', minutes: 45, category: 'rest' })
  addDraft(store, { id: 'd1', wishId: 'w1', title: '去喝手沖咖啡', date: '2026-12-25', start: '16:00', durationMin: 45, landmark: 'cafe' })
  const result = autoReturnUnfinished(store, '2026-12-26')
  assert.equal(result.returned.length, 1)
  assert.equal(loadDrafts(store)[0].status, 'returned')
  assert.ok(loadWishlist(store).some(w => w.title === '去喝手沖咖啡'))
  const blob = JSON.stringify(result) + result.labels.join('')
  assert.equal(containsFailLabel(blob), false)
  assert.match(result.labels[0], /許願箱/)
})

test('一鍵退回許願箱也不使用失敗標籤', () => {
  const store = memoryStore()
  addDraft(store, { id: 'd2', title: '在家放空 1 小時', date: '2026-12-26', start: '20:00', durationMin: 60, landmark: 'home' })
  const result = returnDraftToWishlist(store, 'd2')
  assert.equal(result.returned.title, '在家放空 1 小時')
  assert.ok(loadWishlist(store).some(w => w.title === '在家放空 1 小時'))
  assert.equal(containsFailLabel(JSON.stringify(result)), false)
})

test('新竹天氣解析與離線 fallback', () => {
  const parsed = parseWeather({
    current: { time: '2026-12-26T14:15', temperature_2m: 11.1, weather_code: 51, precipitation: 0.03, is_day: 1 },
  })
  assert.equal(parsed.city, '新竹')
  assert.equal(parsed.raining, true)
  assert.equal(parsed.kind, 'rain')
  assert.equal(weatherKind(0).kind, 'clear')
  const offline = fallbackWeather()
  assert.equal(offline.source, 'fallback')
  assert.match(offline.note, /離線/)
})

test('節慶判斷：跨年、農曆新年、一般日', () => {
  assert.equal(detectFestival('2026-12-31').id, 'eve')
  assert.equal(detectFestival('2026-02-17').id, 'cny')
  assert.equal(detectFestival('2026-07-08'), null)
  assert.equal(detectFestival('2026-12-25').name.includes('聖誕') || detectFestival('2026-12-25').id === 'christmas', true)
})

test('3 行今日小報固定三行，且不含失敗／逾期', () => {
  const lines = buildDailyRecap({
    events: [
      { start: '07:00', title: '梳洗/儀態', landmark: 'hall' },
      { start: '19:00', title: 'skin bar', landmark: 'care', location: '保養館' },
      { start: '12:00', title: '【空檔】WE-2', landmark: 'hall' },
    ],
    tomorrowEvents: [{ start: '09:00', title: '晨會' }, { start: '07:10', title: '梳洗/儀態' }],
    activity: { offline: false, feed: [{ name: 'HY', text: 'HY City 開發中' }], bots: {} },
    today: '2026-12-26',
    hm: '20:00',
  })
  assert.equal(lines.length, 3)
  assert.match(lines[0], /已完成/)
  assert.match(lines[0], /19:00/)
  assert.match(lines[0], /skin bar/)
  assert.equal(/梳洗|【空檔】/.test(lines.join('')), false)
  assert.match(lines[1], /待會行程/)
  assert.match(lines[2], /晨會/)
  assert.equal(lines.some(containsFailLabel), false)
})

test('小報依台北時間拆成已完成與待會，不把未開始行程寫成今天去了', () => {
  const events = [
    { start: '09:00', title: 'ITRI 站會', landmark: 'lab', location: '工研院' },
    { start: '19:00', title: 'skin bar', landmark: 'care', location: '保養館' },
  ]
  const afternoon = buildDailyRecap({ events, tomorrowEvents: [], today: '2026-12-26', hm: '17:45' })
  assert.match(afternoon[0], /已完成/)
  assert.match(afternoon[0], /09:00/)
  assert.equal(/19:00/.test(afternoon[0]), false)
  assert.match(afternoon[1], /待會行程/)
  assert.match(afternoon[1], /19:00/)
  assert.equal(/今天去了/.test(afternoon.join('')), false)
})

test('文字控制：喝咖啡與在家放空', () => {
  const coffee = parseHeroCommand('去喝手沖咖啡')
  assert.equal(coffee.landmark, 'cafe')
  const rest = parseHeroCommand('在家放空 1 小時')
  assert.equal(rest.landmark, 'home')
  assert.equal(rest.hours, 1)
})

test('真實週曆正規化：三曆欄位對到城市與 Bot，不塞示範行程', () => {
  const rows = normalizeWeekPayload({
    events: [
      { id: 'w1', date: '2026-12-21', start_time: '09:00', end_time: '10:00', title: 'ITRI 站會', calendar: 'work', location: '工研院' },
      { id: 'f1', date: '2026-12-21', start_time: '18:30', end_time: '20:00', title: '家庭晚餐', calendar: 'family', location: '' },
      { id: 'p1', date: '2026-12-22', start_time: '07:00', end_time: '08:00', title: '重訓', calendar: 'personal', location: '' },
      { id: 'p2', date: '2026-12-22', start_time: '19:00', end_time: '20:00', title: '英文課', calendar: 'personal', location: '' },
    ],
  })
  assert.equal(rows.length, 4)
  assert.equal(rows[0].landmark, 'lab')
  assert.equal(rows[0].bot, 'p950157')
  assert.equal(rows[1].landmark, 'home')
  assert.equal(rows[1].bot, 'xiaoyin')
  assert.equal(rows[2].landmark, 'gym')
  assert.equal(inferLandmark('皮膚保養'), 'care')
  assert.equal(inferLandmark('skin bar'), 'care')
  assert.equal(inferLandmark('Skin Bar'), 'care')
  assert.equal(inferLandmark('聯安健檢'), 'care')
  assert.equal(inferLandmark('髮廊理髮'), 'care')
  assert.equal(inferBot('care'), 'vita')
  assert.equal(inferLandmark('市場週報'), 'finance')
  assert.equal(inferLandmark('樂川提案'), 'biz')
  assert.equal(inferLandmark('週末電影'), 'park')
  assert.equal(inferLandmark('成長修練'), 'dojo')
  assert.equal(inferLandmark('個人雜事', '', 'personal'), 'hall')
  assert.equal(normalizeWeekPayload(null), null)
  assert.equal(normalizeWeekPayload({ error: 'nope' }), null)
})

test('地圖 ! 最多兩個，活動失敗不回示範資料', () => {
  const activity = cityActivityFromPayload({
    bots: {
      vita: { id: 'vita', name: 'Vita', recency: 'active', text: '記得喝水' },
      '950157': { id: '950157', name: '950157', recency: 'active', text: '站會' },
      family: { id: 'family', name: '小因', recency: 'recent', text: '家庭備忘' },
      wade: { id: 'wade', name: 'Wade', recency: 'idle', text: '目前沒有新動態' },
    },
    recent_feed: [],
  })
  const pings = pickMapPings(activity, [{ landmark: 'lab' }, { landmark: 'care' }], 2)
  assert.ok(pings.length <= 2)
  assert.ok(pings.length >= 1)
  assert.equal(cityActivityFromPayload(null).offline, true)
  assert.equal(emptyActivity({ offline: true }).feed.length, 0)
})

test('表情與當下台詞依真實行程切換', () => {
  assert.equal(heroExpression({ events: [{ start: '09:00', end: '18:00', durationMin: 540, landmark: 'lab', calendar: 'work' }], hm: '10:00' }), 'busy')
  assert.equal(heroExpression({ events: [{ start: '09:00', end: '10:00', durationMin: 60, landmark: 'lab', calendar: 'work' }], hm: '09:30' }), 'focus')
  const line = liveHeroLine({ events: [{ start: '15:00', end: '16:00', title: '家庭晚餐' }], hm: '12:00' })
  assert.match(line, /1 件事/)
  assert.match(line, /15:00/)
})

test('本週進度條與亮點只用正向語言', () => {
  const bars = weekLifeBars([{ landmark: 'gym' }, { landmark: 'care' }, { landmark: 'lab' }])
  assert.equal(bars.length, 4)
  assert.ok(bars.every(b => b.value >= 18 && b.value <= 100))
  const hi = weekHighlight({ events: [{ landmark: 'lab' }], wishes: [{ id: 'w' }], drafts: [{ status: 'done' }] })
  assert.equal(hi.done, 1)
  assert.equal(hi.pending, 1)
  assert.equal(containsFailLabel(hi.title), false)
})

test('頁面串真實週曆與島上活動，寫入主曆必須走二段確認', () => {
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  const api = readFileSync(new URL('../src/api.js', import.meta.url), 'utf8')
  const cityApi = readFileSync(new URL('../src/hy-city/cityApi.mjs', import.meta.url), 'utf8')
  const schedule = readFileSync(new URL('../src/hy-city/schedule.mjs', import.meta.url), 'utf8')
  assert.equal(/calendar\/v3|create_calendar_event|googleapis.com\/calendar/.test(page), false)
  assert.equal(/示範資料|demoDayEvents|demoWeekEvents|Phase 2/.test(page), false)
  assert.match(page, /fetchWeekSchedule/)
  assert.match(page, /fetchIslandActivity/)
  assert.match(page, /試排進草稿/)
  assert.match(page, /存進許願清單/)
  assert.match(page, /先跳過/)
  assert.match(page, /今日 3 行小報/)
  const timeAt = page.indexOf('今日冒險路線')
  const recapAt = page.indexOf('今日 3 行小報')
  const nearAt = page.indexOf('附近 Bot')
  const dialogAt = page.indexOf('{miniChat}')
  assert.ok(timeAt > 0 && recapAt > timeAt && nearAt > recapAt && dialogAt > nearAt)
  assert.match(page, /hc-timeline-bar/)
  assert.match(page, /hc-domaincaps/)
  assert.match(page, /下週重點/)
  assert.match(page, /能力提升/)
  assert.match(page, /本週節奏缺口/)
  assert.match(page, /待審推薦詳情卡/)
  assert.match(page, /未來 7 天/)
  assert.match(page, /重播本週/)
  assert.equal(page.includes('>重播</button>'), false)
  assert.match(page, /體驗提升/)
  assert.match(page, /TimeMetrics/)
  assert.match(readFileSync(new URL('../src/hy-city/WeekMetrics.jsx', import.meta.url), 'utf8'), /時間分配/)
  assert.match(page, /mapSlot.mjs|resolveDailyMap|mapKind/)
  assert.equal(/SceneArt|台北出差|自動偵測|預覽：/.test(page), false)
  assert.match(page, /送出建議/)
  assert.match(page, />同意</)
  assert.match(page, />取消</)
  assert.match(page, /給建議/)
  assert.match(page, /ApproveDialog/)
  assert.match(readFileSync(new URL('../src/hy-city/ApproveDialog.jsx', import.meta.url), 'utf8'), /確認寫入主曆/)
  assert.match(page, /refresh: true/)
  const timelineUi = readFileSync(new URL('../src/hy-city/AdventureTimeline.jsx', import.meta.url), 'utf8')
  assert.match(timelineUi, /avatars\/hy\.png/)
  assert.equal(/weekLifeBars|飲食.*體力.*心情.*專注/.test(page), false)
  assert.match(page, /days: 14/)
  const portrait = readFileSync(new URL('../src/hy-city/PixelPortrait.jsx', import.meta.url), 'utf8')
  assert.match(portrait, /avatarUrl\(id\)/)
  assert.match(portrait, /<img src=\{avatarUrl\(id\)\}/)
  assert.equal(/look\.hair/.test(portrait), false)
  assert.match(api, /fetchWeekScheduleApi/)
  assert.match(cityApi, /\/api\/hy-city\/week-schedule/)
  assert.match(cityApi, /refresh: opts.refresh \? '1'/)
  assert.equal(/demoDayEvents|DEMO_NOTE/.test(schedule), false)
  const css = readFileSync(new URL('../src/hy-city/hy-city.css', import.meta.url), 'utf8')
  assert.match(css, /#FAF6EE/)
  assert.match(css, /#7E9F77/)
  assert.equal(/min-height:\s*calc\(100vh - 130px\)/.test(css), false)
  assert.match(css, /object-fit:fill/)
  assert.match(css, /flex-shrink:0/)
  assert.match(css, /overflow-y:auto/)
  assert.equal(/#1[Dd]4[Ee][Dd]8/.test(css), false)
  assert.match(cityApi, /\/api\/hy-city\/calendar-approve/)
  assert.match(cityApi, /confirmed_by_user !== true/)
  const stops = trailStops([{ landmark: 'lab', start: '09:00', title: '站會' }, { landmark: 'home', start: '19:00', title: '回家' }])
  assert.equal(stops.length, 2)
})

test('【空檔】占位從所有真實視圖資料中排除', () => {
  const rows = [
    { title: '【空檔】WE-1｜_HY', start: '09:00' },
    { title: '【空檔】WD-2', start: '11:00' },
    { title: '【空檔】EV-0', start: '13:00' },
    { title: '會議', start: '15:00', transparency: 'opaque' },
    { title: '空檔保留', start: '16:00', transparency: 'transparent' },
  ]
  assert.equal(isEmptySlotEvent(rows[0]), true)
  assert.equal(isEmptySlotEvent(rows[3]), false)
  assert.equal(isEmptySlotEvent(rows[4]), true)
  assert.deepEqual(withoutEmptySlots(rows).map(e => e.title), ['會議'])
})

test('每日固定例行可辨識，小報與重點統計會排除', () => {
  assert.equal(isDailyRoutineEvent({ title: '梳洗/儀態' }), true)
  assert.equal(isDailyRoutineEvent({ title: '記帳' }), true)
  assert.equal(isDailyRoutineEvent({ title: '復盤/安排明天行程' }), true)
  assert.equal(isDailyRoutineEvent({ title: '個人休閒' }), true)
  assert.equal(isDailyRoutineEvent({ title: '盤點本+下月行程' }), true)
  assert.equal(isDailyRoutineEvent({ title: '(移動) 通勤/英文' }), true)
  assert.equal(isDailyRoutineEvent({ title: 'skin bar' }), false)
  const rows = [
    { title: '梳洗/儀態', date: '2026-12-26' },
    { title: '【空檔】EV-2', date: '2026-12-26' },
    { title: 'skin bar', date: '2026-12-26', landmark: 'care' },
  ]
  assert.deepEqual(highlightEvents(rows).map(e => e.title), ['skin bar'])
})

test('四大領域計數排除空檔，並含草稿', () => {
  const events = [
    { title: '家庭晚餐', calendar: 'family', date: '2026-12-26' },
    { title: 'ITRI 站會', calendar: 'work', date: '2026-12-26', landmark: 'lab' },
    { title: '樂川提案', calendar: 'personal', date: '2026-12-26', landmark: 'biz' },
    { title: 'skin bar', calendar: 'personal', date: '2026-12-26', landmark: 'care' },
    { title: '【空檔】WE-1｜_HY', calendar: 'personal', date: '2026-12-26' },
    { title: '家庭聚餐', calendar: 'family', date: '2026-12-25' },
  ]
  const drafts = [{ title: '重訓', date: '2026-12-26', status: 'draft', calendar: 'draft', landmark: 'gym' }]
  const today = countLifeDomains(events, drafts, { dates: ['2026-12-26'] })
  assert.equal(today.find(d => d.id === 'family').count, 1)
  assert.equal(today.find(d => d.id === 'work').count, 1)
  assert.equal(today.find(d => d.id === 'side').count, 1)
  assert.equal(today.find(d => d.id === 'personal').count, 2)
})

test('衝突主行程優先請假／健檢，其餘可改主顯', () => {
  const events = [
    { id: 'meet', date: '2026-12-24', start: '09:00', end: '10:00', title: '專案會議', calendar: 'work' },
    { id: 'leave', date: '2026-12-24', start: '09:00', end: '12:00', title: '請假', calendar: 'personal' },
    { id: 'other', date: '2026-12-24', start: '14:00', end: '15:00', title: '英文課', calendar: 'personal' },
  ]
  const clusters = clusterOverlaps(events)
  const morning = clusters.find(c => c.events.length === 2)
  assert.ok(morning)
  assert.equal(pickPrimaryEvent(morning.events).id, 'leave')
  assert.equal(pickPrimaryEvent(morning.events, 'meet').id, 'meet')
})

test('本週每日主題排除例行與空檔，沒排事則整天彈性留白', () => {
  const thu = dayTheme([
    { start: '07:00', title: '梳洗/儀態' },
    { start: '09:00', title: '【空檔】WD-2' },
    { start: '09:00', end: '12:00', title: '請假' },
    { start: '09:30', title: '專案會議', calendar: 'work', landmark: 'lab' },
  ], '2026-12-24')
  assert.match(thu.title, /請假日|健檢日|科技園/)
  assert.ok(thu.count >= 1)
  assert.equal(thu.items.some(x => /空檔|梳洗/.test(x)), false)
  const sat = dayTheme([
    { start: '19:00', title: 'skin bar', landmark: 'care' },
  ], '2026-12-26')
  assert.match(sat.title, /保養放鬆日/)
  const empty = dayTheme([{ start: '08:00', title: '記帳' }], '2026-12-27')
  assert.equal(empty.blank, '整天彈性留白')
  assert.match(empty.title, /自由探索日/)
})

test('空檔推薦卡依缺口與許願產生，探索空檔 >= 1.5 小時', () => {
  const gaps = findExploreGaps([{ start: '09:00', end: '10:00' }, { start: '12:00', end: '13:00' }], '2026-12-23')
  const gap = gaps.find(g => g.start === '10:00' && g.end === '12:00')
  assert.ok(gap)
  assert.equal(gap.minutes, 120)
  const rec = recommendForGap({
    gap,
    wishes: [],
    rhythmGaps: weekRhythmGaps([{ title: 'ITRI 站會', calendar: 'work', landmark: 'lab' }]),
  })
  assert.match(rec.title, /重訓|英文|散步|本業|家庭|副業|保養|採買/)
  assert.ok(rec.bot)
  const assigned = assignGapRecommendations([
    { id: 'g1', minutes: 120 },
    { id: 'g2', minutes: 120 },
    { id: 'g3', minutes: 90 },
    { id: 'g4', minutes: 150 },
  ], { wishes: [], rhythmGaps: weekRhythmGaps([{ title: 'ITRI 站會', calendar: 'work', landmark: 'lab' }]) })
  const recs = Object.values(assigned)
  const titles = recs.map(r => r.title)
  const bots = recs.map(r => r.bot)
  assert.equal(new Set(titles).size, titles.length)
  assert.ok(new Set(bots).size >= 3)
})

test('RPG 時間軸 06:00–24:00 等距，相近事件錯層且不重疊', () => {
  assert.equal(TL_HOURS[0], 6)
  assert.equal(TL_HOURS[TL_HOURS.length - 1], 24)
  assert.equal(timelinePct('06:00'), 0)
  assert.equal(timelinePct('24:00'), 100)
  assert.equal(nodeAnchor(96), 'end')
  assert.equal(nodeAnchor(4), 'start')
  assert.equal(nodeAnchor(50), 'center')
  assert.equal(Math.round(timelinePct('15:00')), 50)
  assert.ok(walkedPct('15:00') > 40 && walkedPct('15:00') < 60)
  const nodes = layoutAdventureNodes([
    { id: 'a', start: '09:00', title: '站會', landmark: 'lab', calendar: 'work' },
    { id: 'b', start: '09:50', title: '請假', landmark: 'hall' },
    { id: 'c', start: '19:00', title: 'skin bar', landmark: 'care' },
  ], [{ id: 'g1', start: '12:00', end: '14:00', hours: 2 }])
  assert.ok(nodes.length >= 3)
  const near = nodes.filter(n => n.startMin >= 9 * 60 && n.startMin <= 9 * 60 + 70)
  if (near.length >= 2) assert.notEqual(near[0].lane, near[1].lane)
  assert.equal(lanesOverlap(nodes), false)
})

test('未來七天重點排除例行，資料不足時標註', () => {
  const events = [
    { id: '1', date: '2026-12-27', start: '10:00', title: '家庭早餐', calendar: 'family' },
    { id: '2', date: '2026-12-27', start: '07:00', title: '梳洗/儀態' },
    { id: '3', date: '2026-12-28', start: '09:00', title: '【空檔】EV-0' },
  ]
  const full = nextSevenHighlights(events, '2026-12-26')
  assert.equal(full.rows.some(r => /梳洗|空檔/.test(r.title)), false)
  assert.ok(full.rows.some(r => r.title === '家庭早餐'))
  const partial = nextSevenHighlights(events, '2026-12-26', { coveredUntil: '2026-12-27' })
  assert.equal(partial.partial, true)
  assert.match(partial.note, /本週/)
})

test('推薦詳情卡含理由，同意／取消／建議會留下本機狀態', () => {
  const gap = { id: 'explore-2026-12-22-10:00', date: '2026-12-22', start: '10:00', end: '12:00', minutes: 120, hours: 2 }
  const rec = { title: '湖畔散步 30 分', minutes: 30, landmark: 'park', bot: '阿樂' }
  const detail = buildRecDetail({
    gap,
    rec,
    rhythmGaps: [{ id: 'rest', label: '充電放鬆' }],
  })
  assert.equal(detail.title, '湖畔散步 30 分')
  assert.match(detail.range, /2026-12-22 10:00–10:30/)
  assert.equal(detail.botId, 'ale')
  assert.equal(detail.place, '湖畔')
  assert.match(detail.reason, /空檔/)
  assert.match(detail.reason, /充電放鬆/)

  const store = memoryStore()
  const ids = ['a', 'b', 'c']
  assert.deepEqual(pendingRecIds(ids, {}), ids)
  markRecCancelled(store, 'a')
  assert.equal(nextPendingId(ids, 'a', loadRecState(store)), 'b')
  saveRecSuggestion(store, 'b', '改 30 分鐘')
  assert.equal(loadRecState(store).b.suggestion, '改 30 分鐘')
  markRecAgreed(store, 'b', { gap, rec })
  assert.equal(loadRecState(store).b.status, 'agreed')
  assert.deepEqual(pendingRecIds(ids, loadRecState(store)), ['c'])
})

test('地圖插槽依日期組候選路徑，無圖時退回新竹底圖標籤', () => {
  assert.equal(isoWeekId('2026-12-21'), '2026-W52')
  assert.deepEqual(trailSpots([{ landmark: 'lab' }, { landmark: 'home' }]), ['lab', 'home'])
  const edges = heatEdges([['lab', 'home'], ['lab', 'home'], ['home', 'care']])
  assert.equal(edges.find(e => e.from === 'home' && e.to === 'lab' || e.from === 'lab' && e.to === 'home').count, 2)
  assert.match(dailyMapCandidates({ date: '2026-12-26', apiBase: 'https://example.test', baseUrl: '/' })[0], /daily-map\?date=2026-12-26/)
  assert.match(weeklyMapCandidates({ weekStart: '2026-12-21', apiBase: 'https://example.test', baseUrl: '/' })[0], /weekly-map\?week=2026-W52/)
  assert.equal(dailyMapLabel('2026-12-26', false), '新竹・日常街景')
  assert.equal(dailyMapLabel('2026-12-26', true), '新竹・今日街景')
  assert.equal(dailyMapLabel('2026-12-25', true, { id: 'christmas', name: '聖誕／行憲' }), '🎄 耶誕街景')
  assert.equal(weeklyMapLabel(true), '新竹・本週街景')
  assert.equal(weeklyMapLabel(false), '新竹・日常街景')
})

test('生成地圖 404 或無圖時安靜退回，不丟例外', async () => {
  const src = await resolveDailyMap({
    date: '2026-12-26',
    apiBase: 'https://example.test',
    baseUrl: '/',
    fetchImpl: async () => ({ ok: false, status: 404, headers: { get: () => '' }, json: async () => ({}), blob: async () => ({ size: 0 }) }),
  })
  assert.equal(src, '')
})

test('21:00 後改夜間休息，探索空檔不再跨進深夜', () => {
  const gaps = findExploreGaps([{ start: '19:00', end: '20:00', title: 'skin bar' }], '2026-12-26')
  assert.equal(gaps.some(g => g.start >= '21:00'), false)
  const night = findNightRest('2026-12-26')
  assert.equal(night.label, '夜間休息段')
  assert.equal(night.start, '21:00')
})

test('探索空檔只落在 09:00–21:00，晨間與深夜不推薦', () => {
  const empty = findExploreGaps([], '2026-12-26')
  assert.equal(empty.some(g => g.start < '09:00' || g.end > '21:00'), false)
  assert.ok(empty.some(g => g.start === '09:00'))
  const morning = findExploreGaps([{ start: '09:00', end: '10:00' }], '2026-12-23')
  assert.equal(morning.some(g => g.start === '06:00' || g.start === '07:00'), false)
  assert.equal(morning.some(g => g.start >= '21:00'), false)
})

test('日週節奏與衝突、未來空檔只用真實時數', () => {
  const rhythm = dayRhythm([
    { start: '09:00', end: '12:00', title: '站會' },
    { start: '11:00', end: '13:00', title: '會議' },
  ])
  assert.equal(rhythm.busyH, 4)
  assert.ok(rhythm.freeH > 0)
  assert.equal(dayHasConflict([
    { id: 'a', start: '09:00', end: '12:00', title: '請假' },
    { id: 'b', start: '09:30', end: '10:30', title: '專案會議', calendar: 'work' },
  ]), true)
  const bal = weekBalance([[{ start: '09:00', end: '11:00', title: '站會', calendar: 'work', landmark: 'lab', date: '2026-12-21' }]])
  assert.ok(bal.busyH > 0)
  assert.match(weekRhythmLine(bal), /忙碌/)
  assert.equal(isFutureGap({ date: '2026-12-21', start: '10:00', end: '12:00' }, '2026-12-26', '12:00'), false)
  assert.equal(isFutureGap({ date: '2026-12-27', start: '10:00', end: '12:00' }, '2026-12-26', '12:00'), true)
  assert.equal(isFutureGap({ date: '2026-12-26', start: '10:00', end: '12:00' }, '2026-12-26', '17:45'), false)
  assert.equal(isFutureGap({ date: '2026-12-26', start: '19:00', end: '21:00' }, '2026-12-26', '17:45'), true)
  assert.equal(isFutureGap({ date: '2026-12-26', start: '10:00', end: '13:00' }, '2026-12-26', '10:20'), true)
  assert.equal(isFutureGap({ date: '2026-12-26', start: '10:00', end: '13:00' }, '2026-12-26', '10:40'), false)
  assert.equal(weekDailyFreeHours({ freeH: 97.0 }, 7), 13.9)
})

test('四領域時數排除全天與超長事件，總和不超过可排時間', () => {
  const rows = domainHours([
    { date: '2026-12-26', start: '09:00', end: '10:00', durationMin: 60, title: '站會', calendar: 'work', landmark: 'lab' },
    { date: '2026-12-26', start: '00:00', end: '23:59', durationMin: 1439, title: '全天追蹤', calendar: 'work', landmark: 'lab', allDay: true },
    { date: '2026-12-27', start: '19:00', end: '20:00', durationMin: 60, title: 'skin bar', calendar: 'personal', landmark: 'care' },
    { date: '2026-12-27', start: '00:00', end: '23:59', durationMin: 1440, title: '跨日提醒', calendar: 'personal', landmark: 'hall' },
  ], [], { dates: ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'] })
  const work = rows.find(d => d.id === 'work')
  const personal = rows.find(d => d.id === 'personal')
  assert.equal(work.count, 2)
  assert.equal(work.hours, 1)
  assert.equal(personal.count, 2)
  assert.equal(personal.hours, 1)
  const total = rows.reduce((n, d) => n + d.hours, 0)
  assert.ok(total <= 7 * 16)
})

test('時間軸排除全天事件，同一小時多筆會合併', () => {
  const timed = timedTimelineEvents([
    { id: 'all', start: '00:00', end: '23:59', title: '全天', allDay: true, durationMin: 1439 },
    { id: 'a', start: '06:00', end: '07:00', title: '記帳' },
    { id: 'b', start: '06:00', end: '06:30', title: '梳洗/儀態' },
  ])
  assert.deepEqual(timed.map(e => e.id), ['a', 'b'])
  const nodes = layoutAdventureNodes([
    { id: 'all', start: '00:00', title: '全天', allDay: true, durationMin: 1439 },
    { id: 'a', start: '06:00', title: '記帳', landmark: 'hall' },
    { id: 'b', start: '06:00', title: '梳洗/儀態', landmark: 'hall' },
  ], [])
  const morning = nodes.filter(n => n.type !== 'gap' && n.type !== 'night')
  assert.equal(morning.length, 1)
  assert.equal(morning[0].extras.length, 1)
})

test('路由與導覽有獨立 HY City，且不改 life-island 路徑', () => {
  const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8')
  const nav = readFileSync(new URL('../src/layout/BottomNav.jsx', import.meta.url), 'utf8')
  const side = readFileSync(new URL('../src/layout/Sidebar.jsx', import.meta.url), 'utf8')
  assert.match(main, /path="hy-city"/)
  assert.match(main, /path="life-island"/)
  assert.match(nav, /\/hy-city/)
  assert.match(side, /HY City/)
  assert.match(main, /defaultHomePath/)
})
