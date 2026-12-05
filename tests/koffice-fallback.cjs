/* WebGL 關閉／context lost 時應自動改用既有 2D；手機手勢只攔截地圖。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.KOFFICE_BASE_URL || 'http://127.0.0.1:5173/950157-dashboard.html';

const officeState = {
  decisions: [{ id: 'test-open', project: 'test-project', owner_bot: '950157', status: 'open', title: '測試資料：待拍板' }],
};

async function stub(context) {
  await context.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (['localhost', '127.0.0.1'].includes(u.hostname)) return route.continue();
    if (u.pathname === '/api/office/state') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(officeState) });
    }
    if (u.pathname === '/api/950157-koffice') {
      return route.fulfill({ contentType: 'application/json', body: '{}' });
    }
    return route.fulfill({ contentType: 'application/json', body: '{}' });
  });
}

const launchBase = {
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
};

(async () => {
  const noGl = await chromium.launch({
    ...launchBase,
    args: [...launchBase.args, '--disable-webgl', '--disable-3d-apis', '--use-gl=disabled'],
  });
  try {
    const context = await noGl.newContext({ viewport: { width: 1280, height: 1400 } });
    await stub(context);
    const page = await context.newPage();
    await page.goto(base + '?tab=koffice', { waitUntil: 'domcontentloaded' });
    await page.locator('.ko-decisions a').waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    assert.equal(await page.locator('.ko-stage-2d').isVisible(), true, '無 WebGL 應顯示平面圖');
    assert.equal(await page.locator('.ko-stage-3d').isVisible(), false, '無 WebGL 應隱藏 3D');
    const note = page.locator('.ko-3d-note');
    assert.equal(await note.count(), 1, '要有備援提示');
    assert.match(await note.innerText(), /平面圖/);
    const reason = await note.getAttribute('data-reason');
    assert.ok(reason === 'no-webgl' || reason === 'load-failed', '備援原因應是 no-webgl 或 load-failed，實際：' + reason);
    await context.close();
  } finally {
    await noGl.close();
  }

  const withGl = await chromium.launch({
    ...launchBase,
    args: [...launchBase.args, '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-webgl'],
  });
  try {
    const context = await withGl.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await stub(context);
    const page = await context.newPage();
    await page.goto(base + '?tab=koffice', { waitUntil: 'domcontentloaded' });
    await page.locator('.ko-3d-canvas canvas').waitFor({ timeout: 20000 });
    await page.waitForTimeout(600);
    const stats = await page.evaluate(() => window.__KO3D_API?.getStats?.());
    assert.ok(stats, 'getStats 要可用');
    assert.ok(stats.pixelRatio <= 1.5, '手機 pixelRatio ≤ 1.5，實際：' + stats.pixelRatio);
    assert.equal(stats.shadows, false, '窄螢幕關陰影');
    const view = await page.evaluate(() => window.__KO3D_API.getView());
    assert.ok(view.frustum > 11, '直式預設鏡頭應比桌面遠，實際：' + view.frustum);

    const overlap = await page.evaluate(() => {
      const vis = el => {
        const s = getComputedStyle(el);
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const tags = [...document.querySelectorAll('.ko-3d-tag')].filter(vis).map(e => e.getBoundingClientRect());
      const rooms = [...document.querySelectorAll('.ko-3d-room')].filter(vis).map(e => e.getBoundingClientRect());
      const hits = [];
      for (const r of rooms) for (const t of tags) {
        const pad = 2;
        if (r.left < t.right + pad && r.right > t.left - pad && r.top < t.bottom + pad && r.bottom > t.top - pad) {
          hits.push([r, t]);
        }
      }
      return { tagN: tags.length, roomVis: rooms.length, roomDom: document.querySelectorAll('.ko-3d-room').length, hits: hits.length };
    });
    assert.equal(overlap.roomDom, 6, '六間房標牌仍在 DOM');
    assert.equal(overlap.hits, 0, '可見的房名與人名牌不可重疊：' + JSON.stringify(overlap));
    assert.ok(overlap.tagN >= 1, '至少看得到人名牌');

    const before = await page.evaluate(() => window.__KO3D_API.getView());
    const box = await page.locator('.ko-stage-3d').boundingBox();
    assert.ok(box);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(200);
    const afterWheel = await page.evaluate(() => window.__KO3D_API.getView());
    assert.ok(afterWheel.frustum > before.frustum, '在地圖上滾輪應縮放，不捲頁面');
    const scrollBefore = await page.evaluate(() => window.scrollY);
    const card = await page.locator('.ko-cards, .ko-decisions, .ko-goal').first().boundingBox();
    if (card) {
      await page.mouse.move(card.x + Math.min(40, card.width / 2), card.y + 10);
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(200);
      const scrollAfter = await page.evaluate(() => window.scrollY);
      assert.ok(scrollAfter > scrollBefore, '地圖以外的區塊仍要能捲動，scroll ' + scrollBefore + ' → ' + scrollAfter);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const panBefore = await page.evaluate(() => window.__KO3D_API.getView());
    await page.mouse.move(mid.x, mid.y);
    await page.mouse.down();
    await page.mouse.move(mid.x + 80, mid.y + 40, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    const panAfter = await page.evaluate(() => window.__KO3D_API.getView());
    assert.ok(Math.abs(panAfter.tx - panBefore.tx) > 0.05 || Math.abs(panAfter.tz - panBefore.tz) > 0.05, '在地圖內拖曳應平移鏡頭');

    await page.evaluate(() => {
      const c = document.querySelector('.ko-3d-canvas canvas');
      c.dispatchEvent(new Event('webglcontextlost', { bubbles: true, cancelable: true }));
    });
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.ko-stage-2d').isVisible(), true, 'context lost 後顯示平面圖');
    assert.equal(await page.locator('.ko-stage-3d').isVisible(), false);
    assert.match(await page.locator('.ko-3d-note').innerText(), /平面圖/);
    assert.equal(await page.locator('.ko-3d-note').getAttribute('data-reason'), 'webgl-lost');
    await context.close();
  } finally {
    await withGl.close();
  }
  console.log('koffice-fallback ok');
})().catch(e => { console.error(e); process.exitCode = 1; });
