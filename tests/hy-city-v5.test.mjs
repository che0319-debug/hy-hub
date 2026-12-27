import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { geoForCity, geoOfRecord, collectPlaces, mapBounds, encodeLocatedNote, memoryRows, freeWindows, canBook, completeSchedule, timelineNodes, importantTodayEvents, timelinePercent, layoutTimelineLabels, TODAY_RAIL_TICKS, timelineRailWidth, timelineInitialScroll, TODAY_RAIL_INSET, todayQuestGroups, questCountLabel, weeklyDayHighlights, weekScopePoints, weekScopeFromSearch, placesInScope, atlasViewportPoints } from '../src/hy-city/gameRules.mjs'
import {layoutDayBlocks} from '../src/hy-city/weekTimeGrid.mjs'

test('本週已確認城市自動縮放：新竹、新竹台北、跨國，未知地標不冒充足跡',()=>{
  const h=geoForCity('新竹'), t=geoForCity('台北'),j=geoForCity('東京')
  const hOnly=mapBounds([h]), north=mapBounds([h,t]), overseas=mapBounds([h,j])
  assert.ok(hOnly.east-hOnly.west<.6)
  assert.ok(north.east-north.west>hOnly.east-hOnly.west)
  assert.ok(overseas.east-overseas.west>north.east-north.west)
  assert.equal(geoOfRecord({location:'tech_park',title:'會議'}),null)
  assert.deepEqual(geoOfRecord({note:encodeLocatedNote('吃咖啡',h)}),h)
  const custom={city:'里斯本',country:'葡萄牙',lat:38.72,lng:-9.14}
  assert.deepEqual(geoOfRecord({note:encodeLocatedNote('旅行',custom)}),custom)
  assert.equal(collectPlaces([{location:'lake'},{note:'〔地點：新竹〕咖啡'},{note:'〔地點：新竹〕散步'}])[0].items.length,2)
})
test('本週體驗只讀當週已記錄與已完成之任務，不把未來行程當經驗',()=>{
  const rows=memoryRows([{id:'a',date:'2026-12-21'},{id:'b',date:'2026-12-28'}],[{id:'c',completed:true,completed_at:'2026-12-26T16:30:00Z'},{id:'d',completed:false,completed_at:'2026-12-26T16:30:00Z'}],'2026-12-21','2026-12-27')
  assert.deepEqual(rows.map(r=>r.id),['task:c','a'])
})
test('四曆同步且無重疊才能確認 Free，透明提示不阻擋，全天事件阻擋',()=>{
  const calendar=Object.fromEntries(['personal','family','work','side'].map(k=>[k,{configured:true,error:null}]))
  assert.equal(completeSchedule({calendars:calendar}),true)
  assert.equal(completeSchedule({calendars:{...calendar,work:{configured:true,error:'offline'}}}),false)
  assert.equal(completeSchedule({events:[]}),false)
  const events=[{start:'09:00',end:'10:00'},{start:'09:30',end:'11:00'},{start:'11:30',end:'12:00',transparency:'transparent'}]
  assert.deepEqual(freeWindows(events,'2026-12-27').map(r=>[r.start,r.end]),[['08:00','09:00'],['11:00','23:00']])
  assert.equal(freeWindows([{allDay:true}],'2026-12-27').length,0)
  assert.equal(canBook(events,{date:'2026-12-27',start_time:'10:30',end_time:'11:30'},'2026-12-27','08:00'),false)
  assert.equal(canBook(events,{date:'2026-12-27',start_time:'11:00',end_time:'11:30'},'2026-12-27','08:00'),true)
  assert.equal(timelineNodes(events,'2026-12-27','08:00',false).some(n=>n.kind==='free'),false)
})
test('七日時間格精準裁切 08–23，超出時段不產生假區塊',()=>{
  const rows=layoutDayBlocks([{id:'early',start:'06:00',end:'07:00'},{id:'clip',start:'22:45',end:'23:30'},{id:'late',start:'23:15',end:'23:45'}])
  assert.deepEqual(rows.map(x=>x.id),['clip'])
  assert.ok(parseFloat(rows[0].style.top)+parseFloat(rows[0].style.height)<=100.000001)
})

test('本日固定 07:00–23:00；晚間重訓仍顯示，不因離現在遠或例行分類被裁掉',()=>{
  const rows=[
    {id:'early',start:'06:00',end:'06:45',title:'早起'},
    {id:'a',start:'07:30',end:'08:30',title:'工作'},
    {id:'b',start:'09:00',end:'10:00',title:'會議'},
    {id:'c',start:'11:00',end:'12:00',title:'午餐'},
    {id:'d',start:'13:00',end:'14:00',title:'健身工廠檢測'},
    {id:'routine',start:'14:00',end:'15:00',title:'記帳'},
    {id:'gym',start:'20:00',end:'21:00',title:'個人休閒／重訓',landmark:'gym'},
    {id:'late',start:'23:30',end:'23:59',title:'深夜'}
  ]
  const nodes=timelineNodes(rows,'2026-12-27','18:47',true)
  assert.deepEqual(nodes.filter(n=>n.kind==='event').map(n=>n.id),['a','b','c','d','gym'])
  assert.ok(importantTodayEvents(rows).some(e=>e.id==='gym'))
  assert.equal(timelinePercent(420),0);assert.equal(timelinePercent(1380),100)
  assert.equal(timelinePercent(900),50);assert.deepEqual([TODAY_RAIL_TICKS[0],TODAY_RAIL_TICKS.at(-1)],['07:00','23:00'])
  assert.ok(!nodes.some(n=>n.gap&&n.gap.start<='20:00'&&n.gap.end>'20:00'))
  const crowded=timelineNodes([{id:'g1',title:'重訓',start:'20:00',end:'21:00'},{id:'g2',title:'晚餐',start:'20:05',end:'20:30'}],'2026-12-27','20:00',false)
  const layout=layoutTimelineLabels(crowded,330)
  assert.equal(layout.nodes.length,crowded.length)
  assert.ok(layout.lanes>=2)
  assert.ok(layout.nodes.every(n=>n.left>=0&&n.left+n.labelWidth<=330))
  assert.equal(layout.nodes.find(n=>n.id==='g1').x,layout.nodes.find(n=>n.id==='now').x)
})
test('Free 在真實空檔中點，現在保留實際時間，時段外固定於邊界',()=>{
  const rows=[{id:'gym',start:'20:00',end:'21:00',title:'重訓'}]
  const nodes=timelineNodes(rows,'2026-12-27','18:00',true)
  const gap=nodes.find(n=>n.kind==='free')
  assert.equal(gap.gap.start,'18:00');assert.equal(gap.gap.end,'20:00')
  assert.equal(gap.minute,19*60)
  assert.equal(nodes.find(n=>n.kind==='now').minute,18*60)
  assert.equal(timelineNodes(rows,'2026-12-27','23:20',true).find(n=>n.kind==='now').minute,1380)
  assert.ok(!timelineNodes(rows,'2026-12-27','23:20',true).some(n=>n.kind==='free'))
})

test('本日直接刷新一日資料，不因週期行程共用 iCal UID 被多日讀取合併',()=>{
  const page=readFileSync(new URL('../src/pages/HyCity.jsx',import.meta.url),'utf8')
  assert.match(page,/fetchWeekSchedule\(\{start:today,days:1,refresh\}\)/)
  assert.match(page,/loadToday\(true\)/)
})

test('本日 16 小時連續滑軸，任何畫面寬度皆約四小時；初次靠近現在，首尾不越界',()=>{
  for(const w of [320,350,1000]){
    const rail=timelineRailWidth(w)
    assert.equal(rail,w*4)
    assert.equal(timelineInitialScroll(420,w),0)
    assert.equal(timelineInitialScroll(1380,w),rail+TODAY_RAIL_INSET*2-w)
    const initial=timelineInitialScroll(19*60+13,w)
    const xNow=TODAY_RAIL_INSET+timelinePercent(19*60+13)/100*rail-initial
    const gym=TODAY_RAIL_INSET+timelinePercent(21*60)/100*rail-initial
    assert.ok(xNow>=0&&xNow<w)
    assert.ok(gym>0&&gym<w)
  }
  assert.equal(TODAY_RAIL_TICKS.length,17)
  const nodes=timelineNodes([{id:'gym',start:'21:00',end:'22:00',title:'（運動）重訓'}],'2026-12-27','19:13',true)
  const layout=layoutTimelineLabels(nodes,timelineRailWidth(350),350)
  assert.equal(layout.nodes.length,3)
  assert.equal(layout.lanes,1,'19:13、Free、21:00 應可同列呈現')
})

test('今日主線任務以四個 Bot 看板真實待辦為準，按台北今日切分逾期、今日，不混入未到期或已結案',()=>{
  const items=[
    {title:'個人逾期',due:'2026/12/26',_source:'HY'},
    {title:'本業今日',due:'2026-12-27',_source:'950157'},
    {title:'家庭今日',due:'2026/12/27',_source:'家庭'},
    {title:'副業今日',due:'2026-12-27',_source:'Sam'},
    {title:'較早逾期',due:'2026-12-1',_source:'Sam'},
    {title:'明天任務',due:'2026-12-28',_source:'HY'},
    {title:'已完成',due:'2026-12-27',completed:true},
    {title:'已取消',due:'2026-12-26',execute_status:'cancelled'},
    {title:'無日期',due:''},
    {title:'錯誤日期',due:'2026-02-30'}
  ]
  const g=todayQuestGroups(items,'2026-12-27')
  assert.deepEqual(g.overdue.map(t=>t.title),['較早逾期','個人逾期'])
  assert.deepEqual(g.today.map(t=>t._source),['950157','家庭','Sam'])
  assert.equal(g.today[1].due,'2026-12-27')
  assert.equal(questCountLabel(g.overdue.length+g.today.length,'ready'),'5')
  assert.equal(questCountLabel(0,'ready'),'0')
  assert.equal(questCountLabel(0,'partial'),'—')
  assert.equal(questCountLabel(3,'partial'),'≥3')
  assert.equal(questCountLabel(2,'error'),'—')
  assert.equal(questCountLabel(0,'loading'),'—')
})
test('任務書直接讀取首頁的四 Bot 待辦，開啟回主線，徽章不再使用許願數',()=>{
  const page=readFileSync(new URL('../src/pages/HyCity.jsx',import.meta.url),'utf8')
  assert.match(page,/fetchAllMilestones\(\{requireComplete:true\}\)/)
  assert.match(page,/todayQuestGroups\(mainTasks.rows,today\)/)
  assert.match(page,/mainQuest.overdue.length\+mainQuest.today.length/)
  assert.match(page,/onClick=\{openQuestBook\}/)
  assert.match(page,/setQuestFilter\('today'\);setQuestOpen\(true\);loadMainTasks\(\)/)
  assert.match(page,/<MainQuestGroup kind="overdue"/)
  assert.match(page,/<MainQuestGroup kind="today"/)
})

test('本週地圖自動聚焦已記錄城市，北部三城不縮到世界圖；指定範圍只對該週有效',()=>{
  const cities=weekScopePoints(['台北','桃園','新竹'])
  const viewport=mapBounds(atlasViewportPoints(cities,false))
  assert.ok(viewport.east-viewport.west<1)
  assert.ok(viewport.north-viewport.south<1)
  assert.ok(cities.every(c=>c.lng>=viewport.west&&c.lng<=viewport.east&&c.lat>=viewport.south&&c.lat<=viewport.north))
  assert.deepEqual(atlasViewportPoints([],false).map(p=>p.city),['新竹','桃園','台北'])
  assert.deepEqual(atlasViewportPoints([],true),[])
  assert.deepEqual(weekScopeFromSearch('?scopeWeek=2026-12-21&scope=台北,桃園,新竹','2026-12-21'),cities)
  assert.deepEqual(weekScopeFromSearch('?scopeWeek=2026-12-21&scope=台北,桃園,新竹','2026-12-28'),[])
  assert.equal(placesInScope([...cities,geoForCity('東京')],cities).length,3)
  assert.deepEqual(atlasViewportPoints([geoForCity('東京')],false,cities),cities)
})
test('每日重點七天：實際紀錄優先，行程只是配置，重疊時數不重算，未同步不假造留白',()=>{
  const days=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27']
  const records=[{id:'a',date:days[0],title:'咖啡紀錄',media_id:'photo',landmark:'cafe'},{id:'b',date:days[6],title:'未來紀錄'}]
  const byDate={
    [days[0]]:{ready:true,rows:[{title:'工作',start:'09:00',end:'12:00'},{title:'會議',start:'10:00',end:'13:00'},{title:'空檔',start:'15:00',end:'16:00',transparency:'transparent'}]},
    [days[1]]:{ready:true,rows:[{title:'健身',landmark:'gym',start:'19:00',end:'20:00'}]},
    [days[2]]:{ready:false,rows:[]}
  }
  const cards=weeklyDayHighlights(days,records,byDate,days[4])
  assert.equal(cards.length,7)
  assert.equal(cards[0].title,'咖啡紀錄')
  assert.equal(cards[0].busy,240);assert.equal(cards[0].free,660)
  assert.equal(cards[0].photo.media_id,'photo')
  assert.equal(cards[1].title,'健身');assert.match(cards[1].label,/未確認完成/)
  assert.equal(cards[2].busy,null);assert.equal(cards[2].free,null)
  assert.equal(cards[6].future,true);assert.equal(cards[6].rows.length,0)
})
test('本週每日重點放在世界地圖之前，逐日讀取並且不重複底部日期',()=>{
  const page=readFileSync(new URL('../src/pages/HyCity.jsx',import.meta.url),'utf8')
  assert.ok(page.indexOf('<WeekHighlights days=')<page.indexOf('className="hc5-panel hc5-world-card"'))
  assert.match(page,/fetchWeekSchedule\(\{start:date,days:1,refresh\}\)/)
  assert.doesNotMatch(page,/className="hc5-week-days"/)
})
