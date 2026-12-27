import { useMemo } from 'react'
import { LAND } from './geoLand.mjs'
import { mapBounds, GEO_CITIES } from './gameRules.mjs'

export default function WorldAtlas({ places, onSelect, all=false }) {
  const bounds=useMemo(()=>mapBounds(places),[places])
  const W=660,H=400
  const project=(lng,lat)=>[(lng-bounds.west)/(bounds.east-bounds.west)*W,(bounds.north-lat)/(bounds.north-bounds.south)*H]
  const inView=p=>p.lng>=bounds.west&&p.lng<=bounds.east&&p.lat>=bounds.south&&p.lat<=bounds.north
  const paths=useMemo(()=>LAND.filter(poly=>{
    const lons=poly[0].map(p=>p[0]),lats=poly[0].map(p=>p[1])
    return Math.max(...lons)>=bounds.west&&Math.min(...lons)<=bounds.east&&Math.max(...lats)>=bounds.south&&Math.min(...lats)<=bounds.north
  }).map(poly=>poly.map(ring=>ring.map(([x,y],i)=>{const [px,py]=project(x,y);return (i?'L':'M')+px.toFixed(1)+','+py.toFixed(1)}).join('')+'Z').join('')),[bounds])
  const label=places.length? [...new Set(places.map(p=>p.city))].join('・'):'尚未記錄地點'
  return <div className="hc5-atlas">
    <div className="hc5-atlas-top"><span>🧭 {all?'累積世界圖鑑':'本週足跡'}</span><span>{places.length} 座城市</span></div>
    <div className="hc5-map-art">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label+'，依真實紀錄範圍縮放'}>
        <defs><pattern id="hc5-waves" width="40" height="34" patternUnits="userSpaceOnUse"><path d="M7 18q5-5 10 0t10 0" stroke="#edf8ee" strokeWidth="1.6" fill="none" opacity=".45"/></pattern><filter id="hc5-landshadow"><feDropShadow dx="0" dy="4" stdDeviation="2" floodColor="#679fa3" floodOpacity=".4"/></filter></defs>
        <rect width={W} height={H} fill="#a9d3d5"/><rect width={W} height={H} fill="url(#hc5-waves)"/>
        <g filter="url(#hc5-landshadow)">{paths.map((d,i)=><path key={i} d={d} fill="#d9e5b5" stroke="#a4b893" strokeWidth="2" fillRule="evenodd"/>)}</g>
        {GEO_CITIES.filter(p=>inView(p)&&!places.some(v=>v.city===p.city)&&bounds.east-bounds.west<5).map(p=>{const [x,y]=project(p.lng,p.lat);return <g key={p.city} opacity=".7"><circle cx={x} cy={y} r="3" fill="#a5ab84"/><text x={x+6} y={y-5} fontSize="11" fill="#62725c">{p.city}</text></g>})}
        {places.map(p=>{const [x,y]=project(p.lng,p.lat);return <g key={p.key} role="button" tabIndex={0} aria-label={p.city+' '+p.items.length+'筆紀錄'} onClick={()=>onSelect(p)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(p)}}} className="hc5-geo-pin">
          <ellipse cx={x} cy={y+6} rx="16" ry="6" fill="#7a8568" opacity=".35"/>
          <circle cx={x} cy={y-8} r="18" fill="#f6e0a2" stroke="#fff7dc" strokeWidth="5"/><path d={`M${x-10} ${y-7}l10-9 10 9v9h-20z`} fill="#d29159" stroke="#8d744f" strokeWidth="1.5"/>
          <rect x={x-3} y={y-4} width="6" height="6" fill="#fff2c5"/>
          <rect x={Math.max(3,Math.min(W-90,x-44))} y={Math.max(5,y-55)} width="88" height="22" rx="10" fill="#fff8e4" stroke="#cbb57b"/>
          <text x={Math.max(47,Math.min(W-46,x))} y={Math.max(20,y-40)} fontSize="13" fontWeight="700" textAnchor="middle" fill="#635333">{p.city} ×{p.items.length}</text>
        </g>})}
      </svg>
      <div className="hc5-compass" aria-hidden="true">✧<small>N</small></div>
      {!places.length&&<div className="hc5-map-empty">記下一站，點亮第一座城市</div>}
    </div>
    <div className="hc5-atlas-caption">{label}</div>
  </div>
}
