import { freeWindows } from './gameRules.mjs'
import { hmToMin } from './time.mjs'
import { weekdayLabel } from './mobileCalendar.mjs'
import { GRID_HOURS, allDayEvents, layoutDayBlocks } from './weekTimeGrid.mjs'

export default function WeekTimeGrid({
  days = [],
  rowsOnDate,
  today = '',
  onPickDay, ready = true,
}) {
  return (
    <div className="hc-tg" aria-label="本週 08:00 到 23:00 七天時間格">
      <div className="hc-tg-head">
        <div className="hc-tg-time" />
        {days.map(day => (
          <button
            key={day}
            type="button"
            className={'hc-tg-day' + (day === today ? ' is-today' : '')}
            onClick={() => onPickDay?.(day)}
          >
            <b>週{weekdayLabel(day)}</b>
            <span>{Number(String(day).slice(8))}</span>
          </button>
        ))}
      </div>
      <div className="hc-tg-allday">
        <div className="hc-tg-time">全天</div>
        {days.map(day => {
          const rows = allDayEvents(rowsOnDate ? rowsOnDate(day) : [])
          return (
            <button
              key={day}
              type="button"
              className="hc-tg-allcell"
              onClick={() => onPickDay?.(day)}
            >
              {rows.slice(0, 2).map(ev => (
                <i key={ev.id || ev.title} data-d={ev.calendar || 'personal'} title={ev.title}>
                  {String(ev.title || '').slice(0, 4)}
                </i>
              ))}
              {rows.length > 2 && <small>+{rows.length - 2}</small>}
            </button>
          )
        })}
      </div>
      <div className="hc-tg-body">
        <div className="hc-tg-hours" aria-hidden="true">
          {GRID_HOURS.map(hour => (
            <span key={hour} style={{ top: `${((hour - 8) / 15) * 100}%` }}>{String(hour).padStart(2, '0')}</span>
          ))}
        </div>
        {days.map(day => {
          const rows = rowsOnDate ? rowsOnDate(day) : []
          const blocks = layoutDayBlocks(rows)
          const gaps = ready ? freeWindows(rows, day, {min:90}) : []
          return (
            <div
              key={day}
              className={'hc-tg-col' + (day === today ? ' is-today' : '')}
              onClick={() => onPickDay?.(day)}
              onKeyDown={e => { if (e.target===e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPickDay?.(day) } }}
              role="button"
              tabIndex={0}
              aria-label={`週${weekdayLabel(day)} ${day} 明細`}
            >
              {GRID_HOURS.slice(0, -1).map(hour => (
                <i key={hour} className="hc-tg-line" style={{ top: `${((hour - 8) / 15) * 100}%` }} />
              ))}
              {gaps.map(gap => <span key={gap.id} className="hc5-grid-free" style={{top:((hmToMin(gap.start)-480)/900*100)+"%",height:(gap.minutes/900*100)+"%"}} title={gap.start+"–"+gap.end+" 空檔"}>Free</span>)}
              {blocks.map(block => (
                <button
                  key={block.id}
                  type="button"
                  className="hc-tg-ev"
                  data-d={block.domain}
                  style={block.style}
                  title={block.fullTitle}
                  onClick={e => { e.stopPropagation(); onPickDay?.(day) }}
                >
                  {block.title}
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
