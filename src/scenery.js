import * as T from 'three'
import {random} from './course.js'
import range from '../assets/wall.webp'
import dusk from '../assets/dusk.webp'
import fjord from '../assets/fjord.webp'
import spruce from '../assets/spruce.webp'
import pines from '../assets/pines.webp'
import granite from '../assets/granite.webp'
import volcano from '../assets/volcano.webp'
import birch from '../assets/birch.webp'
import wind from '../assets/wind.webp'

export const uniform=value=>({value})
export function mesh(parent,geometry,material){
  const object=new T.Mesh(geometry,material)
  parent.add(object)
  return object
}

function grains(){
  const n=256, pixels=new Uint8Array(n*n*4), rand=random(120)
  for(let i=0;i<pixels.length;i++)pixels[i]=rand()*256
  const t=new T.DataTexture(pixels,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}
const urls={first:range,ember:dusk,aurora:fjord,snow:volcano,birch,spruce,pines,granite,wind}
// Use the first strong edge in each column of the fjord plate as a skyline.
// Store the profile in one little lookup texture. No per-frame image analysis.
function skyline(image) {
  const canvas=document.createElement('canvas')
  const {width:w,height:h}=image
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const pixels=ctx.getImageData(0,0,w,h).data
  const ridge=new Int16Array(w)
  const from=Math.floor(.372*h),to=Math.floor(.62*h),offset=4*w*Math.max(3,Math.round(h*.007))
  for(let x=0;x<w;x++){
    let y=from
    for(;y<to;y++){
      const k=(x+w*y)*4
      let contrast=0
      for(let c=0;c<3;c++)contrast+=Math.abs(pixels[k+c]-pixels[k+c-offset])
      if(contrast>38)break
    }
    ridge[x]=y
  }
  canvas.width=canvas.height=1
  const shape=new Uint8Array(w)
  for(let x=0;x<w;x++){
    const median=Array.from(ridge.subarray(Math.max(0,x-12),x+13)).sort((a,b)=>a-b)
    const y=Math.max(ridge[x],median[median.length>>1]-6)
    shape[x]=Math.round((1-y/h)*255)
  }
  const profile=new T.DataTexture(shape,w,1,T.RedFormat)
  profile.wrapS=T.MirroredRepeatWrapping
  profile.magFilter=profile.minFilter=T.LinearFilter
  profile.needsUpdate=true
  return profile
}
const textures=new Map()
export async function loadAssets(course){
  const loader=new T.TextureLoader()
  const sky=course.route.id
  const keys=[sky,'spruce','pines','wind','granite']
  if(course.storm)keys.push('birch')
  await Promise.all(keys.map(async key=>{
    if(textures.has(key))return
    const tex=await loader.loadAsync(urls[key])
    if(key===sky)tex.wrapS=T.MirroredRepeatWrapping
    if(key==='wind'||key==='granite')tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
    if(key==='wind')tex.anisotropy=2
    textures.set(key,tex)
  }))
  if(course.night&&!textures.has('skyline'))textures.set('skyline',skyline(textures.get(sky).image))
  if(!textures.has('grain'))textures.set('grain',grains())
  return Object.fromEntries([...textures].map(([k,t])=>[k===sky?'sky':k,uniform(t)]))
}

// Lighting constants are in the same display colour space as the source plates.
// Only the selected course's shader branch is compiled.
export function lighting(course){
  const key=course.night?'NIGHT':course.resort?'SUNSET':course.storm?'STORM':'MORNING'
  return `#define ${key}
    uniform vec3 sun;
    uniform float clock;
    uniform float progress;
    #ifdef STORM
      const vec3 litSnow=vec3(.907,.932,.958);
      const vec3 shadowSnow=vec3(.49,.572,.68);
      const vec3 mist=vec3(.773,.819,.88);
      const vec3 sunlight=vec3(.59,.621,.646);
      const vec3 ambient=vec3(.49,.564,.644);
      float squall(){
        return smoothstep(-.8,.67,.75*sin(progress*18.2-1.21)+.24*cos(progress*46.));
      }
    #elif defined(NIGHT)
      const vec3 litSnow=vec3(.475,.653,.797);
      const vec3 shadowSnow=vec3(.12,.215,.34);
      const vec3 mist=vec3(.128,.241,.366);
      const vec3 sunlight=vec3(.52,.74,.89);
      const vec3 ambient=vec3(.115,.182,.28);
    #elif defined(SUNSET)
      const vec3 litSnow=vec3(1.095,.893,.734);
      const vec3 shadowSnow=vec3(.466,.488,.692);
      const vec3 mist=vec3(.92,.697,.62);
      const vec3 sunlight=vec3(1.28,.92,.635);
      const vec3 ambient=vec3(.345,.343,.52);
    #else
      const vec3 litSnow=vec3(1.026,.993,.965);
      const vec3 shadowSnow=vec3(.317,.407,.594);
      const vec3 mist=vec3(.547,.618,.74);
      const vec3 sunlight=vec3(1.03,.98,.89);
      const vec3 ambient=vec3(.309,.363,.494);
    #endif
    vec3 fog(vec3 c,float d) {
      float density=.13*smoothstep(2.,115.,d)+.53*smoothstep(72.,485.,d);
      #ifdef SUNSET
        density+=.087*smoothstep(27.,180.,d);
      #endif
      #ifdef STORM
        float haze=squall();
        density=1.-exp(-d*(.0058+.014*haze));
      #endif
      return mix(c,mist,density);
    }
    vec3 snowColour(float amount){
      return mix(shadowSnow,litSnow,amount);
    }
  `
}

// Columnar curtains are evaluated in spherical coordinates, anchored to the
// horizon. This is a moving sky above a stable photographic mountain skyline.
const northernLights=`
  uniform sampler2D grain,skyline;
  float noise1(float x){
    return texture2D(grain,vec2(x/256.,.113)).r-.5;
  }
  vec3 oval(float az,float el,float shift,float t){
    float x=az+shift;
    float stream=x+.13*sin(3.9*x+t*.27)+.04*sin(8.7*x-t*.38);
    float base=.132 + .062*sin(3.*stream-1.7+t*.43) +
      .043*sin(stream*6.4+1.35-t*.27) + .019*sin(stream*11.8+t*.37);
    base+=.018*noise1(17.*stream+t);
    float a=el-base;
    float path=stream-.43*el+.18*sin(2.9*stream+el*2.-t*.28);
    float vertical=1.+.22*noise1(path*335.+1.4*t)+.27*noise1(path*126.-1.35*t)
                     +.48*noise1(path*41.+.97*t);
    float intensity=.53+.26*sin(5.*path-.1*t)+.22*cos(13.*path+.54*t);
    float curve=exp(-abs(a)*10.)*.14;
    float fringe=smoothstep(-.034,.024,a)*exp(-max(0.,a)*8.7);
    float beam=smoothstep(-.002,.03,a)*exp(-max(0.,a)*6.);
    vec3 green=mix(vec3(.055,1.,.53),vec3(.08,.89,.93),.45+.45*sin(3.*stream+t*.33));
    vec3 ray=mix(green,vec3(.636,.217,.885),smoothstep(.063,.246,a));
    vec3 red=vec3(.91,.08,.34)*exp(-abs(a)*79.)*.174;
    return intensity*vertical*(green*curve+ray*(.48*fringe+.61*beam)+red);
  }
`
export function skyDome(scene,uniforms,lightingCode){
  const dome=mesh(scene,new T.SphereGeometry(1150,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightingCode+`
      uniform sampler2D sky;
      varying vec3 ray;
      #ifdef NIGHT
      ${northernLights}
      #endif
      void main(){
        vec3 r=normalize(ray);
        float az=atan(r.x,-r.z);
        float h=asin(r.y);
        float h0=h-progress*.076;
        float pan=cameraPosition.x*.00008;
        #ifdef NIGHT
          vec2 uv=vec2(.45+az*.413+pan,.361+h0*1.22);
          vec3 high=vec3(.008,.017,.065);
        #elif defined(STORM)
          vec2 uv=vec2(.433+az*.338+pan,.549+h0*1.40);
          vec3 high=vec3(.43,.545,.69);
        #elif defined(SUNSET)
          vec2 uv=vec2(.468+az*.376+pan,.52+h0*1.62);
          vec3 high=vec3(.235,.299,.541);
        #else
          vec2 uv=vec2(.401+az*.408+pan,.559+h0*1.77);
          vec3 high=vec3(.03,.112,.325);
        #endif
        vec3 color=texture2D(sky,uv).rgb;
        color=mix(color,high,smoothstep(.94,1.29,uv.y));
        color=mix(color,mist,1.-smoothstep(-.095,.112,uv.y));
        #ifdef NIGHT
          float edge=texture2D(skyline,vec2(uv.x,.5)).r;
          float above=smoothstep(.002,.016,uv.y-edge);
          float t=clock*.42;
          vec3 aurora=oval(az,h,.18,t)+.54*oval(az+.75,h-.122,-.28,t+.93);
          color+=aurora*above*(.74+.48*smoothstep(.02,.16,uv.y-edge));
          vec2 p=vec2(az,h)*332.;
          float star=texture2D(grain,(floor(p)+.5)/256.).g;
          float spot=max(0.,1.-length(fract(p)-.5)*2.65);
          color+=step(.987,star)*spot*(.5+.28*sin(7.*p.y+clock*1.9))*above;
          color+=.036*vec3(.15,.86,1.)*exp(-abs(h-.05)*4.);
        #elif defined(STORM)
          color=mix(color,mist,.095+squall()*.834);
        #else
          #ifdef SUNSET
            vec3 raySun=normalize(vec3(.92,.098,-1.));
            vec3 glint=vec3(1.,.669,.32);
            float halo=.018;
            color.rgb*=vec3(1.06,1.012,.99);
          #else
            vec3 raySun=normalize(vec3(.955,.33,-.54));
            vec3 glint=vec3(1.,.94,.855);
            float halo=.052;
            float faces=1.-smoothstep(.56,.82,uv.y);
            color=mix(color,vec3(dot(color,vec3(.27,.6,.13))),.42*faces);
            color=mix(color,color*vec3(.98,.91,.88),faces);
            color+=vec3(.032,.012,.013)*faces;
            color=mix(color,vec3(.13,.283,.592),.31*smoothstep(.755,1.,uv.y));
          #endif
          float l=distance(r,raySun);
          color+=glint*(halo/(.067+l*l)+.48*exp(-l*22.)+.84*(1.-smoothstep(.012,.015,l)));
        #endif
        gl_FragColor=vec4(color,1.);
      }`
  }))
  dome.renderOrder=10
  return dome
}

// Draw all the small objects in a region in one indexed batch. Attribute
// packing is shared by cliffs, branches, timber buildings and track markers.
export class Batch {
  pos=[]; uv=[]; colours=[]; idx=[]
  vertex(x,y,z,u=0,v=0,r=1,g=1,b=1) {
    this.pos.push(x,y,z)
    this.uv.push(u,v)
    this.colours.push(r,g,b)
    return this.pos.length/3-1
  }
  quad(a,b,c,d){this.idx.push(a,b,c,a,c,d)}
  geometry(normals=false){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colours,3))
    g.setIndex(this.idx)
    if(normals)g.computeVertexNormals()
    return g
  }
}
