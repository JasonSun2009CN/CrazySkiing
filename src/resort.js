import * as T from 'three'
import {Batch,mesh} from './scenery.js'
const {sin,cos,PI}=Math

const spruce=[.24,.158,.102],boards=[.43,.263,.161],timber=[.295,.183,.12]
const snow=[1,1,1],steel=[.39,.423,.45],iron=[.105,.139,.177],tile=[.34,.119,.063]
const glowing=[1.4,.741,.263],windowGlass=[.162,.237,.293],signal=[1,.28,.05]

// Bake solid modelling operations into a single draw call per trail section.
function model(b,x0,y0,z0,theta=0,scale=1) {
  const c=cos(theta),s=sin(theta)
  function vertex([x,y,z],colour,u,v){
    return b.vertex(x0+scale*(x*c+z*s),y0+y*scale,z0+scale*(z*c-x*s),u,v,...colour)
  }
  function plane(a,b0,c,d,colour){
    b.quad(vertex(a,colour,0,0),vertex(b0,colour,1,0),vertex(c,colour,1,1),vertex(d,colour,0,1))
  }
  function box(colour,x,y,z,w,h,d,a=0){
    const ca=cos(a),sa=sin(a)
    const v=(u,v,t)=>[x+u*w*ca-v*h*sa,y+u*w*sa+v*h*ca,z+t*d]
    const l=-.5,r=.5
    const A=v(l,l,l),B=v(r,l,l),C=v(r,r,l),D=v(l,r,l)
    const E=v(l,l,r),F=v(r,l,r),G=v(r,r,r),H=v(l,r,r)
    plane(E,F,G,H,colour);plane(B,A,D,C,colour)
    plane(F,B,C,G,colour);plane(A,E,H,D,colour)
    plane(H,G,C,D,colour);plane(A,B,F,E,colour)
  }
  return {plane,box}
}

function chalet(b,house,night){
  const {x,s,y,rot,scale}=house
  const {box,plane}=model(b,x,y,-s,rot,scale)
  box([.35,.34,.337],0,-1.75,0,10,4.6,7.94)
  box(boards,0,2.81,0,10,4.76,7.97)
  for(let j=0;j<14;j++)box(timber,0,.65+.329*j,0,10.07,.046,8.04)
  for(const side of [1,-1]){
    const face=side*4.04
    plane([-5.03,5.17,face],[5.03,5.17,face],[.02,7.84,face],[-.02,7.84,face],spruce)
    for(const dx of [-4.86,-2.13,2.13,4.86])box(spruce,dx,2.88,face,.17,5.32,.16)
    for(const level of [1.48,4.02])for(const slot of [-3.5,0,3.5]){
      const lit=night||sin(x+level+slot)>.1
      const tall=level===1.48&&slot===0
      const ly=tall?1.01:level,h=tall?2.32:1.37
      box(spruce,slot,ly,face,1.73,h+.33,.18)
      box(lit?glowing:windowGlass,slot,ly,face+side*.11,1.46,h,.05)
      box(timber,slot,ly,face+side*.165,.08,h,.063)
      box(timber,slot,ly+.02,face+side*.165,1.48,.09,.062)
      box(snow,slot,ly-h*.5-.04,face+.23*side,1.8,.128,.28)
    }
    box(spruce,0,2.68,face+side*.66,10.3,.27,1.57)
    box(snow,0,2.84,face+side*.68,10.35,.15,1.59)
    box(spruce,0,3.69,face+side*1.35,10.22,.13,.12)
    for(let i=0;i<27;i++)box(timber,-4.95+.38*i,3.3,face+side*1.35,.134,.84,.13)
    for(const dz of [-2,1.8]){
      box(spruce,side*5.06,3.96,dz,.16,1.52,1.75)
      box(night?glowing:windowGlass,side*5.155,3.96,dz,.05,1.27,1.45)
      box(timber,side*5.213,3.96,dz,.08,1.3,.09)
    }
    const pitch=-side*.49
    box(timber,side*2.89,6.31,0,6.72,.42,10.47,pitch)
    box(snow,side*2.89,6.64,0,6.87,.48,10.56,pitch)
    box(boards,side*5.65,2.26,4.75,.26,5.6,.26)
    box(snow,side*2.15,.4,5.22,1.86,.45,.83)
  }
  box(timber,2.88,7.07,-1.58,.93,2.8,.91)
  box(iron,2.88,8.34,-1.58,1.21,.19,1.19)
  box(snow,2.88,8.55,-1.58,1.26,.24,1.24)
}

function lantern(b,light){
  const {box}=model(b,light.x,light.y,-light.s)
  box(spruce,0,1.05,0,.23,3.8,.23)
  box(iron,0,2.9,0,.52,.15,.51)
  box([1.95,1.22,.58],0,3.21,0,.37,.55,.37)
  for(const side of [-1,1]){
    box(iron,.193*side,3.21,.191,.029,.57,.03)
    box(iron,.193*side,3.21,-.191,.029,.57,.03)
  }
  box(iron,0,3.54,0,.59,.13,.62)
  box(snow,0,3.66,0,.65,.16,.63)
}

// One instanced lens glow per lamp. Depth testing keeps them behind trees.
function halos(scene,lights){
  const instances=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(1,1)
  instances.index=quad.index
  instances.attributes=quad.attributes
  instances.setAttribute('place',new T.InstancedBufferAttribute(
    Float32Array.from(lights.flatMap(l=>[l.x,l.y+3.2,-l.s])),3))
  instances.instanceCount=lights.length
  const glow=mesh(scene,instances,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 place;
      varying vec2 tex;
      varying float fade;
      void main(){
        tex=uv-.5;
        vec4 center=viewMatrix*vec4(place,1.);
        fade=1.-smoothstep(120.,232.,-center.z);
        center.xy+=position.xy*(5.8-center.z*.095);
        center.z+=.4;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying float fade;
      void main(){
        float r=length(tex);
        float f=.94*exp(-r*39.)+.21*exp(-r*8.9)+.64*exp(-r*118.);
        gl_FragColor=vec4(1.,.54,.203,f*fade);
      }`
  }))
  glow.frustumCulled=false
}

function towerMesh(b,p,end){
  const {box}=model(b,p.x,p.y,-p.s)
  box([.41,.396,.352],0,.2,0,1.8,2.9,1.75)
  box(steel,0,p.h*.5,0,.67,p.h,.69)
  box(signal,0,1.38,0,1.18,2.71,1.18)
  box(steel,0,p.h-.74,0,7.52,.45,.8)
  for(const side of [-1,1]){
    box(iron,side*2.89,p.h-.36,0,.174,.26,4.38)
    box(steel,side*1.51,p.h-1.87,0,3.32,.236,.34,side*.6)
    for(let i=-2;i<=2;i++)box(iron,side*2.89,p.h-.174,i,.36,.36,.36)
    box(iron,side*.226,p.h*.51,.43,.059,p.h*.92,.06)
  }
  for(let j=0;j<p.h-1;j+=.4)box(iron,0,j+.8,.46,.52,.053,.061)
  if(end){
    box(steel,0,p.h-3.2,0,10,5.89,8.44)
    box(tile,0,p.h-.36,0,10.32,1.44,9.37)
    box(snow,0,p.h+.53,0,10.5,.39,9.55)
    box(iron,0,p.h-5.56,0,10.35,1.18,9.41)
  }
}
function cableAt(a,b,u,side){
  const blend=(p,q)=>p+(q-p)*u
  const sag=.018*(b.s-a.s)*4*u*(1-u)
  return [blend(a.x,b.x)+side*2.89,blend(a.y+a.h,b.y+b.h)-sag,-blend(a.s,b.s)]
}
function gondolaModel(){
  const batch=new Batch()
  const {box}=model(batch,0,0,0)
  box(iron,0,-.082,0,.31,.19,.63)
  box(steel,-.32,-.53,0,.114,1.23,.128,-.573)
  box(iron,-.58,-1.12,0,.113,.58,.389)
  box(iron,0,-1.46,0,1.65,.156,.5)
  box(iron,0,-2.69,0,2.12,2.32,2.16)
  box([.122,.237,.329],0,-2.42,0,2.15,1.29,2.19)
  for(const side of [-1,1]){
    for(const z of [-1.08,1.08,0])box(iron,side*1.046,-2.43,z,.104,1.41,.089)
    box(iron,0,-2.42,side*1.086,.091,1.43,.096)
    box([.563,.663,.726],0,-1.965,side*1.101,1.885,.072,.018)
  }
  const paint=[.939,.199,.063]
  box(paint,0,-3.44,0,2.26,.74,2.3)
  box(snow,0,-3.16,0,2.29,.112,2.325)
  box(paint,0,-1.676,0,2.28,.22,2.33)
  box(iron,0,-3.91,0,1.89,.226,1.926)
  return batch.geometry(true)
}
function lift(scene,towers,mat,geometry){
  const batch=new Batch()
  towers.forEach((t,i)=>{
    towerMesh(batch,t,i===0||i===towers.length-1)
    if(!i)return
    const a=towers[i-1]
    for(const side of [-1,1]){
      for(let j=0;j<=24;j++){
        const [x,y,z]=cableAt(a,t,j/24,side)
        const idx=batch.vertex(x,y-.046,z,0,0,...iron)
        batch.vertex(x,y+.046,z,0,1,...iron)
        if(j)batch.quad(idx-2,idx,idx+1,idx-1)
      }
    }
  })
  const hardware=mesh(scene,batch.geometry(true),mat)
  const first=towers[0].s,last=towers[towers.length-1].s,len=last-first
  const count=Math.round(len/68)
  const cabins=new T.InstancedMesh(geometry,mat,2*count)
  cabins.frustumCulled=false
  scene.add(cabins)
  const dummy=new T.Object3D()
  return (s,time)=>{
    hardware.visible=cabins.visible=(s>first-344&&s<last+54)
    if(!cabins.visible)return
    let total=0
    for(const side of [-1,1]){
      for(let i=0;i<count;i++){
        const z=first+(((i+.19+.23*side)*len/count+time*4.84*side)%len+len)%len
        if(z<s-18||z-s>265)continue
        const idx=towers.findIndex(t=>t.s>z)
        const a=towers[idx-1],b=towers[idx]
        dummy.position.set(...cableAt(a,b,(z-a.s)/(b.s-a.s),side))
        dummy.rotation.set(0,-Math.atan2(b.x-a.x,b.s-a.s),.022*sin(i+time*1.47))
        dummy.updateMatrix()
        cabins.setMatrixAt(total++,dummy.matrix)
      }
    }
    cabins.count=total
    cabins.instanceMatrix.needsUpdate=true
  }
}

export function resortDetails(scene,env,uniforms,lightCode){
  const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec3 color;
      varying vec3 c,n,p;
      void main(){
        vec4 pos=vec4(position,1.);
        n=normal;
        #ifdef USE_INSTANCING
          pos=instanceMatrix*pos;
          n=mat3(instanceMatrix)*n;
        #endif
        p=pos.xyz;c=color;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:lightCode+`
      uniform sampler2D grain;
      varying vec3 c,n,p;
      void main(){
        vec3 normal=normalize(n);
        float incidence=max(0.,dot(normal,sun));
        vec3 tint=c*(.17+ambient+sunlight*(incidence*.88+.11));
        float noise=texture2D(grain,vec2((p.x+p.z)*.022,p.y*.139)).g;
        tint*=.91+noise*.18;
        if(c.r>1.2)tint=c;
        else if(c.g>.98)tint=snowColour(smoothstep(-.085,.51,dot(normal,sun)));
        gl_FragColor=vec4(fog(tint,distance(p,cameraPosition)),1.);
      }`
  })
  const chunks=[]
  for(const house of env.cabins){
    const batch=new Batch()
    chalet(batch,house,env.lights.length>0)
    chunks.push({s:house.s,m:mesh(scene,batch.geometry(true),material)})
  }
  if(env.lights.length)halos(scene,env.lights)
  for(const source of [env.lights,env.poles]){
    for(let k=0;k<source.length;k+=6){
      const batch=new Batch()
      for(const item of source.slice(k,k+6)){
        if(source===env.lights)lantern(batch,item)
        else{
          const {box}=model(batch,item.x,item.y,-item.s)
          box(iron,0,.52,0,.078,1.93,.078)
          box(signal,0,1.21,0,.108,.373,.11)
          box(snow,0,1.502,0,.109,.165,.11)
        }
      }
      chunks.push({s:source[k].s,m:mesh(scene,batch.geometry(true),material),end:source[Math.min(k+5,source.length-1)].s})
    }
  }
  const cabin=env.lifts.length?gondolaModel():null
  const cables=env.lifts.map(t=>lift(scene,t,material,cabin))
  return (s,time,back)=>{
    for(const {s:at,m,end} of chunks)m.visible=at<s+282&&(end??at)>s-(back?286:23)
    for(const line of cables)line(s,time)
  }
}
