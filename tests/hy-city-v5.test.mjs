import test from 'node:test'
import assert from 'node:assert/strict'
import { geoForCity, geoOfRecord, collectPlaces, mapBounds, encodeLocatedNote, memoryRows, freeWindows, canBook, completeSchedule, timelineNodes } from '../src/hy-city/gameRules.mjs'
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
