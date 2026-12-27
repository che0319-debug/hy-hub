import { useEffect, useRef, useState } from 'react'
import { canRecordAudio, pickRecorderMime } from './lifeMedia.mjs'

export default function LifeLogDrawer({
  open, onOpen, onClose, text, setText, photoPreview, onPickPhoto, onClearPhoto,
  recording, onToggleRecord, voiceHint, status, busy, onSubmitNote, onSubmitWish,
}) {
  const fileRef = useRef(null)
  const [localHint, setLocalHint] = useState('')

  useEffect(() => {
    if (!open) setLocalHint('')
  }, [open])

  return (
    <>
      <button
        type="button"
        className="hc-fabnote"
        aria-label="隨手記"
        onClick={onOpen}
      >
        ＋
      </button>
      {open && (
        <div className="hc-drawermask" role="dialog" aria-label="隨手記" onClick={onClose}>
          <div className="hc-lifedrawer" onClick={e => e.stopPropagation()}>
            <div className="hc-drawerhead">
              <h2>隨手記</h2>
              <button type="button" className="hc-btn" onClick={onClose}>收起</button>
            </div>
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="寫一句今天的事"
              aria-label="隨手記內容"
              rows={3}
            />
            {photoPreview && (
              <div className="hc-photoprev">
                <img src={photoPreview} alt="預覽照片" />
                <button type="button" className="hc-btn" onClick={onClearPhoto}>拿掉照片</button>
              </div>
            )}
            <div className="hc-draweracts">
              <button type="button" className="hc-btn" onClick={() => fileRef.current?.click()}>拍照或選圖</button>
              <button
                type="button"
                className={'hc-btn' + (recording ? ' is-primary' : '')}
                onClick={() => {
                  if (!canRecordAudio()) {
                    setLocalHint('這個瀏覽器不能錄音，直接打字就好。')
                    return
                  }
                  onToggleRecord?.()
                }}
              >
                {recording ? '停止錄音' : '語音轉文字'}
              </button>
              <button type="button" className="hc-btn is-primary" disabled={busy} onClick={onSubmitNote}>
                {busy ? '寫入中…' : '記下這句'}
              </button>
              <button type="button" className="hc-btn" disabled={busy} onClick={onSubmitWish}>加許願</button>
            </div>
            <input
              ref={fileRef}
              className="hc-sr"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={e => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) onPickPhoto?.(file)
              }}
            />
            {(voiceHint || localHint || status) && (
              <p className="hy-note" role="status">{voiceHint || localHint || status}</p>
            )}
            {!canRecordAudio() && !voiceHint && (
              <p className="hy-note">這個瀏覽器不能錄音，直接打字就好。</p>
            )}
            {canRecordAudio() && !pickRecorderMime() && (
              <p className="hy-note">錄音格式可能不相容，失敗時請改打字。</p>
            )}
          </div>
        </div>
      )}
    </>
  )
}
