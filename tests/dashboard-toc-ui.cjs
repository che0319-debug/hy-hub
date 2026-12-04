/* Sam／個人看板章節目錄：攔截外部請求，標題用畫面上既有的測試段落。 */
const assert = require('node:assert/strict')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.DASHBOARD_BASE_URL || 'http://127.0.0.1:5173'
;(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN || undefined, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  try {
    for (const path of ['/sam-dashboard.html', '/personal-dashboard.html']) {
      for (const width of [1280, 390]) {
        const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } })
        await ctx.addInitScript(() => { try { sessionStorage.setItem('hy_life_os_access_token', btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: 'hy' })) + '.test') } catch (e) {} })
        await ctx.route('**/*', async route => {
          const u = new URL(route.request().url())
          if (['localhost', '127.0.0.1'].includes(u.hostname)) return route.continue()
          return route.fulfill({ contentType: 'application/json', body: '{}' })
        })
        const page = await ctx.newPage()
        await page.goto(base + path, { waitUntil: 'domcontentloaded' })
        await page.waitForSelector('.tabs', { timeout: 15000 })
        await page.evaluate(() => {
          const tab = document.querySelector('.tab-content.active')
          if (!tab) throw new Error('no active tab')
          tab.style.minHeight = '1600px'
          ;['測試章節甲', '測試章節乙', '測試章節丙'].forEach((t, i) => {
            const d = document.createElement('div')
            d.className = 'section-title'
            d.textContent = t
            d.style.marginTop = (i ? 480 : 80) + 'px'
            tab.appendChild(d)
          })
        })
        await page.waitForFunction(() => document.querySelectorAll('.hy-toc-link').length >= 3, null, { timeout: 8000 })
        const toc = page.locator('.hy-toc')
        assert.equal(await toc.getAttribute('hidden'), null, path + ' 章節目錄應顯示')
        if (path.includes('sam-dashboard')) {
          const afterHeader = await page.evaluate(() => {
            const header = document.querySelector('header')
            const toc = document.querySelector('.hy-toc')
            return !!(header && toc && header.nextElementSibling === toc)
          })
          assert.equal(afterHeader, true, 'Sam 的目錄應在 header 後面，不擠進頁首')
        }
        await page.locator('.hy-toc-link', { hasText: '測試章節丙' }).click()
        await page.waitForTimeout(500)
        const visible = await page.locator('.section-title', { hasText: '測試章節丙' }).evaluate(h => {
          const r = h.getBoundingClientRect()
          return r.top < innerHeight && r.bottom > 0
        })
        assert.equal(visible, true, path + ' 點章節要捲到該段')
        if (width === 390) {
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, path + ' 390 不橫向溢出')
        }
        await ctx.close()
      }
    }
  } finally { await browser.close() }
})().catch(e => { console.error(e); process.exitCode = 1 })
