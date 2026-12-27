import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import '../hy-city/hy-city.css'
import {
  deleteWishlist, fetchDailyBrief, fetchDiary, fetchIslandActivity, fetchLifeLog,
  fetchNpcStage, fetchQuotaStatus, fetchRecommendations, fetchRpgState, fetchWeekSchedule, fetchWeekSummary, fetchWishlist,
  patchWishlist, postCalendarApprove, postCityMedia, postClaimEgg, postDiary, postLifeLog, postLifeLogTranscribe, postWishlist,
} from '../api'
import CityMap from '../hy-city/CityMap'
import PixelPortrait, { BotBadge, PlaceIcon } from '../hy-city/PixelPortrait'
import AdventureTimeline from '../hy-city/AdventureTimeline'
import MiniChat from '../hy-city/MiniChat'
import ApproveDialog from '../hy-city/ApproveDialog'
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
import { heroMood } from '../hy-city/mood.mjs'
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
  heatEdges, longestStaySpot, mapHeroSpot, stayNote,
  trailSpotStops, trailSpots, visitedSpotIds,
} from '../hy-city/scenes.mjs'
import {
  dayHasConflict, dayRhythm, domainHours, formatHours, isFutureGap, weekBalance,
} from '../hy-city/lifeStats.mjs'
import {
  LIFE_LOG_POLL_MS, applyLifeLogDelta, buildBlankEveningPayload, buildUserNotePayload,
  fuseTimelineEvents, latestLifeLogStamp, lifeLogHeat, lifeLogsOn, mergeHeat, normalizeLifeLogPayload,
} from '../hy-city/lifeLog.mjs'
import { briefLinesFromPayload, pickDigestView, pickRecSource, recsFromPayload } from '../hy-city/digest.mjs'
import { visibleWishes, wishFromRemote, wishToRemote } from '../hy-city/wishlistRemote.mjs'
import { approveRequestBody, buildApproveDraft } from '../hy-city/calendarApprove.mjs'
import {
  buildMiniChatBubbles, cacheShortAnswer, chipNeedsText, isCacheQuestion,
} from '../hy-city/miniChat.mjs'
import MobileHyCity from '../hy-city/MobileHyCity'
import useMobileViewport from '../hy-city/useMobileViewport'
import { cityTabPath, parseCityTab } from '../hy-city/mobileHome.mjs'
import WeekBattery from '../hy-city/WeekBattery'
import { fallbackQuotaStatus, normalizeQuotaStatus } from '../hy-city/quota.mjs'
import { extractWeekMeta, mergeFootprints, normalizeWeekSummary } from '../hy-city/weekSummary.mjs'
import { replayDayIndex, replayDurationMs, replayProgressForDay, replayCaption } from '../hy-city/weekReplay.mjs'
import { buildVerticalTimeline } from '../hy-city/mobileCalendar.mjs'
import WeekTimeGrid from '../hy-city/WeekTimeGrid'
import { GrowthMetrics, TimeMetrics } from '../hy-city/WeekMetrics'
import RpgHud from '../hy-city/RpgHud'
import RpgDialog from '../hy-city/RpgDialog'
import FeatureCard from '../hy-city/FeatureCard'
import DiaryCard from '../hy-city/DiaryCard'
import SideQuestList from '../hy-city/SideQuestList'
import LifeLogDrawer from '../hy-city/LifeLogDrawer'
import { fallbackNpcStage, normalizeNpcStage, deepChatPath } from '../hy-city/npcStage.mjs'
import { applyXpDelta, fallbackRpgState, markEggClaimed, normalizeRpgState, xpToastText } from '../hy-city/rpgState.mjs'
import { diaryFullLines, diaryPhotos, fallbackDiary, normalizeDiary } from '../hy-city/diary.mjs'
import { audioFilename, blobToBase64, photoPayloadFromFile } from '../hy-city/lifeMedia.mjs'
import { toggleWishCompleted } from '../hy-city/wishlist.mjs'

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
const BLANK_KEY = 'hy_city_blank_evening_v1'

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

function loadBlank(s) {
  try { return JSON.parse(s?.getItem?.(BLANK_KEY) || '{}') || {} } catch { return {} }
}

function saveBlank(s, map) {
  try { s?.setItem?.(BLANK_KEY, JSON.stringify(map || {})) } catch { /* 無痕略過 */ }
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
  const mobile = useMobileViewport()
  const location = useLocation()
  const navigate = useNavigate()
  const [mode, setMode] = useState('day')
  const [pickedDate, setPickedDate] = useState(today)
  const [hm, setHm] = useState(taipeiHm())
  const [weather, setWeather] = useState(() => fallbackWeather())
  const [activity, setActivity] = useState(() => emptyActivity())
  const [weekEvents, setWeekEvents] = useState([])
  const [weekMeta, setWeekMeta] = useState({ footprints: [], warnings: [] })
  const [weekSummaryLive, setWeekSummaryLive] = useState(null)
  const [quotaStatus, setQuotaStatus] = useState(() => fallbackQuotaStatus())
  const [calDayOpen, setCalDayOpen] = useState(false)
  const [horizonPartial, setHorizonPartial] = useState(false)
  const [offline, setOffline] = useState(false)
  const [loading, setLoading] = useState(true)
  const [wishes, setWishes] = useState([])
  const [wishOffline, setWishOffline] = useState(false)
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
  const [weekPickedDay, setWeekPickedDay] = useState(null)
  const [calRange, setCalRange] = useState('week')
  const [replay, setReplay] = useState({ playing: false, paused: false, progress: 0 })
  const [lifeLogs, setLifeLogs] = useState([])
  const [lifeStamp, setLifeStamp] = useState('')
  const [briefLive, setBriefLive] = useState(null)
  const [recsLive, setRecsLive] = useState(null)
  const [approveDraft, setApproveDraft] = useState(null)
  const [approveBusy, setApproveBusy] = useState(false)
  const [approveError, setApproveError] = useState('')
  const [approveSuccess, setApproveSuccess] = useState(null)
  const [chatSpeaker, setChatSpeaker] = useState('hy')
  const [pendingChip, setPendingChip] = useState(null)
  const [chatNotes, setChatNotes] = useState([])
  const [chatAnswers, setChatAnswers] = useState([])
  const [chatStatus, setChatStatus] = useState('')
  const [blankEvenings, setBlankEvenings] = useState(() => loadBlank(store()))
  const [npcStage, setNpcStage] = useState(() => fallbackNpcStage(today))
  const [rpgState, setRpgState] = useState(() => fallbackRpgState(today))
  const [diary, setDiary] = useState(() => fallbackDiary({ date: today }))
  const [npcTalk, setNpcTalk] = useState(null)
  const [npcReply, setNpcReply] = useState('')
  const [feature, setFeature] = useState(null)
  const [diaryNote, setDiaryNote] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerText, setDrawerText] = useState('')
  const [drawerPhoto, setDrawerPhoto] = useState(null)
  const [drawerBusy, setDrawerBusy] = useState(false)
  const [drawerStatus, setDrawerStatus] = useState('')
  const [voiceHint, setVoiceHint] = useState('')
  const [recording, setRecording] = useState(false)
  const [xpToast, setXpToast] = useState('')
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const festival = detectFestival(today)
  const season = seasonCapsule(today, festival)
  const weekStart = weekStartMonday(today)

  useEffect(() => {
    if (!mobile) return
    setMode(parseCityTab(location.pathname, location.search))
  }, [mobile, location.pathname, location.search])

  function changeMode(next) {
    setMode(next)
    if (mobile) navigate(cityTabPath(next), { replace: true })
  }

  function openCalendarDay(day) {
    setPickedDate(day)
    setCalDayOpen(true)
    setMode('calendar')
    if (mobile) navigate(cityTabPath('calendar'), { replace: true })
  }

  function jumpReplayDay(day) {
    const idx = Math.max(0, weekDays.indexOf(day))
    setWeekPickedDay(day)
    setReplay({ playing: false, paused: true, progress: replayProgressForDay(idx, weekDays.length) })
  }

  useEffect(() => {
    const s = store()
    autoReturnUnfinished(s, today)
    setDrafts(loadDrafts(s))
    setPrimaryMap(loadPrimaryMap(s))
    setSkippedGaps(loadSkip(s))
    setRecState(loadRecState(s))
    setBlankEvenings(loadBlank(s))
  }, [today])

  useEffect(() => {
    const tick = setInterval(() => setHm(taipeiHm()), 30000)
    return () => clearInterval(tick)
  }, [])

  async function loadWeek({ refresh = false } = {}) {
    const weekRes = await fetchWeekSchedule({ start: weekStart, days: 14, refresh })
    let rows = normalizeWeekPayload(weekRes)
    if (mobile) {
      try {
        const prevRes = await fetchWeekSchedule({ start: addDays(weekStart, -7), days: 7, refresh })
        const prevRows = normalizeWeekPayload(prevRes) || []
        const seen = new Set((rows || []).map(row => row.id))
        rows = [...prevRows.filter(row => !seen.has(row.id)), ...(rows || [])]
      } catch { /* 上週讀不到就只顯示已載入的日子 */ }
    }
    if (rows) {
      setWeekEvents(rows)
      setWeekMeta(extractWeekMeta(weekRes))
      setOffline(false)
      const end = weekRes?.week_end || ''
      setHorizonPartial(!end || end < addDays(today, 7))
    } else {
      setWeekEvents([])
      setWeekMeta({ footprints: [], warnings: [] })
      setOffline(true)
      setHorizonPartial(true)
    }
    return weekRes
  }

  async function loadWeekSummary() {
    const payload = await fetchWeekSummary({ start: weekStart })
    setWeekSummaryLive(payload?.missing ? null : payload)
  }

  async function loadQuota() {
    const payload = await fetchQuotaStatus()
    setQuotaStatus(normalizeQuotaStatus(payload))
  }

  async function loadWishes() {
    try {
      const payload = await fetchWishlist()
      const remote = (payload.items || []).map(wishFromRemote).filter(Boolean)
      setWishes(remote)
      setWishOffline(false)
    } catch {
      setWishes(loadWishlist(store()))
      setWishOffline(true)
    }
  }

  async function loadLifeLogs({ incremental = false } = {}) {
    const payload = await fetchLifeLog({
      from: weekStart,
      to: addDays(weekStart, 13),
      since: incremental ? lifeStamp : '',
    })
    const incoming = normalizeLifeLogPayload(payload)
    if (incremental) {
      setLifeLogs(prev => {
        const next = applyLifeLogDelta(prev, incoming)
        return next.changed ? next.items : prev
      })
    } else {
      setLifeLogs(incoming)
    }
    const stamp = latestLifeLogStamp(incremental ? [...lifeLogs, ...incoming] : incoming)
    if (stamp) setLifeStamp(stamp)
  }

  async function loadRpgBundle(date = pickedDate) {
    const [npcPayload, rpgPayload, diaryPayload] = await Promise.all([
      fetchNpcStage({ date }),
      fetchRpgState({ date }),
      fetchDiary({ date }),
    ])
    setNpcStage(normalizeNpcStage(npcPayload, date))
    setRpgState(normalizeRpgState(rpgPayload, date))
    setDiary(normalizeDiary(diaryPayload, { date, lifeLogs }))
  }

  async function loadDigests(date = pickedDate) {
    try {
      const brief = await fetchDailyBrief({ date })
      setBriefLive(brief?.missing ? null : brief)
    } catch {
      setBriefLive(null)
    }
    try {
      const recs = await fetchRecommendations({ date })
      setRecsLive(recs?.missing ? null : recs)
    } catch {
      setRecsLive(null)
    }
  }

  useEffect(() => {
    let alive = true
    loadHsinchuWeather({ storage: window.sessionStorage }).then(w => { if (alive) setWeather(w) })
    Promise.allSettled([
      loadWeek(),
      fetchIslandActivity(),
      loadWishes(),
      loadLifeLogs(),
      loadDigests(today),
      loadWeekSummary(),
      loadQuota(),
      loadRpgBundle(today),
    ]).then(([weekRes, actRes]) => {
      if (!alive) return
      if (weekRes.status !== 'fulfilled') {
        setWeekEvents([])
        setWeekMeta({ footprints: [], warnings: [] })
        setOffline(true)
        setHorizonPartial(true)
      }
      if (actRes.status === 'fulfilled') setActivity(cityActivityFromPayload(actRes.value))
      else setActivity(emptyActivity({ offline: true }))
      setLoading(false)
    }).catch(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [today, weekStart])

  useEffect(() => {
    loadDigests(pickedDate)
    loadRpgBundle(pickedDate).catch(() => {
      setNpcStage(fallbackNpcStage(pickedDate))
      setRpgState(fallbackRpgState(pickedDate))
      setDiary(fallbackDiary({ date: pickedDate, lifeLogs }))
    })
  }, [pickedDate])

  useEffect(() => {
    const tick = setInterval(() => {
      loadLifeLogs({ incremental: true }).catch(() => {})
    }, LIFE_LOG_POLL_MS)
    return () => clearInterval(tick)
  }, [lifeStamp, weekStart])

  const dayEvents = useMemo(
    () => visibleRows(weekEvents, drafts, pickedDate),
    [weekEvents, drafts, pickedDate],
  )
  const todayEvents = useMemo(
    () => visibleRows(weekEvents, drafts, today),
    [weekEvents, drafts, today],
  )
  const timelineEvents = useMemo(
    () => fuseTimelineEvents(dayEvents, lifeLogs, pickedDate),
    [dayEvents, lifeLogs, pickedDate],
  )
  const tomorrowEvents = useMemo(
    () => withoutEmptySlots(eventsOn(weekEvents, addDays(today, 1))),
    [weekEvents, today],
  )
  const gaps = useMemo(
    () => findExploreGaps(dayEvents, pickedDate).filter(g => isFutureGap(g, today, hm)),
    [dayEvents, pickedDate, today, hm],
  )
  const nightRest = useMemo(() => findNightRest(pickedDate), [pickedDate])
  const dayHighlights = useMemo(() => highlightEvents(dayEvents).filter(e => !e.allDay), [dayEvents])
  const autoHero = heroAt(dayEvents, pickedDate === today ? hm : '12:00')
  const hero = heroOverride || autoHero
  const mood = heroMood({ events: dayEvents, gaps, hm, festival, weather })
  const openWishes = visibleWishes(wishes)
  const matched = matchWishToGap(openWishes, gaps[0])
  const recapFallback = buildDailyRecap({
    events: todayEvents,
    tomorrowEvents,
    activity,
    today,
    hm,
  })
  const briefView = pickDigestView({
    liveLines: briefLinesFromPayload(briefLive),
    fallbackLines: recapFallback,
    liveOk: !!briefLive,
  })
  const recSource = pickRecSource({
    liveItems: recsFromPayload(recsLive),
    liveOk: !!recsLive,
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
  const dayTrail = useMemo(() => trailSpots(dayHighlights), [dayHighlights])
  const dayStops = useMemo(() => trailSpotStops(dayHighlights), [dayHighlights])
  const dayVisited = useMemo(() => visitedSpotIds(dayHighlights), [dayHighlights])
  const weekFocusEvents = useMemo(() => {
    if (weekPickedDay) return highlightEvents(dayRows(weekPickedDay)).filter(e => !e.allDay)
    return weekAllHighlights
  }, [weekPickedDay, weekEvents, drafts, weekAllHighlights])
  const weekTrail = useMemo(() => trailSpots(weekFocusEvents), [weekFocusEvents])
  const weekVisited = useMemo(() => visitedSpotIds(weekFocusEvents), [weekFocusEvents])
  const weekHeat = useMemo(() => {
    if (weekPickedDay) return []
    return heatEdges(weekDays.map(day => trailSpots(highlightEvents(dayRows(day)).filter(e => !e.allDay))))
  }, [weekPickedDay, weekEvents, drafts, today])
  const weekStay = useMemo(() => longestStaySpot(weekAllHighlights), [weekAllHighlights])
  const weekHero = {
    landmark: weekStay.id,
    spot: weekStay.id,
    action: stayNote(weekStay.id),
    moving: !!replay.playing,
  }
  const weekReplayPath = useMemo(() => {
    const path = []
    for (const day of weekDays) {
      for (const id of trailSpots(highlightEvents(dayRows(day)).filter(e => !e.allDay))) {
        if (!path.length || path[path.length - 1] !== id) path.push(id)
      }
    }
    return path
  }, [weekEvents, drafts, today])
  const visitCounts = useMemo(() => {
    const counts = {}
    for (const day of weekDays) {
      const ids = new Set(highlightEvents(dayRows(day)).filter(e => !e.allDay).map(e => e.landmark).filter(Boolean))
      for (const id of ids) counts[id] = (counts[id] || 0) + 1
    }
    return mergeHeat(counts, lifeLogHeat(lifeLogs, weekDays))
  }, [weekEvents, drafts, today, lifeLogs])
  const pingIds = useMemo(() => pickMapPings(activity, highlightEvents(todayEvents), 2), [activity, todayEvents])
  const calDays = useMemo(() => calendarDays(calRange, today, weekStart), [calRange, today, weekStart])
  const domainDates = mode === 'day' ? [pickedDate] : mode === 'calendar' ? calDays : weekDays
  const domains = useMemo(
    () => countLifeDomains(weekEvents, drafts, { dates: domainDates }),
    [weekEvents, drafts, mode, pickedDate, today, calRange],
  )
  const todayRhythm = useMemo(() => dayRhythm(dayEvents), [dayEvents])
  const weekBal = useMemo(() => weekBalance(weekDayRows), [weekDayRows])
  const next7Bars = useMemo(
    () => domainHours(weekEvents, drafts, { dates: Array.from({ length: 7 }, (_, i) => addDays(today, i)) }),
    [weekEvents, drafts, today],
  )
  const weekHighlightRows = useMemo(() => {
    const coveredUntil = horizonPartial ? weekDays[6] : addDays(today, 7)
    return nextSevenHighlights(withoutEmptySlots(weekEvents), today, { coveredUntil: horizonPartial ? weekDays[6] : coveredUntil })
  }, [weekEvents, today, horizonPartial])
  const weekSummary = useMemo(() => normalizeWeekSummary(weekSummaryLive, {
    weekStart,
    weekDays,
    weekEvents,
    lifeLogs,
    nextWeekRows: weekHighlightRows.rows,
    nextWeekNote: weekHighlightRows.note,
  }), [weekSummaryLive, weekStart, weekDays, weekEvents, lifeLogs, weekHighlightRows])
  const weekFootprints = useMemo(
    () => mergeFootprints(weekSummary.footprints, weekMeta.footprints),
    [weekSummary, weekMeta],
  )
  const replayDay = weekDays[replayDayIndex(replay.progress, weekDays.length)] || weekDays[0]
  useEffect(() => {
    if (!replay.playing && !replay.paused && replay.progress <= 0) return
    if (replayDay) setWeekPickedDay(replayDay)
  }, [replay.playing, replay.paused, replay.progress, replayDay])
  const replayFootprint = weekFootprints.find(row => row.date === replayDay) || null
  const replayLabel = replayCaption({
    day: replayDay,
    footprint: replayFootprint,
    fallbackHighlight: weekDayRows[weekDays.indexOf(replayDay)]
      ? (highlightEvents(weekDayRows[weekDays.indexOf(replayDay)]).filter(e => !e.allDay)[0]?.title || '')
      : '',
  })
  const rhythmGaps = useMemo(() => weekRhythmGaps(weekDays.flatMap(day => dayRows(day))), [weekEvents, drafts, today])
  const facetCounts = useMemo(() => weekFacetCounts(weekDays.flatMap(day => dayRows(day))), [weekEvents, drafts, today])
  const weekGaps = useMemo(
    () => weekDays.flatMap(day => findExploreGaps(dayRows(day), day)).filter(g => isFutureGap(g, today, hm)),
    [weekEvents, drafts, today, hm],
  )
  const calGaps = useMemo(
    () => calDays.flatMap(day => findExploreGaps(dayRows(day), day)).filter(g => isFutureGap(g, today, hm) && !skippedGaps.includes(g.id)),
    [calDays, weekEvents, drafts, today, hm, skippedGaps],
  )
  const recByGapId = useMemo(() => {
    const assigned = assignGapRecommendations(calGaps, { wishes: openWishes, rhythmGaps, facetCounts })
    const live = recsFromPayload(recsLive)
    if (!live.length) return assigned
    const next = { ...assigned }
    calGaps.forEach((gap, i) => {
      const liveRec = live[i] || live.find(item => item.start && item.start === gap.start)
      if (liveRec) next[gap.id] = { ...liveRec, live: true }
    })
    return next
  }, [calGaps, wishes, rhythmGaps, facetCounts, recsLive])
  const calDayTimeline = useMemo(() => buildVerticalTimeline({
    events: dayEvents,
    gaps: gaps.filter(g => !skippedGaps.includes(g.id)),
    recByGapId,
  }), [dayEvents, gaps, skippedGaps, recByGapId])
  const recOrder = calGaps.map(g => g.id)
  const pendingIds = pendingRecIds(recOrder, recState)
  const visiblePendingId = pendingIds.find(id => {
    const gap = calGaps.find(g => g.id === id)
    const start = hmToMin(gap?.start)
    if (blankEvenings[gap?.date] && start != null && start >= 18 * 60) return false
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
    spot: mapHeroSpot(hero),
    landmark: mapHeroSpot(hero),
  }
  const chatSpeakers = useMemo(() => {
    const ids = ['hy', landmarkById(selectedLm).bot, ...lifeLogsOn(lifeLogs, pickedDate).map(item => item.bot)]
    const uniq = [...new Set(ids.filter(Boolean))]
    return uniq.map(id => ({ id, name: personById(id)?.name || id }))
  }, [selectedLm, lifeLogs, pickedDate])
  const chatBubbles = useMemo(() => buildMiniChatBubbles({
    speaker: chatSpeaker,
    lifeLogs: lifeLogsOn(lifeLogs, pickedDate),
    briefLines: briefView.lines,
    briefSource: briefView.source,
    localNotes: chatNotes,
    answers: chatAnswers,
  }), [chatSpeaker, lifeLogs, pickedDate, briefView, chatNotes, chatAnswers])

  useEffect(() => {
    if (!replay.playing || replay.paused) return
    let raf
    const duration = replayDurationMs(7)
    let t0 = performance.now() - replay.progress * duration
    const tick = now => {
      const p = Math.min(1, (now - t0) / duration)
      setReplay(r => ({ ...r, progress: p, playing: p < 1, paused: false }))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [replay.playing, replay.paused])

  function refreshLocal() {
    const s = store()
    setDrafts(loadDrafts(s))
    if (wishOffline) setWishes(loadWishlist(s))
  }

  function cheerUp(text) {
    setCheer(text)
  }

  async function refreshAll() {
    setLoading(true)
    try {
      await Promise.allSettled([
        loadWeek({ refresh: true }),
        loadWishes(),
        loadLifeLogs(),
        loadDigests(pickedDate),
        loadWeekSummary(),
        loadQuota(),
        loadRpgBundle(pickedDate),
      ])
    } finally {
      setLoading(false)
    }
  }

  function goLandmark(id, action) {
    setSelectedLm(id)
    setChatSpeaker(landmarkById(id).bot || 'hy')
    setHeroOverride({ landmark: id, action: action || landmarkById(id).hint, moving: true })
    window.setTimeout(() => setHeroOverride(prev => (prev?.landmark === id ? { ...prev, moving: false } : prev)), 1500)
    touchLandmark(store(), today, id)
    if (id === 'care') saveDayLog(store(), today, { ...loadDayLog(store(), today), food: '有好好吃飯' })
    cheerUp('這一小步很剛好。')
  }

  async function persistWish(input) {
    const title = String(input?.title || '').trim()
    if (!title) return
    if (!wishOffline) {
      try {
        await postWishlist(wishToRemote(input))
        await loadWishes()
        return
      } catch {
        setWishOffline(true)
      }
    }
    addWish(store(), input)
    setWishes(loadWishlist(store()))
  }

  async function persistRemoveWish(id) {
    if (!wishOffline) {
      try {
        await deleteWishlist(id)
        await loadWishes()
        return
      } catch {
        setWishOffline(true)
      }
    }
    removeWish(store(), id)
    setWishes(loadWishlist(store()))
  }

  async function persistWishStatus(id, status) {
    if (!wishOffline && id) {
      try {
        await patchWishlist(id, { status })
        await loadWishes()
      } catch {
        setWishOffline(true)
      }
    }
  }

  function showXpToast(text) {
    if (!text) return
    setXpToast(text)
    window.setTimeout(() => setXpToast(current => (current === text ? '' : current)), 1400)
  }

  function bumpXp(delta) {
    if (!delta) return
    setRpgState(prev => ({ ...prev, xp: applyXpDelta(prev.xp, delta) }))
    showXpToast(xpToastText(delta))
  }

  function walkTo(id, action) {
    goLandmark(id, action)
  }

  function openNpc(botId) {
    const npc = (npcStage.npcs || []).find(item => item.bot_id === botId)
    if (!npc) {
      openBotLegacy(botId)
      return
    }
    walkTo(npc.landmark, npc.bubble)
    touchBot(store(), today, botId)
    setNpcTalk(npc)
    setNpcReply('')
    setRpg(null)
    setDialog(null)
  }

  function openBotLegacy(botId) {
    if (!botId || botId === 'hy') return
    const talk = botTalk(botId, activity)
    touchBot(store(), today, botId)
    setChatSpeaker(botId)
    setRpg({ botId, ...talk })
    setDialog(null)
  }

  function openBot(botId) {
    openNpc(botId)
  }

  async function claimEgg(egg) {
    if (!egg?.egg_id) return
    setFeature({
      kind: 'egg',
      title: egg.title,
      quote: egg.description,
    })
    try {
      await postClaimEgg({ egg_id: egg.egg_id })
    } catch { /* 後端尚未合併時仍可看旁白 */ }
    setRpgState(prev => ({ ...prev, easter_eggs: markEggClaimed(prev.easter_eggs, egg.egg_id) }))
  }

  async function saveDiaryNote() {
    const note = diaryNote.trim()
    if (!note) return
    try {
      const saved = await postDiary({ date: pickedDate, user_note: note })
      setDiary(normalizeDiary(saved?.date ? saved : { ...diary, user_note: note, user_notes: [...(diary.user_notes || []), note] }, { date: pickedDate, lifeLogs }))
      setDiaryNote('')
    } catch {
      setDiary(prev => ({ ...prev, user_note: note, user_notes: [...(prev.user_notes || []), note] }))
      setDiaryNote('')
    }
  }

  async function toggleQuest(wish, completed) {
    if (!wish?.id) return
    try {
      if (!wishOffline) {
        const saved = await patchWishlist(wish.id, { completed })
        await loadWishes()
        if (completed) bumpXp(saved?.xp_delta || { experience: 2, capability: 1 })
        return
      }
    } catch {
      setWishOffline(true)
    }
    setWishes(toggleWishCompleted(store(), wish.id, completed))
    if (completed) bumpXp({ experience: 2, capability: 1 })
  }

  async function pickDrawerPhoto(file) {
    const preview = URL.createObjectURL(file)
    setDrawerPhoto({ file, preview, media_id: null, photo_url: null })
    try {
      const payload = await photoPayloadFromFile(file)
      const saved = await postCityMedia(payload)
      setDrawerPhoto({ file, preview, media_id: saved.media_id, photo_url: saved.photo_url })
      setDrawerStatus('照片已附上。')
    } catch (err) {
      setDrawerStatus(err?.message || '照片先留在本機預覽，送出時會再試一次。')
    }
  }

  async function toggleRecord() {
    if (recording) {
      recorderRef.current?.stop()
      setRecording(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = window.MediaRecorder?.isTypeSupported?.('audio/webm') ? 'audio/webm' : ''
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = ev => { if (ev.data?.size) chunksRef.current.push(ev.data) }
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop())
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        try {
          const audio_base64 = await blobToBase64(blob)
          const result = await postLifeLogTranscribe({
            audio_base64,
            filename: audioFilename(blob.type),
            content_type: blob.type || 'audio/webm',
          })
          if (result?.text) setDrawerText(prev => (prev ? `${prev} ${result.text}` : result.text))
          setVoiceHint('')
        } catch (err) {
          setVoiceHint(err?.message || '目前沒有可用的語音轉寫金鑰，請改用文字隨手記')
        }
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
      setVoiceHint('正在聽你說…再按一次停止。')
    } catch {
      setVoiceHint('無法使用麥克風，請改用文字隨手記。')
    }
  }

  async function submitDrawer(kind) {
    const text = drawerText.trim()
    if (!text) {
      setDrawerStatus('先寫一句再送出。')
      return
    }
    setDrawerBusy(true)
    try {
      if (kind === 'note') {
        const saved = await postLifeLog(buildUserNotePayload({
          text, date: pickedDate, time: hm, landmark: selectedLm,
          media_id: drawerPhoto?.media_id, photo_url: drawerPhoto?.photo_url,
        }))
        const item = normalizeLifeLogPayload({ items: [saved] })[0]
        if (item) setLifeLogs(prev => applyLifeLogDelta(prev, [item]).items)
        bumpXp(saved?.xp_delta || { experience: 1, capability: 0 })
        setDrawerStatus('已記下這句感想。')
      } else {
        await persistWish({ title: text, minutes: 45, landmark: selectedLm })
        setDrawerStatus(wishOffline ? '已存在本機許願清單。' : '已加入許願。')
      }
      setDrawerText('')
      setDrawerPhoto(null)
    } catch (err) {
      setDrawerStatus(err?.message || '寫入失敗，請稍後再試。')
    } finally {
      setDrawerBusy(false)
    }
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
    persistWishStatus(suggest.wishId || suggest.id, 'scheduled')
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
    const detail = buildRecDetail({ gap, rec, rhythmGaps })
    setApproveDraft(buildApproveDraft({ gap: { ...gap, date: day }, rec: { ...rec, reason: detail?.reason } }))
    setApproveError('')
    setApproveSuccess(null)
    setOpenRec(gap.id)
  }

  async function confirmApprove() {
    if (!approveDraft) return
    setApproveBusy(true)
    setApproveError('')
    try {
      const result = await postCalendarApprove(approveRequestBody(approveDraft))
      const state = markRecAgreed(store(), selectedRecId, { gap: selectedGap, rec: selectedRec, detail: selectedDetail })
      setRecState(state)
      addDraft(store(), {
        title: approveDraft.title,
        date: approveDraft.date,
        start: approveDraft.start_time,
        durationMin: selectedRec?.minutes,
        landmark: selectedRec?.landmark,
        status: 'confirmed',
      })
      refreshLocal()
      await loadWeek({ refresh: true })
      setApproveSuccess(result)
      cheerUp('已寫入個人主曆。')
    } catch (err) {
      setApproveError(err?.message || '寫入主曆失敗，請稍後再試。')
    } finally {
      setApproveBusy(false)
    }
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

  function askMiniChat() {
    const text = input.trim()
    if (!text) return
    if (isCacheQuestion(text)) {
      const line = cacheShortAnswer({
        question: text,
        gaps,
        recs: Object.values(recByGapId),
        rhythmGaps,
      })
      setChatAnswers(prev => [...prev, { id: `ans-${Date.now()}`, botId: chatSpeaker, name: personById(chatSpeaker)?.name || 'HY', text: line, kind: 'answer' }])
      setInput('')
      return
    }
    setChatStatus('可以按「記一句感想」或「加入許願」，確認後才會寫入。')
  }

  function pickChip(chipId) {
    if (chipNeedsText(chipId) && !input.trim()) {
      setChatStatus('先在輸入框寫一句，再按確認。')
      return
    }
    setPendingChip(chipId)
    setChatStatus('')
  }

  async function confirmChip() {
    const chip = pendingChip
    const text = input.trim()
    setPendingChip(null)
    try {
      if (chip === 'note') {
        const saved = await postLifeLog(buildUserNotePayload({
          text, date: pickedDate, time: hm, landmark: selectedLm,
        }))
        const item = normalizeLifeLogPayload({ items: [saved] })[0]
        if (item) setLifeLogs(prev => applyLifeLogDelta(prev, [item]).items)
        setChatNotes(prev => [...prev, { id: `note-${Date.now()}`, botId: 'hy', name: 'HY', text, kind: 'note' }])
        setChatStatus('已寫入生活日記。')
      } else if (chip === 'wish') {
        await persistWish({ title: text, minutes: 45, landmark: selectedLm })
        setChatStatus(wishOffline ? '已存在本機許願清單。' : '已加入許願清單。')
      } else if (chip === 'blank') {
        const saved = await postLifeLog(buildBlankEveningPayload({ date: pickedDate, time: '20:00' }))
        const item = normalizeLifeLogPayload({ items: [saved] })[0]
        if (item) setLifeLogs(prev => applyLifeLogDelta(prev, [item]).items)
        const next = { ...blankEvenings, [pickedDate]: true }
        setBlankEvenings(next)
        saveBlank(store(), next)
        const evening = weekGaps.filter(g => g.date === pickedDate && (hmToMin(g.start) ?? 0) >= 18 * 60)
        let state = recState
        for (const gap of evening) state = markRecCancelled(store(), gap.id)
        setRecState(state)
        setChatStatus('今晚已留空，晚間推薦先保留。')
      }
      setInput('')
    } catch (err) {
      setChatStatus(err?.message || '寫入失敗，請稍後再試。')
    }
  }

  const miniChatProps = {
    speaker: chatSpeaker,
    speakers: chatSpeakers,
    bubbles: chatBubbles,
    input,
    setInput,
    pendingChip,
    onPickSpeaker: setChatSpeaker,
    onChip: pickChip,
    onConfirmChip: confirmChip,
    onCancelChip: () => setPendingChip(null),
    onAsk: askMiniChat,
    status: chatStatus || cheer,
  }
  const miniChat = (
    <MiniChat {...miniChatProps} />
  )

  async function postNote(text) {
    const saved = await postLifeLog(buildUserNotePayload({
      text, date: pickedDate, time: hm, landmark: selectedLm,
    }))
    const item = normalizeLifeLogPayload({ items: [saved] })[0]
    if (item) setLifeLogs(prev => applyLifeLogDelta(prev, [item]).items)
    setChatNotes(prev => [...prev, { id: `note-${Date.now()}`, botId: 'hy', name: 'HY', text, kind: 'note' }])
    bumpXp(saved?.xp_delta || { experience: 1, capability: 0 })
  }

  const overlays = (
    <>
      {npcTalk && (
        <RpgDialog
          npc={npcTalk}
          reply={npcReply}
          onQuickReply={item => setNpcReply(item.reply)}
          onOpenCard={() => setFeature({
            kind: 'npc',
            title: npcTalk.feature_card.title,
            quote: npcTalk.feature_card.quote,
            imageUrl: npcTalk.feature_card.image_url,
          })}
          onDeepChat={() => {
            const path = deepChatPath(npcTalk.bot_id)
            if (path) navigate(path)
            else setNpcReply(npcTalk.deep_chat_hint)
          }}
          onClose={() => { setNpcTalk(null); setNpcReply('') }}
        />
      )}
      {feature && (
        <FeatureCard
          title={feature.title}
          quote={feature.quote}
          imageUrl={feature.imageUrl}
          lines={feature.lines || []}
          photos={feature.photos || []}
          note={feature.kind === 'diary' && diary.user_note ? `你寫過：${diary.user_note}` : ''}
          noteValue={diaryNote}
          onNoteChange={setDiaryNote}
          onSaveNote={feature.kind === 'diary' ? saveDiaryNote : null}
          onClose={() => setFeature(null)}
        />
      )}
      <LifeLogDrawer
        open={drawerOpen}
        onOpen={() => setDrawerOpen(true)}
        onClose={() => setDrawerOpen(false)}
        text={drawerText}
        setText={setDrawerText}
        photoPreview={drawerPhoto?.preview}
        onPickPhoto={pickDrawerPhoto}
        onClearPhoto={() => setDrawerPhoto(null)}
        recording={recording}
        onToggleRecord={toggleRecord}
        voiceHint={voiceHint}
        status={drawerStatus}
        busy={drawerBusy}
        onSubmitNote={() => submitDrawer('note')}
        onSubmitWish={() => submitDrawer('wish')}
      />
      {xpToast && <div className="hc-xptoast" role="status">{xpToast}</div>}
    </>
  )

  if (mobile) {
    return (
      <MobileHyCity
        today={today}
        pickedDate={pickedDate}
        setPickedDate={setPickedDate}
        mode={mode}
        onChangeMode={changeMode}
        hm={hm}
        weather={weather}
        loading={loading}
        offline={offline}
        wishOffline={wishOffline}
        refreshAll={refreshAll}
        domains={domains}
        todayRhythm={todayRhythm}
        weekBal={weekBal}
        weekDays={weekDays}
        weekDayRows={weekDayRows}
        weekStart={weekStart}
        dayEvents={dayEvents}
        timelineEvents={timelineEvents}
        gaps={gaps}
        skippedGaps={skippedGaps}
        recByGapId={recByGapId}
        briefView={briefView}
        chatBubbles={chatBubbles}
        wishes={wishes}
        lifeLogs={lifeLogs}
        activity={activity}
        dayHero={dayHero}
        dayTrail={dayTrail}
        dayStops={dayStops}
        dayVisited={dayVisited}
        pingIds={pingIds}
        selectedLm={selectedLm}
        mood={mood}
        festival={festival}
        weekHero={weekHero}
        weekTrail={weekTrail}
        weekVisited={weekVisited}
        weekHeat={weekHeat}
        visitCounts={visitCounts}
        weekReplayPath={weekReplayPath}
        replay={replay}
        setReplay={setReplay}
        rhythmGaps={rhythmGaps}
        rowsOnDate={dayRows}
        approveDraft={approveDraft}
        approveBusy={approveBusy}
        approveError={approveError}
        approveSuccess={approveSuccess}
        onConfirmApprove={confirmApprove}
        onCancelApprove={() => { setApproveDraft(null); setApproveSuccess(null); setApproveError('') }}
        onOpenApprove={agreeRec}
        onPickLandmark={id => { goLandmark(id); setDialog({ kind: 'hero', line: `${landmarkById(id).name}。${landmarkById(id).hint}` }) }}
        onPickBot={openBot}
        onPickPing={openPing}
        persistWish={persistWish}
        postNote={postNote}
        miniChatProps={miniChatProps}
        quotaStatus={quotaStatus}
        npcStage={npcStage}
        rpgState={rpgState}
        diary={diary}
        onOpenDiary={() => setFeature({
          kind: 'diary',
          title: '主角冒險日記',
          lines: diaryFullLines(diary),
          photos: diaryPhotos(diary),
        })}
        onToggleQuest={toggleQuest}
        onPickEgg={claimEgg}
        overlays={overlays}
        weekSummary={weekSummary}
        weekFootprints={weekFootprints}
        replayLabel={replayLabel}
        calDayOpen={calDayOpen}
        setCalDayOpen={setCalDayOpen}
        replayDay={replayDay}
        onJumpReplayDay={jumpReplayDay}
      />
    )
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
          <WeekBattery variant="city" status={quotaStatus} />
          {mode === 'day' && <RpgHud rpg={rpgState} />}
          <span className="hc-weatherpill">新竹 {weather.temp != null ? `${Math.round(weather.temp)}°` : '—'} · {weather.label}</span>
          {season && <span className="hc-festpill">{season}</span>}
          <button type="button" className="hc-btn" onClick={refreshAll}>重新整理</button>
        </div>
      </header>

      {(offline || loading || wishOffline) && (
        <p className="hc-offline" role="status">
          {loading ? '正在讀取本週行程…' : (wishOffline ? '離線本機模式' : '未連線')}
        </p>
      )}

      {mode === 'day' && (
        <section className="hc-card hc-timeline-bar">
          <div className="hy-card-head hc-adv-head"><h2 className="hc-title">今日冒險路線</h2><span className="hy-note">{formatMdWeek(pickedDate)}</span></div>
          <AdventureTimeline
            events={timelineEvents}
            gaps={gaps.filter(g => !skippedGaps.includes(g.id))}
            nightRest={nightRest}
            hm={pickedDate === today ? hm : '12:00'}
            isToday={pickedDate === today}
            onPickGap={gap => draftSuggest(matched || HEAL_CARDS[2], gap)}
            onPickEvent={ev => setDialog({ kind: 'hero', line: `${ev.start} ${ev.title}${ev.note ? `。${ev.note}` : ''}` })}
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
                  data-day={day}
                  className={'hc-week-day' + (day === today ? ' is-today' : '') + (weekPickedDay === day ? ' is-picked' : '')}
                  onClick={() => jumpReplayDay(day)}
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
            pingIds={pingIds}
            wishPin={wishPin}
            expression={mood.expression}
            walking={!!dayHero.moving}
            mapKind="day"
            mapDate={pickedDate}
            visitedIds={dayVisited}
            npcs={npcStage.npcs}
            worldState={rpgState.world_state}
            easterEggs={rpgState.easter_eggs}
            onPickEgg={claimEgg}
            onPickLandmark={id => { goLandmark(id); setDialog({ kind: 'hero', line: `${landmarkById(id).name}。${landmarkById(id).hint}` }) }}
            onPickBot={openBot}
            onPickPing={openPing}
          />
          <div className="hc-panel">
            <DiaryCard
              diary={diary}
              onOpen={() => setFeature({
                kind: 'diary',
                title: '主角冒險日記',
                lines: diaryFullLines(diary),
                photos: diaryPhotos(diary),
              })}
            />
            <section className="hc-card hc-recap is-evening">
              <div className="hy-card-head">
                <h2 className="hc-title">今日 3 行小報</h2>
                <span className={'hc-src-tag' + (briefView.source === 'live' ? ' is-live' : '')}>{briefView.label}</span>
              </div>
              <ol className="hc-recap-lines">{briefView.lines.map(line => <li key={line}>{line}</li>)}</ol>
            </section>

            <SideQuestList
              wishes={wishes}
              wishOffline={wishOffline}
              onToggle={toggleQuest}
              onSchedule={wish => draftSuggest(wish, gaps[0])}
            />
            <section className="hc-card hc-nearcard">
              <div className="hc-nearhead">
                <h2 className="hc-title">附近 Bot</h2>
                <div className="hc-near">
                  {(nearby.length ? nearby : []).map(bot => (
                    <button key={bot.id} type="button" className="hc-near-item" onClick={() => openBot(bot.id)}>
                      <PixelPortrait id={bot.id} name={bot.name} size={28} expression={mood.expression} ping={bot.ping} showExpr={false} />
                      <span>{bot.name}</span>
                    </button>
                  ))}
                  {nearby.length === 0 && <p className="hy-note">這一站暫時沒有附近的 Bot。</p>}
                </div>
              </div>
            </section>
            {miniChat}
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
              visitCounts={visitCounts}
              pingIds={[]}
              mapKind="week"
              mapDate={weekPickedDay || weekStart}
              weekStart={weekStart}
              festival={festival}
              visitedIds={weekVisited}
              heatEdges={weekHeat}
              highlightTrail={weekPickedDay ? weekTrail : null}
              stayNote={replay.playing ? '' : stayNote(weekStay.id)}
              replay={{ ...replay, path: weekReplayPath }}
              expression="happy"
              walking={false}
              onPickLandmark={id => { setSelectedLm(id) }}
            />
            <div className="hc-replaybar">
              <p className="hc-replaycap" role="status">{replay.playing || replay.paused || replay.progress > 0 ? replayLabel.line : '按重播，依序看每天足跡。'}</p>
              <button
                type="button"
                className="hc-btn is-primary"
                onClick={() => setReplay(r => r.playing && !r.paused
                  ? { ...r, paused: true }
                  : { playing: true, paused: false, progress: r.progress >= 1 ? 0 : r.progress })}
              >
                {replay.playing && !replay.paused ? '暫停' : (replay.paused ? '繼續' : '▶ 重播本週')}
              </button>
            </div>
          </section>
          <div className="hc-panel">
            <GrowthMetrics title="能力提升" items={weekSummary.capability_growth.items} />
            <GrowthMetrics title="體驗提升" items={weekSummary.experience_growth.items} />
            <TimeMetrics buckets={weekSummary.time_distribution.buckets} />
            <section className="hc-card">
              <h2 className="hc-title">下週重點</h2>
              {weekSummary.next_week.note && <p className="hy-note">{weekSummary.next_week.note}</p>}
              {(weekSummary.next_week.rows || []).length === 0 && !weekSummary.next_week.note && <p className="hy-note">下週還沒有特別行程。</p>}
              <ul className="hc-next7">
                {(weekSummary.next_week.rows || []).map(row => (
                  <li key={row.id || `${row.date}-${row.start}-${row.title}`}>
                    <b>{String(row.date || '').slice(5)} {row.start || ''}</b>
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
                  <button type="button" className="hc-btn is-primary" onClick={() => { persistWish(gap.wish); cheerUp('已加入許願清單。') }}>加入許願</button>
                </div>
              ))}
            </section>
            {miniChat}
          </div>
        </div>
      )}

      {mode === 'calendar' && (
        <div className="hc-cal">
          <section className="hc-card">
            <div className="hc-calrange" role="tablist" aria-label="行事曆區間">
              {CAL_RANGES.map(r => (
                <button key={r.id} type="button" className={calRange === r.id ? 'is-on' : ''} onClick={() => { setCalRange(r.id); setCalDayOpen(false) }}>{r.label}</button>
              ))}
            </div>
            {!calDayOpen && (
              <WeekTimeGrid
                days={calDays}
                rowsOnDate={dayRows}
                today={today}
                onPickDay={day => { setPickedDate(day); setCalDayOpen(true) }}
              />
            )}
            {calDayOpen && (
              <>
                <div className="hc-caldayhead">
                  <button type="button" className="hc-btn" onClick={() => setCalDayOpen(false)}>返回 7 天全貌</button>
                  <h2 className="hc-title">{formatMdWeek(pickedDate)} 明細</h2>
                </div>
                <div className="hc-cal-grid is-day">
                  <div className="hc-cal-h" />
                  <div className="hc-cal-h">週{WEEKDAY[weekdayUtc(pickedDate)]} {pickedDate.slice(8)}</div>
                  {HOURS.map(hour => (
                    <CalendarRow
                      key={hour}
                      hour={hour}
                      days={[pickedDate]}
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
                      recLabel={recSource.label}
                      blankEvenings={blankEvenings}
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
                <div className="hc-m-tl hc-caldaylist">
                  {calDayTimeline.map(row => (
                    row.type === 'event' ? (
                      <article key={row.id} className="hc-m-tlitem">
                        <time>{row.start}</time>
                        <i className="hc-m-bar" data-d={row.domain} />
                        <div><b>{row.title}</b></div>
                      </article>
                    ) : (
                      <article key={row.id} className="hc-m-tlitem is-gap">
                        <time>{row.start}</time>
                        <i className="hc-m-bar" data-d="personal" />
                        <div>
                          <b>{row.rec?.title || `空檔 ${row.hours}h`}</b>
                          <button type="button" className="hc-btn is-primary" onClick={() => row.gap && agreeRec(pickedDate, row.gap, row.rec || { title: '留一段空白', minutes: 45, landmark: 'park' })}>同意這段推薦</button>
                        </div>
                      </article>
                    )
                  ))}
                </div>
              </>
            )}
          </section>
          <aside className="hc-panel hc-wishpane">
            <section className="hc-card hc-recdetail">
              <div className="hc-recnav">
                <h2 className="hc-title">待審推薦詳情卡</h2>
                <span>{recTotal ? `${recIndex + 1}/${recTotal}` : '0/0'}</span>
              </div>
              <span className={'hc-src-tag' + (recSource.source === 'live' && selectedRec?.live ? ' is-live' : '')}>
                {selectedRec?.live ? 'AI 推薦' : recSource.label}
              </span>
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
                  {recStatus(recState, selectedDetail.id) === 'agreed' && <p className="hy-note">已同意，並在確認後寫入個人主曆。</p>}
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
              <p className="hy-note">{wishOffline ? '離線本機模式。' : '跨裝置同步。'}拖到未來空檔，或按一下排進草稿。未確認前不會寫入主曆。</p>
              <div className="hc-quick">
                {(openWishes.length ? openWishes : HEAL_CARDS).map(w => (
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
              <form className="hc-input" onSubmit={e => { e.preventDefault(); if (input.trim()) { persistWish({ title: input.trim(), minutes: 45 }); setInput('') } }}>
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
            {miniChat}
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
              <button type="button" className="hc-btn" onClick={() => { persistWish(rpg.suggest); setRpg(null); setDialog({ kind: 'hero', line: `已把「${rpg.suggest.title}」存進許願清單。` }); cheerUp('已收進許願清單。') }}>存進許願清單</button>
              <button type="button" className="hc-btn" onClick={() => { setRpg(null); setDialog({ kind: 'hero', line: gentleSkipNote(rpg.botId === 'wade' ? 'gym' : '') }); cheerUp('先跳過也沒關係。') }}>先跳過</button>
            </div>
          </div>
        </div>
      )}

      <ApproveDialog
        draft={approveDraft}
        busy={approveBusy}
        error={approveError}
        success={approveSuccess}
        onConfirm={confirmApprove}
        onCancel={() => { setApproveDraft(null); setApproveSuccess(null); setApproveError('') }}
      />
      {dialog && !rpg && !npcTalk && (
        <p className="hc-toast" role="status">{dialog.line}</p>
      )}
      {mode === 'day' && overlays}
    </div>
  )
}

function CalendarRow({
  hour, days, weekEvents, drafts, recByGapId, skippedGaps, recState, selectedRecId, primaryMap,
  openConflict, today, hm, onToggleConflict, onPickPrimary, onOpenRec, onDropWish, recLabel, blankEvenings,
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
          if (blankEvenings?.[day] && s != null && s >= 18 * 60) return false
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
                  <b>{rec?.live ? 'AI 推薦' : recLabel || '✨ 推薦'}</b>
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
