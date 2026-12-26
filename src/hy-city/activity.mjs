// 把島上活動流轉成 HY City 的 ! 通知與 Live City Feed。失敗時用示範資料並標示。
import { activityIdOf, bubbleText, normalizeActivity } from '../life-island/islandActivity.mjs'
import { cityBots, personById } from './cast.mjs'

export const DEMO_FEED_NOTE = '示範動態（讀不到島上活動）'

export function demoActivity() {
  return {
    demo: true,
    note: DEMO_FEED_NOTE,
    bots: {
      vita: { id: 'vita', name: 'Vita', recency: 'active', text: 'Vita 提醒今天記得吃青菜', source: 'feed' },
      wade: { id: 'wade', name: 'Wade', recency: 'recent', text: 'Wade 留了一堂輕量伸展', source: 'feed' },
      ale: { id: 'ale', name: '阿樂', recency: 'active', text: '阿樂說街區午後適合散步', source: 'feed' },
      xiaoyin: { id: 'family', name: '小因', recency: 'active', text: '小因更新了家庭備忘', source: 'memory' },
      p950157: { id: '950157', name: '950157', recency: 'recent', text: '950157 整理了今日站會', source: 'office' },
      buffett: { id: 'buffett', name: 'Buffett', recency: 'idle', text: '目前沒有新動態', source: null },
      sam: { id: 'sam', name: 'Sam', recency: 'recent', text: 'Sam 看過副業進度', source: 'office' },
    },
    feed: [
      { id: 'demo-1', name: 'Vita', text: '今天記得吃青菜，不用勉強吃很多。' },
      { id: 'demo-2', name: '阿樂', text: '街區午後適合散步，雨停了再出門也好。' },
      { id: 'demo-3', name: '950157', text: '站會重點已整理，有空再看。' },
    ],
  }
}

export function cityActivityFromPayload(payload) {
  const norm = normalizeActivity(payload)
  if (!norm) return demoActivity()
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
  return { demo: false, note: '', bots, feed: feed.slice(0, 8), updated_at: norm.updated_at }
}

export function botHasPing(activity, botId) {
  const act = activity?.bots?.[botId]
  if (!act) return false
  return act.recency === 'active' || act.recency === 'recent'
}

export function landmarkHasPing(activity, landmarkId) {
  return cityBots().some(b => b.home === landmarkId && botHasPing(activity, b.id))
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
    vita: '今天吃得溫柔一點就好。要不要把輕食排進稍後的空檔？',
    wade: '有空的話伸展十分鐘也好。不想動也完全沒關係。',
    ale: '街區風還可以。要不要把散步放進下一個空檔？',
    xiaoyin: '家裡的事我幫你看著。回家休息也是行程。',
    p950157: '站會之後如果有兩小時空白，可以拿來消化重點。',
    buffett: '我只整理原因，不下單。有空再看一眼就好。',
    sam: '副業不用一次做完。有空檔再排一小段。',
  }
  return {
    name: person?.name || botId,
    line: live || lines[botId] || `${person?.name || '我'} 在這裡。有想排的事可以先放進草稿。`,
    suggest: suggestFor(botId),
  }
}

function suggestFor(botId) {
  if (botId === 'vita') return { title: '去吃一份輕食', landmark: 'bistro', minutes: 60, category: 'food' }
  if (botId === 'wade') return { title: '伸展或散步 30 分', landmark: 'gym', minutes: 30, category: 'move' }
  if (botId === 'ale') return { title: '去喝手沖咖啡', landmark: 'cafe', minutes: 45, category: 'rest' }
  if (botId === 'xiaoyin') return { title: '在家放空 1 小時', landmark: 'home', minutes: 60, category: 'rest' }
  if (botId === 'p950157') return { title: '整理站會重點', landmark: 'lab', minutes: 60, category: 'work' }
  if (botId === 'buffett' || botId === 'sam') return { title: '看一眼財務筆記', landmark: 'plaza', minutes: 45, category: 'life' }
  return { title: '留一段空白', landmark: 'cafe', minutes: 60, category: 'rest' }
}
