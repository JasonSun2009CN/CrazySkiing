import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.test-output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(7500)
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  await page.waitForSelector('body[data-state=ready] #guide')
  const session=await page.context().newCDPSession(page)
  const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
  const snap=async name=>{
    await page.waitForTimeout(350)
    await page.screenshot({path:'.test-output/'+name+'.jpg',quality:92,scale:'css'})
    const overflow=await page.locator('button:visible').evaluateAll(bs=>bs.filter(b=>{
      const r=b.getBoundingClientRect()
      return r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight
    }).map(b=>b.id))
    assert.deepEqual(overflow,[])
  }
  await snap('landscape')
  await page.tap('#guide')
  await page.waitForTimeout(1300)
  await touch('touchStart',196,166)
  await touch('touchMove',302,166)
  await page.locator('#hud').waitFor()
  await snap('turn')
  await touch('touchEnd')
  await page.tap('#jump')
  await page.tap('#pause')
  await page.waitForSelector('body[data-state=pause] #play')
  await page.tap('#settings')
  await page.selectOption('#quality','low')
  await page.tap('#panel[open] [aria-label="Close settings"]')
  await page.tap('#play')
  await page.setViewportSize({width:390,height:844})
  await snap('portrait')
  await page.tap('#pause')
  await page.setViewportSize({width:1180,height:820})
  await snap('tablet')
  await page.tap('#restart')
  await page.waitForSelector('body[data-state=play] #pause')
  assert.deepEqual(errors,[])
  console.log('Touch takeover, turn, jump, pause, quality, resize, resume and restart passed')
}finally{await browser.close()}
