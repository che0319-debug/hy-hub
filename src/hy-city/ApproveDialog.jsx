import { approveSummary } from './calendarApprove.mjs'

export default function ApproveDialog({
  draft, busy, error, success, onConfirm, onCancel,
}) {
  if (!draft && !success) return null
  return (
    <div className="hc-approvemask" role="dialog" aria-label="確認寫入主曆">
      <div className="hc-approvebox">
        <h2 className="hc-title">確認寫入主曆</h2>
        {draft && !success && (
          <>
            <p>同意後還不會寫入。請再核對一次，才寫進個人主曆。</p>
            <dl className="hc-approvekv">
              {approveSummary(draft).map(row => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
            {error && <p className="hc-approve-error" role="alert">{error}</p>}
            <div className="hc-actions">
              <button type="button" className="hc-btn is-primary" disabled={busy} onClick={onConfirm}>
                {busy ? '寫入中…' : '確認寫入主曆'}
              </button>
              <button type="button" className="hc-btn" disabled={busy} onClick={onCancel}>先不要</button>
            </div>
          </>
        )}
        {success && (
          <>
            <p>已寫入個人主曆。</p>
            {success.html_link && (
              <p><a href={success.html_link} target="_blank" rel="noreferrer">打開這筆主曆行程 ↗</a></p>
            )}
            <button type="button" className="hc-btn is-primary" onClick={onCancel}>關閉</button>
          </>
        )}
      </div>
    </div>
  )
}
