/* 只有 3D：WebGL 關閉／context lost 時只顯示一行提示（不再有平面圖）；名牌不重疊；手機手勢只攔截地圖。 */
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

const OVERLAP = () => {
  const vis = el => {
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const hit = (a, b, pad) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
  const tags = [...document.querySelectorAll('.ko-3d-tag[data-person]')].filter(vis).map(e => e.getBoundingClientRect());
  const rooms = [...document.querySelectorAll('.ko-3d-room')].filter(vis).map(e => e.getBoundingClientRect());
  let hits = 0, tagHits = 0;
  for (const r of rooms) for (const t of tags) if (hit(r, t, 2)) hits++;
  for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) if (hit(tags[i], tags[j], 0)) tagHits++;
  return { tagN: tags.length, roomVis: rooms.length, roomDom: document.querySelectorAll('.ko-3d-room').length, hits, tagHits };
};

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
    assert.equal(await page.locator('.ko-stage-2d, .ko-view-switch, [data-view]').count(), 0, '平面圖與切換鈕已移除');
    assert.equal(await page.locator('.ko-stage-3d').isVisible(), false, '無 WebGL 應隱藏 3D');
    const note = page.locator('.ko-3d-note');
    assert.equal(await note.count(), 1, '要有一行提示');
    assert.equal(await note.isVisible(), true);
    assert.equal(await note.getAttribute('data-reason'), 'no-webgl', '無 WebGL 的原因應是 no-webgl');
    assert.equal((await note.innerText()).trim(), '此裝置不支援 3D 顯示');
    assert.equal(await page.locator('.ko-card').count() >= 3, true, '其他卡片（待你拍板、科專、BP）照常顯示');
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

    const overlap = await page.evaluate(OVERLAP);
    assert.equal(overlap.roomDom, 6, '六間房標牌仍在 DOM');
    assert.equal(overlap.roomVis, 6, '手機預設六間房名都看得到');
    assert.equal(overlap.hits, 0, '可見的房名與人名牌不可重疊：' + JSON.stringify(overlap));
    assert.equal(overlap.tagHits, 0, '人名牌彼此不可重疊：' + JSON.stringify(overlap));
    assert.equal(overlap.tagN, 5, '五個人名牌都看得到');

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
    assert.equal(await page.locator('.ko-stage-3d').isVisible(), false);
    assert.equal(await page.locator('.ko-stage-2d').count(), 0, 'context lost 後不會冒出平面圖');
    assert.match(await page.locator('.ko-3d-note').innerText(), /3D 顯示中斷/);
    assert.equal(await page.locator('.ko-3d-note').getAttribute('data-reason'), 'webgl-lost');
    await context.close();

    const desk = await withGl.newContext({ viewport: { width: 1280, height: 1400 } });
    await stub(desk);
    const dp = await desk.newPage();
    await dp.goto(base + '?tab=koffice', { waitUntil: 'domcontentloaded' });
    await dp.locator('.ko-3d-canvas canvas').waitFor({ timeout: 20000 });
    await dp.waitForTimeout(1500);
    const dOver = await dp.evaluate(OVERLAP);
    assert.equal(dOver.tagN, 5, '桌面五個人名牌都看得到');
    assert.equal(dOver.roomVis, 6, '桌面六間房名都看得到');
    assert.equal(dOver.tagHits, 0, '桌面人名牌彼此不可重疊：' + JSON.stringify(dOver));
    assert.equal(dOver.hits, 0, '桌面房名與人名牌不可重疊：' + JSON.stringify(dOver));
    const rooms = await dp.locator('.ko-3d-tag[data-person]').evaluateAll(n => Object.fromEntries(n.map(e => [e.dataset.person, e.dataset.room])));
    assert.deepEqual(rooms, { '950157': 'meeting', cw: 'k100', tiffany: 'k100', frank: 'k200', terry: 'k300' }, '待命的人留在自己房間，950157 有待拍板 → 會議室');
    await dp.waitForTimeout(3000);
    const later = await dp.evaluate(OVERLAP);
    assert.equal(later.tagHits, 0, '過一陣子名牌仍不重疊（待命不在走廊遊走）');
    await desk.close();
  } finally {
    await withGl.close();
  }
  console.log('koffice-fallback ok');
})().catch(e => { console.error(e); process.exitCode = 1; });
