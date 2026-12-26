import * as T from 'three'
import {random,clamp} from './course.js'
export function spray(){
  const scene=new T.Scene(),cam=new T.Camera()
  const seed=random(452)
  const data=Float32Array.from({length:3*1100},()=>seed())
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(data,3))
  const u={t:{value:0},force:{value:new T.Vector2()},size:{value:0}}
  const mat=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,transparent:true,
    vertexShader:`
      uniform float t,size;
      uniform vec2 force;
      varying float a,f;
      void main(){
        float side=position.x>.5?1.:-1.;
        float power=side>0.?force.y:force.x;
        float life=fract(position.z+t*(1.85+position.y*1.5));
        f=step(.158,position.y);
        float r=fract(position.x*217.);
        float w=.09+life*(.37+r*.89);
        float up=life*(1.5*r+1.7+position.y*.8-2.35*life);
        gl_Position=vec4(side*w,-1.09+up*(.12+power*.89)+.13*(r-.5),0.,1.);
        gl_PointSize=size*mix(.156+life*.37,.002+.018*r*r,f)*(.4+.6*power);
        a=power*(1.-life)*mix(.34,1.,f);
      }`,
    fragmentShader:`
      varying float a,f;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=max(0.,1.-4.*dot(p,p));
        gl_FragColor=vec4(mix(vec3(.81,.888,1.),vec3(1.),f),a*r*r);
      }`
  })
  const cloud=new T.Points(geo,mat)
  cloud.frustumCulled=false
  scene.add(cloud)
  return (renderer,p,brake,dt)=>{
    if(!p.speed)u.force.value.set(0,0)
    const pressure=clamp(p.speed*.046)*(p.air>.12?0:1)
    const base=pressure*(.085+brake*.77)+p.landing*.87
    u.force.value.lerp(new T.Vector2(clamp(base+p.edge*pressure*1.48),clamp(base-p.edge*pressure*1.48)),1-Math.exp(-dt*11))
    u.t.value=p.time
    u.size.value=renderer.domElement.height
    if(u.force.value.length()>.01)renderer.render(scene,cam)
  }
}

// Filtered noise only. No samples, network requests or background music.
export function sound(){
  let ctx,wind,edge,thump,master
  function start(){
    if(!window.AudioContext)return
    if(ctx){ctx.resume();return}
    ctx=new AudioContext()
    master=ctx.createGain()
    master.connect(ctx.destination)
    const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const channel=noise.getChannelData(0)
    for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1
    function voice(freq,q) {
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=q
      gain.gain.value=0
      source.buffer=noise;source.loop=true
      source.connect(filter).connect(gain).connect(master)
      source.start(0,Math.random())
      return {gain:gain.gain,freq:filter.frequency}
    }
    wind=voice(250,.6);edge=voice(2500,.45);thump=voice(100,1.25)
  }
  function update(p,active,brake,enabled){
    if(!ctx)return
    const v=clamp(p.speed/30),now=ctx.currentTime
    const set=(param,value)=>param.setTargetAtTime(value,now,.067)
    set(master.gain,active && enabled ? .52 : 0)
    set(wind.freq,130+v*370+22*Math.sin(p.time*3))
    set(wind.gain,v**1.6*.87)
    set(edge.freq,1100+v*1700)
    set(edge.gain,p.air>.1?0:v*(.065+.24*Math.abs(p.edge)+.24*brake)*(.88+Math.random()*.24))
    set(thump.gain,p.landing*2.6+v*.19)
  }
  function impact(){
    if(!ctx)return
    const hit=ctx.createBufferSource(),low=ctx.createBiquadFilter(),volume=ctx.createGain()
    const now=ctx.currentTime
    hit.buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.47),ctx.sampleRate)
    const data=hit.buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    low.frequency.value=1200
    low.frequency.exponentialRampToValueAtTime(80,now+.31)
    volume.gain.value=.68
    volume.gain.exponentialRampToValueAtTime(.001,now+.46)
    hit.connect(low).connect(volume).connect(ctx.destination)
    hit.start()
  }
  return {start,update,impact}
}
