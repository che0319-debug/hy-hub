// K 組辦公室 3D 平面，座標：X 右、Z 南、Y 上。房間鍵與 koffice-layout.mjs 相同。
// 佈局依 /workspace/hy/koffice3d/ref-v3.jpg：K200 在會議室南側、K300 再往東，娛樂室在中央走道南端。

export const CORRIDOR_W = 2.8;
export const WALL_T = 0.44;
export const WALL_H = 3.15;
export const INNER_WALL_H = 2.45;
export const CUTAWAY_H = 1.22;
export const RAIL_H = 0.52;
export const FLOOR_Y = 0.06;
export const PLINTH_H = 0.12;
export const DOOR_W = 1.15;
export const DOOR_H = 1.7;

export const ROOMS = {
  k000:    { key: 'k000',    label: 'K000 組長室', x:  0,    z: -4.1, w: 6.4, d: 5.4, door: { wall: 's', x:  0,    z: -1.4 } },
  meeting: { key: 'meeting', label: '會議室',     x:  8.8,  z: -4.1, w: 5.6, d: 5.4, door: { wall: 'w', x:  6.0,  z: -3.2 } },
  k100:    { key: 'k100',    label: 'K100 系統',  x: -6.6,  z:  0.4, w: 6.8, d: 7.4, door: { wall: 'e', x: -3.2,  z:  0.4 } },
  k200:    { key: 'k200',    label: 'K200 AI',    x:  4.3,  z:  4.0, w: 5.8, d: 5.2, door: { wall: 'w', x:  1.4,  z:  4.0 } },
  k300:    { key: 'k300',    label: 'K300 製程',  x: 10.1,  z:  4.1, w: 5.8, d: 5.4, door: { wall: 'w', x:  7.2,  z:  4.1 } },
  lounge:  { key: 'lounge',  label: '娛樂室',     x:  0,    z:  9.9, w: 7.2, d: 5.4, door: { wall: 'n', x:  0,    z:  7.2 } },
};

export const ROOM_ORDER = ['k000', 'k100', 'k200', 'k300', 'meeting', 'lounge'];

export const CORRIDORS = [
  { id: 'ns-north',  x: 0,   z:  0.0, w: CORRIDOR_W, d: 2.8 },
  { id: 'ns-south',  x: 0,   z:  4.3, w: CORRIDOR_W, d: 5.8 },
  { id: 'ew-main',   x: 1.4, z:  0.0, w: 9.2,        d: CORRIDOR_W },
  { id: 'east-spur', x: 4.6, z: -4.1, w: 2.8,        d: 5.4 },
];

// 預設站位＝各自座位旁（依 furniture.js 的桌椅），閒置時就待在這裡，不再到走道閒晃。
export const STANDS = {
  '950157': { kind: 'p950157', home: 'k000',    x:  0.4, z: -3.75 },
  tiffany:  { kind: 'tiffany',  home: 'k100',    x: -7.8, z: -2.0 },
  cw:       { kind: 'cw',       home: 'k100',    x: -5.2, z:  3.15 },
  frank:    { kind: 'frank',    home: 'k200',    x:  5.1, z:  3.05 },
  terry:    { kind: 'terry',    home: 'k300',    x: 11.0, z:  5.0 },
};

// 會議室長桌座位（「待你確認」時走過來）
export const MEETING_SEATS = {
  '950157': { x: 6.9, z: -4.2 },
  tiffany:  { x: 7.9, z: -5.3 },
  frank:    { x: 9.0, z: -5.3 },
  cw:       { x: 7.9, z: -3.1 },
  terry:    { x: 9.0, z: -3.1 },
};

export const BOT_KEYS = ['950157', 'tiffany', 'cw', 'frank', 'terry'];

export function roomBox(room) {
  return { minX: room.x - room.w / 2, maxX: room.x + room.w / 2, minZ: room.z - room.d / 2, maxZ: room.z + room.d / 2 };
}
export function corridorBox(c) {
  return { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
}
export function unionRects() {
  return [...ROOM_ORDER.map(k => roomBox(ROOMS[k])), ...CORRIDORS.map(corridorBox)];
}
export function pointInBox(x, z, b, pad = 0) {
  return x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad;
}
export function pointInRoom(x, z, room) { return pointInBox(x, z, roomBox(room)); }
export function pointInFootprint(x, z, pad = 0) { return unionRects().some(b => pointInBox(x, z, b, pad)); }

export function officeBounds() {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const b of unionRects()) {
    if (b.minX < minX) minX = b.minX; if (b.maxX > maxX) maxX = b.maxX;
    if (b.minZ < minZ) minZ = b.minZ; if (b.maxZ > maxZ) maxZ = b.maxZ;
  }
  return { minX, maxX, minZ, maxZ };
}

function overlapsRange(a0, a1, b0, b1, eps) { return a0 < b1 - eps && a1 > b0 + eps; }

function subtractIntervals(intervals, cut) {
  const out = [];
  for (const iv of intervals) {
    if (cut.b <= iv.a + 1e-6 || cut.a >= iv.b - 1e-6) { out.push(iv); continue; }
    if (cut.a > iv.a + 0.04) out.push({ a: iv.a, b: Math.min(iv.b, cut.a) });
    if (cut.b < iv.b - 0.04) out.push({ a: Math.max(iv.a, cut.b), b: iv.b });
  }
  return out.filter(iv => iv.b - iv.a > 0.1);
}

function mergeIntervals(intervals) {
  const s = intervals.slice().sort((p, q) => p.a - q.a);
  const out = [];
  for (const iv of s) {
    const last = out[out.length - 1];
    if (last && iv.a <= last.b + 0.08) last.b = Math.max(last.b, iv.b);
    else out.push({ a: iv.a, b: iv.b });
  }
  return out;
}

export function outerWallSegments() {
  const rects = unionRects();
  const eps = 0.1;
  const raw = [];
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const sides = [
      { wall: 'n', at: r.minZ, a0: r.minX, a1: r.maxX, abut: o => o.minZ - eps <= r.minZ && o.maxZ + eps >= r.minZ && overlapsRange(r.minX, r.maxX, o.minX, o.maxX, eps) },
      { wall: 's', at: r.maxZ, a0: r.minX, a1: r.maxX, abut: o => o.minZ - eps <= r.maxZ && o.maxZ + eps >= r.maxZ && overlapsRange(r.minX, r.maxX, o.minX, o.maxX, eps) },
      { wall: 'w', at: r.minX, a0: r.minZ, a1: r.maxZ, abut: o => o.minX - eps <= r.minX && o.maxX + eps >= r.minX && overlapsRange(r.minZ, r.maxZ, o.minZ, o.maxZ, eps) },
      { wall: 'e', at: r.maxX, a0: r.minZ, a1: r.maxZ, abut: o => o.minX - eps <= r.maxX && o.maxX + eps >= r.maxX && overlapsRange(r.minZ, r.maxZ, o.minZ, o.maxZ, eps) },
    ];
    for (const side of sides) {
      let ivs = [{ a: side.a0, b: side.a1 }];
      for (let j = 0; j < rects.length; j++) {
        if (i === j) continue;
        const o = rects[j];
        if (!side.abut(o)) continue;
        const cutA = Math.max(side.a0, (side.wall === 'n' || side.wall === 's') ? o.minX : o.minZ);
        const cutB = Math.min(side.a1, (side.wall === 'n' || side.wall === 's') ? o.maxX : o.maxZ);
        ivs = subtractIntervals(ivs, { a: cutA, b: cutB });
      }
      for (const iv of ivs) raw.push({ wall: side.wall, at: side.at, a: iv.a, b: iv.b });
    }
  }
  const groups = new Map();
  for (const s of raw) {
    const key = s.wall + '@' + s.at.toFixed(3);
    if (!groups.has(key)) groups.set(key, { wall: s.wall, at: s.at, ivs: [] });
    groups.get(key).ivs.push({ a: s.a, b: s.b });
  }
  const segs = [];
  for (const g of groups.values()) {
    for (const iv of mergeIntervals(g.ivs)) segs.push({ wall: g.wall, at: g.at, a: iv.a, b: iv.b });
  }
  return segs;
}

export function roomCorridorWalls(room) {
  const rb = roomBox(room);
  const eps = 0.12;
  const hit = [];
  for (const c of CORRIDORS) {
    const cb = corridorBox(c);
    if (Math.abs(cb.maxZ - rb.minZ) < eps && overlapsRange(rb.minX, rb.maxX, cb.minX, cb.maxX, eps)) hit.push('n');
    if (Math.abs(cb.minZ - rb.maxZ) < eps && overlapsRange(rb.minX, rb.maxX, cb.minX, cb.maxX, eps)) hit.push('s');
    if (Math.abs(cb.maxX - rb.minX) < eps && overlapsRange(rb.minZ, rb.maxZ, cb.minZ, cb.maxZ, eps)) hit.push('w');
    if (Math.abs(cb.minX - rb.maxX) < eps && overlapsRange(rb.minZ, rb.maxZ, cb.minZ, cb.maxZ, eps)) hit.push('e');
  }
  if (room.key === 'k300') hit.push('w');
  if (room.key === 'k200') {
    const k3 = roomBox(ROOMS.k300);
    if (Math.abs(k3.minX - rb.maxX) < eps) hit.push('e');
  }
  return [...new Set(hit)];
}

export function roomSignAnchor(key) {
  const r = ROOMS[key];
  const b = roomBox(r);
  return { x: r.x, y: WALL_H * 0.86, z: b.minZ + 0.28 };
}

export function standFor(person) {
  const rec = STANDS[person.key];
  if (!rec) return null;
  if (person.room === 'meeting' && MEETING_SEATS[person.key]) {
    const s = MEETING_SEATS[person.key];
    return { key: person.key, kind: rec.kind, x: s.x, z: s.z, room: 'meeting', status: person.status, name: person.name, recency: person.recency, bubble: person.bubble, recencyLabel: person.recencyLabel };
  }
  return { key: person.key, kind: rec.kind, x: rec.x, z: rec.z, room: rec.home, status: person.status, name: person.name, recency: person.recency, bubble: person.bubble, recencyLabel: person.recencyLabel };
}

export function minCorridorWidth() {
  return Math.min(...CORRIDORS.map(c => Math.min(c.w, c.d) < CORRIDOR_W ? Math.min(c.w, c.d) : CORRIDOR_W));
}
