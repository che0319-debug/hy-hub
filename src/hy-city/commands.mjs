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
  if (/英文|英語/.test(raw)) return { type: 'move', title: raw, landmark: 'cafe', action: '練英文', minutes }
  if (/咖啡|手沖/.test(raw)) return { type: 'move', title: raw, landmark: 'cafe', action: '去英語咖啡廳', minutes }
  if (/放空|休息|在家/.test(raw)) return { type: 'move', title: raw, landmark: 'home', action: hours ? `在家放空 ${hours} 小時` : '在家放空', minutes, hours }
  if (/健身|運動|重訓/.test(raw)) return { type: 'move', title: raw, landmark: 'gym', action: '活動身體', minutes }
  if (/skin\s*bar|美膚|皮膚|護膚|醫美|聯安|健檢|保養|髮廊|理髮|營養|輕食/i.test(raw)) return { type: 'move', title: raw, landmark: 'care', action: '去保養館', minutes }
  if (/工研院|上班|實驗室|科技園/.test(raw)) return { type: 'move', title: raw, landmark: 'lab', action: '前往科技園', minutes }
  if (/財經|投資|市場|金融/.test(raw)) return { type: 'move', title: raw, landmark: 'finance', action: '前往金融塔', minutes }
  if (/事業|樂川|提案|商業/.test(raw)) return { type: 'move', title: raw, landmark: 'biz', action: '前往商業中心', minutes }
  if (/電影|休閒|出遊|湖畔|散步|公園/.test(raw)) return { type: 'move', title: raw, landmark: 'park', action: '在湖畔走走', minutes }
  if (/成長|修練/.test(raw)) return { type: 'move', title: raw, landmark: 'dojo', action: '去修練館', minutes }
  return { type: 'move', title: raw, landmark: inferLandmark(raw), action: raw, minutes, hours }
}
