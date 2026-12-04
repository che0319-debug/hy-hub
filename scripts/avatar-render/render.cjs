// 用法：先 npm run dev（5173），再 node scripts/avatar-render/render.cjs <outDir> kind1 kind2 ...
const { chromium } = require('playwright'), fs = require('fs'), path = require('path')
;(async () => {
  const [out, ...kinds] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  for (const kind of kinds) {
    const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })
    page.on('pageerror', e => console.error('pageerror', e.message))
    await page.goto(`http://127.0.0.1:5173/scripts/avatar-render/index.html?kind=${kind}`)
    await page.waitForFunction(() => window.__done === true, null, { timeout: 30000 })
    await page.locator('#c').screenshot({ path: path.join(out, kind + '.png'), omitBackground: true })
    await page.close(); console.log('rendered', kind)
  }
  await browser.close()
})()
