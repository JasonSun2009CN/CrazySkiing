import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCourse,guide,initial,lowerBound,routes,step,STEP} from '../src/course.js'
import {landscape} from '../src/environment.js'
import {getBest,MISS_SECONDS,recordKey,scoreGate,stopwatch,submit,timing} from '../src/race.js'

const begin=(index=0,track=false)=>createCourse(routes[index],track)
const forward={steer:0}
function advance(c,p,n,input=()=>forward,obstacles=[]){
  for(let i=0;i<n;i++){
    const event=step(c,p,input(p,i),obstacles)
    if(event)return event
  }
}

for(const route of routes)for(const track of [false,true]){
  test(route.name+' • '+(track?'Track':'Freeride')+' has a continuous skiable line to the finish',()=>{
    const c=createCourse(route,track)
    const p=initial(c),race=timing()
    const env=landscape(c)
    assert.ok(c.finish>=2000)
    assert.equal(c.gates.length>0,track)
    if(track){
      assert.equal(c.gates.at(-1).s,c.finish)
      assert.equal(c.gates.at(-1).finish,true)
      for(const [i,gate] of c.gates.entries()){
        assert.ok(gate.width>=11)
        assert.ok(gate.s-(c.gates[i-1]?.s||0)>=55)
        assert.equal(gate.id,i)
      }
    }
    assert.ok(env.trees.length>10000)
    assert.ok(env.obstacles.length>1000)
    assert.ok(env.obstacles.every((o,i)=>o.s>=(env.obstacles[i-1]?.s??-Infinity)))
    if(c.night)assert.ok(env.lights.length>50)
    if(c.resort)assert.ok(env.lifts.length>=2 && env.cabins.length>=8)
    if(c.storm)assert.ok(env.trees.some(t=>t.type>=6))
    let event,maxAir=0,maxError=0
    for(let tick=1;tick<240/STEP;tick++){
      const {x,s,time}=p
      const steer=guide(c,p)
      assert.ok(steer>=-1&&steer<=1)
      event=step(c,p,{steer},env.obstacles)
      maxAir=Math.max(maxAir,p.air)
      maxError=Math.max(maxError,Math.abs(p.x-c.path(p.s)))
      assert.ok(Number.isFinite(p.y)&&p.air>=0&&p.s>=s&&p.time>time)
      if(track)scoreGate(race,c.gates,x,s,time,p)
      if(event)break
    }
    assert.equal(event,'finish')
    assert.equal(p.s,c.finish)
    assert.ok(p.drop>560 && p.top<35 && p.time>90)
    assert.ok(maxError<4)
    if(c.alpine)assert.ok(maxAir>4.5 && maxAir<6)
    assert.equal(race.hits,c.gates.length)
    assert.equal(race.penalty,0)
    assert.ok(race.splits.every((t,i)=>t>(race.splits[i-1]??0)))
    if(track)assert.equal(race.splits.at(-1),p.time)
    assert.equal(submit(c,p.time,race,true,0),false)
  })
}

test('the first drop coincides with the clean opening after the scrub',()=>{
  const c=begin(),p=initial(c)
  let takeoff,landing
  while(p.time<8){
    step(c,p,{steer:guide(c,p)},[])
    if(p.air>.05&&!takeoff)takeoff=p.time
    if(p.touchdown>0&&!landing)landing=p.touchdown
  }
  assert.ok(takeoff>4.15&&takeoff<4.5)
  assert.ok(landing>5.25&&landing<5.7)
  assert.ok(p.impact>.78)
  assert.ok(c.height(-3,11)<c.height(3,11))
  assert.ok(c.height(0,11)-c.height(3,11)>1)
  assert.ok(c.height(0,54)-c.height(3,54)<1)
  assert.ok(c.height(0,54)-c.height(15,54)>4)
})

test('steering, tucking, braking and resuming affect the physical skier',()=>{
  const c=begin(1),p=initial(c),q=initial(c)
  advance(c,p,540,()=>({steer:0,tuck:true}))
  advance(c,q,540)
  assert.ok(p.speed>q.speed)
  advance(c,p,94,()=>({steer:1}))
  assert.ok(p.x>q.x+2 && p.angle>.48)
  advance(c,p,470,()=>({steer:0,brake:true}))
  assert.equal(p.speed,0)
  const stopped=p.s
  advance(c,p,80)
  assert.ok(p.s>stopped)
})

test('jumps clear the snow and a second midair jump gives no extra launch',()=>{
  const c=begin(1),p=initial(c)
  advance(c,p,355)
  advance(c,p,36,(_,i)=>({steer:0,jump:i===0}))
  assert.ok(p.air>.5)
  const clone={...p}
  step(c,p,{steer:0,jump:true},[])
  step(c,clone,forward,[])
  assert.equal(p.vy,clone.vy)
  advance(c,p,136)
  assert.ok(Math.abs(p.y-c.height(p.x,p.s))<.01&&p.touchdown>0)
})

test('actual trees cause a crash, and an uphill recovery starts clear',()=>{
  const c=begin(),{obstacles}=landscape(c),p=initial(c)
  assert.equal(advance(c,p,4800,()=>forward,obstacles),'crash')
  assert.ok(p.s>200 && p.s<700)
  const retry=initial(c,p.s-22)
  assert.equal(advance(c,retry,152,()=>forward,obstacles),undefined)
  assert.ok(retry.s<p.s)
  retry.x=79
  assert.equal(step(c,retry,forward,[]),'boundary')
})

test('collision index includes duplicates and ignores obstacles below the skis',()=>{
  const c=begin(1),p=initial(c)
  const obstacles=[-24,0,0,1,18].map(s=>({s,x:0,y:p.y,h:1,radius:.43}))
  assert.equal(lowerBound(obstacles,0),1)
  assert.equal(lowerBound(obstacles,30),5)
  assert.equal(step(c,p,forward,obstacles),'crash')
  p.y+=2;p.air=2
  assert.equal(step(c,p,forward,obstacles),undefined)
})

test('gates interpolate across the flag plane and accept an airborne or on-edge crossing',()=>{
  const race=timing()
  const gates=[{s:20,x:0,width:12},{s:75,x:5,width:14}]
  assert.equal(scoreGate(race,gates,-6,19,1,{s:19.9,x:-6,time:1.09}),null)
  const pass=scoreGate(race,gates,-5,19,1,{s:21,x:-7,time:1.2,air:2})
  assert.equal(pass.hit,true)
  assert.equal(pass.at,1.1)
  const miss=scoreGate(race,gates,13,74,5,{s:76,x:14,time:5.2})
  assert.equal(miss.hit,false)
  assert.equal(race.penalty,MISS_SECONDS)
  assert.equal(miss.split,5.1+MISS_SECONDS)
  assert.equal(scoreGate(race,gates,3,74,7,{s:76,x:6,time:7.2}),null)
  assert.equal(race.hits,1)
  assert.equal(race.misses,1)
})

test('only complete unassisted times are saved and penalties affect the ranking',()=>{
  const c=begin(1,true),other=begin(1,false),race=timing()
  assert.equal(getBest(c),undefined)
  assert.equal(submit(c,110,race,false,0),false)
  for(const g of c.gates){
    const x=g.id===6?g.x+g.width:g.x
    scoreGate(race,c.gates,x,g.s-1,g.id*2,{x,s:g.s+1,time:g.id*2+1})
  }
  assert.equal(submit(c,110,race,true,0),false)
  assert.equal(submit(c,110,race,false,1),false)
  assert.equal(submit(c,110,race,false,0),true)
  assert.equal(getBest(c).time,113)
  assert.equal(getBest(c).misses,1)
  assert.equal(submit(c,112,race,false,0),false)
  assert.equal(getBest(other),undefined)
  assert.equal(getBest(begin(0,true)),undefined)
  assert.notEqual(recordKey(c),recordKey(other))
})

test('the stopwatch rounds to hundredths including minute rollover',()=>{
  assert.equal(stopwatch(0),'00:00.00')
  assert.equal(stopwatch(59.998),'01:00.00')
  assert.equal(stopwatch(146.153),'02:26.15')
})
