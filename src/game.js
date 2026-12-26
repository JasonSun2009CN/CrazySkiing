import * as T from 'three'
import {world} from './world.js'
import {initial,finish,phase,step,guide,makeForest,height,clamp} from './course.js'
import {skier} from './skier.js'
import {spray,sound} from './effects.js'
const $=id=>document.getElementById(id)
const pressed=new Set()
const canvas=$('view'), menu=$('panel')
const audio=sound()
let guided=false,assisted=false,retries=0
let state='loading',p=initial(),enabled=true,drag=null,turn=0,jump=false
let accumulatorReset=true
let renderer,camera,autoPixels=960000,dirty=true
let pitch=-.33,bank=0,eye=0,tuck=0,brake=0
const touch=matchMedia('(pointer:coarse)').matches
$('motion').checked=matchMedia('(prefers-reduced-motion: reduce)').matches
function resize(){
  if(!renderer)return
  const w=innerWidth,h=innerHeight,quality=$('quality').value
  const budget=quality==='high'?2180000:quality==='low'?480000:autoPixels
  const scale=Math.min(devicePixelRatio,Math.sqrt(budget/(w*h)))
  renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
  camera.aspect=w/h
  dirty=true
}
window.addEventListener('resize',resize)
$('quality').onchange=resize
canvas.addEventListener('webglcontextrestored',()=>{dirty=true})
$('meter').onchange=()=>{$('fps').hidden=!$('meter').checked}
$('stats').onchange=()=>{$('hud').hidden=!$('stats').checked}
function clearInput(){pressed.clear();drag=null;turn=0;jump=false}
function change(next){
  state=next
  document.body.dataset.state=state
  clearInput()
  dirty=true
  audio.update(p,state==='play',0,enabled)
  $('notice').hidden=true
  if(state==='play'){document.activeElement.blur();return}
  $('guide').hidden=state!=='ready' && state!=='finish'
  let result=p.time.toFixed(1)+' s  ·  '+Math.round(p.top*3.6)+' km/h peak  ·  '+Math.round(p.drop)+' m vertical'
  if(state==='finish' && !assisted && !retries){
    try{
      const best=Number(localStorage.getItem('first-light-best'))||Infinity
      if(p.time<best)localStorage.setItem('first-light-best',p.time)
      result+=p.time<best?'  ·  Personal best':'  ·  Best '+best.toFixed(1)+' s'
    }catch{}
  }
  if(state==='finish' && retries)result+='  ·  '+retries+(retries===1?' recovery':' recoveries')
  const summary=Math.round(p.s)+' m  ·  '+Math.round(p.top*3.6)+' km/h peak'
  const [title,button,message]={
    ready:['First Light','Drop in',''],
    pause:['Paused','Resume',summary],
    crash:['Wipeout','Try again',summary],
    boundary:['Off route','Try again',summary],
    finish:['Run complete','Ride again',result]
  }[state]
  $('title').textContent=title
  $('label').textContent=button
  $('message').textContent=message
  $('restart').hidden=['ready','finish'].includes(state)
  $('kicker').textContent=state==='ready'?'Freeride  /  960 m':phase(p.s)+'  /  First Light'
}
function start(restart=false,auto=false){
  if(state==='loading')return
  if(enabled)audio.start()
  if(restart||state!=='pause'){
    const retry=!restart && (state==='crash'||state==='boundary')
    const before=p
    p=initial(retry?Math.max(0,p.s-22):0)
    guided=auto
    if(retry){p.time=before.time;p.top=before.top;retries++}
    else{assisted=auto;retries=0}
    accumulatorReset=true
    pitch=-.33;bank=eye=brake=tuck=0
  }
  change('play')
}
function pause(){if(state==='play')change('pause')}
$('guide').onclick=()=>start(false,true)
$('fromTop').onclick=()=>{menu.close();start(true,true)}
$('play').onclick=()=>start()
$('restart').onclick=()=>start(true)
$('pause').onclick=pause
$('sound').onclick=()=>{
  $('sound').blur()
  enabled=!enabled
  $('muted').toggleAttribute('hidden',enabled)
  $('waves').toggleAttribute('hidden',!enabled)
  $('sound').setAttribute('aria-label',enabled?'Mute sound':'Enable sound')
  if(enabled)audio.start()
  audio.update(p,state==='play',brake,enabled)
}
$('settings').onclick=()=>{pause();$('fromTop').hidden=state==='ready';menu.showModal()}
$('fullscreen').hidden=!document.fullscreenEnabled
$('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{$('fullscreen').hidden=true}
}
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||menu.open||state==='loading')return
  if(['Enter','Space'].includes(e.code)&&e.target.closest('button')&&e.target.matches(':focus-visible'))return
  if(['Space','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  if(e.code==='KeyG')return start(true,true)
  if(e.code==='KeyM')$('sound').click()
  if(e.code==='KeyF'&&!$('fullscreen').hidden)$('fullscreen').click()
  if(e.code==='KeyH')$('stats').click()
  if(e.code==='KeyR')return start(true)
  if(e.code==='Escape'||e.code==='KeyP'){
    if(state==='pause')start()
    else pause()
    return
  }
  if(state!=='play'){
    if(['Enter','Space'].includes(e.code))start()
    return
  }
  if(e.code==='Space')jump=true
  pressed.add(e.code)
})
addEventListener('keyup',e=>pressed.delete(e.code))
canvas.onpointerdown=e=>{
  if(state!=='play'||drag)return
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX}
}
canvas.onpointermove=e=>{
  if(drag?.id===e.pointerId)turn=clamp((e.clientX-drag.x)/Math.min(112,innerWidth*.19),-1,1)
}
canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;turn=0}}
for(const id of ['tuck','brake','jump']){
  const b=$(id)
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);pressed.add(id);if(id==='jump')jump=true}
  b.onlostpointercapture=()=>pressed.delete(id)
}
const down=(...keys)=>keys.some(k=>pressed.has(k))
async function init(){
  renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false})
  renderer.autoClear=false
  const scene=new T.Scene()
  camera=new T.PerspectiveCamera(73,1,.062,980)
  resize()
  const trees=makeForest(),lands=await world(scene,trees),gear=skier(),snow=spray()
  change('ready')
  let last=performance.now(),elapsed=0,frames=0,clock=0,accumulator=0
  const dt=1/120
  function frame(now){
    requestAnimationFrame(frame)
    const delta=clamp((now-last)*.001,0,.1)
    last=now
    if(state!=='play' && !dirty)return
    $('hud').hidden=!$('stats').checked||guided
    dirty=false
    const input={
      steer:clamp(turn+Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),-1,1),
      tuck:down('KeyW','ArrowUp','tuck'),brake:down('KeyS','ArrowDown','brake'),jump
    }
    if(state==='play'){
      if(accumulatorReset){accumulator=0;accumulatorReset=false}
      if(input.steer||input.jump||input.tuck||input.brake)guided=false
      const hint=guided && p.time<4.5?(touch?'Drag to take over':'Steer to take over'):
        Math.abs(p.x)>55?(p.x>0?'← Turn left':'Turn right →'):''
      $('notice').hidden=!hint
      $('notice').textContent=hint
      clock+=delta
      accumulator+=delta
      while(accumulator>=dt){
        if(guided)input.steer=guide(p)
        const event=step(p,input,trees,dt)
        jump=input.jump=false
        accumulator-=dt
        if(event){
          if(event==='crash'){p.landing=1;if(enabled)audio.impact()}
          change(event);accumulator=0;break
        }
      }
      audio.update(p,state==='play',brake,enabled)
      $('speed').textContent=Math.round(p.speed*3.6)
      $('progress').textContent=Math.max(0,Math.round(finish-p.s))+' m left'
      elapsed+=delta
      if(++frames>=35||elapsed>1.3){
        const fps=frames/elapsed
        $('fps').textContent=Math.round(fps)+' FPS · '+canvas.width+' × '+canvas.height
        if($('quality').value==='auto'){
          const target=clamp(autoPixels*(fps<29?.74:fps>54?1.09:1),384000,touch?1040000:1490000)
          if(Math.abs(target-autoPixels)>3000){autoPixels=target;resize()}
        }
        frames=elapsed=0
      }
    }
    const motion=$('motion').checked ? .21 : 1
    const lerp=1-Math.exp(-delta*8)
    const v=p.speed/29
    brake+=(Number(input.brake)-brake)*lerp
    tuck+=(Number(input.tuck && !input.brake)-tuck)*lerp
    const slope=Math.atan((height(p.x,p.s+9)-height(p.x,p.s-3))/12)
    pitch+=(clamp(-.331+(slope+.338)*.61*motion,-.57,-.175)-pitch)*lerp
    bank+=(p.edge*.175*motion-bank)*lerp
    const vibration=motion*(Math.sin(p.s*1.16)*.009+Math.sin(p.s*.36)*.024)*v
    eye+=(-tuck*.24-.17*Math.abs(p.edge)-.18*p.landing-eye)*lerp
    camera.position.set(p.x+.23*p.edge,p.y+1.51+eye+vibration,-p.s)
    camera.rotation.set(pitch+vibration*.29-p.landing*.078*motion,-p.angle*.81,bank+vibration*.25,'YXZ')
    camera.fov=(camera.aspect<1?84:71)+(6*v+2*tuck)*motion
    camera.updateProjectionMatrix()
    if(state==='crash'){
      // Freeze the view a few metres uphill so the obstacle stays in frame.
      camera.position.set(p.x, height(p.x,p.s-4.8)+1.7, -p.s+4.8)
      camera.rotation.set(-.45,0,bank+.14*motion,'YXZ')
    }
    const light=lands(camera,p,canvas.height*canvas.width<610000)
    renderer.clear()
    renderer.render(scene,camera)
    gear(renderer,p,clock,camera.aspect,tuck,brake,light,motion)
    snow(renderer,p,brake,delta)
  }
  frame(last)
}
init().catch(e=>{
  console.error(e)
  $('loading').textContent='Could not start the mountain. Open the game in Safari or Chrome with WebGL 2 enabled. '+e.message
})
