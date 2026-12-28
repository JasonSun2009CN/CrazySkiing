import {beachProfile} from './lake.js'
import {ease} from './course.js'
import {riderShadow,skid} from './skid.js'
import {rider} from './rider.js'
import {snowfall} from './weather.js'
import {resortDetails} from "./resort.js"
import {gateCourse} from "./gates.js"
import * as T from 'three'
import {uniform,lighting,skyDome,loadAssets} from './scenery.js'
import {terrain,shadows} from './terrain.js'
import {wood,granite} from './vegetation.js'

export async function world(course,env,textureLimit=8192){
  const assets=await loadAssets(course)
  const scene=new T.Scene()
  const lightCode=lighting(course)
  const {shade,mapScale,sample}=shadows(course,env,assets,textureLimit)
  const uniforms={...assets,shade,mapScale,beachProfile:uniform(beachProfile(course)),waterLevel:uniform(course.lakeY),finishLine:uniform(course.finish),horizon:uniform(new T.Vector2()),externalView:uniform(0),feet:uniform(new T.Vector3()),
    sun:uniform(new T.Vector3(env.sun[0],env.sun[1],-env.sun[2]).normalize()),heightOverSnow:uniform(0),
    bank:uniform(0),clock:uniform(0),progress:uniform(0)}
  const actor=new T.Scene()
  scene.add(actor)
  const athlete=rider(actor,course,uniforms)
  const contact=riderShadow(actor,uniforms)
  const spray=skid(scene,course,uniforms,lightCode)
  const sky=skyDome(scene,uniforms,lightCode)
  const ground=terrain(scene,course,env,uniforms,lightCode)
  const woods=wood(scene,course,env,uniforms,lightCode)
  const rocks=granite(scene,env,uniforms,lightCode)
  const courseFlags=gateCourse(scene,course,uniforms,lightCode)
  const flakes=course.storm?snowfall(scene,uniforms,lightCode):null
  const detail=resortDetails(scene,env,uniforms,lightCode)
  // Open up the view over the final pitch. Stream pieces before the
  // panorama fade has lifted, including on devices with a shorter horizon.
  function visibility(s,low){
    const reveal=ease(925,440,course.finish-s)
    const range=low?300:406
    const far=range+(577-range)*reveal
    uniforms.horizon.value.set(far-83-99*reveal,far)
  }
  async function prepare(renderer,camera,low){
    visibility(0,low)
    ground.update(0)
    woods(0,low)
    // Include the hidden third-person materials and panorama. Launch
    // their compilation during course loading, before the clock can start.
    await renderer.compileAsync(scene,camera)
  }
  function draw(renderer,camera,p,time,low,external=false){
    uniforms.externalView.value=external?1:0
    athlete.root.visible=!!external
    if(external){
      athlete.pose(p)
      contact.draw(renderer,p)
    }
    spray(renderer,external,p)
    sky.position.copy(camera.position)
    uniforms.clock.value=time
    uniforms.feet.value.set(p.x,p.y,-p.s)
    uniforms.heightOverSnow.value=p.air
    uniforms.bank.value=p.edge
    uniforms.progress.value=p.s/course.finish
    visibility(p.s,low)
    ground.update(p.s)
    woods(p.s,low)
    rocks(p.s,external)
    courseFlags.draw(p.s)
    detail(p.s,time,external)
    flakes?.(renderer,p,low)
    renderer.clear()
    renderer.render(scene,camera)
    return sample(p.x,p.s)
  }
  function dispose(){
    const materials=new Set(),geometries=new Set()
    scene.traverse(object=>{
      if(object.material)materials.add(object.material)
      if(object.geometry)geometries.add(object.geometry)
    })
    for(const m of materials)m.dispose()
    for(const g of geometries)g.dispose()
    uniforms.beachProfile.value.dispose()
    shade.value.dispose()
    contact.dispose()
    athlete.dispose()
    courseFlags.dispose()
  }
  return {draw,dispose,prepare}
}
