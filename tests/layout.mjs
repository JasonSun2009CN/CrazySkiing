import {chromium,webkit} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {gateSetup,routes} from '../src/course.js'
await mkdir('.test-output',{recursive:true})
const wk=process.argv.includes('--webkit')
const browser=wk?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const issues=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:wk,isMobile:wk})
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>issues.push(e.message))
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,340))})
  const ready=()=>page.waitForSelector('body[data-state=ready] #gateSetup')
  const choose=async id=>{await page.click('#'+id);await ready()}
  async function shot(name){
    await page.waitForTimeout(160)
    await page.screenshot({path:'.test-output/'+(wk?'wk-':'')+name+'.jpg',quality:92,scale:'css'})
    const errors=await page.evaluate(()=>{
      const box=r=>r.getBoundingClientRect()
      const outside=r=>r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5
      const nodes=[...document.querySelectorAll('dialog[open]' +(document.querySelector('dialog[open]')?' button':'')+',body:not(:has(dialog[open])) :is(button,#invitation,h1,#kicker,#message)')].filter(b=>box(b).width>0)
      const overlap=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1
      const errors=[]
      for(const [i,b] of nodes.entries()){
        if(outside(box(b)))errors.push('outside '+b.id)
        for(const other of nodes.slice(i+1))if(overlap(box(b),box(other)))errors.push('overlap '+b.id+' '+other.id)
      }
      return errors
    })
    if(errors.length)issues.push([name,...errors])
  }
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  await page.waitForSelector('body[data-state=ready] #track')
  assert.match(await page.textContent('#invitation'),/skiing for real/)
  await choose('track')
  await shot('setup-home')
  await page.click('#gateSetup')
  await shot('setup-desktop')
  await page.fill('#spacing','79')
  await page.fill('#width','6')
  const config=gateSetup(routes[0],{spacing:79,width:6})
  assert.ok((await page.textContent('#configuration')).includes(config.count+' gates'))
  await choose('applyGates')
  assert.match(await page.textContent('#layout'),/79 m apart · 6 m wide/)
  assert.ok((await page.textContent('#message')).includes(config.count+' pairs'))
  await choose('aurora')
  assert.match(await page.textContent('#layout'),/68 m apart · 13 m wide/)
  await page.click('#gateSetup')
  await page.fill('#width','25')
  await page.click('#applyGates')
  assert.equal(await page.isVisible('#gatePanel'),true)
  await page.click('#closeGates')
  await choose('first')
  assert.match(await page.textContent('#layout'),/79 m apart · 6 m wide/)
  await page.reload()
  await page.waitForSelector('body[data-state=ready] #track')
  await choose('track')
  assert.match(await page.textContent('#layout'),/79 m apart · 6 m wide/)
  await page.click('#gateSetup')
  await page.selectOption('#flagTarget','4')
  await page.fill('#width','19')
  await page.selectOption('#flagTarget','finish')
  await page.fill('#width','8')
  await page.selectOption('#flagTarget','')
  await page.fill('#width','8')
  await page.fill('#width','12')
  await page.fill('#spacing','60')
  await page.selectOption('#flagTarget','finish')
  assert.equal(await page.inputValue('#width'),'8')
  await page.click('#gateHeading')
  await shot('setup-individual')
  await choose('applyGates')
  assert.match(await page.textContent('#layout'),/60 m apart · 8–19 m wide/)
  await page.reload()
  await page.waitForSelector('body[data-state=ready] #track')
  await choose('track')
  await page.click('#gateSetup')
  for(const [target,width] of [['4','19'],['1','12'],['finish','8']]){
    await page.selectOption('#flagTarget',target)
    assert.equal(await page.inputValue('#width'),width)
    assert.equal(await page.inputValue('#widthSlider'),width)
  }
  await page.fill('#width','23')
  await page.keyboard.press('Escape')
  assert.equal(await page.isVisible('#gatePanel'),false)
  assert.match(await page.textContent('#layout'),/60 m apart · 8–19 m wide/)
  await page.click('#gateSetup')
  await page.click('#defaults')
  await choose('applyGates')
  assert.match(await page.textContent('#layout'),/63 m apart · 12 m wide/)
  for(const [width,height] of [[1024,768],[844,390],[667,375],[568,320],[393,852],[375,667],[320,568]]){
    await page.setViewportSize({width,height})
    await shot('setup-menu-'+width)
    await page.click('#gateSetup')
    await shot('setup-panel-'+width)
    await page.click('#closeGates')
  }
  console.log(wk?'WebKit':'Chrome','Gate and viewport checks',issues)
  assert.deepEqual(issues,[])
}finally{await browser.close()}
