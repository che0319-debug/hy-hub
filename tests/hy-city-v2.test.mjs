import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fetchQuotaStatusApi, fetchWeekSummaryApi } from '../src/hy-city/cityApi.mjs'
import {
  DEFAULT_QUOTA_TABLE, fallbackQuotaStatus, formatQuotaReset, normalizeQuotaStatus, quotaDayIndex,
} from '../src/hy-city/quota.mjs'
import {
  extractWeekMeta, fallbackWeekSummary, mergeFootprints, normalizeWeekSummary,
} from '../src/hy-city/weekSummary.mjs'
import { pickDayKeyNodes, weekOverviewDays } from '../src/hy-city/dayFocus.mjs'
import { eventBlockStyle, layoutDayBlocks, shortEventTitle } from '../src/hy-city/weekTimeGrid.mjs'
import {
  REPLAY_STEP_MS, replayCaption, replayDayIndex, replayDurationMs, replayProgressForDay,
} from '../src/hy-city/weekReplay.mjs'
import { normalizeWeekPayload } from '../src/hy-city/schedule.mjs'

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

test('quota-status 404 或 has_data=false 時回待更新預設，不丟錯', async () => {
  const missing = await fetchQuotaStatusApi({
    fetchImpl: async () => jsonResponse({}, 404),
    base: 'https://example.test',
  })
  assert.equal(missing.missing, true)
  const pending = normalizeQuotaStatus(missing)
  assert.equal(pending.pending, true)
  assert.equal(pending.remaining_pct, 100)
  assert.equal(pending.quota_table.length, 7)
  assert.deepEqual(pending.quota_table.map(row => row.daily_suggested_pct), [19, 9, 10, 9, 11, 16, 16])

  const live = normalizeQuotaStatus({
    has_data: true,
    used_pct: 7.4,
    remaining_pct: 92.6,
    day_index: 1,
    day_label: '週日',
    daily_suggested_pct: 19,
    cumulative_cap_pct: 19,
    status_light: 'GREEN',
    reset_at: '2027-01-03T07:29:00+08:00',
    quota_table: DEFAULT_QUOTA_TABLE,
  })
  assert.equal(live.pending, false)
  assert.equal(live.remaining_pct, 92.6)
  assert.equal(live.status_light, 'GREEN')
  assert.match(formatQuotaReset(live.reset_at), /07:29/)
  assert.equal(fallbackQuotaStatus().note, '本週電量待更新')
  assert.ok(quotaDayIndex(Date.parse('2026-12-27T02:05:00Z')) >= 1)
})

test('week-summary 404 時用既有行程降級，並保留能力／體驗／時間分配', async () => {
  const missing = await fetchWeekSummaryApi({ start: '2026-12-21' }, {
    fetchImpl: async (url) => {
      assert.match(url, /\/api\/hy-city\/week-summary/)
      return jsonResponse({}, 404)
    },
    base: 'https://example.test',
  })
  assert.equal(missing.missing, true)
  const fallback = normalizeWeekSummary(missing, {
    weekStart: '2026-12-21',
    weekDays: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'],
    weekEvents: [
      { id: 'w1', date: '2026-12-22', start: '10:00', end: '11:00', title: '工研院會議', calendar: 'work' },
      { id: 'f1', date: '2026-12-26', start: '19:00', end: '20:00', title: 'skin bar', calendar: 'family' },
    ],
    lifeLogs: [{ date: '2026-12-26', title: '連假去尚順走走並採買' }],
  })
  assert.equal(fallback.source, 'fallback')
  assert.ok(fallback.capability_growth.items.some(item => item.title === '工研院會議'))
  assert.ok(fallback.experience_growth.items.some(item => item.title === 'skin bar'))
  assert.ok(fallback.time_distribution.buckets.length >= 1)
  assert.match(fallback.footprints.find(row => row.date === '2026-12-26').highlight, /skin bar|尚順/)

  const live = normalizeWeekSummary({
    week_start: '2026-12-21',
    week_end: '2026-12-27',
    footprints: [{ date: '2026-12-26', weekday_label: '週六', highlight: '家庭：skin bar' }],
    capability_growth: { summary: '能力有推進', items: [{ date: '2026-12-22', weekday_label: '週二', title: '工研院會議', source: 'work' }] },
    experience_growth: { summary: '體驗有留下', items: [{ date: '2026-12-26', weekday_label: '週六', title: 'skin bar', source: 'family' }] },
    time_distribution: { summary: '家庭較多', buckets: [{ domain: 'family', label: '家庭', count: 2, minutes: 150, hours: 2.5, pct: 30 }] },
    next_week: { rows: [], note: '下週還沒有特別行程。' },
  })
  assert.equal(live.source, 'live')
  assert.equal(live.capability_growth.summary, '能力有推進')
  const merged = mergeFootprints(live.footprints, extractWeekMeta({
    footprints: [{ date: '2026-12-27', weekday_label: '週日', highlight: '健身工廠檢測' }],
  }).footprints)
  assert.equal(merged.length, 2)
})

test('week-schedule 保留 weekday_label 與 ical_uid', () => {
  const rows = normalizeWeekPayload({
    events: [{
      id: 'e1',
      ical_uid: 'abc@google.com',
      date: '2026-12-26',
      weekday_label: '週六',
      start_time: '19:00',
      end_time: '20:00',
      title: 'skin bar',
      calendar: 'family',
    }],
  })
  assert.equal(rows[0].weekday_label, '週六')
  assert.equal(rows[0].ical_uid, 'abc@google.com')
})

test('本日重點時間軸只留 2 到 4 個節點，行事曆全貌列出每天重點', () => {
  const events = [
    { id: '1', date: '2026-12-27', start: '08:00', end: '08:30', title: '梳洗', calendar: 'personal' },
    { id: '2', date: '2026-12-27', start: '09:00', end: '10:00', title: '工研院會議', calendar: 'work' },
    { id: '3', date: '2026-12-27', start: '12:00', end: '13:00', title: '午餐', calendar: 'personal' },
    { id: '4', date: '2026-12-27', start: '15:00', end: '16:00', title: '健身工廠檢測', calendar: 'family' },
    { id: '5', date: '2026-12-27', start: '19:00', end: '20:00', title: 'skin bar', calendar: 'family' },
    { id: '6', date: '2026-12-27', start: '21:00', end: '21:30', title: '散步', calendar: 'personal' },
  ]
  const nodes = pickDayKeyNodes(events, { hm: '10:30', isToday: true })
  assert.ok(nodes.length >= 2 && nodes.length <= 4)
  assert.equal(nodes.some(node => node.title === '梳洗'), false)
  const overview = weekOverviewDays(['2026-12-26', '2026-12-27'], day => events.filter(ev => ev.date === day || day === '2026-12-26' && ev.title === 'skin bar'))
  assert.equal(overview.length, 2)
})

test('本週重播放慢到每天一步，並標出週幾日期重點', () => {
  assert.equal(REPLAY_STEP_MS >= 2000, true)
  assert.equal(replayDurationMs(7), REPLAY_STEP_MS * 7)
  assert.equal(replayDayIndex(0, 7), 0)
  assert.equal(replayDayIndex(0.99, 7), 6)
  assert.equal(replayProgressForDay(3, 7), 3 / 7)
  const caption = replayCaption({
    day: '2026-12-26',
    footprint: { weekday_label: '週六', highlight: '家庭：skin bar' },
  })
  assert.equal(caption.line, '週六・12/26・家庭：skin bar')
})

test('週時間格把 08:00–23:00 事件定位成短標題色塊', () => {
  assert.equal(shortEventTitle('健身工廠檢測'), '健身工廠')
  const style = eventBlockStyle({ start: '08:00', end: '09:30' })
  assert.equal(style.top, '0%')
  const blocks = layoutDayBlocks([
    { id: 'a', start: '10:00', end: '11:00', title: '工研院會議', calendar: 'work' },
    { id: 'b', start: '19:00', end: '20:00', title: 'skin bar', calendar: 'family' },
  ])
  assert.equal(blocks.length, 2)
  assert.equal(blocks[0].title, '工研院會')
  assert.equal(blocks[1].domain, 'family')
})

test('畫面拿掉顯示全部 Bot 與本週當日行程，並接上電量與 7 天全貌', () => {
  const map = readFileSync(new URL('../src/hy-city/CityMap.jsx', import.meta.url), 'utf8')
  const mobile = readFileSync(new URL('../src/hy-city/MobileHyCity.jsx', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  const home = readFileSync(new URL('../src/pages/Home.jsx', import.meta.url), 'utf8')
  const api = readFileSync(new URL('../src/api.js', import.meta.url), 'utf8')
  assert.equal(map.includes('顯示全部 Bot'), false)
  assert.equal(map.includes('hc-m-botoggle'), false)
  assert.match(mobile, /今日冒險/)
  assert.match(mobile, /hc-m-keys/)
  assert.match(mobile, /WeekTimeGrid/)
  assert.match(mobile, /返回 7 天全貌/)
  assert.equal(mobile.includes('hc-m-replaydays'), false)
  assert.equal(mobile.includes('capability_growth?.summary'), false)
  assert.equal(page.includes('capability_growth.summary'), false)
  assert.match(page, /WeekTimeGrid/)
  assert.match(mobile, /\+ 排入/)
  assert.equal(mobile.includes('本週總評 & 下週重點'), false)
  assert.equal(/formatMdWeek\(weekPicked\)\} 行程/.test(mobile), false)
  assert.match(mobile, /能力提升/)
  assert.match(mobile, /體驗提升/)
  assert.match(mobile, /TimeMetrics/)
  const metrics = readFileSync(new URL('../src/hy-city/WeekMetrics.jsx', import.meta.url), 'utf8')
  assert.match(metrics, /時間分配/)
  assert.equal(metrics.includes('這週能力面'), false)
  assert.equal(metrics.includes('這週體驗面'), false)
  assert.match(mobile, /繼續/)
  assert.match(page, /WeekBattery/)
  assert.match(page, /返回 7 天全貌/)
  assert.match(home, /WeekBattery/)
  assert.match(api, /\/api\/hy-city\/quota-status|fetchQuotaStatusApi/)
  assert.match(api, /fetchWeekSummaryApi/)
})
