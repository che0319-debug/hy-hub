import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import vm from 'node:vm'

const src = readFileSync(new URL('../public/hy-ui/finance-calc.js', import.meta.url), 'utf8')
const ctx = {}
vm.runInNewContext(src, ctx)
const { computeMetrics, missingInputs } = ctx.HYFinanceCalc

// 範例資料（不是真實數字）；後端 hy-agent-v2 test_personal_finance.py 用同一組，結果必須一致。
const EXAMPLE = {
  debts: [
    { id: 'd1', name: '範例信貸', balance: 300000, monthly_payment: 9000, annual_rate: 6.5, payoff: '2029-06' },
    { id: 'd2', name: '範例車貸', balance: 200000, monthly_payment: 6000, annual_rate: 3.2, payoff: '2028-12' },
  ],
  assets: [{ id: 'a1', name: '範例存款', value: 120000 }, { id: 'a2', name: '範例 ETF', value: 200000 }],
  incomes: [{ id: 'i1', name: '範例薪資', monthly: 60000, passive: false }, { id: 'i2', name: '範例股利', monthly: 3000, passive: true }],
  expenses: [{ id: 'e1', name: '範例生活費', monthly: 30000 }, { id: 'e2', name: '範例保險', monthly: 3000 }],
  available_funds: 120000,
  goal: { amount: 100000, deadline: '2027-12-05', target: '一年內現金流轉正（範例）' },
}
const EXPECTED = {
  total_debt: 500000, monthly_debt_payment: 15000, monthly_income: 63000, passive_income: 3000,
  monthly_expense: 33000, total_assets: 320000, net_cash_flow: 15000,
  debt_payment_ratio: 0.2381, emergency_months: 2.5, passive_coverage: 0.0625,
}
const clone = o => JSON.parse(JSON.stringify(o))

test('理財指標公式（與後端同一組範例）', () => {
  assert.deepEqual({ ...computeMetrics(EXAMPLE) }, EXPECTED)
  assert.deepEqual([...missingInputs(EXAMPLE)], [])
})

test('缺資料回 null，不用 0 假裝', () => {
  const m = computeMetrics({})
  for (const v of Object.values(m)) assert.equal(v, null)
  assert.deepEqual([...missingInputs({})], ['debts', 'incomes', 'expenses', 'available_funds'])
  const p = clone(EXAMPLE); p.debts[1].balance = null; p.incomes = []
  const n = computeMetrics(p)
  assert.equal(n.total_debt, null); assert.equal(n.monthly_debt_payment, 15000)
  assert.equal(n.monthly_income, null); assert.equal(n.net_cash_flow, null)
  assert.equal(n.debt_payment_ratio, null); assert.equal(n.passive_coverage, null)
  assert.equal(n.emergency_months, 2.5)
})

test('勾「目前沒有負債」才算 0；分母 0 不算比率', () => {
  const p = clone(EXAMPLE); p.debts = []; p.no_debt = true
  const m = computeMetrics(p)
  assert.equal(m.total_debt, 0); assert.equal(m.net_cash_flow, 30000); assert.equal(m.debt_payment_ratio, 0)
  const z = computeMetrics({ no_debt: true, incomes: [{ monthly: 0 }], expenses: [{ monthly: 0 }], available_funds: 10 })
  assert.equal(z.debt_payment_ratio, null); assert.equal(z.emergency_months, null); assert.equal(z.passive_coverage, null)
  assert.equal(computeMetrics({ incomes: [{ monthly: 'abc' }] }).monthly_income, null)
})

// ── 隱私：理財只出現在個人看板，其他看板、K組頁、React 程式碼都不能碰 ──
function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = `${dir}/${name}`
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}
const root = new URL('..', import.meta.url).pathname
const FINANCE = /personal-finance|finance-tab|finance-calc|HYFinanceCalc|個人理財|financeRoot/
const ALLOWED = new Set([
  'public/personal-dashboard.html', 'public/hy-ui/finance-tab.js', 'public/hy-ui/finance-tab.css', 'public/hy-ui/finance-calc.js',
])

test('理財只在個人看板：其他看板、K組頁、src 都不引用', () => {
  const files = [...walk(`${root}public`), ...walk(`${root}src`)].filter(f => /\.(html|js|mjs|jsx|css|json)$/.test(f))
  const hits = files.map(f => f.slice(root.length)).filter(rel => !ALLOWED.has(rel) && FINANCE.test(readFileSync(root + rel, 'utf8')))
  assert.deepEqual(hits, [])
  for (const page of ['public/950157-dashboard.html', 'public/family-dashboard.html', 'public/sam-dashboard.html']) {
    assert.doesNotMatch(readFileSync(root + page, 'utf8'), FINANCE, page)
  }
})

test('理財前端不存瀏覽器、不放資料、只走登入的後端', () => {
  const tab = readFileSync(`${root}public/hy-ui/finance-tab.js`, 'utf8')
  const code = tab.replace(/\/\*[\s\S]*?\*\//g, '')
  assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie/)
  assert.match(code, /window\.getHeaders\(/)
  assert.match(code, /'\/api\/personal-finance'/)
  assert.doesNotMatch(src.replace(/\/\*[\s\S]*?\*\//g, ''), /fetch\(|Storage/)
  const page = readFileSync(`${root}public/personal-dashboard.html`, 'utf8')
  assert.match(page, /data-tab="finance">💰 個人理財</)
  assert.match(page, /id="financeRoot"/)
  assert.match(page, /<html lang="zh-TW" data-bot="personal">/)
  // 分頁第一次打開才讀，不在看板載入時就抓理財資料
  assert.match(tab, /tab\.addEventListener\('click', function \(\) \{ if \(!st\.loaded && !st\.loading\) load\(\); \}\)/)
  assert.match(tab, /3424ed10-6150-46f6-a792-14ce2dd75b20/)
})

test('repo 裡沒有理財資料檔', () => {
  const files = walk(`${root}public`).concat(walk(`${root}src`)).filter(f => /finance/i.test(f) && /\.json$/.test(f))
  assert.deepEqual(files, [])
})
