// HY City 核心地標。座標是等角地圖格子（col, row）。
export const LANDMARKS = [
  { id: 'home', name: 'Home 居家', short: '居家', col: 2, row: 3, hint: '回家充電、放空' },
  { id: 'lab', name: 'Tech Lab 工研院 K 組', short: '工研院', col: 4, row: 1, hint: '本業與 K 組' },
  { id: 'bistro', name: 'Alley Bistro 輕食餐館', short: '輕食', col: 2, row: 1, hint: '吃飯與營養' },
  { id: 'gym', name: 'Gym 健身房', short: '健身', col: 5, row: 3, hint: '活動身體' },
  { id: 'cafe', name: 'Alley Cafe / Park 咖啡館與街區', short: '街區', col: 1, row: 5, hint: '手沖、散步、留白' },
  { id: 'plaza', name: 'Financial Plaza 金融廣場', short: '金融', col: 5, row: 5, hint: '財務與副業' },
]

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map(l => [l.id, l]))

const RULES = [
  { id: 'lab', keys: ['工研院', 'itri', 'k組', 'k 組', 'tech lab', '實驗室', '站會', '週報', '審查', '專案'] },
  { id: 'bistro', keys: ['午餐', '晚餐', '早餐', '輕食', '吃飯', '餐廳', 'bistro', '飲食', '營養'] },
  { id: 'gym', keys: ['健身', '運動', '重訓', '跑步', 'gym', 'wade'] },
  { id: 'cafe', keys: ['咖啡', '手沖', '公園', '散步', 'cafe', 'park', '街區', '留白'] },
  { id: 'plaza', keys: ['財務', '投資', '金融', '副業', 'sam', 'buffett', '帳'] },
  { id: 'home', keys: ['回家', '在家', '居家', '家庭', '放空', '睡覺', '休息'] },
]

export function landmarkById(id) {
  return LANDMARK_BY_ID[id] || LANDMARK_BY_ID.home
}

export function inferLandmark(title, source) {
  const text = `${title || ''} ${source || ''}`.toLowerCase()
  for (const rule of RULES) {
    if (rule.keys.some(k => text.includes(k.toLowerCase()))) return rule.id
  }
  if (/950157|工作/.test(text)) return 'lab'
  if (/家庭|小因/.test(text)) return 'home'
  return 'home'
}

export function inferAction(landmarkId, title) {
  const t = String(title || '')
  if (landmarkId === 'cafe') return t.includes('咖啡') ? '喝手沖咖啡' : '在街區走走'
  if (landmarkId === 'bistro') return '吃一頓剛好的餐'
  if (landmarkId === 'gym') return '活動身體'
  if (landmarkId === 'lab') return '在工研院做事'
  if (landmarkId === 'plaza') return '看財務與副業'
  if (/放空|休息/.test(t)) return '在家放空'
  return '待在家裡'
}
