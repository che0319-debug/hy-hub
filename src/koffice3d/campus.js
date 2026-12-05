// 園區依 v3 圖：停車場、鄰棟、池塘緊貼辦公樓，步道環樓，樹與花叢填滿，不露淡綠地圖邊。
import { Group, Mesh } from 'three';
import { B, box, cyl, sph, rng, prismTri } from '../life-island/geo.js';
import { treeGeos, instanced, lamp } from '../life-island/props.js';
import { officeBounds, pointInFootprint } from './layout.js';

export const CAMPUS = { minX: -28, maxX: 28, minZ: -24, maxZ: 28 };

const BRICK = 0xb56a52, BRICK_D = 0x9a4a38, BEIGE = 0xd8cbb3, BEIGE_D = 0xc4b69a;
const ROOF = 0x8a8f96, ROOF_D = 0x6f747a;
const PATH = 0xb0b0aa, PATH_L = 0xc4c4be, ASPHALT = 0x8d8d8a, LINE = 0xf4f4f0;
const WATER = 0x5aa7d0, WATER_D = 0x2e7eaa, GRASS = 0x6faf62, GRASS_D = 0x5e9b52, GRASS_L = 0x7cbc6e;

export const PARKING = { x: -11.2, z: -9.4, w: 6.4, d: 4.4, ry: 0.06 };
export const BUILDINGS = [
  { id: 'ul', style: 'beige', x: -13.2, z: -14.6, w: 7.4, d: 4.2, floors: 4, ry: 0.05 },
  { id: 'ur', style: 'beige', x:  15.6, z: -10.8, w: 6.6, d: 5.6, floors: 5, ry: -0.16 },
  { id: 'lr', style: 'brick', x:  15.4, z:  13.2, w: 6.2, d: 5.2, floors: 4, ry:  0.22 },
];
export const POND = { x: -12.0, z: 15.6, rx: 3.4, rz: 2.5 };

function inRect(x, z, r, pad = 0) {
  return x > r.x - r.w / 2 - pad && x < r.x + r.w / 2 + pad && z > r.z - r.d / 2 - pad && z < r.z + r.d / 2 + pad;
}
function inEllipse(x, z, e, pad = 0) {
  const dx = (x - e.x) / (e.rx + pad), dz = (z - e.z) / (e.rz + pad);
  return dx * dx + dz * dz < 1;
}

export function occupiedAt(x, z, pad = 0.7) {
  if (pointInFootprint(x, z, pad + 0.25)) return 'office';
  if (inRect(x, z, PARKING, pad * 0.4)) return 'parking';
  for (const bd of BUILDINGS) if (inRect(x, z, bd, pad * 0.5)) return 'building';
  if (inEllipse(x, z, POND, pad * 0.3)) return 'pond';
  return null;
}

function car(b, x, z, ry, color) {
  b.with({ x, z, ry }, () => {
    b.add(box(0.85, 0.28, 0.42, 0.06, 2), color, { y: 0.28 });
    b.add(box(0.5, 0.22, 0.38, 0.05, 2), 0xdce8f0, { x: -0.05, y: 0.5 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.add(cyl(0.09, 0.09, 0.08, 8), 0x2a2a2e, { x: sx * 0.28, y: 0.09, z: sz * 0.22, rx: Math.PI / 2 });
    }
  });
}

function campusBuilding(b, spec) {
  const h = spec.floors * 1.15;
  const wall = spec.style === 'beige' ? BEIGE : BRICK;
  const roofC = spec.style === 'beige' ? 0x8a8e93 : ROOF;
  b.with({ x: spec.x, z: spec.z, ry: spec.ry }, () => {
    b.add(box(spec.w, h, spec.d, 0.08, 2), wall, { y: h / 2, g: [0.9, 1.04] });
    const cols = 4, rows = spec.floors;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const wx = -spec.w / 2 + 0.7 + i * ((spec.w - 1.2) / (cols - 1 || 1));
      const wy = 0.55 + j * 1.15;
      b.add(box(0.38, 0.42, 0.04, 0.01, 1), 0xcfe4f2, { x: wx, y: wy, z: spec.d / 2 + 0.01, glow: 0.3 });
      b.add(box(0.38, 0.42, 0.04, 0.01, 1), 0xcfe4f2, { x: wx, y: wy, z: -spec.d / 2 - 0.01, glow: 0.3 });
    }
    b.add(prismTri(spec.d + 0.35, 0.85, spec.w + 0.35), roofC, { y: h, g: [0.9, 1.05] });
    b.add(cyl(0.08, 0.08, 0.5, 6), ROOF_D, { x: spec.w * 0.2, y: h + 0.9, z: 0 });
  });
}

function bench(b, x, z, ry) {
  b.with({ x, z, ry }, () => {
    b.add(box(0.85, 0.07, 0.28, 0.02, 1), 0xb08a5a, { y: 0.34 });
    b.add(box(0.85, 0.28, 0.06, 0.02, 1), 0xb08a5a, { y: 0.5, z: -0.12 });
    for (const sx of [-1, 1]) b.add(box(0.07, 0.32, 0.26, 0.01, 1), 0x8a6a42, { x: sx * 0.36, y: 0.16 });
  });
}

function pathRingOf() {
  const ob = officeBounds();
  const margin = 1.15, pathW = 1.35;
  return {
    minX: ob.minX - margin, maxX: ob.maxX + margin,
    minZ: ob.minZ - margin, maxZ: ob.maxZ + margin,
    pathW, margin,
  };
}

function onRing(x, z, ring) {
  const { minX, maxX, minZ, maxZ, pathW } = ring;
  return (
    (Math.abs(z - minZ) < pathW && x > minX && x < maxX) ||
    (Math.abs(z - maxZ) < pathW && x > minX && x < maxX) ||
    (Math.abs(x - minX) < pathW && z > minZ && z < maxZ) ||
    (Math.abs(x - maxX) < pathW && z > minZ && z < maxZ)
  );
}

export function buildCampus(toonMat, opts = {}) {
  const root = new Group();
  const ground = new B();
  const cw = CAMPUS.maxX - CAMPUS.minX, cd = CAMPUS.maxZ - CAMPUS.minZ;
  const cx = (CAMPUS.minX + CAMPUS.maxX) / 2, cz = (CAMPUS.minZ + CAMPUS.maxZ) / 2;
  // 草地遠大於鏡頭，邊緣不會露出淡綠底
  ground.add(box(90, 0.12, 90, 0.02, 1), GRASS, { x: cx, y: -0.05, z: cz, g: [0.94, 1.02] });
  const R = rng(17);
  for (let i = 0; i < 48; i++) {
    const x = CAMPUS.minX + 2 + R() * (cw - 4), z = CAMPUS.minZ + 2 + R() * (cd - 4);
    if (occupiedAt(x, z, 0.4) === 'office') continue;
    ground.add(box(2.4 + R() * 2, 0.04, 2.2 + R() * 2, 0.04, 1), R() > 0.5 ? GRASS_D : GRASS_L, { x, y: 0.01, z, ry: R() * 0.8 });
  }

  // 外圍街道
  ground.add(box(80, 0.06, 3.2, 0.02, 1), ASPHALT, { x: 0, y: 0.02, z: -18.2 });
  ground.add(box(80, 0.06, 3.2, 0.02, 1), ASPHALT, { x: 0, y: 0.02, z: 21.5 });
  ground.add(box(3.2, 0.06, 50, 0.02, 1), ASPHALT, { x: -20.2, y: 0.02, z: 1 });
  ground.add(box(3.2, 0.06, 50, 0.02, 1), ASPHALT, { x: 21.6, y: 0.02, z: 1 });

  const ring = pathRingOf();
  const rw = ring.maxX - ring.minX, rd = ring.maxZ - ring.minZ;
  const rcx = (ring.minX + ring.maxX) / 2, rcz = (ring.minZ + ring.maxZ) / 2;
  const pathW = ring.pathW;
  ground.add(box(rw + pathW, 0.06, pathW, 0.02, 1), PATH, { x: rcx, y: 0.03, z: ring.minZ, g: [0.95, 1] });
  ground.add(box(rw + pathW, 0.06, pathW, 0.02, 1), PATH, { x: rcx, y: 0.03, z: ring.maxZ, g: [0.95, 1] });
  ground.add(box(pathW, 0.06, rd, 0.02, 1), PATH, { x: ring.minX, y: 0.03, z: rcz, g: [0.95, 1] });
  ground.add(box(pathW, 0.06, rd, 0.02, 1), PATH, { x: ring.maxX, y: 0.03, z: rcz, g: [0.95, 1] });
  ground.add(box(1.2, 0.06, 2.8, 0.02, 1), PATH_L, { x: PARKING.x + 2.2, y: 0.03, z: PARKING.z + PARKING.d / 2 + 0.8 });
  ground.add(box(2.4, 0.06, 1.2, 0.02, 1), PATH_L, { x: POND.x + 3.2, y: 0.03, z: POND.z - 1.6 });

  ground.add(box(PARKING.w, 0.07, PARKING.d, 0.02, 1), ASPHALT, { x: PARKING.x, y: 0.03, z: PARKING.z, ry: PARKING.ry });
  for (let i = 0; i < 3; i++) {
    const lx = PARKING.x - PARKING.w / 2 + 1.2 + i * 1.6;
    ground.add(box(0.05, 0.02, PARKING.d - 0.5, 0, 1), LINE, { x: lx, y: 0.075, z: PARKING.z, ry: PARKING.ry });
  }
  const cars = [0xd94a3f, 0xf4f1ea, 0x3a7ad9];
  car(ground, PARKING.x - 1.7, PARKING.z + 0.15, PARKING.ry, cars[0]);
  car(ground, PARKING.x + 0.05, PARKING.z - 0.2, PARKING.ry + Math.PI, cars[1]);
  car(ground, PARKING.x + 1.7, PARKING.z + 0.2, PARKING.ry, cars[2]);

  for (const bd of BUILDINGS) campusBuilding(ground, bd);

  ground.add(cyl(POND.rx, POND.rx * 0.96, 0.1, 28), WATER_D, { x: POND.x, y: -0.02, z: POND.z, s: [1, 1, POND.rz / POND.rx] });
  ground.add(cyl(POND.rx * 0.86, POND.rx * 0.86, 0.06, 24), WATER, { x: POND.x, y: 0.03, z: POND.z, s: [1, 1, POND.rz / POND.rx], glow: 0.4 });
  for (let i = 0; i < 8; i++) {
    const a = i * 0.8;
    ground.add(sph(0.18 + (i % 3) * 0.05, 6, 5), 0xc5c0b6, {
      x: POND.x + Math.cos(a) * (POND.rx - 0.15), y: 0.08,
      z: POND.z + Math.sin(a) * (POND.rz - 0.15), s: [1.2, 0.6, 1],
    });
    ground.add(cyl(0.2, 0.2, 0.04, 10), 0x4a9a48, {
      x: POND.x + Math.cos(a + 0.3) * POND.rx * 0.4, y: 0.18,
      z: POND.z + Math.sin(a + 0.3) * POND.rz * 0.35,
    });
  }

  const geo = ground.build();
  const mesh = new Mesh(geo, toonMat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  root.add(mesh);

  const trees = treeGeos();
  const lists = { round: [], bush: [], berry: [], flower: [], tuft: [] };
  const TR = rng(29);

  const tryPlace = (kind, tries, scale, pad, preferRing) => {
    for (let i = 0; i < tries; i++) {
      let x, z;
      if (preferRing) {
        const t = TR();
        const side = Math.floor(TR() * 4);
        const out = (kind === 'round' ? 1.2 : 0.35) + TR() * (kind === 'round' ? 1.8 : 0.55);
        if (side === 0) { x = ring.minX + t * (ring.maxX - ring.minX); z = ring.minZ + (kind === 'flower' || kind === 'bush' || kind === 'berry' ? pathW * 0.15 + out * 0.2 : -out); }
        if (side === 1) { x = ring.minX + t * (ring.maxX - ring.minX); z = ring.maxZ + (kind === 'flower' || kind === 'bush' || kind === 'berry' ? -pathW * 0.15 - out * 0.2 : out); }
        if (side === 2) { x = ring.minX + (kind === 'flower' || kind === 'bush' || kind === 'berry' ? pathW * 0.15 + out * 0.2 : -out); z = ring.minZ + t * (ring.maxZ - ring.minZ); }
        if (side === 3) { x = ring.maxX + (kind === 'flower' || kind === 'bush' || kind === 'berry' ? -pathW * 0.15 - out * 0.2 : out); z = ring.minZ + t * (ring.maxZ - ring.minZ); }
        x += (TR() - 0.5) * 0.55;
        z += (TR() - 0.5) * 0.55;
      } else {
        x = CAMPUS.minX + 1.2 + TR() * (cw - 2.4);
        z = CAMPUS.minZ + 1.2 + TR() * (cd - 2.4);
      }
      if (occupiedAt(x, z, pad)) continue;
      if (onRing(x, z, ring) && kind === 'round') continue;
      lists[kind].push({ x, y: 0, z, s: scale * (0.85 + TR() * 0.45), ry: TR() * 6 });
    }
  };

  const density = Math.max(0.35, Math.min(1, opts.density ?? 1));
  tryPlace('round', Math.round(220 * density), 1.2, 0.9, true);
  tryPlace('round', Math.round(90 * density), 1.25, 1.1, false);
  tryPlace('bush', Math.round(140 * density), 1.05, 0.45, true);
  tryPlace('berry', Math.round(50 * density), 1.05, 0.45, true);
  tryPlace('flower', Math.round(200 * density), 1.05, 0.25, true);
  tryPlace('tuft', Math.round(160 * density), 1.1, 0.2, true);

  // 外框底座縮成建物足跡後，建物與步道環之間露出一圈空草地：沿建物外緣補灌木、花與草叢，內側草坪再補幾棵小樹
  const lawnPlace = (kind, tries, scale, near, far) => {
    for (let i = 0; i < tries; i++) {
      const x = ring.minX + 0.6 + TR() * (rw - 1.2), z = ring.minZ + 0.6 + TR() * (rd - 1.2);
      if (occupiedAt(x, z, 0.35)) continue;
      if (onRing(x, z, ring)) continue;
      if (pointInFootprint(x, z, far) && !pointInFootprint(x, z, near)) lists[kind].push({ x, y: 0, z, s: scale * (0.85 + TR() * 0.45), ry: TR() * 6 });
    }
  };
  lawnPlace('bush', Math.round(420 * density), 1.0, 0.55, 3.4);
  lawnPlace('berry', Math.round(110 * density), 1.0, 0.7, 3.6);
  lawnPlace('flower', Math.round(520 * density), 1.05, 0.5, 5.0);
  lawnPlace('tuft', Math.round(420 * density), 1.1, 0.5, 5.0);
  lawnPlace('round', Math.round(140 * density), 0.85, 1.8, 5.0);

  root.add(instanced(trees.round, toonMat, lists.round));
  root.add(instanced(trees.bush, toonMat, lists.bush, [0x7ccb86, 0x62b56f, 0x8fd899]));
  root.add(instanced(trees.berry, toonMat, lists.berry));
  root.add(instanced(trees.flower, toonMat, lists.flower));
  root.add(instanced(trees.tuft, toonMat, lists.tuft, [0x6ec07a, 0x5aaa68]));

  const props = new B();
  const lampPts = [
    [ring.minX, ring.minZ], [rcx, ring.minZ], [ring.maxX, ring.minZ],
    [ring.minX, rcz], [ring.maxX, rcz],
    [ring.minX, ring.maxZ], [rcx, ring.maxZ], [ring.maxX, ring.maxZ],
    [PARKING.x - 3.2, PARKING.z], [PARKING.x + 3.2, PARKING.z],
    [POND.x + 3.4, POND.z],
  ];
  for (const [x, z] of lampPts) lamp(props, x, z);
  const benchPts = [
    [ring.minX + 3, ring.maxZ - 0.2, 0],
    [ring.maxX - 3.5, ring.maxZ - 0.2, 0.15],
    [ring.minX + 0.2, rcz + 2, Math.PI / 2],
    [POND.x + 3.0, POND.z - 1.4, -0.4],
  ];
  for (const [x, z, ry] of benchPts) {
    if (!pointInFootprint(x, z, 0.25)) bench(props, x, z, ry);
  }
  const pmesh = new Mesh(props.build(), toonMat);
  pmesh.castShadow = pmesh.receiveShadow = true;
  root.add(pmesh);

  return {
    group: root,
    counts: {
      trees: lists.round.length,
      bushes: lists.bush.length + lists.berry.length,
      flowers: lists.flower.length,
      lamps: lampPts.length,
      benches: benchPts.length,
      buildings: BUILDINGS.length,
      cars: 3,
    },
  };
}
