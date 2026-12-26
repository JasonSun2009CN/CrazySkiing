import * as T from 'three'
import {clamp,ease,lowerBound} from './course.js'
import {mesh,uniform} from './scenery.js'

// One channel of a light map per mountain. Resolution is independent of
// display scale. A reduced silhouette of each tree is projected once.
export function shadows(course,env,assets,textureLimit) {
  const c=document.createElement('canvas')
  const width=768, length=course.finish+140, height=Math.min(textureLimit,Math.ceil(length*2.43))
  c.width=width;c.height=height
  const ctx=c.getContext('2d',{willReadFrequently:true})
  const sx=width/208,sy=height/length
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,width,height)
  ctx.setTransform(sx,0,0,sy,width/2,sy*24)
  const masks=Array.from({length:course.storm?9:6},(_,i)=>{
    const source=(i>=6?assets.birch:i<3?assets.spruce:assets.pines).value.image
    const m=document.createElement('canvas')
    m.width=68;m.height=132
    const g=m.getContext('2d')
    g.drawImage(source,i%3*source.width/3,0,source.width/3,source.height,0,0,68,132)
    g.globalCompositeOperation='source-in'
    g.fillRect(0,0,68,132)
    return m
  })
  const [xSun,ySun,sSun]=env.sun
  const scale=1/(ySun+sSun*course.route.grade)
  const dx=xSun*scale,ds=sSun*scale
  ctx.fillStyle='#080808'
  for(const {s,x,h,w,type} of env.trees){
    if(s>length+10||x>145||x< -109)continue
    ctx.setTransform(sx*.41,-sy*.91,dx*sx,ds*sy,(104+x)*sx,(s+24)*sy)
    ctx.drawImage(masks[type],-w*.67,-h,w*1.34,h+.3)
    ctx.fillRect(-.135,-h*.43,.27,h*.45)
  }
  ctx.setTransform(sx,0,0,sy,width/2,sy*24)
  function shadow(x,s,w,h,depth){
    ctx.beginPath()
    ctx.ellipse(x,s,w,depth,0,0,Math.PI*2)
    ctx.moveTo(x,s-depth)
    ctx.lineTo(x-dx*h,s-depth-ds*h)
    ctx.lineTo(x-w-dx*h,s-ds*h)
    ctx.lineTo(x-w-dx*h,s+depth-ds*h)
    ctx.lineTo(x-w,s+depth)
    ctx.lineTo(x,s+depth)
    ctx.fill()
  }
  for(const rock of env.rocks)shadow(rock.x,rock.s,rock.w*.82,rock.h*.77,rock.depth*.78)
  for(const house of env.cabins)shadow(house.x,house.s,house.w,house.h*.93,house.w*.78)
  for(const gate of env.gates){
    for(const side of [-1,1]){
      const x=gate.x+side*gate.width*.5
      shadow(x,gate.s,.13,gate.finish?5.3:2.3,.09)
      ctx.beginPath()
      ctx.moveTo(x-1.27*dx,gate.s-1.27*ds)
      ctx.lineTo(x-2*dx,gate.s-2*ds)
      ctx.lineTo(x-2*dx+side,gate.s-2*ds)
      ctx.lineTo(x-1.27*dx+side,gate.s-1.27*ds);ctx.fill()
    }
  }
  for(const tower of env.lifts.flat())shadow(tower.x,tower.s,.74,tower.h,.63)
  for(const list of [env.lights,env.poles]){
    for(const o of list)shadow(o.x,o.s,.09,o.h,.09)
  }
  // Soft occlusion under the lowest boughs grounds the tree in powder.
  ctx.fillStyle='rgba(0,0,0,.35)'
  for(const {x,s,w} of env.trees){
    if(s>length||Math.abs(x)>107)continue
    ctx.beginPath()
    ctx.ellipse(x,s,w*.34,w*.31,0,0,Math.PI*2);ctx.fill()
  }
  const data=ctx.getImageData(0,0,width,height).data
  const red=new Uint8Array(width*height)
  for(let i=0;i<red.length;i++)red[i]=data[i*4]
  c.width=c.height=1
  const shade=new T.DataTexture(red,width,height,T.RedFormat)
  shade.needsUpdate=true
  shade.magFilter=T.LinearFilter
  shade.minFilter=T.LinearMipmapLinearFilter
  shade.generateMipmaps=true
  return {
    shade:uniform(shade),
    mapScale:uniform(new T.Vector2(1/208,1/length)),
    sample:(x,s)=>red[Math.floor((s+24)*sy)*width+Math.floor((x+104)*sx)]/255
  }
}

const snowShader=`
  varying vec3 vP,vN;
  varying vec4 vData;
  uniform sampler2D grain,wind,shade,granite;
  uniform vec2 mapScale;
  uniform vec3 feet;
  uniform float bank;
  uniform float heightOverSnow;
  uniform float groomed;
  float segment(vec2 p,vec2 a,vec2 b) {
    vec2 ab=b-a;
    return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
  }
  float pairedRuts(float dist,float blur){
    float r=abs(abs(dist)-.126);
    return -.105*exp(-r*r/(.0038+blur))+.066*exp(-pow(abs(r-.098),2.)/(.0011+blur));
  }
  void main(){
    float d=distance(vP,cameraPosition);
    vec2 uv=vec2(vP.x,-vP.z);
    vec3 n=normalize(vN);
    float trail=vData.x;
    float spot=vData.y;
    float lee=vData.z;
    float inside=1.-smoothstep(vData.w*.71,vData.w,abs(trail));
    vec4 grain1=texture2D(grain,uv*vec2(.093,.077));
    vec4 drift=texture2D(grain,uv*.0012);
    vec2 undulate=.038*(drift.xy-.5);
    vec2 local=uv/6.4+undulate;
    float flake=texture2D(wind,local).r-.854;
    float crust=texture2D(wind,mat2(.325,.21,-.21,.325)*local+.5*undulate).g-.866;
    float powder=(.39*flake+.29*crust+.027*(drift.z-.5)) + .038*(grain1.r-.5);
    float shadeMap=texture2D(shade,(uv+vec2(104.,24.))*mapScale).r;
    shadeMap=mix(shadeMap,1.,max(smoothstep(83.,102.,abs(uv.x)),smoothstep(.966,1.,(uv.y+24.)*mapScale.y)));
    vec2 p=uv-vec2(feet.x,-feet.z);
    if(d<6.){
      // Pole, shoulder, skis and head are projected toward the shady side.
      vec2 head=vec2(-2.48+bank*.28,-.42);
      float body=min(length(p-head)-.19,segment(p,head*.34,head*.83)-.216);
      body=min(body,segment(p,head*.47,vec2(-.18,0.))-.088);
      body=min(body,segment(p,head*.51,vec2(.18,0.))-.09);
      body=min(body,segment(p,head*.73,head*.69+vec2(-.45,.57))-.08);
      body=min(body,segment(p,head*.69+vec2(-.45,.57),vec2(-.8,.24))-.022);
      body=min(body,min(segment(p,vec2(-.16,0.),vec2(-.29,1.3)),segment(p,vec2(.16,0.),vec2(.05,1.3)))-.075);
      shadeMap=min(shadeMap,smoothstep(-.035,.04,body)+clamp(heightOverSnow*.9,0.,1.));
    }
    float light=dot(n,sun)+powder*.66;
    float direct=smoothstep(-.11,.405,light)*(.707+.369*light)*(.029+.971*shadeMap)*lee;
    #ifdef SUNSET
      direct=smoothstep(-.12,.31,light)*(.72+.33*light)*(.06+.94*shadeMap)*lee;
    #endif
    #ifdef STORM
      direct=.44+.79*(max(.05,light)*.78-.21)+.17*shadeMap-.12*squall();
    #endif
    vec3 snow=snowColour(direct)*(.74+.26*n.y);
    // Faint blue fill in grooves outside the dynamic shadow map.
    snow*=1.-.19*smoothstep(78.,177.,abs(uv.x))*(.42+.66*drift.r);
    float noiseRock=texture2D(granite,vec2(uv.x*.125+vP.y*.09,uv.y*.115-vP.y*.068)).r;
    float rock=smoothstep(.345,.566,1.-n.y+(noiseRock-.31)*.31+crust*.65);
    vec3 stone=(.45*ambient+direct*sunlight)*(.087+noiseRock*.68);
    float glitter=smoothstep(.945,.996,grain1.w)*smoothstep(.57,.74,drift.b)*direct*.34;
    float brushed=inside*groomed;
    #ifdef MORNING
      brushed*=smoothstep(68.,145.,uv.y);
    #endif
    float glint=(1.-smoothstep(4.,18.,d))*sin(trail*127.)*.027;
    powder=mix(powder,powder*.52+glint,brushed);
    if(d<48.){
      // Broken parallel ski cuts and little ridges of displaced snow.
      float fade=(1.-smoothstep(8.,44.,d)) * smoothstep(34.,60.,uv.y);
      float blur=d*d*.000005;
      float turns=pairedRuts(trail-3.6*sin(uv.y*.064)-1.57+crust*.12,blur)+
                  pairedRuts(trail+5.8*sin(uv.y*.041+.56)+3.1+flake*.13,blur);
      powder+=turns*fade*(.52+.44*sin(uv.y*.037))*(.75+crust*1.18);
    }
    vec3 c=mix(snow*(1.+powder)+glitter,stone,rock);
    #ifdef NIGHT
      c+=vec3(.135,.048,.14)*.17+vec3(.041,.143,.122)*(.33+.17*sin(uv.x*.05+uv.y*.042+clock*.36));
      c+=spot*vec3(1.,.378,.084)*(.88+.32*flake);
    #endif
    gl_FragColor=vec4(fog(c,d),1.);
  }
`

const span=32
// Keep only the ground currently in view. At each boundary the two levels of
// detail share their edge vertices, so there is no crack between neighbours.
function tile(course,env,start,near) {
  const xs=[0]
  const opening=course.alpine&&start<160
  for(let x=0;x<442;){
    x+=opening&&x<12?.245:x<33?.63:x<82?1.23:x<143?3.5:9
    xs.push(x);xs.unshift(-x)
  }
  const width=xs.length
  const rows=near?(opening&&start<64?76:42):8
  const vertices=new Float32Array(width*(rows+1)*3),normals=new Float32Array(vertices.length)
  const attr=new Float32Array(width*(rows+1)*4)
  const indices=new Uint32Array(width*rows*6)
  const ds=span/rows
  let index=0
  const [a,b,c]=env.sun
  const sunSlope=(b+c*course.route.grade)/a
  const nextLight=lowerBound(env.lights,start-18)
  for(let j=0;j<=rows;j++){
    const s=start+j*ds, sample=course.row(s), center=course.center(s),clearing=course.clearing(s)
    let horizon=-Infinity
    for(let i=width-1;i>=0;i--){
      const x=xs[i],idx=j*width+i,y=sample(x)
      vertices[idx*3]=x
      vertices[idx*3+1]=y
      vertices[idx*3+2]=-s
      if(j&&i){
        indices[index++]=idx-width-1;indices[index++]=idx-width;indices[index++]=idx
        indices[index++]=idx-width-1;indices[index++]=idx;indices[index++]=idx-1
      }
      horizon=Math.max(y,horizon-sunSlope*(xs[i+1]-x||0))
      let glow=0
      if(course.night){
        for(let k=nextLight;k<env.lights.length;k++){
          const lamp=env.lights[k]
          if(lamp.s>s+18)break
          const r=(lamp.x-x)**2+(lamp.s-s)**2
          if(r<200)glow+=.74*Math.exp(-r*.064)+.13*Math.exp(-r*.022)
        }
      }
      attr[idx*4]=x-center
      attr[idx*4+1]=glow
      attr[idx*4+2]=1-ease(.02,1.53,horizon-y)
      attr[idx*4+3]=clearing
    }
  }
  for(let j=0;j<=rows;j++){
    const seam=j===0||j===rows
    const before=seam?course.row(start+j*ds-.42):null
    const after=seam?course.row(start+j*ds+.42):null
    for(let i=0;i<width;i++){
      const k=(j*width+i)*3
      const dy=seam?(after(xs[i])-before(xs[i]))/.84:(vertices[k+width*3+1]-vertices[k-width*3+1])/(ds*2)
      const dx=i&&i<width-1?(vertices[k+4]-vertices[k-2])/(xs[i+1]-xs[i-1]):0
      const inv=1/Math.sqrt(1+dx*dx+dy*dy)
      normals[k]=-dx*inv;normals[k+1]=inv;normals[k+2]=dy*inv
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(vertices,3))
  g.setAttribute('normal',new T.BufferAttribute(normals,3))
  g.setAttribute('data',new T.BufferAttribute(attr,4))
  g.setIndex(new T.BufferAttribute(indices,1))
  return g
}

export function terrain(scene,course,env,uniforms,lightCode){
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,groomed:uniform(course.resort?1:course.track?.77:.09)},
    vertexShader:`
      varying vec3 vP,vN;
      varying vec4 vData;
      attribute vec4 data;
      void main(){
        vP=position;vN=normal;vData=data;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
    fragmentShader:lightCode+snowShader
  })
  const tiles=new Map()
  let last
  return s=>{
    const base=Math.floor(s/span)*span
    if(base===last)return
    last=base
    for(const [start,m] of tiles){
      if(start<base-span || start>base+15*span || (start<=base+2*span)!==m.userData.near){
        scene.remove(m)
        m.geometry.dispose()
        tiles.delete(start)
      }
    }
    for(let start=base-span;start<=base+15*span;start+=span){
      if(tiles.has(start))continue
      const near=start<=base+2*span
      const m=mesh(scene,tile(course,env,start,near),material)
      m.userData.near=near
      tiles.set(start,m)
    }
  }
}
