import { avatarUrl } from '../botRoster'
import { botColor, personById } from './cast.mjs'
import { EXPRESSION_LABEL } from './mood.mjs'

const EXPR_SHORT = { happy: '開', focus: '專', busy: '忙', idle: '閒' }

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
        <i className="hc-expr" data-e={expression} aria-label={EXPRESSION_LABEL[expression] || '開心'}>
          {compact ? (EXPR_SHORT[expression] || '開') : (EXPRESSION_LABEL[expression] || '開心')}
        </i>
      )}
      {umbrella && <i className="hc-umbrella" aria-hidden="true" />}
      {ping && <b className="hc-ping" aria-label="有新動態">!</b>}
    </span>
  )
}

export function PlaceIcon({ landmark, size = 14 }) {
  const fill = {
    home: '#E8A04A', lab: '#2D85F7', care: '#3CB8A8', gym: '#F63898', cafe: '#E07A6A',
    park: '#5AAA7A', dojo: '#C4A060', finance: '#2C4A6E', biz: '#F39825', hall: '#7E9F77',
  }[landmark] || '#7E9F77'
  return (
    <svg className="hc-place-icon" width={size} height={size} viewBox="0 0 8 8" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="1" y="3" width="6" height="4" fill={fill} />
      <rect x="2" y="1" width="4" height="2" fill={fill} />
      <rect x="3" y="5" width="2" height="2" fill="#FFFDF9" />
    </svg>
  )
}
