import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, CalendarDays, Camera, ChevronLeft, ChevronRight, Compass, ExternalLink, MapPin, MessageCircle, Mic, Pencil, RefreshCw, ScrollText, Sparkles, Sun, X } from 'lucide-react'
import '../hy-city/hy-city.css'
import '../hy-city/game.css'
import {
  fetchWeekSchedule, fetchIslandActivity, fetchLifeLog, fetchNpcStage, fetchRpgState, fetchDiary,
  fetchQuotaStatus, fetchRecommendations, fetchDailyBrief, fetchWishlist, patchWishlist, fetchAllMilestones,
  postWishlist, deleteWishlist, postLifeLog, postCityMedia, postLifeLogTranscribe, postCalendarApprove, postClaimEgg,
} from '../api'
import { authHeaders } from '../auth'
import { fetchCityMediaBlob } from '../hy-city/cityApi.mjs'
import CityMap from '../hy-city/CityMap'
import WorldAtlas from '../hy-city/WorldAtlas'
import { WeekArt, NorthAdventureArt, useWeeklyArt } from '../hy-city/WeekArtwork'
import { sceneArt, weeklyCollection, weeklyRecommendations, validMyMapsUrl, MY_MAPS_HOME, placesKml, northIllustration } from '../hy-city/weeklyAdventure.mjs'
import IslandPortrait from '../hy-city/IslandPortrait'
import WeekTimeGrid from '../hy-city/WeekTimeGrid'
import WeekBattery from '../hy-city/WeekBattery'
import ApproveDialog from '../hy-city/ApproveDialog'
import FeatureCard from '../hy-city/FeatureCard'
import { CITY_TABS, MORE_LINKS, cityTabPath, parseCityTab } from '../hy-city/mobileHome.mjs'
import useMobileViewport from '../hy-city/useMobileViewport'
import { addDays, formatMdWeek, hmToMin, taipeiHm, taipeiYmd, weekStartMonday } from '../hy-city/time.mjs'
import { eventsOn, normalizeWeekPayload } from '../hy-city/schedule.mjs'
import { withoutEmptySlots, highlightEvents } from '../hy-city/filters.mjs'
import { landmarkById, inferLandmark } from '../hy-city/landmarks.mjs'
import { trailSpots, mapHeroSpot } from '../hy-city/scenes.mjs'
import { personById } from '../hy-city/cast.mjs'
import { HELPERS } from '../botRoster.js'
import { cityActivityFromPayload, emptyActivity, botTalk } from '../hy-city/activity.mjs'
import { loadHsinchuWeather, fallbackWeather } from '../hy-city/weather.mjs'
import { detectFestival } from '../hy-city/festivals.mjs'
import { deepChatPath, fallbackNpcStage, normalizeNpcStage } from '../hy-city/npcStage.mjs'
import { fallbackRpgState, normalizeRpgState, xpToastText } from '../hy-city/rpgState.mjs'
import { diaryFullLines, normalizeDiary } from '../hy-city/diary.mjs'
import { buildUserNotePayload, buildBlankEveningPayload, normalizeLifeLogPayload, applyLifeLogDelta, LIFE_LOG_POLL_MS } from '../hy-city/lifeLog.mjs'
import { wishFromRemote, wishToRemote } from '../hy-city/wishlistRemote.mjs'
import { loadWishlist, loadDrafts, addWish, removeWish, toggleWishCompleted } from '../hy-city/wishlist.mjs'
import { mergeDraftsIntoDay } from '../hy-city/schedule.mjs'
import { buildApproveDraft, approveRequestBody } from '../hy-city/calendarApprove.mjs'
import { recsFromPayload, briefLinesFromPayload } from '../hy-city/digest.mjs'
import { cacheShortAnswer } from '../hy-city/miniChat.mjs'
import { blobToBase64, audioFilename, pickRecorderMime, canRecordAudio } from '../hy-city/lifeMedia.mjs'
import {
  GEO_CITIES, geoForCity, geoOfRecord, encodeLocatedNote, noteWithoutGeo, collectPlaces,
  completedDate, memoryRows, freeWindows, completeSchedule, canBook, timelineNodes, importantTodayEvents, TODAY_RAIL_TICKS, TODAY_RAIL_START, TODAY_RAIL_INSET, timelineRailWidth, timelineInitialScroll, timelinePercent, layoutTimelineLabels, todayQuestGroups, questCountLabel, weeklyDayHighlights, weekScopePoints, weekScopeFromSearch,
} from '../hy-city/gameRules.mjs'

const apiBase = import.meta.env.VITE_API_BASE || ''
const datesOf = start => Array.from({length:7},(_,i)=>addDays(start,i))
const rangeLabel = start => `${formatMdWeek(start)} – ${formatMdWeek(addDays(start,6))}`
const storage = () => {try{return window.localStorage}catch{return null}}
const monthDay = date => String(date).slice(5).replace('-','/')
const errText = err => err?.message || '目前無法連線，請稍後再試。'

function Modal({title,onClose,children,wide=false}) {
  const panel=useRef(null)
  useEffect(()=>{
    const prior=document.activeElement
    panel.current?.focus()
    const key=e=>{
      if(e.key==='Escape'){e.preventDefault();onClose()}
      if(e.key==='Tab'){
        const items=[...panel.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select,textarea,a[href],[tabindex="0"]')]
        if(!items.length)return
        const first=items[0],last=items.at(-1)
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
      }
    }
    document.addEventListener('keydown',key)
    return()=>{document.removeEventListener('keydown',key);prior?.focus?.()}
  },[]) // dialog mounts once; close handlers only set state
  return <div className="hc5-mask" onClick={onClose}><section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={'hc5-modal'+(wide?' is-wide':'')} onClick={e=>e.stopPropagation()}>
    <header><h2>{title}</h2><button className="hc5-icon" onClick={onClose} aria-label="關閉"><X size={20}/></button></header>{children}
  </section></div>
}
function Photo({row}) {
  const [src,setSrc]=useState('')
  useEffect(()=>{
    const id=row.media_id || String(row.photo_url||'').match(/\/api\/hy-city\/media\/([^/?]+)/)?.[1]
    if(!id){setSrc(row.photo_url?.startsWith('https://')?row.photo_url:'');return}
    let alive=true,url=''
    fetchCityMediaBlob(id,{base:apiBase,headers:authHeaders()}).then(blob=>{if(alive){url=URL.createObjectURL(blob);setSrc(url)}}).catch(()=>{})
    return()=>{alive=false;if(url)URL.revokeObjectURL(url)}
  },[row.media_id,row.photo_url])
  return src?<img className="hc5-memory-photo" src={src} alt={row.title||'生活照片'}/>:null
}
function MemoryRows({rows}) {
  return rows.length?<div className="hc5-memories">{rows.map(row=><article key={row.id}>
    <Photo row={row}/><div><small>{monthDay(row.date)} {row.time||''}{geoOfRecord(row)?' · '+geoOfRecord(row).city:''}</small><b>{row.title}</b>{noteWithoutGeo(row.note)&&noteWithoutGeo(row.note)!==row.title&&<p>{noteWithoutGeo(row.note)}</p>}</div>
  </article>)}</div>:<p className="hc5-empty">這裡還沒有紀錄。</p>
}
function Timeline({nodes,knownLocation,ready,onGap,onEvent}) {
  const viewportRef=useRef(null)
  const initialMinute=useRef(nodes.find(n=>n.kind==='now')?.minute??TODAY_RAIL_START)
  const dragRef=useRef(null)
  const suppressClick=useRef(false)
  const [width,setWidth]=useState(340)
  useLayoutEffect(()=>{
    const el=viewportRef.current
    if(!el)return
    let previousWidth=0
    const measure=()=>{
      const nextWidth=el.clientWidth
      if(!nextWidth||nextWidth===previousWidth)return
      const left=previousWidth
        ? (el.scrollLeft-TODAY_RAIL_INSET)*nextWidth/previousWidth+TODAY_RAIL_INSET
        : timelineInitialScroll(initialMinute.current,nextWidth)
      setWidth(nextWidth)
      // 不在每分鐘或重新抓取行程時重置使用者滑動的位置。
      el.scrollLeft=Math.max(0,left)
      previousWidth=nextWidth
    }
    measure()
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null
    observer?.observe(el)
    window.addEventListener('resize',measure)
    return()=>{observer?.disconnect();window.removeEventListener('resize',measure)}
  },[])
  const layout=layoutTimelineLabels(nodes,timelineRailWidth(width),width)
  const gapNode=layout.nodes.find(n=>n.kind==='free')
  const nodeTitle=n=>n.gap?n.gap.start+'–'+n.gap.end+' Free':n.kind==='now'?n.time+' 現在'+(n.outside?'（時段外）':'')+(n.event?'・'+n.event.title:''):n.time+' '+n.label
  function startDrag(e){
    suppressClick.current=false
    if(e.pointerType!=='mouse'||e.button!==0)return
    dragRef.current={id:e.pointerId,x:e.clientX,left:e.currentTarget.scrollLeft,moved:false}
  }
  function moveDrag(e){
    const drag=dragRef.current
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x
    if(!drag.moved&&Math.abs(dx)<5)return
    if(!drag.moved){
      drag.moved=true
      suppressClick.current=true
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.classList.add('is-dragging')
    }
    e.preventDefault()
    e.currentTarget.scrollLeft=drag.left-dx
  }
  function stopDrag(e){
    if(dragRef.current?.id!==e.pointerId)return
    dragRef.current=null
    e.currentTarget.classList.remove('is-dragging')
  }
  function keyboardScroll(e){
    if(e.target!==e.currentTarget)return
    const el=e.currentTarget
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();el.scrollLeft+=(e.key==='ArrowLeft'?-1:1)*el.clientWidth/4
    }else if(e.key==='Home'||e.key==='End'){
      e.preventDefault();el.scrollLeft=e.key==='Home'?0:el.scrollWidth
    }
  }
  return <section className="hc5-timeline hc5-panel"><div className="hc5-section-head"><h2><Sun size={17}/> 今日時間軸</h2><small>{ready?knownLocation:'行程尚未連線'}</small></div>
    <div ref={viewportRef} className="hc5-rail-scroll" role="region" tabIndex={0} aria-label="今日 07:00–23:00 時間軸，可左右滑動"
      onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}
      onPointerLeave={e=>{if(!dragRef.current?.moved)stopDrag(e)}} onKeyDown={keyboardScroll}
      onClickCapture={e=>{if(suppressClick.current&&e.detail>0){e.preventDefault();e.stopPropagation();suppressClick.current=false}}}>
      <div className="hc5-rail-track"><div className="hc5-fixed-rail" style={{height:48+layout.lanes*32}}>
        <div className="hc5-fixed-line" aria-hidden="true"/>
        {TODAY_RAIL_TICKS.map(t=><span key={t} className={'hc5-axis-tick'+(t==='07:00'?' first':t==='23:00'?' last':'')} style={{left:timelinePercent(hmToMin(t))+'%'}}><span>{t}</span><i/></span>)}
        {gapNode&&<span className="hc5-gap-span" title={nodeTitle(gapNode)} style={{left:timelinePercent(hmToMin(gapNode.gap.start))+'%',width:(timelinePercent(hmToMin(gapNode.gap.end))-timelinePercent(hmToMin(gapNode.gap.start)))+'%'}}/>}
        {layout.nodes.map(n=><span key={'mark-'+n.id} className={'hc5-fixed-marker '+n.kind} style={{left:n.x+'%'}} title={nodeTitle(n)} aria-hidden="true">{n.kind==='now'?<MapPin size={15}/>:n.kind==='free'?'?':''}</span>)}
        {layout.nodes.map(n=><button key={'label-'+n.id} className={'hc5-fixed-label '+n.kind} style={{left:n.left,width:n.labelWidth,top:48+n.lane*32}} onClick={()=>n.gap?onGap(n.gap):n.event?onEvent(n.event):null} disabled={!n.gap&&!n.event} title={nodeTitle(n)} aria-label={nodeTitle(n)}>
          {n.kind!=='free'&&<span>{n.time}{n.outside?' · 時段外':''}</span>}<b>{n.kind==='now'?(n.event?'現在・'+n.label:'現在'):n.label}</b>
        </button>)}
      </div></div>
    </div>
  </section>
}
function WeekHighlights({days,today,onSelect}) {
  return <section className="hc5-panel hc5-week-highlights">
    <div className="hc5-section-head"><h2>每日重點</h2></div>
    <div className="hc5-week-strip" role="region" tabIndex={0} aria-label="每日重點，可左右滑動">{days.map(day=><button key={day.date} disabled={day.future} className={'hc5-week-day'+(day.date===today?' is-today':'')+(day.future?' is-future':'')} onClick={()=>onSelect(day)} aria-label={formatMdWeek(day.date)+' '+day.title+' '+day.label}>
        <div className="hc5-week-date"><b>{day.date.slice(8)}（{formatMdWeek(day.date).match(/（(.)）/)?.[1]}）</b></div>
        <WeekArt art={sceneArt(day.primary)} className="hc5-week-scene" label="當日重點主題示意圖"/>
        <b className="hc5-week-day-title" title={day.title}>{day.title}</b>
        {!day.future&&day.primary&&!day.rows.length&&<span className="hc5-week-planned">行程</span>}
      </button>)}</div>
  </section>
}
function MyMapsPanel({places,ready,onSelect,onClose}){
  const [url,setUrl]=useState(()=>{try{return storage()?.getItem('hc5-mymaps-url')||''}catch{return ''}})
  const [message,setMessage]=useState('')
  const valid=validMyMapsUrl(url)
  function save(e){
    e.preventDefault()
    if(url.trim()&&!valid){setMessage('請貼上 Google My Maps 地圖的檢視或編輯網址（含 mid）。');return}
    try{const store=storage();if(!store)throw Error();if(valid)store.setItem('hc5-mymaps-url',valid);else store.removeItem('hc5-mymaps-url');setMessage('已儲存在這台裝置。')}catch{setMessage('此裝置無法儲存網址。')}
  }
  function download(){
    const blob=new Blob([placesKml(places)],{type:'application/vnd.google-earth.kml+xml'})
    const href=URL.createObjectURL(blob),a=document.createElement('a')
    a.href=href;a.download='HY-City-累積世界足跡.kml';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000)
  }
  return <Modal title="累積世界足跡" wide onClose={onClose}>
    <WorldAtlas places={places} all onSelect={onSelect}/>
    <form className="hc5-record hc5-mymaps-form" onSubmit={save}>
      <label>我的 Google My Maps 網址<input type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="貼上 Google My Maps 個人地圖網址"/></label>
      <div className="hc5-mymaps-actions"><button className="hc5-btn" type="submit">儲存連結</button><a className="hc5-btn primary" href={valid||MY_MAPS_HOME} target="_blank" rel="noopener noreferrer">開啟 Google My Maps <ExternalLink size={15}/></a></div>
      <button className="hc5-btn" type="button" onClick={download} disabled={!ready||!places.length}>匯出已記錄城市 KML</button>
      <small>地圖網址僅存於本機。可將 KML 匯入自己的地圖；不會自動上傳位置或行程。</small>{message&&<p role="status">{message}</p>}
    </form>
  </Modal>
}
function MainQuestGroup({kind,rows,taskStatus}) {
  const title=kind==='overdue'?'逾期任務':'今日到期任務'
  return <section className={'hc5-main-quest-group '+kind}>
    <h3><span>{title}</span><b>{questCountLabel(rows.length,taskStatus)}</b></h3>
    {rows.length?<ul>{rows.map((task,i)=>{
      const board=HELPERS.find(h=>h.source===task._source)?.board
      const content=<><div className="hc5-main-quest-title"><b>{task.title}</b><small>{[task._source,task._project].filter(Boolean).join('・')}</small></div><time dateTime={task.due}>{formatMdWeek(task.due)}</time>{board&&<ChevronRight size={16}/>}</>
      return <li key={task._source+':'+task._projectId+':'+task.due+':'+i}>{board?<Link className="hc5-main-quest-row" to={board} aria-label={task.title+'，'+formatMdWeek(task.due)+'，前往 '+task._source+' 任務看板'}>{content}</Link>:<div className="hc5-main-quest-row">{content}</div>}</li>
    })}</ul>:taskStatus==='ready'?<p className="hc5-empty">{kind==='overdue'?'沒有逾期任務':'今天沒有到期任務'}</p>:null}
  </section>
}

function RecordForm({date,today,weekStart,maxDate=today,initialKind,onSave,onClose}) {
  const [day,setDay]=useState(date),[text,setText]=useState(''),[place,setPlace]=useState(''),[country,setCountry]=useState(''),[city,setCity]=useState(''),[lat,setLat]=useState(''),[lng,setLng]=useState(''),[mood,setMood]=useState('')
  const uploadedRef=useRef(null)
  const [photo,setPhoto]=useState(null),[busy,setBusy]=useState(false),[recording,setRecording]=useState(false),[status,setStatus]=useState('')
  const fileRef=useRef(null),recordRef=useRef(null),streamRef=useRef(null),alive=useRef(true),requestRef=useRef(false),dedupe=useRef(globalThis.crypto?.randomUUID?.()||String(Date.now()))
  const [preview,setPreview]=useState('')
  useEffect(()=>{if(!photo){setPreview('');return}const url=URL.createObjectURL(photo);setPreview(url);return()=>URL.revokeObjectURL(url)},[photo])
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(recordRef.current?.state==='recording')recordRef.current.stop();streamRef.current?.getTracks().forEach(t=>t.stop())}},[])
  useEffect(()=>{if(initialKind==='photo')fileRef.current?.focus()},[initialKind])
  const geo=place==='custom'&&country.trim()&&city.trim()&&lat.trim()&&lng.trim()&&Number.isFinite(+lat)&&Number.isFinite(+lng)&&Math.abs(+lat)<=90&&Math.abs(+lng)<=180&&!/[\/＠@〕]/.test(country+city)
    ? {country:country.trim(),city:city.trim(),lat:+(+lat).toFixed(4),lng:+(+lng).toFixed(4)}:geoForCity(place)
  const encoded=encodeLocatedNote(text,geo)
  async function toggleRecord(){
    if(recording){recordRef.current?.stop();setRecording(false);return}
    if(requestRef.current)return
    if(!canRecordAudio()){setStatus('瀏覽器不支援錄音，請改用文字。');return}
    requestRef.current=true
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!alive.current){stream.getTracks().forEach(t=>t.stop());return}
      streamRef.current=stream
      const mime=pickRecorderMime(),rec=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream),chunks=[]
      rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)}
      rec.onstop=async()=>{
        stream.getTracks().forEach(t=>t.stop())
        if(!alive.current)return
        setBusy(true);setStatus('正在轉寫語音…')
        try{const blob=new Blob(chunks,{type:rec.mimeType||'audio/webm'});const result=await postLifeLogTranscribe({audio_base64:await blobToBase64(blob),filename:audioFilename(blob.type),content_type:blob.type});if(alive.current){setText(v=>(v?v+' ':'')+(result.text||''));setStatus(result.text?'語音已轉為文字，請確認後儲存。':'未辨識到文字。')}}
        catch(e){if(alive.current)setStatus(errText(e))}
        finally{if(alive.current)setBusy(false)}
      }
      recordRef.current=rec;rec.start();setRecording(true);setStatus('錄音中…')
    }catch(e){streamRef.current?.getTracks().forEach(t=>t.stop());setStatus('無法使用麥克風，請改用文字。')}
    finally{requestRef.current=false}
  }
  async function submit(e){
    e.preventDefault()
    if(busy||recording||(!text.trim()&&!photo)||encoded.length>120||(place&&!geo))return
    setBusy(true);setStatus('')
    try{
      const media=photo?(uploadedRef.current?.file===photo?uploadedRef.current.data:await postCityMedia({file:photo})):null
      if(photo&&media)uploadedRef.current={file:photo,data:media}
      const title=text.trim()||'照片紀錄'
      const payload=buildUserNotePayload({text:title,date:day,time:day===today?taipeiHm():undefined,landmark:inferLandmark(title),mood,media_id:media?.media_id,photo_url:media?.photo_url})
      payload.dedupe_key='city-v5:'+dedupe.current;payload.note=encodeLocatedNote(text,geo)
      const result=await postLifeLog(payload)
      onSave(result);onClose()
    }catch(e){setStatus(errText(e))}
    finally{if(alive.current)setBusy(false)}
  }
  return <form className="hc5-record" onSubmit={submit}>
    <label>日期<input type="date" min={weekStart} max={maxDate} value={day} onChange={e=>setDay(e.target.value)} required/></label>
    <label>個人感受 / 生活經驗<textarea value={text} onChange={e=>setText(e.target.value)} rows={4} placeholder="今天去了哪裡、吃了什麼、留下什麼感受？"/></label>
    <label>實際到訪城市（選填）<select value={place} onChange={e=>setPlace(e.target.value)}><option value="">不標註地點</option>{GEO_CITIES.map(p=><option key={p.city} value={p.city}>{p.country}・{p.city}</option>)}<option value="custom">其他國家／城市（自訂座標）</option></select></label>
    {place==='custom'&&<div className="hc5-custom-geo"><input aria-label="國家" placeholder="國家" value={country} onChange={e=>setCountry(e.target.value)}/><input aria-label="城市" placeholder="城市" value={city} onChange={e=>setCity(e.target.value)}/><input aria-label="緯度" placeholder="緯度" value={lat} onChange={e=>setLat(e.target.value)} inputMode="decimal"/><input aria-label="經度" placeholder="經度" value={lng} onChange={e=>setLng(e.target.value)} inputMode="decimal"/></div>}
    <label>心情<select value={mood} onChange={e=>setMood(e.target.value)}><option value="">不選擇</option><option value="great">愉快</option><option value="steady">平穩</option><option value="tired">疲累</option><option value="chill">放鬆</option></select></label>
    {preview&&<div className="hc5-photo-preview"><img src={preview} alt="照片預覽"/><button type="button" onClick={()=>setPhoto(null)}>移除照片</button></div>}
    <div className="hc5-record-actions"><label className="hc5-btn"><Camera size={17}/> 選照片<input ref={fileRef} type="file" accept="image/*" onChange={e=>setPhoto(e.target.files?.[0]||null)}/></label><button type="button" className="hc5-btn" disabled={busy} onClick={toggleRecord}><Mic size={17}/>{recording?'停止錄音':'語音轉文字'}</button></div>
    <small>{encoded.length}/120 字（含地點）</small>
    {status&&<p role="status">{status}</p>}
    <button className="hc5-btn primary" type="submit" disabled={busy||recording||(!text.trim()&&!photo)||encoded.length>120||(!!place&&!geo)}>{busy?'儲存中…':'儲存生活紀錄'}</button>
  </form>
}

export default function HyCity() {
  const mobile=useMobileViewport(),location=useLocation(),navigate=useNavigate()
  const mode=parseCityTab(location.pathname,location.search)
  const [clock,setClock]=useState(Date.now()),today=taipeiYmd(clock),hm=taipeiHm(clock),weekStart=weekStartMonday(today)
  const [events,setEvents]=useState([]),[scheduleReady,setScheduleReady]=useState(false),[covered,setCovered]=useState(''),[loading,setLoading]=useState(true)
  const [logs,setLogs]=useState([]),[logsReady,setLogsReady]=useState(false),[wishes,setWishes]=useState([]),[wishOffline,setWishOffline]=useState(false)
  const [npcStage,setNpcStage]=useState(()=>fallbackNpcStage(today)),[rpg,setRpg]=useState(()=>fallbackRpgState(today)),[activity,setActivity]=useState(()=>emptyActivity()),[weather,setWeather]=useState(()=>fallbackWeather())
  const [quota,setQuota]=useState(null),[recs,setRecs]=useState([]),[brief,setBrief]=useState([]),[status,setStatus]=useState('')
  const [scene,setScene]=useState(null),[npc,setNpc]=useState(null),[reply,setReply]=useState(''),[input,setInput]=useState(''),[feature,setFeature]=useState(null)
  const [questOpen,setQuestOpen]=useState(false),[questBusy,setQuestBusy]=useState(''),[questFilter,setQuestFilter]=useState('today')
  const [mainTasks,setMainTasks]=useState({rows:[],status:'loading'}),taskRequest=useRef(0)
  const [weekSchedule,setWeekSchedule]=useState({}),weekRequest=useRef(0)
  const [weekScope,setWeekScope]=useState({week:'',points:[]})
  const [reviewWeek,setReviewWeek]=useState(weekStart),[mapRefresh,setMapRefresh]=useState(0)
  const [atlasAll,setAtlasAll]=useState(false),[detail,setDetail]=useState(null),[record,setRecord]=useState(null),[more,setMore]=useState(false)
  const [calStart,setCalStart]=useState(weekStart),[calEvents,setCalEvents]=useState(null),[calReady,setCalReady]=useState(false),[pickedDay,setPickedDay]=useState(null)
  const [gap,setGap]=useState(null),[approve,setApprove]=useState(null),[approveBusy,setApproveBusy]=useState(false),[approveError,setApproveError]=useState(''),[approveSuccess,setApproveSuccess]=useState(null)
  const [wishBusy,setWishBusy]=useState(false),[xpToast,setXpToast]=useState('')
  const writeLock=useRef(false),approveLock=useRef(false),lifeRequest=useRef(0),wishRequest=useRef(0)
  const reviewEnd=addDays(reviewWeek,6)<today?addDays(reviewWeek,6):today
  const weekDays=useMemo(()=>datesOf(reviewWeek),[reviewWeek])
  const generatedWeekArt=useWeeklyArt(reviewWeek,mode==='week',mapRefresh)
  const calendarDays=useMemo(()=>datesOf(calStart),[calStart])
  const todayEvents=useMemo(()=>withoutEmptySlots(mergeDraftsIntoDay(eventsOn(events,today),loadDrafts(storage()).filter(d=>d.status!=='confirmed'),today)),[events,today])
  const readyToday=scheduleReady&&covered>=today
  const weeklyLogs=useMemo(()=>logs.filter(l=>l.date>=reviewWeek&&l.date<=reviewEnd),[logs,reviewWeek,reviewEnd])
  const memories=useMemo(()=>memoryRows(logs,wishes.filter(w=>w.remote),reviewWeek,reviewEnd),[logs,wishes,reviewWeek,reviewEnd])
  const requestedScope=weekScope.week===reviewWeek?weekScope.points:[]
  const knownPlaces=useMemo(()=>collectPlaces(weeklyLogs),[weeklyLogs])
  const allPlaces=useMemo(()=>collectPlaces(logs.filter(l=>l.date<=today)),[logs,today])
  // Explicit user scope is only a preview when the records cannot identify cities.
  const scope=requestedScope
  const displayPlaces=knownPlaces
  const mapPoints=[...knownPlaces,...scope.filter(p=>!knownPlaces.some(v=>v.city===p.city&&v.country===p.country))]
  const mapLabel=mapPoints.map(p=>p.city).join('・')
  const highlights=useMemo(()=>weeklyDayHighlights(weekDays,memories,weekSchedule,today),[weekDays,memories,weekSchedule,today])
  const experienceGroups=weeklyCollection(memories)
  const exploration=weeklyRecommendations({recs,memories,wishes,byDate:weekSchedule,start:reviewWeek,today,hm,logsReady})
  const openCity=p=>{setAtlasAll(false);setDetail({title:p.city+'・'+p.country,rows:p.items})}
  const nodes=timelineNodes(todayEvents,today,hm,readyToday)
  const current=nodes.find(n=>n.kind==='now')?.event
  const lastLog=[...logs].filter(r=>r.date===today&&geoOfRecord(r)&&(!r.time||r.time<=hm)).sort((a,b)=>String(b.time).localeCompare(String(a.time)))[0]
  const knownLocation=lastLog?'最近紀錄・'+geoOfRecord(lastLog).city:current?'行程中・'+landmarkById(current.landmark).name:'位置未設定'
  const hero=scene||{landmark:current?.landmark||lastLog?.landmark||'hall',spot:mapHeroSpot({landmark:current?.landmark||lastLog?.landmark||'hall'}),moving:false}
  const mainQuest=todayQuestGroups(mainTasks.rows,today)
  const mainQuestCount=mainQuest.overdue.length+mainQuest.today.length
  const mainQuestBadge=questCountLabel(mainQuestCount,mainTasks.status)
  const openTasks=wishes.filter(w=>!w.completed&&w.status!=='done'),doneToday=wishes.filter(w=>(w.completed||w.status==='done')&&completedDate(w)===today)
  const todayNpc=npc||npcStage.npcs[0]||null

  async function loadToday(refresh=true){
    try{const payload=await fetchWeekSchedule({start:today,days:1,refresh});const rows=normalizeWeekPayload(payload);if(!rows)throw Error('行程尚未連線');setEvents(rows);setCovered(payload.week_end||'');setScheduleReady(completeSchedule(payload));return rows}
    catch(e){setScheduleReady(false);throw e}
  }
  async function loadLifeLogs(){
    const request=++lifeRequest.current
    try{const data=await fetchLifeLog({to:today});if(request===lifeRequest.current){setLogs(normalizeLifeLogPayload(data));setLogsReady(true)}}
    catch(e){if(request===lifeRequest.current)setLogsReady(false)}
  }
  async function loadWishes(){
    const request=++wishRequest.current
    try{const data=await fetchWishlist();if(request===wishRequest.current){setWishes((data.items||[]).map(wishFromRemote).filter(Boolean));setWishOffline(false)}}
    catch{if(request===wishRequest.current){setWishes(loadWishlist(storage()));setWishOffline(true)}}
  }
  async function loadMainTasks(){
    const request=++taskRequest.current
    try{
      const rows=await fetchAllMilestones({requireComplete:true})
      if(request===taskRequest.current)setMainTasks({rows,status:'ready'})
    }catch{
      if(request!==taskRequest.current)return
      // 單一 Bot 讀取失敗時仍盡可能顯示其他已讀待辦，但不把不完整資料當成零件。
      try{
        const rows=await fetchAllMilestones()
        if(request===taskRequest.current)setMainTasks(prev=>rows.length?{rows,status:'partial'}:{rows:prev.rows,status:'error'})
      }catch{if(request===taskRequest.current)setMainTasks(prev=>({...prev,status:'error'}))}
    }
  }
  function openQuestBook(){
    setQuestFilter('today');setQuestOpen(true);loadMainTasks()
  }
  async function loadWeekHighlights(refresh=false){
    const request=++weekRequest.current
    const dates=weekDays
    // 單日讀取避免既有多日端點以重複 iCal UID 去重造成遺漏；分批降低並行負擔。
    for(let i=0;i<dates.length;i+=3){
      const results=await Promise.all(dates.slice(i,i+3).map(async date=>{
        try{
          const payload=await fetchWeekSchedule({start:date,days:1,refresh})
          const rows=normalizeWeekPayload(payload)
          return [date,{rows:rows?eventsOn(rows,date):[],ready:!!rows&&completeSchedule(payload)&&payload.week_end>=date}]
        }catch{return [date,{rows:[],ready:false}]}
      }))
      if(request!==weekRequest.current)return
      setWeekSchedule(s=>({...s,...Object.fromEntries(results)}))
    }
  }
  function clearWeekScope(){
    try{storage()?.removeItem('hc5-week-scope:'+reviewWeek)}catch{}
    setWeekScope({week:reviewWeek,points:[]});navigate(cityTabPath('week'),{replace:true})
  }
  async function loadRpg(){setRpg(normalizeRpgState(await fetchRpgState({date:today}),today))}
  async function refreshAll(refresh=false){
    setLoading(true)
    await Promise.allSettled([
      loadToday(true),loadLifeLogs(),loadWishes(),loadRpg(),
      ...(refresh&&mode==='day'?[loadMainTasks()]:[]),
      ...(refresh&&mode==='week'?[loadWeekHighlights(true)]:[]),
      fetchNpcStage({date:today}).then(p=>setNpcStage(normalizeNpcStage(p,today))),
      fetchIslandActivity().then(p=>setActivity(cityActivityFromPayload(p))),
      fetchQuotaStatus().then(setQuota),
      fetchRecommendations({date:today}).then(p=>setRecs(recsFromPayload(p))),
      fetchDailyBrief({date:today}).then(p=>setBrief(briefLinesFromPayload(p))),
    ])
    if(refresh&&mode==="calendar"){try{const p=await fetchWeekSchedule({start:calStart,days:7,refresh:true});const rows=normalizeWeekPayload(p);if(rows){setCalEvents(rows);setCalReady(completeSchedule(p)&&p.week_end>=addDays(calStart,6))}}catch{setCalReady(false)}}
    if(refresh&&mode==='week')setMapRefresh(v=>v+1)
    setLoading(false)
  }
  useEffect(()=>{refreshAll();loadHsinchuWeather({storage:window.sessionStorage}).then(setWeather).catch(()=>{});setCalStart(weekStart)},[today,weekStart])
  useEffect(()=>{setReviewWeek(weekStart)},[weekStart])
  useEffect(()=>{
    if(mode!=='day')return
    loadMainTasks()
    const timer=setInterval(loadMainTasks,5*60*1000)
    const onFocus=()=>{if(document.visibilityState==='visible')loadMainTasks()}
    window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus)
    return()=>{taskRequest.current++;clearInterval(timer);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus)}
  },[mode,today])
  useEffect(()=>{
    if(mode!=='week')return
    setAtlasAll(false);setWeekSchedule({});loadWeekHighlights()
    return()=>{weekRequest.current++}
  },[mode,reviewWeek,today])
  useEffect(()=>{
    if(mode!=='week')return
    const provided=weekScopeFromSearch(location.search,reviewWeek)
    let points=provided
    try{
      const key='hc5-week-scope:'+reviewWeek
      if(provided.length)storage()?.setItem(key,JSON.stringify(provided.map(p=>p.city)))
      else points=weekScopePoints(JSON.parse(storage()?.getItem(key)||'[]'))
    }catch{}
    setWeekScope({week:reviewWeek,points})
  },[mode,reviewWeek,location.search])
  useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),30000);return()=>clearInterval(timer)},[])
  useEffect(()=>{const timer=setInterval(()=>{loadLifeLogs();loadWishes();loadRpg().catch(()=>{})},LIFE_LOG_POLL_MS);return()=>clearInterval(timer)},[today])
  useEffect(()=>{
    if(mode!=='calendar')return
    let alive=true;setCalReady(false);setCalEvents(null)
    fetchWeekSchedule({start:calStart,days:7}).then(p=>{const rows=normalizeWeekPayload(p);if(alive&&rows){setCalEvents(rows);setCalReady(completeSchedule(p)&&p.week_end>=addDays(calStart,6))}}).catch(()=>{})
    return()=>{alive=false}
  },[mode,calStart])
  function changeMode(next){setAtlasAll(false);setRecord(null);setMore(false);setQuestOpen(false);setPickedDay(null);setGap(null);setDetail(null);navigate(cityTabPath(next),{replace:true})}
  useEffect(()=>{if(!scene?.moving)return;const t=setTimeout(()=>setScene(s=>s?{...s,moving:false}:s),2000);return()=>clearTimeout(t)},[scene?.landmark,scene?.moving])
  function pickLandmark(id){setScene({landmark:id,spot:id,moving:true});const bot=landmarkById(id).bot;if(bot&&bot!=='hy')openBot(bot,false)}
  function openBot(id,walk=true){
    const stage=npcStage.npcs.find(n=>n.bot_id===id)
    const person=personById(id);if(!person)return
    const talk=botTalk(id,activity)
    const selected=stage||{bot_id:id,name:person.name,landmark:person.home,dialogue:talk.line||'嗨，今天一起走一小步。',quick_replies:[]}
    setNpc(selected);setReply('');if(walk)setScene({landmark:selected.landmark,spot:selected.landmark,moving:true})
  }
  async function openDiary(){
    try{const diary=normalizeDiary(await fetchDiary({date:today}),{date:today,lifeLogs:logs});setFeature({title:'主角冒險日記',lines:diaryFullLines(diary),quote:diary.user_note||''})}
    catch{setFeature({title:'主角冒險日記',lines:logs.filter(l=>l.date===today).map(l=>l.title)})}
  }
  async function claimEgg(egg){setFeature({title:egg.title,quote:egg.description});try{await postClaimEgg({egg_id:egg.egg_id});await loadRpg()}catch(e){setStatus(errText(e))}}
  const wishWriteLock=useRef(false)
  async function persistWish(recommendation=null){
    const title=String(recommendation?.title||input).trim()
    if(!title||wishWriteLock.current)return
    if(recommendation&&wishes.some(w=>w.title===title&&!w.completed&&w.status!=='done')){setStatus('已在許願清單中。');return}
    wishWriteLock.current=true;setWishBusy(true);setStatus('')
    try{
      const minutes=recommendation?.minutes||45,landmark=recommendation?.landmark||inferLandmark(title)
      const data=wishToRemote({title,minutes,landmark,note:recommendation?.reason||''})
      if(wishOffline){setWishes(addWish(storage(),{...data,minutes,landmark}));setStatus('已存在本機，尚未同步。')}
      else{await postWishlist(data);await loadWishes();setStatus('已加入任務書。')}
      if(!recommendation)setInput('')
    }catch(e){setStatus(errText(e))}
    finally{wishWriteLock.current=false;setWishBusy(false)}
  }
  async function toggleQuest(wish,completed){
    if(writeLock.current)return;writeLock.current=true;setQuestBusy(wish.id);setStatus('')
    try{
      if(wish.remote&&!wishOffline){const saved=await patchWishlist(wish.id,{completed});await loadWishes();setXpToast(xpToastText(saved.xp_delta));await loadRpg()}
      else{setWishes(toggleWishCompleted(storage(),wish.id,completed));setStatus('本機任務已更新，未計入伺服器經驗值。')}
    }catch(e){setStatus(errText(e))}
    finally{writeLock.current=false;setQuestBusy('')}
  }
  async function removeTask(wish){
    if(writeLock.current||!window.confirm('移除這筆許願任務？'))return;writeLock.current=true;setQuestBusy(wish.id)
    try{if(wish.remote&&!wishOffline){await deleteWishlist(wish.id);await loadWishes()}else{removeWish(storage(),wish.id);setWishes(loadWishlist(storage()))}}
    catch(e){setStatus(errText(e))}finally{writeLock.current=false;setQuestBusy('')}
  }
  function savedMemory(item){lifeRequest.current++;const normalized=normalizeLifeLogPayload({items:[item]});setLogs(prev=>applyLifeLogDelta(prev,normalized).items);setXpToast(xpToastText(item.xp_delta));loadRpg().catch(()=>{});loadLifeLogs()}
  useEffect(()=>{if(!xpToast)return;const t=setTimeout(()=>setXpToast(''),2400);return()=>clearTimeout(t)},[xpToast])
  async function blankEvening(){try{const saved=await postLifeLog(buildBlankEveningPayload({date:today,time:'20:00'}));savedMemory(saved);setStatus('今晚留空已記錄，不會修改行事曆。')}catch(e){setStatus(errText(e))}}
  function ask(){const question=input.trim();if(!question)return;if(!readyToday){setReply('行程尚未完整同步，無法確認空檔；可前往 Bot 私訊。');setInput('');return}setReply(cacheShortAnswer({question,gaps:readyToday?freeWindows(todayEvents,today,{from:Math.max(480,hmToMin(hm)),min:90}):[],recs,rhythmGaps:[]})||'可以先加入許願，或前往 Bot 私訊。');setInput('')}
  function chooseRec(rec){if(!gap)return;setApprove({...buildApproveDraft({gap,rec}),wishId:rec.remote?rec.id:null});setApproveError('');setApproveSuccess(null);setGap(null)}
  async function confirmApprove(){
    if(!approve||approveLock.current)return
    approveLock.current=true;setApproveBusy(true);setApproveError('')
    try{
      const freshPayload=await fetchWeekSchedule({start:approve.date,days:1,refresh:true})
      const fresh=normalizeWeekPayload(freshPayload)
      if(!completeSchedule(freshPayload)||!fresh||!canBook(eventsOn(fresh,approve.date),approve,taipeiYmd(),taipeiHm()))throw Error('此時段已變更或有重疊，請重新選擇空檔。')
      const result=await postCalendarApprove(approveRequestBody(approve));setApproveSuccess(result)
      if(approve.wishId){try{await patchWishlist(approve.wishId,{status:"scheduled"});await loadWishes()}catch{setStatus("主曆已寫入，任務狀態尚未同步。")}}
      loadToday(true).catch(()=>{})
      if(mode==='calendar'){const p=await fetchWeekSchedule({start:calStart,days:7,refresh:true}).catch(()=>null);const rows=normalizeWeekPayload(p);if(rows){setCalEvents(rows);setCalReady(completeSchedule(p)&&p.week_end>=addDays(calStart,6))}}
    }catch(e){setApproveError(errText(e))}
    finally{approveLock.current=false;setApproveBusy(false)}
  }
  const calRows=day=>withoutEmptySlots(eventsOn(calEvents||[],day))
  const selectedDayRows=pickedDay?calRows(pickedDay):[]
  const selectedGaps=pickedDay&&calReady?freeWindows(selectedDayRows,pickedDay,{min:30}):[]
  const canRecommend=g=>g.date>today||(g.date===today&&hmToMin(g.end)>hmToMin(hm))
  function openGap(g){const start=g.date===today?Math.max(hmToMin(g.start),hmToMin(hm)):hmToMin(g.start);if(hmToMin(g.end)-start<15)return;setPickedDay(null);setGap({...g,start:`${String(Math.floor(start/60)).padStart(2,'0')}:${String(start%60).padStart(2,'0')}`,minutes:hmToMin(g.end)-start})}

  return <div className="hc5-page">
    <header className={'hc5-header'+(mode==='week'?' hc5-week-header':'')}><div className="hc5-brand"><span>✦</span><b>{mobile&&mode==='week'?'本週':'HY City'}</b><small>{formatMdWeek(today)}</small></div>
      <nav className="hc5-tabs" aria-label="HY City 分頁">{CITY_TABS.map(tab=><button key={tab.id} className={mode===tab.id?'active':''} aria-current={mode===tab.id?'page':undefined} onClick={()=>changeMode(tab.id)}>{tab.label}</button>)}</nav>
      {mode==='week'&&<div className="hc5-week-picker" aria-label="選擇回顧週"><button className="hc5-icon" aria-label="上一週" onClick={()=>{setWeekSchedule({});setReviewWeek(w=>addDays(w,-7))}}><ChevronLeft size={18}/></button><b>{monthDay(reviewWeek)}–{monthDay(addDays(reviewWeek,6))}</b><button className="hc5-icon" aria-label="下一週" disabled={reviewWeek>=weekStart} onClick={()=>{setWeekSchedule({});setReviewWeek(w=>addDays(w,7))}}><ChevronRight size={18}/></button>{reviewWeek!==weekStart&&<button className="hc5-text-button" onClick={()=>{setWeekSchedule({});setReviewWeek(weekStart)}}>回本週</button>}</div>}
      <div className="hc5-top-right">{mode==='day'&&<WeekBattery variant="city" status={quota}/>}<button className="hc5-icon" onClick={()=>refreshAll(true)} disabled={loading} title="同步資料" aria-label="同步資料"><RefreshCw size={18}/></button>{mode==='day'&&<button className="hc5-quest-button" onClick={openQuestBook} aria-label={'開啟今日任務書，逾期及今日到期任務：'+mainQuestBadge}><ScrollText size={19}/><span>任務書</span><b>{mainQuestBadge}</b></button>}</div>
    </header>
    {mode==='day'&&<>
      <Timeline nodes={nodes} knownLocation={knownLocation} ready={readyToday} onGap={openGap} onEvent={e=>setDetail({title:e.title,event:e})}/>
      <div className="hc5-day-layout">
        <section className="hc5-panel hc5-city-card"><div className="hc5-section-head"><h2><Compass size={18}/> 今日城鎮</h2><small>{weather?.temp!=null?weather.temp+'° · ':''}{hm}</small></div>
          <CityMap gameStyle hero={hero} trail={readyToday?trailSpots(highlightEvents(todayEvents)):[]} onPickLandmark={pickLandmark} onPickBot={openBot} onPickHero={openDiary} onPickEgg={claimEgg} selected={scene?.landmark} mobileMap={mobile} mapDate={today} weather={weather} festival={detectFestival(today)} npcs={npcStage.npcs} worldState={rpg.world_state} easterEggs={rpg.easter_eggs}/>
          <div className="hc5-map-footer"><span>✦ {scene?'城鎮探索（虛擬）':knownLocation}</span>{scene&&<button onClick={()=>setScene(null)}>回到今日</button>}<small>虛線為預定路線</small></div>
        </section>
        <aside className="hc5-side"><section className="hc5-panel hc5-dialog"><div className="hc5-section-head"><h2><MessageCircle size={18}/> 城市對話</h2><small>{npcStage.missing?'城鎮提示':'今日 Bot'}</small></div>
          <div className="hc5-dialog-cast"><IslandPortrait id="hy" name="HY" size={70}/><span>··· ♡ ···</span>{todayNpc&&<IslandPortrait id={todayNpc.bot_id} name={todayNpc.name} size={70}/>}</div>
          <div className="hc5-speech"><b>{todayNpc?.name||'HY'}</b><p>{reply||todayNpc?.dialogue||'今天想做點什麼？'}</p></div>
          <div className="hc5-quick">{todayNpc?.quick_replies?.map(q=><button key={q.id} onClick={()=>setReply(q.reply)}>{q.label}</button>)}{todayNpc?.feature_card&&<button onClick={()=>setFeature({title:todayNpc.feature_card.title,quote:todayNpc.feature_card.quote,imageUrl:todayNpc.feature_card.image_url})}>今日圖卡</button>}{deepChatPath(todayNpc?.bot_id)&&<Link to={deepChatPath(todayNpc.bot_id)}>私訊深聊 ›</Link>}</div>
          <form className="hc5-wish" onSubmit={e=>{e.preventDefault();persistWish()}}><input value={input} onChange={e=>setInput(e.target.value)} maxLength={80} placeholder="想做什麼？許個願…" aria-label="許願／對話"/><button className="hc5-btn primary" disabled={wishBusy||!input.trim()} type="submit">＋ 許願</button><button className="hc5-btn" type="button" disabled={!input.trim()} onClick={ask}>對話</button></form>
          <div className="hc5-nearby">{npcStage.npcs.map(n=><button key={n.bot_id} onClick={()=>openBot(n.bot_id)}><IslandPortrait id={n.bot_id} name={n.name} size={42}/><span>{n.name}</span></button>)}</div>
        </section>
        <section className="hc5-panel hc5-action"><div className="hc5-section-head"><h2><Sparkles size={18}/> 今日行動</h2></div>
          {readyToday&&nodes.find(n=>n.gap)?<><button className="hc5-free-card" onClick={()=>openGap(nodes.find(n=>n.gap).gap)}><span>✦</span><div><b>Free</b><small>{nodes.find(n=>n.gap).gap.start} – {nodes.find(n=>n.gap).gap.end}</small></div><ChevronRight size={18}/></button><button className="hc5-text-button" onClick={blankEvening}>今晚留空</button></>:<p className="hc5-empty">{readyToday?'今天沒有可推薦的長空檔。':'行程尚未同步。'}</p>}
          {brief[0]&&<button className="hc5-text-button" onClick={()=>setFeature({title:'今日小報',lines:brief})}>閱讀今日小報 ›</button>}
        </section></aside>
      </div>
    </>}
    {mode==='week'&&<div className="hc5-week-layout">

      <WeekHighlights days={highlights} today={today} onSelect={day=>setDetail({title:formatMdWeek(day.date)+'・每日重點',weekDay:day})}/>
      <section className="hc5-panel hc5-world-card"><div className="hc5-section-head"><h2>本週足跡</h2></div>
        {mapLabel&&<p className="hc5-region-label">{mapLabel}{scope.length>0&&<small>（含指定區域）</small>}</p>}
        {generatedWeekArt?<><div className="hc5-bot-map"><img src={generatedWeekArt} alt="Grok Bot 生成的本週足跡示意圖"/></div><div className="hc5-city-chips">{displayPlaces.map(p=><button key={p.key} className="hc5-btn" onClick={()=>openCity(p)}><MapPin size={14}/>{p.city}</button>)}</div></>
          :northIllustration(mapPoints)?<NorthAdventureArt points={mapPoints} places={displayPlaces} onSelect={openCity}/>
          :mapPoints.length?<WorldAtlas places={displayPlaces} scope={scope.length?mapPoints:[]} compact onSelect={openCity}/>:<div className="hc5-map-pending"><WeekArt art={3}/><span>{logsReady?'尚未記錄城市，記下一站即可解鎖足跡。':'正在同步足跡…'}</span></div>}
        <div className="hc5-world-bottom"><button className="hc5-mymaps-link" onClick={()=>setAtlasAll(true)}><b>累積世界足跡</b><span>Google My Maps <ExternalLink size={13}/></span></button>
          {scope.length>0&&<button className="hc5-text-button" onClick={clearWeekScope}>恢復自動縮放</button>}
          <small>{!logsReady?'紀錄尚未同步':weeklyLogs.filter(l=>!geoOfRecord(l)).length>0?weeklyLogs.filter(l=>!geoOfRecord(l)).length+' 筆未標註城市':''}</small>
        </div>
      </section>
      <section className="hc5-panel hc5-experiences"><div className="hc5-section-head"><h2>個人體驗解鎖</h2><button className="hc5-text-button" aria-label="開啟本週體驗圖鑑" onClick={()=>setDetail({title:'本週體驗圖鑑',rows:memories})}><ChevronRight size={20}/></button></div>
        <div className="hc5-experience-grid">{experienceGroups.map(g=><button className={'hc5-unlock'+(g.items.length?' unlocked':'')} key={g.id} onClick={()=>setDetail({title:g.name+'圖鑑',rows:g.items})}><WeekArt art={g.art}/><span><b>{g.name}</b><small>{!logsReady?'—':g.items.length+' 項'}</small></span><ChevronRight size={14}/></button>)}</div>
      </section>
      <section className="hc5-panel hc5-explore"><div className="hc5-section-head"><h2>探索推薦</h2></div>
        {exploration.length?<div className="hc5-explore-list">{exploration.map(r=><article key={r.id}><WeekArt art={sceneArt(r)} className="hc5-explore-art"/><div><b>{r.title}</b><small>{r.minutes} 分{r.source==='rule'?'・靈感':''}</small></div><button className="hc5-btn primary" disabled={wishBusy} onClick={()=>persistWish(r)}>＋ 許願</button></article>)}</div>:<p className="hc5-empty">{reviewWeek!==weekStart?'回到本週查看探索推薦。':'暫無探索推薦，等 Bot 更新或行程同步。'}</p>}
      </section>
      <section className="hc5-panel hc5-journal"><div className="hc5-section-head"><h2>生活紀錄</h2><button className="hc5-text-button" onClick={()=>setDetail({title:'本週生活紀錄',rows:weeklyLogs})}>{logsReady?weeklyLogs.length+' 筆 ›':'›'}</button></div>
        <div className="hc5-record-buttons">{[['text',Pencil,'個人感受'],['photo',Camera,'照片'],['voice',Mic,'語音']].map(([kind,Icon,label])=><button key={kind} onClick={()=>setRecord(kind)}><Icon size={22}/>{label}</button>)}</div>
      </section>
    </div>}
    {atlasAll&&mode==='week'&&<MyMapsPanel places={allPlaces} ready={logsReady} onSelect={openCity} onClose={()=>setAtlasAll(false)}/>}
    {mode==='calendar'&&<section className="hc5-panel hc5-calendar"><div className="hc5-section-head hc5-calendar-head"><h2><CalendarDays size={18}/> 行事曆</h2><div><button className="hc5-icon" aria-label="上週" onClick={()=>setCalStart(s=>addDays(s,-7))}><ChevronLeft size={19}/></button><b>{rangeLabel(calStart)}</b><button className="hc5-icon" aria-label="下週" onClick={()=>setCalStart(s=>addDays(s,7))}><ChevronRight size={19}/></button><button className="hc5-btn" onClick={()=>setCalStart(weekStart)}>本週</button></div></div>
      {!calReady&&<p className="hc5-empty">行程同步中或無法取得完整資料；未確認空檔不會標為 Free。</p>}
      <div className="hc5-cal-legend"><span data-d="personal">個人</span><span data-d="family">家庭</span><span data-d="work">本業</span><span data-d="side">副業</span><span>Free 空檔</span></div>
      <WeekTimeGrid days={calendarDays} rowsOnDate={calRows} today={today} onPickDay={setPickedDay} ready={calReady}/>
    </section>}
    {questOpen&&<Modal title="今日任務書" wide onClose={()=>setQuestOpen(false)}>
      <div className="hc5-quest-tabs">{[['today','今日任務'],['all','許願／支線'],['done','已完成']].map(([key,label])=><button className={key===questFilter?'active':''} onClick={()=>setQuestFilter(key)} key={key}>{label}</button>)}</div>
      {questFilter==='today'?<>
        <div className="hc5-quest-summary"><ScrollText size={26}/><div><b>主線任務</b><small>逾期 {questCountLabel(mainQuest.overdue.length,mainTasks.status)} 項・今日 {questCountLabel(mainQuest.today.length,mainTasks.status)} 項</small></div><button className="hc5-icon hc5-quest-reload" title="重新同步待辦" aria-label="重新同步待辦" onClick={loadMainTasks}><RefreshCw size={17}/></button></div>
        {mainTasks.status==='loading'&&<p className="hc5-empty" role="status">正在同步待辦事項…</p>}
        {mainTasks.status==='partial'&&<p className="hc5-quest-warning" role="status">部分看板尚未同步，僅顯示已讀取的待辦。</p>}
        {mainTasks.status==='error'&&<p className="hc5-quest-warning" role="status">{mainTasks.rows.length?'待辦同步失敗，以下為上次讀取的資料。':'暫時無法取得待辦，請重新同步。'}</p>}
        <MainQuestGroup kind="overdue" rows={mainQuest.overdue} taskStatus={mainTasks.status}/>
        <MainQuestGroup kind="today" rows={mainQuest.today} taskStatus={mainTasks.status}/>
        <section className="hc5-main-quest-group schedule"><h3>今日行程</h3><div className="hc5-quest-events">{importantTodayEvents(todayEvents).map(e=><div key={e.id}><CalendarDays size={18}/><span>{e.start||'全天'}</span><b>{e.title}</b></div>)}</div>{!readyToday?<p className="hc5-empty">行程尚未同步</p>:!importantTodayEvents(todayEvents).length&&<p className="hc5-empty">沒有重要行程</p>}</section>
      </>:<>
        <div className="hc5-quest-summary"><ScrollText size={26}/><div><b>{questFilter==='done'?'許願／支線完成紀錄':'許願／支線任務'}</b><small>{openTasks.length} 項待完成・{doneToday.length} 項今日完成{wishOffline?'・本機資料':''}</small></div></div>
        <div className="hc5-task-list">{(questFilter==='done'?wishes.filter(w=>w.completed||w.status==='done'):openTasks).map(w=><article key={w.id}><label><input type="checkbox" checked={!!w.completed||w.status==='done'} disabled={!!questBusy} onChange={e=>toggleQuest(w,e.target.checked)}/><span><b>{w.title}</b><small>{w.remote?'已同步':'本機'} · {w.minutes||45} 分鐘</small></span></label><button className="hc5-text-button" disabled={!!questBusy} onClick={()=>removeTask(w)}>移除</button></article>)}</div>
        {status&&<p role="status">{status}</p>}
        {questFilter==='all'&&<form className="hc5-wish" onSubmit={e=>{e.preventDefault();persistWish()}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="新增支線／許願" maxLength={80}/><button className="hc5-btn primary" disabled={wishBusy||!input.trim()}>新增</button></form>}
      </>}
    </Modal>}
    {record&&<Modal title="記下本週生活" onClose={()=>setRecord(null)}><RecordForm date={reviewEnd} today={today} weekStart={reviewWeek} maxDate={reviewEnd} initialKind={record} onSave={savedMemory} onClose={()=>setRecord(null)}/></Modal>}
    {detail&&<Modal title={detail.title} onClose={()=>setDetail(null)} wide>{detail.weekDay?<><MemoryRows rows={detail.weekDay.rows}/><section className="hc5-main-quest-group schedule"><h3>當日行程（非完成紀錄）</h3><div className="hc5-quest-events">{detail.weekDay.notable.map(e=><div key={e.id}><CalendarDays size={18}/><span>{e.start||'全天'}</span><b>{e.title}</b></div>)}</div>{!detail.weekDay.ready&&<p className="hc5-empty">行程尚未完整同步</p>}</section></>:detail.event?<div className="hc5-detail-event"><b>{detail.event.start} – {detail.event.end}</b><p>{detail.event.location||landmarkById(detail.event.landmark).name}</p></div>:<MemoryRows rows={detail.rows||[]}/>}</Modal>}
    {pickedDay&&<Modal title={formatMdWeek(pickedDay)+'・時間明細'} onClose={()=>setPickedDay(null)} wide><div className="hc5-day-rows">{[...selectedDayRows.map(e=>({time:e.start||'',event:e})),...selectedGaps.map(g=>({time:g.start,gap:g}))].sort((a,b)=>a.time.localeCompare(b.time)).map(r=>r.event?<div key={r.event.id}><time>{r.event.allDay?'全天':r.event.start+'–'+r.event.end}</time><b>{r.event.title}</b></div>:<div className="free" key={r.gap.id}><time>{r.gap.start}–{r.gap.end}</time><b>Free · {r.gap.minutes} 分鐘</b>{canRecommend(r.gap)&&<button className="hc5-btn" onClick={()=>openGap(r.gap)}>安排</button>}</div>)}</div>{!calReady&&<p>資料尚未同步。</p>}</Modal>}
    {gap&&<Modal title={gap.start+'–'+gap.end+'・Free'} onClose={()=>setGap(null)}><div className="hc5-recommend-list">{[...openTasks,...recs.filter(r=>!r.date||r.date===gap.date)].filter(r=>r.minutes<=gap.minutes).slice(0,8).map((r,i)=><button key={r.id||i} onClick={()=>chooseRec(r)}><span>{landmarkById(r.landmark).short}</span><b>{r.title}</b><small>{r.minutes} 分鐘</small><ChevronRight size={18}/></button>)}{![...openTasks,...recs.filter(r=>!r.date||r.date===gap.date)].some(r=>r.minutes<=gap.minutes)&&<p className="hc5-empty">沒有符合時段的許願或推薦，可保留空檔。</p>}</div></Modal>}
    <ApproveDialog draft={approve} busy={approveBusy} error={approveError} success={approveSuccess} onConfirm={confirmApprove} onCancel={()=>{setApprove(null);setApproveSuccess(null)}}/>
    {feature&&<FeatureCard {...feature} onClose={()=>setFeature(null)}/>}
    {status&&!questOpen&&<div className="hc5-status" role="status">{status}<button onClick={()=>setStatus('')} aria-label="關閉訊息">×</button></div>}
    {xpToast&&<div className="hc-xptoast" role="status">{xpToast}</div>}
    {mobile&&<nav className="hc5-bottom" aria-label="HY City 底部導覽">{CITY_TABS.map((tab,i)=>{const Icon=[Sun,Compass,CalendarDays][i];return <button key={tab.id} className={tab.id===mode?'active':''} onClick={()=>changeMode(tab.id)}><Icon size={20}/>{tab.label}</button>})}<button onClick={()=>setMore(true)}><BookOpen size={20}/>更多</button></nav>}
    {more&&<Modal title="更多" onClose={()=>setMore(false)}><div className="hc5-more">{MORE_LINKS.map(l=><Link key={l.to} to={l.to}>{l.label} ›</Link>)}</div></Modal>}
  </div>
}
