import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rooms } from '../public/koffice-layout.mjs';
import { BOT_COLORS } from '../src/life-island/bots.js';
import {
  ROOMS, ROOM_ORDER, CORRIDORS, CORRIDOR_W, STANDS, MEETING_SEATS, BOT_KEYS,
  pointInRoom, pointInFootprint, standFor, minCorridorWidth, officeBounds,
} from '../src/koffice3d/layout.js';
import { furnishFlags } from '../src/koffice3d/furniture.js';
import { occupiedAt, PARKING, BUILDINGS, POND, CAMPUS } from '../src/koffice3d/campus.js';
import { pathToMeeting, pathToHome, pathCrossesRoom, isWalkable, bfsPath, zoneCells } from '../src/koffice3d/walk.js';
import { VIEW_HOME, FRUSTUM_MIN, FRUSTUM_MAX, clampFrustum, clampTarget, isOnScreen, LANDMARKS, campusBounds } from '../src/koffice3d/view.js';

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

test('房間家具對得上 v3：會議圓桌、K100 兩桌、K200 桌＋機櫃、休息區沙發乒乓小圓桌', () => {
  const f = furnishFlags();
  assert.deepEqual(f.k000, ['desk', 'bookcase', 'plants']);
  assert.ok(f.meeting.includes('roundTable') && f.meeting.includes('whiteboard'));
  assert.deepEqual(f.k100, ['twoDesks']);
  assert.ok(f.k200.includes('desk') && f.k200.includes('rack'));
  assert.ok(f.lounge.includes('sofa') && f.lounge.includes('pingPong') && f.lounge.includes('roundTable'));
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

test('既有 2D 版保留：底圖、疊圖模組與六個 polygon 都還在', () => {
  assert.ok(existsSync(src('public/koffice/base-v2.jpg')));
  const ui = readFileSync(src('public/koffice-950157.mjs'), 'utf8');
  assert.match(ui, /koffice\/base-v2\.jpg/);
  assert.match(ui, /ko-stage-2d/);
  assert.match(ui, /data-view="2d"/);
  assert.match(ui, /polygon class="ko-room"/);
  assert.match(ui, /待你拍板/);
  assert.match(ui, /function programHTML/);
  assert.match(ui, /function bpHTML/);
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
