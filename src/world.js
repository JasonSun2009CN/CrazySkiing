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
  const uniforms={...assets,shade,mapScale,feet:uniform(new T.Vector3()),
    sun:uniform(new T.Vector3(env.sun[0],env.sun[1],-env.sun[2]).normalize()),heightOverSnow:uniform(0),
    bank:uniform(0),clock:uniform(0),progress:uniform(0)}
  const sky=skyDome(scene,uniforms,lightCode)
  const ground=terrain(scene,course,env,uniforms,lightCode)
  const woods=wood(scene,course,env,uniforms,lightCode)
  const rocks=granite(scene,env,uniforms,lightCode)
  const courseFlags=gateCourse(scene,course,uniforms,lightCode)
  const flakes=course.storm?snowfall(scene,uniforms,lightCode):null
  const detail=resortDetails(scene,env,uniforms,lightCode)
  function draw(renderer,camera,p,time,low){
    sky.position.copy(camera.position)
    uniforms.clock.value=time
    uniforms.feet.value.set(p.x,p.y,-p.s)
    uniforms.heightOverSnow.value=p.air
    uniforms.bank.value=p.edge
    uniforms.progress.value=p.s/course.finish
    ground(p.s)
    woods(p.s,low)
    rocks(p.s)
    courseFlags.draw(p.s)
    detail(p.s,time)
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
    shade.value.dispose()
    courseFlags.dispose()
  }
  return {draw,dispose}
}
