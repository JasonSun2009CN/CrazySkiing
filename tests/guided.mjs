import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createCourse,routes} from '../src/course.js'

await mkdir('.test-output',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
const errors=[]
const cases=process.argv.slice(2)
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.goto(pathToFileURL('CrazySkiing.html').href)
 await page.waitForSelector('body[data-state=ready] #guide')
 for(const arg of (cases.length?cases:['first'])){
   const [id,mode]=arg.split('-'),track=mode==='track'
   const route=routes.find(r=>r.id===id)
   const course=createCourse(route,track)
   if(await page.isVisible('#home'))await page.click('#home')
   await page.click('#'+id)
   await page.waitForSelector('body[data-state=ready] #'+id+'[aria-pressed=true]')
   await page.click(track?'#track':'#freeride')
   await page.waitForSelector('body[data-state=ready][data-track='+track+'] #guide')
   await page.evaluate(()=>{
     window.intervals=[]
     let previous
     const next=t=>{
       if(document.body.dataset.state==='play'&&previous)window.intervals.push(t-previous)
       previous=t
       if(document.body.dataset.state==='play'||!window.intervals.length)requestAnimationFrame(next)
     }
     requestAnimationFrame(next)
   })
   await page.click('#guide')
   const epoch=Date.now()
   for(let i=1;i<=24;i++){
     const target=i===1?4500:i*10000
     await page.waitForTimeout(Math.max(1,target+epoch-Date.now()))
     const status=await page.evaluate(()=>[document.body.dataset.state,...['progress','fps','gates','timer','message'].map(id=>document.getElementById(id).textContent)])
     console.log(arg,target/1000,...status)
     if([1,2,4,8,10,14].includes(i)||status[0]!=='play')await page.screenshot({path:'.test-output/'+arg+'-'+i+'.jpg',quality:94})
     if(status[0]!=='play')break
   }
   assert.equal(await page.getAttribute('body','data-state'),'finish')
   if(track)assert.ok((await page.textContent('#message')).startsWith(course.gates.length+' / '+course.gates.length+' gates'))
   assert.ok((await page.textContent('#detail')).includes('Practice'))
   const summary=await page.evaluate(()=>{
     const t=window.intervals.sort((a,b)=>a-b)
     return {frames:t.length,avg:1000*t.length/t.reduce((a,b)=>a+b,0),p50:t[Math.floor(t.length*.5)],p95:t[Math.floor(t.length*.95)],p99:t[Math.floor(t.length*.99)],max:t.at(-1),long:t.filter(x=>x>50).length}
   })
   console.log(arg,JSON.stringify(summary))
   assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
