import { useEffect, useState } from 'react'
import { fetchQuotaStatus } from '../api'
import {
  fallbackQuotaStatus, formatQuotaReset, normalizeQuotaStatus, quotaLightLabel,
} from './quota.mjs'
import './week-battery.css'

export default function WeekBattery({ variant = 'life', status: statusProp = null }) {
  const [status, setStatus] = useState(() => statusProp || fallbackQuotaStatus())
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (statusProp) {
      setStatus(normalizeQuotaStatus(statusProp))
      return undefined
    }
    let alive = true
    fetchQuotaStatus()
      .then(payload => { if (alive) setStatus(normalizeQuotaStatus(payload)) })
      .catch(() => { if (alive) setStatus(fallbackQuotaStatus()) })
    return () => { alive = false }
  }, [statusProp])

  const remaining = Math.round(status.remaining_pct)
  const pending = !!status.pending || status.has_data === false
  const light = status.status_light || 'GREEN'

  return (
    <div className={'hy-batt' + (variant === 'city' ? ' is-city' : '')} data-light={light}>
      <button
        type="button"
        className="hy-batt-btn"
        aria-expanded={open}
        aria-label={`本週電量 ${pending ? '待更新' : `${remaining}%`}，${quotaLightLabel(light)}`}
        onClick={() => setOpen(v => !v)}
      >
        <span className="hy-batt-icon" aria-hidden="true">
          <i style={{ width: `${pending ? 18 : Math.max(8, remaining)}%` }} />
        </span>
        <span className="hy-batt-pct">{pending ? '待更新' : `${remaining}%`}</span>
        <span className="hy-batt-light" data-light={light} title={quotaLightLabel(light)} />
        <span className="hy-batt-meta">
          {pending ? '待更新' : `${Math.round(status.used_pct)}%／${Math.round(status.cumulative_cap_pct)}%`}
        </span>
      </button>
      {open && (
        <div className="hy-batt-pop" role="dialog" aria-label="本週電量配額">
          <div className="hy-batt-pophead">
            <b>本週電量</b>
            <button type="button" className="hy-batt-close" onClick={() => setOpen(false)}>關閉</button>
          </div>
          <p className="hy-batt-note">
            {pending
              ? (status.note || '本週電量待更新')
              : `今日已用 ${Math.round(status.used_pct)}%，累積上限 ${Math.round(status.cumulative_cap_pct)}%。`}
          </p>
          <p className="hy-batt-note">下次重置：{formatQuotaReset(status.reset_at)}</p>
          <table className="hy-batt-table">
            <thead>
              <tr><th>日</th><th>建議</th><th>累積上限</th></tr>
            </thead>
            <tbody>
              {(status.quota_table || []).map(row => (
                <tr key={row.day_index} className={row.day_index === status.day_index ? 'is-today' : ''}>
                  <td>Day {row.day_index} {row.day_label}</td>
                  <td>{row.daily_suggested_pct}%</td>
                  <td>{row.cumulative_cap_pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hy-batt-note">每日建議合計 90%，另留 10% 緩衝。</p>
        </div>
      )}
    </div>
  )
}
