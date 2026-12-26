import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import CityMap from './CityMap'
import MiniChat from './MiniChat'
import { BotBadge, PlaceIcon } from './PixelPortrait'
import { landmarkById } from './landmarks.mjs'
import { personById } from './cast.mjs'
import { formatHours, weekDailyFreeHours } from './lifeStats.mjs'
import { assignGapRecommendations, dayTheme } from './weekTheme.mjs'
import { dayRhythm } from './lifeStats.mjs'
import { addDays, formatMdWeek, formatSpanTime } from './time.mjs'
import { pickVisibleMapBots } from './activity.mjs'
import { heroPresence } from './presence.mjs'
import {
  CITY_TABS, MORE_LINKS, formatMobileDate,
} from './mobileHome.mjs'
import { adventureFocusIndex, buildAdventureCards, latestOpenWishes, pickBotSaid } from './mobileAdventure.mjs'
import {
  CAL_FILTERS, buildVerticalTimeline, domainDots, eventsAtLandmark,
  filterEventsByDomain, mondayWeekDays, shiftWeek, weekdayLabel,
} from './mobileCalendar.mjs'
import { lifeLogsOn } from './lifeLog.mjs'
import './hy-city-mobile.css'

const DOMAIN_LABEL = { personal: '個人', family: '家庭', work: '本業', side: '副業' }

export default function MobileHyCity(props) {
  const {
    today, pickedDate, setPickedDate, mode, onChangeMode, hm, weather,
    loading, offline, wishOffline, refreshAll,
    domains, todayRhythm, weekBal, weekDays, weekDayRows, weekStart,
    dayEvents, timelineEvents, gaps, skippedGaps, recByGapId,
    briefView, chatBubbles, wishes, lifeLogs,
    dayHero, dayTrail, dayStops, dayVisited, pingIds, selectedLm, mood, festival,
    weekHero, weekTrail, weekVisited, weekHeat, visitCounts, weekReplayPath, replay, setReplay,
    weekLine, weekHighlightRows, rhythmGaps, rowsOnDate, activity,
    approveDraft, approveBusy, approveError, approveSuccess,
    onConfirmApprove, onCancelApprove, onOpenApprove,
    onPickLandmark, onPickBot, onPickPing,
    persistWish, postNote,
    miniChatProps,
  } = props

  const [moreOpen, setMoreOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [landmarkOpen, setLandmarkOpen] = useState(null)
  const [quick, setQuick] = useState('')
  const [quickStatus, setQuickStatus] = useState('')
  const [domainFilter, setDomainFilter] = useState('all')
  const [calAnchor, setCalAnchor] = useState(today)
  const [weekPicked, setWeekPicked] = useState(today)
  const dayStripRef = useRef(null)
  const adventureRef = useRef(null)
  const weekStrip = useMemo(() => mondayWeekDays(calAnchor), [calAnchor])
  const dayGaps = useMemo(
    () => (gaps || []).filter(g => !skippedGaps?.includes(g.id)),
    [gaps, skippedGaps],
  )
  const dayRecs = useMemo(() => ({
    ...assignGapRecommendations(dayGaps, { wishes }),
    ...recByGapId,
  }), [dayGaps, wishes, recByGapId])
  const adventure = useMemo(() => buildAdventureCards({
    events: timelineEvents,
    gaps: dayGaps,
    recByGapId: dayRecs,
    hm,
    isToday: pickedDate === today,
  }), [timelineEvents, dayGaps, dayRecs, hm, pickedDate, today])
  const briefLines = briefView?.source === 'live' ? (briefView.lines || []) : []
  const botSaid = pickBotSaid({ bubbles: chatBubbles, briefLines, activity, limit: 2 })
  const openWishes = latestOpenWishes(wishes, 2)
  const presence = heroPresence(dayHero)
  const dayResidentIds = useMemo(() => pickVisibleMapBots({
    events: timelineEvents,
    activity,
    pingIds,
    limit: 3,
  }), [timelineEvents, activity, pingIds])
  const weekResidentIds = useMemo(() => pickVisibleMapBots({
    events: (weekDayRows || []).flat(),
    activity,
    pingIds: [],
    limit: 3,
  }), [weekDayRows, activity])
  const filteredDayEvents = useMemo(
    () => filterEventsByDomain(dayEvents, domainFilter),
    [dayEvents, domainFilter],
  )
  const calTimeline = useMemo(() => buildVerticalTimeline({
    events: filteredDayEvents,
    gaps: dayGaps,
    recByGapId: dayRecs,
  }), [filteredDayEvents, dayGaps, dayRecs])
  const weekFocusRows = rowsOnDate ? rowsOnDate(weekPicked) : (weekDayRows?.[weekDays.indexOf(weekPicked)] || [])
  const landmarkDetail = landmarkOpen
    ? eventsAtLandmark(timelineEvents, lifeLogsOn(lifeLogs, pickedDate), landmarkOpen)
    : null

  useEffect(() => {
    const root = mode === 'week' ? dayStripRef.current : null
    const node = root?.querySelector?.('[data-today="1"]')
    node?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [mode, today])

  useEffect(() => {
    if (mode !== 'day') return
    const root = adventureRef.current
    if (!root) return
    const idx = adventureFocusIndex(adventure, { isToday: pickedDate === today, hm })
    const card = root.children?.[idx]
    if (!card) return
    const left = Math.max(0, card.offsetLeft - 8)
    root.scrollTo?.({ left, behavior: 'auto' })
  }, [mode, adventure, pickedDate, today, hm])

  async function submitQuick(kind) {
    const text = quick.trim()
    if (!text) {
      setQuickStatus('先寫一句再送出。')
      return
    }
    try {
      if (kind === 'note') {
        await postNote(text)
        setQuickStatus('已記下這句感想。')
      } else {
        await persistWish({ title: text, minutes: 45, landmark: selectedLm })
        setQuickStatus(wishOffline ? '已存在本機許願清單。' : '已加入許願。')
      }
      setQuick('')
    } catch (err) {
      setQuickStatus(err?.message || '寫入失敗，請稍後再試。')
    }
  }

  function openGapApprove(gap, rec) {
    if (!gap || !rec) return
    onOpenApprove(gap.date || pickedDate, gap, rec)
  }

  function openWishApprove(wish) {
    const gap = dayGaps[0] || {
      id: `wish-${wish.id || wish.title}`,
      date: pickedDate,
      start: '16:00',
      end: '17:00',
      minutes: wish.minutes || 45,
      hours: 1,
    }
    onOpenApprove(gap.date, gap, {
      title: wish.title,
      minutes: wish.minutes || 45,
      landmark: wish.landmark,
      bot: personById(landmarkById(wish.landmark).bot)?.name || 'HY',
      wishId: wish.id,
    })
  }

  return (
    <div className="hc-page is-mobile" data-mobile-city={mode}>
      {mode === 'day' && (
        <>
          <header className="hc-m-head">
            <div className="hc-m-row1">
              <time className="hc-m-date">{formatMobileDate(pickedDate)}</time>
              <span className="hc-m-weather">新竹 · 已排 {formatHours(todayRhythm.busyH)}h</span>
              <button type="button" className="hc-m-refresh" onClick={refreshAll} aria-label="重新整理">重整</button>
            </div>
            <div className="hc-m-row2" aria-label="今日四領域與留白">
              {domains.map(d => (
                <button
                  key={d.id}
                  type="button"
                  className="hc-m-chip"
                  onClick={() => { setDomainFilter(d.id); onChangeMode('calendar') }}
                >
                  {d.label} {d.count}
                </button>
              ))}
              <button type="button" className="hc-m-chip" onClick={() => onChangeMode('calendar')}>
                留白 {formatHours(todayRhythm.freeH)}h
              </button>
            </div>
          </header>

          {(offline || loading || wishOffline) && (
            <p className="hc-m-status" role="status">
              {loading ? '正在讀取本週行程…' : (wishOffline ? '離線本機模式' : '未連線')}
            </p>
          )}

          <section className="hc-card hc-m-map" aria-label="每日城市地圖">
            <CityMap
              hero={dayHero}
              trail={dayTrail}
              trailStops={dayStops}
              weather={weather}
              festival={festival}
              selected={selectedLm}
              pingIds={pingIds}
              expression={mood.expression}
              walking={pickedDate === today && presence.moving}
              mapKind="day"
              mapDate={pickedDate}
              visitedIds={dayVisited}
              locationCapsule={presence.capsule}
              residentIds={dayResidentIds}
              mobileMap
              onPickLandmark={id => { onPickLandmark(id); setLandmarkOpen(id) }}
              onPickBot={onPickBot}
              onPickPing={onPickPing}
            />
          </section>

          <section className="hc-card">
            <h2 className="hc-title">今日冒險</h2>
            {adventure.length === 0 && <p className="hc-m-empty">今天還沒有行程。空檔出現時會給推薦。</p>}
            <div className="hc-m-adv" ref={adventureRef}>
              {adventure.map(card => (
                <button
                  key={card.id}
                  type="button"
                  className={'hc-m-advcard' + (card.type === 'gap' ? ' is-gap' : '')}
                  onClick={() => {
                    if (card.type === 'gap') openGapApprove(card.gap, card.rec)
                    else onPickLandmark(card.landmark)
                  }}
                >
                  {card.type === 'event' ? (
                    <>
                      <i className="hc-m-bar" data-d={card.domain} />
                      <time>
                        {card.timeLabel || formatSpanTime(card.start, card.end)}
                        {card.point && <span className="hc-m-foot">足跡</span>}
                      </time>
                      {card.live && <span className="hc-m-live">進行中</span>}
                      <b><PlaceIcon landmark={card.landmark} title={card.title} /> {card.title}</b>
                      <small>{card.place}</small>
                      <BotBadge botId={card.botId} name={card.botName} />
                    </>
                  ) : (
                    <>
                      <time>{card.start}–{card.end}</time>
                      <b>? 空檔 {card.hours}h</b>
                      <small>{card.title}</small>
                    </>
                  )}
                </button>
              ))}
            </div>
          </section>

          <section className="hc-card hc-m-brief">
            <div className="hy-card-head">
              <h2 className="hc-title">今日 3 行小報 · 真實日記</h2>
            </div>
            {briefLines.length > 0 ? (
              <ol className="hc-recap-lines">{briefLines.map(line => <li key={line}>{line}</li>)}</ol>
            ) : (
              <p className="hc-m-empty">今天的小報還沒寫好。先記一句感想，晚上就會出現在這裡。</p>
            )}
          </section>

          <div className="hc-m-pair">
            <section className="hc-card">
              <h2 className="hc-title">Bot 剛說</h2>
              <div className="hc-m-bubbles">
                {botSaid.length === 0 && <p className="hc-m-empty">還沒有新對話。點一下可展開。</p>}
                {botSaid.map(bubble => (
                  <button key={bubble.id} type="button" className="hc-m-bubble" onClick={() => setChatOpen(true)}>
                    <b>{bubble.name}</b>
                    <span>{bubble.text}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="hc-btn hc-m-morelink" onClick={() => setChatOpen(true)}>展開對話</button>
            </section>
            <section className="hc-card">
              <h2 className="hc-title">待排許願</h2>
              {openWishes.length === 0 && <p className="hc-m-empty">還沒有待排許願。</p>}
              {openWishes.map(wish => (
                <div key={wish.id || wish.title} className="hc-m-wish">
                  <p>{wish.title}</p>
                  <button type="button" className="hc-btn is-primary" onClick={() => openWishApprove(wish)}>+ 排入</button>
                </div>
              ))}
              <button type="button" className="hc-btn hc-m-morelink" onClick={() => setMoreOpen(true)}>查看全部</button>
            </section>
          </div>
        </>
      )}

      {mode === 'week' && (
        <>
          <header className="hc-m-weeksum">
            <h1>本週節奏 · {weekStart.slice(5).replace('-', '/')}–{addDays(weekStart, 6).slice(5).replace('-', '/')}</h1>
            <div className="hc-m-metrics">
              <span className="hc-m-metric">忙碌 {formatHours(weekBal.busyH)}h</span>
              <span className="hc-m-metric">日均留白 {formatHours(weekDailyFreeHours(weekBal))}h</span>
              <span className="hc-m-metric">最重：{weekBal.topDomain}</span>
            </div>
          </header>
          <div className="hc-m-days" ref={dayStripRef} aria-label="本週七天節奏">
            {weekDays.map((day, idx) => {
              const rows = weekDayRows[idx] || []
              const theme = dayTheme(rows, day)
              const rhythm = dayRhythm(rows)
              return (
                <button
                  key={day}
                  type="button"
                  data-today={day === today ? '1' : '0'}
                  className={'hc-m-day' + (day === today ? ' is-today' : '') + (weekPicked === day ? ' is-picked' : '')}
                  onClick={() => setWeekPicked(day)}
                >
                  <b>週{weekdayLabel(day)} {day.slice(8)}</b>
                  <small>{theme.title}</small>
                  <small>{theme.count ? `${theme.count} 件` : '0 件'} · 忙碌 {formatHours(rhythm.busyH)}h</small>
                </button>
              )
            })}
          </div>
          <section className="hc-card">
            <h2 className="hc-title">{formatMdWeek(weekPicked)} 行程</h2>
            {weekFocusRows.length === 0 && <p className="hc-m-empty">這天還沒有行程。</p>}
            {weekFocusRows.filter(e => !e.allDay).slice(0, 6).map(ev => (
              <p key={ev.id} className="hc-m-brief">{formatSpanTime(ev.start, ev.end)} {ev.title}</p>
            ))}
            <button
              type="button"
              className="hc-btn"
              onClick={() => { setPickedDate(weekPicked); onChangeMode('day') }}
            >
              打開這天的日景
            </button>
          </section>
          <section className="hc-card hc-m-map">
            <h2 className="hc-title">每週城市足跡</h2>
            <CityMap
              showHero
              hero={weekHero}
              trail={weekTrail}
              weather={weather}
              visitCounts={visitCounts}
              pingIds={[]}
              mapKind="week"
              mapDate={weekPicked || weekStart}
              weekStart={weekStart}
              visitedIds={weekVisited}
              heatEdges={weekHeat}
              highlightTrail={weekPicked ? weekTrail : null}
              replay={{ ...replay, path: weekReplayPath }}
              expression="happy"
              walking={false}
              festival={festival}
              residentIds={weekResidentIds}
              mobileMap
              onPickLandmark={id => { onPickLandmark(id); setLandmarkOpen(id) }}
            />
            <div className="hc-m-replay">
              <button
                type="button"
                className="hc-btn is-primary"
                onClick={() => setReplay(r => r.playing && !r.paused
                  ? { ...r, paused: true }
                  : { playing: true, paused: false, progress: r.progress >= 1 ? 0 : r.progress })}
              >
                {replay.playing && !replay.paused ? '暫停' : '▶ 重播本週'}
              </button>
            </div>
          </section>
          <section className="hc-card">
            <h2 className="hc-title">本週總評 & 下週重點</h2>
            <p className="hc-m-brief">{weekLine}</p>
            {weekHighlightRows.note && <p className="hc-m-empty">{weekHighlightRows.note}</p>}
            {(weekHighlightRows.rows || []).slice(0, 5).map(row => (
              <p key={row.id || `${row.date}-${row.start}-${row.title}`} className="hc-m-brief">
                {row.date.slice(5)} {row.start} {row.title}
              </p>
            ))}
            {(weekHighlightRows.rows || []).length === 0 && <p className="hc-m-empty">下週還沒有特別行程。</p>}
          </section>
          <section className="hc-card">
            <h2 className="hc-title">本週節奏缺口</h2>
            {rhythmGaps.length === 0 && <p className="hc-m-empty">這週各面向都有排到，維持就好。</p>}
            {rhythmGaps.map(gap => (
              <div key={gap.id} className="hc-gapneed">
                <p>{gap.text}</p>
                <button
                  type="button"
                  className="hc-btn is-primary hc-m-gapbtn"
                  onClick={() => persistWish(gap.wish)}
                >
                  + 加入許願
                </button>
              </div>
            ))}
          </section>
        </>
      )}

      {mode === 'calendar' && (
        <>
          <div className="hc-m-filters" role="tablist" aria-label="四曆篩選">
            {CAL_FILTERS.map(item => (
              <button
                key={item.id}
                type="button"
                className={'hc-m-chip' + (domainFilter === item.id ? ' is-on' : '')}
                onClick={() => setDomainFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="hc-m-weeknav">
            <button type="button" className="hc-m-chip" onClick={() => setCalAnchor(shiftWeek(calAnchor, -1))}>上週</button>
            <span>{weekStrip[0].slice(5).replace('-', '/')}–{weekStrip[6].slice(5).replace('-', '/')}</span>
            <button type="button" className="hc-m-chip" onClick={() => setCalAnchor(shiftWeek(calAnchor, 1))}>下週</button>
          </div>
          <div className="hc-m-strip" aria-label="本週日期">
            {weekStrip.map(day => {
              const rows = filterEventsByDomain(rowsOnDate ? rowsOnDate(day) : [], domainFilter)
              const dots = domainDots(rows)
              return (
                <button
                  key={day}
                  type="button"
                  className={'hc-m-stripbtn' + (pickedDate === day ? ' is-on' : '')}
                  onClick={() => { setPickedDate(day); setCalAnchor(day) }}
                >
                  <div>週{weekdayLabel(day)}</div>
                  <div>{Number(day.slice(8))}</div>
                  <span className="hc-m-dots">{dots.map(id => <i key={id} data-d={id} />)}</span>
                </button>
              )
            })}
          </div>
          <section className="hc-card">
            <h2 className="hc-title">{formatMobileDate(pickedDate)} 行程</h2>
            <div className="hc-m-tl">
              {calTimeline.length === 0 && <p className="hc-m-empty">這天還沒有行程。有空檔時會出現推薦。</p>}
              {calTimeline.map(row => (
                row.type === 'event' ? (
                  <article key={row.id} className="hc-m-tlitem">
                    <time>
                      {row.point ? (row.start || '足跡') : row.start}
                      {row.point && <span className="hc-m-foot">足跡</span>}
                    </time>
                    <i className="hc-m-bar" data-d={row.domain} />
                    <div>
                      <b>{row.title}</b>
                      <p className="hc-m-empty">{DOMAIN_LABEL[row.domain]} · {row.place}</p>
                      <BotBadge botId={row.botId} name={row.botName} />
                    </div>
                  </article>
                ) : (
                  <article key={row.id} className="hc-m-tlitem is-gap">
                    <time>{row.start}</time>
                    <i className="hc-m-bar" data-d="personal" />
                    <div>
                      <span className="hc-m-live">推薦</span>
                      <b>{row.rec?.title || `空檔 ${row.hours}h`}</b>
                      <p className="hc-m-empty">空檔 {row.hours}h · {row.start}–{row.end}</p>
                      <button
                        type="button"
                        className="hc-btn is-primary"
                        onClick={() => openGapApprove(row.gap, row.rec || { title: '留一段空白', minutes: 45, landmark: 'park' })}
                      >
                        + 排入
                      </button>
                    </div>
                  </article>
                )
              ))}
            </div>
          </section>
        </>
      )}

      {mode === 'day' && (
        <form
          className="hc-m-quick"
          onSubmit={e => { e.preventDefault(); submitQuick('note') }}
        >
          <input
            value={quick}
            onChange={e => setQuick(e.target.value)}
            placeholder="隨手記一句..."
            aria-label="隨手記一句"
          />
          <button type="button" className="hc-btn is-primary" onClick={() => submitQuick('note')}>記感想</button>
          <button type="button" className="hc-btn" onClick={() => submitQuick('wish')}>加許願</button>
        </form>
      )}
      {quickStatus && mode === 'day' && <p className="hc-toast" role="status">{quickStatus}</p>}

      <nav className="hc-m-tabs" aria-label="HY City 手機導覽">
        {CITY_TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            className={'hc-m-tab' + (mode === tab.id ? ' is-on' : '')}
            aria-current={mode === tab.id ? 'page' : undefined}
            onClick={() => { setMoreOpen(false); onChangeMode(tab.id) }}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          className={'hc-m-tab' + (moreOpen ? ' is-on' : '')}
          onClick={() => setMoreOpen(true)}
        >
          更多
        </button>
      </nav>

      {moreOpen && (
        <div className="hc-m-sheetmask" role="dialog" aria-label="更多分頁" onClick={() => setMoreOpen(false)}>
          <div className="hc-m-sheet" onClick={e => e.stopPropagation()}>
            <h2>更多</h2>
            <p>原本的分頁都在這裡，點一下就能過去。</p>
            <div className="hc-m-morelist">
              {MORE_LINKS.map(item => (
                <Link key={item.to} to={item.to} onClick={() => setMoreOpen(false)}>{item.label}</Link>
              ))}
            </div>
            <button type="button" className="hc-btn" onClick={() => setMoreOpen(false)}>關閉</button>
          </div>
        </div>
      )}

      {chatOpen && (
        <div className="hc-m-sheetmask" role="dialog" aria-label="完整對話" onClick={() => setChatOpen(false)}>
          <div className="hc-m-sheet" onClick={e => e.stopPropagation()}>
            <MiniChat {...miniChatProps} />
            <button type="button" className="hc-btn" onClick={() => setChatOpen(false)}>關閉</button>
          </div>
        </div>
      )}

      {landmarkOpen && landmarkDetail && (
        <div className="hc-m-sheetmask" role="dialog" aria-label="地標當日事件" onClick={() => setLandmarkOpen(null)}>
          <div className="hc-m-sheet" onClick={e => e.stopPropagation()}>
            <h2>{landmarkById(landmarkOpen).name}</h2>
            {landmarkDetail.events.length === 0 && landmarkDetail.logs.length === 0 && (
              <p>這座地標今天還沒有行程或日記。</p>
            )}
            {landmarkDetail.events.map(ev => (
              <p key={ev.id}>{ev.start} {ev.title}</p>
            ))}
            {landmarkDetail.logs.map(log => (
              <p key={log.id}>{log.time || '足跡'} {log.title}{log.note ? `。${log.note}` : ''}</p>
            ))}
            <button type="button" className="hc-btn" onClick={() => setLandmarkOpen(null)}>關閉</button>
          </div>
        </div>
      )}

      {(approveDraft || approveSuccess) && (
        <div className="hc-m-sheetmask" role="dialog" aria-label="確認寫入">
          <div className="hc-m-sheet">
            <h2>確認排入行事曆</h2>
            {approveDraft && !approveSuccess && (
              <>
                <p>核對後才會寫入，不會直接送出。</p>
                <p><b>{approveDraft.title}</b></p>
                <p>{approveDraft.date} {approveDraft.all_day ? '整天' : `${approveDraft.start_time}–${approveDraft.end_time || ''}`}</p>
                <p>目標：個人主行事曆（primary）</p>
                {approveError && <p className="hc-approve-error" role="alert">{approveError}</p>}
                <div className="hc-actions">
                  <button type="button" className="hc-btn is-primary" disabled={approveBusy} onClick={onConfirmApprove}>
                    {approveBusy ? '寫入中…' : '確認寫入'}
                  </button>
                  <button type="button" className="hc-btn" disabled={approveBusy} onClick={onCancelApprove}>先不要</button>
                </div>
              </>
            )}
            {approveSuccess && (
              <>
                <p>已寫入個人主行事曆。</p>
                {approveSuccess.html_link && (
                  <p><a href={approveSuccess.html_link} target="_blank" rel="noreferrer">打開這筆主曆行程</a></p>
                )}
                <button type="button" className="hc-btn is-primary" onClick={onCancelApprove}>關閉</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
