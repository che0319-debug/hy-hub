// 走路網格：沿用 Life 島「可走格子＋BFS」做法。只走房間、門與走道，不穿牆。
import {
  ROOMS, ROOM_ORDER, CORRIDORS, STANDS, MEETING_SEATS, BOT_KEYS,
  WALL_T, DOOR_W, roomBox, corridorBox, pointInRoom, pointInBox,
  outerWallSegments, roomCorridorWalls, unionRects,
} from './layout.js';

export const CELL = 0.4;
export const WALK_RADIUS = 0.16;

function cellKey(i, j) { return (i || 0) + ',' + (j || 0); }
export function worldToCell(x, z) {
  return { i: Math.round(x / CELL) || 0, j: Math.round(z / CELL) || 0 };
}
export function cellToWorld(i, j) {
  return { x: i * CELL, z: j * CELL };
}

function doorOpening(room) {
  const d = room.door;
  const half = DOOR_W / 2 + 0.08;
  const depth = WALL_T / 2 + CELL * 0.9;
  if (d.wall === 'n' || d.wall === 's') {
    return { minX: d.x - half, maxX: d.x + half, minZ: d.z - depth, maxZ: d.z + depth };
  }
  return { minX: d.x - depth, maxX: d.x + depth, minZ: d.z - half, maxZ: d.z + half };
}

function inAnyDoor(x, z) {
  for (const key of ROOM_ORDER) {
    if (pointInBox(x, z, doorOpening(ROOMS[key]), 0)) return true;
  }
  return false;
}

function wallBlocked(x, z) {
  if (inAnyDoor(x, z)) return false;
  const half = WALL_T / 2 + WALK_RADIUS;
  const hit = (wall, at, a0, a1) => {
    if (a1 - a0 < 0.08) return false;
    if (wall === 'n' || wall === 's') return Math.abs(z - at) <= half && x >= a0 - 0.02 && x <= a1 + 0.02;
    return Math.abs(x - at) <= half && z >= a0 - 0.02 && z <= a1 + 0.02;
  };
  for (const s of outerWallSegments()) {
    if (hit(s.wall, s.at, s.a, s.b)) return true;
  }
  for (const key of ROOM_ORDER) {
    const room = ROOMS[key];
    const rb = roomBox(room);
    for (const wall of roomCorridorWalls(room)) {
      let at, a0, a1;
      if (wall === 'n') { at = rb.minZ; a0 = rb.minX; a1 = rb.maxX; }
      if (wall === 's') { at = rb.maxZ; a0 = rb.minX; a1 = rb.maxX; }
      if (wall === 'w') { at = rb.minX; a0 = rb.minZ; a1 = rb.maxZ; }
      if (wall === 'e') { at = rb.maxX; a0 = rb.minZ; a1 = rb.maxZ; }
      const along = (wall === 'n' || wall === 's') ? room.door.x : room.door.z;
      const pieces = [];
      if (room.door.wall === wall) {
        const halfD = DOOR_W / 2;
        if (along - halfD > a0 + 0.08) pieces.push({ a: a0, b: along - halfD });
        if (along + halfD < a1 - 0.08) pieces.push({ a: along + halfD, b: a1 });
      } else {
        pieces.push({ a: a0, b: a1 });
      }
      for (const p of pieces) if (hit(wall, at, p.a, p.b)) return true;
    }
  }
  return false;
}

function inFootprint(x, z) {
  for (const b of unionRects()) if (pointInBox(x, z, b, -0.02)) return true;
  if (inAnyDoor(x, z)) return true;
  return false;
}

export function isWalkable(x, z) {
  if (!inFootprint(x, z)) return false;
  if (wallBlocked(x, z)) return false;
  return true;
}

function regionAt(x, z) {
  for (const key of ROOM_ORDER) {
    if (pointInRoom(x, z, ROOMS[key])) return { kind: 'room', key };
  }
  for (const c of CORRIDORS) {
    if (pointInBox(x, z, corridorBox(c), 0.05)) return { kind: 'corridor', key: c.id };
  }
  if (inAnyDoor(x, z)) return { kind: 'door' };
  return null;
}

/** 閒晃範圍：自己的房間＋走道。K300 的門通往 K200，所以 K300 也允許穿過 K200 進走道。 */
export function allowedKeys(home, mode) {
  if (mode === 'trip') return new Set(['*', ...ROOM_ORDER, ...CORRIDORS.map(c => c.id)]);
  const keys = new Set([home, ...CORRIDORS.map(c => c.id), 'door']);
  if (home === 'k300') keys.add('k200');
  return keys;
}

function allowedAt(x, z, allowed) {
  if (allowed.has('*')) return true;
  const r = regionAt(x, z);
  if (!r) return inAnyDoor(x, z);
  if (r.kind === 'door') return true;
  if (r.kind === 'corridor') return allowed.has(r.key);
  return allowed.has(r.key);
}

let GRID = null;
function buildGrid() {
  const cells = new Set();
  let minI = Infinity, maxI = -Infinity, minJ = Infinity, maxJ = -Infinity;
  for (const b of unionRects()) {
    const i0 = Math.floor((b.minX - CELL) / CELL), i1 = Math.ceil((b.maxX + CELL) / CELL);
    const j0 = Math.floor((b.minZ - CELL) / CELL), j1 = Math.ceil((b.maxZ + CELL) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const w = cellToWorld(i, j);
        if (!isWalkable(w.x, w.z)) continue;
        cells.add(cellKey(i, j));
        if (i < minI) minI = i; if (i > maxI) maxI = i;
        if (j < minJ) minJ = j; if (j > maxJ) maxJ = j;
      }
    }
  }
  // 確保門洞附近一定有格子
  for (const key of ROOM_ORDER) {
    const d = ROOMS[key].door;
    const along = (d.wall === 'n' || d.wall === 's') ? 'x' : 'z';
    for (let t = -DOOR_W / 2; t <= DOOR_W / 2; t += CELL * 0.5) {
      for (let s = -WALL_T; s <= WALL_T; s += CELL * 0.5) {
        const x = along === 'x' ? d.x + t : d.x + s;
        const z = along === 'x' ? d.z + s : d.z + t;
        const c = worldToCell(x, z);
        const w = cellToWorld(c.i, c.j);
        if (isWalkable(w.x, w.z)) cells.add(cellKey(c.i, c.j));
      }
    }
  }
  GRID = { cells, minI, maxI, minJ, maxJ };
  return GRID;
}

export function walkGrid() {
  return GRID || buildGrid();
}

export function nearestWalkable(x, z, allowed) {
  const grid = walkGrid();
  const start = worldToCell(x, z);
  const ok = (i, j) => {
    if (!grid.cells.has(cellKey(i, j))) return false;
    const w = cellToWorld(i, j);
    return !allowed || allowedAt(w.x, w.z, allowed);
  };
  if (ok(start.i, start.j)) return start;
  let best = null, bestD = Infinity;
  for (const k of grid.cells) {
    const [i, j] = k.split(',').map(Number);
    if (!ok(i, j)) continue;
    const d = (i - start.i) * (i - start.i) + (j - start.j) * (j - start.j);
    if (d < bestD) { bestD = d; best = { i, j }; }
  }
  return best;
}

export function bfsPath(fromX, fromZ, toX, toZ, mode = 'trip', home = null) {
  const grid = walkGrid();
  const allowed = allowedKeys(home, mode);
  const start = nearestWalkable(fromX, fromZ, allowed);
  const goal = nearestWalkable(toX, toZ, allowed);
  if (!start || !goal) return [];
  if (start.i === goal.i && start.j === goal.j) return [cellToWorld(start.i, start.j)];
  const startK = cellKey(start.i, start.j), goalK = cellKey(goal.i, goal.j);
  const q = [{ i: start.i, j: start.j }];
  const prev = new Map([[startK, null]]);
  const nbr = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let qi = 0; qi < q.length; qi++) {
    const { i, j } = q[qi];
    const k = cellKey(i, j);
    if (k === goalK) {
      const cells = [];
      let c = k;
      while (c) {
        const [a, b] = c.split(',').map(Number);
        cells.push({ i: a, j: b, ...cellToWorld(a, b) });
        c = prev.get(c);
      }
      cells.reverse();
      return cells;
    }
    for (const [di, dj] of nbr) {
      const ni = i + di, nj = j + dj, nk = cellKey(ni, nj);
      if (!grid.cells.has(nk) || prev.has(nk)) continue;
      const w = cellToWorld(ni, nj);
      if (!allowedAt(w.x, w.z, allowed)) continue;
      prev.set(nk, k);
      q.push({ i: ni, j: nj });
    }
  }
  return [];
}

export function zoneCells(home) {
  const grid = walkGrid();
  const allowed = allowedKeys(home, 'wander');
  const out = [];
  for (const k of grid.cells) {
    const [i, j] = k.split(',').map(Number);
    const w = cellToWorld(i, j);
    if (allowedAt(w.x, w.z, allowed)) out.push({ i, j, ...w });
  }
  return out;
}

export function wanderTarget(x, z, home, minDist = 1.1) {
  const cells = zoneCells(home);
  const far = cells.filter(c => Math.hypot(c.x - x, c.z - z) >= minDist);
  const pool = far.length ? far : cells;
  if (!pool.length) return null;
  return pool[(Math.random() * pool.length) | 0];
}

export function pathToMeeting(fromX, fromZ, personKey) {
  const s = MEETING_SEATS[personKey];
  if (!s) return [];
  const home = STANDS[personKey]?.home;
  return bfsPath(fromX, fromZ, s.x, s.z, 'trip', home);
}

export function pathToHome(fromX, fromZ, personKey) {
  const s = STANDS[personKey];
  if (!s) return [];
  return bfsPath(fromX, fromZ, s.x, s.z, 'trip', s.home);
}

export function pathCrossesRoom(path, roomKey) {
  if (!path || path.length < 2) return false;
  const room = ROOMS[roomKey];
  let n = 0;
  for (const p of path) if (pointInRoom(p.x, p.z, room)) n += 1;
  return n >= 2;
}

export { BOT_KEYS, regionAt };
