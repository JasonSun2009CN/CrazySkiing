// Render fixed simulation times through the normal GPU path for art review.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFile,mkdir} from 'node:fs/promises'
const root='.test-output'
await mkdir(root,{recursive:true})
const code=`
import * as T from 'three'
import {createCourse,initial,step,guide,routes,STEP} from './src/course.js'
import {landscape} from './src/environment.js'
import {sight} from './src/camera.js'
import {world} from './src/world.js'
import {skier} from './src/skier.js'
import {spray} from './src/effects.js'
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
renderer.setSize(innerWidth,innerHeight)
renderer.autoClear=false
renderer.info.autoReset=false
document.body.appendChild(renderer.domElement)
const gear=skier(),snow=spray(),view=sight()
let game,course,p
window.begin=async (route,track)=>{
 game?.dispose()
 course=createCourse(routes[route],track)
 const env=landscape(course)
 p=initial(course)
 game=await world(course,env)
 view.reset(course)
}
window.shot=(sec,bare)=>{
 let input={steer:0},pose
 const ratio=innerWidth/innerHeight
 if(sec<0){
   p=initial(course,-sec)
   pose=view.update(course,p,input,.045,ratio,1)
 }else{
   pose=view.update(course,p,input,.016,ratio,1)
   while(p.time<sec-.0001){
     input.steer=guide(course,p)
     const event=step(course,p,input,[])
     pose=view.update(course,p,input,STEP,ratio,1)
     if(event)break
   }
 }
 renderer.info.reset()
 const light=game.draw(renderer,view.camera,p,p.time,false)
 if(!bare){
   gear(renderer,p,p.time,ratio,pose.tuck,pose.brake,light,1,course,.033)
   snow(renderer,p,pose.brake,.26,course,1)
 }
 const {calls,triangles}=renderer.info.render
 return [Math.round(p.s),Math.round(p.air*100)/100,calls,triangles]
}`
const {outputFiles}=await build({stdin:{contents:code,resolveDir:process.cwd()},target:'es2020',bundle:true,write:false,loader:{'.webp':'dataurl'}})
await writeFile(root+'/review.html','<!doctype html><body style="margin:0"><script>'+outputFiles[0].text+'</script>')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu']})
try{
 const page=await browser.newPage({viewport:{width:Number(process.env.W)||1248,height:Number(process.env.H)||702}})
 page.on('pageerror',e=>console.log('ERROR',e.message))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,2300))})
 await page.goto(pathToFileURL(root+'/review.html').href)
 for(const arg of process.argv.slice(2)){
   const [id,...times]=arg.split(',')
   const track=id.includes('t')
   const t=Date.now()
   await page.evaluate(([id,track])=>begin(Number(id[0]),track),[id,track])
   console.log('route',id,'startup ms',Date.now()-t)
   for(const time of times){
     const result=await page.evaluate(([t,b])=>shot(+t,b),[time,id.includes('b')])
     console.log(time,...result)
     await page.screenshot({path:root+'/'+(process.env.PREFIX||'scene')+id+'_'+time+'.jpg',quality:94})
   }
 }
}finally{await browser.close()}
