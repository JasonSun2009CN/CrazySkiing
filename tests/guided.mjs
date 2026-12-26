import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
await mkdir('.test-output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  await page.click('#guide')
  const epoch=Date.now()
  for(const sec of [5,9,12,16,20,24,29,33,37,41,45]){
    await page.waitForTimeout(Math.max(1,sec*1000+epoch-Date.now()))
    const value=await page.evaluate(()=>[document.body.dataset.state,document.querySelector('#progress').textContent,document.querySelector('#fps').textContent])
    console.log(sec,...value)
    await page.screenshot({path:'.test-output/guide'+sec+'.jpg',quality:94})
  }
  await page.waitForSelector('body[data-state=finish] #play',{timeout:15000})
  assert.deepEqual(errors,[])
}finally{await browser.close()}
