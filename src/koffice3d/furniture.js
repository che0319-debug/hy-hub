import { B, box, cyl, sph, cone } from '../life-island/geo.js';

const WOOD = 0xb08968, WOOD_D = 0x8a5a3a, WOOD_L = 0xd4b896;
const METAL = 0x8a93a0, DARK = 0x3a4250, SCREEN = 0x5aa0d8, WHITE = 0xf4f1ea;
const PURPLE = 0x7d8ab8, PING = 0x3aa0d8, PLANT = 0x5fbf72, POT = 0xc9895a;

export function plant(b, x, z, s = 1) {
  b.add(cyl(0.12 * s, 0.1 * s, 0.16 * s, 8), POT, { x, y: 0.1 * s, z });
  b.add(sph(0.22 * s, 10, 8), PLANT, { x, y: 0.38 * s, z, g: [0.85, 1.08] });
  b.add(sph(0.14 * s, 8, 6), 0x79d08a, { x: x + 0.12 * s, y: 0.34 * s, z, g: [0.85, 1.1] });
}

function desk(b, x, z, ry = 0, w = 1.5, d = 0.7) {
  b.with({ x, z, ry }, () => {
    b.add(box(w, 0.06, d, 0.02, 1), WOOD, { y: 0.74 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.add(box(0.07, 0.7, 0.07, 0.01, 1), WOOD_D, { x: sx * (w / 2 - 0.08), y: 0.35, z: sz * (d / 2 - 0.08) });
    }
  });
}

function chair(b, x, z, ry = 0, color = 0x3d3f45) {
  b.with({ x, z, ry }, () => {
    b.add(cyl(0.06, 0.08, 0.42, 8), METAL, { y: 0.21 });
    b.add(box(0.42, 0.06, 0.42, 0.03, 1), color, { y: 0.44 });
    b.add(box(0.42, 0.38, 0.07, 0.03, 1), color, { y: 0.66, z: -0.18 });
  });
}

function monitor(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    b.add(box(0.08, 0.28, 0.06, 0.01, 1), DARK, { y: 0.9, z: -0.12 });
    b.add(box(0.62, 0.38, 0.04, 0.01, 1), DARK, { y: 1.08, z: -0.14 });
    b.add(box(0.56, 0.32, 0.02, 0, 1), SCREEN, { y: 1.08, z: -0.12, glow: 0.6 });
  });
}

function bookcase(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    b.add(box(1.1, 1.35, 0.32, 0.02, 1), WOOD, { y: 0.68 });
    for (const y of [0.25, 0.55, 0.85, 1.15]) b.add(box(1.02, 0.03, 0.28, 0, 1), WOOD_D, { y });
    for (let i = 0; i < 8; i++) {
      const col = [0x7a8cb0, 0xc07060, 0xe8d5a3, 0x6a9e78][i % 4];
      b.add(box(0.08, 0.22, 0.18, 0.01, 1), col, { x: -0.4 + (i % 4) * 0.26, y: 0.4 + Math.floor(i / 4) * 0.55, z: 0.02 });
    }
  });
}

function serverRack(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    b.add(box(0.62, 1.5, 0.42, 0.02, 1), 0x2a3038, { y: 0.75 });
    for (let i = 0; i < 6; i++) {
      b.add(box(0.52, 0.14, 0.04, 0, 1), i % 2 ? 0x1e88c8 : 0x3a6a8a, { y: 0.28 + i * 0.22, z: 0.22, glow: i % 2 ? 1.2 : 0 });
    }
  });
}

function machine(b, x, z, ry = 0) {
  b.with({ x, z, ry }, () => {
    b.add(box(1.1, 0.7, 0.7, 0.03, 1), 0xc5c9ce, { y: 0.38 });
    b.add(box(0.5, 0.45, 0.45, 0.02, 1), 0xa8b0b8, { x: -0.15, y: 0.95 });
    b.add(cyl(0.06, 0.06, 0.35, 8), METAL, { x: 0.28, y: 0.9 });
    b.add(box(0.28, 0.16, 0.08, 0.01, 1), SCREEN, { x: 0.28, y: 0.72, z: 0.36, glow: 0.5 });
  });
}

export function furnishRoom(key) {
  const b = new B();
  if (key === 'k000') {
    desk(b, 0.2, 0.4, 0, 1.6, 0.72);
    chair(b, 0.2, 1.0, Math.PI);
    bookcase(b, -2.2, -1.8, 0);
    plant(b, 2.2, -1.8, 1.05);
    plant(b, -2.3, 1.7, 0.85);
    // 牆面螢幕（北牆內側，朝南給鏡頭看）
    b.add(box(1.6, 0.9, 0.06, 0.02, 1), DARK, { x: 0.2, y: 1.15, z: -2.35 });
    b.add(box(1.48, 0.78, 0.03, 0, 1), SCREEN, { x: 0.2, y: 1.15, z: -2.3, glow: 0.7 });
  } else if (key === 'meeting') {
    // v3：圓桌＋椅子、白板
    b.add(cyl(1.05, 1.05, 0.07, 24), WOOD_L, { y: 0.74 });
    b.add(cyl(0.12, 0.14, 0.7, 10), WOOD_D, { y: 0.35 });
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      chair(b, Math.cos(a) * 1.45, Math.sin(a) * 1.45, a + Math.PI, 0x3a3e48);
    }
    b.add(box(1.8, 0.95, 0.05, 0.01, 1), WHITE, { x: 0, y: 1.15, z: -2.35 });
    b.add(box(1.88, 1.05, 0.04, 0.01, 1), 0xd0d4da, { x: 0, y: 1.15, z: -2.38 });
    plant(b, 2.1, -1.9, 0.9);
  } else if (key === 'k100') {
    // v3：兩組電腦桌
    desk(b, -1.1, -1.6, 0, 1.5, 0.68);
    monitor(b, -1.1, -1.7);
    chair(b, -1.1, -0.95, Math.PI);
    desk(b, 1.0, 1.5, Math.PI, 1.5, 0.68);
    monitor(b, 1.0, 1.6, Math.PI);
    chair(b, 1.0, 0.85, 0);
    plant(b, -2.4, 2.8, 0.8);
    plant(b, 2.3, -2.8, 0.8);
  } else if (key === 'k200') {
    // v3：電腦桌、機櫃（不可漏這間）
    desk(b, -1.1, 0.3, 0.2, 1.55, 0.7);
    monitor(b, -1.15, 0.15, 0.2);
    chair(b, -0.9, 0.95, 0.2 + Math.PI);
    serverRack(b, 2.1, -1.6, 0.1);
    plant(b, 2.2, 1.8, 0.85);
  } else if (key === 'k300') {
    // v3 未寫家具細項；依 v2 底圖放製程機台與工作桌
    machine(b, -1.3, -0.8, 0.15);
    machine(b, 1.4, 0.6, -0.4);
    desk(b, 0.2, 1.8, 0, 1.3, 0.6);
    chair(b, 0.2, 2.3, Math.PI, 0x4a5060);
    plant(b, -2.2, 2.2, 0.8);
  } else if (key === 'lounge') {
    // v3：沙發、乒乓桌、小圓桌
    b.with({ x: -2.0, z: 0.3, ry: 0.2 }, () => {
      b.add(box(1.8, 0.38, 0.7, 0.06, 2), PURPLE, { y: 0.28 });
      b.add(box(1.7, 0.16, 0.4, 0.04, 1), 0x8b98c4, { y: 0.5, z: 0.05 });
      b.add(box(1.8, 0.42, 0.14, 0.04, 1), PURPLE, { y: 0.58, z: -0.28 });
    });
    b.with({ x: 1.4, z: 0.2 }, () => {
      b.add(box(1.55, 0.08, 0.85, 0.02, 1), PING, { y: 0.76 });
      b.add(box(0.04, 0.14, 0.85, 0, 1), WHITE, { y: 0.86 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(cyl(0.04, 0.04, 0.72, 6), METAL, { x: sx * 0.7, y: 0.36, z: sz * 0.36 });
      b.add(box(0.02, 0.16, 0.85, 0, 1), WHITE, { y: 0.92 });
    });
    b.add(cyl(0.42, 0.42, 0.06, 16), WOOD, { x: -0.3, z: 1.7, y: 0.5 });
    b.add(cyl(0.06, 0.07, 0.46, 8), WOOD_D, { x: -0.3, z: 1.7, y: 0.25 });
    plant(b, 2.8, -1.8, 0.95);
    bookcase(b, 2.8, 1.6, -0.1);
  }
  return b.build();
}

export function furnishFlags() {
  return {
    k000: ['desk', 'bookcase', 'plants'],
    meeting: ['roundTable', 'chairs', 'whiteboard', 'door'],
    k100: ['twoDesks'],
    k200: ['desk', 'rack'],
    k300: ['machines', 'desk'],
    lounge: ['sofa', 'pingPong', 'roundTable'],
  };
}
