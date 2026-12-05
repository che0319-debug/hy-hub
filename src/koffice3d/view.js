// 第二階段鏡頭限制：等角俯視不變，只縮放 frustum 與平移目標。
import { officeBounds, ROOMS, ROOM_ORDER, roomBox } from './layout.js';
import { PARKING, BUILDINGS, POND, CAMPUS } from './campus.js';
import { isNarrow } from './device.js';

export const VIEW_HOME = { az: Math.PI / 4, el: Math.PI / 4, tx: 1.2, ty: 1.15, tz: 2.4, frustum: 11.0 };
// frustum 越小越近；最大（最遠）要看得到停車場和鄰棟。
export const FRUSTUM_MIN = 6.5;
export const FRUSTUM_MAX = 16.8;
export const CAM_DIST = 48;
export const NARROW_FRUSTUM = 13.4;
export const NARROW_TX = 2.6;
export const NARROW_TZ = 1.6;
/** 直式舞台寬高比；與 CSS .ko-stage-3d 在窄螢幕的 aspect-ratio 一致。 */
export const NARROW_ASPECT = 1;
/** 手機預設距離也要看得到房名，只有再縮得更遠才隱藏。 */
export const ROOM_LABEL_FRUSTUM = NARROW_FRUSTUM;

export function defaultViewFor(width) {
  if (!isNarrow(width)) return { ...VIEW_HOME };
  return { ...VIEW_HOME, tx: NARROW_TX, tz: NARROW_TZ, frustum: NARROW_FRUSTUM };
}
export function roomLabelsVisible(frustum, width) {
  if (!isNarrow(width)) return true;
  return frustum <= ROOM_LABEL_FRUSTUM + 1e-6;
}

export function clampFrustum(f) {
  const n = Number(f);
  if (!Number.isFinite(n)) return VIEW_HOME.frustum;
  return Math.min(FRUSTUM_MAX, Math.max(FRUSTUM_MIN, n));
}

export function featureBounds() {
  const ob = officeBounds();
  let minX = ob.minX, maxX = ob.maxX, minZ = ob.minZ, maxZ = ob.maxZ;
  const grow = (x, z, hx, hz) => {
    if (x - hx < minX) minX = x - hx;
    if (x + hx > maxX) maxX = x + hx;
    if (z - hz < minZ) minZ = z - hz;
    if (z + hz > maxZ) maxZ = z + hz;
  };
  grow(PARKING.x, PARKING.z, PARKING.w / 2, PARKING.d / 2);
  for (const b of BUILDINGS) grow(b.x, b.z, b.w / 2, b.d / 2);
  grow(POND.x, POND.z, POND.rx, POND.rz);
  return { minX, maxX, minZ, maxZ };
}

export function campusBounds() {
  return { minX: CAMPUS.minX, maxX: CAMPUS.maxX, minZ: CAMPUS.minZ, maxZ: CAMPUS.maxZ };
}

export function clampTarget(tx, tz, frustum = VIEW_HOME.frustum) {
  const b = featureBounds();
  // 近景時可以在園區特徵範圍內平移；不要把視線中心拖出園區。
  const pad = Math.max(1, frustum * 0.15);
  const minX = Math.max(campusBounds().minX, b.minX - pad);
  const maxX = Math.min(campusBounds().maxX, b.maxX + pad);
  const minZ = Math.max(campusBounds().minZ, b.minZ - pad);
  const maxZ = Math.min(campusBounds().maxZ, b.maxZ + pad);
  const cx = Number.isFinite(tx) ? tx : VIEW_HOME.tx;
  const cz = Number.isFinite(tz) ? tz : VIEW_HOME.tz;
  return {
    tx: Math.min(maxX, Math.max(minX, cx)),
    tz: Math.min(maxZ, Math.max(minZ, cz)),
  };
}

export function worldToView(view, x, y, z) {
  const az = view.az ?? VIEW_HOME.az, el = view.el ?? VIEW_HOME.el;
  const ce = Math.cos(el), se = Math.sin(el);
  const sa = Math.sin(az), ca = Math.cos(az);
  const dist = CAM_DIST;
  const cx = view.tx + sa * ce * dist;
  const cy = (view.ty ?? 0) + se * dist;
  const cz = view.tz + ca * ce * dist;
  const zx = cx - view.tx, zy = cy - (view.ty ?? 0), zz = cz - view.tz;
  const zl = Math.hypot(zx, zy, zz) || 1;
  const Zx = zx / zl, Zy = zy / zl, Zz = zz / zl;
  let Xx = Zz, Xy = 0, Xz = -Zx;
  const Xl = Math.hypot(Xx, Xy, Xz) || 1;
  Xx /= Xl; Xy /= Xl; Xz /= Xl;
  const Yx = Zy * Xz - Zz * Xy, Yy = Zz * Xx - Zx * Xz, Yz = Zx * Xy - Zy * Xx;
  const dx = x - cx, dy = y - cy, dz = z - cz;
  return { vx: dx * Xx + dy * Xy + dz * Xz, vy: dx * Yx + dy * Yy + dz * Yz };
}

export function isOnScreen(view, aspect, x, z, y = 0) {
  const { vx, vy } = worldToView(view, x, y, z);
  const fr = view.frustum;
  return Math.abs(vx) <= fr * aspect + 0.05 && Math.abs(vy) <= fr + 0.05;
}

/** 六間房的四角（含牆高）是否都在畫面內，並留一點邊。 */
export function roomsFitView(view, aspect, pad = 0.45, wallY = 3.15) {
  const halfW = view.frustum * aspect - pad;
  const halfH = view.frustum - pad;
  if (halfW <= 0 || halfH <= 0) return false;
  for (const key of ROOM_ORDER) {
    const b = roomBox(ROOMS[key]);
    for (const y of [0, wallY]) {
      for (const [x, z] of [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]]) {
        const { vx, vy } = worldToView(view, x, y, z);
        if (Math.abs(vx) > halfW || Math.abs(vy) > halfH) return false;
      }
    }
  }
  return true;
}

export const LANDMARKS = {
  parking: () => ({ x: PARKING.x, z: PARKING.z }),
  buildings: () => BUILDINGS.map(b => ({ id: b.id, x: b.x, z: b.z })),
  pond: () => ({ x: POND.x, z: POND.z }),
};
