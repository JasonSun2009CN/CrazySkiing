import * as T from 'three'
import {shoreSpan,shoreSamples} from './basin.js'

// Top of the water on the original night panorama. The points follow
// the distant lights, not the reflection below them. They share a texture
// with the skyline so the mountains and fjord cannot drift apart.
const contour=[[0,202],[169,201],[218,206],[245,211],
  [266,225],[290,229],[356,237],[447,249],[533,256],[664,266],[780,272],[833,275],[890,274]]
export function fjordCoast(u){
  const x=u*890
  let i=1
  while(i<contour.length-1&&contour[i][0]<x)i++
  const [a,y]=contour[i-1],[b,z]=contour[i]
  return 1-(y+(z-y)*(x-a)/(b-a))/296
}

export function beachProfile(course){
  const samples=shoreSamples(course)
  const tex=new T.DataTexture(samples,samples.length/2,1,T.RGFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

// Draw the open lake in the same pass as the mountain panorama. Project
// each viewing ray onto the lake elevation. The dry mesh itself masks the
// near shore. No second camera, render target or mesh for a smaller lake.
export const openWater=`
  uniform float waterLevel,finishLine;
  uniform sampler2D beachProfile;
  #ifdef NIGHT
  uniform sampler2D skyline;
  #endif
  #ifdef FULL_SKY
  uniform sampler2D grain,granite;
  #endif

  float unpackHeight(vec2 code){
    return code.x+code.y/256.;
  }

  float beachAt(float x){
    return 255.*unpackHeight(texture2D(beachProfile,vec2(.5+x/${shoreSpan.toFixed(1)},.5)).rg);
  }

  // For each bearing, locate the mountain foot in the source panorama.
  // Move it towards eye level as the elevation above the water decreases.
  vec2 lakeHorizon(float u,float az,float altitude){
    #ifdef NIGHT
      float foot=unpackHeight(texture2D(skyline,vec2(u,.5)).ba);
      float reach=clamp(880./tan(max(.045,(.361-foot)/1.22))-2836.,710.,8200.);
    #else
      #ifdef STORM
        float foot=.233;
      #elif defined(SUNSET)
        float foot=.168;
      #else
        float foot=.158;
      #endif
      float reach=1920.+465.*cos(az*3.4-.45)+230.*sin(az*8.5)+83.*sin(az*17.1);
    #endif
    float reachEye=reach+max(0.,finishLine+36.+cameraPosition.z);
    return vec2(foot,-atan(altitude/reachEye));
  }

  vec2 ripples(vec2 p){
    #ifdef FULL_SKY
      vec2 a=texture2D(grain,p*vec2(.00014,.00043)+clock*vec2(-.00012,.00032)).rg-.5;
      vec2 b=texture2D(grain,p*vec2(.00076,.0041)+a*.002+clock*vec2(.00021,-.00153),-.48).gb-.5;
      vec2 c=texture2D(grain,vec2(p.x-.21*p.y,p.y+.08*p.x)*vec2(.0042,.025)+b*.002
        +clock*vec2(-.00031,.004),-.40).ra-.5;
      return .38*a+.75*b+.59*c;
    #else
      return vec2(0.);
    #endif
  }

  vec3 lakeColor(vec3 reflection,vec2 p,vec2 wave,vec3 r,float d,float depth){
    #ifdef NIGHT
      vec3 deep=vec3(.007,.046,.087),shallow=vec3(.056,.219,.26);
      vec3 tint=vec3(.76,.95,1.);
    #elif defined(SUNSET)
      vec3 deep=vec3(.06,.139,.203),shallow=vec3(.244,.398,.406);
      vec3 tint=vec3(.995,.891,.838);
    #elif defined(STORM)
      vec3 deep=vec3(.08,.189,.228),shallow=vec3(.31,.49,.504);
      vec3 tint=vec3(.73,.82,.88);
    #else
      vec3 deep=vec3(.02,.164,.226),shallow=vec3(.193,.56,.537);
      vec3 tint=vec3(.78,.89,.95);
    #endif
    vec3 normal=normalize(vec3(wave.x*.105,1.,wave.y*.12));
    float grazing=pow(1.-clamp(dot(normal,-r),0.,1.),5.2);
    float spark=pow(max(0.,dot(reflect(sun,normal),r)),510.);
    vec3 bed=mix(deep,shallow,exp(-depth*.28));
    float slush=0.;
    #ifdef FULL_SKY
      if(depth<15.&&d<106.){
        vec2 q=p+wave*.058;
        vec3 rock=texture2D(granite,q*.245).rgb;
        vec3 frost=texture2D(grain,p*.0032).rgb;
        vec2 chips=texture2D(grain,p*.026+frost.rb*.015).rg;
        float detail=1.-smoothstep(63.,106.,d);
        bed*=1.+(rock.g-.405)*.85*detail*(1.-smoothstep(1.,14.,depth));
        float edge=.026+.205*frost.g*frost.g+.052*(chips.x-.5);
        slush=detail*(1.-smoothstep(edge-.017,edge+.017,depth))*(.28+.47*frost.r);
      }
    #endif
    vec3 color=mix(bed,reflection*tint,.125+.745*grazing);
    color+=.046*sunlight*wave.x*smoothstep(8.,95.,d);
    color+=sunlight*(spark*1.3+.061*wave.y+.024*wave.x);
    color=mix(color,shadowSnow*.5+litSnow*.5,slush);
    #ifdef STORM
      color=mix(color,mist,1.-exp(-d*(.002+.004*squall())));
    #elif defined(NIGHT)
      color=mix(color,mist,.08*smoothstep(152.,1900.,d));
    #else
      color=mix(color,mist,.16*smoothstep(350.,2600.,d));
    #endif
    return color;
  }
`
