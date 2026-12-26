import {mkdir} from "node:fs/promises"
await mkdir(".test-output",{recursive:true})
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1280,height:800}})
page.on('pageerror',e=>console.log(e.message))
page.on('console',m=>console.log(m.text().slice(0,2500)))
await page.goto(pathToFileURL('CrazySkiing.html').href)
const snap=async s=>{await page.waitForTimeout(300);await page.screenshot({path:'.test-output/'+s+'.jpg',quality:92})}
await page.waitForTimeout(1300)
console.log(await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');return [gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),document.body.dataset.state]}))
await snap('start')
await page.keyboard.press('Enter')
await page.waitForTimeout(800)
await snap('ski')
await page.keyboard.press('Escape')
await snap('pause')
await page.setViewportSize({width:844,height:390})
await snap('mobile')
await page.setViewportSize({width:390,height:844})
await snap('phone')
}finally{await browser.close()}
