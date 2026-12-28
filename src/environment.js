import {random,ease,clamp} from './course.js'
const {abs,sin,cos,hypot} = Math

// Coordinates here are shared by rendering, shadow projection and collisions.
// Each course has a fixed seed so time trials can be repeated on the same snow.
export function landscape(course) {
  const {alpine,resort,night,storm,center,height,clearing,finish,gates,track,raceClear}=course
  const rand=random(course.route.seed)
  const trees=[], rocks=[], cabins=[], lights=[], lifts=[], poles=[], obstacles=[]
  const sun=storm?[.41,.82,.21]:night?[.8,.59,.47]:resort?[.88,.31,.48]:[.965,.335,.53]
  const ground=(x,s)=>height(x,s)
  const register=object=>{
    if(abs(object.x)<95 && object.s<=finish+15 && object.radius>0)obstacles.push(object)
    return object
  }
  function outcrop(x,s,w,h,depth,tilt=0,buried=false,base){
    // This also covers the hand-placed rocks below the takeoff. Keep the
    // whole face clear even where the gate sits on the outside of a bend.
    if(track && !buried && s>=course.route.firstGate-14 && s<finish){
      const line=center(s),side=x<line?-1:1
      const edge=raceClear+1.22*w+abs(tilt*h)+.35*depth
      if(abs(x-line)<edge)x=line+side*edge
    }
    const y=base??ground(x,s)
    rocks.push(register({x,s,y,w,h,depth,tilt,seed:rand()*1940,radius:buried?0:Math.min(12,Math.min(w,depth)*.73+.28)}))
  }
  if(alpine){
    // Snow accumulates on a narrow spine of bedrock. Several large blocks
    // frame the takeoff and the gentler shelf visible below it.
    for(const [x,s,w,h,d] of [
      [-7.8,9,1.15,1.1,1.9],[-4.9,11.8,.95,1.67,1.3],
      [-5.7,14.1,1.66,3.24,2.55],[6.3,19,1.57,1.33,2.3],
      [-6.8,16,2.14,3.49,2.74],[6.4,22,1.16,1.46,1.7],
      [-7.3,34,1.84,2.63,2.68],[10.5,39,1.32,1.84,3.11],[-10.2,43,2.57,2.2,2.9],
      [9.4,47,1.4,1.55,2.5],[10.6,50,2.43,2.56,3.1],[-14,54,3.6,2.8,5.2],
      [14.8,61,2.4,2.5,3.8],[-16,73,4.7,3.7,4.6],[14.3,78,3.6,2.7,3.9],
      [-17,95,4.9,2.6,5],[18,101,3.1,2.1,4.5],[-22,126,6,3.4,6],[23,140,3,1.5,3.2],[-12,89,2.35,2.16,2.8],[8.4,119,2.56,1.69,2.65]
    ]){
      outcrop(x,s,w,h,d,Math.sign(x)*-.09)
      for(let j=0;j<4;j++){
        const bx=x+Math.sign(x)*w*(rand()+.12)
        outcrop(bx,s+(rand()-.5)*d*1.7,w*(.28+.45*rand()),h*(.27+.54*rand()),d*.39,(rand()-.5)*.5)
      }
    }
  }
  for(let i=0;i<finish*.153;i++){
    const sign=rand()<.5?-1:1
    const s=rand()*(finish+200)
    if(alpine && s<150)continue
    const gorge=alpine && s>1040 && s<1500
    const w=1+rand()**2*(gorge?11:7.5)
    const off=clearing(s)+w+3+(gorge?rand()**2*31:rand()**2*106)
    if(resort&&off<44||storm&&off<37)continue
    const x=center(s)+sign*off, h=w*(.51+rand()*(gorge?1.65:1.05))
    outcrop(x,s,w,h,w*(.7+rand()*.8),(rand()-.5)*.37)
    if(w>3.2)
      for(let k=0;k<3;k++)outcrop(x+sign*w*(rand()-.28),s+(rand()-.5)*w*2.9,w*.55,h*(.35+.55*rand()),w*.85,(rand()-.5)*.45)
  }

  if(resort || night){
    function chalet(side,s,offset,scale){
      const x=center(s)+side*(Math.max(clearing(s),17)+offset)
      const y=ground(x,s)
      cabins.push(register({x,s,y,h:7.6*scale,w:5.8*scale,scale,rot:(rand()-.5)*.78,radius:6*scale}))
    }
    const sites = resort ? [35,370,710,1000,1360,1540,1840,2130,2390,2630,2740,2920,3110,3190]
                         : [146,591,869,1360,1890,2270,2524,2686,2760,2795]
    sites.forEach((s,i)=>{
      const side=i%3===0?-1:1
      chalet(side,s,9+rand()*6,.81+rand()*.32)
      if(i%3 || s>finish-320){
        chalet(side,s+19,21+rand()*8,.66+rand()*.41)
        chalet(-side,s+36,19+rand()*12,.82)
      }
    })
  }
  if(resort){
    // Straight cable spans with a catenary sag. Crossing the trail twice
    // lets the skier pass underneath moving carriers.
    for(const [start,end,x1,x2] of [[-60,500,-36,52],[1340,1840,-48,53],[2060,2720,55,-54]]){
      const towers=[], target=(end-start)/10
      for(let i=0;i<=10;i++){
        let s=start+i*target
        const x=x1+(x2-x1)*(s-start)/(end-start)
        const radius=i===0||i===10?5:1.03
        if(abs(x-center(s))<Math.max(19,raceClear+radius))continue
        const y=ground(x,s)
        towers.push(register({x,s,y,h:14.7,radius}))
      }
      for(let n=1;n<towers.length;n++){
        const a=towers[n-1],b=towers[n]
        const gap=b.s-a.s
        let raise=0
        for(let u=0;u<=1;u+=.04){
          const groundY=ground(a.x+(b.x-a.x)*u,a.s+gap*u)
          const h=(a.y+a.h)*(1-u)+(b.y+b.h)*u-4*u*(1-u)*gap*.018
          raise=Math.max(raise,groundY+9.4-h)
        }
        a.h+=raise;b.h+=raise
      }
      lifts.push(towers)
    }
  }

  if(night || resort){
    const step=night?38:32
    for(let i=0,s=12;s<finish+70;s+=step,i++){
      for(const side of [-1,1]){
        const offset=side*(Math.max(clearing(s)+.72,track?17:13))
        const x=center(s)+offset,y=ground(x,s)
        if(night && (i+(side===1?1:0))%2===0){
          lights.push(register({x,s,y,h:3.45,radius:.45}))
        } else poles.push({x,s,y,h:1.48})
      }
    }
  }
  // Thin irregularly with distance and leave gaps for meadows, rock, lifts,
  // the full width of the race gates and buildings.
  const exclusions=[...cabins,...lifts.flat(),...lights,...rocks.filter(r=>r.w>2.75)]
  const blocks=new Map()
  for(const o of exclusions){
    for(let key=Math.floor((o.s-o.radius-3)/16);key<=Math.floor((o.s+o.radius+3)/16);key++){
      if(!blocks.has(key))blocks.set(key,[])
      blocks.get(key).push(o)
    }
  }
  const occupancy=new Set()
  function pine(x,s,h){
    if(track && s<finish && abs(x-center(s))<raceClear)return
    const key=Math.floor(s*.48)*500+Math.floor(x*.48)
    if(occupancy.has(key))return
    if(resort){
      for(const towers of lifts){
        const a=towers[0],b=towers[towers.length-1]
        if(s>=a.s&&s<=b.s&&abs(x-a.x-(b.x-a.x)*(s-a.s)/(b.s-a.s))<6)return
      }
    }
    const nearby=blocks.get(Math.floor(s/16))
    if(nearby?.some(o=>hypot(o.x-x,o.s-s)<o.radius+1.1))return
    occupancy.add(key)
    const frosty=rand()<(night?.93:resort?.27:.76)
    const leafless=storm && rand()<.64+.34*sin(.063*s-.033*x)
    const type=Math.floor(rand()*3)+(leafless?6:frosty?0:3)
    trees.push(register({s,x,y:height(x,s)-.48,h,w:h*(.236+rand()*.14),type,rot:rand(),shade:rand(),radius:.33+h*.019}))
  }
  const limit=finish+425
  for(let i=0;i<limit*21;i++){
    const s=rand()*(limit+50)-35
    const x=(rand()-.5)*438
    const off=abs(x-center(s))
    if(off<clearing(s)+rand()*3.8)continue
    const grove=.44*sin(.058*x+.032*s)+.28*cos(.09*x-.039*s)+.36*cos(.152*x+.089*s)
    const near=off<80
    if(alpine && s<140 && off<104)continue
    if(!near && rand()<.32)continue
    if(storm && off>50 && rand()<.33)continue
    if(near && rand()>(alpine&&s<510?.96:.69)+.30*grove)continue
    if((resort&&s>855&&s<1210 || night&&s>2070&&s<2480) && off<66 && rand()<.81)continue
    const upper=alpine ? .34+.66*ease(40,270,s) : night ? .59+.41*ease(65,405,s) : 1
    const h=(5+rand()*10+1.7*grove)*upper*(storm?.84:1)
    pine(x,s,h)
    if(rand()<(alpine&&s<510?.58:.22))pine(x+Math.sign(x)*2.85,s+rand()*4,h*(.36+.34*rand()))
  }
  if(alpine) {
    // The snow line breaks up into little islands of trees, then fills in
    // across the basin. Keep the approach to every gate completely open.
    for(let i=0;i<8800;i++){
      const s=rand()*392+72
      const x=(rand()-.5)*478
      const limit=clearing(s)+2
      if(abs(x-center(s))<limit)continue
      if(s<230 && rand()>ease(78,230,s)*(.79+.18*cos(x*.19-s*.045)))continue
      pine(x,s,(7+9*rand())*(.64+.36*ease(101,249,s)))
    }
  }
  if(alpine && !track){
    for(let i=0;i<89;i++){
      const s=334+i*22+rand()*6,sign=i%2?1:-1
      if(clearing(s)<12)pine(center(s)+sign*(5.3+rand()*3.2),s,11+rand()*6)
    }
  }

  // Leave room for a wide skid even if the skier misses the arch. Keep
  // trees and buildings on the ski side of the water.
  const remove=new Set()
  for(const list of [rocks,trees,lights,poles,cabins]){
    for(let i=list.length-1;i>=0;i--){
      const o=list[i]
      const pad=o.w??o.radius??0
      if(o.s>finish-7-pad&&abs(o.x)<96+pad&&o.s<finish+230 ||
         o.s>finish&&o.s>=course.shore(o.x)-1.5*pad-1.5){
        remove.add(o)
        list.splice(i,1)
      }
    }
  }
  for(let i=obstacles.length-1;i>=0;i--)if(remove.has(obstacles[i]))obstacles.splice(i,1)
  // Only the shoulders of the piste border the lake. No secondary
  // island, forest, rocks or far-bank meshes are drawn in the water.
  for(const side of [-1,1]){
    for(let i=0;i<72;i++){
      const x=side*(111+rand()*192),w=1.2+rand()**2*6
      const s=course.shore(x)-w*1.55-2-rand()*24
      outcrop(x,s,w,.77*w,.74*w,(rand()-.5)*.26,true)
    }
  }
  const sort=(a,b)=>a.s-b.s
  return {trees:trees.sort(sort),rocks:rocks.sort(sort),lights,cabins,lifts,poles,gates,
    obstacles:obstacles.sort(sort),sun}
}
