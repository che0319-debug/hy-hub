// 動態場景：依真實行程標題／地點關鍵字切換左邊等角舞台。
import { LANDMARKS, landmarkById } from './landmarks.mjs'

export const SCENE_PREVIEW_IDS = ['hsinchu', 'taipei', 'yunlin', 'travel', 'airport']

export const SCENES = {
  hsinchu: {
    id: 'hsinchu',
    label: '新竹日常',
    short: '新竹日常',
    keys: [],
    spots: LANDMARKS.map(lm => ({
      id: lm.id,
      name: lm.name,
      short: lm.short,
      hint: lm.hint,
      label: lm.label,
      stand: lm.stand || lm.label,
    })),
  },
  taipei: {
    id: 'taipei',
    label: '台北出差',
    short: '台北出差',
    keys: ['台北', '南港', '信義', '高鐵', '出差', '研討會', '101', '內湖'],
    spots: [
      { id: 'hsr', name: '高鐵月台', short: '高鐵', hint: '新竹往台北', label: [18, 62], stand: [22, 74] },
      { id: 'tower', name: '商務塔', short: '商務塔', hint: '信義與內湖', label: [72, 16], stand: [68, 36] },
      { id: 'conf', name: '會議中心', short: '會議', hint: '研討會與會議', label: [46, 28], stand: [48, 50] },
      { id: 'bistro', name: '餐酒館', short: '餐酒', hint: '都會用餐', label: [78, 58], stand: [74, 74] },
      { id: 'hotel', name: '商旅', short: '商旅', hint: '出差落腳', label: [30, 22], stand: [34, 42] },
    ],
  },
  yunlin: {
    id: 'yunlin',
    label: '雲林老家',
    short: '雲林老家',
    keys: ['雲林', '土庫', '老家', '回雲林', '爸媽'],
    spots: [
      { id: 'house', name: '三合院', short: '三合院', hint: '老家院子', label: [28, 22], stand: [34, 46] },
      { id: 'table', name: '老家餐桌', short: '餐桌', hint: '和爸媽吃飯', label: [52, 38], stand: [50, 58] },
      { id: 'field', name: '陽光田野', short: '田野', hint: '田埂走走', label: [76, 24], stand: [72, 46] },
      { id: 'path', name: '庭園小徑', short: '小徑', hint: '院子散步', label: [38, 70], stand: [42, 82] },
    ],
  },
  travel: {
    id: 'travel',
    label: '山海出遊',
    short: '山海出遊',
    keys: ['旅遊', '出遊', '溫泉', '台中', '看展', '海邊', '露營', '民宿', '度假', '墾丁', '宜蘭', '花蓮', '台南', '高雄', '泰蝦'],
    spots: [
      { id: 'mountain', name: '山徑', short: '山徑', hint: '登山與步道', label: [24, 18], stand: [28, 38] },
      { id: 'spa', name: '溫泉', short: '溫泉', hint: '泡湯休息', label: [52, 22], stand: [54, 42] },
      { id: 'gallery', name: '展館', short: '展館', hint: '看展', label: [78, 28], stand: [74, 48] },
      { id: 'sea', name: '海邊', short: '海邊', hint: '看海', label: [22, 64], stand: [28, 78] },
      { id: 'inn', name: '民宿', short: '民宿', hint: '度假落腳', label: [70, 62], stand: [66, 78] },
    ],
  },
  airport: {
    id: 'airport',
    label: '機場出國',
    short: '機場出國',
    keys: ['出國', '機場', '桃園機場', '航班', '日本', '東京', '大阪', '沖繩', '美國', '歐洲', '飛往', 'Flight', 'flight'],
    spots: [
      { id: 'checkin', name: '報到櫃台', short: '報到', hint: '辦理登機', label: [22, 28], stand: [26, 48] },
      { id: 'gate', name: '登機門', short: '登機門', hint: '候機登機', label: [50, 22], stand: [50, 44] },
      { id: 'runway', name: '跑道', short: '跑道', hint: '起飛', label: [48, 68], stand: [50, 80] },
      { id: 'sky', name: '航線', short: '航線', hint: '跨海飛行', label: [78, 18], stand: [76, 34] },
    ],
  },
}

const DETECT_ORDER = ['airport', 'yunlin', 'taipei', 'travel']

export function sceneById(id) {
  return SCENES[id] || SCENES.hsinchu
}

export function eventBlob(ev) {
  return `${ev?.title || ''} ${ev?.location || ''} ${ev?.source || ''}`.toLowerCase()
}

export function detectScene(events = []) {
  const blob = (Array.isArray(events) ? events : []).map(eventBlob).join(' ')
  if (!blob.trim()) return SCENES.hsinchu
  for (const id of DETECT_ORDER) {
    const scene = SCENES[id]
    if (scene.keys.some(k => blob.includes(String(k).toLowerCase()))) return scene
  }
  return SCENES.hsinchu
}

export function sceneCapsuleText(scene, { auto = true } = {}) {
  const label = scene?.label || '新竹日常'
  return auto ? `自動：${label}` : `預覽：${label}`
}

export function spotsOf(sceneId) {
  return sceneById(sceneId).spots
}

export function spotById(sceneId, spotId) {
  const spots = spotsOf(sceneId)
  return spots.find(s => s.id === spotId) || spots[0]
}

export function standOfSpot(sceneId, spotId) {
  const spot = spotById(sceneId, spotId)
  return spot.stand || spot.label
}

export function spotForEvent(sceneId, event) {
  const scene = sceneById(sceneId)
  if (scene.id === 'hsinchu') return landmarkById(event?.landmark).id
  const blob = eventBlob(event)
  if (scene.id === 'taipei') {
    if (/高鐵|hsr|月台/.test(blob)) return 'hsr'
    if (/研討|會議|會展|南港/.test(blob)) return 'conf'
    if (/餐|酒| dinner|午餐|晚餐/.test(blob)) return 'bistro'
    if (/飯店|酒店|商旅|住宿/.test(blob)) return 'hotel'
    return 'tower'
  }
  if (scene.id === 'yunlin') {
    if (/吃|飯|餐|桌/.test(blob)) return 'table'
    if (/田|走|散步/.test(blob)) return 'field'
    if (/庭|院|小徑/.test(blob)) return 'path'
    return 'house'
  }
  if (scene.id === 'travel') {
    if (/溫泉|泡湯/.test(blob)) return 'spa'
    if (/展|博物/.test(blob)) return 'gallery'
    if (/海|沙灘|墾丁/.test(blob)) return 'sea'
    if (/民宿|露營|度假|住宿/.test(blob)) return 'inn'
    return 'mountain'
  }
  if (scene.id === 'airport') {
    if (/航班|飛往|flight|起飛/.test(blob)) return 'sky'
    if (/登機|gate/.test(blob)) return 'gate'
    if (/跑道/.test(blob)) return 'runway'
    return 'checkin'
  }
  return scene.spots[0].id
}

export function trailSpots(sceneId, events = []) {
  const ids = []
  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.allDay) continue
    const id = spotForEvent(sceneId, ev)
    if (!ids.length || ids[ids.length - 1] !== id) ids.push(id)
  }
  return ids
}

export function trailSpotStops(sceneId, events = []) {
  const stops = []
  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.allDay) continue
    const landmark = spotForEvent(sceneId, ev)
    const last = stops[stops.length - 1]
    if (!last || last.landmark !== landmark) {
      stops.push({ landmark, start: ev.start, title: ev.title })
    }
  }
  return stops
}

export function visitedSpotIds(sceneId, events = []) {
  return [...new Set(trailSpots(sceneId, events))]
}

export function heatEdges(dayTrails = []) {
  const counts = {}
  for (const trail of dayTrails) {
    const ids = Array.isArray(trail) ? trail : []
    for (let i = 1; i < ids.length; i++) {
      const a = ids[i - 1]
      const b = ids[i]
      if (!a || !b || a === b) continue
      const key = [a, b].sort().join('|')
      counts[key] = (counts[key] || 0) + 1
    }
  }
  const max = Math.max(1, ...Object.values(counts), 1)
  return Object.entries(counts).map(([key, count]) => {
    const [from, to] = key.split('|')
    return { from, to, count, weight: count / max }
  })
}

export function longestStaySpot(sceneId, events = []) {
  const minutes = {}
  for (const ev of Array.isArray(events) ? events : []) {
    if (ev?.allDay) continue
    const id = spotForEvent(sceneId, ev)
    minutes[id] = (minutes[id] || 0) + (Number(ev.durationMin) || 60)
  }
  let best = spotsOf(sceneId)[0]?.id
  let bestMin = -1
  for (const [id, n] of Object.entries(minutes)) {
    if (n > bestMin) {
      best = id
      bestMin = n
    }
  }
  return { id: best, minutes: Math.max(0, bestMin) }
}

export function stayNote(sceneId, spotId) {
  const spot = spotById(sceneId, spotId)
  return `這週在${spot.short}待最久，先在這裡歇一下。`
}

export function mapHeroSpot(sceneId, hero) {
  if (!hero) return spotsOf(sceneId)[0]?.id
  if (sceneById(sceneId).id === 'hsinchu') return landmarkById(hero.landmark).id
  if (hero.event) return spotForEvent(sceneId, hero.event)
  return spotsOf(sceneId)[0]?.id
}
