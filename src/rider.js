// The finish camera can see the rider from every angle. Work in metres,
// with the skier facing local -Z. Individual meshes pivot at real joints.
import * as T from 'three'
import {Pieces,glove,pole,textile} from './skier.js'
import {Batch,mesh} from './scenery.js'
import {clamp,ease} from './course.js'
const {cos,sin,PI,abs,sqrt}=Math
const vec=(...v)=>new T.Vector3(...v)
const down=vec(0,-1,0)
const black=0x101720,navy=0x223140,graphite=0x303944,strap=0x171b1f
const orange=0xfd5619,burnt=0xc6360b,ice=0xe7f4fb,aluminium=0xacb6bb
const mix=(a,b,t)=>a+(b-a)*t
const point=([x,y,z])=>[x,y,z]
const sample=(n,f)=>Array.from({length:n},(_,i)=>point(f(i/(n-1))))
function group(parent){
  const g=new T.Group()
  parent.add(g)
  return g
}

function jacket(parent,mat){
  const b=new Pieces()
  function shell(t,a){
    const y=.585-.654*t
    const neck=.52+.48*ease(0,.17,t)
    const shoulder=.045*Math.exp(-((t-.21)**2)/.033)
    const fold=sin(t*28+sin(3*a+.4)*2.1)+.51*sin(t*47-2*a+3*sin(a*4+t*8))
    const wrinkle=(.003+.004*t)*fold+.003*sin(a*9+t*23)
    const rx=(.193+shoulder+.011*cos(t*PI*2)+wrinkle)*neck
    const rz=(.14+.022*cos(9*t-1.65)+.011*t+wrinkle)*neck
    const seam=.016*cos(a*2.0)
    return [rx*cos(a),y+seam*t+.006*sin(3*a+t*13),rz*sin(a),.94+.105*fold-.21*ease(.92,1,t)]
  }
  b.loft(orange,64,48,shell)
  b.loft(burnt,5,48,(t,a)=>{
    const [x,y,z]=shell(.982+t*.026,a)
    return [1.006*x,y,z*1.006]
  })
  // A storm collar, folded hood, central waterproof zip and angled pockets.
  b.pad(0xe64411,[0,.503,.109],[.223,.125,.123],[-.33,0,0])
  b.pad(burnt,[0,.555,.087],[.191,.081,.132])
  b.loft(orange,12,40,(t,a)=>{
    const r=.137-.019*t+.003*sin(t*15+a*4)
    return [r*cos(a),.645-.133*t+.019*sin(a),r*sin(a),.81+.14*sin(t*19+a*4)]
  })
  for(const k of [-1,1]){
    const front=PI*1.5
    const zip=sample(45,t=>{
      const [x,y,z]=shell(t,front+k*.032)
      return [x,y,z-.004]
    })
    b.tube(black,zip,.005,48,6)
    const pocket=sample(16,t=>{
      const [x,y,z]=shell(.565+.267*t,front+k*(.86-.38*t))
      return [x*1.03,y,z*1.034]
    })
    b.tube(0x942f13,pocket,.0062,18,6)
    b.tube(black,pocket,.0033,18,5)
    b.box(black,pocket[1],[.011,.041,.009],[0,0,-k*.23])
    // Curved pack webbing hugs the shoulders.
    const path=[[.096*k,.07,.132],[.176*k,.239,.128],[.165*k,.489,.114],
      [.143*k,.552,.027],[.144*k,.5,-.085],[.131*k,.421,-.141],
      [.157*k,.283,-.119],[.183*k,.182,-.064],[.19*k,.128,.046]]
    for(let i=-1;i<=1;i++)
      b.tube(i?strap:graphite,path.map(([x,y,z])=>[x+i*.011,y,z]),.012,34)
    b.box(graphite,[.14*k,.354,-.145],[.046,.05,.016],[.16,-k*.39,.09*k])
    b.box(black,[.14*k,.351,-.153],[.038,.02,.01],[0,-k*.39,0])
    b.tube(black,[[.167*k,.26,.228],[.147*k,.387,.243],[.11*k,.465,.221]],.007,10)
  }
  b.tube(black,[[0,.546,-.127],[0,.62,-.14],[0,.626,-.143]],.007)
  b.box(0xf8b665,[.004,.585,-.145],[.011,.042,.009])
  b.tube(0x972b09,[[.07,.446,-.158],[.068,.38,-.162],[.061,.305,-.155]],.005)
  // A small reflective mountain motif.
  for(const [x,r] of [[-.093,-.64],[-.079,-.64],[-.062,.64]])
    b.box(ice,[x,.382,-.162],[.007,.036,.01],[0,.22,r])
  b.pad(navy,[0,.277,.183],[.173,.253,.104])
  b.pad(graphite,[0,.246,.246],[.147,.203,.058])
  b.tube(black,[[-.132,.137,.256],[-.138,.327,.264],[0,.433,.273],[.138,.327,.264],[.132,.137,.256]],.008,28)
  b.box(orange,[0,.355,.297],[.059,.014,.012])
  return b.mesh(parent,mat)
}

function head(parent,mat,uniforms){
  const g=group(parent),b=new Pieces()
  b.pad(black,[0,.048,-.021],[.116,.145,.118])
  // Neck gaiter conceals the face below the mirror lens.
  b.loft(0x202934,18,32,(t,a)=>{
    const r=.101+.008*cos(5*t)+.004*sin(22*t+2*a)
    return [r*cos(a),.096-.169*t,r*sin(a)-.039+.014*t,.83+.177*sin(23*t+2*a)]
  })
  b.pad(0x222a34,[0,.139,.005],[.141,.139,.16],[-.12,0,0])
  b.pad(black,[0,.155,-.096],[.148,.026,.095],[-.04,0,0])
  b.pad(0x37424c,[0,.164,-.106],[.146,.018,.084])
  const strapAt=(t,a)=>[.145*cos(a),.151-.043*t+.019*sin(a),.165*sin(a)]
  b.loft(0x10151a,4,48,strapAt)
  b.loft(0xef4e18,3,48,(t,a)=>{
    const [x,y,z]=strapAt(.598+t*.157,a)
    return [x*1.012,y,z*1.012]
  })
  for(const k of [-1,1]){
    b.pad(0x181f29,[.116*k,.053,.016],[.033,.067,.052],[.23,0,0])
    b.tube(black,[[.116*k,.034,.008],[.101*k,-.009,-.048],[.058*k,-.041,-.096]],.01)
    b.box(aluminium,[.145*k,.13,.001],[.006,.019,.04])
    for(let i=0;i<3;i++){
      const a=.023+.017*i
      b.pad(black,[k*a,.273-1.64*a*a,.003],[.004,.004,.048],[0,0,-k*.22])
    }
  }
  // A double-curved visor with a nose notch and a moulded rubber rim.
  const lens=new Batch()
  function glass(u,v){
    const a=(u-.5)*2.57
    const nose=.033*Math.exp(-a*a*28)*(1-v)
    const edge=.018*ease(.94,1.32,abs(a))
    return [.147*sin(a),.046+.101*v+nose+edge*(1-v*2)-.009*a*a,
      -.032-(.153-.032*(v-.5)**2)*cos(a)]
  }
  const nx=38,ny=11
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const ix=lens.vertex(...glass(i/nx,j/ny),i/nx,j/ny)
    if(i&&j)lens.quad(ix-nx-2,ix-1,ix,ix-nx-1)
  }
  for(const edge of [0,1]){
    b.tube(black,sample(37,u=>glass(u,edge)),.009,36)
    b.tube(black,sample(11,v=>glass(edge,v)),.009,10)
  }
  b.mesh(g,mat)
  mesh(g,lens.geometry(true),new T.ShaderMaterial({
    uniforms:{sky:uniforms.sky},side:T.DoubleSide,
    vertexShader:`
      varying vec3 n,p;
      void main(){
        n=mat3(modelMatrix)*normal;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D sky;
      varying vec3 n,p;
      void main(){
        vec3 v=normalize(p-cameraPosition);
        vec3 r=reflect(v,normalize(n));
        vec3 vista=texture2D(sky,vec2(.46+r.x*.45,.448+1.15*r.y)).rgb;
        float fresnel=pow(1.-abs(dot(normalize(n),v)),2.);
        vec3 iridescence=mix(vec3(.022,.61,.79),vec3(.28,.104,.512),smoothstep(.03,.44,r.y));
        vec3 c=mix(vec3(.024,.098,.166),iridescence,smoothstep(-.26,.18,r.y));
        gl_FragColor=vec4(c*(.62+.56*vista)+vista*.32+.37*fresnel,1.);
      }`
  }))
  return g
}

function bootAndSki(parent,k,mat){
  const b=new Pieces()
  function board(t,w,offset=0){
    const tip=clamp((t-.815)/.185),tail=clamp((.116-t)/.116)
    const round=sqrt(Math.max(0,1-clamp((t-.962)/.038)**2))
    const width=(.046+.015*(2*t-1)**2)*round
    return [width*w,.021+.121*tip**2+.037*tail**2+offset,.81-1.84*t]
  }
  function stripe(tint,x1,x2,h1,h2,from=0,to=1){
    const geom=new Batch()
    for(let i=0;i<=44;i++){
      const t=mix(from,to,i/44)
      const q=geom.vertex(...board(t,x1,h1))
      geom.vertex(...board(t,x2,h2))
      if(i)geom.quad(q-2,q-1,q+1,q)
    }
    b.add(geom.geometry(true),tint)
  }
  stripe(0x10222c,-1,1,0,0)
  stripe(black,1,-1,-.016,-.016)
  for(const a of [-1,1]){
    stripe(aluminium,a,a,-.016,0)
    stripe(0x62737e,a*.771,a*.884,.001,.001,.02,.956)
  }
  stripe(orange,-.53,.53,.002,.002,.79,.866)
  stripe(black,-.25,.24,.003,.003,.803,.871)
  stripe(orange,-1,1,.002,.002,.03,.065)
  // Binding toe and heel pieces, moulded shells and ratchet buckles.
  b.box(black,[0,.046,0],[.09,.043,.476])
  b.box(0x333943,[0,.084,.028],[.123,.074,.328],[.061,0,0])
  b.box(graphite,[0,.089,.204],[.105,.119,.073],[-.29,0,0])
  b.box(orange,[0,.112,.228],[.098,.021,.047])
  b.box(black,[0,.079,-.18],[.118,.064,.07])
  b.pad(0x243442,[0,.128,-.056],[.075,.072,.143],[-.26,0,0])
  b.pad(black,[0,.175,.033],[.08,.135,.096],[-.206,0,0])
  b.cylinder(0x3b4652,[0,.226,.016],.089,.078,.11)
  for(let i=0;i<3;i++){
    b.box(i===2?orange:aluminium,[0,.139+.048*i,-.13+.028*i],[.106,.015,.029],[-.27,0,0])
    b.box(black,[k*.057,.138+.048*i,-.114+.026*i],[.019,.031,.026])
  }
  b.pad(0xf0692a,[k*.076,.163,.012],[.006,.024,.024])
  return b.mesh(parent,mat)
}

// A slightly compressed bellows profile makes the fabric gather just
// above the boot, below the glove and on either side of the elbow.
function segment(parent,mat,kind,k){
  const b=new Pieces()
  const leg=kind<2
  const top=[.119,.101,.092,.082][kind],end=[.1,.091,.076,.058][kind]
  const tint=leg?navy:orange
  function surface(t,a){
    const crease=cos(t*26+1.47*sin(a*2+t*3)+k*.81)+.48*cos(t*43-a*4)
    const radius=mix(top,end,t)*(.986+.04*sin(t*PI)+.052*crease+.033*sin(4*a+t*16))
    return [radius*cos(a),-t,radius*sin(a)*(leg?1.13:1),.92+.123*crease]
  }
  b.loft(tint,32,26,surface)
  b.pad(tint,[0,.006,0],[top,.154,top*1.06])
  b.pad(tint,[0,-.989,0],[end,.121,end*1.05])
  function band(color,a,z){
    b.loft(color,6,26,(t,angle)=>{
      const [x,y,z1]=surface(mix(a,z,t),angle)
      return [x*1.047,y,z1*1.047]
    })
  }
  b.tube(leg?0x151d29:burnt,sample(27,t=>surface(t,k===1?0:PI)),.0019,26,5)
  if(kind===0){
    b.tube(black,sample(10,t=>surface(.25+.37*t,k===1?-.33:PI+.33)),.006,12)
    b.box(orange,[k*.109,-.257,-.046],[.019,.071,.012])
  }
  if(kind===1){
    band(0x121c27,.73,.895)
    b.pad(0x1c2734,[0,-.13,-.063],[.088,.231,.056])
  }
  if(kind===2){
    band(0xcf4011,.25,.285)
    b.box(graphite,[k*.088,-.4,-.004],[.015,.143,.049])
    b.box(ice,[k*.098,-.391,-.005],[.005,.044,.032])
  }
  if(kind===3){
    band(black,.744,.849)
    band(strap,.927,1)
  }
  return b.mesh(parent,mat)
}

function align(part,from,to){
  const v=to.clone().sub(from)
  part.position.copy(from)
  part.scale.y=v.length()
  part.quaternion.setFromUnitVectors(down,v.normalize())
}

// Two fixed-length bones with a bend direction. This keeps the feet on the
// edged boards while the hip and shoulders move independently of the skis.
function joint(a,b,bend,upper,lower){
  const axis=b.clone().sub(a)
  const d=axis.length()
  axis.normalize()
  const along=(upper*upper-lower*lower+d*d)/(2*d)
  bend.addScaledVector(axis,-bend.dot(axis)).normalize()
  return a.clone().addScaledVector(axis,along).addScaledVector(bend,sqrt(Math.max(0,upper*upper-along*along)))
}

export function rider(parent,course,uniforms){
  const root=group(parent),body=group(root),mat=textile()
  mat.userData.frost.value=.61
  const hips=new Pieces()
  hips.pad(navy,[0,0,0],[.199,.145,.155])
  hips.mesh(body,mat)
  jacket(body,mat)
  const helmet=head(body,mat,uniforms)
  const limbs=[-1,1].map(k=>({
    k,board:bootAndSki(root,k,mat),hand:glove(root,k,mat),stick:pole(root,mat),
    parts:[0,1,2,3].map(i=>segment(root,mat,i,k))
  }))
  const sky=new T.HemisphereLight(0xe5f1ff,0xc6e0ff,1.49)
  const key=new T.DirectionalLight(0xffe7c6,2.56)
  const rim=new T.DirectionalLight(0xbed8ff,1.23)
  key.position.copy(uniforms.sun.value)
  rim.position.set(-.36,.61,.67)
  if(course.resort){
    key.color.setHex(0xffc189);rim.color.setHex(0xffb893)
    sky.groundColor.setHex(0xffccaa)
  }else if(course.storm){
    key.intensity=1.44;sky.intensity=1.74
  }else if(course.night){
    sky.color.setHex(0x6fa6d4);sky.groundColor.setHex(0x678fbd)
    sky.intensity=1.12;key.color.setHex(0xb2daff);key.intensity=1.45
    rim.color.setHex(0x47eccf);rim.intensity=1.48
  }
  parent.add(key,rim,sky)
  root.visible=false
  function pose(frame){
    const {x,y,s,heading,skid,turn,flex,look,air,t,side:dir}=frame
    root.visible=true
    root.position.set(x,y,-s)
    root.rotation.y=-heading
    const breathe=.004*sin(t*3.4)
    const crouch=clamp(.145+.38*(1-turn)+.604*flex+.17*air)
    const z=.018+.194*crouch
    const hipY=1.009-.301*crouch+breathe
    const side=dir*.205*skid
    const twist=dir*(.68*turn+.192*skid)
    body.position.set(side,hipY,z)
    body.rotation.set(-.142-.45*crouch+.064*look,twist,dir*(-.074*skid+.017*look),'YXZ')
    body.updateMatrix()
    helmet.position.set(0,.61,-.037)
    helmet.rotation.set(.148+.331*crouch+.06*skid-.164*look,dir*(.09*turn+.161*look),dir*.083*skid)
    for(const {k,board,hand,stick,parts} of limbs){
      const stagger=dir*k*(.048+.051*turn-.148*look)
      const foot=vec(k*(.149+.061*flex),0,stagger)
      const wx=x+foot.x*cos(heading)-foot.z*sin(heading)
      const ws=s-foot.x*sin(heading)-foot.z*cos(heading)
      foot.y=course.height(wx,ws)-course.height(x,s)-.003+.022*skid
      board.position.copy(foot)
      board.rotation.set(-.044*cos(heading)+air*.084,0,-dir*.42*skid)
      const hip=body.position.clone().add(vec(k*.098,0,0))
      const ankle=foot.clone().add(vec(dir*.047*skid,.167,.012))
      const knee=joint(hip,ankle,vec(.09*k+dir*.21*skid,0,-1),.456,.433)
      align(parts[0],hip,knee)
      align(parts[1],knee,ankle.clone().add(vec(0,.045,0)))
      const shoulder=vec(k*.217,.466,.001).applyMatrix4(body.matrix)
      const swing=sin(4.3*t+dir*k*.73)*.041*(1-turn)
      const palm=vec(k*(.343+.162*skid+.04*flex),-.009+.187*crouch+dir*k*.119*skid+swing,
        -.293-.17*crouch+dir*k*.112*skid-.082*look).applyMatrix4(body.matrix)
      // As the skier stands, plant the baskets on either side for balance.
      const upright=ease(.36,.99,look)
      palm.y=mix(palm.y,.998+.012*dir*k+breathe,upright)
      const elbow=joint(shoulder,palm,vec(k*.53,-.42,1),.321,.34)
      align(parts[2],shoulder,elbow)
      align(parts[3],elbow,palm)
      const direction=vec(.36*k+dir*.26*skid,-1,.93-.64*upright-.13*dir*k*skid)
      direction.normalize()
      const plant=clamp((palm.y+.021)/1.119,.55,.984)
      const horizontal=sqrt(1-plant*plant)/Math.hypot(direction.x,direction.z)
      direction.lerp(vec(horizontal*direction.x,-plant,horizontal*direction.z),upright).normalize()
      stick.position.copy(palm)
      stick.quaternion.setFromUnitVectors(down,direction)
      hand.position.copy(palm)
      hand.quaternion.copy(stick.quaternion)
      hand.rotateY(-k*.49)
    }
  }
  return {root,pose,dispose(){mat.userData.fabric?.dispose()}}
}
