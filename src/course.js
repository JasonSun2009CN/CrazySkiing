import {shoreline} from './basin.js'

// Across-slope is x. The downhill coordinate s maps to -z in the renderer.
// Distances and heights are metres. The simulation consumes fixed 1/120 s steps.
export const STEP = 1 / 120
export const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x))
export function ease(a, b, x) {
  const t = clamp((x-a) / (b-a))
  return t*t*(3-2*t)
}
export function random(seed) {
  return () => ((seed = Math.imul(1664525,seed) + 1013904223 | 0) >>> 0) / 4294967296
}

const { sin, cos, abs, sqrt, exp, atan } = Math
const bump = d => exp(-d*d)
const between = (s,a,b,blend=70) => ease(a-blend,a,s) * (1-ease(b,b+blend,s))

export const routes = [
  {
    id:'first', name:'First Light', region:'High Alps', length:2400, seed:472,
    terrain:'Cornice · Powder · Pine glades', difficulty:'Advanced',
    sections:[[0,'Summit cornice'],[36,'Rock shelf'],[145,'Open bowl'],[336,'Pine glade'],
      [750,'The traverse'],[1130,'Granite chute'],[1540,'Lower woods'],[2060,'The meadow']],
    grade:.373, gateSpacing:63, gateWidth:12, firstGate:100
  },
  {
    id:'ember', name:'Ember Pass', region:'Dolomites', length:3200, seed:1894,
    terrain:'Groomed piste · Gondolas · Chalets', difficulty:'Easy',
    sections:[[0,'Upper piste'],[350,'West lift'],[860,'High meadow'],[1290,'Sunset bend'],
      [1700,'Larch grove'],[2110,'Valley lift'],[2580,'Village trail'],[2990,'Lodge run']],
    grade:.277, gateSpacing:76, gateWidth:15, firstGate:62
  },
  {
    id:'aurora', name:'Aurora', region:'Arctic fjord', length:2800, seed:7362,
    terrain:'Northern lights · Lantern trail · Fjord', difficulty:'Intermediate',
    sections:[[0,'Moonlit summit'],[350,'Lantern trail'],[800,'Frost hollow'],[1300,'North shoulder'],
      [1730,'Midnight forest'],[2150,'Fjord overlook'],[2600,'Harbour lights']],
    grade:.321, gateSpacing:68, gateWidth:13, firstGate:72
  },
  {
    id:'snow', name:'Snowfall', region:'Hokkaido', length:2000, seed:3123,
    terrain:'Birch woods · Deep snow · Drifting mist', difficulty:'Intermediate',
    sections:[[0,'Caldera rim'],[220,'Upper birches'],[460,'Snow pillows'],[790,'Cloud line'],
      [1050,'Silver basin'],[1380,'Quiet woods'],[1700,'Last clearing']],
    grade:.298, gateSpacing:68, gateWidth:13, firstGate:83
  }
]

// The upper cornice narrows as it reaches the drop. A wind-packed right shoulder,
// scalloped lee face and a second, broader rock shelf have independent profiles.
function cornice(x,s) {
  const crest = .32*sin(.16*s) + .23*sin(.45*s)
  const u = x-crest
  const left = u<0
  const width = 1.26 + .39*cos(.18*s) + .12*sin(.43*s) + (left ? -.38 : .53)
  const a = abs(u)
  const outer = ease(.9,6,a)*(1-ease(7,13,a))
  const drift = outer*(.47*sin(.6*u+.39*s)+.35*cos(.88*s-.41*u)+.48*sin(.22*s+.67*u))
  const wall = 1.12*(sqrt(u*u+width*width)-width) + ease(1.45,3.55,a)*(1.53+.56*drift)
  const lip = 1 - ease(28.3+.33*u+drift, 31.4+.36*u+drift,s)
  const nose = .20*bump((s-27.6+u*.25)/2.0)
  const flank = 9.1*(1-exp(-wall*(left?1.42:.765)/9.1))
  const shelfCenter = 1.18*sin(.065*s)+.45*sin(.21*s+1.36)+.34*cos(.394*s)
  const spread = 5.04+1.41*sin(.094*s)+s*.056 + (left ? .52+1.19*cos(.16*s) : 1.75+.82*sin(.19*s))
  const shelf = abs(x-shelfCenter) - spread + .53*drift
  const ledge = ease(-1.7,2.8,shelf) * (6.3+.57*sin(.109*s+x*.154)) + ease(0,13,shelf)*2.1
  const cap = -5.45 + lip*(5.45 - flank + nose) - (1-lip)*.22*bump((s-39)/6) - .52*ease(2.4,5.1,a)*lip + .31*drift*ease(1.75,3.8,a)*(1-ease(5.4,13,a))
  const hillside = -13.8 + (1-ease(95,195,s))*(13.8+cap-ledge + drift*.47*bump((shelf-1)/3.3))
  return hillside
}

// Derive gate coordinates from integer metres. Anchor the grid at the
// finish so the final split is the same distance as every other split.
export const gateLimits={spacing:[35,150],width:[6,24]}
export function gateSetup(route,options){
  const metres=(name,value,fallback)=>Number.isFinite(value)?clamp(Math.round(value),...gateLimits[name]):fallback
  const spacing=metres('spacing',options?.spacing,route.gateSpacing)
  const width=metres('width',options?.width,route.gateWidth)
  const count=1+Math.floor((route.length-route.firstGate)/spacing)
  // Individual widths follow gate numbers. The arch remains the arch even
  // when the number of gates changes. Discard out-of-range saved entries.
  const widths={}
  const flags=Array.from({length:count},(_,i)=>{
    const key=i===count-1?'finish':i+1
    const w=metres('width',options?.widths?.[key],width)
    if(w!==width)widths[key]=w
    return w
  })
  const minWidth=Math.min(...flags),maxWidth=Math.max(...flags)
  const profile=minWidth===maxWidth?String(minWidth):flags.join('-')
  return {spacing,width,widths,flags,minWidth,maxWidth,profile,count,first:route.length-(count-1)*spacing}
}

// Cache the long profile once per row of the terrain mesh. This also defines
// exactly the same continuous surface under a moving pair of skis.
export function createCourse(route=routes[0], track=false, options) {
  const setup=gateSetup(route,options)
  const alpine = route.id==='first', night = route.id==='aurora', resort = route.id==='ember'
  const storm=route.id==='snow'
  const finish = route.length
  const soft = resort ? .36 : night ? .78 : 1
  const shifts = route.seed % 7
  // Room for half the widest gate, the lateral slalom offset and flags.
  const raceClear=track?Math.max(route.gateWidth,setup.maxWidth)*.5+11:0
  function center(s) {
    if (alpine) {
      const chute = between(s,1050,1470,180)
      return ease(85,265,s) * (
        13*sin(.018*s) + 6*sin(.033*s+.47) + 11*sin(.0081*s)
        + 7*chute*sin(.027*s) + 4.2*sin(.048*s)*between(s,310,840))
    }
    if (storm) return ease(-32,145,s)*(14*sin(.017*s)+4.1*sin(.042*s)+8*cos(.0084*s)-4.7*sin(.025*s))
    if (resort) return ease(-50,160,s)*(18*sin(.011*s)+6*sin(.019*s)+9*sin(.0052*s))
    return ease(-28,125,s)*(15*sin(.015*s)+7*sin(.029*s)+10*sin(.0062*s))
  }
  function clearing(s) {
    const width = alpine ?
      44*(1-ease(115,335,s)) + 8 + 3*sin(s*.046) + 2*sin(s*.082) +
      14*between(s,820,1010) + 5*between(s,1140,1490) + 24*between(s,2080,2260)
      : storm ? 9.8+2.6*sin(.046*s) + 15*between(s,95,163) + 19*between(s,1030,1220) + 8*between(s,1690,1850)
      : resort ? 19+3*sin(.017*s)+8*between(s,920,1230)+6*between(s,2480,2830)
      : 11+2*sin(.032*s) + 24*(1-ease(42,365,s)) + 16*between(s,920,1240) +
        17*between(s,2150,2460)
    return Math.max(raceClear||6,width) + 17*ease(finish-180,finish-12,s)
  }
  function mountainRow(s) {
    const line = center(s)
    const early = alpine ? 1-ease(98,205,s) : 0
    const ramp = ease(50,235,s)
    const vertical = -route.grade*s + 2.4*(sin(.018*s+shifts)-sin(shifts)) +
      5.6*(sin(.007*s)-.36*sin(.012*s)) + 1.1*sin(.048*s)*ramp
    const chute = alpine ? between(s,1120,1410,150) : night ? between(s,1620,1850,130)*.54 : 0
    const bench = resort ? .62 : alpine ? .12 : .29
    const phase=s*.042 + shifts
    // Rounded rolls on the line, rather than regularly spaced ramps.
    let roller=0
    if(!resort) {
      const lips=storm ? [199,310,532,603,694,838,1201,1319,1590,1703,1897] : alpine ? [260,524,808,1029,1345,1630,1890,2057,2254] : [165,407,761,1072,1485,1817,2106,2348,2620]
      for(const t of lips) {
        if(abs(t-s)<25)roller+=(.87+.24*sin(t))*bump((s-t)/(track?7.4:5.3))
      }
    }
    return x=>{
      const d=x-line, a=abs(d), side = ease(2,24,a)
      const ridge = early>0 ? cornice(x,s) : alpine?-13.8:0
      const pocket = (.53*sin(.087*s+.048*x)+.25*sin(.149*s-.081*x)+.47*cos(.033*s+x*.122))
      const bank = ease(9,25,a)
      const high = ease(15,86,a)
      const wave = 2.6*cos(phase-x*.065)+2.2*sin(.072*s+x*.028)+1.4*cos(.132*x-.041*s)
      const shoulders = (1-.76*early)*(high*(.105*a + wave + 5*sin(.019*s-.026*x)) +
        ease(38,180,a)*a*(.059+.069*sin(.021*x+.004*s)+.023*sin(.016*s+.057*x)) +
        bank*(1.4+1.3*sin(phase-.038*x)) * (1-early))
      const foothill = ease(125,327,a)
      const rise = shoulders*(1-.77*foothill) + foothill*(13+3.85*sin(.026*s+.017*x))
      const walls = chute*(ease(9,32,a+.74*wave)*14 + ease(16,52,a+.75*wave)*13)
      const powder = .061*sin(.382*x+.31*s)*sin(.23*s-.19*x)+.039*cos(.65*x+.392*s)
      const ripples = .24*sin(.34*x+.19*s)*sin(.27*s-.051*x)+.38*sin(.10*s+.25*x)
      return vertical + ridge + rise + walls + (soft+(1-soft)*side)*(
          pocket*(1-early*.94) + roller*(1-.73*side) + powder +
          side*(ripples*(.23+.42*high) + bench + early*.74*sin(.21*s+.09*x)*sin(.086*s-.056*x)) )
    }
  }
  // Ease the last pitch out onto a snow shelf. The runout continues past
  // the timing line. All render meshes, the guide and the camera sample it.
  const lakeY=mountainRow(finish-136)(center(finish-136)) - 68*(route.grade+.052) - 1.89
  const shore=shoreline(route)
  function row(s){
    const r=finish-s
    if(r>=150)return mountainRow(s)
    const high=r>48?mountainRow(s):null
    const blend=ease(48,150,r)
    const fall=.052*Math.max(0,r)+(route.grade-.052)*Math.max(0,r)**2/272
    const flats=1.89+fall
    return x=>{
      const coast=shore(x),d=coast-s
      const drift=.37*sin(x*.129+s*.09)+.22*cos(.043*x-.25*s)
      const apron=flats+ease(1,97,r)*(drift+ease(24,84,abs(x-center(s)))*2.9)
      const ledge=.119*(2*ease(-.44,.44,d)-1)+d*(d<0?.188:1.77/(coast-finish))+.09*drift*ease(.6,3.2,d)
      const snow=ledge+(apron-ledge)*ease(-11,0,r)
      const cliffs=ease(96,206,abs(x))*ease(0,46,d)*(14+4.5*sin(x*.055+s*.037)+3.1*cos(x*.11-s*.026))
      const y=lakeY+snow+cliffs
      return high?y+(high(x)-y)*blend:y
    }
  }
  const height=(x,s)=>row(s)(x)
  function section(s) {
    if(s>=finish-115)return 'Lakeshore'
    for (let i=route.sections.length-1; i>0; i--) {
      if(s>=route.sections[i][0])return route.sections[i][1]
    }
    return route.sections[0][1]
  }
  const guideLine=s=>{
    if(alpine && s<80)return .27*sin(.16*s)+.33*ease(27,67,s)
    const sweep=alpine ? between(s,168,255,70)*6.5 + between(s,820,1000)*4.0 :
      resort ? 7.5 : storm ? 3.4+between(s,1030,1220)*4.8 : 3.8+between(s,1000,1210)*3.5
    return center(s)+(sweep+1.85)*sin(s*.058+1.56)*ease(alpine?80:0,alpine?160:135,s)
  }
  const gates=[]
  if(track){
    const rand=random(route.seed+77)
    const {spacing,flags,count,first}=setup
    for(let i=0;i<count;i++){
      const s=first+i*spacing
      const sign=i%2===1?-1:1
      const last=i===count-1
      const offset=((resort?6.5:5.1)+rand()*2.4)*clamp((spacing/62)**1.48)
      gates.push({s,x:center(s)+(last?0:sign*offset*(i===0?.39:1)),width:flags[i],id:i,finish:last})
    }
  }

  // A smooth race line through each gate. Use relative offsets so even the
  // sharpest forest turn stays centred on the open corridor.
  function raceLine(s) {
    const index = lowerBound(gates,s)
    const a=gates[index-1], b=gates[index]
    if (!b) return center(s)
    const pre=alpine?49:0
    const from=a?a.x-center(a.s):0, to=b.x-center(b.s)
    return center(s)+from+(to-from)*ease(a?.s??pre,b.s,s)
  }
  return {route,alpine,resort,night,storm,finish,track,setup,raceClear,center,height,row,clearing,section,gates,lakeY,shore,
          path:track?raceLine:guideLine}
}

export function lowerBound(items,s) {
  let lo=0,hi=items.length
  while(lo<hi){
    const mid=(lo+hi)>>>1
    if(items[mid].s<s)lo=mid+1
    else hi=mid
  }
  return lo
}

export function initial(course,s=0) {
  const x=s===0 ? 0 : course.path(s)
  return {s,x,y:course.height(x,s),speed:0,angle:0,edge:0,air:0,vy:0,landing:0,
    lastTurn:0,turnAt:-Infinity,time:0,top:0,touchdown:-1,impact:0,flight:0,drop:0,airtime:0,carve:0}
}

// The guide uses only the same edge inputs the player can apply. Look past
// the ski tips by the distance it takes to roll the skis onto the other edge.
export function guide(course,p) {
  const ahead=6.7+p.speed*.35
  const error=course.path(p.s+ahead)-p.x-p.speed*(.306*p.angle+.107*p.edge)
  return clamp(error*.173,-1,1)
}

export function step(course,p,input,obstacles,dt=STEP) {
  const {brake,tuck,jump,steer}=input
  const prevY=p.y, prevS=p.s
  const {height}=course
  p.time+=dt
  if(abs(steer)>.2){
    p.lastTurn=Math.sign(steer)
    p.turnAt=p.time
  }
  p.edge+=(steer-p.edge)*(1-exp(-dt*6.85))
  const grounded=p.air<.001
  const slope=(height(p.x,p.s-.72)-height(p.x,p.s+.72))/1.44
  const lip=course.alpine?1-ease(25,65,p.s):0
  const pull=clamp((course.path(p.s+4)-p.x)*.14,-.23,.23)*lip
  const target=p.edge*(.91-.65*lip)+pull
  const lastAngle=p.angle
  p.angle+=(target-p.angle)*(1-exp(-dt*(grounded?4.9:.31)))
  p.carve+=(clamp(abs(p.angle-lastAngle)/dt*.52+abs(p.edge)*.49)-p.carve)*(1-exp(-dt*9))
  const cosA=cos(p.angle), sinA=sin(p.angle)
  const grade=clamp(slope*cosA,-.41,.79)
  const drag=(tuck && !brake ? .00372 : .00585)*p.speed**2
  const downhill=9.81*grade/sqrt(1+grade*grade)
  const grip=1.18*abs(p.edge)+p.carve*.78
  const push=p.speed<4 ? 1.38*(1-p.speed/4)*(1-lip) : 0
  const accel=clamp(downhill+.51,1.75,7)*(1-.21*lip)+push+(tuck ? .48 : 0)-drag-grip-(brake?12.8:0)
  p.speed=clamp(p.speed+dt*(grounded?accel:0),0,35)
  p.top=Math.max(p.top,p.speed)
  const distance=p.speed*dt
  p.s+=cosA*distance
  p.x+=sinA*distance
  const ground=height(p.x,p.s)
  p.landing*=exp(-dt*6.8)
  if(grounded && jump && p.speed>2)p.vy+=4.58
  p.vy-=9.81*dt
  p.y=Math.max(ground,p.y+p.vy*dt)
  p.air=p.y-ground
  if(p.air<.001) {
    if(p.flight>.16) {
      p.touchdown=p.time
      p.impact=p.landing=clamp(p.flight*.87)
    }
    p.vy=(ground-prevY)/dt
    p.flight=0
  } else {
    p.flight+=dt
    p.airtime+=dt
  }
  p.drop=height(0,0)-p.y
  if(abs(p.x)>78)return 'boundary'
  // Sorted broad phase limits collision tests even on multi-kilometre courses.
  for(let i=lowerBound(obstacles,p.s-14);i<obstacles.length;i++){
    const o=obstacles[i]
    if(o.s>p.s+14)break
    const dx=o.x-p.x,ds=o.s-p.s
    if(dx*dx+ds*ds < o.radius*o.radius && p.y<o.y+o.h)return 'crash'
  }
  if(p.s>=course.finish){
    // Interpolate the crossing, even when two finishes are only milliseconds apart.
    const overshoot=(p.s-course.finish)/(p.s-prevS || 1)
    p.time-=overshoot*dt
    p.x-=sinA*distance*overshoot
    p.s=course.finish
    p.y=height(p.x,p.s)+p.air
    p.drop=height(0,0)-p.y
    return 'finish'
  }
}
