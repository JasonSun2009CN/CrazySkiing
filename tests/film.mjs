// Export the tail of a real guided descent, including its normal controller,
// HUD and Web Audio effects. Requires Chrome and ffmpeg on the local machine.
import {chromium} from 'playwright-core'
import {installClock} from './frame-clock.mjs'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {createCourse,initial,guide,step,routes} from '../src/course.js'
import assert from 'node:assert/strict'

const fps=30, samples=44100
const folder='.test-output'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
async function film(arg){
  const [id,mode]=arg.split('-')
  const track=mode==='track'
  const route=routes.find(r=>r.id===id)
  assert.ok(route&&arg===id+(track?'-track':''),'Expected a route id, optionally followed by -track')
  const course=createCourse(route,track)
  const p=initial(course)
  while(!step(course,p,{steer:guide(course,p)},[])){}
  // Include the downhill view from the reported 195 m mark and the
  // whole turn towards the skier, with a shorter second shot at night.
  const approach=arg==='first'
  const length=approach?20:12
  const offset=approach?96*4:Math.round(4*(p.time+(track?3:0)-5.25))
  const base=folder+'/'+arg+'-clip'
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
  await installClock(page)
  await page.addInitScript(({offset,length,samples})=>{
    // Schedule the game's own wind, edge, and timing effects in an offline
    // buffer on the same time axis as the recorded frames.
    window.AudioContext=class extends OfflineAudioContext{
      constructor(){
        super(1,(offset/4+length+1)*samples,samples)
        const start=performance.now()
        Object.defineProperty(this,'currentTime',{get:()=>Math.max(0,(performance.now()-start)*.001)})
        window.exportAudio=async()=>{
          const result=await this.startRendering()
          const data=result.getChannelData(0).subarray(offset/4*samples,(offset/4+length)*samples)
          const bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
          let s=''
          for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384))
          return btoa(s)
        }
      }
    }
  },{offset,length,samples})
  await page.goto(pathToFileURL('CrazySkiing.html').href)
  await page.waitForSelector('body[data-state=ready] #guide')
  await page.click('#'+id)
  await page.waitForSelector('body[data-state=ready] #'+id+'[aria-pressed=true]')
  if(track)await page.click('#track')
  await page.waitForSelector('body[data-state=ready][data-track='+track+'] #guide')
  await page.evaluate(async()=>{
    const quality=document.querySelector('#quality')
    quality.value='high'
    quality.dispatchEvent(new Event('change'))
    await window.lockTime()
    document.querySelector('#guide').click()
  })
  for(let i=0;i<offset;i+=16)await page.evaluate(n=>window.framesBy(n,250),Math.min(16,offset-i))
  const enc=spawn('ffmpeg',['-loglevel','error','-y','-f','mjpeg','-framerate',String(fps),'-i','pipe:0',
    '-an','-vcodec','libx264','-crf','16','-preset','veryfast','-threads','3','-pix_fmt','yuv420p',base+'.mp4'],{stdio:['pipe','inherit','inherit']})
  try{
    let turning=false
    for(let frame=0;frame<length*fps;frame++){
      // Demonstrate a player choosing a left stop. The guided Aurora
      // racing line naturally turns right at the finish.
      if(approach&&frame>11*fps&&frame<13*fps&&!turning&&
        parseInt(await page.textContent('#progress'),10)<=8){
        await page.keyboard.down('a')
        turning=true
      }
      if(approach&&frame===2*fps+1){
        await page.keyboard.down('w')
        await page.evaluate(()=>window.framesBy(1,1000/60))
        await page.keyboard.up('w')
        await page.evaluate(()=>window.framesBy(1,1000/60))
      }else if(frame)await page.evaluate(rate=>window.framesBy(1,1000/rate),fps)
      if(approach&&frame===13*fps){
        assert.ok(turning)
        await page.keyboard.up('a')
      }
      const jpg=await page.screenshot({type:'jpeg',quality:95})
      if(!enc.stdin.write(jpg))await once(enc.stdin,'drain')
      if(frame%60===0)console.log(arg,frame,await page.getAttribute('body','data-state'))
    }
  }finally{enc.stdin.end()}
  const [status]=await once(enc,'exit')
  assert.equal(status,0)
  assert.deepEqual(errors,[])
  assert.ok(await page.isVisible('#home'))
  const audio=await page.evaluate(()=>window.exportAudio())
  await writeFile(base+'.f32',Buffer.from(audio,'base64'))
  await page.close()
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',base+'.mp4','-f','f32le','-ar',String(samples),'-ac','1','-i',base+'.f32',
    '-af','afade=t=in:d=0.24,afade=t=out:st='+(length-1)+':d=1','-c:v','copy','-c:a','aac','-b:a','128k','-movflags','+faststart',base+'-sound.mp4'])
}
const args=process.argv.slice(2)
if(!args.length)args.push('first','aurora-track')
try{
  for(const id of args)await film(id)
  await writeFile(folder+'/clips.txt',args.map(id=>"file '"+id+"-clip-sound.mp4'").join('\n'))
  execFileSync('ffmpeg',['-loglevel','error','-y','-f','concat','-safe','0','-i',folder+'/clips.txt','-c','copy','-movflags','+faststart',folder+'/lakeshore.mp4'])
}finally{await browser.close()}
