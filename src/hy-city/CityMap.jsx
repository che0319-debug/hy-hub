import { LANDMARKS } from './landmarks.mjs'
import { botsAt } from './cast.mjs'
import { landmarkHasPing } from './activity.mjs'
import PixelSprite from './PixelSprite'

const MAP_SRC = `${import.meta.env.BASE_URL}hy-city/map-base.jpg`

function pathPoints(ids) {
  return (ids || []).map(id => {
    const lm = LANDMARKS.find(l => l.id === id) || LANDMARKS[0]
    return `${lm.anchor[0]},${lm.anchor[1]}`
  }).join(' ')
}

export default function CityMap({
  hero, trail, weather, festival, activity, selected, suggested, compact = false,
  visitCounts = null, onPickLandmark, onPickBot,
}) {
  const raining = !!weather?.raining
  return (
    <div className={'hc-map' + (compact ? ' is-mini' : '') + (raining ? ' is-rain' : '')} role="application" aria-label="HY City 等角地圖">
      <img className="hc-map-base" src={MAP_SRC} alt="" />
      {raining && <div className="hc-rain" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 17) % 100}%`, animationDelay: `${(i % 6) * 0.18}s` }} />)}</div>}
      {festival && !compact && <div className="hc-fest">{festival.name}</div>}
      <svg className="hc-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {trail?.length > 1 && <polyline className="hc-trail" fill="none" points={pathPoints(trail)} />}
        {suggested?.length > 1 && <polyline className="hc-suggest" fill="none" points={pathPoints(suggested)} />}
      </svg>
      {LANDMARKS.map(lm => {
        const ping = landmarkHasPing(activity, lm.id)
        const residents = botsAt(lm.id).slice(0, compact ? 1 : 2)
        const visits = visitCounts?.[lm.id]
        return (
          <button
            key={lm.id}
            type="button"
            className={'hc-bldg' + (selected === lm.id ? ' is-sel' : '') + (ping ? ' has-ping' : '')}
            style={{ left: `${lm.label[0]}%`, top: `${lm.label[1]}%` }}
            onClick={() => onPickLandmark?.(lm.id)}
          >
            <span className="hc-bldg-name">{lm.short}{visits ? ` ×${visits}` : ''}</span>
            {ping && !compact && <b className="hc-ping" aria-label="建築有新動態">!</b>}
          </button>
        )
      })}
      {!compact && LANDMARKS.map(lm => {
        const residents = botsAt(lm.id).slice(0, 2)
        return residents.map((bot, i) => (
          <button
            key={bot.id}
            type="button"
            className="hc-resident"
            style={{ left: `${lm.anchor[0] + i * 4.2}%`, top: `${lm.anchor[1] + 2}%` }}
            onClick={() => onPickBot?.(bot.id)}
            aria-label={bot.name}
          >
            <PixelSprite id={bot.id} name={bot.name} size={28} />
          </button>
        ))
      })}
      {hero && !compact && (() => {
        const lm = LANDMARKS.find(l => l.id === hero.landmark) || LANDMARKS[0]
        return (
          <button
            type="button"
            className="hc-hero"
            style={{ left: `${Math.min(88, lm.anchor[0] + 8)}%`, top: `${lm.anchor[1] - 12}%` }}
            onClick={() => onPickLandmark?.(lm.id)}
          >
            <PixelSprite id="hy" name="HY" size={40} umbrella={raining} selected />
            <span className="hc-bubble">現在：{hero.action}</span>
          </button>
        )
      })()}
    </div>
  )
}
