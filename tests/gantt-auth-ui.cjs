/* Isolated gantt auth QA: mock backend only, never write to production. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.GANTT_BASE_URL||'http://127.0.0.1:5173/950157-dashboard.html';
const shotDir=process.env.GANTT_AUTH_SHOT||'';
const r=(id,kind,parent,project,name,owner,start,end,extra={})=>({id,kind,parent_id:parent,project_id:project,order:0,name,owner,start,end,status:'wait',date:null,checkpoint_type:null,...extra});
const fixture={revision:'auth1',history:[],items:[
  r('p','project',null,'p','智慧觸覺技術開發','',null,null),
  r('t','task','p','p','觸覺模組設計','HY','2026-11-02','2026-11-17'),
  r('p2','project',null,'p2','IME 線路研發','',null,null,{order:1}),
  r('u','task','p2','p2','模型與實作驗證','HY','2026-11-03','2026-11-20'),
]};
function applyPatch(doc,ops,rev){
  let items=doc.items.map(row=>({...row}));
  const history=[...(doc.history||[])];
  if(ops.length===1&&ops[0].op==='undo'){
    const last=[...history].reverse().find(h=>h.undoable);
    if(!last)return doc;
    for(const [id,fields] of Object.entries(last.updated||{})){
      const row=items.find(item=>item.id===id);if(row)Object.assign(row,fields.before);
    }
    last.undoable=false;
    history.push({id:'h'+rev,at:'2026-11-23T00:00:00+08:00',actor:'已登入使用者',action:'undo',summary:'復原上一步',changes:[],undoable:false});
    return {revision:'rev'+rev,items,history};
  }
  const before=Object.fromEntries(items.map(row=>[row.id,{...row}]));
  const updated={};
  for(const op of ops){
    if(op.op==='update'){const row=items.find(item=>item.id===op.id);if(row){updated[op.id]={before:before[op.id],after:{...row,...op.fields}};Object.assign(row,op.fields);}}
  }
  history.push({id:'h'+rev,at:'2026-11-23T00:00:00+08:00',actor:'已登入使用者',action:ops[0]?.op||'update',summary:'測試變更',changes:[],undoable:true,updated});
  return {revision:'rev'+rev,items,history};
}
function bearer(req){
  const raw=req.headers().authorization||'';
  return raw.startsWith('Bearer ')?raw.slice(7):'';
}
(async()=>{
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
let saved=structuredClone(fixture),tokenSeq=0,currentToken='',refreshCalls=0,refreshDelay=280,refreshOk=true,ganttCalls=[],progressGets=0,writes=[];
function issueToken(){tokenSeq+=1;currentToken='mock-gantt-token-'+tokenSeq;return currentToken;}
function resetAuth(){tokenSeq=0;currentToken='';refreshCalls=0;refreshDelay=280;refreshOk=true;ganttCalls=[];progressGets=0;writes=[];saved=structuredClone(fixture);}
async function attachMock(context){
  await context.addInitScript(()=>{window.GANTT_TODAY='2026-11-23';window.GANTT_SAVE_MS=60000;});
  await context.route('https://hy-agent-v2.onrender.com/**',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.pathname==='/api/auth/refresh'){
      refreshCalls+=1;
      if(refreshDelay)await new Promise(resolve=>setTimeout(resolve,refreshDelay));
      if(!refreshOk)return route.fulfill({status:401,contentType:'application/json',body:'{"detail":"refresh failed"}'});
      return route.fulfill({contentType:'application/json',body:JSON.stringify({accessToken:issueToken()})});
    }
    if(url.pathname==='/api/950157-progress'){
      if(req.method()!=='GET'){writes.push(url.pathname);return route.fulfill({status:405,contentType:'application/json',body:'{}'});}
      progressGets+=1;
      if(!currentToken||bearer(req)!==currentToken)return route.fulfill({status:401,contentType:'application/json',body:'{"detail":"login"}'});
      return route.fulfill({contentType:'application/json',body:'{"projects":[],"last_updated":"2026-11-23"}'});
    }
    if(url.pathname==='/api/950157-gantt'){
      const method=req.method(),auth=bearer(req),type=req.headers()['content-type']||'';
      const ok=!!currentToken&&auth===currentToken;
      ganttCalls.push({method,auth:!!auth,ok,type,status:ok?200:401});
      if(!ok)return route.fulfill({status:401,contentType:'application/json',body:'{"detail":"login"}'});
      if(method==='PATCH'){
        if(!/application\/json/i.test(type))return route.fulfill({status:415,contentType:'application/json',body:'{"detail":"content-type"}'});
        const data=req.postDataJSON();
        assert.equal(data.revision,saved.revision);
        saved=applyPatch(saved,data.ops,ganttCalls.filter(c=>c.method==='PATCH'&&c.ok).length);
      }else if(method!=='GET'){
        writes.push(method+' '+url.pathname);
        return route.fulfill({status:405,contentType:'application/json',body:'{}'});
      }
      return route.fulfill({contentType:'application/json',body:JSON.stringify(saved)});
    }
    return route.fulfill({contentType:'application/json',body:'{"weeks":[],"projects":[],"items":[]}'});
  });
  await context.route('https://cdnjs.cloudflare.com/**',route=>route.fulfill({contentType:'application/javascript',body:'window.Sortable={create:()=>({destroy(){}})};'}));
  await context.route('https://fonts.googleapis.com/**',route=>route.fulfill({contentType:'text/css',body:''}));
  await context.route('https://fonts.gstatic.com/**',route=>route.fulfill({status:204,body:''}));
  await context.route(url=>{
    const host=new URL(url).hostname;
    return !['127.0.0.1','localhost','hy-agent-v2.onrender.com','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(host);
  },route=>route.fulfill({contentType:'application/json',body:'{}'}));
}
async function openPage(context,url){
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.goto(url,{waitUntil:'commit',timeout:20000});
  await page.waitForSelector('[data-tab=gantt]',{timeout:20000});
  return {page,errors};
}
async function clickTab(page,tab){
  await page.locator(`[data-tab=${tab}]`).click({force:true});
}
async function waitForEval(page,fn,timeout=20000){
  const start=Date.now();
  while(Date.now()-start<timeout){
    if(await page.evaluate(fn))return;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw new Error('condition not met: '+fn.toString());
}
async function waitForGanttRows(page){
  await waitForEval(page,()=>!!document.querySelector('.g-row[data-id="p"]')&&/已讀取獨立甘特圖/.test(document.querySelector('.g-message')?.textContent||''));
}

const fresh=await browser.newContext({viewport:{width:1280,height:900}});
resetAuth();await attachMock(fresh);
const first=await openPage(fresh,origin+'?tab=gantt');
await waitForGanttRows(first.page);
assert.equal(await first.page.evaluate(()=>document.querySelectorAll('canvas').length),0,'gantt tab must not keep a live K office WebGL canvas');
await first.page.evaluate(()=>{window.GET_HEADERS={Authorization:'Bearer stale-gantt-get'};window.HEADERS={Authorization:'Bearer stale-gantt-post','Content-Type':'application/json'};});
await first.page.locator('[data-action=load]').click({force:true});
await waitForGanttRows(first.page);
assert.equal(await first.page.locator('.g-message').innerText(),'已讀取獨立甘特圖。所有專案在同一張總表。');
assert.equal(await first.page.getByText('登入已逾時').count(),0);
assert.ok(await first.page.locator('.g-row[data-id]').count()>=4);
assert.equal(refreshCalls,1,'fresh ?tab=gantt should share one dashboard refresh');
assert.ok(ganttCalls.some(c=>c.method==='GET'&&c.ok),'gantt GET must carry the refreshed login');
assert.equal(ganttCalls.filter(c=>c.method==='GET'&&!c.ok).length,0,'gantt should wait for refresh instead of sending an unauthenticated read');
await first.page.locator('#lastUpdated').filter({hasText:'更新：'}).waitFor();
assert.match(await first.page.locator('#lastUpdated').innerText(),/更新：2026-11-23/);
if(shotDir){fs.mkdirSync(shotDir,{recursive:true});await first.page.screenshot({path:path.join(shotDir,'gantt_auth_loaded.png'),fullPage:true,animations:'disabled',timeout:15000});}

await first.page.locator('[data-id=t] [data-key=name]').fill('觸覺模組設計（已登入儲存）');
await first.page.locator('[data-id=t] [data-key=name]').press('Tab');
await first.page.locator('[data-action=save]').click({force:true});
await waitForEval(first.page,()=>/已儲存/.test(document.querySelector('.g-message')?.textContent||''));
const saveCall=ganttCalls.filter(c=>c.method==='PATCH').at(-1);
assert.ok(saveCall?.ok);assert.match(saveCall.type,/application\/json/i);
assert.equal(saved.items.find(row=>row.id==='t').name,'觸覺模組設計（已登入儲存）');

await first.page.locator('[data-action=undo]').click({force:true});
await waitForEval(first.page,()=>/已復原/.test(document.querySelector('.g-message')?.textContent||''));
const undoCall=ganttCalls.filter(c=>c.method==='PATCH').at(-1);
assert.ok(undoCall?.ok);assert.match(undoCall.type,/application\/json/i);
assert.equal(saved.items.find(row=>row.id==='t').name,'觸覺模組設計');
await first.page.locator('[data-id=t] [data-key=name]').waitFor();
assert.equal(await first.page.locator('[data-id=t] [data-key=name]').inputValue(),'觸覺模組設計');

currentToken='expired-token';
const beforeExpireRefresh=refreshCalls,beforeExpireGets=ganttCalls.filter(c=>c.method==='GET').length;
await first.page.locator('[data-action=load]').click({force:true});
await waitForGanttRows(first.page);
await waitForGanttRows(first.page);
assert.equal(await first.page.getByText('登入已逾時').count(),0);
assert.equal(refreshCalls,beforeExpireRefresh+1);
assert.equal(ganttCalls.filter(c=>c.method==='GET').length,beforeExpireGets+2,'expired token retries the read once');

await clickTab(first.page,'progress');
assert.ok(await first.page.locator('#tab-progress').isVisible());
await clickTab(first.page,'gantt');
await waitForGanttRows(first.page);
assert.equal(first.errors.length,0,first.errors.join('\n'));
await first.page.close();
await fresh.close();

const switchCtx=await browser.newContext({viewport:{width:1280,height:900}});
resetAuth();refreshDelay=0;await attachMock(switchCtx);
const switched=await openPage(switchCtx,origin);
await waitForEval(switched.page,()=>/更新：/.test(document.getElementById('lastUpdated')?.textContent||''));
await switched.page.waitForSelector('#gantt .g-message',{state:'attached',timeout:10000});
await clickTab(switched.page,'gantt');
await waitForGanttRows(switched.page);
assert.equal(await switched.page.getByText('登入已逾時').count(),0);
assert.ok(ganttCalls.some(c=>c.method==='GET'&&c.ok));
assert.equal(switched.errors.length,0,switched.errors.join('\n'));
await switched.page.close();
await switchCtx.close();

const failCtx=await browser.newContext({viewport:{width:1280,height:900}});
resetAuth();refreshOk=false;refreshDelay=280;await attachMock(failCtx);
const failed=await openPage(failCtx,origin+'?tab=gantt');
await waitForEval(failed.page,()=>/登入已逾時，請重新登入後重試。/.test(document.querySelector('.g-message')?.textContent||''));
assert.equal(await failed.page.locator('.g-row[data-id]').count(),0);
const failedGets=ganttCalls.filter(c=>c.method==='GET').length;
assert.ok(failedGets<=2,'auth failure must not retry forever');
assert.ok(refreshCalls<=3,'auth failure must not refresh forever');
await failed.page.close();
await failCtx.close();

const keepCtx=await browser.newContext({viewport:{width:1280,height:900}});
resetAuth();refreshDelay=0;await attachMock(keepCtx);
const keep=await openPage(keepCtx,origin+'?tab=gantt');
await waitForGanttRows(keep.page);
await keep.page.locator('[data-id=t] [data-key=name]').fill('尚未儲存的修改');
await keep.page.locator('[data-id=t] [data-key=name]').press('Tab');
currentToken='expired-token';refreshOk=false;
const beforeFailRefresh=refreshCalls,beforeFailPatch=ganttCalls.filter(c=>c.method==='PATCH').length;
await keep.page.locator('[data-action=save]').click({force:true});
await waitForEval(keep.page,()=>/登入已逾時/.test(document.querySelector('.g-message')?.textContent||''));
assert.equal(await keep.page.locator('[data-id=t] [data-key=name]').inputValue(),'尚未儲存的修改');
assert.ok(await keep.page.locator('[data-action=save]').isEnabled());
assert.equal(refreshCalls,beforeFailRefresh+1);
assert.equal(ganttCalls.filter(c=>c.method==='PATCH').length,beforeFailPatch+1,'failed refresh must not retry the write');
assert.equal(writes.length,0);assert.equal(keep.errors.length,0,keep.errors.join('\n'));
await keep.page.close();
await keepCtx.close();

await browser.close();
console.log('Gantt auth browser QA passed.');
})().catch(e=>{console.error(e);process.exit(1)});
