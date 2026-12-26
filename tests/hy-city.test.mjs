import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ROSTER } from '../src/botRoster.js'
import { BOT_COLORS } from '../src/life-island/bots.js'
import { cityBots, cityCast, heroCast, botColor } from '../src/hy-city/cast.mjs'
import { findGaps, gapThresholdMin } from '../src/hy-city/gaps.mjs'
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
import { weekLifeBars, weekHighlight } from '../src/hy-city/progress.mjs'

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
    landmarks: ['home', 'cafe'],
    rhythm: '有做事也有空檔',
    food: '輕食午餐',
    wishesDone: ['去喝手沖咖啡'],
    bots: ['Vita', '阿樂'],
    tomorrowEvents: [{ start: '09:00', title: '晨會' }],
  })
  assert.equal(lines.length, 3)
  assert.match(lines[0], /住宅區/)
  assert.match(lines[0], /英語咖啡/)
  assert.match(lines[1], /手沖咖啡/)
  assert.match(lines[2], /晨會/)
  assert.equal(lines.some(containsFailLabel), false)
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

test('頁面串真實週曆與島上活動，不呼叫寫入 Google 行事曆 API', () => {
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  const api = readFileSync(new URL('../src/api.js', import.meta.url), 'utf8')
  const schedule = readFileSync(new URL('../src/hy-city/schedule.mjs', import.meta.url), 'utf8')
  assert.equal(/calendar\/v3|create_calendar_event|googleapis.com\/calendar/.test(page), false)
  assert.equal(/示範資料|demoDayEvents|demoWeekEvents|Phase 2/.test(page), false)
  assert.match(page, /fetchWeekSchedule/)
  assert.match(page, /fetchIslandActivity/)
  assert.match(page, /試排進草稿/)
  assert.match(page, /存進許願清單/)
  assert.match(page, /先跳過/)
  assert.match(page, /今日 3 行小報/)
  const timeAt = page.indexOf('今日時間軸')
  const recapAt = page.indexOf('今日 3 行小報')
  const nearAt = page.indexOf('附近 Bot')
  const dialogAt = page.indexOf('許願或跟 HY 說想去哪')
  assert.ok(timeAt > 0 && recapAt > timeAt && nearAt > recapAt && dialogAt > nearAt)
  assert.match(page, /hc-timeline-bar/)
  const portrait = readFileSync(new URL('../src/hy-city/PixelPortrait.jsx', import.meta.url), 'utf8')
  assert.match(portrait, /avatarUrl\(id\)/)
  assert.match(portrait, /<img src=\{avatarUrl\(id\)\}/)
  assert.equal(/look\.hair/.test(portrait), false)
  assert.match(api, /\/api\/hy-city\/week-schedule/)
  assert.equal(/demoDayEvents|DEMO_NOTE/.test(schedule), false)
  const css = readFileSync(new URL('../src/hy-city/hy-city.css', import.meta.url), 'utf8')
  assert.match(css, /#FAF6EE/)
  assert.match(css, /#7E9F77/)
  assert.equal(/#1[Dd]4[Ee][Dd]8/.test(css), false)
  assert.equal(/POST.*calendar|saveCalendar|writeCalendar/.test(api), false)
  const stops = trailStops([{ landmark: 'lab', start: '09:00', title: '站會' }, { landmark: 'home', start: '19:00', title: '回家' }])
  assert.equal(stops.length, 2)
})

test('路由與導覽有獨立 HY City，且不改 life-island 路徑', () => {
  const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8')
  const nav = readFileSync(new URL('../src/layout/BottomNav.jsx', import.meta.url), 'utf8')
  const side = readFileSync(new URL('../src/layout/Sidebar.jsx', import.meta.url), 'utf8')
  assert.match(main, /path="hy-city"/)
  assert.match(main, /path="life-island"/)
  assert.match(nav, /\/hy-city/)
  assert.match(side, /HY City/)
})
