import * as T from 'three';
import {ISLAND_SEA_TONE} from './islandSea';
/**
 * SEA-SURF (Dec 23 2026, `?sea_surf=1`, DARK; _recovery-nov20/ISLAND-SURF-WATER.md): the island's ocean drawn like the water of the surf game. Owner: "fix the entire island water to make it more like the surf, the look is
 * really nice". A lazy piece: components/root/gameLoader.ts fetches it only with the switch, before the island is built, and hands it over through seaSurf.ts. It is laid over islandSea.ts (the shore's waves stay).
 *  - Slope: four swell trains (72, 34, 19, 9 m) running with the surf's waves, worked out in the fragment shader and faded by the size of a pixel; ripples from the surf's own picture. The sheet itself stays flat: nothing
 *    floats or drowns, and no triangle is added.
 *  - Light: the surf's (lib/surf/surfWave.ts, colours of surfLight.ts): lit and shaded sides, the sky by angle, a warm path and sparks under the sun or moon, then the air and the sky's own horizon colour. The lamp block and
 *    the tone mapping are taken out of this one program: the colours are those on the screen.
 *  - Notes: sfUp = how high a place stands in the swell (light comes through the crests, the hollows are deeper); the sea mixes sand only from .8 m on (the strip covers the rest: pure sand under it showed as a dotted
 *    line along its edge); looked at along the water it closes (sfA), so nobody looks past the end of the bed sheet.
 *  - Bed: near the surf deck the surf's reef, painted once, seen through the bent surface.
 */
/** Colours (screen) by time of day: deep, body, shallow, sky low, mid, high, sun, foam, foam in shade, lit sand, what the light does to the reef; the sun's height in degrees; calm (surfLight.ts). */
const LOOK:Record<string,readonly [readonly number[],number,number]>={
 day:[[0x07568a,0x12a3c4,0x72e2f6,0xbfe6fb,0x6cbcf5,0x1d6fdc,0xfff3cf,0xffffff,0x9fd0ea,0xf3e2b4,0xffffff],46,0],
 sunset:[[0x2a3a74,0x1d7f98,0x52b8bd,0xffc48a,0xf48fa8,0x6858c2,0xffc06a,0xfff0e0,0xa4b6cc,0xe6c192,0xb8c6cc],7.5,.5],
 night:[[0x0b2458,0x175590,0x2f7cac,0x28306a,0x171e58,0x090d36,0xc4cffa,0xc9d8f8,0x5a70b4,0x55609a,0x6a86c8],21,.75]};
const N=16,flat=(r:number,g:number,b:number,a:number)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,a]),1,1);t.needsUpdate=true;return t;},half=flat(128,128,128,128),bare=flat(236,225,200,0);
export const SEA_SURF_UNIFORMS={/** LOOK, then 11 = towards the sun, 12 = calm, strength of the relief, how narrow the light's path is, 13 = air far out, 14 = the sky a low sun leaves on the water, 15 = towards the sun, level (x, z) */uSf:{value:Array.from({length:N},()=>new T.Vector3())},
 /** the surf deck: middle, half sizes (0 = there is none) */uSfAt:{value:new T.Vector4()},uSfRip:{value:half as T.Texture},uSfBed:{value:bare as T.Texture}};
/** Under water, straight ahead: the dive spots' water (diveSea.ts) and the short veil over the picture as you cross the water line (app/globals.css .water-under; the page's own rule stays, this one lies over it). */
export const SEA_UNDER={mode:'day' as 'day'|'sunset'|'night',ahead:{day:'#119bbf',sunset:'#0c6a90',night:'#113d74'}};
let veil:HTMLStyleElement|null=null;
function setUnder(mode:string){const U=SEA_UNDER;U.mode=mode==='sunset'||mode==='night'?mode:'day';if(typeof document==='undefined'||!document.head)return;if(!veil){veil=document.createElement('style');document.head.append(veil);}veil.textContent=`.water-under{background-color:${U.ahead[U.mode]}!important}`;}
const goal=Array.from({length:N},()=>new T.Vector3());let left=0,first=true;
/** Day / sunset / night: eased over about three seconds, as the island's lamps are. */
export function setSeaSurf(mode:string){setUnder(mode);
 const [hex,elev,calm]=LOOK[mode]??LOOK.day,c=hex.map(h=>new T.Color(h)),e=elev*Math.PI/180,l=Math.hypot(288,198);c.forEach((x,i)=>goal[i].set(x.r,x.g,x.b));
 goal[11].set(-288/l*Math.cos(e),Math.sin(e),198/l*Math.cos(e));goal[15].set(-288/l,198/l,0);goal[12].set(calm,calm>.6?1.6:1,calm>.6?30:14);const [deep,body,,low,mid,high]=goal;
 goal[13].copy(low).lerp(body,.45).lerp(new T.Vector3().copy(low).lerp(mid,.55).lerp(deep,.58),Math.min(calm*2,1));goal[14].copy(mid).lerp(high,.35);
 left=3;if(first){first=false;left=.001;}}
export function stepSeaSurf(dt:number){if(left<=0||!(dt>0))return;left-=dt;const k=left<=0?1:1-Math.exp(-dt*4),u=SEA_SURF_UNIFORMS.uSf.value;for(let i=0;i<N;i++)u[i].lerp(goal[i],k);}

/** Swell: metres from crest to crest, the way it runs (degrees from south towards east; the surf's waves run 28), seconds from crest to crest, steepness. */
export const SWELL=[[72,28,8.4,.04],[34,2,5.6,.075],[19,58,4.1,.05],[9,6,2.8,.05]] as const;
const WRAP=3500,n5=(v:number)=>v.toFixed(5),dir=(a:number)=>[Math.sin(a*Math.PI/180),Math.cos(a*Math.PI/180)];
export const SWELL_VERT=`vSeaA=vec4(${SWELL.map(([l,a,s])=>{const [x,z]=dir(a),k=Math.PI*2/l;return `dot(p,vec2(${n5(x*k)},${n5(z*k)}))-mod(t*${(Math.round(WRAP/s)*Math.PI*2/WRAP).toFixed(7)},6.2831853)`;}).join(',')});`;
export const seaSurfVert=(src:string)=>{const a=src.indexOf('vSeaA=vec4('),b=src.indexOf('vSeaCam=',a);if(a<0||b<0)throw new Error('seaSurf: vertex');return src.slice(0,a)+SWELL_VERT+'\n '+src.slice(b);};
const v4=(k:(s:typeof SWELL[number])=>number)=>`vec4(${SWELL.map(s=>k(s).toFixed(4)).join(',')})`;
/** speeds in tiles a second that come out whole when the water's clock starts again */
const w=(v:number)=>(Math.round(v*WRAP)/WRAP).toFixed(6);
/** islandSea.ts SEA_CLEAR with clearer shallows: the sand shows through the first metres, pale aqua first, then turquoise. Read by every program that draws the shore (seaClear). */
export const SURF_SAND_W='vec3 seaSandW(float d){return exp(-max(d+.35,0.)*vec3(.62,.42,1.7));}';
export const SURF_HEAD='uniform vec3 uSf[16];uniform vec4 uSfAt;uniform sampler2D uSfRip,uSfBed;\n';
/** Before the shore's waves: slope, depth, the water's own colour and the bed under it. sfW = swell slope, sfR = ripples' slope. */
export const SURF_BASE=`vec2 gx=dFdx(vWaterXZ),gy=dFdy(vWaterXZ);vec3 sfV=cameraPosition-vec3(vWaterXZ.x,-.43,vWaterXZ.y);float sfL=length(sfV);sfV/=sfL;
float calm=uSf[12].x,sfE=sfL*max(1.-2.*sfV.y,.14),sfFar=clamp(sfE*.0128-.15,0.,1.),hush=clamp(1.15-sfL*.0068-sfV.y*.7,0.,1.);
vec4 ph=vSeaA+(seaN-.5)*vec4(1.6,2.5,3.,3.4)+wp*vec4(.4,.8,1.1,1.5),keep=(.3+1.2*seaN)*clamp(1.40625-pxS*${v4(s=>1/(s[0]*.32))},0.,1.)*(.5+.5*smoothstep(2.,24.,d)),pf=fract(ph*.1591549)*2.-1.,sn=4.*pf*(abs(pf)-1.),cf=abs(pf)*2.-1.,am=cf*(1.5-.5*cf*cf)*(1.-.4*sn)*${v4(s=>s[3])}*keep;
float sfUp=dot(sn,keep*vec4(.2,.35,.25,.2));
vec2 sfW=${SWELL.map((s,i)=>{const [x,z]=dir(s[1]);return `am.${'xyzw'[i]}*vec2(${n5(x)},${n5(z)})`;}).join('+')};
vec4 r1=vec4(.5),r2=r1;
if(pxS<1.8&&d>2.5){const mat2 A=mat2(.02083,.03125,-.03125,.02083);r2=textureGrad(uSfRip,A*vWaterXZ+seaN*.15-uWaterTime*vec2(${w(.022)},${w(.03)}),A*gx,A*gy);
if(pxS<.3&&uWaterDetail>.5){const mat2 B=mat2(.09375,-.04167,.04167,.09375);r1=textureGrad(uSfRip,B*vWaterXZ+uWaterTime*vec2(${w(.055)},${w(.07)}),B*gx,B*gy);}}
vec2 sfR=((r1.xy-.5)*1.2+(r2.xy-.5)*.9)*(.12+.88*hush)*(.36+.44*rough);
vec3 sfN=vec3(-sfW-.5*sfR,1.).xzy;sfN*=1.5-.5*dot(sfN,sfN);
float dep=.3+.2*max(dd,0.),deck=99.;if(uSfAt.z>0.){deck=length(max(abs(vWaterXZ-uSfAt.xy)-uSfAt.zw,0.));dep=min(dep,1.7+1.6*seaN+9.*smoothstep(12.,60.,deck));}
float dk=smoothstep(1.,8.,dep);
vec3 low=mix(mix(uSf[2],uSf[1],min(.15+.55*dk+.4*sfFar,1.)),uSf[0],(.25+.35*calm)*max(min(sfE*.006,1.),dk*.4));
low=mix(low,uSf[2],clamp(sfUp,0.,1.)*.32*(1.-.5*sfFar));low+=low*min(sfUp,0.)*.14;
float see=(1.-smoothstep(12.,40.,sfL))*exp(-.55*max(dep-1.6,0.))*smoothstep(.03,.2,sfV.y);
if(see>.12&&deck<30.){vec2 dn=-.8*sfV.xz-.3*sfW;
vec3 g=textureGrad(uSfBed,(vWaterXZ+dn*dep)*.026,gx*.055,gy*.055).rgb;g=mix(g,vec3(dot(g,vec3(.3,.55,.15))),.25*calm);g*=g;
g*=uSf[10]*(vec3(.8,.92,.95)+uSf[6]*smoothstep(.1,.8,lc.a)*.7)*vec3(1.04,1.165,1.165)/(1.+vec3(.3,.045,.025)*dep);low=mix(low,g+uSf[2]*(.05+.12*calm),see);}
diffuseColor.rgb=low;
{`;
/** After the shore's waves: the light on the slope, the sky, the sun, foam, then the air. sfA = how much of it stands on a surface one sees through. */
export const SURF_OVER=`float swimFoam=0.,sfA=0.,fo=gSea.x;
{vec2 tip=-(sfW+.24*sfR);float wv=gSea.y-gSea.z,lt=clamp(1.+uSf[12].y*(1.-.8*sfV.y)*(2.4*dot(tip,uSf[15].xy)-1.7*dot(tip,sfV.xz*1.05))+.3*wv,.55,1.6);
vec3 c=outgoingLight*lt,R=reflect(-sfV,sfN);
float gz=1.-max(dot(sfN,sfV),0.),g4=gz*gz;g4*=g4;float fr=.02+.75*g4*(.42+.58*gz),pat=smoothstep(.2,.95,r1.b*.5+r1.a*.4+dot(sfN.xz,sfV.xz)*.9);
fr=max(fr,(1.-smoothstep(14.,60.,sfL))*(.03+mix(.11,.07,calm)*pat));fr*=1.-calm*1.1*(1.-.5*smoothstep(60.,300.,sfL));
vec3 mir=mix(mix(mix(uSf[3],uSf[4],min(R.y*5.,1.)),uSf[5],clamp(R.y*1.4-.12,0.,1.)),uSf[14],.6*min(calm*2.,1.));
c=c*(1.-.62*fr)+mir*fr*max(1.05-.55*c,0.);
float rs=dot(R,uSf[11]),sp=0.;if(rs>.55){c+=uSf[6]*exp(uSf[12].z*(rs-1.))*.9*calm*(.45+1.1*r2.b);if(rs>.95&&uSunGlitter>0.){float q=exp(60.*(rs-1.));sp=smoothstep(.60,.74,r1.b*.62+r2.b*.38+.26*(q-.62))*smoothstep(.12,.5,q)*.75;c+=uSf[6]*sp;}}
if(deck<4.){float l=.55*max(1.-deck/(.7+1.7*lc.g),0.)+.2*(1.-smoothstep(1.,6.,deck))*seaN;fo=max(fo,smoothstep(.95-l,1.3-l,lc.r+.25*lc.g)*smoothstep(0.,.2,l));}
c=mix(c,mix(uSf[8],uSf[7],.3+.7*max(gSea.w,lc.r)),fo*.94);
sfA=max(max(fr*1.5,sp),max(min(abs(lt-1.)*1.4,.65),min(2.1-sfV.y*8.,1.)));
float q=max(1.-3.3*sfV.y,0.);c=mix(c,uSf[13],q*q*(1.-exp(-sfL*(.004+.004*calm)))*.85);
outgoingLight=mix(c,uSf[3],smoothstep(260.,490.,sfL));}`;
const SURF_ALPHA='diffuseColor.a+=(1.-diffuseColor.a)*max(max(fo,sfA),uSeaBlue.w);diffuseColor.a+=(1.-diffuseColor.a)*swimFoam;}';
/** [first words, the words after it (they stay), new text]: what goes out of the finished ocean source (islandSea.ts on) and what comes in. */
const CUTS:readonly [string,string,string][]=[
 ['{\n     // Depth: pale','if(uWaterDetail>.5){for(int i=0;i<',SURF_BASE],
 ['diffuseColor.rgb*=uWaterNight;','float crest=0.;','diffuseColor.rgb=mix(diffuseColor.rgb,uSf[9],seaSandW(max(d,.8)));'],
 ['#include <specularmap_fragment>','#include <aomap_fragment>',''],
 ['vec3 outgoingLight =','#include <envmap_fragment>','vec3 outgoingLight=diffuseColor.rgb;'],
 ['if(uSunGlitter>0.){vec2 q=vWaterXZ*vec2(1.7,4.6)','}\n}\n\t#include <color_fragment>','}'],/* the shore's small ticks: the sparks of SURF_OVER instead */
 ['float swimFoam=0.;','\n    if(uSwimFx.z>0.)',SURF_OVER],
 ['diffuseColor.a+=(1.-diffuseColor.a)*max(max(gSea.x','\n    #endif',SURF_ALPHA],
 ['#include <tonemapping_fragment>','#include <colorspace_fragment>',''],
 ['#ifdef USE_FOG\n    {vec3 dv=','#include <premultiplied_alpha_fragment>','']];
/** The shore's own waves are only worked out near a shore or a shoal (they are nothing past 34 m; the dark patches fade out on the way). */
const NEAR:readonly [string,string][]=[['if(reachS>0.){','if(reachS>0.&&dd<34.){'],['smoothstep(1.5,5.,d))','smoothstep(1.5,5.,d)*smoothstep(34.,18.,d))']];
export function seaSurfOcean(src:string):string{
 let out=src;for(const [a,b] of NEAR){if(!out.includes(a))throw new Error('seaSurf near: '+a);out=out.replace(a,b);}
 for(const [a,b,to] of CUTS){const i=out.indexOf(a),j=out.indexOf(b,i+1);if(i<0||j<0)throw new Error('seaSurf: '+a);out=out.slice(0,i)+to+'\n'+out.slice(j);}
 const at=out.indexOf('float waterRibbon(vec2 q');if(at<0)throw new Error('seaSurf: head');
 return (out.slice(0,at)+SURF_HEAD+out.slice(at)).replace('outgoingLight+=waterGlim;','').replace('vec3(.86,.95,.94)','uSf[7]').replace('vec3(.84,.93,.96)*uWaterNight','uSf[7]');
}
/** The strip along the shore (islandSea.ts islandSeaStrip): the same waves, froth and wet sand in the surf's colours, without the lamp and the tone mapping (it takes no shadow either). */
const STRIP:readonly [string,string][]=[
 [/* the sand it lies on, as it is on the screen */`vec3 sandC=vec3(${ISLAND_SEA_TONE.sand.join(',')}),seaC=uSeaBlue.rgb*uWaterNight*(1.+.5*uSeaBlue.w)`,'vec3 sandC=uSf[9],seaC=uSf[2]*vec3(.95,.92,.82)'],
 [/* never purer than the water itself: without red it stood as a bright band before the paler sea */'vec3 waterC=max(sandC+(seaC-sandC)*k3/a,0.)','vec3 waterC=max(sandC+(seaC-sandC)*k3/a,uSf[2]*.8)'],
 [`mix(vec3(${ISLAND_SEA_TONE.damp.join(',')}),waterC,cover)`,'mix(uSf[9]*vec3(.5,.45,.42),waterC,cover)'],
 [`mix(vec3(${ISLAND_SEA_TONE.under.join(',')})*mix(vec3(1.),uWaterNight,.5),vec3(${ISLAND_SEA_TONE.foam.join(',')}),lit)`,'mix(uSf[8],uSf[7],.35+.65*lit)'],
 ['waterC=mix(waterC,uSeaSky,vRide.z*cover)','waterC=mix(waterC,mix(uSf[4],uSf[5],.3),vRide.z*cover*(1.-.6*uSf[12].x))'],
 ['vec3 waterGlow=(film*vec3(.05,.062,.07)*1.5*fo.g+cover*k3.r*(1.-foam)*vec3(.003,.03,.085)*uWaterNight.b)*uWaterNight.b*own;','diffuseColor.rgb+=(waterLight*uSf[6]*.5+film*fo.g*.09*uSf[4]);{float l=length(vViewPosition);diffuseColor.rgb=mix(diffuseColor.rgb,mix(uSf[1],uSf[13],min(l*.004,.8)),cover*(1.-foam*.5)*smoothstep(15.,110.,l)*.9);}']];
export function seaSurfStrip(src:string):string{let out=src;for(const [a,b] of STRIP){if(!out.includes(a))throw new Error('seaSurf strip: '+a);out=out.replace(a,()=>b);}
 for(const [a,b,to] of [['#include <specularmap_fragment>','#include <aomap_fragment>',''],['vec3 outgoingLight =','#include <envmap_fragment>','vec3 outgoingLight=diffuseColor.rgb;'],['#include <tonemapping_fragment>','#include <colorspace_fragment>','']]){const i=out.indexOf(a),j=out.indexOf(b,i+1);if(i<0||j<0)throw new Error('seaSurf strip: '+a);out=out.slice(0,i)+to+'\n'+out.slice(j);}
 return out.replace('void main() {',()=>'uniform vec3 uSf[16];\nvoid main() {');}
/** The two pictures (the surf's own painters), made once, softly, after the island stands. */
export function paintSeaSurf(renderer:T.WebGLRenderer):()=>void{
 let gone=false,made:{dispose():void}|null=null;const U=SEA_SURF_UNIFORMS;
 void import('../surf/surfPaint').then(m=>{if(gone)return;const p=m.paintSea(renderer);made=p;void p.softly().then(()=>{if(gone)return;U.uSfRip.value=p.ripple;U.uSfBed.value=p.bed;});}).catch(()=>{/* the flat texels stay: a sea without ripples */});
 return()=>{gone=true;U.uSfRip.value=half;U.uSfBed.value=bare;made?.dispose();made=null;};
}
