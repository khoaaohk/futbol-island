/**
 * The under-water world: canvas in, a dive out. The page only talks to this file.
 *   const w = await createUnderWorld(canvas, {base:'/under/'}); w.start(); ... w.input.hold = true; ... w.dispose();
 * The first piece (the reef) is all it waits for; the others and the diver's rig come while you look and fade in out of the blue.
 */
import * as T from 'three';
import {reefTop} from '../surf/reefPaint';
import {createDeepSkin} from './deepLight';
import {seaPainter} from './paint';
import {SIGHT,setBeams,setMood,shadeOf,WATER_GLSL,waterUniforms,type Hour,type HourMix,type Offing} from './water';
import {createShafts,type Shaft} from './shafts';
import {depthIn,readPiece,type Piece} from './tile';
import {gridIndex,groundGeometry,groundMaterial} from './ground';
import {crustAt,moodAt} from './looks';
import {createField,fieldShapes,thingMaterial} from './field';
import {distant,Shape,whole} from './shapes';
import {createSurface} from './surface';
import {createCast,shoalShapes} from './cast';
import type {CastKind} from './castList';
import {createHalos,createMotes} from './motes';
import {bowShape,goalNet,goalShape,sternSteps,wreckFrames,wreckPush,wreckSight,type Solid} from './wrecks';
import {clamAt,clamLid,findBalls,findsShape,RELIC_AT} from './finds';
import {createBalls,createLost} from './balls';
import {drift,LANDMARKS,type Landmark} from './landmarks';
import {SEA_FINDS,SEA_NAMES} from './seaFinds';
import {createBelow,LEAD,leadAt} from './lead';
import {hasPiece} from './seaPieces';
import {keyOf,STREAM,wanted as wantedPieces} from './stream';
import {createSwim,edgeAt as rimAt,SWIM,type SwimEvent,type SwimInput} from './swim';
import {createBoundaryFeedback} from '../graphics/boundaryFeedback';
import {createSubmarine,SEAT,SUB,type SubEvent,type Submarine} from './drive';
import {armOf,createEye,nextView,type EyeView,grazed,overFloor} from './eye';
import {portraitK} from './isleViews';
import {createTravel,type TravelEvent} from './travel';
import type {ReefHost,ReefLife} from './reefLife';
import type {Current,CurrentEvent} from './current';
import {nextStop,STOPS,stopWords} from './currentStops';
import {actionsFor,createPing,createRush,passPower,PING,type Act,type ActId,type ActScene} from './actions';
import {createOwnBall,flyBall,type Flying,type OwnEvent} from './ballPlay';
import {type SeaMark} from './seaMap';
import {seaFile} from './seaChart';
import {coastSteps,landOf,type Land} from './coast';
import type {Sub} from './sub';
import type {Manta} from './manta';
import {MANTA} from './swim';
import {headroom,wayOut} from './seaPlaces';
import {DEEP,DEEP_NEAR,GLOW,GOAL_FIND,SEA_LIMIT as LIMIT,LOST,NAMES,ORIGIN,REEF_FINDS,START,STERN,GOAL,STRETCH_PIECES,VENTS,type FindId} from './stretch';
import {HUES,kindOf} from './kinds';
import {PIECE,PIECE_X0,PIECE_Z0,pieceOf} from './seaRegions';
import type {Diver} from './diver';

export type Tier=0|1|2;
/** Lost footballs you pick up with your hands; the other finds speak when you come near. */
export const PICKED:ReadonlySet<FindId>=new Set<FindId>(['scan','pace','team','hidden-ball']);
export type UnderEvent=/** You push against the end of the sea. */'edge'|CurrentEvent|SwimEvent|SubEvent|TravelEvent|'breath'|/** Something you did. */{did:ActId;/** kick: 0 soft .. 1 firm */power?:number}|{own:OwnEvent}|/** A ball went through the sunken goal. */'goal-ball'|/** A training ball is on board (how many now), or a swimmer found one too heavy to carry. */{deep:number}|'heavy'|/** An animal you called has come to you. */{met:CastKind}|{find:string;title:string;line:string;credit?:string;/** It was a football. */ball?:boolean}|/** You come out of the Current near a place: which way it is. */{near:string;way:string}|/** The Current carries you to a stop: its name, where it lies. */{stop:string;way:string}|{place:string;/** What this place is, in a few words. */line?:string}|/** Something of a reef's own (reefLife.ts). */{note:string;line:string;credit?:string};
export interface UnderOptions{/** The first piece, already on its way. */first?:Promise<Response>;base?:string;tier?:Tier;phone?:boolean;pixelRatio?:number;onEvent?:(e:UnderEvent)=>void;/** false: no diver (pictures of the sea alone). */diver?:boolean;reduced?:boolean;/** Footballs found on earlier dives (saves.ts). */had?:readonly string[];/** The island's time of day (default day). */hour?:Hour;isle?:OnIsle}
/** The sea opened from the island (isleRoom.ts): the island's own renderer, everything made a bite at a time inside the island's frames. */
export interface OnIsle{renderer:T.WebGLRenderer;/** Where the swimmer is (local metres). */start:{x:number;z:number;yaw:number};/** One bite of work inside the island's next picture; `name` = what it is, for the checks. */bite<R>(f:()=>R,name?:string,/** It draws into the picture: only just before a whole one is drawn. */inks?:boolean):Promise<R>;/** The same for work of many steps: as many a picture as fit. *//** Something that wants a beat for itself (false = nothing). */alone():boolean;/** While you are below: a waiting step of these that draws nothing (false = none), and one that draws. */more():boolean;inks():void;chew<R>(w:Generator<void,R>,name:string):Promise<R>;/** A drawing into two points of the real picture, under the island's own that follows. */small(draw:()=>void):void;/** The last word on the lens (the way in and out). */lens(c:T.PerspectiveCamera,dt:number):void;/** How sharp: what it would like, what it gets. */ratio(want:number):number;/** The cloud picture of the island's sky, on this renderer already: painting it once more was a stop of 42 ms. */clouds():T.Texture|null;/** You chose a camera view: it is the island's too. */view?(v:EyeView):void;/** What the dive spots keep for you (reefLife.ts). */reefs?(h:ReefHost):ReefLife}
/** The most a picture may hold, whatever is in view (a phone's heat: AGENTS.md). */
export const MAX_TRIANGLES=79000,MAX_DRAWS=42;/** What a picture is meant to cost: over it the plants take their simple models sooner (nobody sees them change, morph.ts). The limits above are for the moment of a turn. *//* 58,000 until Dec 25 2026: what the far floor no longer costs is saved, not given to the plants */export const TARGET=53000;
export async function createUnderWorld(canvas:HTMLCanvasElement,o:UnderOptions={}){
 const isle=o.isle,home0=isle?pieceOf(isle.start.x+ORIGIN.x,isle.start.z+ORIGIN.z):null,phone=o.phone??(typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches),base=o.base??'/under/',tell=o.onEvent??(()=>{}),/** Not while it is only tried out (practice). */events=((...a:Parameters<typeof tell>)=>{if(free_&&!mute){heard.push(a);return;}if(!mute)tell(...a);}) as typeof tell,/** What the page has to be told (a name, a sound, a find): in the beat after the picture, where there is one. */heard:Parameters<typeof tell>[]=[],hear=()=>{while(heard.length)tell(...heard.shift()!);};let mute=false,/** The screen has a beat without a picture between two of ours, and it was used for this one. */free_=false;const dealt={x:1e9,z:0};
 let tier:Tier=o.tier??0;const first=performance.now();
 /** While the sea is made: at once in the lab, in the island's pictures on the island (nothing larger than a bite outside of them: it would be a hitch nobody counts). */const part_=<R,>(f:()=>R,name:string):R|Promise<R>=>isle?isle.bite(f,name):f(),steps_=<R,>(w:Generator<void,R>,name:string):R|Promise<R>=>isle?isle.chew(w,name):whole(w),/** A shape and its corners. */shape_=(make:()=>Shape|Generator<void,Shape>,name:string)=>steps_((function*(){const s=make(),q=s instanceof Shape?s:yield* s;yield;return yield* q.steps();})(),name);
 /** The first piece is waited for before there is a queue: `own` = it reads itself. */const readOwn=async(i:number,j:number,b:ArrayBuffer)=>steps_(readPiece(i,j,b),'first piece');
 const load=(i:number,j:number,early?:Promise<Response>,own=false)=>(early??fetch(`${base}${i}_${j}.bin`)).then(r=>{if(!r.ok)throw new Error('sea piece '+i+'_'+j+': '+r.status);return r.arrayBuffer();}).then(b=>own?readOwn(i,j,b):chew(readPiece(i,j,b),'read'));
 const firstPiece=home0?load(home0.i,home0.j,undefined,true):load(...STRETCH_PIECES[0],o.first,true);firstPiece.catch(()=>{});
 const renderer=isle?.renderer??new T.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:false,powerPreference:'low-power'});renderer.toneMapping=T.NoToneMapping;/** On the island: the next part waits for its next picture. */const pause=()=>isle?isle.bite(()=>{},'pause'):null;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.12,700),U=waterUniforms(),painter=seaPainter(renderer,phone?384:512,true),paint=painter.paint;if(isle){await painter.ready();while(await isle.bite(()=>painter.next(),'paint'));}else while(painter.next());U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;const reefPaint=reefTop(renderer,phone?512:1024);if(isle)await reefPaint.ready();await(isle?isle.bite(()=>reefPaint.draw(),'reef top'):reefPaint.draw());U.uReefTop.value=reefPaint.texture;U.uLampAt.value.set(GLOW.x,-24.5,GLOW.z,.0075);
 const rays=tier===0?3:tier===1?2:1,surface=await part_(()=>createSurface(U,rays,!!isle),'surface'),corals=await steps_(fieldShapes(),'corals'),field=await part_(()=>createField(U,Math.min(2,rays),corals),'field'),[ground,unlit,yonder,plain]=await part_(()=>[groundMaterial(U,rays),/* where no lamp is lit; from 30 m on */groundMaterial(U,rays,'near'),groundMaterial(U,rays,'far'),thingMaterial(U,Math.min(2,rays),{one:true})] as const,'paints');scene.add(surface.group,field.group);
 const pieces=new Map<string,Piece>(),grounds:T.Mesh[]=[],floors:{m:T.Mesh;x:number;z:number;key:string;n:number;far?:boolean}[]=[],spare:{m:T.Mesh;n:number}[]=[],watchers:((p:Piece|null,key:string)=>void)[]=[],HOME=new Set(STRETCH_PIECES.map(([i,j])=>keyOf(i,j))),known=new Map<string,number>();
 /** A job says true when it has more steps to do: it stays at the head. */
 const jobs:(()=>boolean|void)[]=[];let running=false;/** The longest single step of each sort of work [ms, how many]: for the checks. */const took=new Map<string,[number,number]>(),LOT=2.4;
 const timed=<R,>(tag:string,f:()=>R):R=>{const a=performance.now(),r=f(),ms=performance.now()-a,t=took.get(tag);if(t){t[0]=Math.max(t[0],ms);t[1]++;}else took.set(tag,[ms,1]);return r;};
 /** Work that arrives while you swim is done in small bites, one a picture. */
 const bite=(f:()=>void,tag='small')=>new Promise<void>(ok=>{const g=()=>{if(!gone)timed(tag,f);ok();};if(running||isle)jobs.push(g);else g();}),
 /** Work too large for one picture: a step at a time (a ship, a cave). Whoever swims past never feels it. */
 chew=<R,>(w:Generator<void,R>,tag:string)=>new Promise<R>((ok,no)=>{const g=()=>{if(gone)return;try{const r=timed(tag,()=>w.next());if(!r.done)return true;ok(r.value);}catch(e){no(e as Error);}};if(running||isle)jobs.push(g);else while(g());}),
 one=()=>{const j=jobs.shift();if(j?.())jobs.unshift(j);return !!j;},
 /** One beat's share: a step, and more of them only while they are small; first what the sea needs now, then what the island's queue still holds for it. */
 share=(lot:number)=>{hear();if(isle?.alone())return;const a=performance.now();if(between)early();while((one()||isle?.more())&&performance.now()-a<lot);};
 const settle=()=>{for(const f of settlers)f();},settlers:(()=>void)[]=[];
 const addFloor=(p:Piece)=>{const key=keyOf(p.i,p.j),at=spare.findIndex(s=>s.n===p.n);let m:T.Mesh;if(at>=0){m=spare.splice(at,1)[0].m;groundGeometry(p,m.geometry);}else{m=new T.Mesh(groundGeometry(p),ground);m.name='under-ground';m.matrixAutoUpdate=false;m.renderOrder=2;grounds.push(m);scene.add(m);census=true;}m.visible=false;floors.push({m,x:p.x0-ORIGIN.x+PIECE/2,z:p.z0-ORIGIN.z+PIECE/2,key,n:p.n});pieces.set(key,p);lastPiece=null;};
 const addPlants=(p:Piece)=>{field.add(p);relight();for(const w of watchers)w(p,keyOf(p.i,p.j));},add=(p:Piece)=>{addFloor(p);addPlants(p);};
 /** Behind you: its floor is kept for the next one, everything else is forgotten. */
 const forget=(key:string)=>{const k=floors.findIndex(f=>f.key===key);if(k>=0){const f=floors.splice(k,1)[0];f.m.visible=false;spare.push({m:f.m,n:f.n});}pieces.delete(key);lastPiece=null;field.remove(key);relight();for(const w of watchers)w(null,key);};
 let census=true,gone=false;const hue=(i:number)=>new T.Color(HUES[i]??HUES[0]),halos=createHalos(U,420),glows=new Map<string,[number,number,number,T.Color][]>();
 /** Every soft shine there is now: glowing plants, lamps of the landmarks, the training balls, the jellyfish. */
 const relight=()=>{halos.clear();const l=field.lights;for(let k=0;k<l.length;k+=4)halos.add(l[k],l[k+1],l[k+2],hue(l[k+3]));for(const g of glows.values())for(const q of g)halos.add(q[0],q[1],q[2],q[3]);};scene.add(halos.points);
 /** y of the floor (local metres). Past the pieces that are here: the depth of the nearest one that is. */
 let lastFloor=-20,lastPiece:Piece|null=null;const pieceAt=(ix:number,iz:number)=>{const q=lastPiece;if(q&&ix>=q.x0&&ix<q.x0+PIECE&&iz>=q.z0&&iz<q.z0+PIECE)return q;const p=pieces.get(keyOf(Math.floor((ix-PIECE_X0)/PIECE),Math.floor((iz-PIECE_Z0)/PIECE)))??null;if(p)lastPiece=p;return p;};
 const floor=(x:number,z:number)=>{const ix=x+ORIGIN.x,iz=z+ORIGIN.z,p=pieceAt(ix,iz);if(p)lastFloor=-depthIn(p,ix,iz);return lastFloor;},/** Is the floor here? */here=(x:number,z:number)=>!!pieceAt(x+ORIGIN.x,z+ORIGIN.z);
 /** The floor under something that never moves: remembered while its piece is away. */
 /** The floor for whoever swims, steers or looks: while its piece is still on the way, the last floor THEY had. (floor() then gives the last one anybody asked for: a beach at 0 m sent swimmers up.) */
 let mine=-20;const mineAt=(x:number,z:number)=>here(x,z)?mine=floor(x,z):mine;
 /** The same for whoever moves about: nothing is written down (an animal asks thirty times a second). */
 const bed=(x:number,z:number)=>here(x,z)?floor(x,z):known.get(x.toFixed(2)+','+z.toFixed(2))??floor(x,z);
 const home=(x:number,z:number)=>{const k=x.toFixed(2)+','+z.toFixed(2);if(here(x,z)){const y=floor(x,z);known.set(k,y);return y;}return known.get(k)??floor(x,z);};
 {const p=await firstPiece;await part_(()=>addFloor(p),'floor');await part_(()=>addPlants(p),'plants');await pause();}
 // ---- What you bump into: round things from the pieces (soft ones give way a little), boxes of the wrecks, the goal, the finds.
 let boxes:Solid[]=[];const q=new T.Vector3(),near=new Float32Array(5*240);let nearN=0,nearX=1e9,nearZ=1e9,nearOf=0;
 /** The round things within reach, listed again after every two metres. */
 const gather=(x:number,z:number)=>{const V=field.solids;if(Math.abs(x-nearX)+Math.abs(z-nearZ)<2&&nearOf===field.version)return;nearX=x;nearZ=z;nearOf=field.version;nearN=0;for(let i=0;i<V.length&&nearN<240;i+=5){const dx=V[i]-x,dz=V[i+2]-z,r=V[i+3]+9.5;if(dx*dx+dz*dz<r*r){for(let k=0;k<5;k++)near[nearN*5+k]=V[i+k];nearN++;}}};
/** A big rock's skin stands out past the round thing you bump into: the eye must stay clear of what is drawn. */
 const bulge=(R:number)=>R*.24*Math.max(0,Math.min(1,R-1.5));
 /** `eye`: soft things give way to it. `firm`: the submarine goes round everything. */
 /** A steep wall of the reef pushes you out sideways, as a rock does: nobody is lifted up along it. */
 const bank=(p:{x:number;y:number;z:number},r:number)=>{if(!here(p.x,p.z))return;const f=floor(p.x,p.z);if(p.y-f>r*2.4)return;const nx=floor(p.x-.6,p.z)-floor(p.x+.6,p.z),nz=floor(p.x,p.z-.6)-floor(p.x,p.z+.6),g=Math.hypot(nx,nz)/1.2;if(g<.75)return;const l=Math.sqrt(1+g*g),lack=r+.12-(p.y-f)/l;if(lack<=0)return;const k=lack/l;p.x+=nx/1.2*k;p.z+=nz/1.2*k;p.y+=k;};
 const push=(p:{x:number;y:number;z:number},r:number,eye=false,firm=false)=>{if(!eye)bank(p,r);for(let i=0,e=nearN*5;i<e;i+=5){const soft=firm?0:near[i+4];if(eye&&soft)continue;const dx=p.x-near[i],dy=p.y-near[i+1],dz=p.z-near[i+2],R=near[i+3]+(eye?r*1.7+bulge(near[i+3]):r),d2=dx*dx+dy*dy+dz*dz;if(d2<R*R&&d2>1e-6){const d=Math.sqrt(d2),k=1+(R/d-1)*(soft?.30:.65);p.x=near[i]+dx*k;p.y=near[i+1]+dy*k;p.z=near[i+2]+dz*k;}}
  for(const s of boxes){q.set(p.x,p.y,p.z).applyMatrix4(s.inv);if(Math.abs(q.x)>(s.reach?.[0]??8)||Math.abs(q.z)>(s.reach?.[1]??14))continue;if(wreckPush(s,q,r)){q.applyMatrix4(s.mat);p.x=q.x;p.y=q.y;p.z=q.z;}}};
 /** How far you see from a toward b (0..1) before a rock, a wreck or anything else hard is in the way. */
 /** The floor between two points counts too: a canyon's wall comes before the lens, not into it. */
 const bedAt=(x:number,z:number)=>here(x,z)?floor(x,z):-1e4;
 const sight=(a:T.Vector3,b:T.Vector3,r:number,wide:number)=>{let m=overFloor(a,b,r+.12,bedAt);const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=dx*dx+dy*dy+dz*dz;if(L<1e-6)return 1;for(let i=0,e=nearN*5;i<e;i+=5){if(near[i+4])continue;const x=near[i]-a.x,y=near[i+1]-a.y,z=near[i+2]-a.z,t=(x*dx+y*dy+z*dz)/L,R=near[i+3]+r+wide*Math.max(0,1-Math.max(0,t))+bulge(near[i+3])*Math.min(1,Math.max(0,t));if(t<=0)continue;const d2=x*x+y*y+z*z-t*t*L;if(d2>=R*R)continue;const k=grazed(Math.max(0,t-Math.sqrt((R*R-d2)/L)),R-Math.sqrt(d2));if(k<m)m=k;}for(const s of boxes)m=Math.min(m,wreckSight(s,a,b,r,wide));return m;};
 /** In the caves you stay under the roof (the round stones it is made of let you wedge between them); over the caves nothing holds you. */
 let caved=false,ceiling=99;const beneath=(p:{x:number;y:number;z:number})=>{const h=headroom(p.x+ORIGIN.x,p.z+ORIGIN.z);if(h>50){caved=false;ceiling=99;return;}const y=floor(p.x,p.z)+h+.55;if(!caved){if(p.y>y+1.2)return;caved=true;}ceiling=y;if(p.y>y)p.y+=(y-p.y)*.35;};
 /** Joined to the island: vehicles run under the bright ceiling, with their lens in the water; over a shallow floor as high as they must. */
 const topAt=(x:number,z:number,gap:number)=>{const deep=gap===SUB.gap?-1.9:-1.05,high=gap===SUB.gap?SUB.rest:SWIM.rest;return Math.max(deep,Math.min(high,mineAt(x,z)+gap+.12));};
 /** The racer flies only over open water, with the island on the horizon (coast.ts). */let land:Land|null=null,leapAt=[1e9,1e9],leapOk=false;const mayLeap=()=>{if(!land)return false;if(Math.abs(S.x-leapAt[0])+Math.abs(S.z-leapAt[1])>4){leapAt=[S.x,S.z];leapOk=land.clear(S.x+ORIGIN.x,S.z+ORIGIN.z);}return leapOk;};
 /** The end of the sea answers as the island's own border does to a flyer (the same rings; owner, Dec 25 2026): at the first push, then every second and a half while you keep on. */const shield=createBoundaryFeedback(),end_={q:0,nx:0,nz:0};let endRest=0;scene.add(shield.root);
 /** Metres from your middle to a lost ball's: you swim into it. */const TOUCH=1.45;let leadIn=0,leadN=0;const ahead_={x:0,y:0,z:0},below_=createBelow();const lead=(dt:number)=>{if(!aim_||S.under<.4)return;leadIn-=dt;if(leadIn>0)return;leadIn=LEAD.every;if(leadAt(leadN++,S,aim_,ahead_,mineAt,Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)))motes.puff(ahead_.x,ahead_.y,ahead_.z,U.uTime.value,5,3.2,3.2);};
 const atEnd=(dt:number)=>{endRest=Math.max(0,endRest-dt);if(rimAt(LIMIT,S.x,S.z,end_),S.edge>.15/* the band where the sea turns you round (swim.ts) */&&(input.x||input.y||input.hold)&&Math.sin(S.yaw)*end_.nx+Math.cos(S.yaw)*end_.nz>.1/* only while you face it: not behind your back on the way home */&&endRest===0){endRest=1.5;shield.hit(S.x+end_.nx*2.2,S.y-1,S.z+end_.nz*2.2,-end_.nx,-end_.nz,1.3);events('edge');}shield.update(dt,!!o.reduced,camera);};
 const input:SwimInput={x:0,y:0,hold:false,rise:0,aim:0,tilt:0,boost:false},swim=createSwim({floor:mineAt,push:(p,r)=>{push(p,r);beneath(p);},vents:VENTS,limit:LIMIT,...(isle?{top:topAt,mayLeap}:{})},isle?.start??START,e=>{if(e==='leap'||e==='splash'){foam=1;foamX=S.x;foamZ=S.z;motes.puff(S.x,-.35,S.z,U.uTime.value,e==='leap'?22:36,3.4);}events(e);}),S=swim.state;let foam=0,foamX=0,foamZ=0;
 // ---- The submarine: its numbers (drive.ts) are always here, what you see of it (sub.ts) comes with the diver.
 const craft:Submarine=createSubmarine({floor:mineAt,push:(p,r)=>push(p,r,false,true),limit:LIMIT,...(isle?{top:topAt}:{})},S,e=>{if(e==='sub-tight')travel.refused();events(e);},!!o.reduced),H=craft.state;let sub:Sub|null=null,manta:Manta|null=null,rayWake=0,inSub=0,wake=0,held=0,heavy=0,poolD=9;const aboard=DEEP.map(()=>-1),pt=new T.Vector3(),ray=new T.Vector3(),wheel={v:0},puppet={...S};
 // ---- How you travel (travel.ts), what you can do in it (actions.ts), your own ball and balls on their way (ballPlay.ts).
 /** Animals the sonar's ring has still to reach, the nearest first. */let echoes:{x:number;y:number;z:number;d:number}[]=[];
 const travel=createTravel(craft,S,e=>events(e),!!o.reduced),rush=createRush(),ping=createPing(),/** The whistle: the same ring of light, in the colour of a brass whistle. */cry=createPing(),solid={floor,push:(p:{x:number;y:number;z:number},r:number)=>push(p,r),near:gather},own=createOwnBall(solid,S,e=>events({own:e})),lie:(Flying&{live:boolean}|null)[]=DEEP.map(()=>null),won=DEEP.map(()=>false),sides=[0,0,0,0,0,0,0],scene_:ActScene={way:'swim',ball:false,find:false,deep:false,held:0,boosting:false,pingRest:false,under:0};
 let lamp:boolean|null=null,charge=-1,reach=-1,reachDeep=-1,wayWas='swim';const seat=new T.Vector3();
 // ---- The rest of the scene: small parts first, the far ones when their floor is there.
 if(isle)await pause();
 await steps_(shoalShapes(),'shoal shapes');const cast=await part_(()=>createCast({U,tier,floor:bed,here,find:(k,x,z,m)=>field.nearest(kindOf(k),x,z,m),free:(x,z,r)=>roomAt(x,z,r),changed(){census=true;},shine(id,l){if(l)glows.set('life-'+id,l);else if(!glows.delete('life-'+id))return;relight();},met(kind,x,y,z){motes.puff(x,y,z,U.uTime.value,14,2.2);diver?.cheer();events({met:kind});}}),'cast');const roomAt=(x:number,z:number,r:number)=>{const V=field.solids,ok=(X:number,Z:number)=>{for(let i=0;i<V.length;i+=5){const R=V[i+3]+r;if(!V[i+4]&&Math.abs(V[i]-X)<R&&Math.hypot(V[i]-X,V[i+2]-Z)<R)return false;}return true;};for(let k=0;k<40;k++){const a=k*2.4,q=.75*Math.sqrt(k),X=x+Math.cos(a)*q,Z=z+Math.sin(a)*q;if(ok(X,Z))return{x:X,z:Z};}return{x,z};};scene.add(cast.group);
 // ---- The time of day: it glides from one to the next.
 const hour:HourMix={from:o.hour??'day',to:o.hour??'day',k:1};/** The hour asked for, and how far the light is on its way there: a good three seconds, as on the island. Another wish in between waits for its turn: never a jump. */let asked:Hour=hour.to,turn=1;
 let skin:ReturnType<typeof createDeepSkin>|null=null,diver:Diver|null=null,reefs:ReefLife|null=null;
 const single=(g:T.BufferGeometry,m:T.Matrix4,mat:T.Material,name:string)=>{const e=new T.Mesh(g,mat);e.matrixAutoUpdate=false;e.matrix.copy(m);e.matrixWorldNeedsUpdate=true;e.name='under-'+name;g.computeBoundingSphere();scene.add(e);grounds.push(e);return e;};
 /** How far out you are: the shade of the water comes from the floor under the lens and 45 m round it (looked up seven times a second, eased: no step in the colour). */
 const out_:Offing={shade:0,more:0,x:1,z:0},to_=[0,0,0],now_=[0,0,0];let askOut=0,outYet=false;const shadeAt=(x:number,z:number)=>shadeOf(Math.min(60,-floor(x,z))),offing=(x:number,z:number,dt:number)=>{askOut-=dt;if(askOut<=0||!outYet){askOut=.14;const e=shadeAt(x+45,z),w=shadeAt(x-45,z),s=shadeAt(x,z+45),n=shadeAt(x,z-45);to_[0]=(shadeAt(x,z)*2+e+w+s+n)/6;to_[1]=(e-w)/2;to_[2]=(s-n)/2;}
  const k=outYet?1-Math.exp(-dt*.9):1;outYet=true;for(let i=0;i<3;i++)now_[i]+=(to_[i]-now_[i])*k;out_.shade=now_[0];const m=Math.hypot(now_[1],now_[2]);out_.more=m;if(m>.01){out_.x=now_[1]/m;out_.z=now_[2]/m;}};
 const net=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:'attribute vec3 aP;varying vec3 vP;varying vec2 vU;uniform float uTime;void main(){vec4 w=modelMatrix*vec4(position,1.);w.xz+=vec2(sin(uTime*1.1+w.y*2.),cos(uTime*.9+w.x*2.))*.03;vP=w.xyz;vU=aP.xy;gl_Position=projectionMatrix*viewMatrix*w;}',/* its own water text: cut out of the corals' it did not link any more once their light went to the corners, and no goal had a net */fragmentShader:WATER_GLSL(0)+'varying vec3 vP;varying vec2 vU;void main(){vec2 q=abs(fract(vU)-.5),w=fwidth(vU)*.6;float a=max(smoothstep(.40-w.x,.44,q.x),smoothstep(.40-w.y,.44,q.y));if(a<.35)discard;gl_FragColor=vec4(inWater(vec3(.80,.86,.82)*(.35+.65*exp(vP.y*.05)),vP),1.);\n#include <colorspace_fragment>\n}'});
 if(isle)await pause();
 // Everything is made at once, behind the first still picture; what stands on a floor that is not here yet takes its height when it is.
 const lostY=(b:typeof LOST[number])=>({x:b.x,y:b.id==='team'?home(STERN.x,STERN.z)+b.up:home(b.x,b.z)+b.up,z:b.z}),ventsNow=()=>VENTS.map(v=>({x:v.x,y:home(v.x,v.z)+.05,z:v.z}));
 let f=wreckFrames(home);const stands=new Map<string,Solid[]>(),box=()=>{boxes=[...f.solids];for(const l of stands.values())boxes.push(...l);};boxes=[f.solids[1]];const bow=single(await shape_(bowShape,'bow'),f.bow,plain,'bow'),still=new T.Matrix4(),reef=single(await shape_(()=>findsShape(home),'finds'),still,plain,'finds'),lid=new T.Mesh(await shape_(clamLid,'lid'),plain),clam=clamAt(home);lid.name='under-lid';lid.position.set(clam.x,clam.y,clam.z);lid.rotation.order='YXZ';lid.rotation.y=clam.yaw;lid.scale.setScalar(clam.s);scene.add(lid);grounds.push(lid);
 {const own:number[]=[];for(const [id,r,up] of [['clam',1.0,.45],['hidden-ball',.72,.35]] as const){const c=REEF_FINDS.find(x=>x.id===id)!;own.push(c.x,home(c.x,c.z)+up,c.z,r,0);}own.push(RELIC_AT.x,home(RELIC_AT.x,RELIC_AT.z)+.35,RELIC_AT.z,.68,0);field.extra('finds',own);}
 const ship=single(await shape_(sternSteps,'ship'),f.stern,plain,'ship'),goal=single(await shape_(goalShape,'goal'),f.goal,plain,'goal'),mesh=single(await shape_(goalNet,'net'),f.goal,net,'net');
 if(isle)await pause();
 const motes=createMotes(U,ventsNow(),LOST.map(lostY),tier===2?110:210),deepY=(b:typeof DEEP[number])=>({x:b.x,y:home(b.x,b.z)+b.up,z:b.z}),balls=createBalls(U,LOST.map(lostY),home,findBalls(home),DEEP.map(deepY));scene.add(motes.points,balls.group);
 // ---- The lost balls of the big sea and its other finds.
 const lost=createLost(balls.material,balls.shape,SEA_FINDS.filter(q=>q.ball),i=>{const b=SEABALLS[i];return here(b.x,b.z)?floor(b.x,b.z)+b.up:null;}),SEABALLS=SEA_FINDS.filter(q=>q.ball),SEASPEAK=SEA_FINDS.filter(q=>!q.ball);scene.add(lost.mesh);
 if(isle)await pause();
 // ---- The big things (landmarks.ts): one is built as you come near, one bite a picture, and taken away behind you.
 const stone=thingMaterial(U,Math.min(2,rays),{one:true,crust:true}),marks=new Map<string,{near:T.BufferGeometry;low:T.BufferGeometry|null;m:T.Object3D[];l:Landmark}>(),building=new Set<string>(),STILL=new T.Matrix4(),beams=new Map<string,Shaft[]>(),shafts=createShafts(U),proto=single(lid.geometry,STILL,stone,'proto'),netShape=mesh.geometry;proto.position.y=-500;scene.add(shafts.mesh);proto.matrix.makeTranslation(0,-500,0);/* the floor's three paints are made ready with all others, on a real piece's corners, not when the first piece needs them */for(const m of [ground,unlit,yonder])single(floors[0].m.geometry,STILL,m,'proto').matrix.makeTranslation(0,-500,0);
 /** The floodlight of the Trench lies on the sand while the submarine's own light does not. */let spot:{id:string;x:number;y:number;z:number}|null=null;
 /** Its stone wears the two crusts of the place it stands in: written into its corners (field.ts reads them), so all of them are drawn with one paint. */
 const dress=(g:T.BufferGeometry,a:readonly number[],b:readonly number[])=>{const c=g.getAttribute('color').array as Uint8Array,p=g.getAttribute('aP').array as Float32Array,m=g.getAttribute('aM').array as Uint8Array;for(let i=0,n=p.length/3;i<n;i++)if(p[i*3+2]>.28&&p[i*3+2]<.32&&m[i*4]<64){for(let k=0;k<3;k++)c[i*3+k]=a[k];p[i*3]=b[0]/255;p[i*3+1]=b[2]/255;p[i*3+2]=.285+.03*b[1]/255;}};
 const raise=function*(l:Landmark):Generator<void,void>{const b=yield* l.steps(bed);yield;yield* drift(b.shape,bed);yield;const g=yield* b.shape.steps();yield;let low:T.BufferGeometry|null=null;if(g.index!.count>2400){/* the same thing with a good third of the corners, for when it is far away */const c=yield* distant(l.steps(bed));yield;yield* drift(c.shape,bed);yield;low=yield* c.shape.steps();low.computeBoundingSphere();yield;}{const c=crustAt(l.x+ORIGIN.x,l.z+ORIGIN.z);for(const e of [g,low])if(e)dress(e,c.a,c.b);}yield;const m=new T.Mesh(low??g,stone),all:T.Object3D[]=[m];g.computeBoundingSphere();m.name='under-mark-'+l.id;for(const n of b.nets){const e=new T.Mesh(netShape,net);e.matrix.copy(n);e.name='under-marknet';all.push(e);}for(const e of all){e.matrixAutoUpdate=false;e.matrixWorldNeedsUpdate=true;scene.add(e);}marks.set(l.id,{m:all,l,near:g,low});census=true;if(b.solids.length){stands.set(l.id,b.solids);box();}if(b.round.length)field.extra(l.id,b.round);if(b.beams.length){beams.set(l.id,b.beams);shafts.set([...beams.values()].flat());}if(b.pool)spot={id:l.id,x:b.pool[0],y:b.pool[1],z:b.pool[2]};if(b.lights.length){glows.set(l.id,b.lights.map(q=>[q[0],q[1],q[2],new T.Color(q[3])]));relight();}};
 const lower=(id:string)=>{const k=marks.get(id);if(!k)return;marks.delete(id);if(spot?.id===id)spot=null;for(const e of k.m){scene.remove(e);}k.near.dispose();k.low?.dispose();census=true;if(stands.delete(id))box();field.extra(id,null);if(beams.delete(id))shafts.set([...beams.values()].flat());if(glows.delete(id))relight();};
 // ---- The floor comes and goes (stream.ts decides). A hole in it is never seen: the haze closes in front of it and opens again slowly.
 const coming=new Set<string>(),REACH=[SIGHT,58,50];let ask=0,sightNow=SIGHT,hole=999,streamed=0;
 const stream=(dt:number)=>{ask-=dt;const x=S.x+ORIGIN.x,z=S.z+ORIGIN.z,base=REACH[tier];if(ask<=0){ask=.1;const w=wantedPieces(x,z,S.vx,S.vz,base,hasPiece,pieces,coming);hole=w.hole;for(const a of w.ask){coming.add(a.key);load(a.i,a.j).then(async p=>{await bite(()=>addFloor(p),'floor');await bite(()=>{addPlants(p);coming.delete(a.key);streamed++;},'plants');if(HOME.has(a.key))await bite(settle,'settle');}).catch(()=>setTimeout(()=>coming.delete(a.key),STREAM.again*1000));}
    for(const k of w.drop)forget(k);
    const v=Math.hypot(S.vx,S.vz);let best:Landmark|null=null,m=1e9;for(const l of LANDMARKS){const d=Math.hypot(l.x-S.x,l.z-S.z)-l.r;if(marks.has(l.id)){if(d>base+70)lower(l.id);continue;}if(d<hole)hole=Math.max(12,d);if(building.has(l.id)||d>base+24+v*2)continue;const q=l.r*.7;if(d<m&&here(l.x,l.z)&&here(l.x+q,l.z)&&here(l.x-q,l.z)&&here(l.x,l.z+q)&&here(l.x,l.z-q)){m=d;best=l;}}
    if(best&&!building.size){const l=best;building.add(l.id);void chew(raise(l),l.id).then(()=>building.delete(l.id));}}
  const want=Math.max(13,Math.min(base,hole-4));sightNow+=(want-sightNow)*(1-Math.exp(-dt*(want<sightNow?7:1.1)));U.uSight.value=sightNow;
  // nothing there at all (no net): it holds you gently until the floor is here
  if(hole<9){const k=Math.exp(-dt*4);S.speed*=k;H.speed*=k;}};
 glows.set('deep',DEEP.map(deepY).map(b=>[b.x,b.y,b.z,new T.Color('#ffb04a')]));
 /** A taken ball leaves no shine behind. */
 const shine=()=>{glows.set('deep',DEEP.flatMap((b,i)=>won[i]?[]:[[b.x,deepY(b).y,b.z,new T.Color('#ffb04a')] as [number,number,number,T.Color]]));relight();};
 if(isle?.reefs)reefs=isle.reefs({scene,U,solid:plain,floor,here,free:roomAt,shine(id,l){if(l)glows.set(id,l);else if(!glows.delete(id))return;relight();},puff:(x,y,z,n,w)=>motes.puff(x,y,z,U.uTime.value,n,w),cheer(){diver?.cheer();},greet(k){diver?.greet(k);},changed(){census=true;},animal:(k,x,z)=>cast.friend(k,x,z),say:(note,line,credit)=>events({note,line,credit})});
 relight();
 settlers.push(()=>{f=wreckFrames(home);box();const to=(m:T.Mesh,x:T.Matrix4)=>{m.matrix.copy(x);m.matrixWorldNeedsUpdate=true;};to(ship,f.stern);to(goal,f.goal);to(mesh,f.goal);goalInv=null;shine();DEEP.forEach((b,i)=>{if(aboard[i]<0&&!won[i]){const p=deepY(b);balls.deep(i,p.x,p.y,p.z,.33,false);}});const l=LOST.map(lostY);balls.settle(l);motes.settle(ventsNow(),l);});
 /** The other pieces: each is unpacked, then its floor, then its plants, a picture apart. */
 const rest=async()=>{const ps=await Promise.allSettled(STRETCH_PIECES.slice(1).map(async([i,j])=>{const p=await load(i,j);await bite(()=>add(p));}));for(const r of ps)if(r.status==='rejected')console.warn(r.reason);await bite(settle);};
 if(isle)await pause();
 // ---- The eye: all of it is in eye.ts.
 const eyes=createEye(camera,S,{floor:mineAt,push:(p,r)=>{push(p,r,true);cast.keepOff(p,r<.3);},sight,roof:(x,z)=>{const h=headroom(x+ORIGIN.x,z+ORIGIN.z);return h>50?99:mineAt(x,z)+h;},sealed:()=>world_.sealed}),world_={sealed:false},follow=(dt:number)=>{gather(S.x,S.z);eyes.frame(dt,{hold:input.hold,changing:craft.busy&&H.mode!=='sub',craft:inSub,reduced:!!o.reduced,seat:sub&&H.here?seat.set(0,SEAT+.32,-.02).applyMatrix4(sub.root.matrixWorld):null});};
 const hemi=new T.HemisphereLight('#ffffff','#7fb6c4',2.2),sun=new T.DirectionalLight('#fff3d8',1.7);sun.position.copy(U.uSunDir.value).multiplyScalar(10);scene.add(hemi,sun);const fog=new T.Fog('#139fc6',4,60);scene.fog=fog;
 /** The Current round the outer rim (current.ts): made after the way down is open. */let flow:Current|null=null;
 /** The named water nearest to where the Current lets you out, in a word or two. */
 /** The stop that was called out last. */let called='';
 const nearBy=()=>{let n='',m=135,a=0;for(const l of [NAMES,SEA_NAMES] as const)for(const p of l){const d=Math.sqrt((p.x-S.x)**2+(p.z-S.z)**2);if(d<m){m=d;n=p.name;a=Math.atan2(p.x-S.x,p.z-S.z)-S.yaw;}}if(!n)return;a=Math.atan2(Math.sin(a),Math.cos(a));events({near:n,way:`${Math.abs(a)<.6?'Straight ahead':Math.abs(a)>2.4?'Behind you':a>0?'To your left':'To your right'}, ${Math.max(10,Math.round(m/10)*10)} m`});};
 const got=new Set<string>(),tint:[number,number,number]=[1,1,1],murk:[number,number,number]=[1,1,1];/* where they are going: every place has its own water, mixed by how near it is (looks.ts) */const lightTo:[number,number,number]=[1,1,1],wallsTo:[number,number,number]=[1,1,1];let where='',breathe=0,goalSide=0;const gp=new T.Vector3();let goalInv:T.Matrix4|null=null;
 /** What is in view besides the plants, so that they can be kept under the limits before anything is drawn. */
 const others:(T.Mesh|T.Points)[]=[],frustum=new T.Frustum(),PV=new T.Matrix4(),ball=new T.Sphere();let otherTris=0,otherDraws=0,lastClam=0;
 const shown=(m:T.Object3D|null)=>{while(m){if(!m.visible)return false;m=m.parent;}return true;};
 const weigh=()=>{const lamps=U.uPoolCol.value.y>.004||U.uPingCol.value.y>.004;/* a piece whose nearest side is 34 m off is drawn with a third of its triangles: under 4 of 10 parts of its colour still come through the water there */for(const f of floors){const far=Math.hypot(Math.max(0,Math.abs(f.x-camera.position.x)-PIECE/2),Math.max(0,Math.abs(f.z-camera.position.z)-PIECE/2))>(f.far?30:34);if(far!==!!f.far||f.m.geometry.index!==gridIndex(f.n,far)){f.far=far;f.m.geometry.setIndex(gridIndex(f.n,far));}/* and each in the plainest paint that shows all there is to see (ground.ts): the lamp at the Glow Corner reaches 26 m, the submarine's and the sonar are on now and then */const paint_=lamps||Math.hypot(Math.max(0,Math.abs(f.x-GLOW.x)-PIECE/2),Math.max(0,Math.abs(f.z-GLOW.z)-PIECE/2))<30?ground:far?yonder:unlit;if(f.m.material!==paint_)f.m.material=paint_;}for(const k of marks.values())if(k.low){const m=k.m[0] as T.Mesh;m.geometry=Math.hypot(k.l.x-camera.position.x,k.l.z-camera.position.z)-k.l.r>(m.geometry===k.low?27:31)?k.low:k.near;}if(census){census=false;others.length=0;scene.traverse(m=>{if((m instanceof T.Mesh||m instanceof T.Points)&&m.parent!==field.group)others.push(m);});}
  frustum.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));otherTris=otherDraws=0;
  for(const m of others){if(!shown(m))continue;const g=m.geometry as T.InstancedBufferGeometry;if(m.frustumCulled){const own=(m as T.InstancedMesh).isInstancedMesh?(m as T.InstancedMesh).boundingSphere:null;if(!own&&!g.boundingSphere)g.computeBoundingSphere();if(!frustum.intersectsSphere(ball.copy(own??g.boundingSphere!).applyMatrix4(m.matrixWorld)))continue;}
   otherDraws+=Array.isArray(m.material)?m.material.length:1;if(m instanceof T.Mesh)otherTris+=Math.min(g.drawRange.count,g.index?g.index.count:g.getAttribute('position').count)/3*(g.isInstancedBufferGeometry?g.instanceCount:(m as T.InstancedMesh).isInstancedMesh?(m as T.InstancedMesh).count:1);}field.aim(TARGET*[1,.80,.62][tier]-otherTris-(flow?.dear??0));};
  const WAKE=new T.Vector3(),NOSE=new T.Vector3();let rests:readonly (readonly [number,number,number])[]=[],restR=.2;
 /** What hangs on the hull: its picture, bubbles behind the screw, the lamp's round light where it falls, the shade under it, the balls on board. */
 const craftLook=(dt:number,t:number)=>{if(!sub)return;sub.frame(H,dt,t,!!o.reduced,lamp,S.surge);if(!H.here){U.uFloat.value.w=0;U.uShade.value.w=0;U.uPoolCol.value.setScalar(0);balls.deepOn(held>0||nearDeep(),nearHome);deepLook(dt,t);return;}
  const M=sub.root.matrixWorld;
  wake-=dt*(H.speed*.9*H.k+H.power*3.2+H.boost*13+(H.mode==='sub'?0:o.reduced?4:11));if(wake<0&&H.y<SUB.rest-.1){wake+=1;if(wake<0)wake=0;pt.copy(WAKE).applyMatrix4(M);motes.puff(pt.x,pt.y,pt.z,t,H.boost>.5?6:3,2.2+4.2*H.boost,H.boost>.3?1+1.5*H.boost:1);}
  // the light goes ahead and a little down until it meets the floor
  const lit=sub.lit;if(lit>.01){pt.copy(NOSE).applyMatrix4(M);ray.set(0,-.17,1).normalize().transformDirection(M);let d=5;while(d<12&&pt.y+ray.y*d>floor(pt.x+ray.x*d,pt.z+ray.z*d)+.4)d+=.75;poolD+=(d-poolD)*(1-Math.exp(-dt*5));U.uPool.value.set(pt.x+ray.x*poolD,pt.y+ray.y*poolD,pt.z+ray.z*poolD,.075-.0035*poolD);}U.uPoolCol.value.set(2.8,2.05,1.55).multiplyScalar(lit*(1-.035*poolD));
  U.uFloat.value.set(H.x,H.z,H.yaw,H.k*Math.max(0,1-(SUB.rest-H.y)/.35));
  const g=floor(H.x,H.z),up=H.y-g;U.uShade.value.set(H.x-U.uSlant.value.x*Math.min(up,2)*.5,g,H.z-U.uSlant.value.y*Math.min(up,2)*.5,.42*H.k*Math.max(0,1-(up-1)/5));
  balls.deepOn(held>0||nearDeep(),nearHome);deepLook(dt,t);};let nearHome=true;
 /** Where a training ball lies now. */
 const lies=(i:number)=>{const l=lie[i],b=DEEP[i];return l??pt2.set(b.x,home(b.x,b.z)+b.up,b.z);},pt2=new T.Vector3(),nearDeep=()=>DEEP.some((_,i)=>{const p=lies(i);return Math.hypot(p.x-S.x,p.z-S.z)<48;});
 const grab=(i:number)=>{const p=lies(i);from[i].set(p.x,p.y,p.z);lie[i]=null;slots[i]=held++;aboard[i]=0;motes.puff(p.x,p.y,p.z,U.uTime.value,12);diver?.cheer();if(!won[i]){won[i]=true;shine();events({deep:won.filter(v=>v).length});}},from=DEEP.map(()=>new T.Vector3());
 /** The last ball on board leaves over the nose. */
 const fire=()=>{if(!sub||!held)return false;const i=slots.findIndex((s,k)=>s===held-1&&aboard[k]>=.98);if(i<0)return false;held--;aboard[i]=-1;ray.set(0,.03,1).normalize().transformDirection(sub.root.matrixWorld);pt.set(0,.12,1.75).applyMatrix4(sub.root.matrixWorld);const v=27+H.speed*.6;lie[i]={x:pt.x,y:pt.y,z:pt.z,vx:ray.x*v,vy:ray.y*v,vz:ray.z*v,r:.3,turn:0,live:true};sides[i+2]=0;H.speed*=.55;motes.puff(pt.x,pt.y,pt.z,U.uTime.value,16,2.4);return true;};
 /** A ball between the posts and under the bar? `k` = which ball (0 = you). */
 const through=(k:number,x:number,y:number,z:number)=>{if(boxes.length<3)return false;goalInv??=boxes[2].inv;gp.set(x,y,z).applyMatrix4(goalInv);const side=gp.z>0?1:-1,was=sides[k];sides[k]=side;return!!was&&side!==was&&Math.abs(gp.x)<2&&gp.y>-.2&&gp.y<1.95&&Math.abs(gp.z)<1;};
 /** The training balls: the submarine takes them on board; each flies to its rest over the stern, until you fire it. */
 let wash=0,lagging=0;/** The first push of a boost: a cloud of bubbles where the water leaves. */const burst=(t:number)=>{if(H.mode==='sub'){pt.copy(WAKE).applyMatrix4(sub!.root.matrixWorld);motes.puff(pt.x,pt.y,pt.z,t,26,7,3);}else if(S.wing>.5&&manta)for(const n of manta.jets)motes.puff(n.x,n.y,n.z,t,10,4,2.4);else if(S.jet>.5&&diver)for(const n of diver.nozzles)motes.puff(n.x,n.y,n.z,t,12,3,2);};const scored=(x:number,y:number,z:number)=>{motes.puff(x,y,z,U.uTime.value,24,3);diver?.cheer();events('goal-ball');},deepLook=(dt:number,t:number)=>{heavy-=dt;let deepD=99;reachDeep=-1;for(let i=0;i<DEEP.length;i++){const b=DEEP[i];if(aboard[i]<0){const l=lie[i];if(l?.live){if(dt>0){const v=flyBall(l,dt,solid,.9);if(through(i+2,l.x,l.y,l.z))scored(l.x,l.y,l.z);if(v>1.6){wash-=dt*v*2.4;if(wash<0){wash=Math.max(0,wash+1);motes.puff(l.x,l.y,l.z,t,2,1.4,1.8);}}if(v<.15&&l.y<=floor(l.x,l.z)+l.r)l.live=false;balls.deep(i,l.x,l.y,l.z,l.r,true,l.turn);}}
    const p=lies(i),d=Math.hypot(S.x-p.x,S.y-p.y,S.z-p.z);if(H.mode==='sub'){if(d<DEEP_NEAR+1&&!l?.live&&d<deepD){deepD=d;reachDeep=i;}}else if(H.mode==='swim'&&d<2&&heavy<0&&S.under>.5){heavy=14;events('heavy');}continue;}
   if(!sub||!rests.length)continue;if(!H.here||H.k<.62){balls.deep(i,S.x,S.y,S.z,0,false);continue;}aboard[i]=Math.min(1,aboard[i]+dt/.75);const u=aboard[i],k=u*u*(3-2*u),f=from[i],r=rests[slots[i]];pt.set(r[0],r[1],r[2]).applyMatrix4(sub.root.matrixWorld);balls.deep(i,f.x+(pt.x-f.x)*k,f.y+(pt.y-f.y)*k+1.3*Math.sin(Math.PI*u),f.z+(pt.z-f.z)*k,(.33+(restR-.33)*k)*Math.min(1,(H.k-.62)/.3),u>=.98,H.yaw);}},slots=DEEP.map(()=>0);
 /** What your hands can take: the lost balls, and the stitched one in the chest. */
 const catches:{id:string;x:number;z:number;y:()=>number;take:()=>void}[]=[...LOST.map((l,i)=>({id:l.id,x:l.x,z:l.z,y:()=>balls.at(i).y,take(){got.add(l.id);balls.take(i);const p=balls.at(i);diver?.cheer();motes.puff(p.x,p.y,p.z,U.uTime.value,14);events({find:l.id,title:l.title,line:l.line,ball:true});}})),...SEABALLS.map((h,i)=>({id:h.id,x:h.x,z:h.z,y:()=>floor(h.x,h.z)+h.up,take(){got.add(h.id);lost.take(i);diver?.cheer();motes.puff(h.x,floor(h.x,h.z)+h.up,h.z,U.uTime.value,14);events({find:h.id,title:h.title,line:h.line,credit:h.credit,ball:true});}})),...REEF_FINDS.filter(h=>PICKED.has(h.id)).map(h=>({id:h.id as string,x:h.x,z:h.z,y:()=>floor(h.x,h.z)+h.up,take(){got.add(h.id);diver?.cheer();motes.puff(h.x,floor(h.x,h.z)+h.up,h.z,U.uTime.value,14);events({find:h.id,title:h.title,line:h.line,credit:h.credit,ball:true});}}))];
 for(const id of o.had??[]){const a=LOST.findIndex(l=>l.id===id),b=SEABALLS.findIndex(h=>h.id===id);if(a>=0)balls.had(a);if(b>=0)lost.had(b);if(a>=0||b>=0||PICKED.has(id as FindId))got.add(id);}
 const sky=()=>import('../graphics/comicSky').then(m=>gone?undefined:part_(()=>{surface.addSky(m.createComicSky,isle?.clouds());census=true;surface.frame(camera.position,camera,0,false,hour);},'sky')).catch(e=>console.warn(e));
 /** On the island: a program at a time, then each thing drawn once into two points of the real picture; only what is new since the last time. */
 const met=new Set<string>(),drawn=new WeakSet<T.Object3D>(),part=async()=>{const all:(T.Mesh|T.Points)[]=[];scene.traverse(m=>{if(m instanceof T.Mesh||m instanceof T.Points)all.push(m);});const fresh=all.filter(m=>!drawn.has(m));
  /* An await costs a whole picture, so the bites are filled: three programs, or a few milliseconds of draws; a program's first draw starts a bite of its own. */
  const progs:(T.Mesh|T.Points)[]=[],firsts=new Set<T.Object3D>();for(const m of fresh){const k=(Array.isArray(m.material)?m.material:[m.material]).map(x=>x.uuid).join()+((m as T.InstancedMesh).isInstancedMesh?'i':'')+(m.geometry.getAttribute('color')?'c':'');if(met.has(k))continue;met.add(k);progs.push(m);firsts.add(m);}
  for(let q=0;q<progs.length;q+=3){if(gone)return;await isle!.bite(()=>{for(const m of progs.slice(q,q+3))if(!gone)renderer.compile(m,camera,scene);},'compile');}
  /* the browser builds them beside the game: looked after once a picture (three's own wait goes through the whole scene again, outside of any bite) */const of=(renderer as unknown as {properties:{get(m:T.Material):{currentProgram?:{isReady():boolean}}}}).properties,mats=new Set(progs.flatMap(m=>Array.isArray(m.material)?m.material:[m.material]));
  for(let k=0;k<600&&!gone;k++)if(await isle!.bite(()=>{for(const m of mats)if(of.get(m).currentProgram?.isReady()!==false)mats.delete(m);return!mats.size;},'linked'))break;
  const one=(m:T.Mesh|T.Points)=>{drawn.add(m);const now:(T.Mesh|T.Points)[]=[];scene.traverse(x=>{if(x instanceof T.Mesh||x instanceof T.Points)now.push(x);});const was=now.map(x=>x.visible),up:[T.Object3D,boolean][]=[],cull=m.frustumCulled,g=m.geometry as T.InstancedBufferGeometry,n=g.instanceCount;for(const x of now)x.visible=false;for(let p:T.Object3D|null=m;p&&p!==scene;p=p.parent){if(!(p instanceof T.Mesh||p instanceof T.Points))up.push([p,p.visible]);p.visible=true;}m.frustumCulled=false;if(g.isInstancedBufferGeometry)g.instanceCount=Math.max(1,n);
   try{renderer.render(scene,camera);}finally{now.forEach((x,i)=>{x.visible=was[i];});for(const [p,v] of up)p.visible=v;m.frustumCulled=cull;if(g.isInstancedBufferGeometry)g.instanceCount=n;}};
  for(let q=0;q<fresh.length;){if(gone)return;await isle!.bite(()=>isle!.small(()=>{if(gone)return;const a=performance.now();let n=0;do{one(fresh[q++]);n++;}while(q<fresh.length&&n<8&&performance.now()-a<(running?.4:3)&&!firsts.has(fresh[q]));}),'first draw',true);}};
 const stats={fps:0,worst:0,ms:0,draws:0,triangles:0,ratio:1,tier:tier as number,firstMs:performance.now()-first,pieces:1};
 const world={renderer,scene,camera,uniforms:U,input,swim,state:S,got,stats,field,surface,
  /** Set false to place the camera yourself (pictures). */
  autoCamera:true,/** On the island, while you are below: the lens may not come out of the water. */get sealed(){return world_.sealed;},set sealed(v:boolean){world_.sealed=v;},
  /** 0..1: how near something to find is (the soft tone). */
  nearFind:0,cast,
  /** The time of day under water: `soon` = at once (pictures, the start). */
  setHour(h:Hour,soon=false){asked=h;if(soon){hour.from=hour.to=h;hour.k=turn=1;}},get hour(){return asked;},
  /** Pictures: the diver stands here. */
  put(x:number,y:number,z:number,yaw:number,pitch=0){S.x=x;S.y=y;S.z=z;S.yaw=yaw;S.pitch=pitch;S.atTop=y>-.1;S.speed=0;S.vx=S.vy=S.vz=0;if(H.mode!=='swim'){H.mode='sub';H.k=1;H.x=x;H.y=Math.min(SUB.rest,y);H.z=z;H.yaw=yaw;H.pitch=pitch;H.speed=H.power=H.yawV=H.roll=0;H.body.seat=H.body.up=H.body.on=1;}for(let i=0;i<sides.length;i++)sides[i]=0;eyes.cut();flow?.drop();},
  /** The mode button: the next way to travel, at any moment. */
  nextWay(){if(!sub)return travel.goal;gather(S.x,S.z);return travel.next();},
  /** Straight to the submarine or back to swimming (pictures, tests). */
  toggle(){if(!sub)return false;gather(S.x,S.z);travel.go(travel.goal==='sub'?'swim':'sub');return true;},craft,travel,own,ping,
  /** The buttons that do something right now. */
  actions():Act[]{const s=scene_;s.way=travel.now;s.ball=own.ready;s.find=reach>=0;s.deep=reachDeep>=0;s.held=held;s.boosting=rush.on;s.pingRest=ping.rests;s.callRest=cry.rests;s.leap=!S.air&&S.speed>MANTA.leap&&S.y>-7&&(!isle||mayLeap());s.under=S.under;s.friend=reefs?.near?reefs.friend:'';if((s.ride=flow?.mode===1)){s.find=s.deep=s.leap=false;s.under=0;s.friend='';}return actionsFor(s);},
  /** A button goes down; false = it does nothing now. */
  press(id:ActId):boolean{if(!world.actions().some(a=>a.id===id))return false;const t=U.uTime.value;
   if(id==='boost'){rush.press();events({did:id});}
   else if(id==='kick')charge=0;
   else if(id==='roll'){const loop=travel.now==='jet'&&(input.rise??0)>0&&S.y<-2.4&&S.y-floor(S.x,S.z)>1.2;if(!swim.trick(loop?'loop':'roll',input.x))return false;motes.puff(S.x,S.y,S.z,t,12,3);events({did:id});}
   else if(id==='leap'){if(!swim.leap())return false;}
   else if(id==='hi'){if(!reefs?.hi())return false;}
   else if(id==='take'){const c=catches[reach];if(!c)return false;c.take();}
   else if(id==='ping'){if(!ping.fire(S.x,S.y,S.z))return false;echoes=cast.nearby(S.x,S.z,PING.reach).slice(0,8);events({did:id});}
   else if(id==='call'){if(!cry.fire(S.x,S.y,S.z))return false;cast.come(S,t);events({did:id});}
   else if(id==='grab'){if(reachDeep<0)return false;grab(reachDeep);}
   else if(id==='fire'){if(!fire())return false;events({did:id});}
   return true;},
  /** ... and up again. */
  release(id:ActId){if(id==='boost')rush.release();else if(id==='kick'&&charge>=0){const p=passPower(charge);charge=-1;if(own.kick(p)){diver?.kick();sides[1]=0;const b=own.state;motes.puff(b.x,b.y,b.z,U.uTime.value,8,1.6);events({did:id,power:p});}}},
  /** 0..1: how far a pass is filled while the button is held; -1 = not. */
  get charge(){return charge<0?-1:passPower(charge);},
  /** The camera button. The choice holds for the whole dive. */
  nextView(){return eyes.view=nextView(eyes.view);},setView(v:EyeView){eyes.view=v;},/** Double tap: the look-round is undone. */resetView:eyes.reset,/** The way the lens looks (yaw). */get heading(){return eyes.heading;},get view(){return eyes.view;},get within(){return eyes.within;},orbit:eyes.orbit,
  /** A named place lies far below: the Down button calls. */get deepBelow(){return below_.step(where,S.y,mineAt(S.x,S.z),S.under);},
  /** The way to a place picked on the large map (null = none). */guide(p:{x:number;z:number}|null){aim_=p?{x:p.x,z:p.z}:null;/* behind the map you turn to face it (the submarine turns by itself, slowly) */if(p&&H.mode!=='sub'&&!craft.busy&&Math.hypot(p.x-S.x,p.z-S.z)>LEAD.there){S.yaw=Math.atan2(p.x-S.x,p.z-S.z);S.yawV=0;eyes.cut();}},
  /** The kinds of animals near you, the nearest first. */
  nearKinds():string[]{return [...new Set(cast.nearby(S.x,S.z,PING.reach).map(q=>q.kind as string))];},
  /** What the map shows besides its places: the next ball to look for, and what the sonar has passed. */
  marks():SeaMark[]{const l:SeaMark[]=[];if(aim_){if(Math.hypot(aim_.x-S.x,aim_.z-S.z)<16)aim_=null;else l.push({id:'flag',kind:'flag',x:aim_.x,z:aim_.z,edge:true});}if(reefs)l.push(...reefs.marks());const inSub_=travel.goal==='sub';let m=1e9,n=-1;if(inSub_)DEEP.forEach((b,i)=>{const d=Math.hypot(b.x-S.x,b.z-S.z);if(!won[i]&&d<m){m=d;n=i;}});else catches.forEach((c,i)=>{const d=Math.hypot(c.x-S.x,c.z-S.z);if(!got.has(c.id)&&d<m){m=d;n=i;}});
   if(n>=0){const c=inSub_?DEEP[n]:catches[n];l.push({id:'next',kind:inSub_?'deep':'ball',x:c.x,z:c.z,edge:true});}
   if(ping.r<200){for(const c of catches)if(!got.has(c.id)&&ping.shows(c.x,c.z)&&!(n>=0&&!inSub_&&catches[n]===c))l.push({id:c.id,kind:'ball',x:c.x,z:c.z,found:true});/* the animals: the nearest few, where each is now; more would cover the round map */{let k=0;for(const q of cast.nearby(S.x,S.z,PING.reach)){if(k===8)break;if(ping.shows(q.x,q.z)){l.push({id:'life-'+q.id,kind:'life',x:q.x,z:q.z,found:true});k++;}}}for(const h of SEASPEAK)if(!got.has(h.id)&&ping.shows(h.x,h.z))l.push({id:h.id,kind:'find',x:h.x,z:h.z,found:true});for(const h of REEF_FINDS)if(!PICKED.has(h.id)&&!got.has(h.id)&&ping.shows(h.x,h.z))l.push({id:h.id,kind:'find',x:h.x,z:h.z,found:true});DEEP.forEach((_,i)=>{const p=lies(i);if(aboard[i]<0&&!(n===i&&inSub_)&&ping.shows(p.x,p.z))l.push({id:'deep'+i,kind:'deep',x:p.x,z:p.z,found:true});});}return l;},
  /** The pieces that are here (the map is painted from them). */
  pieces,bite,/** Told as each piece of the floor comes (and goes: null). */watch(f:(p:Piece|null,key:string)=>void){watchers.push(f);},/** Lately the screen had a beat to spare between two pictures. */get roomy(){return beats_>.5;},/** Pictures and tests: everything near is here. */get ready(){return hole>=REACH[tier]&&!coming.size&&!building.size&&sightNow>REACH[tier]-4;},get coming(){return coming.size;},get hole(){return hole;},get streamed(){return streamed;},landmarks:marks,
  /** The next training ball on the screen (-1..1, up is plus; `ahead` false = behind you), or null when there is none or you swim. */
  next(){if(H.mode!=='sub')return null;let i=-1,m=1e9;DEEP.forEach((b,k)=>{const d=Math.hypot(b.x-S.x,b.z-S.z);if(!won[k]&&d<m){m=d;i=k;}});if(i<0)return null;const b=DEEP[i];pt.set(b.x,floor(b.x,b.z)+b.up,b.z).applyMatrix4(camera.matrixWorldInverse);if(pt.z>-.5)return{x:pt.x<0?-1:1,y:-.1,ahead:false};pt.applyMatrix4(camera.projectionMatrix);return{x:pt.x,y:pt.y,ahead:true};},
  /** Pictures and tests: sit in it at once. */
  sit(){travel.cut('sub');H.here=true;H.mode='sub';world.put(S.x,S.y,S.z,S.yaw,S.pitch);inSub=1;},
  floor:mineAt,get reefs(){return reefs;},
  step(dt:number){dt=Math.min(dt,.1);U.uTime.value+=dt;const t=U.uTime.value;if(dt>0){atEnd(dt);if(flow?.mode!==1)lead(dt);stream(dt);if(caved&&(input.rise??0)>0&&S.y>ceiling-.5&&travel.now!=='sub'){const w=wayOut(S.x+ORIGIN.x,S.z+ORIGIN.z);S.x+=w.x*2.6*dt;S.z+=w.z*2.6*dt;}gather(S.x,S.z);if(travel.goal!==wayWas){wayWas=travel.goal;rush.off();charge=-1;lamp=null;}if(charge>=0)charge+=dt;ping.step(dt);cry.step(dt);/* the ring reaches an animal: it sparkles there */while(echoes.length&&echoes[0].d<=ping.r){const h=echoes.shift()!;motes.puff(h.x,h.y+.5,h.z,t,9,1.6);}
    input.boost=rush.step(dt)&&(travel.goal!=='swim'||flow?.mode===1);input.aim=eyes.turned;input.tilt=eyes.tilted;travel.step(dt);const was=craft.busy;if(flow?.step(dt,input,travel.goal)){swim.still();S.boost=flow.boost;}else{craft.step(dt,input);if(!was&&!craft.busy)swim.step(dt,input);else{swim.still();S.boost=H.boost;}}lagging+=(S.boost-lagging)*(1-Math.exp(-dt*2.4));{const was=S.surge;S.surge=Math.max(0,Math.min(1,(S.boost-lagging)*1.9));if(S.surge>.12&&was<=.12&&S.under>.4)burst(t);}motes.rush(o.reduced||S.air?0:S.boost);
    own.step(dt,travel.now==='swim'&&S.under>.3,(eyes.within>.5?2.3:1.12)+(flow?.mode===1?1.5+S.speed/9:0)/* in the Current the ball does the running */);const b=own.state;balls.own(b.x,b.y,b.z,b.r*b.k,S.yaw,b.turn);if(b.at==='free'){if(through(1,b.x,b.y,b.z))scored(b.x,b.y,b.z);const v=Math.hypot(b.vx,b.vy,b.vz);if(v>1.6){wash-=dt*v*2.6;if(wash<0){wash=Math.max(0,wash+1);motes.puff(b.x,b.y,b.z,t,v>7?3:1,1.5,v>4?2:1);}}}
    {const w=cry.live&&cry.r<ping.r,p=w?cry:ping;U.uPing.value.set(p.x,p.y,p.z,p.r);if(w)U.uPingCol.value.set(2.8,2.1,.9);else U.uPingCol.value.set(1.1,2.7,2.6);U.uPingCol.value.multiplyScalar(p.live?Math.min(1,p.glow*1.6):0);}}
   inSub+=((H.mode==='in'||H.mode==='sub'?1:0)-inSub)*(1-Math.exp(-dt*(H.mode==='in'||H.mode==='out'?2.2:3.2)));if(dt>0)craftLook(dt,t);{const P=U.uPoolCol.value;if(!sub||!H.here)P.setScalar(0);if(spot&&P.y<.01){U.uPool.value.set(spot.x,spot.y,spot.z,.055);P.set(2.6,1.95,1.55);}}
   if(world.autoCamera){follow(dt);flow?.lens(dt,eyes.view,eyes.turned,eyes.tilted,portraitK(camera.aspect));}isle?.lens(camera,dt);{const n=eyes.within;if(sub)sub.uniforms.uIn.value=n>.35?1:0;}camera.updateMatrixWorld();U.uCam.value.copy(camera.position);U.uDiver.value.set(S.x,S.y,S.z);U.uFloor.value=floor(S.x,S.z);if(turn>=1&&hour.to!==asked){hour.from=hour.to;hour.to=asked;turn=0;}if(turn<1||hour.k<1){turn=Math.min(1,turn+dt/3.2);hour.k=turn*turn*(3-2*turn);}offing(camera.position.x,camera.position.z,dt);setMood(U,-camera.position.y,hour,out_);{const k=1-Math.exp(-dt*.9);for(let i=0;i<3;i++)tint[i]+=(lightTo[i]-tint[i])*k;for(const u of [U.uAhead,U.uUp,U.uDown,U.uSide,U.uGlow]){u.value.x*=tint[0];u.value.y*=tint[1];u.value.z*=tint[2];}/* between walls the water itself hardly shines, least of all towards the sun: it lay over the canyon like milk */for(let i=0;i<3;i++)murk[i]+=(wallsTo[i]-murk[i])*k;for(const u of [U.uAhead,U.uUp,U.uDown])u.value.multiplyScalar(murk[0]);for(const u of [U.uSide,U.uGlow])u.value.multiplyScalar(murk[0]*murk[0]);U.uFog.value.multiplyScalar(murk[1]);U.uRay.value*=murk[2];}setBeams(U,camera.getWorldDirection(eyeDir));
   {const d=Math.max(0,-S.y),k=Math.exp(-d*.045);hemi.intensity=1.25+1.05*k+(sub?sub.lit*inSub*.9:0);const F=U.uFill.value,K=U.uKey.value,dim=.42+.58*(F.x+F.y+F.z)/3;hemi.intensity*=dim;hemi.color.copy(fog.color).lerp(WHITE,.55+.25*k);hemi.groundColor.set('#6fa9bd').multiplyScalar(dim);sun.position.copy(U.uSunDir.value).multiplyScalar(10);sun.color.setRGB(K.x/1.83,K.y/1.59,K.z/1.29);sun.intensity=.35+1.55*k;fog.color.setRGB(U.uAhead.value.x,U.uAhead.value.y,U.uAhead.value.z);fog.near=6;fog.far=70;}
   flow?.look_(dt,t,hour);
   surface.apart=!!isle&&!world_.sealed;surface.frame(camera.position,camera,dt,!o.reduced,hour,-floor(camera.position.x,camera.position.z));if(!flow?.sealed/* nobody sees who lives out there */){if(dt>0&&running&&!jobs.length){const job=cast.next(S,dt);if(job)jobs.push(()=>timed('animal',job));}else if(dt>0&&!running)cast.next(S,dt)?.();}cast.frame(dt,t,S);balls.frame(t,dt,S);lost.frame(dt,S);reefs?.frame(dt,S,travel.now==='swim');U.uPush.value=1+.75*H.k+1.15*S.wing;nearHome=Math.hypot(camera.position.x-STERN.x*.5,camera.position.z-STERN.z*.5)<118;
   // the clam opens slowly when you come near and wait
   {const d=Math.hypot(S.x-clam.x,S.y-clam.y,S.z-clam.z),w=d<4.2?1:.16;lastClam+=(w-lastClam)*(1-Math.exp(-dt*(w>lastClam?.55:1.4)));lid.rotation.x=-.95*lastClam-.03*Math.sin(t*.9);lid.visible=reef.visible=Math.hypot(camera.position.x,camera.position.z)<62;}
   {const d=Math.hypot(camera.position.x-STERN.x,camera.position.z-STERN.z);ship.visible=d<U.uSight.value+8;goal.visible=mesh.visible=Math.hypot(camera.position.x-GOAL.x,camera.position.z-GOAL.z)<46;bow.visible=Math.hypot(camera.position.x-2.4,camera.position.z+10.3)<62;}
   if(diver){if(!craft.busy){const g=S.wing;if(g>0){Object.assign(puppet,S);puppet.under=S.under+(1-S.under)*g;puppet.atTop=S.atTop&&g<.4;puppet.effort=S.effort*(1-g);diver.frame(puppet,dt,!!o.reduced,1,null,g);}else diver.frame(S,dt,!!o.reduced,1);}else{const B=H.body;Object.assign(puppet,S);puppet.under=S.under+(1-S.under)*B.up;puppet.atTop=S.atTop&&H.k<.3;puppet.effort=S.effort*(1-B.up);
     if(sub){/* to the seat, whichever way the hull leans */pt.set(0,SEAT,.10).applyMatrix4(sub.root.matrixWorld);puppet.x+=(pt.x-S.x)*B.on;puppet.y+=(pt.y-S.y)*B.on;puppet.z+=(pt.z-S.z)*B.on;}
     wheel.v+=((H.mode==='sub'&&input.hold?input.x:0)-wheel.v)*(1-Math.exp(-dt*6));diver.frame(puppet,dt,!!o.reduced,1,{k:H.k,up:B.up,seat:B.seat,turn:sub?sub.root.quaternion:diver.root.quaternion,wheel:wheel.v});}
    if(sub){const m=diver.packMesh;if(m&&H.here)m.updateWorldMatrix(true,false);sub.open(H,m?.parent?WORN.makeTranslation(m.position.x,m.position.y,m.position.z).premultiply(m.parent.matrixWorld):null,!!o.reduced);}}
   if(diver){diver.root.visible=eyes.within<.45||!world.autoCamera;
    // the tanks push water: two strings of bubbles, thick when you boost
    if(dt>0&&S.jet>.8&&!craft.busy){jetWake-=dt*(3+7*S.effort+16*S.boost);if(jetWake<0&&S.under>.4){jetWake+=1;if(jetWake<0)jetWake=0;for(const n of diver.nozzles)motes.puff(n.x,n.y,n.z,t,1+Math.round(S.boost),1.3);}}}
   if(manta&&diver){manta.frame(S,diver.root,dt,!!o.reduced);manta.uniforms.uIn.value=eyes.within>.35?1:0;const g=S.wing;
    // two strings of water behind it, and the shade it draws over the sand
    if(g>.5){const fl=floor(S.x,S.z),up=S.y-fl;U.uShade.value.set(S.x-U.uSlant.value.x*Math.min(up,2)*.5,fl,S.z-U.uSlant.value.y*Math.min(up,2)*.5,.36*g*Math.max(0,1-(up-1)/6));if(dt>0&&!S.air&&S.under>.4){rayWake-=dt*(2+.35*S.speed+40*S.boost);if(rayWake<0){rayWake+=1;if(rayWake<0)rayWake=0;if(S.boost>.35){/* two strings without gaps: also half way back to the last picture */const b=S.speed*dt*.5,X=Math.sin(S.yaw)*b,Z=Math.cos(S.yaw)*b;for(const n of manta.tips){motes.puff(n.x,n.y,n.z,t,1,1,1.9);motes.puff(n.x-X,n.y,n.z-Z,t,1,1,1.6);}}else for(const n of manta.jets)motes.puff(n.x,n.y,n.z,t,1,1.6);}}}}
   if(foam>0){foam=Math.max(0,foam-dt/1.3);if(!H.here)U.uFloat.value.set(foamX,foamZ,S.yaw,foam);}
   // a breath every few seconds, faster when kicking
   breathe-=dt*(.7+.7*S.effort);if(breathe<0&&S.under>.5&&!craft.busy){breathe=2.7;const m=diver?.mouth;motes.puff(m?m.x:S.x+Math.sin(S.yaw)*.62,m?m.y:S.y+.12,m?m.z:S.z+Math.cos(S.yaw)*.62,t,7);events('breath');}
   if(dt>0&&flow?.mode!==1){let close=9;for(const h of REEF_FINDS){if(got.has(h.id)||PICKED.has(h.id))continue;const X=h.id==='relic'?RELIC_AT.x:h.x,Z=h.id==='relic'?RELIC_AT.z:h.z,d=Math.hypot(S.x-X,S.y-floor(X,Z)-h.up,S.z-Z);close=Math.min(close,d);if(S.under>.5&&d<h.near&&(h.id!=='clam'||lastClam>.72)){got.add(h.id);diver?.cheer();motes.puff(X,floor(X,Z)+h.up,Z,t,14);events({find:h.id,title:h.title,line:h.line,credit:h.credit});}}
    for(const h of SEASPEAK){if(got.has(h.id)||Math.abs(S.x-h.x)>9||Math.abs(S.z-h.z)>9)continue;const d=Math.hypot(S.x-h.x,S.y-floor(h.x,h.z)-h.up,S.z-h.z);close=Math.min(close,d);if(S.under>.5&&d<h.near+.6*S.wing){got.add(h.id);diver?.cheer();motes.puff(h.x,floor(h.x,h.z)+h.up,h.z,t,14);events({find:h.id,title:h.title,line:h.line,credit:h.credit});}}
    reach=-1;{let m=H.mode==='sub'?3.5:2.6;catches.forEach((c,i)=>{if(got.has(c.id)||Math.abs(S.x-c.x)>12||Math.abs(S.z-c.z)>12)return;const d=Math.hypot(S.x-c.x,S.y-c.y(),S.z-c.z);close=Math.min(close,d);if(S.under>.5&&d<m&&!craft.busy&&S.wing===0||H.mode==='sub'&&d<m){m=d;reach=i;}});/* swum into: yours, like a coin; the button is for one just out of reach */if(reach>=0&&S.under>.5&&m<(H.mode==='sub'?2.2:TOUCH)&&!craft.busy){catches[reach].take();reach=-1;}}
    if(H.mode==='sub')for(let i=0;i<DEEP.length;i++)if(!won[i])close=Math.min(close,Math.hypot(S.x-DEEP[i].x,S.y-floor(DEEP[i].x,DEEP[i].z)-DEEP[i].up,S.z-DEEP[i].z)*.6);
    world.nearFind=S.under>.5?Math.max(0,1-close/9):0;
    // through the goal, between the posts and under the bar
    if(boxes.length>2){goalInv??=boxes[2].inv;gp.set(S.x,S.y,S.z).applyMatrix4(goalInv);const side=gp.z>0?1:-1;if(!got.has('goal')&&goalSide&&side!==goalSide&&Math.abs(gp.x)<2&&gp.y>-.2&&gp.y<1.95&&Math.abs(gp.z)<1){got.add('goal');diver?.cheer();motes.puff(S.x,S.y,S.z,t,14);events({find:'goal',title:GOAL_FIND.title,line:GOAL_FIND.line});}goalSide=side;}}
   if(flow?.mode===1){const n=nextStop(flow.ride.state.s);if(n.on<STOPS.call&&n.stop.id!==called){called=n.stop.id;events({stop:n.stop.name,way:stopWords(n.stop)});}}else called='';
   {let n='',l:string|undefined;if(flow?.mode){lightTo.fill(1);wallsTo.fill(1);n=where;}else{moodAt(S.x+ORIGIN.x,S.z+ORIGIN.z,lightTo,wallsTo);{/* all of it only well under the line: seen from above the sea has one colour (owner: the surface stays as it is) */const k=Math.max(0,Math.min(1,(-camera.position.y-.5)/1.8));for(let i=0;i<3;i++){lightTo[i]=1+(lightTo[i]-1)*k;wallsTo[i]=1+(wallsTo[i]-1)*k;}}for(const p of NAMES)if(Math.hypot(S.x-p.x,S.z-p.z)<p.r){n=p.name;break;}}if(!n&&!flow?.mode)for(const p of SEA_NAMES)if(Math.hypot(S.x-p.x,S.z-p.z)<p.r){n=p.name;l=p.line;break;}if(n!==where){where=n;if(n)events({place:n,line:l});}}
   // a floor past your sight has the colour of the water: it is not drawn (from over the water you see further)
   {const c=camera.position,far=(U.uSight.value+2)*(c.y>-.05&&(world_.sealed||!isle)?2:1)/* while the island is drawn above the line nobody sees that far down here */;for(const f of floors)f.m.visible=Math.hypot(Math.max(0,Math.abs(f.x-c.x)-PIECE/2),Math.max(0,Math.abs(f.z-c.z)-PIECE/2))<far;}
   weigh();field.look(camera,U.uSight.value,MAX_TRIANGLES*[1,.80,.62][tier]-otherTris,MAX_DRAWS-[1,3,6][tier]-otherDraws,dealt_?2:0);dealt_=false;before.p.copy(lately.p);before.q.copy(lately.q);lately.p.copy(camera.position);lately.q.copy(camera.quaternion);renderer.render(scene,camera);stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;stats.pieces=pieces.size;},
  resize(){const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;stats.ratio=o.pixelRatio??Math.min(devicePixelRatio||1,phone?[1.5,1.3,1.1][tier]:2);if(isle)stats.ratio=isle.ratio(stats.ratio);else{renderer.setPixelRatio(stats.ratio);renderer.setSize(w,h,false);}camera.aspect=w/h;camera.fov=armOf('behind',portraitK(w/h)).fov;camera.updateProjectionMatrix();motes.size(h*stats.ratio,camera.fov);halos.size(h*stats.ratio,camera.fov);},
  rest,
  async addDiver(){if(o.diver===false)return;const m=await import('./diver');if(gone)return;const d=await steps_(m.diverSteps(),'diver');if(gone)return;diver=d;scene.add(diver.root);skin=createDeepSkin(diver.root,{...U,uKey:U.uSkinKey});skin.put();await pause();diver.frame(S,0,true);census=true;if(!isle){await world.addCraft();if(!gone)await world.addCurrent();}},
  /** The Current, last of all: nobody is there in the first seconds. */
  async addCurrent(){const m=await import('./current').catch(e=>{console.warn(e);return null;});if(!m||gone)return;const c=await steps_(m.currentSteps({renderer,scene,camera,U,tier,reduced:!!o.reduced,S,H,floor,push:(p,r)=>push(p,r),edge:(x,z,q)=>rimAt(LIMIT,x,z,q),on:e=>{events(e);if(e!=='stream-in')nearBy();},with:()=>[diver?.root,sub?.root,manta?.root,motes.points,balls.group,hemi,sun]}),'current');if(gone){c.dispose();return;}flow=c;scene.add(c.group);census=true;},get flow(){return flow;},
  /** What comes out of the backpack: on the island it is made after the way down is open. */
  async addCraft(){if(!diver||gone)return;const c=await import('./sub').catch(e=>{console.warn(e);return null;});if(gone)return;if(c){const s=await steps_(c.subSteps(U,{...diver.colours,pack:diver.pack}),'submarine');if(gone)return;sub=s;WAKE.copy(c.WAKE);NOSE.copy(c.NOSE);rests=c.RESTS;restR=c.REST_R;scene.add(sub.root);const r=await import('./manta').catch(e=>{console.warn(e);return null;});if(gone)return;if(r){const k=await steps_(r.mantaSteps(U,diver.colours),'racer');if(gone)return;manta=k;scene.add(manta.root);}}census=true;},
  /** The first picture, as early as it can be: only what is seen from over the water, so few shaders have to be built for it. */
  still(){const late=[cast.group,motes.points,balls.group,halos.points,lid,ship,goal,mesh];for(const m of late)m.visible=false;world.step(0);for(const m of late)m.visible=true;halos.points.visible=halos.count>0;stats.firstMs=performance.now()-first;},
  /** Behind the first still picture: every shader is built, every model and picture is handed to the graphics chip, each drawn once. After
   *  this nothing new is ever made while you swim. The canvas shows the same still all the time. */
  async warm(){
   if(isle){await sky();if(gone)return;await part();return;}
   await sky();if(gone)return;
   await cast.load().catch(e=>console.warn(e));if(gone)return;const life=cast.warm();for(const m of life)scene.add(m);census=true;
   const all:(T.Mesh|T.Points)[]=[];scene.traverse(m=>{if(m instanceof T.Mesh||m instanceof T.Points)all.push(m);});
   await renderer.compileAsync(scene,camera);if(gone)return;
   const was=all.map(m=>m.visible),cull=all.map(m=>m.frustumCulled),count=all.map(m=>(m.geometry as T.InstancedBufferGeometry).instanceCount),pause=()=>new Promise<void>(ok=>{document.hidden?setTimeout(ok,0):requestAnimationFrame(()=>ok());});
   const one=(i:number)=>{const m=all[i],g=m.geometry as T.InstancedBufferGeometry;for(const x of all)x.visible=false;m.visible=true;m.frustumCulled=false;if(g.isInstancedBufferGeometry)g.instanceCount=Math.max(1,count[i]);renderer.render(scene,camera);},back=()=>{all.forEach((m,i)=>{m.visible=was[i];m.frustumCulled=cull[i];const g=m.geometry as T.InstancedBufferGeometry;if(g.isInstancedBufferGeometry)g.instanceCount=count[i];});renderer.render(scene,camera);};
   const gl=renderer.getContext(),px=new Uint8Array(4);
   for(let i=0;i<all.length&&!gone;){const a=performance.now();do{one(i++);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}while(i<all.length&&performance.now()-a<14);back();await pause();}
   cast.warmed();
   if(diver&&!gone){diver.face('happy');renderer.render(scene,camera);diver.face('neutral');renderer.render(scene,camera);}
  },
  /** On the island, once the way down is open: what is not needed for the first metres (submarine, racer, the animals, the great ones), still a bite a picture, above or below. */
  async later(){await world.addCraft();if(gone)return;await world.addCurrent();if(gone)return;await cast.load(w=>isle!.chew(w,'great ones')).catch(e=>console.warn(e));if(gone)return;const life=await isle!.chew(cast.warming(),'animals');await isle!.bite(()=>{for(const m of life){m.visible=false;scene.add(m);}census=true;},'animals in');if(gone)return;await seaFile(base+'sea.bin').then(async b=>{const l=landOf(b),s=await isle!.chew(coastSteps(l),'coast');await isle!.bite(()=>{if(gone)return;surface.addCoast(s);land=l;census=true;},'coast mesh');}).catch(e=>console.warn(e));if(gone)return;await part();if(gone)return;await isle!.bite(()=>cast.warmed(),'awake');},
  /** On the island, before the dive: the sea under the swimmer is brought and kept near (`yaw` = the way they look). */
  near(x:number,z:number,yaw:number){if(Math.hypot(x-dealt.x,z-dealt.z)>6){dealt.x=x;dealt.z=z;field.fresh();}S.x=x;S.z=z;S.yaw=yaw;S.y=SWIM.rest;S.pitch=S.roll=S.yawV=S.speed=0;S.vx=S.vy=S.vz=0;S.atTop=true;S.breath=1;eyes.cut();flow?.drop();ask=0;stream(.25);},
  /** One waiting bite of work; false = there was none. */
  work:one,took,
  /** "Dive in": the welcome school starts its run now. */
  dive(soft=false,level=false){cast.meet(U.uTime.value,S);swim.dive(soft,level);diver?.dived();stats.worst=0;},
  /** A cloud of bubbles round you: on the way through the surface. */
  fizz(n:number){motes.puff(S.x,S.y+.2,S.z,U.uTime.value,n,8,1.5);},
  /** What the first picture below would have to make, a bite each, while you still float on the island: the things of this reef, the plants round the lens, and once everything the sea does for the first time. Nothing is drawn (the island holds the drawing), nobody is told, and you are put back where you were. */
  *practice():Generator<void,void>{const x=S.x,z=S.z,yaw=S.yaw,w=where;if(reefs)yield* reefs.prepare(S);if(gone||running)return;eyes.frame(1/30,{hold:false,changing:false,craft:0,reduced:!!o.reduced,seat:null});camera.updateMatrixWorld();weigh();field.look(camera,U.uSight.value,MAX_TRIANGLES*[1,.80,.62][tier]-otherTris,MAX_DRAWS-[1,3,6][tier]-otherDraws);yield;if(gone||running)return;mute=true;try{world.step(1/30);}finally{mute=false;where=w;}world.near(x,z,yaw);},
  get diver(){return diver;},get sub(){return sub;},get aboard(){return held;},
  /** `at` = when the last picture was drawn (0 = there was none); `size` = the first one comes in a size of its own. */start(at=0,size=false){wanted=true;if(size)sized=false;if(running||document.hidden)return;running=true;last=at;due=0;raf=requestAnimationFrame(tick);},
  stop(){wanted=false;halt();},
  dispose(){gone=true;world.stop();flow?.dispose();document.removeEventListener('visibilitychange',vis);removeEventListener('resize',world.resize);reefs?.dispose();surface.dispose();reefPaint.dispose();skin?.dispose();field.dispose();cast.dispose();motes.dispose();balls.dispose();lid.geometry.dispose();halos.dispose();diver?.dispose();sub?.dispose();manta?.dispose();grounds.forEach(m=>m.geometry.dispose());ground.dispose();unlit.dispose();yonder.dispose();plain.dispose();stone.dispose();lost.dispose();netShape.dispose();for(const k of marks.values())for(const e of k.m)(e as T.Mesh).geometry.dispose();net.dispose();paint.dispose();if(!isle)renderer.dispose();},
 };
 /** In the beat before a picture: the plants for where the lens will be in it (as far on as it came since the one before). Dealt in the picture itself they were half of its script whenever you turned. */
 const lately={p:new T.Vector3(),q:new T.Quaternion()},before={p:new T.Vector3(),q:new T.Quaternion()},peek=new T.PerspectiveCamera(),early=()=>{if(!running||lately.p.distanceToSquared(before.p)>4||lately.q.dot(before.q)<.98)return;peek.projectionMatrix.copy(camera.projectionMatrix);peek.position.copy(lately.p).multiplyScalar(2).sub(before.p);peek.quaternion.slerpQuaternions(before.q,lately.q,2).normalize();peek.updateMatrixWorld();field.look(peek,U.uSight.value,MAX_TRIANGLES*[1,.80,.62][tier]-otherTris-600,MAX_DRAWS-[1,3,6][tier]-otherDraws,1);dealt_=true;};let dealt_=false;
 let aim_:{x:number;z:number}|null=null,jetWake=0,raf=0,last=0,due=0,wanted=false,slow=0,between=false,beats_=0,sized=true;
 const halt=()=>{running=false;free_=dealt_=false;hear();cancelAnimationFrame(raf);},vis=()=>{if(document.hidden)halt();else if(wanted)world.start();},gap=phone?1000/30:1000/60;
 /** 30 pictures a second on phones. Between two of them the screen has a beat without one: what is still to be made is made there, and no picture carries it (a screen without such a beat: half as much, with the picture).
  *  Too slow for two seconds: fewer pixels first, then less far; the new size comes with the next picture (after this one it would show an empty one). */
 const tick=(now:number)=>{if(!running)return;raf=requestAnimationFrame(tick);if(last&&now<due-3){if(!between){between=true;share(LOT);}return;}const dt=last?(now-last)/1000:gap/1000;due=Math.max(now,due)+gap>now+gap*1.5?now+gap:Math.max(now-gap,due)+gap;last=now;
  const a=performance.now();free_=between;beats_+=((between?1:0)-beats_)*.1;if(!between)share(LOT/2);between=false;if(!sized){sized=true;world.resize();}isle?.inks();world.step(dt);stats.ms+=(performance.now()-a-stats.ms)*.05;stats.fps+=(1/Math.max(dt,.001)-stats.fps)*.05;stats.worst=Math.max(stats.worst*.995,dt*1000);
  slow=dt*1000>gap*1.35?slow+dt:Math.max(0,slow-dt*.5);if(slow>2&&o.tier===undefined&&tier<2){slow=0;tier=(tier+1) as Tier;stats.tier=tier;sized=false;}};
 document.addEventListener('visibilitychange',vis);addEventListener('resize',world.resize);world.resize();U.uSight.value=sightNow=REACH[tier];follow(0);
 return world;}
const WORN=new T.Matrix4(),eyeDir=new T.Vector3(),WHITE=new T.Color('#ffffff');
export type UnderWorld=Awaited<ReturnType<typeof createUnderWorld>>;
