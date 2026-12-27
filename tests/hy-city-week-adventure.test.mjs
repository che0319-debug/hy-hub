import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {geoForCity} from '../src/hy-city/gameRules.mjs'
import {northIllustration,sceneArt,weeklyCollection,weeklyRecommendations,validMyMapsUrl,placesKml} from '../src/hy-city/weeklyAdventure.mjs'
test('illustrated map crops single city, widens with verified city set and never shows northern art for overseas trips',()=>{
  const single=northIllustration([geoForCity('新竹')]),three=northIllustration(['新竹','桃園','台北'].map(geoForCity))
  assert.ok(single.size<three.size)
  for(const pin of three.anchors)assert.ok(pin.x>=0&&pin.x<=1&&pin.y>=0&&pin.y<=1)
  assert.equal(northIllustration([geoForCity('東京')]),null)
  assert.equal(northIllustration([]),null)
})
test('daily illustrated themes use title; all six collections preserve actual rows',()=>{
  assert.notEqual(sceneArt({title:'重訓'}),sceneArt({title:'喝咖啡'}))
  const logs=[{title:'讀書'},{title:'重訓'},{title:'生活紀錄'}]
  const groups=weeklyCollection(logs)
  assert.equal(groups.length,6)
  assert.equal(groups.flatMap(g=>g.items).length,3)
})
test('recommendations prioritize Bot, never manufacture a confirmed free window or duplicate wishes',()=>{
  const basic={start:'2026-12-21',today:'2026-12-27',hm:'19:00',logsReady:true}
  assert.deepEqual(weeklyRecommendations(basic),[])
  const rec={id:'rec',title:'戶外散步',minutes:60,date:'2026-12-27',landmark:'park'}
  const rows=weeklyRecommendations({...basic,recs:[rec],byDate:{'2026-12-27':{ready:true,rows:[]}}})
  assert.equal(rows[0].source,'bot')
  assert.equal(rows.filter(r=>r.title==='戶外散步').length,1)
  assert.ok(!weeklyRecommendations({...basic,recs:[rec],wishes:[{title:rec.title}]}).length)
  assert.deepEqual(weeklyRecommendations({...basic,start:'2026-12-14',recs:[rec]}),[])
  const short=weeklyRecommendations({...basic,hm:'22:40',byDate:{'2026-12-27':{ready:true,rows:[]}}})
  assert.ok(short.every(r=>r.minutes<=20&&r.source==='rule'))
})
test('private My Maps link validation and KML contains only aggregate city points, not private note text',()=>{
  assert.ok(validMyMapsUrl('https://www.google.com/maps/d/u/0/edit?mid=abc'))
  assert.equal(validMyMapsUrl('https://www.google.com.evil.test/maps/d/edit?mid=abc'),'')
  assert.equal(validMyMapsUrl('javascript:alert(1)'),'')
  const kml=placesKml([{city:'A&B',country:'台灣',lat:24,lng:121,items:[{note:'private'}]}])
  assert.match(kml,/A&amp;B/);assert.match(kml,/121,24,0/);assert.doesNotMatch(kml,/private/)
})
test('weekly page layout excludes avatar, personal capability and repeated dates; uses existing wishlist API',()=>{
  const page=readFileSync(new URL('../src/pages/HyCity.jsx',import.meta.url),'utf8')
  const ribbon=page.slice(page.indexOf('function WeekHighlights'),page.indexOf('function MyMapsPanel'))
  assert.doesNotMatch(ribbon,/IslandPortrait|hc5-week-time|<Photo/)
  const week=page.slice(page.indexOf("{mode==='week'&&<div className=\"hc5-week-layout\""),page.indexOf("{mode==='calendar'&&<section"))
  assert.ok(week.indexOf('WeekHighlights')<week.indexOf('本週足跡'))
  assert.doesNotMatch(week,/個人能力成長/)
  assert.match(week,/persistWish\(r\)/)
  assert.match(page,/await postWishlist\(data\)/)
})
