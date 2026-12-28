// The only shoreline on the descent. Coordinates are in metres from
// the start. The sheltered landing area opens out to two long promontories.
export function shoreline(route){
  const {sin,cos,abs,min,max}=Math
  const phase=route.seed*.017
  function ramp(a,b,x){
    const u=min(1,max(0,(x-a)/(b-a)))
    return u*u*(3-2*u)
  }
  return x=>{
    const a=abs(x)
    const beach=36.1+1.24*sin(x*.071+phase)+.54*cos(x*.126)
      +.22*sin(x*.31+phase)+.092*cos(x*.67)
    return route.length+beach+ramp(15,107,a)*(11+3*sin(x*.048+phase))
      +ramp(83,236,a)*(28+12*sin(x*.041+phase)+3*sin(x*.167))
      +ramp(226,427,a)*(50+23*sin(x*.026+phase))
  }
}

// The same contour feeds the water shading. Two channels store metres
// and fractional metres, with linear filtering even on mobile WebGL.
export const shoreSpan=900
export function shoreSamples(course,count=2048){
  const bytes=new Uint8Array(count*2)
  for(let i=0;i<count;i++){
    const x=shoreSpan*((i+.5)/count-.5)
    const code=Math.round(256*(course.shore(x)-course.finish))
    bytes[2*i]=code>>8
    bytes[2*i+1]=code&255
  }
  return bytes
}
