// Advance the actual game loop under a controlled browser clock.
export async function installClock(page){
  await page.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window)
    const clock=performance.now.bind(performance)
    let t,queue=[]
    window.requestAnimationFrame=fn=>request(time=>t==null?fn(time):queue.push(fn))
    window.lockTime=async()=>{
      t=clock()
      performance.now=()=>t
      await new Promise(resolve=>request(()=>request(resolve)))
    }
    window.framesBy=(frames,ms=125)=>{
      for(let i=0;i<frames;i++){
        t+=ms
        const fns=queue;queue=[]
        for(const fn of fns)fn(t)
      }
    }
    const scheduled=window.requestAnimationFrame
    window.requestAnimationFrame=fn=>t==null?scheduled(fn):queue.push(fn)
  })
}
