import { useEffect, useState } from 'react'
import { MapPin } from 'lucide-react'
import { authHeaders } from '../auth'
import { fetchMapBlob } from './mapBlob.mjs'
import { isoWeekKey } from './isoWeek.mjs'
import { northIllustration } from './weeklyAdventure.mjs'

const base=import.meta.env.BASE_URL+'hy-city/weekly/'
export function WeekArt({art,className='',label='情境示意圖'}){
  // A 4x2 atlas: each cell is square, clipped by the parent at the desired aspect.
  return <span aria-label={label} role="img" className={'hc5-theme-art '+className} style={{'--art-x':art%4,'--art-y':Math.floor(art/4)}}><img aria-hidden="true" src={base+'scenes.webp'} alt="" draggable={false}/></span>
}
export function useWeeklyArt(week,enabled,refresh){
  const [state,setState]=useState({week:'',url:''})
  useEffect(()=>{
    if(!enabled)return
    let alive=true,url=''
    setState({week,url:''})
    fetchMapBlob({kind:'weekly',week:isoWeekKey(week),base:import.meta.env.VITE_API_BASE||'',headers:authHeaders()}).then(r=>{
      if(!alive)return
      if(r.ok&&r.blob?.type?.startsWith('image/'))url=URL.createObjectURL(r.blob)
      setState({week,url})
    }).catch(()=>{if(alive)setState({week,url:''})})
    return()=>{alive=false;if(url)URL.revokeObjectURL(url)}
  },[week,enabled,refresh])
  return enabled&&state.week===week?state.url:''
}
export function NorthAdventureArt({points,places,onSelect}){
  const layout=northIllustration(points)
  if(!layout)return null
  const {left,top,size,anchors}=layout
  return <div className="hc5-north-art" role="group" aria-label="北台灣足跡情境示意圖（非導航地圖）">
    <img src={base+'north-taiwan.webp'} alt="北台灣像素風區域示意圖" style={{width:100/size+'%',left:-left/size*100+'%',top:-top/size*100+'%'}}/>
    {anchors.map(p=>{
      const place=places.find(v=>v.city===p.city&&v.country==='台灣')
      const pos={left:p.x*100+'%',top:p.y*100+'%'}
      const marker=<><MapPin size={20} fill={place?'#f5c45e':'#f5ebd4'} stroke="#78623e"/><b>{p.city}</b></>
      return place?<button key={p.city} className="hc5-adventure-pin" style={pos} onClick={()=>onSelect(place)} aria-label={p.city+'，'+place.items.length+'筆體驗'}>{marker}</button>:<span key={p.city} className="hc5-adventure-pin preview" style={pos} title="指定範圍，尚無城市紀錄">{marker}</span>
    })}
  </div>
}
