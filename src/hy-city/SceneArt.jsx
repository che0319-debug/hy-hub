// 非新竹場景的等角像素繪本。座標對齊 scenes.mjs 的百分比站位。

function IsoBox({ x, y, w, d, h, top, left, right, stroke = '#6B4A2A' }) {
  const hw = w / 2
  const hd = d / 2
  return (
    <g stroke={stroke} strokeWidth="0.35" strokeLinejoin="round">
      <polygon points={`${x},${y - h} ${x + hw},${y - h + hd} ${x},${y - h + d} ${x - hw},${y - h + hd}`} fill={top} />
      <polygon points={`${x - hw},${y - h + hd} ${x},${y - h + d} ${x},${y + d} ${x - hw},${y + hd}`} fill={left} />
      <polygon points={`${x + hw},${y - h + hd} ${x},${y - h + d} ${x},${y + d} ${x + hw},${y + hd}`} fill={right} />
    </g>
  )
}

function Windows({ x, y, cols = 2, rows = 3, color = '#F6E7B8' }) {
  const cells = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(<rect key={`${r}-${c}`} x={x + c * 2.4} y={y + r * 2.6} width="1.5" height="1.6" fill={color} />)
    }
  }
  return <g>{cells}</g>
}

function Tree({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-1.4" y="7" width="2.8" height="8" fill="#8A6238" />
      <polygon points="0,-11 9,6 -9,6" fill="#6F9A62" />
      <polygon points="0,-5 8,9 -8,9" fill="#7E9F77" />
    </g>
  )
}

function Ground({ fill = '#E7F0D8', road = '#E6D3B0' }) {
  return (
    <>
      <rect width="100" height="100" fill="#F4EFE4" />
      <ellipse cx="50" cy="56" rx="47" ry="36" fill={fill} />
      <path d="M8 78 C 28 70, 48 82, 72 74 S 96 70, 98 78" fill="none" stroke={road} strokeWidth="5.5" />
      <path d="M18 30 C 34 42, 50 36, 66 48 S 84 62, 90 70" fill="none" stroke={road} strokeWidth="4.2" />
    </>
  )
}

function TaipeiArt() {
  return (
    <g>
      <Ground fill="#E6E4DC" road="#D9CBB0" />
      <rect x="0" y="84" width="100" height="7" fill="#B7B1A6" />
      <rect x="4" y="86.2" width="92" height="1.4" fill="#F2E8D5" />
      <IsoBox x={22} y={72} w={30} d={12} h={9} top="#F7F0E2" left="#D8C4A4" right="#C4B090" />
      <rect x="10" y="64" width="24" height="2.4" fill="#7E9F77" />
      <rect x="14" y="67" width="16" height="5" fill="#EFE6D4" />
      <IsoBox x={34} y={40} w={16} d={12} h={18} top="#F3EBDD" left="#D9C8AE" right="#C4B396" />
      <Windows x={29} y={28} cols={2} rows={3} />
      <IsoBox x={68} y={34} w={18} d={14} h={30} top="#D7E6F4" left="#8AA4BE" right="#6E8AA6" />
      <Windows x={62.5} y={16} cols={3} rows={5} color="#F4F8FC" />
      <rect x="66" y="8" width="2.2" height="7" fill="#E0A04A" />
      <IsoBox x={48} y={50} w={22} d={14} h={13} top="#F2E8D5" left="#D2C2A6" right="#BBA98C" />
      <rect x="41" y="40" width="14" height="5" fill="#7E9F77" />
      <IsoBox x={76} y={74} w={16} d={12} h={11} top="#F3D7C4" left="#D7A888" right="#C49274" />
      <rect x="71" y="66" width="10" height="3" fill="#C45A3A" />
      <path d="M6 90 C 14 80, 20 78, 22 74" fill="none" stroke="#E0A04A" strokeWidth="1.3" strokeDasharray="1.6 1.2" />
      <Tree x={11} y={50} s={0.85} />
      <Tree x={90} y={46} />
      <Tree x={56} y={84} s={0.75} />
    </g>
  )
}

function YunlinArt() {
  return (
    <g>
      <Ground fill="#E5F0C8" road="#D8C79A" />
      <ellipse cx="76" cy="46" rx="20" ry="12" fill="#D5E39A" />
      <ellipse cx="80" cy="50" rx="13" ry="7" fill="#C9DA86" />
      <path d="M62 44 H90 M64 48 H88 M66 52 H86" stroke="#B7C96E" strokeWidth="0.6" />
      <IsoBox x={34} y={44} w={28} d={16} h={11} top="#C45A3A" left="#A84830" right="#8E3C28" />
      <IsoBox x={34} y={46} w={16} d={10} h={7} top="#F2E8D5" left="#E0D0B4" right="#CDBEA0" />
      <rect x="30" y="40" width="8" height="5" fill="#8A6238" />
      <IsoBox x={52} y={60} w={16} d={9} h={3.2} top="#E8C98A" left="#C4A060" right="#A88848" />
      <rect x="47" y="57" width="10" height="1.4" fill="#FFF8EE" />
      <path d="M26 84 C 36 76, 50 82, 62 74" fill="none" stroke="#CDB892" strokeWidth="3.2" />
      <Tree x={14} y={34} />
      <Tree x={90} y={32} s={1.1} />
      <Tree x={16} y={70} s={0.8} />
      <circle cx="84" cy="16" r="6.5" fill="#F6D98A" />
    </g>
  )
}

function TravelArt() {
  return (
    <g>
      <Ground fill="#DCECD4" road="#D9CBB0" />
      <polygon points="6,50 28,16 50,50" fill="#8AAA78" />
      <polygon points="20,50 40,20 60,50" fill="#7E9F77" />
      <polygon points="24,28 28,16 32,28" fill="#F4EFE4" />
      <ellipse cx="54" cy="42" rx="11" ry="6.5" fill="#9ED0D8" />
      <ellipse cx="54" cy="41" rx="7.5" ry="4" fill="#D7F4F6" />
      <IsoBox x={76} y={46} w={16} d={12} h={15} top="#F2E8D5" left="#D8C8AE" right="#C4B496" />
      <rect x="70" y="34" width="12" height="5" fill="#7E9F77" />
      <path d="M0 76 Q 25 68 50 78 T 100 74 L 100 100 L 0 100 Z" fill="#8FCBD4" />
      <path d="M0 80 Q 30 74 55 82 T 100 78" fill="none" stroke="#F4EFE4" strokeWidth="1.3" />
      <IsoBox x={68} y={78} w={16} d={10} h={10} top="#E8C9A0" left="#C4A078" right="#A88860" />
      <Tree x={12} y={58} s={0.8} />
      <Tree x={90} y={56} />
    </g>
  )
}

function AirportArt() {
  return (
    <g>
      <Ground fill="#E6E2D8" road="#D0CBC0" />
      <rect x="6" y="72" width="88" height="16" rx="2" fill="#8E949A" />
      <rect x="10" y="78.5" width="80" height="2" fill="#F2E8D5" />
      <rect x="14" y="74" width="4" height="1.2" fill="#F6D98A" />
      <rect x="24" y="74" width="4" height="1.2" fill="#F6D98A" />
      <IsoBox x={26} y={46} w={22} d={12} h={12} top="#F6EFE2" left="#D8CCB6" right="#C4B8A2" />
      <Windows x={20} y={38} cols={3} rows={2} />
      <IsoBox x={52} y={42} w={26} d={14} h={16} top="#D5E4F2" left="#8AA4BE" right="#6E8AA6" />
      <rect x="42" y="28" width="20" height="4" fill="#7E9F77" />
      <Windows x={45} y={34} cols={4} rows={2} color="#F4F8FC" />
      <path d="M16 88 C 40 70, 62 40, 88 20" fill="none" stroke="#E0A04A" strokeWidth="1.5" strokeDasharray="2 1.4" />
      <g transform="translate(80 26) rotate(-28)">
        <ellipse cx="0" cy="0" rx="9" ry="2.4" fill="#F4F0E6" stroke="#6B4A2A" strokeWidth="0.3" />
        <polygon points="-2,-1 7,-7 4.5,-1" fill="#D5E4F2" />
        <polygon points="-1,1 -7,6 -3.2,1" fill="#C4B496" />
        <rect x="-1" y="-0.6" width="3" height="1.2" fill="#8AA4BE" />
      </g>
      <Tree x={10} y={58} s={0.7} />
      <Tree x={92} y={54} s={0.7} />
    </g>
  )
}

export default function SceneArt({ sceneId }) {
  return (
    <svg className="hc-map-art" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {sceneId === 'taipei' && <TaipeiArt />}
      {sceneId === 'yunlin' && <YunlinArt />}
      {sceneId === 'travel' && <TravelArt />}
      {sceneId === 'airport' && <AirportArt />}
    </svg>
  )
}
