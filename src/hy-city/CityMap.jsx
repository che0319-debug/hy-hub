import { useEffect, useMemo, useRef, useState } from 'react'
import { landmarkById } from './landmarks.mjs'
import { MAP_RESIDENTS, personById } from './cast.mjs'
import PixelPortrait from './PixelPortrait'
import SceneArt from './SceneArt'
import {
  SCENE_PREVIEW_IDS, sceneById, sceneCapsuleText, spotsOf, standOfSpot,
} from './scenes.mjs'

const MAP_SRC = `${import.meta.env.BASE_URL}hy-city/map-base.jpg`

const MOOD_BADGE = { busy: '忙碌', focus: '專注', idle: '放鬆', happy: '放鬆' }

function pathPoints(sceneId, ids) {
  return (ids || []).map(id => {
    const [x, y] = standOfSpot(sceneId, id)
    return `${x},${y}`
  }).join(' ')
}

function labelPos(spot, compact, sceneId) {
  if (sceneId !== 'hsinchu' || !compact) return spot.label
  if (spot.id === 'park') return [44.5, 58.5]
  if (spot.id === 'finance') return [63.5, 70.5]
  return spot.label
}

function heroBubble(hero) {
  const title = String(hero?.event?.title || hero?.action || '')
  if (/開發|HY City/i.test(title) || hero?.landmark === 'lab') return '開發中'
  if (/skin|保養/i.test(title) || hero?.landmark === 'care') return '保養'
  if (hero?.moving) return '巡遊中'
  if (hero?.event?.title) {
    const t = hero.event.title
    return t.length > 8 ? t.slice(0, 8) : t
  }
  return '巡遊中'
}

export default function CityMap({
  hero, trail, trailStops = [], weather, festival, selected, compact = false,
  visitCounts = null, pingIds = [], wishPin = null, expression = 'happy',
  walking = false, onPickLandmark, onPickBot, onPickPing,
  sceneId = 'hsinchu', autoScene = true, onPreviewScene, onAutoScene,
  visitedIds = null, heatEdges = [], stayNote = '', replay = null,
  showHero = true, highlightTrail = null,
}) {
  const raining = !!weather?.raining
  const pingSet = new Set(pingIds || [])
  const scene = sceneById(sceneId)
  const spots = spotsOf(sceneId)
  const visited = visitedIds ? new Set(visitedIds) : null
  const heroSpot = hero?.spot || hero?.landmark || spots[0]?.id
  const [heroPos, setHeroPos] = useState(() => standOfSpot(sceneId, heroSpot))
  const posRef = useRef(heroPos)
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  const [capsuleOpen, setCapsuleOpen] = useState(false)

  const replayPos = useMemo(() => {
    if (!replay?.path?.length) return null
    const path = replay.path
    if (path.length === 1) return standOfSpot(sceneId, path[0])
    const t = Math.max(0, Math.min(1, replay.progress || 0))
    const scaled = t * (path.length - 1)
    const i = Math.min(path.length - 2, Math.floor(scaled))
    const local = scaled - i
    const a = standOfSpot(sceneId, path[i])
    const b = standOfSpot(sceneId, path[i + 1])
    return [a[0] + (b[0] - a[0]) * local, a[1] + (b[1] - a[1]) * local]
  }, [replay, sceneId])

  useEffect(() => {
    if (!hero || (compact && !showHero)) return
    if (replayPos) {
      posRef.current = replayPos
      setHeroPos(replayPos)
      return
    }
    const target = standOfSpot(sceneId, heroSpot)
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
  }, [heroSpot, compact, walking, reduceMotion, sceneId, replayPos, showHero, hero])

  const activeTrail = highlightTrail || trail

  return (
    <div className={'hc-map' + (compact ? ' is-mini' : '') + (raining ? ' is-rain' : '') + (sceneId !== 'hsinchu' ? ' is-scene' : '')} role="application" aria-label="HY City 等角地圖">
      {sceneId === 'hsinchu' ? (
        <img className="hc-map-base" src={MAP_SRC} alt="" />
      ) : (
        <SceneArt sceneId={sceneId} />
      )}
      {raining && <div className="hc-rain" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 17) % 100}%`, animationDelay: `${(i % 6) * 0.18}s` }} />)}</div>}
      {festival && !compact && <div className="hc-fest">{festival.name}</div>}

      <div className="hc-scenecap">
        <button type="button" className="hc-scenecap-btn" onClick={() => setCapsuleOpen(v => !v)} aria-expanded={capsuleOpen}>
          {sceneCapsuleText(scene, { auto: autoScene })}
        </button>
        {capsuleOpen && (
          <div className="hc-scenemenu" role="menu">
            {SCENE_PREVIEW_IDS.filter(id => id !== 'hsinchu').map(id => (
              <button key={id} type="button" role="menuitem" onClick={() => { onPreviewScene?.(id); setCapsuleOpen(false) }}>
                {sceneById(id).label}
              </button>
            ))}
            <button type="button" className="is-auto" onClick={() => { onAutoScene?.(); setCapsuleOpen(false) }}>自動偵測</button>
          </div>
        )}
      </div>

      <svg className="hc-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {(heatEdges || []).map(edge => {
          const [x1, y1] = standOfSpot(sceneId, edge.from)
          const [x2, y2] = standOfSpot(sceneId, edge.to)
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
        {activeTrail?.length > 1 && <polyline className="hc-trail" fill="none" points={pathPoints(sceneId, activeTrail)} />}
        {sceneId === 'taipei' && <path className="hc-hsrtrail" d="M8 88 C 16 78, 20 76, 22 74" fill="none" />}
        {sceneId === 'airport' && <path className="hc-hsrtrail" d="M18 86 C 40 70, 62 40, 86 22" fill="none" />}
      </svg>
      {!compact && (trailStops || []).map((stop, i) => {
        const [x, y] = standOfSpot(sceneId, stop.landmark)
        return (
          <span key={`${stop.landmark}-${stop.start}-${i}`} className="hc-trail-stamp" style={{ left: `${x}%`, top: `${Math.max(8, y - 7)}%` }}>
            {stop.start}
          </span>
        )
      })}
      {spots.map(spot => {
        const ping = pingSet.has(spot.id)
        const visits = visitCounts?.[spot.id]
        const [lx, ly] = labelPos(spot, compact, sceneId)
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
      {wishPin && sceneId === 'hsinchu' && (() => {
        const lm = landmarkById(wishPin)
        return (
          <div className="hc-wishpin" style={{ left: `${lm.label[0]}%`, top: `${Math.max(8, lm.label[1] - 10)}%` }} aria-label="許願目標">
            <i />
            <span>目標</span>
          </div>
        )
      })()}
      {!compact && sceneId === 'hsinchu' && MAP_RESIDENTS.filter(id => id !== 'hy').map(botId => {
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
            <PixelPortrait id={bot.id} name={bot.name} size={32} showExpr={false} expression={expression === 'busy' ? 'focus' : 'happy'} />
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
            <PixelPortrait id="hy" name="HY" size={compact ? 30 : 34} umbrella={raining} selected showExpr expression={expression} />
            <i className="hc-moodtag">{MOOD_BADGE[expression] || '放鬆'}</i>
          </button>
        )
      })()}
    </div>
  )
}
