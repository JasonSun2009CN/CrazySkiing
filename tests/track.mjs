import {installClock} from './frame-clock.mjs'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {initial,step,guide,createCourse,routes} from '../src/course.js'
import {landscape} from '../src/environment.js'
import {scoreGate,timing,stopwatch} from '../src/race.js'

// Plan ordinary 125 ms left/right key taps on the reference physics. The
// browser below receives only these key events and an accelerated test clock.
export function schedule(skip) {
 const c=createCourse(routes[0],true),env=landscape(c),p=initial(c),r=timing(),keys=[]
 const miss=c.gates[2]
 while(p.time<200){
    let gx=guide(c,p)
    if(skip && p.s>miss.s-37 && p.s<miss.s+4)gx=guide({path:s=>c.path(s)-10.25},p)
    const steer=Math.sign(gx)*(Math.abs(gx)>.25)
    keys.push(steer)
    for(let i=0;i<15;i++){
      const {x,s,time}=p
      const ev=step(c,p,{steer},env.obstacles)
      scoreGate(r,c.gates,x,s,time,p)
      if(ev)return {ev,keys,score:r.hits,penalty:r.penalty,total:stopwatch(p.time+r.penalty),raw:stopwatch(p.time)}
    }
 }
}

await mkdir('.test-output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  await installClock(page)
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  await page.waitForSelector('body[data-state=ready] #track')
  await page.click('#track')
  await page.waitForSelector('body[data-state=ready][data-track=true] #play')
  await page.click('#sound')
  await page.evaluate(()=>window.lockTime())
  for(const skip of [true,false]){
    const {ev,keys,score,penalty,total,raw}=schedule(skip)
    assert.equal(ev,'finish')
    assert.equal(penalty,skip?3:0)
    const start=await page.evaluate(()=>{
      document.querySelector('#play').click()
      window.framesBy(16)
      const status=[document.querySelector('#countdown').textContent,document.querySelector('#timer').textContent]
      window.framesBy(8)
      document.querySelector('#pause').click()
      window.framesBy(16)
      document.querySelector('#play').click()
      return status
    })
    assert.deepEqual(start,['1','00:00.00'])
    let previous=0
    for(let i=0;i<keys.length;i+=28){
      previous=await page.evaluate(([keys,prev])=>{
        const key=(value,down)=>document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:value>0?'KeyD':'KeyA',bubbles:true}))
        for(const k of keys){
          if(k!==prev){
            if(prev)key(prev,false)
            if(k)key(k,true)
            prev=k
          }
          window.framesBy(1)
        }
        return prev
      },[keys.slice(i,i+28),previous])
      if(skip&&i===112)await page.screenshot({path:'.test-output/timed-drive.jpg',quality:95})
    }
    const result=await page.evaluate(()=>[document.body.dataset.state,...['title','message','detail','record','timer'].map(id=>document.getElementById(id).textContent)])
    console.log(result)
    assert.equal(result[0],'finish')
    assert.ok(result[1].endsWith(total))
    assert.ok(result[2].startsWith(score+' / 37 gates')&&result[2].includes(raw))
    assert.equal(result[3],'New personal best')
    assert.ok(result[4].endsWith(total))
    assert.equal(result[5],total)
    assert.ok(await page.isVisible('#skip'))
    await page.evaluate(()=>window.framesBy(12))
    assert.equal(await page.textContent('#finalClock'),total)
    if(skip)await page.evaluate(()=>{document.getElementById('skip').click();window.framesBy(1)})
    else await page.evaluate(()=>window.framesBy(40))
    assert.ok(await page.isVisible('#home'))
    assert.equal(await page.isVisible('#skip'),false)
    assert.equal(await page.textContent('#timer'),total)
    await page.screenshot({path:'.test-output/result-'+(skip?'skip':'complete')+'.jpg',quality:95})
  }
  for(const [width,height] of [[844,390],[390,844],[375,667],[320,568]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{
      window.dispatchEvent(new Event('resize'))
      window.framesBy(2)
    })
    await page.screenshot({path:'.test-output/result-'+width+'.jpg',quality:95})
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
