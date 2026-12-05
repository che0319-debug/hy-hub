// 裝置判斷與無法顯示 3D 時的說明文字：給場景與單元測試共用，不依賴瀏覽器 WebGL 實例。

export function isNarrow(width) {
  const n = Number(width);
  if (!Number.isFinite(n) || n <= 0) return false;
  return n <= 639;
}

export function pixelRatioFor(width, dpr = 1) {
  const cap = isNarrow(width) ? 1.5 : 2;
  const n = Number(dpr);
  const v = Number.isFinite(n) && n > 0 ? n : 1;
  return Math.min(v, cap);
}

/** 窄螢幕（手機）或記憶體很低／省流量時視為低階：關陰影、降低園區密度。 */
export function isLowEnd(nav, width) {
  if (isNarrow(width)) return true;
  if (typeof nav?.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
  if (nav?.connection?.saveData) return true;
  return false;
}

export function fallbackReason({ webglOk = true, contextLost = false, loadError = false } = {}) {
  if (contextLost) return 'webgl-lost';
  if (loadError) return 'load-failed';
  if (!webglOk) return 'no-webgl';
  return null;
}

export const FALLBACK_MESSAGES = {
  'webgl-lost': '3D 顯示中斷，請重新整理頁面',
  'load-failed': '3D 場景載入失敗，請稍後重新整理',
  'no-webgl': '此裝置不支援 3D 顯示',
};

export function fallbackMessage(reason) {
  return FALLBACK_MESSAGES[reason] || FALLBACK_MESSAGES['no-webgl'];
}

export function campusDensity(lowEnd) {
  return lowEnd ? 0.6 : 1;
}
