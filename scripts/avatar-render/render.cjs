// 用法：先 npm run dev（5173），再 node scripts/avatar-render/render.cjs <outDir> kind1 kind2 ...
// 球形的 950157 以 half=0.30／cy=0.235 與既有 p950157.png 同尺寸同構圖；K 組四人與 Emma／劍心／阿樂的外形比球大，放寬到 0.36 以免被切邊。
const K = new Set(['cw', 'tiffany', 'frank', 'terry', 'emma', 'jianxin', 'ale', 'vita', 'buffett'])
// HY 帶隊長徽章、四瓣星頂端較高，用更大的取景框 [half, cy]：
const FRAME = { hy: [0.38, 0.30] }
const { chromium } = require('playwright'), fs = require('fs'), path = require('path')
;(async () => {
  const [out, ...kinds] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  for (const kind of kinds) {
    const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })
    page.on('pageerror', e => console.error('pageerror', e.message))
    await page.goto(`http://127.0.0.1:5173/scripts/avatar-render/index.html?kind=${kind}&half=${process.env.AV_HALF||FRAME[kind]?.[0]||(K.has(kind)?0.36:0.30)}&cy=${process.env.AV_CY||FRAME[kind]?.[1]||(K.has(kind)?0.28:0.235)}`)
    await page.waitForFunction(() => window.__done === true, null, { timeout: 30000 })
    await page.locator('#c').screenshot({ path: path.join(out, kind + '.png'), omitBackground: true })
    await page.close(); console.log('rendered', kind)
  }
  await browser.close()
})()
