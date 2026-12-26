import * as T from 'three'
import {random} from './course.js'
import {uniform} from './scenery.js'

// Two overlapping volumes wrap around the skier in world space. The projection
// of the relative velocity gives each snowflake its own short motion streak.
export function snowfall(scene,uniforms,lightCode){
  const count=11500
  const seed=random(594)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:count*3},seed),3))
  const pixels=uniform(720), velocity=uniform(new T.Vector3())
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,pixels,velocity},transparent:true,depthWrite:false,
    vertexShader:lightCode+`
      uniform float pixels;
      uniform vec3 velocity;
      varying float a;
      varying vec2 streak;
      void main(){
        float r=fract(position.y*31.317+position.x*258.2);
        float range=position.z>.39?41.:14.;
        float phase=position.x*171.+position.z*262.;
        float gust=.81+.65*sin(clock*.39+.47)+squall()*.86;
        vec3 wind=vec3(1.18,-.91-.83*r,.43);
        vec3 drift=wind*clock+vec3(1.46*gust+.51*sin(clock*1.34+phase),0.,.34*cos(clock*.51+phase));
        vec3 extent=vec3(1.52,1.09,.96)*range;
        vec3 q=mod(position*extent+drift-cameraPosition,extent)-extent*vec3(.5,.57,.88);
        vec3 view=mat3(viewMatrix)*q;
        vec4 pt=projectionMatrix*vec4(view,1.);
        gl_Position=pt;
        vec3 relative=mat3(viewMatrix)*(wind-velocity);
        float d=length(q);
        float scale=pixels*projectionMatrix[1][1]*.5/max(.16,-view.z);
        float size=clamp((.014+.056*r*r)*scale,1.25,12.);
        vec2 blur=(relative.xy-view.xy*relative.z/min(-.16,view.z))*scale*.0035;
        float smear=min(14.,length(blur));
        gl_PointSize=size+smear;
        streak=(length(blur)>.01?normalize(blur):vec2(0.,1.))*smear/gl_PointSize;
        a=(.43+.38*r+.18*squall())*(1.-smoothstep(.47,.87,d/range))*smoothstep(.34,1.8,d);
        a*=1.-.63*smear/gl_PointSize;
        a*=.68+.32*sin(phase+clock*3.2);
      }`,
    fragmentShader:`
      varying float a;
      varying vec2 streak;
      void main(){
        vec2 q=vec2(gl_PointCoord.x,1.-gl_PointCoord.y)-.5;
        float f=clamp(dot(q,streak)/max(.001,dot(streak,streak)),-.5,.5);
        float r=length(q-streak*f)/max(.083,1.-length(streak));
        gl_FragColor=vec4(.984,.997,1.,(1.-smoothstep(.045,.5,r))*a);
      }`
  })
  const flakes=new T.Points(geometry,material)
  flakes.frustumCulled=false
  scene.add(flakes)
  return (renderer,p,low)=>{
    pixels.value=renderer.domElement.height
    geometry.setDrawRange(0,low?5900:count)
    velocity.value.set(Math.sin(p.angle)*p.speed,p.vy,-Math.cos(p.angle)*p.speed)
  }
}
