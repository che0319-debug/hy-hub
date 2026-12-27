import { useEffect, useState } from 'react'
import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from 'three'
import { makeBot, animateBot } from '../life-island/bots'
import { toon, outline } from '../life-island/mats'
import { ROSTER, avatarUrl } from '../botRoster'

const cache = new Map()
let renderer
let unavailable = false
function framesFor(id, moving) {
  const key = id+':'+moving
  if(cache.has(key)) return cache.get(key)
  if(unavailable) return []
  try {
    if(!renderer) {
      renderer=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
      renderer.setSize(128,128,false)
      renderer.setClearColor(0,0)
    }
    const scene=new Scene(), camera=new OrthographicCamera(-.42,.42,.42,-.42,.01,10)
    camera.position.set(.46,.56,1.75);camera.lookAt(0,.30,0)
    scene.add(new AmbientLight(0xffffff,2.3))
    const sun=new DirectionalLight(0xfff5e1,2.6);sun.position.set(-2,4,3);scene.add(sun)
    const kind=ROSTER.find(p=>p.id===id)?.kind||id
    const bot=makeBot(kind,toon(),outline(.007,0x493b34))
    bot.dot.visible=false;bot.dotRing.visible=false;bot.ring.visible=false
    scene.add(bot.root)
    const frames=Array.from({length:moving?6:1},(_,i)=>{
      animateBot(bot,i*.13,0,moving)
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/png')
    })
    const geometries=new Set(), materials=new Set()
    bot.root.traverse(obj=>{if(obj.geometry)geometries.add(obj.geometry);if(obj.material)materials.add(obj.material)})
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
    cache.set(key,frames)
    return frames
  } catch {
    unavailable=true
    return []
  }
}
export default function IslandPortrait({id,name,size=48,moving=false,selected=false}) {
  const [frames,setFrames]=useState([]),[frame,setFrame]=useState(0)
  useEffect(()=>{
    setFrame(0)
    const list=framesFor(id,moving)
    setFrames(list)
    if(list.length<2||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const timer=setInterval(()=>setFrame(i=>(i+1)%list.length),130)
    return ()=>clearInterval(timer)
  },[id,moving])
  return <span className={'hc5-island-portrait'+(selected?' is-selected':'')} style={{width:size,height:size}} title={name||id}>
    <img src={frames[frame]||avatarUrl(id)} alt={name||id} width={size} height={size}/>
  </span>
}
