import { useEffect, useMemo, useState } from 'react'
import '../hy-city/hy-city.css'
import { fetchIslandActivity, fetchTodaySchedule } from '../api'
import CityMap from '../hy-city/CityMap'
import PixelSprite from '../hy-city/PixelSprite'
import { cityBots, personById } from '../hy-city/cast.mjs'
import { HEAL_CARDS, LANDMARKS, landmarkById } from '../hy-city/landmarks.mjs'
import { findGaps } from '../hy-city/gaps.mjs'
import {
  DEMO_NOTE, demoDayEvents, demoWeekEvents, eventsOn, heroAt, mergeDraftsIntoDay,
  normalizeTodayPayload, trailOf,
} from '../hy-city/schedule.mjs'
import {
  addDraft, addWish, autoReturnUnfinished, bumpStats, completeDraft,
  gentleSkipNote, loadDayLog, loadDrafts, loadStats, loadWishlist, matchWishToGap,
  removeWish, returnDraftToWishlist, saveDayLog, touchBot, touchLandmark,
} from '../hy-city/wishlist.mjs'
import { detectFestival, festivalEggLine } from '../hy-city/festivals.mjs'
import { loadHsinchuWeather, fallbackWeather } from '../hy-city/weather.mjs'
import { commandReply, heroMood } from '../hy-city/mood.mjs'
import { parseHeroCommand } from '../hy-city/commands.mjs'
import { buildDailyRecap, isEveningHour } from '../hy-city/recap.mjs'
import {
  botTalk, cityActivityFromPayload, demoActivity, nearbyBots,
} from '../hy-city/activity.mjs'
import { addDays, formatMdWeek, hmToMin, taipeiHm, taipeiHour, taipeiYmd, weekStartMonday, weekdayUtc } from '../hy-city/time.mjs'

const MODES = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'calendar', label: 'Calendar' },
]
const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']
const HOURS = Array.from({ length: 13 }, (_, i) => 9 + i)

function store() {
  try { return window.localStorage } catch { return null }
}

function sixOf(n) {
  return Math.max(1, Math.min(6, Math.round((Number(n) || 0) / 100 * 6)))
}

function weekRhythm(events, gaps, ymd) {
  const hours = (events || []).reduce((n, e) => n + (Number(e.durationMin) || 60), 0) / 60
  const free = (gaps || []).reduce((n, g) => n + g.hours, 0)
  const weekend = [0, 6].includes(weekdayUtc(ymd))
  if (hours >= 5) return { title: '忙碌日', sub: '行程比較滿，晚上留白', face: '忙' }
  if ((events || []).some(e => e.landmark === 'lab') && hours >= 3) return { title: '專注流', sub: '本業節奏穩', face: '專' }
  if ((events || []).some(e => e.landmark === 'home' && /家庭/.test(e.title))) return { title: '家庭時光', sub: '晚上有人相伴', face: '家' }
  if (weekend && hours <= 3) return { title: '悠閒午後', sub: '空白多，可慢慢排', face: '閒' }
  if (free >= 6) return { title: '休息重整', sub: '空檔夠，適合充電', face: '歇' }
  return { title: '平衡日', sub: '有做事也有空檔', face: '穩' }
}

function eventBot(ev) {
  if (ev.landmark === 'lab') return 'p950157'
  if (ev.landmark === 'bistro') return 'vita'
  if (ev.landmark === 'gym') return 'wade'
  if (ev.landmark === 'home') return 'xiaoyin'
  if (ev.landmark === 'plaza') return 'sam'
  if (ev.landmark === 'cafe') return 'ale'
  return 'hy'
}

export default function HyCity() {
  const today = taipeiYmd()
  const [mode, setMode] = useState('day')
  const [pickedDate, setPickedDate] = useState(today)
  const [hm, setHm] = useState(taipeiHm())
  const [weather, setWeather] = useState(() => fallbackWeather())
  const [activity, setActivity] = useState(() => demoActivity())
  const [liveEvents, setLiveEvents] = useState(null)
  const [schedDemo, setSchedDemo] = useState(true)
  const [wishes, setWishes] = useState([])
  const [drafts, setDrafts] = useState([])
  const [stats, setStats] = useState(() => loadStats(store()))
  const [heroOverride, setHeroOverride] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [input, setInput] = useState('')
  const [selectedLm, setSelectedLm] = useState('home')
  const [recapOpen, setRecapOpen] = useState(() => isEveningHour(taipeiHour()))
  const [cheer, setCheer] = useState('')
  const festival = detectFestival(today)

  useEffect(() => {
    const s = store()
    autoReturnUnfinished(s, today)
    setWishes(loadWishlist(s))
    setDrafts(loadDrafts(s))
    setStats(loadStats(s))
  }, [today])

  useEffect(() => {
    const tick = setInterval(() => setHm(taipeiHm()), 30000)
    return () => clearInterval(tick)
  }, [])

  useEffect(() => {
    let alive = true
    loadHsinchuWeather({ storage: window.sessionStorage }).then(w => { if (alive) setWeather(w) })
    fetchTodaySchedule()
      .then(payload => {
        if (!alive) return
        const rows = normalizeTodayPayload(payload, today)
        if (!rows) { setLiveEvents(null); setSchedDemo(true); return }
        setLiveEvents(rows)
        setSchedDemo(false)
      })
      .catch(() => { if (alive) { setLiveEvents(null); setSchedDemo(true) } })
    fetchIslandActivity()
      .then(payload => { if (alive) setActivity(cityActivityFromPayload(payload)) })
      .catch(() => { if (alive) setActivity(demoActivity()) })
    return () => { alive = false }
  }, [today])

  const weekEvents = useMemo(() => {
    const demo = demoWeekEvents(today)
    if (schedDemo || !liveEvents) return demo
    return [...demo.filter(e => e.date !== today), ...liveEvents]
  }, [liveEvents, schedDemo, today])

  const dayEvents = useMemo(
    () => mergeDraftsIntoDay(schedDemo ? demoDayEvents(pickedDate) : eventsOn(weekEvents, pickedDate), drafts, pickedDate),
    [weekEvents, drafts, pickedDate, schedDemo],
  )
  const gaps = useMemo(() => findGaps(dayEvents, pickedDate), [dayEvents, pickedDate])
  const trail = useMemo(() => trailOf(dayEvents), [dayEvents])
  const autoHero = heroAt(dayEvents, pickedDate === today ? hm : '12:00')
  const hero = heroOverride || autoHero
  const mood = heroMood({ events: dayEvents, gaps, hm, festival, weather })
  const matched = matchWishToGap(wishes, gaps[0])
  const suggested = matched ? [hero.landmark, matched.landmark].filter((v, i, a) => a.indexOf(v) === i) : []
  const log = loadDayLog(store(), today)
  const recap = buildDailyRecap({
    landmarks: log.landmarks.length ? log.landmarks : trail,
    wishesDone: log.wishesDone,
    bots: log.bots.map(id => personById(id)?.name || id),
    events: mergeDraftsIntoDay(schedDemo ? demoDayEvents(today) : eventsOn(weekEvents, today), drafts, today),
    food: log.food,
    rhythm: log.rhythm,
  })
  const nearby = nearbyBots(activity, hero.landmark)
  const evening = isEveningHour(taipeiHour())
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStartMonday(today), i))
  function dayRows(day) {
    return mergeDraftsIntoDay(schedDemo ? demoDayEvents(day) : eventsOn(weekEvents, day), drafts, day)
  }

  const visitCounts = useMemo(() => {
    const counts = {}
    for (const day of weekDays) {
      for (const id of trailOf(dayRows(day))) counts[id] = (counts[id] || 0) + 1
    }
    return counts
  }, [weekEvents, drafts, today, schedDemo])

  function refreshLocal() {
    const s = store()
    setWishes(loadWishlist(s))
    setDrafts(loadDrafts(s))
    setStats(loadStats(s))
  }

  function cheerUp(text, patch) {
    setStats(bumpStats(store(), patch, text))
    setCheer(text)
  }

  function goLandmark(id, action) {
    setSelectedLm(id)
    setHeroOverride({ landmark: id, action: action || landmarkById(id).hint, moving: false })
    touchLandmark(store(), today, id)
    if (id === 'bistro') saveDayLog(store(), today, { ...loadDayLog(store(), today), food: '有好好吃飯' })
    cheerUp('這一小步很剛好。', { mood: 4, stamina: id === 'gym' ? 3 : 1, food: id === 'bistro' ? 6 : 0, focus: id === 'lab' ? 3 : 1 })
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
    setDialog({ kind: 'bot', botId, ...talk })
  }

  function draftSuggest(suggest, gap) {
    const slot = gap || gaps[0]
    addDraft(store(), {
      title: suggest.title,
      date: pickedDate,
      start: slot?.start || '16:00',
      durationMin: suggest.minutes,
      landmark: suggest.landmark,
      wishId: suggest.wishId || null,
    })
    refreshLocal()
    goLandmark(suggest.landmark, suggest.title)
    setDialog({ kind: 'hero', line: `已把「${suggest.title}」排進今日草稿。這只存在本機，不會寫入 Google 行事曆。` })
  }

  const timelineNodes = []
  for (const ev of dayEvents) timelineNodes.push({ type: 'event', ...ev })
  for (const gap of gaps) timelineNodes.push({ type: 'gap', ...gap })
  timelineNodes.sort((a, b) => String(a.start).localeCompare(String(b.start)))

  return (
    <div className="hc-page">
      <header className="hc-status">
        <div className="hc-modes" role="tablist" aria-label="檢視模式">
          {MODES.map(m => (
            <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={'hc-mode' + (mode === m.id ? ' is-on' : '')} onClick={() => setMode(m.id)}>{m.label}</button>
          ))}
        </div>
        <div className="hc-statpills" aria-label="狀態">
          <span className="hc-statpill"><i>飲食</i>{sixOf(stats.food)}/6</span>
          <span className="hc-statpill"><i>體力</i>{sixOf(stats.stamina)}/6</span>
          <span className="hc-statpill"><i>心情</i>{sixOf(stats.mood)}/6</span>
          <span className="hc-statpill"><i>專注</i>{sixOf(stats.focus)}/6</span>
        </div>
        <div className="hc-weather">
          <span>新竹 {weather.temp != null ? `${Math.round(weather.temp)}°` : '—'} · {weather.label}{weather.source === 'fallback' ? '（離線）' : ''}</span>
          {festival && <span className="hc-festpill">{festival.name}</span>}
          {(schedDemo || activity.demo) && <span className="hc-demo">示範資料</span>}
        </div>
        <button type="button" className="hc-btn hc-sync" disabled title="Phase 2 才會寫入 Google 行事曆">同步 Google 行事曆（Phase 2）</button>
      </header>
      {festival && <p className="hy-note">{festivalEggLine(festival, weather)}</p>}

      {mode === 'day' && (
        <div className="hc-layout is-day">
          <CityMap
            hero={hero}
            trail={trail}
            weather={weather}
            festival={festival}
            activity={activity}
            selected={selectedLm}
            suggested={suggested}
            onPickLandmark={id => { setSelectedLm(id); setDialog({ kind: 'hero', line: `${landmarkById(id).name}。${landmarkById(id).hint}` }) }}
            onPickBot={openBot}
          />
          <div className="hc-panel">
            {evening && <RecapCard recap={recap} open={recapOpen} evening={evening} onToggle={() => setRecapOpen(v => !v)} />}
            <section className="hc-card">
              <div className={'hc-rpg-pair' + (dialog?.kind === 'bot' ? '' : ' is-solo')}>
                <div className="hc-face"><PixelSprite id="hy" name="HY" size={52} umbrella={weather.raining} /><span>HY</span></div>
                {dialog?.kind === 'bot' ? <div className="hc-heart">· · ♡ · ·</div> : null}
                {dialog?.kind === 'bot' && <div className="hc-face"><PixelSprite id={dialog.botId} name={dialog.name} size={52} /><span>{dialog.name}</span></div>}
                {dialog?.kind !== 'bot' && <p className="hc-speech">{dialog?.line || mood.line}</p>}
              </div>
              {dialog?.kind === 'bot' && <p className="hc-speech">{dialog.line}</p>}
              {dialog?.kind === 'bot' && (
                <div className="hc-actions">
                  <button type="button" className="hc-btn is-primary" onClick={() => draftSuggest(botTalk(dialog.botId, activity).suggest)}>+ 試排進空檔</button>
                  <button type="button" className="hc-btn" onClick={() => { const s = botTalk(dialog.botId, activity).suggest; addWish(store(), s); refreshLocal(); setDialog({ kind: 'hero', line: `已把「${s.title}」存進許願清單。` }) }}>存進許願清單</button>
                  <button type="button" className="hc-btn" onClick={() => { setDialog({ kind: 'hero', line: gentleSkipNote(dialog.botId === 'wade' ? 'gym' : '') }); cheerUp('先跳過也沒關係。', { mood: 2 }) }}>先跳過</button>
                </div>
              )}
              <form className="hc-input" onSubmit={e => { e.preventDefault(); submitCommand(false) }}>
                <input value={input} onChange={e => setInput(e.target.value)} placeholder="+ 許願或跟 HY 說..." aria-label="文字控制主角" />
                <button type="button" className="hc-btn is-primary" onClick={() => submitCommand(true)}>+ 許願</button>
                <button type="submit" className="hc-btn hc-clay">出發</button>
              </form>
              {cheer && <p className="hy-note">{cheer}</p>}
            </section>

            <section className="hc-card">
              <div className="hy-card-head"><h2 className="hc-title">今日時間軸</h2><span className="hy-note">{formatMdWeek(pickedDate)}</span></div>
              <div className="hc-timeline-h">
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
              <div className="hc-heals">
                {HEAL_CARDS.map(card => (
                  <button key={card.title} type="button" className="hc-heal" onClick={() => draftSuggest(card, gaps[0])}>
                    <b>{card.title}</b>
                    <small>{card.minutes}分</small>
                  </button>
                ))}
              </div>
              {drafts.filter(d => d.date === pickedDate && d.status === 'draft').map(d => (
                <div key={d.id} className="hc-draft">
                  <span>{d.start} {d.title}（本地草稿）</span>
                  <button type="button" className="hc-btn" onClick={() => { completeDraft(store(), d.id); const logNow = loadDayLog(store(), today); saveDayLog(store(), today, { ...logNow, wishesDone: [...logNow.wishesDone, d.title] }); refreshLocal(); cheerUp('完成了，記上一筆。', { mood: 6 }) }}>完成這件</button>
                  <button type="button" className="hc-btn" onClick={() => { returnDraftToWishlist(store(), d.id); refreshLocal(); setDialog({ kind: 'hero', line: '已回到許願箱，等下一個合適空檔。' }) }}>退回許願箱</button>
                </div>
              ))}
            </section>

            <section className="hc-card">
              <h2 className="hc-title">Nearby Bots</h2>
              <div className="hc-near">
                {(nearby.length ? nearby : cityBots().slice(0, 6)).map(bot => (
                  <button key={bot.id} type="button" className="hc-near-item" onClick={() => openBot(bot.id)}>
                    <PixelSprite id={bot.id} name={bot.name} size={44} ping={bot.ping} />
                    <span>{bot.name}</span>
                  </button>
                ))}
              </div>
              <h3 className="hc-title" style={{ marginTop: 12, fontSize: 15 }}>Live City Feed</h3>
              <ul className="hc-feed">
                {(activity.feed || []).map(row => <li key={row.id}><b>{row.name}</b><span>{row.text}</span></li>)}
              </ul>
            </section>
            {!evening && <RecapCard recap={recap} open={recapOpen} evening={evening} onToggle={() => setRecapOpen(v => !v)} />}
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
                    <PixelSprite id="hy" name="HY" size={28} />
                    <b>{rhythm.title}</b>
                    <small>{rhythm.sub}</small>
                    <div className="hc-bar"><i className="is-busy" style={{ width: `${busy / total * 100}%` }} /><i className="is-free" style={{ width: `${free / total * 100}%` }} /></div>
                    <small>忙 {busy.toFixed(0)} 小時 · 空檔 {free.toFixed(0)} 小時</small>
                  </button>
                )
              })}
            </div>
          </section>
          <div className="hc-week-bottom">
            <section className="hc-card">
              <h2 className="hc-title">每週城市足跡</h2>
              <CityMap compact trail={[]} weather={weather} activity={activity} visitCounts={visitCounts} onPickLandmark={id => { setSelectedLm(id); setMode('day') }} />
              <ul className="hc-visits">
                {LANDMARKS.map(lm => <li key={lm.id}><span>{lm.short}</span><b>×{visitCounts[lm.id] || 0}</b></li>)}
              </ul>
            </section>
            <section className="hc-card">
              <h2 className="hc-title">週許願排程箱</h2>
              {wishes.length === 0 && HEAL_CARDS.map(card => (
                <div key={card.title} className="hc-wishrow">
                  <span>{card.title}<small> · {card.minutes}分</small></span>
                  <button type="button" className="hc-plus" onClick={() => { addWish(store(), card); refreshLocal() }}>+</button>
                </div>
              ))}
              {wishes.map(w => (
                <div key={w.id} className="hc-wishrow">
                  <span>{w.title}<small> · {w.minutes}分</small></span>
                  <button type="button" className="hc-plus" onClick={() => draftSuggest(w, gaps[0])}>+</button>
                </div>
              ))}
              <div className="hc-gapcaps">
                {weekDays.flatMap(day => findGaps(dayRows(day), day).slice(0, 1).map(gap => (
                  <button key={gap.id} type="button" className="hc-gapcap" onClick={() => { setPickedDate(day); draftSuggest(wishes[0] || HEAL_CARDS[1], gap) }}>
                    週{WEEKDAY[weekdayUtc(day)]} 空檔 {gap.hours} 小時
                  </button>
                )))}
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
                  schedDemo={schedDemo}
                  wishes={wishes}
                  onPickGap={(day, gap) => { setPickedDate(day); draftSuggest(matchWishToGap(wishes, gap) || HEAL_CARDS[0], gap) }}
                />
              ))}
            </div>
          </section>
          <div className="hc-panel">
            <section className="hc-card">
              <div className="hc-face" style={{ width: 88 }}><PixelSprite id="hy" name="HY" size={56} /><span>HY</span></div>
              <p className="hc-speech">{mood.line}</p>
            </section>
            <section className="hc-card">
              <h2 className="hc-title">快速許願清單</h2>
              <div className="hc-quick">
                {(wishes.length ? wishes : HEAL_CARDS).map(w => (
                  <button key={w.id || w.title} type="button" onClick={() => draftSuggest(w, gaps[0])}>
                    <span>{w.title}<small style={{ display: 'block' }}>{w.minutes}分</small></span>
                    <span>＋</span>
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
          </div>
        </div>
      )}
      <p className="hy-note">Phase 1 只存在本機草稿，不會呼叫任何寫入 Google 行事曆的 API。{schedDemo ? ` ${DEMO_NOTE}` : ''}</p>
    </div>
  )
}

function RecapCard({ recap, open, evening, onToggle }) {
  return (
    <section className={'hc-card hc-recap' + (evening ? ' is-evening' : '')}>
      <div className="hy-card-head">
        <h2 className="hc-title">3 行今日小報</h2>
        <button type="button" className="hc-btn" onClick={onToggle}>{open ? '收合小報' : '展開小報'}</button>
      </div>
      {evening && !open && <p className="hy-lede">晚上了，今日小報已準備好。</p>}
      {open && <ol className="hc-recap-lines">{recap.map(line => <li key={line}>{line}</li>)}</ol>}
    </section>
  )
}

function CalendarRow({ hour, days, weekEvents, drafts, schedDemo, onPickGap }) {
  return (
    <>
      <div className="hc-cal-t">{String(hour).padStart(2, '0')}:00</div>
      {days.map(day => {
        const evs = mergeDraftsIntoDay(schedDemo ? demoDayEvents(day) : eventsOn(weekEvents, day), drafts, day)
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
          <div key={day + hour} className="hc-cal-cell">
            {hourEvents.map(ev => (
              <button key={ev.id} type="button" className="hc-ev" data-k={ev.landmark}>
                {ev.title}
                <small>{ev.start}–{ev.end} · {personById(eventBot(ev))?.name}</small>
              </button>
            ))}
            {gap && <button type="button" className="hc-freebox" onClick={() => onPickGap(day, gap)}>空檔 {gap.hours} 小時 ?</button>}
          </div>
        )
      })}
    </>
  )
}
