import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const files = {
  '950157 看板': '../public/950157-dashboard.html',
  '個人看板': '../public/personal-dashboard.html',
  'Sam 看板': '../public/sam-dashboard.html',
}

for (const [name, rel] of Object.entries(files)) {
  const src = readFileSync(new URL(rel, import.meta.url), 'utf8')
  test(`${name} 先嘗試 refresh，401/403 顯示尚未登入而不是離線`, () => {
    assert.doesNotMatch(src, /var ACCESS_TOKEN/)
    assert.doesNotMatch(src, /Authorization':'Bearer '\+ACCESS_TOKEN/)
    assert.match(src, /function getAccessToken\(/)
    assert.match(src, /function getHeaders\(/)
    assert.match(src, /if \(tok\) h\['Authorization'\] = 'Bearer ' \+ tok/)
    assert.match(src, /\/api\/auth\/refresh/)
    assert.match(src, /credentials:'include'/)
    assert.match(src, /isAuthStatus/)
    assert.match(src, /⚠ 尚未登入/)
    assert.match(src, /id="loginHint"/)
    assert.match(src, /href="\.\/"/)
    assert.match(src, /target="_top"/)
    assert.match(src, /last-updated\.is-alert/)
    assert.match(src, /請先登入網站/)
  })
}

test('950157 與個人看板只有非登入失敗才顯示離線；Sam 離線時仍禁止儲存', () => {
  const a = readFileSync(new URL('../public/950157-dashboard.html', import.meta.url), 'utf8')
  const b = readFileSync(new URL('../public/personal-dashboard.html', import.meta.url), 'utf8')
  const c = readFileSync(new URL('../public/sam-dashboard.html', import.meta.url), 'utf8')
  assert.match(a, /⚠ 離線/)
  assert.doesNotMatch(a, /⚠ 離線模式/)
  assert.match(b, /⚠ 離線/)
  assert.doesNotMatch(b, /⚠ 離線模式/)
  assert.match(c, /⚠ 離線模式（禁止儲存）/)
  assert.match(c, /離線模式，禁止儲存/)
})
