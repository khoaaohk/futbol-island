/**
 * What the water does to light, in one place: every material under the sea includes WATER_GLSL and ends with `inWater(colour, place)`.
 * The colour of the water, the fading with distance and depth, the sun rays (worked out inside the fading: no extra pass, no sheets of
 * glass in the air) and the light nets on whatever the sun reaches. Local metres: y = 0 is the water line, depth = -y.
 */
import * as T from 'three';
import {ISLE_HOURS,ISLE_SUN} from './isleHours';
import {NET_GLSL} from './deepLight';

/** Towards the light under water: the island's own sun or moon, its slant bent by the water (1.333), so the rays below lean away from the one you see above. */
const slant=(elev:number)=>{const s=Math.cos(elev*Math.PI/180)/1.333,t=s/Math.sqrt(1-s*s),l=Math.hypot(...ISLE_SUN);return new T.Vector3(ISLE_SUN[0]/l*t,1,ISLE_SUN[1]/l*t);};
export const SUN=slant(ISLE_HOURS.day.elev).normalize();
/** How far you see (m): past it everything is the colour of the water, so pieces arrive out of the blue. */
export const SIGHT=66;
const lin=(h:string)=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b);};
export type Hour='day'|'sunset'|'night';
export const HOURS:readonly Hour[]=['day','sunset','night'];
type Isle={[k in 'low'|'mid'|'zenith'|'sun'|'shade'|'deep'|'body'|'shallow']:T.Vector3};
const mx=(a:T.Vector3,b:T.Vector3,k:number,r=1,g=r,l=r)=>a.clone().lerp(b,k).multiply(new T.Vector3(r,g,l)),of=(a:T.Vector3,r:number,g=r,l=r)=>mx(a,a,0,r,g,l);
/** The water for an eye at the top, 12 m, 29 m and 60 m down (the last row is only for the deep places of Dec 25 2026: an eye 45 m down over 50 m of water; higher up nothing changed): straight ahead (away from the sun), up, down, what the low light adds towards the sun, the glow round it, the rays. All of it is
 *  mixed out of the island's own colours of that hour (ISLE_HOURS), so above and below are always the same time of day. By day turquoise, by night the moon's blue; in the evening
 *  the water is the island's clear deep teal, bluer the deeper you are, with a breath of violet only far down; the gold and the rose are the light's: the rays, the net, the glow round the sun, the
 *  underside of the surface (rose laid evenly over turquoise is grey: it made everything far off mauve; coordinator, Dec 25 2026). */
const DEPTHS=[0,12,29,60] as const;
const MIX:Record<Hour,(c:Isle)=>T.Vector3[][]>={
 day:c=>[[mx(c.body,c.shallow,.08,1.05),mx(c.shallow,c.body,.42,1.10),mx(c.body,c.deep,.55),mx(c.shallow,c.sun,.30,.11,.31,.35),of(c.sun,1),mx(c.shallow,c.sun,.44,1.30)],
  [mx(c.body,c.deep,.36,.98),mx(c.body,c.shallow,.24,1.02),mx(c.body,c.deep,.80),of(c.shallow,.13,.30,.34),mx(c.sun,c.low,.5),mx(c.shallow,c.sun,.40,1.20)],
  [mx(c.body,c.deep,.84,.90),mx(c.body,c.deep,.35,1.10),of(c.deep,.72),of(c.shallow,.12,.25,.28),of(c.low,.6),mx(c.shallow,c.low,.45,1.05)],
  [of(c.deep,.70,.72,.80),mx(c.body,c.deep,.60,.86),of(c.deep,.46,.46,.54),of(c.shallow,.07,.16,.20),of(c.low,.4),mx(c.shallow,c.low,.45,.80)]],
 sunset:c=>[[mx(c.body,c.shallow,.12,.52,.52,.60),mx(c.shallow,c.body,.40,1.06),mx(c.body,c.deep,.50,.55,.46,.54),mx(c.sun,c.mid,.45,.075),of(c.sun,1),mx(c.low,c.sun,.30,1.46,1.80,2.60)],
  [mx(c.body,c.deep,.42,.60,.52,.62),mx(c.body,c.shallow,.30,.96),mx(c.deep,c.zenith,.10,.60,.62,.56),mx(c.sun,c.mid,.60,.05),mx(c.sun,c.mid,.35),mx(c.low,c.mid,.12,1.36,1.62,2.10)],
  [mx(c.deep,c.zenith,.16,.62,.60,.58),mx(c.body,c.deep,.50,.84),mx(c.deep,c.zenith,.22,.38),mx(c.mid,c.zenith,.35,.04),of(c.mid,.55),mx(c.low,c.mid,.50,1.02,1.45,1.80)],
  [mx(c.deep,c.zenith,.20,.46,.44,.48),mx(c.body,c.deep,.62,.64),mx(c.deep,c.zenith,.26,.27),mx(c.mid,c.zenith,.35,.026),of(c.mid,.38),mx(c.low,c.mid,.50,.80,1.14,1.42)]],
 night:c=>[[mx(c.body,c.deep,.60,.64,.44,.68),mx(c.shallow,c.body,.25,.29,.31,.50),of(c.deep,.62,.45,.66),of(c.sun,.07,.14,.17),of(c.sun,.9),of(c.sun,.62,.92,1.05)],
  [mx(c.body,c.deep,.72,.54,.35,.56),mx(c.shallow,c.body,.5,.29,.26,.42),of(c.deep,.46,.34,.48),of(c.sun,.05,.10,.13),of(c.sun,.6),of(c.sun,.56,.86,1.)],
  [of(c.deep,.46,.30,.46),of(c.body,.40,.21,.34),of(c.deep,.28,.21,.29),of(c.sun,.03,.065,.08),of(c.sun,.3),of(c.sun,.46,.74,.90)],
  [of(c.deep,.35,.225,.37),of(c.body,.31,.16,.27),of(c.deep,.21,.155,.23),of(c.sun,.022,.048,.06),of(c.sun,.2),of(c.sun,.36,.60,.74)]]};
/** The light on things. key: the sun or the moon; above / below: the light from all round, out of the island's shade and the water (up, ahead, down) and a little of its own; fill: the light close to
 *  you, times what it is by day; all: everything; fog: what a metre of water takes of red, green and blue; ray: the shafts; bio: how much more the living lamps shine; lit / dim: pale sand in the light and in the shade. */
type Light={key:V3;above:[number,number,number,number,number,number];below:[number,number,number,number];fill:V3;all:V3;fog:V3;ray:number;bio:number;lit:V3;dim:V3};type V3=[number,number,number];
export const LIGHT:Record<Hour,Light>={
 day:{key:[1.98,1.67,1.30],above:[.16,.18,.17,.36,.30,.25],below:[.06,.50,.20,.02],fill:[1.05,1.05,1.05],all:[1.22,1.22,1.22],fog:[.046,.023,.0185],ray:.98,bio:0,lit:[1.28,1.11,1.01],dim:[1.16,1.07,1.02]},
 sunset:{key:[1.98,1.17,.74],above:[.11,.27,.10,.24,.16,.125],below:[.06,.60,.20,.02],fill:[.96,.92,.92],all:[1.22,1.22,1.22],fog:[.039,.027,.021],ray:.86,bio:.25,lit:[1.29,1.19,1.10],dim:[1.26,1.18,1.16]},
 night:{key:[1.20,1.34,1.52],above:[.30,.22,.28,.068,.080,.106],below:[.12,.40,.50,.03],fill:[.16,.25,.49],all:[.44,.60,.95],fog:[.044,.026,.0195],ray:.70,bio:.95,lit:[.49,.495,.47],dim:[.34,.47,.66]},
};
const rowsOf=(h:Hour)=>{const I=ISLE_HOURS[h],c=Object.fromEntries(Object.entries(I).filter(([k])=>k!=='elev').map(([k,v])=>[k,lin(v as string)])) as Isle,L=LIGHT[h],[s,u,a,...e]=L.above,[S,D,A,E]=L.below,all=new T.Vector3(...L.all),add=(o:T.Vector3,v:T.Vector3,k:number)=>o.addScaledVector(v,k);
 return MIX[h](c).map((r,i)=>({d:DEPTHS[i] as number,a:r[0],v:[...r,add(add(add(new T.Vector3(...e),c.shade,s),r[1],u),r[0],a).multiply(all),add(add(add(new T.Vector3(E,E,E),c.shade,S),r[2],D),r[0],A).multiply(all)]}));};
const KEYS=Object.fromEntries(HOURS.map(h=>[h,rowsOf(h)])) as Record<Hour,{d:number;a:T.Vector3;v:T.Vector3[]}[]>,LEAN=Object.fromEntries(HOURS.map(h=>[h,slant(ISLE_HOURS[h].elev)])) as Record<Hour,T.Vector3>;
/** Which hour it is: from one to the next, how far (0..1). */
export type HourMix={from:Hour;to:Hour;k:number};
export const NOON:HourMix={from:'day',to:'day',k:1};
export function waterUniforms(){return {
 uCam:{value:new T.Vector3()},uTime:{value:0},uTex:{value:null as T.Texture|null},uCarpet:{value:null as T.Texture|null},uSwell:{value:null as T.Texture|null},uSunDir:{value:SUN.clone()},uSlant:{value:new T.Vector2(SUN.x/SUN.y,SUN.z/SUN.y)},
 uAhead:{value:new T.Vector3()},uUp:{value:new T.Vector3()},uDown:{value:new T.Vector3()},uGlow:{value:new T.Vector3()},/** What the low light adds to the water towards the sun; the colour of the rays; the light on things from above and from below; what a metre of water takes; pale sand in the light and in the shade; how deep the rays reach their full light, and how far over the sand they are gone. */uSide:{value:new T.Vector3()},uRayC:{value:new T.Vector3()},uAbove:{value:new T.Vector3()},uBelow:{value:new T.Vector3()},uFog:{value:new T.Vector3(...LIGHT.day.fog)},uSandLit:{value:new T.Vector3(...LIGHT.day.lit)},uSandDim:{value:new T.Vector3(...LIGHT.day.dim)},uEnds:{value:new T.Vector4(1/3,1/4.3,-30.3,0)},uRay:{value:1},/** The water you look towards: which way the floor falls (x, z), and what is added to its colour that way (taken off the other way: paler to the shore, bluer out to sea). */uOutDir:{value:new T.Vector2(1,0)},uOutCol:{value:new T.Vector3()},uSheet:{value:new T.Vector4(0,0,1,.12)},uRayAt:{value:[0,1,2].map(()=>new T.Vector2())},uLensQ:{value:new T.Vector2()},uDiver:{value:new T.Vector3(0,-99,0)},/** How wide you are: soft plants bend away from that far (1 = a swimmer). */uPush:{value:1},uSight:{value:SIGHT},uLampAt:{value:new T.Vector4(0,-99,0,0)},uLampCol:{value:new T.Vector3(.10,.55,.75)},
 /** Where the submarine's lamp falls (x, y, z, how tight) and its light; its soft shade on the sand (x, floor y, z, how dark). */
 uPool:{value:new T.Vector4(0,-99,0,.04)},uPoolCol:{value:new T.Vector3()},uShade:{value:new T.Vector4(0,-99,0,0)},/** Of the range the plants were dealt for, how much is grown in (field.ts). */uReach:{value:1},/** The full models take over at this share of their distance: it glides, so none changes its shape at a stroke (field.ts, morph.ts). */uFine:{value:1},/** The submarine afloat: x, z, yaw, how much (foam round its hull). */uFloat:{value:new T.Vector4(0,0,0,0)},/** The sonar's ring: middle and how far it has run; its light (0 = none). */uPing:{value:new T.Vector4(0,-99,0,0)},uPingCol:{value:new T.Vector3()},
 /** The time of day: the sun's or moon's own colour on things, the light from all round, how much the living lamps gain in the dark. */uLightC:{value:new T.Vector3(...LIGHT.day.all)},/** For the skin of the diver (deepLight.ts). */uSides:{value:new T.Vector2(.90,.80)},uThru:{value:0},/** y of the sand under you (light it throws back). */uFloor:{value:-30},/** The painted reef on the sand (lib/surf/reefPaint.ts). */uReefTop:{value:null as T.Texture|null},/** The same without `all`: the skin of the diver has its own text (deepLight.ts). */uSkinKey:{value:new T.Vector3(...LIGHT.day.key)},uKey:{value:new T.Vector3(...LIGHT.day.key)},uFill:{value:new T.Vector3(1,1,1)},uBio:{value:0},
};}
export type WaterUniforms=ReturnType<typeof waterUniforms>;
/** The water's colours for an eye `depth` metres down (above the water: the bright sea seen from the air) at that time of day. */
const M0=new T.Vector3();
/** How blue the water of a place is, as a depth in MOOD: pale aqua over the beach's sand, turquoise over the shelf, azure over 20 m, blue over the Trench. */
export const shadeOf=(floor:number)=>floor*.42+.07*Math.max(0,floor-14)**2;
/** What the place adds: `shade` = shadeOf the floor under the lens, `more` = how much more it is some 45 m further out, that way (x, z). */
export type Offing={shade:number;more:number;x:number;z:number};
/** The row of MOOD for a lens so deep at such a place: near the top even the Trench is no darker than azure. */
export const rowOf=(depth:number,shade:number)=>Math.max(depth,Math.min(shade,10+Math.max(0,depth)*1.1));
const M1=[new T.Vector3(),new T.Vector3()];
const aheadAt=(hour:Hour,d:number,o:T.Vector3)=>{const R=KEYS[hour];let i=0;while(i<R.length-2&&d>R[i+1].d)i++;const a=R[i],b=R[i+1];return o.lerpVectors(a.a,b.a,Math.max(0,Math.min(1,(d-a.d)/(b.d-a.d))));};
export function setMood(U:WaterUniforms,lens:number,h:HourMix=NOON,off?:Offing){const depth=off&&lens>0?rowOf(lens,off.shade):lens,L=U.uOutCol.value.set(0,0,0);
 if(off&&lens>0&&off.more>.05){U.uOutDir.value.set(off.x,off.z);const far=rowOf(lens,off.shade+off.more),near=rowOf(lens,Math.max(0,off.shade-off.more));for(const [hour,k] of [[h.from,1],[h.to,h.k]] as const)if(k>0)L.lerp(aheadAt(hour,far,M1[0]).sub(aheadAt(hour,near,M1[1])).multiplyScalar(.5),k);}
 const out=[U.uAhead,U.uUp,U.uDown,U.uSide,U.uGlow,U.uRayC,U.uAbove,U.uBelow];
 for(const [hour,k] of [[h.from,1],[h.to,h.k]] as const){if(k<=0)continue;const R=KEYS[hour];let i=0;while(i<R.length-2&&depth>R[i+1].d)i++;const a=R[i],b=R[i+1],q=Math.max(0,Math.min(1,(depth-a.d)/(b.d-a.d)));for(let n=0;n<8;n++)out[n].value.lerp(M0.lerpVectors(a.v[n],b.v[n],q),k);}
 const A=LIGHT[h.from],B=LIGHT[h.to],m=(a:number,b:number)=>a+(b-a)*h.k,to=(u:{value:T.Vector3},a:V3,b:V3)=>u.value.set(m(a[0],b[0]),m(a[1],b[1]),m(a[2],b[2]));
 to(U.uSkinKey,A.key,B.key);to(U.uFill,A.fill,B.fill);to(U.uLightC,A.all,B.all);U.uKey.value.multiplyVectors(U.uSkinKey.value,U.uLightC.value);to(U.uFog,A.fog,B.fog);to(U.uSandLit,A.lit,B.lit);to(U.uSandDim,A.dim,B.dim);U.uBio.value=m(A.bio,B.bio);
 /* in shallow water the rays are short: full a little under the surface, gone before the sand */{const f=Math.max(1.5,-U.uFloor.value);U.uEnds.value.set(1/Math.min(3.6,f*.24),1/(Math.min(6,f*.42)+.3),U.uFloor.value-.3,0);}
 const s=U.uSunDir.value.lerpVectors(LEAN[h.from],LEAN[h.to],h.k).normalize();U.uSlant.value.set(s.x/s.y,s.z/s.y);
 U.uRay.value=(lens<0?0:Math.min(1,lens*.8+.25)*Math.max(.42,1-lens/58))*m(A.ray,B.ray);
}
/** Turns the sheets of sun rays to the eye: `f` = where it looks. */
const R1=new T.Vector3(),N1=new T.Vector3();
export function setBeams(U:WaterUniforms,f:T.Vector3){R1.set(-f.z,0,f.x).normalize();N1.crossVectors(R1,U.uSunDir.value).normalize();let k=N1.dot(f);if(k<0){N1.negate();k=-k;}const w=Math.max(.25,k),c=U.uCam.value,s=U.uSlant.value,t=U.uTime.value,x=c.x-s.x*c.y,z=c.z-s.y*c.y,wrap=(v:number)=>v-Math.floor(v);U.uSheet.value.set(N1.x/w,N1.y/w,N1.z/w,.12/w);U.uLensQ.value.set(x,z);RAY_LAYERS.forEach(([,,f],i)=>U.uRayAt.value[i].set(wrap(x*f+t*.0034),wrap(z*f-t*.0024)));}
/** `rays` = how many layers of sun rays a pixel looks up (3, 2 or 0). */
/** The layers of rays: sheets so many metres before the lens [metres, how strong, how fine]. Each sheet holds the sun's own direction, so a beam stays one long straight beam (uSheet: its normal, over how nearly you look along it; setBeams).
 *  Where the light of a place on a sheet comes through the water line is one point for the lens (uRayAt: ready for each layer, folded once a picture) and one way from it, the same for all three (`rayWay`): each layer only goes a different
 *  length along it. So a pixel works out one way and looks up its layers; how strong each is there (how far off the thing is, how deep the sheet, the groups where the waves let the sun through) changes slowly: the floor and all
 *  that stands on it have it from their corners (vRay). Worked out in every pixel it was 8 % of the drawing time (Dec 25 2026). */
export const RAY_LAYERS=[[6,.19,.165],[14,.42,.078],[29,.56,.036]] as const;
const three=(i:number)=>RAY_LAYERS.map(l=>+(l[i] as number)),v3=(a:number[])=>`vec3(${a.map(n=>n.toFixed(5)).join()})`;
/** The way from the lens's own point, over what `vRay.w` says (the way itself is vNetQ less the lens's own point, uLensQ); how strong the layers are up to a thing `v` away. A beam begins softly under the bright skin of the water, pales with depth and is gone before the sand; beams stand in groups, swaying a little with the swell. */
const RAY_WAY=/* glsl */`uniform vec4 uSheet,uEnds;
vec3 rayWay(vec3 v,float L){return vec3(v.xz-uSlant*v.y,max(dot(v,uSheet.xyz),L*uSheet.w));}
vec3 rayWeights(vec3 v,vec3 e,float L){vec3 y=uCam.y+v.y/e.z*${v3(three(0))},a=clamp(-y*uEnds.x,0.,1.)*clamp((y-uEnds.z)*uEnds.y,0.,1.),far=clamp(e.z*${v3(three(0).map(t=>1/(t*.55)))}-1.27273,0.,1.),h=1.+y*.01;a*=a*(3.-2.*a);a.x*=clamp(1.-8.*v.y/L,0.,1.);/* the nearest ends where you look up */far*=far*(3.-2.*far);
 vec2 w=e.xy/e.z,c=uCam.xz-uSlant*uCam.y;vec3 x=c.x+w.x*${v3(three(0))},z=c.y+w.y*${v3(three(0))},s=clamp((sin(x*.31+1.7*sin(z*.19)+uTime*.07)+.5)*.90909,0.,1.);
 return ${v3(three(1))}*uRay*a*far*h*h*(.35+.65*s*s*(3.-2.*s));}
`;
/** The looks into the picture of the clouds, one for each layer. `lod`: for a corner shader, which has to say how fine. */
const LAYERS=(rays:number,lod=false)=>/* glsl */`uniform vec2 uRayAt[3];
float beam(vec2 t){float m=max(0.,t.y+t.x*.05-.45)*3.5;m*=m;return m/(1.+.90*m);}
float layers(vec2 w,vec3 k){float r=0.;
${RAY_LAYERS.slice(0,rays).map(([t,,s],i)=>` if(k[${i}]>.002)r+=k[${i}]*beam(${lod?'textureLod':'texture2D'}(uTex,uRayAt[${i}]+w*${(t*s).toFixed(4)}${lod?',0.':''}).rg);`).join('\n')}
 return min(r,.75);}
`;
/** In the pixel: `sunRays(v)` = the rays between the lens and a thing that way and so far off. */
const raysPixel=(rays:number,soft:Soft)=>!rays?'':soft==='beam'?'float sunRays(){return vBeam.x;}\n':LAYERS(rays)+(soft?'uniform vec2 uLensQ;float sunRays(){return vRay.x+vRay.y+vRay.z>.002?layers((vNetQ.xy-uLensQ)/vRay.w,vRay.xyz):0.;}\n':RAY_WAY+'float sunRays(vec3 v){float L=length(v);vec3 e=rayWay(v,L);return layers(e.xy/e.z,rayWeights(v,e,L));}\n');
/** How a thing gets its light: false = all of it in the pixel; true = what changes slowly from its corners; 'beam' = the rays too (plants: a beam is wider than their corners are apart, and with so many small triangles each of their pixels is worked out several times: the rays on them were 5 % of the drawing time). */
type Soft=boolean|'beam';
/** What changes slowly over a surface is worked out at its corners and not in every pixel: how far down the light has come, the wide fields of light and shade, where the net of light lies, how much of it the water swallows on the way to the eye and the blue it puts there instead.
 *  For the floor and all that stands on it (most of every picture): `LIGHT_CORNER` goes into the vertex shader and `corner(p, dark)` is called there (dark = 1: close to the glass it goes dark and frames the picture); WATER_GLSL(rays, true) reads it. */
const LIGHT_VARY=(beam:boolean)=>beam?'varying vec4 vSun;varying vec3 vAmb,vKeep,vBlue;varying vec2 vBeam;':'varying vec4 vFade,vNetQ,vDim,vRay;varying vec3 vKeep,vBlue;';
/** The water itself in one direction: turquoise light above, the far water ahead, the deep below, the low light on the side of the sun. */
export const TINT=`vec3 waterTint(vec3 d){vec3 c=mix(uAhead+uOutCol*dot(d.xz,uOutDir),uUp,smoothstep(0.,.44,d.y));c=mix(c,uDown,smoothstep(0.,.7,-d.y));
 float s=dot(d,uSunDir),side=.5+.5*s,g=max(s,0.);g*=g;return c+uSide*(side*side*(1.-.72*smoothstep(.10,.55,d.y)))+uGlow*(g*.06+g*g*g*g*.42);}`;
const WET='float w=uCam.y>0.?L*clamp(-p.y/max(uCam.y-p.y,.001),0.,1.):L;',KEEP='exp(-max(0.,w-2.)*uFog)*(1.-smoothstep(uSight*.66,uSight*.97,w))';
const FADE='exp(p.y*vec3(.037,.027,.015))',NET_AT='(.86+.14/(fade.x*fade.y*fade.z))',BOUNCE='exp(-max(0.,p.y-uFloor)*.30)';
/** The lamp, the submarine's light, the sonar: only while there is one. */
const LAMPS=(l:string)=>`if(uLampCol.b>.004){vec3 g=p-uLampAt.xyz;${l}+=uLampCol*exp(-dot(g,g)*uLampAt.w)*(.8+.2*sin(uTime*1.3+p.x*.4))*ao;}
 if(uPoolCol.g>.004){vec3 g=p-uPool.xyz;${l}+=uPoolCol*exp(-dot(g,g)*uPool.w)*ao;}
 if(uPingCol.g>.004){float e=distance(p,uPing.xyz)-uPing.w;${l}+=uPingCol*(exp(-e*e*2.2)+.30*step(e,0.)*exp(e*.45));}`;
/** `field(place)` and `broad(place on the floor)`: how much of the sun gets through the waves there. */
export const SHADES=`${NET_GLSL.slice(NET_GLSL.indexOf('float field('))}
// the wide shade of the swell and of the clouds over it (40 to 70 m): the light lies in pools, not in one even net to the horizon
float broad(vec2 q){return smoothstep(-.55,.60,sin(q.x*.105+1.6*sin(q.y*.071)+uTime*.05)*cos(q.y*.087-uTime*.04)+.35*sin(q.x*.041-q.y*.053));}
`;
const cornerOf=(beam:boolean,rays=2)=>/* glsl */`${LIGHT_VARY(beam)}uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uSide,uFog,uOutCol,uKey${beam?',uAbove,uBelow,uFill,uLampCol,uPoolCol,uPingCol;uniform vec4 uLampAt,uPool,uPing':''};uniform vec2 uSlant,uOutDir;uniform float uFloor,uSight,uRay;
${TINT}
${RAY_WAY}${beam?'uniform sampler2D uTex;'+LAYERS(rays,true):''}
${SHADES}void corner(vec3 p,float dark){vec3 fade=${FADE},v=p-uCam;float L=max(length(v),.01);${WET}
 vKeep=${KEEP};vBlue=waterTint(v/L)*(1.-vKeep);vKeep*=mix(1.,mix(.50,1.,smoothstep(1.2,4.6,L)),dark);vec2 q=p.xz-uSlant*p.y;float b=broad(q),sun=field(p)*(.60+.60*b);${beam?'':'vFade=vec4(uKey*fade*sun,sun);'}float net=exp(p.y*.085)*${NET_AT}*(.58+.86*b),near=exp(-L*.055)*(1.-fade.r);
 ${beam?`/* a plant has written which way it faces (vN) and its shade (vS.y) before */float ao=vS.y,y=normalize(vN).y,s=.35+.65*ao;vSun=vec4(uKey*fade*(sun*s),1.97*net);vAmb=(mix(uBelow,uAbove,.3536)+vec3(.66,.47,.43)*(.38+.62*uFill)*(near*(.78+.22*y)))*ao+uKey*fade*vec3(.52,.40,.24)*(max(0.,.35-y)*${BOUNCE}*s);
 ${LAMPS('vAmb')}`:`vNetQ=vec4(q,vec2(sin(q.y*.9+uTime*.9),cos(q.x*.8-uTime*.8))*.10);vDim=vec4(net,${BOUNCE}/sun,near,smoothstep(8.,36.,L));`}vec3 e=rayWay(v,L),k=L>4.?rayWeights(v,e,L):vec3(0.);${beam?'vBeam=vec2(L>4.?layers(e.xy/e.z,k):0.,exp(p.y*.06));/* the second: how much light still comes through thin things so deep */':'vRay=vec4(k,e.z);'}}
`;
/** For the floor and single large things; for plants (`rays` layers). */
export const LIGHT_CORNER=cornerOf(false),plantCorner=(rays:number)=>cornerOf(true,rays);
/** The big sea's net of light (its picture: paint.ts, `wide`): two layers slide over each other, and where the soft clouds of the same two looks lie it is strong, between them nearly gone. Its mean is .62: what the ground gets where the net is no longer drawn. */
const wideNet=(at:string)=>/* glsl */`float lightNet(vec3 p){${at}
 vec2 a=texture2D(uTex,(q+wob)*.150+uTime*vec2(.0092,.0057)).rg,c=texture2D(uTex,(q.yx-wob)*.118+vec2(.37,.11)-uTime*vec2(.0066,.0084)).rg;
 return (dot(vec2(a.r,c.r),vec2(a.r,c.r))*3.12+a.r*c.r*4.14)*(.35+1.05*smoothstep(.72,1.28,a.g+c.g));}
`,NEAR=NET_GLSL.slice(NET_GLSL.indexOf('/** Things close to the glass'),NET_GLSL.indexOf('/** The waves let the sun through')),
 SOFT_NET=wideNet('vec2 q=vNetQ.xy,wob=vNetQ.zw;')+NEAR,OPEN_NET=wideNet('vec2 q=p.xz-uSlant*p.y,wob=vec2(sin(q.y*.9+uTime*.9),cos(q.x*.8-uTime*.8))*.10;').replace(/;}\n$/,'*exp(p.y*.085);}\n')+NET_GLSL.slice(NET_GLSL.indexOf('/** Things close to the glass'));
/** `lamps` = false: for what no lamp reaches. The three questions whether one is lit cost the floor 4 % of the drawing time with none lit (Dec 25 2026). */
export const WATER_GLSL=(rays=3,soft:Soft=false,lamps=true)=>/* glsl */`${soft?LIGHT_VARY(soft==='beam'):''}
uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uSide,uRayC,uAbove,uBelow,uFog,uDiver;uniform float uTime,uRay,uSight;uniform vec4 uLampAt,uPool,uPing;uniform vec3 uLampCol,uPoolCol,uPingCol,uKey,uFill,uLightC;uniform float uFloor;uniform vec2 uSlant,uOutDir;uniform vec3 uOutCol;uniform sampler2D uTex;
${TINT}
${raysPixel(rays,soft)}// A faint ray is lit water, a strong one the sun's own gold (straight from teal to gold everything between was a dusty grey). The ground and the water behind it have to do the same, or the far ground shows its edge.
vec3 rayed(vec3 c,float r){return mix(c,mix(uUp,uRayC,min(r*2.4,1.)),r);}
vec3 inWater(vec3 col,vec3 p){
 ${soft?'col=col*vKeep+vBlue;':''}${soft?'':`vec3 v=p-uCam;float L=length(v);vec3 d=v/L;${WET}vec3 keep=${KEEP};col=col*keep+waterTint(d)*(1.-keep);`}
 ${rays?`col=rayed(col,sunRays(${soft?'':'v'}));`:''}
 return col;}
${soft==='beam'?SOFT_NET.replace('vec2 q=vNetQ.xy,wob=vNetQ.zw;','vec2 q=p.xz-uSlant*p.y,wob=vec2(0.);'):soft?SOFT_NET:OPEN_NET}
/** The duck dive's key, fill, bounce and net; and what only the deep has: the lamp, the submarine's pool of light, the sonar, a little light the diver brings along. */
float gNet=0.,gSun=1.,gNl=0.;
${soft==='beam'?/* glsl */`vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 /* A plant is many small triangles whose pixels are worked out several times, so its corners do all that they can: the light from all round, the sand's, the lamps' (vAmb), the sun as it arrives (vSun) and how much of its net. Here only what a bump or a ripple changes. */
 float nl=gNl=dot(n,uSunDir),y=n.y,w=smoothstep(8.,36.,distance(p,uCam));
 vec3 l=vAmb+(uAbove-uBelow)*(y*(.5+.1465*y)*ao)+vSun.rgb*(smoothstep(-.40,.95,nl)*(.36+(w<.99&&nl>-.25?mix(lightNet(p),.62,w):.62)*vSun.w*smoothstep(-.25,.35,nl)));
`:soft?/* glsl */`vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 /* The same sum as below, folded: the sun as it arrives here (its colour, how much the water and the swell let through) comes from the corners, and what hangs only on the hour stands outside. Plants are many small triangles whose pixels are worked out several times: this sum was 12 % of the drawing time on them alone. */
 float nl=gNl=dot(n,uSunDir),y=n.y;gSun=vFade.w;gNet=(vDim.w<.99&&nl>-.25?mix(lightNet(p),.62,vDim.w):.62)*vDim.x;
 vec3 l=(mix(uBelow,uAbove,.3536)+(uAbove-uBelow)*(y*(.5+.1465*y))+vec3(.66,.47,.43)*(.38+.62*uFill)*(vDim.z*(.78+.22*y)))*ao
  +vFade.xyz*((.35+.65*ao)*(smoothstep(-.40,.95,nl)*(.36+1.97*gNet*smoothstep(-.25,.35,nl))+vec3(.52,.40,.24)*(max(0.,.35-y)*vDim.y)));
`:/* glsl */`vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 float nl=dot(n,uSunDir),b=smoothstep(-.40,.95,nl),up=n.y*.5+.5;/* the sun's warm light turns white, then sky blue on its way down: never green */vec3 fade=${FADE},sun=uKey*fade*(gSun=field(p));/* a little of the net still plays on the deepest sand */gNet=lightNet(p)*${NET_AT};
 vec3 l=mix(uBelow,uAbove,up*sqrt(up))*ao;
 l+=sun*b*(.36+1.97*gNet*smoothstep(-.25,.35,nl))*mix(ao,1.,.35);
 l+=uKey*fade*vec3(.52,.40,.24)*(max(0.,.35-n.y)*${BOUNCE})*(.35+.65*ao);
 l+=vec3(.66,.47,.43)*(.38+.62*uFill)*((exp(-distance(p,uCam)*.055)*(1.-fade.r)))*(.45+.55*max(n.y*.4+.6,0.))*ao;
`} ${soft==='beam'||!lamps?'':LAMPS('l')}
 vec3 c=alb*l;return max(vec3(0.),mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.18));}
#include <common>
`.replace('#include <common>','');
/** The tone of pale sand `deep` metres down; `lit` = how much of the sun or the moon reaches it there (0..1). Cream in blue light is grey: so what lies in the light keeps its cream all the way down, and what lies in the shade takes the water's blue; near the top the shade is the same sand, only darker
 *  (it was brown there). In the evening both take back most of the sun's orange: the sand is a soft peach, not orange with violet between (owner, Dec 25 2026). */
export const SAND_GLSL=`uniform vec3 uSandLit,uSandDim;
vec3 sandTone(float deep,float lit){return mix(mix(uSandLit*.98,uSandDim*(1.+vec3(.005,.004,0.)*deep),clamp(deep*.1-.2,0.,1.)),uSandLit*vec3(1.+.004*deep,1.+.003*deep,1.-.003*deep),lit);}
`;
/** Sand and corals in the shallows: a metre or two down the net of light burnt out to white by day and glared at sunset (42 and 50 % of the ground at the East Beach was clipped). A little less light there, and what is still brighter than the glass can show bends over: half with its colour kept (or the sand turns salmon and the net dull), half each colour by itself (or it turns green). Used after lightUp. */
export const SOFT_TOP_GLSL=`vec3 softTop(vec3 l,float deep){if(deep<4.6)l*=mix(.60,1.,smoothstep(.8,4.6,deep));vec3 e=max(vec3(0.),l-.80);float k=max(l.r,max(l.g,l.b));if(k<=.80)return l;float h=k-.80;
 return mix(l-e+e/(1.+e*2.1),l*(1.-(h-h/(1.+h*1.5))/max(k,.8)),.5);}
`;
/** Every shader writes its light in linear numbers; this ends it: a soft shoulder (nothing burns out) and the screen's own curve. */
export const FINISH=/* glsl */`gl_FragColor.rgb=gl_FragColor.rgb*(1.+gl_FragColor.rgb*.12)/(1.+gl_FragColor.rgb*.30);
#include <colorspace_fragment>
`;
export const glColor=(h:string)=>{const v=lin(h);return `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;};
