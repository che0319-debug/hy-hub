import { useEffect, useMemo, useState } from 'react'
import '../hy-city/hy-city.css'
import { fetchIslandActivity, fetchWeekSchedule } from '../api'
import CityMap from '../hy-city/CityMap'
import PixelPortrait, { PlaceIcon } from '../hy-city/PixelPortrait'
import { personById } from '../hy-city/cast.mjs'
import { HEAL_CARDS, landmarkById } from '../hy-city/landmarks.mjs'
import { findGaps } from '../hy-city/gaps.mjs'
import {
  eventsOn, heroAt, mergeDraftsIntoDay, normalizeWeekPayload, trailOf, trailStops,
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
import { weekDomainSpread, weekHighlight, weekLifeBars } from '../hy-city/progress.mjs'
import { addDays, formatMdWeek, hmToMin, taipeiHm, taipeiYmd, weekStartMonday, weekdayUtc } from '../hy-city/time.mjs'

const MODES = [
  { id: 'day', label: '日景' },
  { id: 'week', label: '本週' },
  { id: 'calendar', label: '行事曆' },
]
const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']
const HOURS = Array.from({ length: 13 }, (_, i) => 9 + i)

function store() {
  try { return window.localStorage } catch { return null }
}

function weekRhythm(events, gaps, ymd) {
  const hours = (events || []).reduce((n, e) => n + (Number(e.durationMin) || 60), 0) / 60
  const free = (gaps || []).reduce((n, g) => n + g.hours, 0)
  const weekend = [0, 6].includes(weekdayUtc(ymd))
  if (hours >= 5) return { title: '忙碌日', sub: '行程比較滿，晚上留白' }
  if ((events || []).some(e => e.landmark === 'lab') && hours >= 3) return { title: '專注流', sub: '本業節奏穩' }
  if ((events || []).some(e => e.landmark === 'home')) return { title: '家庭時光', sub: '晚上有人相伴' }
  if (weekend && hours <= 3) return { title: '悠閒午後', sub: '空白多，可慢慢排' }
  if (free >= 6) return { title: '休息重整', sub: '空檔夠，適合充電' }
  return { title: '平衡日', sub: '有做事也有空檔' }
}

function seasonCapsule(ymd, festival) {
  if (festival) return festival.name
  const month = Number(String(ymd).slice(5, 7))
  if (month === 12 || month <= 2) return '冬季'
  return ''
}

export default function HyCity() {
  const today = taipeiYmd()
  const [mode, setMode] = useState('day')
  const [pickedDate, setPickedDate] = useState(today)
  const [hm, setHm] = useState(taipeiHm())
  const [weather, setWeather] = useState(() => fallbackWeather())
  const [activity, setActivity] = useState(() => emptyActivity())
  const [weekEvents, setWeekEvents] = useState([])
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
  const festival = detectFestival(today)
  const season = seasonCapsule(today, festival)

  useEffect(() => {
    const s = store()
    autoReturnUnfinished(s, today)
    setWishes(loadWishlist(s))
    setDrafts(loadDrafts(s))
  }, [today])

  useEffect(() => {
    const tick = setInterval(() => setHm(taipeiHm()), 30000)
    return () => clearInterval(tick)
  }, [])

  useEffect(() => {
    let alive = true
    loadHsinchuWeather({ storage: window.sessionStorage }).then(w => { if (alive) setWeather(w) })
    Promise.allSettled([fetchWeekSchedule(), fetchIslandActivity()]).then(([weekRes, actRes]) => {
      if (!alive) return
      if (weekRes.status === 'fulfilled') {
        const rows = normalizeWeekPayload(weekRes.value)
        if (rows) {
          setWeekEvents(rows)
          setOffline(false)
        } else {
          setWeekEvents([])
          setOffline(true)
        }
      } else {
        setWeekEvents([])
        setOffline(true)
      }
      if (actRes.status === 'fulfilled') setActivity(cityActivityFromPayload(actRes.value))
      else setActivity(emptyActivity({ offline: true }))
      setLoading(false)
    })
    return () => { alive = false }
  }, [today])

  const dayEvents = useMemo(
    () => mergeDraftsIntoDay(eventsOn(weekEvents, pickedDate), drafts, pickedDate),
    [weekEvents, drafts, pickedDate],
  )
  const todayEvents = useMemo(
    () => mergeDraftsIntoDay(eventsOn(weekEvents, today), drafts, today),
    [weekEvents, drafts, today],
  )
  const tomorrowEvents = useMemo(
    () => eventsOn(weekEvents, addDays(today, 1)),
    [weekEvents, today],
  )
  const gaps = useMemo(() => findGaps(dayEvents, pickedDate), [dayEvents, pickedDate])
  const trail = useMemo(() => trailOf(todayEvents), [todayEvents])
  const stops = useMemo(() => trailStops(todayEvents), [todayEvents])
  const autoHero = heroAt(dayEvents, pickedDate === today ? hm : '12:00')
  const hero = heroOverride || autoHero
  const mood = heroMood({ events: dayEvents, gaps, hm, festival, weather })
  const matched = matchWishToGap(wishes, gaps[0])
  const log = loadDayLog(store(), today)
  const recap = buildDailyRecap({
    landmarks: log.landmarks.length ? log.landmarks : trail,
    wishesDone: log.wishesDone,
    bots: log.bots.map(id => personById(id)?.name || id),
    events: todayEvents,
    draftsDone: drafts.filter(d => d.date === today && d.status === 'done').map(d => d.title),
    tomorrowEvents,
    food: log.food,
    rhythm: log.rhythm,
  })
  const nearby = nearbyBots(activity, hero.landmark)
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStartMonday(today), i))
  function dayRows(day) {
    return mergeDraftsIntoDay(eventsOn(weekEvents, day), drafts, day)
  }
  const visitCounts = useMemo(() => {
    const counts = {}
    for (const day of weekDays) {
      for (const id of trailOf(dayRows(day))) counts[id] = (counts[id] || 0) + 1
    }
    return counts
  }, [weekEvents, drafts, today])
  const pingIds = useMemo(() => pickMapPings(activity, todayEvents, 2), [activity, todayEvents])
  const bars = useMemo(() => weekLifeBars(weekEvents, drafts), [weekEvents, drafts])
  const highlight = useMemo(() => weekHighlight({ events: weekEvents, wishes, drafts }), [weekEvents, wishes, drafts])
  const domains = useMemo(() => weekDomainSpread(weekEvents), [weekEvents])
  const wishPin = wishFocus ? landmarkById(wishFocus.landmark).id : null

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
    setDialog({ kind: 'hero', line: `已把「${suggest.title}」排進草稿。這只存在本機，不會寫入 Google 行事曆。` })
    cheerUp('已放進草稿，隨時可以再調整。')
  }

  const timelineNodes = []
  for (const ev of dayEvents) timelineNodes.push({ type: 'event', ...ev })
  for (const gap of gaps) timelineNodes.push({ type: 'gap', ...gap })
  timelineNodes.sort((a, b) => String(a.start).localeCompare(String(b.start)))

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
        <div className="hc-status-right">
          <span className="hc-weatherpill">新竹 {weather.temp != null ? `${Math.round(weather.temp)}°` : '—'} · {weather.label}</span>
          {season && <span className="hc-festpill">{season}</span>}
        </div>
      </header>

      <div className="hc-bars" aria-label="本週生活狀態">
        {bars.map(bar => (
          <div key={bar.id} className="hc-minibar" data-tone={bar.tone}>
            <span>{bar.label}</span>
            <i><b style={{ width: `${bar.value}%` }} /></i>
          </div>
        ))}
      </div>

      {(offline || loading) && (
        <p className="hc-offline" role="status">{loading ? '正在讀取本週行程…' : '未連線'}</p>
      )}

      {mode === 'day' && (
        <div className="hc-layout is-day">
          <CityMap
            hero={hero}
            trail={trail}
            trailStops={stops}
            weather={weather}
            festival={festival}
            selected={selectedLm}
            pingIds={pingIds}
            wishPin={wishPin}
            expression={mood.expression}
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
              <div className="hy-card-head"><h2 className="hc-title">今日時間軸</h2><span className="hy-note">{formatMdWeek(pickedDate)}</span></div>
              <div className="hc-timeline-h">
                {timelineNodes.length === 0 && <p className="hy-note">這天沒有行程，空檔會亮起金色問號。</p>}
                {timelineNodes.map(node => node.type === 'gap' ? (
                  <button key={node.id} type="button" className="hc-tl-node hc-tl-gap" onClick={() => draftSuggest(matched || HEAL_CARDS[2], node)}>
                    <span className="hc-qball">?</span>
                    <span className="hc-gapchip">空檔 {node.hours} 小時</span>
                  </button>
                ) : (
                  <div key={node.id} className="hc-tl-node">
                    <span className="hc-tl-dot" />
                    <time>{node.start}</time>
                    <small>{node.title}</small>
                  </div>
                ))}
              </div>
              {drafts.filter(d => d.date === pickedDate && d.status === 'draft').map(d => (
                <div key={d.id} className="hc-draft">
                  <span>{d.start} {d.title}（本地草稿）</span>
                  <button type="button" className="hc-btn" onClick={() => { completeDraft(store(), d.id); const logNow = loadDayLog(store(), today); saveDayLog(store(), today, { ...logNow, wishesDone: [...logNow.wishesDone, d.title] }); refreshLocal(); cheerUp('完成了，記上一筆。') }}>完成這件</button>
                  <button type="button" className="hc-btn" onClick={() => { returnDraftToWishlist(store(), d.id); refreshLocal(); setDialog({ kind: 'hero', line: '已回到許願箱，等下一個合適空檔。' }) }}>退回許願箱</button>
                </div>
              ))}
            </section>

            <section className="hc-card">
              <h2 className="hc-title">附近 Bot</h2>
              <div className="hc-near">
                {(nearby.length ? nearby : [{ id: 'hy', name: 'HY', ping: false }]).map(bot => (
                  <button key={bot.id} type="button" className="hc-near-item" onClick={() => openBot(bot.id === 'hy' ? pingBotForLandmark(hero.landmark) : bot.id)}>
                    <PixelPortrait id={bot.id} name={bot.name} size={40} expression={mood.expression} ping={bot.ping} bust />
                    <span>{bot.name}</span>
                  </button>
                ))}
              </div>
              <h3 className="hc-subtitle">許願清單</h3>
              {wishes.length === 0 && <p className="hy-note">還沒有許願。想到再加就好。</p>}
              {wishes.map(w => (
                <button key={w.id} type="button" className={'hc-wishrow' + (wishFocus?.id === w.id ? ' is-on' : '')} onClick={() => setWishFocus(w)}>
                  <span>{w.title}<small> · {landmarkById(w.landmark).short}</small></span>
                </button>
              ))}
              {wishFocus && (
                <button type="button" className="hc-btn is-primary" onClick={() => draftSuggest(wishFocus, gaps[0])}>試排進本週草稿</button>
              )}
            </section>
          </div>
        </div>
      )}

      {mode === 'week' && (
        <div className="hc-layout">
          <section className="hc-card">
            <h2 className="hc-title">這一週的節奏</h2>
            <div className="hc-week">
              {weekDays.map(day => {
                const evs = dayRows(day)
                const g = findGaps(evs, day)
                const rhythm = weekRhythm(evs, g, day)
                const busy = Math.min(8, evs.reduce((n, e) => n + (Number(e.durationMin) || 60), 0) / 60)
                const free = Math.min(8, g.reduce((n, x) => n + x.hours, 0))
                const total = Math.max(1, busy + free)
                return (
                  <button key={day} type="button" className={'hc-week-day' + (day === today ? ' is-today' : '')} onClick={() => { setPickedDate(day); setMode('day') }}>
                    <span>週{WEEKDAY[weekdayUtc(day)]}</span>
                    <PixelPortrait id="hy" name="HY" size={28} expression={evs.length >= 4 ? 'busy' : 'happy'} bust />
                    <b>{rhythm.title}</b>
                    <small>{rhythm.sub}</small>
                    <div className="hc-bar"><i className="is-busy" style={{ width: `${busy / total * 100}%` }} /><i className="is-free" style={{ width: `${free / total * 100}%` }} /></div>
                    <small>{evs.length ? `${evs.length} 件行程` : '這天留白'}</small>
                  </button>
                )
              })}
            </div>
          </section>
          <div className="hc-week-bottom">
            <section className="hc-card">
              <h2 className="hc-title">每週城市足跡</h2>
              <CityMap compact trail={[]} weather={weather} visitCounts={visitCounts} pingIds={[]} onPickLandmark={id => { setSelectedLm(id); setMode('day') }} />
            </section>
            <section className="hc-card">
              <h2 className="hc-title">本週一句亮點</h2>
              <p className="hc-speech">{highlight.title}</p>
              <p className="hy-note">已完成 {highlight.done} · 待排許願 {highlight.pending}</p>
              <div className="hc-domains">
                {domains.length === 0 && <p className="hy-note">這週還沒有對應到城市的行程。</p>}
                {domains.map(row => (
                  <div key={row.id} className="hc-domain">
                    <span>{row.label}</span>
                    <i><b style={{ width: `${Math.max(8, row.pct)}%` }} /></i>
                    <small>{row.count}</small>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {mode === 'calendar' && (
        <div className="hc-cal">
          <section className="hc-card">
            <div className="hc-cal-grid">
              <div className="hc-cal-h" />
              {weekDays.map(day => <div key={day} className="hc-cal-h">週{WEEKDAY[weekdayUtc(day)]} {day.slice(8)}</div>)}
              {HOURS.map(hour => (
                <CalendarRow
                  key={hour}
                  hour={hour}
                  days={weekDays}
                  weekEvents={weekEvents}
                  drafts={drafts}
                  onPickGap={(day, gap) => { setPickedDate(day); draftSuggest(dragWish || matchWishToGap(wishes, gap) || HEAL_CARDS[0], gap, day) }}
                  onDropWish={(day, gap, wish) => { setPickedDate(day); draftSuggest(wish, gap, day) }}
                />
              ))}
            </div>
          </section>
          <aside className="hc-panel hc-wishpane">
            <section className="hc-card">
              <h2 className="hc-title">快速許願清單</h2>
              <p className="hy-note">拖到金色空檔，或按一下排進草稿。未完成的草稿會回到這裡。</p>
              <div className="hc-quick">
                {(wishes.length ? wishes : HEAL_CARDS).map(w => (
                  <button
                    key={w.id || w.title}
                    type="button"
                    draggable
                    onDragStart={e => { setDragWish(w); e.dataTransfer.setData('application/json', JSON.stringify(w)) }}
                    onClick={() => draftSuggest(w, gaps[0])}
                  >
                    <span>
                      <PlaceIcon landmark={w.landmark} /> {w.title}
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
              {wishes.map(w => (
                <div key={w.id} className="hc-wishrow">
                  <span>{w.title}</span>
                  <button type="button" className="hc-btn" onClick={() => { removeWish(store(), w.id); refreshLocal() }}>刪除</button>
                </div>
              ))}
            </section>
          </aside>
        </div>
      )}

      {mode !== 'calendar' && (
        <section className="hc-card hc-dialogbar">
          <div className="hc-rpg-pair is-solo">
            <div className="hc-face"><PixelPortrait id="hy" name="HY" size={56} expression={mood.expression} umbrella={weather.raining} bust /><span>HY · {mood.expressionLabel}</span></div>
            <p className="hc-speech">{dialog?.line || mood.line}</p>
          </div>
          <form className="hc-input" onSubmit={e => { e.preventDefault(); submitCommand(false) }}>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="許願或跟 HY 說想去哪" aria-label="文字控制主角" />
            <button type="button" className="hc-btn is-primary" onClick={() => submitCommand(true)}>加入許願</button>
            <button type="submit" className="hc-btn hc-clay">出發</button>
          </form>
          {cheer && <p className="hy-note">{cheer}</p>}
        </section>
      )}

      {rpg && (
        <div className="hc-rpgmask" role="dialog" aria-label="雙人對話">
          <div className="hc-rpgbox">
            <div className="hc-rpg-pair">
              <div className="hc-face"><PixelPortrait id="hy" name="HY" size={72} expression={mood.expression} bust /><span>HY</span></div>
              <p className="hc-speech">{rpg.line}</p>
              <div className="hc-face">
                <PixelPortrait id={rpg.botId} name={rpg.name} size={72} expression="happy" bust />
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

function CalendarRow({ hour, days, weekEvents, drafts, onPickGap, onDropWish }) {
  return (
    <>
      <div className="hc-cal-t">{String(hour).padStart(2, '0')}:00</div>
      {days.map(day => {
        const evs = mergeDraftsIntoDay(eventsOn(weekEvents, day), drafts, day)
        const gaps = findGaps(evs, day)
        const hourEvents = evs.filter(e => {
          const s = hmToMin(e.start)
          return s != null && s >= hour * 60 && s < (hour + 1) * 60
        })
        const gap = gaps.find(g => {
          const s = hmToMin(g.start)
          return s != null && s >= hour * 60 && s < (hour + 1) * 60
        })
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
            {hourEvents.map(ev => (
              <button key={ev.id} type="button" className="hc-ev" data-k={ev.landmark} data-cal={ev.calendar}>
                <span className="hc-ev-top">
                  <PlaceIcon landmark={ev.landmark} />
                  <i className="hc-botdot" style={{ background: personById(ev.bot)?.color }} />
                  {ev.title}
                </span>
                <small>{ev.start}–{ev.end} · {personById(ev.bot)?.name}</small>
              </button>
            ))}
            {gap && <button type="button" className="hc-freebox" onClick={() => onPickGap(day, gap)}>空檔 {gap.hours} 小時 ?</button>}
          </div>
        )
      })}
    </>
  )
}
