// K組總覽的房間與人員名冊（3D 場景與 kPeopleView 共用）。平面圖已移除，這裡不再有底圖座標。
// 房間鍵與 src/koffice3d/layout.js 的 ROOMS 相同；3D 座位與會議座位在 layout.js。
export const rooms=[
 {key:'k000',label:'K000 組長室'},
 {key:'k100',label:'K100 系統'},
 {key:'k200',label:'K200 AI'},
 {key:'k300',label:'K300 製程'},
 {key:'meeting',label:'會議室'},
 {key:'lounge',label:'娛樂室'}
];
// 預設在自己部門的房間；有待你確認時改到會議室（由 koffice-model.mjs 的 kPeopleView 依 Office 狀態，只讀）。
// body＝Life 島 BOT_COLORS 的藍（依 Grok Bot 側邊欄頭像，五人同一個藍）。
export const people=[
 {key:'950157',name:'950157',dept:'K000',room:'k000',body:'#2d85f7',status:'wait'},
 {key:'cw',name:'CW',dept:'K100',room:'k100',body:'#2d85f7',status:'wait'},
 {key:'tiffany',name:'Tiffany',dept:'K100',room:'k100',body:'#2d85f7',status:'wait'},
 {key:'frank',name:'Frank',dept:'K200',room:'k200',body:'#2d85f7',status:'wait'},
 {key:'terry',name:'Terry',dept:'K300',room:'k300',body:'#2d85f7',status:'wait'}
];
