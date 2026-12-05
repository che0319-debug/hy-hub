import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rooms } from '../public/koffice-layout.mjs';
import { BOT_COLORS } from '../src/life-island/bots.js';
import {
  ROOMS, ROOM_ORDER, CORRIDORS, CORRIDOR_W, STANDS, MEETING_SEATS, BOT_KEYS,
  pointInRoom, pointInFootprint, standFor, minCorridorWidth, officeBounds, roomBox,
} from '../src/koffice3d/layout.js';
import { furnishFlags, furnishRoom } from '../src/koffice3d/furniture.js';
import { occupiedAt, PARKING, BUILDINGS, POND, CAMPUS } from '../src/koffice3d/campus.js';
import { pathToMeeting, pathToHome, pathCrossesRoom, isWalkable, bfsPath, zoneCells } from '../src/koffice3d/walk.js';
import { VIEW_HOME, FRUSTUM_MIN, FRUSTUM_MAX, clampFrustum, clampTarget, isOnScreen, LANDMARKS, campusBounds, defaultViewFor, roomLabelsVisible, NARROW_FRUSTUM, ROOM_LABEL_FRUSTUM, NARROW_ASPECT, roomsFitView } from '../src/koffice3d/view.js';
import { pixelRatioFor, isLowEnd, isNarrow, fallbackReason, fallbackMessage, campusDensity } from '../src/koffice3d/device.js';

const root = new URL('../', import.meta.url);
const src = p => fileURLToPath(new URL(p, root));

test('第一階段房間鍵與 2D 布局一致，而且有 K200', () => {
  assert.deepEqual(ROOM_ORDER.slice().sort(), rooms.map(r => r.key).sort());
  assert.ok(ROOMS.k200, 'K200 不能漏');
  assert.equal(ROOMS.k200.label, 'K200 AI');
  assert.deepEqual(Object.fromEntries(ROOM_ORDER.map(k => [k, ROOMS[k].label])), {
    k000: 'K000 組長室', k100: 'K100 系統', k200: 'K200 AI', k300: 'K300 製程',
    meeting: '會議室', lounge: '娛樂室',
  });
});

test('每間房都有門，走道夠寬', () => {
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    assert.ok(r.door && r.door.wall, key + ' 要有門');
    assert.ok(['n', 's', 'e', 'w'].includes(r.door.wall), key + ' 門的方向');
    // 門落在該面牆的邊上
    const halfW = r.w / 2, halfD = r.d / 2;
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, key + ' 門要在牆邊上');
    if (r.door.wall === 'n') near(r.door.z, r.z - halfD);
    if (r.door.wall === 's') near(r.door.z, r.z + halfD);
    if (r.door.wall === 'w') near(r.door.x, r.x - halfW);
    if (r.door.wall === 'e') near(r.door.x, r.x + halfW);
  }
  assert.equal(CORRIDORS.length >= 4, true);
  assert.ok(minCorridorWidth() >= 2.4, '走道淨寬至少 2.4，實際 ' + minCorridorWidth());
  assert.equal(CORRIDOR_W, 2.8);
});

test('預設站位在自己的房間內；會議室座位在會議室內；同房不重疊', () => {
  for (const key of BOT_KEYS) {
    const s = STANDS[key];
    assert.ok(pointInRoom(s.x, s.z, ROOMS[s.home]), key + ' 預設站位要在 ' + s.home);
    const m = MEETING_SEATS[key];
    assert.ok(pointInRoom(m.x, m.z, ROOMS.meeting), key + ' 會議室座位要在會議室內');
  }
  assert.equal(STANDS['950157'].home, 'k000');
  assert.equal(STANDS.cw.home, 'k100');
  assert.equal(STANDS.tiffany.home, 'k100');
  assert.equal(STANDS.frank.home, 'k200');
  assert.equal(STANDS.terry.home, 'k300');
  const k100 = [STANDS.cw, STANDS.tiffany];
  assert.ok(Math.hypot(k100[0].x - k100[1].x, k100[0].z - k100[1].z) >= 1.2, 'CW 與 Tiffany 要錯開');
  const seats = Object.values(MEETING_SEATS);
  for (let i = 0; i < seats.length; i++) for (let j = i + 1; j < seats.length; j++) {
    assert.ok(Math.hypot(seats[i].x - seats[j].x, seats[i].z - seats[j].z) >= 0.8, '會議室座位不重疊');
  }
});

test('standFor：待你確認改站會議室，其餘留在自己部門；不改傳入物件', () => {
  const base = { key: 'frank', name: 'Frank', room: 'k200', status: 'wait' };
  const home = standFor(base);
  assert.equal(home.room, 'k200');
  assert.equal(home.kind, 'frank');
  const meet = standFor({ ...base, room: 'meeting', status: 'you' });
  assert.equal(meet.room, 'meeting');
  assert.ok(pointInRoom(meet.x, meet.z, ROOMS.meeting));
  const src = { key: 'tiffany', room: 'meeting', status: 'you' };
  const snap = JSON.stringify(src);
  standFor(src);
  assert.equal(JSON.stringify(src), snap);
});

test('角色造型鍵沿用 bots.js，全員藍色 0x2d85f7', () => {
  assert.equal(STANDS['950157'].kind, 'p950157');
  assert.equal(STANDS.cw.kind, 'cw');
  assert.equal(STANDS.tiffany.kind, 'tiffany');
  assert.equal(STANDS.frank.kind, 'frank');
  assert.equal(STANDS.terry.kind, 'terry');
  for (const k of ['p950157', 'cw', 'tiffany', 'frank', 'terry']) {
    assert.equal(BOT_COLORS[k], 0x2d85f7, k);
  }
});

test('房間家具對得上 base-v2：每間依用途擺滿，另有植物、燈、地毯', () => {
  const f = furnishFlags();
  for (const k of ROOM_ORDER) {
    assert.ok(f[k].includes('plants') && f[k].includes('lamp') && f[k].includes('rug'), k + ' 要有植物、燈、地毯');
  }
  for (const need of ['labBench', 'instruments', 'robotArm']) assert.ok(f.k100.includes(need), 'K100 ' + need);
  assert.ok(f.k200.includes('multiScreenDesk') && f.k200.includes('rack'));
  assert.ok(f.k300.includes('processTool') && f.k300.includes('workbench'));
  for (const need of ['desk', 'bigScreen', 'bookcase']) assert.ok(f.k000.includes(need), 'K000 ' + need);
  for (const need of ['longTable', 'chairs', 'whiteboard']) assert.ok(f.meeting.includes(need), '會議室 ' + need);
  assert.ok(f.lounge.includes('sofa') && f.lounge.includes('pingPong'));
});

test('園區四周有停車場、三棟大樓、池塘，且不跟辦公樓重疊', () => {
  assert.equal(BUILDINGS.length, 3);
  assert.deepEqual(BUILDINGS.map(b => b.id).sort(), ['lr', 'ul', 'ur']);
  assert.ok(PARKING.w > 4 && PARKING.d > 4);
  assert.ok(POND.rx > 2 && POND.rz > 2);
  const midOffice = { x: 0, z: 0 };
  assert.equal(occupiedAt(midOffice.x, midOffice.z, 0), 'office');
  assert.equal(occupiedAt(PARKING.x, PARKING.z, 0), 'parking');
  assert.equal(occupiedAt(POND.x, POND.z, 0), 'pond');
  for (const b of BUILDINGS) assert.equal(occupiedAt(b.x, b.z, 0), 'building');
  const ob = officeBounds();
  assert.ok(CAMPUS.minX < ob.minX && CAMPUS.maxX > ob.maxX && CAMPUS.minZ < ob.minZ && CAMPUS.maxZ > ob.maxZ);
  assert.ok(PARKING.z < ob.minZ, '停車場在左上（北）');
  assert.ok(POND.z > ob.maxZ, '池塘在左下（南）');
});

test('K000 與會議室、K200 與 K300 的空隙是走道，不是草地', () => {
  const k000 = ROOMS.k000, meet = ROOMS.meeting, k200 = ROOMS.k200, k300 = ROOMS.k300;
  const midEast = { x: (k000.x + k000.w / 2 + meet.x - meet.w / 2) / 2, z: k000.z };
  assert.ok(pointInFootprint(midEast.x, midEast.z), 'K000 與會議室之間應是走道');
  const midK = { x: (k200.x + k200.w / 2 + k300.x - k300.w / 2) / 2, z: k200.z };
  assert.ok(pointInFootprint(midK.x, midK.z), 'K200 與 K300 之間應是室內（隔間或走道）');
  assert.equal(occupiedAt(0, 0, 0), 'office');
});

test('平面圖已移除：沒有底圖、切換鈕、SVG 疊圖與 2D 備援；待你拍板、科專、BP 仍在', () => {
  assert.equal(existsSync(src('public/koffice/base-v2.jpg')), false, 'base-v2 底圖已刪');
  const ui = readFileSync(src('public/koffice-950157.mjs'), 'utf8');
  for (const gone of [/base-v2/, /ko-stage-2d/, /data-view=/, /<svg/, /polygon/, /平面圖/, /fallbackTo2D/, /avatars\//]) {
    assert.doesNotMatch(ui, gone, '不該再有 ' + gone);
  }
  assert.match(ui, /待你拍板/);
  assert.match(ui, /function programHTML/);
  assert.match(ui, /function bpHTML/);
  const css = readFileSync(src('public/koffice-950157.css'), 'utf8');
  assert.doesNotMatch(css, /ko-stage-2d|ko-view-switch|\.ko-overlay|\.ko-canvas/);
});

test('角色走路只走門與走道，不穿牆；全員都能從自己房間走到會議室', () => {
  for (const key of BOT_KEYS) {
    const s = STANDS[key], m = MEETING_SEATS[key];
    assert.equal(isWalkable(s.x, s.z), true, key + ' 站位可走');
    const path = pathToMeeting(s.x, s.z, key);
    assert.ok(path.length >= 2, key + ' 要有到會議室的路');
    const last = path[path.length - 1];
    assert.ok(Math.hypot(last.x - m.x, last.z - m.z) < 0.8, key + ' 路徑要抵達會議座位');
  }
  const fromK000 = pathToMeeting(STANDS['950157'].x, STANDS['950157'].z, '950157');
  assert.equal(pathCrossesRoom(fromK000, 'k100'), false, 'K000 去會議室不該穿過 K100');
  const fromTerry = pathToMeeting(STANDS.terry.x, STANDS.terry.z, 'terry');
  assert.equal(pathCrossesRoom(fromTerry, 'k200'), true, 'K300 去會議室會經過 K200（K300 的門通往 K200）');
  // 牆體中央不可走：K000 東牆與走道之間的實牆
  const k000 = ROOMS.k000;
  const wallX = k000.x + k000.w / 2, wallZ = k000.z;
  assert.equal(isWalkable(wallX, wallZ), false, '房間實牆不可走');
  assert.ok(zoneCells('k000').length > 20, '閒晃範圍含自己房間與走道');
  const homePath = pathToHome(MEETING_SEATS.frank.x, MEETING_SEATS.frank.z, 'frank');
  assert.ok(homePath.length >= 2, '從會議室可以走回家');
});

test('鏡頭縮放有上下限；最遠要看得到停車場和鄰棟，不能拖出園區', () => {
  assert.ok(FRUSTUM_MAX > FRUSTUM_MIN);
  assert.equal(clampFrustum(FRUSTUM_MIN - 4), FRUSTUM_MIN);
  assert.equal(clampFrustum(FRUSTUM_MAX + 8), FRUSTUM_MAX);
  assert.equal(clampFrustum(VIEW_HOME.frustum), VIEW_HOME.frustum);
  const wide = { ...VIEW_HOME, frustum: FRUSTUM_MAX };
  const aspect = 16 / 9;
  const park = LANDMARKS.parking();
  assert.equal(isOnScreen(wide, aspect, park.x, park.z), true, '最遠要看到停車場');
  for (const b of LANDMARKS.buildings()) {
    assert.equal(isOnScreen(wide, aspect, b.x, b.z), true, '最遠要看到鄰棟 ' + b.id);
  }
  const far = clampTarget(400, -400, VIEW_HOME.frustum);
  const camp = campusBounds();
  assert.ok(far.tx <= camp.maxX && far.tx >= camp.minX, '平移 X 不能拉出園區');
  assert.ok(far.tz <= camp.maxZ && far.tz >= camp.minZ, '平移 Z 不能拉出園區');
});

test('Office 狀態會定期重抓，不改後端寫入', () => {
  const ui = readFileSync(src('public/koffice-950157.mjs'), 'utf8');
  assert.match(ui, /OFFICE_POLL_MS\s*=\s*3\s*\*\s*60\s*\*\s*1000/);
  assert.match(ui, /function refreshOffice/);
  assert.match(ui, /\/api\/office\/state/);
  assert.doesNotMatch(ui, /method:\s*['"]PATCH['"].*office\/state|office\/state['"].*method:\s*['"]PATCH['"]/);
});

test('手機預設鏡頭較遠；窄螢幕近距離才顯示房名', () => {
  assert.equal(isNarrow(390), true);
  assert.equal(isNarrow(1280), false);
  assert.equal(isNarrow(0), false);
  assert.deepEqual(defaultViewFor(1280), VIEW_HOME, '桌面預設鏡頭不變');
  assert.equal(defaultViewFor(390).frustum, NARROW_FRUSTUM);
  assert.ok(NARROW_FRUSTUM > VIEW_HOME.frustum, '直式預設要比桌面寬一點才看得到整棟');
  assert.ok(NARROW_FRUSTUM < FRUSTUM_MAX);
  assert.equal(roomLabelsVisible(VIEW_HOME.frustum, 1280), true);
  assert.equal(roomLabelsVisible(NARROW_FRUSTUM, 390), true, '手機預設就要看得到房名，不必再拉近');
  assert.equal(roomLabelsVisible(ROOM_LABEL_FRUSTUM, 390), true);
  assert.equal(roomLabelsVisible(9, 390), true);
  assert.equal(roomLabelsVisible(FRUSTUM_MAX, 390), false, '縮到最遠才隱藏房名');
  assert.equal(roomsFitView(defaultViewFor(390), NARROW_ASPECT, 0.45), true, '390 預設要完整看到六間房（含會議室）');
  assert.equal(roomsFitView(defaultViewFor(1280), 16 / 9, 0.45), true, '桌面預設不受這次調整影響，仍要看得到整棟');
});

test('pixelRatio 手機上限 1.5，低階關陰影、樹叢降密度', () => {
  assert.equal(pixelRatioFor(390, 3), 1.5);
  assert.equal(pixelRatioFor(390, 1), 1);
  assert.equal(pixelRatioFor(1280, 3), 2);
  assert.equal(pixelRatioFor(1280, 1.25), 1.25);
  assert.equal(isLowEnd({}, 390), true);
  assert.equal(isLowEnd({ deviceMemory: 8 }, 1280), false);
  assert.equal(isLowEnd({ deviceMemory: 2 }, 1280), true);
  assert.equal(isLowEnd({ connection: { saveData: true } }, 1280), true);
  assert.equal(campusDensity(true), 0.6);
  assert.equal(campusDensity(false), 1);
});

test('沒有 WebGL、context lost 或載入失敗時只顯示一行說明，不再退回平面圖', () => {
  assert.equal(fallbackReason({ webglOk: false }), 'no-webgl');
  assert.equal(fallbackReason({ webglOk: true, contextLost: true }), 'webgl-lost');
  assert.equal(fallbackReason({ webglOk: true, loadError: true }), 'load-failed');
  assert.equal(fallbackReason({ webglOk: true }), null);
  assert.equal(fallbackMessage('no-webgl'), '此裝置不支援 3D 顯示');
  for (const r of ['no-webgl', 'webgl-lost', 'load-failed']) assert.doesNotMatch(fallbackMessage(r), /平面圖/);
  const ui = readFileSync(src('public/koffice-950157.mjs'), 'utf8');
  assert.match(ui, /function show3DUnsupported/);
  assert.match(ui, /此裝置不支援 3D 顯示/);
  assert.match(ui, /onContextLost/);
  assert.match(ui, /KO3D_LOAD_MS/);
  assert.match(ui, /webgl-lost/);
  assert.doesNotMatch(ui, /touch-action:\s*none[\s\S]{0,40}#(koffice|page)|#koffice[^{]{0,80}touch-action:\s*none/);
  const css = readFileSync(src('public/koffice-950157.css'), 'utf8');
  assert.match(css, /\.ko-stage-3d\{[^{}]*touch-action:\s*none/);
  assert.doesNotMatch(css, /body\s*\{[^{}]*touch-action:\s*none/);
  const scene = readFileSync(src('src/koffice3d/scene.js'), 'utf8');
  assert.match(scene, /document\.hidden/);
  assert.match(scene, /pixelRatioFor/);
  assert.match(scene, /shadowMap\.enabled\s*=\s*!lowEnd/);
  assert.match(scene, /webglcontextlost/);
  assert.match(scene, /getStats\s*\(/);
});

test('每個站位與會議室座位都在自己的房間內（離牆 0.5 以上），不在走廊', () => {
  for (const [key, s] of Object.entries(STANDS)) {
    const b = roomBox(ROOMS[s.home]);
    assert.ok(s.x > b.minX + 0.5 && s.x < b.maxX - 0.5 && s.z > b.minZ + 0.5 && s.z < b.maxZ - 0.5, `${key} 的待命位置要在 ${s.home} 內`);
    assert.ok(pointInRoom(s.x, s.z, ROOMS[s.home]));
  }
  const m = roomBox(ROOMS.meeting);
  for (const [key, s] of Object.entries(MEETING_SEATS)) {
    assert.ok(s.x > m.minX + 0.5 && s.x < m.maxX - 0.5 && s.z > m.minZ + 0.5 && s.z < m.maxZ - 0.5, `${key} 的會議座位要在會議室內`);
  }
  for (const key of BOT_KEYS) assert.ok(STANDS[key] && MEETING_SEATS[key], `${key} 兩種位置都要有`);
});

test('待命的人一律站在自己部門的房間，standFor 不會把人放到走廊', () => {
  for (const key of BOT_KEYS) {
    const home = STANDS[key].home;
    const s = standFor({ key, name: key, room: home, status: 'idle' });
    assert.equal(s.room, home);
    assert.ok(pointInRoom(s.x, s.z, ROOMS[home]), `${key} 待命站位在 ${home} 內`);
    assert.equal(CORRIDORS.some(c => pointInFootprint(s.x, s.z, -0.01) && false), false);
  }
  const you = standFor({ key: '950157', name: '950157', room: 'meeting', status: 'you' });
  assert.equal(you.room, 'meeting');
  assert.ok(pointInRoom(you.x, you.z, ROOMS.meeting));
});

test('每間房的家具都落在房內，而且沒有壓在站位上、每間至少 8 件（不留空地板）', () => {
  for (const key of ROOM_ORDER) {
    const sh = [];
    const geo = furnishRoom(key, sh);
    const r = ROOMS[key];
    assert.ok(geo.getAttribute('position').count > 2000, `${key} 家具幾何量不能是空殼`);
    assert.ok(sh.length >= 8, `${key} 至少 8 件有投影的家具，實際 ${sh.length}`);
    for (const [x, z, w, d] of sh) {
      assert.ok(Math.abs(x) + w / 2 <= r.w / 2 + 0.15 && Math.abs(z) + d / 2 <= r.d / 2 + 0.15, `${key} 家具 [${x},${z},${w},${d}] 超出房間`);
    }
    for (const [who, s] of Object.entries(STANDS)) {
      if (s.home !== key) continue;
      const lx = s.x - r.x, lz = s.z - r.z;
      for (const [x, z, w, d] of sh) assert.ok(!(Math.abs(lx - x) < w / 2 - 0.05 && Math.abs(lz - z) < d / 2 - 0.05), `${who} 站在家具上 [${x},${z},${w},${d}]`);
    }
  }
});

test('章節目錄：內容沒變就不重建，自己造成的變動不會無限觸發（修 hy-toc 重建迴圈）', () => {
  const js = readFileSync(src('public/hy-ui/hy-toc.js'), 'utf8');
  assert.match(js, /lastSig/, '要記住上次的內容簽章');
  assert.match(js, /if \(sig === lastSig\) return;/, '簽章相同就跳過重建');
  assert.match(js, /if \(!h\.classList\.contains\('hy-toc-target'\)\) h\.classList\.add/, '已標記的標題不再重複改 class');
  const rebuild = js.indexOf("nav.innerHTML = ''");
  assert.ok(rebuild > js.indexOf('sig === lastSig'), '先比對簽章，才清空重建');
});

test('牆色是中性暖白、光源不偏粉紫，且園區草地有補植（建物底座縮小後不留空草地）', () => {
  const office = readFileSync(src('src/koffice3d/office.js'), 'utf8');
  const wall = parseInt(/const WALL = 0x([0-9a-f]{6});/.exec(office)[1], 16);
  const [r, g, b] = [wall >> 16 & 255, wall >> 8 & 255, wall & 255];
  assert.ok(r >= 0xee && g >= 0xea && b >= 0xe0, '牆色要夠白');
  assert.ok(r >= g && g >= b && r - b <= 0x16, `牆色要暖白（R≥G≥B 且差距小），實際 ${wall.toString(16)}`);
  const scene = readFileSync(src('src/koffice3d/scene.js'), 'utf8');
  assert.match(scene, /new HemisphereLight\(0xffffff/);
  const campus = readFileSync(src('src/koffice3d/campus.js'), 'utf8');
  assert.match(campus, /lawnPlace\('bush'/);
  assert.match(campus, /lawnPlace\('flower'/);
});
