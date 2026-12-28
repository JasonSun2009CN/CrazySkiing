import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCourse,gateSetup,guide,initial,lowerBound,routes,step} from '../src/course.js'
import {landscape} from '../src/environment.js'
import {stopMotion,finishCamera} from '../src/finish.js'
import {recordKey,scoreGate,timing} from '../src/race.js'

test('all route layouts preserve exact whole-metre spacing and pole separation through the arch',()=>{
  const keys=new Set()
  for(const route of routes){
    for(let spacing=35;spacing<=150;spacing++){
      for(const width of [6,13,24]){
        const course=createCourse(route,true,{spacing,width})
        const {gates,finish}=course
        const {count,first}=gateSetup(route,{spacing,width})
        assert.equal(gates.length,count)
        assert.ok(first>=route.firstGate&&first<route.firstGate+spacing)
        for(const [i,gate] of gates.entries()){
          assert.equal(gate.width,width)
          assert.equal(gate.s,first+i*spacing)
          assert.ok(Math.abs(gate.x-course.center(gate.s))+width*.5<course.clearing(gate.s))
        }
        assert.equal(gates.at(-1).s,finish)
        assert.ok(gates.at(-1).finish)
        const key=recordKey(course)
        assert.ok(!keys.has(key))
        keys.add(key)
      }
    }
  }
})

test('bad saved settings cannot generate zero spacing, empty courses or non-finite widths',()=>{
  for(const route of routes){
    const setup=gateSetup(route,{spacing:0,width:1000})
    assert.equal(setup.spacing,35)
    assert.equal(setup.width,24)
    assert.deepEqual(gateSetup(route,{spacing:Infinity,width:'6'}),gateSetup(route))
    assert.equal(gateSetup(route,{spacing:337,width:-11}).spacing,150)
  }
})

test('gate-specific widths drive scoring, clearance and the record for the exact layout',()=>{
  const config={spacing:60,width:12,widths:{1:6,2:24,finish:8,1000:11}}
  for(const route of routes){
    const c=createCourse(route,true,config),[a,b,third]=c.gates
    assert.deepEqual([a.width,b.width,third.width,c.gates.at(-1).width],[6,24,12,8])
    assert.equal(c.setup.widths[1000],undefined)
    assert.deepEqual(c.setup,gateSetup(route,c.setup))
    assert.ok(c.clearing(b.s)>Math.abs(c.center(b.s)-b.x)+b.width/2)
    const race=timing()
    for(const g of [a,b]){
      const x=g.x+5
      scoreGate(race,c.gates,x,g.s-1,g.s-1,{x,s:g.s+1,time:g.s+1})
    }
    assert.equal(race.hits,1)
    assert.equal(race.misses,1)
    assert.equal(race.penalty,3)
    const reversed=createCourse(route,true,{...config,widths:{1:24,2:6,finish:8}})
    assert.notEqual(recordKey(c),recordKey(reversed))
    const spaced=createCourse(route,true,{...config,spacing:127})
    assert.equal(spaced.gates.at(-1).width,8)
    assert.equal(spaced.gates[1].width,24)
    assert.notEqual(recordKey(c),recordKey(spaced))
  }
})

test('the full opening of each gate is clear of trees, rocks, towers and buildings',()=>{
  for(const route of routes){
    // Object placement is driven by the widest gate, with a floor at the
    // original width. Every narrower combination fits the same corridor.
    const widths=process.env.ALL_WIDTHS?
      Array.from({length:25-route.gateWidth},(_,i)=>route.gateWidth+i):[route.gateWidth,24]
    for(const width of widths){
      const {obstacles}=landscape(createCourse(route,true,{width}))
      for(let spacing=35;spacing<=150;spacing++){
        const {gates}=createCourse(route,true,{spacing,width})
        for(const gate of gates){
          for(let i=lowerBound(obstacles,gate.s-14);i<obstacles.length;i++){
            const object=obstacles[i]
            if(object.s>gate.s+14)break
            const dx=Math.max(0,Math.abs(object.x-gate.x)-width/2)
            const gap=Math.hypot(dx,object.s-gate.s)-object.radius
            assert.ok(gap>1,route.id+' at '+gate.s+' m for '+spacing+' × '+width)
          }
        }
      }
    }
  }
})

test('the guide can complete a tight layout on each route and jump through the former problem bend',()=>{
  for(const route of routes){
    for(const spacing of route.id==='first'?[35,79,150]:[35,150]){
      const course=createCourse(route,true,{spacing,width:6}),p=initial(course)
      const {obstacles}=landscape(course)
      let event,i=0
      while(!event&&p.time<250){
        const {s,x}=p
        event=step(course,p,{steer:guide(course,p)},obstacles)
        const gate=course.gates[i]
        if(p.s>=gate.s){
          const crossing=x+(p.x-x)*(gate.s-s)/(p.s-s)
          assert.ok(Math.abs(crossing-gate.x)<=3,route.id+' gate '+i)
          i++
        }
      }
      assert.equal(event,'finish')
      assert.equal(i,course.gates.length)
    }
  }
})

test('the snowline meets the water and the runout is clear across the full playable width',()=>{
  for(const route of routes){
    const course=createCourse(route,true)
    const {obstacles,rocks}=landscape(course)
    const near=obstacles.slice(lowerBound(obstacles,route.length-6))
    assert.equal(near.length,0)
    for(const rock of rocks.filter(r=>Math.abs(r.x)<95 && r.s>course.finish)){
      assert.ok(rock.s-1.4*rock.depth>course.finish+40,'clear camera channel at '+rock.x)
    }
    for(let x=-92;x<=92;x+=2){
      const edge=course.shore(x)
      assert.ok(Math.abs(course.height(x,edge)-course.lakeY)<1e-5)
      assert.ok(course.height(x,edge-.5)>course.lakeY)
      assert.ok(course.height(x,edge+.5)<course.lakeY)
    }
  }
})

test('the moving camera clears both arch uprights after a narrow pass or a miss',()=>{
  const cam=new T.PerspectiveCamera(70,1.8,.085,1450)
  for(const width of [6,13,24]){
    const course=createCourse(routes[0],true,{width})
    const g=course.gates.at(-1)
    for(const edge of [-1,1])for(const distance of [-1.5,-.2,.2,1.5]){
      for(const angle of [-.91,0,.91])for(const speed of [.3,20,35]){
        const x=g.x+edge*(width/2+distance)
        const move=stopMotion(course,{speed,x,angle,s:course.finish,air:0,vy:0})
        let low=0,high=move.stop
        for(let i=0;i<19;i++){
          const t=(low+high)/2
          finishCamera(cam,course,move,move.sample(t))
          if(-cam.position.z<g.s)low=t
          else high=t
        }
        const dx=Math.abs(cam.position.x-g.x)-width/2
        assert.equal(Math.sign(dx),Math.sign(distance))
        assert.ok(Math.abs(dx)>1.35)
      }
    }
  }
})

test('the runout handles slow, fast, airborne and oblique crossings without changing race time',()=>{
  for(const route of routes){
    const course=createCourse(route)
    for(const x of [-77,0,77])for(const speed of [.3,20,35])for(const angle of [-.84,0,.84]){
      const start={s:course.finish,time:143.217,x,speed,angle,air:speed>30?.91:0,vy:1.6}
      const motion=stopMotion(course,Object.freeze(start))
      const end=motion.sample(motion.duration)
      assert.equal(end.speed,0)
      assert.equal(end.air,0)
      assert.ok(Math.abs(end.heading-motion.side*Math.PI/2)<.043)
      if(angle)assert.equal(motion.side,Math.sign(angle))
      const margin=course.shore(end.x)-end.s
      assert.ok(margin>.65&&margin<1.08)
      assert.ok(end.y>course.lakeY)
      let s=course.finish,skid=0
      for(let i=0;i<=100;i++){
        const frame=motion.sample(i*motion.duration/100)
        assert.ok(frame.s>=s-1e-6&&frame.s<course.shore(frame.x)&&frame.y>course.lakeY)
        s=frame.s
        skid=Math.max(skid,frame.skid)
      }
      assert.ok(skid>.9)
      assert.equal(start.time,143.217)
    }
  }
})

test('the finish camera overtakes the skier, turns uphill and looks up from above the water',()=>{
  const course=createCourse()
  const motion=stopMotion(course,{speed:23,x:1,angle:.02,s:course.finish,air:0,vy:0})
  for(const aspect of [.46,1.33,1.78,2.16]){
    const cam=new T.PerspectiveCamera(70,aspect,.085,1450)
    const start=motion.sample(0),end=motion.sample(motion.duration)
    finishCamera(cam,course,motion,start)
    assert.ok(cam.position.z>-start.s)
    finishCamera(cam,course,motion,end)
    const v=cam.getWorldDirection(new T.Vector3())
    assert.ok(cam.position.z<-end.s&&cam.position.y<end.y+.5&&cam.position.y>course.lakeY)
    assert.ok(v.y>0&&v.z>.5)
    for(const height of [0,1.88]){
      const ndc=new T.Vector3(end.x,end.y+height,-end.s).project(cam)
      assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1)
    }
  }
})
