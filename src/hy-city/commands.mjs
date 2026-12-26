// 文字控制主角：去喝咖啡、在家放空等。
import { inferLandmark } from './landmarks.mjs'

export function parseHeroCommand(text) {
  const raw = String(text || '').trim()
  if (!raw) return null
  const hoursMatch = raw.match(/(\d+(?:\.\d+)?)\s*小時/)
  const hours = hoursMatch ? Number(hoursMatch[1]) : null
  const minutes = hours ? Math.round(hours * 60) : (raw.match(/(\d+)\s*分/) ? Number(raw.match(/(\d+)\s*分/)[1]) : 60)

  if (/許願|想要|希望/.test(raw) && !/去|到|在家/.test(raw)) {
    return { type: 'wish', title: raw.replace(/^(我想|我要|許願)/, '').trim() || raw, minutes, landmark: inferLandmark(raw) }
  }
  if (/咖啡|手沖/.test(raw)) return { type: 'move', title: raw, landmark: 'cafe', action: '喝手沖咖啡', minutes }
  if (/放空|休息|在家/.test(raw)) return { type: 'move', title: raw, landmark: 'home', action: hours ? `在家放空 ${hours} 小時` : '在家放空', minutes, hours }
  if (/健身|運動/.test(raw)) return { type: 'move', title: raw, landmark: 'gym', action: '活動身體', minutes }
  if (/吃|午餐|晚餐|輕食/.test(raw)) return { type: 'move', title: raw, landmark: 'bistro', action: '去吃飯', minutes }
  if (/工研院|上班|實驗室/.test(raw)) return { type: 'move', title: raw, landmark: 'lab', action: '前往工研院', minutes }
  if (/財務|金融|副業/.test(raw)) return { type: 'move', title: raw, landmark: 'plaza', action: '前往金融廣場', minutes }
  if (/散步|公園|街區/.test(raw)) return { type: 'move', title: raw, landmark: 'cafe', action: '在街區走走', minutes }
  return { type: 'move', title: raw, landmark: inferLandmark(raw), action: raw, minutes, hours }
}
