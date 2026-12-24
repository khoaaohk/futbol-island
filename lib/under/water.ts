/**
 * What the water does to light, in one place: every material under the sea includes WATER_GLSL and ends with `inWater(colour, place)`.
 * The colour of the water, the fading with distance and depth, the sun rays (worked out inside the fading: no extra pass, no sheets of
 * glass in the air) and the light nets on whatever the sun reaches. Local metres: y = 0 is the water line, depth = -y.
 */
import * as T from 'three';
import {SEA_HOURS} from '../graphics/seaHours';

export const SUN=new T.Vector3(.40,1,-.52).normalize();
/** How far you see (m): past it everything is the colour of the water, so pieces arrive out of the blue. */
export const SIGHT=100;
const lin=(h:string)=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b);};
export type Hour='day'|'sunset'|'night';
export const HOURS:readonly Hour[]=['day','sunset','night'];
/** The water by depth of the eye (m): straight ahead, up, down, the glow round the sun. The one place to change its mood. Row 5 of sunset and night
 *  is the dive spots' and the surf's own table (lib/graphics/seaHours.ts): the same evening everywhere. */
const five=(h:Hour):[number,string,string,string,string]=>{const c=SEA_HOURS[h];return[5,c.ahead,c.up,c.down,c.glow];};
const MOOD:Record<Hour,[number,string,string,string,string][]>={day:[
 [0,'#7eeef0','#d0fdfb','#38c6de','#c0f6f0'],
 [2.4,'#54dfec','#b4f8f8','#26b6da','#c4f4ea'],
 five('day'),
 [12,'#25a9e6','#74dcf8','#127cc6','#8cdcf0'],
 [21,'#1280c8','#3cb2ea','#0b549e','#4aa8d4'],
 [29,'#0a4088','#1c7cc4','#082862','#2c78b4'],
],sunset:[
 [0,'#8ce4e0','#d2f4e8','#48b0c4','#ffd8a8'],
 [2.4,'#60d4da','#b4ece4','#319fbe','#ffd6a0'],
 five('sunset'),
 [12,'#2c94c6','#7ac8da','#2168aa','#ffbf78'],
 [21,'#1b5692','#4088b2','#183a76','#c88458'],
 [29,'#14326c','#2a5c98','#0e1e52','#6a5460'],
],night:[
 [0,'#3488c4','#7cc6e6','#1c5aa0','#c8e0f6'],
 [2.4,'#2470b2','#64b2da','#154a8e','#b8d4f2'],
 five('night'),
 [12,'#134280','#327cb6','#0b2458','#80a6d6'],
 [21,'#0d2c66','#205892','#081a44','#5078b0'],
 [29,'#0a1c4c','#163e74','#061034','#2c5088'],
]};
/** The light on things. key: the sun or the moon; fill: the water all round, times what it is by day; ray: the shafts; bio: how much more the living lamps shine; lean: where the light stands. */
export const LIGHT:Record<Hour,{key:[number,number,number];fill:[number,number,number];ray:number;bio:number;lean:[number,number,number]}>={
 day:{key:[1.08,1.01,.90],fill:[1,1,1],ray:1,bio:0,lean:[.40,1,-.52]},
 sunset:{key:[1.24,.90,.68],fill:[.96,.88,.90],ray:1.25,bio:.25,lean:[.66,1,-.86]},
 night:{key:[.15,.30,.66],fill:[.16,.25,.49],ray:.62,bio:.95,lean:[.30,1,-.40]},
};
const KEYS=Object.fromEntries(HOURS.map(h=>[h,MOOD[h].map(m=>({d:m[0],a:lin(m[1]),u:lin(m[2]),l:lin(m[3]),g:lin(m[4])}))])) as Record<Hour,{d:number;a:T.Vector3;u:T.Vector3;l:T.Vector3;g:T.Vector3}[]>;
/** Which hour it is: from one to the next, how far (0..1). */
export type HourMix={from:Hour;to:Hour;k:number};
export const NOON:HourMix={from:'day',to:'day',k:1};
export function waterUniforms(){return {
 uCam:{value:new T.Vector3()},uTime:{value:0},uTex:{value:null as T.Texture|null},uCarpet:{value:null as T.Texture|null},uSwell:{value:null as T.Texture|null},uSunDir:{value:SUN.clone()},uSlant:{value:new T.Vector2(SUN.x/SUN.y,SUN.z/SUN.y)},
 uAhead:{value:new T.Vector3()},uUp:{value:new T.Vector3()},uDown:{value:new T.Vector3()},uGlow:{value:new T.Vector3()},uRay:{value:1},/** The water you look towards: which way the floor falls (x, z), and what is added to its colour that way (taken off the other way: paler to the shore, bluer out to sea). */uOutDir:{value:new T.Vector2(1,0)},uOutCol:{value:new T.Vector3()},uBeam:{value:new T.Vector4(0,0,1,1)},uDiver:{value:new T.Vector3(0,-99,0)},/** How wide you are: soft plants bend away from that far (1 = a swimmer). */uPush:{value:1},uSight:{value:SIGHT},uLampAt:{value:new T.Vector4(0,-99,0,0)},uLampCol:{value:new T.Vector3(.10,.55,.75)},
 /** Where the submarine's lamp falls (x, y, z, how tight) and its light; its soft shade on the sand (x, floor y, z, how dark). */
 uPool:{value:new T.Vector4(0,-99,0,.04)},uPoolCol:{value:new T.Vector3()},uShade:{value:new T.Vector4(0,-99,0,0)},/** The submarine afloat: x, z, yaw, how much (foam round its hull). */uFloat:{value:new T.Vector4(0,0,0,0)},/** The sonar's ring: middle and how far it has run; its light (0 = none). */uPing:{value:new T.Vector4(0,-99,0,0)},uPingCol:{value:new T.Vector3()},
 /** The time of day: the sun's or moon's own colour on things, the light from all round, how much the living lamps gain in the dark. */uKey:{value:new T.Vector3(...LIGHT.day.key)},uFill:{value:new T.Vector3(1,1,1)},uBio:{value:0},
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
 const A=LIGHT[h.from],B=LIGHT[h.to],m=(a:number,b:number)=>a+(b-a)*h.k;U.uKey.value.set(m(A.key[0],B.key[0]),m(A.key[1],B.key[1]),m(A.key[2],B.key[2]));U.uFill.value.set(m(A.fill[0],B.fill[0]),m(A.fill[1],B.fill[1]),m(A.fill[2],B.fill[2]));U.uBio.value=m(A.bio,B.bio);
 const s=U.uSunDir.value.set(m(A.lean[0],B.lean[0]),1,m(A.lean[2],B.lean[2])).normalize();U.uSlant.value.set(s.x/s.y,s.z/s.y);
 U.uRay.value=(lens<0?0:Math.min(1,lens*.8+.25)*Math.max(.2,1-lens/42))*m(A.ray,B.ray);
}
/** Turns the sheets of sun rays to the eye: `f` = where it looks. */
const R1=new T.Vector3(),N1=new T.Vector3();
export function setBeams(U:WaterUniforms,f:T.Vector3){R1.set(-f.z,0,f.x).normalize();N1.crossVectors(R1,U.uSunDir.value).normalize();let k=N1.dot(f);if(k<0){N1.negate();k=-k;}U.uBeam.value.set(N1.x,N1.y,N1.z,Math.max(.25,k));}
/** `rays` = how many layers of sun rays a pixel looks up (3, 2 or 0); `skip` = leave out the nearest ones (the ceiling: the nearest layer ends where you look up). */
export const WATER_GLSL=(rays=3,skip=0)=>/* glsl */`
uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uDiver;uniform float uTime,uRay,uSight;uniform vec4 uLampAt,uPool,uPing;uniform vec3 uLampCol,uPoolCol,uPingCol,uKey,uFill;uniform vec2 uSlant,uOutDir;uniform vec3 uOutCol;uniform vec4 uBeam;uniform sampler2D uTex;
vec3 waterTint(vec3 d){
 vec3 c=mix(uAhead+uOutCol*dot(d.xz,uOutDir),uUp,smoothstep(.02,.95,d.y));c=mix(c,uDown,smoothstep(.0,-.8,d.y));
 float s=max(dot(d,uSunDir),0.);s*=s;float t=s*s;return c+uGlow*(s*.10+t*t*.40);}
// one beam of the shafts: soft on both sides, uneven along the row, swaying a little with the swell above
float shaft(vec3 p,float s){vec2 q=p.xz-uSlant*p.y;vec2 t=texture2D(uTex,q*s+vec2(uTime*.0034,-uTime*.0024)).rg;float m=clamp((t.g+t.r*.07-.42)*3.,0.,1.);float f=max(0.,1.+p.y*.021);return m*m*1.7*f*f;}
// Each layer is a sheet that holds the sun's own direction, so a beam stays one long straight beam (uBeam: the sheet's normal, setBeams).
float sunRays(vec3 d,float w){float r=0.,k=uBeam.w/max(dot(d,uBeam.xyz),.12);
${[[6,.15,.21],[14,.32,.10],[29,.46,.047]].slice(skip,rays).map(([t,k,s])=>` {float t=k*${t}.;vec3 p=uCam+d*t;if(p.y<0.&&w>${t*.7})r+=${k}*smoothstep(t*.7,t*1.15,w)*shaft(p,${s})*smoothstep(0.,9.,-p.y)${t===6?'*clamp(1.-d.y*8.,0.,1.)':''};}`).join('\n')}
 return r*uRay;}
vec3 inWater(vec3 col,vec3 p){
 vec3 v=p-uCam;float L=length(v);vec3 d=v/L;
 float w=uCam.y>0.?L*clamp(-p.y/max(uCam.y-p.y,.001),0.,1.):L;
 vec3 keep=exp(-max(0.,w-6.)*vec3(.025,.0125,.0115))*(1.-smoothstep(uSight*.56,uSight*.97,w));
 col=col*keep+waterTint(d)*(1.-keep);
 ${rays?'col+=(uGlow*.75+.08)*sunRays(d,w);':''}
 return col;}
/** The light net the waves throw on things: thin bright lines, soft and slow further down. */
float lightNet(vec3 p){
 vec2 q=p.xz-uSlant*p.y;float dp=-p.y,b=dp*.09;vec2 wob=vec2(sin(q.y*.55+uTime*.8),cos(q.x*.5-uTime*.7))*.22;
 float a=texture2D(uTex,(q+wob)*.105+uTime*vec2(.008,.005),b).r,c=texture2D(uTex,(q-wob)*.078+vec2(.37,.11)-uTime*vec2(.006,.008),b).r;
 float n=min(a,c)*1.6+max(a,c)*.40;return n*(.55+1.25*n)*exp(-dp*.058)*(.45+.55*smoothstep(1.,4.5,dp));}
float gNet=0.;/* the net lightUp has just read: the sand shapes it once more without reading it again */
/** Round, soft light, the net, a lift from the water all round, a little light the diver brings along (colours stay rich near you). */
vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 float nl=dot(n,uSunDir),b=smoothstep(-.30,.42,nl)*.55+smoothstep(.15,.95,nl)*.45;vec3 sun=exp(p.y*vec3(.034,.017,.013));
 float L=distance(p,uCam),lamp=exp(-L*.055);
 vec3 amb=mix(uDown*.30+.23*uFill,uUp*.26+.36*uFill,n.y*.5+.5)*(.50+.50*sun);
 gNet=lightNet(p);vec3 l=amb*ao+sun*uKey*(b*(.46+gNet*1.75))*mix(ao,1.,.35)+vec3(.66,.47,.43)*(.38+.62*uFill)*lamp*(1.-sun.r)*exp(p.y*.012)*(.45+.55*max(n.y*.4+.6,0.))*ao;
 vec3 g=p-uLampAt.xyz;l+=uLampCol*exp(-dot(g,g)*uLampAt.w)*(.8+.2*sin(uTime*1.3+p.x*.4))*ao;
 g=p-uPool.xyz;l+=uPoolCol*exp(-dot(g,g)*uPool.w)*ao;
 float e=distance(p,uPing.xyz)-uPing.w;l+=uPingCol*(exp(-e*e*2.2)+.30*step(e,0.)*exp(e*.45));
 vec3 c=alb*l;return max(vec3(0.),mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.22));}
#include <common>
`.replace('#include <common>','');
/** Every shader writes its light in linear numbers; this ends it: a soft shoulder (nothing burns out) and the screen's own curve. */
export const FINISH=/* glsl */`gl_FragColor.rgb=gl_FragColor.rgb*(1.+gl_FragColor.rgb*.12)/(1.+gl_FragColor.rgb*.30);
#include <colorspace_fragment>
`;
export const glColor=(h:string)=>{const v=lin(h);return `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;};
