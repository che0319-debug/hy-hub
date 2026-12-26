import { cityLook, personById } from './cast.mjs'

const PX = 4

function rects(list, fill) {
  return list.map(([x, y, w = 1, h = 1], i) => (
    <rect key={`${fill}-${i}-${x}-${y}`} x={x * PX} y={y * PX} width={w * PX} height={h * PX} fill={fill} />
  ))
}

function faceBits(expression, skin, ink = '#3A2A22') {
  if (expression === 'happy') {
    return (
      <>
        {rects([[5, 8, 2, 1], [9, 8, 2, 1]], ink)}
        {rects([[6, 11, 4, 1], [5, 10, 1, 1], [10, 10, 1, 1]], '#C45A4A')}
        {rects([[4, 10, 1, 1], [11, 10, 1, 1]], '#F0A090')}
      </>
    )
  }
  if (expression === 'focus') {
    return (
      <>
        {rects([[5, 8, 2, 2], [9, 8, 2, 2]], ink)}
        {rects([[5, 8, 2, 1], [9, 8, 2, 1]], '#fff')}
        {rects([[6, 11, 4, 1]], ink)}
      </>
    )
  }
  if (expression === 'busy') {
    return (
      <>
        {rects([[5, 8, 2, 1], [9, 8, 2, 1]], ink)}
        {rects([[4, 7, 3, 1], [9, 7, 3, 1]], ink)}
        {rects([[7, 11, 2, 1]], ink)}
        {rects([[12, 6, 1, 2]], '#7EC8E3')}
      </>
    )
  }
  return (
    <>
      {rects([[5, 9, 2, 1], [9, 9, 2, 1]], ink)}
      {rects([[6, 11, 4, 1]], '#C47A6A')}
    </>
  )
}

function accessory(id, look) {
  if (id === 'hy') return <>{rects([[4, 8, 8, 1]], '#3A2A22')}{rects([[12, 4, 2, 2]], look.accent)}</>
  if (id === 'p950157') return rects([[3, 13, 10, 1]], '#D6E8FF')
  if (id === 'xiaoyin') return rects([[2, 12, 2, 3], [12, 12, 2, 3]], look.accent)
  if (id === 'wade') return rects([[2, 14, 3, 2], [11, 14, 3, 2]], '#F6C1D8')
  if (id === 'vita') return rects([[11, 3, 3, 2]], '#8FDB8A')
  if (id === 'buffett') return rects([[4, 8, 8, 1]], '#D6E4F0')
  if (id === 'sam') return rects([[12, 13, 3, 3]], '#8A5A20')
  if (id === 'nana') return rects([[1, 4, 3, 3], [12, 4, 3, 3]], look.accent)
  if (id === 'emma') return rects([[12, 12, 3, 4]], '#F2E8D5')
  if (id === 'jianxin') return rects([[13, 8, 1, 8]], '#8A6A30')
  if (id === 'ale') return rects([[11, 13, 4, 3]], '#3A2A22')
  return null
}

export default function PixelPortrait({
  id, name, size = 48, expression = 'happy', umbrella = false, selected = false, ping = false, bust = false,
}) {
  const look = cityLook(id)
  const person = personById(id)
  const label = name || person?.name || id
  const h = bust ? 16 : 20
  return (
    <span
      className={'hc-portrait' + (selected ? ' is-sel' : '') + (bust ? ' is-bust' : '')}
      style={{ width: size, height: Math.round(size * (h / 16)) }}
      title={label}
      data-expression={expression}
      data-id={id}
    >
      <svg viewBox={`0 0 ${16 * PX} ${h * PX}`} width="100%" height="100%" aria-hidden="true" shapeRendering="crispEdges">
        {rects([[5, 1, 6, 2], [4, 2, 8, 3]], look.hair)}
        {rects([[4, 5, 8, 7]], look.skin)}
        {rects([[3, 6, 1, 4], [12, 6, 1, 4]], look.skin)}
        {faceBits(expression, look.skin)}
        {rects([[5, 12, 6, 1]], look.skin)}
        {rects([[3, 13, 10, bust ? 3 : 5]], look.cloth)}
        {rects([[2, 14, 2, 3], [12, 14, 2, 3]], look.cloth)}
        {!bust && rects([[5, 18, 2, 2], [9, 18, 2, 2]], '#3A342E')}
        {accessory(id, look)}
        {umbrella && rects([[10, 0, 6, 1], [12, 1, 2, 3]], '#7A7168')}
      </svg>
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
