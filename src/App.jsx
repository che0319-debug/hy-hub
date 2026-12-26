import { useState, useEffect, createContext, useContext } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import BottomNav from './layout/BottomNav'
import { InboxProvider } from './inbox/InboxContext'
import Sidebar from './layout/Sidebar'
import { fetchDispatchSessions } from './api'
import useMobileViewport from './hy-city/useMobileViewport'
import { hideGlobalBottomNav } from './hy-city/mobileHome.mjs'

export const SessionContext = createContext(null)

export function useSessionContext() {
  return useContext(SessionContext)
}

export default function App() {
  const [sessions, setSessions] = useState([])
  // 桌面版左側欄可收起／展開，記住上次的選擇
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('hy_sidebar_collapsed') === '1' } catch { return false } })
  function toggleSide() {
    setCollapsed(v => { const n = !v; try { localStorage.setItem('hy_sidebar_collapsed', n ? '1' : '0') } catch { /* 無痕模式等，忽略 */ } return n })
  }
  const location = useLocation()
  const mobile = useMobileViewport()
  const cityMobile = hideGlobalBottomNav({ width: mobile ? 390 : 1280, pathname: location.pathname })
  const pilotRoute = location.pathname.startsWith('/ai-work') || location.pathname.startsWith('/bot-office')
  const worldRoute = location.pathname.startsWith('/life-island') || location.pathname.startsWith('/hy-city')   // 桌面版一律不顯示頂欄（站名與手機版入口在側欄）；世界頁內容再貼齊最上緣

  useEffect(() => {
    if (location.pathname === '/goals') return
    let active = true
    fetchDispatchSessions()
      .then(data => { if (active) setSessions(data) })
      .catch(err => console.warn('[App] fetchDispatchSessions failed:', err))
    return () => { active = false }
  }, [location.pathname === '/goals'])

  function addSession(session) {
    setSessions(prev => [...prev, session])
    console.log('[App] session added:', session)
  }

  function removeSession(milestoneId) {
    setSessions(prev => prev.filter(s => s.milestoneId !== milestoneId))
    console.log('[App] session removed for milestone:', milestoneId)
  }

  async function refreshSessions() {
    try {
      const data = await fetchDispatchSessions()
      setSessions(data)
    } catch (err) {
      console.warn('[App] refreshSessions failed:', err)
    }
  }

  return (
    <SessionContext.Provider value={{ sessions, addSession, removeSession, refreshSessions }}>
      <InboxProvider>
      <div className={"app-shell min-h-screen" + (location.pathname === '/goals' ? ' is-goals' : '') + (cityMobile ? ' is-city-mobile' : '')}>
        <Sidebar collapsed={collapsed} />
        {!cityMobile && <BottomNav />}
        <button
          type="button"
          onClick={toggleSide}
          className="hy-side-toggle"
          style={{ left: collapsed ? 0 : 'var(--hy-side-w)' }}
          aria-label={collapsed ? '展開左側欄' : '收起左側欄'}
          aria-expanded={!collapsed}
          title={collapsed ? '展開左側欄' : '收起左側欄'}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
        <main className={'app-main' + (worldRoute ? ' is-world' : '') + ' ' + (pilotRoute ? `pilot-main ${collapsed ? 'is-collapsed' : ''} p-4 pb-24 md:p-8 min-h-screen transition-[margin] duration-200` : `${collapsed ? 'is-collapsed' : ''} ${worldRoute ? 'pt-0 md:pt-0 p-0 md:p-6' : 'pt-4 md:pt-6 p-4 md:p-6'} pb-24 md:pb-6 min-h-screen transition-[margin] duration-200`)}>
          <Outlet />
        </main>
      </div>
      </InboxProvider>
    </SessionContext.Provider>
  )
}


