import * as T from 'three'
import {random,clamp} from './course.js'
import {uniform} from './scenery.js'

// Powder thrown by loaded edges, with an independent ballistic burst on
// touchdown. These use simulation time, so pausing freezes the particles.
export function spray(){
  const scene=new T.Scene(),cam=new T.Camera()
  const seed=random(452)
  const noise=new T.DataTexture(Uint8Array.from({length:128*128*4},()=>seed()*256),128,128)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.magFilter=T.LinearFilter
  noise.needsUpdate=true
  const u={t:uniform(0),force:uniform(new T.Vector2()),size:uniform(0),grain:uniform(noise),
    age:uniform(0),impact:uniform(0),snowTint:uniform(new T.Vector3()),ratio:uniform(1)}
  function layer(count,vertexShader,fragmentShader){
    const data=Float32Array.from({length:3*count},seed)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(data,3))
    const mat=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,transparent:true,vertexShader,fragmentShader})
    const obj=new T.Points(geometry,mat)
    obj.frustumCulled=false
    scene.add(obj)
    return obj
  }
  const fragment=`
    uniform sampler2D grain;
    uniform vec3 snowTint;
    varying float opacity,sharp,seed;
    void main(){
      vec2 q=gl_PointCoord-.5;
      vec4 n=texture2D(grain,q*.047+seed);
      float r=dot(q,q)*4.;
      float edge=mix(.82+.33*n.g,.79+.53*n.r,sharp);
      float shape=max(0.,1.-r*edge);
      float a=opacity*mix(shape*shape*(.52+.77*n.r),smoothstep(.052,.49,shape),sharp);
      gl_FragColor=vec4(snowTint*(.88+.12*seed+.08*n.g+.12*sharp),a);
    }`
  const trail=layer(1240,`
    uniform float t,size,ratio;
    uniform vec2 force;
    varying float opacity,sharp,seed;
    void main(){
      float side=position.x>.5?1.:-1.;
      float power=side>0.?force.y:force.x;
      float life=fract(position.z+t*(1.86+position.y*1.73));
      sharp=step(.146,position.y);
      seed=fract(position.x*217.);
      float ray=fract(position.x*739.);
      float arc=life*(1.55*seed+1.8+position.y*.98-2.44*life);
      float w=(.14+life*(.56+ray*1.55))*(.84+.21*power)+.11*(seed-.5);
      gl_Position=vec4(side*w/ratio,-1.09+arc*(.13+power*.96)+.16*(ray-.5),0.,1.);
      gl_PointSize=size*mix(.127+life*.43,.0016+.011*ray*ray,sharp)*(.56+.44*power);
      opacity=power*(1.-life)*mix(.23,.98,sharp)*(.47+.55*seed);
    }`,fragment)
  const burst=layer(1530,`
    uniform float size,age,impact,ratio;
    varying float opacity,sharp,seed;
    void main(){
      seed=fract(position.x*871.);
      float r=fract(position.y*61.);
      sharp=smoothstep(.18,.32,position.z);
      float dt=max(0.,age-.096*seed);
      float up=dt*(7.2+position.y*10.4-14.7*dt);
      float x=(position.x-.5)*(.35+dt*13.)/ratio;
      gl_Position=vec4(x,-1.12+up*(.38+.62*impact)-.34*r,0.,1.);
      gl_PointSize=size*mix(.029+.235*r,.0013+.019*r*r,sharp)*(.46+dt*2.1);
      opacity=impact*(1.-smoothstep(.26,.71,age))*mix(.38,.98,sharp)*(.49+.51*seed);
    }`,fragment)
  const plume=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,transparent:true,
    vertexShader:`
      varying vec2 tex;
      void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 tex;
      uniform float age,impact,ratio;
      uniform vec3 snowTint;
      uniform sampler2D grain;
      void main(){
        vec2 p=(tex-.5)*vec2(ratio,1.)/(.7+age*2.3);
        p.y-=age*1.88;
        vec4 a=texture2D(grain,p*.046);
        vec4 b=texture2D(grain,p*.121+.11+a.yz*.019);
        vec4 c=texture2D(grain,p*.32+b.xy*.013);
        float cloud=dot(vec3(a.r,b.r,c.r),vec3(.53,.31,.16));
        float h=tex.y+.42*(cloud-.5)+.19*abs(p.x);
        float start=smoothstep(h-.31,h+.08,age*10.1);
        float end=1.-smoothstep(.173,.55,age+h*.176-cloud*.15);
        float alpha=start*end*impact*impact*(.85+.23*cloud);
        gl_FragColor=vec4(snowTint*(.871+.213*cloud+.023*c.g),alpha);
      }`
  }))
  plume.frustumCulled=false
  plume.renderOrder=1
  burst.renderOrder=2
  scene.add(plume)
  const target=new T.Vector2()
  return (renderer,p,brake,dt,course,motion=1)=>{
    if(!p.speed)u.force.value.set(0,0)
    const pressure=clamp(p.speed*.046)*(p.air>.12?0:1)
    const base=pressure*((course.storm?.122:.066)+brake*.72)+p.landing*.79
    target.set(clamp(base+p.edge*pressure*1.38),clamp(base-p.edge*pressure*1.38))
    u.force.value.lerp(target.multiplyScalar(.5+.5*motion),1-Math.exp(-dt*11))
    u.t.value=p.time
    u.age.value=p.time-p.touchdown
    u.impact.value=clamp(p.impact*1.12)*motion
    u.size.value=renderer.domElement.height
    u.ratio.value=Math.max(.78,renderer.domElement.width/renderer.domElement.height)
    if(course.night)u.snowTint.value.set(.54,.77,.92)
    else if(course.resort)u.snowTint.value.set(1.03,.87,.78)
    else u.snowTint.value.set(.911,.946,.998)
    trail.visible=u.force.value.length()>.01
    plume.visible=u.age.value<.65&&u.impact.value>.34
    burst.visible=u.age.value<.72&&u.impact.value>.15
    if(trail.visible||burst.visible)renderer.render(scene,cam)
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
  function signal(event){
    if(!ctx)return
    const [hz,length,amp]={tick:[640,.07,.048],go:[1040,.24,.06],gate:[1200,.106,.033],miss:[180,.25,.078]}[event]
    const source=ctx.createOscillator(),gain=ctx.createGain()
    const now=ctx.currentTime
    source.frequency.value=hz
    source.frequency.exponentialRampToValueAtTime(event==='miss'?89:hz*1.04,now+length)
    gain.gain.setValueAtTime(.0001,now)
    gain.gain.exponentialRampToValueAtTime(amp,now+.007)
    gain.gain.exponentialRampToValueAtTime(.0001,now+length)
    source.connect(gain).connect(ctx.destination)
    source.start(now);source.stop(now+length)
  }
  return {start,update,impact,signal}
}
