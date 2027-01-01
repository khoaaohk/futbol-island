/**
 * SURF-LAMPS (Dec 24 2026, the owner: "add lights so it's visible at night"): the lamps of The Point. No scene light, no shadow, no picture:
 *  - bulbs on posts that stand there anyway (the gate, the rails of the three stairs, the corners, the shade, the ball's post, the flag's top) and on two sagging strings: part of the deck's one mesh (islandLook.ts);
 *  - their light on the deck: a short sum in the deck's own shader (LAMP_LIGHT);
 *  - one sheet, painted in: a halo round every bulb (never smaller than a few pixels: from the beach the deck is a row of lights), lit turquoise water along the hull, and a few slim streaks of gold dashes that begin at the hull and end well before a swimmer. One draw, and none by day.
 * How dark it is comes from the water's own night tint (WATER_UNIFORMS.uWaterNight): 0 by day; the lamps wait until it is half way from sunset to night (the owner, Dec 24 2026: "only at night").
 */
import * as T from 'three';
import {POINT} from './islandArea';
import {STAIRS} from './islandEdge';
import {SWAY_GLSL,type Sway} from './islandSway';
import {WATER_UNIFORMS} from '../graphics/waterSurface';
import {comicKeepTargetAlpha} from '../graphics/comicLook';
import {SEA_SURF} from '../graphics/seaSurf';
import {shoreOn} from '../town/shoreHills/shoreGate';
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
 float up=vDeck.y>1.9&&vDeck.z<${n(-HZ+.8)}?.55:0.;outgoingLight*=mix(vec3(1.),vec3(.40,.47,.72)*(.62+.38*smoothstep(-1.1,-.1,vDeck.y)),nk);outgoingLight+=diffuseColor.rgb*vec3(1.,.66,.32)*(min(sum.x*1.25,1.6)+up)*nk;}}`;
/** The water is clear: the lamps light it from above, turquoise near the hull and gone after so many metres. */
export const POOL=9;
/** Lamps that light the water: x, z (deck metres), strength. */
const WET:readonly P3[]=[...STAIRS.map((s):P3=>[s.x,s.z,1]),[-HX,-HZ,.45],[-HX,HZ,.6],[HX,HZ,.6],[-1.6,-HZ,.7],[3.6,-HZ,.7],[HX,-HZ,.4]];
/** Every light that is seen itself: middle (deck metres), half size (m), colour, kind: 0 = the halo of a bulb, 1 = the lit water round the hull, with fine gold lines, 2 = a bulb's reflection, drawn out towards you.
 *  (Until Dec 25 2026 soft discs of light lay on the sea. The owner: "the lights at night doesn't look great": orange added to blue is grey, they looked like fog.) */
export function glows():{at:P3;r:number;c:P3;kind:0|1|2}[]{const warm:P3=[1,.46,.12],out:{at:P3;r:number;c:P3;kind:0|1|2}[]=[],put=(at:P3,r:number,k:number,kind:0|1|2=0,c=warm)=>out.push({at,r,c:[c[0]*k,c[1]*k,c[2]*k],kind}),both=(at:P3,r:number,k:number,m:number)=>{put(at,r,k);put(at,m,1,2);};
 for(const x of [-1.6,3.6])both([x,3.6,-HZ+.45],1.15,1,1);for(const s of STRINGS)for(let i=1;i<s.n;i++)put(onString(s,i/s.n),.55,.95);
 /* a pair of posts throws one streak, the strings none: streaks side by side ran into one block of gold (the owner, Dec 25 2026: "the lighting is not great") */for(const s of [-1,1]){put([6+s*1.6,1.03,HZ-.25],.85,1);put([-HX+.25,1.03,2+s*1.35],.85,1);put([HX-.25,1.03,1+s*1.35],.85,1);}put([6,1.03,HZ-.25],1,1,2);put([-HX+.25,1.03,2],.9,1,2);put([HX-.25,1.03,1],.9,1,2);
 for(const [x,z] of [[-HX+.3,-HZ+.35],[-HX+.3,HZ-.35],[HX-.3,HZ-.35]] as const)both([x,.56,z],.75,1,.8);put([SPOT.x,3.28,SPOT.z],.6,.9);put([HX-.6,6.85,-HZ+.5],.6,1,0,[1,.30,.12]);
 /* the lit water round the hull: tiles side by side, one picture (it is painted by place, not by tile), none wholly under the deck */
 const sea=SEA-POINT.y,q=2.5,X=HX+POOL,Z=HZ+POOL;for(let x=-X+q;x<X+q;x+=2*q)for(let z=-Z+q;z<Z+q;z+=2*q)if(Math.abs(x)+q>HX||Math.abs(z)+q>HZ)put([x,sea,z],q,1,1);return out;}
/** LAMPSEA (Dec 31 2026, the owner: "the light reflection for surf should match more with the moon style"), with ?shore=1 and the new sea: the lamps' light lies on the water in the moon's own strokes (graphics/lampPath.ts) in place of
 *  the dashes; every lamp has its faint way, the strings none; the lit water first, the ways on it, the halos last. Same mesh, same one draw. */
export function wayGlows(){const G=glows(),way=(at:P3,k:number)=>({at,r:k,c:[1,1,1] as P3,kind:2 as const});return [...G.filter(g=>g.kind===1),
 ...[-1.6,3.6].map(x=>way([x,3.6,-HZ+.45],1)),way([6,1.03,HZ-.25],1),way([-HX+.25,1.03,2],.95),way([HX-.25,1.03,1],.95),...([[-HX+.3,-HZ+.35],[-HX+.3,HZ-.35],[HX-.3,HZ-.35]] as const).map(([x,z])=>way([x,.56,z],.85)),...G.filter(g=>g.kind===0)];}
/** The water's height beside the deck (world). */
const SEA=-.36;
const SPOT={x:-7.3,z:2.6};
type Way=NonNullable<typeof SEA_SURF.m>['LAMP_PATH'];
const cut=(s:string,a:string,b:string,to:string)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<0)throw new Error('surf lamps: '+a);return s.slice(0,i)+to+s.slice(j);};
function wayVert(W:Way|undefined,s:string){if(!W)return s;/* never nearer than some 7 m to the lens: there it goes under the swell like the moon's */
 s=cut(s,'/* where the water throws','/* over the swell','vec3 g=lampSpot(w.xyz,aQuad.xy,vLw,vLa,vLk);w.xz=g.xz;vLs=lampLeanAt(g.xz);vC.x=aQuad.z;');
 return 'uniform vec3 uSf[26];uniform float uWaterTime;varying vec4 vLw,vLa;varying float vLk;varying vec2 vLs;\n'+W.vert+W.leanAt+s.replace('vNight=','vLw=vLa=vec4(0.);vLk=0.;vLs=vec2(0.);vNight=');}
function wayFrag(W:Way|undefined,s:string){if(!W)return s;
 s=cut(s,'/* thin dashes across','\n  else{/* metres from the hull','vec2 b=lampWay(vLw,vLa,vLk,vS.xy,point,lampLean(vLs));a=b.x*vC.x*vNight;if(a<.004)discard;gl_FragColor=vec4(lampGold(b),1.);\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a*.8);return;/* more light than paint: gold laid on blue went brown */}');
 return 'uniform vec3 uSf[26];uniform sampler2D uSfSea;varying vec4 vLw,vLa;varying float vLk;varying vec2 vLs;\n'+s.replace('/* the ripples','\n'+W.frag+W.lean+'/* the ripples').replace('void main(){float a;','void main(){float point=length(dFdx(normalize(cameraPosition-vec3(vS.x,-.36,vS.y))));float a;')
  .replace('float g=rip(vS.xy*2.3)*.75+rip(vS.yx*4.7+7.)*.35;','')
  /* the lit water goes out without an edge; past its rim nothing is worked out, and its rim is one ripple, not two (that pays for the wider ways) */.replace('d=length(e),sum=0.;',`d=length(e),sum=0.,g;if(d>${n(POOL+.4)})discard;g=.9*rip(vS.xy*2.3);`).replace('fall*=fall;float lit=','fall*=fall*(1.6-.6*fall);float lit=').replace('a=lit*.62;','a=.62*lit*smoothstep(-.12,.42,lit);');}
export function lampGlow(sway:Sway={value:{x:0,y:0,z:0}}){const W=shoreOn()?SEA_SURF.m?.LAMP_PATH:undefined,G=W?wayGlows():glows(),P:number[]=[],Q:number[]=[],C:number[]=[],I:number[]=[];G.forEach((g,i)=>{for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(...g.at);Q.push(x,y,g.r,g.kind);C.push(...g.c);}I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aQuad',new T.Float32BufferAttribute(Q,4));g.setAttribute('aGlow',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),30);
 const m=comicKeepTargetAlpha(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight,uWaterTime:WATER_UNIFORMS.uWaterTime,uSway:sway,...W?.uniforms()},
  vertexShader:wayVert(W,SWAY_GLSL+`attribute vec4 aQuad;attribute vec3 aGlow;uniform vec3 uWaterNight;varying vec2 vQ;varying vec3 vC;varying vec4 vS;varying float vNight;
void main(){vNight=${NIGHT_GLSL};vQ=aQuad.xy;vC=aGlow;vec4 w=modelMatrix*vec4(position,1.);vS=vec4(w.xz,aQuad.w,1.);
 if(aQuad.w<.5){w.y+=swayAt(w.xz);vec4 mv=viewMatrix*w;float d=length(mv.xyz);mv.xy+=aQuad.xy*max(aQuad.z,d*.0065);mv.xyz*=1.-.5/max(d,1.);gl_Position=projectionMatrix*mv;}
 else{float lift=.3;vec2 to=cameraPosition.xz-w.xz;float far=max(length(to),.01);
  if(aQuad.w>1.5){/* where the water throws the bulb back to the eye, longer the lower you look */to/=far;float h=max(w.y-(${n(-.36)}),.1),e=max(cameraPosition.y+.36,.2),at=far*h/(h+e),lon=min(at*1.15+7.+h*3.,max(far-13.,0.)),wid=(.34+.014*far)*aQuad.z,v=aQuad.y*.5+.5;w.xz+=to*v*lon+vec2(-to.y,to.x)*aQuad.x*wid*(.7+.6*v);vS.w=lon;vC=vec3(aQuad.x*wid*(.7+.6*v),v*lon,w.x*.37);/* over the swell between you and it, but always behind a swimmer: never nearer than 13 m to the lens */lift=max(.1,min(6.,distance(cameraPosition,w.xyz)-13.));}
  else w.xz+=aQuad.xy*aQuad.z;
  w.y=${n(-.36)};vS.xy=w.xz;vec4 mv=viewMatrix*w;mv.xyz*=1.-min(aQuad.w>1.5?.2:.11,lift/max(length(mv.xyz),1.));gl_Position=projectionMatrix*mv;}
 if(vNight<.02)gl_Position=vec4(2.,2.,2.,1.);}`),
  fragmentShader:wayFrag(W,`uniform float uWaterTime;varying vec2 vQ;varying vec3 vC;varying vec4 vS;varying float vNight;
/* the ripples' small slopes: -1..1 */float rip(vec2 p){float t=uWaterTime;p+=.35*vec2(sin(p.y*1.3+t*.7),sin(p.x*1.1-t*.6));return .40*sin(p.x*2.3+p.y*3.1+t*1.9)+.34*sin(p.x*-3.7+p.y*2.2-t*1.5)+.26*sin(p.x*5.3+p.y*4.6+t*2.6);}
void main(){float a;vec3 c=vC;
 if(vS.z<.5){float r=length(vQ);if(r>=1.)discard;float s=1.-r,core=pow(s,6.);a=min(1.,.46*s*s*s+1.6*core);c=mix(c,vec3(1.,.86,.58),min(1.,core*1.6));}
 else{/* no water under the deck */vec2 in_=abs(vS.xy-vec2(${n(POINT.x)},${n(POINT.z)}));if(in_.x<${n(HX+.1)}&&in_.y<${n(HZ+.1)})discard;float g=rip(vS.xy*2.3)*.75+rip(vS.yx*4.7+7.)*.35;
  if(vS.z>1.5){/* thin dashes across your view; further from the lamp they grow short and rare instead of pale: pale gold on blue is brown */float v=vC.y/max(vS.w,.1),t=uWaterTime,bend=.30*sin(vC.y*.9-t*1.3+vC.z)+.16*sin(vC.y*2.3+t*2.1),x=vQ.x+bend,wave=.5*sin(vC.y*6.7+t*2.3+vC.x*1.3+vC.z)+.32*sin(vC.y*11.3-t*3.1-vC.x*2.1)+.24*sin(vC.y*3.1+t*1.1+vC.x*3.4),need=-.48+1.10*v+.95*x*x+.25*smoothstep(.12,0.,v);
   float soft=max(.10,fwidth(wave)*.9);a=smoothstep(need-soft*.4,need+soft,wave)*(1.-smoothstep(.75,1.,v))*smoothstep(1.,.8,abs(vQ.x));c=mix(vec3(1.,.42,.08),vec3(1.,.80,.42),smoothstep(.0,.9,wave-need)*(1.-.5*v));}
  else{/* metres from the hull; the light of the lamps over this water */vec2 o=vS.xy-vec2(${n(POINT.x)},${n(POINT.z)}),e=max(abs(o)-vec2(${n(HX)},${n(HZ)}),0.);float d=length(e),sum=0.;vec2 q;${WET.map(l=>`q=o-vec2(${n(l[0])},${n(l[1])});sum+=${n(l[2])}/(1.+.16*dot(q,q));`).join('')}
   float fall=smoothstep(${n(POOL)},0.,d+.5*g);fall*=fall;float lit=min(1.,sum*.95+.12)*fall;
   /* light in ripples: thin lines that close to a net, finer and rarer further out */float r1=rip(vS.xy*1.15+.4*g),r2=rip(vS.yx*1.7-3.),net=pow(1.-min(1.,abs(r1+.35*r2)*1.6),5.);float gold=net*smoothstep(.16,.85,lit)*(.55+.45*r2);
   /* the hull's own shadow on the water: it lies in the sea, not on a picture of it */float dark=(1.-smoothstep(.0,.75,d))*.55;
   c=mix(vec3(.015,.16,.27),vec3(.05,.50,.50),smoothstep(.05,.8,lit));a=lit*.62;c=mix(c,vec3(.008,.035,.09),dark);a=max(a,dark);c=mix(c,vec3(1.,.70,.30),clamp(gold,0.,1.));a=max(a,clamp(gold,0.,1.)*.92);}}
 a*=vNight;if(a<.004)discard;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`)}));m.blendSrc=T.OneFactor;m.name='surf-lamp-glow';
 const o=new T.Mesh(g,m);o.name='surf-point-lamps';o.renderOrder=3;o.raycast=()=>{};return o;}
/** No draw by day or at sunset. */
export const lampsLit=()=>(WATER_UNIFORMS.uWaterNight.value as T.Vector3).y<.775;
