// HY City v5: confirmed memories are distinct from calendar plans.
import { hmToMin, minToHm, taipeiYmd } from './time.mjs'
import { isEmptySlotEvent, highlightEvents } from './filters.mjs'
import { landmarkById } from './landmarks.mjs'

export const GEO_CITIES = [
  ['新竹','台灣',24.80,120.97], ['台北','台灣',25.04,121.56], ['新北','台灣',25.01,121.46],
  ['桃園','台灣',24.99,121.30], ['基隆','台灣',25.13,121.74], ['苗栗','台灣',24.56,120.82],
  ['台中','台灣',24.15,120.67], ['彰化','台灣',24.08,120.54], ['南投','台灣',23.91,120.68],
  ['雲林','台灣',23.71,120.54], ['嘉義','台灣',23.48,120.45], ['台南','台灣',22.99,120.20],
  ['高雄','台灣',22.63,120.30], ['屏東','台灣',22.67,120.49], ['宜蘭','台灣',24.76,121.75],
  ['花蓮','台灣',23.99,121.61], ['台東','台灣',22.75,121.15], ['澎湖','台灣',23.57,119.58],
  ['金門','台灣',24.44,118.32], ['馬祖','台灣',26.16,119.95],
  ['東京','日本',35.68,139.69], ['大阪','日本',34.69,135.50], ['京都','日本',35.01,135.77],
  ['首爾','韓國',37.57,126.98], ['香港','香港',22.32,114.17], ['新加坡','新加坡',1.35,103.82],
  ['曼谷','泰國',13.75,100.50], ['巴黎','法國',48.86,2.35], ['倫敦','英國',51.51,-0.13],
  ['紐約','美國',40.71,-74.01], ['洛杉磯','美國',34.05,-118.24], ['雪梨','澳洲',-33.87,151.21],
].map(([city,country,lat,lng]) => ({city,country,lat,lng}))

export function geoForCity(city) {
  const compact = String(city || '').replaceAll('臺','台').trim()
  return GEO_CITIES.find(p => compact === p.city || compact === p.city+'市' || compact === p.city+'縣') || null
}
const TAG = /^〔地點：([^〕]+)〕\s*/
export function geoOfRecord(record) {
  const explicit = record?.geo
  if (explicit && Number.isFinite(explicit.lat) && Number.isFinite(explicit.lng) &&
      Math.abs(explicit.lat) <= 90 && Math.abs(explicit.lng) <= 180 && explicit.city && explicit.country) return explicit
  const label = String(record?.note || '').match(TAG)?.[1]
  if (label) {
    const custom = label.match(/^([^/]+)\/([^@]+)@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/)
    if (custom) {
      const [,country,city,lat,lng] = custom
      if (Math.abs(+lat)<=90 && Math.abs(+lng)<=180) return {country,city,lat:+lat,lng:+lng}
    }
    return geoForCity(label)
  }
  // Legacy location is usually a virtual building; only an explicit city is accepted.
  const direct = geoForCity(record?.location)
  if (direct) return direct
  const text = String(record?.note || '') + ' ' + String(record?.title || '')
  // Only explicit actual-visit phrasing from stored experiences, not inferred from plans.
  if (/明天|下週|下周|下個月|預計|打算|計畫|計劃|想去|將前往/.test(text)) return null
  const hit = text.replaceAll('臺','台').match(/(?:到訪|去過|去了|抵達|到達|造訪|身在|位於|在)(新竹|台北|新北|桃園|基隆|苗栗|台中|彰化|南投|雲林|嘉義|台南|高雄|屏東|宜蘭|花蓮|台東|澎湖|金門|馬祖|東京|大阪|京都|首爾|香港|新加坡|曼谷|巴黎|倫敦|紐約|洛杉磯|雪梨)(?:市|縣)?/)
  return hit ? geoForCity(hit[1]) : null
}
export function noteWithoutGeo(note) { return String(note || '').replace(TAG,'') }
export function encodeLocatedNote(text, geo) {
  const known = geoForCity(geo?.city)
  const label = geo ? (known && known.country === geo.country && known.lat === geo.lat && known.lng === geo.lng
    ? known.city : `${geo.country}/${geo.city}@${geo.lat},${geo.lng}`) : ''
  return (label ? `〔地點：${label}〕` : '') + String(text || '').trim()
}
export function collectPlaces(logs) {
  const found = new Map()
  for (const log of logs || []) {
    const point = geoOfRecord(log)
    if (!point) continue
    const key = point.country+'/'+point.city
    const existing = found.get(key)
    if (existing) existing.items.push(log)
    else found.set(key, {...point,key,items:[log]})
  }
  return [...found.values()]
}
// Fit bounds to real geocoded records; use an unvisited map only as an empty state.
export function mapBounds(points, aspect=1.65) {
  if (!points.length) return {west:-180,east:180,south:-67,north:83,center:0}
  const lngs=points.map(p=>p.lng), lats=points.map(p=>p.lat)
  let west=Math.min(...lngs),east=Math.max(...lngs),south=Math.min(...lats),north=Math.max(...lats)
  if (east-west > 170) return {west:-180,east:180,south:-80,north:85,center:0}
  const center=(west+east)/2, cy=(south+north)/2
  let w=Math.max(0.25,(east-west)*1.45), h=Math.max(0.18,(north-south)*1.45)
  w=Math.max(w,h*aspect); h=Math.max(h,w/aspect)
  return {west:center-w/2,east:center+w/2,south:Math.max(-90,cy-h/2),north:Math.min(90,cy+h/2),center}
}
export function completedDate(wish) {
  const value = wish?.completed_at
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const stamp=Date.parse(value)
  return Number.isFinite(stamp) ? taipeiYmd(stamp) : ''
}
export function memoryRows(logs, wishes, start, end) {
  const within = d => d >= start && d <= end
  const rows=(logs||[]).filter(l=>within(l.date))
  const tasks=(wishes||[]).filter(w=>(w.completed || w.status==='done') && within(completedDate(w)))
    .map(w=>({id:'task:'+w.id,date:completedDate(w),title:w.title,note:w.note,landmark:w.landmark,source_type:'quest'}))
  return [...rows,...tasks].sort((a,b)=>b.date.localeCompare(a.date)||String(b.time||'').localeCompare(String(a.time||'')))
}
export const EXPERIENCE_TYPES = [
  ['food','美食','🍜'],['travel','探索','🧭'],['culture','藝文','🎨'],['movement','運動','🏃'],
  ['learning','學習','📚'],['family','生活','🏡'],['other','其他','✨']
]
export function experienceType(row) {
  const title = (row?.title||'')+' '+noteWithoutGeo(row?.note)
  if (/咖啡|美食|餐|料理|拉麵|火鍋|甜點|吃|飲食|茶|coffee|ramen/i.test(title)) return 'food'
  if (/展覽|電影|音樂|博物館|藝術|表演|畫展|gallery|museum/i.test(title)) return 'culture'
  if (/健身|運動|重訓|跑步|瑜伽|游泳|伸展/.test(title) || row?.landmark==='gym') return 'movement'
  if (/讀書|閱讀|學習|英文|課程|研究/.test(title)) return 'learning'
  if (/旅行|散步|公園|出遊|登山|景點|探索/.test(title)) return 'travel'
  if (row?.domain==='family'||/家人|家庭|回家/.test(title)) return 'family'
  return geoOfRecord(row) ? 'travel':'other'
}
export function eventSpan(ev) {
  if (!ev || isEmptySlotEvent(ev) || ev.transparency==='transparent'||ev.transparency===true) return null
  if (ev.allDay || ev.all_day) return [0,1440]
  const a=hmToMin(ev.start)
  if (a==null) return null
  const b=hmToMin(ev.end)
  return [a,b!=null&&b>a?b:a+(Number(ev.durationMin)||30)]
}
export function freeWindows(events,date,{from=480,to=1380,min=30}={}) {
  const spans=(events||[]).map(eventSpan).filter(Boolean).map(([a,b])=>[Math.max(a,from),Math.min(b,to)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0])
  let cursor=from; const windows=[]
  const push=(a,b)=>{if(b-a>=min) windows.push({id:`free-${date}-${a}`,date,start:minToHm(a),end:minToHm(b),minutes:b-a})}
  for(const [a,b] of spans){if(a>cursor)push(cursor,a);cursor=Math.max(cursor,b)}
  if(cursor<to)push(cursor,to)
  return windows
}
export function completeSchedule(payload) {
  const calendars=payload?.calendars
  if (!calendars) return false
  return ["personal","family","work","side"].every(key => calendars[key]?.configured === true && !calendars[key].error)
}
export function canBook(events,draft,nowDate,nowTime) {
  const a=hmToMin(draft?.start_time), b=hmToMin(draft?.end_time)
  return a!=null&&b!=null&&a<b&&draft.date>=nowDate&&
    (draft.date!==nowDate||a>=(hmToMin(nowTime)??1440)) &&
    !(events||[]).some(ev=>{const span=eventSpan(ev);return span&&span[0]<b&&a<span[1]})
}
// 本日時間軸是固定尺度；不要套用行事曆 08:00–23:00 的範圍。
export const TODAY_RAIL_START = 7 * 60
export const TODAY_RAIL_END = 23 * 60
export const TODAY_RAIL_VIEW_MINUTES = 4 * 60
export const TODAY_RAIL_TICKS = Array.from({length:17},(_,i)=>minToHm(TODAY_RAIL_START+i*60))
export const TODAY_RAIL_INSET = 12
export function timelineRailWidth(viewportWidth) {
  return Math.max(1,viewportWidth)*(TODAY_RAIL_END-TODAY_RAIL_START)/TODAY_RAIL_VIEW_MINUTES
}
// 預設讓現在落在畫面前四分之一，保留未來約三小時；只在初次開啟定位。
export function timelineInitialScroll(minute,viewportWidth) {
  const w=Math.max(1,viewportWidth),railWidth=timelineRailWidth(w)
  const desired=TODAY_RAIL_INSET+timelinePercent(minute)/100*railWidth-w/4
  return Math.min(railWidth+TODAY_RAIL_INSET*2-w,Math.max(0,desired))
}
const clampRail = minute => Math.max(TODAY_RAIL_START,Math.min(TODAY_RAIL_END,minute))
export function timelinePercent(minute) {
  return (clampRail(minute)-TODAY_RAIL_START)/(TODAY_RAIL_END-TODAY_RAIL_START)*100
}
export function importantTodayEvents(events) {
  // 重訓可能包含「個人休閒」等固定例行字樣，不應因此被排除。
  const highlights = new Set(highlightEvents(events))
  return (events||[]).filter(e=>!isEmptySlotEvent(e)&&(highlights.has(e)||/重訓|重量訓練|力量訓練|健身|阻力訓練|\bgym\b|\bworkout\b/i.test(e.title||'')))
}
export function timelineNodes(events,date,hm,ready=true) {
  const now=hmToMin(hm)??720
  const timed=(events||[]).filter(e=>!(e.allDay||e.all_day)&&!isEmptySlotEvent(e)&&hmToMin(e.start)!=null)
  const current=timed.find(e=>eventSpan(e)?.[0]<=now&&eventSpan(e)?.[1]>now)
  const major=importantTodayEvents(timed).filter(e=>{
    const start=hmToMin(e.start),end=hmToMin(e.end)??(start+(Number(e.durationMin)||30))
    return start<=TODAY_RAIL_END && (start>=TODAY_RAIL_START || end>TODAY_RAIL_START)
  })
  const future=ready&&now<TODAY_RAIL_END?freeWindows(events,date,{from:Math.max(TODAY_RAIL_START,now),to:TODAY_RAIL_END,min:90})[0]:null
  const nodes=major.map(e=>({id:e.id,time:e.start,minute:clampRail(hmToMin(e.start)),label:e.title,kind:'event',event:e}))
  nodes.push({id:'now',time:hm,minute:clampRail(now),outside:now<TODAY_RAIL_START||now>TODAY_RAIL_END,label:current?landmarkById(current.landmark).name:'現在',kind:'now',event:current})
  // Free 代表整段空檔，標記放在空檔中點，不與當下時間重疊。
  if(future)nodes.push({id:future.id,time:future.start,minute:(hmToMin(future.start)+hmToMin(future.end))/2,label:'Free',kind:'free',gap:future})
  return nodes.sort((a,b)=>a.minute-b.minute)
}

// 精準定位圓點不變；碰到相鄰行程時只把文字分層，不能刪除任務。
export function layoutTimelineLabels(nodes,width,viewportWidth=width) {
  const w=Math.max(1,width)
  const laneEnds=[]
  const placed=nodes.map(node=>{
    const labelWidth=Math.min(w,node.kind==='free'?56:node.kind==='now'?72:viewportWidth<440?88:124)
    const x=timelinePercent(node.minute)/100*w
    const left=Math.max(0,Math.min(w-labelWidth,x-labelWidth/2))
    let lane=laneEnds.findIndex(end=>end+5<=left)
    if(lane<0)lane=laneEnds.length
    laneEnds[lane]=left+labelWidth
    return {...node,x:timelinePercent(node.minute),left,labelWidth,lane}
  })
  return {nodes:placed,lanes:Math.max(1,laneEnds.length)}
}

// 今日主線任務使用首頁四 Bot 看板的真實待辦，不把許願、行程或未到期任務混入。
export function todayQuestGroups(milestones,today) {
  const groups={overdue:[],today:[]}
  for(const item of milestones||[]){
    if(!item?.title||item.completed||['done','cancelled'].includes(String(item.execute_status||'').toLowerCase()))continue
    const m=String(item.due||'').trim().replaceAll('/','-').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
    if(!m)continue
    const due=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0')
    const parsed=new Date(due+'T00:00:00Z')
    if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==due)continue
    const kind=due<today?'overdue':due===today?'today':null
    if(kind)groups[kind].push({...item,due})
  }
  groups.overdue.sort((a,b)=>a.due.localeCompare(b.due))
  return groups
}
export function questCountLabel(count,status) {
  if(status==='ready')return String(count)
  if(status==='partial'&&count>0)return '≥'+count
  return '—'
}

// 本週沒有可定位紀錄時先呈現區域預覽。只有「累積世界」使用無資料全球底圖。
export const WEEK_REGION_PREVIEW=['新竹','桃園','台北'].map(geoForCity)
export function atlasViewportPoints(places,all=false,scope=[]){
  if(!all&&scope.length)return scope
  if(places.length)return places
  return all?[]:WEEK_REGION_PREVIEW
}
export function weekScopePoints(cities){
  return [...new Set((Array.isArray(cities)?cities:[]).map(c=>geoForCity(c)?.city).filter(Boolean))].slice(0,20).map(geoForCity)
}
export function weekScopeFromSearch(search,weekStart){
  const query=new URLSearchParams(search)
  if(query.get('scopeWeek')!==weekStart)return []
  return weekScopePoints((query.get('scope')||'').split(','))
}
export function placesInScope(places,scope){
  if(!scope.length)return places
  const keys=new Set(scope.map(p=>p.country+'/'+p.city))
  return places.filter(p=>keys.has(p.country+'/'+p.city))
}

// 每日小卡：實際紀錄優先；日曆只能當行程預覽，不能解鎖生活體驗。
export function weeklyDayHighlights(days,records,byDate,today){
  return days.map(date=>{
    const future=date>today
    const rows=future?[]:(records||[]).filter(r=>r.date===date&&r.title)
    const state=byDate?.[date]
    const schedule=state?.rows||[]
    const ready=state?.ready===true
    const notable=importantTodayEvents(schedule).filter(e=>!e.allDay&&!e.all_day)
    const primary=rows[0]||notable[0]||null
    const busy=ready&&!future?900-freeWindows(schedule,date,{from:480,to:1380,min:1}).reduce((sum,g)=>sum+g.minutes,0):null
    const scene=primary?.landmark||'home'
    const title=future?'尚未到來':primary?.title||(ready?'彈性留白':'尚無紀錄')
    return {date,future,rows,schedule,notable,primary,scene,title,
      photo:rows.find(r=>r.media_id||r.photo_url)||null,
      label:future?'':rows.length?rows.length+' 筆生活體驗':primary?'行程重點（未確認完成）':ready?'沒有重要行程':'等待同步',
      busy,free:busy==null?null:900-busy,ready}
  })
}
