import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCourse,initial,routes,step} from '../src/course.js'
import {shoreSamples,shoreSpan} from '../src/basin.js'
import {tile,span} from '../src/grid.js'
import {landscape} from '../src/environment.js'
import {brakeSide,stopMotion,finishCamera} from '../src/finish.js'
import {fjordCoast} from '../src/lake.js'

for(const route of routes)test(route.name+' ends at a single open shoreline, with no objects out on the lake',()=>{
  const c=createCourse(route)
  const env=landscape(c)
  const start=Math.floor(c.finish/span)*span
  const land=tile(c,env,start,false,true)
  const snow=tile(c,env,start-span,true)
  const level=Math.fround(c.lakeY)
  const p=land.getAttribute('position')
  assert.ok(p.count<65535)
  // Simulate the linear texture lookup used for ice and shallows.
  const samples=shoreSamples(c)
  const value=i=>samples[2*i]+samples[2*i+1]/256
  for(let x=-92;x<92;x+=.025){
    const u=(x/shoreSpan+.5)*samples.length/2-.5
    const i=Math.floor(u)
    const d=value(i)+(u-i)*(value(i+1)-value(i))
    assert.ok(Math.abs(c.finish+d-c.shore(x))<.006)
  }
  function edge(mesh,z){
    const pos=mesh.getAttribute('position'),row=new Map()
    for(let i=0;i<pos.count;i++)if(-pos.getZ(i)===z)row.set(pos.getX(i),pos.getY(i))
    return row
  }
  const seam=edge(land,start)
  assert.deepEqual(seam,edge(snow,start))
  assert.equal(land.index.count,6*(seam.size-1)*(p.count/seam.size-1))
  const coast=new Map()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),s=-p.getZ(i)
    assert.ok(s<=c.shore(x)+.001&&p.getY(i)>=level)
    if(p.getY(i)===level){
      assert.ok(Math.abs(s-c.shore(x))<.001)
      assert.ok(!coast.has(x))
      coast.set(x,s)
    }
  }
  assert.equal(coast.size,seam.size)
  assert.ok(land.index.count/3<30000)
  for(const type of ['rocks','trees','lights','cabins','poles']){
    for(const o of env[type])assert.ok(o.s<c.shore(o.x),type+' on the lake')
  }
})

test('the fjord waterline lookup has no gaps or vertical jumps',()=>{
  let previous=fjordCoast(0)
  for(let i=0;i<=2048;i++){
    const y=fjordCoast(i/2048)
    assert.ok(y>0&&y<.4&&Math.abs(y-previous)<.003)
    previous=y
  }
})

test('a recent left or right input selects the stop even when the skier straightens before the line',()=>{
  const c=createCourse()
  for(const side of [-1,1]){
    const p=initial(c,c.finish-24)
    p.speed=20
    let result
    for(let n=0;n<320&&!result;n++)result=step(c,p,{steer:n<20?side:0},[])
    assert.equal(result,'finish')
    assert.ok(Math.abs(p.angle)<.035)
    assert.equal(brakeSide(c,p),side)
    assert.equal(brakeSide(c,{...p,lastTurn:-side,turnAt:p.time,angle:side*.6}),-side)
    assert.equal(brakeSide(c,{...p,edge:0,angle:0,turnAt:p.time-5,x:c.center(c.finish)+side*8}),-side)
  }
})

test('the camera passes the matching shoulder and looks uphill after both left and right skids',()=>{
  for(const route of routes)for(const track of [false,true]){
    const c=createCourse(route,track,{width:6})
    for(const side of [-1,1])for(const aspect of [.46,1.33,1.78,2.16]){
      const start=Object.freeze({s:c.finish,speed:24,x:c.center(c.finish),time:137.2,edge:side*.56,angle:side*.25,air:0,vy:0})
      const move=stopMotion(c,start)
      const cam=new T.PerspectiveCamera(71,aspect,.085,1450)
      const end=move.sample(move.duration)
      assert.equal(move.side,side)
      assert.ok((end.x-start.x)*side>3.6)
      assert.ok(Math.abs(end.heading-side*Math.PI/2)<.043)
      assert.ok(Math.abs(c.shore(end.x)-end.s-.875)<.01)
      let prev,passed=false
      for(let i=0;i<=180;i++){
        const p=move.sample(i*move.duration/180)
        finishCamera(cam,c,move,p)
        assert.ok(cam.position.y>c.lakeY&&cam.position.y>c.height(cam.position.x,-cam.position.z))
        assert.ok((cam.position.x-p.x)*side>0)
        if(prev)assert.ok(cam.position.distanceTo(prev)<1.1)
        prev=cam.position.clone()
        if(-cam.position.z>p.s)passed=true
        if(passed)assert.ok(-cam.position.z>p.s)
        cam.updateMatrixWorld()
        const target=new T.Vector3(p.x,p.y+.88,-p.s).project(cam)
        assert.ok(Math.abs(target.x)<.95&&Math.abs(target.y)<.95,[route.id,aspect,side,track,i,target.x,target.y].join(' '))
      }
      assert.ok(passed)
      for(const reduced of [false,true]){
        finishCamera(cam,c,move,end,reduced)
        const v=cam.getWorldDirection(new T.Vector3())
        assert.ok(v.x*side<0&&v.z>.5&&v.y>0)
      }
      assert.equal(start.time,137.2)
    }
  }
})

test('late steering through a narrow finish or a miss keeps the camera above the bank and the skier in shot',()=>{
  const camera=new T.PerspectiveCamera(71,1.9,.085,1450)
  const torso=new T.Vector3()
  for(const route of routes)for(const track of [false,true]){
    const c=createCourse(route,track,{width:6})
    // Cross inside and outside either upright. Steer at the last moment,
    // even against the old heading or while still in the air.
    for(const offset of [-55,-3.2,-2.8,0,2.8,3.2,55])for(const speed of [6,26,35]){
      for(const angle of [-.91,0,.91])for(const side of [-1,1]){
        const move=stopMotion(c,{s:c.finish,x:c.center(c.finish)+offset,
          time:120,turnAt:119.98,lastTurn:side,edge:angle,angle,speed,air:speed>30?.9:0,vy:2.7})
        assert.equal(move.side,side)
        let passed=false
        for(let i=0;i<=80;i++){
          const frame=move.sample(move.duration*i/80)
          finishCamera(camera,c,move,frame)
          camera.updateMatrixWorld()
          const eye=camera.position
          assert.ok(eye.y>c.lakeY&&eye.y>c.height(eye.x,-eye.z))
          assert.ok(frame.s<c.shore(frame.x))
          torso.set(frame.x,frame.y+.88,-frame.s).project(camera)
          assert.ok(Math.abs(torso.x)<.95&&Math.abs(torso.y)<.95)
          if(passed)assert.ok(-eye.z>frame.s)
          if(-eye.z>frame.s)passed=true
        }
        assert.ok(passed&&-camera.position.z>c.shore(camera.position.x))
      }
    }
  }
})
