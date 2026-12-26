// HY 地圖位置與文案的單一來源：地標停留與巡遊中必須兩處一致。
import { landmarkById } from './landmarks.mjs'

export function heroPresence(hero) {
  const moving = !!hero?.moving
  const landmarkId = hero?.landmark || hero?.spot || 'hall'
  const place = landmarkById(landmarkId)
  if (moving) {
    return {
      moving: true,
      landmark: place.id,
      spot: hero?.spot || place.id,
      place: place.name,
      capsule: 'HY・巡遊中',
      bubble: '巡遊中',
    }
  }
  return {
    moving: false,
    landmark: place.id,
    spot: hero?.spot || place.id,
    place: place.name,
    capsule: `HY・在${place.name}`,
    bubble: `在${place.name}`,
  }
}
