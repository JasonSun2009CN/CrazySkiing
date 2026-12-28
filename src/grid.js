import * as T from 'three'
import {ease,lowerBound} from './course.js'

export const span=32

// All tiles have the same x coordinates at the seam. The last tile
// follows the actual snow lip, finishing at lake level in every column.
export function tile(course,env,start,near,beach=false){
  const xs=[0]
  const opening=course.alpine&&start<160
  for(let x=0;x<442;){
    x+=opening&&x<12?.245:x<33?.63:x<82?1.23:x<143?3.5:9
    xs.push(x);xs.unshift(-x)
  }
  const width=xs.length
  const end=beach?xs.map(x=>course.shore(x)):null
  const rows=beach?42:near?(opening&&start<64?76:42):8
  const vertices=new Float32Array(width*(rows+1)*3),normals=new Float32Array(vertices.length)
  const attr=new Float32Array(width*(rows+1)*4)
  const indices=new Uint16Array((width-1)*rows*6)
  const ds=span/rows
  let index=0
  const [a,b,c]=env.sun
  const sunSlope=(b+c*course.route.grade)/a
  const nextLight=lowerBound(env.lights,start-18)
  for(let j=0;j<=rows;j++){
    const line=start+j*ds
    const t=beach?1-(1-j/rows)**1.56:0
    const sample=beach?null:course.row(line)
    const center=course.center(line),clearing=course.clearing(line)
    let horizon=-Infinity
    for(let i=width-1;i>=0;i--){
      const x=xs[i],idx=j*width+i
      const s=beach?start+(end[i]-start)*t:line
      const y=beach?j===rows?course.lakeY:course.height(x,s):sample(x)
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
    const line=start+j*ds
    const before=seam&&!beach?course.row(line-.42):null
    const after=seam&&!beach?course.row(line+.42):null
    const offset=width*3
    for(let i=0;i<width;i++){
      const k=(j*width+i)*3
      const s=-vertices[k+2],x=xs[i]
      const dy=seam?beach?(course.height(x,s+.42)-course.height(x,s-.42))/.84:(after(x)-before(x))/.84:
        (vertices[k+offset+1]-vertices[k-offset+1])/(beach?vertices[k-offset+2]-vertices[k+offset+2]:ds*2)
      // Adjacent columns can be at different downhill positions near the
      // water. Remove that component before computing the cross-slope grade.
      const advance=beach&&i&&i<width-1?vertices[k-1]-vertices[k+5]:0
      const dx=i&&i<width-1?(vertices[k+4]-vertices[k-2]-dy*advance)/(xs[i+1]-xs[i-1]):0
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
