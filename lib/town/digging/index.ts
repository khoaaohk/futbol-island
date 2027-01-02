/**
 * Digging with the shovel (owner, Jan 1 2027; ?hands=1). The one entry point. Load it lazily, only with the switch on, and mount it once:
 *
 *   const {createDigging}=await import('@/lib/town/digging');
 *   const digging=createDigging({scene, player:{root:player.root,hands:player.handPositions}, ground:jobFloor,
 *     obstacles:[...world.obstacles,...world.buildings], paved:[...world.surfaceAreas,...world.roads], assets:world.assets,
 *     pose:(kind,at,how)=>{jobMoves.start(kind,jobPlayer(),at,jobFloor,reduced,jobBallNow(),false,how);wakeLoop();},
 *     posing:()=>jobMoves.now, canStand:canStandJob, busy:()=>jobMoves.busy||jobMoves.kicking||!!jobs.run, reduced:()=>reduced,
 *     wallet:{gather:id=>islandMarket.gather(id), room:()=>BASKET_LIMIT-basketCount(islandMarket.read()),
 *             credit:(id,coins,reason)=>{void islandJobWallet.credit(id,coins,reason);}},
 *     cue:propCue, haptic:tapHaptic, quiet:()=>conductor.on&&conductor.quiet});
 *
 * What Town does with it:
 *  1. Tick, AFTER player.update / player.root is placed (where jobs.holdProps is called): `digging.update(dt,location.x,location.z,yaw,onFoot)`.
 *     It returns true while something of it moves (keep the loop awake). onFoot: walking, outside, no room or menu.
 *  2. The pose hook: the line that calls jobMoves.update(dt, jobPlayer(), jobFloor, heldPose(...)) must also run while `digging.held()` is
 *     not null or a dig runs (jobMoves.posing covers the dig), with `heldPose(...) ?? digging.held()` as the held pose: that is the shovel on
 *     the shoulder. Nothing else: the dig is a one-shot job pose ('dig', 'digshort', 'digshow', 'digdone'), the step up to the mark
 *     is jobMoves' own `stand`, the ball is set aside by it, and the camera is not touched.
 *  3. A few times a second: handTool().setReach({...rod half, ...digging.reach()}) gives {shovel}: true only with a mark that waits
 *     within DIG.reach of a player on foot. Use walks there and digs; after it the shovel goes over the shoulder, behind the back and is gone.
 *     `view` (the camera's heading, rad): while the find is lifted the drawn body turns until the camera sees it beside the cap, and back. Only
 *     player.root's drawn place and turn change, after Town has set them; location and the player's own heading stay.
 *  4. Swimming, rides, rooms: a dig that loses its pose, or a player no longer on foot, ends it by itself and the mark comes back.
 * It listens to handTool().onUse itself and sets busy itself. A tap anywhere (or Space / E / Enter) skips, after the first dig ever.
 * Notes go to the beach finds' toast (BeachcombHud, already mounted) unless `say` is given.
 *
 * Heat: an island's marks are worked out when the player comes within 240 m, at most 2 ms a frame; then one draw for the marks near you, one
 * for the sparkles while one shines, one for a held shovel, and during a dig four small meshes more. Far from them: a few box tests.
 */
import * as T from 'three';
import {beachWorld} from '../../graphics/beachFinds';
import {zoneCandidates,spotOk,localBeachDay,beachStore,type BeachCandidate,type BeachIsland} from '../beachcombing';
import type {Obstacle} from '../simulation';
import {handTool,type HandToolStore} from '../handTool';
import type {DigPose,JobPose,JobPoseKind} from '../jobs/jobMoves';
import {createDigMarks,digMaterial} from '../../graphics/digMarks';
import {shovelGeometry,findGeometry,holeGeometry,heapGeometry,createCrumbs,CRUMBS,FIND_GRIP,FIND_SCALE} from '../../graphics/digModels';
import {BEATS,DIG_SECONDS,findLean,findSize,graspAt,holdFind,leave,liftFeet,shrinks,turnAt,turnBody,turnFor,turnFrom,SEEN,SEEN_ENOUGH,HEAP,HOLE,RIG_SCALE,STAND,lineAt,registerDigPoses,shovelLine} from './digPose';
import {DIG,FULL_NOTE,digHeight,digRunId,dugToday,foundNote,isleMarks,isleZones,readDig,recordDig,sandHeight,writeDig,type DigNote,type DigSave,type DigSpot,type Thing} from './digRules';
import {GRASS_ZONES,grassSpots,lieHeight} from './digGrass';
import {digFindById} from './digFinds';
import {digThings,type DigAsset} from './digThings';

type Pt={x:number;z:number};type Rect=Pt&{w:number;d:number;kind?:string};
export type DigPorts={
 scene:T.Object3D;player:{root:T.Object3D;hands:(l:T.Vector3,r:T.Vector3)=>void};
 obstacles:readonly Obstacle[];paved:readonly Rect[];assets?:readonly DigAsset[];
 /** starts a one-shot job pose at `at`; `how`: the feet go to `stand` in `lead` seconds first */
 pose:(kind:JobPoseKind,at:Pt|null,how?:{stand:Pt;lean:number;lead:number})=>void;
 /** jobMoves.now: the pose that plays and its progress */
 posing:()=>{kind:JobPoseKind;k:number}|null;
 wallet:{gather:(id:string)=>number;room:()=>number;credit:(id:string,coins:number,reason:string)=>void};
 /** the walked height (jobFloor); only to refuse a stand on a ledge */
 ground?:(x:number,z:number)=>number;canStand?:(x:number,z:number)=>boolean;
 /** where the camera looks (heading, rad); without it: the way the player came */
 view?:()=>number;
 busy?:()=>boolean;reduced?:()=>boolean;quiet?:()=>boolean;say?:(n:DigNote)=>void;cue?:(kind:string)=>void;haptic?:()=>void;
 save?:{read:()=>string|null;write:(v:string)=>void};now?:()=>number;tool?:HandToolStore;
};
const ISLES:readonly BeachIsland[]=['main','cay','summit'],NEAR_BUILD=240,CHECK_MS=2,ROLLERS=8,STOW_S=.32,LEAD_SPEED=2.75;
const SIDES=[SEEN,-SEEN,.35,-.35,0,1,-1,1.6,-1.6,2.3,-2.3,Math.PI] as const;
type Isle={id:BeachIsland;box:[number,number,number,number];zone:number;at:number;list:BeachCandidate[]|null;ok:BeachCandidate[];valid:Record<string,BeachCandidate[]>;ready:boolean;day:string;spots:DigSpot[]};
type Dig={kind:DigPose;spot:DigSpot|null;grass:boolean;/** the hole */x:number;z:number;k:number;seen:boolean;wait:number;given:boolean;opened:boolean;loaded:number;thrown:number;rolled:boolean;/** the one before, when a tap skipped */skipped:boolean;/** how open and how high when it was skipped */open0:number;heap0:number;/** the size of the find and the place on the shovel that stays put while they shrink after a skip (-1: no shovel) */find0:number;keep:number;/** the way the player came; how far the body turns for the camera (rad, null = not yet known), and the step it is at */came:number;turn:number|null;step:number;first:boolean};
export function createDigging(ports:DigPorts){
 registerDigPoses();const now=ports.now??(()=>Date.now()),tool=ports.tool??handTool(),reducedNow=()=>!!ports.reduced?.(),say=ports.say??((n:DigNote)=>beachStore.note(n));
 const mat=digMaterial(),/* what goes INTO the ground keeps its real depth: with the marks' offset the buried blade shone through the sand */body=digMaterial();body.polygonOffset=false;const marks=createDigMarks(mat,sandHeight),root=marks.root;ports.scene.add(root);
 const world=beachWorld(ports.obstacles,ports.paved);let things:Thing[]|null=null;
 let save:DigSave=ports.save?readDig(now(),ports.save.read):readDig(now()),day=localBeachDay(now()),dayClock=0;
 const persist=(s:DigSave)=>{save=s;if(ports.save)writeDig(s,ports.save.write);else writeDig(s);};
 const grow=(b:Isle['box'],c:Pt)=>{b[0]=Math.min(b[0],c.x);b[1]=Math.max(b[1],c.x);b[2]=Math.min(b[2],c.z);b[3]=Math.max(b[3],c.z);};
 const isles:Isle[]=ISLES.map(id=>{const b:[number,number,number,number]=[1e9,-1e9,1e9,-1e9];for(const z of isleZones(id))for(const c of zoneCandidates(z))grow(b,c);for(const g of GRASS_ZONES)if(g.island===id)for(const c of grassSpots(g.id))grow(b,c);
  return {id,box:b,zone:0,at:0,list:null,ok:[],valid:{},ready:false,day:'',spots:[]};});
 const away=(b:Isle['box'],x:number,z:number)=>Math.hypot(Math.max(0,b[0]-x,x-b[1]),Math.max(0,b[2]-z,z-b[3]));
 /** A slice of an island's spot checks; then its marks. */
 function step(i:Isle){const zones=isleZones(i.id);
  if(i.zone<zones.length){const z=zones[i.zone];i.list??=zoneCandidates(z);const t=performance.now();while(i.at<i.list.length){const c=i.list[i.at++];if(spotOk(c,world))i.ok.push(c);if(i.at%8===0&&performance.now()-t>CHECK_MS)return;}
   i.valid[z.id]=i.ok;i.ok=[];i.list=null;i.at=0;i.zone++;return;}
  for(const g of GRASS_ZONES)if(g.island===i.id)i.valid[g.id]=grassSpots(g.id);i.ready=true;lay(i);}
 function lay(i:Isle){i.day=day;i.spots=isleMarks(day,i.id,i.valid,things??=digThings(ports.assets));marks.build(i.id,i.spots,dugToday(save,now()));}

 // ---- The things of a dig: made the first time the shovel is taken
 let kit:ReturnType<typeof makeKit>|null=null;
 function makeKit(){const mesh=(g:T.BufferGeometry,name:string,own=body)=>{const m=new T.Mesh(g,own);m.name=name;m.visible=false;m.castShadow=m.receiveShadow=false;root.add(m);return m;};
  const shovel=mesh(shovelGeometry(),'dig-shovel');shovel.matrixAutoUpdate=false;const crumbs=createCrumbs(mat);root.add(crumbs.mesh);
  return {shovel,hole:mesh(holeGeometry(),'dig-hole',mat),heap:mesh(heapGeometry(),'dig-heap'),/** hole and heap in sand, in earth (made at the first dig in grass) */grounds:null as null|[T.BufferGeometry,T.BufferGeometry,T.BufferGeometry,T.BufferGeometry],find:null as T.Mesh|null,mesh,crumbs};}
 /** The drawn ground round the hole: a mark's own measured lawn, else the lie of the land. */
 const level=(x:number,z:number)=>dig?.spot?.lie&&Math.hypot(x-dig.x,z-dig.z)<1.6?lieHeight({x:dig.x,z:dig.z,lie:dig.spot.lie},x,z):digHeight(x,z);
 function soil(earth:boolean){const K=kit!;if(earth&&!K.grounds)K.grounds=[K.hole.geometry,K.heap.geometry,holeGeometry(true),heapGeometry(true)];if(K.grounds){K.hole.geometry=K.grounds[earth?2:0];K.heap.geometry=K.grounds[earth?3:1];}K.crumbs.ground(earth);}
 const line=shovelLine(),crumb=Array.from({length:CRUMBS},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,floor:0,life:0,size:0}));/** 0 in the hand, 1 behind the back and gone */let stow=1;let riding=false,pace=1,ride=0,flying=0;
 const X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),O=new T.Vector3(),m4=new T.Matrix4(),handL=new T.Vector3(),handR=new T.Vector3(),q0=new T.Quaternion(),UP=new T.Vector3(0,1,0),SIDE=new T.Vector3(1,0,0),last=new T.Matrix4(),qA=new T.Quaternion(),sA=new T.Vector3(),turned:[number,number,number]=[0,0,0];
 const grab:[number,number,number,number]=[0,0,0,0];
 /** The shovel on its keyed line, in the player's own space. */
 function drawShovel(kind:DigPose,k:number){const s=kit!.shovel,hid=k>0&&kind!=='digcarry'?0:stow;if(hid>0)lineAt('digstow',hid,line);else lineAt(kind,k,line);Y.set(line.u[0],line.u[1],line.u[2]);Z.set(0,.6,.8).addScaledVector(Y,-(Y.y*.6+Y.z*.8)).normalize();X.crossVectors(Y,Z);m4.makeBasis(X,Y,Z).setPosition(line.t[0],line.t[1],line.t[2]);
  ports.player.root.updateWorldMatrix(true,false);s.matrix.multiplyMatrices(ports.player.root.matrixWorld,m4);
  if(hid>.55)s.matrix.multiply(m4.makeScale(1,1,1).scale(sA.setScalar(1-ease((hid-.55)/.45)*.98)));
  s.matrixWorldNeedsUpdate=true;s.visible=true;}
 /** After a skip: it shrinks away where it was, round the hand that holds it, or into the sand it stands in. */
 function dropShovel(d:Dig){const s=kit!.shovel,q=d.keep<0?0:shrinks(d.kind,d.k);s.visible=q>.02;if(s.visible){s.matrix.copy(last).multiply(m4.makeScale(q,q,q).setPosition(0,d.keep*(1-q),0));s.matrixWorldNeedsUpdate=true;}}
 /** The drawn body turns to the camera while the find is up (digPose turnBody); Town puts it back every frame. */
 function turnPlayer(d:Dig){const R=ports.player.root;if(d.turn===null&&d.seen&&d.k>=turnFrom(d.kind))d.turn=turnFor(player.yaw,ports.view?.()??d.came);const a=d.turn??0;if(d.seen)d.step=a?turnAt(d.kind,d.k):0;liftFeet(d.step,a);if(d.step<=0)return;
  turnBody(d.step,a,turned);const k=RIG_SCALE,sn=Math.sin(player.yaw),cs=Math.cos(player.yaw);R.position.x+=(turned[0]*cs+turned[1]*sn)*k;R.position.z+=(turned[1]*cs-turned[0]*sn)*k;R.rotation.y=player.yaw+turned[2];}
 const ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
 const lie=(m:T.Object3D,x:number,z:number)=>{m.position.set(x,level(x,z)+.03,z);O.set(level(x-.4,z)-level(x+.4,z),.8,level(x,z-.4)-level(x,z+.4)).normalize();m.quaternion.setFromUnitVectors(UP,O);};
 /** Sand on the blade from the moment it breaks out of the ground: it rides up with it and flies off while the blade still swings. */
 function load(){riding=true;ride=0;flying=0;for(let i=0;i<CRUMBS;i++){const c=crumb[i];c.life=1;c.size=.03+(i*7%5)*.011;}}
 function fling(yaw:number,x:number,z:number){if(!riding)return;riding=false;flying=CRUMBS;const sn=Math.sin(yaw),cs=Math.cos(yaw);for(let i=0;i<CRUMBS;i++){const c=crumb[i],q=i*2.4,w=.26*Math.sqrt((i+.5)/CRUMBS),a=(HEAP.x-HOLE.x)*RIG_SCALE+Math.cos(q)*w,b=(HEAP.z-HOLE.z)*RIG_SCALE+Math.sin(q)*w,tx=x+a*cs+b*sn,tz=z-a*sn+b*cs;/* a low arc sideways that ends on the heap */
   c.vy=.25+(i%6)*.13;c.floor=level(tx,tz)+.05;const fall=(c.vy+Math.sqrt(Math.max(0,c.vy*c.vy+19.6*(c.y-c.floor))))/9.8;c.vx=(tx-c.x)/fall;c.vz=(tz-c.z)/fall;}}
 /** A few crumbs that roll into the hole in front of the heap when the blade sweeps it. */
 function roll(d:Dig,seconds:number){if(riding)return;const hx=kit!.heap.position.x,hz=kit!.heap.position.z,dx=d.x-hx,dz=d.z-hz;flying=CRUMBS;for(let i=0;i<CRUMBS;i++){const c=crumb[i];c.life=i<ROLLERS?1:0;if(i>=ROLLERS)continue;const side=((i*5%ROLLERS)/(ROLLERS-1)-.5)*.5,at=.25+(i%3)*.12,go=seconds*(.8+(i%4)*.18);
   c.size=.022+(i%3)*.008;c.x=hx+dx*at-dz*side;c.z=hz+dz*at+dx*side;c.y=level(c.x,c.z)+.07;c.vx=(dx*(1.02-at)+dz*side*.7)/go;c.vz=(dz*(1.02-at)-dx*side*.7)/go;c.vy=4.9*go*.8;c.floor=level(c.x+c.vx*go,c.z+c.vz*go)+.03;}}
 function crumbsTick(dt:number){const K=kit!;if(!riding&&!flying){if(K.crumbs.mesh.visible)K.crumbs.mesh.visible=false;return;}let alive=0;ride+=dt;
  for(let i=0;i<CRUMBS;i++){const c=crumb[i];if(riding){O.set(((i%5)-2)*.036,.06+(i%4)*.055,.03+(i%3)*.022).applyMatrix4(K.shovel.matrix);c.x=O.x;c.y=O.y;c.z=O.z;alive++;}
   else if(c.life>0){c.vy-=9.8*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;if(c.y<c.floor){c.y=c.floor;c.vx=c.vy=c.vz=0;c.life-=dt*4;}if(c.life>0)alive++;}
   K.crumbs.place(i,c.x,c.y,c.z,c.size*Math.max(0,Math.min(1,riding?ride/.07:c.life)),i+c.y*3);}
  if(!riding)flying=alive;K.crumbs.mesh.visible=alive>0;K.crumbs.commit();}

 // ---- A dig
 let dig:Dig|null=null;const player={x:0,z:0,yaw:0,onFoot:false};
 const markNear=(x:number,z:number,r:number):{spot:DigSpot;distance:number}|null=>{let best:DigSpot|null=null,d=r;const taken=dugToday(save,now());for(const i of isles)for(const s of i.spots){const e=Math.hypot(s.x-x,s.z-z);if(e<d&&!taken.includes(s.key)){d=e;best=s;}}return best?{spot:best,distance:d}:null;};
 /** Where the feet go: STAND from the mark on the side the player comes from, else the nearest clear side. */
 function standFor(s:Pt):Pt{const dx=player.x-s.x,dz=player.z-s.z,base=Math.hypot(dx,dz)>.25?Math.atan2(dx,dz):player.yaw+Math.PI;
  /* a little to the side first: seen from behind, the player's own back hid the hole; and first of all where the camera sees what is lifted */
  const cam=ports.view?.()??base+Math.PI,seen=(a:number)=>Math.abs(Math.atan2(Math.sin(base+a+Math.PI-cam),Math.cos(base+a+Math.PI-cam)))>=SEEN_ENOUGH;
  for(let pass=0;pass<2;pass++)for(const a of SIDES){if(!pass&&(Math.abs(a)>1||!seen(a)))continue;const p={x:s.x+Math.sin(base+a)*STAND,z:s.z+Math.cos(base+a)*STAND};if((!ports.canStand||ports.canStand(p.x,p.z))&&!world.blocked(p.x,p.z,.3))return p;}
  return {x:s.x+Math.sin(base)*STAND,z:s.z+Math.cos(base)*STAND};}
 function start(){
  if(dig||!player.onFoot||ports.busy?.())return false;const spot=markNear(player.x,player.z,DIG.reach)?.spot;if(!spot)return false;
  // Full basket: no four seconds of work for nothing; the mark waits.
  if(!digFindById(spot.find)!.purse&&ports.wallet.room()<=0){say(FULL_NOTE);ports.pose('headshake',spot);return false;}
  kit??=makeKit();const stand=standFor(spot),kind:DigPose=reducedNow()?'digshort':'dig',go=Math.hypot(stand.x-player.x,stand.z-player.z);
  holdFind(FIND_GRIP[digFindById(spot.find)!.shape],FIND_SCALE);soil(!!spot.lie);dig={kind,spot,grass:!!spot.lie,x:spot.x,z:spot.z,k:0,seen:false,wait:0,given:false,opened:false,loaded:0,thrown:0,rolled:false,skipped:false,open0:0,heap0:0,find0:0,keep:-1,came:Math.hypot(spot.x-player.x,spot.z-player.z)>.25?Math.atan2(spot.x-player.x,spot.z-player.z):player.yaw,turn:null,step:0,first:!save.tip};
  tool.setBusy(true);ports.haptic?.();ports.pose(kind,{x:spot.x,z:spot.z},{stand,lean:0,lead:Math.max(.05,Math.min(1.6,go/LEAD_SPEED))});listen(true);return true;}
 /** The thing is out: into the basket or the purse, into the book, its name on the screen. */
 function give(d:Dig){d.given=true;const s=d.spot!,f=digFindById(s.find)!,t=now();
  if(!f.purse&&ports.wallet.gather(f.id)<1){say(FULL_NOTE);d.spot=null;marks.show(s.key,true);return;}
  persist({...recordDig(save,s.key,f.id,t),tip:true});if(f.purse)ports.wallet.credit(digRunId(localBeachDay(t),s.key),f.value,'Dug up · '+f.name);
  ports.cue?.('pick');ports.haptic?.();say(foundNote(f,d.first,d.grass));}
 function end(){const d=dig;if(!d)return;dig=null;liftFeet(0,0);if(d.skipped){/* it is gone already */stow=1;if(kit)kit.shovel.visible=false;}listen(false);if(d.spot&&!d.given)marks.show(d.spot.key,true);riding=false;if(kit){kit.hole.visible=kit.heap.visible=false;if(kit.find){kit.find.visible=false;}}/* the work is done: the hands are free again, the shovel goes behind the back (update) */tool.setBusy(false);}
 /** A tap after the first dig ever: straight to the thing over the head; once that is shown, straight to the end. The shovel and the find shrink away
  *  where they are. With the thing already on its way up, or put away and only the hole to fill (about a second), the work goes on. */
 function skip(){const d=dig;if(!d||d.first||!d.seen||d.kind==='digdone')return;const b=BEATS[d.kind]!,show=!!d.spot&&!d.given;if(show?d.kind==='digshow'||d.k>=b.glint:d.k>=b.gone||d.kind==='digshow'&&d.k<b.away)return;
  if(kit){last.copy(kit.shovel.matrix);d.keep=kit.shovel.visible?graspAt(d.kind,d.k,grab)?0:line.s1:-1;d.find0=kit.find?.visible?kit.find.scale.x/FIND_SCALE:0;d.open0=kit.hole.visible?kit.hole.scale.x:0;d.heap0=kit.heap.visible?kit.heap.scale.x:0;
   /* the sand on the blade falls */if(riding){flying=CRUMBS;for(let i=0;i<CRUMBS;i++){const c=crumb[i];c.vx=c.vy=c.vz=0;c.floor=level(c.x,c.z)+.03;}}}
  ports.player.hands(handL,handR);ports.player.root.worldToLocal(handL);ports.player.root.worldToLocal(handR);leave(d.find0,d.step,reducedNow()?.2:.14,handL,handR);riding=false;d.kind=show?'digshow':'digdone';d.skipped=true;d.k=0;d.seen=false;d.wait=0;ports.pose(d.kind,null);}
 // The listeners live only while a dig runs. A tap: short and still (a finger that turns the camera does not skip).
 let down:{x:number;y:number;t:number;id:number}|null=null,ears=false;
 const onDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId};},onUp=(e:PointerEvent)=>{const d=down;if(!d||d.id!==e.pointerId)return;down=null;if(e.timeStamp-d.t<260&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<12)skip();};
 const onKey=(e:KeyboardEvent)=>{if(!e.repeat&&(e.key===' '||e.key==='Enter'||e.key.toLowerCase()==='e'))skip();};
 function listen(on:boolean){if(on===ears||typeof window==='undefined')return;ears=on;down=null;const f=on?'addEventListener':'removeEventListener';window[f]('pointerdown',onDown as EventListener);window[f]('pointerup',onUp as EventListener);window[f]('keydown',onKey as EventListener);}
 const off=tool.onUse(t=>{if(t==='shovel')start();});
 /** The middle of the two hands, into O; how far a find leans there. */
 const between=()=>{ports.player.hands(handL,handR);O.addVectors(handL,handR).multiplyScalar(.5);return findLean((O.y-ports.player.root.position.y)/RIG_SCALE);};
 /** The find with its grip at O. */
 const put=(F:T.Mesh,hold:readonly number[],size:number,lean:number)=>{q0.setFromAxisAngle(UP,ports.player.root.rotation.y);qA.setFromAxisAngle(SIDE,lean);F.quaternion.copy(q0).multiply(qA);F.scale.setScalar(Math.max(.001,size));
  F.position.set(-(hold[1]+hold[2])/2*size,-hold[0]*size,0).applyQuaternion(F.quaternion).add(O);F.visible=size>.02;};
 const glow={x:0,y:0,z:0,k:0};
 function playDig(d:Dig,dt:number){const p=ports.posing();
  if(p&&p.kind===d.kind){/* with reduced motion the pose plays faster than its seconds: the sand falls with it */const go=(p.k-d.k)*DIG_SECONDS[d.kind]/Math.max(dt,1e-3);pace=go>1.2?Math.min(2,go):1;d.seen=true;d.k=p.k;}else if(d.seen)d.k=1;else if((d.wait+=dt)>1.5){end();return;}
  const K=kit!,k=d.k,b=BEATS[d.kind];if(d.skipped)dropShovel(d);else drawShovel(d.kind,k);turnPlayer(d);glow.k=0;
  if(d.seen&&b){
   const S=DIG_SECONDS[d.kind],loads=b.loads;
   if(!d.opened&&k>0&&k>=(loads.length?loads[0]-.05/S:0)){d.opened=true;/* the mark stays until the first sand comes up */if(d.spot)marks.show(d.spot.key,false);lie(K.hole,d.x,d.z);}
   // sand on the blade when it breaks out, off it in the swing
   if(d.loaded<loads.length&&k>=loads[d.loaded]){d.loaded++;load();}
   if(d.thrown<b.throws.length&&k>=b.throws[d.thrown]){fling(player.yaw,d.x,d.z);d.thrown++;}
   if(d.opened){const n=Math.max(1,loads.length);let open:number,heap:number;
    if(d.skipped){open=Math.max(d.open0,Math.min(1,k/.15));heap=Math.max(d.heap0,Math.min(.8,k/.15));}
    else{open=0;heap=0;for(let i=0;i<n;i++){/* it opens round the blade that comes out, and grows with the second */open+=(i?ease((k-loads[i])*S/.1+.5):.35+.65*ease((k-loads[i])*S/.1+.5))*(n>1?i?.28:.72:1);/* the heap grows when the sand lands on it */heap+=ease(((k-b.throws[i])*S-.2)/.28)/n;}}
    // filled in: the heap (beside the hole, on the side the sand flies to) slides into it just ahead of the blade (the same ease as the line's own keys), then the pats press it flat
    const close=ease((k-b.fill)/(b.full-b.fill)),/* after a skip nobody sweeps: hole and heap shrink together where they are */f=d.skipped?0:close,sn=Math.sin(player.yaw),cs=Math.cos(player.yaw),hx=(HEAP.x-HOLE.x)*RIG_SCALE,hz=(HEAP.z-HOLE.z)*RIG_SCALE,to=1-.86*f;let flat=0;if(!d.skipped)for(const p of b.pats)flat+=ease((k-p)*S/.08+.5)/b.pats.length;
    if(!d.rolled&&f>.12){d.rolled=true;roll(d,(b.full-b.fill)*S*.8);}
    lie(K.heap,d.x+(hx*cs+hz*sn)*to,d.z+(hz*cs-hx*sn)*to);K.heap.position.y-=.03*flat;if(d.skipped){open*=1-close;heap*=1-close;}else open*=1-ease((f-.15)/.8);const wide=heap*(1-.3*f)*(1-.25*flat),tall=heap*(1-.55*f)*(1-.97*flat);
    K.hole.visible=open>.02;K.hole.scale.set(open,1,open);K.heap.visible=heap>.02&&flat<.99;K.heap.scale.set(wide,tall,wide);}
   if(d.spot&&k>=b.glint&&k<b.gone){
    if(!K.find||K.find.userData.id!==d.spot.find){if(K.find){K.find.removeFromParent();K.find.geometry.dispose();}K.find=K.mesh(findGeometry(digFindById(d.spot.find)!.shape),'dig-find');K.find.userData.id=d.spot.find;}
    // upright out of the sand to where the hands will take it, then held: the same spot of it stays between the two mittens all the way
    const F=K.find,g=grab,hold=FIND_GRIP[digFindById(d.spot.find)!.shape],R=ports.player.root,size=FIND_SCALE*findSize(d.kind,k);let lean=0;
    if(k<b.grab){graspAt(d.kind,b.grab,g);lean=findLean(g[0]);R.localToWorld(O.set(g[3],g[0],g[1]));O.y-=.22*(1-ease((k-b.glint)/(b.grab-b.glint)));}
    else lean=between();
    put(F,hold,size,lean);
    glow.x=F.position.x;glow.y=F.position.y;glow.z=F.position.z;glow.k=k<b.grab?Math.sin(Math.min(1,(k-b.glint)/Math.max(.01,b.grab-b.glint))*Math.PI):k<b.away?.6*ease((k-b.up)/.05):0;
   }else if(K.find)K.find.visible=false;
   if(d.spot&&!d.given&&k>=b.up)give(d);
  }
  else if(d.seen){const q=1-ease(k);if(K.hole.visible)K.hole.scale.set(d.open0*q,1,d.open0*q);if(K.heap.visible)K.heap.scale.setScalar(d.heap0*q);/* it shrinks between the hands */if(K.find&&K.find.visible)put(K.find,FIND_GRIP[digFindById(K.find.userData.id)!.shape],FIND_SCALE*d.find0*shrinks(d.kind,k),between());}
  if(d.seen&&d.k>=1)end();}
 const HELD:JobPose={kind:'digcarry',progress:0,upper:true};const YES={shovel:true},NO={shovel:false};
 return {
  root,
  /** The mark the Dig button would take. */
  get near(){const n=player.onFoot?markNear(player.x,player.z,DIG.reach):null;return n&&{key:n.spot.key,x:n.spot.x,z:n.spot.z,distance:n.distance};},
  get digging(){return !!dig;},
  /** The shovel on the shoulder on the way to the mark: the held pose for jobMoves.update. */
  held:():JobPose|null=>{/* reduced motion has no fades: the hand goes along with the shovel, from behind the back and over the shoulder again */const still=reducedNow();HELD.progress=still?stow:0;return dig?dig.seen&&dig.k>=1?null:HELD:still&&kit&&stow<1?HELD:null;},
  /** For handTool().setReach: is there a mark to dig here? Nothing else offers the shovel. */
  reach:()=>player.onFoot&&!dig&&markNear(player.x,player.z,DIG.reach)?YES:NO,
  start,skip,
  update(dt:number,x:number,z:number,yaw:number,onFoot=true):boolean{player.x=x;player.z=z;player.yaw=yaw;player.onFoot=onFoot;let awake=false;
   dayClock+=dt;if(dayClock>4&&!dig){dayClock=0;const d=localBeachDay(now());if(d!==day){day=d;for(const i of isles)if(i.ready)lay(i);}}
   for(const i of isles)if(!i.ready&&!ports.quiet?.()&&away(i.box,x,z)<NEAR_BUILD){step(i);awake=true;break;}
   if(dig&&!onFoot)end();glow.k=0;
   // taken from behind the back, put away behind it; at once when the player is not on foot
   stow=dig?Math.max(0,stow-dt/STOW_S):onFoot?Math.min(1,stow+dt/STOW_S):1;
   if(dig){playDig(dig,dt);awake=true;}
   else if(stow<1){kit??=makeKit();drawShovel('digcarry',0);awake=true;}
   else if(kit?.shovel.visible)kit.shovel.visible=false;
   if(kit){crumbsTick(dig?dt*pace:dt);awake||=flying>0;}
   return marks.update(dt,x,z,reducedNow(),glow.k>.02?glow:null)>0||awake;},
  /** Tests and pictures: every island's marks now. */
  buildAll(){for(const i of isles)while(!i.ready)step(i);},
  view:()=>({day,save,dig:dig&&{kind:dig.kind,k:dig.k},marks:isles.flatMap(i=>i.spots.map(s=>({...s,dug:dugToday(save,now()).includes(s.key)})))}),
  dispose(){end();off();listen(false);marks.dispose();if(kit){kit.shovel.geometry.dispose();for(const g of kit.grounds??[kit.hole.geometry,kit.heap.geometry])g.dispose();kit.find?.geometry.dispose();kit.crumbs.dispose();kit=null;}mat.dispose();body.dispose();},
 };
}
export type Digging=ReturnType<typeof createDigging>;
