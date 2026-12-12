// West Stadium, phase 2 (Nov 12 2026, docs/stadium/PLAN.md): sitting in the stands, the stadium's sponsor load and its gate count.
// Town drives it; the seats, the state machine and the stand view are pure data (stadiumSeats.ts).
//  - "Sit" (the island's action-prompt style, through the HUD arbiter) on any seat row: the player snaps to the nearest free seat,
//    facing the pitch, in the bench pose (npcSeatPose.ts), and the camera eases to a stand view of the pitch. "Stand up", the stick
//    or the keys, a ride, the jetpack or any teleport get up. Reduced motion: no ease (both ways snap).
//  - Sponsors: ensureStadiumSponsors once the player is within SPONSOR_LOAD_RADIUS (one distance test per HUD tick); the visit is
//    counted when the player walks in through the gate.
// Heat: idle = one distance test per frame off the stadium; on it, nearestSeat() (a few dozen comparisons) per frame. No rAF,
// no timers, nothing allocated per frame; the pose is made once.
import {STADIUM_BASE} from './westElevation';
import * as T from 'three';
import {npcSeatPose} from '../graphics/npcSeatPose';
import type {TrickPose} from '../graphics/trickPose';
import {STADIUM,STADIUM2} from './westParkLayout';
import {createStadiumCrowd,CROWD_RADIUS,STADPRE_SLICE_MS} from './stadiumCrowd';
import {lagOn} from '../lagSwitches';
/** stadium-merge2: the new bowl's view (set by the lazy chunk on stadium2Land S2RT.hub; undefined with the switch off). Read inline: no runtime import. */
const stadium2View=()=>{const h=s2Hub();return h&&h.view();};
import {beacon} from '../loadBeacon';
import {createSitMachine,inGate,nearestSeat,seatView,followLook,portraitLook,PORTRAIT_FOV,sitDown,standUp,stepSit,stadiumSponsorLayout,GATE_ARCH_X,FOLLOW_RATE,s2Hub,sitHeld,type Seat} from './stadiumSeats';
import {createStadiumFeed} from './stadiumFeed';
import {stepStadiumMood} from './stadiumMood';
import {createStadiumScreen,screenMinute,stadiumBarText,type ScreenScore} from './stadiumScreen';
import {remoteSeatsTaken,remoteSeatSpots,seatLost,setMySeat} from './stadiumSeatShare';
import {BIB_COLOURS} from './beanLooks';
import {ensureStadiumSponsors,SPONSOR_LOAD_RADIUS} from '../stadium/sponsors/index';
import {retryGate} from '../retryGate';
import {countStadiumVisit} from '../analytics/sponsorEvents';
import {STADIUM_NAME} from '../stadium/dripfc';

export const SIT_KEY='stadium-seat';
/** HUD tick (ms) in the bowl (Town's is 150 elsewhere): the Sit offer enters the focus arbiter on that tick, so it shows within ~one tick of stopping. */
export const HOT_HUD_MS=50;
/** The Sit button hangs this far (px) above the head of the player's screen position; the head is PLAYER_HEAD m above their feet. */
const PROMPT_GAP=14,PLAYER_HEAD=2.1;
/** The camera's far plane while seated (m): the whole bowl (the far stand's back is ~115 m away, the end stand from the other end ~150 m). */
export const SEAT_FAR=175;
/** stadium-corners (owner J, Dec 12: the far stand cut off / hazed from the new bowl's seats): a seat in the NEW bowl (switch on only: its
 *  seat views carry `s2`) sees the whole bowl: its diagonal (corner rim to corner rim ~225 m) + margin. The bowl haze (stadium2/bowlHaze.ts)
 *  keeps the fog clear to >= 235 m while inside. */
export const S2_SEAT_FAR=260;
/** The big screen's score shows within this distance of the stadium centre (m); beyond it the plane hides (heat). */
export const SCREEN_RADIUS=190;
/** arrive (Dec 5 2026, ARRIVE-DEC5.md, DARK `&lag_stadpre=1`): the crowd, its flags, the sponsor ring and the feed's prewarm list are built
 *  in slices AHEAD of need (a map trip to the stadium was chosen: requestStadiumPre, within STADPRE_ASK_MS; or the player closes in fast
 *  enough to be inside CROWD_RADIUS within STADPRE_LEAD_S; or already there), on calm frames only (the last frame <= STADPRE_CALM_MS, unless
 *  already inside CROWD_RADIUS), their programs issued through renderer.compile (non-blocking with KHR_parallel_shader_compile) and the
 *  meshes shown only once linked (or after STADPRE_LINK_CAP_MS). Same meshes and memory as today once built; released by the same rule
 *  (never: dispose at teardown). Beacon `sp:crowd n<fans> <build ms> k<slices> l<link ms>`, `sp:ring l<ms>`, `sp:list <ms>`. */
export const STADPRE_LEAD_S=6,STADPRE_ASK_MS=20000,STADPRE_CALM_MS=50,STADPRE_LINK_CAP_MS=2500;
let preAskedAt=-Infinity;
/** Town go('stadium') (stadpre): start the prebuild now (inside the map trip's pill). */
export function requestStadiumPre(){preAskedAt=performance.now();}
type GlProg={program?:WebGLProgram};
/** Are these materials' programs linked (KHR_parallel_shader_compile's COMPLETION_STATUS; without it: issued = ready)? */
export function programsLinked(renderer:T.WebGLRenderer,mats:readonly (T.Material|null|undefined)[]):boolean{
 try{const gl=renderer.getContext();const ext=renderer.extensions.has('KHR_parallel_shader_compile')?renderer.extensions.get('KHR_parallel_shader_compile') as {COMPLETION_STATUS_KHR:number}:null;
  for(const m of mats){if(!m)continue;const p=(renderer.properties.get(m) as {currentProgram?:GlProg}).currentProgram;if(!p)return false;if(ext&&p.program&&!gl.getProgramParameter(p.program,ext.COMPLETION_STATUS_KHR))return false;}
  return true;}catch{return true;}
}
/** What Town hands over each frame while the stadium's match is awake (fieldRuntime's entry): its sim and its ball. */
/** humans / puppet (phase 3b): the entry's human slots (me and any friends) and a friend's phone running it: neither = an
 *  all-AI exhibition. */
export type StadiumMatch={sim:{score:{gold:number;blue:number};clock:number};ball:{position:{x:number;z:number}};humans?:{size:number};puppet?:unknown};
/** The stadium crowd loop (phase 3b): full within AMBIENCE_FULL m of the pitch's edge, silent past AMBIENCE_RADIUS. */
export const AMBIENCE_RADIUS=60,AMBIENCE_FULL=12;
export function ambienceLevel(x:number,z:number){const d=Math.hypot(Math.max(0,Math.abs(x-STADIUM.x)-STADIUM.pitchW/2),Math.max(0,Math.abs(z-STADIUM.z)-STADIUM.pitchL/2));
 return d>=AMBIENCE_RADIUS?0:Math.min(1,(AMBIENCE_RADIUS-d)/(AMBIENCE_RADIUS-AMBIENCE_FULL));}
/** The seat race (stadiumSeatShare.ts): a friend who tapped my seat at the same instant keeps it (lower member id); I hop to the
 *  nearest free seat within BUMP_REACH m (else I stand up) and a short toast says so. */
export const BUMP_REACH=4;
export const SEAT_BUMP_TOAST={moved:'Someone sat there too! You shuffled along one seat.',stood:'Someone sat there too! Find another seat.'} as const;
/** QA Nov 14 2026: the stadium coaches stand on aisles, where a seat is always nearer than the coach's middle, so the Sit offer
 *  (with the arbiter's hysteresis) hid "Talk to Coach …" right next to them. Within TALK_FIRST m of a talkable islander the Sit
 *  offer steps aside (never while seated: Stand up always shows). */
export const TALK_FIRST=2.2;
export const sitYieldsToTalk=(seated:boolean,npcDistance:number|null)=>!seated&&npcDistance!==null&&npcDistance<TALK_FIRST;
const MOVE_KEYS=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'] as const;

/** phone: a coarse-pointer device (fewer fans); goal: a goal at the stadium while the match is near (Town plays the cheer). */
/** moved: the seat race moved me to `seat` (Town puts the player there, like press()); toast: a short note for the player. */
export function createStadiumSit(ports:{parent:T.Object3D;wake:()=>void;phone?:boolean;goal?:()=>void;moved?:(seat:Seat)=>void;toast?:(text:string)=>void}){
 const m=createSitMachine(),pose:TrickPose=npcSeatPose('bench');pose.w=0;
 let farSaved=0,near:Seat|null=null,view:ReturnType<typeof seatView>|null=null,sponsorAsked=false,wasOutside=true,sponsorRetry=retryGate(),promptSeated:boolean|null=null,promptLive=false;
 let dc=Infinity,live=false,sponsors:{setScreenSponsor:(on:boolean)=>void}|null=null,screenSponsor=true,looking=false;
 const stadPre=lagOn('stadpre');let preWanted=false,lastPX=NaN,lastPZ=NaN,lastPT=0,lastPre=-1,preT0=-1,preK=0,preMs=0,issuedAt=-1,ringGroup:T.Object3D|null=null,ringMat:T.Material|null=null,ringAt=-1,listed=false;
 const screen=createStadiumScreen(ports.parent,{home:BIB_COLOURS.stadium.home,away:BIB_COLOURS.stadium.away}),score:ScreenScore={home:'Red',away:'Blue',gold:0,blue:0,minute:0};
 const ball={x:0,z:0},look={x:0,y:0,z:0},want={x:0,y:0,z:0},me={x:0,z:0,h:0};let fovSaved=0;
 const crowd=createStadiumCrowd(ports.parent,!!ports.phone,stadPre),feed=createStadiumFeed(ports.parent,{phone:!!ports.phone,colours:{home:BIB_COLOURS.stadium.home,away:BIB_COLOURS.stadium.away}});let goals=-1,lastMs=-1,exhibition=true,barShown='',ambience=0;
 const cam=new T.PerspectiveCamera(),/* a camera: lookAt aims its -Z (an Object3D's would aim +Z, away from the pitch) */ camQ=new T.Quaternion(),camP=new T.Vector3(),v=new T.Vector3();
 const held=()=>sitHeld(m);
 return {
  get seated(){return held();},get phase(){return m.phase;},get seat(){return m.seat;},
  /** The seated pose (blended in and out with the camera), or undefined when standing. */
  trick():TrickPose|undefined{if(m.blend<=0)return undefined;pose.w=m.blend*m.blend*(3-2*m.blend);return pose;},
  get yaw(){return m.seat?.yaw??0;},
  /** stadium-fix11 (owner B): seated in the new bowl (a stadium2 seat view) the local player is not drawn once the camera is mostly there: the view is the sitter's own (no head in frame) */
  get hidesPlayer(){return m.blend>.6&&!!(view as {s2?:boolean}|null)?.s2;},
  /** In or beside the bowl on a raised surface: Town runs its HUD tick at HOT_HUD_MS here so the Sit prompt appears fast (one compare a frame). */
  get hot(){return dc<75&&me.h>.2;},
  /** Each frame (next to the ladder's prompt): what the prompt offers (null = nothing), the sponsor load and the gate count. canSit: on foot, on the ground,
   *  not falling, no menu. */
  want(x:number,z:number,height:number,canSit:boolean):{key:string;distance:number}|null{
   me.x=x;me.z=z;me.h=height;
   dc=Math.hypot(x-STADIUM.x,z-STADIUM.z);/* stadium-stands: the distance to the (switched) bowl's centre with the switch on too: the crowd, the screen's score, the feed and the goal cheers wake in the new bowl (their own radii / view gates) */
   // stadium-skybox (lag_stadium2): no sponsor ring, gate count or stadpre slices in the new bowl
   if(!STADIUM2){
   if(stadPre){const tn=performance.now();let closing=0;if(Number.isFinite(lastPX)){const dts=(tn-lastPT)/1000;if(dts>0&&dts<.5)closing=Math.max(0,(Math.hypot(lastPX-STADIUM.x,lastPZ-STADIUM.z)-dc)/dts);}lastPX=x;lastPZ=z;lastPT=tn;
    preWanted=dc<Math.max(CROWD_RADIUS,SPONSOR_LOAD_RADIUS)||tn-preAskedAt<STADPRE_ASK_MS||closing>0&&dc-closing*STADPRE_LEAD_S<CROWD_RADIUS;}
   if(!sponsorAsked&&(dc<SPONSOR_LOAD_RADIUS||stadPre&&preWanted)&&sponsorRetry.ready()){sponsorAsked=true;
    ensureStadiumSponsors(ports.parent,stadiumSponsorLayout()).then(s=>{if(stadPre){s.group.visible=false;ringGroup=s.group;ringMat=s.material;}s.group.position.set(STADIUM.x,STADIUM_BASE-.045,STADIUM.z);sponsors=s;screenSponsor=!live;s.setScreenSponsor(screenSponsor);ports.wake();}).catch(()=>{sponsorAsked=false;sponsorRetry.fail();});}
   const gate=inGate(x,z);if(gate&&wasOutside)countStadiumVisit();if(gate)wasOutside=false;else if(x>GATE_ARCH_X||dc>140)wasOutside=true;}
   if(held())return {key:SIT_KEY,distance:0};
   near=canSit&&(STADIUM2||dc<110)&&height>.2?nearestSeat(x,z,height,remoteSeatsTaken()):null;// phase 5: never a seat another player sits in
   return near?{key:SIT_KEY,distance:Math.hypot(near.x-x,near.z-z)}:null;
  },
  /** The prompt pressed: sit on the offered seat (returns it: Town moves the player there) or stand up (returns null). */
  press(reduced:boolean):Seat|null{
   if(held()){standUp(m,reduced);ports.wake();return null;}
   if(!near||!sitDown(m,near,reduced))return null;view=null;looking=false;ports.wake();return near;
  },
  /** Movement tick: while seated, holds the player (returns true); the stick, the keys, a ride or a move away get up. */
  holdPlayer(dt:number,input:{x:number;z:number;kick:boolean;juggle:boolean;shotPower?:number;charging?:boolean},keys:ReadonlySet<string>,o:{walk:boolean;x:number;z:number;reduced:boolean}){
   if(m.phase==='standing'){setMySeat(null);return false;}
   // The seat race: a friend who sat here at the same instant keeps it (stadiumSeatShare.ts); hop to the nearest free seat.
   if(held()&&m.seat&&seatLost()>=0){const was=m.seat,next=nearestSeat(was.x,was.z,was.y,remoteSeatsTaken(),BUMP_REACH);
    if(next&&next.id!==was.id){m.seat=next;view=null;looking=false;ports.moved?.(next);ports.toast?.(SEAT_BUMP_TOAST.moved);o={...o,x:next.x,z:next.z};}
    else{standUp(m,o.reduced);ports.toast?.(SEAT_BUMP_TOAST.stood);}
    ports.wake();}
   setMySeat(held()?m.seat:null);
   let push=Math.hypot(input.x,input.z);for(const k of MOVE_KEYS)if(keys.has(k))push=1;
   const away=!!m.seat&&Math.hypot(o.x-m.seat.x,o.z-m.seat.z)>.6;
   const hold=stepSit(m,dt,{push,walk:o.walk,away,reduced:o.reduced});
   if((m.phase as string)!=='standing')ports.wake();// the ease in / out needs frames
   if(hold){input.kick=input.juggle=false;input.shotPower=0;input.charging=false;}
   return hold;
  },
  /** Each frame (Town, next to want()): the stadium's match while it is awake (null = no match on / asleep). The big screen
   *  shows its score and minute near the stadium, the sponsor card otherwise; the stand view follows its ball. */
  match(e:StadiumMatch|null,nowMs:number,reduced=false){
   live=!!e;if(e){ball.x=e.ball.position.x;ball.z=e.ball.position.z;score.gold=e.sim.score.gold;score.blue=e.sim.score.blue;score.minute=screenMinute(e.sim.clock);
    exhibition=!(e.humans?.size)&&!e.puppet;score.exhibition=exhibition;
    const total=score.gold+score.blue;if(goals>=0&&total>goals&&dc<CROWD_RADIUS){crowd.cheer();ports.goal?.();}goals=total;}else goals=-1;
   // The crowd (stadiumCrowd.ts): near the stadium only; the fans round me clear while I am up in the stands.
   const dt=lastMs<0?0:Math.min(.1,Math.max(0,(nowMs-lastMs)/1000));lastMs=nowMs;
   // The crowd's shared mood (stadiumMood.ts: beat clock, chant cycle, excitement, the wave), read by the crowd and later the audio.
   // stadium-S1b F7: with lag_stadium2 the lower-deck crowd is drawn only when the bowl's inside is seen (inside / from the air)
   stepStadiumMood(dt,{live,exhibition,goals:score.gold+score.blue,ball:live?ball:null});
   if(e)score.clock=e.sim.clock;
   {const v=stadium2View(),cdc=v==='outside'||v==='away'?Infinity:dc;crowd.update(cdc,me.x,me.z,me.h>.2&&dc<110,dt,reduced,remoteSeatSpots());}
   ambience=live?ambienceLevel(me.x,me.z):0;
   if(sponsors&&screenSponsor===live){screenSponsor=!live;sponsors.setScreenSponsor(screenSponsor);}
   screen.update(live&&dc<SCREEN_RADIUS,live?score:null,nowMs);
  },
  /** Right before the main render (Town): the big screen's back face, the broadcast feed while a match is live and the back face is
   *  in view near the stadium, the static card otherwise (stadiumFeed.ts). tier = the heat tier. Desktop keeps the crowd and the
   *  flags in the broadcast picture (the tighter framing shows the far stand); phones hide them (heat). */
  // phones hide EVERY crowd block (Nov 30: since the 8-block split `crowd.mesh` was block 0 only and 7 blocks drew into the feed)
  feed(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,nowMs:number,tier:number,busy?:()=>boolean,grounded=true){return feed.update(renderer,scene,camera,nowMs,dc,live?ball:null,tier,ports.phone?[screen.mesh,...crowd.meshes,crowd.flags]:[screen.mesh],live?score:null,held(),busy,grounded);},
  /** stadpre (DARK; Town, every frame before the feed): one slice of the stadium's prebuild when wanted (see STADPRE_*). */
  pre(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,nowMs:number){
   if(!stadPre)return;const dt=lastPre<0?0:nowMs-lastPre;lastPre=nowMs;if(!preWanted||dt>STADPRE_CALM_MS&&dc>=CROWD_RADIUS)return;
   const s0=performance.now();if(preT0<0)preT0=s0;
   if(issuedAt<0||!crowd.opened){
    if(issuedAt<0){if(crowd.advance(STADPRE_SLICE_MS)){try{for(const o of [crowd.mesh,crowd.flags])if(o)renderer.compile(o,camera,scene);}catch{/* issued at first draw instead */}issuedAt=performance.now();}preK++;preMs+=performance.now()-s0;return;}
    if(programsLinked(renderer,[crowd.mesh?.material as T.Material,crowd.flags?.material as T.Material])||s0-issuedAt>STADPRE_LINK_CAP_MS){crowd.open();beacon(`sp:crowd n${crowd.count} ${Math.round(preMs)}ms k${preK} l${Math.round(s0-issuedAt)} t${Math.round(s0-preT0)}`);}
    return;}
   if(ringGroup){if(ringAt<0){try{renderer.compile(ringGroup,camera,scene);}catch{/* first draw */}ringAt=s0;return;}
    if(programsLinked(renderer,[ringMat])||s0-ringAt>STADPRE_LINK_CAP_MS){ringGroup.visible=true;beacon(`sp:ring l${Math.round(s0-ringAt)}`);ringGroup=null;ringMat=null;}return;}
   if(!listed){listed=feed.preList(scene);if(listed)beacon(`sp:list ${Math.round(s0-preT0)}`);}
  },
  get broadcast(){return feed;},
  /** Teardown: the crowd, both screen faces and the feed's render target. */
  dispose(){crowd.dispose();screen.dispose();feed.dispose();},
  /** A match is on at the stadium (the prompt says "Sit and watch"). */
  get live(){return live;},
  /** No human in the stadium match (an all-AI exhibition). */
  get exhibition(){return live&&exhibition;},
  /** The crowd loop's level (0 = silent): a match on and the player within AMBIENCE_RADIUS of the pitch. */
  get ambience(){return ambience;},
  get crowd(){return crowd;},
  /** The stadium's pitch bar (FieldPathCard): Exhibition vs Big match, written only on change. */
  bar(el:HTMLElement|null|undefined){if(!el)return;const t=stadiumBarText(live&&exhibition),key=t.tag+t.action;if(key===barShown)return;barShown=key;
   const tag=el.querySelector('[data-bar-tag]'),act=el.querySelector('[data-bar-action]');if(tag)tag.textContent=t.tag;if(act)act.textContent=t.action;el.setAttribute('aria-label',`${STADIUM_NAME}: ${t.action.toLowerCase()}`);},
  /** After the follow camera is placed: ease to the stand view and back. */
  applyCamera(camera:T.PerspectiveCamera,dt=1/60){
   // Heat: the stand view looks level across the island (the follow camera looks down on ~100 m of it), so the far plane comes in
   // to SEAT_FAR while seated: the far stands' backs and roofs hide what it cuts; without it ~900 draw calls (desktop) on screen.
   if(m.blend>.5){if(!farSaved){farSaved=camera.far;camera.far=(view as {s2?:boolean}|null)?.s2?S2_SEAT_FAR:SEAT_FAR;camera.updateProjectionMatrix();}}
   else if(farSaved){camera.far=farSaved;farSaved=0;camera.updateProjectionMatrix();}
   // Portrait phones (phase 3b): the FOV opens to PORTRAIT_FOV with the ease and comes back with it (restored exactly at 0).
   const portrait=camera.aspect<1;
   if(m.blend>0&&m.seat)view??=seatView(m.seat,portrait);const s2v=!!(view as {s2?:boolean}|null)?.s2;/* stadium-fix10: the new bowl's seats carry their own portrait lens + look (stadium2/standsSeats.ts) */
   if(m.blend>0&&portrait){if(!fovSaved)fovSaved=camera.fov;const k0=m.blend*m.blend*(3-2*m.blend),f=fovSaved+((s2v?((view as {fovP?:number}).fovP??PORTRAIT_FOV):PORTRAIT_FOV)-fovSaved)*k0;if(Math.abs(camera.fov-f)>.01){camera.fov=f;camera.updateProjectionMatrix();}}
   else if(fovSaved){camera.fov=fovSaved;fovSaved=0;camera.updateProjectionMatrix();}
   if(m.blend<=0||!m.seat)return;view??=seatView(m.seat,portrait);// portrait phone: the raised view (stadiumSeats SEAT_VIEW)
   const k=m.blend*m.blend*(3-2*m.blend);
   // Watching a match: the look point eases toward the ball (smooth, two multiplies a frame); otherwise the seat's pitch point.
   // Portrait: the framed look (portraitLook keeps the centre spot and the big screen in frame).
   if(portrait&&!s2v)portraitLook(view,m.seat,live?ball:null,camera.aspect,want);else if(portrait){followLook(view,live?ball:null,want);want.y=view.ly;}else{followLook(view,live?ball:null,want);want.y=view.ly;}
   if(!looking){look.x=want.x;look.y=want.y;look.z=want.z;looking=true;}else{const f=1-Math.exp(-FOLLOW_RATE*Math.min(dt,.1));look.x+=(want.x-look.x)*f;look.y+=(want.y-look.y)*f;look.z+=(want.z-look.z)*f;}
   camP.set(view.x,view.y,view.z);cam.position.copy(camP);cam.lookAt(v.set(look.x,look.y,look.z));camQ.copy(cam.quaternion);
   camera.position.lerp(camP,k);camera.quaternion.slerp(camQ,k);
  },
  /** Place the Sit / Stand up prompt (Town's placeEntryPrompt) over the seat. */
  prompt(el:HTMLButtonElement|null|undefined,show:boolean,camera:T.Camera,width:number,height:number,place:(el:HTMLElement,x:number,y:number)=>void,hide:(el:HTMLElement,hidden:boolean)=>void){
   if(!el)return;const seat=held()?m.seat:near;let hidden=!(show&&seat);
   if(!hidden&&seat){
    if(held()){place(el,width/2,height-150);}
    else{// the button hangs from its point (translate -50% / -100%): put that point above the player's head as well as the seat's, so it never covers the player
     v.set(seat.x,seat.y+1.7,seat.z).project(camera);hidden=v.z< -1||v.z>1;
     if(!hidden){const seatTop=(1-v.y)*height/2;v.set(me.x,me.h+PLAYER_HEAD,me.z).project(camera);const top=Math.min(seatTop,v.z>-1&&v.z<1?(1-v.y)*height/2-PROMPT_GAP:seatTop);
      place(el,T.MathUtils.clamp((v.x+1)*width/2,90,width-90),T.MathUtils.clamp(top,90,height-160));}}
    const seatedNow=held();if(seatedNow!==promptSeated||live!==promptLive){promptSeated=seatedNow;promptLive=live;const label=seatedNow?'Stand up':live?'Sit and watch':'Sit';el.textContent=label;el.setAttribute('aria-label',seatedNow?'Stand up':live?'Sit down and watch the match':'Sit down');}
   }
   if(el.hidden!==hidden)hide(el,hidden);
  },
 };
}
export type StadiumSit=ReturnType<typeof createStadiumSit>;
