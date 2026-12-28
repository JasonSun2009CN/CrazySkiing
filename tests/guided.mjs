import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createCourse,routes} from '../src/course.js'

await mkdir('.test-output',{recursive:true})
const brave=process.argv.includes('--brave')
const app=brave?{executablePath:'/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'}:{channel:'chrome'}
const browser=await chromium.launch({...app,headless:true,args:['--enable-gpu']})
const errors=[]
const low=process.argv.includes('--low')
const cases=process.argv.slice(2).filter(x=>!x.startsWith('--'))
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.goto(pathToFileURL('CrazySkiing.html').href)
 await page.waitForSelector('body[data-state=ready] #guide')
 if(low)await page.selectOption('#quality','low',{force:true})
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
     window.lakeIntervals=[]
     window.slow=[]
     const progress=document.getElementById('progress')
     window.finishIntervals=[]
     let previous
     const next=t=>{
       if(document.body.dataset.state==='play'&&previous){
         window.intervals.push(t-previous)
         const left=parseInt(progress.textContent,10)
         if(left<=400)window.lakeIntervals.push(t-previous)
         if(t-previous>50)window.slow.push([left,Math.round(t-previous)])
       }
       if(document.body.dataset.film&&previous)window.finishIntervals.push(t-previous)
       previous=t
       if(document.body.dataset.state==='play'||document.body.dataset.film||!window.intervals.length)requestAnimationFrame(next)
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
   await page.waitForSelector('body[data-state=finish]:not([data-film]) #home')
   const lake=await page.evaluate(()=>window.lakeIntervals)
   assert.ok(lake.length>8)
   lake.sort((a,b)=>a-b)
   console.log(arg,low?'low':'default','last 400 m fps',Math.round(lake.length*1000/lake.reduce((a,b)=>a+b,0)),'p95 ms',Math.round(lake[Math.floor(lake.length*.95)]))
   console.log(arg,'slow frames [m left, ms]',await page.evaluate(()=>window.slow.slice(0,12)))
   const finish=await page.evaluate(()=>window.finishIntervals)
   assert.ok(finish.length>8)
   console.log(arg,'finish fps',Math.round(finish.length*1000/finish.reduce((a,b)=>a+b,0)),'worst frame ms',Math.round(Math.max(...finish)))
   await page.screenshot({path:'.test-output/'+arg+'-shore.jpg',quality:94})
   const summary=await page.evaluate(()=>{
     const t=window.intervals.sort((a,b)=>a-b)
     return {frames:t.length,avg:1000*t.length/t.reduce((a,b)=>a+b,0),p50:t[Math.floor(t.length*.5)],p95:t[Math.floor(t.length*.95)],p99:t[Math.floor(t.length*.99)],max:t.at(-1),long:t.filter(x=>x>50).length}
   })
   console.log(arg,JSON.stringify(summary))
   assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
