import * as T from 'three'
import {mesh,Batch,distanceFade} from './scenery.js'
import {lowerBound} from './course.js'

function canopyModel(layers){
  const position=[],uv=[],index=[]
  for(let j=0;j<layers;j++){
    const angle=j*Math.PI/layers
    const m=layers===1?1:2
    const n=layers===1?1:2
    const base=position.length/3
    for(let i=0;i<=n;i++){
      for(let k=0;k<=m;k++){
        const u=k/m-.5,v=i/n
        const fold=layers>1?(.25-Math.abs(u))*.16:0
        position.push(Math.cos(angle)*u+Math.sin(angle)*fold,v,Math.sin(angle)*u-Math.cos(angle)*fold)
        uv.push(k/m,v)
        const q=base+i*(m+1)+k
        if(k&&i)index.push(q-m-2,q-m-1,q,q-m-2,q,q-1)
      }
    }
  }
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}

function treesGeometry(trees,start,end,layers,band){
  const g=canopyModel(layers)
  const root=[],params=[]
  for(let i=start;i<end;i++){
    const tree=trees[i]
    if(band==='outer'&&Math.abs(tree.x)<=125||band==='inner'&&Math.abs(tree.x)>125)continue
    root.push(tree.x,tree.y,-tree.s,tree.h)
    params.push(tree.w*[1.8,1.02,1.54,1.86,1.32,1.95,1.63,1.45,1.65][tree.type],tree.type,tree.rot,layers===1?-1-tree.shade:tree.shade)
  }
  g.setAttribute('root',new T.InstancedBufferAttribute(Float32Array.from(root),4))
  g.setAttribute('params',new T.InstancedBufferAttribute(Float32Array.from(params),4))
  g.instanceCount=root.length/4
  return g
}

export function wood(scene,course,env,uniforms,lightCode) {
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 root,params;
      varying vec2 vUv;
      varying float dist,tint,id,lakeside;
      varying vec3 treePos;
      uniform float clock,finishLine,externalView;
      void main(){
        id=params.y;
        float col=mod(id,3.);
        float angle=(params.z-.5)*1.22;
        mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec2 offset=rot*position.xz*params.x;
        lakeside=smoothstep(finishLine-65.,finishLine+38.,-root.z);
        if(params.w<0. && (lakeside>0.||externalView>.5)){
          vec2 toEye=normalize(cameraPosition.xz-root.xz);
          vec2 across=vec2(toEye.y,-toEye.x);
          offset=mix(offset,across*(position.x*params.x*(1.+.17*lakeside)),max(lakeside,externalView));
        }
        vec3 pos=root.xyz+vec3(offset.x,position.y*root.w,offset.y);
        pos.x+=position.y*(params.z-.5)*1.24;
        pos.x+=.056*pow(uv.y,3.)*sin(clock*1.32+root.x+root.y);
        float u=uv.x*.98+.01;
        // Anchor the photographic stem precisely over its physical trunk.
        float pivot=id==0. ? -.037 : (id==1. ? -.035 : (id==2. ? .002 : 0.));
        if(id>5.5)pivot=id<6.5?-.013:(id<7.5?-.045:-.17);
        vUv=vec2((col+clamp(u+pivot,.011,.989))/3.,uv.y*.996+.002);
        tint=(.83+(params.w<0.?-1.-params.w:params.w)*.27)*(.52+.61*uv.y);
        treePos=pos;
        vec4 mv=viewMatrix*vec4(pos,1.);
        dist=length(mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:lightCode+distanceFade+`
      varying vec2 vUv;
      varying float dist,tint,id,lakeside;
      varying vec3 treePos;
      uniform sampler2D spruce,pines;
      #ifdef STORM
        uniform sampler2D birch;
      #endif
      void main(){
        vec4 t=id>2.5?texture2D(pines,vUv):texture2D(spruce,vUv);
        #ifdef STORM
          if(id>5.5)t=texture2D(birch,vUv);
        #endif
        if(treePos.y<waterLevel||t.a<.47-.112*lakeside*smoothstep(90.,280.,dist) || abs(fract(vUv.x*3.)-.5)>.487)discard;
        vec3 c=(t.rgb-.37)*1.06*tint+.364*tint;
        #ifdef NIGHT
          float l=dot(c,vec3(.26,.58,.16));
          c=l*vec3(.408,.642,.844)+vec3(.007,.017,.035);
        #elif defined(STORM)
          c=vec3(dot(c,vec3(.28,.64,.08)))*vec3(.975,1.004,1.09);
          if(id>5.5)c=(c-.32)*1.43+.27;
        #elif defined(SUNSET)
          c*=vec3(1.17,.856,.744);
          c+=vec3(.074,.047,.109)*(1.-tint*.68);
        #else
          if(id>2.5)c=mix(c,vec3(dot(c,vec3(.25,.6,.15))),.56);
          c*=vec3(.966,.978,1.01);
        #endif
        c*=1.-lakeside*(.23+.12*(1.-tint));
        vec3 haze=fog(c,dist);
        #ifndef STORM
          haze=mix(haze,c,.48*lakeside);
        #endif
        gl_FragColor=vec4(valley(haze,treePos),1.);
      }`
  })
  const trunkMaterial=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      varying vec2 vUv;
      varying vec3 n;
      varying float dist;
      void main(){
        dist=distance(position,cameraPosition);
        vUv=uv;n=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightCode+`
      uniform sampler2D granite;
      varying vec2 vUv;
      varying vec3 n;
      varying float dist;
      void main(){
        float tex=texture2D(granite,vUv).r;
        float hit=max(0.,dot(sun,normalize(n)));
        vec3 bark=(.15+.62*tex)*vec3(.41,.32,.25);
        gl_FragColor=vec4(fog(bark*(ambient+sunlight*hit),dist),1.);
      }`
  })
  const chunks=[]
  const {trees}=env
  const step=48
  for(let s=-step;s<course.finish+430;s+=step){
    const start=lowerBound(trees,s),end=lowerBound(trees,s+step)
    const lakeBand=s>=course.finish-192
    const create=(layers,band)=>{
      const m=mesh(scene,treesGeometry(trees,start,end,layers,band),mat)
      m.frustumCulled=false
      return m
    }
    chunks.push({s,start,end,far:create(1,lakeBand?'inner':'all'),outer:lakeBand?create(1,'outer'):null,near:null,bark:null,create})
  }
  function trunks(start,end){
    const b=new Batch()
    for(let i=start;i<end;i++){
      const t=trees[i]
      if(Math.abs(t.x)>102||t.type>=6)continue
      const base=b.pos.length/3
      for(let j=0;j<2;j++)for(let k=0;k<8;k++){
        const r=(.019-j*.013)*t.h,angle=k*Math.PI*2/7
        const idx=b.vertex(t.x+r*Math.cos(angle)+(t.rot-.5)*j*.66,t.y+t.h*.54*j,
          -t.s+r*Math.sin(angle),k/4,j*1.6)
        if(k&&j)b.quad(idx-9,idx-1,idx,idx-8)
      }
    }
    return mesh(scene,b.geometry(true),trunkMaterial)
  }
  return (s,low)=>{
    for(const chunk of chunks){
      const d=chunk.s-s
      const close=d>=-82 && d<(low?42:87)
      const active=d>=(s>=course.finish?-355:-82) && d<uniforms.horizon.value.y+8
      chunk.far.visible=active&&!close
      if(chunk.outer)chunk.outer.visible=active
      if(close&&!chunk.near){
        chunk.near=chunk.create(3,'inner')
        chunk.bark=trunks(chunk.start,chunk.end)
      }else if(!close&&chunk.near){
        for(const obj of [chunk.near,chunk.bark]){scene.remove(obj);obj.geometry.dispose()}
        chunk.near=chunk.bark=null
      }
    }
  }
}

// Layered rock outcrops with coarse fractured faces and softer snow caps.
// The overhangs are independent of the traversable height field.
function crag(b,o){
  const {x,s,y,h,w,depth,tilt,seed}=o
  const count=o.s<160?16:10
  const layers=[[-1.8,.92],[-.19,1],[.18,1.03],[.29,.87],[.53,.94],[.8,.83],[.9,.76],[.986,.59],[1.05,.31],[1.07,.0]]
  const pow=v=>Math.sign(v)*Math.abs(v)**.64
  for(let j=0;j<layers.length;j++){
    const [v,scale]=layers[j]
    for(let i=0;i<=count;i++){
      const k=i%count
      const t=k/count*2*Math.PI+seed
      const fract=Math.sin(7.8*k+seed)
      const r=scale*(1+.145*fract+.072*Math.sin(k*11.6+j*2.3+seed))
      const dx=r*w*pow(Math.cos(t)),dz=depth*r*pow(Math.sin(t))
      const uneven=r*h*(.195*Math.sin(t+seed)+.11*fract+.085*Math.sin(t*3.6+j*.51))
      const id=b.vertex(x+dx+tilt*v*h,y+h*v+uneven+.09*dz,-s+dz,dx,dz,v,fract,seed)
      if(i&&j)b.quad(id-count-2,id-1,id,id-count-1)
    }
  }
}
export function granite(scene,env,uniforms,lightCode){
  const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 color;
      varying vec3 pos, n, layer;
      void main(){
        pos=position;n=normal;layer=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:lightCode+distanceFade+`
      varying vec3 pos,n,layer;
      uniform sampler2D granite;
      void main(){
        if(pos.y<waterLevel)discard;
        vec3 smoothN=normalize(n);
        vec3 faceN=normalize(cross(dFdx(pos),dFdy(pos)));
        if(faceN.y*smoothN.y<0. && dot(faceN,smoothN)<0.)faceN=-faceN;
        vec3 normal=normalize(mix(smoothN,faceN,.63));
        vec3 wt=pow(abs(smoothN),vec3(4.));
        wt/=max(.001,wt.x+wt.y+wt.z);
        vec3 p=pos*.23;
        p.y+=.18*p.x;
        vec3 tex=texture2D(granite,p.zy).rgb*wt.x+texture2D(granite,p.xz).rgb*wt.y+
                 texture2D(granite,p.xy).rgb*wt.z;
        float cover=smoothstep(.62,.86,normal.y+tex.g*.44+.10*layer.y);
        cover=max(cover,smoothstep(.94,1.035,layer.x+.08*tex.r));
        float sunlit=dot(normal,sun);
        vec3 rock=(.071+tex*.77)*(.76*ambient+sunlight*max(.0,sunlit));
        float level=smoothstep(-.12,.48,dot(smoothN,sun));
        vec3 snow=snowColour(level*.91)*(.9+tex.b*.19);
        float ao=smoothstep(-.22,.78,layer.x)*.36+.64;
        gl_FragColor=vec4(valley(fog(mix(rock,snow,cover)*ao,distance(pos,cameraPosition)),pos),1.);
      }`
  })
  const pieces=[]
  for(let i=0;i<env.rocks.length;){
    const s=env.rocks[i].s,b=new Batch()
    while(i<env.rocks.length&&env.rocks[i].s<s+64)crag(b,env.rocks[i++])
    pieces.push({s,m:mesh(scene,b.geometry(true),material)})
  }
  return (s,back)=>{
    const front=s+uniforms.horizon.value.y+24
    for(const o of pieces)o.m.visible=o.s>s-(back?280:98)&&o.s<front
  }
}
