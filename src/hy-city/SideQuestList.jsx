export default function SideQuestList({ wishes = [], wishOffline = false, onToggle, onSchedule }) {
  const rows = (Array.isArray(wishes) ? wishes : []).filter(item => item && item.status !== 'scheduled')
  return (
    <section className="hc-card hc-sidequests">
      <h2 className="hc-title">支線任務 {wishOffline ? '· 離線本機模式' : ''}</h2>
      {rows.length === 0 && <p className="hy-note">還沒有支線任務。想到再加就好。</p>}
      {rows.map(wish => {
        const done = !!wish.completed || wish.status === 'done'
        return (
          <label key={wish.id || wish.title} className={'hc-questrow' + (done ? ' is-done' : '')}>
            <input
              type="checkbox"
              checked={done}
              onChange={() => onToggle?.(wish, !done)}
            />
            <span>{wish.title}</span>
            {!done && onSchedule && (
              <button type="button" className="hc-btn" onClick={() => onSchedule(wish)}>排入</button>
            )}
          </label>
        )
      })}
    </section>
  )
}
