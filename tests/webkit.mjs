// Use desktop WebKit with touch emulation. This exercises WebKit's shader
// compiler, on-screen controls and viewport layout, not a physical iOS GPU.
import {webkit} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {routes} from '../src/course.js'

await mkdir('.test-output',{recursive:true})
const browser=await webkit.launch({headless:true})
try{
  const page=await browser.newPage({viewport:{width:852,height:393},isMobile:true,hasTouch:true,deviceScaleFactor:2})
  const errors=[]
  page.setDefaultTimeout(16000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error'){errors.push(m.text().slice(0,500));console.error(errors.at(-1))}
  })
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  const wait=async state=>page.waitForSelector('body[data-state='+state+']')
  const snap=async name=>page.screenshot({path:'.test-output/webkit-'+name+'.jpg',quality:92,scale:'css'})
  console.log('WebKit',browser.version())
  await wait('ready')
  await snap('menu')
  await page.tap('#track')
  await wait('ready')
  for(const {id,name} of routes){
    await page.tap('#'+id)
    await wait('ready')
    assert.equal(await page.textContent('#title'),name)
    await page.tap('#play')
    await wait('play')
    await page.waitForSelector('#countdown')
    await page.waitForSelector('#countdown',{state:'hidden'})
    await page.waitForTimeout(780)
    assert.ok((await page.textContent('#timer'))>'00:00.80')
    assert.ok(Number(await page.textContent('#speed'))>0)
    await snap(id)
    await page.tap('#pause')
    await wait('pause')
    await page.tap('#home')
    await wait('ready')
    console.log(id,'countdown, clock, input and pause passed')
  }
  await page.setViewportSize({width:393,height:852})
  await snap('portrait')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
