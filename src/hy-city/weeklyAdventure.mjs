// Weekly recap: only real memories unlock experiences. Artwork is illustrative,
// never evidence of a visit; calendar plans are kept as plans.
import { experienceType, freeWindows } from './gameRules.mjs'
import { addDays, hmToMin } from './time.mjs'

export const WEEK_ART = {work:0,coffee:1,food:2,travel:3,movement:4,culture:5,learning:6,home:7}
export function sceneArt(row) {
  const title = String(row?.title || '')
  if (/咖啡|手沖|coffee/i.test(title)) return WEEK_ART.coffee
  if (/會議|工作|工研院|技術|研究|簡報|提案|專案|執行|追蹤|開發/.test(title) || ['lab','biz','finance'].includes(row?.landmark)) return WEEK_ART.work
  const type=experienceType(row)
  if(type==='food')return WEEK_ART.food
  if(type==='travel')return WEEK_ART.travel
  if(type==='movement')return WEEK_ART.movement
  if(type==='culture')return WEEK_ART.culture
  if(type==='learning')return WEEK_ART.learning
  if(row?.landmark==='park')return WEEK_ART.travel
  if(row?.landmark==='cafe')return WEEK_ART.coffee
  return WEEK_ART.home
}
export const WEEK_COLLECTION = [
  ['food','美食',WEEK_ART.food],['travel','探索',WEEK_ART.travel],['movement','運動',WEEK_ART.movement],
  ['culture','藝文',WEEK_ART.culture],['learning','學習',WEEK_ART.learning],['family','生活',WEEK_ART.home]
]
export function weeklyCollection(memories) {
  return WEEK_COLLECTION.map(([id,name,art])=>({id,name,art,items:memories.filter(row=>{
    const type=experienceType(row)
    return id==='family'?type==='family'||type==='other':type===id
  })}))
}
// Coordinates in the authored illustration (not street coordinates).
const NORTH_ANCHORS={新竹:[.22,.70],桃園:[.44,.46],台北:[.82,.24]}
export function northIllustration(points) {
  if(!points.length||points.some(p=>p.country!=='台灣'||!Object.hasOwn(NORTH_ANCHORS,p.city)))return null
  const anchors=points.map(p=>({city:p.city,x:NORTH_ANCHORS[p.city][0],y:NORTH_ANCHORS[p.city][1]}))
  const xs=anchors.map(p=>p.x),ys=anchors.map(p=>p.y)
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
  // Normalized crop of fixed 16:9 illustration (same aspect as source).
  const size=Math.min(1,Math.max(.44,maxX-minX+.30,maxY-minY+.32))
  const clamp=(v)=>Math.max(0,Math.min(1-size,v))
  const left=clamp((minX+maxX-size)/2),top=clamp((minY+maxY-size)/2)
  return {left,top,size,anchors:anchors.map(p=>({...p,x:(p.x-left)/size,y:(p.y-top)/size}))}
}

const SUGGESTIONS=[
  {id:'weekly-walk',title:'戶外散步',minutes:30,landmark:'park',type:'travel',reason:'探索附近的街景'},
  {id:'weekly-cafe',title:'巷弄咖啡',minutes:45,landmark:'cafe',type:'food',reason:'體驗新的咖啡店'},
  {id:'weekly-culture',title:'藝文探索',minutes:90,landmark:'park',type:'culture',reason:'安排一段藝文時光'},
  {id:'weekly-read',title:'閱讀一小段',minutes:30,landmark:'dojo',type:'learning',reason:'留一段閱讀時間'},
  {id:'weekly-move',title:'輕鬆伸展',minutes:20,landmark:'gym',type:'movement',reason:'安排一段活動時間'}
]
export function weeklyRecommendations({recs=[],memories=[],wishes=[],byDate={},start,today,hm,logsReady=false,limit=3}){
  if(!start||start>today||addDays(start,6)<today)return []
  const counts=Object.fromEntries(weeklyCollection(memories).map(g=>[g.id,g.items.length]))
  const already=new Set(wishes.filter(w=>!w.completed&&w.status!=='done').map(w=>String(w.title).trim()))
  const free=[]
  for(let date=today;date<=addDays(start,6);date=addDays(date,1)){
    if(!byDate[date]?.ready)continue
    free.push(...freeWindows(byDate[date].rows,date,{from:date===today?Math.max(480,hmToMin(hm)??1380):480,min:15}))
  }
  const maxFree=Math.max(0,...free.map(g=>g.minutes))
  const seen=new Set()
  const live=recs.filter(r=>r.title&&(!r.date||(r.date>=start&&r.date<=addDays(start,6)))&&!already.has(r.title.trim()))
    .map(r=>({...r,type:experienceType(r),source:'bot'}))
  // Bot suggestions have priority. Fallbacks are only local suggestions, not AI
  // claims or booked times, and require both completed-memory and calendar data.
  const fallback=logsReady&&maxFree?SUGGESTIONS.filter(r=>r.minutes<=maxFree&&!already.has(r.title)).map(r=>({...r,source:'rule'})):[]
  return [...live,...fallback].sort((a,b)=>Number(b.source==='bot')-Number(a.source==='bot')||
    Number(b.minutes<=maxFree)-Number(a.minutes<=maxFree)||(counts[a.type]??0)-(counts[b.type]??0))
    .filter(r=>{if(seen.has(r.title))return false;seen.add(r.title);return true}).slice(0,limit)
}
export const MY_MAPS_HOME='https://www.google.com/maps/d/u/0/'
export function validMyMapsUrl(value){
  try{
    const u=new URL(String(value).trim())
    return u.protocol==='https:'&&['www.google.com','maps.google.com','google.com'].includes(u.hostname)&&!u.username&&!u.password&&/^\/maps\/d\/(?:u\/\d+\/)?(?:edit|view|viewer|embed)(?:\/|$)/.test(u.pathname)&&!!u.searchParams.get('mid')?u.toString():''
  }catch{return ''}
}
const xml=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]))
export function placesKml(places){
  return '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>HY City 累積世界足跡</name>'+
    places.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)).map(p=>'<Placemark><name>'+xml(p.city+'・'+p.country)+'</name><description>'+xml(p.items.length+' 筆已記錄體驗（城市級座標）')+'</description><Point><coordinates>'+p.lng+','+p.lat+',0</coordinates></Point></Placemark>').join('')+'</Document></kml>'
}
