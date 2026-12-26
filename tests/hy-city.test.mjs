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
import { demoDayEvents } from '../src/hy-city/schedule.mjs'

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
  assert.equal(botColor('p950157'), '#' + BOT_COLORS.p950157.toString(16).padStart(6, '0'))
  assert.equal(botColor('vita'), '#' + BOT_COLORS.vita.toString(16).padStart(6, '0'))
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
  })
  assert.equal(lines.length, 3)
  assert.match(lines[0], /居家/)
  assert.match(lines[0], /街區/)
  assert.match(lines[2], /手沖咖啡/)
  assert.match(lines[2], /Vita/)
  assert.equal(lines.some(containsFailLabel), false)
})

test('文字控制：喝咖啡與在家放空', () => {
  const coffee = parseHeroCommand('去喝手沖咖啡')
  assert.equal(coffee.landmark, 'cafe')
  const rest = parseHeroCommand('在家放空 1 小時')
  assert.equal(rest.landmark, 'home')
  assert.equal(rest.hours, 1)
})

test('示範週末行程可互動，且頁面不呼叫寫入 Google 行事曆 API', () => {
  const events = demoDayEvents('2026-12-26')
  assert.ok(events.length >= 3)
  assert.ok(events.every(e => e.demo))
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  const api = readFileSync(new URL('../src/api.js', import.meta.url), 'utf8')
  assert.equal(/calendar\/v3|create_calendar_event|googleapis.com\/calendar/.test(page), false)
  assert.match(page, /同步 Google 行事曆（Phase 2）/)
  assert.match(page, /map-base|CityMap/)
  const css = readFileSync(new URL('../src/hy-city/hy-city.css', import.meta.url), 'utf8')
  assert.match(css, /#FAF6EE/)
  assert.match(css, /#7E9F77/)
  assert.equal(/#1[Dd]4[Ee][Dd]8/.test(css), false)
  assert.match(page, /fetchTodaySchedule/)
  assert.match(page, /fetchIslandActivity/)
  assert.equal(/POST.*calendar|saveCalendar|writeCalendar/.test(api), false)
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
