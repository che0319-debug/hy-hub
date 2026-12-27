export default function FeatureCard({
  title, quote, imageUrl, lines = [], photos = [], note, noteValue, onNoteChange, onSaveNote, onClose, saveLabel = '補寫這句',
}) {
  if (!title) return null
  return (
    <div className="hc-featuremask" role="dialog" aria-label={title} onClick={onClose}>
      <article className="hc-featurecard" onClick={e => e.stopPropagation()}>
        <h2>{title}</h2>
        {imageUrl ? <img className="hc-featureimg" src={imageUrl} alt="" /> : null}
        {quote ? <p className="hc-featurequote">{quote}</p> : null}
        {lines.length > 0 && (
          <ol className="hc-featurelines">
            {lines.map(line => <li key={line}>{line}</li>)}
          </ol>
        )}
        {photos.length > 0 && (
          <div className="hc-featurephotos">
            {photos.map(src => <img key={src} src={src} alt="" />)}
          </div>
        )}
        {note ? <p className="hy-note">{note}</p> : null}
        {onSaveNote && (
          <form className="hc-featurenote" onSubmit={e => { e.preventDefault(); onSaveNote() }}>
            <input
              value={noteValue || ''}
              onChange={e => onNoteChange?.(e.target.value)}
              placeholder="補寫一句今日心得"
              aria-label="補寫一句今日心得"
            />
            <button type="submit" className="hc-btn is-primary">{saveLabel}</button>
          </form>
        )}
        <button type="button" className="hc-btn" onClick={onClose}>收起</button>
      </article>
    </div>
  )
}
