export const finish = 960
export const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x))
export const ease = (a, b, x) => {
  const t = clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
export function random(seed) {
  return () => ((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
}
const {sin,cos,abs,sqrt,exp} = Math
export function line(s) {
  return ease(190,385,s)*(10*sin(s*.025)+6*sin(s*.047)+8*sin(s*.011))
}
export function crest(s) {
  return 1.25*sin(s*.038) + .52*sin(s*.081)
}
// x is across the hill, s increases down the fall line. Scene z is -s.
// A rounded cornice gives way to a rolling bowl and a winding glade.
export function height(x,s) {
  const a=abs(x), d=x-crest(s), ridge=1-ease(100,209,s)
  const edge= sqrt(d*d+1.55)-1.245
  const face=14*(1-exp(-edge*.092))
  const bowl=ease(4,72,a)*(.08*a+2.5*sin(s*.04+x*.083)+1.7*cos(s*.072-x*.034))
  const swell=sin(s*.080+x*.056)*.56+sin(s*.151-x*.077)*.24+cos(s*.031+x*.064)*1.1
  const ripples=.06*sin(.46*x+.31*s)*sin(.23*s-.17*x)+.036*cos(.72*x+.41*s)
  const lip=1.15*exp(-(((s-126)/4.3)**2)) + .78*exp(-(((s-308+.23*x)/4.4)**2))
  return -.351*s -14+(14-face)*ridge + bowl + swell*(1-.78*ridge) + ripples + lip
}
export function makeForest() {
  const rand=random(472), trees=[]
  for(let i=0;i<17700;i++){
    const s=rand()*1350-35,x=(rand()-.5)*370
    const distance=abs(x-line(s))
    const clearing=6+3*sin(.048*s)+2*sin(.09*s)+46*(1-ease(90,391,s))+18*ease(865,950,s)
    if(distance<Math.max(5, clearing)+rand()*5 || (abs(x)<80 && rand()>.42)) continue
    if(abs(x)>90 && rand()<.47) continue
    const h=(5+rand()*10)*(1-.62*(1-ease(55,345,s)))
    trees.push({s,x,y:height(x,s)-.34,h,w:h*(.245+rand()*.145),type:Math.floor(rand()*3),rot:rand(),shade:rand()})
  }
  // A handful of taller trees near the open line break up the forest edge.
  for(let i=0;i<30;i++){
    const s=354+i*17+rand()*5, side=i%2?1:-1
    const x=line(s)+side*(4.2+rand()*2.5)
    const h=10+rand()*7
    trees.push({s,x,y:height(x,s)-.36,h,w:h*.32,type:i%3,rot:rand(),shade:.6})
  }
  return trees.sort((a,b)=>a.s-b.s)
}
export const phase = s => s<175?'The Ridge':s<347?'Open Bowl':s<860?'Pine Glade':'Runout'
export function initial(s=0){
  const x=s<170?crest(s):line(s)
  return {s,x,y:height(x,s),speed:0,angle:0,edge:0,air:0,vy:0,landing:0,time:0,top:0,flight:0,drop:0}
}
export function step(p,input,trees,dt) {
  const {brake,tuck,jump,steer}=input
  const prevY=p.y
  p.time+=dt
  p.edge+=(steer-p.edge)*(1-exp(-dt*6))
  const onSnow=p.air<.001
  const slope=(height(p.x,p.s-.5)-height(p.x,p.s+.5))
  const accel=clamp(2.9+4.5*slope,1,8) + (tuck?2.4:0)
  p.speed=clamp(p.speed+dt*(onSnow?accel-.0068*p.speed**2-2.1*abs(p.edge)-(brake?14:0):1.5),0,34)
  p.top=Math.max(p.top,p.speed)
  const narrow=1-ease(110,220,p.s)
  const assist=clamp((crest(p.s+7)-p.x)*.077,-.22,.22)*narrow
  const target=p.edge*(.89-.47*narrow)+assist
  p.angle+=(target-p.angle)*(1-exp(-dt*(onSnow?4.2:.55)))
  const dist=p.speed*dt
  p.s+=cos(p.angle)*dist
  p.x+=sin(p.angle)*dist
  const ground=height(p.x,p.s)
  p.landing*=exp(-dt*6)
  if(onSnow && jump && p.speed>2) p.vy+=4.65
  p.vy-=12.8*dt
  p.y=Math.max(ground,p.y+p.vy*dt)
  p.air=p.y-ground
  if(p.air<=.001) {
    if(p.flight>.18)p.landing=clamp(p.flight*.77)
    p.vy=(ground-prevY)/dt
    p.flight=0
  } else p.flight+=dt
  p.drop=height(0,0)-p.y
  if(abs(p.x)>73) return 'boundary'
  for(const t of trees){
    if(t.s<p.s-1)continue
    if(t.s>p.s+1)break
    if(abs(t.x-p.x)<.44+t.h*.016 && abs(t.s-p.s)<.55 && p.y<t.y+t.h)return 'crash'
  }
  if(p.s>=finish)return 'finish'
}

// Look ahead through the next turn and anticipate the ski edge response.
export function guide(p) {
  const track = s => {
    const bowl=ease(143,210,s)*(1-ease(257,346,s))
    const slalom=ease(350,480,s)
    return line(s)+crest(s)*(1-ease(140,210,s))+bowl*9*sin((s-151)*.064)+slalom*1.6*sin(s*.086)
  }
  const ahead=7+p.speed*.31,goal=track(p.s+ahead)
  const error=goal-p.x-p.speed*(.33*p.angle+.103*p.edge)
  return clamp(error*.155,-1,1)
}
