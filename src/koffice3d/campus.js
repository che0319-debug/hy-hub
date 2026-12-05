import { Group, Mesh } from 'three';
import { B, box, cyl, sph, rng, prismTri } from '../life-island/geo.js';
import { treeGeos, instanced, lamp } from '../life-island/props.js';
import { officeBounds, CORRIDOR_W } from './layout.js';

// 園區範圍：草地鋪滿鏡頭所見，四周不留白。
export const CAMPUS = { minX: -18.5, maxX: 18.5, minZ: -15.5, maxZ: 20.5 };

const BRICK = 0xb85c45, BRICK_D = 0x9a4a38, ROOF = 0x8a8f96, ROOF_D = 0x6f747a;
const PATH = 0xb5b8be, PATH_L = 0xc9ccd2, ASPHALT = 0x6d7076, LINE = 0xf4f4f4;
const WATER = 0x4aa3d0, WATER_D = 0x2e7eaa, GRASS = 0x7cbc6e, GRASS_D = 0x6aad60;

export const PARKING = { x: -14.0, z: -10.2, w: 6.2, d: 4.6 };
export const BUILDINGS = [
  { id: 'ul', x: -15.2, z: -14.2, w: 4.4, d: 2.4, floors: 4, ry: 0.08 },
  { id: 'ur', x: 15.2, z: -12.6, w: 5.0, d: 3.5, floors: 5, ry: -0.12 },
  { id: 'lr', x: 14.8, z: 17.6, w: 4.6, d: 3.6, floors: 4, ry: 0.18 },
];
export const POND = { x: -14.0, z: 16.4, rx: 3.6, rz: 2.8 };

function inRect(x, z, r, pad = 0) {
  return x > r.x - r.w / 2 - pad && x < r.x + r.w / 2 + pad && z > r.z - r.d / 2 - pad && z < r.z + r.d / 2 + pad;
}
function inEllipse(x, z, e, pad = 0) {
  const dx = (x - e.x) / (e.rx + pad), dz = (z - e.z) / (e.rz + pad);
  return dx * dx + dz * dz < 1;
}

export function occupiedAt(x, z, pad = 1.2) {
  const b = officeBounds();
  if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) return 'office';
  if (inRect(x, z, PARKING, pad * 0.4)) return 'parking';
  for (const bd of BUILDINGS) if (inRect(x, z, bd, pad * 0.6)) return 'building';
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

function brickBuilding(b, spec) {
  const h = spec.floors * 1.15;
  b.with({ x: spec.x, z: spec.z, ry: spec.ry }, () => {
    b.add(box(spec.w, h, spec.d, 0.06, 2), BRICK, { y: h / 2, g: [0.88, 1.04] });
    // 窗戶
    const cols = 4, rows = spec.floors;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const wx = -spec.w / 2 + 0.7 + i * ((spec.w - 1.2) / (cols - 1 || 1));
      const wy = 0.55 + j * 1.15;
      b.add(box(0.38, 0.42, 0.04, 0.01, 1), 0xcfe4f2, { x: wx, y: wy, z: spec.d / 2 + 0.01, glow: 0.3 });
      b.add(box(0.38, 0.42, 0.04, 0.01, 1), 0xcfe4f2, { x: wx, y: wy, z: -spec.d / 2 - 0.01, glow: 0.3 });
    }
    b.add(prismTri(spec.d + 0.35, 0.85, spec.w + 0.35), ROOF, { y: h, g: [0.9, 1.05] });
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

export function buildCampus(toonMat) {
  const root = new Group();
  const ground = new B();
  const cw = CAMPUS.maxX - CAMPUS.minX, cd = CAMPUS.maxZ - CAMPUS.minZ;
  const cx = (CAMPUS.minX + CAMPUS.maxX) / 2, cz = (CAMPUS.minZ + CAMPUS.maxZ) / 2;
  ground.add(box(cw, 0.12, cd, 0.02, 1), GRASS, { x: cx, y: -0.05, z: cz, g: [0.92, 1.02] });
  // 草色深淺斑塊，讓大草地不單調、也不留空白
  const R = rng(17);
  for (let i = 0; i < 28; i++) {
    const x = CAMPUS.minX + 2 + R() * (cw - 4), z = CAMPUS.minZ + 2 + R() * (cd - 4);
    if (occupiedAt(x, z, 0.5) === 'office') continue;
    ground.add(box(2.4 + R() * 2, 0.04, 2.2 + R() * 2, 0.04, 1), R() > 0.5 ? GRASS_D : 0x88c678, { x, y: 0.01, z, ry: R() * 0.8 });
  }

  // 環繞辦公樓的灰色步道
  const ob = officeBounds();
  const margin = 1.7, pathW = 1.55;
  const ring = {
    minX: ob.minX - margin, maxX: ob.maxX + margin,
    minZ: ob.minZ - margin, maxZ: ob.maxZ + margin,
  };
  const rw = ring.maxX - ring.minX, rd = ring.maxZ - ring.minZ;
  const rcx = (ring.minX + ring.maxX) / 2, rcz = (ring.minZ + ring.maxZ) / 2;
  // 四邊
  ground.add(box(rw + pathW, 0.06, pathW, 0.02, 1), PATH, { x: rcx, y: 0.03, z: ring.minZ, g: [0.95, 1] });
  ground.add(box(rw + pathW, 0.06, pathW, 0.02, 1), PATH, { x: rcx, y: 0.03, z: ring.maxZ, g: [0.95, 1] });
  ground.add(box(pathW, 0.06, rd, 0.02, 1), PATH, { x: ring.minX, y: 0.03, z: rcz, g: [0.95, 1] });
  ground.add(box(pathW, 0.06, rd, 0.02, 1), PATH, { x: ring.maxX, y: 0.03, z: rcz, g: [0.95, 1] });
  // 接到停車場與池塘的小徑
  ground.add(box(1.3, 0.06, 3.6, 0.02, 1), PATH_L, { x: -11.0, y: 0.03, z: -7.8 });
  ground.add(box(3.6, 0.06, 1.3, 0.02, 1), PATH_L, { x: -13.0, y: 0.03, z: -10.2 });
  ground.add(box(1.3, 0.06, 5.4, 0.02, 1), PATH_L, { x: -11.4, y: 0.03, z: 14.2 });

  // 停車場
  ground.add(box(PARKING.w, 0.07, PARKING.d, 0.02, 1), ASPHALT, { x: PARKING.x, y: 0.03, z: PARKING.z });
  for (let i = 0; i < 3; i++) {
    const zx = PARKING.z - 1.7 + i * 1.7;
    ground.add(box(PARKING.w - 0.4, 0.02, 0.05, 0, 1), LINE, { x: PARKING.x, y: 0.075, z: zx - 0.75 });
    ground.add(box(PARKING.w - 0.4, 0.02, 0.05, 0, 1), LINE, { x: PARKING.x, y: 0.075, z: zx + 0.75 });
    ground.add(box(0.05, 0.02, 1.5, 0, 1), LINE, { x: PARKING.x, y: 0.075, z: zx });
  }
  const cars = [0xd94a3f, 0xf4f1ea, 0x3a7ad9];
  car(ground, PARKING.x - 1.5, PARKING.z - 1.65, 0, cars[0]);
  car(ground, PARKING.x + 1.4, PARKING.z - 0.05, Math.PI, cars[1]);
  car(ground, PARKING.x - 1.3, PARKING.z + 1.7, 0.05, cars[2]);

  for (const bd of BUILDINGS) brickBuilding(ground, bd);

  // 池塘
  ground.add(cyl(POND.rx, POND.rx * 0.96, 0.1, 28), WATER_D, { x: POND.x, y: -0.02, z: POND.z, s: [1, 1, POND.rz / POND.rx] });
  ground.add(cyl(POND.rx * 0.86, POND.rx * 0.86, 0.06, 24), WATER, { x: POND.x, y: 0.03, z: POND.z, s: [1, 1, POND.rz / POND.rx], glow: 0.4 });
  // 岸邊石
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    ground.add(sph(0.18 + (i % 3) * 0.05, 6, 5), 0xc5c0b6, {
      x: POND.x + Math.cos(a) * (POND.rx - 0.1), y: 0.08,
      z: POND.z + Math.sin(a) * (POND.rz - 0.1), s: [1.2, 0.6, 1],
    });
  }

  const geo = ground.build();
  const mesh = new Mesh(geo, toonMat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  root.add(mesh);

  // 樹、灌木、花：避開建築／車位／池塘／辦公室
  const trees = treeGeos();
  const lists = { round: [], bush: [], berry: [], flower: [], tuft: [] };
  const TR = rng(29);
  const tryPlace = (kind, tries, scale, pad) => {
    for (let i = 0; i < tries; i++) {
      const x = CAMPUS.minX + 1.2 + TR() * (cw - 2.4);
      const z = CAMPUS.minZ + 1.2 + TR() * (cd - 2.4);
      if (occupiedAt(x, z, pad)) continue;
      // 步道上也少放樹
      const onRing = (
        (Math.abs(z - ring.minZ) < pathW && x > ring.minX && x < ring.maxX) ||
        (Math.abs(z - ring.maxZ) < pathW && x > ring.minX && x < ring.maxX) ||
        (Math.abs(x - ring.minX) < pathW && z > ring.minZ && z < ring.maxZ) ||
        (Math.abs(x - ring.maxX) < pathW && z > ring.minZ && z < ring.maxZ)
      );
      if (onRing && kind !== 'flower' && kind !== 'tuft') continue;
      lists[kind].push({ x, y: 0, z, s: scale * (0.85 + TR() * 0.4), ry: TR() * 6 });
    }
  };
  tryPlace('round', 70, 1.15, 1.6);
  tryPlace('bush', 55, 1.0, 0.9);
  tryPlace('berry', 22, 1.0, 0.9);
  tryPlace('flower', 80, 1.0, 0.4);
  tryPlace('tuft', 90, 1.1, 0.3);

  root.add(instanced(trees.round, toonMat, lists.round));
  root.add(instanced(trees.bush, toonMat, lists.bush, [0x7ccb86, 0x62b56f, 0x8fd899]));
  root.add(instanced(trees.berry, toonMat, lists.berry));
  root.add(instanced(trees.flower, toonMat, lists.flower));
  root.add(instanced(trees.tuft, toonMat, lists.tuft, [0x6ec07a, 0x5aaa68]));

  // 路燈、長椅沿環道
  const props = new B();
  const lampPts = [
    [ring.minX, ring.minZ], [rcx, ring.minZ], [ring.maxX, ring.minZ],
    [ring.minX, rcz], [ring.maxX, rcz],
    [ring.minX, ring.maxZ], [rcx, ring.maxZ], [ring.maxX, ring.maxZ],
    [PARKING.x - 3.2, PARKING.z], [PARKING.x + 3.2, PARKING.z],
    [POND.x + 3.6, POND.z],
  ];
  for (const [x, z] of lampPts) lamp(props, x, z);
  const benchPts = [
    [ring.minX + 3, ring.minZ + 1.1, 0],
    [ring.maxX - 3, ring.minZ + 1.1, 0],
    [ring.minX + 1.1, rcz + 2, Math.PI / 2],
    [ring.maxX - 1.1, rcz - 2, -Math.PI / 2],
    [POND.x + 2.2, POND.z - 2.6, 0.4],
    [rcx + 2, ring.maxZ - 1.1, Math.PI],
  ];
  for (const [x, z, ry] of benchPts) bench(props, x, z, ry);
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

export { CORRIDOR_W };
