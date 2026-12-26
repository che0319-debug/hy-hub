import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import '../../public/hy-ui/hy-ui.css'
import '../life-island/life-island.css'
import { ALL_BUILDINGS, FIGURES, STATUS_INFO, islandBotCard } from '../life-island/data'
import { findProjectForBuilding, officeProjectPath, presentSlot } from '../life-island/projectBuilding.mjs'
import { createIslandScene, webglOk } from '../life-island/scene'
import { formatDue } from '../life-island/useWorldInfo'
import { useInbox } from '../inbox/InboxContext'
import { LIVE_FIGS, deriveAttention, officeTime, overdueProjects, todoMarker } from '../life-island/worldData'
import { bubbleText, chatHref, pickBubbleIds, recencyLabel, recencyTone, sourceLabel } from '../life-island/islandActivity.mjs'
import ProjectMarquee from '../life-island/ProjectMarquee'
import { PROJECT_STAGES } from '../lib/projectStages.mjs'
import { rosterById } from '../botRoster'
import { useLifeGoals } from '../life-goals/useLifeGoals'
import { BUILDING_DIMENSIONS, dimensionForBuilding } from '../life-goals/model.mjs'
import { ScoreSummary, EvidenceStatus, GoalLines, HistoryRows } from '../life-goals/DimensionCard'
import '../life-goals/goals.css'

const ATTN_LABEL = { bad: '有問題', you: '待處理', todo: '待辦' }

const BUILDINGS = ALL_BUILDINGS
const BY_ID = Object.fromEntries(BUILDINGS.map(b => [b.id, b]))

// 測試用。開發伺服器網址帶 ?fixture=memorial 時，川泱這格暫時看成完工紀念。
// 正式建置不讀這個參數。data.js 不寫紀念，川泱還沒完成。
const TEST_MEMORIAL = {
  name: '示範完工店',
  completedOn: '2026-10-01',
  blurb: '這是測試用的完工紀念，不是川泱的正式資料。',
  look: 'shop',
}

function memorialFixture(search) {
  if (!import.meta.env.DEV) return false
  try { return new URLSearchParams(search).get('fixture') === 'memorial' } catch { return false }
}

// 小地圖：五座島的大致位置（x、y 是百分比）。built=false 的還沒建，先標示建設中。
const MAP_ISLANDS = [
  { id: 'central', name: '中央島', x: 50, y: 56, built: true },
  { id: 'biz', name: '科研島', x: 20, y: 34, built: true },
  { id: 'life', name: '隱地島', x: 80, y: 30, built: true },
  { id: 'family', name: '棲園島', x: 24, y: 80, built: true },
  { id: 'side', name: '金融島', x: 78, y: 80, built: true },
]
const FIG_BY_ID = Object.fromEntries(FIGURES.map(f => [f.id, f]))

function useStored(key, init) {
  const [v, setV] = useState(() => { try { const r = localStorage.getItem(key); return r === null ? init : r === '1' } catch { return init } })
  const set = x => { setV(x); try { localStorage.setItem(key, x ? '1' : '0') } catch { /* 無痕模式等情況，忽略 */ } }
  return [v, set]
}

function useMaxWidth(px) {
  const query = `(max-width: ${px}px)`
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const apply = () => setMatch(!!mq.matches)
    apply()
    mq.addEventListener?.('change', apply)
    return () => mq.removeEventListener?.('change', apply)
  }, [query])
  return match
}

// 圖例順序跟跑馬燈文案一致：規劃中、執行中、待審、待你決定、完成。顏色只用既有的五色。
const LEGEND_ORDER = ['assigned', 'running', 'review', 'hy_decision', 'done']
const STAGE_LEGEND = LEGEND_ORDER.map(key => PROJECT_STAGES.find(stage => stage.key === key)).filter(Boolean)

function Legend() {
  return (
    <ul className="li-legend" aria-label="專案階段顏色">
      {STAGE_LEGEND.map(stage => (
        <li key={stage.key} title={stage.label}>
          <i data-s={stage.tone} aria-hidden="true" />
          <span className="li-legend-label">{stage.label}</span>
        </li>
      ))}
      <li className="li-sr">藍字或藍點是個人待辦，橘色代表 Office 待我決定。</li>
    </ul>
  )
}

function StatusBar({ info, data, panel, setPanel, projects }) {
  const narrow = useMaxWidth(480)
  const overdue = info.overdue
  const late = data.officeFailed ? null : overdueProjects(projects, info.today)
  const needs = data.needsYou, sysN = data.systemIssues
  const atlas = data.bots.atlas
  const toggle = k => setPanel(panel === k ? null : k)
  const nextText = info.schedFailed ? '行程讀取失敗' : info.sched === null ? '行程載入中' : info.next ? `${info.next.start} ${info.next.title}` : info.sched.length ? '今天的行程結束了' : '今天沒有行程'
  const sysLabel = sysN === null ? '檢查中' : sysN > 0 ? `系統異常 ${sysN}` : atlas.reminder ? '資料提醒' : '系統正常'
  return (
    <div className="li-status" role="group" aria-label="今日狀態">
      <div className="li-metrics">
        <Link to="/bot-office" className="li-chip li-chip-you" data-s={needs > 0 ? 'you' : needs === 0 ? 'done' : 'wait'}>
          待我決定 <b>{needs ?? '—'}</b>
        </Link>
        <button type="button" className="li-chip" data-panel="todo" data-s={overdue > 0 ? 'todo' : 'wait'} onClick={() => toggle('todo')} aria-expanded={panel === 'todo'} aria-controls="li-panel">
          個人待辦逾期 <b>{overdue ?? '—'}</b>
        </button>
        <button type="button" className="li-chip" data-panel="projects" data-s={late?.length ? 'bad' : 'wait'} onClick={() => toggle('projects')} aria-expanded={panel === 'projects'} aria-controls="li-panel">
          專案逾期 <b>{late?.length ?? '—'}</b>
        </button>
      </div>
      <div className="li-context">
        <button type="button" className="li-chip li-chip-sys" data-panel="health" data-s={sysN > 0 ? 'bad' : atlas.reminder ? 'you' : sysN === 0 ? 'done' : 'wait'}
          onClick={() => toggle('health')} aria-expanded={panel === 'health'} aria-controls="li-panel"
          title={[...data.systemReasons, atlas.reminder, '最後成功檢查時間 ' + officeTime(atlas.lastCheckedAt)].filter(Boolean).join('\n')}>
          {sysLabel}<i className="li-caret" aria-hidden="true" />
        </button>
        {!narrow && <button type="button" className="li-chip li-chip-next" data-panel="sched" data-s="wait" onClick={() => toggle('sched')} aria-expanded={panel === 'sched'} aria-controls="li-panel" title={nextText}>
          <span className="li-next-t">{nextText}</span><i className="li-caret" aria-hidden="true" />
        </button>}
        <Legend />
        <ProjectMarquee projects={projects} />
      </div>
    </div>
  )
}

function InfoPanel({ kind, info, data, onClose }) {
  useEffect(() => {
    const down = e => { if (!e.target.closest('.li-panel') && !e.target.closest('[data-panel]')) onClose() }
    const key = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('pointerdown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key) }
  }, [onClose])
  const colorOf = due => { const d = String(due).replace(/\//g, '-'); return d < info.today ? 'bad' : d === info.today ? 'today' : 'wait' }
  const atlas = data.bots.atlas
  const late = kind === 'projects' && !data.officeFailed ? overdueProjects(data.office?.projects, info.today) : null
  const title = { todo: '個人待辦', sched: '今日行程', projects: '專案逾期', health: '系統檢查' }[kind]
  const subtitle = { todo: '今天 ' + (info.todayCount ?? '—') + ' 件・含逾期及近 3 天', sched: info.today.slice(5).replace('-', '/'),
    projects: '有逾期里程碑的未結案專案', health: '台北時間' }[kind]
  return (
    <section className="hy-card li-panel" id="li-panel" aria-label={title}>
      <div className="hy-card-head">
        <h2 className="hy-card-title">{title} <span className="li-panel-sub">{subtitle}</span></h2>
        <button type="button" className="hy-btn" onClick={onClose} aria-label="收起">收起</button>
      </div>
      {kind === 'health' ? (
        <>
          <dl className="hy-kv">
            <dt>Office 服務</dt><dd>{atlas.service || '檢查中'}</dd>
            <dt>最後成功檢查時間</dt><dd>{officeTime(atlas.lastCheckedAt)}</dd>
            <dt>Office 資料更新</dt><dd>{officeTime(atlas.updatedAt)}</dd>
          </dl>
          {atlas.reminder && <p className="hy-note"><span className="hy-pill" data-s="you">資料提醒</span> {atlas.reminder}</p>}
          {data.systemReasons.map(reason => <p key={reason} className="hy-note">{reason}</p>)}
          <Link to="/ai-army?tab=helpers" className="hy-btn">查看 Atlas 檢查結果</Link>
        </>
      ) : kind === 'projects' ? (
        data.officeFailed ? <p className="hy-lede">無法確認最新專案狀態，稍後會自動重試。</p>
          : !late ? <p className="hy-lede">{data.officeEmpty ? 'Office 尚無資料' : '載入中…'}</p>
          : late.length === 0 ? <p className="hy-lede">目前沒有逾期專案。</p>
          : <ul className="li-rows">{late.map(p => (
              <li key={p.id}><Link className="li-row-link" to={officeProjectPath(p.id)}>{p.title}</Link></li>
            ))}</ul>
      ) : kind === 'todo' ? (
        info.todoFailed ? <p className="hy-lede">待辦暫時讀取失敗，稍後會自動重試。</p>
          : info.list === null ? <p className="hy-lede">載入中…</p>
          : info.list.length === 0 ? <p className="hy-lede">近 3 天沒有待辦。</p>
          : <ul className="li-rows">{info.list.map((m, i) => (
              <li key={i} data-c={colorOf(m.due)}><span className="li-row-main">{m.title}</span><span className="li-row-aux">{formatDue(m.due)}</span></li>
            ))}</ul>
      ) : (
        info.schedFailed ? <p className="hy-lede">行程暫時讀取失敗，稍後會自動重試。</p>
          : info.sched === null ? <p className="hy-lede">載入中…</p>
          : info.sched.length === 0 ? <p className="hy-lede">今天沒有行程。</p>
          : <ul className="li-rows li-rows-t">{info.sched.map((e, i) => (
              <li key={i} data-past={e.start && e.start < info.hm && e !== info.next ? '1' : '0'} data-next={e === info.next ? '1' : '0'}>
                <span className="li-row-aux">{e.start || '全天'}</span><span className="li-row-main">{e.title}</span>{e === info.next && <span className="hy-pill" data-s="ai">下一個</span>}
              </li>
            ))}</ul>
      )}
    </section>
  )
}

function MiniMap({ onGo, current }) {
  // 手機預設收起（畫面小），桌面預設展開
  const [open, setOpen] = useState(() => !(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 640px)').matches))
  if (!open) return <button type="button" className="li-mini-btn li-map-mini" onClick={() => setOpen(true)} aria-label="展開小地圖">地圖</button>
  return (
    <div className="li-map" role="group" aria-label="小地圖">
      <button type="button" className="li-mini-btn li-map-close" onClick={() => setOpen(false)} aria-label="收起小地圖">✕</button>
      {MAP_ISLANDS.map(m => (
        <button key={m.id} type="button" className={'li-map-isl' + (current === m.id ? ' is-cur' : '')} data-built={m.built ? '1' : '0'} style={{ left: m.x + '%', top: m.y + '%' }}
          disabled={!m.built} onClick={() => onGo(m.id)} aria-label={m.built ? '前往' + m.name : m.name + '（建設中）'}>
          <span>{m.name}</span>{!m.built && <em>建設中</em>}
        </button>
      ))}
    </div>
  )
}

function RecentList({ recent }) {
  const rows = Array.isArray(recent) ? recent.slice(0, 3) : []
  if (!rows.length) return <p className="hy-lede" style={{ marginTop: 8 }}>目前沒有近期動態。</p>
  return (
    <ul className="li-recent" aria-label="最近動態">
      {rows.map((row, i) => (
        <li key={(row.at || '') + i}>
          <span className="li-row-aux">{officeTime(row.at)}</span>
          <span className="li-row-main">{row.text}</span>
          <span className="hy-pill" data-s="wait">{sourceLabel(row.source)}</span>
        </li>
      ))}
    </ul>
  )
}

function ChatLink({ fig }) {
  const person = rosterById(fig.id)
  const href = chatHref(person || fig)
  if (!href) return null
  const external = href.startsWith('http')
  const btn = { display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }
  if (external) return <a href={href} className="hy-btn" style={btn} target="_blank" rel="noopener noreferrer">前往對話</a>
  return <Link to={href} className="hy-btn" style={btn}>前往對話</Link>
}

function BotCard({ f: fig, live, loaded, onClose }) {
  const card = islandBotCard(fig, live, loaded)
  const [min, setMin] = useStored('li_card_min', false)
  const btn = { display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }
  const recency = live?.recency
  const recencyPill = recency ? <span className="hy-pill" data-s={recencyTone(recency)}>{recencyLabel(recency)}</span> : null
  // 靜態角色仍顯示介紹，並補上活動燈號、近期動態與對話入口。
  if (card.staticInfo) {
    if (min) {
      return (
        <section className="hy-card li-card-min">
          <button type="button" className="li-card-bar" onClick={() => setMin(false)} aria-expanded="false" aria-label={'展開' + card.name}>
            <span className="hy-card-title">{card.name}</span>
            {recencyPill}
          </button>
          <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
        </section>
      )
    }
    return (
      <section className="hy-card is-focus" aria-live="polite">
        <div className="hy-card-head">
          <h2 className="hy-card-title">{card.name} {recencyPill}</h2>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0, whiteSpace: 'nowrap' }}>
            <button type="button" className="hy-btn" onClick={() => setMin(true)} aria-label="縮小卡片">縮小</button>
            <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
          </div>
        </div>
        <p className="hy-lede" style={{ marginTop: 8 }}>{card.role}</p>
        <p className="hy-lede" style={{ marginTop: 8 }}>{card.intro}</p>
        <p className="li-live-k">最近動態</p>
        <RecentList recent={live?.recent} />
        <div className="li-links">
          <ChatLink fig={fig} />
        </div>
      </section>
    )
  }
  const f = { ...fig, status: live?.status ?? 'wait', doing: live?.doing || '—' }
  const note = !LIVE_FIGS.has(fig.id) ? '這位的狀態還沒接資料。' : live ? (live.inferred ? '依工作通道推測，後端尚無派工紀錄。' : '') : loaded ? '讀不到這位的狀態資料。' : '正在讀取狀態…'
  const attn = deriveAttention(live)
  const goTo = { office: '/bot-office', board: fig.board, memory: rosterById(fig.id)?.persona ? '/agent/' + rosterById(fig.id).persona : null }
  if (min) {
    return (
      <section className="hy-card li-card-min">
        <button type="button" className="li-card-bar" onClick={() => setMin(false)} aria-expanded="false" aria-label={'展開' + f.name}>
          <span className="hy-card-title">{f.name}</span><span className="hy-pill" data-s={f.status}>{STATUS_INFO[f.status]}</span>
          {recencyPill}
          {attn.level && <span className="hy-pill" data-s={attn.level}>{attn.items.length} 項注意</span>}
        </button>
        <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
      </section>
    )
  }
  return (
    <section className={'hy-card is-focus' + (f.status === 'you' ? ' needs-you' : '')} aria-live="polite">
      <div className="hy-card-head">
        <h2 className="hy-card-title">{f.name} <span className="hy-pill" data-s={f.status}>{STATUS_INFO[f.status]}</span> {recencyPill}</h2>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0, whiteSpace: 'nowrap' }}>
          <button type="button" className="hy-btn" onClick={() => setMin(true)} aria-label="縮小卡片">縮小</button>
          <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
        </div>
      </div>
      <p className="hy-lede" style={{ marginTop: 8 }}>{f.role}</p>
      {attn.items.length > 0 && (
        <ul className="li-attn" aria-label="需要注意">
          {attn.items.map(i => (
            <li key={i.text} data-level={i.level}>
              <span className="hy-pill" data-s={i.level}>{ATTN_LABEL[i.level] || '待處理'}</span>
              <span className="li-attn-text">{i.text}</span>
              {goTo[i.go] && <Link to={goTo[i.go]} className="li-attn-go">處理</Link>}
            </li>
          ))}
        </ul>
      )}
      <dl className="hy-kv">
        <dt>正在做</dt><dd>{f.doing}</dd>
        {live?.office && <><dt>完成的專案</dt><dd>{live.office.done}</dd></>}
        {live?.todos && <><dt>待辦</dt><dd>逾期 {live.todos.overdue}・今日 {live.todos.today}</dd></>}
      </dl>
      {note && <p className="hy-lede" style={{ marginTop: 12, fontSize: 12 }}>{note}</p>}
      <p className="li-live-k">最近動態</p>
      <RecentList recent={live?.recent} />
      <div className="li-links">
        {f.status === 'you' && <Link to="/bot-office" className="hy-btn is-primary" style={btn}>去確認</Link>}
        <Link to="/bot-office" className="hy-btn" style={btn}>專案</Link>
        {f.board && <Link to={f.board} className="hy-btn" style={btn}>待辦</Link>}
        {rosterById(fig.id)?.group === 'helper' && <Link to="/ai-army?tab=helpers" className="hy-btn" style={btn}>詳細</Link>}
        {fig.id === 'atlas' && <Link to="/ai-army?tab=helpers" className="hy-btn" style={btn}>系統健康</Link>}
        <ChatLink fig={fig} />
      </div>
    </section>
  )
}

function LiveBuildingCard({ card, onClose, floating }) {
  const [min, setMin] = useStored('li_card_min', false)
  const btn = { display: 'inline-flex', alignItems: 'center', textDecoration: 'none', minHeight: 44 }
  if (floating && min) {
    return (
      <section className="hy-card li-card-min">
        <button type="button" className="li-card-bar" onClick={() => setMin(false)} aria-expanded="false" aria-label={'展開' + card.title}>
          <span className="hy-card-title">{card.title}</span><span className="hy-pill" data-s={card.tone}>{card.stageLabel}</span>
        </button>
        <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
      </section>
    )
  }
  return (
    <section className="hy-card is-focus li-live" aria-live="polite">
      <div className="hy-card-head">
        <h2 className="hy-card-title">{card.title}</h2>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0, whiteSpace: 'nowrap' }}>
          {floating && <button type="button" className="hy-btn" onClick={() => setMin(true)} aria-label="縮小卡片">縮小</button>}
          <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
        </div>
      </div>
      <div className="li-live-body">
        <div className="li-live-badges">
          {card.badges.map(item => <span key={item.key} className="hy-pill" data-s={item.tone}>{item.text}</span>)}
        </div>
        <p className="li-live-k">未完成里程碑</p>
        {card.milestones.length
          ? <ul className="li-live-list">{card.milestones.map(m => <li key={m.id}>{m.line}</li>)}</ul>
          : <p className="hy-lede">{card.milestoneNote}</p>}
        <p className="li-live-k">待你決定</p>
        {card.decisions.length
          ? <ul className="li-live-list">{card.decisions.map(d => <li key={d.id}>{d.line}</li>)}</ul>
          : <p className="hy-lede">目前沒有</p>}
        <p className="li-live-k">最新成果</p>
        <p className="li-live-out">{card.output || '尚無'}</p>
      </div>
      <div className="li-live-actions">
        <Link to={card.href} className="hy-btn is-primary" style={btn}>到 Bot Office 看完整專案</Link>
      </div>
    </section>
  )
}

function MemorialCard({ card, onClose, floating }) {
  const [min, setMin] = useStored('li_card_min', false)
  if (floating && min) {
    return (
      <section className="hy-card li-card-min" data-card="memorial">
        <button type="button" className="li-card-bar" onClick={() => setMin(false)} aria-expanded="false" aria-label={'展開' + card.title}>
          <span className="hy-card-title">{card.title}</span>
        </button>
        <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
      </section>
    )
  }
  return (
    <section className="hy-card is-focus" data-card="memorial" aria-live="polite">
      <div className="hy-card-head">
        <h2 className="hy-card-title">{card.title}</h2>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0, whiteSpace: 'nowrap' }}>
          {floating && <button type="button" className="hy-btn" onClick={() => setMin(true)} aria-label="縮小卡片">縮小</button>}
          <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
        </div>
      </div>
      <dl className="hy-kv">
        <dt>完成日</dt><dd>{card.completedOn || '未填'}</dd>
      </dl>
      {card.blurb && <p className="hy-lede" style={{ marginTop: 8 }}>{card.blurb}</p>}
    </section>
  )
}

function GoalBuildingCard({ b, dimension, onClose }) {
  return <section className="hy-card is-focus goals-island-card" aria-live="polite"><div className="hy-card-head"><h2 className="hy-card-title">{b.title} · {dimension.name}</h2><button type="button" className="hy-btn" onClick={onClose}>關閉</button></div>
    <ScoreSummary dimension={dimension} /><p className="goals-caption">{dimension.scoreSourceText}</p><EvidenceStatus dimension={dimension} />
    <GoalLines dimension={dimension} /><h3 className="goals-caption">最近三筆評分紀錄</h3><HistoryRows entries={dimension.recent} />
    <div className="li-links"><Link className="hy-btn is-primary" to="/goals">查看完整人生目標</Link>{b.links.filter(l => l.to !== '/goals').map(l => <Link key={l.to} className="hy-btn" to={l.to}>{l.label}</Link>)}</div></section>
}
function BuildingCard({ b, presentation, onClose, floating, goals }) {
  if (presentation?.kind === 'live' && presentation.card) return <LiveBuildingCard card={presentation.card} onClose={onClose} floating={floating} />
  if (presentation?.kind === 'memorial' && presentation.card) return <MemorialCard card={presentation.card} onClose={onClose} floating={floating} />
  const dimension = goals?.status === 'loaded' ? dimensionForBuilding(goals.document, b.id) : null
  if (dimension) return <GoalBuildingCard b={b} dimension={dimension} onClose={onClose} />
  return <StaticBuildingCard b={b} onClose={onClose} floating={floating} goalStatus={BUILDING_DIMENSIONS[b.id] ? goals?.status : null} />
}

function StaticBuildingCard({ b, onClose, floating, goalStatus }) {
  const [min, setMin] = useStored('li_card_min', false)
  if (floating && min) {
    return (
      <section className="hy-card li-card-min">
        <button type="button" className="li-card-bar" onClick={() => setMin(false)} aria-expanded="false" aria-label={'展開' + b.title}>
          <span className="hy-card-title">{b.title}</span><span className="li-card-act">展開</span>
        </button>
        <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
      </section>
    )
  }
  return (
    <section className="hy-card is-focus" aria-live="polite">
      <div className="hy-card-head">
        <h2 className="hy-card-title">{b.title}</h2>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0, whiteSpace: 'nowrap' }}>
          {floating && <button type="button" className="hy-btn" onClick={() => setMin(true)} aria-label="縮小卡片">縮小</button>}
          <button type="button" className="hy-btn" onClick={onClose} aria-label="關閉卡片">關閉</button>
        </div>
      </div>
      <p className="hy-lede" style={{ marginTop: 8 }}>{b.blurb}</p>
      {goalStatus && <p className="goals-source-warning" role="status">{goalStatus === 'failed' ? '七維資料讀取失敗，先顯示建築介紹。' : '七維資料載入中，先顯示建築介紹。'}</p>}
      <dl className="hy-kv">
        <dt>所在島</dt><dd>{b.islandName}</dd>
        <dt>負責</dt><dd>{b.agent}</dd>
        <dt>類型</dt><dd>{b.kind}</dd>
        <dt>頁面</dt><dd>{b.status === '現有' ? '已有 2D 頁，直接開啟' : b.status === '新做' ? '之後新做' : '待補'}</dd>
      </dl>
      {b.note && <p className="hy-lede" style={{ marginTop: 12 }}>{b.note}</p>}
      <div className="li-links">
        {b.links.map((l, i) => (
          <Link key={l.to} to={l.to} className={'hy-btn' + (i === 0 ? ' is-primary' : '')} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>{l.label}</Link>
        ))}
        {!b.links.length && <span className="hy-lede">還沒有可開啟的頁面</span>}
      </div>
    </section>
  )
}

export default function LifeIsland() {
  const stageRef = useRef(null)
  const layerRef = useRef(null)
  const apiRef = useRef(null)
  const fallbackCardRef = useRef(null)
  const [sel, setSel] = useState(null)
  const [gl, setGl] = useState(() => webglOk())
  const [mapCur, setMapCur] = useState('central')
  const [sky, setSky] = useState(null)
  const { info, roster: data } = useInbox()
  const goals = useLifeGoals()
  const { search } = useLocation()
  const fixtureOn = memorialFixture(search)
  const [panel, setPanel] = useState(null)
  const [sceneTick, setSceneTick] = useState(0)
  const [bubbleTick, setBubbleTick] = useState(0)

  useEffect(() => {
    if (!gl && sel && fallbackCardRef.current) {
      fallbackCardRef.current.focus({ preventScroll: true })
      fallbackCardRef.current.scrollIntoView({ block: 'start' })
    }
  }, [gl, sel])

  useEffect(() => {
    const api = apiRef.current
    if (!api) return
    for (const building of Object.keys(BUILDING_DIMENSIONS)) api.setGoalBuilding(building, dimensionForBuilding(goals.document, building), goals.status)
  }, [goals.document, goals.status, info.today, gl, sceneTick])

  function slotOf(building) {
    if (!fixtureOn || building?.id !== 'chuan') return building
    return { ...building, memorial: TEST_MEMORIAL }
  }

  useEffect(() => {
    if (!gl || !stageRef.current) return undefined
    let api
    try {
      api = createIslandScene(stageRef.current, layerRef.current, { onSelect: id => setSel(id), onSky: v => setSky(v), onReady: () => setSceneTick(n => n + 1) })
      apiRef.current = api
    } catch (e) {
      console.warn('[LifeIsland] WebGL 啟動失敗，改用清單', e)
      setGl(false)
    }
    return () => { api && api.dispose(); apiRef.current = null }
  }, [gl])

  // 把真實狀態同步到 3D 小人（光環、標籤、是否停在原地）
  useEffect(() => {
    const api = apiRef.current
    if (!api) return
    for (const [id, v] of Object.entries(data.bots)) if (v) {
      api.setBotStatus(id, v.status)
      if (v.recency) api.setBotRecency(id, v.recency)
      const a = deriveAttention(v)
      const mark = todoMarker(a)
      api.setBotAttention(id, mark.alert, a.reasons, mark.todoDot)
    }
  }, [data.bots, gl, sceneTick])

  useEffect(() => {
    const id = setInterval(() => setBubbleTick(n => n + 1), 4200)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const api = apiRef.current
    if (!api?.setBotBubbles) return
    const entries = FIGURES.map(fig => ({ id: fig.id, ...data.bots[fig.id] }))
    const shown = pickBubbleIds(entries, { offset: bubbleTick })
    const next = {}
    for (const id of shown) next[id] = bubbleText(data.bots[id])
    api.setBotBubbles(next)
  }, [data.bots, gl, sceneTick, bubbleTick])

  // 專案建築跟既有的 Bot Office 輪詢走，這裡不再另打一支。簽章沒變，場景不會重做網格。
  // 清單換了、專案不在了，就把即時網格與名牌清掉。失敗且沒有上一份清單時同樣回到靜態外觀。
  useEffect(() => {
    const api = apiRef.current
    if (!api) return
    const officeStatus = data.officeStatus || 'pending'
    for (const building of BUILDINGS) {
      const slot = slotOf(building)
      if (slot.form !== 'chuan' && !slot.project && !slot.memorial) continue
      const project = slot.project && data.office ? findProjectForBuilding(slot, data.office.projects) : null
      api.setProjectBuilding(slot.id, presentSlot(slot, { project, officeStatus, today: info.today }))
    }
  }, [data.office, data.officeStatus, info.today, gl, sceneTick, fixtureOn])

  function choose(id) {
    setSel(id)
    apiRef.current && apiRef.current.select(id, false)
  }

  const b = sel && !sel.startsWith('bot:') ? BY_ID[sel] : null
  const fig = sel && sel.startsWith('bot:') ? FIG_BY_ID[sel.slice(4)] : null
  const slot = b ? slotOf(b) : null
  const project = slot?.project && data.office ? findProjectForBuilding(slot, data.office.projects) : null
  const presentation = slot ? presentSlot(slot, { project, officeStatus: data.officeStatus || 'pending', today: info.today }) : null
  return (
    <div className="hy li-page">
      <h1 className="li-sr">HY Life 島</h1>
      {gl ? (
        <div className="li-stage" role="group" aria-label="HY Life 島：中央島的 3D 場景">
          <div ref={stageRef} style={{ position: 'absolute', inset: 0 }} />
          <div ref={layerRef} className="li-layer" />
          <MiniMap onGo={id => { setSel(null); setMapCur(id); apiRef.current && apiRef.current.focus(id) }} current={mapCur} />
          <div className="li-top">
            <div className="li-top-row">
              <div className="li-hud">
                <StatusBar info={info} data={data} panel={panel} setPanel={setPanel} projects={data.office?.projects} />
              </div>
              {sky && (
                <div className={'li-sign' + (sky.night > 0.6 ? ' is-night' : '')} aria-label={`新竹 ${sky.date} ${sky.weekday} ${sky.time}，${sky.phase}，${sky.weather}`}>
                  <span className="li-sign-d">{sky.date} {sky.weekday}</span>
                  <span className="li-sign-t">{sky.time} · {sky.phase} · {sky.weather}{sky.temp != null ? ` ${sky.temp}°` : ''}</span>
                </div>
              )}
            </div>
          </div>
          {panel && <InfoPanel kind={panel} data={data} info={info} onClose={() => setPanel(null)} />}
          {(b || fig) && <div className="li-float">{fig ? <BotCard f={fig} live={data.bots[fig.id]} loaded={data.loaded} onClose={() => choose(null)} /> : <BuildingCard floating b={b} presentation={presentation} onClose={() => choose(null)} goals={goals} />}</div>}
          <div className="li-hint">拖曳旋轉、滾輪或雙指縮放、Shift＋拖曳平移</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="hy-empty">這台裝置不支援 3D，改用下方清單。內容與 3D 相同。</div>
          <StatusBar info={info} data={data} panel={panel} setPanel={setPanel} projects={data.office?.projects} />
          {panel && <InfoPanel kind={panel} data={data} info={info} onClose={() => setPanel(null)} />}
          {b && <div ref={fallbackCardRef} tabIndex={-1}><BuildingCard b={b} presentation={presentation} onClose={() => choose(null)} goals={goals} /></div>}
          <section className="hy-card">
            <h2 className="hy-card-title">各島建築</h2>
            <ul className="hy-list li-bldlist">
              {BUILDINGS.map(x => (
                <li key={x.id} style={{ padding: 0 }}>
                  <button type="button" className="hy-btn" style={{ border: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} onClick={() => choose(x.id)} aria-pressed={sel === x.id}>
                    <span>{x.title}</span><span style={{ color: 'var(--hy-muted)' }}>{x.agent}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
