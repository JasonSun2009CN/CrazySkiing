// Run a custom race through the same controls used on a phone, then rotate
// during the stop. Only the test clock is accelerated, never the skier.
import {chromium,webkit} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {installClock} from './frame-clock.mjs'
import {createCourse,initial,guide,step,routes} from '../src/course.js'
import {stopwatch} from '../src/race.js'

const wk=process.argv.includes('--webkit')
const engine=wk?'WebKit':'Chrome'
const route=routes.find(r=>r.id==='snow')
const course=createCourse(route,true,{spacing:35,width:6})
const n=course.gates.length
const skier=initial(course)
while(!step(course,skier,{steer:guide(course,skier)},[])){}
const time=stopwatch(skier.time)
const errors=[]
await mkdir('.test-output',{recursive:true})
const browser=wk?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await installClock(page)
  const snap=name=>page.screenshot({path:'.test-output/'+engine+'-custom-'+name+'.jpg',quality:93})
  const ready=()=>page.waitForSelector('body[data-state=ready] #guide')
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  await ready()
  await page.tap('#snow')
  await ready()
  await page.tap('#track')
  await ready()
  await page.tap('#gateSetup')
  for(const id of ['spacing','width']){
    const slider=page.locator('#'+id+'Slider')
    const r=await slider.boundingBox()
    await page.touchscreen.tap(r.x+2,r.y+r.height/2)
    assert.equal(Number(await page.inputValue('#'+id)),course.setup[id])
  }
  assert.match(await page.textContent('#configuration'),new RegExp(n+' gates'))
  await snap('setup')
  await page.tap('#applyGates')
  await ready()
  assert.match(await page.textContent('#layout'),/35 m apart · 6 m wide/)
  assert.ok((await page.textContent('#message')).includes(n+' pairs'))
  await page.evaluate(async()=>{
    await window.lockTime()
    document.getElementById('guide').click()
    window.framesBy(14,250)
  })
  assert.ok((await page.textContent('#gates')).includes('1 / '+n))
  // Step by 1/4 second, stopping on the frame that contains the crossing.
  const frames=Math.ceil((3+skier.time)*4)-14
  for(let i=0;i<frames;i+=20){
    await page.evaluate(n=>window.framesBy(n,250),Math.min(frames-i,20))
  }
  assert.equal(await page.getAttribute('body','data-film'),'true')
  assert.equal(await page.textContent('#finalClock'),time)
  assert.ok(await page.isVisible('#skip'))
  await page.evaluate(()=>window.framesBy(13))
  await snap('stop')
  await page.setViewportSize({width:320,height:568})
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('resize'))
    window.framesBy(40)
  })
  assert.ok(await page.isVisible('#home'))
  assert.equal(await page.isVisible('#skip'),false)
  assert.equal(await page.textContent('#timer'),time)
  assert.ok((await page.textContent('#message')).startsWith(n+' / '+n+' gates'))
  assert.match(await page.textContent('#detail'),/Practice/)
  assert.equal(await page.textContent('#record'),'')
  await snap('result')
  const tops=await page.evaluate(()=>['play','guide','home'].map(id=>document.getElementById(id).getBoundingClientRect().top))
  assert.equal(new Set(tops).size,1,'the three finish buttons should fit in a single row')
  assert.deepEqual(errors,[])
  console.log(engine,route.name,'35 m × 6 m',n+'/'+n,time,'touch setup, finish camera and rotated result passed')
}finally{await browser.close()}
