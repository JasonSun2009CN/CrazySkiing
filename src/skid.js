import * as T from 'three'
import {uniform,mesh,Batch} from './scenery.js'
import {random,ease} from './course.js'
const {sin,cos}=Math

// Only the moving athlete needs a dynamic shadow. Render a small silhouette
// from the sun and project it on the runout, in addition to the baked forest.
export function riderShadow(actor,uniforms){
  const light=new T.OrthographicCamera(-1.82,1.82,1.82,-1.82,.1,16)
  const ink=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
  const target=new T.WebGLRenderTarget(512,512,{depthBuffer:false})
  const transform=new T.Matrix4()
  uniforms.skierMask=uniform(target.texture)
  uniforms.lightProjection=uniform(transform)
  const focus=new T.Vector3()
  actor.background=new T.Color(0)
  function draw(renderer,p){
    focus.set(p.x,p.y+.84,-p.s)
    light.position.copy(focus).addScaledVector(uniforms.sun.value,6)
    light.lookAt(focus)
    light.updateMatrixWorld()
    transform.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
    const last=renderer.getRenderTarget()
    actor.overrideMaterial=ink
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(actor,light)
    renderer.setRenderTarget(last)
    actor.overrideMaterial=null
  }
  return {draw,dispose(){target.dispose();ink.dispose()}}
}

// Render two thin grooves during the approach. As the edges bite, widen the
// marks into the swath scraped by the full length of the sideways skis.
function cuts(course,move){
  const b=new Batch(),n=214
  for(const k of [-1,1]){
    for(let i=0;i<=n;i++){
      const t=move.stop*i/n
      const f=move.sample(t)
      const across=k*(.149+.061*f.flex)
      const offset=f.side*k*(.048+.051*f.turn)
      const x=f.x+across*cos(f.heading)-offset*sin(f.heading)
      const s=f.s-across*sin(f.heading)-offset*cos(f.heading)
      const wide=ease(.18,1.34,Math.abs(f.heading))
      for(let j=-1;j<=1;j+=2){
        const a=x+j*(.111+.81*wide)
        const y=course.height(a,s)+.017
        const id=b.vertex(a,y,-s,j,t,wide,f.air,k)
        if(j===1&&i)b.quad(id-3,id-2,id,id-1)
      }
    }
  }
  return b.geometry()
}

// Emit each grain once at its physical position during the skid. Emission
// time, velocity and gravity are independent of the rendering frame rate.
function spray(move){
  const seed=random(565),count=2440
  const origins=[],velocity=[],style=[]
  for(let i=0;i<count;i++){
    const phase=.079+.781*seed()
    const start=move.glideTime+phase*move.braking
    const f=move.sample(start)
    const force=f.skid
    const spread=move.side*(seed()-.5)
    const soft=i<186
    origins.push(f.x+spread*(.34+1.61*f.turn),f.y+.048,-f.s-.18)
    velocity.push(move.side*(seed()-.5)*3.1+spread*1.45, (.79+seed()**1.44*4.18)*force,
      -(.84+seed()*3.1)*force-.24*f.speed)
    style.push(start,seed(),soft?1:0,force)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(origins,3))
  g.setAttribute('velocity',new T.Float32BufferAttribute(velocity,3))
  g.setAttribute('style',new T.Float32BufferAttribute(style,4))
  return g
}

export function skid(scene,course,uniforms,lightCode){
  const time=uniform(0),pixels=uniform(700)
  const ink=new T.ShaderMaterial({uniforms:{...uniforms,elapsed:time},
    side:T.DoubleSide,depthWrite:false,transparent:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec3 color;
      varying vec2 tex;
      varying vec3 data;
      void main(){
        data=color;
        tex=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightCode+`
      varying vec2 tex;
      varying vec3 data;
      uniform float elapsed;
      uniform sampler2D grain;
      void main(){
        if(tex.y>elapsed || data.g>.04)discard;
        float r=abs(tex.x);
        float uneven=texture2D(grain,vec2(tex.x*.088,tex.y*.55)).r;
        float edge=smoothstep(.62,.86,r);
        float density=(.25+.27*uneven)*(1.-smoothstep(.82,1.,r));
        float scrape=.14*sin(27.*tex.x+2.78*uneven)+.58;
        float amount=mix(.7,.46*scrape,data.r);
        gl_FragColor=vec4(mix(shadowSnow*.77,litSnow*1.07,edge),amount*density);
      }`
  })
  const snow=new T.ShaderMaterial({uniforms:{...uniforms,elapsed:time,pixels},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 velocity;
      attribute vec4 style;
      uniform float elapsed,pixels;
      varying vec3 flake;
      void main(){
        float dt=elapsed-style.x;
        float a=max(0.,dt);
        vec3 p=position+velocity*a;
        p.y-=4.905*a*a;
        vec4 eye=viewMatrix*vec4(p,1.);
        float size=mix(.004+style.y*style.y*.029,.24+.37*style.y+.76*a,style.z);
        gl_PointSize=clamp(size*pixels*.59/max(.21,-eye.z),1.,193.);
        float fade=step(0.,dt)*(1.-smoothstep(.19,.82,a));
        flake=vec3(style.z,style.y,fade*style.w*mix(.98,.53,style.z));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:lightCode+`
      varying vec3 flake;
      uniform sampler2D grain;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float noise=texture2D(grain,q*.066+flake.y).r;
        float r=max(0.,1.-dot(q,q)*(3.68+noise*1.05));
        vec3 c=mix(shadowSnow,litSnow,.69+.24*noise+.17*flake.y);
        gl_FragColor=vec4(c,flake.z*mix(smoothstep(.06,.49,r),r*r*(.51+noise),flake.x));
      }`
  })
  // Keep the two materials in the graph from the start so that the renderer
  // can compile them before the first frame of the runout.
  const tracks=mesh(scene,new T.BufferGeometry(),ink)
  const cloud=new T.Points(new T.BufferGeometry(),snow)
  tracks.renderOrder=1
  cloud.renderOrder=3
  cloud.frustumCulled=false
  tracks.visible=cloud.visible=false
  scene.add(cloud)
  let previous
  function draw(renderer,move,p){
    if(!move){
      tracks.visible=cloud.visible=false
      return
    }
    if(move!==previous){
      tracks.geometry.dispose()
      cloud.geometry.dispose()
      tracks.geometry=cuts(course,move)
      cloud.geometry=spray(move)
      previous=move
    }
    tracks.visible=true
    cloud.visible=p.t>=move.glideTime&&p.t<=move.stop+.87
    pixels.value=renderer.domElement.height
    time.value=p.t
  }
  return draw
}
