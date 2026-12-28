// Match the final pitch in the reported 95 km/h, 195 m view. The test
// uses the packaged game, its own physics and one short takeover input.
import {chromium,webkit} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {installClock} from './frame-clock.mjs'

const wk=process.argv.includes('--webkit')
const before=process.argv.includes('--before')
const low=process.argv.includes('--low')
const brave=process.argv.includes('--brave')
const engine=wk?'webkit':brave?'brave':'chrome'
const side=process.argv.includes('--left')?'left':process.argv.includes('--right')?'right':''
const folder='.test-output'
await mkdir(folder,{recursive:true})
const app=brave?{executablePath:'/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'}:{channel:'chrome'}
const browser=wk?await webkit.launch():await chromium.launch({...app,args:['--enable-gpu']})
try{
  const page=await browser.newPage({
    viewport:{width:1440,height:785},reducedMotion:'no-preference'
  })
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  const snap=async name=>{
    const prefix=engine+(before?'-before':'')+(low?'-low':'')+(side?'-'+side:'')
    await page.screenshot({path:folder+'/'+prefix+'-basin-'+name+'.jpg',quality:96})
  }
  await installClock(page)
  const file=before?folder+'/checkpoints/lakeshore.html':'CrazySkiing.html'
  await page.goto(pathToFileURL(file).href)
  await page.waitForSelector('body[data-state=ready] #guide')
  await page.click('#sound')
  await page.evaluate(async quality=>{
    const q=document.querySelector('#quality')
    q.value=quality
    q.dispatchEvent(new Event('change'))
    await window.lockTime()
    document.querySelector('#guide').click()
  },low?'low':'high')
  const advance=(n,ms)=>page.evaluate(([n,ms])=>window.framesBy(n,ms),[n,ms])
  for(let i=0;i<392;i+=16)await advance(Math.min(16,392-i),250)
  await page.keyboard.down('w')
  await advance(1,1000/60)
  await page.keyboard.up('w')
  for(let i=0;i<8;i++)await advance(19,1000/60)
  const speed=await page.textContent('#speed')
  const distance=await page.textContent('#progress')
  console.log(engine,file,speed+' km/h',distance)
  await snap('195')
  assert.equal(speed,'95')
  assert.equal(distance,'195 m left')
  assert.ok(await page.isVisible('#hud'))
  for(const [name,frames] of [['slope',47],['runout',56],['line',45]]){
    await advance(frames,50)
    await snap(name)
  }
  if(side){
    for(let n=0;n<18&&Number.parseInt(await page.textContent('#progress'))>8;n++)await advance(1,50)
    assert.equal(await page.getAttribute('body','data-state'),'play')
    await page.keyboard.down(side==='left'?'a':'d')
  }
  for(let i=0;i<18&&await page.getAttribute('body','data-state')==='play';i++)await advance(2,50)
  if(side)await page.keyboard.up(side==='left'?'a':'d')
  assert.equal(await page.getAttribute('body','data-film'),'true')
  await advance(34,50)
  await snap('brake')
  await advance(25,50)
  await snap('bank')
  await advance(60,50)
  assert.ok(await page.isVisible('#home'))
  await snap('finish')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
