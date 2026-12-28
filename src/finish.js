import * as T from 'three'
import {clamp,ease} from './course.js'

const {sin,cos,PI,exp}=Math
const mix=(a,b,t)=>a+(b-a)*t

// Sign is relative to the skier facing downhill. Keep a released input
// briefly so centring the skis before the line still gives the intended stop.
export function brakeSide(course,p){
  const recent=p.time-p.turnAt
  if(p.lastTurn&&recent<.26)return p.lastTurn
  if(Math.abs(p.edge)>.11)return Math.sign(p.edge)
  if(Math.abs(p.angle)>.035)return Math.sign(p.angle)
  if(p.lastTurn&&recent<2)return p.lastTurn
  return p.x>course.center(course.finish)?-1:1
}

// Build a separate runout from the exact finish-line crossing. The scored
// state is immutable. In particular, neither camera time nor braking counts.
export function stopMotion(course,p){
  const side=brakeSide(course,p)
  const lateral=p.speed*sin(p.angle)
  const endX=p.x+lateral*.35+side*3.62
  const distance=course.shore(endX)-course.finish-.875
  const start=p.speed*cos(p.angle)
  const glide=clamp(distance-.046*start*start,8.7,distance-8.55)
  const cruise=clamp(Math.sqrt(start*start+3.46*glide),7,23.5)
  const glideTime=2*glide/(start+cruise)
  const braking=2*(distance-glide)/cruise
  const stop=glideTime+braking
  const duration=stop+2.74
  const takeoff=p.air>.001?p.vy:0
  const landing=p.air>.001?(takeoff+Math.sqrt(takeoff**2+19.62*p.air))/9.81:0
  const gate=course.gates[course.gates.length-1]
  let passX
  if(gate){
    // Cross the arch on the same side of the upright as the skier. Aim
    // over the inside shoulder, clear of both posts.
    const left=gate.x-gate.width/2,right=gate.x+gate.width/2
    const ideal=p.x+side*1.67,margin=1.36
    passX=p.x<left?Math.min(ideal,left-margin):p.x>right?Math.max(ideal,right+margin):
      clamp(ideal,left+margin,right-margin)
  }
  function sample(seconds){
    const t=clamp(seconds,0,duration)
    const travel=Math.min(t,glideTime)
    const u=clamp((t-glideTime)/braking)
    const bend=ease(Math.max(.03,glideTime*.59),glideTime+braking*.6,t)
    const x=p.x+lateral*.35*(1-exp(-t/.35))+side*bend*3.62
    const run=travel*(start+.5*(cruise-start)*travel/glideTime)
    // The integral of a half-cosine velocity profile ends with both speed
    // and acceleration at zero. Rotate the skis across the velocity vector.
    const s=course.finish+run+(distance-glide)*(u+sin(PI*u)/PI)
    const speed=mix(start,cruise,travel/glideTime)*(.5+.5*cos(PI*u))
    const air=Math.max(0,p.air+t*(takeoff-4.905*t))
    const turn=ease(Math.max(landing*.76,glideTime*.69),glideTime+.65*braking,t)
    const skid=ease(0,.32,u)*(1-ease(.59,1,u))*ease(-.03,.14,t-landing)
    const flex=.74*ease(.02,.37,u)*(1-ease(stop-.31,stop+.75,t))+
      (landing>0?.38*exp(-(((t-landing-.09)/.129)**2)):0)
    const look=ease(stop-.04,stop+1.53,t)
    const heading=p.angle*exp(-t*3.9)+side*(.27*sin(PI*bend)+1.54*turn)
    const y=course.height(x,s)+air
    return {t,x,y,s,air,speed,side,heading,angle:heading,skid,flex,look,turn,edge:side*skid,vy:air?takeoff-9.81*t:0}
  }
  return {side,duration,glideTime,braking,stop,sample,passX,startX:p.x,entry:lateral/(start+.7)}
}

// Dolly up alongside the skis during braking, clear the bank, then look up
// from above the water. Leave room on the left for the score in landscape.
export function finishCamera(camera,course,move,frame,reduced=false){
  const {stop}=move
  const {t,x,y,s}=frame
  const portrait=camera.aspect<1.08
  const arc=ease(stop-Math.min(2.17,move.braking+.62),stop+1.92,t)
  const low=ease(stop-.57,stop+1.97,t)
  const settle=ease(stop+.42,stop+2.52,t)
  const angle=move.side*(reduced?2.51:.33+.36*ease(0,stop,t)+1.82*arc)
  const distance=mix(5.18,3.84,low)
  const eye=reduced?.41:mix(2.08,.179,low)
  const ahead=reduced?0:1.67*(1-ease(.0,stop*.73,t))
  camera.position.set(x+sin(angle)*distance,y+eye,-s+cos(angle)*distance)
  if(!reduced&&move.passX!==undefined){
    const traveled=s-course.finish
    const fromArch=traveled-cos(angle)*distance
    if(fromArch<11){
      // Follow the entry direction through the timing line. Ease back onto
      // the orbit only after the entire camera has cleared the arch.
      const slope=(x-move.startX+.18*move.entry)/(traveled+.18)
      const through=move.passX+fromArch*slope
      camera.position.x=mix(through,camera.position.x,ease(0,11,fromArch))
    }
  }
  camera.position.y=Math.max(camera.position.y,course.height(camera.position.x,-camera.position.z)+.16)
  camera.fov=portrait?mix(66,55,low):mix(49,39,low)
  camera.lookAt(x,y+mix(.86,.81,low),-s-ahead)
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[8]=portrait?0:-.359*settle
  camera.projectionMatrix.elements[9]=portrait?-.238*settle:0
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
