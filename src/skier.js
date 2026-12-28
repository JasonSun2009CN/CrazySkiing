import * as T from 'three'
import {Batch} from './scenery.js'
import {clamp,random,ease} from './course.js'
const {sin,cos,abs,PI}=Math
const down=new T.Vector3(0,-1,0)
const vec=(...v)=>new T.Vector3(...v)
const dark=0x141820, rubber=0x20232b, leather=0x9c633e, palm=0x563325
const whiteIce=0xcbdbe1,trim=0xcba576,orange=0xea5118, metal=0xacb5be, powder=0xe2ecf4

// Bake the individual cuts of cloth, pads and stitches into one mesh per
// moving part. Materials use the local coordinates, so fabric follows the arm.
export class Pieces {
  position=[]; normal=[]; colour=[]; indices=[]
  add(geo,tint,origin=[0,0,0],rotation=[0,0,0],scale=[1,1,1]){
    const transform=new T.Matrix4().compose(vec(...origin),new T.Quaternion().setFromEuler(new T.Euler(...rotation)),vec(...scale))
    geo.applyMatrix4(transform)
    const i=this.position.length/3
    const {position,normal,ao}=geo.attributes
    const c=new T.Color(tint)
    for(let j=0;j<position.count;j++){
      this.position.push(position.getX(j),position.getY(j),position.getZ(j))
      this.normal.push(normal.getX(j),normal.getY(j),normal.getZ(j))
      const light=ao?ao.getX(j):1
      this.colour.push(c.r*light,c.g*light,c.b*light)
    }
    if(geo.index)for(const k of geo.index.array)this.indices.push(i+k)
    else for(let k=0;k<position.count;k++)this.indices.push(i+k)
    geo.dispose()
  }
  box(tint,pos,size,rot){this.add(new T.BoxGeometry(...size),tint,pos,rot)}
  pad(tint,pos,scale,rot){this.add(new T.SphereGeometry(1,14,10),tint,pos,rot,scale)}
  cylinder(tint,pos,r1,r2,length){this.add(new T.CylinderGeometry(r1,r2,length,20),tint,pos)}
  tube(tint,points,radius,n=8,sides=8){
    const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
    this.add(new T.TubeGeometry(path,n,radius,sides,false),tint)
  }
  // Stack elliptical sections with radii, offsets and small folds. The normal
  // across an edge is shared all the way around the ring.
  loft(tint,rows,sides,point){
    const v=[],ao=[],indices=[]
    for(let j=0;j<=rows;j++)for(let k=0;k<sides;k++){
      const [x,y,z,l=1]=point(j/rows,k*PI*2/sides)
      v.push(x,y,z);ao.push(l)
      const i=j*sides+k,next=j*sides+(k+1)%sides
      if(j)indices.push(i-sides,next-sides,i,next-sides,next,i)
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(v,3))
    geometry.setAttribute('ao',new T.Float32BufferAttribute(ao,1))
    geometry.setIndex(indices);geometry.computeVertexNormals()
    this.add(geometry,tint)
  }
  mesh(scene,material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colour,3))
    g.setIndex(this.indices)
    const m=new T.Mesh(g,material)
    scene.add(m)
    return m
  }
}
export function textile(){
  const rand=random(5957)
  const fabric=new T.DataTexture(Uint8Array.from({length:256*256},()=>rand()*255),256,256,T.RedFormat)
  fabric.wrapS=fabric.wrapT=T.RepeatWrapping
  fabric.magFilter=T.LinearFilter
  fabric.minFilter=T.LinearMipmapLinearFilter
  fabric.generateMipmaps=true
  fabric.needsUpdate=true
  const m=new T.MeshPhongMaterial({vertexColors:true,specular:0x272626,shininess:21,side:T.DoubleSide})
  m.userData.fabric=fabric
  const frosting=m.userData.frost={value:0}
  m.onBeforeCompile=shader=>{
    shader.uniforms.fabric={value:fabric}
    shader.uniforms.frost=frosting
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localPos=position;')
    shader.fragmentShader='varying vec3 localPos; uniform sampler2D fabric; uniform float frost;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 coords=localPos.xy+localPos.z*vec2(.62,.45);
        float n=texture2D(fabric,coords*2.7).r;
        float s=texture2D(fabric,coords*.58).r;
        float wear=texture2D(fabric,coords*.132).r;
        diffuseColor.rgb*=.54+.43*n+.28*s+.16*wear;
        float dust=smoothstep(.88-.24*frost,1.08-.17*frost,n*.28+s*.72);
        float clusters=smoothstep(.53,.78,wear+.075*s);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.91,.98),dust*clusters*(.62+.37*frost));
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+.17*vec3(n-.5,s-.5,(n+s-1.)*.3));
      `)
  }
  return m
}

function sleeve(scene,side,mat){
  const b=new Pieces()
  // Folds tighten at the wrist. A creased wind shell bulges around the elbow.
  function shell(t,a){
    const fold=sin(a*2.1+t*6.3)+.45*sin(a*4.-t*9)
    const band=t*23+1.85*fold
    const crease=Math.max(0,cos(band))**5
    const run=ease(.04,.17,t)
    const r=.072+.046*Math.sqrt(t)+.009*t+run*(
      .0074*sin(a*3+t*14)+.008*cos(band+1.75)-.022*crease+
      .0036*sin(a*8+t*6)+.0036*cos(a*5-t*55+fold))
    return [r*cos(a)+.007*side*t,-.55*t-.099,r*sin(a),.88-.49*crease*run+.11*sin(band*1.6)]
  }
  b.loft(0xf95c17,82,52,shell)
  // Stretch inner cuff and wrist adjuster.
  b.loft(dark,24,32,(t,a)=>{
    const r=.044+.026*t+.0019*cos(21*a+t*5)
    return [r*cos(a),-.014-.101*t,r*sin(a),.65+.25*t]
  })
  b.cylinder(0xef5712,[0,-.103,0],.077,.083,.048)
  b.cylinder(0x8b310e,[0,-.079,0],.077,.077,.004)
  b.cylinder(dark,[0,-.063,0],.066,.072,.032)
  b.cylinder(rubber,[0,-.119,0],.084,.089,.022)
  b.box(rubber,[-side*.019,-.115,.083],[.071,.034,.009],[0,-side*.18,0])
  b.box(0x48413b,[-side*.036,-.115,.087],[.018,.028,.005],[0,-side*.18,0])
  for(let i=0;i<4;i++)b.box(0x86786b,[side*(-.008+i*.005),-.114,.088],[.0015,.018,.002])
  for(const a of [PI*.42,PI*.82]){
    const path=Array.from({length:38},(_,i)=>{
      const p=shell(.074+i*.016,a)
      return [p[0],p[1],p[2]+.0007]
    })
    b.tube(0xb0390e,path,.00175,49,5)
  }
  const zip=Array.from({length:21},(_,j)=>{
    const p=shell(.215+.011*j,PI*.568)
    return [p[0],p[1],p[2]+.002]
  })
  b.tube(dark,zip,.0041,21,7)
  b.box(rubber,[zip[1][0],zip[1][1]-.011,zip[1][2]+.005],[.009,.033,.006],[.23,0,-.06])
  return b.mesh(scene,mat)
}

export function glove(scene,k,mat){
  const b=new Pieces()
  const tan=k<0?0xbf814b:0x5e3924
  // The palm arches around the grip. The four bent fingers are separate
  // tubes, each with a seam, an outer knuckle patch and a rounded fingertip.
  b.loft(tan,30,32,(t,a)=>{
    const r=.042+.014*sin(t*PI)-.019*ease(.82,.99,t)
    return [r*cos(a)+k*(.023-.017*t),.073-.166*t,r*.75*sin(a)+.024+t*.018,
      .74+.19*cos(4*a+3*t)-.13*cos(t*27)]
  })
  b.pad(k>0?0x272529:palm,[k*.044,.006,.027],[.031,.073,.053],[.24,0,-.13*k])
  for(let i=0;i<4;i++){
    const y=.054-i*.031
    const r=.0172-i*.00052
    const arc=[
      [k*.04,y-.004,.044],[k*.053,y,.006],[k*.043,y,-.031],
      [k*.012,y-.001,-.044],[-k*.026,y-.002,-.035],[-k*.039,y+.001,-.011]
    ]
    b.tube(i===0?palm:tan,arc,r,16,10)
    b.pad(palm,arc[5],[r,r*.91,r])
    b.tube(k>0?rubber:palm,arc.slice(0,3),r*1.06,8,10)
    b.tube(k>0?0x3f3c39:0x865b3d,
      [[k*.054,y-.01,.034],[k*.067,y-.008,.004],[k*.059,y-.008,-.027]],.00165,6,5)
    b.pad(k>0?dark:leather,[k*.059,y+.002,-.005],[.014,.015,.025],[0,k*.1,0])
  }
  // Thumb crosses toward the far side of the wrapped fingers.
  b.tube(tan,[[k*.009,-.036,.053],[-k*.019,-.01,.055],[-k*.042,.028,.035],[-k*.043,.054,.001]],.022,12,12)
  b.pad(palm,[-k*.042,.057,-.004],[.024,.024,.029],[.33,0,k*.44])
  b.tube(0x70462b,[[.0,-.044,.073],[-k*.025,.002,.071],[-k*.054,.031,.047]],.002,9,6)
  // Glove gauntlet and pole loop.
  b.pad(dark,[.006*k,-.064,.051],[.056,.055,.052],[.6,0,.3*k])
  b.tube(dark,[[.0,.084,.019],[k*.047,.079,.063],[k*.066,.035,.064],[k*.057,-.054,.079],[k*.015,-.089,.069]],.008,20)
  b.tube(0x655647,[[k*.047,.081,.068],[k*.071,.034,.068],[k*.063,-.049,.083]],.0012,12)
  b.tube(k===1?0x746354:trim,[[k*.044,.056,.067],[k*.041,.014,.076],[k*.039,-.029,.077]],.0011,9,5)
  b.cylinder(rubber,[0,.006,0],.029,.022,.178)
  b.cylinder(dark,[0,.093,0],.034,.031,.022)
  b.cylinder(0x37383a,[0,.104,0],.028,.033,.009)
  b.cylinder(0x0b0f11,[0,.111,0],.024,.024,.006)
  b.box(0xc87037,[0,.115,0],[.016,.001,.004])
  return b.mesh(scene,mat)
}

export function pole(scene,mat){
  const b=new Pieces()
  b.cylinder(dark,[0,-.549,0],.0082,.0044,1.04)
  b.cylinder(metal,[0,-.068,0],.012,.009,.032)
  b.cylinder(orange,[0,-.157,0],.0086,.0084,.03)
  b.cylinder(0x6a6c6c,[0,-.221,0],.0082,.0081,.09)
  b.cylinder(metal,[0,-1.082,0],.005,.002,.073)
  b.add(new T.TorusGeometry(.045,.004,5,19),dark,[0,-1.04,0],[PI/2,0,0])
  for(let j=0;j<4;j++)b.box(dark,[0,-1.04,0],[.092,.004,.004],[0,j*PI/4,0])
  return b.mesh(scene,mat)
}

// The bent knees come up into view when the skis are tucked in flight.
function knee(scene,k,mat){
  const b=new Pieces()
  function shell(t,a){
    const r=.121*Math.sin(PI*t)**.53*(1+.052*sin(a*3+t*26)+.022*cos(a*4+t*41))
    return [r*cos(a),.185-.39*t,r*sin(a)*1.18,.78+.15*sin(a*3+t*26)]
  }
  b.loft(0x263341,43,26,shell)
  const seam=Array.from({length:16},(_,i)=>shell(.021+i*.033,PI*(.5+k*.126)).slice(0,3))
  b.tube(0x111923,seam,.003,19,5)
  return b.mesh(scene,mat)
}
function ski(scene,side,mat){
  const b=new Batch(),rand=random(side+102)
  function point(t,w,offset=0){
    const bend=clamp((t-.72)/.28)
    const radius=.064*(.814+.29*t)*Math.sqrt(Math.max(0,1-clamp((t-.92)/.08)**2))
    return [w*radius,.02*t+.111*bend**2+.006*(1-w*w)+offset,-1.19*t]
  }
  function strip(a,c,tint,y=0,start=0,end=1){
    const colour=new T.Color(tint).toArray()
    for(let i=0;i<=60;i++){
      const t=start+(end-start)*i/60
      const idx=b.vertex(...point(t,a,y),0,0,...colour)
      b.vertex(...point(t,c,y),0,0,...colour)
      if(i)b.quad(idx-2,idx-1,idx+1,idx)
    }

  }
  strip(-1,1,metal)
  strip(-.944,.944,0x13252c,.001)
  strip(-.94,-.71,0x324147,.002)
  strip(.74,.85,0x38474f,.002)
  strip(-.68,-.65,trim,.003,.32,.96)
  strip(.63,.68,whiteIce,.003,.59,.921)
  strip(-.46,.46,0xd7441c,.005,.783,.847)
  strip(-.21,.18,0x19252b,.006,.794,.853)
  strip(-.49,.49,metal,.004,.63,.638)
  for(let i=0;i<3;i++)strip(-.5,.5,0x69828e,.005,.548+i*.02,.553+i*.02)
  const g=b.geometry(true)
  // The edges follow the camber even in the reflective stripe highlights.
  const mesh=new T.Mesh(g,mat)
  scene.add(mesh)
  const deposits=new Pieces()
  for(let i=0;i<123;i++){
    const w=(rand()<.5?-1:1)*(1-rand()**2)*.97
    const xyz=point(.48+rand()*.5,w,.006+rand()*.002)
    const r=.0007+rand()**3*.0081
    deposits.add(new T.IcosahedronGeometry(1,0),powder,xyz,[.4,rand(),.08],[r,.0025,r*1.45])
  }
  deposits.mesh(mesh,mat)
  return {mesh,side,knee:knee(scene,side,mat)}
}


export function skier(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.025,10)
  const fill=new T.HemisphereLight(0xcfe4ff,0xb2bdde,1.68)
  const sun=new T.DirectionalLight(0xffecd5,2.5)
  scene.add(fill,sun)
  const mat=textile()
  const arms=[-1,1].map(k=>({k,hand:glove(scene,k,mat),coat:sleeve(scene,k,mat),stick:pole(scene,mat)}))
  const skis=[-1,1].map(side=>ski(scene,side,mat))
  const wrist=vec(),axis=vec(),delta=vec(),elbow=vec()
  let exposure=1
  function draw(renderer,p,time,aspect,tuck,brake,light,motion,course,dt=.016){
    const edge=p.edge, speed=p.speed*.041
    const leftRight=sin(p.s*.131+p.time*1.36+.74)
    const aspectScale=clamp(aspect/1.62,.42,1.14)
    const intro=course.alpine?1-ease(18,37,p.s):0
    const air=ease(0,1.2,p.air), crouch=clamp(p.landing*1.8)
    mat.userData.frost.value=clamp(p.impact*1.52*Math.exp(-(p.time-p.touchdown)*.54)+(course.storm?.23:0))
    if(!p.speed)exposure=light
    exposure+=(1-Math.exp(-dt*18))*(light-exposure)
    sun.position.set(.93+edge*.17,.89,-.45+edge*.91)
    if(course.night){
      sun.color.setHex(0x8bbdff);fill.color.setHex(0x82b3e4);fill.groundColor.setHex(0x6ca2cb)
      sun.intensity=.14+exposure*1.25
      fill.intensity=1.1+.33*exposure
    }else if(course.storm){
      sun.color.setHex(0xe4eefb);fill.color.setHex(0xc4d9f0);fill.groundColor.setHex(0xcbd8eb)
      sun.intensity=.83+.21*exposure
      fill.intensity=2.09
    }else{
      sun.color.setHex(course.resort?0xffc490:0xffefdb)
      fill.color.setHex(course.resort?0xabb4e5:0xd3e5ff)
      fill.groundColor.setHex(course.resort?0xf2ad89:0xa5bce4)
      sun.intensity=.14+exposure*(course.resort?2.3:2.77)
      fill.intensity=1.29+.49*exposure
    }
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    for(const {k,hand,coat,stick} of arms){
      const swing=motion*(k*leftRight*(.017+.047*speed+.023*intro)-edge*k*.166)
      const push=motion*.044*sin(p.time*3.4+.78*k)*intro
      const settle=motion*(.212*ease(10,16,p.s)*(1-ease(19,23,p.s)))*intro
      const drift=sin(p.time*2.27-.93+k*1.7)
      const x=k*(.354-.072*intro+.138*speed+.122*abs(edge)+.197*air)*aspectScale+edge*.091+.026*leftRight
      const y=-.252+swing-.099*tuck-.16*speed+.061*brake+(.122+.064*k)*air-.224*crouch+push-settle
      const z=-.814+.04*speed+.121*tuck+swing*.41+.055*air+.054*intro*drift
      hand.position.set(x,y,z)
      // Pull each pole back in turn. Grip and shaft share the same axis.
      const reach=sin(p.time*3.13-.74*k+.33)*intro
      axis.set(k*(-.14+.121*intro+.083*drift)-.33*edge+.111*leftRight,
        .917-swing*.63, .34-.23*brake+.157*intro+reach*.366+.145*drift-.43*air).normalize()
      stick.position.copy(hand.position)
      stick.quaternion.setFromUnitVectors(down,delta.copy(axis).negate())
      hand.quaternion.copy(stick.quaternion)
      hand.rotateY(-k*(.73+edge*.34+drift*.165))
      hand.scale.setScalar(.874)
      // Anchor each sleeve to the wrist and point it toward its own elbow.
      wrist.set(k*.012,-.054,.058).applyQuaternion(hand.quaternion).add(hand.position)
      elbow.set(k*(.483+.121*speed+.196*air)*aspectScale+edge*.074,-.695-.05*tuck,-.304+.04*speed)
      delta.subVectors(elbow,wrist)
      coat.position.copy(wrist)
      coat.quaternion.setFromUnitVectors(down,delta.normalize())
      coat.scale.setScalar(.94)
    }
    for(const {mesh:m,side:k,knee} of skis){
      knee.visible=air>.025
      if(knee.visible){
        knee.position.set(k*(.126+.031*air)*Math.min(1,aspectScale+.28)-.127*edge,-1.024+.379*air+.04*k*edge,-.742)
        knee.rotation.set(-.31,k*.126,-k*.17)
      }
      const pressure=abs(edge)*.079
      const flutter=(.011*leftRight*k+.008*speed*sin(p.s*1.9+k))*motion
      m.position.set(k*(.081+.093*brake+.04*air)*Math.min(1,aspectScale+.28)-.127*edge,
        -1.086+.041*tuck+.122*air+.034*edge*k+flutter-.237*crouch-pressure+.041*intro,
        -.482+.042*k*edge+.042*speed+.013*leftRight*k)
      m.rotation.set(.068+air*.159-.042*brake-.051*speed,-edge*.284+k*(.053*brake-.008),edge*.457)
    }
    renderer.clearDepth()
    renderer.render(scene,camera)
  }
  return draw
}
