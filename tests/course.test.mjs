import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initial,step,makeForest,guide,finish,height} from '../src/course.js'
const trees=makeForest(),dt=1/120
function advance(p,n,input,world=trees){
  for(let i=0;i<n;i++){
    const event=step(p,{steer:0,...input(p,i)},world,dt)
    if(event)return event
  }
}
test('the guide skis the entire route, lands the lip and finishes',()=>{
  const p=initial()
  let air=0
  assert.equal(advance(p,6500,()=>{air=Math.max(air,p.air);return {steer:guide(p)}}),'finish')
  assert.ok(air>1 && p.s>=finish && p.speed<34)
})
test('unsteered descent meets an obstacle, restart returns to the clearing',()=>{
  const p=initial()
  assert.equal(advance(p,4000,()=>({})),'crash')
  assert.ok(p.s>280 && p.s<500)
  const retry=initial(p.s-22)
  assert.equal(advance(retry,240,()=>({})),undefined)
  assert.ok(retry.s<p.s)
})
test('braking stops the skier, tucking adds speed and steering moves across the hill',()=>{
  const p=initial(),q=initial()
  advance(p,420,()=>({tuck:true,steer:1}))
  advance(q,420,()=>({}))
  assert.ok(p.x>q.x+2 && p.speed>q.speed)
  advance(p,480,()=>({brake:true}))
  assert.equal(p.speed,0)
})
test('jump leaves snow and returns to the ground',()=>{
  const p=initial()
  advance(p,360,()=>({}))
  advance(p,35,(_,i)=>({jump:i===0}))
  assert.ok(p.air>.4)
  advance(p,120,()=>({}))
  assert.ok(Math.abs(p.y-height(p.x,p.s))<.01)
})
test('route limits and tree collisions are enforced',()=>{
  const p=initial()
  assert.equal(step(p,{steer:0},[{x:p.x,s:p.s,y:p.y,h:12}],dt),'crash')
  p.x=74
  assert.equal(step(p,{steer:0},trees,dt),'boundary')
})
