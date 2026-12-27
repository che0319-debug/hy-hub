// 許願清單：優先後端，失敗時由呼叫端退回本機。
import { inferLandmark } from './landmarks.mjs'
import { domainOfLandmark, inferWishLocation, landmarkOfLocation, locationOfLandmark } from './locations.mjs'

export function wishFromRemote(item) {
  if (!item?.id) return null
  const landmark = landmarkOfLocation(item.location) || inferLandmark(item.title)
  return {
    id: item.id,
    title: item.title,
    category: 'life',
    minutes: Number(item.duration_min) || 60,
    landmark,
    domain: item.domain || domainOfLandmark(landmark),
    location: item.location,
    note: item.note || '',
    status: item.status || 'open',
    completed: !!item.completed || item.status === 'done',
    completed_at: item.completed_at || null,
    createdAt: item.created_at,
    remote: true,
  }
}

export function wishToRemote(input) {
  const title = String(input?.title || '').trim()
  const landmark = input?.landmark || inferLandmark(title)
  return {
    title,
    domain: input?.domain || domainOfLandmark(landmark),
    location: input?.location || inferWishLocation(title, landmark),
    duration_min: Math.max(15, Number(input?.minutes) || Number(input?.duration_min) || 60),
    note: String(input?.note || '').trim(),
    status: input?.status || 'open',
  }
}

export function visibleWishes(items) {
  return (Array.isArray(items) ? items : []).filter(w => w.status !== 'done')
}

export { locationOfLandmark }
