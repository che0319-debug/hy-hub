// K 組辦公室 3D 平面：房間鍵與 koffice-layout.mjs 相同；座標是世界座標（X 右、Z 南、Y 上）。
// 走道淨寬 2.8，每間一個對外木門，K200 不可缺。

export const CORRIDOR_W = 2.8;
export const WALL_T = 0.18;
export const WALL_H = 1.65;
export const INNER_WALL_H = 0.92;
export const RAIL_H = 0.42;
export const FLOOR_Y = 0.04;
export const DOOR_W = 1.05;
export const DOOR_H = 1.42;

/** @typedef {{key:string,label:string,x:number,z:number,w:number,d:number,door:Door}} Room */
/** @typedef {{wall:'n'|'s'|'e'|'w', x:number, z:number}} Door */

// 房間為軸對齊包圍盒，x/z 是中心，w=東西向、d=南北向。
export const ROOMS = {
  k000:    { key: 'k000',    label: 'K000 組長室', x: 0,    z: -5.6, w: 6.0, d: 5.0, door: { wall: 's', x: 0,    z: -3.1 } },
  meeting: { key: 'meeting', label: '會議室',     x: 8.5,  z: -5.5, w: 5.4, d: 5.0, door: { wall: 'w', x: 5.8,  z: -5.5 } },
  k100:    { key: 'k100',    label: 'K100 系統',  x: -8.9, z:  0.2, w: 6.2, d: 7.2, door: { wall: 'e', x: -5.8, z:  0.2 } },
  k200:    { key: 'k200',    label: 'K200 AI',    x: 0,    z:  4.6, w: 6.0, d: 5.0, door: { wall: 'n', x: 0,    z:  2.1 } },
  k300:    { key: 'k300',    label: 'K300 製程',  x: 8.7,  z:  4.4, w: 5.8, d: 5.8, door: { wall: 'w', x: 5.8,  z:  4.4 } },
  lounge:  { key: 'lounge',  label: '娛樂室',     x: 0,    z: 12.4, w: 7.0, d: 5.0, door: { wall: 'n', x: 0,    z:  9.9 } },
};

export const ROOM_ORDER = ['k000', 'k100', 'k200', 'k300', 'meeting', 'lounge'];

// 走道地板：軸對齊矩形 {x,z,w,d}（中心＋尺寸）。寬度皆為 CORRIDOR_W。
export const CORRIDORS = [
  { id: 'ns-north', x: 0,    z: -0.5, w: CORRIDOR_W, d: 5.2 },  // K000 南門到 K200 北門
  { id: 'ns-south', x: 0,    z:  8.5, w: CORRIDOR_W, d: 2.8 },  // K200 南牆到娛樂室北門
  { id: 'ew-main',  x: -1.4, z:  0.0, w: 8.8,        d: CORRIDOR_W }, // K100 東門到東側縱走道
  { id: 'ns-east',  x: 4.4,  z: -0.55,w: CORRIDOR_W, d: 9.9 },  // 會議室西門往南接到 K300 西門
];

// 預設站位（第一階段只站定位，不走路）。會議室座位給「待你確認」時用。
export const STANDS = {
  '950157': { kind: 'p950157', home: 'k000',    x: -0.4, z: -5.3 },
  tiffany:  { kind: 'tiffany',  home: 'k100',    x: -9.5, z: -1.4 },
  cw:       { kind: 'cw',       home: 'k100',    x: -8.2, z:  1.8 },
  frank:    { kind: 'frank',    home: 'k200',    x:  0.6, z:  4.9 },
  terry:    { kind: 'terry',    home: 'k300',    x:  8.4, z:  4.6 },
};

export const MEETING_SEATS = {
  '950157': { x: 7.4, z: -5.1 },
  tiffany:  { x: 8.2, z: -6.2 },
  cw:       { x: 9.4, z: -5.0 },
  frank:    { x: 8.0, z: -4.4 },
  terry:    { x: 9.2, z: -6.3 },
};

export const BOT_KEYS = ['950157', 'tiffany', 'cw', 'frank', 'terry'];

export function roomBox(room) {
  return { minX: room.x - room.w / 2, maxX: room.x + room.w / 2, minZ: room.z - room.d / 2, maxZ: room.z + room.d / 2 };
}

export function pointInRoom(x, z, room) {
  const b = roomBox(room);
  return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
}

export function officeBounds() {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const r of Object.values(ROOMS)) {
    const b = roomBox(r);
    if (b.minX < minX) minX = b.minX; if (b.maxX > maxX) maxX = b.maxX;
    if (b.minZ < minZ) minZ = b.minZ; if (b.maxZ > maxZ) maxZ = b.maxZ;
  }
  for (const c of CORRIDORS) {
    const x0 = c.x - c.w / 2, x1 = c.x + c.w / 2, z0 = c.z - c.d / 2, z1 = c.z + c.d / 2;
    if (x0 < minX) minX = x0; if (x1 > maxX) maxX = x1;
    if (z0 < minZ) minZ = z0; if (z1 > maxZ) maxZ = z1;
  }
  return { minX, maxX, minZ, maxZ };
}

/** 依 kPeopleView 的 room 決定 3D 站位（不改名冊）。 */
export function standFor(person) {
  const rec = STANDS[person.key];
  if (!rec) return null;
  if (person.room === 'meeting' && MEETING_SEATS[person.key]) {
    const s = MEETING_SEATS[person.key];
    return { key: person.key, kind: rec.kind, x: s.x, z: s.z, room: 'meeting', status: person.status, name: person.name };
  }
  return { key: person.key, kind: rec.kind, x: rec.x, z: rec.z, room: rec.home, status: person.status, name: person.name };
}

export function minCorridorWidth() {
  return Math.min(...CORRIDORS.map(c => Math.min(c.w, c.d) < CORRIDOR_W ? Math.min(c.w, c.d) : CORRIDOR_W));
}
