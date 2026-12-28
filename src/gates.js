import * as T from 'three'
import {mesh,Batch,uniform} from './scenery.js'

// All fabric is tessellated in world space. Its leading edge stays attached
// to the upright while the free edge ripples in the wind.
function flags(course,gate) {
  const b=new Batch()
  const {x,s,width,id,finish}=gate
  const red=id%2===0?1:0
  let roof=-Infinity
  for(const side of [-1,1]){
    const edge=x+side*width/2
    const y=course.height(edge,s)
    roof=Math.max(roof,y)
    const w=finish?2.1:1.55
    const h=finish?4.73:2.72
    for(let row=0;row<2;row++){
      for(let i=0;i<=14;i++){
        const t=i/14
        const r=b.vertex(edge+side*w*t,y+h-.17+(row-1)*(finish?1.34:1.04),
          -s,t,row,red,side,0)
        if(row&&i)b.quad(r-16,r-15,r,r-1)
      }
    }
    const poleHeight=finish?5.6+Math.min(2,width*.14):h
    const radius=finish?.29:.068
    const steps=9
    for(let j=0;j<2;j++)for(let k=0;k<=steps;k++){
      const a=k*Math.PI*2/steps
      const r=b.vertex(edge+radius*Math.cos(a),y-.25+j*(poleHeight+.25),-s+radius*Math.sin(a),k/steps,j,red,side,1)
      if(j&&k)b.quad(r-steps-2,r-steps-1,r,r-1)
    }
  }
  // Blue or red dye follows the shape of the snow between the poles.
  for(let j=0;j<2;j++)for(let i=0;i<=42;i++){
    const gx=x+width*(i/42-.5),gs=s+.33*(j-.5)
    const r=b.vertex(gx,course.height(gx,gs)+.063,-gs,i/42,j,red,0,2)
    if(i&&j)b.quad(r-44,r-43,r,r-1)
  }
  if(finish){
    for(let j=0;j<2;j++)for(let i=0;i<=36;i++){
      const t=i/36
      const r=b.vertex(x+width*(t-.5),roof+5.35+j*Math.min(2,width*.14)-.18*Math.sin(t*Math.PI),-s+.1,t,j,0,0,3)
      if(i&&j)b.quad(r-38,r-37,r,r-1)
    }
  }
  return b.geometry()
}

function finishTexture(){
  const c=document.createElement('canvas')
  c.width=1536;c.height=180
  const ctx=c.getContext('2d')
  ctx.fillStyle='#081d37';ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='white'
  for(const base of [0,c.width-360]){
    for(let i=0;i<12;i++)for(let j=0;j<6;j++){
      if((i+j)%2===0)ctx.fillRect(base+i*30,j*30,30,30)
    }
  }
  ctx.font='italic 900 138px Arial, sans-serif'
  ctx.textAlign='center'
  ctx.fillText('FINISH',c.width/2,140)
  const t=new T.CanvasTexture(c)
  t.anisotropy=2
  return t
}
export function gateCourse(scene,course,uniforms,lighting){
  if(!course.track)return {draw(){},dispose(){}}
  const banner=finishTexture()
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...uniforms,banner:uniform(banner)},
    vertexShader:`
      attribute vec3 color;
      uniform float clock;
      varying vec2 vUv;
      varying vec3 data;
      varying float ripple,dist;
      void main(){
        vUv=uv;data=color;
        vec3 pos=position;
        float wave=uv.x*9.+position.z*.4+clock*4.8;
        ripple=sin(wave)*.094+.047*sin(wave*2.6);
        if(color.z<.5){
          pos.z+=uv.x*(.21+ripple);
          pos.y-=uv.x*(.119+ripple*.46);
        }
        dist=distance(pos,cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:lighting+`
      varying vec2 vUv;
      varying vec3 data;
      varying float ripple,dist;
      uniform sampler2D banner;
      void main(){
        vec3 race=mix(vec3(.012,.304,.992),vec3(1.,.102,.076),data.x);
        #ifdef NIGHT
          race=mix(vec3(.015,.84,1.),vec3(1.,.258,.16),data.x);
        #endif
        vec3 c=race;
        if(data.z<.5){
          float d=vUv.x-abs(vUv.y-.5)*.61;
          float stripe=min(abs(d-.245),abs(d-.532));
          c=mix(vec3(1.),c,smoothstep(.066,.082,stripe));
          if(vUv.y<.05||vUv.y>.96)c*=.68;
          c*=.976+ripple*.74;
        }else if(data.z<1.5){
          float stripe=step(.76,fract(vUv.y*6.));
          c=mix(c,vec3(.99,.985,.975),stripe);
          if(vUv.y<.29)c=vec3(.089,.13,.21);
          c*=.84+.152*cos(vUv.x*6.28);
        }else if(data.z<2.5){
          c=mix(race,litSnow,.58);
        }else {
          vec2 textUV=vec2(gl_FrontFacing?vUv.x:1.-vUv.x,vUv.y);
          c=texture2D(banner,textUV).rgb;
        }
        #ifdef STORM
          gl_FragColor=vec4(fog(c,dist*.48),1.);
        #else
          gl_FragColor=vec4(fog(c,dist),1.);
        #endif
      }`
  })
  const objects=course.gates.map(gate=>mesh(scene,flags(course,gate),material))
  return {
    draw(s){
      for(let i=0;i<objects.length;i++){
        const d=course.gates[i].s-s
        objects[i].visible=d>=(s>=course.finish?-155:-5) && d<252
      }
    },
    dispose(){banner.dispose()}
  }
}
