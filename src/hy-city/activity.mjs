// 把島上活動流轉成 HY City 的 ! 通知。失敗時不塞示範動態。
import { activityIdOf, bubbleText, normalizeActivity } from '../life-island/islandActivity.mjs'
import { MAP_RESIDENTS, cityBots, personById } from './cast.mjs'
import { landmarkById } from './landmarks.mjs'

export function emptyActivity({ offline = false } = {}) {
  return { demo: false, offline, note: offline ? '未連線' : '', bots: {}, feed: [] }
}

export function cityActivityFromPayload(payload) {
  const norm = normalizeActivity(payload)
  if (!norm) return emptyActivity({ offline: true })
  const bots = {}
  for (const person of cityBots()) {
    const act = norm.bots[activityIdOf(person.id)]
    if (act) bots[person.id] = act
  }
  const feed = (norm.recent_feed || []).slice(0, 8).map((row, i) => ({
    id: row.id || `feed-${i}`,
    name: row.name || row.bot || 'Bot',
    text: row.text || row.title || '',
  })).filter(r => r.text)
  if (!feed.length) {
    for (const person of cityBots()) {
      const text = bubbleText(bots[person.id])
      if (text) feed.push({ id: person.id, name: person.name, text })
    }
  }
  return { demo: false, offline: false, note: '', bots, feed: feed.slice(0, 8), updated_at: norm.updated_at }
}

export function botHasPing(activity, botId) {
  const act = activity?.bots?.[botId]
  if (!act) return false
  return act.recency === 'active' || act.recency === 'recent'
}

export function landmarkHasPing(activity, landmarkId) {
  return cityBots().some(b => b.home === landmarkId && botHasPing(activity, b.id))
}

export function pickMapPings(activity, todayEvents = [], limit = 2) {
  const scores = new Map()
  for (const bot of cityBots()) {
    if (!botHasPing(activity, bot.id)) continue
    const recency = activity?.bots?.[bot.id]?.recency
    const add = recency === 'active' ? 3 : 1
    scores.set(bot.home, (scores.get(bot.home) || 0) + add)
  }
  for (const ev of todayEvents || []) {
    if (!ev?.landmark) continue
    scores.set(ev.landmark, (scores.get(ev.landmark) || 0) + 2)
  }
  return [...scores.entries()]
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.max(0, Math.min(2, limit)))
    .map(([id]) => id)
}

export function nearbyBots(activity, landmarkId) {
  return cityBots()
    .filter(b => b.home === landmarkId)
    .map(b => ({ ...b, ping: botHasPing(activity, b.id), blurb: bubbleText(activity?.bots?.[b.id]) || b.role }))
}

export function botTalk(botId, activity) {
  const person = personById(botId)
  const act = activity?.bots?.[botId]
  const live = bubbleText(act)
  const lines = {
    vita: '今天吃得溫柔一點就好。要不要把營養小點排進稍後的空檔？',
    wade: '有空的話伸展十分鐘也好。不想動也完全沒關係。',
    ale: '湖畔風還可以。要不要把散步放進下一個空檔？',
    emma: '十分鐘英文就很好。要不要先放進草稿？',
    jianxin: '今天修練一小段就夠。不想練也可以先跳過。',
    xiaoyin: '家裡的事我幫你看著。回家休息也是行程。',
    p950157: '站會之後如果有兩小時空白，可以拿來消化重點。',
    buffett: '我只整理原因，不下單。有空再看一眼就好。',
    sam: '事業不用一次做完。有空檔再排一小段。',
    nana: '樂川的事先記下來。有空再排一小段就好。',
    hy: '我在市政廳。想排的事可以先放進草稿。',
  }
  return {
    name: person?.name || botId,
    line: live || lines[botId] || `${person?.name || '我'} 在這裡。有想排的事可以先放進草稿。`,
    suggest: suggestFor(botId),
  }
}

function suggestFor(botId) {
  if (botId === 'vita') return { title: '補一份剛好的營養', landmark: 'care', minutes: 45, category: 'food' }
  if (botId === 'wade') return { title: '伸展或重訓 30 分', landmark: 'gym', minutes: 30, category: 'move' }
  if (botId === 'ale') return { title: '湖畔散步', landmark: 'park', minutes: 45, category: 'rest' }
  if (botId === 'emma') return { title: '練英文 20 分', landmark: 'cafe', minutes: 20, category: 'life' }
  if (botId === 'jianxin') return { title: '修練一小段', landmark: 'dojo', minutes: 30, category: 'life' }
  if (botId === 'xiaoyin') return { title: '在家放空 1 小時', landmark: 'home', minutes: 60, category: 'rest' }
  if (botId === 'p950157') return { title: '整理站會重點', landmark: 'lab', minutes: 60, category: 'work' }
  if (botId === 'buffett') return { title: '看一眼市場筆記', landmark: 'finance', minutes: 45, category: 'life' }
  if (botId === 'sam' || botId === 'nana') return { title: '看一眼事業進度', landmark: 'biz', minutes: 45, category: 'life' }
  return { title: '留一段空白', landmark: 'hall', minutes: 60, category: 'rest' }
}

export function pingBotForLandmark(landmarkId) {
  return landmarkById(landmarkId).bot
}

export function pickVisibleMapBots({
  events = [],
  activity = null,
  pingIds = [],
  limit = 3,
  showAll = false,
} = {}) {
  if (showAll) return [...MAP_RESIDENTS]
  const scores = new Map()
  const bump = (id, n) => {
    if (!id || id === 'hy' || !MAP_RESIDENTS.includes(id)) return
    scores.set(id, (scores.get(id) || 0) + n)
  }
  for (const ev of Array.isArray(events) ? events : []) {
    if (!ev || ev.allDay) continue
    bump(ev.bot, 3)
    const homeBot = landmarkById(ev.landmark).bot
    bump(homeBot, 2)
  }
  for (const bot of cityBots()) {
    if (botHasPing(activity, bot.id)) bump(bot.id, 4)
  }
  for (const lm of pingIds || []) bump(landmarkById(lm).bot, 2)
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.max(0, Math.min(3, limit)))
    .map(([id]) => id)
}
