/**
 * LAMPSEA (Dec 31 2026; owner: "the light reflection for surf should match more with the moon style"): a lamp's light on the water, painted by the moon's hand (moonPath.ts). The same words, only the light is a thing near by:
 *  - Where: the slope a ripple needs to throw THIS lamp to the eye, less the lean of the sea's own waves. A lamp is near, so the needed slope grows fast on both sides and towards you: a low lamp has a short, narrow
 *    way, a high one a longer; seen low over the water it is slim and long, from the air short and wide. It begins under the lamp and melts (`reach`); nothing ends hard.
 *  - What: a faint veil of gold and on it the moon's own strokes (moonBit, letter for letter): same cells, same drift, same clock. The rows lie across your view, as the moon's do; six fixed ways of the rows in the world,
 *    the first of them the moon's own, melt into each other as you go round a lamp: the strokes stay on the water and never turn with you, and all lamps of a place share one pattern, so neighbours flow together.
 *  - Cost: one quad a lamp, in a draw that is there anyway (lib/surf/islandLamps.ts, lib/town/world.ts). A point outside the way leaves after one exp; inside about two looks of the moon's five sines (the dashes before:
 *    fifteen sines and a derivative, everywhere). One small picture is read (the sea's own waves). No clock of its own: the water's, which stands still with motion off, when hot, slow or saving.
 * Lazy: handed out by seaSurfText.ts (SEA_SURF.m), so without the new sea there is none of it. Only with ?shore=1.
 */
import {MOON_GLSL,MOON_WAY} from './moonPath';
export const LAMP_WAY={/** how fast it fades aside, and towards the eye */aside:25,near:2.4,/** how far the waves bend it */lean:1,/** m: how far it runs from its foot: always, for a metre of height, and of the way to the mirror's place */reach:[9,3.2,.3],/** seen low over the water only this share of it: there it covers more of the picture */low:.72,/** the gold that lies on the water: broad, in the middle */veil:[.16,.17],
 /** a stroke at the sides, and what the middle adds */light:[.9,.1],many:[1.15,.7],/** cells: as the moon's, a little smaller (the way is narrower) */cell:[.13,.09],high:[.036,.036],points:[8,5],eye:[.0055,.0036]}as const;
const f=(v:number)=>{const s=String(Math.round(v*1e4)/1e4);return s.includes('.')?s.replace(/^0/,''):s+'.';},v2=(a:readonly number[])=>`vec2(${a.map(f).join(',')})`,L=LAMP_WAY;
const BIT=MOON_GLSL.slice(0,MOON_GLSL.indexOf('float moonWay('));
/** The water's level the lamps' light lies on (m). */
export const LAMP_SEA=-.43;
/** at = the lamp (world), q = the corner (-1 .. 1 aside, -1 .. 1 = foot .. end). Returns the place on the water; vLw = lamp x, height over the water, z, length; vLa, vLk = the two ways of the rows and how much of the second. Needs uSf, cameraPosition. */
export const LAMP_VERT=/* glsl */`
vec3 lampSpot(vec3 at,vec2 q,out vec4 lw,out vec4 la,out float lk){vec2 to=cameraPosition.xz-at.xz;float far=max(length(to),.01),h=max(at.y-(${f(LAMP_SEA)}),.1),e=max(cameraPosition.y-(${f(LAMP_SEA)}),.2),s=q.y*.5+.5;to/=far;
float up=e/length(vec2(e,far)),lon=clamp((${f(L.reach[0])}+${f(L.reach[1])}*h)*min(1.,${f(L.low)}+1.5*up)+${f(L.reach[2])}*far*h/(h+e),0.,max(far-2.,0.)),wide=.27*(up*length(vec2(h,s*lon))+h)+.05;
vec2 m=uSf[15].xy;float a=atan(to.y*m.x-to.x*m.y,dot(to,m))*1.9098593,i=floor(a+.5),r=a-i;vec2 k=vec2(i,i+sign(r))*.5235988,c=cos(k),b=sin(k);la=vec4(m.x*c.x-m.y*b.x,m.x*b.x+m.y*c.x,m.x*c.y-m.y*b.y,m.x*b.y+m.y*c.y);lk=smoothstep(.43,.57,abs(r));lw=vec4(at.x,h,at.z,lon);
return vec3(at.xz+to*s*lon+vec2(-to.y,to.x)*q.x*wide,${f(LAMP_SEA)}).xzy;}
`;
/** xz = the place, w = the lean of the water there, u = the angle of one point of the screen. x = how much light, y = how much of it is a stroke. */
export const LAMP_GLSL=BIT+/* glsl */`
vec2 lampWay(vec4 lw,vec4 la,float lk,vec2 xz,float u,vec2 w){vec3 v=cameraPosition-vec3(xz.x,${f(LAMP_SEA)},xz.y);float l=length(v);v/=l;vec2 to=normalize(cameraPosition.xz-lw.xz),d=xz-lw.xz;float s=dot(d,to),R=sqrt(dot(d,d)+lw.y*lw.y);
vec3 h=v+vec3(-d.x,lw.y,-d.y)/R;vec2 q=h.xz/h.y+w*${f(L.lean)};float o=q.x*to.y-q.y*to.x,n=max(.02-dot(q,to),0.),M=clamp(1.-s/lw.w,0.,1.),E=(1.25*exp(-o*o*${f(L.aside)}-n*n*${f(L.near)})-.25)*min(1.,M*1.6)*smoothstep(-.6,.5,s);
if(E<=.05)return vec2(0.);float C=E*E,t=abs(uWaterTime-1750.),b=C*(${f(L.veil[0])}+${f(L.veil[1])}*C)*(.15+.85*M*M),g=0.;u*=l;
vec2 e=log2(max(max(${v2(L.cell)},l*min(v.y,.4)*${v2(L.high)}),max(u*${v2(L.points)},l*${v2(L.eye)})/vec2(1.,max(v.y,.004)))),i=exp2(floor(e)),k=fract(e),A=clamp(6.-10.*k,0.,1.),B=clamp(10.*k-4.,0.,1.);float D=E*(${f(L.many[0])}+${f(L.many[1])}*M)*pow((A.x+B.x)*(A.y+B.y),-.62);
for(int z=0;z<2;z++){float K=z<1?1.-lk:lk;if(K>.01){vec2 m=z<1?la.xy:la.zw,p=vec2(xz.x*m.y-xz.y*m.x,dot(xz,m))+t*vec2(.14,-.22);
for(int j=0;j<4;j++){vec2 y=vec2(j&1,j>>1),c=mix(A,B,y);if(c.x*c.y>0.)g=max(g,sqrt(K)*c.x*c.y*moonBit(p,i*(1.+y),vec2(1.1*t,6.2832+1.7*t),D));}}}
g*=${f(L.light[0])}+${f(L.light[1])}*C;return vec2(b+(1.-b)*g,g)*clamp(l*.3-.8,0.,1.);}
/** gold: deep where it is faint, pale in the heart of a stroke */vec3 lampGold(vec2 a){return mix(vec3(1.,.46,.11),vec3(1.,.61,.19),smoothstep(.05,.6,a.y));}
`;
