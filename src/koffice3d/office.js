import { Group, Mesh, CanvasTexture, SRGBColorSpace, PlaneGeometry, MeshBasicMaterial } from 'three';
import { B, box, cyl, sph } from '../life-island/geo.js';
import { ROOMS, ROOM_ORDER, CORRIDORS, WALL_T, WALL_H, INNER_WALL_H, RAIL_H, FLOOR_Y, DOOR_W, DOOR_H, roomBox } from './layout.js';
import { furnishRoom, plant } from './furniture.js';

const WALL = 0xe9e2f2, WALL_D = 0xd9d0e6, WOOD_FL = 0xd7b48a, WOOD_FL2 = 0xccaa7e;
const HALL = 0xd8d3de, DOOR = 0x8b5a32, DOOR_D = 0x6e4324, RAIL = 0xb9d4e8, RAIL_POST = 0xdde8f0;
const SIGN_BG = 0xfffdf8, SIGN_FR = 0xb08968;

function wallSegment(b, length, height, thick, x, y, z, ry, color = WALL) {
  b.add(box(length, height, thick, 0.04, 2), color, { x, y, z, ry, g: [0.94, 1.02] });
}

// 在一面牆上開門洞：牆的局部座標中，門在中心附近。回傳兩段牆（門左／右）加門楣。
function walledSide(b, ax, az, length, ry, doorAt, isInner) {
  const h = isInner ? INNER_WALL_H : WALL_H;
  const y = h / 2;
  const thick = WALL_T;
  if (doorAt == null) {
    wallSegment(b, length, h, thick, ax, y, az, ry, isInner ? WALL : WALL_D);
    return;
  }
  const half = length / 2;
  // doorAt 是沿牆方向（局部 x）相對牆中心的偏移
  const leftLen = half + doorAt - DOOR_W / 2;
  const rightLen = half - doorAt - DOOR_W / 2;
  const leftMid = -half + leftLen / 2;
  const rightMid = half - rightLen / 2;
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (localX, len, hh, yy, col) => {
    if (len < 0.06) return;
    wallSegment(b, len, hh, thick, ax + c * localX, yy, az + s * localX, ry, col);
  };
  put(leftMid, leftLen, h, y, isInner ? WALL : WALL_D);
  put(rightMid, rightLen, h, y, isInner ? WALL : WALL_D);
  // 門楣
  const lintelH = Math.max(0.16, h - DOOR_H);
  if (lintelH > 0.08 && h > DOOR_H) put(doorAt, DOOR_W + 0.08, lintelH, DOOR_H + lintelH / 2, WALL);
  // 門框＋棕色木門（略開）
  const fx = ax + c * doorAt, fz = az + s * doorAt;
  b.with({ x: fx, z: fz, ry }, () => {
    b.add(box(0.08, DOOR_H, thick + 0.04, 0.01, 1), DOOR_D, { x: -DOOR_W / 2, y: DOOR_H / 2 });
    b.add(box(0.08, DOOR_H, thick + 0.04, 0.01, 1), DOOR_D, { x: DOOR_W / 2, y: DOOR_H / 2 });
    b.add(box(DOOR_W + 0.08, 0.08, thick + 0.04, 0.01, 1), DOOR_D, { y: DOOR_H });
    // 門扇從左側鉸鏈略開
    b.with({ x: -DOOR_W / 2 + 0.02, y: 0, z: 0, ry: -0.55 }, () => {
      b.add(box(DOOR_W * 0.92, DOOR_H - 0.06, 0.05, 0.01, 1), DOOR, { x: DOOR_W * 0.46, y: (DOOR_H - 0.06) / 2 });
      b.add(sph(0.03, 6, 5), 0xd4b45a, { x: DOOR_W * 0.78, y: DOOR_H * 0.48, z: 0.03 });
    });
  });
}

function corridorFacing(room, wall) {
  // 面對走道的那面用矮牆＋玻璃欄
  return room.door.wall === wall;
}

export function buildOffice() {
  const b = new B();
  // 走道地板
  for (const c of CORRIDORS) {
    b.add(box(c.w, FLOOR_Y, c.d, 0.02, 1), HALL, { x: c.x, y: FLOOR_Y / 2, z: c.z });
  }
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    const wood = key === 'lounge' || key === 'meeting' ? WOOD_FL : WOOD_FL2;
    b.add(box(r.w, FLOOR_Y, r.d, 0.03, 2), wood, { x: r.x, y: FLOOR_Y / 2, z: r.z, g: [0.97, 1] });
    const halfW = r.w / 2, halfD = r.d / 2;
    const sides = [
      { wall: 'n', ax: r.x, az: r.z - halfD, length: r.w, ry: 0 },
      { wall: 's', ax: r.x, az: r.z + halfD, length: r.w, ry: 0 },
      { wall: 'w', ax: r.x - halfW, az: r.z, length: r.d, ry: Math.PI / 2 },
      { wall: 'e', ax: r.x + halfW, az: r.z, length: r.d, ry: Math.PI / 2 },
    ];
    for (const side of sides) {
      const isDoor = r.door.wall === side.wall;
      const isInner = corridorFacing(r, side.wall);
      let doorAt = null;
      if (isDoor) {
        // 門沿牆方向的偏移：南北牆沿 x，東西牆沿 z
        doorAt = (side.wall === 'n' || side.wall === 's') ? (r.door.x - r.x) : (r.door.z - r.z);
      }
      walledSide(b, side.ax, side.az, side.length, side.ry, doorAt, isInner);
      if (isInner) {
        // 玻璃矮欄（門口留空）
        addRail(b, side, doorAt);
      }
    }
  }
  const geo = b.build();
  return { geo, rooms: ROOM_ORDER.map(key => ROOMS[key]) };
}

function addRail(b, side, doorAt) {
  const c = Math.cos(side.ry), s = Math.sin(side.ry);
  const half = side.length / 2;
  const segs = [];
  if (doorAt == null) segs.push({ a: -half + 0.08, b: half - 0.08 });
  else {
    segs.push({ a: -half + 0.08, b: doorAt - DOOR_W / 2 - 0.06 });
    segs.push({ a: doorAt + DOOR_W / 2 + 0.06, b: half - 0.08 });
  }
  const y = INNER_WALL_H + RAIL_H / 2;
  for (const seg of segs) {
    const len = seg.b - seg.a;
    if (len < 0.15) continue;
    const mid = (seg.a + seg.b) / 2;
    b.add(box(len, RAIL_H, 0.04, 0.01, 1), RAIL, { x: side.ax + c * mid, y, z: side.az + s * mid, ry: side.ry, g: [0.95, 1.05] });
    const n = Math.max(2, Math.round(len / 0.55));
    for (let i = 0; i <= n; i++) {
      const lx = seg.a + (len * i) / n;
      b.add(cyl(0.02, 0.02, RAIL_H, 6), RAIL_POST, { x: side.ax + c * lx, y, z: side.az + s * lx });
    }
  }
}

export function buildFurnitureGroup(toonMat) {
  const g = new Group();
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    const mesh = new Mesh(furnishRoom(key), toonMat);
    mesh.position.set(r.x, FLOOR_Y, r.z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.room = key;
    g.add(mesh);
  }
  return g;
}

export function makeRoomFloors(toonMat, pickMeshes) {
  const group = new Group();
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    // 隱形拾取盒（比地板略厚，方便點選）
    const mesh = new Mesh(box(r.w, 0.2, r.d, 0, 1), new MeshBasicMaterial({ visible: false }));
    mesh.position.set(r.x, 0.12, r.z);
    mesh.userData.room = key;
    mesh.userData.bid = key;
    group.add(mesh);
    pickMeshes.push(mesh);
  }
  return group;
}

export function makeSignTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fffdf8';
  g.strokeStyle = '#b08968';
  g.lineWidth = 8;
  roundRect(g, 8, 8, 496, 112, 28);
  g.fill(); g.stroke();
  g.fillStyle = '#1e2a38';
  g.font = 'bold 52px "Noto Sans TC","Noto Sans CJK TC",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function buildSigns(toonMat) {
  const group = new Group();
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    // 標牌放在房間北牆內側（鏡頭從東南俯視，看得見北牆內面）
    const board = new B();
    board.add(box(1.55, 0.08, 0.08, 0.02, 1), SIGN_FR, { y: 1.42 });
    board.add(box(0.06, 0.28, 0.06, 0.01, 1), SIGN_FR, { x: -0.62, y: 1.24 });
    board.add(box(0.06, 0.28, 0.06, 0.01, 1), SIGN_FR, { x: 0.62, y: 1.24 });
    const post = new Mesh(board.build(), toonMat);
    const sign = new Mesh(new PlaneGeometry(1.5, 0.38), new MeshBasicMaterial({ color: SIGN_BG }));
    try {
      const tex = makeSignTexture(r.label);
      sign.material = new MeshBasicMaterial({ map: tex, transparent: true });
    } catch { /* node 測試沒有 document 時只留底板 */ }
    sign.position.set(0, 1.55, 0.05);
    const g = new Group();
    g.add(post, sign);
    const bx = roomBox(r);
    g.position.set(r.x, 0, bx.minZ + 0.22);
    g.userData.room = key;
    group.add(g);
  }
  return group;
}

export { plant };
