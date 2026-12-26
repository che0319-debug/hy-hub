import PixelPortrait from './PixelPortrait'
import { personById } from './cast.mjs'
import { MINI_CHAT_CHIPS, confirmLabel, grokChatLink } from './miniChat.mjs'

export default function MiniChat({
  speaker = 'hy',
  speakers = [],
  bubbles = [],
  input,
  setInput,
  pendingChip,
  onPickSpeaker,
  onChip,
  onConfirmChip,
  onCancelChip,
  onAsk,
  status = '',
}) {
  const person = personById(speaker) || personById('hy')
  const link = grokChatLink(speaker)
  return (
    <section className="hc-card hc-minichat" aria-label="迷你對話流">
      <div className="hc-minichat-head">
        <h2 className="hc-title">隨手便條</h2>
        <div className="hc-minichat-speakers" role="tablist" aria-label="對話對象">
          {(speakers.length ? speakers : [{ id: 'hy', name: 'HY' }]).map(bot => (
            <button
              key={bot.id}
              type="button"
              className={'hc-minichat-bot' + (speaker === bot.id ? ' is-on' : '')}
              onClick={() => onPickSpeaker?.(bot.id)}
            >
              {bot.name}
            </button>
          ))}
        </div>
      </div>
      <div className="hc-minichat-stream">
        {bubbles.length === 0 && <p className="hy-note">還沒有新足跡。可以記一句感想，或問今天缺什麼。</p>}
        {bubbles.map(bubble => (
          <article key={bubble.id} className={'hc-bubble-row' + (bubble.botId === 'hy' || bubble.kind === 'answer' ? ' is-hy' : '')}>
            <PixelPortrait id={bubble.botId === 'user' ? 'hy' : (bubble.botId || 'hy')} name={bubble.name} size={28} showExpr={false} />
            <div>
              <b>{bubble.name}</b>
              <p>{bubble.text}</p>
            </div>
          </article>
        ))}
      </div>
      <form
        className="hc-input hc-minichat-input"
        onSubmit={e => {
          e.preventDefault()
          onAsk?.()
        }}
      >
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="記一句、許願，或問今天缺什麼"
          aria-label="迷你對話輸入"
        />
        <button type="submit" className="hc-btn">問一句</button>
      </form>
      <div className="hc-minichat-chips">
        {MINI_CHAT_CHIPS.map(chip => (
          <button
            key={chip.id}
            type="button"
            className={'hc-btn' + (pendingChip === chip.id ? ' is-primary' : '')}
            onClick={() => onChip?.(chip.id)}
          >
            {chip.label}
          </button>
        ))}
      </div>
      {pendingChip && (
        <div className="hc-minichat-confirm" role="group" aria-label="確認寫入">
          <p>{pendingChip === 'blank' ? '今晚保留空檔，並記一筆留白。' : `要把「${input.trim() || '這則內容'}」送出嗎？`}</p>
          <button type="button" className="hc-btn is-primary" onClick={() => onConfirmChip?.()}>{confirmLabel(pendingChip)}</button>
          <button type="button" className="hc-btn" onClick={() => onCancelChip?.()}>先不要</button>
        </div>
      )}
      {status && <p className="hy-note">{status}</p>}
      <a className="hc-minichat-link" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>
      <span className="hc-sr">{person?.name}</span>
    </section>
  )
}
