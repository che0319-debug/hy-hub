import { useEffect, useMemo, useState } from 'react'
import '../../public/hy-ui/hy-ui.css'
import '../hy-city/hy-city.css'
import { fetchIslandActivity, fetchTodaySchedule } from '../api'
import CityMap from '../hy-city/CityMap'
import PixelSprite from '../hy-city/PixelSprite'
import { cityBots, personById } from '../hy-city/cast.mjs'
import { landmarkById } from '../hy-city/landmarks.mjs'
import { findGaps } from '../hy-city/gaps.mjs'
import {
  DEMO_NOTE, demoDayEvents, demoWeekEvents, eventsOn, heroAt, mergeDraftsIntoDay,
  normalizeTodayPayload, trailOf,
} from '../hy-city/schedule.mjs'
import {
  addDraft, addWish, autoReturnUnfinished, bumpStats, completeDraft,
  gentleSkipNote, loadDayLog, loadDrafts, loadStats, loadWishlist, matchWishToGap,
  removeWish, returnDraftToWishlist, saveDayLog, touchBot, touchLandmark, WISH_CATEGORIES,
} from '../hy-city/wishlist.mjs'
import { detectFestival, festivalEggLine } from '../hy-city/festivals.mjs'
import { loadHsinchuWeather, fallbackWeather } from '../hy-city/weather.mjs'
import { commandReply, heroMood } from '../hy-city/mood.mjs'
import { parseHeroCommand } from '../hy-city/commands.mjs'
import { buildDailyRecap, isEveningHour } from '../hy-city/recap.mjs'
import {
  botTalk, cityActivityFromPayload, demoActivity, nearbyBots,
} from '../hy-city/activity.mjs'
import { addDays, formatMdWeek, taipeiHm, taipeiHour, taipeiYmd, weekStartMonday } from '../hy-city/time.mjs'

const MODES = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'calendar', label: 'Calendar' },
]

function store() {
  try { return window.localStorage } catch { return null }
}

export default function HyCity() {
  const today = taipeiYmd()
  const [mode, setMode] = useState('day')
  const [calView, setCalView] = useState('day')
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
  const [wishTitle, setWishTitle] = useState('')
  const [wishCat, setWishCat] = useState('life')
  const [wishMin, setWishMin] = useState(60)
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
    const others = demo.filter(e => e.date !== today)
    return [...others, ...liveEvents]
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

  function refreshLocal() {
    const s = store()
    setWishes(loadWishlist(s))
    setDrafts(loadDrafts(s))
    setStats(loadStats(s))
  }

  function cheerUp(text, patch) {
    const next = bumpStats(store(), patch, text)
    setStats(next)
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
    setDialog({ kind: 'hero', line: `已把「${suggest.title}」排進今日草稿。這只存在這支手機，不會寫入 Google 行事曆。` })
  }

  const recapCard = (
    <section className={'hy-card hc-recap' + (evening ? ' is-evening' : '')}>
      <div className="hy-card-head">
        <h2 className="hy-card-title">3 行今日小報</h2>
        <button type="button" className="hy-btn" onClick={() => setRecapOpen(v => !v)}>{recapOpen ? '收合小報' : '展開小報'}</button>
      </div>
      {evening && !recapOpen && <p className="hy-lede">晚上了，今日小報已準備好。</p>}
      {recapOpen && (
        <ol className="hc-recap-lines">
          {recap.map(line => <li key={line}>{line}</li>)}
        </ol>
      )}
    </section>
  )

  return (
    <div className="hy hc-page">
      <header className="hc-status">
        <div>
          <p className="hc-date">{formatMdWeek(today)}</p>
          <p className="hy-lede">
            新竹 {weather.temp != null ? `${Math.round(weather.temp)}°` : '—'} · {weather.label}
            {weather.source === 'fallback' ? '（離線備援）' : ''}
          </p>
        </div>
        {festival && <span className="hy-pill" data-s="you">{festival.name}</span>}
        <div className="hc-modes" role="tablist" aria-label="檢視模式">
          {MODES.map(m => (
            <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={'hc-mode' + (mode === m.id ? ' is-on' : '')} onClick={() => setMode(m.id)}>{m.label}</button>
          ))}
        </div>
      </header>

      {(schedDemo || activity.demo) && (
        <p className="hy-alert hc-demo">{[schedDemo ? DEMO_NOTE : '', activity.demo ? activity.note : ''].filter(Boolean).join('；')}</p>
      )}
      {festival && <p className="hy-note">{festivalEggLine(festival, weather)}</p>}

      <div className={'hc-layout' + (mode === 'day' ? ' is-day' : '')}>
        {mode === 'day' && (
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
        )}

        <div className="hc-panel">
          {evening && recapCard}

          {mode === 'week' && (
            <section className="hy-card is-focus">
              <h2 className="hy-card-title">這一週的節奏</h2>
              <div className="hc-week">
                {Array.from({ length: 7 }, (_, i) => addDays(weekStartMonday(today), i)).map(day => {
                  const evs = mergeDraftsIntoDay(eventsOn(weekEvents, day), drafts, day)
                  const g = findGaps(evs, day)
                  const moodDay = heroMood({ events: evs, gaps: g, hm: '12:00' })
                  const face = { idle: '閒', busy: '忙', expect: '盼', rest: '歇', calm: '穩' }[moodDay.id]
                  return (
                    <button key={day} type="button" className={'hc-week-day' + (day === today ? ' is-today' : '')} onClick={() => { setPickedDate(day); setMode('day') }}>
                      <span>{formatMdWeek(day)}</span>
                      <b>{face}</b>
                      <small>{trailOf(evs).map(id => landmarkById(id).short).join(' → ')}</small>
                      <em>空檔 {g.length}</em>
                    </button>
                  )
                })}
              </div>
              <h3 className="hc-sub">週許願排程箱</h3>
              <WishList wishes={wishes} onRemove={id => { removeWish(store(), id); refreshLocal() }} />
            </section>
          )}

          {mode === 'calendar' && (
            <section className="hy-card is-focus">
              <div className="hc-cal-switch">
                {['day', 'week', 'month'].map(v => (
                  <button key={v} type="button" className={'hy-btn' + (calView === v ? ' is-primary' : '')} onClick={() => setCalView(v)}>{v === 'day' ? '日' : v === 'week' ? '週' : '月'}</button>
                ))}
              </div>
              {calView === 'month' && (
                <div className="hc-month">
                  {Array.from({ length: 31 }, (_, i) => {
                    const day = `${today.slice(0, 8)}${String(i + 1).padStart(2, '0')}`
                    if (day.slice(0, 7) !== today.slice(0, 7)) return null
                    const evs = mergeDraftsIntoDay(eventsOn(weekEvents, day), drafts, day)
                    const g = findGaps(evs, day)
                    return (
                      <button key={day} type="button" className={'hc-month-cell' + (day === pickedDate ? ' is-on' : '')} onClick={() => setPickedDate(day)}>
                        {i + 1}{g.length > 0 && <b className="hc-q">?</b>}
                      </button>
                    )
                  })}
                </div>
              )}
              <ol className="hc-timeline">
                {(calView === 'week'
                  ? Array.from({ length: 7 }, (_, i) => addDays(weekStartMonday(pickedDate), i)).flatMap(day => mergeDraftsIntoDay(eventsOn(weekEvents, day), drafts, day).map(ev => ({ ...ev, day })))
                  : dayEvents
                ).map(ev => (
                  <li key={ev.id + (ev.day || '')}>
                    <PixelSprite id="hy" name="" size={20} />
                    <time>{ev.day ? `${ev.day.slice(8)} ` : ''}{ev.start}</time>
                    <span>{ev.title}</span>
                  </li>
                ))}
                {gaps.map(gap => <li key={gap.id}><b className="hc-q">?</b> {gap.start} 空檔 {gap.hours} 小時</li>)}
              </ol>
              <h3 className="hc-sub">許願清單</h3>
              <WishList wishes={wishes} onRemove={id => { removeWish(store(), id); refreshLocal() }} />
            </section>
          )}

          {mode === 'day' && (
          <>
          <section className="hy-card is-focus hc-rpg">
            <div className="hc-rpg-row">
              <PixelSprite id="hy" name="HY" size={48} umbrella={weather.raining} />
              {dialog?.kind === 'bot' && <PixelSprite id={dialog.botId} name={dialog.name} size={48} />}
              <div>
                <h2 className="hy-card-title">{dialog?.kind === 'bot' ? `HY 與 ${dialog.name}` : 'HY'}</h2>
                <p>{dialog?.line || mood.line}</p>
              </div>
            </div>
            {dialog?.kind === 'bot' && (
              <div className="hc-actions">
                <button type="button" className="hy-btn is-primary" onClick={() => draftSuggest(botTalk(dialog.botId, activity).suggest)}>試排進今日草稿</button>
                <button type="button" className="hy-btn" onClick={() => { const s = botTalk(dialog.botId, activity).suggest; addWish(store(), s); refreshLocal(); setDialog({ kind: 'hero', line: `已把「${s.title}」存進許願清單。` }) }}>存進許願清單</button>
                <button type="button" className="hy-btn" onClick={() => { setDialog({ kind: 'hero', line: gentleSkipNote(dialog.botId === 'wade' ? 'gym' : '') }); cheerUp('先跳過也沒關係。', { mood: 2 }) }}>先跳過</button>
              </div>
            )}
          </section>

          <section className="hy-card">
            <h2 className="hy-card-title">跟 HY 說</h2>
            <form className="hc-input" onSubmit={e => { e.preventDefault(); submitCommand(false) }}>
              <input value={input} onChange={e => setInput(e.target.value)} placeholder="例如：去喝手沖咖啡、在家放空 1 小時" aria-label="文字控制主角" />
              <button type="submit" className="hy-btn is-primary">出發</button>
              <button type="button" className="hy-btn" onClick={() => submitCommand(true)}>加入許願</button>
            </form>
          </section>

          <section className="hc-stats" aria-label="狀態">
            {[['心情', stats.mood], ['體力', stats.stamina], ['飲食', stats.food], ['專注', stats.focus]].map(([k, v]) => (
              <div key={k} className="hc-stat"><span>{k}</span><b>{v}</b></div>
            ))}
          </section>
          {cheer && <p className="hy-note">{cheer}</p>}
          </>
          )}

          {mode === 'day' && (
            <>
              <section className="hy-card">
                <h2 className="hy-card-title">今日時間軸</h2>
                <ol className="hc-timeline">
                  {dayEvents.map(ev => (
                    <li key={ev.id}>
                      <PixelSprite id={ev.landmark === 'lab' ? 'p950157' : ev.landmark === 'home' ? 'xiaoyin' : 'hy'} name="" size={22} />
                      <time>{ev.start}</time>
                      <span>{ev.title}</span>
                      {ev.calendar === 'draft' && <em>草稿</em>}
                    </li>
                  ))}
                </ol>
                {gaps.map(gap => (
                  <article key={gap.id} className="hy-card needs-you hc-gap">
                    <p><b className="hc-q">?</b> {gap.start}–{gap.end} 有 {gap.hours} 小時空檔</p>
                    {matched && <p className="hy-lede">建議：{matched.title} → {landmarkById(matched.landmark).short}</p>}
                    <div className="hc-actions">
                      <button type="button" className="hy-btn is-primary" onClick={() => draftSuggest(matched || { title: '留一段空白', landmark: 'cafe', minutes: 60 }, gap)}>試排進今日草稿</button>
                      <button type="button" className="hy-btn" onClick={() => { addWish(store(), matched || { title: '留一段空白', minutes: 60 }); refreshLocal() }}>存進許願清單</button>
                    </div>
                  </article>
                ))}
                {drafts.filter(d => d.date === pickedDate && d.status === 'draft').map(d => (
                  <div key={d.id} className="hc-draft">
                    <span>{d.start} {d.title}（本地草稿）</span>
                    <button type="button" className="hy-btn" onClick={() => { completeDraft(store(), d.id); const logNow = loadDayLog(store(), today); saveDayLog(store(), today, { ...logNow, wishesDone: [...logNow.wishesDone, d.title] }); refreshLocal(); cheerUp('完成了，記上一筆。', { mood: 6 }) }}>完成這件</button>
                    <button type="button" className="hy-btn" onClick={() => { returnDraftToWishlist(store(), d.id); refreshLocal(); setDialog({ kind: 'hero', line: '已回到許願箱，等下一個合適空檔。' }) }}>退回許願箱</button>
                  </div>
                ))}
              </section>

              <section className="hy-card">
                <h2 className="hy-card-title">附近的 Bot</h2>
                <div className="hc-near">
                  {(nearby.length ? nearby : cityBots().slice(0, 6)).map(bot => (
                    <button key={bot.id} type="button" className="hc-near-item" onClick={() => openBot(bot.id)}>
                      <PixelSprite id={bot.id} name={bot.name} size={36} ping={bot.ping} />
                      <span>{bot.name}</span>
                    </button>
                  ))}
                </div>
                <h3 className="hc-sub">Live City Feed</h3>
                <ul className="hc-feed">
                  {(activity.feed || []).map(row => <li key={row.id}><b>{row.name}</b> {row.text}</li>)}
                </ul>
              </section>
            </>
          )}

          <section className="hy-card">
            <h2 className="hy-card-title">許願清單</h2>
            <form className="hc-wish-form" onSubmit={e => { e.preventDefault(); addWish(store(), { title: wishTitle, category: wishCat, minutes: wishMin }); setWishTitle(''); refreshLocal() }}>
              <input value={wishTitle} onChange={e => setWishTitle(e.target.value)} placeholder="新增一個想做的事" aria-label="許願內容" />
              <select value={wishCat} onChange={e => setWishCat(e.target.value)} aria-label="分類">
                {WISH_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <input type="number" min="15" step="15" value={wishMin} onChange={e => setWishMin(Number(e.target.value))} aria-label="估時（分）" />
              <button type="submit" className="hy-btn is-primary">加入許願</button>
            </form>
            <WishList wishes={wishes} onRemove={id => { removeWish(store(), id); refreshLocal() }} />
          </section>

          <section className="hy-card">
            <button type="button" className="hy-btn" disabled title="Phase 2 才會寫入 Google 行事曆">同步到 Google 行事曆（Phase 2 啟用）</button>
            <p className="hy-note">Phase 1 只存在本機草稿，不會呼叫任何寫入 Google 行事曆的 API。</p>
          </section>

          {!evening && recapCard}
        </div>
      </div>
    </div>
  )
}

function WishList({ wishes, onRemove }) {
  if (!wishes.length) return <p className="hy-empty">許願箱是空的。想到什麼就寫下來，遇到空檔再配對。</p>
  return (
    <ul className="hc-wishes">
      {wishes.map(w => (
        <li key={w.id}>
          <span>{w.title}</span>
          <small>{WISH_CATEGORIES.find(c => c.id === w.category)?.label || '生活'} · {w.minutes} 分</small>
          <button type="button" className="hy-btn" onClick={() => onRemove(w.id)}>刪除</button>
        </li>
      ))}
    </ul>
  )
}
