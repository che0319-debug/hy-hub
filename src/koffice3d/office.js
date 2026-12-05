// 依 v3 圖：一棟連在一起的洋娃娃屋。南／東外側切低牆＋玻璃欄杆，北／西外牆高實牆，室內隔間有門。
import {
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, CanvasTexture, SRGBColorSpace, Matrix4,
} from 'three';
import { plankTexture, tileTexture, blobMaterial } from './mats.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { B, box, cyl, sph } from '../life-island/geo.js';
import { furnishRoom } from './furniture.js';
import {
  ROOMS, ROOM_ORDER, WALL_T, WALL_H, INNER_WALL_H, CUTAWAY_H, RAIL_H,
  FLOOR_Y, PLINTH_H, DOOR_W, DOOR_H, roomBox, CORRIDORS,
  unionRects, outerWallSegments, roomCorridorWalls, roomSignAnchor,
} from './layout.js';

const WALL = 0xf6f2ea;
const WALL_D = 0xece8de;
const WOOD_FL = 0xc9a06a;
const WOOD_FL2 = 0xd0aa74;
const HALL = 0xd8d6d2;
const PLINTH = 0xd8d2c6;
const DOOR_COL = 0x8a5a32;
const DOOR_D = 0x6e4524;
const KNOB = 0xd4b24a;
const RAIL = 0xb9d4ea;
const RAIL_POST = 0x9aa8b8;
const SIGN_BG = 0xf4f1ea;
const SIGN_FR = 0xb08968;

function floorY() { return PLINTH_H + FLOOR_Y / 2; }
const SOLID_H = 0.95;
const BEAM_H = 0.1;

function addInnerGlass(b, overlays, pieces) {
  const panes = [];
  const gy0 = PLINTH_H + SOLID_H, gy1 = PLINTH_H + INNER_WALL_H - BEAM_H;
  const gh = gy1 - gy0;
  for (const { wall, slab } of pieces) {
    const along = wall === 'n' || wall === 's' ? slab.w : slab.d;
    if (along < 0.2) continue;
    const g = wall === 'n' || wall === 's'
      ? new PlaneGeometry(slab.w, gh)
      : new PlaneGeometry(slab.d, gh).rotateY(Math.PI / 2);
    g.translate(slab.x, gy0 + gh / 2, slab.z);
    panes.push(g);
    // 直框
    const n = Math.max(1, Math.round(along / 1.25));
    for (let i = 0; i <= n; i++) {
      const a = -along / 2 + (along * i) / n;
      const px = wall === 'n' || wall === 's' ? slab.x + a : slab.x;
      const pz = wall === 'n' || wall === 's' ? slab.z : slab.z + a;
      b.add(box(0.06, gh, 0.06, 0.01, 1), 0xb9bfcc, { x: px, y: gy0 + gh / 2, z: pz });
    }
  }
  if (!panes.length) return;
  const geo = mergeGeometries(panes, false);
  panes.forEach(g => g.dispose());
  const mesh = new Mesh(geo, new MeshBasicMaterial({ color: 0xcfe4f4, transparent: true, opacity: 0.28, depthWrite: false, side: 2 }));
  mesh.renderOrder = 2;
  overlays.add(mesh);
}

function uvPlane(w, d, x, y, z, scale = 1) {
  const g = new PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / scale, uv.getY(i) * d / scale);
  g.translate(x, y, z);
  return g;
}

/** 木紋房間地板與磁磚走道：各合併成一個網格。 */
export function buildFloors() {
  const group = new Group();
  const y = PLINTH_H + FLOOR_Y + 0.003;
  const wood = ROOM_ORDER.map(k => { const r = ROOMS[k]; return uvPlane(r.w - 0.1, r.d - 0.1, r.x, y, r.z, 1.6); });
  const hall = CORRIDORS.map(c => uvPlane(c.w, c.d, c.x, y - 0.001, c.z, 1.2));
  const wt = plankTexture(), tt = tileTexture();
  const wm = new Mesh(mergeGeometries(wood, false), new MeshStandardMaterial({ map: wt, color: wt ? 0xffffff : WOOD_FL, roughness: 0.78 }));
  const hm = new Mesh(mergeGeometries(hall, false), new MeshStandardMaterial({ map: tt, color: tt ? 0xffffff : HALL, roughness: 0.9 }));
  [...wood, ...hall].forEach(g => g.dispose());
  wm.receiveShadow = hm.receiveShadow = true;
  group.add(wm, hm);
  return group;
}

/** 家具接觸陰影：所有房間合併成一個透明網格。 */
export function buildContactShadows(list) {
  const geos = [];
  const y = PLINTH_H + FLOOR_Y + 0.037;
  for (const [x, z, w, d] of list) geos.push(new PlaneGeometry(w * 1.15, d * 1.15).rotateX(-Math.PI / 2).translate(x, y, z));
  const mesh = new Mesh(mergeGeometries(geos, false), blobMaterial());
  geos.forEach(g => g.dispose());
  mesh.renderOrder = 1;
  return mesh;
}

function wallSlab(wall, at, a0, a1) {
  const mid = (a0 + a1) / 2;
  if (wall === 'n' || wall === 's') return { x: mid, z: at, w: a1 - a0, d: WALL_T };
  return { x: at, z: mid, w: WALL_T, d: a1 - a0 };
}

function doorCut(wall, door, a0, a1) {
  const along = (wall === 'n' || wall === 's') ? door.x : door.z;
  const half = DOOR_W / 2;
  if (along + half < a0 + 0.04 || along - half > a1 - 0.04) return [{ a: a0, b: a1 }];
  const out = [];
  if (along - half > a0 + 0.12) out.push({ a: a0, b: along - half });
  if (along + half < a1 - 0.12) out.push({ a: along + half, b: a1 });
  return out;
}

function addDoorLeaf(b, room) {
  const d = room.door;
  const y = PLINTH_H + DOOR_H / 2;
  const thick = 0.07, leaf = DOOR_W * 0.92;
  const open = 0.58;
  if (d.wall === 's') {
    b.add(box(thick, DOOR_H, leaf, 0.04, 2), DOOR_COL, { x: d.x + DOOR_W * 0.32, y, z: d.z + 0.42, ry: open });
    b.add(sph(0.045, 8, 6), KNOB, { x: d.x + DOOR_W * 0.32 + 0.22, y: y - 0.12, z: d.z + 0.42 });
  } else if (d.wall === 'n') {
    b.add(box(thick, DOOR_H, leaf, 0.04, 2), DOOR_COL, { x: d.x + DOOR_W * 0.28, y, z: d.z - 0.42, ry: -open });
    b.add(sph(0.045, 8, 6), KNOB, { x: d.x + DOOR_W * 0.28 + 0.22, y: y - 0.12, z: d.z - 0.42 });
  } else if (d.wall === 'e') {
    b.add(box(leaf, DOOR_H, thick, 0.04, 2), DOOR_COL, { x: d.x + 0.42, y, z: d.z + DOOR_W * 0.28, ry: Math.PI / 2 + open });
    b.add(sph(0.045, 8, 6), KNOB, { x: d.x + 0.42, y: y - 0.12, z: d.z + DOOR_W * 0.28 + 0.22 });
  } else {
    b.add(box(leaf, DOOR_H, thick, 0.04, 2), DOOR_COL, { x: d.x - 0.42, y, z: d.z + DOOR_W * 0.28, ry: Math.PI / 2 - open });
    b.add(sph(0.045, 8, 6), KNOB, { x: d.x - 0.42, y: y - 0.12, z: d.z + DOOR_W * 0.28 + 0.22 });
  }
}

function makeSignTex(label) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#8a8498';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 1008, 240);
  ctx.fillStyle = '#2a2438';
  ctx.font = '700 110px "Noto Sans CJK TC","Noto Sans CJK TC Bold",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 512, 136);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function addWallSigns(overlays) {
  for (const key of ROOM_ORDER) {
    const room = ROOMS[key];
    const a = roomSignAnchor(key);
    const w = Math.min(room.w * 0.82, 4.2);
    const h = 0.55;
    try {
      const mat = new MeshBasicMaterial({ map: makeSignTex(room.label) });
      const plane = new Mesh(new PlaneGeometry(w, h), mat);
      plane.position.set(a.x, a.y, a.z);
      overlays.add(plane);
    } catch {
      const board = new Mesh(box(w, h, 0.04, 0.04, 2), new MeshBasicMaterial({ color: SIGN_BG }));
      board.position.set(a.x, a.y, a.z);
      overlays.add(board);
    }
  }
}

function placedGeo(geo, x, y, z) {
  const g = geo.clone();
  g.applyMatrix4(new Matrix4().makeTranslation(x, y, z));
  return g;
}

function addGlassRails(overlays) {
  const panes = [], caps = [];
  for (const s of outerWallSegments()) {
    if (s.wall !== 's' && s.wall !== 'e') continue;
    const len = s.b - s.a;
    if (len < 0.12) continue;
    const mid = (s.a + s.b) / 2;
    const y = PLINTH_H + CUTAWAY_H + RAIL_H / 2;
    const x = (s.wall === 's' || s.wall === 'n') ? mid : s.at;
    const z = (s.wall === 's' || s.wall === 'n') ? s.at : mid;
    const geo = (s.wall === 's' || s.wall === 'n')
      ? box(len - 0.08, RAIL_H, WALL_T * 0.42, 0.02, 1)
      : box(WALL_T * 0.42, RAIL_H, len - 0.08, 0.02, 1);
    panes.push(placedGeo(geo, x, y, z));
    geo.dispose();
    const capGeo = (s.wall === 's' || s.wall === 'n')
      ? box(len - 0.04, 0.05, WALL_T * 0.5, 0.02, 1)
      : box(WALL_T * 0.5, 0.05, len - 0.04, 0.02, 1);
    caps.push(placedGeo(capGeo, x, PLINTH_H + CUTAWAY_H + RAIL_H + 0.02, z));
    capGeo.dispose();
  }
  if (panes.length) {
    const mesh = new Mesh(mergeGeometries(panes, false), new MeshBasicMaterial({ color: RAIL, transparent: true, opacity: 0.42 }));
    panes.forEach(g => g.dispose());
    overlays.add(mesh);
  }
  if (caps.length) {
    const mesh = new Mesh(mergeGeometries(caps, false), new MeshBasicMaterial({ color: RAIL_POST }));
    caps.forEach(g => g.dispose());
    overlays.add(mesh);
  }
}

export function buildOffice() {
  const b = new B();
  const margin = 0.22;
  const rects = unionRects();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const r of rects) {
    if (r.minX < minX) minX = r.minX; if (r.maxX > maxX) maxX = r.maxX;
    if (r.minZ < minZ) minZ = r.minZ; if (r.maxZ > maxZ) maxZ = r.maxZ;
  }
  const pw = maxX - minX + margin * 2;
  const pd = maxZ - minZ + margin * 2;
  // 底座只鋪在建物足跡（房間＋走道）下，不再用整塊外接矩形，避免空的粉色平台
  for (const r of rects) {
    b.add(box(r.maxX - r.minX + margin * 2, PLINTH_H, r.maxZ - r.minZ + margin * 2, 0.12, 2), PLINTH, { x: (r.minX + r.maxX) / 2, y: PLINTH_H / 2, z: (r.minZ + r.maxZ) / 2 });
  }

  const fy = floorY();
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    const wood = key === 'lounge' || key === 'meeting' ? WOOD_FL : WOOD_FL2;
    b.add(box(r.w - 0.04, FLOOR_Y, r.d - 0.04, 0.04, 2), wood, { x: r.x, y: fy, z: r.z });
  }
  for (const c of CORRIDORS) {
    b.add(box(c.w, FLOOR_Y, c.d, 0.03, 1), HALL, { x: c.x, y: fy, z: c.z });
  }

  for (const s of outerWallSegments()) {
    const len = s.b - s.a;
    if (len < 0.12) continue;
    const mid = (s.a + s.b) / 2;
    const cutaway = s.wall === 's' || s.wall === 'e';
    const h = cutaway ? CUTAWAY_H : WALL_H;
    const y = PLINTH_H + h / 2;
    if (s.wall === 'n' || s.wall === 's') {
      b.add(box(len + WALL_T * 0.35, h, WALL_T, 0.11, 2), cutaway ? WALL_D : WALL, { x: mid, y, z: s.at });
    } else {
      b.add(box(WALL_T, h, len + WALL_T * 0.35, 0.11, 2), cutaway ? WALL_D : WALL, { x: s.at, y, z: mid });
    }
  }

  const glassPieces = [];
  for (const key of ROOM_ORDER) {
    const room = ROOMS[key];
    const rb = roomBox(room);
    for (const wall of roomCorridorWalls(room)) {
      let at, a0, a1;
      if (wall === 'n') { at = rb.minZ; a0 = rb.minX; a1 = rb.maxX; }
      if (wall === 's') { at = rb.maxZ; a0 = rb.minX; a1 = rb.maxX; }
      if (wall === 'w') { at = rb.minX; a0 = rb.minZ; a1 = rb.maxZ; }
      if (wall === 'e') { at = rb.maxX; a0 = rb.minZ; a1 = rb.maxZ; }
      const pieces = room.door.wall === wall ? doorCut(wall, room.door, a0, a1) : [{ a: a0, b: a1 }];
      for (const p of pieces) {
        if (p.b - p.a < 0.1) continue;
        const slab = wallSlab(wall, at, p.a, p.b);
        // 下半實牆＋上半玻璃隔間＋頂樑，像 base-v2 的玻璃辦公室
        b.add(box(slab.w, SOLID_H, slab.d, 0.08, 2), WALL, { x: slab.x, y: PLINTH_H + SOLID_H / 2, z: slab.z, g: [0.86, 1.02] });
        b.add(box(slab.w, BEAM_H, slab.d, 0.04, 2), WALL, { x: slab.x, y: PLINTH_H + INNER_WALL_H - BEAM_H / 2, z: slab.z });
        glassPieces.push({ wall, slab });
      }
    }
    addDoorLeaf(b, room);
  }

  const overlays = new Group();
  addInnerGlass(b, overlays, glassPieces);
  addGlassRails(overlays);
  addWallSigns(overlays);

  return { geo: b.build(), rooms: ROOM_ORDER.map(k => ROOMS[k]), overlays };
}

export function buildFurnitureGroup(toonMat) {
  const g = new Group();
  const shadows = [];
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    const sh = [];
    const mesh = new Mesh(furnishRoom(key, sh), toonMat);
    for (const [x, z, w, d] of sh) shadows.push([r.x + x, r.z + z, w, d]);
    mesh.position.set(r.x, PLINTH_H + FLOOR_Y, r.z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.room = key;
    g.add(mesh);
  }
  if (shadows.length) g.add(buildContactShadows(shadows));
  return g;
}

export function makeRoomFloors(toonMat, pickMeshes) {
  const group = new Group();
  for (const key of ROOM_ORDER) {
    const r = ROOMS[key];
    const mesh = new Mesh(box(r.w, 0.2, r.d, 0, 1), new MeshBasicMaterial({ visible: false }));
    mesh.position.set(r.x, PLINTH_H + 0.12, r.z);
    mesh.userData.room = key;
    mesh.userData.bid = key;
    group.add(mesh);
    pickMeshes.push(mesh);
  }
  return group;
}

export function buildSigns() {
  // 房名改由 buildOffice 的牆面貼牌負責，避免再掛一支立牌疊到人名。
  return new Group();
}

export { roomSignAnchor };
