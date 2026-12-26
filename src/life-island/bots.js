// 依 HY 2026-11-08 角色截圖：黑色 HY 四瓣星、Atlas 黑圓、Sam 橘六邊形、
// Wade 粉紅水滴、小因粉紅圓角塊、950157 藍圓、Nana 橘色雲朵。
// K 組四人（CW／Tiffany／Frank／Terry）的外型與顏色依 Grok Bot 側邊欄頭像（2026-12-04 更正）：
// 前三位是跟 950157 同一個藍的圓潤軟糖（輪廓各自不同），Terry 是藍色七角星，都有兩顆白眼睛。
// 同一天第三批再對齊三位黑色角色：Emma 偏三角形的圓角三角、劍心圓角五邊形、阿樂水滴（輪廓同樣量自側邊欄）。
// Atlas 的黑色圓球維持原樣，跟這三位分開。
// 角色本色與腳下工作狀態色分開；執行者造型維持不變。
import { Group, Mesh, TorusGeometry, SphereGeometry, MeshBasicMaterial, Shape, ExtrudeGeometry } from 'three';
import { B, sph, cyl, box } from './geo.js';

export const BOT_COLORS = { atlas: 0x000000, emma: 0x000000, jianxin: 0x000000, ale: 0x000000, xiaoyin: 0xf63898, sam: 0xf39825, p950157: 0x2d85f7, hy: 0x000000, nana: 0xf39825, cw: 0x2d85f7, tiffany: 0x2d85f7, frank: 0x2d85f7, terry: 0x2d85f7, claude: 0xff8a1f, gpt: 0x9bd62c, grokbuild: 0xeceff3, vita: 0x3cb8a8, buffett: 0x2c4a6e };
export const WADE_LOOK = { body: 0xf63898, eye: 0xffffff };
// HY 隊長徽章上的小圓點。顏色取自 Grok Bot 側邊欄 HY 頭像右下角的橘色星徽章（量得 245,147,18）。
export const LEADER_BADGE_COLOR = 0xf59312;
export const STATUS_COLORS = { wait: 0x8d99ab, ai: 0x2f6bff, you: 0xf2a93a, done: 0x2fb36f, bad: 0xe5484d };

// 截圖的兩眼朝同一方向傾斜，右眼略高；不影響執行者的眼睛。
function portraitEyes(b, z, y = 0.285, dx = 0.065) {
  for (const side of [-1, 1]) b.add(sph(0.027, 12, 10), 0xffffff,
    { x: side * dx, y: y + side * 0.018, z, s: [0.72, 1.65, 0.5], rz: 0.42 });
}

// 平滑輪廓加厚及圓邊，讓正面符合截圖、旋轉時仍保有 3D 體積。
function silhouette(kind) {
  const s = K_SHAPES[kind] ? K_SHAPES[kind]() : new Shape();
  if (K_SHAPES[kind]) {
    // K 組：輪廓來自側邊欄截圖（polarShape）
  } else if (kind === 'hy') {
    s.moveTo(-0.105, 0.10);
    s.bezierCurveTo(-0.10, 0.20, -0.035, 0.29, 0.015, 0.24);
    s.bezierCurveTo(0.06, 0.21, 0.085, 0.16, 0.105, 0.11);
    s.bezierCurveTo(0.27, 0.09, 0.30, -0.015, 0.12, -0.085);
    s.bezierCurveTo(0.095, -0.24, -0.005, -0.29, -0.09, -0.11);
    s.bezierCurveTo(-0.27, -0.09, -0.30, -0.01, -0.105, 0.10);
  } else if (kind === 'wade') {
    s.moveTo(-0.15, 0.16);
    s.bezierCurveTo(-0.12, 0.25, -0.055, 0.20, 0.07, 0.15);
    s.bezierCurveTo(0.23, 0.07, 0.23, -0.09, 0.11, -0.17);
    s.bezierCurveTo(-0.02, -0.27, -0.23, -0.18, -0.19, -0.02);
    s.bezierCurveTo(-0.18, 0.05, -0.17, 0.11, -0.15, 0.16);
  } else if (kind === 'xiaoyin') {
    s.moveTo(-0.10, 0.20);
    s.bezierCurveTo(-0.06, 0.24, 0.00, 0.20, 0.11, 0.15);
    s.quadraticCurveTo(0.15, 0.13, 0.17, 0.07);
    s.lineTo(0.23, -0.10);
    s.quadraticCurveTo(0.25, -0.16, 0.17, -0.18);
    s.lineTo(-0.10, -0.25);
    s.quadraticCurveTo(-0.15, -0.26, -0.17, -0.20);
    s.lineTo(-0.24, -0.03);
    s.quadraticCurveTo(-0.26, 0.02, -0.22, 0.08);
    s.lineTo(-0.10, 0.20);
  } else if (kind === 'sam') {
    // 圓角六邊形，保留截圖的不對稱傾角。
    s.moveTo(-0.04, 0.21);
    s.quadraticCurveTo(-0.07, 0.23, -0.10, 0.20);
    s.lineTo(-0.23, 0.05); s.quadraticCurveTo(-0.25, 0.02, -0.23, -0.02);
    s.lineTo(-0.15, -0.19); s.quadraticCurveTo(-0.14, -0.21, -0.10, -0.22);
    s.lineTo(0.06, -0.26); s.quadraticCurveTo(0.09, -0.27, 0.12, -0.24);
    s.lineTo(0.24, -0.09); s.quadraticCurveTo(0.26, -0.06, 0.24, -0.02);
    s.lineTo(0.17, 0.15); s.quadraticCurveTo(0.16, 0.18, 0.12, 0.19);
    s.lineTo(-0.04, 0.21);
  } else if (kind === 'nana') {
    s.moveTo(-0.21, 0.02);
    s.bezierCurveTo(-0.27, 0.16, -0.12, 0.25, -0.025, 0.19);
    s.bezierCurveTo(0.065, 0.27, 0.19, 0.21, 0.19, 0.12);
    s.bezierCurveTo(0.32, 0.07, 0.29, -0.09, 0.16, -0.10);
    s.bezierCurveTo(0.12, -0.20, 0.01, -0.21, -0.06, -0.16);
    s.bezierCurveTo(-0.23, -0.23, -0.30, -0.08, -0.21, 0.02);
  } else if (kind === 'vita') {
    // 溫潤清爽的葉形軟糖，跟小因圓角塊、Wade 水滴分開。
    s.moveTo(0.00, 0.24);
    s.bezierCurveTo(0.16, 0.20, 0.24, 0.06, 0.20, -0.08);
    s.bezierCurveTo(0.16, -0.22, 0.04, -0.26, 0.00, -0.18);
    s.bezierCurveTo(-0.04, -0.26, -0.16, -0.22, -0.20, -0.08);
    s.bezierCurveTo(-0.24, 0.06, -0.16, 0.20, 0.00, 0.24);
  } else if (kind === 'buffett') {
    // 沉穩的圓角盾牌，跟 Sam 六邊形、Nana 雲朵分開。
    s.moveTo(-0.16, 0.18);
    s.quadraticCurveTo(-0.20, 0.18, -0.20, 0.10);
    s.lineTo(-0.20, -0.06);
    s.quadraticCurveTo(-0.20, -0.20, 0.00, -0.26);
    s.quadraticCurveTo(0.20, -0.20, 0.20, -0.06);
    s.lineTo(0.20, 0.10);
    s.quadraticCurveTo(0.20, 0.18, 0.16, 0.18);
    s.lineTo(-0.16, 0.18);
  }
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: 0.24, steps: 1, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.018, bevelSegments: 3, curveSegments: 16 });
  g.translate(0, 0, -0.12);
  return g;
}

// K 組四人的輪廓取自 Grok Bot 側邊欄頭像截圖（2026-12-04 使用者提供）：CW 傾斜圓角方、Tiffany 橫向橢圓軟糖、
// Frank 圓潤的小山形軟糖、Terry 七角星。下表是從截圖量出的極座標半徑（每 3°一筆，單位＝截圖像素，
// 以 0.013 換成世界座標，球形 950157 的 16.5px 半徑 ≈ 0.215），平滑後直接當正面輪廓；顏色全部是 950157 的藍。
const SIDEBAR_PROFILE = {
  cw: [15.6,15.1,14.9,14.6,14.3,14.1,13.9,13.9,13.9,13.8,13.9,13.9,13.9,14.1,14.3,14.5,14.9,15.2,15.6,16.1,16.4,16.8,16.9,16.9,16.9,16.6,16.3,16.0,15.6,15.4,15.1,14.9,14.6,14.6,14.6,14.6,14.6,14.7,14.9,15.1,15.3,15.4,15.7,16.1,16.4,16.9,17.2,17.6,17.9,18.3,18.5,18.6,18.6,18.4,18.1,17.6,16.9,16.3,15.7,15.2,14.8,14.5,14.3,14.1,14.0,13.9,13.7,13.6,13.6,13.6,13.6,13.7,13.7,13.9,14.1,14.3,14.6,15.0,15.4,15.8,16.1,16.5,16.7,16.7,16.7,16.6,16.2,15.9,15.4,15.2,15.1,14.9,14.6,14.6,14.6,14.7,14.6,14.6,14.6,14.9,15.1,15.3,15.5,15.9,16.3,16.8,17.2,17.6,18.0,18.4,18.6,18.9,18.9,18.7,18.5,18.1,17.6,17.1,16.6,16.1],
  tiffany: [18.0,18.2,18.3,18.4,18.5,18.5,18.6,18.6,18.4,18.4,18.2,18.1,18.0,17.8,17.7,17.6,17.4,17.2,16.9,16.7,16.4,16.0,15.7,15.4,15.1,14.7,14.3,14.1,13.8,13.6,13.3,13.1,12.9,12.8,12.9,12.8,12.8,12.9,13.1,13.3,13.4,13.6,13.9,14.0,14.3,14.6,14.9,15.1,15.3,15.6,15.8,16.0,16.3,16.5,16.8,16.9,17.1,17.2,17.3,17.4,17.5,17.6,17.7,17.7,17.7,17.7,17.7,17.6,17.5,17.3,17.2,16.9,16.8,16.6,16.4,16.3,16.2,16.0,15.8,15.6,15.3,15.1,14.8,14.5,14.2,14.0,13.7,13.5,13.3,13.1,12.8,12.7,12.5,12.3,12.2,12.3,12.3,12.3,12.3,12.6,12.8,13.1,13.3,13.6,13.8,14.1,14.4,14.8,15.1,15.3,15.6,16.0,16.3,16.6,16.8,17.2,17.3,17.5,17.7,17.9],
  frank: [15.5,15.8,16.1,16.4,16.6,16.8,17.1,17.3,17.4,17.4,17.6,17.6,17.6,17.5,17.5,17.4,17.3,17.1,16.9,16.6,16.4,16.2,16.0,15.7,15.4,15.2,14.9,14.6,14.2,13.9,13.5,13.2,12.9,12.8,12.8,12.8,13.0,13.1,13.2,13.5,13.8,14.1,14.3,14.5,14.9,15.3,15.6,15.9,16.0,16.3,16.4,16.6,16.8,16.9,16.9,16.9,16.8,16.8,16.6,16.6,16.5,16.6,16.6,16.6,16.6,16.5,16.4,16.3,16.0,15.9,15.6,15.2,15.0,14.6,14.4,14.1,13.9,13.6,13.6,13.4,13.3,13.4,13.4,13.4,13.6,13.6,13.8,14.1,14.2,14.6,15.0,15.3,15.6,16.1,16.2,16.4,16.6,16.6,16.6,16.6,16.4,16.5,16.4,16.1,15.9,15.6,15.4,15.2,14.9,14.8,14.7,14.6,14.5,14.5,14.5,14.6,14.6,14.9,15.1,15.3],
  terry: [18.4,17.4,16.5,15.3,14.3,13.6,13.2,12.9,13.0,13.2,13.6,14.0,14.9,15.8,16.5,17.2,17.9,17.9,17.7,17.5,16.9,15.9,15.1,14.4,13.7,13.3,13.2,13.3,13.6,14.0,14.8,15.8,16.6,17.5,18.5,19.1,19.4,19.7,19.7,19.5,19.2,18.7,18.0,17.2,16.3,15.4,15.0,15.1,15.4,16.0,16.9,17.7,18.1,18.4,18.5,18.4,18.2,18.1,17.9,17.9,17.5,16.9,16.1,15.2,14.1,13.4,13.0,12.8,12.9,13.2,13.6,14.0,14.8,15.7,16.4,17.0,17.6,17.7,17.5,17.3,16.8,16.1,15.3,14.5,13.8,13.4,13.1,13.1,13.2,13.5,14.3,15.3,16.2,17.4,18.4,19.0,19.3,19.6,19.6,19.5,19.2,18.8,18.1,17.3,16.4,15.5,15.0,15.0,15.3,15.9,16.8,17.6,18.2,18.7,19.0,19.3,19.5,19.5,19.4,19.2],
  // 第三批（黑色角色，同一張截圖量得）：Emma 圓角三角、劍心圓角五邊形、阿樂水滴。
  emma: [20.0,19.9,19.8,19.4,19.0,18.5,17.9,17.4,16.9,16.4,15.9,15.5,15.2,15.0,14.8,14.7,14.6,14.6,14.5,14.5,14.5,14.5,14.5,14.7,14.8,15.0,15.3,15.5,15.8,16.2,16.6,17.2,17.7,18.3,18.8,19.3,19.8,20.1,20.2,20.2,20.1,19.9,19.5,19.1,18.6,18.0,17.4,16.9,16.4,16.0,15.7,15.4,15.2,14.9,14.7,14.5,14.3,14.2,14.1,14.1,14.2,14.3,14.5,14.8,15.1,15.4,15.7,16.0,16.3,16.7,17.2,17.8,18.3,18.9,19.3,19.7,19.9,20.0,20.0,19.9,19.6,19.3,18.9,18.5,18.0,17.6,17.1,16.7,16.3,16.0,15.7,15.5,15.3,15.1,15.0,15.0,14.9,14.9,14.9,14.9,14.9,15.0,15.1,15.2,15.4,15.5,15.7,15.9,16.2,16.4,16.7,17.0,17.4,17.8,18.2,18.6,19.0,19.4,19.7,19.9],
  jianxin: [16.7,16.5,16.2,15.9,15.6,15.4,15.2,15.1,15.1,15.1,15.1,15.2,15.3,15.4,15.5,15.6,15.7,15.8,15.9,15.8,15.7,15.5,15.4,15.3,15.2,15.2,15.2,15.3,15.4,15.6,15.8,16.1,16.4,16.6,16.9,17.1,17.2,17.2,17.1,17.0,16.9,16.7,16.4,16.2,16.0,15.9,15.8,15.8,15.9,15.9,16.0,16.1,16.2,16.4,16.6,16.8,16.9,16.9,16.9,16.8,16.6,16.4,16.2,15.9,15.6,15.4,15.2,15.1,15.0,15.0,15.0,15.1,15.2,15.3,15.5,15.6,15.7,15.8,15.9,15.8,15.7,15.6,15.5,15.4,15.3,15.3,15.3,15.4,15.5,15.6,15.8,16.0,16.3,16.5,16.8,17.0,17.1,17.2,17.2,17.1,16.9,16.7,16.4,16.2,16.0,15.9,15.9,15.9,15.9,16.0,16.0,16.1,16.3,16.4,16.6,16.8,16.9,17.0,17.0,16.9],
  ale: [15.9,15.7,15.6,15.5,15.4,15.4,15.4,15.3,15.2,15.1,15.0,14.9,14.9,14.8,14.8,14.8,14.8,14.7,14.7,14.7,14.7,14.7,14.7,14.8,14.9,15.0,15.1,15.2,15.4,15.6,16.0,16.3,16.8,17.2,17.7,18.1,18.5,18.8,19.0,19.0,18.9,18.6,18.2,17.8,17.3,16.9,16.5,16.0,15.6,15.3,15.0,14.8,14.7,14.6,14.6,14.6,14.6,14.6,14.6,14.6,14.6,14.6,14.6,14.7,14.9,15.0,15.2,15.3,15.4,15.4,15.4,15.4,15.5,15.5,15.6,15.7,15.8,15.9,16.0,16.0,16.0,16.0,16.1,16.1,16.2,16.3,16.3,16.4,16.5,16.5,16.5,16.5,16.6,16.6,16.7,16.7,16.7,16.7,16.6,16.6,16.5,16.5,16.5,16.4,16.4,16.4,16.4,16.4,16.4,16.5,16.5,16.4,16.4,16.3,16.3,16.3,16.3,16.2,16.1,16.0],
};
const PROFILE_SCALE = 0.013;
function polarShape(prof) {
  const s = new Shape(), n = prof.length;
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * i / n, x = Math.cos(a) * prof[i] * PROFILE_SCALE, y = Math.sin(a) * prof[i] * PROFILE_SCALE;
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  s.closePath();
  return s;
}
const K_SHAPES = {
  cw: () => polarShape(SIDEBAR_PROFILE.cw),
  tiffany: () => polarShape(SIDEBAR_PROFILE.tiffany),
  frank: () => polarShape(SIDEBAR_PROFILE.frank),
  terry: () => polarShape(SIDEBAR_PROFILE.terry),
  emma: () => polarShape(SIDEBAR_PROFILE.emma),
  jianxin: () => polarShape(SIDEBAR_PROFILE.jianxin),
  ale: () => polarShape(SIDEBAR_PROFILE.ale),
};
// 眼睛 [相對身體中心的高度, 兩眼半距]：依側邊欄截圖兩眼位置與間距，以 950157 為基準換算。
const K_EYES = { cw: [-0.039, 0.052], tiffany: [0.021, 0.074], frank: [-0.012, 0.056], terry: [-0.044, 0.057], emma: [0.053, 0.060], jianxin: [-0.038, 0.074], ale: [0.015, 0.054] };

function leaderBadge(b) {
  const x = 0.18, y = 0.12, z = 0.175;
  b.add(cyl(0.077, 0.077, 0.018, 24), 0xffffff, { x, y, z, rx: Math.PI / 2 });
  b.add(cyl(0.065, 0.065, 0.022, 24), LEADER_BADGE_COLOR, { x, y, z: z + 0.012, rx: Math.PI / 2 });
  const star = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.019 : 0.039;
    if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  b.add(new ExtrudeGeometry(star, { depth: 0.006, bevelEnabled: false }), 0xffffff, { x, y, z: z + 0.025 });
}

function bodyGeo(kind) {
  const b = new B();
  switch (kind) {
    case 'atlas':
    case 'p950157': {
      b.add(sph(0.215, 24, 18), BOT_COLORS[kind], { y: 0.235, g: [0.86, 1.04] });
      portraitEyes(b, 0.197);
      break; }
    case 'hy':
    case 'xiaoyin':
    case 'sam':
    case 'nana':
    case 'vita':
    case 'buffett': {
      b.add(silhouette(kind), BOT_COLORS[kind], { y: 0.29, g: [0.90, 1.04] });
      portraitEyes(b, 0.151, 0.31);
      if (kind === 'hy') leaderBadge(b);
      break; }
    case 'cw':
    case 'tiffany':
    case 'frank':
    case 'terry':
    case 'emma':
    case 'jianxin':
    case 'ale': {
      b.add(silhouette(kind), BOT_COLORS[kind], { y: 0.285, g: [0.90, 1.04] });
      portraitEyes(b, 0.151, 0.285 + K_EYES[kind][0], K_EYES[kind][1]);
      break; }
    case 'claude': {   // 橘色像素小怪物：方身、兩側方手、四隻短腳、兩顆黑色直長眼
      const O = BOT_COLORS.claude;
      b.add(box(0.42, 0.3, 0.24, 0.015, 1), O, { y: 0.27, g: [0.9, 1.05] });
      for (const s of [-1, 1]) { b.add(box(0.1, 0.1, 0.18, 0.01, 1), O, { x: s * 0.255, y: 0.19 }); b.add(box(0.07, 0.07, 0.16, 0.01, 1), O, { x: s * 0.31, y: 0.19 }); }
      for (const x of [-0.14, -0.06, 0.06, 0.14]) b.add(box(0.045, 0.12, 0.08, 0, 1), O, { x, y: 0.06, g: [0.85, 1] });
      for (const s of [-1, 1]) b.add(box(0.045, 0.1, 0.02, 0, 1), 0x1c1c1f, { x: s * 0.1, y: 0.29, z: 0.125 });
      break; }
    case 'gpt': {      // 彩色圓點家族的青蘋果綠小圓團：扁圓身體、頭頂兩顆大圓眼
      const G = BOT_COLORS.gpt;
      b.add(sph(0.22, 22, 16), G, { y: 0.2, s: [1.08, 0.88, 0.98], g: [0.84, 1.06] });
      for (const s of [-1, 1]) { b.add(sph(0.07, 14, 10), 0xffffff, { x: s * 0.1, y: 0.4, z: 0.04 }); b.add(sph(0.032, 8, 6), 0x1c1c1f, { x: s * 0.1, y: 0.405, z: 0.1 }); }
      b.add(box(0.12, 0.018, 0.02, 0.005, 1), 0x2f6a10, { y: 0.17, z: 0.2 });
      break; }
    case 'grokbuild': { // Grok 圖示：白色圓角方塊、兩顆斜的深色膠囊眼
      b.add(box(0.4, 0.38, 0.34, 0.1, 3), BOT_COLORS.grokbuild, { y: 0.235, g: [0.9, 1.05] });
      b.add(box(0.4, 0.14, 0.34, 0.08, 2), 0x2b2d33, { y: 0.4, z: -0.0, g: [0.9, 1] });
      for (const [x, y, r] of [[-0.065, 0.2, 0.55], [0.1, 0.28, 0.55]]) b.add(sph(0.03, 10, 8), 0x1c1d22, { x, y, z: 0.172, s: [0.8, 2.0, 0.5], rz: r });
      break; }
    case 'wade': {
      b.add(silhouette(kind), WADE_LOOK.body, { y: 0.26, g: [0.90, 1.04] });
      portraitEyes(b, 0.151, 0.29, 0.06);
      break; }
  }
  return b.build();
}

export function makeBot(kind, mat, ol, status = 'wait') {
  const root = new Group(), body = new Group(); root.add(body);
  const geo = bodyGeo(kind);
  const m = new Mesh(geo, mat); m.castShadow = true; body.add(m); m.userData.botId = kind;
  if (ol) body.add(new Mesh(geo, ol));
  // 腳下狀態環
  const sc = STATUS_COLORS[status] ?? STATUS_COLORS.wait;
  const ring = new Mesh(new TorusGeometry(0.31, 0.022, 6, 32).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: sc, transparent: true, opacity: 0.9 }));
  ring.position.y = 0.02; root.add(ring);
  // 頭上狀態點（待你確認時會跳動）
  const dot = new Mesh(new SphereGeometry(0.055, 12, 10), new MeshBasicMaterial({ color: sc }));
  dot.position.y = 0.62; root.add(dot);
  const dotRing = new Mesh(new TorusGeometry(0.075, 0.012, 6, 20), new MeshBasicMaterial({ color: 0xffffff }));
  dotRing.position.y = 0.62; dotRing.rotation.x = Math.PI / 2; root.add(dotRing);
  return { root, body, ring, dot, dotRing, status, kind, mesh: m };
}

// 每幀動畫：待機輕輕上下、待你確認時跳動並讓光環閃爍
export function animateBot(bot, t, phase = 0, moving = false, hello = false) {
  const s = bot.status, spd = moving ? 9 : 2.2, bob = Math.sin(t * spd + phase);
  bot.body.position.y = moving ? 0.03 * Math.abs(bob) : 0.012 * (bob + 1);
  bot.body.rotation.z = moving ? 0.07 * Math.sin(t * spd * 0.5 + phase) : 0.025 * Math.sin(t * 1.6 + phase);
  let jump = 0;
  if (s === 'you' || hello) { const k = (t * (hello ? 2.2 : 1.6) + phase) % 2; jump = k < 0.5 ? Math.sin(k / 0.5 * Math.PI) * (hello ? 0.06 : 0.09) : 0; bot.body.position.y += jump; }
  if (s === 'you') bot.ring.material.opacity = 0.55 + 0.45 * Math.abs(Math.sin(t * 3 + phase));
  else if (s === 'ai') { bot.ring.rotation.y = t * 1.5; bot.ring.material.opacity = 0.9; }
  else bot.ring.material.opacity = 0.9;
  bot.dot.position.y = 0.63 + jump + 0.015 * Math.sin(t * 3 + phase);
  bot.dotRing.position.y = bot.dot.position.y; bot.dotRing.rotation.z = t * 2;
}
