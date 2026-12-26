// HY City 角色：直接讀全站名冊與 Life 島代表色，不另創第 17 位 Bot。
// 主角是 HY；其餘名冊成員都是城裡的小人。HY City 像素立繪用暖亮色，避免黑剪影。
import { ROSTER } from '../botRoster.js'
import { BOT_COLORS, WADE_LOOK } from '../life-island/bots.js'

export const HY_ID = 'hy'

export const LANDMARK_HOME = {
  p950157: 'lab', cw: 'lab', tiffany: 'lab', frank: 'lab', terry: 'lab',
  vita: 'care',
  wade: 'gym',
  emma: 'cafe',
  ale: 'park',
  jianxin: 'dojo',
  xiaoyin: 'home',
  buffett: 'finance',
  sam: 'biz', nana: 'biz',
  atlas: 'hall', claude: 'lab', gpt: 'lab', grokbuild: 'lab',
}

// HY City 專用暖亮代表色：對齊 Life 島色系，但 HY／阿樂／Emma／劍心不再用純黑。
export const CITY_LOOK = {
  hy: { body: '#E8A04A', accent: '#F59312', hair: '#3B2A22', cloth: '#3F6B4A', skin: '#F3C7A4' },
  p950157: { body: '#2D85F7', accent: '#1E5FBF', hair: '#1E3A5F', cloth: '#2D85F7', skin: '#F0C2A0' },
  xiaoyin: { body: '#F63898', accent: '#C41E72', hair: '#5A2A3A', cloth: '#F63898', skin: '#F6CDB0' },
  sam: { body: '#F39825', accent: '#C46A10', hair: '#3A2A18', cloth: '#F39825', skin: '#F0C2A0' },
  nana: { body: '#F39825', accent: '#E07A18', hair: '#C46A20', cloth: '#F6B15A', skin: '#F6CDB0' },
  wade: { body: '#F63898', accent: '#C41E72', hair: '#4A3028', cloth: '#F63898', skin: '#F0C2A0' },
  vita: { body: '#3CB8A8', accent: '#2A8A7E', hair: '#3D5A4A', cloth: '#3CB8A8', skin: '#F6CDB0' },
  buffett: { body: '#2C4A6E', accent: '#1C334C', hair: '#2C3A4A', cloth: '#2C4A6E', skin: '#F0C2A0' },
  emma: { body: '#E07A6A', accent: '#C45A4A', hair: '#6A3A2A', cloth: '#E07A6A', skin: '#F6CDB0' },
  jianxin: { body: '#C4A060', accent: '#8A6A30', hair: '#3A2A18', cloth: '#C4A060', skin: '#F0C2A0' },
  ale: { body: '#5AAA7A', accent: '#3A7A54', hair: '#2A4A3A', cloth: '#5AAA7A', skin: '#F6CDB0' },
  atlas: { body: '#5A6782', accent: '#3A4558', hair: '#2A3140', cloth: '#5A6782', skin: '#F0C2A0' },
  cw: { body: '#2D85F7', accent: '#1E5FBF', hair: '#1E3A5F', cloth: '#2D85F7', skin: '#F0C2A0' },
  tiffany: { body: '#2D85F7', accent: '#1E5FBF', hair: '#1E3A5F', cloth: '#5AA0F8', skin: '#F6CDB0' },
  frank: { body: '#2D85F7', accent: '#1E5FBF', hair: '#1E3A5F', cloth: '#2D85F7', skin: '#F0C2A0' },
  terry: { body: '#2D85F7', accent: '#1E5FBF', hair: '#1E3A5F', cloth: '#4A96F6', skin: '#F0C2A0' },
  claude: { body: '#FF8A1F', accent: '#C45A10', hair: '#5A3010', cloth: '#FF8A1F', skin: '#F0C2A0' },
  gpt: { body: '#9BD62C', accent: '#6A9A18', hair: '#3A5A10', cloth: '#9BD62C', skin: '#F0C2A0' },
  grokbuild: { body: '#8A93A3', accent: '#5A6270', hair: '#2B2D33', cloth: '#C5CAD3', skin: '#F0C2A0' },
}

export function hexColor(n) {
  return '#' + (Number(n) >>> 0).toString(16).padStart(6, '0')
}

export function botColor(id) {
  if (CITY_LOOK[id]?.body) return CITY_LOOK[id].body
  if (id === 'wade') return hexColor(WADE_LOOK.body)
  const kind = ROSTER.find(r => r.id === id)?.kind || id
  if (BOT_COLORS[kind] != null) return hexColor(BOT_COLORS[kind])
  if (BOT_COLORS[id] != null) return hexColor(BOT_COLORS[id])
  return '#5a6782'
}

export function cityLook(id) {
  return CITY_LOOK[id] || { body: botColor(id), accent: botColor(id), hair: '#3B2A22', cloth: botColor(id), skin: '#F3C7A4' }
}

export function cityCast() {
  return ROSTER.map(r => ({
    id: r.id,
    name: r.name,
    role: r.role,
    kind: r.kind,
    color: botColor(r.id),
    home: r.id === HY_ID ? 'hall' : (LANDMARK_HOME[r.id] || 'hall'),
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

export const MAP_RESIDENTS = ['xiaoyin', 'p950157', 'vita', 'wade', 'emma', 'ale', 'jianxin', 'buffett', 'sam']
