import * as T from 'three'
import {height,random} from './course.js'
import alpineUrl from '../assets/range.webp'
import spruceUrl from '../assets/spruce.webp'

const uniform=value=>({value})
const mesh=(scene,geometry,material)=>{
  const m=new T.Mesh(geometry,material)
  scene.add(m)
  return m
}
function grains(){
  const n=512, pixels=new Uint8Array(n*n*4), rand=random(120)
  for(let i=0;i<pixels.length;i++)pixels[i]=rand()*256
  const t=new T.DataTexture(pixels,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.minFilter=T.LinearMipMapLinearFilter
  t.needsUpdate=true
  return t
}
function shadows(trees,atlas) {
  const c=document.createElement('canvas')
  c.width=1024;c.height=4096
  const ctx=c.getContext('2d')
  ctx.setTransform(5,0,0,4,512,64)
  ctx.fillStyle='#fff'
  ctx.fillRect(-103,-16,206,1024)
  // Project a reduced silhouette of each crown in the direction of the sun.
  const masks=[0,1,2].map(i=>{
    const m=document.createElement('canvas')
    m.width=64;m.height=128
    const g=m.getContext('2d')
    g.drawImage(atlas,i*atlas.width/3,0,atlas.width/3,atlas.height,0,0,64,128)
    g.globalCompositeOperation='source-in'
    g.fillRect(0,0,64,128)
    return m
  })
  for(const {s,x,h,w,type} of trees){
    if(s>1040 || x>131 || x< -110)continue
    ctx.save()
    ctx.translate(x,s)
    ctx.transform(.38,-.93,1.46,.66,0,0)
    ctx.drawImage(masks[type],-w*.59,-h,w*1.18,h)
    ctx.fillStyle='rgba(0,0,0,.57)'
    ctx.beginPath()
    ctx.ellipse(0,0,w*.25,w*.3,0,0,Math.PI*2)
    ctx.fill()
    ctx.restore()
  }
  const tex=new T.CanvasTexture(c)
  tex.flipY=false
  return {tex,lookup:ctx.getImageData(0,0,1024,4096).data}
}
const haze=`
vec3 fog(vec3 c, float d){
  return mix(c,vec3(.55,.637,.78),.64*smoothstep(18.,340.,d)+.11*smoothstep(0.,110.,d));
}`
function snow(scene,uniforms) {
  const material=new T.ShaderMaterial({uniforms,
    vertexShader:`
    varying vec3 vP,vN;
    void main(){
      vP=position;vN=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
    }`,
    fragmentShader:`
    varying vec3 vP,vN;
    uniform sampler2D grain,shade;
    uniform vec3 feet;
    uniform float bank;
    ${haze}
    float segment(vec2 p,vec2 a,vec2 b) {
      vec2 ab=b-a;
      return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
    }
    void main(){
      float d=distance(vP,cameraPosition);
      vec2 uv=vec2(vP.x,-vP.z);
      vec3 n=normalize(vN);
      vec4 a=texture2D(grain,uv*vec2(.047,.031));
      vec4 b=texture2D(grain,uv*.0038);
      vec4 c=texture2D(grain,uv*.00049);
      float powder=dot(vec3(a.x,b.r,c.g)-.5,vec3(.098,.081,.055));
      vec3 sun=normalize(vec3(.91,.67,-.39));
      float light=dot(n,sun)+powder*.79;
      float shadow=texture2D(shade,(uv+vec2(102.4,16.))/vec2(204.8,1024.)).r;
      shadow=mix(shadow,1.,smoothstep(90.,101.,abs(uv.x)));
      vec2 p=uv-vec2(feet.x,-feet.z);
      if(d<7.){
        vec2 head=vec2(-2.12+bank*.28,-.92);
        float body=min(length(p-head)-.19,segment(p,head*.34,head*.83)-.216);
        body=min(body,segment(p,head*.47,vec2(-.18,0.))-.088);
        body=min(body,segment(p,head*.51,vec2(.18,0.))-.09);
        body=min(body,segment(p,head*.73,head*.69+vec2(-.45,.57))-.08);
        body=min(body,segment(p,head*.69+vec2(-.45,.57),vec2(-.8,.21))-.022);
        body=min(body,min(segment(p,vec2(-.16,0.),vec2(-.19,1.1)),segment(p,vec2(.16,0.),vec2(.19,1.1)))-.07);
        shadow=min(shadow,smoothstep(-.035,.04,body)+clamp((feet.y-vP.y-.5)*.32,0.,.9));
      }
      float direct=smoothstep(-.09,.47,light)*(.77+.27*light)*(.038+.962*shadow);
      vec3 cool=vec3(.265,.365,.545)*(.92+.32*n.y);
      vec3 snow=mix(cool,vec3(1.022,.999,.985),direct);
      float rock=smoothstep(.88,1.01,1.-n.y+b.x*.36+c.z*.33);
      snow=mix(snow,vec3(.17,.205,.264)+.22*b.g,rock*.93);
      float glitter=step(.898,a.w)*step(.63,b.b)*direct*.23;
      float eddy=texture2D(grain,uv*vec2(.016,.008)+.001*b.z).r;
      powder+=.061*(eddy-.5)+.023*(c.r-.5);
      gl_FragColor=vec4(fog(snow+powder+glitter,d),1.);
    }`
  })
  const xs=[0]
  for(let x=0;x<415;) {
    x+=x<9?.32:x<36?.85:x<86?1.52:x<133?3:9
    xs.push(x);xs.unshift(-x)
  }
  const pieces=[]
  for(let start=-32;start<1376;start+=32){
    for(const rows of [48,8]){
      const vertices=[],indices=[], width=xs.length
      for(let j=0;j<=rows;j++){
        const s=start+j*32/rows
        for(let i=0;i<width;i++){
          const x=xs[i],idx=j*width+i
          vertices.push(x,height(x,s),-s)
          if(j && i)indices.push(idx-width-1,idx-width,idx,idx-width-1,idx,idx-1)
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      g.setIndex(indices)
      g.computeVertexNormals()
      const m=mesh(scene,g,material)
      pieces.push({m,start,high:rows>8})
    }
  }
  return s=>{
    for(const {m,start,high} of pieces){
      const dist=start-s
      m.visible=dist>=-48 && dist<400 && high===(dist<87)
    }
  }
}
function forest(scene,trees,atlas){
  const mat=new T.ShaderMaterial({
    uniforms:{atlas:uniform(atlas)},side:T.DoubleSide,
    vertexShader:`
      varying vec2 vUv;
      varying float dist,tint;
      attribute float light;
      void main(){
        vUv=uv;tint=light;
        vec4 mv=viewMatrix*vec4(position,1.);
        dist=length(mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float dist,tint;
      uniform sampler2D atlas;
      ${haze}
      void main(){
        vec4 t=texture2D(atlas,vUv);
        if(t.a<.49 || abs(fract(vUv.x*3.)-.5)>.487)discard;
        vec3 c=(t.rgb-.42)*1.12*vec3(.95,.99,1.055)*tint+.4*tint;
        gl_FragColor=vec4(fog(c,dist),1.);
      }`
  })
  const chunks=[]
  for(let s=-48;s<1360;s+=48){
    const chunk=trees.filter(t=>t.s>=s && t.s<s+48)
    for(let plane=0;plane<2;plane++){
      const vertices=[],uvs=[],tints=[],indices=[]
      for(const t of chunk){
        if(plane && Math.abs(t.x)>100)continue
        const k=vertices.length/3
        const angle=(t.rot-.5)*.82+plane*1.57
        const width=t.w*[1.72,1.04,1.31][t.type]
        for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
          const dx=(a-.5)*width
          vertices.push(t.x+dx*Math.cos(angle)+b*(t.rot-.5)*.49,t.y+t.h*(.003+.994*b),-t.s+dx*Math.sin(angle))
          uvs.push((t.type+.005+a*.99)/3,b*.994+.003)
          tints.push((.88+t.shade*.22)*(.57+b*.59))
        }
        indices.push(k,k+1,k+2,k,k+2,k+3)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
      g.setAttribute('light',new T.Float32BufferAttribute(tints,1))
      g.setIndex(indices)
      chunks.push({m:mesh(scene,g,mat),s,plane})
    }
  }
  return (start,low)=>{
    for(const {m,s,plane} of chunks)m.visible=s-start>=-65 && s-start<(plane?(low?45:92):(low?248:344))
  }
}
export async function world(scene,trees){
  const loader=new T.TextureLoader()
  const [range,atlas]=await Promise.all([alpineUrl,spruceUrl].map(src=>loader.loadAsync(src)))
  range.wrapS=T.MirroredRepeatWrapping
  const {tex,lookup}=shadows(trees,atlas.image)
  const terrain={grain:uniform(grains()),shade:uniform(tex),feet:uniform(new T.Vector3()),bank:uniform(0)}
  const ground=snow(scene,terrain),woods=forest(scene,trees,atlas)
  const sky=mesh(scene,new T.SphereGeometry(780,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sky:uniform(range)},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D sky;
      varying vec3 ray;
      void main(){
        vec3 r=normalize(ray);
        float az=atan(r.x,-r.z);
        float h=asin(r.y);
        vec2 uv=vec2(.402+az*.393,.582+h*1.69);
        vec3 color=texture2D(sky,uv).rgb;
        color=mix(color,vec3(.037,.148,.36),smoothstep(.955,1.28,uv.y));
        color=mix(color,vec3(.59,.677,.8),1.-smoothstep(-.07,.135,uv.y));
        float l=distance(r,normalize(vec3(.863,.312,-.595)));
        color+=vec3(1.,.914,.77)*(.013/(.053+l*l)+.27*exp(-l*27.)+.66*(1.-smoothstep(.015,.018,l)));
        gl_FragColor=vec4(color,1.);
      }`
  }))
  sky.renderOrder=10
  return (camera,p,low)=>{
    sky.position.copy(camera.position)
    terrain.feet.value.set(p.x,p.y,-p.s)
    terrain.bank.value=p.edge
    ground(p.s)
    woods(p.s,low)
    return lookup[4*(Math.floor(p.s*4+64)*1024+Math.floor(p.x*5+512))]/255
  }
}
