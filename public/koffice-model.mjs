export const DEPTS=['K100','K200','K300'];
export const GOAL='將 K 組帶領為世界級軟性電子研發團隊';
export function taipeiYears(now=new Date()){const y=Number(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Taipei',year:'numeric'}).format(now));return {thisYear:y,nextYear:y+1};}
export function defaultDoc(now=new Date()){const {thisYear,nextYear}=taipeiYears(now);return {schema:'koffice-950157/v1',revision:'new',updated_at:null,goal_2036:GOAL,programs:[],bp:{unit:null,years:Object.fromEntries([thisYear,nextYear].map(y=>[String(y),Object.fromEntries(DEPTS.map(d=>[d,{target:null,received:null}]))]))}};}
export function normalize(doc){const d=defaultDoc();return {...d,...doc,programs:Array.isArray(doc?.programs)?doc.programs:[],bp:{unit:doc?.bp?.unit??null,years:doc?.bp?.years&&typeof doc.bp.years==='object'?doc.bp.years:d.bp.years}};}
export const EMPTY_TEXT='尚未填寫';
export function bpCell(v){return v===null||v===undefined?EMPTY_TEXT:Number(v).toLocaleString('en-US');}
export function bpTotal(values){return values.some(v=>v===null||v===undefined)?EMPTY_TEXT:bpCell(values.reduce((a,b)=>a+Number(b),0));}
export function validateProgram(p){return !!(p&&typeof p.id==='string'&&p.id.trim()&&p.id.length<=60&&DEPTS.includes(p.dept)&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=100&&Number.isInteger(p.start_year)&&Number.isInteger(p.end_year)&&p.start_year>=2020&&p.end_year<=2045&&p.end_year>=p.start_year&&(p.next_name===null||typeof p.next_name==='string'&&p.next_name.length<=100)&&((p.next_start_year===null&&p.next_end_year===null)||(Number.isInteger(p.next_start_year)&&Number.isInteger(p.next_end_year)&&p.next_start_year>=2020&&p.next_end_year<=2045&&p.next_end_year>=p.next_start_year))&&typeof p.note==='string'&&p.note.length<=200);}
export function deptTimeline(programs,dept,start=2026,end=2036){const ps=programs.filter(p=>p.dept===dept);return Array.from({length:end-start+1},(_,i)=>{const year=start+i;let kind='unknown';if(ps.length){kind='gap';if(ps.some(p=>year>=p.start_year&&year<=p.end_year))kind='current';else if(ps.some(p=>p.next_start_year!==null&&year>=p.next_start_year&&year<=p.next_end_year))kind='next';else if(year<Math.min(...ps.map(p=>p.start_year)))kind='unknown';}return {year,kind};});}
export function gapYears(programs,dept,start=2026,end=2036){return deptTimeline(programs,dept,start,end).filter(v=>v.kind==='gap').map(v=>v.year);}
export function missingNext(programs,dept){return programs.filter(p=>p.dept===dept&&p.end_year<=2036&&p.next_start_year===null&&p.next_end_year===null);}
export const K_BOTS=['950157','cw','tiffany','frank','terry'];
export const K_BOT_LABEL={'950157':'950157',cw:'CW',tiffany:'Tiffany',frank:'Frank',terry:'Terry'};
const kBot=v=>{const k=typeof v==='string'?v.trim().toLowerCase():'';return K_BOTS.includes(k)?k:null;};
export function pendingCards(state){return (Array.isArray(state?.decisions)?state.decisions:[]).filter(d=>d?.status==='open'&&(kBot(d.owner_bot)||kBot(d.assigned_to))).sort((a,b)=>(a.deadline||'9999').localeCompare(b.deadline||'9999')||(a.asked_at||'').localeCompare(b.asked_at||'')).slice(0,5).map(d=>{const bot=kBot(d.owner_bot)||kBot(d.assigned_to);return {id:d.id,project:d.project,question:d.questions?.[0]?.q||d.title||'待你處理',deadline:d.deadline||null,bot,botLabel:K_BOT_LABEL[bot]};});}
export function applyOpsLocal(input,ops){const d=structuredClone(normalize(input));for(const op of ops){if(op.op==='set_goal')d.goal_2036=op.value;else if(op.op==='set_bp_unit')d.bp.unit=op.value;else if(op.op==='set_bp'){const row=d.bp.years[op.year]??=Object.fromEntries(DEPTS.map(k=>[k,{target:null,received:null}]));row[op.dept][op.field]=op.value;}else if(op.op==='upsert_program'){if(!validateProgram(op.program))throw Error('科專格式錯誤');const i=d.programs.findIndex(p=>p.id===op.program.id);if(i<0)d.programs.push(op.program);else d.programs[i]=op.program;}else if(op.op==='delete_program'){const i=d.programs.findIndex(p=>p.id===op.id);if(i<0)throw Error('找不到科專');d.programs.splice(i,1);}else throw Error('未知操作');}return d;}

// ---- 地圖小人：位置與狀態只由「名冊＋Office state（唯讀）」算出，不寫回任何資料 ----
// you：名下有待你確認的決策（open）或專案在「待你決定」→ 站會議室；ai：有執行中／待審專案 → 留在自己部門；其餘 wait → 留在自己部門。
// state 為 null＝還沒讀到（或讀失敗）：一律預設站位、狀態不下結論。
export const K_STATUS_LABEL={you:'待你確認',ai:'執行中',wait:'待命',done:'完成',bad:'異常'};
export function kPeopleView(state,base){
 const loaded=!!state&&typeof state==='object';
 const decisions=loaded&&Array.isArray(state.decisions)?state.decisions.filter(d=>d?.status==='open'):[];
 const projects=loaded?(Array.isArray(state.buildings)?state.buildings:Array.isArray(state.projects)?state.projects:[]):[];
 const stageOf=p=>typeof p?.stage==='string'?p.stage.trim():'';
 return base.map(person=>{
  const asks=decisions.filter(d=>kBot(d.owner_bot)===person.key||kBot(d.assigned_to)===person.key).length;
  const mine=projects.filter(p=>kBot(p?.owner_bot)===person.key);
  const hyDecision=mine.filter(p=>stageOf(p)==='hy_decision').length;
  const active=mine.filter(p=>['running','review'].includes(stageOf(p))).length;
  const status=!loaded?'wait':(asks>0||hyDecision>0)?'you':active>0?'ai':'wait';
  const inMeeting=status==='you'&&!!person.meetingSeat;
  const detail=!loaded?'Office 狀態尚未讀到，先顯示預設站位'
   :status==='you'?`${asks+hyDecision} 件等你確認，先到會議室`
   :status==='ai'?`${active} 個專案進行中`
   :mine.length?'目前沒有執行中的專案':'名下還沒有專案';
  return {...person,status,statusLabel:loaded?K_STATUS_LABEL[status]:'狀態未知',detail,room:inMeeting?'meeting':person.room,x:inMeeting?person.meetingSeat.x:person.x,y:inMeeting?person.meetingSeat.y:person.y,home:person.room};
 });
}
