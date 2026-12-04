// base-v2.jpg 原圖 1280×720；以下百分比依六間房間可見地板量測。
export const imageSize={width:1280,height:720};
// 顯示時裁掉底圖四周空白（百分比，原圖內容邊界約 12.4–88.0% × 5.4–96.0%；左右各再裁進約 1.1%（只切到 K100／K300 外牆邊緣，不影響房名與小人））。房名與小人仍用原圖百分比座標，由 .ko-canvas 一起放大。
export const crop={x:13.5,y:4,w:73,h:92};
export const rooms=[
 {key:'k000',label:'K000 組長室',labelX:45,labelY:13,polygon:[[36,8],[48,4],[55,12],[55,29],[44,37],[35,25]]},
 {key:'k100',label:'K100 系統',labelX:27,labelY:28,polygon:[[13,29],[33,19],[45,34],[45,62],[33,79],[13,57]]},
 {key:'k200',label:'K200 AI',labelX:47,labelY:49,polygon:[[36,49],[49,38],[60,50],[60,68],[48,79],[35,65]]},
 {key:'k300',label:'K300 製程',labelX:76,labelY:39,polygon:[[66,39],[77,29],[87,39],[87,62],[76,71],[65,58]]},
 {key:'meeting',label:'會議室',labelX:64,labelY:18,polygon:[[55,18],[62,11],[73,20],[73,39],[64,47],[54,35]]},
 {key:'lounge',label:'娛樂室',labelX:56,labelY:69,polygon:[[46,67],[60,55],[72,71],[72,87],[54,96],[44,81]]}
];
// 預設站位依部門：950157 在 K000 組長室，CW／Tiffany 在 K100，Frank 在 K200，Terry 在 K300；娛樂室預設沒有人。
// 同房兩人座標錯開，且都落在該房 polygon 內（測試用 pointInPolygon 驗證）。
// room／x／y 是預設站位；有待你確認時改站會議室（meetingSeat），由 koffice-model.mjs 的 kPeopleView 依 Office 狀態（只讀）決定。
// avatar＝public/avatars/{avatar}.png：地圖小人直接用這張頭像（同 AI 軍團卡、Life 島 3D 角色的造型，不另畫）。body 色＝Life 島 BOT_COLORS 的藍（依 Grok Bot 側邊欄頭像，五人同一個藍）；glyph 是名牌符號（950157／Tiffany／Frank 圓潤軟糖＝●，CW 傾斜方＝■，Terry 星形＝✶）。
export const people=[
 {key:'950157',avatar:'p950157',name:'950157',dept:'K000',room:'k000',x:46,y:23,meetingSeat:{x:60,y:26},body:'#2d85f7',glyph:'●',status:'wait'},
 {key:'cw',avatar:'cw',name:'CW',dept:'K100',room:'k100',x:22,y:44,meetingSeat:{x:64,y:31},body:'#2d85f7',glyph:'■',status:'wait'},
 {key:'tiffany',avatar:'tiffany',name:'Tiffany',dept:'K100',room:'k100',x:31,y:52,meetingSeat:{x:67,y:25},body:'#2d85f7',glyph:'●',status:'wait'},
 {key:'frank',avatar:'frank',name:'Frank',dept:'K200',room:'k200',x:48,y:58,meetingSeat:{x:59,y:31},body:'#2d85f7',glyph:'●',status:'wait'},
 {key:'terry',avatar:'terry',name:'Terry',dept:'K300',room:'k300',x:76,y:50,meetingSeat:{x:68,y:32},body:'#2d85f7',glyph:'✶',status:'wait'}
];
export function pointInPolygon(x,y,polygon){let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
