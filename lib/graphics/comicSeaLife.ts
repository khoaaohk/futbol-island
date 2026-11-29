import * as T from 'three';
import {comicOn} from './comicLook';
import {smoothNormals} from '../town/comicReef';
/**
 * Comic sea animals (Nov 28 2026 night, owner: "we need to improve the water, fish, and coral"; the reef and the underwater blur
 * were done first, `comicReef.ts`). Under `?look=comic` ONLY: every function here returns the shipped thing untouched without the look.
 *
 * What it does: the big animals (whale shark, humpback, sharks, rays) draw with UNLIT basic materials (no light, so no band shading of
 * their own); here they get the look's band shading painted in their own fragment pattern (shade / lit / a small highlight band from the
 * island sun's direction, the same three tones as `COMIC_BANDS`), a clean two-tone body (a deep sea-blue back over a pale belly with ONE
 * crisp, gently waving countershading line), hand-painted species marks in object space (so they ride with the animal), and simple eyes
 * with a highlight. The seen-through-water look (veil, depth trick, light bands, wobble) is still the shared `seaVeil.ts`, applied after,
 * and the composite's under-water ink rule (`COMIC_UNDERWATER`) softens their outline under the surface as it does the reef's.
 *
 * Cost: the same geometry, draws and triangles as shipped (patterns are a few fragment ALU on small on-screen areas); the extra vertex
 * motion (shark tail beat, zone fish wag, jelly pulse) is one sine per vertex on the existing time uniform, scaled by each system's own
 * heat control (still at the hot tiers). Every comic program has its own cache key: the shipped programs are untouched.
 */
export const comicSea=():boolean=>comicOn();
/** The look's palette for the sea animals (sRGB hex): sea blues for the backs, warm-cream bellies, the reef's coral as the accent. */
export const COMIC_SEA_PALETTE={
 wsBack:'#2f5a7e',wsBelly:'#e9eee6',wsSpot:'#dce8e8',
 humpBack:'#2b3a55',humpBelly:'#eef1ee',humpGroove:'#9fb0bd',
 sharkBack:'#3f6a92',sharkBelly:'#eef2ee',sharkGill:'#1d2c3d',sharkFin:'#355b80',
 rayTop:'#1f2e45',rayTip:'#36557a',rayPatch:'#e6ecee',rayBelly:'#f0f2ef',rayRim:'#2a3a50',
 eye:'#100f14',shine:'#ffffff',jellyRim:'#ffd6f0',
} as const;
const lin=(h:string)=>{const c=new T.Color(h);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;};
const P=COMIC_SEA_PALETTE;
/** The island sun's direction (islandSunOffset, normalised) for the painted bands. */
const SUN='normalize(vec3(-.66,.58,.46))';
/**
 * Shared fragment helpers. csBand(n): the three painted tones for an unlit animal (shade .78, lit 1, highlight 1.07, soft drawn edges).
 * csEye(d, r): an eye disc of radius r at distance d, csShine: its highlight.
 */
export const CS_FRAG_HEAD=`
float csBand(vec3 n){float l=dot(normalize(n)*(gl_FrontFacing?1.:-1.),${SUN});return mix(.78,1.,smoothstep(-.06,.04,l))*mix(1.,1.07,smoothstep(.55,.62,l));}
float csDisc(vec2 d,float r){return smoothstep(r,r*.6,length(d));}
vec3 csEye(vec3 col,vec2 d,float r){col=mix(col,${lin(P.eye)},csDisc(d,r));return mix(col,${lin(P.shine)},csDisc(d-vec2(r*.35,r*.35),r*.38));}
`;
/** Body marker: comic geometries paint the BODY pure white (the fragment paints it), fins / mouth keep their own colours. */
const BODY='float csBody=step(2.99,diffuseColor.r+diffuseColor.g+diffuseColor.b);';

/** Whale shark (whaleShark.ts, object space vWhaleLocal: +x forward, y up, back at +1 m). */
export const COMIC_WHALE_SHARK=`
{
 vec3 p=vWhaleLocal;${BODY}
 float line=-.2+.07*sin(p.x*1.3+.5),up=smoothstep(line-.035,line+.035,p.y);
 vec3 col=mix(${lin(P.wsBelly)},${lin(P.wsBack)},up);
 float head=smoothstep(3.6,4.2,p.x),ang=atan(p.y,abs(p.z)+1e-3);
 vec2 q=vec2(p.x/mix(.6,.36,head),ang*mix(3.4,4.6,head));q.x+=.5*mod(floor(q.y),2.);
 vec2 id=floor(q),f=fract(q)-.5;
 float spot=csDisc(f+(vec2(wsHash(id),wsHash(id+7.3))-.5)*.16,mix(.24,.2,head))*step(.12,wsHash(id+3.1));
 float stripe=smoothstep(.06,.025,abs(fract(p.x/1.2+.25)-.5))*step(-3.8,p.x)*step(p.x,3.3)*step(.55,fract(q.y))*(1.-head);
 float mark=max(spot,stripe*.85)*smoothstep(line+.05,line+.18,p.y)*step(-4.6,p.x);
 col=mix(col,${lin(P.wsSpot)},mark);
 vec2 e=vec2(p.x-5.25,p.y-.02);col=abs(p.z)>1.?csEye(col,e,.13):col;
 vec3 fin=diffuseColor.rgb;
 diffuseColor.rgb=mix(fin,col,csBody)*csBand(vVeilN);
}`;
/** Humpback (humpback.ts): charcoal-blue back over a white belly with a ragged mottled edge, pale throat grooves under the head,
 *  white flippers with a darker trailing half, head knobs, an eye with a highlight. */
export const COMIC_HUMPBACK=`
{
 vec3 p=vWhaleLocal;${BODY}
 vec2 mq=floor(vec2(p.x,p.z)/.5);
 float line=-.2+.08*sin(p.x*2.1)+.1*(wsHash(mq)-.5),up=smoothstep(line-.03,line+.03,p.y);
 vec3 col=mix(${lin(P.humpBelly)},${lin(P.humpBack)},up);
 float groove=smoothstep(.1,.04,abs(fract(p.z/.24)-.5))*step(1.4,p.x)*smoothstep(line-.12,line-.3,p.y)*smoothstep(6.6,5.6,p.x);
 col=mix(col,${lin(P.humpGroove)},groove*.85);
 vec2 kq=vec2(p.x,p.z)/.42,kid=floor(kq),kf=fract(kq)-.5;
 col=mix(col,${lin(P.humpBack)}*1.8,csDisc(kf,.13)*step(.45,wsHash(kid))*step(4.2,p.x)*step(.3,p.y));
 vec2 e=vec2(p.x-4.65,p.y+.05);col=abs(p.z)>1.?csEye(col,e,.17):col;
 // Flippers (|z| > 1.25 under the body): white, the leading edge kept white, the trailing half a soft blue-grey; flukes dark above.
 float flip=step(1.25,abs(p.z))*step(p.y,-.4)*step(-.8,p.x);
 float lead=dot(vec2(p.x-3.7,abs(p.z)-1.2),normalize(vec2(3.5,4.1)));
 vec3 fl=mix(${lin(P.humpBelly)},${lin(P.humpGroove)},smoothstep(.28,.4,lead)*.8);
 vec3 fin=mix(diffuseColor.rgb,fl,flip);
 diffuseColor.rgb=mix(fin,col,csBody)*csBand(vVeilN);
}`;
/** Sharks (caySharks.ts, local vCsLocal: +x forward, spine y 0, ~3.4 m before the 1.7 scale): steel-blue back, white belly, five gill
 *  slits, an eye with a highlight, darker fin tips. */
export const COMIC_SHARK=`
{
 vec3 p=vCsLocal;${BODY}
 float line=-.03+.03*sin(p.x*3.),up=smoothstep(line-.012,line+.012,p.y);
 vec3 col=mix(${lin(P.sharkBelly)},${lin(P.sharkBack)},up);
 float gill=smoothstep(.011,.005,abs(fract((p.x-.5)/.06)-.5)*.06)*step(.5,p.x)*step(p.x,.8)*step(-.14,p.y)*step(p.y,.1)*step(.15,abs(p.z));
 col=mix(col,${lin(P.sharkGill)},gill*.9);
 vec2 e=vec2(p.x-.98,p.y-.04);col=abs(p.z)>.08?csEye(col,e,.035):col;
 vec3 fin=mix(diffuseColor.rgb,${lin(P.sharkGill)},smoothstep(.62,.72,p.y)+smoothstep(.45,.58,p.y)*step(p.x,-1.5));
 diffuseColor.rgb=mix(fin,col,csBody)*csBand(vVeilN);
}`;
/** The shark's tail beat (vertex): a wave travelling nose to tail, the head steady; per-instance phase; `uCsK` 0 = still. */
export const COMIC_SHARK_SWIM=`
vCsLocal=transformed;
float csB=smoothstep(.5,-2.,transformed.x);
#ifdef USE_INSTANCING
float csPh=fract(float(gl_InstanceID)*.618)*6.2832;
#else
float csPh=0.;
#endif
transformed.z+=uCsK*csB*csB*.16*sin(uCsTime*3.4+csPh-transformed.x*2.4);`;
/** Rays (cayMantas.ts, local vCsLocal, local normal y vCsNy, instance tint vCsTint): a deep-blue top that lightens toward the
 *  wingtips (the wing gradient), crisp white shoulder chevrons, a pale belly with a dark trailing rim, a dark tail; `lit` = the
 *  material has its own (banded) light, so no painted bands. */
export const comicRay=(lit:boolean)=>`
{
 vec3 p=vCsLocal;float span=abs(p.z),topSide=step(0.,vCsNy);
 float wing=smoothstep(.4,2.3,span);
 vec3 top=mix(${lin(P.rayTop)},${lin(P.rayTip)},wing*.8);
 float chev=step(.3,span)*step(span,1.45)*smoothstep(.05,.0,abs(p.x-(.62-span*.42))-.16+span*.07)*step(.15,p.x+span*.3);
 top=mix(top,${lin(P.rayPatch)},chev);
 float rim=smoothstep(.0,.18,-(p.x-(-.95+.25*smoothstep(1.4,2.3,span))));
 vec3 bel=mix(${lin(P.rayBelly)},${lin(P.rayRim)},rim*.8);
 vec3 col=mix(bel,top,topSide);
 col=mix(col,${lin(P.rayTop)},step(p.x,-.97)+step(1.,p.x)*step(.15,span)*step(span,.55));
 diffuseColor.rgb=col*vCsTint${lit?'':'*csBand(vVeilN)'};
}`;
export const COMIC_RAY_VERTEX=`
vCsLocal=transformed;vCsNy=normal.y;
#ifdef USE_INSTANCING_COLOR
vCsTint=instanceColor;
#else
vCsTint=vec3(1.);
#endif
`;
/**
 * The Explore zones' fish and jellies (zoneLife.ts, the shared instanced material): a tail wag travelling to the tail for fish
 * (`aCsWag` > 0: the weight along the body), a bell pulse and tentacle sway for jellies (`aCsWag` < 0), each instance out of phase,
 * scaled by the turtle control (uStCtl.x, 0 at the hot tiers / reduced motion). Turtles carry no aCsWag (0): untouched.
 */
export const COMIC_ZONE_VERTEX=`
{float csPh=fract(float(gl_InstanceID)*.618)*6.2832,csK=uStCtl.x;vCsWag=aCsWag;
 if(aCsWag>0.)transformed.z+=csK*aCsWag*aCsWag*.08*sin(uStTime*7.+csPh-transformed.x*5.);
 else if(aCsWag<0.){float pu=sin(uStTime*2.2+csPh);transformed.xz*=1.+csK*.08*pu*smoothstep(-.1,.15,transformed.y);
  transformed.x+=csK*.05*sin(uStTime*1.6+csPh-transformed.y*4.)*smoothstep(-.02,-.5,transformed.y);}}`;
/** Jelly rim glow (fragment): a soft pink-white glow where the bell turns away from the eye (reads as a translucent bell). */
export const COMIC_ZONE_FRAG=`
if(vCsWag<0.){float csF=abs(dot(normalize(cameraPosition-vVeilW),normalize(vVeilN)));diffuseColor.rgb=mix(diffuseColor.rgb*.85,${lin(P.jellyRim)}*1.15,smoothstep(.6,.15,csF)*.9);diffuseColor.rgb+=${lin(P.jellyRim)}*.25*smoothstep(.3,.05,csF);}`;

/** Repaint a comic geometry's body (vertices [from, to)) to the white body marker, keeping near-black paint (mouth, eyes). */
export function markBody(g:T.BufferGeometry,from:number,to:number,fin?:string,finFrom=to,finTo=g.getAttribute('position').count):T.BufferGeometry{
 const c=g.getAttribute('color') as T.BufferAttribute,f=fin?new T.Color(fin):null;
 for(let i=from;i<to;i++){const l=c.getX(i)+c.getY(i)+c.getZ(i);if(l>.03)c.setXYZ(i,1,1,1);}
 if(f)for(let i=finFrom;i<finTo;i++)c.setXYZ(i,f.r,f.g,f.b);
 c.needsUpdate=true;return g;
}
/** The per-vertex wag weights for the zone fish (0 at the head, 1 at the tail tip; the fish faces -x) and the jelly marker (-1). */
export function zoneWag(g:T.BufferGeometry,kind:'fish'|'jelly'):T.BufferGeometry{
 const p=g.getAttribute('position') as T.BufferAttribute,a=new Float32Array(p.count);
 g.computeBoundingBox();const bb=g.boundingBox!,len=Math.max(1e-4,bb.max.x-bb.min.x);
 for(let i=0;i<p.count;i++)a[i]=kind==='jelly'?-1:Math.max(.001,(p.getX(i)-bb.min.x)/len);
 g.setAttribute('aCsWag',new T.BufferAttribute(a,1));
 const n=g.getAttribute('normal');if(!g.index&&n&&p.count%3===0)(n.array as Float32Array).set(smoothNormals(p.array as ArrayLike<number>,.2));// round shading under the bands (no facets)
 return g;
}
/** Turtle paint for the look (seaTurtle.ts): cleaner, more saturated greens and creams, seams kept dark (same vertices). */
export function comicTurtlePaint(g:T.BufferGeometry):T.BufferGeometry{
 const c=g.getAttribute('color') as T.BufferAttribute;if(!c)return g;const k=new T.Color(),hsl={h:0,s:0,l:0};
 for(let i=0;i<c.count;i++){k.fromBufferAttribute(c,i);k.getHSL(hsl);if(hsl.l<.1)continue;
  const h=hsl.h*360,green=h>40&&h<110;k.setHSL((green?Math.min(hsl.h*360+14,108):h)/360,Math.min(.72,hsl.s*1.35+.05),Math.min(.82,hsl.l*(green?1.08:1.04)));c.setXYZ(i,k.r,k.g,k.b);}
 c.needsUpdate=true;return g;
}
