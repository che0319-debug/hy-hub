// 手機版底部導覽（<768px）：Life 島｜HY City｜Bot Office（含待你處理數字）｜更多。桌面版不顯示，沿用左側欄。Inbox 已併進 Bot Office。
import { NavLink, useLocation } from 'react-router-dom'
import { Map, ClipboardList, Menu, Building2 } from 'lucide-react'
import { useInbox } from '../inbox/InboxContext'
import './bottom-nav.css'

const MORE_PATHS = ['/more', '/home', '/ai-army', '/ai-work', '/goals', '/strategy', '/line', '/agent', '/settings', '/obsidian']

export default function BottomNav() {
  const { pathname } = useLocation()
  const { counts, loaded } = useInbox()
  const pending = loaded ? counts.total : null
  const moreActive = MORE_PATHS.some(p => pathname.startsWith(p))
  const items = [
    { to: '/life-island', label: 'Life 島', Icon: Map },
    { to: '/hy-city', label: 'HY City', Icon: Building2 },
    { to: '/bot-office', label: 'Bot Office', Icon: ClipboardList, badge: pending },
  ]
  return (
    <nav className="bn" aria-label="主要導覽">
      {items.map(({ to, label, Icon, badge }) => (
        <NavLink key={to} to={to} className={({ isActive }) => 'bn-item' + (isActive ? ' is-active' : '')}>
          <span className="bn-icon"><Icon size={22} aria-hidden="true" />{badge > 0 && <b className="bn-badge" aria-label={`${badge} 件`}>{badge > 9 ? '9+' : badge}</b>}</span>
          <span>{label}</span>
        </NavLink>
      ))}
      <NavLink to="/more" className={'bn-item' + (moreActive ? ' is-active' : '')}>
        <span className="bn-icon"><Menu size={22} aria-hidden="true" /></span><span>更多</span>
      </NavLink>
    </nav>
  )
}
