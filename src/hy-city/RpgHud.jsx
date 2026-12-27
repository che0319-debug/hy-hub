export default function RpgHud({ rpg }) {
  const cap = rpg?.xp?.capability || { value: 0, progress_pct: 0, rank_label: '見習冒險者' }
  const exp = rpg?.xp?.experience || { value: 0, progress_pct: 0, rank_label: '見習冒險者' }
  return (
    <div className="hc-rpghud" aria-label="能力與體驗經驗">
      <div className="hc-rpgbar" data-k="capability">
        <span>能力</span>
        <i><b style={{ width: `${cap.progress_pct || 0}%` }} /></i>
        <em>{cap.value || 0}</em>
      </div>
      <div className="hc-rpgbar" data-k="experience">
        <span>體驗</span>
        <i><b style={{ width: `${exp.progress_pct || 0}%` }} /></i>
        <em>{exp.value || 0}</em>
      </div>
    </div>
  )
}
