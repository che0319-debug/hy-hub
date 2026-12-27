import { diaryPreviewLines } from './diary.mjs'

export default function DiaryCard({ diary, onOpen }) {
  const lines = diaryPreviewLines(diary)
  return (
    <button type="button" className="hc-card hc-diarypreview" onClick={onOpen}>
      <div className="hy-card-head">
        <h2 className="hc-title">主角冒險日記</h2>
        <span className="hy-note">{diary?.has_entry ? '點開閱讀' : '晚上會寫好'}</span>
      </div>
      {lines.length ? (
        <ol className="hc-diarylines">{lines.map(line => <li key={line}>{line}</li>)}</ol>
      ) : (
        <p className="hy-note">今天的日記還沒寫好。先記一句感想，晚上就會出現在這裡。</p>
      )}
    </button>
  )
}
