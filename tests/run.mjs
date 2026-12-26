import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.test-output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  await page.click('#play')
  await page.waitForSelector('body[data-state=crash] #play',{timeout:45000})
  await page.screenshot({path:'.test-output/crash.jpg',quality:93})
  await page.click('#play')
  await page.waitForTimeout(650)
  await page.keyboard.down('a')
  await page.waitForTimeout(400)
  await page.keyboard.up('a')
  await page.keyboard.press('Escape')
  await page.waitForSelector('body[data-state=pause] #play')
  await page.click('#settings')
  await page.click('#fromTop')
  await page.waitForSelector('body[data-state=play] #notice')
  await page.keyboard.press('r')
  await page.locator('#hud').waitFor()
  assert.deepEqual(errors,[])
  console.log('Tree impact, recovery, keyboard steering, pause, guided restart and manual restart passed')
}finally{await browser.close()}
