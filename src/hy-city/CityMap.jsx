import { LANDMARKS } from './landmarks.mjs'
import { botsAt } from './cast.mjs'
import { landmarkHasPing } from './activity.mjs'
import PixelSprite from './PixelSprite'

function iso(col, row) {
  const x = (col - row) * 34 + 180
  const y = (col + row) * 18 + 36
  return { x, y }
}

export default function CityMap({
  hero, trail, weather, festival, activity, selected, suggested, onPickLandmark, onPickBot,
}) {
  const raining = !!weather?.raining
  const sunny = !!weather?.sunny
  return (
    <div className={'hc-map' + (raining ? ' is-rain' : '') + (sunny ? ' is-sun' : '') + (festival ? ' is-fest' : '')} role="application" aria-label="HY City 等角地圖">
      {sunny && <div className="hc-sun" aria-hidden="true" />}
      {raining && <div className="hc-rain" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ left: `${(i * 17) % 100}%`, animationDelay: `${(i % 6) * 0.18}s` }} />)}</div>}
      {festival && <div className="hc-fest" aria-hidden="true">{festival.name}</div>}
      <svg className="hc-iso" viewBox="0 0 360 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        {Array.from({ length: 7 }, (_, row) => Array.from({ length: 7 }, (_, col) => {
          const { x, y } = iso(col, row)
          return <polygon key={`${col}-${row}`} points={`${x},${y} ${x + 34},${y + 18} ${x},${y + 36} ${x - 34},${y + 18}`} className={(col + row) % 2 ? 'hc-tile is-b' : 'hc-tile'} />
        }))}
        {trail.length > 1 && (
          <polyline
            className="hc-trail"
            fill="none"
            points={trail.map(id => {
              const lm = LANDMARKS.find(l => l.id === id)
              const p = iso(lm.col, lm.row)
              return `${p.x},${p.y + 14}`
            }).join(' ')}
          />
        )}
        {suggested?.length > 1 && (
          <polyline
            className="hc-suggest"
            fill="none"
            points={suggested.map(id => {
              const lm = LANDMARKS.find(l => l.id === id)
              const p = iso(lm.col, lm.row)
              return `${p.x},${p.y + 14}`
            }).join(' ')}
          />
        )}
      </svg>
      {LANDMARKS.map(lm => {
        const p = iso(lm.col, lm.row)
        const ping = landmarkHasPing(activity, lm.id)
        const residents = botsAt(lm.id).slice(0, 3)
        return (
          <button
            key={lm.id}
            type="button"
            className={'hc-bldg' + (selected === lm.id ? ' is-sel' : '') + (ping ? ' has-ping' : '')}
            style={{ left: `${(p.x / 360) * 100}%`, top: `${((p.y + 10) / 260) * 100}%` }}
            onClick={() => onPickLandmark(lm.id)}
          >
            <span className={'hc-house hc-house-' + lm.id}>
              <i className="hc-roof" />
              <i className="hc-wall" />
            </span>
            <span className="hc-bldg-name">{lm.short}</span>
            {ping && <b className="hc-ping" aria-label="建築有新動態">!</b>}
            <span className="hc-residents">
              {residents.map(bot => (
                <span
                  key={bot.id}
                  className="hc-resident"
                  onClick={e => { e.stopPropagation(); onPickBot(bot.id) }}
                  onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); onPickBot(bot.id) } }}
                  role="button"
                  tabIndex={0}
                >
                  <PixelSprite id={bot.id} name={bot.name} size={20} ping={false} />
                </span>
              ))}
            </span>
          </button>
        )
      })}
      {hero && (() => {
        const lm = LANDMARKS.find(l => l.id === hero.landmark) || LANDMARKS[0]
        const p = iso(lm.col, lm.row)
        return (
          <button
            type="button"
            className="hc-hero"
            style={{ left: `${((p.x + 22) / 360) * 100}%`, top: `${((p.y - 18) / 260) * 100}%` }}
            onClick={() => onPickLandmark(lm.id)}
          >
            <PixelSprite id="hy" name="HY" size={36} umbrella={raining} selected />
            <span className="hc-bubble">{hero.action}</span>
          </button>
        )
      })()}
    </div>
  )
}
