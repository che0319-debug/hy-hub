import { LANDMARKS, landmarkById } from './landmarks.mjs'
import { MAP_RESIDENTS, personById } from './cast.mjs'
import PixelPortrait from './PixelPortrait'
import { EXPRESSION_LABEL } from './mood.mjs'

const MAP_SRC = `${import.meta.env.BASE_URL}hy-city/map-base.jpg`

function standOf(id) {
  const lm = landmarkById(id)
  return lm.stand || lm.label
}

function pathPoints(ids) {
  return (ids || []).map(id => {
    const [x, y] = standOf(id)
    return `${x},${y}`
  }).join(' ')
}

export default function CityMap({
  hero, trail, trailStops = [], weather, festival, selected, compact = false,
  visitCounts = null, pingIds = [], wishPin = null, expression = 'happy',
  onPickLandmark, onPickBot, onPickPing,
}) {
  const raining = !!weather?.raining
  const pingSet = new Set(pingIds || [])
  return (
    <div className={'hc-map' + (compact ? ' is-mini' : '') + (raining ? ' is-rain' : '')} role="application" aria-label="HY City 等角地圖">
      <img className="hc-map-base" src={MAP_SRC} alt="" />
      {raining && <div className="hc-rain" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 17) % 100}%`, animationDelay: `${(i % 6) * 0.18}s` }} />)}</div>}
      {festival && !compact && <div className="hc-fest">{festival.name}</div>}
      <svg className="hc-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {trail?.length > 1 && <polyline className="hc-trail" fill="none" points={pathPoints(trail)} />}
      </svg>
      {!compact && (trailStops || []).map((stop, i) => {
        const [x, y] = standOf(stop.landmark)
        return (
          <span key={`${stop.landmark}-${stop.start}-${i}`} className="hc-trail-stamp" style={{ left: `${x}%`, top: `${Math.max(8, y - 7)}%` }}>
            {stop.start}
          </span>
        )
      })}
      {LANDMARKS.map(lm => {
        const ping = pingSet.has(lm.id)
        const visits = visitCounts?.[lm.id]
        return (
          <button
            key={lm.id}
            type="button"
            className={'hc-bldg' + (selected === lm.id ? ' is-sel' : '') + (ping ? ' has-ping' : '')}
            style={{ left: `${lm.label[0]}%`, top: `${lm.label[1]}%` }}
            onClick={() => (ping ? onPickPing?.(lm.id) : onPickLandmark?.(lm.id))}
          >
            <span className="hc-bldg-name">{lm.short}{visits ? ` ×${visits}` : ''}</span>
            {ping && !compact && <b className="hc-ping" aria-label={`${lm.short}有新動態`}>!</b>}
          </button>
        )
      })}
      {wishPin && (() => {
        const lm = landmarkById(wishPin)
        return (
          <div className="hc-wishpin" style={{ left: `${lm.label[0]}%`, top: `${Math.max(8, lm.label[1] - 10)}%` }} aria-label="許願目標">
            <i />
            <span>目標</span>
          </div>
        )
      })()}
      {!compact && MAP_RESIDENTS.map(botId => {
        const bot = personById(botId)
        if (!bot) return null
        const lm = landmarkById(bot.home)
        const [x, y] = lm.stand
        return (
          <button
            key={bot.id}
            type="button"
            className="hc-resident"
            style={{ left: `${x - 4.6}%`, top: `${Math.min(94, y + 1.2)}%` }}
            onClick={() => onPickBot?.(bot.id)}
            aria-label={bot.name}
          >
            <PixelPortrait id={bot.id} name={bot.name} size={26} expression={expression === 'busy' ? 'focus' : 'happy'} />
          </button>
        )
      })}
      {hero && !compact && (() => {
        const [x, y] = standOf(hero.landmark)
        return (
          <button
            type="button"
            className="hc-hero"
            style={{ left: `${Math.min(90, x + 4.5)}%`, top: `${y}%` }}
            onClick={() => onPickLandmark?.(hero.landmark)}
          >
            <PixelPortrait id="hy" name="HY" size={36} umbrella={raining} selected expression={expression} />
            <span className="hc-bubble">現在：{hero.action}</span>
            <span className="hc-moodtag">{EXPRESSION_LABEL[expression] || '開心'}</span>
          </button>
        )
      })()}
    </div>
  )
}
