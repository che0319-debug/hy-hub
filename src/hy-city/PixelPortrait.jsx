import { avatarUrl } from '../botRoster'
import { botColor, personById } from './cast.mjs'
import { EXPRESSION_LABEL } from './mood.mjs'
import { NPC_MOOD_LABEL, NPC_MOOD_SHORT } from './npcStage.mjs'

const EXPR_SHORT = { happy: '開', focus: '專', busy: '忙', idle: '閒', ...NPC_MOOD_SHORT }
const EXPR_LABEL = { ...EXPRESSION_LABEL, ...NPC_MOOD_LABEL }

export default function PixelPortrait({
  id, name, size = 48, expression = 'happy', umbrella = false, selected = false, ping = false,
  showExpr = true,
}) {
  const person = personById(id)
  const label = name || person?.name || id
  const ring = botColor(id)
  const compact = size < 36
  return (
    <span
      className={'hc-portrait' + (selected ? ' is-sel' : '')}
      style={{ width: size, height: size, '--hc-ring': ring }}
      title={label}
      data-expression={expression}
      data-id={id}
    >
      <img src={avatarUrl(id)} alt="" width={size} height={size} />
      {showExpr && (
        <i className="hc-expr" data-e={expression} aria-label={EXPR_LABEL[expression] || '開心'}>
          {compact ? (EXPR_SHORT[expression] || '開') : (EXPR_LABEL[expression] || '開心')}
        </i>
      )}
      {umbrella && <i className="hc-umbrella" aria-hidden="true" />}
      {ping && <b className="hc-ping" aria-label="有新動態">!</b>}
    </span>
  )
}

const CAT_FILL = {
  work: '#6D8D66', gym: '#C47A6A', food: '#C4A060', care: '#3CB8A8',
  home: '#DF7A5E', move: '#5A7A9A', read: '#8A6A40', rest: '#7E9F77', note: '#7E9F77',
}

export function categoryOfLandmark(landmark, title = '') {
  const t = String(title || '')
  if (/飛|航班|機場|出國|高鐵|火車|移動/.test(t)) return 'move'
  if (/閱讀|讀書/.test(t)) return 'read'
  if (/吃|餐|飯|午餐|晚餐/.test(t) || landmark === 'cafe') return 'food'
  if (landmark === 'care' || /保養|skin/i.test(t)) return 'care'
  if (landmark === 'gym') return 'gym'
  if (landmark === 'home') return 'home'
  if (landmark === 'lab' || landmark === 'biz' || landmark === 'finance') return 'work'
  if (landmark === 'park' || landmark === 'dojo') return 'rest'
  return 'note'
}

export function PlaceIcon({ landmark, category, title, size = 14 }) {
  const cat = category || categoryOfLandmark(landmark, title)
  const fill = CAT_FILL[cat] || '#7E9F77'
  return (
    <svg className="hc-place-icon" width={size} height={size} viewBox="0 0 8 8" aria-hidden="true" shapeRendering="crispEdges">
      {cat === 'work' && (
        <>
          <rect x="1" y="1" width="6" height="4" fill={fill} />
          <rect x="2" y="2" width="4" height="2" fill="#FFFDF9" />
          <rect x="3" y="5" width="2" height="1" fill={fill} />
          <rect x="2" y="6" width="4" height="1" fill={fill} />
        </>
      )}
      {cat === 'gym' && (
        <>
          <rect x="0" y="3" width="2" height="2" fill={fill} />
          <rect x="6" y="3" width="2" height="2" fill={fill} />
          <rect x="2" y="3.5" width="4" height="1" fill={fill} />
        </>
      )}
      {cat === 'food' && (
        <>
          <rect x="1" y="3" width="6" height="3" fill={fill} />
          <rect x="2" y="2" width="4" height="1" fill={fill} />
          <rect x="3" y="6" width="2" height="1" fill={fill} />
        </>
      )}
      {cat === 'care' && (
        <>
          <rect x="3" y="1" width="2" height="6" fill={fill} />
          <rect x="1" y="3" width="6" height="2" fill={fill} />
        </>
      )}
      {cat === 'home' && (
        <>
          <rect x="1" y="3" width="6" height="4" fill={fill} />
          <rect x="2" y="1" width="4" height="2" fill={fill} />
          <rect x="3" y="5" width="2" height="2" fill="#FFFDF9" />
        </>
      )}
      {cat === 'move' && (
        <>
          <rect x="1" y="2" width="6" height="3" fill={fill} />
          <rect x="2" y="5" width="1" height="1" fill="#3A342E" />
          <rect x="5" y="5" width="1" height="1" fill="#3A342E" />
        </>
      )}
      {cat === 'read' && (
        <>
          <rect x="1" y="1" width="3" height="6" fill={fill} />
          <rect x="4" y="1" width="3" height="6" fill="#C4A060" />
        </>
      )}
      {(cat === 'rest' || cat === 'note') && (
        <>
          <rect x="1" y="3" width="6" height="4" fill={fill} />
          <rect x="2" y="1" width="4" height="2" fill={fill} />
          <rect x="3" y="5" width="2" height="2" fill="#FFFDF9" />
        </>
      )}
    </svg>
  )
}

export function BotBadge({ botId, name }) {
  const person = personById(botId)
  const label = name || person?.name || botId || 'HY'
  return (
    <span className="hc-botbadge" title={label} style={{ '--hc-ring': botColor(botId) }}>
      <img src={avatarUrl(botId || 'hy')} alt="" />
      <i>{label}</i>
    </span>
  )
}
