import { NavLink, useLocation } from 'react-router-dom'
import {
  Home, Bot,
  MessageSquare, Settings, Flag, Compass, LayoutDashboard, Map, BookOpen
} from 'lucide-react'
import './shell.css'

// 分組標籤：今天／專案／人生／Bot／其他（小字標籤，不用「──」畫線）。「人生目標」與「戰略盤」用不同圖示。
const groups = [
  { label: '今天', items: [
    { to: '/life-island', label: 'HY Life 島', icon: Map },
    { to: '/hy-city',    label: 'HY City',  icon: Map },
    { to: '/home',       label: '首頁',     icon: Home },
  ] },
  { label: '專案', items: [
    { to: '/ai-army',    label: 'AI 軍團', icon: Bot },
    { to: '/bot-office', label: 'Bot Office', icon: LayoutDashboard },
    { to: '/obsidian', label: 'HY Obsidian', icon: BookOpen },
  ] },
  { label: '人生', items: [
    { to: '/goals',      label: '人生目標',  icon: Flag },
    { to: '/strategy',   label: '戰略盤',   icon: Compass },
  ] },
  // 小因只有一個正式入口：/line/family（舊的 /line/xiaoyin 會導向這裡）
  { label: 'Bot', items: [
    { to: '/line/hy',      label: 'HY',     icon: MessageSquare },
    { to: '/line/family',  label: '小因',   icon: MessageSquare },
    { to: '/line/950157',  label: '950157', icon: MessageSquare },
    { to: '/line/sam',     label: 'Sam',    icon: MessageSquare },
  ] },
  { label: '其他', items: [
    { to: '/settings', label: '設定', icon: Settings },
  ] },
]

function NavItem({ to, label, Icon, pathname }) {
  return (
    <NavLink to={to} className={({ isActive }) => 'hy-nav' + (isActive ? ' is-active' : '')}>
      <Icon size={18} aria-hidden="true" />
      {pathname === '/goals' && label === '950157' ? '本業' : label}
    </NavLink>
  )
}

export default function Sidebar({ collapsed = false }) {
  const { pathname } = useLocation()
  return (
    <aside className={'hy-side' + (collapsed ? ' is-collapsed' : '')} aria-label="主要導覽">
      <div className="hy-side-title">HY Life OS</div>
      {groups.map(g => (
        <div key={g.label}>
          <div className="hy-side-group">{g.label}</div>
          <nav aria-label={g.label}>
            {g.items.map(({ to, label, icon: Icon }) => <NavItem key={to} to={to} label={label} Icon={Icon} pathname={pathname} />)}
          </nav>
        </div>
      ))}
    </aside>
  )
}
