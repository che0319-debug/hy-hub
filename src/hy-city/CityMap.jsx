import { useEffect, useMemo, useRef, useState } from 'react'
import { landmarkById } from './landmarks.mjs'
import { MAP_RESIDENTS, personById } from './cast.mjs'
import PixelPortrait from './PixelPortrait'
import { spotsOf, standOfSpot } from './scenes.mjs'
import {
  dailyMapLabel, resolveDailyMap, resolveWeeklyMap, weeklyMapLabel,
} from './mapSlot.mjs'
import { heroPresence } from './presence.mjs'
import { authHeaders } from '../auth'

const MAP_SRC = `${import.meta.env.BASE_URL}hy-city/map-base.jpg`
const API_BASE = import.meta.env.VITE_API_BASE || ''

const MOOD_BADGE = { busy: '忙碌', focus: '專注', idle: '放鬆', happy: '放鬆' }

function pathPoints(ids) {
  return (ids || []).map(id => {
    const [x, y] = standOfSpot(id)
    return `${x},${y}`
  }).join(' ')
}

function labelPos(spot, compact) {
  if (!compact) return spot.label
  if (spot.id === 'park') return [44.5, 58.5]
  if (spot.id === 'finance') return [63.5, 70.5]
  return spot.label
}

function heroBubble(hero) {
  return heroPresence(hero).bubble
}

export default function CityMap({
  hero, trail, trailStops = [], weather, festival, selected, compact = false,
  visitCounts = null, pingIds = [], wishPin = null, expression = 'happy',
  walking = false, onPickLandmark, onPickBot, onPickPing,
  visitedIds = null, heatEdges = [], stayNote = '', replay = null,
  showHero = true, highlightTrail = null,
  mapKind = 'day', mapDate = '', weekStart = '', locationCapsule = '',
  residentIds = null, mobileMap = false,
}) {
  const raining = !!weather?.raining
  const pingSet = new Set(pingIds || [])
  const spots = spotsOf()
  const visited = visitedIds ? new Set(visitedIds) : null
  const heroSpot = hero?.spot || hero?.landmark || spots[0]?.id
  const [heroPos, setHeroPos] = useState(() => standOfSpot(heroSpot))
  const posRef = useRef(heroPos)
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  const [generatedSrc, setGeneratedSrc] = useState('')
  const [showAllBots, setShowAllBots] = useState(false)

  useEffect(() => {
    let alive = true
    let objectUrl = ''
    const load = mapKind === 'week'
      ? resolveWeeklyMap({ weekStart: weekStart || mapDate, apiBase: API_BASE, baseUrl: import.meta.env.BASE_URL, headers: authHeaders() })
      : resolveDailyMap({ date: mapDate, apiBase: API_BASE, baseUrl: import.meta.env.BASE_URL, headers: authHeaders() })
    load.then(src => {
      if (!alive) {
        if (src && src.startsWith('blob:')) URL.revokeObjectURL(src)
        return
      }
      objectUrl = src.startsWith('blob:') ? src : ''
      setGeneratedSrc(src)
    }).catch(() => {
      if (alive) setGeneratedSrc('')
    })
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [mapKind, mapDate, weekStart])

  const replayPos = useMemo(() => {
    if (!replay?.path?.length) return null
    const path = replay.path
    if (path.length === 1) return standOfSpot(path[0])
    const t = Math.max(0, Math.min(1, replay.progress || 0))
    const scaled = t * (path.length - 1)
    const i = Math.min(path.length - 2, Math.floor(scaled))
    const local = scaled - i
    const a = standOfSpot(path[i])
    const b = standOfSpot(path[i + 1])
    return [a[0] + (b[0] - a[0]) * local, a[1] + (b[1] - a[1]) * local]
  }, [replay])

  useEffect(() => {
    if (!hero || (compact && !showHero)) return
    if (replayPos) {
      posRef.current = replayPos
      setHeroPos(replayPos)
      return
    }
    const target = standOfSpot(heroSpot)
    const moving = !!hero?.moving
    if (!walking || reduceMotion || !moving) {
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
      const x = from[0] + (target[0] - from[0]) * ease
      const y = from[1] + (target[1] - from[1]) * ease
      const next = [x, y]
      posRef.current = next
      setHeroPos(next)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [heroSpot, compact, walking, reduceMotion, replayPos, showHero, hero])

  const activeTrail = highlightTrail || trail
  const generated = !!generatedSrc
  const statusLabel = mapKind === 'week'
    ? weeklyMapLabel(generated, festival)
    : dailyMapLabel(mapDate, generated, festival)
  const visibleResidents = (() => {
    if (!mobileMap || showAllBots || !Array.isArray(residentIds)) return MAP_RESIDENTS.filter(id => id !== 'hy')
    return MAP_RESIDENTS.filter(id => id !== 'hy' && residentIds.includes(id))
  })()
  const residentSize = mobileMap ? 20 : 32
  const heroSize = mobileMap ? 21 : (compact ? 30 : 34)

  return (
    <div className={'hc-map' + (compact ? ' is-mini' : '') + (raining ? ' is-rain' : '')} role="application" aria-label="HY City 等角地圖">
      <img className="hc-map-base" src={generatedSrc || MAP_SRC} alt="" />
      {raining && <div className="hc-rain" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 17) % 100}%`, animationDelay: `${(i % 6) * 0.18}s` }} />)}</div>}
      {festival && !compact && <div className="hc-fest">{festival.name}</div>}

      <div className="hc-scenecap">
        <span className="hc-scenecap-btn">{statusLabel}</span>
      </div>
      {locationCapsule ? <span className="hc-m-loc is-on-map">{locationCapsule}</span> : null}
      {mobileMap && (
        <button
          type="button"
          className="hc-m-botoggle"
          onClick={() => setShowAllBots(v => !v)}
        >
          {showAllBots ? '只看今日 Bot' : '顯示全部 Bot'}
        </button>
      )}

      <svg className="hc-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {(heatEdges || []).map(edge => {
          const [x1, y1] = standOfSpot(edge.from)
          const [x2, y2] = standOfSpot(edge.to)
          const w = 1.1 + (edge.weight || 0.3) * 2.4
          const op = 0.35 + (edge.weight || 0.3) * 0.6
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              className="hc-heat"
              x1={x1} y1={y1} x2={x2} y2={y2}
              strokeWidth={w}
              opacity={op}
            />
          )
        })}
        {activeTrail?.length > 1 && <polyline className="hc-trail" fill="none" points={pathPoints(activeTrail)} />}
      </svg>
      {!compact && (trailStops || []).map((stop, i) => {
        if (mobileMap && stop.landmark === heroSpot) return null
        const [x, y] = standOfSpot(stop.landmark)
        return (
          <span key={`${stop.landmark}-${stop.start}-${i}`} className="hc-trail-stamp" style={{ left: `${Math.min(90, x + (mobileMap ? 8 : 0))}%`, top: `${Math.max(8, y - (mobileMap ? 16 : 7))}%` }}>
            {stop.start}
          </span>
        )
      })}
      {spots.map(spot => {
        const ping = pingSet.has(spot.id)
        const visits = visitCounts?.[spot.id]
        const [lx, ly] = labelPos(spot, compact)
        const dim = visited && !visited.has(spot.id)
        const glow = visited && visited.has(spot.id)
        return (
          <button
            key={spot.id}
            type="button"
            className={'hc-bldg' + (selected === spot.id ? ' is-sel' : '') + (ping ? ' has-ping' : '') + (dim ? ' is-dim' : '') + (glow ? ' is-glow' : '')}
            style={{ left: `${lx}%`, top: `${ly}%` }}
            onClick={() => (ping ? onPickPing?.(spot.id) : onPickLandmark?.(spot.id))}
          >
            <span className="hc-bldg-name">{spot.short}{visits ? ` ×${visits}` : ''}</span>
            {ping && !compact && <b className="hc-ping" aria-label={`${spot.short}有新動態`}>!</b>}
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
      {!compact && visibleResidents.map(botId => {
        const bot = personById(botId)
        if (!bot) return null
        const lm = landmarkById(bot.home)
        const [x, y] = lm.stand
        return (
          <button
            key={bot.id}
            type="button"
            className="hc-resident"
            style={{ left: `${x - 4.6}%`, top: `${Math.min(90, y + 1.2)}%` }}
            onClick={() => onPickBot?.(bot.id)}
            aria-label={`${bot.name}，${bot.role || '在城裡'}`}
            title={`${bot.name} · ${bot.role || ''}`}
          >
            <PixelPortrait id={bot.id} name={bot.name} size={residentSize} showExpr={false} expression={expression === 'busy' ? 'focus' : 'happy'} />
          </button>
        )
      })}
      {hero && showHero && (() => {
        const [x, y] = heroPos
        return (
          <button
            type="button"
            className={'hc-hero' + ((walking || replay?.playing) && !reduceMotion ? ' is-walking' : '')}
            style={{ left: `${Math.min(92, Math.max(8, x))}%`, top: `${Math.min(88, Math.max(12, y))}%` }}
            onClick={() => onPickLandmark?.(heroSpot)}
          >
            <span className="hc-bubble is-tiny">{stayNote || heroBubble(hero)}</span>
            <PixelPortrait id="hy" name="HY" size={heroSize} umbrella={raining} selected showExpr={!mobileMap} expression={expression} />
            {!mobileMap && <i className="hc-moodtag">{MOOD_BADGE[expression] || '放鬆'}</i>}
          </button>
        )
      })()}
    </div>
  )
}
