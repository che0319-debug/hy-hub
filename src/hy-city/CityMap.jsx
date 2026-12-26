import { useEffect, useRef, useState } from 'react'
import { LANDMARKS, landmarkById } from './landmarks.mjs'
import { MAP_RESIDENTS, personById } from './cast.mjs'
import PixelPortrait from './PixelPortrait'

const MAP_SRC = `${import.meta.env.BASE_URL}hy-city/map-base.jpg`

export { MAP_SRC }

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

function labelPos(lm, compact) {
  if (!compact) return lm.label
  if (lm.id === 'park') return [44.5, 58.5]
  if (lm.id === 'finance') return [63.5, 70.5]
  return lm.label
}

function heroBubble(hero) {
  const title = String(hero?.event?.title || hero?.action || '')
  if (/開發|HY City/i.test(title) || hero?.landmark === 'lab') return '💻 開發中'
  if (/skin|保養/i.test(title) || hero?.landmark === 'care') return `✨ ${title.replace(/^.*?(skin\s*bar|保養).*$/i, '$1') || '保養'}`
  if (hero?.moving) return '🚶 巡遊中'
  if (hero?.event?.title) {
    const t = hero.event.title
    return t.length > 8 ? t.slice(0, 8) : t
  }
  return '🚶 巡遊中'
}

export default function CityMap({
  hero, trail, trailStops = [], weather, festival, selected, compact = false,
  visitCounts = null, pingIds = [], wishPin = null, expression = 'happy',
  walking = false, onPickLandmark, onPickBot, onPickPing, mapSrc = null,
}) {
  const raining = !!weather?.raining
  const pingSet = new Set(pingIds || [])
  const [heroPos, setHeroPos] = useState(() => (hero ? standOf(hero.landmark) : [50, 50]))
  const posRef = useRef(heroPos)
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches

  useEffect(() => {
    if (!hero || compact) return
    const target = standOf(hero.landmark)
    if (!walking || reduceMotion) {
      posRef.current = target
      setHeroPos(target)
      return
    }
    let raf
    let t0 = performance.now()
    const from = posRef.current || target
    const tick = now => {
      const elapsed = now - t0
      const arrive = Math.min(1, elapsed / 1400)
      const ease = 1 - (1 - arrive) ** 2
      const orbit = arrive >= 1 ? (elapsed - 1400) / 2200 : 0
      const x = from[0] + (target[0] - from[0]) * ease + (arrive >= 1 ? Math.cos(orbit) * 2.3 : 0)
      const y = from[1] + (target[1] - from[1]) * ease + (arrive >= 1 ? Math.sin(orbit * 0.9) * 1.5 : 0)
      const next = [x, y]
      posRef.current = next
      setHeroPos(next)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [hero?.landmark, compact, walking, reduceMotion])

  return (
    <div className={'hc-map' + (compact ? ' is-mini' : '') + (raining ? ' is-rain' : '')} role="application" aria-label="HY City 等角地圖">
      <img className="hc-map-base" src={mapSrc || MAP_SRC} alt="" />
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
        const [lx, ly] = labelPos(lm, compact)
        return (
          <button
            key={lm.id}
            type="button"
            className={'hc-bldg' + (selected === lm.id ? ' is-sel' : '') + (ping ? ' has-ping' : '')}
            style={{ left: `${lx}%`, top: `${ly}%` }}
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
      {!compact && MAP_RESIDENTS.filter(id => id !== 'hy').map(botId => {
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
            aria-label={`${bot.name}，${bot.role || '在城裡'}`}
            title={`${bot.name} · ${bot.role || ''}`}
          >
            <PixelPortrait id={bot.id} name={bot.name} size={32} showExpr={false} expression={expression === 'busy' ? 'focus' : 'happy'} />
          </button>
        )
      })}
      {hero && !compact && (() => {
        const [x, y] = heroPos
        return (
          <button
            type="button"
            className={'hc-hero' + (walking && !reduceMotion ? ' is-walking' : '')}
            style={{ left: `${Math.min(92, Math.max(8, x))}%`, top: `${Math.min(92, Math.max(10, y))}%` }}
            onClick={() => onPickLandmark?.(hero.landmark)}
          >
            <span className="hc-bubble is-tiny">{heroBubble(hero)}</span>
            <PixelPortrait id="hy" name="HY" size={34} umbrella={raining} selected showExpr={false} expression={expression} />
          </button>
        )
      })()}
    </div>
  )
}
