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
 [0,'#4ee0ec','#c4fcfa','#24b8da','#b8f4ee'],
 five('day'),
 [12,'#1aaadc','#6ae0f4','#1078bc','#8cdcf0'],
 [21,'#0f74b6','#36b0e2','#0a4d94','#4aa8d4'],
 [29,'#0a4088','#1c7cc4','#082862','#2c78b4'],
],sunset:[
 [0,'#5cd6da','#ffe8c4','#2fa0bc','#ffd6a0'],
 five('sunset'),
 [12,'#2492ba','#74c8d0','#1f64a2','#ffbf78'],
 [21,'#1b5692','#4088b2','#183a76','#c88458'],
 [29,'#14326c','#2a5c98','#0e1e52','#6a5460'],
],night:[
 [0,'#2070b2','#6ab8de','#144a8e','#c4dcf4'],
 five('night'),
 [12,'#134280','#327cb6','#0b2458','#80a6d6'],
 [21,'#0d2c66','#205892','#081a44','#5078b0'],
 [29,'#0a1c4c','#163e74','#061034','#2c5088'],
]};
/** The light on things. key: the sun or the moon; fill: the water all round, times what it is by day; ray: the shafts; bio: how much more the living lamps shine; lean: where the light stands. */
export const LIGHT:Record<Hour,{key:[number,number,number];fill:[number,number,number];ray:number;bio:number;lean:[number,number,number]}>={
 day:{key:[1.08,1.01,.90],fill:[1,1,1],ray:1,bio:0,lean:[.40,1,-.52]},
 sunset:{key:[1.27,.93,.70],fill:[.96,.88,.90],ray:1.25,bio:.25,lean:[.66,1,-.86]},
 night:{key:[.19,.37,.80],fill:[.19,.29,.56],ray:.62,bio:.95,lean:[.30,1,-.40]},
};
const KEYS=Object.fromEntries(HOURS.map(h=>[h,MOOD[h].map(m=>({d:m[0],a:lin(m[1]),u:lin(m[2]),l:lin(m[3]),g:lin(m[4])}))])) as Record<Hour,{d:number;a:T.Vector3;u:T.Vector3;l:T.Vector3;g:T.Vector3}[]>;
/** Which hour it is: from one to the next, how far (0..1). */
export type HourMix={from:Hour;to:Hour;k:number};
export const NOON:HourMix={from:'day',to:'day',k:1};
export function waterUniforms(){return {
 uCam:{value:new T.Vector3()},uTime:{value:0},uTex:{value:null as T.Texture|null},uCarpet:{value:null as T.Texture|null},uSwell:{value:null as T.Texture|null},uSunDir:{value:SUN.clone()},uSlant:{value:new T.Vector2(SUN.x/SUN.y,SUN.z/SUN.y)},
 uAhead:{value:new T.Vector3()},uUp:{value:new T.Vector3()},uDown:{value:new T.Vector3()},uGlow:{value:new T.Vector3()},uRay:{value:1},uBeam:{value:new T.Vector4(0,0,1,1)},uDiver:{value:new T.Vector3(0,-99,0)},/** How wide you are: soft plants bend away from that far (1 = a swimmer). */uPush:{value:1},uSight:{value:SIGHT},uLampAt:{value:new T.Vector4(0,-99,0,0)},uLampCol:{value:new T.Vector3(.10,.55,.75)},
 /** Where the submarine's lamp falls (x, y, z, how tight) and its light; its soft shade on the sand (x, floor y, z, how dark). */
 uPool:{value:new T.Vector4(0,-99,0,.04)},uPoolCol:{value:new T.Vector3()},uShade:{value:new T.Vector4(0,-99,0,0)},/** The submarine afloat: x, z, yaw, how much (foam round its hull). */uFloat:{value:new T.Vector4(0,0,0,0)},/** The sonar's ring: middle and how far it has run; its light (0 = none). */uPing:{value:new T.Vector4(0,-99,0,0)},uPingCol:{value:new T.Vector3()},
 /** The time of day: the sun's or moon's own colour on things, the light from all round, how much the living lamps gain in the dark. */uKey:{value:new T.Vector3(...LIGHT.day.key)},uFill:{value:new T.Vector3(1,1,1)},uBio:{value:0},
};}
export type WaterUniforms=ReturnType<typeof waterUniforms>;
/** The water's colours for an eye `depth` metres down (above the water: the bright sea seen from the air) at that time of day. */
const M0=[0,1,2,3].map(()=>new T.Vector3());
export function setMood(U:WaterUniforms,depth:number,h:HourMix=NOON){const out=[U.uAhead.value,U.uUp.value,U.uDown.value,U.uGlow.value];
 for(const [hour,k] of [[h.from,1],[h.to,h.k]] as const){if(k<=0)continue;const R=KEYS[hour];let i=0;while(i<R.length-2&&depth>R[i+1].d)i++;const a=R[i],b=R[i+1],q=Math.max(0,Math.min(1,(depth-a.d)/(b.d-a.d)));
  M0[0].lerpVectors(a.a,b.a,q);M0[1].lerpVectors(a.u,b.u,q);M0[2].lerpVectors(a.l,b.l,q);M0[3].lerpVectors(a.g,b.g,q);for(let n=0;n<4;n++)out[n].lerp(M0[n],k);}
 const A=LIGHT[h.from],B=LIGHT[h.to],m=(a:number,b:number)=>a+(b-a)*h.k;U.uKey.value.set(m(A.key[0],B.key[0]),m(A.key[1],B.key[1]),m(A.key[2],B.key[2]));U.uFill.value.set(m(A.fill[0],B.fill[0]),m(A.fill[1],B.fill[1]),m(A.fill[2],B.fill[2]));U.uBio.value=m(A.bio,B.bio);
 const s=U.uSunDir.value.set(m(A.lean[0],B.lean[0]),1,m(A.lean[2],B.lean[2])).normalize();U.uSlant.value.set(s.x/s.y,s.z/s.y);
 U.uRay.value=(depth<0?0:Math.min(1,depth*.8+.25)*Math.max(.2,1-depth/42))*m(A.ray,B.ray);
}
/** Turns the sheets of sun rays to the eye: `f` = where it looks. */
const R1=new T.Vector3(),N1=new T.Vector3();
export function setBeams(U:WaterUniforms,f:T.Vector3){R1.set(-f.z,0,f.x).normalize();N1.crossVectors(R1,U.uSunDir.value).normalize();let k=N1.dot(f);if(k<0){N1.negate();k=-k;}U.uBeam.value.set(N1.x,N1.y,N1.z,Math.max(.25,k));}
/** `rays` = how many layers of sun rays a pixel looks up (3, 2 or 0). */
export const WATER_GLSL=(rays=3)=>/* glsl */`
uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uDiver;uniform float uTime,uRay,uSight;uniform vec4 uLampAt,uPool,uPing;uniform vec3 uLampCol,uPoolCol,uPingCol,uKey,uFill;uniform vec2 uSlant;uniform vec4 uBeam;uniform sampler2D uTex;
vec3 waterTint(vec3 d){
 vec3 c=mix(uAhead,uUp,smoothstep(.02,.95,d.y));c=mix(c,uDown,smoothstep(.0,-.8,d.y));
 float s=max(dot(d,uSunDir),0.);return c+uGlow*(s*s*.10+pow(s,9.)*.42);}
// one beam of the shafts: soft on both sides, uneven along the row, swaying a little with the swell above
float shaft(vec3 p,float s){vec2 q=p.xz-uSlant*p.y;vec4 t=texture2D(uTex,q*s+vec2(uTime*.0034,-uTime*.0024));float m=smoothstep(.40,.76,t.g+.06*sin(q.x*.21+q.y*.17+uTime*.55));return m*m*1.7*exp(p.y*.058);}
// Each layer is a sheet that holds the sun's own direction, so a beam stays one long straight beam (uBeam: the sheet's normal, setBeams).
float sunRays(vec3 d,float w){float r=0.,k=uBeam.w/max(dot(d,uBeam.xyz),.12);
${[[6,.15,.21],[14,.32,.10],[29,.46,.047]].slice(0,rays).map(([t,k,s])=>` {float t=k*${t}.;vec3 p=uCam+d*t;if(p.y<0.)r+=${k}*smoothstep(t*.7,t*1.15,w)*shaft(p,${s})*smoothstep(0.,9.,-p.y);}`).join('\n')}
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
/** Round, soft light, the net, a lift from the water all round, a little light the diver brings along (colours stay rich near you). */
vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 float nl=dot(n,uSunDir),b=smoothstep(-.30,.42,nl)*.55+smoothstep(.15,.95,nl)*.45;vec3 sun=exp(p.y*vec3(.034,.017,.013));
 float L=distance(p,uCam),lamp=exp(-L*.055);
 vec3 amb=mix(uDown*.30+.23*uFill,uUp*.26+.36*uFill,n.y*.5+.5)*(.50+.50*sun);
 vec3 l=amb*ao+sun*uKey*(b*(.60+lightNet(p)*1.5))*mix(ao,1.,.35)+vec3(.66,.47,.43)*(.38+.62*uFill)*lamp*(1.-sun.r)*exp(p.y*.012)*(.45+.55*max(n.y*.4+.6,0.))*ao;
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
