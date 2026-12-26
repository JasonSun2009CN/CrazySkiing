import * as T from 'three'
import {clamp,random} from './course.js'
const {sin,cos,abs,PI}=Math
function add(parent,obj,x=0,y=0,z=0){
  parent.add(obj)
  obj.position.set(x,y,z)
  return obj
}
const noise=random(2626)
const fabric=new T.DataTexture(Uint8Array.from({length:256*256},()=>noise()*255),256,256,T.RedFormat)
fabric.wrapS=fabric.wrapT=T.RepeatWrapping
fabric.needsUpdate=true
const mat=(color,spec=0x1c1917)=>{
  const m=new T.MeshPhongMaterial({color,specular:spec,shininess:23})
  m.onBeforeCompile=shader=>{
    shader.uniforms.fabric={value:fabric}
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localPos=position;')
    shader.fragmentShader='varying vec3 localPos; uniform sampler2D fabric;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 coords=localPos.xy+localPos.z*vec2(.52,.3);
      float n=texture2D(fabric,coords*1.81).r;
      float s=texture2D(fabric,coords*.41).r;
      diffuseColor.rgb*=.74+.34*n+.14*s;
    `)
  }
  return m
}
function part(parent,g,m,...pos){return add(parent,new T.Mesh(g,m),...pos)}
const black=mat(0x171b23), carbon=mat(0x282b2d), gold=mat(0xad6630), leather=mat(0x62432d)
const red=mat(0xf5520b),orange=mat(0xff681c),metal=mat(0x9299a1,0x65696d),white=mat(0xe8f1fc)
const oval=new T.SphereGeometry(1,16,12)
function pad(parent,m,x,y,z,sx,sy,sz){
  const o=part(parent,oval,m,x,y,z)
  o.scale.set(sx,sy,sz)
  return o
}
const tube=(parent,m,x,y,z,r,l,r2=r)=>part(parent,new T.CylinderGeometry(r,r2,l,18),m,x,y,z)
function arm(scene,side){
  const group=add(scene,new T.Group())
  const sleeve=add(group,new T.Group(),side*.018,-.041,.034)
  sleeve.rotation.z=side*.74
  sleeve.rotation.x=-.86
  const coords=[],idx=[]
  for(let j=0;j<=48;j++){
    const y=j/48
    for(let k=0;k<36;k++){
      const a=k*PI/18
      const pleat=sin(y*55+sin(a*2+y*8)*2.2)
      const r=.075+.081*Math.pow(y,.7)+Math.min(1,Math.max(0,(y-.17)*15))*
        (.012*pleat+.005*cos(a*9+3*y)+.004*sin(a*4-y*67)
        -.024*Math.pow(Math.max(0,cos(y*24+sin(a*2.1)*1.9)),8))
      coords.push(cos(a)*r,-y*.79,sin(a)*r)
      const i=j*36+k,next=j*36+(k+1)%36
      if(j)idx.push(i-36,next-36,i,next-36,next,i)
    }
  }
  const cloth=new T.BufferGeometry()
  cloth.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  cloth.setIndex(idx);cloth.computeVertexNormals()
  part(sleeve,cloth,orange)
  tube(sleeve,black,0,.009,0,.078,.098,.095)
  tube(sleeve,red,0,-.065,0,.097,.067,.103)
  tube(sleeve,carbon,0,-.119,0,.108,.046,.108)
  part(sleeve,new T.BoxGeometry(.08,.045,.019),black,-side*.02,-.119,.098)
  part(sleeve,new T.BoxGeometry(.032,.008,.004),orange,-side*.02,-.119,.11)
  const zip=part(sleeve,new T.BoxGeometry(.009,.28,.009),carbon,0,-.325,.124)
  zip.rotation.x=-.145
  part(sleeve,new T.BoxGeometry(.019,.042,.009),black,0,-.202,.115)
  const hand=add(group,new T.Group())
  hand.rotation.order="YXZ"
  hand.rotation.y=-side*1.09
  hand.rotation.z=-side*.18
  hand.rotation.x=.07
  pad(hand,leather,0,.023,0,.069,.099,.067)
  pad(hand,black,side*.027,.024,.022,.054,.092,.057)
  for(let j=0;j<4;j++){
    const y=.089-j*.035
    const knuckle=pad(hand,j===0?carbon:leather,-side*.006,y,-.045,.064-j*.004,.024,.048)
    knuckle.rotation.z=-side*.1
    pad(hand,gold,-side*.043,y,-.027,.032,.02,.039)
    pad(hand,carbon,side*.034,y,-.025,.046,.02,.035)
  }
  for(let i=0;i<4;i++){
    pad(hand,carbon,side*.062,.081-i*.032,.004,.023,.019,.044)
    pad(hand,leather,side*.065,.081-i*.032,.021,.023,.014,.027)
  }
  const thumb=pad(hand,leather,-side*.046,.048,.029,.028,.063,.033)
  thumb.rotation.z=-side*.37
  pad(hand,black,-side*.061,.085,.018,.025,.032,.031)
  const pole=add(hand,new T.Group(),-side*.019,.014,-.018)
  pole.rotation.z=-side*.5
  pole.rotation.x=-.68
  tube(pole,black,0,.03,0,.031,.228,.019)
  tube(pole,carbon,0,.145,0,.037,.037)
  tube(pole,metal,0,.165,0,.022,.004)
  tube(pole,black,0,.169,0,.019,.005)
  tube(pole,carbon,0,-.635,0,.011,1.14,.005)
  tube(pole,red,0,-.178,0,.012,.072)
  tube(pole,metal,0,-1.19,0,.006,.095,.002)
  const ring=part(pole,new T.TorusGeometry(.047,.005,6,18),black,0,-1.136,0)
  ring.rotation.x=PI/2
  for(let i=0;i<3;i++)part(pole,new T.BoxGeometry(.094,.006,.005),black,0,-1.136,0).rotation.y=i*PI/3
  return {group,pole,side}
}
function ski(scene,side){
  const group=add(scene,new T.Group())
  const rand=random(side+32)
  function point(t,w){
    const bend=Math.max(0,t-.74)/.26
    const r=.069*(.84+.28*t)*Math.sqrt(Math.max(.001,1-Math.pow(bend,12)))
    return [w*r,.02*t+.135*bend**2,-t*1.14]
  }
  function strip(a,b,m,y=.0,start=0,end=1){
    const v=[],ids=[]
    for(let i=0;i<=40;i++){
      for(const k of [a,b]){
        const [x,h,z]=point(start+(end-start)*i/40,k)
        v.push(x,h+y,z)
      }
      const j=i*2
      if(i)ids.push(j-2,j-1,j,j-1,j+1,j)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ids);g.computeVertexNormals()
    part(group,g,m)
  }
  strip(-1,1,metal);strip(-.936,.936,black,.002)
  strip(-.8,-.74,orange,.003,.24,.94)
  strip(.63,.68,white,.003,.5,.94)
  strip(-.45,.45,red,.004,.79,.84)
  strip(-.22,.22,black,.005,.798,.842)
  strip(-.48,.48,metal,.003,.60,.61)
  const flecks=add(group,new T.InstancedMesh(oval,white,70))
  const particle=new T.Object3D()
  for(let i=0;i<70;i++){
    const [x,y,z]=point(rand()*.5+.46,(rand()-.5)*1.85)
    const r=.001+rand()**3*.009
    particle.position.set(x,y+.005,z)
    particle.scale.set(r,.003,r*1.55)
    particle.updateMatrix()
    flecks.setMatrixAt(i,particle.matrix)
  }
  return {group,side}
}
export function skier(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.025,10)
  const fill=add(scene,new T.HemisphereLight(0xcfe4ff,0xb2bdde,1.68))
  const sun=add(scene,new T.DirectionalLight(0xffecd5,2.5),1,1,-.5)
  const arms=[-1,1].map(side=>arm(scene,side)),skis=[-1,1].map(side=>ski(scene,side))
  let exposure=1
  function draw(renderer,p,time,aspect,tuck,brake,light,motion){
    const edge=p.edge, speed=p.speed*.04, swing=sin(p.s*.165+time*.8)
    const aspectScale=clamp(aspect/1.54,.4,1.2)
    exposure+=.36*(light-exposure)
    sun.intensity=.36+exposure*2.34
    fill.intensity=1.26+.51*exposure
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    const air=clamp(p.air)
    for(const {group:g,pole,side:k} of arms){
      const reach=motion*(k*swing*(.029+.061*speed)-edge*k*.218+.097*air)
      g.position.set(k*(.522+.11*abs(edge)+.076*air)*aspectScale+edge*.104,
        -.319+reach-.105*tuck-.098*speed+.13*brake+.011*sin(time*2)-p.landing*.134,
        -.845+reach*.57+.127*tuck)
      g.scale.setScalar(.87)
      g.rotation.y=k*.12-edge*.44
      g.rotation.z=k*(.13+.34*air)+edge*.35
      pole.rotation.x=-.97+reach*1.95-.35*brake+.31*tuck
      pole.rotation.z=-k*(.22+reach*1.72)
    }
    for(const {group:g,side:k} of skis){
      g.position.set(k*(.111+.073*brake+.034*air)*Math.min(1,aspectScale+.32)-.08*edge,
        -1.053+.064*tuck+.07*air+.023*edge*k+motion*(.012*swing*k+.012*speed*sin(p.s*2.2+k))-.14*p.landing,
        -.522+.04*k*edge)
      g.rotation.set(.062+air*.093-.05*brake,-edge*.24+k*.065*brake-k*.014,edge*.51)
    }
    renderer.clearDepth()
    renderer.render(scene,camera)
  }
  return draw
}
