import { useMemo } from 'react'
import { LAND } from './geoLand.mjs'
import { mapBounds, atlasViewportPoints } from './gameRules.mjs'

export default function WorldAtlas({ places, onSelect, all=false, scope=[], compact=false }) {
  const viewport=useMemo(()=>atlasViewportPoints(places,all,scope),[places,all,scope])
  const bounds=useMemo(()=>mapBounds(viewport),[viewport])
  const contextual=!all&&(scope.length>0||places.length===0)?viewport.filter(p=>!places.some(v=>v.city===p.city&&v.country===p.country)):[]
  const W=660,H=400
  const project=(lng,lat)=>[(lng-bounds.west)/(bounds.east-bounds.west)*W,(bounds.north-lat)/(bounds.north-bounds.south)*H]
  const paths=useMemo(()=>LAND.filter(poly=>{
    const lons=poly[0].map(p=>p[0]),lats=poly[0].map(p=>p[1])
    return Math.max(...lons)>=bounds.west&&Math.min(...lons)<=bounds.east&&Math.max(...lats)>=bounds.south&&Math.min(...lats)<=bounds.north
  }).map(poly=>poly.map(ring=>ring.map(([x,y],i)=>{const [px,py]=project(x,y);return (i?'L':'M')+px.toFixed(1)+','+py.toFixed(1)}).join('')+'Z').join('')),[bounds])
  const label=(!all&&scope.length?scope:places.length?places:viewport).map(p=>p.city).join('・')||'尚未記錄地點'
  const rangeLabel=!all&&(scope.length?'指定顯示範圍':!places.length?'區域預覽':'')
  const noRecords=places.length===0
  return <div className="hc5-atlas">
    {!compact&&<div className="hc5-atlas-top"><span>🧭 {all?'累積世界圖鑑':'本週足跡'}</span><span>{rangeLabel||places.length+' 座城市'}</span></div>}
    <div className="hc5-map-art">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label+'，'+(rangeLabel||'依真實紀錄範圍縮放')}>
        <defs><pattern id="hc5-waves" width="40" height="34" patternUnits="userSpaceOnUse"><path d="M7 18q5-5 10 0t10 0" stroke="#edf8ee" strokeWidth="1.6" fill="none" opacity=".45"/></pattern><filter id="hc5-landshadow"><feDropShadow dx="0" dy="4" stdDeviation="2" floodColor="#679fa3" floodOpacity=".4"/></filter>
          <pattern id="hc5-storyland" width="152" height="124" patternUnits="userSpaceOnUse">
            <path d="M35 92q18-22 38 0t39-1" fill="none" stroke="#b5ca96" strokeWidth="1.5" opacity=".6"/>
            <g transform="translate(14 18)" opacity=".71"><ellipse cx="18" cy="28" rx="18" ry="5" fill="#b2c98c"/>
              <path d="M0 27L15 4 29 27Z" fill="#91af7f" stroke="#83a175" strokeWidth="1.2"/><path d="M12 27L30 1 48 27Z" fill="#a3bb8c" stroke="#8daa7c" strokeWidth="1.2"/><path d="M23 10L30 1 37 10 31 8 27 13Z" fill="#f4efd8"/></g>
            <g transform="translate(92 69)" opacity=".78"><ellipse cx="11" cy="24" rx="13" ry="4" fill="#bad09c"/><rect x="9" y="16" width="4" height="8" rx="1" fill="#b39a72"/><path d="M11 0L0 16H6L3 20H19L16 16H22Z" fill="#8fac76" stroke="#7d9c68" strokeWidth="1"/></g>
            <g transform="translate(117 75) scale(.72)" opacity=".6"><rect x="9" y="16" width="4" height="8" fill="#b39a72"/><path d="M11 0L0 16H6L3 20H19L16 16H22Z" fill="#9bb784" stroke="#7d9c68"/></g>
            <circle cx="78" cy="35" r="2" fill="#f4e0a7"/><circle cx="85" cy="40" r="1.8" fill="#f4e0a7"/>
          </pattern>
        </defs>
        <rect width={W} height={H} fill="#a9d3d5"/><rect width={W} height={H} fill="url(#hc5-waves)"/>
        <g filter="url(#hc5-landshadow)">{paths.map((d,i)=><path key={i} d={d} fill="#d9e5b5" stroke="#a4b893" strokeWidth="2" fillRule="evenodd"/>)}</g>
        <g opacity=".72" pointerEvents="none">{paths.map((d,i)=><path key={i} d={d} fill="url(#hc5-storyland)" fillRule="evenodd"/>)}</g>
        {contextual.map(p=>{const [x,y]=project(p.lng,p.lat);return <g key={p.country+'/'+p.city}><circle cx={x} cy={y} r="6" fill="#f7f2dc" stroke="#91a884" strokeWidth="2"/><rect x={Math.max(2,Math.min(W-84,x-41))} y={Math.max(4,y-35)} width="82" height="23" rx="10" fill="#f5f1dc" stroke="#c2c9a5"/><text x={Math.max(43,Math.min(W-43,x))} y={Math.max(20,y-19)} fontSize="15" fontWeight="600" textAnchor="middle" fill="#607459">{p.city}</text></g>})}
        {places.map(p=>{const [x,y]=project(p.lng,p.lat);return <g key={p.key} role="button" tabIndex={0} aria-label={p.city+' '+p.items.length+'筆紀錄'} onClick={()=>onSelect(p)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(p)}}} className="hc5-geo-pin">
          <ellipse cx={x} cy={y+6} rx="16" ry="6" fill="#7a8568" opacity=".35"/>
          <circle cx={x} cy={y-8} r="18" fill="#f6e0a2" stroke="#fff7dc" strokeWidth="5"/><circle cx={x} cy={y-8} r="16" fill="none" stroke="#d3ad5e" strokeWidth="1"/><path d={`M${x-10} ${y-7}l10-9 10 9v9h-20z`} fill="#d29159" stroke="#8d744f" strokeWidth="1.5"/>
          <rect x={x-3} y={y-4} width="6" height="6" fill="#fff2c5"/><path d={`M${x-10} ${y-7}l10-9 10 9`} fill="none" stroke="#fff2c5" strokeWidth="1.1"/>
          <rect x={Math.max(3,Math.min(W-90,x-44))} y={Math.max(5,y-55)} width="88" height="22" rx="10" fill="#fff8e4" stroke="#cbb57b"/>
          <text x={Math.max(47,Math.min(W-46,x))} y={Math.max(20,y-40)} fontSize="13" fontWeight="700" textAnchor="middle" fill="#635333">{p.city} ×{p.items.length}</text>
        </g>})}
      </svg>
      <div className="hc5-compass" aria-hidden="true">✧<small>N</small></div>
      {all&&noRecords&&<div className="hc5-map-empty">記下一站，點亮第一座城市</div>}
    </div>
    {!compact&&<div className="hc5-atlas-caption">{label}{!all&&noRecords?' · 尚無城市標註紀錄':''}</div>}
  </div>
}
