import {REEF_PLAN_GLSL} from './reefPlan';
import * as T from 'three';
import {FOAM_M,ISLAND_SEA_UNIFORMS,ISLAND_SEA_TONE,ROLL} from './islandSea';
import {SEA_SURF} from './seaSurf';
import {conductor,TURN_MS} from '../conductor';
import {createSeaSwell,swellProgram} from './seaSwell';export {HEAD as swellHead,SWELL_SEEN} from './seaSwell';
import {CREST_LAG,LACE_M,createSeaCrest,type CrestSource} from './seaCrest';
import {WATER_UNIFORMS} from './waterSurface';
/** handed on to whoever has only SEA_SURF.m (the west rock, shoreWest/look.ts: importing the water there closed a circle through the park's layout) */export {WATER_UNIFORMS};
import {easeSandTone,GRASS_DAY,GRASS_NIGHT,GRASS_SUNSET,PAVE_NIGHT} from './groundTint';
import {DUSK_TONE,seaColours} from './seaTone';
import {MOON_GLSL,MOON_POINT,MOON_SEA,MOON_STRIP} from './moonPath';import {LAMP_VERT,LAMP_GLSL,LAMP_SEA} from './lampPath';
import {SEE_FLAT,SEE_GLSL} from './seaSee';
import {sandPicture} from './sandPicture';
import {PEAK_GLSL} from './seaPeaks';
import {WAVE_LAID,WAVE_LIFE,WAVE_READ,WAVE_VERT} from './seaShoreWave';
import {loadWarmFor} from './loadWarm';
import {cove} from '../town/shoreHills/gate';/* ?cove=1: the south cove's own water (coveSea.ts); without it not a letter of the programs changes */
import {seaMatch} from './seaMatchGate';/* ?seamatch=1: the tones lie where the depth is (seaMatch.ts); without it nothing changes */
export {DUSK_TONE,NIGHT_TONE} from './seaTone';
/**
 * SEA-SURF (Dec 23 2026, on since Dec 24 2026, `?sea_surf=0` = off; _recovery-nov20/ISLAND-SURF-WATER.md): the island's ocean drawn like the water of the surf game. Owner: "fix the entire island water to make it more like the surf, the look is
 * really nice". A lazy piece: components/root/gameLoader.ts fetches it only with the switch, before the island is built, and hands it over through seaSurf.ts. It is laid over islandSea.ts (the shore's waves stay).
 *  - Slope: four swell trains (72, 34, 19, 9 m) running with the surf's waves, worked out in the fragment shader and faded by the size of a pixel; ripples from the surf's own picture. The sheet itself stays flat: nothing
 *    floats or drowns, and no triangle is added.
 *  - Light: the surf's (lib/surf/surfWave.ts, colours of surfLight.ts): lit and shaded sides, the sky by angle, a warm path and sparks under the sun or moon, then the air and the sky's own horizon colour. The lamp block and
 *    the tone mapping are taken out of this one program: the colours are those on the screen.
 *  - Notes: sfUp = how high a place stands in the swell (light comes through the crests, the hollows are deeper); the sea mixes sand only from .8 m on (the strip covers the rest: pure sand under it showed as a dotted
 *    line along its edge); looked at along the water it closes (sfA), so nobody looks past the end of the bed sheet.
 *  - Bed: near the surf deck the surf's reef, painted once, seen through the bent surface.
 */
const N=28,flat=(r:number,g:number,b:number,a:number)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,a]),1,1);t.needsUpdate=true;return t;},half=flat(128,128,128,128),bare=flat(236,225,200,0),calmTile=flat(128,128,110,0);
export const SEA_SURF_UNIFORMS={/** LOOK, then 11 = towards the sun, 12 = calm, strength of the relief, how narrow the light's path is, 13 = air far out, 14 = the corals' tone, 15 = towards the sun, level (x, z), 16 = the hollows, 17 = a lit crest, 18 = froth in the shade, 19 = the sky a wave's back shows, 20 = the sand under the water (only the two programs that show it read this one), 22 = how much of the sky lies on level water, and on a ripple that catches the light */uSf:{value:Array.from({length:N},()=>new T.Vector3())},
 /** the surf deck: middle, half sizes (0 = there is none) */uSfAt:{value:new T.Vector4()},uSfRip:{value:half as T.Texture},uSfBed:{value:bare as T.Texture},/** the open sea's picture (seaSurfPaint.ts) */uSfSea:{value:calmTile as T.Texture}};
const goal=Array.from({length:N},()=>new T.Vector3());let left=0,first=true;
/** Under water, straight ahead: the dive spots' water (diveSea.ts) and the short veil over the picture as you cross the water line (app/globals.css .water-under; the page's own rule stays, this one lies over it). */
export const SEA_UNDER={mode:'day' as 'day'|'sunset'|'night',ahead:{day:'#119cbe',sunset:'#0b6c90',night:'#114075'}};
let veil:HTMLStyleElement|null=null;
function setUnder(mode:string){const U=SEA_UNDER;U.mode=mode==='sunset'||mode==='night'?mode:'day';if(typeof document==='undefined'||!document.head)return;if(!veil){veil=document.createElement('style');document.head.append(veil);}veil.textContent=`.water-under{background-color:${U.ahead[U.mode]}!important}`;}
const sandGoal=new T.Vector3(1,1,1),lawnGoal=new T.Vector3(1,1,1),paveGoal=new T.Vector3(1,1,1);
/** SHORE-1, a trial for the owner (?shore_dusk=1, off): the day's way of running up the beach (seaShoreWave.ts) at sunset and at night as well. Colours stay the hour's own. The sunset sea he approved (Dec 25 2026) is the one without it. */
const DUSK_WAVES=typeof location!=='undefined'&&/[?&]shore_dusk=1(&|$)/.test(location.search);
/** Day / sunset / night: eased over about three seconds, as the island's lamps are. The colours: seaTone.ts. */
export function setSeaSurf(mode:string){setUnder(mode);seaColours(mode,goal);if(DUSK_WAVES)goal[25].x=1;
 {const d=mode==='sunset'?DUSK_TONE.find(t=>t[0]===9):undefined;if(d)sandGoal.set(d[1]*1.42,d[2]*1.63,d[3]*1.99)/* the dry sand: paler than the wet strip the sea lays on it (owner, Dec 28 2026) */;else if(mode==='night')sandGoal.set(.56,.66,1)/* moonlit blue like the sea beside it, not beige */;else sandGoal.set(1.45,1.50,2.40)/* pale warm cream, not cardboard (owner, Dec 25 2026: "what do you think about the sand?") */;lawnGoal.fromArray(mode==='sunset'?GRASS_SUNSET:mode==='night'?GRASS_NIGHT:GRASS_DAY);if(mode==='night')paveGoal.fromArray(PAVE_NIGHT);else paveGoal.set(1,1,1);}left=3;if(first){first=false;left=.001;}}
export function stepSeaSurf(dt:number){seaMatch()?.stepSeaMatch(dt);if(left<=0||!(dt>0))return;left-=dt;const k=left<=0?1:1-Math.exp(-dt*4),u=SEA_SURF_UNIFORMS.uSf.value;for(let i=0;i<N;i++)u[i].lerp(goal[i],k);easeSandTone(sandGoal,k,lawnGoal,paveGoal);}

/** The open sea's picture is read twice: [metres a tile, the way it runs (degrees from south towards east; the surf's waves run 28), metres a second, steepness]. */
export const SEA_LAYERS=[[128,28,3.2,.62],[44,-14,2.1,.42]] as const;
const WRAP=3500,n5=(v:number)=>v.toFixed(5),dir=(a:number)=>[Math.sin(a*Math.PI/180),Math.cos(a*Math.PI/180)];
/** speeds in tiles a second that come out whole when the water's clock starts again */
const w=(v:number)=>(Math.round(v*WRAP)/WRAP).toFixed(6);
/** The two places in the picture are linear in xz: worked out per vertex. */
export const swellVert=()=>`vSeaA=vec4(${SEA_LAYERS.map((l,k)=>`${turn(k)}*p-vec2(0.,fract(t*${w(l[2]/l[0])}))`).join(',')});`;
/** xz -> the tile (u along the crest, v the way the waves run), and a slope in the tile back to the ground */
const turn=(k:number)=>{const [m,a]=SEA_LAYERS[k],[x,z]=dir(a);return `mat2(${n5(z/m)},${n5(x/m)},${n5(-x/m)},${n5(z/m)})`;},back=(k:number)=>{const [x,z]=dir(SEA_LAYERS[k][1]);return `mat2(${n5(z)},${n5(-x)},${n5(x)},${n5(z)})`;};
/** LAMPSEA (Dec 31 2026): a lamp's light on the water in the moon's way (lampPath.ts), handed to whoever has lamps over the sea. `lean` = the slope of the large swell under a place, from the sea's own picture (one read): the first
 *  layer of SURF_BASE's sfW, at the share it has by the shore and round the deck. `leanAt`: its place in that picture, per vertex, from the place on the water. */
export const LAMP_PATH={sea:LAMP_SEA,vert:LAMP_VERT,frag:LAMP_GLSL,uniforms:()=>({uSf:SEA_SURF_UNIFORMS.uSf,uSfSea:SEA_SURF_UNIFORMS.uSfSea}),
 leanAt:`vec2 lampLeanAt(vec2 p){return ${turn(0)}*p-vec2(0.,fract(uWaterTime*${w(SEA_LAYERS[0][2]/SEA_LAYERS[0][0])}));}\n`,lean:`vec2 lampLean(vec2 at){return ${back(0)}*(texture2D(uSfSea,at).xy-.5)*${(SEA_LAYERS[0][3]*.42).toFixed(3)};}\n`} as const;
/** islandSea.ts SEA_CLEAR with clearer shallows: the sand shows through the first metres, pale aqua first, then turquoise. Read by every program that draws the shore (seaClear). */
/** The floor by the surf deck lies as the ride's does: turned like the break (lib/surf/surfLight.ts surfTurn, degrees), one picture this many metres (surfWave.ts). tests/surf-isle.cjs holds both against theirs. */
export const DECK_REEF={turn:108,tile:32} as const;
const reefTurn=(()=>{const a=-DECK_REEF.turn*Math.PI/180,c=Math.cos(a)/DECK_REEF.tile,s=Math.sin(a)/DECK_REEF.tile;return `mat2(${n5(c)},${n5(s)},${n5(-s)},${n5(c)})`;})();
export const SURF_SAND_W='vec3 seaSandW(float d){return exp(-max(d+.35,0.)*vec3(1.1,.42,1.7));}';
export const SURF_HEAD=`uniform vec3 uSf[26];uniform vec4 uSfAt;uniform sampler2D uSfRip,uSfBed,uSfSea;\n${PEAK_GLSL}\nfloat seaNoise(vec2 p){p*=.11;return .5+.5*sin(p.x+1.7*sin(p.y*.8))*sin(p.y*1.2+1.7*sin(p.x*.7));}\n`;
export const seaSurfVert=(src:string)=>{const a=src.indexOf('vSeaA=vec4('),b=src.indexOf('vSeaCam=',a);if(a<0||b<0)throw new Error('seaSurf: vertex');return src.slice(0,a)+swellVert()+'\n '+src.slice(b);};
/** The froth tile, only near a shore or the surf deck. */
const SURF_READ=`vec2 gx=dFdx(vWaterXZ),gy=dFdy(vWaterXZ),lq=(vWaterXZ+.3*sin(vWaterXZ.yx*.85+uWaterTime*.5))*${(1/LACE_M).toFixed(5)},dq=vWaterXZ-uSfAt.xy;
/* the surf's painted bed and its net of light: by the deck, and round a low lens anywhere on the shelf (Dec 24: "see through clarity") */bool byDeck=uSfAt.z>0.&&dot(dq,dq)<(cameraPosition.y<26.?4600.:1900.),wade=pxS<.038&&d>10.&&cameraPosition.y<9.;byDeck=byDeck||wade;if((d<13.||byDeck)&&pxS<1.6){lc=textureGrad(uSeaFoam,lq,gx*${(1/LACE_M).toFixed(4)},gy*${(1/LACE_M).toFixed(4)});
if(uWaterDetail>1.5&&pxS<.2){float l2=textureGrad(uSeaFoam,vec2(lq.y,-lq.x)*.71+uWaterTime*vec2(.004,-.006),gx*.15,gy*.15).a;lc.a=sqrt(lc.a*l2)+.3*min(lc.a,l2);}}
`;
/** Before the shore's waves: the sea's picture (a = large, b = small), slope, depth, the water's own colour and the bed under it. sfW = swell slope, sfH = how high a place stands (0 = calm), sfB = the small layer's share:
 *  a breaking crest close by reads the froth in place of the ripples (never both);
 *  it is not read where a pixel is wide, nor near a shore (there the shore's own waves and the froth tile are). */
export const SURF_BASE=`vec3 sfV=cameraPosition-vec3(vWaterXZ.x,-.43,vWaterXZ.y);float sfL=length(sfV);sfV/=sfL;
float calm=uSf[12].x,sfB=clamp(1.3-pxS*.9,0.,1.)*clamp(d*.125-1.6,0.,1.);
float cap=0.;const mat2 RF=${reefTurn};const mat2 MA=${turn(0)},MB=${turn(1)};
vec4 a=textureGrad(uSfSea,vSeaA.xy+vec2(.05+wp*.05,.03),MA*gx,MA*gy),b2=vec4(.5,.5,.4,0.),r1=vec4(.5);
/* round a low lens out on the shelf: the surf's long strokes in place of the sea's small layer (never both); the froth's lumps lay there as dark smudges and beige blobs (owner's picture, Dec 24 2026) */vec4 st=vec4(.5);if(wade){const float S=.16;st=textureGrad(uSfRip,S*vWaterXZ+uWaterTime*vec2(${w(.055)},${w(.07)}),S*gx,S*gy);/* the sea's own ripples (surfPaint.ts RIPPLE_SEA): short and round, a lit and a dark side each */st.xy=.5+(st.xy-.5)*1.50;}else if(sfB>0.){b2=mix(b2,textureGrad(uSfSea,vSeaA.zw+vec2(.37+wp*.04,.045),MB*gx,MB*gy),sfB);cap=b2.a*smoothstep(.55,.82,a.b)*clamp(dd*.009-2.07,0.,1.);}
float D=max(dd,0.),deck=99.;if(uSfAt.z>0.){deck=length(max(abs(dq)-uSfAt.zw,0.));/* a tongue of sand, not a spotlight (Dec 24); it stands still: never from the waves' own picture */D=min(D,uSf[22].z+max(deck-12.-16.*sin(vWaterXZ.x*.05+3.*s.b),0.)*(.7+.015*deck));}
D*=1.-min(D*.025,1.)*(1.1*s.b-.55-.14*wp);
/* the outer reef: torn bands of all sizes, never a row of ovals (the owner's 8:54 pictures); reefPlan.ts */float R=s.a;if(D>50.){${REEF_PLAN_GLSL}R=max(R,2.+min(D*.012-.6,.62)*(reef+.7));}
/* a patch of reef: the painted coral (surfPaint.ts) in place of the small ripples, never both */vec3 rf=vec3(.3);float cor=.55;
if(byDeck)r1.xyz=lc.bgg;else if(R>2.1&&pxS<.7){rf=textureGrad(uSfBed,(vWaterXZ+.7*(a.xy-.5))*.029,gx*.029,gy*.029).rgb;rf*=rf;float lum=dot(rf,vec3(.33)),far=max(smoothstep(.3,.7,pxS),smoothstep(.20,.07,sfV.y));/* seen low along the water the painted corals drew out into pink streaks *//* only the coral darkens (the ripples of the sand between read as rings from the air); its colour goes over from rose and gold to violet, garden by garden */cor=mix(smoothstep(.5,.36,lum),.55,far)*smoothstep(.006,.025,pxS);R+=.55*(.3-lum)*(1.-far);rf=mix(mix(vec3(lum),rf,1.35)*mix(vec3(2.7,.84,.78),vec3(2.2,.80,1.08),.5+.5*sin(vWaterXZ.x*.043+2.*sin(vWaterXZ.y*.037))),vec3(.11,.44,.53),far);/* far off a garden is a shade deeper than the water, not its red up and its green down: that was a purple smear (owner, Dec 24 2026) */}else if(cap>.12&&pxS<.12){vec4 k=textureGrad(uSeaFoam,lq*.8,gx*.25,gy*.25);r1.yz=mix(vec2(k.b,k.r*1.3-.25),r1.yz,smoothstep(.04,.12,pxS));}else if(pxS<.12&&d>.8&&uWaterDetail>.5){/* long brushed strokes, 4.3 m by 2.7 m: longer ones, seen along their length, ran at the camera as pink streaks (owner, Dec 24 2026); as on the surf's water */const float B=.16;r1=mix(textureGrad(uSfRip,B*vWaterXZ+uWaterTime*vec2(${w(.055)},${w(.07)}),B*gx,B*gy),r1,smoothstep(.04,.12,pxS));r1.xy=.5+(r1.xy-.5)*1.7*smoothstep(12.,5.,cameraPosition.y)*(1.-smoothstep(2.,2.1,R));/* steep across a stroke, only from low by the water: from the air they lay on the sea like hair, with a bald patch round every coral (owner's pictures, Dec 24 2026) */}
/* over the shelf the water lies glassy (Dec 24, the owner's flight pictures: strokes hid the floor); the open sea keeps its swell */float out0=clamp(dd*.009-2.07,0.,1.),near=0.,open1=out0,rk=byDeck?0.:.42;if(pxS<.05){float lo=smoothstep(12.,5.,cameraPosition.y);near=smoothstep(.05,.012,pxS)*lo;if(byDeck)rk=wade?(deck<60.?.31*clamp(4.2-pxS*110.,0.,1.):.31):0.;/* the close-up floor takes over without an edge: the painted corals, the small layer and the strokes meet it with the same values (owner's pictures, Dec 24 2026) */if(wade){r1=st;r1.xy=.5+(st.xy-.5)*lo*(R>2.05?clamp(1.6-pxS*42.,0.,1.):1.);cor=0.;}else if(d>10.){float q=1.-clamp(4.2-pxS*84.,0.,1.)*clamp(4.5-.5*cameraPosition.y,0.,1.);b2.xyz=mix(vec3(.5,.5,.4),b2.xyz,q);cor*=q;}open1=max(out0,near);/* no line where the near ripples begin; and from the air none at all: they lay round the surf deck as a disc of fish scales (owner's picture, Dec 24 2026) */}/* from low by the water: there the swell shows its shape again (owner, Dec 24 2026: "it's so flat") */float keep=rough*min(.72+.024*d,1.)*(.42+.58*open1),sfH=((a.b-.42)*.85+(b2.b-.4)*.5)*keep;
vec2 sfW=(${back(0)}*(a.xy-.5)*${SEA_LAYERS[0][3]}+${back(1)}*(b2.xy-.5)*${SEA_LAYERS[1][3]})*keep,sfR=(r1.xy-.5)*rk;
vec3 k=smoothstep(vec3(5.,30.,225.),vec3(26.,120.,320.),vec3(D));
/* the bank round the surf deck, from low by the water: the reef you surf over (lib/surf/surfWave.ts: the same picture at the same size, turned the same way, so the corals under you stay where they are while the ride's sea takes over; owner, Dec 26 2026: "you can see the water is different"). Its sand and corals lie in THIS water's colour, never paler than the sea beside them: a pale bank was a grey white patch in the dark sea (Dec 24). Whole within 22 m, gone at 56, nothing from the air */
float bed=0.;if(byDeck&&deck<60.){bed=smoothstep(56.,22.,deck+8.*sin(vWaterXZ.x*.07+4.*s.b))*smoothstep(26.,14.,cameraPosition.y)*smoothstep(130.,50.,sfL)*smoothstep(.015,.10,sfV.y);cor*=1.-bed;}
vec3 low=mix(mix(mix(uSf[21],uSf[2],k.x),uSf[1],k.y),uSf[0],k.z);
if(R>2.1&&k.z<1.)low*=1.-(vec3(.33,.45,.43)-rf*vec3(1.55,.85,.7))*((.92-.92*k.z)*smoothstep(2.28,2.56,R)*cor);
low+=(uSf[21]-low)*(s.b*s.b*(.35-.35*k.z));
if(pxS<.05){low=mix(low,uSf[1],near*.42);/* on the steep side of a swell every ripple by the lens caught the light: pink marble at sunset (Dec 26 2026). Close by the big wave leans no more than this */sfW*=min(1.,(.04+.008*sfL)/max(length(sfW),.001));}/* a clear, full turquoise close by: the pale one lay over everything like milk */low*=1.+clamp(sfH,-.24,.30)*vec3(1.2,.50,.25);
if(bed>.02){vec4 g4=textureGrad(uSfBed,RF*(vWaterXZ-1.2*sfV.xz-1.*(sfW+sfR)),RF*gx,RF*gy);/* A = how much is grown over */vec3 g=g4.rgb*g4.rgb;float co=smoothstep(.34,.72,g4.a);g=mix(vec3(.79,.79,.65),g,.35+.65*co);/* the ridges in the sand, bent by the surface, were rings on the water */
low=mix(low,g*(vec3(.86)+uSf[6]*(.45*smoothstep(.1,.8,lc.a)))*(low*mix(vec3(1.12,1.30,1.72),vec3(.6),co)+uSf[10]*mix(vec3(.035,.08,.14),vec3(.74,.55,.66),co)),bed*(.92-.14*co));}
float see=wade&&deck>=60.?1.:0.;if(see>.12&&byDeck){see=smoothstep(44.,4.,sfL)*.35*smoothstep(10.,22.,d)*smoothstep(60.,78.,deck)*min(1.7-pxS*45.,1.)*clamp(4.5-.5*cameraPosition.y,0.,1.)*(1.-k.z)*smoothstep(.03,.2,sfV.y);D=min(D,15.);
if(see>.12){vec2 dn=-.8*sfV.xz-.25*(sfW+sfR);
/* round a swimmer the same reef at twice the detail, its sand opened up, its blues calmer */const float own=1.,z=.061;vec3 g=textureGrad(uSfBed,(vWaterXZ+dn*(.3+.2*D))*z,gx*z,gy*z).rgb;g=mix(g,vec3(dot(g,vec3(.3,.55,.15))),.25*calm);g*=g;g=mix(g,vec3(.78,.77,.63),own*(.88-.88*smoothstep(2.,2.26,R)));/* corals only where the reef is from the air, bare sand between */{/* the corals as rosy as from the air (they stood grey green round a swimmer, Dec 24) */float q=smoothstep(.10,.42,dot(g,vec3(.33)))*(1.-(1.-own)*smoothstep(.28,.55,1.-g.b/(g.g+.01)));/* by the deck too: its yellows read olive, they go over to rose and violet */g=mix(mix(mix(vec3(1.7*g.r+.75*g.g,.12*g.g+.40*g.b,.62*g.g+1.05*g.b),g*vec3(2.1,.92,1.12),own),g,q),uSf[20]*uSf[20],own*q*.6);}
g*=uSf[10]*(vec3(.8,.92,.95)+uSf[6]*smoothstep(.1,.8,lc.a)*(.7+.7*own))*(1.+own*(calm*calm*calm*3.06+max(calm-.5,0.)*vec3(-.8,3.6,-1.9)))*vec3(1.04+.36*calm,1.165-.14*calm,1.165)/(1.+vec3(.3,.045,.025)*(.3+.2*D));/* from .12 on, without a step: it drew a line round the swimmer */low=mix(low,g+uSf[2]*(.05+.12*calm),(see-.12)*(1.136-(.028*D+.8*calm)*own));/* deeper: more of the water's turquoise over the sand */}}
diffuseColor.rgb=low;
{`;
/** The shore's waves (in place of islandSea.ts ISLAND_SEA_CREST; the same waves, clock and places as the strip's, so a front that breaks out here is the one that runs up the sand).
 *  m = metres since the nearest front passed here (minus: it is still coming), age = seconds since the last one passed. A front is closed froth; what it leaves behind ages: `life` falls, the foam picture's round
 *  holes open, a net is left, then flecks. The froth is carried a little way in with the front and drawn back after it (sway). gSea = (froth, lit back, shaded face, light on the froth). */
export const SURF_CREST=`if(uWaterDetail>.5&&d<18.&&pxS<1.6){
float nearF=1.-smoothstep(.5,1.6,pxS),t=uWaterTime,soft=.20+min(pxS*2.2,.5),life=0.;
if(d>-.5){vec4 x=uSeaT-seaLag(vWaterXZ,s.gb)+d*${(1/ROLL).toFixed(4)},y=abs(x),k=step(y,vec4(min(min(y.x,y.y),min(y.z,y.w)))),z=x+step(x,vec4(0.))*99.;
float sz=min(1.,.45+.6*dot(uSeaS,k))*step(.01,dot(uSeaS,k)),along=smoothstep(.12,.62,.62*s.b+.38*seaNoise(vWaterXZ)),m=dot(x,k)*${ROLL.toFixed(2)}+.8*(lc.g-.5)*smoothstep(13.,10.,d),br=smoothstep(11.5,5.,d+3.*s.g)*(.16+.84*along),
age=min(min(z.x,z.y),min(z.z,z.w)),g=sz*smoothstep(16.,9.,d)*nearF*along;/* pieces of a wave, never a line right round the bay */
gSea.y=g*smoothstep(-.25,.10,m)*(1.-smoothstep(.1,2.2,m));gSea.z=g*smoothstep(-1.7,-.25,m)*(1.-smoothstep(-.25,.02,m));
/* a torn front with open froth behind it, strong here and nearly gone there: it ran along the beach as one hard white stripe (owner, Dec 24 2026) */float mr=m+1.1*(lc.g-.5);if(uSf[25].x>.5){${WAVE_LAID}}else{life=min(br*1.15,1.)*max(sz*.80*smoothstep(-.35,.30,mr)*(1.-smoothstep(.1,1.9,mr)),.66*exp(-age*.42)*smoothstep(-.1,.5,age));}life*=abs(2.*uSf[25].x-1.);}
life*=nearF;gSea.x=smoothstep(1.-life,1.-life+soft,lc.r*.94+.06*lc.g)*smoothstep(.02,.55,life);/* what is left of a wave thins out, it does not lie there as scraps of paper */gSea.w=clamp(lc.b*1.25-.25+.35*smoothstep(.75,.95,life),0.,1.);
/* no gold net on the surface as well: cream flakes lay over the shallows like confetti (owner, Dec 24 2026) */}
}`;
/** After the shore's waves: the light on the slope, the sky, the sun's path, foam, then the air. sfA = how much of it stands on a surface one sees through. The path: one broad lane towards the sun or moon, wide at the
 *  eye's feet, broken by the waves' own shapes into bright pieces, narrow and closed far out. */
/** The functions SURF_OVER calls: whoever repeats its words needs them (seaCreaturesKit.ts, what a whale shows of the water). */
export const SURF_FN=MOON_GLSL;
export const SURF_OVER=`float swimFoam=0.,sfA=0.,fo=gSea.x;
{/* the mirror follows the waves: a face leaning away shows the low, bright sky, one leaning to the eye the water (owner, Dec 24 2026: "the reflective surface is not that great") */float face=dot(sfW+sfR*.6,sfV.xz),el=clamp(sfV.y-face*2.2,0.,1.),fl=1.-el,sunny=abs(dot(sfW*.45+sfR,uSf[15].xy)),wv=gSea.y-gSea.z;
vec3 c=outgoingLight;float shade=smoothstep(.02,-.14,face),gleam=smoothstep(0.0600,0.3200,sunny+.5*face+.125*sfH);
c*=1.-.32*shade-.16*gSea.z;c=mix(c,uSf[17],.17*gSea.y);
float fr=fl*fl*fl;fr=min((.03+.55*fr)*(uSf[22].x+uSf[22].y*gleam-.3*shade),.5);c=mix(c,mix(uSf[19],uSf[5],.5*el),fr);c+=uSf[17]*(gleam*.26);/* the low sun, or the day's, caught on a stroke */
float sp=0.;if(uSunGlitter>0.){${MOON_SEA}if(uSf[12].z>0.){/* by day (Dec 26 2026; at night: moonPath.ts): the ripples whose face throws the light to the eye, and no others: a few sparks of sun. q = the slope a face needs for it, and how far this one is from it; o = how far aside of the light; n = 1 nearer than 11 m; further out, and by day from high up (uSf[23]: one looks into the sun's own mirror there, smooth water threw back white smears a metre and more long), it goes to 0: only the sea's own small waves shine then, a broken lane at night, small glints on the crests by day; right by the lens (under 3.5 m) none, they were pale scraps there. A fine ripple of its own: glassy water showed the moon as one white smear */vec3 h=sfV+uSf[11];vec2 q=h.xz/h.y;float o=q.x*uSf[15].y-q.y*uSf[15].x,n=clamp(min(11./sfL,uSf[23].x-uSf[23].y*cameraPosition.y),0.,1.);o=exp(-o*o*uSf[12].z);/* at odd angles and bent by a longer wave, and of the crests further out chance takes most away, each by its own number: one wave along each axis lay there as a printed grid of sparks from the air (Jan 1 2027) */vec2 f=mat2(2.1,4.4,3.5,-2.4)*vWaterXZ+1.4*sin(mat2(.83,-.57,.61,1.07)*vWaterXZ)+9.*a.xy+17.*b2.yx;q+=sfW*2.+sfR*1.6+(.08*n+uSf[23].z*sfV.y)*sin(f);
float u=fract(sin(dot(floor(f*.3183+.5),vec2(12.99,78.23)))*437.58);sp=min(exp(.99325-dot(q,q)/(.0007+.03*min(pxS,.5))),1.5)*o*mix(u*u*smoothstep(.72,1.1,(a.b+b2.b)*uSf[15].z),clamp(sfL*.13333-.46667,0.,.66667),n)*uSf[15].z;c+=uSf[6]*sp;}else{float az=dot(-sfV.xz,uSf[15].xy)/max(length(sfV.xz),.001);if(az>.55){float wide=mix(.010,.075,el),lane=exp(-(1.-az)/wide)*(1.-smoothstep(.22,.75,el));
float gr=.50*b2.b+.10*a.b+.95*r1.b-1.2*face;sp=min(lane*1.25,1.)*mix(smoothstep(.98-.19*lane,1.34-.17*lane,gr)/* soft edges: near the eye the path lay there as scraps of paper */,.45,.7*smoothstep(150.,420.,sfL))*uSf[15].z*(1.-.7*see)*max(out0,.65);c+=uSf[6]*(sp*.4+lane*.05);}}}
cap=smoothstep(.34,.50+min(pxS*.3,.3),cap*(.62+.76*r1.b));fo=max(fo,cap*.85);
if(deck<4.){float l=.62*max(1.-deck/(.5+1.5*lc.g),0.)+.26*smoothstep(4.,.5,deck)*(.5+.5*sin(uWaterTime*.7+seaNoise(vWaterXZ)*9.));fo=max(fo,smoothstep(1.-l,1.3-l,lc.r)*smoothstep(0.,.2,l));gSea.w=lc.b;c*=1.-.35*smoothstep(1.6,0.,deck);}
c=mix(c,mix(uSf[18],uSf[7],smoothstep(.10,.75,max(gSea.w,cap*(.15+1.2*r1.g)))),fo);
/* the mirror stands on clear water too: near the shore it went away with the water's own body (owner, Dec 24 2026: "the reflections near the shore need to be stronger"), but thin: at most half, or it is pink paint over the corals (the owner's pictures an hour later) */sfA=max(max(max(fr,sp),.24+.45*max(gleam,shade)),max(min(abs(wv)*.12,.2),min(1.6-sfV.y*9.,1.)));
c=mix(c,uSf[13],(1.-exp(-sfL*uSf[12].y))*(.12+.65*fl));
outgoingLight=c;}`;
/** Far out the sea goes over into the sky's own horizon colour (the scene background, as the fog has it on the screen), before the sheet or the far plane ends. By depth, not distance: a straight horizon. */
const SURF_FAR='#ifdef USE_FOG\n{float z=vViewPosition.z/min(fogFar,820.);z=smoothstep(.55,1.,z);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,z*z);}\n#endif';
const SURF_ALPHA=/* round a swimmer the water has body: what is under the surface is seen through it, what is over it is not (owner, Dec 24 2026: "can't tell very well if a player is on the water or not") */SEE_FLAT+'diffuseColor.a=max(diffuseColor.a,.30*swimM);diffuseColor.a+=(1.-diffuseColor.a)*max(max(fo,sfA),uSeaBlue.w);diffuseColor.a+=(1.-diffuseColor.a)*swimFoam;}';
/** [first words, the words after it (they stay), new text]: what goes out of the finished ocean source (islandSea.ts on) and what comes in. */
const CUTS:readonly [string,string,string][]=[
 [/* the island's map, and past its rim the distance to it on top: the shades go on out to sea */'vec4 isleSample(vec2 xz){','\nfloat swellSkew(','vec4 isleSample(vec2 xz){vec2 c=clamp(xz,uIsleBox.xy,uIsleBox.xy+uIsleBox.zw);vec4 s=mix(vec4(40.,.5,.5,0.),texture2D(uIsleTex,(c-uIsleBox.xy)/uIsleBox.zw),uIsle);s.r+=length(xz-c);return s;}\nvec4 waterField(vec2 xz){vec4 s=isleSample(xz);if(uShore>0.){float k=uShore*shoreEdge(xz);if(k>0.)s=mix(s,vec4(shoreSample(xz).rgb,s.a),k);}return s;}'],
 [/* the field's A is the reef now (seaFloorPaint.ts) */'float wp=sin(','\n    #ifdef USE_MAP','float wp=sin(vWaterXZ.x*.024+1.6*sin(vWaterXZ.y*.019-vWaterXZ.x*.008)+uWaterTime*.015),rough=.51+.49*smoothstep(-.75,.75,wp);'],
 [/* with the sea's slow noise (seaNoise: only where a wave breaks and at the deck, not in every pixel) */'vec2 wq=vWaterXZ*.11;','#endif',SURF_READ],
 ['{\n     // Depth: pale','if(uWaterDetail>.5){for(int i=0;i<',SURF_BASE],
 ['diffuseColor.rgb*=uWaterNight;','float crest=0.;','diffuseColor.rgb=mix(diffuseColor.rgb,uSf[20],exp(-(max(d,.8)+.35)*uSf[24]));'],
 ['#include <specularmap_fragment>','#include <aomap_fragment>',''],
 ['vec3 outgoingLight =','#include <envmap_fragment>','vec3 outgoingLight=diffuseColor.rgb;'],
 ['float reachS=1.6-pxS;','\n\t#include <color_fragment>',SURF_CREST],
 ['float swimFoam=0.;','\n    if(uSwimFx.z>0.)',SURF_OVER],
 ['diffuseColor.a+=(1.-diffuseColor.a)*max(max(gSea.x','\n    #endif',SURF_ALPHA],
 [/* the clear window's own uneven distance is eight sines: once, and only inside the window (Dec 26 2026: the see-through sea 9 to 14 % cheaper, the same picture) */'{float wm=clearWinMask(vWaterXZ,d),','swimM=uSwimClear','{float wm=uClearWin.z*(1.-smoothstep(uClearWin.w*0.70,uClearWin.w,distance(vWaterXZ,uClearWin.xy)))*smoothstep(-.6,.4,d),cd=d;if(wm>0.){cd=clearWinD(vWaterXZ,d);wm*=1.-smoothstep(16.0,26.0,cd);}float '],
 ['clearWinAlpha(wm,clearWinD(',',mix(1.,clearWinAlpha(1.,dd)','clearWinAlpha(wm,cd))'],
 ['#include <tonemapping_fragment>','#include <colorspace_fragment>',''],
 ['#ifdef USE_FOG\n    {vec3 dv=','#include <premultiplied_alpha_fragment>',SURF_FAR]];
export function seaSurfOcean(src:string):string{
 let out=src;
 for(const [a,b,to] of CUTS){const i=out.indexOf(a),j=out.indexOf(b,i+1);if(i<0||j<0)throw new Error('seaSurf: '+a);out=out.slice(0,i)+to+'\n'+out.slice(j);}
 const at=out.indexOf('float waterRibbon(vec2 q');if(at<0)throw new Error('seaSurf: head');
 return (out.slice(0,at)+SURF_HEAD+MOON_GLSL+out.slice(at)).replace('void main() {',()=>SEE_GLSL+'void main() {').replace('outgoingLight+=waterGlim;','')/* a swimmer's rings (owner, Dec 24 2026: "fix the rings"): froth only at the body, torn; what spreads is light and shade on an uneven ripple, never a white hoop */.replace('vec2 p=xz+(n-.5)*.22;float sw=0.,foam=0.;','vec2 p=xz+(n-.5)*.16+.07*sin(xz.yx*4.3+uWaterTime*vec2(1.3,-1.1));float sw=0.,foam=0.;').replace('sw+=r.w*q*(1.-q*q);}','q*=r.w*(1.-q*q);sw+=q;foam+=max(q,0.)*clamp(1.5-r.z*1.6,0.,1.);}').replace(' sw*=2.6;',' sw*=2.6;foam=min(foam*2.2,.74);foam*=smoothstep(1.-foam,1.22-foam,n);').replace(';foam=uSwimFx.w*',';foam+=uSwimFx.w*')/* the ripple tile is not read in this sea (its value stood at 1, so nothing ever tore): the froth's own picture, read here anyway */.replace('swimFx(vWaterXZ,(ripple.r-.855)*6.9)','swimFx(vWaterXZ,lc.r)').replace('return vec2(foam+max(sw,0.),sw);','return vec2(foam,sw);').replace('outgoingLight*(1.+.4*min(sf.y,0.))','outgoingLight*(1.+.15*clamp(sf.y,-1.,1.))').replace('(max(0.,1.-abs(e)/(.03+.1*t))*(1.-t*t)*(1.+.6*n)+step(e,0.)*f*f*(.3+1.3*n))','/* no two white lines in a V behind a swimmer (owner, Dec 24 2026): a soft trail of torn froth */smoothstep(.04,-.07,e)*smoothstep(.05,.2,t)*f*f*1.2*smoothstep(.34,.66,n)').replace('vec3(.86,.95,.94)','uSf[7]').replace('vec3(.84,.93,.96)*uWaterNight','uSf[7]');
}
/** The strip along the shore (islandSea.ts islandSeaStrip): the same waves and places, in the surf's colours, without the lamp and the tone mapping (it takes no shadow either). Its froth is the sea's (SURF_CREST): closed where
 *  a wave breaks and at the front that climbs, then round holes, a net, flecks, all from one falling number (`life`); the edge itself is a thin torn thread that comes and goes. The sand a wave has left stays dark and slowly dries. */
const STRIP:readonly [string,string][]=[
 [/* one metre out the window is never closed by depth: its noise (eight sines) changed nothing here. The same picture, the strip 18 % cheaper (Dec 26 2026) */'clearWinMask(vWaterXZ,1.)','(uClearWin.z*(1.-smoothstep(uClearWin.w*0.70,uClearWin.w,distance(vWaterXZ,uClearWin.xy))))'],
 // Two ways out for a pixel that shows nothing (out at sea where the strip has faded, up on dry sand; a third of a beach's strip by day, two thirds at night, more than half beside a bridge): the same picture, the strip 15 to 44 %
 // cheaper (Dec 26 2026). After the read, never before it: with a neighbour gone the picture's sizes go wrong. `return`, not `discard`.
 ['vec4 fo=vec4(.42,.5,.6,.06);','bool none=own<.004||outA<.004&&bandA<.004&&vBand.w>e+.25;vec4 fo=vec4(.42,.5,.6,.06);'],
 ['if(vFar<.999){fo=mix(textureGrad(uWaterNoise,q,gx,gy),fo,vFar);}}','if(vFar<.999&&!none){fo=mix(textureGrad(uWaterNoise,q,gx,gy),fo,vFar);}}\nif(none){gl_FragColor=vec4(0.);return;}'],
 ['wd=max(u-e,0.);','wd=max(u-e,0.);\nif(cover<=0.&&high*own*max(vSw2.x*smoothstep(vSw.w-.25,vSw.w+.15,vBand.w+gl*.3),.75*smoothstep(-1.15,-.35,vBand.w+gl*.7))<.004){gl_FragColor=vec4(0.);return;}'],
 [/* the ripples of the sea beside it go on up to the sand: cloudy patches lay there (Dec 24) */'waterC*=1.+.2*back-.14*face+.45*gl;','waterC*=1.+.2*back-.14*face;waterC+=(uSf[2]*1.1-waterC*.3)*max(gl,0.);'],
 [/* a finer lace than the castle's tile */`(vWaterXZ+vRide.xy)*${(1/FOAM_M).toFixed(5)}`,`(vWaterXZ+vRide.xy)*${(1/LACE_M).toFixed(5)}`],[`vec2 q=(vWaterXZ+vRide.xy)*${(1/LACE_M).toFixed(5)},gx=dFdx(q),gy=dFdy(q);`,WAVE_READ],[`max(length(gx),length(gy))*${FOAM_M.toFixed(1)}`,`max(length(gx),length(gy))*${LACE_M.toFixed(1)}`],
 [/* the sand it lies on, as it is on the screen */`vec3 sandC=vec3(${ISLAND_SEA_TONE.sand.join(',')}),seaC=uSeaBlue.rgb*uWaterNight*(1.+.5*uSeaBlue.w)`,'vec3 sandC=mix(uSf[9],uSf[20],.6*uSf[25].y)*(1.-max(uSf[12].x-.6,0.)*vec3(4.8,.6,1.8)),seaC=uSf[21]*vec3(.90,1.0,.95)'],
 [/* the hour's own clearness (seaTone.ts, row 24) */'k3=1.-seaSandW(mix(wd*1.3+min(wd*3.,.3)-.6,max(d,0.),smoothstep(.8,2.,d)));','k3=1.-exp(-max(mix(wd*1.3+min(wd*3.,.3)-.6,max(d,0.),smoothstep(.8,2.,d))+.35,0.)*uSf[24]);'],
 [/* never purer than the water itself: without red it stood as a bright band before the paler sea; the first metre and a half stays the sand's (a cyan band stood there) */'vec3 waterC=max(sandC+(seaC-sandC)*k3/a,0.)','vec3 clr=uSf[21]*(1.-.2*min(uSf[12].x*2.,1.));if(uSf[25].y>0.)clr=mix(clr,uSf[20],uSf[25].y*exp(-(max(d,.8)+.35)*uSf[24]))*mix(vec3(1.),vec3(.69,.92,.885),uSf[25].y*smoothstep(.6,2.4,d));/* by day the sand shows through; its end is the colour of the clear water beside it */vec3 waterC=max(sandC+(seaC-sandC)*k3/a,clr*.8*smoothstep(0.,1.5,d));/* the sea beside it, and at dusk a fifth darker: the strip glowed along the beach (owner, Dec 24 2026: "the shore feels too bright") */waterC=mix(waterC,clr,.85*smoothstep(0.,2.5,d))'],
 [/* less of the light sand below it: at night a grey band with a straight edge lay along the beach (Dec 25) */'float waterA=a*outA*','float waterA=mix(a,1.,.6*smoothstep(.3,2.5,d))*outA*'],
 [`mix(vec3(${ISLAND_SEA_TONE.damp.join(',')}),waterC,cover)`,'mix(uSf[9]*vec3(.50,.43,.40),waterC,cover)'],
 ['alpha=max(cover*waterA,wet*.4)','alpha=max(cover*waterA,wet*.62)'],
 ['float wet=vSw2.x*smoothstep(vSw.w-.2,vSw.w+.15,vBand.w+gl*.3)','float wet=max(vSw2.x*smoothstep(vSw.w-.25,vSw.w+.15,vBand.w+gl*.3),.75*smoothstep(-1.15,-.35,vBand.w+gl*.7))'],
 [`mix(vec3(${ISLAND_SEA_TONE.under.join(',')})*mix(vec3(1.),uWaterNight,.5),vec3(${ISLAND_SEA_TONE.foam.join(',')}),lit)`,'mix(uSf[18],uSf[7],smoothstep(.10,.75,lit))'],
 [/* round the feet torn froth, not a brown hoop (owner's pictures, Dec 24 2026) */'foam=max(foam*(1.-fx.x),fx.y*high*bandA);','foam=max(foam*(1.-.6*fx.x),.8*fx.y*high*bandA*smoothstep(.38,.72,fo.r));'],
 ['waterC=mix(waterC,uSeaSky,vRide.z*cover)','waterC=mix(waterC,uSf[19],vRide.z*cover*.28)'],
 ['vec3 waterGlow=(film*vec3(.05,.062,.07)*1.5*fo.g+cover*k3.r*(1.-foam)*vec3(.003,.03,.085)*uWaterNight.b)*uWaterNight.b*own;','diffuseColor.rgb+=(cau*(1.-foam)*own*uSf[6]*/* the net of light on the sand of the first metres: brighter and finer in the clear light of day */mix(.45,2.*fo.a*(1.-.5*uSf[25].y),min(uSf[12].z,1.))+film*fo.g*.14*uSf[4]);{/* the same air as the sea beside it: the strip ended in a straight grey line (Dec 24) */float l=length(vViewPosition),fl=1.-clamp((cameraPosition.y+.43)/max(l,.01),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uSf[13],(1.-exp(-l*uSf[12].y))*(.12+.65*fl));/* sand a wave has just left shines: the sky in it, by day and at night (sunset stays as approved). It goes before the dark does: sand dries dull (Dec 26 2026) */float sh=min(uSf[12].z,1.)*wet*vSw2.x*(1.-smoothstep(.1,1.5-.8*uSf[25].y,e-u+gl*1.2))*(.1+.9*fl)*(.25+1.3*fo.g*fo.g)*(1.-.55*uSf[25].y);diffuseColor.rgb=mix(diffuseColor.rgb,uSf[19]*1.5+uSf[6]*.18,sh);diffuseColor.a=mix(diffuseColor.a,own,sh);}'+MOON_STRIP]];
/** The strip's froth: [first words, the words after it, new text]. act = how fresh the wave on the sand is, wd = metres behind the water's edge. */
const STRIP_FOAM=`float lump=.35+wide*(1.2*fo.g+.3),life,soft=.20+min(px*2.2,.5);
if(uSf[25].x>.5){${WAVE_LIFE}}else{float front=act*(1.-smoothstep(.05,.18+.75*act*lump,wd)),trail=min(act*1.15,1.)*.88*exp(-.5*wd)*(.6+.4*wide),bore=bk*smoothstep(-.12,.08,bx)*(1.-smoothstep(.1,.5+1.1*lump*bk,bx))*(.18+.66*wide);
life=max(max(front,trail),max(bore,.55*bk*exp(-.6*max(bx,0.))*step(0.,bx)));}
foam=smoothstep(1.-life,1.-life+soft,fo.r*.94+.06*fo.g)*smoothstep(.02,.18,life);lit=clamp(fo.b*1.25-.25+.35*smoothstep(.75,.95,life),0.,1.);
if(uSf[25].x<.5){float w=.012+.07*fo.g*(.4+.6*max(climb,act)),line=smoothstep(0.,.012,wd)*(1.-smoothstep(w,w+.02+px,wd))*smoothstep(.30,.62,fo.r+.45*act+.25*(wide-.5))*(.55+.4*act);foam=max(foam,line);
waterC*=1.-.22*smoothstep(.0,.25,wd)*(1.-smoothstep(.25,.9,wd))*act*(1.-foam);}
`;
export function seaSurfStrip(src:string):string{let out=src;for(const [a,b] of STRIP){if(!out.includes(a))throw new Error('seaSurf strip: '+a);out=out.replace(a,()=>b);}
 for(const [a,b,to] of [['float lump=.35+wide','cau=uSunGlitter',STRIP_FOAM],['#include <specularmap_fragment>','#include <aomap_fragment>',''],['vec3 outgoingLight =','#include <envmap_fragment>','vec3 outgoingLight=diffuseColor.rgb;'],['#include <tonemapping_fragment>','#include <colorspace_fragment>','']]){const i=out.indexOf(a),j=out.indexOf(b,i+1);if(i<0||j<0)throw new Error('seaSurf strip: '+a);out=out.slice(0,i)+to+'\n'+out.slice(j);}
 return out.replace('void main() {',()=>'uniform vec3 uSf[26];varying vec4 vWa,vWb;vec4 F=vec4(0.);'+MOON_GLSL+'void main() {'+MOON_POINT);}
/** The sea's turns (lib/conductor.ts): first of all, and also in the first seconds after control when the title was too short for them: its look is in every view over the shore. */
const SEA_TURN={rank:0,now:()=>TURN_MS},seaTurn=(name:string,go:(ms:number)=>void)=>void conductor.turn(name,SEA_TURN).then(go),wait=()=>conductor.turn('sea',SEA_TURN),/** the swell in front of the rest of the sea: its program is the longest thing about it, and asked for behind the first draws of the island it stands a picture still for 1 to 4 s */SWELL_TURN={rank:-1,now:()=>TURN_MS};
type Paints={p:ReturnType<typeof import('../surf/surfPaint').paintSea>;q:ReturnType<typeof import('./seaSurfPaint').paintSeaPictures>;/** the open sea and the froth, then the ripples and the bed */first:Promise<void>;all:Promise<void>};
let early:{of:T.WebGLRenderer;job:Promise<Paints>}|null=null;
const paints=(renderer:T.WebGLRenderer,calm:boolean):Promise<Paints>=>Promise.all([import('../surf/surfPaint'),import('./seaSurfPaint')]).then(([a,b])=>{const p=a.paintSea(renderer),q=b.paintSeaPictures(renderer),w=calm?wait:undefined,first=q.softly(w);return {p,q,first,all:first.then(()=>p.softly(w))};});
/** calm-start (Dec 26 2026): the four pictures need nothing but the renderer, so the title makes them (islandWarm.ts): their programs were linked, waited for and drawn in the first seconds of play. */
export function seaAhead(renderer:T.WebGLRenderer){if(early?.of===renderer)return;const job=paints(renderer,true);job.catch(()=>{if(early?.job===job)early=null;});void import('./seaFloorPaint').catch(()=>{/* asked for again below */});/* the floor's file: a round trip less while the card waits */early={of:renderer,job};}
/** calm-start: the island nobody took goes (islandWarm.ts disposeWarmIsland: the title was left without Play), or Town made a renderer of its own: its early pictures go too, and what still waited for a turn paints nothing any more. */
export function seaDrop(){const e=early;early=null;void e?.job.then(({p,q,all})=>{all.catch(()=>{/* its renderer is gone */});p.dispose();q.dispose();},()=>{/* never made */});}
/** The pictures, made once, softly, on the title or after the island stands: the surf's ripples and reef (surfPaint.ts), the open sea and the froth (seaSurfPaint.ts; the froth takes the place of the castle's tile in every shore program). */
export function paintSeaSurf(renderer:T.WebGLRenderer,shore?:Pick<CrestSource,'field'|'tiles'>&{group:T.Group;/** the field's own numbers */cells?:Uint16Array}):()=>void{
 /* what is still being made: this chain itself, the floor and the shore waves (each a chain of turns: it ends with the turn that asks for no other) */let making=1;
 const part=(name:string)=>{let asks=0;making++;return(go:(ms:number)=>void)=>{asks++;seaTurn(name,ms=>{try{go(ms);}finally{if(!--asks)making--;}});};};
 let gone=false,crest:ReturnType<typeof createSeaCrest>|null=null,swell:ReturnType<typeof createSeaSwell>|null=null,floor:(()=>void)|null=null;const made:{dispose():void}[]=[],U=SEA_SURF_UNIFORMS;
 // the field's array comes from the caller: on a fast start its texture is uploaded, and its source let go, before anything here could read it (Dec 24: no floor was painted, and the raw noise at the map's rim ran out to sea as stripes)
 let map:T.Texture|null=null,cells=shore?.cells??null;if(shore)void Promise.resolve().then(()=>{map=WATER_UNIFORMS.uIsleTex.value as T.Texture;});
 if(early&&early.of!==renderer)seaDrop();const calm=conductor.on,mine=early?early.job:paints(renderer,calm);early=null;SEA_SURF.busy=()=>!gone&&making>0;
 /** the island's sea, when the waves are wanted */const oceanOf=(g?:T.Object3D)=>{if(!g||typeof location==='undefined'||/[?&]sea_wave=0(&|$)/.test(location.search))return undefined;let top=g;while(top.parent)top=top.parent;return top.getObjectByName('surrounding-ocean') as T.Mesh|undefined;};
 if(calm){const o=oceanOf(shore?.group);if(o)loadWarmFor(renderer)?.add([swellProgram(o,swellVert())],false,true);}
 void mine.then(async({p,q,first,all})=>{all.catch(()=>{/* `first` failed: told below */});made.push(p,q);if(gone){p.dispose();q.dispose();return;}await first;if(gone)return;if(shore)void sandPicture();U.uSfSea.value=q.swell;FROTH.value=q.foam;
  if(shore&&map&&cells){const m=await import('./seaFloorPaint');if(gone)return;floor=m.paintSeaFloor(shore.field,map,cells,calm?part('sea floor'):undefined);cells=null;}
  if(shore){crest=createSeaCrest({field:shore.field,tiles:shore.tiles,water:WATER_UNIFORMS,sea:ISLAND_SEA_UNIFORMS,surf:SEA_SURF_UNIFORMS,foam:FROTH},{turn:calm?part('sea waves')/* a name of its own: the floor first, to its end */:undefined});shore.group.add(crest.mesh);}
  const rest=all.then(()=>{if(gone)return;U.uSfRip.value=p.ripple;U.uSfBed.value=p.bed;});rest.catch(()=>{/* told below */});
  if(shore){const ocean=oceanOf(shore.group);if(ocean){const pixels=await q.read();if(calm)await conductor.turn('sea swell',SWELL_TURN);if(gone)return;
   swell=createSeaSwell({ocean,water:WATER_UNIFORMS,surf:U,coords:swellVert(),distance:shore.field.distance,pixels,phone:matchMedia('(pointer:coarse)').matches});shore.group.add(swell.mesh);SEA_SURF.lift=swell.lift;}}shore=undefined;/* done with the shore's tiles and numbers: the clean-up below would keep them for the whole visit */await rest;}).catch(()=>{/* the flat texels stay: a sea without ripples */}).then(()=>{making--;});
 return()=>{gone=true;floor?.();crest?.dispose();swell?.dispose();SEA_SURF.lift=undefined;U.uSfRip.value=half;U.uSfBed.value=bare;U.uSfSea.value=calmTile;FROTH.value=half;for(const m of made)m.dispose();};
}
/** The sky dome (comicSky.ts): its gradient begins where the sea ends (the far plane, lower the higher the eye), not at the true horizon: a flat pale band stood between them. The sun and the clouds stay. */
export const surfSky=(f:string)=>f.replace('vec3 col=mix(mix(uHorizon,uMidSky,smoothstep(0.,.2,eu))',()=>'float er=e+clamp(cameraPosition.y*.0006,0.,.2)*(1.-smoothstep(0.,.55,eu));vec3 col=mix(mix(uHorizon,uMidSky,smoothstep(0.,.2,er))').replace('e<0.?uHorizon:col','col');
/** The froth tile of the surf's sea (its own holder: the castle's tile may be painted later than this one). */
export const FROTH={value:half as T.Texture};
/** The waves come to each place with the delay the shore wave's sheet uses (seaCrest.ts). */
const lag=(src:string)=>{const r=/float seaLag\(vec2 xz,vec2 gb\)\{[^}]*\}/;if(!r.test(src))throw new Error('seaSurf: lag');return src.replace(r,CREST_LAG);};
/** On the sand the froth stays longer than the castle's: it is still a sheet of lace when the water turns and slips back with it; the run is a third longer. A picture only: walking and swimming begin where they did. */
const runUp=(src:string)=>{let o=src;for(const [a,b] of [['mix(1.,.5,smoothstep(.65,1.,up))*(1.-.86*smoothstep(-b.y,b.z*.8,v))','mix(1.,.86,smoothstep(.65,1.,up))*(1.-.90*smoothstep(-.3*b.y,b.z*1.05,v))'],['R=min(reachB*a.y*','R=min(1.35*reachB*a.y*']]){if(!o.includes(a))throw new Error('seaSurf: '+a);o=o.replace(a,b);}return o.replace('void seaVertex(','void seaOld(').replace('void main() {',()=>WAVE_VERT+'void main() {');};
/** One call for each program (the callers are in the first download: they stay short). */
type Shader={uniforms:Record<string,unknown>;vertexShader:string;fragmentShader:string};
export function surfOcean(s:Shader){Object.assign(s.uniforms,SEA_SURF_UNIFORMS,{uSeaFoam:FROTH});s.vertexShader=seaSurfVert(s.vertexShader);s.fragmentShader=lag(seaSurfOcean(s.fragmentShader));cove()?.sea?.ocean(s);seaMatch()?.ocean(s);}
export function surfStrip(s:Shader){Object.assign(s.uniforms,SEA_SURF_UNIFORMS,{uWaterNoise:FROTH});s.vertexShader=runUp(lag(s.vertexShader));s.fragmentShader=seaSurfStrip(s.fragmentShader);cove()?.sea?.strip(s);}
/** A whale under this sea: after its own colours the water over it: the deeper a part lies and the further off it is, the more it is the sea; its own light and dark stay in it, only its outline goes soft. */
export function surfVeil(s:Shader){s.uniforms.uSf=SEA_SURF_UNIFORMS.uSf;s.fragmentShader='uniform vec3 uSf[20];\n'+s.fragmentShader.replace('#include <colorspace_fragment>',()=>`{float dw=max(VEIL_SEA-vVeilY,0.),l=distance(vVeilW,cameraPosition);
vec3 sea=mix(uSf[1],uSf[16],min(.25+l*.004,.8));float own=dot(gl_FragColor.rgb,vec3(.3,.55,.15)),rim=1.-abs(dot(normalize(cameraPosition-vVeilW),normalize(vVeilN)));
gl_FragColor.rgb=mix(gl_FragColor.rgb*1.15,sea*(.45+2.6*own),smoothstep(0.,.5,dw)*(.42+.4*(1.-exp(-l*.006))));gl_FragColor.rgb=mix(gl_FragColor.rgb,sea,smoothstep(.62,1.,rim)*min(.25+dw*.15,.7));}\n#include <colorspace_fragment>`);}
/** The rings and drops of rideSplash.ts on this sea: torn froth that thins and goes, bright drops with a shaded side; no ink lines. Sand grains stay as they are. vFx = (kind, how much of its life is left). */
export function surfSplash(m:T.ShaderMaterial){m.uniforms.uSf=SEA_SURF_UNIFORMS.uSf;m.fragmentShader=/* glsl */`uniform vec3 uDrop,uFoam,uSand,uSf[20];varying vec2 vUv,vFx;
void main(){float r=length(vUv)*2.,a;vec3 col;
 if(vFx.x<.5){a=1.-smoothstep(.62,.86,r);col=vFx.x>.12?uSand:mix(uSf[18],uSf[7],smoothstep(-.5,.35,vUv.y-vUv.x*.6));a*=smoothstep(.05,.3,vFx.y);}
 else{float g=atan(vUv.y,vUv.x),n=.5+.28*sin(g*5.+2.*sin(g*2.+1.))+.22*sin(g*17.+3.*sin(g*3.)),w=(.03+.16*n)*(.35+.65*vFx.y);
  a=(1.-smoothstep(w*.55,w,abs(r-.78+.07*n)))*smoothstep(.02,.55,vFx.y+.55*(n-.35));a=max(a,.35*vFx.y*(1.-smoothstep(.03,.09,abs(r-.45-.05*n)))*n);col=mix(uSf[18],uSf[7],.35+.65*n);}
 if(a<.01)discard;gl_FragColor=vec4(col,a);
 #include <colorspace_fragment>
}`;}
