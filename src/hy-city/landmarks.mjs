// HY City 地標。map 座標是底圖百分比：label 在建築正上方，stand 是建築前方馬路／廣場站位。
export const LANDMARKS = [
  { id: 'home', name: '住宅區', short: '住宅區', hint: '回家、家人與接送', bot: 'xiaoyin', label: [27.5, 11.5], stand: [38.0, 41.5], icon: 'home' },
  { id: 'lab', name: '科技園', short: '科技園', hint: '工研院與 K 組', bot: 'p950157', label: [71.0, 10.5], stand: [61.0, 41.0], icon: 'lab' },
  { id: 'care', name: '保養館', short: '保養館', hint: '健檢、保養與營養', bot: 'vita', label: [21.0, 39.0], stand: [34.5, 64.5], icon: 'care' },
  { id: 'gym', name: '健身中心', short: '健身', hint: '重訓與活動身體', bot: 'wade', label: [78.0, 39.0], stand: [66.0, 64.5], icon: 'gym' },
  { id: 'cafe', name: '英語咖啡廳', short: '英語咖啡', hint: '英文與手沖', bot: 'emma', label: [22.0, 67.0], stand: [33.5, 89.0], icon: 'cafe' },
  { id: 'park', name: '湖畔公園', short: '湖畔', hint: '電影、休閒與出遊', bot: 'ale', label: [48.5, 62.5], stand: [50.0, 81.5], icon: 'park' },
  { id: 'dojo', name: '修練館', short: '修練館', hint: '成長與修練', bot: 'jianxin', label: [50.0, 28.5], stand: [50.0, 52.5], icon: 'dojo' },
  { id: 'finance', name: '金融塔', short: '金融塔', hint: '財經、投資與市場', bot: 'buffett', label: [58.5, 66.0], stand: [54.0, 90.5], icon: 'finance' },
  { id: 'biz', name: '商業中心', short: '商業', hint: '事業、樂川與提案', bot: 'sam', label: [81.0, 64.5], stand: [71.0, 86.5], icon: 'biz' },
  { id: 'hall', name: '市政廳', short: '市政廳', hint: '個人總覽', bot: 'hy', label: [79.5, 88.5], stand: [74.5, 93.0], icon: 'hall' },
]

const ALIAS = { bistro: 'care', plaza: 'finance' }

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map(l => [l.id, l]))

const RULES = [
  // 保養館優先：skin bar 等不可落到住宅區或其他地標。
  { id: 'care', keys: ['skin bar', 'skinbar', '美膚', '皮膚', '護膚', '醫美', '聯安', '健檢', '保養', '髮廊', '理髮', '營養', '輕食', '飲食', 'vita'] },
  { id: 'lab', keys: ['工研院', 'itri', 'k組', 'k 組', '科技園', 'tech lab', '實驗室', '站會', '審查'] },
  { id: 'home', keys: ['家庭', '接送', '家人', '餐廳', '回家', '在家', '居家', '放空', '小因'] },
  { id: 'gym', keys: ['健身', '重訓', '運動', '跑步', 'gym', 'wade'] },
  { id: 'finance', keys: ['財經', '投資', '市場', '財務', '金融', 'buffett', '帳'] },
  { id: 'biz', keys: ['事業', '樂川', '川泱', '提案', '副業', 'sam', 'nana'] },
  { id: 'cafe', keys: ['英文', '英語', 'emma', '咖啡', '手沖'] },
  { id: 'park', keys: ['電影', '休閒', '出遊', '公園', '散步', '湖畔', '阿樂'] },
  { id: 'dojo', keys: ['成長', '修練', '道場', '劍心'] },
]

export function resolveLandmarkId(id) {
  const key = ALIAS[id] || id
  return LANDMARK_BY_ID[key] ? key : 'hall'
}

export function landmarkById(id) {
  return LANDMARK_BY_ID[resolveLandmarkId(id)] || LANDMARK_BY_ID.hall
}

export function inferLandmark(title, source, calendar) {
  const text = `${title || ''} ${source || ''}`.toLowerCase()
  for (const rule of RULES) {
    if (rule.keys.some(k => text.includes(k.toLowerCase()))) return rule.id
  }
  if (calendar === 'work' || /950157|工作/.test(text)) return 'lab'
  if (calendar === 'family' || /家庭|小因/.test(text)) return 'home'
  if (calendar === 'side') return 'biz'
  return 'hall'
}

export function inferBot(landmarkId, title) {
  const lm = landmarkById(landmarkId)
  if (lm.id === 'biz' && /樂川|川泱|nana/.test(String(title || '').toLowerCase())) return 'nana'
  return lm.bot
}

export function inferAction(landmarkId, title) {
  const t = String(title || '')
  const id = resolveLandmarkId(landmarkId)
  if (id === 'cafe') return /英文|英語/.test(t) ? '練英文' : '在英語咖啡廳'
  if (id === 'care') return '照顧身體與營養'
  if (id === 'gym') return '活動身體'
  if (id === 'lab') return '在科技園做事'
  if (id === 'finance') return '看市場與財務'
  if (id === 'biz') return '處理事業進度'
  if (id === 'park') return '在湖畔走走'
  if (id === 'dojo') return '去修練館'
  if (id === 'home') return /放空|休息/.test(t) ? '在家放空' : '在住宅區'
  return t || '在市政廳看看今天'
}

export const HEAL_CARDS = [
  { title: '輕食與營養', minutes: 45, landmark: 'care', category: 'food' },
  { title: '湖畔散步', minutes: 30, landmark: 'park', category: 'rest' },
  { title: '在家留白', minutes: 60, landmark: 'home', category: 'rest' },
]
