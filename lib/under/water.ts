/**
 * What the water does to light, in one place: every material under the sea includes WATER_GLSL and ends with `inWater(colour, place)`.
 * The colour of the water, the fading with distance and depth, the sun rays (worked out inside the fading: no extra pass, no sheets of
 * glass in the air) and the light nets on whatever the sun reaches. Local metres: y = 0 is the water line, depth = -y.
 */
import * as T from 'three';
import {SEA_HOURS} from '../graphics/seaHours';
import {NET_GLSL,TINT_GLSL} from './deepLight';

export const SUN=new T.Vector3(.40,1,-.52).normalize();
/** How far you see (m): past it everything is the colour of the water, so pieces arrive out of the blue. */
export const SIGHT=66;
const lin=(h:string)=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b);};
export type Hour='day'|'sunset'|'night';
export const HOURS:readonly Hour[]=['day','sunset','night'];
/** The water by depth of the eye (m): straight ahead, up, down, the glow round the sun. The one place to change its mood. Row 5 of sunset and night
 *  is the dive spots' and the surf's own table (lib/graphics/seaHours.ts): the same evening everywhere. */
const five=(h:Hour):[number,string,string,string,string]=>{const c=SEA_HOURS[h];return[5,c.ahead,c.up,c.down,c.glow];};
const MOOD:Record<Hour,[number,string,string,string,string][]>={day:[
 [0,'#2cc6d2','#8af2ea','#1597b8','#dcf4dc'],
 [2.4,'#1ab0c8','#72e8e4','#0e80a8','#d8f0d8'],
 five('day'),
 [12,'#1797c8','#5ccfe8','#0d6ea8','#c8f0ec'],
 [21,'#1487c2','#4bb4de','#0b5f9e','#a4dcea'],
 [29,'#0f6aaa','#379cd0','#084a88','#74bcd8'],
],sunset:[
 [0,'#1593a6','#86d6c6','#23608e','#ffcf8c'],
 [2.4,'#0f7f9b','#6accbe','#1f5588','#ffc77a'],
 five('sunset'),
 [12,'#10608f','#4aa6b4','#1b3f79','#f5ad68'],
 [21,'#174c86','#3a7aa6','#182e68','#c08054'],
 [29,'#122c62','#27548e','#0d1b4a','#6a5460'],
],night:[
 [0,'#1a5a94','#4c9cc4','#0f2f68','#b0caf2'],
 [2.4,'#144a80','#3e90b8','#0c2558','#a4c2ee'],
 five('night'),
 [12,'#0f3a6c','#2c76a4','#091b48','#7c9cce'],
 [21,'#0b2a5c','#205886','#07153c','#5078b0'],
 [29,'#091a44','#163e6c','#050f2e','#2c5088'],
]};
/** How much lighter than its colours the water is away from the sun, and what comes on top towards it; all light on things (the duck dive's own numbers, lib/surf/duckWater.ts DUCK_LIFT). */
export const SIDES=[.90,.80] as const,LIT:Record<Hour,[number,number,number]>={day:[1.22,1.22,1.22],sunset:[1.22,1.22,1.22],night:[.335,.465,.838]};
/** The light on things. key: the sun or the moon; fill: the water all round, times what it is by day; ray: the shafts; bio: how much more the living lamps shine; lean: where the light stands. */
export const LIGHT:Record<Hour,{key:[number,number,number];fill:[number,number,number];ray:number;bio:number;lean:[number,number,number]}>={
 /* the sand is a rosy cream at every hour: a yellower sun made it khaki in the green water (Dec 24) */day:{key:[1.88,1.63,1.32],fill:[1.05,1.05,1.05],ray:.95,bio:0,lean:[.40,1,-.52]},
 sunset:{key:[1.54,.87,.64],fill:[.96,.88,.90],ray:.85,bio:.25,lean:[.66,1,-.86]},
 night:{key:[.67,.77,1.18],fill:[.16,.25,.49],ray:.50,bio:.95,lean:[.30,1,-.40]},
};
const KEYS=Object.fromEntries(HOURS.map(h=>[h,MOOD[h].map(m=>({d:m[0],a:lin(m[1]),u:lin(m[2]),l:lin(m[3]),g:lin(m[4])}))])) as Record<Hour,{d:number;a:T.Vector3;u:T.Vector3;l:T.Vector3;g:T.Vector3}[]>;
/** Which hour it is: from one to the next, how far (0..1). */
export type HourMix={from:Hour;to:Hour;k:number};
export const NOON:HourMix={from:'day',to:'day',k:1};
export function waterUniforms(){return {
 uCam:{value:new T.Vector3()},uTime:{value:0},uTex:{value:null as T.Texture|null},uCarpet:{value:null as T.Texture|null},uSwell:{value:null as T.Texture|null},uSunDir:{value:SUN.clone()},uSlant:{value:new T.Vector2(SUN.x/SUN.y,SUN.z/SUN.y)},
 uAhead:{value:new T.Vector3()},uUp:{value:new T.Vector3()},uDown:{value:new T.Vector3()},uGlow:{value:new T.Vector3()},uRay:{value:1},/** The water you look towards: which way the floor falls (x, z), and what is added to its colour that way (taken off the other way: paler to the shore, bluer out to sea). */uOutDir:{value:new T.Vector2(1,0)},uOutCol:{value:new T.Vector3()},uBeam:{value:new T.Vector4(0,0,1,1)},uDiver:{value:new T.Vector3(0,-99,0)},/** How wide you are: soft plants bend away from that far (1 = a swimmer). */uPush:{value:1},uSight:{value:SIGHT},uLampAt:{value:new T.Vector4(0,-99,0,0)},uLampCol:{value:new T.Vector3(.10,.55,.75)},
 /** Where the submarine's lamp falls (x, y, z, how tight) and its light; its soft shade on the sand (x, floor y, z, how dark). */
 uPool:{value:new T.Vector4(0,-99,0,.04)},uPoolCol:{value:new T.Vector3()},uShade:{value:new T.Vector4(0,-99,0,0)},/** Of the range the plants were dealt for, how much is grown in (field.ts). */uReach:{value:1},/** The submarine afloat: x, z, yaw, how much (foam round its hull). */uFloat:{value:new T.Vector4(0,0,0,0)},/** The sonar's ring: middle and how far it has run; its light (0 = none). */uPing:{value:new T.Vector4(0,-99,0,0)},uPingCol:{value:new T.Vector3()},
 /** The time of day: the sun's or moon's own colour on things, the light from all round, how much the living lamps gain in the dark. */uLightC:{value:new T.Vector3(...LIT.day)},uSides:{value:new T.Vector2(...SIDES)},uThru:{value:0},/** y of the sand under you (light it throws back). */uFloor:{value:-30},/** The painted reef on the sand (lib/surf/reefPaint.ts). */uReefTop:{value:null as T.Texture|null},uKey:{value:new T.Vector3(...LIGHT.day.key)},uFill:{value:new T.Vector3(1,1,1)},uBio:{value:0},
};}
export type WaterUniforms=ReturnType<typeof waterUniforms>;
/** The water's colours for an eye `depth` metres down (above the water: the bright sea seen from the air) at that time of day. */
const M0=[0,1,2,3].map(()=>new T.Vector3());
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
 const out=[U.uAhead.value,U.uUp.value,U.uDown.value,U.uGlow.value];
 for(const [hour,k] of [[h.from,1],[h.to,h.k]] as const){if(k<=0)continue;const R=KEYS[hour];let i=0;while(i<R.length-2&&depth>R[i+1].d)i++;const a=R[i],b=R[i+1],q=Math.max(0,Math.min(1,(depth-a.d)/(b.d-a.d)));
  M0[0].lerpVectors(a.a,b.a,q);M0[1].lerpVectors(a.u,b.u,q);M0[2].lerpVectors(a.l,b.l,q);M0[3].lerpVectors(a.g,b.g,q);for(let n=0;n<4;n++)out[n].lerp(M0[n],k);}
 const A=LIGHT[h.from],B=LIGHT[h.to],m=(a:number,b:number)=>a+(b-a)*h.k;U.uKey.value.set(m(A.key[0],B.key[0]),m(A.key[1],B.key[1]),m(A.key[2],B.key[2]));U.uFill.value.set(m(A.fill[0],B.fill[0]),m(A.fill[1],B.fill[1]),m(A.fill[2],B.fill[2]));U.uBio.value=m(A.bio,B.bio);{const a=LIT[h.from],b=LIT[h.to];U.uLightC.value.set(m(a[0],b[0]),m(a[1],b[1]),m(a[2],b[2]));}
 const s=U.uSunDir.value.set(m(A.lean[0],B.lean[0]),1,m(A.lean[2],B.lean[2])).normalize();U.uSlant.value.set(s.x/s.y,s.z/s.y);
 U.uRay.value=(lens<0?0:Math.min(1,lens*.8+.25)*Math.max(.42,1-lens/58))*m(A.ray,B.ray);
}
/** Turns the sheets of sun rays to the eye: `f` = where it looks. */
const R1=new T.Vector3(),N1=new T.Vector3();
export function setBeams(U:WaterUniforms,f:T.Vector3){R1.set(-f.z,0,f.x).normalize();N1.crossVectors(R1,U.uSunDir.value).normalize();let k=N1.dot(f);if(k<0){N1.negate();k=-k;}U.uBeam.value.set(N1.x,N1.y,N1.z,Math.max(.25,k));}
/** `rays` = how many layers of sun rays a pixel looks up (3, 2 or 0); `skip` = leave out the nearest ones (the ceiling: the nearest layer ends where you look up). */
/** What changes slowly over a surface is worked out at its corners and not in every pixel: how far down the light has come, the wide fields of light and shade, where the net of light lies, how much of it the water swallows on the way to the eye and the blue it puts there instead.
 *  For the floor and all that stands on it (most of every picture): `LIGHT_CORNER` goes into the vertex shader and `corner(p, dark)` is called there (dark = 1: close to the glass it goes dark and frames the picture); WATER_GLSL(rays, skip, true) reads it. */
const LIGHT_VARY='varying vec4 vFade,vNetQ;varying vec3 vDim,vKeep,vBlue;',AHEAD='uAhead+uOutCol*dot(d.xz,uOutDir)';
const WET='float w=uCam.y>0.?L*clamp(-p.y/max(uCam.y-p.y,.001),0.,1.):L;',KEEP='exp(-max(0.,w-2.)*vec3(.058,.031,.027))*(1.-smoothstep(uSight*.56,uSight*.97,w))';
const FADE='exp(p.y*vec3(.037,.027,.015))',NET_AT='(.86+.14/(fade.x*fade.y*fade.z))',BOUNCE='exp(-max(0.,p.y-uFloor)*.30)';
export const LIGHT_CORNER=/* glsl */`${LIGHT_VARY}uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uOutCol;uniform vec2 uSlant,uOutDir,uSides;uniform float uFloor,uThru,uSight;
${TINT_GLSL(AHEAD)}
${NET_GLSL.slice(NET_GLSL.indexOf('float field('))}
void corner(vec3 p,float dark){vec3 fade=${FADE},v=p-uCam;float L=max(length(v),.01);${WET}
 vKeep=${KEEP};vBlue=waterTint(v/L)*(1.-vKeep);vKeep*=mix(1.,mix(.50,1.,smoothstep(1.2,4.6,L)),dark);vec2 q=p.xz-uSlant*p.y;vFade=vec4(fade,field(p));vNetQ=vec4(q,vec2(sin(q.y*.9+uTime*.9),cos(q.x*.8-uTime*.8))*.10);vDim=vec3(exp(p.y*.085)*${NET_AT},${BOUNCE},exp(-L*.055)*(1.-fade.r));}
`;
const SOFT_NET=/* glsl */`float lightNet(vec3 p){vec2 q=vNetQ.xy,wob=vNetQ.zw;${NET_GLSL.slice(NET_GLSL.indexOf(' float a=texture2D(uTex,(q+wob)'),NET_GLSL.indexOf('*exp(p.y*.085);}'))};}
${NET_GLSL.slice(NET_GLSL.indexOf('/** Things close to the glass'),NET_GLSL.indexOf('/** The waves let the sun through'))}`;
export const WATER_GLSL=(rays=3,skip=0,soft=false)=>/* glsl */`${soft?LIGHT_VARY:''}
uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uDiver;uniform float uTime,uRay,uSight;uniform vec4 uLampAt,uPool,uPing;uniform vec3 uLampCol,uPoolCol,uPingCol,uKey,uFill,uLightC;uniform float uThru,uFloor;uniform vec2 uSides;uniform vec2 uSlant,uOutDir;uniform vec3 uOutCol;uniform vec4 uBeam;uniform sampler2D uTex;
${TINT_GLSL(AHEAD)}
// one beam of the shafts: soft on both sides, uneven along the row, swaying a little with the swell above
float shaft(vec3 p,float s){vec2 q=p.xz-uSlant*p.y;vec2 t=texture2D(uTex,q*s+vec2(uTime*.0034,-uTime*.0024)).rg;float m=clamp((t.g+t.r*.07-.42)*3.,0.,1.);float f=max(0.,1.+p.y*.014);/* they still reach the floor of the canyons */return m*m*1.7*f*f;}
// Each layer is a sheet that holds the sun's own direction, so a beam stays one long straight beam (uBeam: the sheet's normal, setBeams).
float sunRays(vec3 d,float w){float r=0.,k=uBeam.w/max(dot(d,uBeam.xyz),.12);
${[[6,.15,.21],[14,.32,.10],[29,.46,.047]].slice(skip,rays).map(([t,k,s])=>` {float t=k*${t}.;vec3 p=uCam+d*t;if(p.y<0.&&w>${t*.7})r+=${k}*smoothstep(t*.7,t*1.15,w)*shaft(p,${s})*smoothstep(0.,9.,-p.y)${t===6?'*clamp(1.-d.y*8.,0.,1.)':''};}`).join('\n')}
 return r*uRay;}
vec3 inWater(vec3 col,vec3 p){
 ${soft?'col=col*vKeep+vBlue;':''}${!soft||rays?`vec3 v=p-uCam;float L=length(v);vec3 d=v/L;${WET}`:''}
 ${soft?'':`vec3 keep=${KEEP};col=col*keep+waterTint(d)*(1.-keep);`}
 ${rays?'col+=(uGlow*.42+uUp*.42)*sunRays(d,w);':''}
 return col;}
${soft?SOFT_NET:NET_GLSL}
/** The duck dive's key, fill, bounce and net; and what only the deep has: the lamp, the submarine's pool of light, the sonar, a little light the diver brings along. */
float gNet=0.,gSun=1.;
vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 float nl=dot(n,uSunDir),b=smoothstep(-.40,.95,nl),up=n.y*.5+.5;/* the sun's warm light turns white, then sky blue on its way down: never green */vec3 fade=${soft?'vFade.xyz':FADE},sun=uKey*fade*(gSun=${soft?'vFade.w':'field(p)'});/* a little of the net still plays on the deepest sand */gNet=lightNet(p)*${soft?'vDim.x':NET_AT};
 vec3 l=mix(uDown*.55+uAhead*.25+.02,uUp*.24+uAhead*.46+.13,up*sqrt(up))*ao;
 l+=sun*b*(.62+1.55*gNet*smoothstep(-.25,.35,nl))*mix(ao,1.,.35);
 l+=uKey*fade*vec3(.52,.40,.24)*(max(0.,.35-n.y)*${soft?'vDim.y':BOUNCE})*(.35+.65*ao);
 l*=uLightC;
 l+=vec3(.66,.47,.43)*(.38+.62*uFill)*(${soft?'vDim.z':'exp(-distance(p,uCam)*.055)*(1.-fade.r)'})*(.45+.55*max(n.y*.4+.6,0.))*ao;
 // the lamp, the submarine's light, the sonar: only while there is one
 if(uLampCol.b>.004){vec3 g=p-uLampAt.xyz;l+=uLampCol*exp(-dot(g,g)*uLampAt.w)*(.8+.2*sin(uTime*1.3+p.x*.4))*ao;}
 if(uPoolCol.g>.004){vec3 g=p-uPool.xyz;l+=uPoolCol*exp(-dot(g,g)*uPool.w)*ao;}
 if(uPingCol.g>.004){float e=distance(p,uPing.xyz)-uPing.w;l+=uPingCol*(exp(-e*e*2.2)+.30*step(e,0.)*exp(e*.45));}
 vec3 c=alb*l;return max(vec3(0.),mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.18));}
#include <common>
`.replace('#include <common>','');
/** Every shader writes its light in linear numbers; this ends it: a soft shoulder (nothing burns out) and the screen's own curve. */
export const FINISH=/* glsl */`gl_FragColor.rgb=gl_FragColor.rgb*(1.+gl_FragColor.rgb*.12)/(1.+gl_FragColor.rgb*.30);
#include <colorspace_fragment>
`;
export const glColor=(h:string)=>{const v=lin(h);return `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;};
