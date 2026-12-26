/**
 * SURF-LAMPS (Dec 24 2026, the owner: "add lights so it's visible at night"): the lamps of The Point. No scene light, no shadow, no picture:
 *  - bulbs on posts that stand there anyway (the gate, the rails of the three stairs, the corners, the shade, the ball's post, the flag's top) and on two sagging strings: part of the deck's one mesh (islandLook.ts);
 *  - their light on the deck: a short sum in the deck's own shader (LAMP_LIGHT);
 *  - one additive sheet of soft discs: a halo round every bulb (never smaller than a few pixels: from the beach the deck is a row of lights), its broken reflection on the water and gold ripples along the hull. One draw, and none by day.
 * How dark it is comes from the water's own night tint (WATER_UNIFORMS.uWaterNight): 0 by day; the lamps wait until it is half way from sunset to night (the owner, Dec 24 2026: "only at night").
 */
import * as T from 'three';
import {POINT} from './islandArea';
import {STAIRS} from './islandEdge';
import {SWAY_GLSL,type Sway} from './islandSway';
import {WATER_UNIFORMS} from '../graphics/waterSurface';
import {comicKeepTargetAlpha} from '../graphics/comicLook';
const HX=POINT.w/2,HZ=POINT.d/2;
type P3=readonly [number,number,number];
/** Strings of small bulbs: from, to (deck metres), how many, sag (m). They hang over the deck's north edge, higher than any head. */
export const STRINGS:readonly {a:P3;b:P3;n:number;sag:number}[]=[{a:[-1.6,3.62,-HZ+.45],b:[-8.4,2.9,-HZ+.45],n:7,sag:.42},{a:[3.6,3.62,-HZ+.45],b:[HX-.6,4.3,-HZ+.5],n:7,sag:.62}];
export const onString=(s:(typeof STRINGS)[number],t:number):P3=>[s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t-s.sag*4*t*(1-t),s.a[2]+(s.b[2]-s.a[2])*t];
/** Lamps that light the deck: place, strength. The shader sums these. */
export const LAMPS:readonly {at:P3;k:number}[]=[{at:[-1.6,3.4,-HZ+.7],k:1.5},{at:[3.6,3.4,-HZ+.7],k:1.5},{at:[6,1.05,HZ-.25],k:1},{at:[-HX+.25,1.05,2],k:1},{at:[HX-.25,1.05,1],k:1},{at:[-HX+.3,.62,HZ-.35],k:.7},{at:[HX-.3,.62,HZ-.35],k:.7},{at:[-6.4,2.4,-HZ+1.4],k:1.1},{at:[HX-1.6,3.5,-HZ+.7],k:1.1}];
/** 0 by day and at sunset .. 1 at night, from the water's tint. */
export const NIGHT_GLSL='clamp((1.-uWaterNight.y)/.225-1.,0.,1.)';
const n=(v:number)=>v.toFixed(2);
export const LAMP_LIGHT=`{float nk=${NIGHT_GLSL};if(nk>.02){vec3 sum=vec3(0.),q;${LAMPS.map(l=>`q=vDeck-vec3(${l.at.map(n).join(',')});sum.x+=${n(l.k)}/(1.+1.05*dot(q,q));`).join('')}
 float up=vDeck.y>1.9&&vDeck.z<${n(-HZ+.8)}?.55:0.;outgoingLight*=mix(vec3(1.),vec3(.58,.62,.80),nk);outgoingLight+=diffuseColor.rgb*vec3(1.,.66,.32)*(min(sum.x*1.25,1.6)+up)*nk;}}`;
/** Every light that is seen itself: middle (deck metres), half size (m), colour, kind: 0 = the halo of a bulb, 1 = gold ripples on the water by the hull, 2 = a bulb's reflection, drawn out towards you.
 *  (Until Dec 25 2026 soft discs of light lay on the sea. The owner: "the lights at night doesn't look great": orange added to blue is grey, they looked like fog.) */
export function glows():{at:P3;r:number;c:P3;kind:0|1|2}[]{const warm:P3=[1,.46,.12],out:{at:P3;r:number;c:P3;kind:0|1|2}[]=[],put=(at:P3,r:number,k:number,kind:0|1|2=0,c=warm)=>out.push({at,r,c:[c[0]*k,c[1]*k,c[2]*k],kind}),both=(at:P3,r:number,k:number,m:number)=>{put(at,r,k);put(at,m,1,2);};
 for(const x of [-1.6,3.6])both([x,3.6,-HZ+.45],1.15,1,1);for(const s of STRINGS)for(let i=1;i<s.n;i++)both(onString(s,i/s.n),.55,.95,.5);
 for(const s of [-1,1]){both([6+s*1.6,1.03,HZ-.25],.85,1,.9);both([-HX+.25,1.03,2+s*1.35],.85,1,.9);both([HX-.25,1.03,1+s*1.35],.85,1,.9);}
 for(const [x,z] of [[-HX+.3,-HZ+.35],[-HX+.3,HZ-.35],[HX-.3,HZ-.35]] as const)both([x,.56,z],.75,1,.8);put([SPOT.x,3.28,SPOT.z],.6,.9);put([HX-.6,6.85,-HZ+.5],.6,1,0,[1,.30,.12]);
 const sea=SEA-POINT.y;for(const s of STAIRS){const o=Math.abs(s.x)>HX?Math.sign(s.x)*.6:0,p=s.z>HZ?.6:0;put([s.x+o,sea,s.z+p],3.6,1,1);}for(const x of [-HX,HX])put([x,sea,HZ],2.8,.9,1);put([1,sea,-HZ],4.2,.9,1);return out;}
/** The water's height beside the deck (world). */
const SEA=-.36;
const SPOT={x:-7.3,z:2.6};
export function lampGlow(sway:Sway={value:{x:0,y:0,z:0}}){const G=glows(),P:number[]=[],Q:number[]=[],C:number[]=[],I:number[]=[];G.forEach((g,i)=>{for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(...g.at);Q.push(x,y,g.r,g.kind);C.push(...g.c);}I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aQuad',new T.Float32BufferAttribute(Q,4));g.setAttribute('aGlow',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),30);
 const m=comicKeepTargetAlpha(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight,uWaterTime:WATER_UNIFORMS.uWaterTime,uSway:sway},
  vertexShader:SWAY_GLSL+`attribute vec4 aQuad;attribute vec3 aGlow;uniform vec3 uWaterNight;varying vec2 vQ;varying vec3 vC;varying vec4 vS;varying float vNight;
void main(){vNight=${NIGHT_GLSL};vQ=aQuad.xy;vC=aGlow;vec4 w=modelMatrix*vec4(position,1.);vS=vec4(w.xz,aQuad.w,1.);
 if(aQuad.w<.5){w.y+=swayAt(w.xz);vec4 mv=viewMatrix*w;float d=length(mv.xyz);mv.xy+=aQuad.xy*max(aQuad.z,d*.0065);mv.xyz*=1.-.5/max(d,1.);gl_Position=projectionMatrix*mv;}
 else{float lift=.3;vec2 to=cameraPosition.xz-w.xz;float far=max(length(to),.01);
  if(aQuad.w>1.5){/* where the water throws the bulb back to the eye, longer the lower you look */to/=far;float h=max(w.y-(${n(-.36)}),.1),e=max(cameraPosition.y+.36,.2),at=far*h/(h+e),lon=min(14.,.7+.55*at),wid=(.20+.0075*far)*(.6+.4*aQuad.z);w.xz+=to*(at+lon*.45)+to*aQuad.y*lon+vec2(-to.y,to.x)*aQuad.x*wid;vS.w=aQuad.z;/* over the swell between you and it, never over the hull behind it */lift=clamp(at*.55,.1,9.);}
  else w.xz+=aQuad.xy*aQuad.z;
  w.y=${n(-.36)};vS.xy=w.xz;vec4 mv=viewMatrix*w;mv.xyz*=1.-min(.11,lift/max(length(mv.xyz),1.));gl_Position=projectionMatrix*mv;}
 if(vNight<.02)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader:`uniform float uWaterTime;varying vec2 vQ;varying vec3 vC;varying vec4 vS;varying float vNight;
/* the ripples' small slopes: -1..1 */float rip(vec2 p){float t=uWaterTime;p+=.35*vec2(sin(p.y*1.3+t*.7),sin(p.x*1.1-t*.6));return .40*sin(p.x*2.3+p.y*3.1+t*1.9)+.34*sin(p.x*-3.7+p.y*2.2-t*1.5)+.26*sin(p.x*5.3+p.y*4.6+t*2.6);}
void main(){float a,near_=1.;vec3 c=vC;
 if(vS.z<.5){float r=length(vQ);if(r>=1.)discard;float s=1.-r,core=pow(s,6.);a=min(1.,.46*s*s*s+1.6*core);c=mix(c,vec3(1.,.86,.58),min(1.,core*1.6));}
 else{/* no water under the deck */vec2 in_=abs(vS.xy-vec2(${n(POINT.x)},${n(POINT.z)}));if(in_.x<${n(HX+.1)}&&in_.y<${n(HZ+.1)})discard;near_=smoothstep(2.5,11.,distance(cameraPosition,vec3(vS.x,${n(-.36)},vS.y)));float g=rip(vS.xy*2.3)*.75+rip(vS.yx*4.7+7.)*.35;
  if(vS.z>1.5){float x=vQ.x+.55*g,y=vQ.y;a=exp(-x*x*5.)*smoothstep(1.,.2,abs(y))*smoothstep(-.05,.28,g+.12-.35*abs(y))*(.55+.4*vS.w);c=mix(vec3(.95,.27,.03),vec3(1.,.66,.22),smoothstep(.25,.85,a));}
  else{float r=length(vQ);if(r>=1.)discard;float s=1.-r;a=smoothstep(0.,.75,s)*.58*smoothstep(.36,.66,g+.22*s);c=mix(vec3(.95,.27,.03),vec3(1.,.62,.20),smoothstep(.2,.75,a));}}
 a*=vNight;if(vS.z>1.5)a*=near_;if(a<.004)discard;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`}));m.blendSrc=T.OneFactor;m.name='surf-lamp-glow';
 const o=new T.Mesh(g,m);o.name='surf-point-lamps';o.renderOrder=3;o.raycast=()=>{};return o;}
/** No draw by day or at sunset. */
export const lampsLit=()=>(WATER_UNIFORMS.uWaterNight.value as T.Vector3).y<.775;
