import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { officeTime, officeView, projectLastActivityAt } from '../src/lib/botOfficeView.mjs'

test('projectLastActivityAt 取工作日誌與卡片 updated_at 之中較新者', () => {
  const card = '2026-11-27T01:43:24.556404+00:00'
  const logNewer = '2026-12-02T09:34:34.775279+00:00'
  const logOlder = '2026-11-20T03:00:00.000Z'
  assert.equal(projectLastActivityAt(card, [{ at: logNewer }]), officeTime(logNewer))
  assert.equal(projectLastActivityAt(card, [{ at: logOlder }]), officeTime(card))
  assert.equal(projectLastActivityAt(card, []), officeTime(card))
  assert.equal(projectLastActivityAt(card, [{ content: 'no time' }]), officeTime(card))
  assert.equal(projectLastActivityAt(null, []), null)
  assert.equal(projectLastActivityAt(null, [{ at: logNewer }]), officeTime(logNewer))
})

test('officeView.last_activity_at 使用該專案 logs，updated_at 仍是卡片時間', () => {
  const card = '2026-11-29T02:57:00+00:00'
  const log = '2026-12-01T09:34:47.787938+00:00'
  const view = officeView({
    id: 'p-025',
    title: '週報回應',
    ownerBot: '950157',
    stage: 'assigned',
    displayStage: 'assigned',
    displayLabel: '規劃中',
    displayTone: 'wait',
    allDecisions: [],
    logs: [{ id: 'log-1', project: 'p-025', at: log, content: '已寫提案草稿', actor: '950157' }],
    requests: [],
    source: { goal: '週報', updated_at: card, packages: [] },
  })
  assert.equal(view.updated_at, officeTime(card))
  assert.equal(view.last_activity_at, officeTime(log))
})

test('清單頁以台北時區顯示最後活動時間', async () => {
  const src = readFileSync(new URL('../src/pages/OfficeHome.jsx', import.meta.url), 'utf8')
  assert.match(src, /timeZone:'Asia\/Taipei'/)
  assert.match(src, /最後活動/)
  assert.match(src, /last_activity_at/)
})
