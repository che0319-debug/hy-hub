// 柔和材質：MeshStandardMaterial（頂點色＋低反光），螢幕／燈泡用 aGlow 頂點屬性自發光。
// 地板木紋與家具接觸陰影用小張 CanvasTexture，畫一次即可。
import {
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace, RepeatWrapping,
} from 'three';

export function soft(opts = {}) {
  const m = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.86, metalness: 0, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += step(0.5, vGlow) * diffuseColor.rgb * 0.75 + step(1.5, vGlow) * diffuseColor.rgb * 0.6;`);
  };
  m.customProgramCacheKey = () => 'ko-soft-glow';
  return m;
}

function canvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return c;
}

/** 木地板：淺橡木條紋，一格 1×1 世界單位重複。 */
export function plankTexture(base = '#d6ad78') {
  const c = canvas(256, 256);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  const rows = 6, rh = 256 / rows;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 160;
    while (x < 256) {
      const w = 110 + rnd() * 90;
      const l = 0.9 + rnd() * 0.16;
      g.fillStyle = `rgba(${l > 1 ? 255 : 90},${l > 1 ? 240 : 60},${l > 1 ? 210 : 30},${Math.abs(l - 1) * 0.9})`;
      g.fillRect(x, r * rh, w, rh);
      for (let k = 0; k < 3; k++) {
        g.strokeStyle = 'rgba(120,80,40,0.08)';
        g.beginPath(); g.moveTo(x + 4, r * rh + 6 + k * 9 + rnd() * 3); g.lineTo(x + w - 4, r * rh + 6 + k * 9 + rnd() * 3); g.stroke();
      }
      g.fillStyle = 'rgba(90,60,30,0.28)'; g.fillRect(x, r * rh, 1.5, rh);
      x += w;
    }
    g.fillStyle = 'rgba(90,60,30,0.3)'; g.fillRect(0, r * rh, 256, 1.5);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** 走道：淺灰磁磚。 */
export function tileTexture() {
  const c = canvas(128, 128);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = '#d9d6d2'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#e4e1dd'; g.fillRect(1, 1, 62, 62); g.fillRect(65, 65, 62, 62);
  g.fillStyle = '#e0ddd9'; g.fillRect(65, 1, 62, 62); g.fillRect(1, 65, 62, 62);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** 接觸陰影：中心深、邊緣淡的圓角方塊。 */
export function blobMaterial() {
  const c = canvas(64, 64);
  const m = new MeshBasicMaterial({ color: 0x3a2a1c, transparent: true, opacity: 0.32, depthWrite: false });
  if (!c) return m;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  m.alphaMap = new CanvasTexture(c);
  m.color.set(0x3a2a1c);
  return m;
}
