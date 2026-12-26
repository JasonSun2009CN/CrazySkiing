import * as T from 'three'
import {clamp,ease} from './course.js'

// Damped head movement keeps the horizon legible over short bumps. The
// camera looks at the landing zone over a crest, never down the cliff wall.
export function sight(){
  const camera=new T.PerspectiveCamera(73,1,.085,1450)
  let pitch,bank,eye,tuck,brake,yaw,shock
  function reset(course){
    pitch=course.night?-.208:course.resort?-.265:-.307
    bank=eye=tuck=brake=yaw=shock=0
  }
  function update(course,p,input,dt,aspect,motion,crashed=false){
    const v=p.speed/28
    const smooth=1-Math.exp(-dt*7)
    const {height}=course
    brake+=(Number(!!input.brake)-brake)*smooth
    tuck+=(Number(!!input.tuck&&!input.brake)-tuck)*smooth
    const opening=course.alpine?1-ease(39,85,p.s):0
    const slope=Math.atan((height(p.x+Math.sin(p.angle)*5,p.s+11)-height(p.x,p.s-2))/13)
    const basePitch=course.night?-.212:course.resort?-.262:-.305
    const focus=opening*ease(17,29,p.s)*(1-ease(39,48,p.s))
    const aim=clamp(basePitch+((slope+course.route.grade)*.54*(1-opening)-.229*focus)*motion,-.55,-.12)
    pitch+=(aim-pitch)*(1-Math.exp(-dt*5.4))
    shock+=(p.landing-shock)*(1-Math.exp(-dt*21))
    bank+=((p.edge*.194+.017*Math.sin(p.s*.126)*v)*motion-bank)*smooth
    yaw+=(-p.angle*.785-yaw)*(1-Math.exp(-dt*12))
    const vibration=motion*(Math.sin(p.s*1.16)*.008+Math.sin(p.s*.36)*.021)*v*(1-clamp(p.air))
    eye+=(-tuck*.243-.156*Math.abs(p.edge)-.33*shock-eye)*smooth
    camera.position.set(p.x+.201*p.edge,p.y+1.51+eye+vibration,-p.s)
    // Glance across the shoulder, then find the fall line before takeoff.
    const glance=opening*motion*(1-ease(.14,2.25,p.time))
    camera.rotation.set(pitch+vibration*.23-shock*.113*motion+.047*glance,yaw+.112*glance,bank+vibration*.33+.038*glance,'YXZ')
    camera.aspect=aspect
    camera.fov=(aspect<1?83:71)+(6.4*v+2.5*tuck)*motion
    camera.updateProjectionMatrix()
    if(crashed){
      camera.position.set(p.x,height(p.x,p.s-4.8)+1.7,-p.s+4.8)
      camera.rotation.set(-.45,0,bank+.14*motion,'YXZ')
    }
    return {tuck,brake}
  }
  return {camera,reset,update}
}
