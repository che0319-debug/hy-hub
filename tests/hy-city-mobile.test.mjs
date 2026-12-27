import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  CITY_TABS, MORE_LINKS, cityTabPath, defaultHomePath, formatMobileDate,
  hideGlobalBottomNav, isMobileWidth, locationCapsule, parseCityTab,
} from '../src/hy-city/mobileHome.mjs'
import {
  adventureFocusIndex, buildAdventureCards, latestChatBubbles, latestOpenWishes, pickBotSaid,
} from '../src/hy-city/mobileAdventure.mjs'
import { heroPresence } from '../src/hy-city/presence.mjs'
import { pickVisibleMapBots } from '../src/hy-city/activity.mjs'
import { formatSpanTime } from '../src/hy-city/time.mjs'
import {
  CAL_FILTERS, buildVerticalTimeline, domainDots, filterEventsByDomain,
  mondayWeekDays, shiftWeek,
} from '../src/hy-city/mobileCalendar.mjs'
import { approveRequestBody, buildApproveDraft, canSubmitApprove } from '../src/hy-city/calendarApprove.mjs'

test('手機版預設首頁走 HY City 日景，桌面維持 Life 島', () => {
  assert.equal(isMobileWidth(390), true)
  assert.equal(isMobileWidth(767), true)
  assert.equal(isMobileWidth(768), false)
  assert.equal(defaultHomePath(390), '/hy-city')
  assert.equal(defaultHomePath(1280), '/life-island')
  const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8')
  assert.match(main, /defaultHomePath/)
  assert.match(main, /DefaultHome/)
  assert.match(main, /path="hy-city\/:tab"/)
  assert.equal(main.includes('Navigate to="/life-island"'), false)
})

test('底部 4 格切換日景、本週、行事曆，更多可達其他分頁', () => {
  assert.deepEqual(CITY_TABS.map(t => t.label), ['日景', '本週', '行事曆'])
  assert.equal(parseCityTab('/hy-city', ''), 'day')
  assert.equal(parseCityTab('/hy-city', '?tab=week'), 'week')
  assert.equal(parseCityTab('/hy-city/calendar', ''), 'calendar')
  assert.equal(cityTabPath('day'), '/hy-city')
  assert.equal(cityTabPath('week'), '/hy-city?tab=week')
  assert.equal(hideGlobalBottomNav({ width: 390, pathname: '/hy-city' }), true)
  assert.equal(hideGlobalBottomNav({ width: 1280, pathname: '/hy-city' }), false)
  assert.equal(hideGlobalBottomNav({ width: 390, pathname: '/bot-office' }), false)
  const labels = MORE_LINKS.map(item => item.label)
  for (const need of ['總覽', '第二大腦', 'Bot Office', '人生目標', '系統設定']) {
    assert.equal(labels.includes(need), true, need)
  }
  const ui = readFileSync(new URL('../src/hy-city/MobileHyCity.jsx', import.meta.url), 'utf8')
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(ui, /CITY_TABS/)
  assert.match(ui, /更多/)
  assert.match(ui, /MORE_LINKS/)
  assert.match(app, /hideGlobalBottomNav/)
  assert.match(app, /!cityMobile && <BottomNav/)
})

test('三頁手機版渲染必要區塊，且只有一顆重播鍵', () => {
  const ui = readFileSync(new URL('../src/hy-city/MobileHyCity.jsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/hy-city/hy-city-mobile.css', import.meta.url), 'utf8')
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(ui, /今日冒險/)
  assert.match(ui, /今日 3 行小報 · 真實日記/)
  assert.match(ui, /Bot 剛說/)
  assert.match(ui, /日均留白/)
  assert.match(ui, /足跡/)
  assert.match(css, /hc-m-metric/)
  assert.match(css, /align-items:center/)
  assert.match(ui, /SideQuestList/)
  assert.match(ui, /DiaryCard/)
  assert.match(readFileSync(new URL('../src/hy-city/SideQuestList.jsx', import.meta.url), 'utf8'), /支線任務/)
  assert.match(readFileSync(new URL('../src/hy-city/DiaryCard.jsx', import.meta.url), 'utf8'), /主角冒險日記/)
  assert.match(ui, /本週節奏/)
  assert.match(ui, /每週城市足跡/)
  assert.match(ui, /能力提升/)
  assert.match(ui, /體驗提升/)
  assert.match(ui, /TimeMetrics/)
  assert.match(readFileSync(new URL('../src/hy-city/WeekMetrics.jsx', import.meta.url), 'utf8'), /時間分配/)
  assert.match(ui, /WeekTimeGrid/)
  assert.equal(ui.includes('hc-m-replaydays'), false)
  assert.match(ui, /本週節奏缺口/)
  assert.match(ui, /\+ 加入許願/)
  assert.match(ui, /全部/)
  assert.match(ui, /個人/)
  assert.match(ui, /本業/)
  assert.match(ui, /家庭/)
  assert.match(ui, /副業/)
  assert.match(ui, /\+ 排入/)
  assert.equal((ui.match(/重播本週/g) || []).length, 1)
  assert.match(css, /position:fixed/)
  assert.match(css, /safe-area-inset-bottom/)
  assert.match(css, /min-height:44px/)
  assert.match(html, /viewport-fit=cover/)
  assert.equal(formatMobileDate('2026-12-26'), '12/26 (六)')
  assert.equal(locationCapsule('保養館'), 'HY・在保養館')
})

test('今日冒險橫滑卡會穿插空檔推薦，並標示進行中', () => {
  const cards = buildAdventureCards({
    events: [
      { id: 'e1', start: '09:00', end: '10:00', title: '站會', landmark: 'lab', calendar: 'work', bot: 'p950157' },
      { id: 'e2', start: '19:00', end: '20:00', title: 'skin bar', landmark: 'care', calendar: 'personal', bot: 'vita' },
    ],
    gaps: [{ id: 'g1', date: '2026-12-26', start: '10:00', end: '12:00', hours: 2 }],
    recByGapId: { g1: { title: '湖畔散步 30 分', landmark: 'park' } },
    hm: '09:30',
    isToday: true,
  })
  assert.equal(cards[0].live, true)
  assert.equal(cards[1].type, 'gap')
  assert.match(cards[1].title, /湖畔/)
  assert.equal(cards[2].title, 'skin bar')
  assert.deepEqual(latestChatBubbles([{ id: 1 }, { id: 2 }, { id: 3 }], 2).map(x => x.id), [2, 3])
  assert.equal(latestOpenWishes([{ title: '散步', status: 'open' }, { title: '已排', status: 'scheduled' }]).length, 1)
  const pointCards = buildAdventureCards({
    events: [{ id: 'log-1', start: '08:10', end: '08:10', title: '早餐', landmark: 'home', lifeLog: true, bot: 'xiaoyin' }],
    gaps: [],
    hm: '09:00',
    isToday: true,
  })
  assert.equal(pointCards[0].timeLabel, '08:10')
  assert.equal(pointCards[0].point, true)
  assert.equal(formatSpanTime('08:10', '08:10'), '08:10')
  assert.equal(formatSpanTime('08:10', '09:00'), '08:10–09:00')
  assert.equal(adventureFocusIndex(cards, { isToday: true, hm: '09:30' }), 0)
  assert.equal(adventureFocusIndex(cards, { isToday: true, hm: '11:00' }), 1)
  assert.equal(adventureFocusIndex(cards, { isToday: false, hm: '19:00' }), 0)
})

test('Bot 剛說不重複小報，位置膠囊與地圖共用同一來源', () => {
  const brief = ['早上在科技園開會。', '傍晚去保養。']
  const said = pickBotSaid({
    bubbles: [
      { id: 'b1', botId: 'hy', name: 'HY', text: '早上在科技園開會。', kind: 'brief' },
      { id: 'b2', botId: 'vita', name: 'Vita', text: '記得補水，晚上早點休息。' },
      { id: 'b3', botId: 'hy', name: 'HY', text: '傍晚去保養。', kind: 'brief' },
    ],
    briefLines: brief,
    activity: { feed: [{ id: 'f1', name: 'Wade', text: '有空伸展十分鐘也好。' }] },
  })
  assert.equal(said.some(row => brief.includes(row.text)), false)
  assert.ok(said.some(row => row.name === 'Vita' || row.name === 'Wade'))
  const fallback = pickBotSaid({
    bubbles: [{ id: 'h1', botId: 'hy', name: 'HY', text: '早上在科技園開會。' }],
    briefLines: brief,
  })
  assert.equal(fallback.length, 1)
  assert.equal(brief.includes(fallback[0].text), false)

  const atHome = heroPresence({ landmark: 'home', moving: false })
  assert.equal(atHome.capsule, 'HY・在住宅區')
  assert.equal(atHome.bubble, '在住宅區')
  const roaming = heroPresence({ landmark: 'home', moving: true })
  assert.equal(roaming.capsule, 'HY・巡遊中')
  assert.equal(roaming.bubble, '巡遊中')
  assert.deepEqual(pickVisibleMapBots({
    events: [{ bot: 'vita', landmark: 'care' }, { bot: 'p950157', landmark: 'lab' }],
    limit: 3,
  }).sort(), ['p950157', 'vita'])
})

test('行事曆四曆篩選、週一到週日與直向時間軸', () => {
  assert.deepEqual(CAL_FILTERS.map(f => f.label), ['全部', '個人', '本業', '家庭', '副業'])
  const days = mondayWeekDays('2026-12-26')
  assert.equal(days[0], '2026-12-21')
  assert.equal(days[6], '2026-12-27')
  assert.equal(shiftWeek('2026-12-26', 1), '2026-12-28')
  const events = [
    { id: 'w', title: '站會', calendar: 'work', landmark: 'lab', start: '09:00' },
    { id: 'f', title: '接送', calendar: 'family', landmark: 'home', start: '17:00' },
  ]
  assert.equal(filterEventsByDomain(events, 'work').length, 1)
  assert.deepEqual(domainDots(events).sort(), ['family', 'work'])
  const rows = buildVerticalTimeline({
    events,
    gaps: [{ id: 'g1', start: '12:00', end: '14:00', hours: 2 }],
    recByGapId: { g1: { title: '重訓 45 分' } },
  })
  assert.equal(rows[0].type, 'event')
  assert.equal(rows[1].type, 'gap')
  assert.equal(rows[1].rec.title, '重訓 45 分')
})

test('Bottom Sheet 二次確認後才送出 confirmed_by_user', () => {
  const gap = { id: 'g1', date: '2026-12-26', start: '17:00', end: '19:00', minutes: 120 }
  const rec = { title: '湖畔散步 30 分', minutes: 30, landmark: 'park', bot: '阿樂' }
  const draft = buildApproveDraft({ gap, rec })
  assert.equal(draft.calendar, 'primary')
  assert.equal(canSubmitApprove({ confirmOpen: true, pressedConfirm: false }), false)
  const body = approveRequestBody(draft)
  assert.equal(body.confirmed_by_user, true)
  const ui = readFileSync(new URL('../src/hy-city/MobileHyCity.jsx', import.meta.url), 'utf8')
  assert.match(ui, /確認寫入/)
  assert.match(ui, /個人主行事曆（primary）/)
  assert.match(ui, /onConfirmApprove/)
  assert.equal(ui.includes('postCalendarApprove'), false)
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  assert.match(page, /postCalendarApprove\(approveRequestBody/)
  assert.match(page, /if \(mobile\)/)
  assert.match(page, /MobileHyCity/)
})

test('桌面版 HY City 仍保留三模式與既有區塊', () => {
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/hy-city/hy-city.css', import.meta.url), 'utf8')
  assert.match(page, /今日冒險路線/)
  assert.match(page, /今日 3 行小報/)
  assert.match(page, /附近 Bot/)
  assert.match(page, /\{miniChat\}/)
  assert.match(page, /待審推薦詳情卡/)
  assert.match(page, /days: 14/)
  assert.match(css, /@media \(min-width:900px\)/)
  assert.match(css, /grid-template-columns:minmax\(0,1\.15fr\)/)
})
