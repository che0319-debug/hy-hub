// 房間家具：對照 base-v2 的細節密度。每間房依用途擺滿，全部用 B() 合併成每間一個幾何（含螢幕發光頂點）。
// 座標為房間中心的區域座標；北牆（-z）與西牆（-x）是鏡頭看得到的內牆，高的家具靠這兩面。
import { B, box, cyl, sph, cone } from '../life-island/geo.js';

const WOOD = 0xc29a6b, WOOD_D = 0x8a5f3c, WOOD_L = 0xe2c9a0, OAK = 0xd6b285;
const METAL = 0xa6aeb8, METAL_D = 0x6f7884, DARK = 0x2f3640, SCREEN = 0x7cc0ee, WHITE = 0xf6f4ef;
const CHAIR = 0x3b4150, CHAIR_SEAT = 0x4a5263;
const SOFA = 0x7f87c4, SOFA_L = 0x98a0d6, PING = 0x2f78c8;
const PLANT = 0x5aa86a, PLANT_L = 0x7cc489, POT = 0xd2c7b8, POT_D = 0xb98d68;
const LAB = 0xeef0f2, LAB_TOP = 0xd9dde2, ROBOT = 0xdfe3e8, ROBOT_J = 0x8a95a5, ORANGE = 0xf0a24a;
const BOOKS = [0x6d84b8, 0xc8735f, 0xe9d49e, 0x6aa07c, 0x9a7cc0, 0xd9a35a];
const RUGS = { k000: [0xb7a5c9, 0xe6dcef], meeting: [0xa8b6c8, 0xdfe6ee], k100: [0xa9c0b3, 0xe2ece5], k200: [0x9fb2cf, 0xdde5f1], k300: [0xc4b49c, 0xeee5d6], lounge: [0xd2a7a0, 0xf3e1dc] };

// 由下往上微亮，做出像環境光遮蔽的柔和感
const AO = [0.8, 1.04];

function part(b, geo, color, o = {}) { b.add(geo, color, { g: AO, ...o }); }

// 家具若轉了 90°（ry≈π/2），投影用的足跡寬深要對調，才會貼著實際家具
function pushFp(sh, x, z, w, d, ry = 0) {
  if (!sh) return;
  const quarter = Math.abs(Math.sin(ry)) > 0.7;
  sh.push(quarter ? [x, z, d, w] : [x, z, w, d]);
}

export function plant(b, x, z, s = 1, sh) {
  part(b, cyl(0.17 * s, 0.13 * s, 0.32 * s, 14), POT, { x, y: 0.16 * s, z });
  part(b, cyl(0.15 * s, 0.15 * s, 0.03, 14), 0x6b4a32, { x, y: 0.31 * s, z });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    part(b, sph(0.16 * s, 10, 8), i % 2 ? PLANT : PLANT_L, { x: x + Math.cos(a) * 0.12 * s, y: (0.5 + (i % 3) * 0.12) * s, z: z + Math.sin(a) * 0.12 * s, s: [1, 1.25, 1] });
  }
  part(b, sph(0.17 * s, 10, 8), PLANT_L, { x, y: 0.82 * s, z, s: [1, 1.3, 1] });
  pushFp(sh, x, z, 0.5 * s, 0.5 * s, typeof ry === 'number' ? ry : 0);
}

function rug(b, key, x, z, w, d, sh) {
  const [c, l] = RUGS[key];
  b.add(box(w, 0.02, d, 0.01, 1), c, { x, y: 0.012, z });
  b.add(box(w - 0.24, 0.022, d - 0.24, 0.01, 1), l, { x, y: 0.016, z });
  b.add(box(w - 0.5, 0.024, d - 0.5, 0.01, 1), c, { x, y: 0.018, z, s: [1, 1, 1] });
  b.add(box(w - 0.62, 0.026, d - 0.62, 0.01, 1), l, { x, y: 0.02, z });
}

function desk(b, x, z, ry = 0, w = 1.5, d = 0.7, sh, top = WOOD) {
  b.with({ x, z, ry }, () => {
    part(b, box(w, 0.06, d, 0.025, 2), top, { y: 0.75 });
    part(b, box(0.05, 0.72, d - 0.08, 0.015, 1), WOOD_D, { x: -w / 2 + 0.06, y: 0.37 });
    part(b, box(0.05, 0.72, d - 0.08, 0.015, 1), WOOD_D, { x: w / 2 - 0.06, y: 0.37 });
    part(b, box(w - 0.14, 0.4, 0.03, 0.01, 1), WOOD_D, { y: 0.5, z: -d / 2 + 0.06 });
    part(b, box(0.42, 0.55, d - 0.12, 0.02, 1), WOOD, { x: w / 2 - 0.3, y: 0.42 });
    for (const y of [0.3, 0.5]) part(b, box(0.38, 0.015, 0.02, 0, 1), WOOD_D, { x: w / 2 - 0.3, y, z: d / 2 - 0.05 });
  });
  pushFp(sh, x, z, w + 0.2, d + 0.2, typeof ry === 'number' ? ry : 0);
}

function chair(b, x, z, ry = 0, color = CHAIR, sh) {
  b.with({ x, z, ry }, () => {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5;
      part(b, box(0.26, 0.03, 0.04, 0.01, 1), METAL_D, { x: Math.cos(a) * 0.12, y: 0.05, z: Math.sin(a) * 0.12, ry: -a });
      part(b, sph(0.03, 6, 5), DARK, { x: Math.cos(a) * 0.24, y: 0.03, z: Math.sin(a) * 0.24 });
    }
    part(b, cyl(0.03, 0.035, 0.36, 8), METAL, { y: 0.24 });
    part(b, box(0.46, 0.08, 0.44, 0.035, 2), CHAIR_SEAT, { y: 0.46 });
    part(b, box(0.44, 0.48, 0.07, 0.035, 2), color, { y: 0.76, z: 0.2, rx: -0.12 });
    for (const sx of [-1, 1]) part(b, box(0.05, 0.04, 0.3, 0.01, 1), DARK, { x: sx * 0.24, y: 0.62, z: 0.02 });
  });
  pushFp(sh, x, z, 0.55, 0.55, typeof ry === 'number' ? ry : 0);
}

function monitor(b, x, z, ry = 0, w = 0.62) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.22, 0.02, 0.16, 0.008, 1), DARK, { y: 0.79 });
    part(b, box(0.05, 0.24, 0.04, 0.01, 1), DARK, { y: 0.9, z: -0.03 });
    part(b, box(w, w * 0.6, 0.04, 0.012, 1), DARK, { y: 1.12, z: -0.05 });
    b.add(box(w - 0.05, w * 0.6 - 0.05, 0.01, 0, 1), SCREEN, { y: 1.12, z: -0.025, glow: 1 });
  });
}

function keyboard(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.42, 0.02, 0.14, 0.008, 1), 0xd8dbe0, { y: 0.79 });
    part(b, box(0.07, 0.02, 0.1, 0.02, 1), 0xd8dbe0, { x: 0.3, y: 0.79 });
  });
}

function laptop(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.36, 0.02, 0.25, 0.01, 1), 0xb9c0c8, { y: 0.79 });
    part(b, box(0.36, 0.24, 0.015, 0.01, 1), 0xb9c0c8, { y: 0.9, z: -0.12, rx: -0.25 });
    b.add(box(0.32, 0.2, 0.004, 0, 1), SCREEN, { y: 0.9, z: -0.11, rx: -0.25, glow: 1 });
  });
}

function deskLamp(b, x, z) {
  part(b, cyl(0.07, 0.08, 0.02, 12), DARK, { x, y: 0.79, z });
  part(b, cyl(0.012, 0.012, 0.32, 6), DARK, { x, y: 0.95, z, rz: 0.25 });
  part(b, cone(0.07, 0.1, 10), DARK, { x: x - 0.06, y: 1.1, z, rz: 2.4 });
  b.add(sph(0.03, 8, 6), 0xffe6a8, { x: x - 0.09, y: 1.07, z, glow: 2 });
}

function floorLamp(b, x, z, sh) {
  part(b, cyl(0.14, 0.16, 0.03, 14), DARK, { x, y: 0.02, z });
  part(b, cyl(0.015, 0.015, 1.5, 6), DARK, { x, y: 0.78, z });
  part(b, cyl(0.16, 0.22, 0.26, 16), 0xf3e5c8, { x, y: 1.55, z });
  b.add(sph(0.06, 8, 6), 0xffe6a8, { x, y: 1.48, z, glow: 2 });
  pushFp(sh, x, z, 0.35, 0.35, typeof ry === 'number' ? ry : 0);
}

function pendant(b, x, z, h = 2.25) {
  part(b, cyl(0.008, 0.008, 0.5, 4), DARK, { x, y: h + 0.25, z });
  part(b, cone(0.2, 0.18, 16), 0x2f3640, { x, y: h, z, rx: Math.PI });
  b.add(sph(0.06, 8, 6), 0xffe6a8, { x, y: h - 0.08, z, glow: 2 });
}

function bookcase(b, x, z, ry = 0, w = 1.1, h = 1.7, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(w, h, 0.04, 0.01, 1), WOOD_D, { y: h / 2, z: -0.15 });
    for (const sx of [-1, 1]) part(b, box(0.05, h, 0.34, 0.015, 1), WOOD, { x: sx * (w / 2 - 0.025), y: h / 2 });
    part(b, box(w, 0.05, 0.36, 0.015, 1), WOOD, { y: h - 0.025 });
    const rows = Math.round(h / 0.38);
    for (let r = 0; r <= rows; r++) part(b, box(w - 0.06, 0.03, 0.3, 0, 1), WOOD, { y: 0.05 + r * (h - 0.1) / rows, z: 0.02 });
    let n = 0;
    for (let r = 0; r < rows; r++) {
      let px = -w / 2 + 0.08;
      while (px < w / 2 - 0.14) {
        const bw = 0.05 + ((n * 37) % 5) * 0.012, bh = 0.18 + ((n * 13) % 4) * 0.025;
        if ((n * 7) % 9 !== 0) part(b, box(bw, bh, 0.2, 0.004, 1), BOOKS[n % BOOKS.length], { x: px + bw / 2, y: 0.07 + r * (h - 0.1) / rows + bh / 2, z: 0.04, rz: (n % 11 === 0) ? 0.18 : 0 });
        px += bw + 0.012; n++;
      }
    }
  });
  pushFp(sh, x, z, w + 0.1, 0.5, typeof ry === 'number' ? ry : 0);
}

function cabinet(b, x, z, ry = 0, w = 0.9, h = 0.9, sh, col = WHITE) {
  b.with({ x, z, ry }, () => {
    part(b, box(w, h, 0.45, 0.025, 2), col, { y: h / 2 });
    part(b, box(0.012, h - 0.12, 0.01, 0, 1), 0xc9ccd2, { y: h / 2, z: 0.23 });
    for (const sx of [-1, 1]) part(b, box(0.03, 0.12, 0.02, 0.005, 1), METAL_D, { x: sx * 0.06, y: h * 0.6, z: 0.235 });
  });
  pushFp(sh, x, z, w + 0.1, 0.55, typeof ry === 'number' ? ry : 0);
}

function frame(b, x, y, z, ry, w = 0.6, h = 0.45, art = 0x9fc3e0) {
  b.with({ x, y, z, ry }, () => {
    part(b, box(w, h, 0.03, 0.006, 1), WOOD_D);
    b.add(box(w - 0.08, h - 0.08, 0.01, 0, 1), WHITE, { z: 0.015 });
    b.add(box(w - 0.16, h - 0.16, 0.01, 0, 1), art, { z: 0.02 });
  });
}

function clock(b, x, y, z, ry) {
  b.with({ x, y, z, ry }, () => {
    b.add(cyl(0.16, 0.16, 0.03, 20), WHITE, { rx: Math.PI / 2 });
    b.add(box(0.015, 0.1, 0.01, 0, 1), DARK, { y: 0.04, z: 0.02 });
    b.add(box(0.07, 0.015, 0.01, 0, 1), DARK, { x: 0.03, z: 0.02 });
  });
}

function serverRack(b, x, z, ry = 0, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.66, 1.95, 0.6, 0.02, 1), 0x262c35, { y: 0.98 });
    part(b, box(0.58, 1.8, 0.02, 0, 1), 0x1a1f26, { y: 0.98, z: 0.3 });
    for (let i = 0; i < 12; i++) {
      part(b, box(0.54, 0.1, 0.02, 0.005, 1), 0x3a4452, { y: 0.2 + i * 0.14, z: 0.31 });
      b.add(box(0.03, 0.03, 0.01, 0, 1), i % 3 ? 0x5ad08a : 0x4aa8ff, { x: 0.2, y: 0.2 + i * 0.14, z: 0.325, glow: 1 });
      b.add(box(0.03, 0.03, 0.01, 0, 1), 0x4aa8ff, { x: 0.14, y: 0.2 + i * 0.14, z: 0.325, glow: i % 2 });
    }
  });
  pushFp(sh, x, z, 0.8, 0.75, typeof ry === 'number' ? ry : 0);
}

function labBench(b, x, z, ry, w, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(w, 0.06, 0.78, 0.02, 1), LAB_TOP, { y: 0.88 });
    part(b, box(w - 0.06, 0.8, 0.7, 0.02, 1), LAB, { y: 0.42 });
    for (let i = 0; i < Math.floor(w / 0.6); i++) {
      const px = -w / 2 + 0.3 + i * 0.6;
      part(b, box(0.54, 0.7, 0.01, 0, 1), 0xe0e3e7, { x: px, y: 0.42, z: 0.36 });
      part(b, box(0.12, 0.02, 0.02, 0, 1), METAL_D, { x: px, y: 0.7, z: 0.37 });
    }
    // 上方層架
    part(b, box(w, 0.04, 0.32, 0.01, 1), LAB_TOP, { y: 1.62, z: -0.22 });
    for (const sx of [-1, 1]) part(b, box(0.04, 0.74, 0.04, 0.01, 1), METAL, { x: sx * (w / 2 - 0.05), y: 1.26, z: -0.33 });
  });
  pushFp(sh, x, z, w + 0.2, 0.95, typeof ry === 'number' ? ry : 0);
}

function scope(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.42, 0.26, 0.32, 0.02, 1), 0xcfd5dc, { y: 1.04 });
    b.add(box(0.2, 0.14, 0.01, 0, 1), 0x7fe0b8, { x: -0.07, y: 1.06, z: 0.165, glow: 1 });
    for (let i = 0; i < 3; i++) part(b, cyl(0.022, 0.022, 0.02, 8), DARK, { x: 0.09 + (i % 2) * 0.07, y: 1.0 + i * 0.05, z: 0.17, rx: Math.PI / 2 });
  });
}

function microscope(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.2, 0.04, 0.24, 0.01, 1), WHITE, { y: 0.93 });
    part(b, box(0.05, 0.3, 0.06, 0.01, 1), WHITE, { y: 1.08, z: -0.08 });
    part(b, cyl(0.03, 0.035, 0.18, 8), DARK, { y: 1.18, z: -0.01, rx: 0.5 });
    part(b, box(0.12, 0.02, 0.12, 0, 1), DARK, { y: 1.0 });
  });
}

function robotArm(b, x, z, ry = 0, sh, k = 1.4) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.62 * k, 0.5, 0.62 * k, 0.04, 2), 0xe7eaee, { y: 0.25 });
    part(b, box(0.66 * k, 0.04, 0.66 * k, 0.01, 1), 0xf0c84a, { y: 0.52 });
    part(b, cyl(0.17 * k, 0.21 * k, 0.12 * k, 18), ROBOT_J, { y: 0.54 + 0.06 * k });
    part(b, cyl(0.11 * k, 0.13 * k, 0.32 * k, 16), ROBOT, { y: 0.54 + 0.28 * k });
    part(b, sph(0.11 * k, 12, 10), ROBOT_J, { y: 0.54 + 0.46 * k });
    part(b, box(0.13 * k, 0.6 * k, 0.13 * k, 0.05, 2), ROBOT, { x: 0.12 * k, y: 0.54 + 0.7 * k, rz: -0.45 });
    part(b, sph(0.095 * k, 12, 10), ORANGE, { x: 0.25 * k, y: 0.54 + 0.96 * k });
    part(b, box(0.1 * k, 0.48 * k, 0.1 * k, 0.04, 2), ROBOT, { x: 0.43 * k, y: 0.54 + 0.9 * k, rz: -1.75 });
    part(b, cyl(0.055 * k, 0.055 * k, 0.1 * k, 10), ROBOT_J, { x: 0.66 * k, y: 0.54 + 0.82 * k, rz: Math.PI / 2 });
    for (const sz of [-1, 1]) part(b, box(0.03 * k, 0.12 * k, 0.03 * k, 0.005, 1), DARK, { x: 0.72 * k, y: 0.54 + 0.74 * k, z: sz * 0.04 * k });
    part(b, box(0.16, 0.1, 0.16, 0.02, 1), 0x4a90d0, { x: 0.72 * k, y: 0.56, z: 0 });
  });
  pushFp(sh, x, z, 0.95 * k, 0.95 * k, typeof ry === 'number' ? ry : 0);
}

function processTool(b, x, z, ry = 0, w = 1.3, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(w, 1.25, 0.95, 0.06, 2), 0xd7dce2, { y: 0.63 });
    part(b, box(w - 0.1, 0.12, 0.9, 0.03, 1), 0xb8c0ca, { y: 1.31 });
    b.add(box(w * 0.45, 0.36, 0.02, 0, 1), 0x9ad0f0, { x: -w * 0.18, y: 0.86, z: 0.48, glow: 1 });
    part(b, box(w * 0.5, 0.5, 0.02, 0.01, 1), 0xc5ccd4, { x: w * 0.2, y: 0.5, z: 0.48 });
    part(b, cyl(0.17, 0.17, 0.42, 18), 0xbfc6cf, { x: w * 0.25, y: 1.58, z: -0.1 });
    part(b, cyl(0.1, 0.1, 0.12, 12), ORANGE, { x: w * 0.25, y: 1.85, z: -0.1 });
    b.add(sph(0.035, 8, 6), 0x5ad08a, { x: -w * 0.42, y: 1.18, z: 0.48, glow: 1 });
    b.add(sph(0.035, 8, 6), 0xf0a24a, { x: -w * 0.34, y: 1.18, z: 0.48, glow: 1 });
  });
  pushFp(sh, x, z, w + 0.2, 1.15, typeof ry === 'number' ? ry : 0);
}

function chamber(b, x, z, ry = 0, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.9, 0.7, 0.8, 0.04, 2), 0xc8cfd7, { y: 0.35 });
    part(b, cyl(0.36, 0.36, 0.6, 22), 0xe1e5ea, { y: 1.0 });
    b.add(cyl(0.22, 0.22, 0.02, 18), 0x9ad0f0, { y: 1.0, z: 0.36, rx: Math.PI / 2, glow: 1 });
    part(b, cyl(0.38, 0.38, 0.06, 22), METAL_D, { y: 1.32 });
    for (const sx of [-1, 1]) part(b, cyl(0.04, 0.04, 0.9, 8), METAL, { x: sx * 0.42, y: 0.75, z: -0.3 });
  });
  pushFp(sh, x, z, 1.0, 1.0, typeof ry === 'number' ? ry : 0);
}

function workbench(b, x, z, ry, w, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(w, 0.07, 0.75, 0.02, 1), OAK, { y: 0.86 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(b, box(0.06, 0.84, 0.06, 0.01, 1), METAL_D, { x: sx * (w / 2 - 0.08), y: 0.42, z: sz * 0.3 });
    part(b, box(w - 0.1, 0.04, 0.6, 0.01, 1), METAL_D, { y: 0.22 });
    part(b, box(w, 0.9, 0.03, 0.01, 1), 0xcfd6de, { y: 1.35, z: -0.36 });
    for (let i = 0; i < 6; i++) part(b, box(0.03, 0.18, 0.03, 0.005, 1), [DARK, ORANGE, METAL_D][i % 3], { x: -w / 2 + 0.25 + i * 0.18, y: 1.4, z: -0.33 });
    part(b, box(0.34, 0.16, 0.24, 0.02, 1), 0x4a6a8a, { x: -w / 4, y: 0.98 });
    part(b, box(0.24, 0.1, 0.18, 0.02, 1), 0xb94a3a, { x: w / 4, y: 0.95 });
    part(b, cyl(0.06, 0.06, 0.14, 10), METAL, { x: w / 4 + 0.3, y: 0.97 });
  });
  pushFp(sh, x, z, w + 0.2, 0.95, typeof ry === 'number' ? ry : 0);
}

function sofa(b, x, z, ry = 0, w = 2.0, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(w, 0.36, 0.86, 0.1, 3), SOFA, { y: 0.26 });
    for (const sx of [-1, 1]) part(b, box(0.4 * (w / 2) / 1.0 > 0.5 ? w / 2 - 0.2 : 0.8, 0.14, 0.62, 0.07, 3), SOFA_L, { x: sx * (w / 4 - 0.04), y: 0.5, z: 0.08 });
    part(b, box(w, 0.5, 0.2, 0.09, 3), SOFA, { y: 0.66, z: -0.34 });
    for (const sx of [-1, 1]) part(b, box(0.2, 0.5, 0.86, 0.08, 3), SOFA, { x: sx * (w / 2 - 0.1), y: 0.42 });
    part(b, box(0.42, 0.34, 0.12, 0.06, 2), 0xf0c96a, { x: -w / 2 + 0.45, y: 0.7, z: -0.18, rz: 0.2 });
  });
  pushFp(sh, x, z, w + 0.3, 1.1, typeof ry === 'number' ? ry : 0);
}

function armchair(b, x, z, ry = 0, sh) {
  b.with({ x, z, ry }, () => {
    part(b, box(0.86, 0.34, 0.8, 0.1, 3), 0xd9c7ae, { y: 0.24 });
    part(b, box(0.86, 0.5, 0.18, 0.09, 3), 0xd9c7ae, { y: 0.6, z: -0.31 });
    for (const sx of [-1, 1]) part(b, box(0.16, 0.42, 0.8, 0.07, 3), 0xd9c7ae, { x: sx * 0.35, y: 0.42 });
    part(b, box(0.6, 0.12, 0.6, 0.06, 2), 0xe8dac6, { y: 0.46, z: 0.04 });
  });
  pushFp(sh, x, z, 1.0, 1.0, typeof ry === 'number' ? ry : 0);
}

function roundTable(b, x, z, r = 0.42, h = 0.5, sh) {
  part(b, cyl(r, r, 0.05, 22), OAK, { x, y: h, z });
  part(b, cyl(0.05, 0.06, h - 0.04, 10), WOOD_D, { x, y: h / 2, z });
  part(b, cyl(r * 0.55, r * 0.6, 0.03, 18), WOOD_D, { x, y: 0.02, z });
  pushFp(sh, x, z, r * 2 + 0.2, r * 2 + 0.2, typeof ry === 'number' ? ry : 0);
}

function mug(b, x, z, h = 0.8, c = WHITE) { part(b, cyl(0.04, 0.035, 0.08, 10), c, { x, y: h + 0.04, z }); }
function papers(b, x, z, h = 0.79, ry = 0) { b.add(box(0.22, 0.012, 0.3, 0, 1), WHITE, { x, y: h, z, ry }); }

export function furnishRoom(key, sh = []) {
  const b = new B();
  if (key === 'k000') {
    // 組長室 6.4×5.4：主管桌＋大螢幕＋書櫃＋會客角
    rug(b, key, 0.4, -0.5, 3.2, 2.4);
    b.add(box(2.5, 1.35, 0.06, 0.02, 1), DARK, { x: 0.4, y: 1.7, z: -2.58 });
    b.add(box(2.38, 1.23, 0.02, 0, 1), 0x6fb4e8, { x: 0.4, y: 1.7, z: -2.54, glow: 1 });
    b.add(box(1.0, 0.1, 0.01, 0, 1), WHITE, { x: 0.0, y: 1.95, z: -2.53, glow: 1 });
    b.add(box(0.7, 0.4, 0.01, 0, 1), 0xa6d8f8, { x: 1.0, y: 1.55, z: -2.53, glow: 1 });
    cabinet(b, 0.4, -2.4, 0, 2.0, 0.6, sh, WOOD);
    desk(b, 0.4, -0.8, 0, 2.0, 0.85, sh, WOOD_D);
    monitor(b, 0.1, -1.0, 0, 0.7);
    keyboard(b, 0.1, -0.65);
    laptop(b, 1.0, -0.75, -0.3);
    deskLamp(b, -0.4, -1.05);
    papers(b, -0.3, -0.6, 0.79, 0.2);
    mug(b, 0.75, -0.55);
    chair(b, 0.4, -0.05, 0, 0x2c3140, sh);
    bookcase(b, -3.0, -1.2, Math.PI / 2, 1.3, 2.0, sh);
    bookcase(b, -3.0, 0.3, Math.PI / 2, 1.3, 2.0, sh);
    armchair(b, 1.9, 1.5, -Math.PI * 0.75, sh);
    roundTable(b, 2.6, 0.6, 0.32, 0.46, sh);
    plant(b, -2.75, -2.3, 1.15, sh);
    plant(b, 2.85, -2.25, 1.1, sh);
    plant(b, -2.7, 2.2, 0.9, sh);
    floorLamp(b, 2.85, 2.25, sh);
    frame(b, -1.9, 1.75, -2.6, 0, 0.7, 0.5, 0xe8c27a);
    frame(b, 2.4, 1.75, -2.6, 0, 0.55, 0.7, 0x9fc3e0);
    clock(b, -2.6, 2.0, 1.5, Math.PI / 2);
  } else if (key === 'meeting') {
    // 會議室 5.6×5.4：長桌、八張椅、白板、牆面螢幕
    rug(b, key, 0.2, -0.1, 4.0, 2.8);
    b.with({ x: 0.2, z: -0.1 }, () => {
      part(b, box(3.2, 0.08, 1.25, 0.04, 2), WOOD_L, { y: 0.76 });
      for (const sx of [-1, 1]) part(b, box(0.1, 0.7, 0.9, 0.02, 1), WOOD_D, { x: sx * 1.3, y: 0.36 });
    });
    sh.push([0.2, -0.1, 3.4, 1.45]);
    for (const cx of [-0.9, 0.2, 1.3]) {
      chair(b, cx, -1.05, Math.PI, CHAIR, sh);
      chair(b, cx, 0.85, 0, CHAIR, sh);
    }
    chair(b, -1.75, -0.1, -Math.PI / 2, CHAIR, sh);
    chair(b, 2.15, -0.1, Math.PI / 2, CHAIR, sh);
    for (const cx of [-0.9, 0.2, 1.3]) { papers(b, cx, -0.45, 0.81); papers(b, cx + 0.1, 0.25, 0.81, 0.3); }
    laptop(b, 0.2, 0.2, Math.PI);
    mug(b, -0.5, -0.3, 0.8); mug(b, 0.9, 0.1, 0.8, 0xc8735f);
    b.add(box(2.6, 1.15, 0.05, 0.01, 1), 0xc9ced6, { x: 0.3, y: 1.55, z: -2.6 });
    b.add(box(2.48, 1.03, 0.02, 0, 1), WHITE, { x: 0.3, y: 1.55, z: -2.57 });
    for (let i = 0; i < 4; i++) b.add(box(0.5 + (i % 2) * 0.4, 0.035, 0.01, 0, 1), [0x3a6ad0, 0xd05a4a, 0x3aa070, 0x3a6ad0][i], { x: -0.3 + (i % 2) * 0.3, y: 1.85 - i * 0.18, z: -2.555 });
    b.add(box(0.9, 0.5, 0.01, 0, 1), 0xffe9a8, { x: 1.0, y: 1.45, z: -2.555 });
    part(b, box(2.4, 0.04, 0.08, 0.01, 1), 0xb7bdc6, { x: 0.3, y: 0.96, z: -2.55 });
    b.add(box(0.06, 1.1, 1.8, 0.02, 1), DARK, { x: -2.62, y: 1.55, z: -1.3 });
    b.add(box(0.02, 0.98, 1.68, 0, 1), 0x6fb4e8, { x: -2.58, y: 1.55, z: -1.3, glow: 1 });
    pendant(b, -0.5, -0.1); pendant(b, 0.9, -0.1);
    plant(b, 2.35, -2.25, 1.1, sh);
    plant(b, 2.35, 2.25, 0.95, sh);
    cabinet(b, -1.6, 2.35, Math.PI, 1.4, 0.8, sh, WOOD);
    clock(b, 2.2, 2.0, -2.6, 0);
  } else if (key === 'k100') {
    // K100 系統 6.8×7.4：實驗桌、儀器、機械手臂、電腦桌
    rug(b, key, 1.4, 2.2, 2.6, 2.0);
    labBench(b, -0.5, -3.25, 0, 4.6, sh);
    scope(b, -2.2, -3.3); scope(b, -1.6, -3.3); microscope(b, -0.8, -3.3); scope(b, 0.1, -3.35); microscope(b, 0.9, -3.3);
    for (let i = 0; i < 5; i++) part(b, box(0.26, 0.2, 0.22, 0.02, 1), [0xcfd5dc, 0x8fb8d8, 0xe0c890][i % 3], { x: -2.4 + i * 0.95, y: 1.75, z: -3.45 });
    labBench(b, -3.0, 0.0, Math.PI / 2, 3.4, sh);
    scope(b, -3.05, -1.0, Math.PI / 2); microscope(b, -3.05, -0.1, Math.PI / 2); scope(b, -3.05, 0.9, Math.PI / 2);
    robotArm(b, -0.1, -0.9, 0.4, sh);
    robotArm(b, 1.5, -0.3, -0.6, sh);
    desk(b, 1.4, 1.75, 0, 1.6, 0.75, sh);
    monitor(b, 1.15, 1.6, 0); monitor(b, 1.75, 1.62, -0.2, 0.5); keyboard(b, 1.25, 1.95);
    mug(b, 0.8, 1.9);
    chair(b, 1.4, 2.5, 0, CHAIR, sh);
    cabinet(b, 2.6, -3.3, 0, 1.0, 1.8, sh);
    cabinet(b, 1.55, -3.3, 0, 0.8, 1.1, sh, 0xdfe5ea);
    plant(b, 2.9, -1.8, 1.05, sh);
    plant(b, -2.9, 3.2, 0.95, sh);
    plant(b, 2.9, 3.25, 0.85, sh);
    floorLamp(b, -2.2, 2.6, sh);
    frame(b, -3.35, 1.95, 2.3, Math.PI / 2, 0.6, 0.45, 0x8fc4a0);
    clock(b, 1.9, 2.05, -3.65, 0);
  } else if (key === 'k200') {
    // K200 AI 5.8×5.2：多螢幕工作站＋伺服器機櫃
    rug(b, key, 0.6, -0.6, 3.0, 2.2);
    serverRack(b, -2.45, -2.15, 0, sh);
    serverRack(b, -1.75, -2.15, 0, sh);
    desk(b, 0.8, -1.95, 0, 2.6, 0.85, sh);
    monitor(b, 0.1, -2.1, 0.25, 0.62); monitor(b, 0.8, -2.15, 0, 0.66); monitor(b, 1.5, -2.1, -0.25, 0.62);
    keyboard(b, 0.8, -1.75); laptop(b, 1.7, -1.75, -0.3);
    deskLamp(b, -0.25, -2.0);
    mug(b, 0.3, -1.7);
    chair(b, 0.8, -1.2, 0, 0x2c3140, sh);
    desk(b, 2.3, 0.9, -Math.PI / 2, 1.5, 0.7, sh);
    monitor(b, 2.4, 0.9, -Math.PI / 2, 0.56); keyboard(b, 2.15, 0.9, -Math.PI / 2);
    chair(b, 1.65, 0.9, -Math.PI / 2, CHAIR, sh);
    cabinet(b, -2.5, 1.9, Math.PI / 2, 0.9, 0.8, sh);
    part(b, box(0.5, 0.3, 0.4, 0.02, 1), 0x3a4452, { x: -2.5, y: 0.95, z: 1.9 });
    b.add(box(0.06, 0.04, 0.01, 0, 1), 0x5ad08a, { x: -2.3, y: 1.0, z: 2.11, glow: 1 });
    plant(b, -2.5, 0.9, 1.0, sh);
    plant(b, 2.5, -2.1, 1.05, sh);
    plant(b, 2.5, 2.1, 0.85, sh);
    frame(b, 2.0, 1.85, -2.5, 0, 0.6, 0.4, 0x9ab0e0);
  } else if (key === 'k300') {
    // K300 製程 5.8×5.4：製程機台、腔體、工作台
    rug(b, key, 0.4, 0.8, 2.6, 1.6);
    processTool(b, -1.4, -2.0, 0, 1.6, sh);
    chamber(b, 0.65, -2.05, 0, sh);
    processTool(b, -2.3, 0.4, Math.PI / 2, 1.3, sh);
    cabinet(b, 1.9, -2.3, 0, 0.9, 1.6, sh, 0xdfe5ea);
    for (let i = 0; i < 4; i++) part(b, cyl(0.12, 0.12, 0.5, 14), [0x9ab8d8, 0xd8c08a, 0x9ab8d8, 0xb8c0ca][i], { x: 2.55, y: 0.25, z: -1.2 + i * 0.32 });
    workbench(b, 0.9, 1.9, Math.PI, 2.4, sh);
    chair(b, 0.9, 1.15, Math.PI, CHAIR, sh);
    laptop(b, 0.4, 1.85, Math.PI);
    b.add(box(0.5, 0.5, 0.04, 0.02, 1), 0xf0c84a, { x: -2.6, y: 1.9, z: -2.0, ry: Math.PI / 2 });
    plant(b, 2.5, 2.25, 1.0, sh);
    plant(b, -2.55, 2.25, 0.9, sh);
    floorLamp(b, 2.5, 0.6, sh);
    clock(b, 0.0, 2.1, -2.6, 0);
  } else if (key === 'lounge') {
    // 娛樂室 7.2×5.4：沙發區＋乒乓桌＋書櫃、冰箱
    rug(b, key, -1.9, 0.4, 2.6, 3.0);
    sofa(b, -3.05, 0.4, Math.PI / 2, 2.2, sh);
    armchair(b, -1.0, 1.75, Math.PI * 0.85, sh);
    roundTable(b, -1.8, 0.4, 0.45, 0.42, sh);
    mug(b, -1.9, 0.3, 0.44); mug(b, -1.65, 0.5, 0.44, 0xc8735f);
    b.with({ x: 1.6, z: 0.5 }, () => {
      part(b, box(2.2, 0.08, 1.25, 0.02, 1), PING, { y: 0.76 });
      b.add(box(2.18, 0.084, 0.02, 0, 1), WHITE, { y: 0.762 });
      b.add(box(0.02, 0.084, 1.23, 0, 1), WHITE, { y: 0.762 });
      part(b, box(0.03, 0.16, 1.35, 0.005, 1), 0xeef0f2, { y: 0.88 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(b, box(0.06, 0.72, 0.06, 0.01, 1), DARK, { x: sx * 0.95, y: 0.36, z: sz * 0.5 });
      part(b, cyl(0.08, 0.08, 0.015, 12), 0xc8403a, { x: -0.6, y: 0.81, z: 0.2 });
      part(b, cyl(0.08, 0.08, 0.015, 12), 0xc8403a, { x: 0.7, y: 0.81, z: -0.3 });
      b.add(sph(0.025, 8, 6), 0xffffff, { x: 0.2, y: 0.84, z: 0.1 });
    });
    sh.push([1.6, 0.5, 2.4, 1.45]);
    bookcase(b, -2.1, -2.45, 0, 1.3, 1.6, sh);
    cabinet(b, 3.15, -2.3, 0, 0.7, 1.75, sh, 0xe9edf1);
    b.add(box(0.12, 0.02, 0.01, 0, 1), 0x7fc0ee, { x: 3.15, y: 1.5, z: -2.07, glow: 1 });
    roundTable(b, 2.9, 2.0, 0.32, 0.72, sh);
    chair(b, 2.3, 2.1, -Math.PI / 2, 0xd9c7ae, sh);
    plant(b, -3.15, -2.25, 1.1, sh);
    plant(b, 3.2, 0.6, 1.0, sh);
    plant(b, -3.15, 2.3, 0.9, sh);
    floorLamp(b, -0.9, -2.3, sh);
    frame(b, 1.0, 1.8, -2.6, 0, 0.9, 0.55, 0xe8a87a);
    frame(b, -3.5, 1.8, -1.0, Math.PI / 2, 0.5, 0.5, 0x9fc3e0);
  }
  return b.build();
}

export function furnishFlags() {
  return {
    k000: ['desk', 'bigScreen', 'bookcase', 'plants', 'lamp', 'rug', 'wallDecor'],
    meeting: ['longTable', 'chairs', 'whiteboard', 'screen', 'plants', 'lamp', 'rug', 'door'],
    k100: ['labBench', 'instruments', 'robotArm', 'desk', 'plants', 'lamp', 'rug'],
    k200: ['multiScreenDesk', 'rack', 'plants', 'lamp', 'rug'],
    k300: ['processTool', 'chamber', 'workbench', 'plants', 'lamp', 'rug'],
    lounge: ['sofa', 'pingPong', 'roundTable', 'bookcase', 'plants', 'lamp', 'rug'],
  };
}
