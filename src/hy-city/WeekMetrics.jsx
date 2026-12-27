function shortBadge(item) {
  const day = item?.weekday_label || ''
  const title = String(item?.title || '').replace(/\s+/g, '').slice(0, 4)
  return [day, title].filter(Boolean).join(' ')
}

export function GrowthMetrics({ title, items = [] }) {
  const rows = Array.isArray(items) ? items : []
  const days = new Set(rows.map(item => item.date).filter(Boolean)).size
  return (
    <section className="hc-card">
      <h2 className="hc-title">{title}</h2>
      <div className="hc-kpis">
        <div className="hc-kpi"><b>{rows.length}</b><span>次</span></div>
        <div className="hc-kpi"><b>{days}</b><span>天</span></div>
      </div>
      {rows.length > 0 && (
        <div className="hc-badges">
          {rows.slice(0, 6).map(item => (
            <span key={`${item.date}-${item.title}`}>{shortBadge(item)}</span>
          ))}
        </div>
      )}
    </section>
  )
}

export function TimeMetrics({ buckets = [] }) {
  const rows = Array.isArray(buckets) ? buckets : []
  const totalH = rows.reduce((n, row) => n + (Number(row.hours) || 0), 0)
  return (
    <section className="hc-card">
      <h2 className="hc-title">時間分配</h2>
      <div className="hc-kpis">
        <div className="hc-kpi"><b>{Math.round(totalH * 10) / 10}</b><span>小時</span></div>
        <div className="hc-kpi"><b>{rows.reduce((n, row) => n + (Number(row.count) || 0), 0)}</b><span>件</span></div>
      </div>
      {rows.length === 0 ? (
        <div className="hc-kpis">
          <div className="hc-kpi"><b>0</b><span>領域</span></div>
        </div>
      ) : (
        <div className="hc-domainbars">
          {rows.map(bucket => (
            <div key={bucket.domain} className="hc-domainbar">
              <span>{bucket.label}</span>
              <i><b style={{ width: `${Math.max(4, Number(bucket.pct) || 0)}%` }} /></i>
              <em>{bucket.hours}h · {bucket.pct}%</em>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
