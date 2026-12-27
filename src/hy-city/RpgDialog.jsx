import PixelPortrait from './PixelPortrait'

export default function RpgDialog({
  npc, reply, onQuickReply, onDeepChat, onOpenCard, onClose,
}) {
  if (!npc) return null
  return (
    <div className="hc-rpgdock" role="dialog" aria-label={`${npc.name}對話`}>
      <div className="hc-rpgdock-card">
        <div className="hc-rpgdock-head">
          <PixelPortrait id={npc.bot_id} name={npc.name} size={56} expression={npc.mood} />
          <div>
            <b>{npc.name}</b>
            <p>{reply || npc.dialogue}</p>
          </div>
          <button type="button" className="hc-btn" onClick={onClose}>收起</button>
        </div>
        <div className="hc-rpgdock-actions">
          {(npc.quick_replies || []).slice(0, 2).map(item => (
            <button key={item.id} type="button" className="hc-btn is-primary" onClick={() => onQuickReply?.(item)}>
              {item.label}
            </button>
          ))}
          {npc.feature_card && (
            <button type="button" className="hc-btn" onClick={onOpenCard}>看今日圖卡</button>
          )}
          <button type="button" className="hc-btn" onClick={onDeepChat}>去私訊深聊</button>
        </div>
        {npc.deep_chat_hint && <p className="hc-rpgdock-hint">{npc.deep_chat_hint}</p>}
      </div>
    </div>
  )
}
