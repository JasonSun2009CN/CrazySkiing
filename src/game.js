import * as T from 'three'
import {gateControls,readSetup} from './settings.js'
import {world} from './world.js'
import {sight} from './camera.js'
import {stopMotion,finishCamera} from './finish.js'
import {initial,step,guide,createCourse,routes,clamp,STEP} from './course.js'
import {landscape} from './environment.js'
import {timing,scoreGate,stopwatch,getBest,submit,MISS_SECONDS} from './race.js'
import {skier} from './skier.js'
import {spray,sound} from './effects.js'
import first from '../assets/first-thumb.webp'
import ember from '../assets/ember-thumb.webp'
import snowView from '../assets/snow-thumb.webp'
import aurora from '../assets/aurora-thumb.webp'

const $=id=>document.getElementById(id)
const pressed=new Set()
const canvas=$('view'),menu=$('panel'),audio=sound(),eye=sight()
const touch=matchMedia('(pointer:coarse)').matches
const thumbnails=[first,ember,aurora,snowView]
const write=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
let state='loading',course,env,mountain,p,race,renderer,gear,snow
let enabled=true,drag=null,turn=0,jump=false,dirty=true,autoPixels=930000
let guided=false,assisted=false,retries=0,countdown=0,previousBest
let ending=null,filmTime=0
let elapsed=0,frames=0,clock=0,accumulator=0,lastFrame=0
$('motion').checked=matchMedia('(prefers-reduced-motion: reduce)').matches

function resize(){
  if(!renderer)return
  const w=innerWidth,h=innerHeight,quality=$('quality').value
  const budget=quality==='high'?2180000:quality==='low'?480000:autoPixels
  const scale=Math.min(devicePixelRatio,Math.sqrt(budget/(w*h)))
  renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
  eye.camera.aspect=w/h
  dirty=true
}
window.addEventListener('resize',resize)
$('quality').onchange=resize
canvas.addEventListener('webglcontextrestored',()=>{dirty=true})
canvas.addEventListener('webglcontextlost',()=>pause())
$('meter').onchange=()=>{$('fps').hidden=!$('meter').checked}
$('stats').onchange=()=>{$('hud').hidden=!$('stats').checked}
function clearInput(){pressed.clear();drag=null;turn=0;jump=false}

function describe(){
  const {route,track,gates}=course
  const speed=Math.round(p.top*3.6)+' km/h peak'
  const distance=Math.round(p.s)+' m'
  const section=course.section(p.s)
  const best=getBest(course)
  const time=stopwatch(p.time+race.penalty)
  const mode=track?'Track':'Freeride'
  const score=race.hits+' / '+gates.length+' gates'
  const losses=race.penalty?' + '+race.penalty+' s penalties':''
  const headline=route.region+'   /   '+(route.length/1000).toFixed(1)+' km   /   '+route.difficulty
  const stats=track?time+'  ·  '+score:distance+'  ·  '+speed
  const summary={
    ready:[headline,route.name,track?'Pass between '+gates.length+' pairs of flags. +'+MISS_SECONDS+' s per miss.':route.terrain,
      '',track?'Start race':'Drop in'],
    pause:[route.name+'   /   '+section,'Paused',stats,'','Resume'],
    crash:[route.name+'   /   '+section,'Wipeout',stats,'Recover uphill or restart for a clean run.','Recover'],
    boundary:[route.name+'   /   '+section,'Off route',stats,'Recover on the trail or restart from the top.','Recover'],
    finish:[route.name+'   /   '+mode,track?'Finish  '+time:'Run complete',
      track?score+'  ·  '+stopwatch(p.time)+losses:time+'  ·  '+speed+'  ·  '+Math.round(p.drop)+' m vertical',
      '', 'Ride again']
  }[state]
  if(state==='finish'){
    const personalBest=submit(course,p.time,race,assisted,retries)
    summary[3]=assisted?'Guided run  ·  Practice time':retries?
      retries+' '+(retries===1?'recovery':'recoveries')+'  ·  Practice time':
      personalBest?'New personal best':best?'Personal best  '+stopwatch(best.time):''
  }
  const record=getBest(course)
  $('gateSetup').hidden=state!=='ready'||!track
  const {spacing,minWidth,maxWidth}=course.setup
  const widths=minWidth===maxWidth?minWidth:minWidth+'–'+maxWidth
  write('layout',spacing+' m apart · '+widths+' m wide')
  if(state==='ready'&&record)summary[3]='Personal best  '+stopwatch(record.time)
  write('record',record?'Best  ·  '+stopwatch(record.time):'')
  for(const [i,id] of ['kicker','title','message','detail','label'].entries())write(id,summary[i])
  $('restart').hidden=['ready','finish'].includes(state)
  $('home').hidden=state==='ready'
  $('guide').hidden=state!=='ready'&&state!=='finish'
}

function change(next){
  state=next
  document.body.dataset.state=state
  clearInput()
  dirty=true
  audio.update(p,state==='play'&&countdown===0,0,enabled)
  for(const id of ['notice','countdown','feedback','direction','race'])$(id).hidden=true
  if(state==='play'){
    document.activeElement.blur()
    lastFrame=performance.now()
    return
  }
  if(state!=='loading')describe()
  if(state==='finish'){
    ending=stopMotion(course,p)
    filmTime=0
    document.body.dataset.film='true'
    write('finalClock',stopwatch(p.time+race.penalty))
  }
}

function resetSession(auto=false,retry=false){
  ending=null
  delete document.body.dataset.film
  const before=p
  p=initial(course,retry?Math.max(0,p.s-22):0)
  if(retry){
    p.time=before.time;p.top=before.top;p.airtime=before.airtime
    race.last=null
    retries++
  }else{
    race=timing()
    assisted=auto;retries=0
    previousBest=getBest(course)
  }
  guided=auto
  countdown=0
  accumulator=frames=elapsed=0
  eye.reset(course)
}

function home(){
  if(state==='loading')return
  resetSession()
  change('ready')
}
function start(restart=false,auto=false){
  if(state==='loading')return
  if(enabled)audio.start()
  if(restart||state!=='pause'){
    const retry=!restart&&(state==='crash'||state==='boundary')
    resetSession(auto,retry)
    if(course.track && !retry)countdown=3
  }
  change('play')
  if(countdown&&enabled)audio.signal('tick')
}

async function select(route,track){
  const setup=readSetup(route)
  if(mountain&&route===course.route&&track===course.track&&
    setup.width===course.setup.width&&setup.spacing===course.setup.spacing&&setup.profile===course.setup.profile)return
  state='loading'
  document.body.dataset.state=state
  write('loading','Preparing '+route.name+'…')
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  mountain?.dispose()
  mountain=null
  course=createCourse(route,track,setup)
  env=landscape(course)
  mountain=await world(course,env,renderer.capabilities.maxTextureSize)
  document.body.dataset.track=String(track)
  document.title='Crazy Skiing · '+route.name
  for(const item of routes)$(item.id).setAttribute('aria-pressed',String(item===route))
  $('freeride').setAttribute('aria-pressed',String(!track))
  $('track').setAttribute('aria-pressed',String(track))
  resetSession()
  await mountain.prepare(renderer,eye.camera,lowQuality())
  // Paint once behind the loading screen. Input can now start from a fully
  // rendered summit, including after switching tracks or changing spacing.
  drawSlope(0,controls())
  await new Promise(requestAnimationFrame)
  change('ready')
}

function choose(route,track){
  if(state==='ready')select(route,track).catch(failed)
}
function pause(){if(state==='play')change('pause')}
routes.forEach((route,i)=>{
  const b=$(route.id)
  b.style.backgroundImage='url('+thumbnails[i]+')'
  b.title=route.terrain
  b.onclick=()=>choose(route,course.track)
})
const gatePanel=gateControls(()=>course,()=>choose(course.route,true))
$('track').onclick=()=>choose(course.route,true)
$('freeride').onclick=()=>choose(course.route,false)
function skipFinish(){
  if(!ending)return
  filmTime=ending.duration
  dirty=true
}
$('skip').onclick=skipFinish
$('home').onclick=home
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
  audio.update(p,state==='play'&&!countdown,0,enabled)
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
  if(e.altKey||e.ctrlKey||e.metaKey||menu.open||gatePanel.open||state==='loading')return
  if(document.body.dataset.film&&['Space','Enter','Escape'].includes(e.code)){
    e.preventDefault()
    if(!e.repeat)skipFinish()
    return
  }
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
    if(state==='ready'){
      const i=routes.indexOf(course.route)
      if(e.code==='ArrowLeft')choose(routes[(i+routes.length-1)%routes.length],course.track)
      if(e.code==='ArrowRight')choose(routes[(i+1)%routes.length],course.track)
      if(e.code==='KeyT')choose(course.route,!course.track)
      if(/^Digit[1-4]$/.test(e.code))choose(routes[Number(e.code.slice(-1))-1],course.track)
    }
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
function controls(){
  const brake=down('KeyS','ArrowDown','brake')
  return {
    steer:clamp(turn+Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),-1,1),
    tuck:!brake&&down('KeyW','ArrowUp','tuck'),brake,jump
  }
}

function showHud(){
  $('hud').hidden=!$('stats').checked||guided
  write('speed',String(Math.round(p.speed*3.6)))
  write('progress',Math.max(0,Math.round(course.finish-p.s))+' m left')
  const hint=guided && p.time<4.5 && !course.track?(touch?'Drag to take over':'Steer to take over'):
    Math.abs(p.x)>56?(p.x>0?'← Turn left':'Turn right →'):''
  $('notice').hidden=!hint
  write('notice',hint)
  if(!course.track)return
  const gate=course.gates[race.next]
  const remain=gate?Math.ceil(gate.s-p.s):0
  $('race').hidden=false
  $('countdown').hidden=!countdown&&p.time>.55
  write('countdown',countdown?String(Math.ceil(countdown)):'GO')
  write('timer',stopwatch(p.time+race.penalty))
  write('penalty',race.penalty?'  (+'+race.penalty+' s)':'')
  write('gates',(guided?'Guide  ·  ':'')+(!gate||gate.finish?'Finish':'Gate '+(race.next+1)+' / '+course.gates.length)+'  ·  '+remain+' m')
  let feedback=''
  if(race.last && p.time-race.last.at<.9){
    feedback=race.last.hit?'Gate '+race.next+' cleared':'Miss  +'+MISS_SECONDS+' s'
    const split=previousBest?.splits[race.next-1]
    if(split && !assisted && !retries){
      const diff=race.last.split-split
      feedback+='   ·   '+(diff<0?'−':'+')+Math.abs(diff).toFixed(2)+' s'
    }
    $('feedback').dataset.hit=String(race.last.hit)
  }
  $('feedback').hidden=!feedback
  write('feedback',feedback)
  let direction=''
  if(gate && !guided && remain<55){
    const dx=gate.x-p.x
    if(Math.abs(dx)>gate.width*.5-.62)direction=dx>0?'Carve right →':'← Carve left'
  }
  $('direction').hidden=!direction
  write('direction',direction)
}

function run(input,delta){
  if(input.steer||input.jump||input.tuck||input.brake)guided=false
  if(countdown>0){
    const last=Math.ceil(countdown)
    const remaining=countdown-delta
    countdown=Math.max(0,remaining)
    if(enabled&&Math.ceil(countdown)!==last)audio.signal(countdown?'tick':'go')
    delta=Math.max(0,-remaining)
  }
  accumulator+=delta
  while(accumulator>=STEP){
    const {x,s,time}=p
    if(guided)input.steer=guide(course,p)
    const event=step(course,p,input,env.obstacles)
    if(course.track){
      const scored=scoreGate(race,course.gates,x,s,time,p)
      if(scored&&enabled)audio.signal(scored.hit?'gate':'miss')
    }
    jump=input.jump=false
    accumulator-=STEP
    if(event){
      if(event==='crash'){p.landing=1;if(enabled)audio.impact()}
      if(event==='finish' && course.track)showHud()
      change(event);accumulator=0;break
    }
  }
  audio.update(p,state==='play'&&!countdown,input.brake,enabled)
  if(state==='play')showHud()
}

function frameMeter(delta){
  elapsed+=delta
  if(++frames>=45||elapsed>1.3){
    const fps=frames/elapsed
    write('fps',Math.round(fps)+' FPS · '+canvas.width+' × '+canvas.height)
    if($('quality').value==='auto'){
      const target=clamp(autoPixels*(fps<32?.74:fps>54?1.08:1),354000,touch?1040000:1490000)
      if(Math.abs(target-autoPixels)>3000){autoPixels=target;resize()}
    }
    frames=elapsed=0
  }
}

function frame(now){
  const frameTime=Math.max(0,(now-lastFrame)*.001)
  const delta=Math.min(frameTime,.25)
  // A queued animation timestamp can predate the play gesture, especially
  // while the audio device wakes up. Never charge that time to the skier.
  lastFrame=Math.max(lastFrame,now)
  if(state==='loading'||!mountain)return
  if(state!=='play'&&!dirty&&!document.body.dataset.film)return
  dirty=false
  const input=controls()
  if(state==='play'){
    clock+=delta
    run(input,delta)
    frameMeter(frameTime)
  }
  drawSlope(delta,input)
}

function lowQuality(){
  return canvas.height*canvas.width<610000||$('quality').value==='low'
}

function drawSlope(delta,input){
  const motion=$('motion').checked?.22:1
  const low=lowQuality()
  if(ending){
    filmTime=Math.min(ending.duration,filmTime+delta)
    const shot=ending.sample(filmTime)
    finishCamera(eye.camera,course,ending,shot,motion<1)
    mountain.draw(renderer,eye.camera,shot,clock+filmTime,low,ending)
    audio.update({...shot,time:p.time+filmTime,landing:shot.skid*.49},shot.speed>0,shot.skid,enabled)
    if(filmTime===ending.duration)delete document.body.dataset.film
    return
  }
  const {tuck,brake}=eye.update(course,p,input,delta,eye.camera.aspect,motion,state==='crash')
  const light=mountain.draw(renderer,eye.camera,p,clock,low)
  gear(renderer,p,clock,eye.camera.aspect,tuck,brake,light,motion,course,delta)
  snow(renderer,p,brake,delta,course,motion)
}

function failed(e){
  console.error(e)
  state='loading'
  document.body.dataset.state=state
  write('loading','Could not load the mountain. Open the game in Safari or Chrome with WebGL 2 enabled. '+e.message)
}
async function init(){
  renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false})
  renderer.autoClear=false
  resize()
  gear=skier();snow=spray()
  await select(routes[0],false)
  function loop(now){
    try{frame(now);requestAnimationFrame(loop)}catch(e){failed(e)}
  }
  loop(performance.now())
}
init().catch(failed)
