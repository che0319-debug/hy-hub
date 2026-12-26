// HY City 角色：直接讀全站名冊與 Life 島代表色，不另創第 17 位 Bot。
// 主角是 HY；其餘名冊成員都是城裡的小人。
import { ROSTER } from '../botRoster.js'
import { BOT_COLORS, WADE_LOOK } from '../life-island/bots.js'

export const HY_ID = 'hy'

export const LANDMARK_HOME = {
  p950157: 'lab', cw: 'lab', tiffany: 'lab', frank: 'lab', terry: 'lab',
  vita: 'bistro',
  wade: 'gym',
  ale: 'cafe', emma: 'cafe', jianxin: 'cafe',
  xiaoyin: 'home',
  buffett: 'plaza', sam: 'plaza', nana: 'plaza',
  atlas: 'plaza', claude: 'lab', gpt: 'lab', grokbuild: 'lab',
}

export function hexColor(n) {
  return '#' + (Number(n) >>> 0).toString(16).padStart(6, '0')
}

export function botColor(id) {
  if (id === 'wade') return hexColor(WADE_LOOK.body)
  const kind = ROSTER.find(r => r.id === id)?.kind || id
  if (BOT_COLORS[kind] != null) return hexColor(BOT_COLORS[kind])
  if (BOT_COLORS[id] != null) return hexColor(BOT_COLORS[id])
  return '#5a6782'
}

export function cityCast() {
  return ROSTER.map(r => ({
    id: r.id,
    name: r.name,
    role: r.role,
    kind: r.kind,
    color: botColor(r.id),
    home: r.id === HY_ID ? 'home' : (LANDMARK_HOME[r.id] || 'cafe'),
    isHero: r.id === HY_ID,
  }))
}

export function cityBots() {
  return cityCast().filter(p => !p.isHero)
}

export function heroCast() {
  return cityCast().find(p => p.isHero)
}

export function botsAt(landmarkId) {
  return cityBots().filter(p => p.home === landmarkId)
}

export function personById(id) {
  return cityCast().find(p => p.id === id) || null
}
