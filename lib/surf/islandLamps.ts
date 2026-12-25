/**
 * SURF-LAMPS (Dec 24 2026, the owner: "add lights so it's visible at night"): the lamps of The Point. No scene light, no shadow, no picture:
 *  - bulbs on posts that stand there anyway (the gate, the rails of the three stairs, the corners, the shade, the ball's post, the flag's top) and on two sagging strings: part of the deck's one mesh (islandLook.ts);
 *  - their light on the deck: a short sum in the deck's own shader (LAMP_LIGHT);
 *  - one additive sheet of soft discs: a halo round every bulb (never smaller than a few pixels: from the beach the deck is a row of lights) and warm pools on the water at the stairs. One draw, and none by day.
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
export const LAMP_LIGHT=`{float nk=${NIGHT_GLSL};if(nk>.02){vec3 sum=vec3(0.),q;${LAMPS.map(l=>`q=vDeck-vec3(${l.at.map(n).join(',')});sum.x+=${n(l.k)}/(1.+.55*dot(q,q));`).join('')}
 float up=vDeck.y>1.9&&vDeck.z<${n(-HZ+.8)}?.55:0.;outgoingLight+=diffuseColor.rgb*vec3(1.,.70,.38)*(min(sum.x,1.5)+up)*nk*.95;}}`;
/** Every glow: middle (deck metres), half size (m), colour, 1 = lies on the water. */
export function glows():{at:P3;r:number;c:P3;flat:number}[]{const warm:P3=[1,.50,.16],out:{at:P3;r:number;c:P3;flat:number}[]=[],put=(at:P3,r:number,k:number,flat=0,c=warm)=>out.push({at,r,c:[c[0]*k,c[1]*k,c[2]*k],flat});
 for(const x of [-1.6,3.6])put([x,3.6,-HZ+.45],1.25,.85);for(const s of STRINGS)for(let i=1;i<s.n;i++)put(onString(s,i/s.n),.55,.75);
 for(const s of [-1,1]){put([6+s*1.6,1.03,HZ-.25],.8,.7);put([-HX+.25,1.03,2+s*1.35],.8,.7);put([HX-.25,1.03,1+s*1.35],.8,.7);}
 for(const [x,z] of [[-HX+.3,-HZ+.35],[-HX+.3,HZ-.35],[HX-.3,HZ-.35]] as const)put([x,.56,z],.8,.65);put([SPOT.x,3.28,SPOT.z],.8,.6);put([HX-.6,6.85,-HZ+.5],1.5,.9,0,[1,.42,.26]);
 const sea=-.4-POINT.y;for(const s of STAIRS){const o=Math.abs(s.x)>HX?Math.sign(s.x)*3:0,p=s.z>HZ?3:0;put([s.x+o,sea,s.z+p],4.6,.15,1);}put([1,sea,-HZ-3.5],5.5,.15,1);put([-HX-1,sea,HZ+.5],3.6,.1,1);put([HX+1,sea,HZ+.5],3.6,.1,1);return out;}
const SPOT={x:-7.3,z:2.6};
export function lampGlow(sway:Sway={value:{x:0,y:0,z:0}}){const G=glows(),P:number[]=[],Q:number[]=[],C:number[]=[],I:number[]=[];G.forEach((g,i)=>{for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(...g.at);Q.push(x,y,g.r,g.flat);C.push(...g.c);}I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aQuad',new T.Float32BufferAttribute(Q,4));g.setAttribute('aGlow',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),24);
 const m=comicKeepTargetAlpha(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight,uSway:sway},
  vertexShader:SWAY_GLSL+`attribute vec4 aQuad;attribute vec3 aGlow;uniform vec3 uWaterNight;varying vec2 vQ;varying vec3 vC;varying float vFlat;
void main(){float nk=${NIGHT_GLSL};vQ=aQuad.xy;vFlat=aQuad.w;vec4 w=modelMatrix*vec4(position,1.);w.y+=swayAt(w.xz)*(1.-vFlat);vec4 mv=viewMatrix*w;float d=length(mv.xyz);vC=aGlow*nk*mix(1.,min(1.,.35+18./d),vFlat*.5);
 if(vFlat>.5)mv=modelViewMatrix*vec4(position+vec3(aQuad.x,0.,-aQuad.y)*aQuad.z,1.);else{mv.xy+=aQuad.xy*max(aQuad.z,d*.0065);mv.xyz*=1.-.5/max(d,1.);}
 gl_Position=nk<.02?vec4(2.,2.,2.,1.):projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vQ;varying vec3 vC;varying float vFlat;void main(){float r=length(vQ);if(r>=1.)discard;float s=1.-r,k=mix(.45*s*s+1.3*pow(s,7.),s*s*(3.-2.*s)*.8,vFlat);gl_FragColor=vec4(vC*k,1.);
#include <colorspace_fragment>
}`}));m.blendSrc=T.OneFactor;m.blendDst=T.OneFactor;m.name='surf-lamp-glow';
 const o=new T.Mesh(g,m);o.name='surf-point-lamps';o.renderOrder=3;o.raycast=()=>{};return o;}
/** No draw by day or at sunset. */
export const lampsLit=()=>(WATER_UNIFORMS.uWaterNight.value as T.Vector3).y<.775;
