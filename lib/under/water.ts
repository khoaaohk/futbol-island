/**
 * What the water does to light, in one place: every material under the sea includes WATER_GLSL and ends with `inWater(colour, place)`.
 * The colour of the water, the fading with distance and depth, the sun rays (worked out inside the fading: no extra pass, no sheets of
 * glass in the air) and the light nets on whatever the sun reaches. Local metres: y = 0 is the water line, depth = -y.
 */
import * as T from 'three';

export const SUN=new T.Vector3(.40,1,-.52).normalize();
/** How far you see (m): past it everything is the colour of the water, so pieces arrive out of the blue. */
export const SIGHT=66;
const lin=(h:string)=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b);};
/** The water by depth of the eye (m): straight ahead, up, down, the glow round the sun. The one place to change its mood. */
const MOOD:[number,string,string,string,string][]=[
 [0,'#23b7cf','#9df3f0','#0f8fb4','#8feedd'],
 [5,'#139fc6','#6fe6ee','#0a6fa6','#7fe6dc'],
 [12,'#0b78b4','#3fc3e2','#074c8c','#58c9d6'],
 [21,'#08458a','#1d86c4','#062a62','#2b86ba'],
 [29,'#071f58','#0f559a','#06153f','#1a5c98'],
];
const KEYS=MOOD.map(m=>({d:m[0],a:lin(m[1]),u:lin(m[2]),l:lin(m[3]),g:lin(m[4])}));
export function waterUniforms(){return {
 uCam:{value:new T.Vector3()},uTime:{value:0},uTex:{value:null as T.Texture|null},uCarpet:{value:null as T.Texture|null},uSwell:{value:null as T.Texture|null},uSunDir:{value:SUN.clone()},uSlant:{value:new T.Vector2(SUN.x/SUN.y,SUN.z/SUN.y)},
 uAhead:{value:new T.Vector3()},uUp:{value:new T.Vector3()},uDown:{value:new T.Vector3()},uGlow:{value:new T.Vector3()},uRay:{value:1},uBeam:{value:new T.Vector4(0,0,1,1)},uDiver:{value:new T.Vector3(0,-99,0)},/** How wide you are: soft plants bend away from that far (1 = a swimmer). */uPush:{value:1},uSight:{value:SIGHT},uLampAt:{value:new T.Vector4(0,-99,0,0)},uLampCol:{value:new T.Vector3(.10,.55,.75)},
 /** Where the submarine's lamp falls (x, y, z, how tight) and its light; its soft shade on the sand (x, floor y, z, how dark). */
 uPool:{value:new T.Vector4(0,-99,0,.04)},uPoolCol:{value:new T.Vector3()},uShade:{value:new T.Vector4(0,-99,0,0)},/** The submarine afloat: x, z, yaw, how much (foam round its hull). */uFloat:{value:new T.Vector4(0,0,0,0)},/** The sonar's ring: middle and how far it has run; its light (0 = none). */uPing:{value:new T.Vector4(0,-99,0,0)},uPingCol:{value:new T.Vector3()},
};}
export type WaterUniforms=ReturnType<typeof waterUniforms>;
/** The water's colours for an eye `depth` metres down (above the water: the bright sea seen from the air). */
export function setMood(U:WaterUniforms,depth:number){
 let i=0;while(i<KEYS.length-2&&depth>KEYS[i+1].d)i++;const a=KEYS[i],b=KEYS[i+1],k=Math.max(0,Math.min(1,(depth-a.d)/(b.d-a.d)));
 U.uAhead.value.lerpVectors(a.a,b.a,k);U.uUp.value.lerpVectors(a.u,b.u,k);U.uDown.value.lerpVectors(a.l,b.l,k);U.uGlow.value.lerpVectors(a.g,b.g,k);
 U.uRay.value=depth<0?0:Math.min(1,depth*.8+.25)*Math.max(.2,1-depth/42);
}
/** Turns the sheets of sun rays to the eye: `f` = where it looks. */
const R1=new T.Vector3(),N1=new T.Vector3();
export function setBeams(U:WaterUniforms,f:T.Vector3){R1.set(-f.z,0,f.x).normalize();N1.crossVectors(R1,SUN).normalize();let k=N1.dot(f);if(k<0){N1.negate();k=-k;}U.uBeam.value.set(N1.x,N1.y,N1.z,Math.max(.25,k));}
/** `rays` = how many layers of sun rays a pixel looks up (3, 2 or 0). */
export const WATER_GLSL=(rays=3)=>/* glsl */`
uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uDiver;uniform float uTime,uRay,uSight;uniform vec4 uLampAt,uPool,uPing;uniform vec3 uLampCol,uPoolCol,uPingCol;uniform vec2 uSlant;uniform vec4 uBeam;uniform sampler2D uTex;
vec3 waterTint(vec3 d){
 vec3 c=mix(uAhead,uUp,smoothstep(.02,.95,d.y));c=mix(c,uDown,smoothstep(.0,-.8,d.y));
 float s=max(dot(d,uSunDir),0.);return c+uGlow*(s*s*.10+pow(s,9.)*.42);}
float shaft(vec3 p){vec2 q=p.xz-uSlant*p.y;float m=texture2D(uTex,q*.047+vec2(uTime*.0030,-uTime*.0021)).g;return smoothstep(.52,.66,m)*exp(p.y*.050);}
// Each layer is a sheet that holds the sun's own direction, so a beam stays one long straight beam (uBeam: the sheet's normal, setBeams).
float sunRays(vec3 d,float w){float r=0.,k=uBeam.w/max(dot(d,uBeam.xyz),.12);
${[[6,.24],[14,.38],[29,.46]].slice(0,rays).map(([t,k])=>` {float t=k*${t}.;vec3 p=uCam+d*t;if(p.y<0.)r+=${k}*smoothstep(t*.7,t*1.15,w)*shaft(p)*smoothstep(0.,6.5,-p.y);}`).join('\n')}
 return r*uRay;}
vec3 inWater(vec3 col,vec3 p){
 vec3 v=p-uCam;float L=length(v);vec3 d=v/L;
 float w=uCam.y>0.?L*clamp(-p.y/max(uCam.y-p.y,.001),0.,1.):L;
 vec3 keep=exp(-max(0.,w-3.)*vec3(.056,.029,.026))*(1.-smoothstep(uSight*.66,uSight*.97,w));
 col=col*keep+waterTint(d)*(1.-keep);
 ${rays?'col+=(uGlow*.75+.08)*sunRays(d,w);':''}
 return col;}
/** The light net the waves throw on things: thin bright lines, soft and slow further down. */
float lightNet(vec3 p){
 vec2 q=p.xz-uSlant*p.y;float dp=-p.y,b=dp*.14;vec2 wob=vec2(sin(q.y*.55+uTime*.8),cos(q.x*.5-uTime*.7))*.22;
 float a=texture2D(uTex,(q+wob)*.105+uTime*vec2(.008,.005),b).r,c=texture2D(uTex,(q-wob)*.078+vec2(.37,.11)-uTime*vec2(.006,.008),b).r;
 return (min(a,c)*1.5+max(a,c)*.45)*exp(-dp*.075)*(.45+.55*smoothstep(1.,4.5,dp));}
/** Round, soft light, the net, a lift from the water all round, a little light the diver brings along (colours stay rich near you). */
vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 float nl=dot(n,uSunDir),b=smoothstep(-.30,.42,nl)*.55+smoothstep(.15,.95,nl)*.45;vec3 sun=exp(p.y*vec3(.058,.030,.024));
 float L=distance(p,uCam),lamp=exp(-L*.055);
 vec3 amb=mix(uDown*.30+.23,uUp*.26+.36,n.y*.5+.5)*(.50+.50*sun);
 vec3 l=amb*ao+sun*vec3(1.08,.98,.82)*(b*(.60+lightNet(p)*1.5))*mix(ao,1.,.35)+vec3(.66,.47,.43)*lamp*(1.-sun.r)*exp(p.y*.012)*(.45+.55*max(n.y*.4+.6,0.))*ao;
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
