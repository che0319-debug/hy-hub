// 小人資料入口：「我的小幫手」分頁與 HY Life 島共用。
// 來源：Bot Office（專案、決策）、首頁待辦（由外層的 useWorldInfo 傳入）、memory-health、島上活動流。
// 畫面只讀這裡整理好的格式，不直接打 API。活動流失敗時退回原本的 Office／閒置邏輯。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchIslandActivity, fetchMemoryHealth } from '../api'
import { authHeaders } from '../auth'
import { loadBotOffice } from '../botOfficeData'
import { HELPERS, ROSTER, armyGroups, armyMemberView } from '../botRoster'
import { deriveAtlas, deriveOffice, deriveSummary, deriveTodos } from './worldData'
import { botActivity, mergeLiveWithActivity, normalizeActivity } from './islandActivity.mjs'
import { createLatestRead, readOfficeLatest } from '../lib/latestRead.js'

const EVERY = 60 * 1000

export function useBotRoster(info) {
  const [office, setOffice] = useState(null)      // mapOffice 的結果
  const [officeEmpty, setOfficeEmpty] = useState(false)   // Atlas 還沒產生第一份狀態：不是錯誤
  const [memory, setMemory] = useState(null)
  const [activity, setActivity] = useState(null)
  const [failed, setFailed] = useState({ office: false, memory: false, activity: false })
  const [done, setDone] = useState({ office: false, memory: false, activity: false })
  const reloadOfficeRef = useRef(() => Promise.resolve())

  useEffect(() => {
    let alive = true
    const mark = (k, bad) => { if (!alive) return; setFailed(f => (f[k] === bad ? f : { ...f, [k]: bad })); setDone(d => (d[k] ? d : { ...d, [k]: true })) }
    const reads = createLatestRead()
    // 輪詢自己吞掉拒絕，failed.office 的亮法不變。reloadOffice 失敗要 reject，選擇器才不會當成成功。
    // empty 已經寫進 state 就 resolve，不再往外丟。
    const loadOffice = () => readOfficeLatest(reads, {
      isActive: isCurrent => alive && isCurrent(),
      load: () => loadBotOffice({ headers: authHeaders() }),
      onApply(data) {
        // A stale fallback must not advance the last successful check.
        setOffice(previous => data.stale ? { ...data, lastCheckedAt: previous?.lastCheckedAt ?? null } : data)
        setOfficeEmpty(false)
        mark('office', false)
      },
      onEmpty() { setOffice(null); setOfficeEmpty(true); mark('office', false) },
      onFail() { mark('office', true) },
    })
    reloadOfficeRef.current = loadOffice
    const load = () => {
      loadOffice().catch(() => {})
      fetchMemoryHealth().then(d => { if (alive) { setMemory(d?.bots || null); mark('memory', false) } }).catch(() => mark('memory', true))
      fetchIslandActivity().then(d => {
        if (!alive) return
        const next = normalizeActivity(d)
        if (!next) { mark('activity', true); return }
        setActivity(next)
        mark('activity', false)
      }).catch(() => mark('activity', true))
    }
    load()
    const every = setInterval(load, EVERY)
    const onVis = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onVis); window.addEventListener('focus', onVis)
    return () => { alive = false; reads.bump(); reloadOfficeRef.current = () => Promise.resolve(); clearInterval(every); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis) }
  }, [])

  const reloadOffice = useCallback(() => reloadOfficeRef.current(), [])

  const off = useMemo(() => deriveOffice(office), [office])
  const todos = useMemo(() => deriveTodos(info?.list, info?.today), [info?.list, info?.today])
  const loaded = done.office && done.memory
  // 狀態列與 Atlas 頭上的紅標共用這一份 attention，讀取失敗不會再加一次。
  const atlas = useMemo(() => deriveAtlas({
    office, officeEmpty, failed, todoFailed: !!info?.todoFailed, unowned: off.unowned, loaded,
  }), [office, officeEmpty, failed, info?.todoFailed, off.unowned, loaded])

  // 以小人 id 為 key。沒有資料的欄位是 null，由畫面顯示「—」。
  const bots = useMemo(() => {
    const out = { atlas }
    // 四大核心的即時專案、待辦與記憶。組員的 Office 計數由下面的 armyMemberView 讀自己的 agent。
    for (const h of HELPERS) {
      const o = off.byAgent[h.agent]
      out[h.id] = {
        status: o?.status ?? 'wait',
        doing: o?.doing ?? null,
        office: o ? { asks: o.asks, ...o.counts } : null,
        todos: todos[h.agent] || null,
        memory: memory?.[h.agent] || null,
      }
    }
    // 軍團頁的組員（Atlas 走 deriveAtlas）。沒有 Office 資料時，載入完計數是 0。
    for (const member of armyGroups().flatMap(group => group.members)) {
      if (member.id === 'atlas') continue
      out[member.id] = armyMemberView(member, { byAgent: off.byAgent, todos, memory, loaded })
    }
    // 執行者沒有 Office 計數，先給等待，再由活動流覆寫燈號。
    for (const person of ROSTER) {
      if (out[person.id]) continue
      out[person.id] = { status: 'wait', doing: null, office: null, todos: null, memory: null }
    }
    if (activity) {
      for (const person of ROSTER) {
        const act = botActivity(activity, person.id)
        if (!act) continue
        const merged = mergeLiveWithActivity(out[person.id], act)
        // Atlas 的系統紅燈優先於活動燈號。
        if (person.id === 'atlas' && out.atlas?.status === 'bad') merged.status = 'bad'
        out[person.id] = merged
      }
    }
    return out
  }, [atlas, off, todos, memory, loaded, activity])

  // loaded：有清單（含空清單）。之後某次輪詢失敗不會清掉上一份，所以仍是 loaded。
  // failed：一次都沒拿到。pending：還沒回應。島上用這個分辨「專案確定不在」與「抓取失敗」。
  const officeStatus = (office || officeEmpty) ? 'loaded' : (done.office && failed.office) ? 'failed' : 'pending'
  const officeFailed = failed.office || !!office?.stale
  return { bots, loaded, office, officeEmpty, officeStatus, officeFailed, unowned: off.unowned, reloadOffice,
    activity, activityFailed: failed.activity && !activity, activityLoaded: done.activity,
    ...deriveSummary({ pending: officeFailed ? null : off.pending, loaded, attention: atlas.attention }) }
}
