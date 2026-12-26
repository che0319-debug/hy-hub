import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inferLandmark } from '../src/hy-city/landmarks.mjs'
import { locationOfLandmark, landmarkOfLocation } from '../src/hy-city/locations.mjs'
import {
  applyLifeLogDelta, buildBlankEveningPayload, buildUserNotePayload, fuseTimelineEvents,
  lifeLogFingerprint, lifeLogHeat, mergeLifeLogs, normalizeLifeLogPayload,
} from '../src/hy-city/lifeLog.mjs'
import { fetchMapBlob, loadMapObjectUrl, revokeObjectUrl } from '../src/hy-city/mapBlob.mjs'
import {
  deleteWishlistApi, fetchWishlistApi, patchWishlistApi, postCalendarApproveApi,
  postLifeLogApi, postWishlistApi,
} from '../src/hy-city/cityApi.mjs'
import { wishFromRemote, wishToRemote } from '../src/hy-city/wishlistRemote.mjs'
import {
  approveRequestBody, buildApproveDraft, canSubmitApprove,
} from '../src/hy-city/calendarApprove.mjs'
import {
  MINI_CHAT_CHIPS, buildMiniChatBubbles, cacheShortAnswer, confirmLabel, isCacheQuestion,
} from '../src/hy-city/miniChat.mjs'
import { briefLinesFromPayload, pickDigestView, pickRecSource, recsFromPayload } from '../src/hy-city/digest.mjs'
import { isoWeekKey } from '../src/hy-city/isoWeek.mjs'

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => body,
  }
}

test('skin bar 與保養關鍵字優先對到 wellness／保養館', () => {
  for (const title of ['skin bar', 'Skin Bar', '美膚', '皮膚管理', '護膚', '醫美', '聯安', '健檢', '保養', '髮廊', '理髮']) {
    assert.equal(inferLandmark(title), 'care', title)
  }
  assert.equal(locationOfLandmark('care'), 'wellness')
  assert.equal(landmarkOfLocation('wellness'), 'care')
  assert.notEqual(inferLandmark('skin bar'), 'home')
})

test('Bearer blob 載圖成功，404 則 fallback', async () => {
  const png = new Blob([Uint8Array.from([137, 80, 78, 71])], { type: 'image/png' })
  const calls = []
  const fetchOk = async (url, opts) => {
    calls.push({ url, headers: opts.headers })
    return { ok: true, status: 200, blob: async () => png }
  }
  const loaded = await loadMapObjectUrl({
    kind: 'daily',
    date: '2026-12-26',
    fetchImpl: fetchOk,
    base: 'https://example.test',
    headers: { Authorization: 'Bearer test-token' },
  })
  assert.equal(loaded.fallback, false)
  assert.ok(loaded.url)
  assert.match(calls[0].url, /\/api\/hy-city\/daily-map\?date=2026-12-26/)
  assert.equal(calls[0].headers.Authorization, 'Bearer test-token')
  revokeObjectUrl(loaded.url)

  const missing = await fetchMapBlob({
    kind: 'weekly',
    week: '2026-W52',
    fetchImpl: async () => ({ ok: false, status: 404, blob: async () => null }),
    headers: { Authorization: 'Bearer test-token' },
  })
  assert.equal(missing.ok, false)
  assert.equal(missing.status, 404)
  const fallback = await loadMapObjectUrl({
    kind: 'weekly',
    week: '2026-W52',
    fetchImpl: async () => ({ ok: false, status: 404 }),
  })
  assert.equal(fallback.fallback, true)
  assert.equal(fallback.url, null)
})

test('wishlist CRUD API 走 Bearer 與正確路由', async () => {
  const store = []
  const fetchImpl = async (url, opts = {}) => {
    assert.equal(opts.headers.Authorization, 'Bearer wish-token')
    if (url.endsWith('/api/hy-city/wishlist') && (!opts.method || opts.method === 'GET')) {
      return jsonResponse({ items: store })
    }
    if (url.endsWith('/api/hy-city/wishlist') && opts.method === 'POST') {
      const body = JSON.parse(opts.body)
      const item = { id: 'w1', status: 'open', ...body }
      store.push(item)
      return jsonResponse(item, 201)
    }
    if (url.includes('/api/hy-city/wishlist/w1') && opts.method === 'PATCH') {
      store[0] = { ...store[0], ...JSON.parse(opts.body) }
      return jsonResponse(store[0])
    }
    if (url.includes('/api/hy-city/wishlist/w1') && opts.method === 'DELETE') {
      store.length = 0
      return jsonResponse({ ok: true, id: 'w1' })
    }
    return jsonResponse({ error: 'nope' }, 500)
  }
  const ctx = { fetchImpl, base: 'https://example.test', headers: { Authorization: 'Bearer wish-token' } }
  const created = await postWishlistApi(wishToRemote({ title: '湖畔散步', minutes: 30, landmark: 'park' }), ctx)
  assert.equal(created.location, 'lake')
  const listed = await fetchWishlistApi(ctx)
  assert.equal(listed.items.length, 1)
  assert.equal(wishFromRemote(listed.items[0]).landmark, 'park')
  const patched = await patchWishlistApi('w1', { status: 'scheduled' }, ctx)
  assert.equal(patched.status, 'scheduled')
  await deleteWishlistApi('w1', ctx)
  const empty = await fetchWishlistApi(ctx)
  assert.equal(empty.items.length, 0)
})

test('life-log 寫入與 since 輪詢無變動不重繪', async () => {
  const rows = []
  const fetchImpl = async (url, opts = {}) => {
    assert.equal(opts.headers.Authorization, 'Bearer log-token')
    if (opts.method === 'POST') {
      const body = JSON.parse(opts.body)
      const item = {
        id: 'log-1',
        ...body,
        created_at: '2026-12-26T10:00:00Z',
        updated_at: '2026-12-26T10:00:00Z',
      }
      rows.push(item)
      return jsonResponse(item)
    }
    return jsonResponse({ items: rows })
  }
  const ctx = { fetchImpl, base: 'https://example.test', headers: { Authorization: 'Bearer log-token' } }
  const payload = buildUserNotePayload({ text: '今天走得很穩', date: '2026-12-26', time: '19:10', landmark: 'care' })
  assert.equal(payload.bot, 'user')
  assert.equal(payload.source_type, 'user_note')
  assert.equal(payload.location, 'wellness')
  assert.ok(payload.title.length <= 15)
  const saved = await postLifeLogApi(payload, ctx)
  const items = normalizeLifeLogPayload({ items: [saved] })
  assert.equal(items[0].landmark, 'care')
  const fused = fuseTimelineEvents([{ id: 'e1', start: '09:00', title: '站會' }], items, '2026-12-26')
  assert.equal(fused.some(ev => ev.lifeLog && ev.title === '今天走得很穩'), true)
  const deduped = fuseTimelineEvents([{ id: 'e2', start: '19:10', title: '今天走得很穩', landmark: 'care' }], items, '2026-12-26')
  assert.equal(deduped.some(ev => ev.lifeLog), false)
  assert.equal(lifeLogHeat(items, ['2026-12-26']).care, 1)

  const first = applyLifeLogDelta([], items)
  assert.equal(first.changed, true)
  const same = applyLifeLogDelta(first.items, items)
  assert.equal(same.changed, false)
  assert.equal(same.items, first.items)
  assert.equal(lifeLogFingerprint(first.items), lifeLogFingerprint(same.items))
  const blank = buildBlankEveningPayload({ date: '2026-12-26' })
  assert.equal(blank.title, '今晚留空')
  const merged = mergeLifeLogs(items, [])
  assert.equal(merged.length, 1)
})

test('calendar-approve 未按確認絕不送出，確認後帶 confirmed_by_user: true', async () => {
  const gap = { id: 'g1', date: '2026-12-26', start: '17:00', end: '19:00', minutes: 120 }
  const rec = { title: '湖畔散步 30 分', minutes: 30, landmark: 'park', bot: '阿樂' }
  const draft = buildApproveDraft({ gap, rec })
  assert.equal(draft.calendar, 'primary')
  assert.equal(canSubmitApprove({ confirmOpen: true, pressedConfirm: false }), false)
  assert.equal(canSubmitApprove({ confirmOpen: false, pressedConfirm: true }), false)
  assert.equal(canSubmitApprove({ confirmOpen: true, pressedConfirm: true }), true)

  let posted = 0
  const fetchImpl = async (url, opts = {}) => {
    posted += 1
    const body = JSON.parse(opts.body)
    assert.equal(url.endsWith('/api/hy-city/calendar-approve'), true)
    assert.equal(opts.headers.Authorization, 'Bearer cal-token')
    assert.equal(body.confirmed_by_user, true)
    assert.equal(body.calendar, 'primary')
    assert.equal(body.title, '湖畔散步 30 分')
    return jsonResponse({ event_id: 'evt-1', html_link: 'https://calendar.google.com/event?eid=evt-1', calendar: 'primary' })
  }
  await assert.rejects(
    () => postCalendarApproveApi({ ...approveRequestBody(draft), confirmed_by_user: false }, { fetchImpl, headers: { Authorization: 'Bearer cal-token' } }),
    /尚未確認/,
  )
  assert.equal(posted, 0)
  const ok = await postCalendarApproveApi(approveRequestBody(draft), {
    fetchImpl,
    base: 'https://example.test',
    headers: { Authorization: 'Bearer cal-token' },
  })
  assert.equal(posted, 1)
  assert.equal(ok.html_link.includes('calendar.google.com'), true)

  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  const dialog = readFileSync(new URL('../src/hy-city/ApproveDialog.jsx', import.meta.url), 'utf8')
  const agreeFn = page.slice(page.indexOf('function agreeRec'), page.indexOf('async function confirmApprove'))
  assert.match(agreeFn, /setApproveDraft/)
  assert.equal(agreeFn.includes('postCalendarApprove'), false)
  assert.match(page, /postCalendarApprove\(approveRequestBody/)
  assert.match(dialog, /確認寫入主曆/)
  assert.match(readFileSync(new URL('../src/hy-city/calendarApprove.mjs', import.meta.url), 'utf8'), /個人主曆 primary/)
})

test('迷你對話流 3 顆晶片與快取短答', () => {
  assert.deepEqual(MINI_CHAT_CHIPS.map(c => c.label), ['記一句感想', '加入許願', '今晚留空'])
  assert.equal(confirmLabel('note'), '確認寫入日記')
  assert.equal(confirmLabel('wish'), '確認加入許願')
  assert.equal(confirmLabel('blank'), '確認今晚留空')
  assert.equal(isCacheQuestion('今天缺什麼'), true)
  assert.equal(isCacheQuestion('推薦去哪'), true)
  const answer = cacheShortAnswer({
    question: '今天缺什麼',
    rhythmGaps: [{ text: '這週還沒排到運動或保養' }],
  })
  assert.match(answer, /運動或保養/)
  const go = cacheShortAnswer({
    question: '推薦去哪',
    recs: [{ title: '湖畔散步 30 分', landmark: 'park' }],
  })
  assert.match(go, /湖畔/)
  const bubbles = buildMiniChatBubbles({
    lifeLogs: [
      { id: '1', bot: 'vita', apiBot: 'vita', title: '保養', note: '皮膚穩', date: '2026-12-26', time: '19:00' },
      { id: '2', bot: 'wade', apiBot: 'wade', title: '重訓', note: '', date: '2026-12-26', time: '07:30' },
    ],
    briefLines: ['今天去了保養館', '小亮點：有記一筆', '明天輕鬆提示：晨會'],
    briefSource: 'live',
    limit: 5,
  })
  assert.ok(bubbles.length >= 3 && bubbles.length <= 5)
  const ui = readFileSync(new URL('../src/hy-city/MiniChat.jsx', import.meta.url), 'utf8')
  const chat = readFileSync(new URL('../src/hy-city/miniChat.mjs', import.meta.url), 'utf8')
  assert.match(ui, /記一句感想|MINI_CHAT_CHIPS/)
  assert.match(ui, /link\.label/)
  assert.match(chat, /在 Grok Bot 開啟與/)
  const page = readFileSync(new URL('../src/pages/HyCity.jsx', import.meta.url), 'utf8')
  assert.match(page, /postLifeLog/)
  assert.match(page, /persistWish/)
  assert.match(readFileSync(new URL('../src/hy-city/miniChat.mjs', import.meta.url), 'utf8'), /今晚留空/)
  assert.match(page, /buildBlankEveningPayload/)
})

test('日記與推薦 404 時標規則估算，有資料標真實來源', () => {
  const live = pickDigestView({ liveLines: ['去了健身房'], fallbackLines: ['規則'], liveOk: true })
  assert.equal(live.label, '真實日記')
  const fallback = pickDigestView({ liveLines: [], fallbackLines: ['規則'], liveOk: false })
  assert.equal(fallback.label, '規則估算')
  assert.equal(pickRecSource({ liveItems: [{ title: '散步' }], liveOk: true }).label, 'AI 推薦')
  assert.equal(pickRecSource({ liveItems: [], liveOk: false }).label, '規則估算')
  assert.deepEqual(briefLinesFromPayload({ payload: { lines: ['a', 'b', 'c'] } }), ['a', 'b', 'c'])
  assert.equal(recsFromPayload({ payload: { items: [{ title: '湖畔散步', location: 'lake' }] } })[0].landmark, 'park')
  assert.equal(isoWeekKey('2026-12-26'), '2026-W52')
})
