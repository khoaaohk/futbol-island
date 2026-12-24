import * as T from 'three';
import {speciesModel} from '../town/fishing/fishModels';
import {comicOn,COMIC_UNDERWATER} from './comicLook';
import * as CR from '../town/comicReef';
import {DIVE_ROOM_R,DIVE_SURFACE_Y,diveCrestMask,diveDepthAt,diveFindPoint,diveFloor,diveRipple,diveWreckPose,type DiveFind,type DiveSpot} from '../town/water/diveSpots';
import {diveLayout,diveWreckSize,type DiveArchSpot} from '../town/water/diveLayout';
import {addDiveBall} from './diveBall';
import {DIVE_BALL_FIND} from '../town/water/diveBalls';
import {reefFishModel} from './diveFish';
import {PROXIMITY_DITHER_GLSL,PROXIMITY_FADE_GLSL} from './proximityFade';
import {DIVE_ABSORB_GLSL,DIVE_BREATH_M,DIVE_CURRENT,DIVE_CURRENT_GLSL,DIVE_SUN} from '../town/water/diveCurrent';
import {PITCH_TURF,ROOM_CAUSTIC,ROOM_CAUSTIC_BOOST,ROOM_CAUSTIC_K,ROOM_DEEP,ROOM_DEEP_MIX,ROOM_FOG_NEAR,ROOM_RAY_K,ROOM_SAND_RIPPLE,ROOM_SHADE_TINT,ROOM_SHALLOW,ROOM_SHALLOW_K,ROOM_SHALLOW_MIX,ROOM_SHIMMER,ROOM_SUN,ROOM_WINDOW} from './waterTokens';
import type {DivePickup} from '../town/water/diveJourney';
import type {DiveFriendKind} from '../town/water/diveDelight';
import {SPARKLE} from '../town/water/diveSparkle';
import {diveSea} from './diveSea';
import {seaTurtleFriendParts,seaTurtleModel} from './seaTurtle';
import {easeFov,fovKick} from '../town/water/swimMotion';
import {diveClearFrac,diveSolidBar,diveSolidBox,diveSolidRound,diveSolidWorld,type DiveSolid} from '../town/water/diveSolids';
const SPARKLE_SEE=SPARKLE.see;
export {diveWreckSize};

/**
 * The dive's sealed underwater room (water phase P2, Oct 16 2026; docs/swimming-research.md §2.4, "P2 implemented: one spot").
 * User: "make sure the under water scene is robust with coral and fish swimming around."
 *
 * A small separate scene the island's renderer draws INSTEAD of the island while diving (the island is not rendered or stepped,
 * like a paused menu). Built when the dive starts, disposed when it ends: nothing stays allocated between dives.
 *
 * Oct 20 2026: one builder for every zone (diveSpots.ts DIVE_SPOTS): a 48 m room, the zone's theme (palette, plant mix, schools,
 * signature landmark, an optional wreck), all counts capped by DIVE_CAPS whatever the theme asks, so a zone costs about the same as
 * any other. Only the zone being dived is built. Later that day (user: "the dive zone is not really diving deep, but more about
 * going through a coral reef area ... the scenery should not have a drop off"): ONE smooth shallow reef, 4-6 m deep at the rim rising
 * gently to a crest 1.5-3 m under the surface (diveSpots.ts diveDepthAt), coral heads and sand lanes on it, the wreck stranded on
 * the crest with its top out of the water (addDiveWreck; the island shows that top: diveWreckTop.ts).
 *
 * What is in it (room-local metres; the surface at DIVE_SURFACE_Y):
 *  - ONE static vertex-coloured mesh: rippled sand (darker and bluer down the slope), low rocks round the rim, ~80 coral pieces of five kinds
 *    (branching, brain, table, tube, finger) in the island palette, the sunken goal with Paul's two flag boxes, the clam's lower
 *    shell, the treasure chest, the bubbling vent;
 *  - ONE swaying mesh: sea fans, anemones, kelp and seagrass tufts, bent in the vertex shader (a height-weighted sway on one time
 *    uniform, like the Summit trees: no per-mesh CPU work);
 *  - fish as INSTANCED draws, one per species (the fishing catalogue's articulated shapes, lib/town/fishing/fishModels.ts): six
 *    schools (68 fish) on precomputed loops and lazy figure-eights at different depths, a cownose ray gliding, a grouper, a big
 *    parrotfish and the octopus under the goal. Every path is a closed curve evaluated in the vertex shader from per-instance
 *    attributes + ONE time uniform (no boids, no CPU per fish), with the species' own tail wag;
 *  - a burst of 14 small damselfish that dart out of the coral when it is touched (the same shader, hidden until then);
 *  - god-ray streaks (ONE static additive fan mesh, no light), the bright surface overhead (ONE mesh), bubbles from the diver
 *    and the vent (ONE Points draw, moved in the vertex shader);
 *  - the clam's lid and pearl (2 tiny meshes; the lid moves only while it animates); the zone's explore ball sits in the chest;
 *  - THREE.Fog for depth, ONE hemisphere light, no shadows, no reflections, no render targets.
 * WHERE things are comes from the zone's shared layout (lib/town/water/diveLayout.ts, Oct 20 2026: "the dive spots don't look like the
 * area from above"): the coral heads, boulders, sea-grass patches, kelp stands, sand lanes, the pitch, the arch, the crates and the
 * wreck sit exactly where the island's shoal preview (divePreview.ts) shows them; only the pieces' shapes use the room's own random.
 * Per frame on the CPU: one time uniform, the player uniform for the bubbles, the follow camera and (briefly) the lid / ball.
 */
export const DIVE_FOG_COLOR_KEY='water';
export type DiveRoomOptions={phone:boolean;reduced:boolean;found:readonly string[];
 /** Explore v2: the journey's pickups (diveJourney.ts) and which are already collected, and the reef's colour (0..1 saturation share). */
 pickups?:readonly DivePickup[];got?:readonly boolean[];reef?:number;
 /** Heat tier 2+ / Battery saver: DIVE_LITE of every capped count. */
 lite?:boolean;
 /** Explore delight (Oct 21 2026): the zone's friend (diveDelight.ts; drawn as one more instance of the pickups' draw), today's sparkle
  *  spot (diveSparkle.ts; glitter in the bubbles' draw), and `calm` (heat tier 3+ / Battery saver / reduced motion): no whale shadow,
  *  a still shimmer. */
 friend?:{kind:DiveFriendKind;x:number;y:number;z:number}|null;sparkle?:{x:number;y:number;z:number}|null;calm?:boolean};

/** Explore delight: each zone friend's low-poly body (~150-300 triangles; it faces +z, up +y, about 0.6-1 m). `limb` marks what moves
 *  in the wave / high five (1: that part lifts; -1: weighted by |x|, the ray's wing tips). Vertex-coloured, merged into the pickups'
 *  instanced draw as its part 2 (no extra draw). */
export function friendParts(kind:DiveFriendKind){
 const out:{g:T.BufferGeometry;c:C;limb:number}[]=[],add=(g:T.BufferGeometry,c:string,limb=0)=>{out.push({g,c:col(c),limb});};
 const at=(g:T.BufferGeometry,x:number,y:number,z:number,rx=0,ry=0,rz=0)=>{g.applyMatrix4(M(x,y,z,rx,ry,rz));return g;};
 const eyes=(x:number,y:number,z:number,r=.05)=>{for(const sx of [-1,1])add(at(new T.IcosahedronGeometry(r,0),sx*x,y,z),'#1e2328');};
 if(kind==='crab'){const b=new T.SphereGeometry(.28,8,4);b.scale(1.3,.5,1);add(at(b,0,.08,0),'#e0583c');eyes(.09,.2,.2);
  for(const sx of [-1,1])for(let k=0;k<3;k++)add(at(new T.BoxGeometry(.3,.04,.05),sx*.4,.02,-.14+k*.12,0,sx*.2,sx*-.35),'#c94a32');
  for(const sx of [-1,1]){add(at(new T.BoxGeometry(.06,.06,.22),sx*.3,.1,.26,0,sx*-.5,0),'#c94a32',sx>0?1:0);const cl=new T.SphereGeometry(.11,6,4);cl.scale(1,.7,1.3);add(at(cl,sx*.36,.12,.38),'#ef6b4a',sx>0?1:0);}}
 else if(kind==='octopus'){const h=new T.SphereGeometry(.3,8,6);h.scale(1,1.15,1);add(at(h,0,.42,0),'#e8705a');eyes(.12,.45,.26,.06);
  for(let i=0;i<8;i++){const a=(i+.5)/8*Math.PI*2,c=new T.ConeGeometry(.07,.55,4);c.translate(0,-.27,0);c.rotateX(-.95);c.rotateY(a);c.translate(Math.sin(a)*.16,.2,Math.cos(a)*.16);add(c,'#d9604c',i===0?1:0);}}
 else if(kind==='seahorse'){add(at(new T.CylinderGeometry(.12,.07,.5,6),0,.12,0,.18,0,0),'#f2a03a');const hd=new T.SphereGeometry(.11,6,4);add(at(hd,0,.44,.04),'#f2a03a');
  add(at(new T.CylinderGeometry(.03,.045,.2,5),0,.43,.18,Math.PI/2,0,0),'#e8902a');eyes(.07,.47,.1,.035);
  add(at(new T.TorusGeometry(.1,.035,4,8,Math.PI*1.5),0,-.2,-.06,0,Math.PI/2,0),'#e8902a');add(at(new T.BoxGeometry(.02,.16,.12),0,.16,-.12),'#ffd08a',1);}
 else if(kind==='ray'){const b=new T.SphereGeometry(.5,10,4);b.scale(1.3,.12,.8);add(b,'#7d8fa6',-1);add(at(new T.CylinderGeometry(.025,.008,.75,4),0,0,-.72,Math.PI/2,0,0),'#5d6f86');eyes(.12,.06,.3,.04);}
 else if(kind==='jelly'){const d=new T.SphereGeometry(.35,10,5,0,Math.PI*2,0,Math.PI/2);d.scale(1,.8,1);add(d,'#cfd8ff');
  for(let i=0;i<4;i++){const a=i/4*Math.PI*2+.4;add(at(new T.CylinderGeometry(.03,.05,.55,4),Math.cos(a)*.12,-.26,Math.sin(a)*.12),'#f0d4ff',1);}}
 else if(kind==='puffer'){add(new T.IcosahedronGeometry(.32,1),'#f2d16b');const bl=new T.SphereGeometry(.26,8,3,0,Math.PI*2,Math.PI/2,Math.PI/2);add(at(bl,0,-.08,.02),'#fff4d0');eyes(.15,.1,.25,.06);
  add(at(new T.BoxGeometry(.02,.2,.16),0,0,-.38),'#e8b64a');for(const sx of [-1,1])add(at(new T.BoxGeometry(.14,.02,.09),sx*.32,0,.05),'#e8b64a',1);}
 else for(const q of seaTurtleFriendParts())add(q.g,'#ffffff',q.limb);// Shelly: the realistic sea turtle (seaTurtle.ts)
 return out;
}
import {Merge,M,barOf,boxOf,col,mix,rng,rockGeo,scl,type C,type SolidSink} from './diveWreck';
import {addDiveArch,addDiveWreck,diveWreckFrame} from './diveWreck';
export {Merge,addDiveArch,addDiveWreck,diveWreckFrame,type C,type SolidSink};
/** Underwater pass (Nov 18 2026): a tapered tube standing on y = 0 (radius rb at the foot, rt at the top, `seg` sides), open underneath
 *  (it sits on the sand or on another piece), with an optional pointed cap whose apex is `cap` above (a bud, a dome) or below (a
 *  bowl, a sponge's well) the rim. 2 x seg triangles, + seg with the cap: the coral shapes' building block (the old capped cylinders,
 *  capsules and tip spheres spent 2-4 times as many triangles on faces nobody sees). */
export function tubeGeo(rb:number,rt:number,h:number,seg:number,cap:number|null=null){const p:number[]=[];
 for(let i=0;i<seg;i++){const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
  p.push(c0*rb,0,s0*rb,c0*rt,h,s0*rt,c1*rt,h,s1*rt,c0*rb,0,s0*rb,c1*rt,h,s1*rt,c1*rb,0,s1*rb);
  if(cap!==null)p.push(0,h+cap,0,c1*rt,h,s1*rt,c0*rt,h,s0*rt);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));return g;}
/** A branching (staghorn) coral: a few levels of tapering branches, as one geometry. */
function branchGeo(r:()=>number,levels=3){const parts:T.BufferGeometry[]=[];
 const grow=(m:T.Matrix4,len:number,rad:number,level:number)=>{const c=tubeGeo(rad,rad*.62,len,5,level<=0?rad*.9:null);c.applyMatrix4(m);parts.push(c);
  if(level<=0)return;
  const n=2+(r()<.5?1:0);for(let i=0;i<n;i++){const a=i/n*Math.PI*2+r()*1.2,tilt=.45+r()*.4;
   grow(m.clone().multiply(new T.Matrix4().makeTranslation(0,len*(.75+r()*.2),0)).multiply(new T.Matrix4().makeRotationY(a)).multiply(new T.Matrix4().makeRotationZ(tilt)),len*(.62+r()*.2),rad*.7,level-1);}};
 grow(new T.Matrix4(),.45+r()*.25,.09,levels);return mergeGeos(parts);}
function mergeGeos(parts:T.BufferGeometry[]){
 let n=0;const flat=parts.map(p=>{const q=p.index?p.toNonIndexed():p;if(q!==p)p.dispose();q.computeVertexNormals();n+=q.getAttribute('position').count;return q;});
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3);let o=0;
 for(const q of flat){pos.set(q.getAttribute('position').array as Float32Array,o*3);nor.set(q.getAttribute('normal').array as Float32Array,o*3);o+=q.getAttribute('position').count;q.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));return g;}

/** Fish: per-instance path attributes (see the vertex shader below). */
type Swimmer={buddy?:boolean;cx:number;cy:number;cz:number;r:number;omega:number;phase:number;eight:boolean;stretch:number;yaw:number;bob:number;wag:number;seed:number;scale:number;dir?:[number,number,number]};
const FISH_GLSL=/* glsl */`
attribute vec4 aPA;attribute vec4 aPB;attribute vec4 aPC;attribute vec4 aPD;
uniform float uDiveTime,uWhaleK;uniform vec4 uBurst,uDiver,uForm,uBuddy;uniform vec3 uWagAxis,uWagDir,uWagK,uWag,uBuddyF;
// A closed path: a loop (aPB.z 0) or a lazy figure-eight (1), radius aPA.w, stretched aPB.w across, turned by aPD.x, bobbing aPD.y.
vec3 dvPath(float t){float th=aPB.x*t+aPB.y,r=aPA.w;vec3 p;
 if(aPB.z<.5||aPB.z>1.5)p=vec3(cos(th)*r,0.,sin(th)*r*aPB.w);else p=vec3(sin(th)*r,0.,sin(th)*cos(th)*r*aPB.w*2.);
 p.y=sin(th*2.+aPD.w)*aPD.y+sin(t*1.3+aPD.w*3.)*.08;float c=cos(aPD.x),s=sin(aPD.x);p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z);return aPA.xyz+p;}
`;
const FISH_BASIS=/* glsl */`
 float dvT=uDiveTime;
 // Explore life: a school surges and coasts (its own slow beat) and each fish is a touch ahead or behind (no clockwork loops)
 float dvTp=dvT+.55*sin(dvT*.33+aPA.x*.7+aPA.z*.3)+.1*sin(dvT*1.1+aPD.w*5.);vec3 dvP=dvPath(dvTp),dvF=dvPath(dvTp+.12)-dvP;
 float dvHide=1.;
 if(aPB.z>1.5&&aPB.z<2.5){// the burst: dart out of the coral along aPC.xyz, then settle into the home loop round it (hidden until touched)
  float bt=max(0.,dvT-uBurst.w);vec3 bd=normalize(aPC.xyz);vec3 bp=uBurst.xyz+bd*3.4*(1.-exp(-1.5*bt))+vec3(0.,bt*.18,0.);
  float home=smoothstep(1.4,3.4,bt);dvP=mix(bp,dvP,home);dvF=mix(bd,normalize(dvF+vec3(1e-4)),home);if(uBurst.w<-1000.)dvHide=0.;}
 else if(aPB.z>2.5){dvP=uBuddy.xyz;dvF=uBuddyF;dvHide=uBuddy.w;}// Explore v2: the buddy fish (moved on the CPU, one uniform)
 else{// Explore v2: the school parts round the diver (uDiver.w = how strongly) and, at a restored reef, forms a ball
  vec3 dvD=dvP-uDiver.xyz;float dvL=length(dvD);dvP+=dvD/max(dvL,.01)*(1.-smoothstep(.8,3.,dvL))*uDiver.w*1.5;
  dvP.y+=uWhaleK*.3;dvF.y+=uWhaleK*.6*length(dvF);// Explore delight: the school lifts and tilts up toward the whale passing overhead
  if(uForm.w>0.){vec3 sp=normalize(vec3(sin(aPD.w*7.1+1.3),cos(aPD.w*3.7),sin(aPD.w*5.3+.4))+vec3(1e-4));float ca=cos(dvT*.7),sa=sin(dvT*.7);sp.xz=mat2(ca,-sa,sa,ca)*sp.xz;
   dvP=mix(dvP,uForm.xyz+sp*1.35,uForm.w);dvF=mix(dvF,normalize(cross(vec3(0.,1.,0.),sp)+vec3(1e-4)),uForm.w);}}
 dvF=normalize(dvF+vec3(1e-5,0.,0.));vec3 dvS=normalize(cross(dvF,vec3(0.,1.,0.))+vec3(0.,0.,1e-5)),dvU=cross(dvS,dvF);
`;

/** Hand-built low-poly creatures for the instanced fish shader (the fishing catalogue has no turtle or jellyfish): ~1 unit long,
 *  facing −x like the fish models, vertex-coloured. */
export function creatureModel(kind:'turtle'|'jelly'){
 const parts:{g:T.BufferGeometry;c:C}[]=[];
 if(kind==='turtle')return seaTurtleModel();// the realistic sea turtle (seaTurtle.ts)
 {
  const dome=new T.SphereGeometry(.4,10,5,0,Math.PI*2,0,Math.PI/2);dome.scale(1,.75,1);parts.push({g:dome,c:col('#cfd8ff')});
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2,t=new T.ConeGeometry(.04,.75,3);t.translate(Math.cos(a)*.22,-.37,Math.sin(a)*.22);parts.push({g:t,c:col('#f0d4ff')});}
 }
 const flat=parts.map(({g,c})=>{const q=g.index?g.toNonIndexed():g;if(q!==g)g.dispose();q.computeVertexNormals();const n=q.getAttribute('position').count,cl=new Float32Array(n*3);for(let i=0;i<n;i++)cl.set(c,i*3);q.setAttribute('color',new T.BufferAttribute(cl,3));return q;});
 let n=0;for(const q of flat)n+=q.getAttribute('position').count;const pos=new Float32Array(n*3),nor=new Float32Array(n*3),cl=new Float32Array(n*3);let o=0;
 for(const q of flat){pos.set(q.getAttribute('position').array as Float32Array,o*3);nor.set(q.getAttribute('normal').array as Float32Array,o*3);cl.set(q.getAttribute('color').array as Float32Array,o*3);o+=q.getAttribute('position').count;q.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(cl,3));
 return {geometry:g,anim:{axis:[1,0,0] as [number,number,number],start:0,span:.5,dir:[1,0,1] as [number,number,number],k:[0,0,0] as [number,number,number],amp:.04}};
}

/** Room content caps (the whole room, whatever the theme asks): coral pieces, sway plants, fish. Lite (heat tier 2+, Battery saver)
 *  takes LITE of each. */
/* Underwater pass (Nov 18 2026): more pieces for fewer triangles: the coral shapes are built from open tubes (tubeGeo), so a
 * room holds 170 / 230 coral pieces (was 100 / 130), more fans, anemones and sea grass, and still submits fewer triangles than before. */
export const DIVE_CAPS={coral:{phone:170,desktop:230},fans:{phone:22,desktop:30},anemones:{phone:20,desktop:26},kelpClumps:{phone:8,desktop:12},grass:{phone:54,desktop:80},fish:90} as const;
export const DIVE_LITE=.6;

export function createDiveRoom(spot:DiveSpot,opt:DiveRoomOptions){
 const th=spot.theme,fl=spot.floor,r=rng(9173+spot.blob*101),phone=opt.phone,lite=opt.lite?DIVE_LITE:1,lay=diveLayout(spot);
 const F=(x:number,z:number)=>diveFloor(x,z,fl);
 const cap=(k:keyof Omit<typeof DIVE_CAPS,'fish'>,m:number)=>Math.round(DIVE_CAPS[k][phone?'phone':'desktop']*Math.min(1,m)*lite);
 // See-through soft things near the diver / in front of the camera (proximityFade.ts); off with calm / lite (no discard: plain opaque).
 const seeThrough=!(opt.calm||opt.lite);
 const scene=new T.Scene();scene.name='dive-room';const fog=new T.Fog(th.water,th.fog[0]*ROOM_FOG_NEAR,th.fog[1]);scene.fog=fog;
 // Comic look (Nov 28 2026, lib/town/comicReef.ts): the reef kit's round, banded pieces instead of the low-poly ones, smooth normals on
 // what stays, and the ink / depth-softness ranges of the composite for a fogged room a few metres deep (comicLook.ts COMIC_UNDERWATER).
 const comic=comicOn(),kc=(c:C)=>new T.Color(c[0],c[1],c[2]),crC=(c:T.Color):C=>[c.r,c.g,c.b],cSm=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
 if(comic){scene.userData.comicDive={from:COMIC_UNDERWATER.from,to:th.fog[1]*COMIC_UNDERWATER.toShare};CR.KIT.two=false;CR.KIT.sides=phone?4:6;/* round coral arms next to the camera off phones; the room is still under the shipped triangles */}
 // Explore v2: the water colour follows the camera's place in the water column (waterTokens ROOM_SHALLOW): the background IS the fog colour
 // (one Color, rewritten each frame), so far water, the rim and the surface's edge all meet in the same tint.
 scene.background=fog.color;const deepC=new T.Color(th.water).lerp(new T.Color(ROOM_DEEP),ROOM_DEEP_MIX)/* underwater pass: far water reads deep blue */,shallowC=new T.Color(ROOM_SHALLOW);fog.color.copy(deepC).lerp(shallowC,ROOM_SHALLOW_MIX[0]*ROOM_SHALLOW_K);
 const uTime={value:0};
 // DIVE-SEA (Dec 23 2026, diveSea.ts): with the new sea (`sea_surf`) the room stands in its water, by the time of day. Null without it: every `sea` below then leaves the room as it was.
 const sea=diveSea({water:th.water,far:th.fog[1],time:uTime,lite:!!opt.lite,still:opt.reduced});if(sea)fog.color.copy(sea.ahead);
 const lamp=sea?.lamp??[th.light[0],th.light[1],th.light[2]*.78],hemi=new T.HemisphereLight(lamp[0],lamp[1],lamp[2]);/* shallow reef: softer, so the sand is not washed out (water audit #5) */scene.add(hemi);
 const camera=new T.PerspectiveCamera(58,1,.1,th.fog[1]+6);camera.name='dive-camera';
 // Natural swimming (Oct 27 2026, swimMotion.ts): a burst (a full kick, a held ▲ rise) eases the FOV open ≤ 3° and back. Off when lite
 // (heat tier 2+ / Battery saver), calm or reduced motion; no projection update while it holds still.
 const FOV0=58,fovOn=!(opt.reduced||opt.lite||opt.calm);let fovOff=0;
 const fp={x:0,y:0,z:0};const findPt=(id:string)=>{const f=spot.finds.find(q=>q.id===id);return f?diveFindPoint(f,{x:0,y:0,z:0},fl):null;};
 const wk=th.wreck,wreckHalf=wk?(wk.style==='galleon'?7:wk.style==='cargo'?8.5:4.8):0;
 const offWreck=(x:number,z:number,gap:number)=>{if(!wk)return true;const c=Math.cos(wk.yaw),s=Math.sin(wk.yaw),dx=x-wk.x,dz=z-wk.z,u=dx*s+dz*c,v=dx*c-dz*s;return Math.abs(u)>wreckHalf+gap||Math.abs(v)>2.6+gap;};
 const clearOf=(x:number,z:number,gap:number)=>spot.finds.every(f=>Math.hypot(f.x-x,f.z-z)>gap)&&Math.hypot(x,z-13)>2.6&&offWreck(x,z,gap*.5);

 // ---- The static reef: ONE draw. Explore (Oct 22 2026): the solid pieces also add a collider to `solids` (diveSolids.ts).
 const S=new Merge(),solids:DiveSolid[]=[],solid=(q:DiveSolid)=>{solids.push(q);};
 const comicAdd=(mg:Merge)=>{const add=mg.add.bind(mg);mg.add=(g,m,p,sw,seed)=>add(g.userData.comicReef||(g.index&&g.getAttribute('normal'))?g:CR.comicSmooth(g,.05),m,p,sw,seed);};if(comic)comicAdd(S);// same triangles, round shading (box edges stay edges)
 const sandA=col(th.sand[0]),sandB=col(th.sand[1]),deepTint=col(th.water),turfC=col(PITCH_TURF),reefFloor=mix(mix(col(th.rock[0]),col(th.kelp[0]),.35),sandA,.3),grassFloor=mix(col(th.kelp[1]),sandA,.45);
 {const N=phone?52:68,R=DIVE_ROOM_R+9,g=new T.PlaneGeometry(R*2,R*2,N,N);g.rotateX(-Math.PI/2);const p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,F(x,z));}g.computeVertexNormals();
  // The sand: bright on the crest, shading toward the water's colour down the slope (deeper water reads darker and bluer, like the
  // shore shallows from the beach); ripples, soft patches and a faint sun-net of brighter lines on the crest (vertex colour only).
  S.add(g,new T.Matrix4(),(v,n)=>{const rip=diveRipple(v.x,v.z),patch=.5+.5*Math.sin(v.x*.33+1.1)*Math.sin(v.z*.29-.6),t=diveCrestMask(v.x,v.z,fl),dp=diveDepthAt(v.x,v.z,fl);
   const net=Math.pow(Math.abs(Math.sin(v.x*1.1+Math.sin(v.z*.7)*1.6)*Math.sin(v.z*1.05+Math.sin(v.x*.8)*1.4)),.6);
   // Paul's old pitch: a soft algae turf over its rectangle (the layout's), the green rectangle seen from above.
   const pt=lay.pitch,turf=pt?Math.max(0,Math.min(1,(.8-Math.max(Math.abs(v.x-pt.cx)-pt.half,pt.z0-v.z,v.z-pt.z1))/1.4)):0;
   // Underwater pass (Nov 18 2026): the sand is no longer one plain sheet: a darker, rubble-and-algae floor under each coral head (it
   // grounds the cluster and gives it an outline), a green cast under the sea-grass patches, pale clean sand in the lanes between,
   // a sunlit patch round the wreck (the landmark). Vertex colour only.
   let halo=0;for(const h of lay.clusters){const q=Math.hypot(v.x-h.x,v.z-h.z)/(h.r+1.6);if(q<1)halo=Math.max(halo,1-q*q);}
   let gr=0;for(const g of lay.grass){const q=Math.hypot(v.x-g.x,v.z-g.z)/(g.r+.8);if(q<1)gr=Math.max(gr,1-q*q);}
   const glow=wk?Math.max(0,1-Math.hypot(v.x-wk.x,v.z-wk.z)/10):0;
   let c=scl(mix(sandA,sandB,.22+.6*rip*rip),(sea?.98:.9)*(.8+.2*patch)*(.75+.25*n.y)*(1+.1*net*t)*(1+.16*glow*glow));
   c=mix(mix(c,reefFloor,.6*halo),grassFloor,.4*gr*(1-halo));
   return mix(mix(c,turfC,.32*turf),deepTint,Math.min(.65,.12+Math.max(0,dp-1.6)*.13)*(sea?.18:1)/* sea: the water in between does it */);});}
 const sandVerts=S.pos.length/3;
 // Underwater pass: the sun side and the shade side baked into every reef piece's vertex colour (rocks, coral, the wreck read as
 // solid forms, not flat cut-outs), the shade leaning toward the water's colour; while the wreck is added (`growth`), its timber is
 // lifted out of near-black and overgrown: algae and coralline crust on what faces up, patchy elsewhere. No runtime cost.
 const sunL=new T.Vector3(-.5,1,-.22).normalize(),shadeC=scl(deepTint,.8),growA=col('#4fa58c'),growB=col('#d98aa4'),growC=col('#e0b45a');let growth=false;
 S.tone=(c,v,n)=>{const d=n.x*sunL.x+n.y*sunL.y+n.z*sunL.z,k=Math.max(0,d);
  if(growth){const lo=Math.sin(v.x*1.7+v.z*2.3)*Math.sin(v.y*2.9+v.x*.8+v.z*.6),hi=Math.sin(v.x*12.9898+v.y*78.233+v.z*37.719)*43758.5453,g=Math.min(.72,Math.max(0,n.y)*.5+Math.max(0,lo)*.55+((hi-Math.floor(hi))>.7?.2:0));
   c=mix(scl(c,1.5),lo>.35?growB:lo<-.3?growC:growA,g);}
  if(sea)return c;/* its light comes in sea.bake */
  const o=scl(c,ROOM_SUN[1]+(ROOM_SUN[0]-ROOM_SUN[1])*(comic?.5*cSm(.04,.2,d)+.5*cSm(.5,.68,d)/* two soft painted bands */:k));return d<.3?mix(o,shadeC,ROOM_SHADE_TINT*(1-k/.3)):o;};
 const rockA=comic?crC(CR.comicRock(new T.Color(th.rock[0]))):col(th.rock[0]),rockB=comic?crC(CR.comicRock(new T.Color(th.rock[1])).multiplyScalar(1.12)):col(th.rock[1]);
 // Underwater pass: living rock: algae and pink coralline crust in soft patches on what faces up (vertex colour only).
 const rockAlgae=comic?crC(CR.comicGreen(new T.Color(th.kelp[1]))):col(th.kelp[1]),rockPink=col(comic?'#e58fb0':'#c9829c');
 const paintRockC=(v:T.Vector3,n:T.Vector3)=>{const base=mix(mix(scl(rockA,.8),rockA,cSm(-.3,-.1,n.y)),rockB,cSm(.3,.5,n.y)),q=Math.sin(v.x*1.9+v.z*1.3)*Math.sin(v.z*2.1-v.y*1.7+v.x*.6);
  return mix(base,q>0?rockAlgae:rockPink,cSm(.2,.4,Math.abs(q))*.5*cSm(.35,.6,n.y));};
 const paintRock=comic?paintRockC:(v:T.Vector3,n:T.Vector3)=>{const base=scl(mix(rockA,rockB,.5+.5*n.y),.85+.15*Math.sin(v.x*2.3+v.z*1.7)),q=Math.sin(v.x*1.9+v.z*1.3)*Math.sin(v.z*2.1-v.y*1.7+v.x*.6);
  return n.y>.15?mix(base,q>0?rockAlgae:rockPink,Math.min(.55,(n.y-.15)*Math.abs(q)*1.7)):base;};
 // Low reef rocks round the deeper rim (the fog finishes the view; their tops stay under the surface), boulders on the reef slope,
 // scattered stones.
 // Comic look: a ground rock is the kit's round boulder (56 / 90 triangles; the low-poly lump is 80 / 320), same place, size and solid.
 const rk=rng(spot.blob*13+7),rockMid=kc(mix(rockA,rockB,.45)),rockTop=[kc(rockAlgae),kc(rockPink),null] as (T.Color|null)[];
 const comicRockAt=(m:T.Matrix4,big:boolean,i:number)=>{const g=CR.boulder(rk,1,rockMid,rockTop[i%3],1.5,big&&!phone?10:8,big&&!phone?5:4);g.translate(0,-.72,0);S.add(g,m,CR.seqPaint(g));};
 const ringN=Math.round((phone?18:24)*Math.max(.7,lite));
 for(let i=0;i<ringN;i++){const a=i/ringN*Math.PI*2+r()*.2,d=DIVE_ROOM_R+2.5+r()*4,x=Math.cos(a)*d,z=Math.sin(a)*d,s=Math.min(2.4+r()*2.6,(diveDepthAt(x,z,fl)-1.2)/1.1);
  const rx=r()*.5,yaw=r()*6,rz=r()*.5,sy=s*(.7+r()*.5);if(comic)comicRockAt(M(x,F(x,z)+s*.15,z,rx,yaw,rz,[s*1.2,sy,s]),true,i);else S.add(rockGeo(i*1.7,1),M(x,F(x,z)+s*.15,z,rx,yaw,rz,[s*1.2,sy,s]),paintRock);solid(diveSolidRound('rock',x,F(x,z)+s*.15,z,s*1.2,sy,s,yaw));}
 lay.rocks.forEach(({x,z,s},i)=>{const rx=r()*.4,yaw=r()*6,rz=r()*.4;if(comic)comicRockAt(M(x,F(x,z)+s*.2,z,rx,yaw,rz,[s*1.4,s,s*1.2]),true,i);else S.add(rockGeo(30+i,s>1.1?2:1/* underwater pass: the big boulders are rounder (320 triangles), not a 80-triangle lump */),M(x,F(x,z)+s*.2,z,rx,yaw,rz,[s*1.4,s,s*1.2]),paintRock);solid(diveSolidRound('boulder',x,F(x,z)+s*.2,z,s*1.4,s,s*1.2,yaw));});// the layout's boulders (the preview's dark spots)
 for(let i=0;i<(phone?10:14);i++){let x=0,z=0;for(let k=0;k<20;k++){const a=r()*Math.PI*2,d=4+r()*(DIVE_ROOM_R-4);x=Math.cos(a)*d;z=Math.sin(a)*d;if(clearOf(x,z,2.2))break;}
  const s=.3+r()*.45,yaw=r()*6;if(comic)comicRockAt(M(x,F(x,z)+s*.2,z,0,yaw,0,[s*1.3,s*.8,s]),false,i);else S.add(rockGeo(50+i,1),M(x,F(x,z)+s*.2,z,0,yaw,0,[s*1.3,s*.8,s]),paintRock);solid(diveSolidRound('stone',x,F(x,z)+s*.2,z,s*1.3,s*.8,s,yaw));}
 // Coral heads: seeded per zone, mostly on the crest and up the reef slope (fewer down in the deeper rim water), with sand lanes
 // between them to swim along.
 const corals=th.coral.map(h=>comic?crC(CR.comicCoral(new T.Color(h))):col(h));
 // The heads are the layout's clusters (the darker patches seen from above), each with its own main colour and height cap.
 const heads=lay.clusters;
 // Every coral piece stays well under the surface (the crest is shallow): its size is capped by the water over its sand.
 // Each kind's height per unit of scale (a branching coral is the tallest), so a piece's top stays under its cap.
 const CORAL_MID=[0,0,3,6,2,5],CORAL_EDGE=[1,5,7,4,2,7,1];
 const CORAL_H=[2.2,.45,.8,1.05,.7,.62,.95,.5];
 // Explore life: living colour on every coral (vertex colour only): a polyp speckle (a hash of the world point), darker at the base
 // where it meets the sand (soft ambient occlusion), lighter growing tips.
 const speck=(v:T.Vector3)=>{const h=Math.sin(v.x*12.9898+v.y*78.233+v.z*37.719)*43758.5453;return .9+.2*(h-Math.floor(h));};
 const live=(c:C,v:T.Vector3,l:T.Vector3,k:number,ao=.28)=>scl(c,k*speck(v)*(1-ao+ao*Math.min(1,Math.max(0,l.y)/.3)));
 const coralPiece=(x:number,z:number,s0:number,base:C,kind:number,hCap=Infinity)=>{const s=Math.max(.2,Math.min(s0,Math.min(diveDepthAt(x,z,fl)-.9,hCap)/CORAL_H[kind])),y=F(x,z)-.05,tip=mix(base,[1,1,1],.35),yaw=r()*6.28;
  if(comic){const c=kc(base);let g:T.BufferGeometry,m=M(x,y,z,0,yaw,0,s);// the reef kit: the same kinds, sizes and solids
   if(kind===0){g=CR.branch(r,1.5,c,phone?3:4,.075);m=M(x,y,z,0,yaw,0,s*1.4);}
   else if(kind===1){g=CR.brain(r,.55,c,phone?8:10,4);m=M(x,y+.05,z,0,yaw,0,s);if(s>=.45)solid(diveSolidRound('brain-coral',x,y+.1,z,.55*s,.34*s,.55*s));}
   else if(kind===2){const parts=[CR.table(r,.78,c,phone?9:12,.8)];if(r()<.5)parts.push(CR.place(CR.table(r,.42,c,7,.75),.5,0,.2));g=CR.mergePieces(parts);m=M(x,y,z,(r()-.5)*.2,yaw,(r()-.5)*.2,s*1.2);if(s>=.45)solid(boxOf('table-coral',m,1.3,.12,1.3,0,.55,0,0));}
   else if(kind===3)g=CR.tube(r,1,c,phone?3:4,.24);
   else if(kind===4)g=CR.mergePieces([CR.brain(r,.36,c,6,3),CR.branch(r,.66,c,3,.13,.4)]);
   else if(kind===5)g=CR.mergePieces([CR.table(r,.5,c,phone?8:10,1.1),CR.place(CR.plate(r,.34,c,8),.46,0,.22)]);
   else if(kind===6)g=CR.mergePieces([CR.barrel(r,.88,c),CR.place(CR.barrel(r,.56,c,6),.44,0,.3)]);
   else g=CR.bubble(r,.95,c,phone?3:4);
   S.add(g,m,CR.seqPaint(g));return;}
  if(kind===0){S.add(branchGeo(r,phone?2:3),M(x,y,z,0,yaw,0,s*1.4),(v,n,l)=>live(mix(base,tip,Math.min(1,l.y/1.4)),v,l,.8+.2*n.y,.3));}
  else if(kind===1){const g=new T.IcosahedronGeometry(.55,phone?1:2),p=g.getAttribute('position'),v=new T.Vector3();
   for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k);const groove=Math.sin(v.x*16+Math.sin(v.z*13)*2.2+v.y*9);v.multiplyScalar(1+.04*groove);v.y=Math.max(-.1,v.y*.62);p.setXYZ(k,v.x,v.y,v.z);}g.computeVertexNormals();
   S.add(g,M(x,y+.05,z,0,yaw,0,s),(v,n,l)=>live(mix(base,tip,Math.max(0,l.y)*.5),v,l,.72+.28*(.5+.5*Math.sin(l.x*16+Math.sin(l.z*13)*2.2+l.y*9)),.35));if(s>=.45)solid(diveSolidRound('brain-coral',x,y+.1,z,.55*s,.34*s,.55*s));}
  else if(kind===2){// table coral, now a thick bowl on a stem (underwater pass: the flat disc on a stick read as a cardboard cut-out), sometimes with a smaller second bowl beside it
   const sg=phone?9:12,parts=[tubeGeo(.13,.09,.34,5),tubeGeo(.1,.78,.3,sg,-.16).translate(0,.32,0)];if(r()<.5)parts.push(tubeGeo(.07,.42,.2,phone?7:9,-.1).translate(.5,.12,.2));
   const tm=M(x,y,z,(r()-.5)*.2,yaw,(r()-.5)*.2,s*1.2);if(s>=.45)solid(boxOf('table-coral',tm,1.3,.12,1.3,0,.55,0,0));S.add(mergeGeos(parts),tm,(v,n,l)=>{const rr=Math.hypot(l.x,l.z);return live(n.y>.3?mix(scl(base,.72),tip,Math.min(1,rr/.7)):mix(scl(base,.7),base,Math.min(1,rr/.6)),v,l,.8+.2*Math.abs(n.y),.35);});}
  else if(kind===3){const parts:T.BufferGeometry[]=[];const n=5+Math.floor(r()*5);for(let k=0;k<n;k++){const hh=.3+r()*.7,c=tubeGeo(.09,.07+r()*.04,hh,6);c.translate((r()-.5)*.45,0,(r()-.5)*.45);c.rotateZ((r()-.5)*.3);parts.push(c);}
   S.add(mergeGeos(parts),M(x,y,z,0,yaw,0,s),(v,n,l)=>live(mix(base,tip,Math.min(1,Math.max(0,l.y-.25)*1.5)),v,l,.8+.2*Math.abs(n.x)));}
  else if(kind===4){const parts:T.BufferGeometry[]=[new T.SphereGeometry(.35,6,3,0,Math.PI*2,0,Math.PI/2)];const n=6+Math.floor(r()*6);
   for(let k=0;k<n;k++){const aa=r()*6.28,dd=r()*.28,len=.32+r()*.3,c=tubeGeo(.075,.05,len,5,.06);c.rotateZ((r()-.5)*.5);c.translate(Math.cos(aa)*dd,.18+r()*.1,Math.sin(aa)*dd);parts.push(c);}
   S.add(mergeGeos(parts),M(x,y,z,0,yaw,0,s),(v,n,l)=>live(mix(base,tip,Math.max(0,l.y-.3)*1.6),v,l,.78+.22*n.y));}
  else if(kind===5){// plate coral: overlapping shelves stepping up round a core, pale growing rims
   const parts:T.BufferGeometry[]=[],n=3+Math.floor(r()*2);for(let k=0;k<n;k++){const aa=k*2.1+r()*.6,R=.5-k*.07+r()*.1,g=tubeGeo(R*.3,R,.09,7,-.05);g.scale(1,1,.72);g.rotateX((r()-.5)*.3);g.rotateY(aa);g.translate(Math.cos(aa)*.2,.08+k*.15,-Math.sin(aa)*.2);parts.push(g);}
   S.add(mergeGeos(parts),M(x,y,z,0,yaw,0,s),(v,n,l)=>live(n.y>.3?mix(base,tip,.25+.5*Math.min(1,Math.hypot(l.x,l.z)/.55)):scl(base,.66),v,l,.82+.18*Math.abs(n.y),.25));}
  else if(kind===6){// barrel sponges: two or three open cups of different heights, a dark well in each
   const parts:T.BufferGeometry[]=[],n=2+Math.floor(r()*2);for(let k=0;k<n;k++){const hh=.85-k*.22+r()*.15,rt=.3-k*.05,g=tubeGeo(rt*.62,rt,hh,7,-hh*.6);g.rotateZ((r()-.5)*.25);g.translate(k?Math.cos(k*2.4)*.42:0,0,k?Math.sin(k*2.4)*.42:0);parts.push(g);}
   S.add(mergeGeos(parts),M(x,y,z,0,yaw,0,s),(v,n,l)=>live(n.y>.25?scl(base,.3+.5*Math.min(1,Math.max(0,l.y)/.8)):mix(scl(base,.8),tip,Math.min(1,Math.max(0,l.y)/.9)*.6),v,l,.85+.15*Math.abs(n.x),.3));}
  else{// bubble coral: a mound of soft round heads
   const parts:T.BufferGeometry[]=[],n=4+Math.floor(r()*3);for(let k=0;k<n;k++){const aa=k/n*6.28+r(),dd=k?.22+r()*.14:0,rr=k?.2+r()*.1:.3,g=new T.IcosahedronGeometry(rr,0);g.scale(1,.8,1);g.rotateY(r()*3);g.translate(Math.cos(aa)*dd,rr*.55,Math.sin(aa)*dd);parts.push(g);}
   S.add(mergeGeos(parts),M(x,y,z,0,yaw,0,s),(v,n,l)=>live(mix(base,tip,Math.max(0,n.y)*.55),v,l,.8+.2*n.y,.4));}};
 // The pieces share out over the clusters by area (every cluster gets at least two), inside each one's radius; 60 % in its own hue.
 const coralCount=cap('coral',th.mix.coral),area=heads.reduce((n,h)=>n+h.r*h.r,0)||1;
 heads.forEach(h=>{const n=Math.max(2,Math.round(coralCount*h.r*h.r/area));
  // Underwater pass: a head has a shape: tall forms (branching, tubes, sponges, bowls) crowd its middle, low ones (brain, plates,
  // bubble, fingers) step down to its edge; two neighbouring hues per head so it reads as one colourful mass.
  for(let i=0,placed=0;i<n*3&&placed<n;i++){const a=r()*Math.PI*2,u=r(),d=u*h.r,x=h.x+Math.cos(a)*d,z=h.z+Math.sin(a)*d;
   if(!clearOf(x,z,1.2))continue;placed++;const pick=r(),kind=u<.5?CORAL_MID[Math.floor(pick*CORAL_MID.length)]:CORAL_EDGE[Math.floor(pick*CORAL_EDGE.length)];
   coralPiece(x,z,(.75+r()*.75)*(1.15-.5*u),corals[(h.hue+(r()<.62?0:r()<.6?1:Math.floor(r()*corals.length)))%corals.length],kind,h.h);}});
 const boxPaint=(c:C)=>(v:T.Vector3,n:T.Vector3)=>scl(c,.75+.25*n.y);
 const ballGeo=()=>new T.IcosahedronGeometry(.22,1);
 const paintBall=(v:T.Vector3,n:T.Vector3,l:T.Vector3)=>{const k=Math.abs(l.x)+Math.abs(l.y)*1.3+Math.abs(l.z)*.7;return Math.sin(k*28)>.55?col('#2a2f36'):scl(col('#f4f1e6'),.8+.2*n.y);};
 const barnacles=(m:T.Matrix4,n:number,spread:[number,number,number])=>{const barn=col('#cfc6d8');for(let k=0;k<n;k++){const b=new T.IcosahedronGeometry(.06+r()*.06,0);
  S.add(b,m.clone().multiply(M((r()-.5)*spread[0],r()*spread[1],(r()-.5)*spread[2])),()=>scl(barn,.75+.25*r()));}};
 // ---- The signature landmark.
 const relic=findPt('relic')??{x:0,y:1,z:-6};
 if(lay.pitch){// the sunken goal (a youth goal, half sunk and tilted) with Paul's two flag boxes; barnacles on the frame (the layout's pitch)
  const pt=lay.pitch,gx=pt.goal.x,gz=pt.goal.z,gy=F(gx,gz),W=pt.goal.w,H=pt.goal.h,tilt=.12;const white=col('#e8e6dc'),rust=col('#b8794a');
  const post=(px:number)=>{const c=new T.CylinderGeometry(.07,.07,H,7);c.translate(px,H/2,0);return c;};
  const bar=new T.CylinderGeometry(.07,.07,W,7);bar.rotateZ(Math.PI/2);bar.translate(0,H,0);const gm=M(gx,gy-.15,gz,tilt,pt.goal.yaw,.06);
  S.add(mergeGeos([post(-W/2),post(W/2),bar]),gm,(v,n,l)=>mix(white,rust,.25+.25*Math.sin(l.x*7+l.y*5)));
  for(const px of [-W/2,W/2])solid(barOf('goal-post',gm,[px,-.3,0],[px,H,0],.07));solid(barOf('goal-bar',gm,[-W/2,H,0],[W/2,H,0],.07));barnacles(gm.clone().multiply(M(0,0,0)),22,[W,H,.15]);
  [[-.7,0,col('#3a6fd8'),col('#f4f1e6')],[.7,.6,col('#e0322b'),col('#f2c14e')]].forEach(([dx,tip,a,b])=>{const bx=gx+(dx as number),bz=gz+1.6,by=F(bx,bz);
   const box=new T.BoxGeometry(.55,.45,.55);box.translate(0,.22,0);const bm=M(bx,by,bz,0,.3,tip as number);S.add(box,bm,boxPaint(a as C));solid(boxOf('flag-box',bm,.55,.45,.55,0,.22,0));
   const flag=new T.BoxGeometry(.32,.2,.02);flag.translate(.18,.62,0);const pole=new T.CylinderGeometry(.015,.015,.5,4);pole.translate(0,.45,0);
   S.add(mergeGeos([flag,pole]),M(bx,by,bz,0,.3,tip as number),(v,n,l)=>l.x>.03?(b as C):col('#3a3f44'));});
  // The old pitch: faded halfway line and centre circle stones on the shelf (stones, not paint: the sand mesh is too coarse).
  for(let k=0;k<26;k++){const a=k/26*Math.PI*2,x=pt.cx+Math.cos(a)*pt.circle,z=pt.cz+Math.sin(a)*pt.circle;S.add(new T.CylinderGeometry(.18,.2,.06,6),M(x,F(x,z)+.02,z),()=>col('#efe8d4'));}
  // The layout's lines (halfway, goal line, touchlines, the box): the same lines the island's preview draws pale on the sand.
  for(const [a,b] of pt.lines){const len=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.round(len/1.5));
   for(let k=0;k<=n;k++){const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n;S.add(new T.CylinderGeometry(.18,.2,.06,6),M(x,F(x,z)+.02,z),()=>col('#efe8d4'));}}
 }else if(lay.arches.length){// a coral-crusted rock arch over the sand channel between the two reef heads, its crown breaking the
  // surface (the island shows that crown: diveWreckTop.ts), coral on its back, a small cave mouth beside it
  addDiveArch(S,spot,lay.arches[0],solid,(x,z,y)=>{const g=new T.IcosahedronGeometry(.4,1);g.scale(1,.5,1);S.add(g,M(x,y,z,0,r()*6,0),boxPaint(corals[Math.floor(r()*corals.length)]));});
  const cx=lay.arches[0].x+1,cz=lay.arches[0].z-6,cy=F(cx,cz),ch=Math.max(.6,Math.min(2.2,DIVE_SURFACE_Y-cy-2.2)),cs=Math.min(1,(ch+.6)/2.2);// its top kept under the surface
  for(let k=0;k<5;k++){const a=k/4*Math.PI,x=cx+Math.cos(a)*2.4,y=cy+Math.sin(a)*ch,yaw=r()*6;S.add(rockGeo(120+k,1),M(x,y,cz,0,yaw,0,[1.4*cs,1.2*cs,1.6*cs]),paintRock);solid(diveSolidRound('cave-rock',x,y,cz,1.4*cs,1.2*cs,1.6*cs,yaw));}
 }else if(lay.crates.length){// spilled ball crates colonised by coral, balls half-buried in the sand (the layout's crates and balls)
  const wood=col('#8a6440');for(let k=0;k<lay.crates.length;k++){const {x,z,yaw}=lay.crates[k];
   const y=F(x,z),tilt=(r()-.5)*.5;const box=new T.BoxGeometry(1.1,.7,.8);box.translate(0,.3,0);const cm=M(x,y,z,tilt,yaw,0);solid(boxOf('crate',cm,1.1,.7,.8,0,.3,0));
   if(comic){// a slatted crate: dark panels inside a pale frame (two rims, four corner posts), same footprint and solid
    const woodL=col('#c99c6a'),woodD=col('#8a6242'),fr=[new T.BoxGeometry(1.14,.1,.84).translate(0,.02,0),new T.BoxGeometry(1.14,.1,.84).translate(0,.6,0)];for(const sx of [-.53,.53])for(const sz of [-.38,.38])fr.push(new T.BoxGeometry(.1,.6,.1).translate(sx,.3,sz));
    box.scale(.94,.9,.92);S.add(box,cm,(v,n)=>scl(woodD,.8+.2*n.y));S.add(mergeGeos(fr),cm,(v,n)=>scl(woodL,.82+.18*n.y));}
   else S.add(box,cm,(v,n,l)=>scl(wood,(Math.abs(l.y-.3)>.3||Math.abs(l.x)>.5?.65:.9)*(.8+.2*n.y)));
   for(let b=0;b<2;b++)S.add(ballGeo(),M(x+(r()-.5)*.6,y+.75,z+(r()-.5)*.4,r(),r(),r()),paintBall);
   if(r()<.6)coralPiece(x+.2,z,.45,corals[k%corals.length],4);}
  for(const {x,z} of lay.balls)S.add(ballGeo(),M(x,F(x,z)+.12,z,r(),r(),r()),paintBall);
 }
 // ---- The wreck (the biggest zones): an open, broken hull to swim through, a mast, ribs, barnacles and coral on it, its cargo.
 if(wk){const wood=col(wk.style==='cargo'?'#6e5a4e':'#7a5a3c'),dark=col(wk.style==='cargo'?'#4c3f38':'#5a4129');growth=true;addDiveWreck(S,spot,phone,(x,z,s,c,k)=>{growth=false;coralPiece(x,z,s,c,k);growth=true;},solid);growth=false;
  // The cargo, at the relic find (the futbol tie-in): the island's cup, the away kit bag, an open crate of balls.
  const ry=F(relic.x,relic.z);
  if(wk.cargo==='trophy'){const pts=[[0,0],[.22,0],[.08,.1],[.06,.35],[.24,.55],[.28,.85],[.0,.85]].map(([x,y])=>new T.Vector2(x,y));
   S.add(new T.LatheGeometry(pts,10),M(relic.x,ry+.05,relic.z,.1,0,.08,1.1),(v,n)=>scl(col('#ffcf4a'),.75+.35*Math.max(0,n.y)+.1));
   const plinth=new T.BoxGeometry(.6,.25,.6);plinth.translate(0,-.05,0);S.add(plinth,M(relic.x,ry,relic.z),boxPaint(dark));}
  else if(wk.cargo==='kitbag'){const bag=new T.CylinderGeometry(.35,.35,1.1,8);bag.rotateZ(Math.PI/2);S.add(bag,M(relic.x,ry+.35,relic.z,0,.4,0),boxPaint(col('#2a5fb0')));
   const shirt=new T.BoxGeometry(.8,.05,.7);S.add(shirt,M(relic.x+.6,ry+.1,relic.z+.5,0,.8,.1),(v,n,l)=>Math.abs(l.x)<.12?col('#ffffff'):col('#e0322b'));}
  else{const crate=new T.BoxGeometry(1.2,.6,.9);crate.translate(0,.3,0);solid(boxOf('cargo-crate',M(relic.x,ry,relic.z,0,.3,0),1.2,.6,.9,0,.3,0));S.add(crate,M(relic.x,ry,relic.z,0,.3,0),(v,n,l)=>scl(wood,(Math.abs(l.x)>.55?.65:.9)*(.8+.2*n.y)));
   for(let b=0;b<4;b++)S.add(ballGeo(),M(relic.x-.35+b*.24,ry+.75,relic.z+(b%2?.15:-.15),r(),r(),r()),paintBall);}
 }else if(th.signature!=='goal'){// the zone's own relic without a wreck: a small marker object at the find, half in the sand
  const ry=F(relic.x,relic.z);
  if(th.signature==='rays'){const w=new T.CylinderGeometry(.06,.06,.32,8);w.rotateZ(Math.PI/2);S.add(mergeGeos([w,new T.SphereGeometry(.12,8,5)]),M(relic.x,ry+.12,relic.z,0,.6,0),()=>col('#d9dde2'));}
  else if(th.signature==='arch'){const boot=new T.BoxGeometry(.6,.25,.25);boot.translate(.1,.12,0);const top=new T.BoxGeometry(.25,.35,.25);top.translate(-.12,.3,0);S.add(mergeGeos([boot,top]),M(relic.x,ry,relic.z,0,.5,.1),(v,n,l)=>l.y<.05?col('#e8e6dc'):col('#1f2a33'));}
  else if(th.signature==='turtles'){const band=new T.TorusGeometry(.28,.07,5,12);band.rotateX(Math.PI/2);S.add(band,M(relic.x,ry+.1,relic.z,.15,0,0),()=>col('#f2c14e'));}
 }
 // The clam's lower shell (the lid and the pearl are their own meshes below).
 const clamAt=findPt('clam')??{x:-7,y:.5,z:6};const clamBase=col('#7c6bb8'),clamRim=col('#e8d8f4');
 {const g=new T.SphereGeometry(.7,phone?10:14,6,0,Math.PI*2,Math.PI/2,Math.PI/2),p=g.getAttribute('position'),v=new T.Vector3();
  for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k);const a=Math.atan2(v.z,v.x);v.x*=1+.08*Math.cos(a*7);v.z*=.75;v.y*=.6;p.setXYZ(k,v.x,v.y,v.z);}g.computeVertexNormals();
  solid(diveSolidRound('clam',clamAt.x,F(clamAt.x,clamAt.z)+.15,clamAt.z,.75,.3,.55,.4));S.add(g,M(clamAt.x,F(clamAt.x,clamAt.z)+.28,clamAt.z,0,.4,0),(v,n,l)=>mix(clamBase,clamRim,Math.max(0,1+l.y*3)*.6));}
 // The treasure: a small half-buried chest, its lid propped open, the zone's explore ball sitting in it (Oct 25 2026; diveBall.ts).
 const chestAt=findPt(DIVE_BALL_FIND)??{x:4,y:.5,z:-10};
 {const wood=col('#7a5232'),band=col('#d9a441'),cy=F(chestAt.x,chestAt.z);
  const body=new T.BoxGeometry(.9,.45,.6);body.translate(0,.2,0);const lid=new T.BoxGeometry(.9,.08,.6);lid.translate(0,.04,-.3);lid.rotateX(-1.1);lid.translate(0,.42,-.3+.3);
  solid(boxOf('chest',M(chestAt.x,cy-.08,chestAt.z,0,-.5,.08),.9,.45,.6,0,.2,0));S.add(mergeGeos([body,lid]),M(chestAt.x,cy-.08,chestAt.z,0,-.5,.08),(v,n,l)=>Math.abs(l.x)>.38||Math.abs(l.x)<.05?band:scl(wood,.8+.2*n.y));}
 // The vent: a little rock chimney the bubbles stream from (seeded on the shelf).
 const vent={x:-5,z:9};for(let k=0;k<20;k++){const x=(r()-.5)*28,z=4+r()*12;if(clearOf(x,z,2.5)){vent.x=x;vent.z=z;break;}}
 {const vy=F(vent.x,vent.z);solid(diveSolidRound('vent',vent.x,vy+.35,vent.z,.6,.75,.6));S.add(rockGeo(77,1),M(vent.x,vy+.2,vent.z,0,0,0,[.6,.55,.6]),paintRock);
  const c=new T.CylinderGeometry(.18,.32,.45,7,1,true);c.translate(0,.62,0);S.add(c,M(vent.x,vy,vent.z),(v,n)=>scl(rockA,.6+.3*n.y));}
 // Explore life: small bottom dwellers and coral rubble on the sand round the reef heads (static, in the reef's one draw; ~420 triangles
 // on a phone, paid for by the low-poly school fish): sea stars, urchins, pale broken-coral rubble. Their own seeded random.
 {const rb=rng(spot.blob*71+5),k=(n:number)=>Math.max(1,Math.round(n*(phone?1:1.5)*lite)),near=()=>{for(let t=0;t<12;t++){const h=heads.length?heads[Math.floor(rb()*heads.length)]:{x:0,z:0,r:6},a=rb()*Math.PI*2,d=h.r*(.7+rb()*.7),x=h.x+Math.cos(a)*d,z=h.z+Math.sin(a)*d;if(clearOf(x,z,1)&&Math.hypot(x,z)<DIVE_ROOM_R-2)return {x,z};}return null;};
  const starC=[col('#d8704a'),col('#e0a040'),col('#b85a8a'),col('#d85a5a')],urch=col('#3a2a4a'),rubC=col('#e8dccb');
  for(let i=0;i<k(8);i++){const p=near();if(!p)continue;const pts:number[]=[],R0=.1+rb()*.06;for(let q=0;q<10;q++){const a0=q/10*Math.PI*2,a1=(q+1)/10*Math.PI*2,r0=q%2?R0*.38:R0,r1=q%2?R0:R0*.38;pts.push(0,.03,0,Math.cos(a1)*r1,0,Math.sin(a1)*r1,Math.cos(a0)*r0,0,Math.sin(a0)*r0);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();const c=starC[i%starC.length];
   if(comic){g.dispose();const sg=CR.star(rb,R0*1.5,CR.comicCoral(kc(c)));S.add(sg,M(p.x,F(p.x,p.z)+.02,p.z),CR.seqPaint(sg));continue;}
   S.add(g,M(p.x,F(p.x,p.z)+.02,p.z,0,rb()*6,0),(v,n,l)=>scl(c,(.75+.35*Math.min(1,Math.hypot(l.x,l.z)/R0))*speck(v)));}
  for(let i=0;i<k(8);i++){const p=near();if(!p)continue;const g=new T.IcosahedronGeometry(.1+rb()*.04,0);g.scale(1,.7,1);S.add(g,M(p.x,F(p.x,p.z)+.05,p.z,0,rb()*6,0),(v,n)=>scl(urch,(.7+.5*Math.max(0,n.y))*speck(v)));}
  // Underwater pass: shells and pebbles strewn over the open sand lanes too (4 triangles each), so the bare sand has something on it
  {const shellC=[col('#f6ead8'),col('#f2c9b4'),col('#d9c7e8'),col('#bfa98a'),col('#8f9aa0')];
   for(let i=0;i<k(44);i++){const a=rb()*Math.PI*2,d=3+rb()*(DIVE_ROOM_R-5),x=Math.cos(a)*d,z=Math.sin(a)*d,sc=shellC[i%shellC.length],g=new T.TetrahedronGeometry(.07+rb()*.09,0);
    S.add(g,M(x,F(x,z)+.02,z,rb()*3,rb()*6,rb()*3,[1.5,.55,1.1]),(v,n)=>scl(sc,(.75+.3*Math.max(0,n.y))*speck(v)));}}
  for(let i=0;i<k(24);i++){const p=near();if(!p)continue;const g=new T.TetrahedronGeometry(.06+rb()*.08,0);S.add(g,M(p.x,F(p.x,p.z)+.02,p.z,rb()*3,rb()*6,rb()*3,[1.4,.6,1]),(v,n)=>scl(rubC,(.7+.3*Math.max(0,n.y))*speck(v)));}}
 const reefMat=new T.MeshLambertMaterial({vertexColors:true});reefMat.name='dive-reef';
 // Explore v2: moving light lines on everything that faces up (the shore's sun-net, ROOM_CAUSTIC; stronger in shallow water), and the
 // reef's colour (uReef: a little grey until the zone is cleaned up, diveJourney.ts reefColour). ALU only, no texture.
 const fineSand=!opt.lite,uCaustic={value:opt.lite||opt.reduced?0:ROOM_CAUSTIC_K},uReef={value:opt.reef??1},causticC={value:new T.Color(ROOM_CAUSTIC)};
 reefMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uDiveTime:uTime,uCaustic,uReef,uCausticC:causticC});
  // Underwater pass (Nov 18 2026): the caustics' up-test and depth falloff moved to the vertex shader (vDvK.x: no per-fragment
  // matrix multiply, normalize or exp), which pays for fine sand ripples in the fragment shader (vDvK.y marks the sand; 2 sin).
  // Lite (heat tier 2+ / Battery saver) compiles the ripples out: its fragment shader only got cheaper.
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aSand;attribute vec3 aDvC;uniform float uCaustic;varying vec3 vDvW;varying vec3 vDvAbs;varying vec2 vDvK;varying vec2 vDvC;'+DIVE_ABSORB_GLSL).replace('#include <begin_vertex>','#include <begin_vertex>\nvDvW=transformed;vDvAbs=dvAbsorb('+DIVE_SURFACE_Y.toFixed(2)+'-transformed.y);vDvC=aDvC.xy;vDvK=vec2(clamp(normal.y,0.,1.)*uCaustic*aDvC.z*exp(-max(0.,'+DIVE_SURFACE_Y.toFixed(2)+'-transformed.y)*.22),aSand);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uDiveTime,uReef;uniform vec3 uCausticC;varying vec3 vDvW;varying vec3 vDvAbs;varying vec2 vDvK;varying vec2 vDvC;
float dvNet(vec2 p,float t){float a=sin(p.x+sin(p.y*1.3+t)*1.1+t*.7),b=sin(p.y*1.1+sin(p.x*1.2-t*.8)*1.2-t*.5);float k=1.-abs(a*b);k*=k;return k*k*k;}`)
   .replace('#include <fog_fragment>',`{vec3 g=vec3(dot(gl_FragColor.rgb,vec3(.299,.587,.114)));gl_FragColor.rgb=mix(g,gl_FragColor.rgb,uReef);
 gl_FragColor.rgb*=vDvAbs;// Explore life: the water's colour absorption (red fades first with depth; per vertex)
 ${fineSand?`gl_FragColor.rgb*=1.+vDvK.y*${ROOM_SAND_RIPPLE.toFixed(3)}*sin(vDvW.x*7.3+sin(vDvW.z*1.9)*1.5+vDvW.z*2.1);`:''}
 // Explore life (heat): ONE warped octave (was two), only on faces that look up, k^6 by multiplies (no pow).
 if(vDvK.x>.012){float c=dvNet(vDvC,uDiveTime*.8)*${ROOM_CAUSTIC_BOOST.toFixed(2)};
  gl_FragColor.rgb+=uCausticC*c*vDvK.x;}}
#include <fog_fragment>`);};
 reefMat.customProgramCacheKey=()=>'dive-reef-v5'+(fineSand?'':'-lite');
 const reefGeo=S.geometry();{const a=new Float32Array(reefGeo.getAttribute('position').count);a.fill(1,0,sandVerts);reefGeo.setAttribute('aSand',new T.BufferAttribute(a,1));}
 // Uneven light lines (Nov 20 2026, owner: "the pattern is too similar and predictable"): the net was a regular grid of cells. Its
 // lookup point is now turned and bent by a slow, uneven warp, and its strength varies in patches. All of it is worked out ONCE here
 // per vertex (aDvC: x, y = where to read the net, z = strength), so the fragment shader does one multiply LESS than before.
 {const pos=reefGeo.getAttribute('position'),c=new Float32Array(pos.count*3),cr=Math.cos(.62),sr=Math.sin(.62);
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);
   const wx=2.3*Math.sin(x*.093+z*.041+1.7)+1.5*Math.sin(z*.171-x*.057+.3)+.8*Math.sin((x+z)*.29+4.1)+.45*Math.sin(x*.53-z*.47+2.2);
   const wz=2.3*Math.sin(z*.087-x*.049+5.2)+1.5*Math.sin(x*.163+z*.071+3.9)+.8*Math.sin((x-z)*.31+.9)+.45*Math.sin(z*.57+x*.43+6.);
   const m=.78+.3*Math.sin(x*.137+2.6)*Math.sin(z*.119+.8)+.18*Math.sin((x*.7-z)*.061+1.1);
   c[i*3]=(x*cr-z*sr)*1.05+wx;c[i*3+1]=(x*sr+z*cr)*1.05+wz;c[i*3+2]=m;}
  reefGeo.setAttribute('aDvC',new T.BufferAttribute(c,3));}
 if(sea){sea.bake(reefGeo,sandVerts);sea.reef(reefMat,uReef);}
 const reef=new T.Mesh(reefGeo,reefMat);reef.name='dive-reef';reef.matrixAutoUpdate=false;scene.add(reef);

 // ---- The swaying life: sea fans, anemones, kelp, seagrass. ONE draw, bent in the vertex shader.
 const W=new Merge();if(comic)comicAdd(W);
 const fans=th.fan.map(h=>comic?crC(CR.comicCoral(new T.Color(h))):col(h)),anem=th.anemone.map(h=>comic?crC(CR.comicCoral(new T.Color(h))):col(h)),kelp=th.kelp.map(h=>comic?crC(CR.comicGreen(new T.Color(h))):col(h));
 const spotNear=(gap:number,minR=3,maxR=DIVE_ROOM_R)=>{for(let k=0;k<30;k++){const a=r()*Math.PI*2,d=minR+r()*(maxR-minR),x=Math.cos(a)*d,z=Math.sin(a)*d;if(clearOf(x,z,gap))return {x,z};}return {x:maxR,z:0};};
 const headAt=(i:number)=>heads.length?heads[i%heads.length]:{x:0,z:0};
 for(let i=0,n=cap('fans',th.mix.fans);i<n;i++){const h=headAt(i),a=r()*6.28,d=1.2+r()*2.2,x=h.x+Math.cos(a)*d,z=h.z+Math.sin(a)*d;if(!clearOf(x,z,1.4))continue;
  // Underwater pass (Nov 18 2026; owner: "flat fan-shaped corals standing like cardboard cut-outs"): a sea fan is now a spray of
  // separate round-tipped blades (gaps between them: a lacy outline), cupped forward, with a second smaller spray set at an angle
  // behind it, so it has depth from every side. 44 triangles (was 9).
  const c=fans[i%fans.length],c2=mix(c,[1,1,1],.3),sz=.8+r()*.8,pos:number[]=[],yaw=r()*6.28;
  if(comic){const g=CR.fan(r,sz*1.15,kc(c),phone?8:10);W.add(g,M(x,F(x,z)-.05,z,0,yaw,0),CR.seqPaint(g),CR.seqSway(g,1.7),r()*6.28);continue;}// one solid scalloped fan
  for(let layer=0;layer<2;layer++){const nb=layer?4:7,ry=layer?.75+r()*.5:0,cy=Math.cos(ry),sy=Math.sin(ry),k=layer?.68:1;
   for(let b=0;b<nb;b++){const a0=-1.15+(b+.5)/nb*2.3+(r()-.5)*.12,L=sz*k*(.72+r()*.3),w=sz*k*.13,dx=Math.sin(a0),dy=Math.cos(a0)*1.2;
    const P=(t:number,side:number)=>{const px=dx*L*t-dy*.6*w*side,py=.2+dy*L*t+dx*w*side,pz=.32*sz*t*t;pos.push(px*cy+pz*sy,py,-px*sy+pz*cy);};
    pos.push(0,0,0);P(.42,-1);P(.42,1);P(.42,-1);P(.85,-.8);P(.85,.8);P(.42,-1);P(.85,.8);P(.42,1);P(.85,-.8);P(1,0);P(.85,.8);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  W.add(g,M(x,F(x,z)-.05,z,0,yaw,0),(v,n,l)=>{const q=Math.min(1,Math.hypot(l.x,l.y)/(sz*1.1));return scl(mix(c,c2,q*q),.62+.38*q);},l=>Math.min(1,l.y/(sz*1.3)),r()*6.28);}
 for(let i=0,n=cap('anemones',th.mix.anemones);i<n;i++){const h=headAt(i*3+1),a=r()*6.28,d=.8+r()*2.6,x=h.x+Math.cos(a)*d,z=h.z+Math.sin(a)*d;if(!clearOf(x,z,1.4))continue;
  const c=anem[i%anem.length],tipC=mix(c,[1,1,1],.45),y=F(x,z)-.03,parts:T.BufferGeometry[]=[];
  if(comic){const g=CR.mergePieces(CR.anemone(r,.62,kc(c),kc(scl(c,.72)),phone?6:8));W.add(g,M(x,y,z,0,0,0,.9+r()*.5),CR.seqPaint(g),CR.seqSway(g,1.15),r()*6.28);continue;}const base=new T.CylinderGeometry(.22,.28,.25,8);base.translate(0,.12,0);parts.push(base);
  const n2=phone?14:22;for(let k=0;k<n2;k++){const aa=k/n2*6.28+r()*.2,rr=.08+r()*.14,len=.35+r()*.3,t=new T.ConeGeometry(.035,len,3);t.translate(0,len/2,0);t.rotateZ(.35+rr*1.5);t.rotateY(aa);t.translate(Math.cos(aa)*rr,.24,-Math.sin(aa)*rr);parts.push(t);}
  W.add(mergeGeos(parts),M(x,y,z,0,0,0,.9+r()*.5),(v,n,l)=>l.y<.25?scl(c,.7):mix(c,tipC,Math.min(1,(l.y-.25)*2.5)),l=>Math.max(0,Math.min(1,(l.y-.2)*2)),r()*6.28);}
 // Underwater pass (Nov 18 2026): soft coral whips: a bush of thin tapering ribbons in the middle of each coral head, in the fans'
 // colours, bending with the current more than anything else on the reef (36 triangles a bush; the same draw, the same shader).
 for(let i=0,n=Math.round((phone?12:18)*lite*Math.min(1,th.mix.coral/.6)/* fewer where the reef is thin (Ray Meadow's seagrass: its triangles stay at or under before) */);i<n;i++){const h=headAt(i),a=r()*6.28,d=r()*1.6,x=h.x+Math.cos(a)*d,z=h.z+Math.sin(a)*d;if(!clearOf(x,z,1.2))continue;
  const y0=F(x,z),H=Math.max(.5,Math.min(1.5,DIVE_SURFACE_Y-y0-1)*(.7+r()*.3)),c=fans[(i+1)%fans.length],c2=mix(c,[1,1,1],.4),pos:number[]=[];
  if(comic){const g=CR.branch(r,H,kc(c),3,.042,.2,.9,1.7,0,phone?3:5);W.add(g,M(x,y0-.04,z),CR.seqPaint(g),CR.seqSway(g,1.5),r()*6.28);continue;}// fat soft fingers
  for(let b=0;b<6;b++){const aa=b/6*6.28+r()*.6,lean=.25+r()*.35,hh=H*(.6+r()*.4),ca=Math.cos(aa),sa=Math.sin(aa),w=.045;
   const P=(t:number,side:number)=>{const q=lean*t*t*hh,ww=w*(1-t*.75)*side;pos.push(ca*(.08+q)-sa*ww,t*hh,sa*(.08+q)+ca*ww);};
   for(let k=0;k<3;k++){const t0=k/3,t1=(k+1)/3;P(t0,-1);P(t0,1);P(t1,1);P(t0,-1);P(t1,1);P(t1,-1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  W.add(g,M(x,y0-.04,z),(v,n,l)=>mix(scl(c,.7),c2,Math.min(1,l.y/H)),l=>Math.min(1,l.y/H)*1.35,r()*6.28);}
 // Kelp: tall ribbons in clumps (the kelp forest reaches up toward the surface), swaying the most at the top.
 // The layout's kelp stands (the Kelp Forest's reach to just under the surface: the dark tops seen from above).
 const strands=Math.max(2,Math.round((phone?3:4)*lite));
 for(const cl of lay.kelp){
  for(let k=0;k<strands;k++){const x=cl.x+(r()-.5)*2.6,z=cl.z+(r()-.5)*2.6,y0=F(x,z),H=Math.max(.8,Math.min(DIVE_SURFACE_Y-y0-.6,cl.h*(.8+r()*.2))),segs=phone?6:9,wd=.22+r()*.1,c=kelp[Math.floor(r()*kelp.length)];
   const pos:number[]=[];for(let s2=0;s2<segs;s2++){const ya=s2/segs*H,yb=(s2+1)/segs*H,w0=wd*(1-s2/segs*.4),w1=wd*(1-(s2+1)/segs*.4),o0=Math.sin(s2*.9)*.12,o1=Math.sin((s2+1)*.9)*.12;
    pos.push(-w0+o0,ya,0,w0+o0,ya,0,w1+o1,yb,0,-w0+o0,ya,0,w1+o1,yb,0,-w1+o1,yb,0);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
   W.add(g,M(x,y0-.1,z,0,r()*6.28,0),(v,n,l)=>scl(c,.65+.35*Math.min(1,l.y/H)),l=>Math.min(1,l.y/H)*1.6,r()*6.28);}}
 // Sea grass in the layout's patches (the meadow seen from above), a few strays elsewhere.
 const gArea=lay.grass.reduce((n,g)=>n+g.r*g.r,0)||1,gPick=()=>{let t=r()*gArea;for(const g of lay.grass){t-=g.r*g.r;if(t<=0)return g;}return lay.grass[0];};
 for(let i=0,n=cap('grass',th.mix.grass);i<n;i++){const gp=lay.grass.length&&i%8?gPick():null,ga=r()*6.28,gd=gp?Math.sqrt(r())*gp.r:0;
  const p=gp?{x:gp.x+Math.cos(ga)*gd,z:gp.z+Math.sin(ga)*gd}:spotNear(1.2,2.5,DIVE_ROOM_R+2),c=mix(kelp[i%kelp.length],sandB,.15),pos:number[]=[],nb=6;
  if(comic){const g=CR.grass(r,.72,kc(scl(c,.8)),kc(mix(c,[1,1,1],.35)),phone?2:3,.1);W.add(g,M(p.x,F(p.x,p.z)-.02,p.z),CR.seqPaint(g),CR.seqSway(g,1),r()*6.28);continue;}// soft ribbons
  for(let k=0;k<nb;k++){const a=k/nb*6.28+r(),h=.3+r()*.45,bx=Math.cos(a)*.08,bz=Math.sin(a)*.08,lean=.15;pos.push(bx-.03,0,bz,bx+.03,0,bz,bx+Math.cos(a)*lean,h,bz+Math.sin(a)*lean);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  W.add(g,M(p.x,F(p.x,p.z)-.02,p.z),(v,n,l)=>scl(c,.7+.6*l.y),l=>Math.min(1,l.y*2),r()*6.28);}
 if(comic){CR.KIT.two=true;CR.KIT.sides=4;}
 const swayAmp={value:opt.reduced?.25:1};
 const swayMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});swayMat.name='dive-sway';
 swayMat.onBeforeCompile=sh=>{sh.uniforms.uDiveTime=uTime;sh.uniforms.uSwayAmp=swayAmp;sh.uniforms.uDiver=uDiver;sh.uniforms.uReef=uReef;
  sh.uniforms.uCam=uCam;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uDiveTime,uSwayAmp;uniform vec4 uDiver;uniform vec3 uCam;attribute float aSway,aSeed;varying vec3 vDvAbs;'+DIVE_CURRENT_GLSL+DIVE_ABSORB_GLSL+(seeThrough?PROXIMITY_FADE_GLSL:''))
   .replace('#include <begin_vertex>',/* glsl */`#include <begin_vertex>
    // Explore life: ONE slow current (diveCurrent.ts): the swell's surge travels down-current so neighbours lean one after another,
    // leaning a little more down-current than up, plus each plant's own small flutter (diveSway's GLSL twin).
    float sw=aSway*aSway*uSwayAmp;vec2 dvPush=DV_CUR*(${DIVE_CURRENT.surge.toFixed(3)}*(.35+dvSwell(position.xz)))+vec2(sin(uDiveTime*1.7+aSeed),cos(uDiveTime*1.3+aSeed*1.7))*${DIVE_CURRENT.flutter.toFixed(3)};
    transformed.xz+=dvPush*sw;
    // Explore v2: fans, kelp and grass bend away as the diver swims through (one distance per vertex, the model matrix is identity)
    {vec2 dd=transformed.xz-uDiver.xz;float dl=length(dd);transformed.xz+=dd/max(dl,.01)*(1.-smoothstep(.3,1.9,dl))*(1.-smoothstep(1.,2.6,abs(transformed.y-uDiver.y)))*aSway*.7;}`+(seeThrough?'vDvFade=aSway>0.?dvProxFade(transformed,uDiver.xyz,uCam):1.;':'')+'vDvAbs=dvAbsorb('+DIVE_SURFACE_Y.toFixed(2)+'-transformed.y);');
  if(seeThrough)sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+PROXIMITY_DITHER_GLSL).replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\ndvDitherDiscard(vDvFade);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uReef;varying vec3 vDvAbs;').replace('#include <fog_fragment>',sea?'':'{vec3 g=vec3(dot(gl_FragColor.rgb,vec3(.299,.587,.114)));gl_FragColor.rgb=mix(g,gl_FragColor.rgb,uReef)*vDvAbs;}\n#include <fog_fragment>');};if(sea)swayMat.defines={DS_REEF:''};
 swayMat.customProgramCacheKey=()=>'dive-sway-v3'+(seeThrough?'-fade':'');
 const sway=new T.Mesh(W.geometry(true),swayMat);sway.name='dive-sway';sway.frustumCulled=false;sway.matrixAutoUpdate=false;scene.add(sway);

 // ---- Fish: one instanced draw per species, every path in the vertex shader. The theme picks the schools (SCHOOLS keys).
 const fishMeshes:T.Mesh[]=[];
 const school=(id:string|undefined,shape:string|undefined,color:string|undefined,list:Swimmer[],name:string,custom?:{geometry:T.BufferGeometry;anim:ReturnType<typeof creatureModel>['anim']},glow?:string)=>{
  const model=custom??speciesModel(id,shape as never,color),src=model.geometry,g=new T.InstancedBufferGeometry();
  const tt=(model as {turtle?:ReturnType<typeof seaTurtleModel>['turtle']}).turtle??null;
  for(const a of ['position','normal','color','aTw'])if(src.getAttribute(a))g.setAttribute(a,new T.BufferAttribute((src.getAttribute(a).array as Float32Array).slice(),src.getAttribute(a).itemSize));
  if(custom)src.dispose();
  if(comic&&!tt){let hsh=0;for(let i=0;i<name.length;i++)hsh=(hsh*31+name.charCodeAt(i))|0;CR.comicFish(g,Math.abs(hsh));}// two-tone body + a pattern per species (same triangles)
  const n=list.length,A=new Float32Array(n*4),B=new Float32Array(n*4),Cc=new Float32Array(n*4),D=new Float32Array(n*4);
  list.forEach((f,i)=>{A.set([f.cx,f.cy,f.cz,f.r],i*4);B.set([f.omega,f.phase,f.buddy?3:f.dir?2:f.eight?1:0,f.stretch],i*4);Cc.set([...(f.dir??[0,0,0]),f.scale],i*4);D.set([f.yaw,f.bob,f.wag,f.seed],i*4);});
  g.setAttribute('aPA',new T.InstancedBufferAttribute(A,4));g.setAttribute('aPB',new T.InstancedBufferAttribute(B,4));g.setAttribute('aPC',new T.InstancedBufferAttribute(Cc,4));g.setAttribute('aPD',new T.InstancedBufferAttribute(D,4));
  // Explore life (heat): each school's TRUE bounds (its loops' centres and radii, + bob, parting and the whale's lift), so a school
  // behind the camera is frustum-culled (no draw, no vertex work). The buddy / burst and a forming school are never culled.
  g.instanceCount=n;{let mx=0,my=0,mz=0;for(const f of list){mx+=f.cx;my+=f.cy;mz+=f.cz;}mx/=n;my/=n;mz/=n;let R=0;
   for(const f of list)R=Math.max(R,Math.hypot(f.cx-mx,f.cy-my,f.cz-mz)+f.r*Math.max(1,f.stretch)+f.bob+f.scale);g.boundingSphere=new T.Sphere(new T.Vector3(mx,my,mz),R+2.5);}
  const an=model.anim,mat=new T.MeshLambertMaterial({vertexColors:true,...(glow?{emissive:new T.Color(glow),transparent:true,opacity:.82,depthWrite:false}:{})});mat.name='dive-fish-'+name;
  const wag={uWagAxis:{value:new T.Vector3(...an.axis)},uWagDir:{value:new T.Vector3(...an.dir)},uWagK:{value:new T.Vector3(...an.k)},uWag:{value:new T.Vector3(an.start,Math.max(.01,an.span),an.amp)}};
  const form={value:new T.Vector4(0,0,0,0)},entry={n,form,mesh:null as T.Mesh|null};forms.push(entry);
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,wag,{uDiveTime:uTime,uBurst,uDiver,uForm:form,uBuddy,uBuddyF,uWhaleK,uCam},tt?tt.uniforms:{});
   // See-through when close (proximityFade.ts): a per-vertex fade from the shared uDiver / uCam, a screen-door dither (off when calm / lite).
   if(seeThrough)sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+PROXIMITY_DITHER_GLSL).replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\ndvDitherDiscard(vDvFade);');
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uCam;\n'+FISH_GLSL+(seeThrough?PROXIMITY_FADE_GLSL:'')+(tt?tt.head:''))
    .replace('#include <beginnormal_vertex>',FISH_BASIS+(tt?tt.pose:'vec3 stP=position,stN=normal;')+'vec3 objectNormal=normalize(-dvF*stN.x+dvU*stN.y-dvS*stN.z);')
    .replace('#include <begin_vertex>',/* glsl */`vec3 transformed=stP;
     float dvW=clamp((dot(transformed,uWagAxis)-uWag.x)/uWag.y,0.,1.);transformed+=uWagDir*uWag.z*dvW*dvW*sin(dvT*aPD.z+aPD.w*7.-dot(transformed,uWagK));
     transformed*=aPC.w*dvHide;transformed=dvP-dvF*transformed.x+dvU*transformed.y-dvS*transformed.z;`+(seeThrough?'vDvFade=dvProxFade(transformed,uDiver.xyz,uCam);':''));};
  mat.customProgramCacheKey=()=>'dive-fish-v4'+(seeThrough?'-fade':'')+(tt?'-turtle':'');
  const mesh=new T.Mesh(g,mat);mesh.name='dive-fish-'+name;mesh.frustumCulled=!list.some(f=>f.buddy||f.dir);entry.mesh=mesh;mesh.matrixAutoUpdate=false;if(glow)mesh.renderOrder=1;scene.add(mesh);fishMeshes.push(mesh);return mesh;};
 const uWhaleK={value:0},uRayK={value:1},uWhale={value:new T.Vector4(0,0,0,0)};
 const uBurst={value:new T.Vector4(0,0,0,-1e4)},uDiver={value:new T.Vector4(0,-50,0,0)},uBuddy={value:new T.Vector4(0,DIVE_SURFACE_Y-1.5,10,1)},uBuddyF={value:new T.Vector3(0,0,-1)};
 const forms:{n:number;form:{value:T.Vector4};mesh:T.Mesh|null}[]=[];
 const shoal=(n:number,c:{x:number;y:number;z:number},R:number,omega:number,eight:boolean,size:[number,number],spread:number,extra:Partial<Swimmer>={})=>
  Array.from({length:Math.max(1,Math.round(n*lite))},(_,i)=>({cx:c.x,cy:c.y+(r()-.5)*spread*1.2,cz:c.z,r:R+(r()-.5)*spread*2,omega,phase:(extra.phase??0)-i*.035*Math.sign(omega||1)+(r()-.5)*spread/Math.max(R,1),eight,stretch:extra.stretch??1,yaw:extra.yaw??0,bob:extra.bob??.3,wag:extra.wag??9,seed:r()*6.28,scale:size[0]+r()*(size[1]-size[0])} as Swimmer));
 // Heights (Oct 20 2026 shallow reef): every path stays between the sand and the surface. Over the crest that is only 1.5-3 m of
 // water, so the open-water schools swim high (y ≈ 2-2.6, under the surface, over the crest's sand) and the reef fish just over
 // their own coral head (fy). The wreck's fish weave round the stranded hull, ray paths glide low over the flat crest.
 const fy=(x:number,z:number,over:number)=>Math.min(DIVE_SURFACE_Y-.75,F(x,z)+over),top=DIVE_SURFACE_Y-1;
 const wx=wk?wk.x:0,wz=wk?wk.z:-10,h0=headAt(0),h1=headAt(1),h2=headAt(2),wy=fy(wx,wz,1.2);
 const SCHOOLS:Record<string,()=>void>={
  anchovy:()=>school(undefined,undefined,undefined,shoal(phone?26:32,{x:0,y:top-.1,z:-4},8.5,.2,true,[.32,.42],.5,{stretch:.8,yaw:.4,wag:13,bob:.15}),'anchovy',reefFishModel('anchovy')),
  'blue-tang':()=>school(undefined,undefined,undefined,shoal(12,{x:h0.x,y:fy(h0.x,h0.z,1.3),z:h0.z},3.6,.33,false,[.36,.46],.4,{bob:.15}),'blue-tang',reefFishModel('blue-tang')),
  'yellow-tang':()=>school(undefined,undefined,undefined,shoal(10,{x:h1.x,y:fy(h1.x,h1.z,1.2),z:h1.z},3.2,-.37,false,[.32,.42],.4,{bob:.15,phase:2}),'yellow-tang',reefFishModel('yellow-tang')),
  snapper:()=>school(undefined,undefined,undefined,shoal(8,{x:wx,y:wy,z:wz},wk?wreckHalf+1.5:7,.15,true,[.55,.7],.4,{stretch:wk?.35:.7,yaw:wk?-wk.yaw:-.3,bob:.2,phase:1}),'snapper',reefFishModel('snapper')),
  anthias:()=>school(undefined,undefined,undefined,shoal(phone?12:16,{x:h2.x,y:fy(h2.x,h2.z,1.1),z:h2.z},2.6,.45,true,[.24,.3],.4,{bob:.15,phase:3,wag:15}),'anthias',reefFishModel('anthias')),
  bigeye:()=>school(undefined,undefined,undefined,shoal(7,{x:wx,y:wy-.3,z:wz},2.6,.42,false,[.34,.42],.3),'bigeye',reefFishModel('bigeye')),
  trevally:()=>school(undefined,undefined,undefined,shoal(6,{x:0,y:top,z:-2},14,-.1,false,[.6,.75],.4,{stretch:.85,bob:.2,phase:4}),'trevally',reefFishModel('trevally')),
  grouper:()=>school('grouper',undefined,undefined,[{cx:wx+1,cy:wy-.4,cz:wz+1,r:3.8,omega:-.11,phase:0,eight:false,stretch:.6,yaw:.3,bob:.1,wag:4,seed:2,scale:1.3}],'grouper'),
  parrotfish:()=>school(undefined,'round','#22c4a2',[{cx:h1.x,cy:F(h1.x,h1.z)+1.6,cz:h1.z,r:2.4,omega:.16,phase:1,eight:true,stretch:.9,yaw:0,bob:.2,wag:6,seed:3,scale:.95}],'parrotfish'),
  octopus:()=>school('octopus',undefined,undefined,[{cx:relic.x+.5,cy:F(relic.x,relic.z)+.55,cz:relic.z-.3,r:.35,omega:.25,phase:0,eight:true,stretch:1,yaw:0,bob:.1,wag:3,seed:4,scale:.85}],'octopus'),
  ray:()=>school('cownose-ray',undefined,undefined,[0,1,2].map(i=>({cx:lay.raySpots[i]?.x??0,cy:top-.5+i*.2,cz:lay.raySpots[i]?.z??-9,r:lay.raySpots[i]?.r??6+i*2.5,omega:.08+i*.015,phase:i*2.1,eight:i===1,stretch:.7,yaw:.9*i,bob:.4,wag:2.2,seed:1+i,scale:2-i*.3})),'ray'),
  'eagle-ray':()=>school(undefined,'ray','#3a4a5e',[{cx:0,cy:top,cz:0,r:13,omega:-.06,phase:.5,eight:true,stretch:.6,yaw:.4,bob:.15,wag:2,seed:7,scale:2.6}],'eagle-ray'),
  'ray-small':()=>school(undefined,'ray','#c9b48a',shoal(4,{x:0,y:fy(0,-9,.5),z:-9},4,.12,false,[.8,1.1],.2,{bob:.05,wag:2.5}),'ray-small'),
  eel:()=>school(undefined,'eel','#6b7a3a',[{cx:wx-1,cy:F(wx-1,wz)+.6,cz:wz,r:1.6,omega:.2,phase:0,eight:true,stretch:.8,yaw:wk?-wk.yaw:0,bob:.2,wag:7,seed:5,scale:1.4}],'eel'),
  seahorse:()=>school(undefined,'seahorse','#f2a03a',shoal(5,{x:0,y:fy(0,6,.9),z:6},5,.05,false,[.3,.36],.5,{bob:.15,wag:3}),'seahorse'),
  jelly:()=>school(undefined,undefined,undefined,shoal(phone?10:14,{x:0,y:top-.2,z:-6},7,.04,true,[.8,1.2],.5,{bob:.25,wag:2,stretch:.8}),'jelly',creatureModel('jelly'),'#4a3a7a'),
  turtle:()=>school(undefined,undefined,undefined,[0,1,2,3].map(i=>({cx:lay.bowl?.x??fl.cx,cy:fy(lay.bowl?.x??fl.cx,lay.bowl?.z??fl.cz,.8)+i*.3,cz:lay.bowl?.z??fl.cz,r:3.5+i*1.3,omega:(i%2?-1:1)*(.1-i*.012),phase:i*1.6,eight:false,stretch:.85,yaw:0,bob:.35,wag:1.4,seed:i,scale:1.5+r()*.12})),'turtle',seaTurtleModel({lite:!!opt.lite,still:!!(opt.calm||opt.reduced)})),
 };
 for(const k of th.fish)SCHOOLS[k]?.();
 // The burst: damselfish hidden in the coral until it is touched.
 const coralAt=findPt('coral')??{x:7,y:1,z:6};
 const burst=school(undefined,'round','#1f8bff',([{buddy:true,cx:0,cy:0,cz:0,r:0,omega:0,phase:0,eight:false,stretch:1,yaw:0,bob:0,wag:18,seed:1,scale:.42}] as Swimmer[]).concat(Array.from({length:14},(_,i)=>{const a=i/14*Math.PI*2+r()*.3,up=.2+r()*.6;
  return {cx:coralAt.x,cy:coralAt.y+.4+(r()-.5)*.6,cz:coralAt.z,r:1.3+r()*.6,omega:.55+r()*.2,phase:a,eight:false,stretch:1,yaw:0,bob:.2,wag:16,seed:r()*6.28,scale:.22+r()*.08,dir:[Math.cos(a),up,Math.sin(a)] as [number,number,number]} as Swimmer;})),'burst');
 // The buddy is instance 0; the 14 burst fish are drawn only once the coral is touched (instanceCount 1 until then).
 const burstGeo=burst.geometry as T.InstancedBufferGeometry,burstN=burstGeo.instanceCount;burstGeo.instanceCount=1;
 // The formation school (a restored reef): the biggest school there is.
 const formSchool=forms.slice(0,-1).reduce((a,b)=>b.n>a.n?b:a,forms[0]);

 // ---- God rays (Explore life, Oct 22 2026): a few WIDE, soft shafts from the surface window, all slanting along the one sun direction
 // (diveCurrent.ts DIVE_SUN, the side the surface preview's light lines come from). ONE additive draw, no light: each shaft is three
 // quads across (clear at both edges, a soft bright middle, fading to nothing by its foot), drifting with the swell and pulsing with it
 // in the vertex shader (the shared current). Phone 7 shafts / 42 triangles, desktop 10 / 60 (was 11 / 44 and 16 / 64 thin streaks).
 {const pos:number[]=[],cl:number[]=[],n=phone?7:10,rr=rng(spot.blob*13+29),K=[-1,-1/3,1/3,1];
  for(let i=0;i<n;i++){const x0=-16+i/(n-1)*32+(rr()-.5)*3,z0=-18+rr()*30,w=.7+rr()*.6,len=3.2+rr()*2,a=Math.min(.24,(.07+rr()*.05)*ROOM_RAY_K);
   // Underwater pass: two of the shafts fall on the wreck (the landmark); the same triangles, the same area
   const onWk=wk&&i<2,x=onWk?wk.x+(i?2.4:-2.6)-DIVE_SUN.x*len*.7:x0,z=onWk?wk.z+(i?-1.2:1.4)-DIVE_SUN.z*len*.7:z0;
   const at=(k:number,bot:boolean)=>bot?[x+w*1.5*k+DIVE_SUN.x*len,DIVE_SURFACE_Y-len,z+DIVE_SUN.z*len+k*.2]:[x+w*k,DIVE_SURFACE_Y,z];
   for(let q=0;q<3;q++){const k0=K[q],k1=K[q+1],a0=q===0?0:a,a1=q===2?0:a;
    pos.push(...at(k0,false),...at(k1,false),...at(k1,true),...at(k0,false),...at(k1,true),...at(k0,true));for(const k of [a0,a1,0,a0,0,0])if(sea)cl.push(...sea.ray,k*sea.rayK);else cl.push(.8,.97,1,k);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cl,4));
  const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false});m.name='dive-rays';if(sea)m.toneMapped=false;
  if(!opt.reduced){m.onBeforeCompile=sh=>{sh.uniforms.uDiveTime=uTime;sh.uniforms.uRayK=uRayK;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uDiveTime,uRayK;'+DIVE_CURRENT_GLSL)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    float dvDn=(${DIVE_SURFACE_Y.toFixed(2)}-position.y)/5.;transformed.xz+=DV_CUR*dvSwell(position.xz*.5)*.45*dvDn;`)
   .replace('#include <color_vertex>','#include <color_vertex>\nvColor.a*=(.6+.4*(.5+.5*dvSwell(position.xz*.7+vec2(3.1,0.))))*uRayK;');};m.customProgramCacheKey=()=>'dive-rays-v4';}
 const rays=new T.Mesh(g,m);rays.name='dive-rays';rays.renderOrder=2;rays.matrixAutoUpdate=false;scene.add(rays);}
 // ---- The surface overhead (Explore v2): the bright window right above the camera (ROOM_WINDOW, clear aqua) with moving shimmer lines,
 // fading with distance into the fog colour (the same Color as the background), so there is no flat pale band at the top of a phone.
 const uCam={value:new T.Vector3()};
 {const N=phone?12:18,R=DIVE_ROOM_R+12,g=new T.PlaneGeometry(R*2,R*2,N,N);g.rotateX(Math.PI/2);g.translate(0,DIVE_SURFACE_Y,0);
  const m=new T.ShaderMaterial({uniforms:{uDiveTime:uTime,uCam,uFog:{value:fog.color},uWin:{value:new T.Color(ROOM_WINDOW)},uShim:{value:new T.Color(ROOM_SHIMMER)},uFar:{value:th.fog[1]},uMove:{value:opt.reduced?0:1},uWhale},
   vertexShader:/* glsl */`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:/* glsl */`uniform float uDiveTime,uFar,uMove;uniform vec3 uCam,uFog,uWin,uShim;uniform vec4 uWhale;varying vec3 vW;
    void main(){float d=length(vW.xz-uCam.xz),t=uDiveTime*uMove;vec2 p=vW.xz*.55;
     float a=sin(p.x+sin(p.y*1.4+t*.8)*1.2+t*.6),b=sin(p.y*1.2+sin(p.x*1.1-t*.7)*1.3-t*.4),net=pow(1.-abs(a*b),9.);
     float near=1.-smoothstep(1.5,uFar*.75,d);vec3 c=mix(uFog,uWin,near*.85)+uShim*net*.32*near;
     // Explore life: Snell's window: the sky squeezed into a bright disc overhead (radius = depth x tan 48.6 deg) with a bright rim
     float dvDep=max(.3,${DIVE_SURFACE_Y.toFixed(2)}-uCam.y),dvRw=dvDep*1.134,dvE=(d-dvRw)/(.45+.2*dvDep);c=mix(c,uWin*1.1+uShim*net*.2,(1.-smoothstep(dvRw*.8,dvRw*1.02,d))*.35)+uShim*.22*exp(-dvE*dvE);
     if(uWhale.w>0.){// Explore delight: the whale's soft shadow gliding over the surface (x, z, heading, strength): a long body, two
      // pectoral fins and the tail flukes, all soft-edged ellipses (no texture)
      vec2 q=vW.xz-uWhale.xy;float cs=cos(uWhale.z),sn=sin(uWhale.z),al=q.x*sn+q.y*cs,ac=q.x*cs-q.y*sn;
      al/=1.35;ac/=1.35;float b=length(vec2(ac/(1.9-.06*al),al/6.2)),fl=length(vec2((abs(ac)-1.3)/2.4,(al+6.9)/.75)),fn=length(vec2((abs(ac)-2.1)/1.7,(al-1.6+abs(ac)*.35)/.5));
      c*=1.-.7*uWhale.w*(1.-smoothstep(.7,1.2,min(b,min(fl,fn))));}
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
    }`});m.name='dive-surface';if(sea){const at=m.fragmentShader.indexOf('if(uWhale.w>0.)'),to=m.fragmentShader.indexOf('gl_FragColor=');m.fragmentShader=sea.ceiling(m.uniforms,m.fragmentShader.slice(at,to));}
  const surf=new T.Mesh(g,m);surf.name='dive-surface';surf.matrixAutoUpdate=false;scene.add(surf);}
 // ---- Bubbles: the vent's stream and the diver's breath, drifting plankton motes round the camera and a
 // sand puff. ONE Points draw; everything moves in the vertex shader (Explore v2 added the motes and the puff to the same draw).
 const uPlayer={value:new T.Vector3(0,DIVE_SURFACE_Y-1,0)},uBubbleScale={value:300},uPuff={value:new T.Vector4(0,-50,0,-1e4)};
 // Explore delight: today's sparkle spot (glitter on the sand, kind 4; uSpark w = shown) and the high five's sparkle ring (kind 5, uRing w =
 // its start time), in this same draw. With `calm` the glitter holds still.
 const sp0=opt.sparkle??null,uSpark={value:new T.Vector4(sp0?.x??0,(sp0?.y??-50)+.05,sp0?.z??0,sp0?1:0)},uRing={value:new T.Vector4(0,-50,0,-1e4)};
 {const NV=phone?28:40,NP=phone?14:20,NM=Math.round((phone?70:120)*lite),NF=12,NS=sp0?(phone?14:20):0,NR=12,n=NV+NP+NM+NF+NS+NR,A=new Float32Array(n*4),K=new Float32Array(n),pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){const kind=i<NV?0:i<NV+NP?1:i<NV+NP+NM?2:i<NV+NP+NM+NF?3:i<NV+NP+NM+NF+NS?4:5;
   if(kind<2)A.set([(r()-.5)*(kind?.25:.4),(r()-.5)*(kind?.25:.4),kind?.9+r()*.6:.7+r()*.6,r()*10],i*4);
   else if(kind===2)A.set([r()*16,r()*8,r()*16,r()*10],i*4);else if(kind===3)A.set([(r()-.5)*2,r()*.8+.2,(r()-.5)*2,r()],i*4);
   else if(kind===4){const a=r()*Math.PI*2,d=Math.sqrt(r());A.set([Math.cos(a)*d,r(),Math.sin(a)*d,r()*10],i*4);}
   else{const a=(i%NR)/NR*Math.PI*2;A.set([Math.cos(a),(r()-.5)*.6,Math.sin(a),r()],i*4);}K[i]=kind;}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aB',new T.BufferAttribute(A,4));g.setAttribute('aKind',new T.BufferAttribute(K,1));
  const ventY=F(vent.x,vent.z)+.85;
  // Underwater pass: at a wreck zone, two in five of the vent's bubbles rise from an air pocket in the hull instead (the same points)
  const wkAir=wk?{x:wk.x+Math.sin(wk.yaw)*2.2,z:wk.z+Math.cos(wk.yaw)*2.2}:null;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uDiveTime:uTime,uPlayer,uScale:uBubbleScale,uFogFar:{value:th.fog[1]},uCam,uPuff,uDrift:{value:opt.reduced?0:1},uSpark,uRing,uTwinkle:{value:opt.calm||opt.reduced?0:1}},
   vertexShader:/* glsl */`attribute vec4 aB;attribute float aKind;uniform float uDiveTime,uScale,uFogFar,uDrift,uTwinkle;uniform vec3 uPlayer,uCam;uniform vec4 uPuff,uSpark,uRing;varying float vA,vK;${DIVE_CURRENT_GLSL}
    void main(){vec3 p;float life,sz,vS=0.;vK=aKind;
     if(aKind<.5){float h=${(DIVE_SURFACE_Y-ventY).toFixed(2)};float y=mod(uDiveTime*aB.z+aB.w,h);life=y/h;p=vec3((${vent.x.toFixed(2)})+aB.x+sin(y*2.+aB.w)*.12,(${ventY.toFixed(2)})+y,(${vent.z.toFixed(2)})+aB.y);sz=.07;${wkAir?`if(fract(aB.w*.37)<.42)p.xz+=vec2(${(wkAir.x-vent.x).toFixed(2)},${(wkAir.z-vent.z).toFixed(2)});`:''}}
     else if(aKind<1.5){// Explore life: the diver breathes out every 3.4 s: a little cluster of bubbles from the face, wobbling up
      float a=mod(uDiveTime-fract(aB.w)*.45,3.4);life=a/2.6;p=uPlayer+vec3(aB.x*.5+sin(a*6.+aB.w)*.06*a,.05+a*aB.z*(.8+.3*a),aB.y*.5);sz=.045+.02*fract(aB.w*3.1);if(a>2.6)life=1.;}
     else if(aKind<2.5){// plankton: a 16 x 8 x 16 m box of motes wrapped round the camera, drifting with a slow current
      vec2 dvC=DV_CUR*(uDiveTime*${DIVE_CURRENT.drift.toFixed(3)}+dvSwell(aB.xz)*.3);vec3 q=aB.xyz+vec3(dvC.x,sin(uDiveTime*.3+aB.w)*.25,dvC.y)*uDrift;q=mod(q-uCam+vec3(8.,4.,8.),vec3(16.,8.,16.))-vec3(8.,4.,8.);
      p=uCam+q;p.y=min(p.y,${(DIVE_SURFACE_Y-.15).toFixed(2)});life=.5;sz=.028;}
     else if(aKind<3.5){float a=uDiveTime-uPuff.w;life=clamp(a/1.3,0.,1.);p=uPuff.xyz+vec3(aB.x,0.,aB.z)*(1.-exp(-2.5*a))*.9+vec3(0.,aB.y*life*.6,0.);sz=.16*(1.+life);}
     else if(aKind<4.5){// the sparkle spot: glints over a 0.9 m patch of sand, twinkling (still with calm), seen within ~12 m of the diver
      p=uSpark.xyz+vec3(aB.x*.9,.08+aB.y*.6+sin(uDiveTime*1.3+aB.w)*.08*uTwinkle,aB.z*.9);life=.5;sz=.15;
      float tw=uTwinkle>.5?pow(.5+.5*sin(uDiveTime*3.1+aB.w*6.3),3.):.55;vS=uSpark.w*(.45+.55*tw)*(1.-smoothstep(${(SPARKLE_SEE-2).toFixed(1)},${SPARKLE_SEE.toFixed(1)},length(p-uPlayer)));}
     else{float a=uDiveTime-uRing.w;life=clamp(a/.9,0.,1.);p=uRing.xyz+aB.xyz*(.12+.6*(1.-exp(-4.*a)));sz=.09;vS=(1.-life)*step(0.,a);}// the high five's sparkle ring
     vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uScale*sz*(.7+.6*fract(aB.w))/max(.5,-mv.z);
     vA=aKind>3.5?vS:aKind>2.5?(1.-life)*step(0.,uDiveTime-uPuff.w)*.55:aKind>1.5?.32*(1.-smoothstep(uFogFar*.25,uFogFar*.45,-mv.z)):(1.-smoothstep(.75,1.,life))*smoothstep(0.,.06,life)*(1.-smoothstep(uFogFar*.5,uFogFar,-mv.z));
     if(aKind>.5&&aKind<1.5)vA*=.85;
     // Explore life (heat): a point with nothing to show (the puff and ring between uses, glitter out of sight, plankton in the fog)
     // is moved out of the clip box: no quad, no fragments (its discard would also cost the early depth test on a phone GPU).
     if(vA<.004){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;}}`,
   fragmentShader:/* glsl */`varying float vA,vK;void main(){vec2 d=gl_PointCoord-.5;float r=length(d);if(r>.5)discard;
    if(vK>3.5){float s=1.-smoothstep(0.,.5,r),x=max(0.,1.-abs(d.x)*7.)*max(0.,1.-abs(d.y)*1.6)+max(0.,1.-abs(d.y)*7.)*max(0.,1.-abs(d.x)*1.6);gl_FragColor=vec4(1.,.93,.64,min(1.,s*s*.9+x*.8)*vA);return;}
    if(vK>1.5){float s=1.-smoothstep(0.,.5,r);gl_FragColor=vec4(vK>2.5?vec3(.86,.82,.68):vec3(.9,1.,.95),s*vA);return;}
    float ring=smoothstep(.32,.45,r)*(1.-smoothstep(.45,.5,r));
    float hi=smoothstep(.16,0.,length(d-vec2(-.15,-.15)));gl_FragColor=vec4(.88,.97,1.,(ring*.85+hi*.9+.12)*vA);}`});
  if(sea){m.uniforms.uFizz={value:sea.fizz};m.fragmentShader=('uniform vec3 uFizz;'+m.fragmentShader).replace('vec4(.88,.97,1.,(ring','vec4(uFizz,(ring').replace('vec3(.9,1.,.95)','uFizz');}
  m.name='dive-bubbles';const pts=new T.Points(g,m);pts.name='dive-bubbles';pts.frustumCulled=false;pts.renderOrder=3;scene.add(pts);}
 // ---- The clam's lid and pearl (tiny meshes; they move only while they animate).
 const lidGeo=new T.SphereGeometry(.7,phone?10:14,6,0,Math.PI*2,0,Math.PI/2);{const p=lidGeo.getAttribute('position'),v=new T.Vector3();
  for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k);const a=Math.atan2(v.z,v.x);v.x*=1+.08*Math.cos(a*7);v.z*=.75;v.y*=.5;p.setXYZ(k,v.x,v.y,v.z+.52);}lidGeo.computeVertexNormals();}
 const lidMat=new T.MeshLambertMaterial({color:'#8e7dcc',side:T.DoubleSide});lidMat.name='dive-clam-lid';
 // The hinge sits on the shell's back edge (z −0.52 in the shell's frame, turned with it); the lid lifts its front edge.
 const lid=new T.Mesh(lidGeo,lidMat);lid.name='dive-clam-lid';const lidHinge=new T.Group();lidHinge.rotation.order='YXZ';lidHinge.rotation.y=.4;
 lidHinge.position.set(clamAt.x-Math.sin(.4)*.52,F(clamAt.x,clamAt.z)+.3,clamAt.z-Math.cos(.4)*.52);lidHinge.add(lid);scene.add(lidHinge);
 const pearlMat=new T.MeshLambertMaterial({color:'#fbf6ff',emissive:'#6e6a80'});pearlMat.name='dive-pearl';
 const pearl=new T.Mesh(new T.SphereGeometry(.13,12,8),pearlMat);pearl.name='dive-pearl';pearl.position.set(clamAt.x,F(clamAt.x,clamAt.z)+.36,clamAt.z);pearl.visible=false;scene.add(pearl);
 // The zone's explore ball (diveBall.ts, Oct 21 2026): one small mesh in the open chest (Oct 25 2026), spun up into the bag when taken.
 const hiddenBall=addDiveBall(scene,spot,{found:opt.found,lite:!!opt.lite,reduced:opt.reduced});
 let lidT=-1,lidOpen=0;

 // ---- Explore v2: the journey's pickups (diveJourney.ts): litter (a can) and reef treasures (a starfish), ONE instanced draw. Both
 // shapes are in one geometry (aPart); each instance shows its own (aKind) and its colour; treasures twinkle (a time uniform). A
 // collected one rises and shrinks for 0.7 s (one instance matrix per frame while it does), then it is gone.
 const picks=opt.pickups??[],got=picks.map((_,i)=>Boolean(opt.got?.[i]));let pickMesh:T.InstancedMesh|null=null;const pickAnim:{i:number;t:number}[]=[];
 // Explore delight: the zone's friend is one more instance of this draw (its own part 2, aLimb for the wave / high five, uFriend:
 // x wave, y high five, z puff / pulse, w the gesture clock), moved on the CPU by setFriend (one instance matrix per frame).
 const friend=opt.friend??null,friendI=picks.length,uFriend={value:new T.Vector4(0,0,0,0)};
 if(picks.length||friend){const parts:{g:T.BufferGeometry;part:number;c:C;limb?:number}[]=[];
  if(friend)for(const q of friendParts(friend.kind))parts.push({g:q.g,part:2,c:q.c,limb:q.limb});
  {const pts:T.Vector2[]=[];for(let k=0;k<10;k++){const a=k/10*Math.PI*2,rr=k%2?.11:.3;pts.push(new T.Vector2(Math.cos(a)*rr,Math.sin(a)*rr));}
   const star=new T.ExtrudeGeometry(new T.Shape(pts),{depth:.06,bevelEnabled:false});star.rotateX(-Math.PI/2);parts.push({g:star,part:0,c:[1,1,1]});}
  {const can=new T.CylinderGeometry(.1,.1,.3,8);can.rotateZ(Math.PI/2);can.translate(0,.08,0);parts.push({g:can,part:1,c:[1,1,1]});
   const lid=new T.CylinderGeometry(.06,.07,.08,6);lid.rotateZ(Math.PI/2);lid.translate(.18,.08,0);parts.push({g:lid,part:1,c:[.55,.55,.58]});}
  const flat=parts.map(({g,part,c,limb})=>{const q=g.index?g.toNonIndexed():g;if(q!==g)g.dispose();const paint=!!q.userData.paint;if(!paint)q.computeVertexNormals();const n=q.getAttribute('position').count,qp=q.getAttribute('position');
   q.setAttribute('aPart',new T.BufferAttribute(new Float32Array(n).fill(part),1));q.setAttribute('aLimb',new T.BufferAttribute(new Float32Array(n).map((_,i)=>limb===-1?Math.min(1,Math.abs(qp.getX(i))/.65):limb??0),1));if(!paint)q.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).map((_,i)=>c[i%3]),3));return q;});
  // comic look (Nov 29 2026): the zone friend painted by the one fish painter as one body (comicReef.ts comicCritter: pale belly, clean
  // colour, eyes kept, round shading); the star and the can shade round. Same triangles, same draw; Shelly (already painted) is left.
  if(comic){const fr=flat.filter((_,i)=>parts[i].part===2);if(fr.length&&!fr.some(q=>q.userData.paint))CR.comicCritter(fr,friend?friend.kind.length*8+friend.kind.charCodeAt(0):0);flat.forEach((q,i)=>{if(parts[i].part!==2)CR.smoothInPlace(q);});}
  let n=0;for(const q of flat)n+=q.getAttribute('position').count;const g=new T.BufferGeometry();
  for(const [name,size] of [['position',3],['normal',3],['color',3],['aPart',1],['aLimb',1]] as const){const arr=new Float32Array(n*size);let o=0;for(const q of flat){arr.set(q.getAttribute(name).array as Float32Array,o);o+=q.getAttribute(name).count*size;}g.setAttribute(name,new T.BufferAttribute(arr,size));}
  flat.forEach(q=>q.dispose());g.setAttribute('aKind',new T.InstancedBufferAttribute(new Float32Array([...picks.map(p=>p.kind==='litter'?1:0),...(friend?[2]:[])]),1));
  const m=new T.MeshLambertMaterial({vertexColors:true});m.name='dive-pickups';
  m.onBeforeCompile=sh=>{sh.uniforms.uDiveTime=uTime;sh.uniforms.uFriend=uFriend;sh.uniforms.uDiver=uDiver;sh.uniforms.uCam=uCam;
   // the friend (part 2) is see-through when close (proximityFade.ts); the pickups stay solid-looking (you swim through them to collect)
   if(seeThrough)sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+PROXIMITY_DITHER_GLSL).replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\ndvDitherDiscard(vDvFade);');
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aPart,aKind,aLimb;varying float vTw;uniform float uDiveTime;uniform vec4 uFriend,uDiver;uniform vec3 uCam;'+(seeThrough?PROXIMITY_FADE_GLSL:''))
   .replace('#include <begin_vertex>','#include <begin_vertex>\nif(abs(aPart-aKind)>.5)transformed*=0.;vTw=step(aKind,.5)*(.5+.5*sin(uDiveTime*3.+instanceMatrix[3].x*1.7));\nif(aKind>1.5){transformed.y+=aLimb*(uFriend.x*.13*(1.+sin(uFriend.w*14.))+uFriend.y*.3);transformed*=1.+uFriend.z*.35;}'+(seeThrough?'\nvDvFade=aKind>1.5?dvProxFade((instanceMatrix*vec4(transformed,1.)).xyz,uDiver.xyz,uCam):1.;':''));
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTw;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor*vTw*.45;');};
  m.customProgramCacheKey=()=>'dive-pickups-v3'+(seeThrough?'-fade':'');
  pickMesh=new T.InstancedMesh(g,m,picks.length+(friend?1:0));pickMesh.name='dive-pickups';pickMesh.frustumCulled=false;
  const mm=new T.Matrix4(),cc=new T.Color();picks.forEach((p,i)=>{mm.compose(new T.Vector3(p.x,p.y-.18,p.z),new T.Quaternion().setFromEuler(new T.Euler(0,i*1.9,p.kind==='litter'?.25:0)),new T.Vector3().setScalar(got[i]?0:p.kind==='litter'?1:1.2));pickMesh!.setMatrixAt(i,mm);pickMesh!.setColorAt(i,cc.set(p.color));});
  if(friend){mm.makeTranslation(friend.x,friend.y,friend.z);pickMesh.setMatrixAt(friendI,mm);pickMesh.setColorAt(friendI,cc.set('#ffffff'));}
  scene.add(pickMesh);}
 const pm=new T.Matrix4(),pq=new T.Quaternion(),pv=new T.Vector3(),ps=new T.Vector3(),pe=new T.Euler(0,0,0,'YXZ');
 // ---- Explore v2: the underwater football (a zone with the old pitch, Paul's Grotto): a ball on the centre spot to nudge with your body
 // into the sunken goal. ONE small mesh; its few lines of physics run in diveRuntime.ts only in that zone.
 let ball:T.Mesh|null=null;const goal=lay.pitch?{x:lay.pitch.goal.x,z:lay.pitch.goal.z,y:F(lay.pitch.goal.x,lay.pitch.goal.z),yaw:lay.pitch.goal.yaw,w:lay.pitch.goal.w,h:lay.pitch.goal.h,cx:lay.pitch.cx,cz:lay.pitch.cz}:null;
 if(goal){const B=new Merge();B.add(new T.IcosahedronGeometry(.3,2),new T.Matrix4(),(v,n,l)=>paintBall(v,n,l.clone().multiplyScalar(.22/.3)));
  const bm=new T.MeshLambertMaterial({vertexColors:true});bm.name='dive-ball';ball=new T.Mesh(B.geometry(),bm);ball.name='dive-ball';ball.position.set(goal.cx,F(goal.cx,goal.cz)+.3,goal.cz);scene.add(ball);}

 // ---- The follow camera: behind and a little above the diver, eased; kept under the surface and over the sand.
 const camPos=new T.Vector3(0,DIVE_SURFACE_Y-1,8),camLook=new T.Vector3(),tmp=new T.Vector3();let camInit=false;
 function follow(dt:number,d:{x:number;y:number;z:number;yaw:number}){
  const fx=Math.sin(d.yaw),fz=Math.cos(d.yaw);tmp.set(d.x-fx*6,d.y+1,d.z-fz*6);
  {const cr=Math.hypot(tmp.x,tmp.z),lim=DIVE_ROOM_R+1.5;if(cr>lim){tmp.x*=lim/cr;tmp.z*=lim/cr;}}// never back into the rock ring
  tmp.y=Math.min(DIVE_SURFACE_Y-.55,Math.max(F(tmp.x,tmp.z)+.6,F((tmp.x+d.x)/2,(tmp.z+d.z)/2)+.5,tmp.y));// over the sand under it and halfway to the diver (never in a rising reef)
  const k=camInit?1-Math.exp(-dt*3.2):1;camPos.lerp(tmp,k);camLook.lerp(tmp.set(d.x+fx*3.6,d.y-.2,d.z+fz*3.6),camInit?1-Math.exp(-dt*5):1);camInit=true;
  // Explore (Oct 22 2026): never through a plank or a rock: the camera pulls in along the line from the diver to the first solid.
  {const hx=d.x,hy=d.y+.2,hz=d.z,f=diveClearFrac(world,hx,hy,hz,camPos.x,camPos.y,camPos.z,.25);if(f<1){camPos.set(hx+(camPos.x-hx)*f,hy+(camPos.y-hy)*f,hz+(camPos.z-hz)*f);}}
  camera.position.copy(camPos);camera.lookAt(camLook);
 }
 const triangles=()=>{let t=0;scene.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh||!o.name.startsWith('dive-'))return;const g=m.geometry as T.BufferGeometry&{instanceCount?:number};const n=(g.index?g.index.count:g.getAttribute('position').count)/3;t+=n*(g.instanceCount&&Number.isFinite(g.instanceCount)?g.instanceCount:1);});return Math.round(t);};
 let disposed=false;if(sea)sea.wet(scene,reefMat);
 const world=diveSolidWorld(solids);
 return {scene,camera,uTime,
  /** Explore (Oct 22 2026): the room's solid things (diveSolids.ts), for the session's collision and the follow camera. */
  solids:world,
  /** Draws (VISIBLE meshes and points in the room: the hidden pearl is not drawn; not counting the diver's rig) and triangles, for the budget test and the docs. */
  stats(){let draws=0;scene.traverse(o=>{if(((o as T.Mesh).isMesh||(o as T.Points).isPoints)&&o.visible&&o.name.startsWith('dive-'))draws++;});return {draws,triangles:triangles(),fish:fishMeshes.reduce((n,m)=>n+((m.geometry as T.InstancedBufferGeometry).instanceCount||0),0)-(burst.geometry as T.InstancedBufferGeometry).instanceCount};},
  /** One frame: the time uniform (fish, sway, bubbles), the bubbles' origin, the camera, and the lid / ball while they animate. */
  frame(t:number,dt:number,diver:{x:number;y:number;z:number;yaw:number;effort?:number;vx?:number;vy?:number;vz?:number}){hiddenBall?.frame(t,dt);
   if(fovOn){const sp=Math.hypot(diver.vx??0,diver.vy??0,diver.vz??0),want=fovKick(Math.max(0,Math.min(1,(sp/3.2/* diveSession DIVE_SPEED */-.85)/.5)),true);
    if(want!==fovOff){fovOff=easeFov(fovOff,want,dt);camera.fov=FOV0+fovOff;camera.updateProjectionMatrix();}}
   uTime.value=t;uPlayer.value.set(diver.x+Math.sin(diver.yaw)*.55,diver.y-.05,diver.z+Math.cos(diver.yaw)*.55);follow(dt,diver);
   // Explore v2: the fish and plants feel the diver, the water's colour. (The Dart's trail and FOV kick went with the Dart, Oct 21/22 2026.)
   uDiver.value.set(diver.x,diver.y+.3,diver.z,.5);uCam.value.copy(camera.position);
   {const cr=Math.max(.5,DIVE_SURFACE_Y-F(camera.position.x,camera.position.z)),ct=Math.max(0,Math.min(1,(DIVE_SURFACE_Y-camera.position.y)/cr));
    if(!sea)fog.color.copy(deepC).lerp(shallowC,(ROOM_SHALLOW_MIX[0]+(ROOM_SHALLOW_MIX[1]-ROOM_SHALLOW_MIX[0])*ct)*ROOM_SHALLOW_K);}
   // Explore life: the scene's slow breath (the swell lifting the water column) on the camera (after the colour: it never flickers)
   if(!opt.reduced)camera.position.y+=DIVE_BREATH_M*Math.sin(t*Math.PI*2/DIVE_CURRENT.period);
   for(let k=pickAnim.length-1;k>=0;k--){const a=pickAnim[k],p=picks[a.i];a.t+=dt;const u=Math.min(1,a.t/.7);
    pv.set(p.x,p.y-.18+u*1.1,p.z);pq.setFromAxisAngle(ps.set(0,1,0),a.t*9);ps.setScalar(Math.max(.001,(1-u)*1.2));pm.compose(pv,pq,ps);pickMesh!.setMatrixAt(a.i,pm);pickMesh!.instanceMatrix.needsUpdate=true;
    if(u>=1)pickAnim.splice(k,1);}
   if(lidT>=0){lidT+=dt;lidOpen=Math.min(1,lidT/1.1);lidHinge.rotation.x=-.9*(lidOpen*lidOpen*(3-2*lidOpen));if(lidT>6){lidT=-2;}}
   else if(lidT<-1){lidT+=dt;lidOpen=Math.max(0,1-(lidT+2)/1.2);lidHinge.rotation.x=-.9*lidOpen;if(lidOpen<=0){lidT=-1;pearl.visible=false;}}
  },
  /** Explore v2: a pickup collected (index): it rises, spins and shrinks away; a sand puff where it lay. */
  collect(i:number,t:number){const p=picks[i];if(!p||got[i])return;got[i]=true;pickAnim.push({i,t:0});uPuff.value.set(p.x,p.y-.2,p.z,t);},
  /** A soft sand puff (the ball landing, a pickup). */
  puff(x:number,y:number,z:number,t:number){if(t-uPuff.value.w>.9)uPuff.value.set(x,y,z,t);},
  /** The reef's colour (diveJourney.ts reefColour) and, at a restored reef, the big school's football (0..1) in front of the diver. */
  setReef(v:number){uReef.value=v;},
  form(k:number,x:number,y:number,z:number){if(formSchool){formSchool.form.value.set(x,y,z,k);if(formSchool.mesh)formSchool.mesh.frustumCulled=k<=0;}},
  /** The buddy fish (Explore v2): where it is, which way it faces, shown or not. */
  setBuddy(x:number,y:number,z:number,fx:number,fy:number,fz:number,show:boolean){uBuddy.value.set(x,y,z,show?1:0);uBuddyF.value.set(fx,fy,fz).normalize();},
  /** Explore delight: the zone's friend (null when the zone has none): where it is, its heading (forward (sin, cos)), a nod / tip
   *  (pitch, roll), and its gesture: wave, high five, puff / pulse (0..1 each) and the gesture's clock. */
  hasFriend:!!friend,
  setFriend(x:number,y:number,z:number,yaw:number,pitch:number,roll:number,wave:number,five:number,puff:number,t:number){
   if(!friend||!pickMesh)return;pv.set(x,y,z);pq.setFromEuler(pe.set(pitch,yaw,roll,'YXZ'));ps.set(1,1,1);pm.compose(pv,pq,ps);pickMesh.setMatrixAt(friendI,pm);pickMesh.instanceMatrix.needsUpdate=true;uFriend.value.set(wave,five,puff,t);},
  /** Explore delight: the whale's shadow over the surface (x, z, heading, strength 0..1): the rays dim and the schools tilt up with it.
   *  Nothing with `calm` (heat tier 3+ / Battery saver / reduced motion). */
  setWhale(x:number,z:number,yaw:number,k:number){if(opt.calm)k=0;uWhale.value.set(x,z,yaw,k);uRayK.value=1-.55*k;uWhaleK.value=k;},
  /** Explore delight: the high five's sparkle ring at (x, y, z), starting at t; today's sparkle shown or gone (found). */
  ring(x:number,y:number,z:number,t:number){uRing.value.set(x,y,z,t);},
  setSparkle(on:boolean){uSpark.value.w=on&&sp0?1:0;},
  /** The underwater football (null outside the pitch zone) and its goal (room-local; the frame's yaw: the goal line along local x). */
  ball,goal,
  /** The size of a bubble (pixels at 1 m), from the drawing buffer's height. */
  setViewport(width:number,height:number,aspect:number){uBubbleScale.value=height;if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}void width;},
  /** The find's interaction: the coral's burst, the clam opening (visual only), the chest's ball spinning up into the bag. */
  use(find:DiveFind,t:number){
   if(find.kind==='burst'){uBurst.value.set(coralAt.x,coralAt.y+.3,coralAt.z,t);burstGeo.instanceCount=burstN;}
   else if(find.kind==='clam'){lidT=0;pearl.visible=true;}
   else if(find.kind==='ball')hiddenBall?.collect();
  },
  /** Where a find's prompt floats (room-local), written into `out`. */
  anchor(find:DiveFind,out:T.Vector3){diveFindPoint(find,fp,fl);return out.set(fp.x,fp.y+.9,fp.z);},
  get disposed(){return disposed;},
  /** Free everything the room made (the diver's rig must be taken out first: it belongs to the island). */
  dispose(){if(disposed)return;disposed=true;
   scene.traverse(o=>{const m=o as T.Mesh;if(m.isMesh||(o as T.Points).isPoints){m.geometry.dispose();const mats=Array.isArray(m.material)?m.material:[m.material];mats.forEach(x=>x.dispose());}});
   sea?.dispose();scene.clear();scene.background=null;scene.fog=null;},
 };
}
export type DiveRoom=ReturnType<typeof createDiveRoom>;

