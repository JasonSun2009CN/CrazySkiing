import {clamp} from './course.js'

export const MISS_SECONDS=3
export function stopwatch(seconds) {
  const ticks=Math.round(seconds*100)
  const digits=n=>String(n).padStart(2,'0')
  return digits(Math.floor(ticks/6000))+':'+digits(Math.floor(ticks/100)%60)+'.'+digits(ticks%100)
}
export function timing(){
  return {next:0,hits:0,misses:0,penalty:0,splits:[],last:null}
}

// Interpolate the skier's centre at the plane of each flag pair, including
// jumps. Rewinding after a collision never grants a second score or a refund.
export function scoreGate(race,gates,prevX,prevS,prevTime,p) {
  const gate=gates[race.next]
  if(!gate||p.s<gate.s||p.s<=prevS)return null
  const fraction=clamp((gate.s-prevS)/(p.s-prevS))
  const x=prevX+(p.x-prevX)*fraction
  const hit=Math.abs(x-gate.x)<=gate.width*.5
  const at=prevTime+(p.time-prevTime)*fraction
  if(hit)race.hits++
  else {race.misses++;race.penalty+=MISS_SECONDS}
  race.next++
  race.splits.push(at+race.penalty)
  race.last={hit,at,number:race.next,split:at+race.penalty}
  return race.last
}

export function recordKey(course){
  const mode=course.track?'track:'+course.setup.spacing+':'+course.setup.profile:'free'
  return 'crazy-skiing:v3:'+course.route.id+':'+mode
}
const memory=new Map()
export function getBest(course){
  const key=recordKey(course)
  try{
    const saved=JSON.parse(localStorage.getItem(key))
    if(saved?.time>0 && Array.isArray(saved.splits) && saved.splits.length===course.gates.length)return saved
  }catch{}
  return memory.get(key)
}
export function submit(course,time,race,assisted,retries){
  const best=getBest(course)
  if(assisted || retries || race.next!==course.gates.length || time<=0)return false
  const result={time:time+race.penalty,splits:race.splits.slice(),misses:race.misses}
  if(best && best.time<=result.time)return false
  memory.set(recordKey(course),result)
  try{localStorage.setItem(recordKey(course),JSON.stringify(result))}catch{}
  return true
}
