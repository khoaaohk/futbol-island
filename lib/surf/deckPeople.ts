/**
 * TEACHERS ON THE SURF DECK, the bodies (Dec 25 2026): makes the four people of deckTalk.ts through the island's own people system (lib/graphics/islandNpcs.ts `add`: talk, tag,
 * thoughts, bubble, the bump that slides, asleep out of sight), one a picture when somebody comes near, and holds what only they do: Vasco balances on his board, Umi and Ziggy
 * swing their legs and turn the head to you, at night the deck's lamps light them. The ten-second drill on the second board is here too (rules: deckBalance.ts, its buttons:
 * components/surf/DeckDrill.tsx, fetched when you come close to Vasco). A chunk of its own, asked for by islandPlace.ts; nothing of it is in the first download.
 * Cost: 4 rigs of 4 draws each within 72 m (phone), like any islander, and one draw for the two boards. Poses move only within 30 m and stand still with reduced motion.
 */
import * as T from 'three';
import {POINT} from './islandArea';
import {swayAt,type Sway} from './islandSway';
import {LAMPS} from './islandLamps';
import {DECK_CAST,deckTalkers,type Hour} from './deckTalk';
import {BOARD_SPOT,DECK_SPOTS} from './deckSpots';
import {createBalance,stepBalance,DRILL_LINES,DRILL_REWARD_ID,HOLD,LEVELS,type Balance} from './deckBalance';
import {boardPose,BOARD,drillView,PLANK,plankGeometry,placePlank} from './deckBoards';
import {copyTrickPose,createTrickPose,type TrickPose} from '../graphics/trickPose';
import {createPointSurfers} from './pointSurfers';
import {WATER_UNIFORMS} from '../graphics/waterSurface';
import {multiplayerEnabled} from '../multiplayer/config';
import {comicTimeOverride} from '../graphics/comicLook';
import {readTimeOfDay} from '../town/fishing/timeOfDay';
import {EMOTE} from '../town/emoteReact';
import {npcDress} from '../town/beanLooks';
import {BD} from '../graphics/beanSkin';
import {createLearnCoins,LEARN_COINS_EARNED} from '../town/learnCoins';
import {creditOnce} from '../arcade/arcadeWallet';
import {tapHaptic} from '../town/haptics';
import {surfDrill} from '../analytics/surfWatch';
import type {SandPorts,SandSlot} from '../town/sandLazy';
import type {Visit} from './islandSeam';
import type {DrillHud} from '../../components/surf/DeckDrill';

const VASCO='surf-vasco',/** the paint table's colours: rgba from the shirt to the hat; one of them tells whether it was written again */COLOURS=BD.shape0*4,MARK=BD.body*4,WARM=[1,.66,.32] as const,ALIVE=30,/** m from Vasco: the buttons are fetched */CLOSE=9,SEEN_KEY='fi-surf-deck-v1';
const smooth=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=T.MathUtils.clamp;
const coins=createLearnCoins({creditOnce:(id,game,amount,reason)=>creditOnce(id,game,amount,reason),notify:detail=>{if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(LEARN_COINS_EARNED,{detail}));}});

export type DeckPeople=ReturnType<typeof createDeckPeople>;
export function createDeckPeople(o:{ports:SandPorts;slot:SandSlot;sway:Sway;place:T.Group;mat:T.Material;still:{readonly matches:boolean};/** the surf game */surf:()=>unknown}){
 const {ports,slot,sway,still}=o,npcs=ports.npcs!,hour=():Hour=>{const h=comicTimeOverride()??readTimeOfDay();return h==='night'||h==='sunset'?h:'day';};
 const talk=deckTalkers({now:()=>performance.now(),hour,floor:id=>{const s=DECK_SPOTS[id];return POINT.y+s.lift+(id===VASCO?PLANK.top:0)+swayAt(sway,POINT.x+s.x,POINT.z+s.z);},actions:{[VASCO]:[{label:'Try the balance board',go:()=>void start()}],'surf-keola':[{label:'Let’s go surfing',go:()=>void o.surf()}]}});
 type Entry=ReturnType<typeof npcs.add>;const queue=[...talk.npcs],made:Entry[]=[],by=new Map<string,Entry>(),rest=new Map<string,TrickPose>();
 /** The other players who are out surfing (pointSurfers.ts). */const surfers=multiplayerEnabled()?createPointSurfers({place:o.place,mat:o.mat,sway}):null;
 // --- the two boards: one geometry each way of lying, the deck's own paint
 const planks=[0,1].map(i=>{const m=new T.Mesh(plankGeometry(i),o.mat);m.name='surf-board-'+i;m.castShadow=true;m.matrixAutoUpdate=false;o.place.add(m);return m;}),tilts=[0,BOARD.rest];
 const lay=()=>{placePlank(planks[0],DECK_SPOTS[VASCO],tilts[0]);placePlank(planks[1],BOARD_SPOT,tilts[1]);};lay();
 const roots:T.Object3D[]=[];let t=Math.random()*9,lamp=-1,cheer=0,last=0;
 function make(){const d=queue.shift()!,e=npcs.add(d),k=npcDress(d),own=DECK_CAST.find(c=>c.id===d.id)!.dress;e.rig.setBeanLook({...k.look,...own.look},{...k.outfit,...own.outfit});made.push(e);by.set(d.id,e);roots.push(e.rig.root);
  if(d.id===VASCO){e.seat=boardPose(createTrickPose(),0,0,1/e.rig.profileScale);e.worker=true;}
  if(e.seat)rest.set(d.id,copyTrickPose(createTrickPose(),e.seat));lamp=-1;}
 /* The lamps' light on a body multiplies the paint itself (the bean's own table of colours, beanSkin.ts BD), a little warm, more near a lamp:
  * dark hair stays dark. (A glow added on top laid a veil over hair and skin.) A new face writes the plain colours again: then it is laid on again. */
 const paint=new Map<Entry,{row:Float32Array;plain:Float32Array;mark:number}>();
 function light(){const n=clamp((1-(WATER_UNIFORMS.uWaterNight.value as T.Vector3).y)/.225-1,0,1),same=n===lamp||Math.abs(n-lamp)<.02&&n>0&&n<1;if(same&&lamp===0)return;if(!same)lamp=n;
  for(const e of made){let r=paint.get(e);if(!r){let row:Float32Array|undefined;e.rig.root.traverse(m=>{row??=((m as T.Mesh).material as unknown as {beanUniforms?:{beanRowU:{value:Float32Array}}}|undefined)?.beanUniforms?.beanRowU.value;});if(!row||!row[MARK])continue;paint.set(e,r={row,plain:row.slice(0,COLOURS),mark:-1});}
   const fresh=r.row[MARK]!==r.mark;if(same&&!fresh)continue;if(fresh)r.plain.set(r.row.subarray(0,COLOURS));
   const s=DECK_SPOTS[e.id];let sum=0;for(const l of LAMPS)sum+=l.k/(1+1.05*((s.x-l.at[0])**2+(1.1-l.at[1])**2+(s.z-l.at[2])**2));const k=lamp*(.35+1.25*Math.min(1,sum*1.6));
   for(let i=0;i<COLOURS;i++)if((i&3)<3)r.row[i]=r.plain[i]*(1+k*WARM[i&3]);r.mark=r.row[MARK];}}
 /** Eyes to you when you are near, else round the sea. */
 const eyes=(e:Entry,p:{x:number;z:number},yaw:number,round:number,dt:number)=>{const s=e.seat!,near=e.distance<7,want=near?clamp(wrap(Math.atan2(p.x-e.position.x,p.z-e.position.z)-yaw),-1.15,1.15):Math.sin(t*.31+round)*.5+Math.sin(t*.13+round*2)*.25;s.headYaw+=(want-s.headYaw)*(1-Math.exp(-dt*(near?5:1.6)));};
 function live(dt:number,p:{x:number;z:number}){
  const v=by.get(VASCO);if(v?.seat&&v.distance<ALIVE){const own=Math.sin(t*1.25)*.34+Math.sin(t*2.17+1)*.2+Math.sin(t*.61+2)*.16,want=still.matches?0:cheer>0?0:own;tilts[0]+=(want-tilts[0])*(1-Math.exp(-dt*6));boardPose(v.seat,tilts[0],0,1/v.rig.profileScale,cheer>0&&!still.matches?Math.min(1,cheer*3):0);v.seatHeld=0;eyes(v,p,DECK_SPOTS[VASCO].yaw,1,dt);}
  for(const [id,swing] of [['surf-umi',.09],['surf-ziggy',.17]] as const){const e=by.get(id),r=rest.get(id);if(!e?.seat||!r||e.distance>=ALIVE)continue;
   if(!still.matches){const w=id==='surf-ziggy'?3.4:1.5;for(let i=0;i<2;i++){const a=Math.sin(t*w+i*Math.PI*(id==='surf-ziggy'?1:.82));e.seat.legs[i].z=r.legs[i].z+a*swing;e.seat.legs[i].y=r.legs[i].y+(1-Math.cos(a))*swing*.6;}e.seat.torsoPitch=r.torsoPitch+Math.sin(t*1.1+swing*9)*.018;}
   e.seatHeld=0;eyes(e,p,DECK_SPOTS[id].yaw,swing*30,still.matches?1:dt);}}
 // --- the drill
 let phase:'off'|'in'|'ready'|'run'|'won'|'fell'|'out'='off',u=0,hud:DrillHud|null=null,game:Balance|null=null,level=1,after=0,seed=Date.now()%9973,from={x:0,z:0},fromYaw=0,gone=false,starting=false,quit=false,wait=0,css:HTMLStyleElement|null=null,wins=0,tilt=0,sink=0,/* where you fell to: -1 | 1 */side=1;
 const pose=createTrickPose(),view={p:new T.Vector3(),look:new T.Vector3()},cam=new T.PerspectiveCamera(),hand={v:0},rnd=(l:readonly string[],n:number)=>l[n%l.length];let falls=0;
 type Hud=typeof import('../../components/surf/DeckDrill');let hudCode:Promise<Hud|null>|null=null;const fetchHud=()=>hudCode??=import('../../components/surf/DeckDrill').then(m=>m,()=>{hudCode=null;return null;});
 async function start(){if(phase!=='off'||starting||gone||!ports.sea)return;starting=true;const m=await fetchHud();starting=false;if(gone||!m)return;
  const at=ports.sea.at,body=ports.people?.()[0];/* a slow line, and you have walked on: then not */if(Math.hypot(at.x-POINT.x-BOARD_SPOT.x,at.z-POINT.z-BOARD_SPOT.z)>10)return;ports.walk?.();wait=0;from={x:at.x,z:at.z};fromYaw=body?.rotation.y??0;phase='in';u=0;quit=false;surfDrill();slot.i=1;ports.onOpen();level=1;wins=0;sink=0;hand.v=0;
  document.querySelector('.town-app')?.classList.add('room-inpage-inside');css=document.createElement('style');css.textContent='.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]),.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]) *{visibility:hidden!important}';document.head.appendChild(css);
  hud=m.mountDrill({hold:HOLD,push:v=>{hand.v=v;if(v&&phase==='ready')begin();},again,leave,lines:DRILL_LINES});hud.show('in');ports.sea.wake();}
 function begin(){game=createBalance(++seed,level);game.tilt=tilt;phase='run';after=0;hud?.show('run');}
 function again(){if(phase!=='won'&&phase!=='fell')return;hand.v=0;game=null;phase='ready';after=0;hud?.show('ready');}
 function leave(){if(phase==='off'||phase==='out')return;if(phase==='in'&&!gone){quit=true;/* Done on the way in: answered as soon as you stand there */return;}from={x:ports.sea!.at.x,z:ports.sea!.at.z};phase='out';u=1;hand.v=0;slot.i=false;hud?.close();hud=null;document.querySelector('.town-app')?.classList.remove('room-inpage-inside');css?.remove();css=null;}
 function end(kind:'won'|'fell'){phase=kind;after=0;tapHaptic();
  if(kind==='fell'){side=Math.sign(tilt)||1;hud?.show('fell',rnd(DRILL_LINES.fell,falls++));return;}
  surfDrill(true);wins++;if(level<LEVELS)level++;cheer=2.2;npcs.react(VASCO,EMOTE.Cheer,still.matches);const line=rnd(DRILL_LINES.won,wins+seed-1);hud?.show('won',line);void coins.pay('explore',DRILL_REWARD_ID,'Ten seconds on the balance board').then(n=>{if(n>0)hud?.paid(n);});}
 /** After Town has placed the player and the camera, before the picture. */
 function drill(dt:number){const sea=ports.sea!,body=ports.people?.()[0],cut=still.matches;if(phase==='in'){wait+=dt;u=Math.min(1,u+(hud&&(!ports.fly?.()||wait>3)/* down from the air first */?dt/(cut?.01:.75):0));if(u>=1){phase='ready';hud?.show('ready');if(quit)leave();}}else if(phase==='out'){u=Math.max(0,u-dt/(cut?.01:.55));if(u<=0){phase='off';slot.t=undefined;return;}}
  after+=dt;const w=smooth(u);
  /* the board under your feet */
  if(phase==='run'&&game){stepBalance(game,dt,hand.v);tilt=game.tilt;hud?.set(tilt,game.held);if(game.phase!=='run')end(game.phase);}
  else if(phase==='ready'){tilt+=((cut?0:Math.sin(t*1.3)*.16)-tilt)*(1-Math.exp(-dt*4));hud?.set(tilt,0);}
  else if(phase==='won'){tilt+=(0-tilt)*(1-Math.exp(-dt*5));hud?.set(tilt,HOLD);}
  else if(phase==='out')tilt+=(BOARD.rest-tilt)*(1-Math.exp(-dt*8));
  sink+=((phase==='fell'||phase==='out'?1:0)-sink)*(1-Math.exp(-dt*9));if(phase==='in')tilt=BOARD.rest*(1-w);tilts[1]=tilt;
  /* after a fall one step to the low side, and a hop back onto the board */const fall=phase==='fell'||phase==='ready'?sink*.7*side:0;
  if(body){const s=body.scale.y||1,up=w*(1-sink),bx=POINT.x+BOARD_SPOT.x,bz=POINT.z+BOARD_SPOT.z,sin=Math.sin(BOARD_SPOT.yaw),cos=Math.cos(BOARD_SPOT.yaw);
   boardPose(pose,phase==='fell'?tilt*(1-sink):tilt,PLANK.top*up/s,1/s,phase==='won'&&!cut?smooth(Math.min(after*4,(2-after)*2)):0);pose.w=phase==='fell'?1-.55*sink:w*(phase==='out'?1-sink:1);slot.t=pose;
   /* on the way: from where you stood to the board; at the end one step to the front, where nothing stands */
   const out=phase==='out',x=out?from.x+(bx+sin*1.15-from.x)*(1-w):from.x+(bx-from.x)*w+cos*fall,z=out?from.z+(bz+cos*1.15-from.z)*(1-w):from.z+(bz-from.z)*w-sin*fall;
   for(const q of [sea.at,sea.prev,sea.seen]){q.x=x;q.z=z;}sea.v.x=sea.v.z=0;body.position.x=x;body.position.z=z;body.rotation.y=out?BOARD_SPOT.yaw:fromYaw+wrap(BOARD_SPOT.yaw-fromYaw)*w;}
  for(const e of made)if(e.label.visible)e.label.material.opacity=0;/* no name tag in the lesson's picture; it eases back by itself */
  const c=ports.camera;drillView(c.aspect,c.fov,view,fall);cam.position.copy(view.p);cam.lookAt(view.look);c.position.lerp(view.p,w);c.quaternion.slerp(cam.quaternion,w);sea.wake();}
 return {
  /** Every picture while you are near the deck (islandPlace.ts). `true` = you are on the board: no prompt now. */
  tick(c:{x:number;z:number;distance:number}):boolean{const now=performance.now(),dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;if(gone)return false;surfers?.tidy();if(queue.length){make();return false;}t+=dt;if(cheer>0)cheer-=dt;light();
   const vx=c.x-POINT.x-DECK_SPOTS[VASCO].x,vz=c.z-POINT.z-DECK_SPOTS[VASCO].z;if(!hudCode&&vx*vx+vz*vz<CLOSE*CLOSE)void fetchHud();
   if(c.distance<ALIVE+12){live(dt,c);if(phase!=='off')drill(dt);lay();}return phase!=='off';},
  start,surfers,/** the people and boards, for the pictures that must not show them */roots,get ready(){return queue.length===0;},get phase(){return phase;},hand,get board(){return {tilt,held:game?.held??0,level,wins};},
  /** Back from the waves. */surfed(v:Visit|null){let first=false;if(v&&v.rides>0)try{first=!localStorage.getItem(SEEN_KEY);localStorage.setItem(SEEN_KEY,'1');}catch{/* private browsing */}talk.surfed(v,first);},
  dispose(){gone=true;surfers?.dispose();if(phase!=='off'&&phase!=='out')leave();phase='off';slot.t=undefined;for(const p of planks){p.removeFromParent();p.geometry.dispose();}}};
}
export const DECK_IDS=DECK_CAST.map(c=>c.id);
