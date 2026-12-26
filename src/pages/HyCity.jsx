import { useEffect, useMemo, useState } from 'react'
import '../hy-city/hy-city.css'
import { fetchIslandActivity, fetchWeekSchedule } from '../api'
import CityMap from '../hy-city/CityMap'
import PixelPortrait, { BotBadge, PlaceIcon } from '../hy-city/PixelPortrait'
import AdventureTimeline from '../hy-city/AdventureTimeline'
import { personById } from '../hy-city/cast.mjs'
import { HEAL_CARDS, landmarkById } from '../hy-city/landmarks.mjs'
import { findExploreGaps, findNightRest } from '../hy-city/gaps.mjs'
import {
  eventsOn, heroAt, mergeDraftsIntoDay, normalizeWeekPayload,
} from '../hy-city/schedule.mjs'
import {
  addDraft, addWish, autoReturnUnfinished, completeDraft,
  gentleSkipNote, loadDayLog, loadDrafts, loadWishlist, matchWishToGap,
  removeWish, returnDraftToWishlist, saveDayLog, touchBot, touchLandmark,
} from '../hy-city/wishlist.mjs'
import { detectFestival } from '../hy-city/festivals.mjs'
import { loadHsinchuWeather, fallbackWeather } from '../hy-city/weather.mjs'
import { commandReply, heroMood } from '../hy-city/mood.mjs'
import { parseHeroCommand } from '../hy-city/commands.mjs'
import { buildDailyRecap } from '../hy-city/recap.mjs'
import {
  botTalk, cityActivityFromPayload, emptyActivity, nearbyBots, pickMapPings, pingBotForLandmark,
} from '../hy-city/activity.mjs'
import { countLifeDomains, highlightEvents, withoutEmptySlots } from '../hy-city/filters.mjs'
import {
  clusterKey, clusterOverlaps, loadPrimaryMap, pickPrimaryEvent, savePrimaryChoice,
} from '../hy-city/conflicts.mjs'
import { assignGapRecommendations, dayTheme, nextSevenHighlights, weekFacetCounts, weekRhythmGaps } from '../hy-city/weekTheme.mjs'
import {
  buildRecDetail, loadRecState, markRecAgreed, markRecCancelled, nextPendingId,
  pendingRecIds, recStatus, saveRecSuggestion,
} from '../hy-city/recReview.mjs'
import { addDays, formatMdWeek, hmToMin, taipeiHm, taipeiYmd, weekStartMonday, weekdayUtc } from '../hy-city/time.mjs'
import {
  detectScene, heatEdges, longestStaySpot, mapHeroSpot, sceneById, stayNote,
  trailSpotStops, trailSpots, visitedSpotIds,
} from '../hy-city/scenes.mjs'
import {
  dayHasConflict, dayRhythm, domainHours, formatHours, isFutureGap, weekBalance, weekRhythmLine,
} from '../hy-city/lifeStats.mjs'

const MODES = [
  { id: 'day', label: '日景' },
  { id: 'week', label: '本週' },
  { id: 'calendar', label: '行事曆' },
]
const CAL_RANGES = [
  { id: 'next7', label: '未來 7 天' },
  { id: 'week', label: '本週' },
  { id: 'nextweek', label: '下週' },
]
const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']
const HOURS = Array.from({ length: 13 }, (_, i) => 9 + i)
const SKIP_KEY = 'hy_city_gap_skip_v1'

function store() {
  try { return window.localStorage } catch { return null }
}

function seasonCapsule(ymd, festival) {
  if (festival) return festival.name
  const month = Number(String(ymd).slice(5, 7))
  if (month === 12 || month <= 2) return '冬季'
  return ''
}

function loadSkip(s) {
  try {
    const raw = s?.getItem?.(SKIP_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch { return [] }
}

function saveSkip(s, ids) {
  try { s?.setItem?.(SKIP_KEY, JSON.stringify(ids)) } catch { /* 無痕略過 */ }
}

function visibleRows(events, drafts, ymd) {
  return withoutEmptySlots(mergeDraftsIntoDay(eventsOn(events, ymd), drafts, ymd))
}

function calendarDays(range, today, weekStart) {
  if (range === 'week') return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  if (range === 'nextweek') return Array.from({ length: 7 }, (_, i) => addDays(weekStart, 7 + i))
  return Array.from({ length: 7 }, (_, i) => addDays(today, i))
}

export default function HyCity() {
  const today = taipeiYmd()
  const [mode, setMode] = useState('day')
  const [pickedDate, setPickedDate] = useState(today)
  const [hm, setHm] = useState(taipeiHm())
  const [weather, setWeather] = useState(() => fallbackWeather())
  const [activity, setActivity] = useState(() => emptyActivity())
  const [weekEvents, setWeekEvents] = useState([])
  const [horizonPartial, setHorizonPartial] = useState(false)
  const [offline, setOffline] = useState(false)
  const [loading, setLoading] = useState(true)
  const [wishes, setWishes] = useState([])
  const [drafts, setDrafts] = useState([])
  const [heroOverride, setHeroOverride] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [rpg, setRpg] = useState(null)
  const [input, setInput] = useState('')
  const [selectedLm, setSelectedLm] = useState('hall')
  const [cheer, setCheer] = useState('')
  const [wishFocus, setWishFocus] = useState(null)
  const [dragWish, setDragWish] = useState(null)
  const [primaryMap, setPrimaryMap] = useState(() => loadPrimaryMap(store()))
  const [skippedGaps, setSkippedGaps] = useState(() => loadSkip(store()))
  const [openConflict, setOpenConflict] = useState(null)
  const [openRec, setOpenRec] = useState(null)
  const [recState, setRecState] = useState(() => loadRecState(store()))
  const [recNote, setRecNote] = useState('')
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [previewScene, setPreviewScene] = useState(null)
  const [weekPickedDay, setWeekPickedDay] = useState(null)
  const [calRange, setCalRange] = useState('next7')
  const [replay, setReplay] = useState({ playing: false, paused: false, progress: 0 })
  const festival = detectFestival(today)
  const season = seasonCapsule(today, festival)
  const weekStart = weekStartMonday(today)

  useEffect(() => {
    const s = store()
    autoReturnUnfinished(s, today)
    setWishes(loadWishlist(s))
    setDrafts(loadDrafts(s))
    setPrimaryMap(loadPrimaryMap(s))
    setSkippedGaps(loadSkip(s))
    setRecState(loadRecState(s))
  }, [today])

  useEffect(() => {
    const tick = setInterval(() => setHm(taipeiHm()), 30000)
    return () => clearInterval(tick)
  }, [])

  useEffect(() => {
    let alive = true
    loadHsinchuWeather({ storage: window.sessionStorage }).then(w => { if (alive) setWeather(w) })
    Promise.allSettled([
      fetchWeekSchedule({ start: weekStart, days: 14 }),
      fetchIslandActivity(),
    ]).then(([weekRes, actRes]) => {
      if (!alive) return
      if (weekRes.status === 'fulfilled') {
        const rows = normalizeWeekPayload(weekRes.value)
        if (rows) {
          setWeekEvents(rows)
          setOffline(false)
          const end = weekRes.value?.week_end || ''
          setHorizonPartial(!end || end < addDays(today, 7))
        } else {
          setWeekEvents([])
          setOffline(true)
          setHorizonPartial(true)
        }
      } else {
        setWeekEvents([])
        setOffline(true)
        setHorizonPartial(true)
      }
      if (actRes.status === 'fulfilled') setActivity(cityActivityFromPayload(actRes.value))
      else setActivity(emptyActivity({ offline: true }))
      setLoading(false)
    })
    return () => { alive = false }
  }, [today, weekStart])

  const dayEvents = useMemo(
    () => visibleRows(weekEvents, drafts, pickedDate),
    [weekEvents, drafts, pickedDate],
  )
  const todayEvents = useMemo(
    () => visibleRows(weekEvents, drafts, today),
    [weekEvents, drafts, today],
  )
  const tomorrowEvents = useMemo(
    () => withoutEmptySlots(eventsOn(weekEvents, addDays(today, 1))),
    [weekEvents, today],
  )
  const gaps = useMemo(() => findExploreGaps(dayEvents, pickedDate), [dayEvents, pickedDate])
  const nightRest = useMemo(() => findNightRest(pickedDate), [pickedDate])
  const dayHighlights = useMemo(() => highlightEvents(dayEvents).filter(e => !e.allDay), [dayEvents])
  const autoHero = heroAt(dayEvents, pickedDate === today ? hm : '12:00')
  const hero = heroOverride || autoHero
  const mood = heroMood({ events: dayEvents, gaps, hm, festival, weather })
  const matched = matchWishToGap(wishes, gaps[0])
  const recap = buildDailyRecap({
    events: todayEvents,
    tomorrowEvents,
    activity,
    today,
    hm,
  })
  const nearby = nearbyBots(activity, hero.landmark).filter(b => b.id !== 'hy')
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  function dayRows(day) {
    return visibleRows(weekEvents, drafts, day)
  }
  const weekDayRows = useMemo(
    () => weekDays.map(day => visibleRows(weekEvents, drafts, day)),
    [weekEvents, drafts, today],
  )
  const weekAllHighlights = useMemo(
    () => weekDayRows.flatMap(rows => highlightEvents(rows).filter(e => !e.allDay)),
    [weekDayRows],
  )
  const detectedDayScene = detectScene(dayHighlights)
  const detectedWeekScene = detectScene(
    weekPickedDay
      ? highlightEvents(dayRows(weekPickedDay)).filter(e => !e.allDay)
      : weekAllHighlights,
  )
  const dayScene = sceneById(previewScene || detectedDayScene.id)
  const weekScene = sceneById(previewScene || detectedWeekScene.id)
  const dayTrail = useMemo(() => trailSpots(dayScene.id, dayHighlights), [dayScene.id, dayHighlights])
  const dayStops = useMemo(() => trailSpotStops(dayScene.id, dayHighlights), [dayScene.id, dayHighlights])
  const dayVisited = useMemo(() => visitedSpotIds(dayScene.id, dayHighlights), [dayScene.id, dayHighlights])
  const weekFocusEvents = useMemo(() => {
    if (weekPickedDay) return highlightEvents(dayRows(weekPickedDay)).filter(e => !e.allDay)
    return weekAllHighlights
  }, [weekPickedDay, weekEvents, drafts, weekAllHighlights])
  const weekTrail = useMemo(() => trailSpots(weekScene.id, weekFocusEvents), [weekScene.id, weekFocusEvents])
  const weekVisited = useMemo(() => visitedSpotIds(weekScene.id, weekFocusEvents), [weekScene.id, weekFocusEvents])
  const weekHeat = useMemo(() => {
    if (weekPickedDay) return []
    return heatEdges(weekDays.map(day => trailSpots(weekScene.id, highlightEvents(dayRows(day)).filter(e => !e.allDay))))
  }, [weekPickedDay, weekScene.id, weekEvents, drafts, today])
  const weekStay = useMemo(() => longestStaySpot(weekScene.id, weekAllHighlights), [weekScene.id, weekAllHighlights])
  const weekHero = {
    landmark: weekStay.id,
    spot: weekStay.id,
    action: stayNote(weekScene.id, weekStay.id),
    moving: !!replay.playing,
  }
  const weekReplayPath = useMemo(() => {
    const path = []
    for (const day of weekDays) {
      for (const id of trailSpots(weekScene.id, highlightEvents(dayRows(day)).filter(e => !e.allDay))) {
        if (!path.length || path[path.length - 1] !== id) path.push(id)
      }
    }
    return path
  }, [weekScene.id, weekEvents, drafts, today])
  const visitCounts = useMemo(() => {
    const counts = {}
    for (const day of weekDays) {
      const ids = new Set(highlightEvents(dayRows(day)).filter(e => !e.allDay).map(e => e.landmark).filter(Boolean))
      for (const id of ids) counts[id] = (counts[id] || 0) + 1
    }
    return counts
  }, [weekEvents, drafts, today])
  const pingIds = useMemo(() => pickMapPings(activity, highlightEvents(todayEvents), 2), [activity, todayEvents])
  const calDays = useMemo(() => calendarDays(calRange, today, weekStart), [calRange, today, weekStart])
  const domainDates = mode === 'day' ? [pickedDate] : mode === 'calendar' ? calDays : weekDays
  const domains = useMemo(
    () => countLifeDomains(weekEvents, drafts, { dates: domainDates }),
    [weekEvents, drafts, mode, pickedDate, today, calRange],
  )
  const todayRhythm = useMemo(() => dayRhythm(dayEvents), [dayEvents])
  const weekBal = useMemo(() => weekBalance(weekDayRows), [weekDayRows])
  const weekLine = weekRhythmLine(weekBal)
  const next7Bars = useMemo(
    () => domainHours(weekEvents, drafts, { dates: Array.from({ length: 7 }, (_, i) => addDays(today, i)) }),
    [weekEvents, drafts, today],
  )
  const weekHighlightRows = useMemo(() => {
    const coveredUntil = horizonPartial ? weekDays[6] : addDays(today, 7)
    return nextSevenHighlights(withoutEmptySlots(weekEvents), today, { coveredUntil: horizonPartial ? weekDays[6] : coveredUntil })
  }, [weekEvents, today, horizonPartial])
  const rhythmGaps = useMemo(() => weekRhythmGaps(weekDays.flatMap(day => dayRows(day))), [weekEvents, drafts, today])
  const facetCounts = useMemo(() => weekFacetCounts(weekDays.flatMap(day => dayRows(day))), [weekEvents, drafts, today])
  const weekGaps = useMemo(
    () => weekDays.flatMap(day => findExploreGaps(dayRows(day), day)),
    [weekEvents, drafts, today],
  )
  const calGaps = useMemo(
    () => calDays.flatMap(day => findExploreGaps(dayRows(day), day)).filter(g => isFutureGap(g, today, hm) && !skippedGaps.includes(g.id)),
    [calDays, weekEvents, drafts, today, hm, skippedGaps],
  )
  const recByGapId = useMemo(
    () => assignGapRecommendations(calGaps, { wishes, rhythmGaps, facetCounts }),
    [calGaps, wishes, rhythmGaps, facetCounts],
  )
  const recOrder = calGaps.map(g => g.id)
  const pendingIds = pendingRecIds(recOrder, recState)
  const visiblePendingId = pendingIds.find(id => {
    const gap = calGaps.find(g => g.id === id)
    const start = hmToMin(gap?.start)
    return start != null && start >= 9 * 60 && start < 22 * 60
  }) || pendingIds[0] || null
  const selectedRecId = openRec && (recStatus(recState, openRec) !== 'cancelled') ? openRec : visiblePendingId
  const selectedGap = calGaps.find(g => g.id === selectedRecId) || recState[selectedRecId]?.gap || null
  const selectedRec = selectedRecId ? (recByGapId[selectedRecId] || recState[selectedRecId]?.rec) : null
  const selectedDetail = buildRecDetail({ gap: selectedGap, rec: selectedRec, rhythmGaps })
  const recIndex = Math.max(0, pendingIds.indexOf(selectedRecId))
  const recTotal = pendingIds.length
  const wishPin = wishFocus ? landmarkById(wishFocus.landmark).id : null
  const dayHero = {
    ...hero,
    spot: mapHeroSpot(dayScene.id, hero),
    landmark: mapHeroSpot(dayScene.id, hero),
  }

  useEffect(() => {
    if (!replay.playing || replay.paused) return
    let raf
    let t0 = performance.now() - replay.progress * 5000
    const tick = now => {
      const p = Math.min(1, (now - t0) / 5000)
      setReplay(r => ({ ...r, progress: p, playing: p < 1, paused: false }))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [replay.playing, replay.paused])

  function refreshLocal() {
    const s = store()
    setWishes(loadWishlist(s))
    setDrafts(loadDrafts(s))
  }

  function cheerUp(text) {
    setCheer(text)
  }

  function goLandmark(id, action) {
    setSelectedLm(id)
    setHeroOverride({ landmark: id, action: action || landmarkById(id).hint, moving: false })
    touchLandmark(store(), today, id)
    if (id === 'care') saveDayLog(store(), today, { ...loadDayLog(store(), today), food: '有好好吃飯' })
    cheerUp('這一小步很剛好。')
  }

  function submitCommand(asWish) {
    const text = input.trim()
    if (!text) return
    const parsed = parseHeroCommand(text)
    if (asWish || parsed?.type === 'wish') {
      addWish(store(), { title: parsed?.title || text, minutes: parsed?.minutes || 60, category: 'life', landmark: parsed?.landmark })
      refreshLocal()
      setDialog({ kind: 'hero', line: commandReply({ type: 'wish', title: parsed?.title || text }, weather) })
    } else if (parsed) {
      goLandmark(parsed.landmark, parsed.action)
      setDialog({ kind: 'hero', line: commandReply(parsed, weather) })
    }
    setInput('')
  }

  function openBot(botId) {
    if (!botId || botId === 'hy') return
    const talk = botTalk(botId, activity)
    touchBot(store(), today, botId)
    setRpg({ botId, ...talk })
    setDialog(null)
  }

  function openPing(landmarkId) {
    openBot(pingBotForLandmark(landmarkId))
  }

  function draftSuggest(suggest, gap, date = pickedDate) {
    const slot = gap || gaps[0]
    addDraft(store(), {
      title: suggest.title,
      date,
      start: slot?.start || '16:00',
      durationMin: suggest.minutes,
      landmark: suggest.landmark,
      wishId: suggest.wishId || suggest.id || null,
    })
    refreshLocal()
    goLandmark(suggest.landmark, suggest.title)
    setRpg(null)
    setOpenRec(null)
    setDialog({ kind: 'hero', line: `已把「${suggest.title}」排進草稿。這只存在本機，不會寫入 Google 行事曆。` })
    cheerUp('已放進草稿，隨時可以再調整。')
  }

  function skipGap(gap) {
    const next = [...new Set([...skippedGaps, gap.id])]
    setSkippedGaps(next)
    saveSkip(store(), next)
    const state = markRecCancelled(store(), gap.id)
    setRecState(state)
    setOpenRec(nextPendingId(recOrder, gap.id, state))
    setSuggestOpen(false)
    setRecNote('')
  }

  function agreeRec(day, gap, rec) {
    addDraft(store(), {
      title: rec.title,
      date: day,
      start: gap.start,
      durationMin: rec.minutes,
      landmark: rec.landmark,
      status: 'confirmed',
    })
    refreshLocal()
    const detail = buildRecDetail({ gap, rec, rhythmGaps })
    const state = markRecAgreed(store(), gap.id, { gap, rec, detail })
    setRecState(state)
    setOpenRec(gap.id)
    cheerUp(`已同意「${rec.title}」，排進本機確認行程。`)
  }

  function submitRecSuggestion() {
    if (!selectedRecId || !recNote.trim()) return
    const state = saveRecSuggestion(store(), selectedRecId, recNote)
    setRecState(state)
    setRecNote('')
    setSuggestOpen(false)
  }

  function stepRec(dir) {
    if (!pendingIds.length) return
    const i = pendingIds.indexOf(selectedRecId)
    const next = pendingIds[(i + dir + pendingIds.length) % pendingIds.length]
    setOpenRec(next)
    setSuggestOpen(false)
  }

  const dialogProps = {
    mood, weather, dialog, input, setInput, submitCommand, cheer, drafts, pickedDate, today,
    onComplete: d => { completeDraft(store(), d.id); const logNow = loadDayLog(store(), today); saveDayLog(store(), today, { ...logNow, wishesDone: [...logNow.wishesDone, d.title] }); refreshLocal(); cheerUp('完成了，記上一筆。') },
    onReturn: d => { returnDraftToWishlist(store(), d.id); refreshLocal(); setDialog({ kind: 'hero', line: '已回到許願箱，等下一個合適空檔。' }) },
  }

  return (
    <div className="hc-page">
      <header className="hc-status">
        <div className="hc-status-left">
          <div className="hc-modes" role="tablist" aria-label="檢視模式">
            {MODES.map(m => (
              <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={'hc-mode' + (mode === m.id ? ' is-on' : '')} onClick={() => setMode(m.id)}>{m.label}</button>
            ))}
          </div>
          <time className="hc-date">{formatMdWeek(pickedDate)}</time>
        </div>
        <div className="hc-domaincaps" aria-label={mode === 'day' ? '今日四大領域' : '本週四大領域'}>
          {domains.map(d => (
            <span key={d.id} className="hc-domaincap" title={`${d.hint}。${mode === 'day' ? '今日' : '本週'}共 ${d.count} 件。`}>
              {d.label} {d.count}
            </span>
          ))}
          {mode === 'day' && (
            <span className="hc-pacepill">已排 {formatHours(todayRhythm.busyH)}h · 留白 {formatHours(todayRhythm.freeH)}h</span>
          )}
        </div>
        <div className="hc-status-right">
          <span className="hc-weatherpill">新竹 {weather.temp != null ? `${Math.round(weather.temp)}°` : '—'} · {weather.label}</span>
          {season && <span className="hc-festpill">{season}</span>}
        </div>
      </header>

      {(offline || loading) && (
        <p className="hc-offline" role="status">{loading ? '正在讀取本週行程…' : '未連線'}</p>
      )}

      {mode === 'day' && (
        <section className="hc-card hc-timeline-bar">
          <div className="hy-card-head hc-adv-head"><h2 className="hc-title">今日冒險路線</h2><span className="hy-note">{formatMdWeek(pickedDate)}</span></div>
          <AdventureTimeline
            events={dayEvents}
            gaps={gaps.filter(g => !skippedGaps.includes(g.id))}
            nightRest={nightRest}
            hm={pickedDate === today ? hm : '12:00'}
            isToday={pickedDate === today}
            onPickGap={gap => draftSuggest(matched || HEAL_CARDS[2], gap)}
            onPickEvent={ev => setDialog({ kind: 'hero', line: `${ev.start} ${ev.title}` })}
          />
        </section>
      )}

      {mode === 'week' && (
        <section className="hc-card">
          <h2 className="hc-title">這一週的節奏</h2>
          <div className="hc-week-balance" aria-label="本週平衡總覽">
            <span>總忙碌 {formatHours(weekBal.busyH)}h</span>
            <span>總留白 {formatHours(weekBal.freeH)}h</span>
            <span>最重領域 {weekBal.topDomain}</span>
          </div>
          <div className="hc-week">
            {weekDays.map((day, idx) => {
              const rows = weekDayRows[idx]
              const theme = dayTheme(rows, day)
              const rhythm = dayRhythm(rows)
              const busyPct = Math.round((rhythm.busyMin / Math.max(1, rhythm.busyMin + rhythm.freeMin)) * 100)
              return (
                <button
                  key={day}
                  type="button"
                  className={'hc-week-day' + (day === today ? ' is-today' : '') + (weekPickedDay === day ? ' is-picked' : '')}
                  onClick={() => setWeekPickedDay(v => v === day ? null : day)}
                >
                  <span>週{WEEKDAY[weekdayUtc(day)]}</span>
                  <span className="hc-week-title">
                    <b>{theme.title}</b>
                    {dayHasConflict(rows) && <i className="hc-week-conflict">有衝突</i>}
                  </span>
                  {theme.items.length ? theme.items.map(line => <small key={line}>{line}</small>) : <small>{theme.blank}</small>}
                  <small>忙碌 {formatHours(rhythm.busyH)}h / 自由 {formatHours(rhythm.freeH)}h</small>
                  <span className="hc-week-bar" aria-hidden="true"><b style={{ width: `${busyPct}%` }} /><span style={{ width: `${100 - busyPct}%` }} /></span>
                  <small className="hc-week-count">{theme.count ? `${theme.count} 件重點` : '0 件重點'}</small>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {mode === 'day' && (
        <div className="hc-layout is-day">
          <CityMap
            hero={dayHero}
            trail={dayTrail}
            trailStops={dayStops}
            weather={weather}
            festival={festival}
            selected={selectedLm}
            pingIds={dayScene.id === 'hsinchu' ? pingIds : []}
            wishPin={wishPin}
            expression={mood.expression}
            walking={pickedDate === today}
            sceneId={dayScene.id}
            autoScene={!previewScene}
            visitedIds={dayVisited}
            onPreviewScene={setPreviewScene}
            onAutoScene={() => setPreviewScene(null)}
            onPickLandmark={id => { setSelectedLm(id); setDialog({ kind: 'hero', line: `${landmarkById(id).name}。${landmarkById(id).hint}` }) }}
            onPickBot={openBot}
            onPickPing={openPing}
          />
          <div className="hc-panel">
            <section className="hc-card hc-recap is-evening">
              <div className="hy-card-head">
                <h2 className="hc-title">今日 3 行小報</h2>
              </div>
              <ol className="hc-recap-lines">{recap.map(line => <li key={line}>{line}</li>)}</ol>
            </section>

            <section className="hc-card">
              <h2 className="hc-title">附近 Bot</h2>
              <div className="hc-near">
                {(nearby.length ? nearby : []).map(bot => (
                  <button key={bot.id} type="button" className="hc-near-item" onClick={() => openBot(bot.id)}>
                    <PixelPortrait id={bot.id} name={bot.name} size={44} expression={mood.expression} ping={bot.ping} />
                    <span>{bot.name}</span>
                  </button>
                ))}
                {nearby.length === 0 && <p className="hy-note">這一站暫時沒有附近的 Bot。</p>}
              </div>
              <h3 className="hc-subtitle">許願清單</h3>
              {wishes.length === 0 && <p className="hy-note">還沒有許願。想到再加就好。</p>}
              {wishes.map(w => (
                <button key={w.id} type="button" className={'hc-wishrow' + (wishFocus?.id === w.id ? ' is-on' : '')} onClick={() => setWishFocus(w)}>
                  <span><PlaceIcon landmark={w.landmark} title={w.title} /> {w.title}<small> · {landmarkById(w.landmark).short}</small></span>
                </button>
              ))}
              {wishFocus && (
                <button type="button" className="hc-btn is-primary" onClick={() => draftSuggest(wishFocus, gaps[0])}>試排進本週草稿</button>
              )}
            </section>
            <DialogBar {...dialogProps} />
          </div>
        </div>
      )}

      {mode === 'week' && (
        <div className="hc-layout is-week">
          <section className="hc-card hc-mapcard">
            <h2 className="hc-title">每週城市足跡</h2>
            <CityMap
              showHero
              hero={weekHero}
              trail={weekTrail}
              weather={weather}
              visitCounts={weekScene.id === 'hsinchu' ? visitCounts : null}
              pingIds={[]}
              sceneId={weekScene.id}
              autoScene={!previewScene}
              visitedIds={weekVisited}
              heatEdges={weekHeat}
              highlightTrail={weekPickedDay ? weekTrail : null}
              stayNote={replay.playing ? '' : stayNote(weekScene.id, weekStay.id)}
              replay={{ ...replay, path: weekReplayPath }}
              expression="happy"
              walking={false}
              onPreviewScene={setPreviewScene}
              onAutoScene={() => setPreviewScene(null)}
              onPickLandmark={id => { setSelectedLm(id) }}
            />
            <div className="hc-replaybar">
              <button
                type="button"
                className="hc-btn is-primary"
                onClick={() => setReplay(r => r.playing && !r.paused
                  ? { ...r, paused: true }
                  : { playing: true, paused: false, progress: r.progress >= 1 ? 0 : r.progress })}
              >
                {replay.playing && !replay.paused ? '暫停' : '▶ 重播本週'}
              </button>
              <button type="button" className="hc-btn" onClick={() => setReplay({ playing: true, paused: false, progress: 0 })}>重播</button>
            </div>
          </section>
          <div className="hc-panel">
            <section className="hc-card">
              <h2 className="hc-title">本週節奏一句總評</h2>
              <p className="hc-rhythmline">{weekLine}</p>
            </section>
            <section className="hc-card">
              <h2 className="hc-title">未來七天重點</h2>
              {weekHighlightRows.note && <p className="hy-note">{weekHighlightRows.note}</p>}
              {weekHighlightRows.rows.length === 0 && <p className="hy-note">未來七天還沒有特別行程。</p>}
              <ul className="hc-next7">
                {weekHighlightRows.rows.map(row => (
                  <li key={row.id || `${row.date}-${row.start}-${row.title}`}>
                    <b>{row.date.slice(5)} {row.start}</b>
                    <span>{row.title}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="hc-card">
              <h2 className="hc-title">本週節奏缺口</h2>
              {rhythmGaps.length === 0 && <p className="hy-note">這週各面向都有排到，維持就好。</p>}
              {rhythmGaps.map(gap => (
                <div key={gap.id} className="hc-gapneed">
                  <p>{gap.text}</p>
                  <button type="button" className="hc-btn is-primary" onClick={() => { addWish(store(), gap.wish); refreshLocal(); cheerUp('已加入許願清單。') }}>加入許願</button>
                </div>
              ))}
            </section>
            <DialogBar {...dialogProps} />
          </div>
        </div>
      )}

      {mode === 'calendar' && (
        <div className="hc-cal">
          <section className="hc-card">
            <div className="hc-calrange" role="tablist" aria-label="行事曆區間">
              {CAL_RANGES.map(r => (
                <button key={r.id} type="button" className={calRange === r.id ? 'is-on' : ''} onClick={() => setCalRange(r.id)}>{r.label}</button>
              ))}
            </div>
            <div className="hc-cal-grid">
              <div className="hc-cal-h" />
              {calDays.map(day => <div key={day} className="hc-cal-h">週{WEEKDAY[weekdayUtc(day)]} {day.slice(8)}</div>)}
              {HOURS.map(hour => (
                <CalendarRow
                  key={hour}
                  hour={hour}
                  days={calDays}
                  weekEvents={weekEvents}
                  drafts={drafts}
                  wishes={wishes}
                  recByGapId={recByGapId}
                  skippedGaps={skippedGaps}
                  recState={recState}
                  selectedRecId={selectedRecId}
                  primaryMap={primaryMap}
                  openConflict={openConflict}
                  today={today}
                  hm={hm}
                  onToggleConflict={id => setOpenConflict(v => v === id ? null : id)}
                  onPickPrimary={(cluster, eventId) => {
                    const key = clusterKey(cluster)
                    setPrimaryMap(savePrimaryChoice(store(), key, eventId))
                  }}
                  onOpenRec={id => { setOpenRec(id); setSuggestOpen(false); setMode('calendar') }}
                  onDropWish={(day, gap, wish) => { setPickedDate(day); draftSuggest(wish, gap, day) }}
                />
              ))}
            </div>
          </section>
          <aside className="hc-panel hc-wishpane">
            <section className="hc-card hc-recdetail">
              <div className="hc-recnav">
                <h2 className="hc-title">待審推薦詳情卡</h2>
                <span>{recTotal ? `${recIndex + 1}/${recTotal}` : '0/0'}</span>
              </div>
              <div className="hc-recnav">
                <button type="button" className="hc-btn" onClick={() => stepRec(-1)}>‹ 上一張</button>
                <button type="button" className="hc-btn" onClick={() => stepRec(1)}>下一張 ›</button>
              </div>
              {!selectedDetail && <p className="hy-note">目前沒有待審的未來推薦空檔。</p>}
              {selectedDetail && (
                <>
                  <p className="hc-speech">{selectedDetail.title}</p>
                  <p className="hy-note">{selectedDetail.range}</p>
                  <div className="hc-recbot">
                    <PixelPortrait id={selectedDetail.botId} name={selectedDetail.bot} size={36} showExpr={false} />
                    <b>{selectedDetail.bot}</b>
                  </div>
                  <div className="hc-rectags">
                    <span><PlaceIcon landmark={selectedDetail.landmark} title={selectedDetail.title} /> {selectedDetail.place}</span>
                    <span>{selectedDetail.domainLabel}</span>
                  </div>
                  <p>{selectedDetail.reason}</p>
                  {recStatus(recState, selectedDetail.id) === 'agreed' && <p className="hy-note">已同意，排進本機確認行程。</p>}
                  {recState[selectedDetail.id]?.suggestion && <p className="hy-note">已記下你的建議：{recState[selectedDetail.id].suggestion}</p>}
                  {recStatus(recState, selectedDetail.id) !== 'agreed' && (
                    <div className="hc-actions hc-rec-cta">
                      <button type="button" className="hc-btn is-primary" onClick={() => selectedGap && selectedRec && agreeRec(selectedGap.date, selectedGap, selectedRec)}>同意</button>
                      <button type="button" className="hc-btn" onClick={() => selectedGap && skipGap(selectedGap)}>取消</button>
                      <button type="button" className="hc-btn" onClick={() => setSuggestOpen(v => !v)}>給建議</button>
                    </div>
                  )}
                  {suggestOpen && recStatus(recState, selectedDetail.id) !== 'agreed' && (
                    <form className="hc-recsuggest" onSubmit={e => { e.preventDefault(); submitRecSuggestion() }}>
                      <input value={recNote} onChange={e => setRecNote(e.target.value)} placeholder="例如：改 30 分鐘" aria-label="推薦調整建議" />
                      <button type="submit" className="hc-btn is-primary">送出建議</button>
                    </form>
                  )}
                </>
              )}
            </section>
            <section className="hc-card">
              <h2 className="hc-title">快速許願清單</h2>
              <p className="hy-note">拖到未來空檔，或按一下排進草稿。未同意前不會當成正式行程。</p>
              <div className="hc-quick">
                {(wishes.length ? wishes : HEAL_CARDS).map(w => (
                  <button
                    key={w.id || w.title}
                    type="button"
                    draggable
                    onDragStart={e => { setDragWish(w); e.dataTransfer.setData('application/json', JSON.stringify(w)) }}
                    onClick={() => {
                      const gap = calGaps[0]
                      if (gap) draftSuggest(w, gap, gap.date)
                    }}
                  >
                    <span>
                      <PlaceIcon landmark={w.landmark} title={w.title} /> {w.title}
                      <small style={{ display: 'block' }}>{w.minutes}分 · {landmarkById(w.landmark).short}</small>
                    </span>
                    <span>排入</span>
                  </button>
                ))}
              </div>
              <form className="hc-input" onSubmit={e => { e.preventDefault(); if (input.trim()) { addWish(store(), { title: input.trim(), minutes: 45 }); setInput(''); refreshLocal() } }}>
                <input value={input} onChange={e => setInput(e.target.value)} placeholder="新增一個想做的事" aria-label="許願內容" />
                <button type="submit" className="hc-btn is-primary">加入</button>
              </form>
            </section>
            <section className="hc-card">
              <h2 className="hc-title">未來 7 天四領域平衡</h2>
              <div className="hc-domainbars">
                {next7Bars.map(d => (
                  <div key={d.id} className="hc-domainbar">
                    <span>{d.label}</span>
                    <i><b style={{ width: `${d.pct}%` }} /></i>
                    <em>{d.count} 件 · {formatHours(d.hours)}h{d.allDayCount ? ` · 全天 ${d.allDayCount}` : ''}</em>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}

      {rpg && (
        <div className="hc-rpgmask" role="dialog" aria-label="雙人對話">
          <div className="hc-rpgbox">
            <div className="hc-rpg-pair">
              <div className="hc-face"><PixelPortrait id="hy" name="HY" size={80} expression={mood.expression} /><span>HY</span></div>
              <p className="hc-speech">{rpg.line}</p>
              <div className="hc-face">
                <PixelPortrait id={rpg.botId} name={rpg.name} size={80} expression="happy" />
                <span>{rpg.name}</span>
                <i className="hc-botdot" style={{ background: personById(rpg.botId)?.color }} />
              </div>
            </div>
            <div className="hc-actions">
              <button type="button" className="hc-btn is-primary" onClick={() => draftSuggest(rpg.suggest, gaps[0])}>試排進草稿</button>
              <button type="button" className="hc-btn" onClick={() => { addWish(store(), rpg.suggest); refreshLocal(); setRpg(null); setDialog({ kind: 'hero', line: `已把「${rpg.suggest.title}」存進許願清單。` }); cheerUp('已收進許願清單。') }}>存進許願清單</button>
              <button type="button" className="hc-btn" onClick={() => { setRpg(null); setDialog({ kind: 'hero', line: gentleSkipNote(rpg.botId === 'wade' ? 'gym' : '') }); cheerUp('先跳過也沒關係。') }}>先跳過</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DialogBar({
  mood, weather, dialog, input, setInput, submitCommand, cheer, drafts, pickedDate,
  onComplete, onReturn,
}) {
  return (
    <section className="hc-card hc-dialogbar">
      <div className="hc-rpg-pair is-solo">
        <div className="hc-face"><PixelPortrait id="hy" name="HY" size={52} expression={mood.expression} umbrella={weather.raining} /><span>HY · {mood.expressionLabel}</span></div>
        <p className="hc-speech">{dialog?.line || mood.line}</p>
      </div>
      <form className="hc-input" onSubmit={e => { e.preventDefault(); submitCommand(false) }}>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="許願或跟 HY 說想去哪" aria-label="文字控制主角" />
        <button type="button" className="hc-btn is-primary" onClick={() => submitCommand(true)}>加入許願</button>
        <button type="submit" className="hc-btn hc-clay">出發</button>
      </form>
      {cheer && <p className="hy-note">{cheer}</p>}
      {drafts.filter(d => d.date === pickedDate && d.status === 'draft').map(d => (
        <div key={d.id} className="hc-draft">
          <span>{d.start} {d.title}（本地草稿）</span>
          <button type="button" className="hc-btn" onClick={() => onComplete(d)}>完成這件</button>
          <button type="button" className="hc-btn" onClick={() => onReturn(d)}>退回許願箱</button>
        </div>
      ))}
    </section>
  )
}

function CalendarRow({
  hour, days, weekEvents, drafts, recByGapId, skippedGaps, recState, selectedRecId, primaryMap,
  openConflict, today, hm, onToggleConflict, onPickPrimary, onOpenRec, onDropWish,
}) {
  return (
    <>
      <div className="hc-cal-t">{String(hour).padStart(2, '0')}:00</div>
      {days.map(day => {
        const evs = visibleRows(weekEvents, drafts, day)
        const clusters = clusterOverlaps(evs)
        const gaps = findExploreGaps(evs, day).filter(g => !skippedGaps.includes(g.id) && recStatus(recState, g.id) !== 'cancelled' && isFutureGap(g, today, hm))
        const hourClusters = clusters.filter(c => {
          const primary = pickPrimaryEvent(c.events, primaryMap[clusterKey(c)])
          const s = hmToMin(primary?.start)
          return s != null && s >= hour * 60 && s < (hour + 1) * 60
        })
        const gap = gaps.find(g => {
          const s = hmToMin(g.start)
          return s != null && s >= hour * 60 && s < (hour + 1) * 60
        })
        const agreedHere = Object.values(recState || {}).filter(row => row?.status === 'agreed' && row.gap?.date === day && (() => {
          const s = hmToMin(row.gap.start)
          return s != null && s >= hour * 60 && s < (hour + 1) * 60
        })())
        const rec = gap ? recByGapId?.[gap.id] : null
        const showPending = gap && rec && recStatus(recState, gap.id) !== 'agreed'
        return (
          <div
            key={day + hour}
            className="hc-cal-cell"
            onDragOver={e => { if (gap) e.preventDefault() }}
            onDrop={e => {
              e.preventDefault()
              if (!gap) return
              try {
                const raw = e.dataTransfer.getData('application/json')
                if (raw) onDropWish(day, gap, JSON.parse(raw))
              } catch { /* 略過 */ }
            }}
          >
            {hourClusters.map(cluster => {
              const key = clusterKey(cluster)
              const primary = pickPrimaryEvent(cluster.events, primaryMap[key])
              const others = cluster.events.filter(e => e.id !== primary.id)
              return (
                <div key={key} className="hc-evwrap">
                  <button type="button" className="hc-ev" data-k={primary.landmark} data-cal={primary.calendar}>
                    <span className="hc-ev-top">
                      <PlaceIcon landmark={primary.landmark} title={primary.title} />
                      {primary.title}
                    </span>
                    <small>{primary.start}–{primary.end}</small>
                    <BotBadge botId={primary.bot} name={personById(primary.bot)?.name} />
                  </button>
                  {others.length > 0 && (
                    <button type="button" className="hc-conflict" onClick={() => onToggleConflict(key)}>
                      另有 {others.length} 筆衝突 {openConflict === key ? '▴' : '▾'}
                    </button>
                  )}
                  {openConflict === key && others.map(ev => (
                    <div key={ev.id} className="hc-conflict-item">
                      <span>{ev.start} {ev.title}</span>
                      <button type="button" className="hc-btn" onClick={() => onPickPrimary(cluster, ev.id)}>改以此項為主</button>
                    </div>
                  ))}
                </div>
              )
            })}
            {gap && !showPending && recStatus(recState, gap.id) !== 'agreed' && (
              <div className="hc-reccard">
                <div className="hc-freebox">
                  <b>空檔 {gap.hours}h ?</b>
                </div>
              </div>
            )}
            {showPending && (
              <div className="hc-reccard">
                <button type="button" className={'hc-freebox' + (selectedRecId === gap.id ? ' is-on' : '')} onClick={() => onOpenRec(gap.id)}>
                  <b>✨ 推薦</b>
                  <span>{rec.title}（{rec.bot}）</span>
                </button>
              </div>
            )}
            {agreedHere.map(row => (
              <div key={row.gap.id} className="hc-reccard">
                <button type="button" className={'hc-freebox is-agreed' + (selectedRecId === row.gap.id ? ' is-on' : '')} onClick={() => onOpenRec(row.gap.id)}>
                  <b>已同意</b>
                  <span>{row.rec?.title || row.detail?.title}</span>
                </button>
              </div>
            ))}
          </div>
        )
      })}
    </>
  )
}
