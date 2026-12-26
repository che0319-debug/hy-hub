import { landmarkById } from './landmarks.mjs'
import { PlaceIcon } from './PixelPortrait'
import { TL_HOURS, layoutAdventureNodes, nodeAnchor, timelinePct, walkedPct } from './timeline.mjs'

const HY_SRC = `${import.meta.env.BASE_URL}avatars/hy.png`

export default function AdventureTimeline({
  events, gaps, hm, isToday, nightRest, onPickGap, onPickEvent,
}) {
  const nodes = layoutAdventureNodes(events, gaps, { nightRest })
  const nowPct = isToday ? walkedPct(hm) : 0
  const showNow = isToday && nowPct > 0 && nowPct < 100
  const current = (events || []).find(e => e.start <= hm && hm < (e.end || '24:00'))
  const bubble = current ? `${hm} ${shortStatus(current)}` : `${hm} 巡遊中`

  return (
    <div className="hc-adv" role="img" aria-label="今日冒險路線 06:00 到 24:00">
      <div className="hc-adv-hours" aria-hidden="true">
        {TL_HOURS.map(h => (
          <span key={h} style={{ left: `${timelinePct(h * 60)}%` }}>{String(h).padStart(2, '0')}</span>
        ))}
      </div>
      <div className="hc-adv-track">
        <i className="hc-adv-future" />
        <i className="hc-adv-walked" style={{ width: `${nowPct}%` }} />
        {nodes.map(node => (
          <div
            key={node.id}
            className={'hc-adv-node is-' + nodeAnchor(node.pct) + (node.lane ? ' is-low' : ' is-high') + (node.type === 'gap' ? ' is-gap' : '') + (node.type === 'night' ? ' is-night' : '')}
            style={{ left: `${node.pct}%` }}
          >
            {node.type === 'gap' ? (
              <button type="button" className="hc-adv-gap" onClick={() => onPickGap?.(node.gap)}>
                <span className="hc-qball">?</span>
                <span className="hc-gapchip">空檔 {node.hours}h ?</span>
              </button>
            ) : node.type === 'night' ? (
              <div className="hc-adv-night">
                <span className="hc-nightchip">夜間休息段</span>
              </div>
            ) : (
              <button type="button" className={'hc-adv-quest' + (node.event.lifeLog ? ' is-log' : '')} data-k={node.event.landmark} onClick={() => onPickEvent?.(node.event)}>
                <span className="hc-adv-badge" data-k={node.event.landmark}>
                  <PlaceIcon landmark={node.event.landmark} title={node.event.title} category={node.category} size={16} />
                </span>
                <span className="hc-adv-scroll">
                  <i>{node.event.start}</i>
                  {node.event.lifeLog ? (
                    <small className="hc-logbadge">{node.event.botName || 'Bot'} · {node.event.title}</small>
                  ) : (
                    <>
                      <b>{landmarkById(node.event.landmark).short}</b>
                      <em>{node.event.title}{node.extras?.length ? ` +${node.extras.length}` : ''}</em>
                    </>
                  )}
                </span>
              </button>
            )}
          </div>
        ))}
        {showNow && (
          <div className={'hc-adv-now is-' + nodeAnchor(nowPct)} style={{ left: `${nowPct}%` }}>
            <span className="hc-adv-nowbubble">{bubble}</span>
            <img src={HY_SRC} alt="HY 現在位置" width="36" height="36" />
          </div>
        )}
      </div>
    </div>
  )
}

function shortStatus(ev) {
  const title = String(ev?.title || '')
  if (/開發|HY City/i.test(title)) return '開發中'
  if (title.length <= 8) return title
  return title.slice(0, 8)
}
