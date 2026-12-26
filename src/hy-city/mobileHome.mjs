// 手機版 HY City 首頁路由：<768 預設日景，桌面維持既有首頁。
import { weekdayUtc } from './time.mjs'

export const MOBILE_MAX = 767
export const CITY_TABS = [
  { id: 'day', label: '日景' },
  { id: 'week', label: '本週' },
  { id: 'calendar', label: '行事曆' },
]

export const MORE_LINKS = [
  { to: '/home', label: '總覽' },
  { to: '/obsidian', label: '第二大腦' },
  { to: '/bot-office', label: 'Bot Office' },
  { to: '/goals', label: '人生目標' },
  { to: '/settings', label: '系統設定' },
  { to: '/life-island', label: 'HY Life 島' },
  { to: '/ai-army', label: 'AI 軍團' },
  { to: '/strategy', label: '戰略盤' },
  { to: '/line/hy', label: 'HY' },
  { to: '/line/family', label: '小因' },
  { to: '/line/950157', label: '950157' },
  { to: '/line/sam', label: 'Sam' },
]

export function isMobileWidth(width) {
  return Number(width) < 768
}

export function defaultHomePath(width) {
  return isMobileWidth(width) ? '/hy-city' : '/life-island'
}

export function parseCityTab(pathname = '', search = '') {
  const raw = String(search || '')
  const params = new URLSearchParams(raw.startsWith('?') ? raw.slice(1) : raw)
  const query = params.get('tab')
  if (query === 'day' || query === 'week' || query === 'calendar') return query
  const match = String(pathname || '').match(/\/hy-city\/(day|week|calendar)\/?$/)
  if (match) return match[1]
  return 'day'
}

export function cityTabPath(tab = 'day') {
  const id = tab === 'week' || tab === 'calendar' ? tab : 'day'
  return id === 'day' ? '/hy-city' : `/hy-city?tab=${id}`
}

export function formatMobileDate(ymd) {
  const w = ['日', '一', '二', '三', '四', '五', '六'][weekdayUtc(ymd)]
  const month = Number(String(ymd).slice(5, 7))
  const day = Number(String(ymd).slice(8, 10))
  return `${month}/${day} (${w})`
}

export function locationCapsule(landmarkName) {
  const place = String(landmarkName || '市政廳').trim() || '市政廳'
  return `HY · 在${place}`
}

export function hideGlobalBottomNav({ width, pathname } = {}) {
  return isMobileWidth(width) && String(pathname || '').startsWith('/hy-city')
}
