import test from 'node:test'
import assert from 'node:assert/strict'
import { freshness, confirmedByNote } from '../src/lib/memoryFreshness.js'

// 2026-10-04 10:00 台北
const now = Date.parse('2026-10-04T02:00:00Z')

test('今天、昨天為綠', () => {
  assert.equal(freshness('2026-10-04T01:30:00Z', now).level, 'fresh')
  assert.match(freshness('2026-10-04T01:30:00Z', now).label, /^今天 09:30$/)
  const y = freshness('2026-10-03T04:03:27Z', now)
  assert.deepEqual([y.level, y.label], ['fresh', '昨天'])
})

test('台北跨日：UTC 前一天 16:30 已是台北今天', () => {
  assert.equal(freshness('2026-10-03T16:30:00Z', now).days, 0)
})

test('2–7 天為黑，超過 7 天為紅', () => {
  assert.deepEqual([freshness('2026-09-30T00:13:11Z', now).level, freshness('2026-09-30T00:13:11Z', now).label], ['aging', '4 天前'])
  assert.equal(freshness('2026-09-27T01:00:00Z', now).level, 'aging')   // 7 天
  assert.equal(freshness('2026-09-26T01:00:00Z', now).level, 'stale')   // 8 天
})

test('沒有時間為無資料', () => {
  assert.equal(freshness(null, now).level, 'none')
  assert.equal(freshness('not-a-date', now).level, 'none')
})

test('auto_24h 顯示自動確認，其他顯示原值，沒有欄位不加註', () => {
  assert.equal(confirmedByNote('auto_24h'), '自動確認')
  assert.equal(confirmedByNote('human_hy'), 'human_hy')
  assert.equal(confirmedByNote('  auto_24h  '), '自動確認')
  assert.equal(confirmedByNote(undefined), '')
  assert.equal(confirmedByNote(null), '')
  assert.equal(confirmedByNote(''), '')
  assert.equal(confirmedByNote('   '), '')
})

test('長期記憶標籤：有確認來源才加在時間後面，沒有欄位維持原畫面', () => {
  const iso = '2026-10-04T01:30:00Z'
  const time = freshness(iso, now).label
  assert.equal(time, '今天 09:30')
  const withAuto = confirmedByNote('auto_24h')
  const withHuman = confirmedByNote('human_hy')
  const missing = confirmedByNote(undefined)
  assert.equal(withAuto ? `${time}・${withAuto}` : time, '今天 09:30・自動確認')
  assert.equal(withHuman ? `${time}・${withHuman}` : time, '今天 09:30・human_hy')
  assert.equal(missing ? `${time}・${missing}` : time, '今天 09:30')
})
