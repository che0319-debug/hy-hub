import test from 'node:test';import assert from 'node:assert/strict';
import {defaultDoc,taipeiYears,deptTimeline,bpCell,bpTotal,pendingCards,kPeopleView,EMPTY_TEXT,applyOpsLocal,validateProgram} from '../public/koffice-model.mjs';
import {rooms,people,pointInPolygon} from '../public/koffice-layout.mjs';
import {ROSTER} from '../src/botRoster.js';
import {existsSync} from 'node:fs';
const p={id:'test',dept:'K100',name:'測試資料',start_year:2026,end_year:2028,next_name:'下一期測試',next_start_year:2030,next_end_year:2032,note:''};
test('台北跨年',()=>assert.equal(taipeiYears(new Date('2026-12-31T16:30:00Z')).thisYear,2027));
test('時間軸現期／斷層／下一期／未知',()=>{const a=deptTimeline([p],'K100');assert.equal(a[0].kind,'current');assert.equal(a[3].kind,'gap');assert.equal(a[4].kind,'next');assert.equal(deptTimeline([],'K200')[0].kind,'unknown');});
test('空值與合計（空值顯示完整中文，不再是 ??）',()=>{assert.equal(EMPTY_TEXT,'尚未填寫');assert.equal(bpCell(null),'尚未填寫');assert.equal(bpCell(undefined),'尚未填寫');assert.equal(bpTotal([1,null]),'尚未填寫');assert.equal(bpTotal([1,2]),'3');assert.equal(bpCell(0),'0');});
test('待決卡過濾',()=>assert.deepEqual(pendingCards({decisions:[{id:'x',status:'open',owner_bot:'950157',title:'測試',project:'p'},{id:'y',status:'answered',owner_bot:'950157'}]}).map(x=>x.id),['x']));
test('待決卡收進 K 組 Bot（950157、CW、Tiffany、Frank、Terry），排除 answered 與非 K 組',()=>{
  const cards=pendingCards({decisions:[
    {id:'a',status:'open',owner_bot:'950157',title:'A'},
    {id:'b',status:'open',owner_bot:'cw',title:'B',project:'p-023'},
    {id:'c',status:'open',owner_bot:'tiffany',title:'C',project:'p-024'},
    {id:'d',status:'open',owner_bot:'sam',title:'D'},
    {id:'e',status:'answered',owner_bot:'cw',title:'E'},
    {id:'f',status:'open',owner_bot:'sam',assigned_to:'frank',title:'F'},
    {id:'g',status:'open',owner_bot:'Terry',title:'G'},
    {id:'h',status:'open',owner_bot:'family',title:'H'}]});
  assert.deepEqual(cards.map(x=>x.id).sort(),['a','b','c','f','g']);
  assert.deepEqual(Object.fromEntries(cards.map(x=>[x.id,x.botLabel])),{a:'950157',b:'CW',c:'Tiffany',f:'Frank',g:'Terry'});
  assert.equal(cards.find(x=>x.id==='b').project,'p-023');
});
test('待決卡仍最多 5 張',()=>assert.equal(pendingCards({decisions:Array.from({length:8},(_,i)=>({id:'x'+i,status:'open',owner_bot:'cw'}))}).length,5));
test('ops 本地套用',()=>{assert.equal(validateProgram(p),true);let d=applyOpsLocal(defaultDoc(),[{op:'upsert_program',program:p},{op:'set_bp',year:'2026',dept:'K100',field:'received',value:0}]);assert.equal(d.programs.length,1);assert.equal(d.bp.years['2026'].K100.received,0);assert.equal(applyOpsLocal(d,[{op:'delete_program',id:'test'}]).programs.length,0);});

test('最後一期結束後到 2036 沒接上算斷層',()=>{const a=deptTimeline([p],'K100');assert.equal(a[7].kind,'gap');assert.equal(a[10].kind,'gap');assert.equal(deptTimeline([{...p,start_year:2028}],'K100')[0].kind,'unknown');});

// ---- 第二批：地圖依部門站位、跟 Office 狀態連動（全部是測試資料，不讀線上）----
const roomOf=key=>rooms.find(r=>r.key===key);
const where=view=>Object.fromEntries(view.map(p=>[p.key,p.room]));
test('預設站位：950157 在 K000；CW、Tiffany 在 K100；Frank K200；Terry K300；娛樂室沒有人',()=>{
  const view=kPeopleView({decisions:[],buildings:[]},people);
  assert.deepEqual(where(view),{'950157':'k000',cw:'k100',tiffany:'k100',frank:'k200',terry:'k300'});
  assert.equal(view.filter(p=>p.room==='lounge').length,0,'娛樂室預設不該有人');
  assert.deepEqual(where(kPeopleView(null,people)),where(view),'Office 還沒讀到時也是預設站位');
});
test('座標落在房間 polygon 內，同房兩人不重疊（含會議室座位）',()=>{
  for(const p of people)assert.ok(pointInPolygon(p.x,p.y,roomOf(p.room).polygon),p.key+' 預設座標在自己的房間內');
  const k100=people.filter(p=>p.room==='k100');assert.equal(k100.length,2);assert.ok(Math.hypot(k100[0].x-k100[1].x,k100[0].y-k100[1].y)>=6,'CW 與 Tiffany 要錯開');
  for(const p of people)assert.ok(pointInPolygon(p.meetingSeat.x,p.meetingSeat.y,roomOf('meeting').polygon),p.key+' 的會議室座位在會議室內');
  const seats=people.map(p=>p.meetingSeat);for(let i=0;i<seats.length;i++)for(let j=i+1;j<seats.length;j++)assert.ok(Math.hypot(seats[i].x-seats[j].x,seats[i].y-seats[j].y)>=3,'會議室座位不重疊');
});
test('五人的顏色同一個藍（依 Grok Bot 側邊欄頭像），造型靠各自的頭像分辨',()=>{assert.deepEqual([...new Set(people.map(p=>p.body))],['#2d85f7']);assert.equal(new Set(people.map(p=>p.avatar)).size,5);});
test('Tiffany 有 open 決策 → you、改站會議室；其他人不變',()=>{
  const view=kPeopleView({decisions:[{id:'d1',status:'open',owner_bot:'tiffany',project:'p-1'}],buildings:[]},people);
  const t=view.find(p=>p.key==='tiffany');assert.equal(t.status,'you');assert.equal(t.room,'meeting');assert.equal(t.statusLabel,'待你確認');
  assert.ok(pointInPolygon(t.x,t.y,roomOf('meeting').polygon));
  assert.deepEqual(where(view),{'950157':'k000',cw:'k100',tiffany:'meeting',frank:'k200',terry:'k300'});
  assert.ok(view.filter(p=>p.key!=='tiffany').every(p=>p.status==='wait'));
});
test('answered 決策不算；專案 hy_decision 也算 you',()=>{
  assert.equal(kPeopleView({decisions:[{id:'d',status:'answered',owner_bot:'cw'}]},people).find(p=>p.key==='cw').status,'wait');
  const v=kPeopleView({buildings:[{id:'p',owner_bot:'frank',stage:'hy_decision'}]},people).find(p=>p.key==='frank');
  assert.equal(v.status,'you');assert.equal(v.room,'meeting');
});
test('有執行中／待審專案 → ai，留在自己部門；完成或規劃中 → wait',()=>{
  const v=kPeopleView({buildings:[{id:'a',owner_bot:'cw',stage:'running'},{id:'b',owner_bot:'terry',stage:'review'},{id:'c',owner_bot:'frank',stage:'done'},{id:'d',owner_bot:'tiffany',stage:'assigned'}]},people);
  const by=Object.fromEntries(v.map(p=>[p.key,p]));
  assert.equal(by.cw.status,'ai');assert.equal(by.cw.room,'k100');assert.equal(by.terry.status,'ai');assert.equal(by.terry.room,'k300');
  assert.equal(by.frank.status,'wait');assert.equal(by.tiffany.status,'wait');assert.match(by.frank.detail,/沒有執行中/);
  assert.equal(by.cw.detail,'1 個專案進行中');
});
test('狀態文字不再寫死「待命」：沒資料、有資料各自不同',()=>{
  assert.equal(kPeopleView(null,people)[0].statusLabel,'狀態未知');
  assert.match(kPeopleView(null,people)[0].detail,/尚未讀到/);
  assert.equal(kPeopleView({decisions:[{id:'d',status:'open',owner_bot:'950157'}]},people)[0].statusLabel,'待你確認');
  assert.equal(kPeopleView({decisions:[]},people)[0].detail,'名下還沒有專案');
});
test('kPeopleView 只讀：不改傳入的 state 與名冊',()=>{
  const st={decisions:[{id:'d',status:'open',owner_bot:'cw'}],buildings:[{id:'p',owner_bot:'cw',stage:'running'}]};const s0=JSON.stringify(st),p0=JSON.stringify(people);
  kPeopleView(st,people);assert.equal(JSON.stringify(st),s0);assert.equal(JSON.stringify(people),p0);
});

// ---- 全站一致：地圖小人直接用各角色的頭像（同一份 public/avatars 素材，與 AI 軍團卡、Life 島 3D 造型一致）----
test('地圖小人用名冊同一個角色的頭像檔，不另畫',()=>{
  for(const p of people){
    const r=ROSTER.find(x=>x.id===p.avatar);
    assert.ok(r,p.key+' 的 avatar（'+p.avatar+'）要是名冊裡的角色 id');
    assert.equal(r.agent,p.key,p.key+' 對到名冊同一位');
    assert.ok(existsSync(new URL('../public/avatars/'+p.avatar+'.png',import.meta.url)),p.avatar+'.png 存在');
  }
  assert.equal(new Set(people.map(p=>p.avatar)).size,5,'五人頭像各不相同');
  for(const id of ['cw','tiffany','frank','terry'])assert.equal(ROSTER.find(r=>r.id===id).kind,id,id+' 的 Life 島 3D 造型 kind 與頭像同名');
});
