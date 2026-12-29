import {createCoinEffects} from './coinEffects';
import {footballGeometry} from './football';
import {PICKUP_BED} from '../town/vehicleSizes';
import type {Obstacle} from '../town/simulation';
import * as T from 'three';
import {COIN_QUEST,wallAxis,type CoinSpot} from '../town/coinQuest';
import {CORAL_CAY_BALL_IDS} from '../town/coralCayBalls';
/** Coral Cay parcels (Sep 29 2026) stay out of the shadow pass: 15 more casters for small boxes far from the main island (heat). */
const CORAL_CAY_IDS=new Set(CORAL_CAY_BALL_IDS);
import {createManholeCovers} from './manholeCovers';
import {BUOY_RING_SLOT,BUOY_SWELL,setBoatRing,swellPose,type SwellPose} from './boatSwell';
import {WATER_UNIFORMS} from './waterSurface';
import {RIDDLE_BOARD,RIDDLE_REACH,riddleBoardText} from '../town/summitBalls';
import {countSummitBall} from '../analytics/summitEvents';
import {readCoinProgress,recordCoin,subscribeCoins} from '../town/coinProgress';
type Point={x:number;y:number;z:number};
/** Unfound manhole covers glint only for a flyer within this many metres. */
const GLINT_RANGE=45;
export function createCoinHunt(scene:T.Scene,onCollect:(coin:CoinSpot)=>void,onNear:(text:string)=>void,onCollectionFinished?:(coin:CoinSpot)=>void){
 const pendingLessons:CoinSpot[]=[];
 const root=new T.Group();root.name='matchday-coin-hunt';scene.add(root);
 const materials=[0xc19861,0xe9c75f,0x477c6a,0xffe9a1,0xf7edd1,0xffffff,0x253c35,0xac936b,0xbaa27e,0x8d795a,0xd9534a].map(color=>new T.MeshStandardMaterial({color,roughness:.75}));
 const box=new T.BoxGeometry(1,1,1),disc=new T.SphereGeometry(.34,16,12),ring=new T.TorusGeometry(.45,.045,5,20),targetDisc=new T.CircleGeometry(.12,5);
 const aerialRingGeometry=new T.TorusGeometry(2.6,.13,5,40),aerialRingMaterial=new T.MeshBasicMaterial({color:0xffd36c});
 const mesh=(g:T.BufferGeometry,m:number,p:T.Object3D,x:number,y:number,z:number,sx=1,sy=1,sz=1)=>{const o=new T.Mesh(g,materials[m]);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=false;p.add(o);return o;};
 const labelCanvas=document.createElement('canvas');labelCanvas.width=256;labelCanvas.height=64;const labelContext=labelCanvas.getContext('2d')!;labelContext.fillStyle='#294f43';labelContext.fillRect(0,0,256,64);labelContext.fillStyle='#ffe39b';labelContext.font='bold 42px Arial';labelContext.textAlign='center';labelContext.textBaseline='middle';labelContext.fillText('KICK',128,34);const labelTexture=new T.CanvasTexture(labelCanvas);labelTexture.colorSpace=T.SRGBColorSpace;const labelMaterial=new T.MeshBasicMaterial({map:labelTexture}),labelGeo=new T.PlaneGeometry(1,.25);
 // Bake colored details into one draw per object; keep textured labels separate.
 const packedMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.75});
 const packedGeometries:T.BufferGeometry[]=[];
 function pack(parent:T.Group,castShadow=false){
  parent.updateWorldMatrix(true,true);const inverse=parent.matrixWorld.clone().invert();
  const positions:number[]=[],normals:number[]=[],colors:number[]=[],parts:T.Mesh[]=[];
  parent.traverse(o=>{if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return;
   const geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
   const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),color=o.material.color;
   for(let i=0;i<position.count;i++){positions.push(position.getX(i),position.getY(i),position.getZ(i));normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));colors.push(color.r,color.g,color.b);}
   geometry.dispose();parts.push(o);
  });
  if(!parts.length)return null;
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeBoundingSphere();packedGeometries.push(geometry);
  parts.forEach(p=>p.removeFromParent());const empty:T.Object3D[]=[];parent.traverse(o=>{if(o!==parent&&o.children.length===0&&o instanceof T.Group)empty.push(o);});empty.forEach(o=>o.removeFromParent());
  const combined=new T.Mesh(geometry,packedMaterial);combined.castShadow=castShadow;combined.matrixAutoUpdate=false;parent.add(combined);return geometry;
 }
 // Dec 28 2026: a proper 32-panel football (it was a white ball with twelve dark dots stuck on it): 480 triangles, was 412; one draw as before.
 const BALL=.34,ballGeometry=footballGeometry(BALL);packedGeometries.push(ballGeometry);
 /** The pickups' balls are the truck's: seated in the ring in its bed over the ball that belongs to the truck, a hair larger, so nothing hovers. */
 const SEATED=PICKUP_BED.ball.r*1.04/BALL;
 const entries=COIN_QUEST.map(original=>{const spot={...original};
  const group=new T.Group();group.name='coin-spot-'+spot.id;group.position.set(spot.x,spot.y,spot.z);root.add(group);
  const parcel=new T.Group();group.add(parcel);
  if(spot.wall){
   // The parcel's local +z is the target's facing (south: none, east: +90°, west: -90°, north: 180°).
   const f=spot.wall.facing,{alongX,out}=wallAxis(f),faceDepth=out*(alongX?spot.wall.x-spot.x:spot.wall.z-spot.z);
   parcel.rotation.y=f==='east'?Math.PI/2:f==='west'?-Math.PI/2:f==='north'?Math.PI:0;
   const wallMesh=(g:T.BufferGeometry,m:number,p:T.Object3D,x:number,y:number,z:number,sx=1,sy=1,sz=1)=>mesh(g,spot.wall!.high?(m===1?7:m===5||m===4?8:m===6?9:m):m,p,x,y,z,sx,sy,sz);
   if(spot.wall.round){
    const face=faceDepth;
    wallMesh(disc,5,parcel,0,spot.wall.y,face,1.5,1.5,.1);
    wallMesh(ring,1,parcel,0,spot.wall.y,face+.075,1.15,1.15,1);
    wallMesh(targetDisc,6,parcel,0,spot.wall.y,face+.09,1.6,1.6,1);
    const label=new T.Mesh(labelGeo,labelMaterial);label.position.set(0,spot.wall.y-1.12,face+.08);if(!spot.wall.high)parcel.add(label);
   }else{
   wallMesh(box,spot.wall.high?0:2,parcel,0,spot.wall.y,faceDepth,spot.wall.high?2.2:3.75,spot.wall.high?.95:1.25,spot.wall.high?.22:.1);
   for(const x of (spot.wall.high?[-.97,.97]:[-1.72,1.72]))wallMesh(box,1,parcel,x,spot.wall.y,faceDepth+(spot.wall.high?.12:.055),.06,1.1,.012);
   const label=new T.Mesh(labelGeo,labelMaterial);label.position.set(1.08,spot.wall.y,faceDepth+(spot.wall.high?.28:.065));if(!spot.wall.high)parcel.add(label);
   }
   if(!spot.wall.high)for(let n=0;n<3;n++)for(const side of [-1,1]){const arrow=wallMesh(box,1,parcel,side*.13,.025,.9+n*.7,.055,.015,.4);arrow.rotation.y=side*.65;}

   if(!spot.wall.round){wallMesh(ring,1,parcel,0,spot.wall.y,faceDepth+(spot.wall.high?.13:.06));wallMesh(targetDisc,4,parcel,0,spot.wall.y,faceDepth+(spot.wall.high?.14:.07),2.1,2.1,1);wallMesh(targetDisc,6,parcel,0,spot.wall.y,faceDepth+(spot.wall.high?.15:.08),.85,.85,1);}
  }else if(spot.grass){
   mesh(box,0,parcel,0,-.12,0,2.5,.3,2.5);mesh(box,2,parcel,0,.08,0,2.6,.12,2.6);
   for(const side of [-1,1]){mesh(box,1,parcel,side*1.23,.15,0,.05,.015,2.5);mesh(box,1,parcel,0,.15,side*1.23,2.5,.015,.05);}
   const mark=mesh(ring,1,parcel,0,.16,0,1.5,1.5,1.5);mark.rotation.x=-Math.PI/2;
   const football=mesh(targetDisc,4,parcel,0,.17,0,2,2,2);football.rotation.x=-Math.PI/2;
   for(const side of [-1,1]){const arrow=mesh(box,1,parcel,side*.18,.17,.95,.06,.015,.5);arrow.rotation.y=side*.7;}
  }else if(spot.buoy){
   // Coral Cay buoy ball: the buoy itself is persistent scenery (buoyScenery below, it stays after the ball is found). The
   // parcel only holds the chalk ring and arrows on the deck where the kicker stands, gone once the ball is collected.
   if(spot.kickFrom){const fx=spot.kickFrom.x-spot.x,fz=spot.kickFrom.z-spot.z,yaw=Math.atan2(-fx,-fz);
    const chalk=mesh(ring,5,parcel,fx,.02-spot.y,fz,1.3,1.3,1.3);chalk.rotation.x=-Math.PI/2;
    for(let n=0;n<3;n++)for(const side of [-1,1]){const a=mesh(box,5,parcel,fx-Math.sin(yaw)*(.9+n*.45)+Math.cos(yaw)*side*.12,.02-spot.y,fz-Math.cos(yaw)*(.9+n*.45)-Math.sin(yaw)*side*.12,.05,.012,.32);a.rotation.y=yaw+side*.65;}}
  }else if(spot.loose||spot.reveal){
   // Summit Isle (Oct 15 2026): a loose ball on the ground, or one an event reveals (a kicked or shaken fruit tree, Summit Kick).
   // No parcel and no collider: the hut, cave or tree around it is the hiding place.
  }else if(spot.kind==='hidden'&&!spot.parachute&&!spot.ramp&&spot.truck===undefined){
   if(spot.id==='roof'){mesh(box,2,parcel,0,.9,.12,1.5,1.1,.15);for(const x of [-.62,.62])mesh(box,0,parcel,x,.5,.12,.08,1,.1);for(const x of [-.4,0,.4])mesh(box,4,parcel,x,.9,.21,.04,.85,.02);}
   else{mesh(box,spot.id==='museum'?0:2,parcel,0,.35,.2,1.1,.65,.65);mesh(box,1,parcel,0,.69,.2,.12,.035,.68);}
  }else if(!spot.parachute&&!spot.ramp&&spot.truck===undefined&&!spot.manhole){
   const height=spot.kind==='landing'?.55:.9;const down=spot.kind==='landing'&&spot.y>2&&!spot.summit?0:.4;/* its foot goes on into the ground: on a slope the low side hung in the air (Summit, Dec 23 2026) */mesh(box,0,parcel,0,(height-.12-down)/2,0,1.5,height-.12+down,1.2);mesh(box,spot.kind==='landing'?2:1,parcel,0,height-.06,0,1.6,.12,1.3);
   for(const x of [-.58,.58])mesh(box,1,parcel,x,.42,.61,.04,.75,.015);
   for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const face=new T.Group();face.rotation.y=yaw;parcel.add(face);mesh(ring,1,face,0,.45,.77,.64,.64,.64);mesh(targetDisc,4,face,0,.45,.785);}
  }
  const loose=!!(spot.loose||spot.reveal),base=spot.truck!==undefined?0:spot.coinY??(loose?.36:1.25);
  const coin=new T.Group();group.add(coin);coin.position.set(0,base,spot.kind==='hidden'&&!spot.parachute&&!spot.ramp&&spot.truck===undefined&&!loose?-1.35:0);const ballMesh=new T.Mesh(ballGeometry,packedMaterial);ballMesh.matrixAutoUpdate=false;coin.add(ballMesh);if(spot.truck!==undefined)coin.scale.setScalar(SEATED);pack(parcel,!spot.wall&&!spot.grass&&!spot.buoy&&!CORAL_CAY_IDS.has(spot.id));
  const aerialHighlight=spot.parachute?new T.Mesh(aerialRingGeometry,aerialRingMaterial):null;
  if(aerialHighlight){aerialHighlight.name='parachute-ball-highlight';aerialHighlight.rotation.x=-Math.PI/2;aerialHighlight.position.y=1.25;aerialHighlight.visible=false;group.add(aerialHighlight);}
  return {spot,group,parcel,coin,aerialHighlight,base,loose,revealAge:99,dropArmed:false,cover:-1};
 });
 // Manhole covers live outside the hunt root so the street keeps them while the hunt is paused.
 const manholes=entries.filter(e=>e.spot.manhole);manholes.forEach((e,i)=>{e.cover=i;});
 const covers=createManholeCovers(manholes.map(e=>e.spot));scene.add(covers.root);
 // The buoys (Sep 29 2026): a red float on the sea and a white collar the ball rests in (ball bottom 0.91 m, collar top 0.89 m),
 // with a gold rim round the ball. Street scenery like the manhole covers: outside the hunt root, kept after the ball is found,
 // all buoys baked into one packed draw with no animation.
 // Polish Nov 27 2026 (owner shot 196: "add ripples and movements to make it look like it's floating on water"): each buoy is its
 // own packed draw (2 in all, was 1) riding the boats' swell (boatSwell.ts swellPose, BUOY_SWELL, its own spot's phase: heave, pitch,
 // roll; still for reduced motion), sat BUOY_SINK lower so the waterline cuts the float, with the boats' foam ring and lapping
 // ripples in the sea round the nearest one (ring slot BUOY_RING_SLOT; off on the still water path: Battery saver, hot tiers,
 // reduced motion). The ball on top rides with it. ~30 float ops a buoy a frame, only within BUOY_LIVE m.
 const BUOY_SEA=-.43,BUOY_SINK=.12,BUOY_LIVE=90,buoyScenery=new T.Group();buoyScenery.name='coin-buoy-scenery';const buoys:{g:T.Group;x:number;z:number;id:string}[]=[];
 for(const s of COIN_QUEST.filter(s=>s.buoy)){const g=new T.Group();g.position.set(s.x,-BUOY_SINK,s.z);buoyScenery.add(g);
  mesh(disc,10,g,0,BUOY_SEA+.55,0,2.3,1.35,2.3);mesh(disc,5,g,0,BUOY_SEA+1.13,0,1.35,.55,1.35);const rim=mesh(ring,1,g,0,.9,0,.95,.95,.95);rim.rotation.x=-Math.PI/2;
  pack(g,false);buoys.push({g,x:s.x,z:s.z,id:s.id});}
 if(buoyScenery.children.length)scene.add(buoyScenery);
 const buoyPose:SwellPose={heave:0,pitch:0,roll:0},buoyHeave=new Map<string,number>();
 /** The buoys ride the swell (closed form, own phase); the nearest one lights the sea's foam ring. */
 function floatBuoys(p:Point,reduced:boolean){let best=-1,bd=BUOY_LIVE*BUOY_LIVE;const t=WATER_UNIFORMS.uWaterTime.value;
  for(let i=0;i<buoys.length;i++){const b=buoys[i],d=(p.x-b.x)**2+(p.z-b.z)**2;if(d>BUOY_LIVE*BUOY_LIVE){buoyHeave.set(b.id,0);continue;}if(d<bd){bd=d;best=i;}
   if(reduced){b.g.position.y=-BUOY_SINK;b.g.rotation.set(0,0,0);buoyHeave.set(b.id,0);continue;}
   swellPose(b.x,b.z,t,0,BUOY_SWELL,buoyPose);const h=buoyPose.heave+.025*Math.sin(t*1.9+b.x);// + a short chop on the long swell
   b.g.position.y=h-BUOY_SINK;b.g.rotation.set(buoyPose.roll,0,buoyPose.pitch);buoyHeave.set(b.id,h);}
  // leftovers B (Nov 27): strength 1.8 (was 1): the foam ring hits the shader's 0.5 cap at the float and the lapping ripples read
  // at the play camera; 0.7 m outline. Same ring code, 0 ALU.
  if(best>=0)setBoatRing(BUOY_RING_SLOT,buoys[best].x,buoys[best].z,0,.7,.7,.7)/* a thin ring, not a glowing disc (Dec 25 2026) */;else setBoatRing(BUOY_RING_SLOT,0,0,0,.62,.62,0);}
 const effects=createCoinEffects(ballGeometry);root.add(effects.root);let time=0,nearText='',enabled=false,lastReduced=false,overManhole:{x:number;z:number}|null=null;
 // Forgiving manholes (user, Sep 26 2026: "finicky, make it easier"). The drop target locks on within RING_ENTER m of an unopened
 // cover while flying, holds while the flyer stays within RING_KEEP m (a released jetpack drifts a few metres) and lingers briefly
 // after a fast fly-over. Town draws its normal landing ring around the cover then. A landing anywhere within LAND_RADIUS m of the
 // centre opens it (the player lands where they come down). Only a flight drop opens a cover (user, Sep 28 2026): walking, riding, the truck,
 // ramp landings and roof falls roll over it closed, because land() needs fromFlight and dropArmed. Covers still never glint from a distance.
 const RING_ENTER=4.5,RING_KEEP=6,RING_LINGER=.8,LAND_RADIUS=3.5;let lock:typeof entries[number]|null=null,lingering=0;
 const marker=new T.Mesh(new T.TorusGeometry(1.1,.07,5,28),materials[1]);marker.rotation.x=-Math.PI/2;root.add(marker);marker.visible=false;
 const stats={reveals:0,collections:0,animated:0};
 const colliders=COIN_QUEST.filter(s=>!s.parachute&&!s.wall&&!s.ramp&&s.truck===undefined&&!s.manhole&&!s.loose&&!s.reveal).map(s=>({spot:s,box:{dynamic:true,x:s.x,z:s.z+(s.kind==='hidden'?.2:0),w:s.grass?2.6:s.kind==='hidden'?1.5:1.6,d:s.grass?2.6:s.kind==='hidden'?.8:1.3,floor:s.y,top:s.y+(s.grass?.14:s.kind==='landing'?.55:s.kind==='hidden'?.75:.9),noLanding:s.kind!=='landing'}}));
 const dimensions=colliders.map(c=>({w:c.box.w,d:c.box.d,top:c.box.top}));
 function syncCollisions(){colliders.forEach((c,i)=>{const opened=(c.spot.kind==='hidden'?readCoinProgress().collected:readCoinProgress().revealed).includes(c.spot.id);c.box.w=opened?0:dimensions[i].w;c.box.d=opened?0:dimensions[i].d;c.box.top=opened?c.spot.y:dimensions[i].top;});}
 function connectCollisions(obstacles:Obstacle[],props:(Obstacle&{floor:number;top:number;noLanding?:boolean})[]){syncCollisions();for(const c of colliders){props.push(c.box);if(c.spot.y===0)obstacles.push(c.box);}}

 let progress=readCoinProgress(),collected=new Set(progress.collected),revealedIds=new Set(progress.revealed);const syncCovers=()=>{for(const e of manholes)covers.setState(e.cover,collected.has(e.spot.id)?'plain':revealedIds.has(e.spot.id)?'open':'closed');};syncCovers();
 // Summit balls revealed elsewhere (a Summit Kick score) start their pop-in when the save says so.
 const eventBalls=entries.filter(e=>e.spot.reveal),treeBalls=entries.filter(e=>e.spot.reveal==='tree');
 const unsubscribe=subscribeCoins(()=>{const before=revealedIds;progress=readCoinProgress();collected=new Set(progress.collected);revealedIds=new Set(progress.revealed);for(const e of eventBalls)if(!before.has(e.spot.id)&&revealedIds.has(e.spot.id))e.revealAge=0;syncCollisions();syncCovers();});
 // A manhole tween starts before the save so the storage listener does not snap it open.
 function reveal(e:typeof entries[number]){if(e.spot.manhole)covers.open(e.cover,lastReduced);if(!recordCoin(e.spot.id,'reveal'))return false;e.revealAge=0;stats.reveals++;if(!e.spot.manhole&&!e.spot.reveal)effects.breakBox(e.spot,lastReduced);return true;}
 /** A fruit tree was kicked (the ball met its trunk: Town's ball-collision hook) or shaken (fruitTrees.ts): a ball stuck in that
  *  tree drops. Event-only: a few distance checks, never per frame. */
 function treeHit(x:number,z:number,y?:number){if(!enabled)return false;for(const e of treeBalls){const t=e.spot.tree!;if(revealedIds.has(e.spot.id)||Math.hypot(t.x-x,t.z-z)>1.6||y!==undefined&&y>e.spot.y+4.5)continue;return reveal(e);}return false;}
 // Called inside the ball simulator's <=12cm swept substeps, after wall collision.
 /** Buoy kick (Sep 29 2026): the walking ball flies out over the sea (ballSea.ts), so a shot that reaches within BUOY_HIT m of
  *  an unfound buoy, low enough to meet it, collects its ball straight away. A found buoy is a solid the ball bounces off. */
 const BUOY_REACH=14,BUOY_HIT=2.2,BUOY_TOP=-.43+1.6;
 function buoyShot(x:number,y:number,z:number){return entries.find(e=>e.spot.buoy&&!collected.has(e.spot.id)&&y<BUOY_TOP+1.6&&Math.hypot(e.spot.x-x,e.spot.z-z)<=BUOY_HIT);}
 function buoySolid(x:number,y:number,z:number){return y<BUOY_TOP&&entries.some(e=>e.spot.buoy&&Math.hypot(e.spot.x-x,e.spot.z-z)<.85);}
 function collectNow(e:typeof entries[number]){if(!recordCoin(e.spot.id,'collect'))return false;stats.collections++;if(e.spot.summit)countSummitBall();effects.collect(e.spot);pendingLessons.push(e.spot);onCollect(e.spot);return true;}
 function hit(x:number,y:number,z:number,vx:number,vz:number){if(!enabled||Math.hypot(vx,vz)<2)return false;{const b=buoyShot(x,y,z);if(b)return collectNow(b);}const e=entries.find(e=>{const s=e.spot;if(s.kind==='hidden'||s.grass||s.manhole||s.reveal||revealedIds.has(s.id))return false;if(s.wall){const {alongX,out}=wallAxis(s.wall.facing),normal=out*(alongX?x-s.wall.x:z-s.wall.z),tangent=alongX?z-s.wall.z:x-s.wall.x,velocity=out*(alongX?vx:vz),wy=s.y+s.wall.y;return velocity<-.5&&normal>=-.05&&Math.abs(normal)<(s.wall.high?.5:.32)&&(s.wall.round?Math.hypot(tangent,y-wy)<1.05:Math.abs(tangent)<1.9&&Math.abs(y-wy)<.8);}return Math.abs(x-s.x)<.95&&Math.abs(z-s.z)<.95&&y>s.y+.05&&y<s.y+1.25;});return e?reveal(e):false;}
 // fromFlight: a jetpack or parachute touchdown. Manholes open only for a flight that first passed over them.
 function land(p:Point,fromFlight=false){if(!enabled)return;for(const e of entries)if(e.spot.kind==='landing'&&(e.spot.manhole?fromFlight&&e.dropArmed:!e.spot.grass||e.dropArmed)&&!revealedIds.has(e.spot.id)&&Math.abs(p.y-e.spot.y)<.8&&Math.hypot(p.x-e.spot.x,p.z-e.spot.z)<(e.spot.manhole?LAND_RADIUS:1.8))reveal(e);}
 function aim(p:Point,yaw:number,clear:(x:number,z:number)=>boolean){let best:typeof entries[number]|undefined,dist=9;for(const e of entries){const s=e.spot,dx=s.x-p.x,dz=s.z-p.z,d=Math.hypot(dx,dz);const buoy=!!s.buoy&&!collected.has(s.id);if(!buoy&&(s.kind==='hidden'||s.grass||s.manhole||s.reveal||revealedIds.has(s.id))||Math.abs(s.y-p.y)>.7||d>(buoy?BUOY_REACH:dist)||d<.5)continue;const angle=Math.atan2(dx,dz)-yaw;if(Math.cos(angle)<(buoy?.5:.82))continue;if(buoy){/* a wide ±60° assist: at a rail a child rarely faces the buoy squarely */dist=Math.min(dist,d);best=e;continue;}let visible=true;const steps=Math.ceil(d/.3);for(let i=1;i<=steps;i++)if(!clear(p.x+dx*i/steps,p.z+dz*i/steps)){visible=false;break;}if(!visible)continue;dist=d;best=e;}return best?Math.atan2(best.spot.x-p.x,best.spot.z-p.z):null;}
 function update(dt:number,p:Point,active:boolean,reduced:boolean,airRamp:string|null=null,parachuting=false,flying=parachuting){enabled=active;lastReduced=reduced;root.visible=active;covers.update(dt);if(!active){setBoatRing(BUOY_RING_SLOT,0,0,0,.62,.62,0);lock=null;overManhole=null;covers.clearGlints();if(nearText){nearText='';onNear('');}return;}time+=dt;stats.animated=0;floatBuoys(p,reduced);let near:typeof entries[number]|undefined,nearest=5;const held=lingering;lingering=0;
  for(const e of entries){const s=e.spot,done=collected.has(s.id),revealed=s.kind==='hidden'||revealedIds.has(s.id);e.group.visible=!done;if(done)continue;const distanceSquared=(p.x-s.x)**2+(p.z-s.z)**2;if(e.aerialHighlight){const show=parachuting&&distanceSquared<150*150&&Math.abs(p.y-s.y)<160;e.aerialHighlight.visible=show;const size=show?1.65:1;if(e.coin.scale.x!==size)e.coin.scale.setScalar(size);if(show)e.aerialHighlight.scale.setScalar(reduced?1:1+Math.sin(time*3+s.x)*.07);}
   e.revealAge+=dt;e.parcel.visible=!revealed||s.kind==='hidden'||!!s.grass&&e.revealAge<.6;if(s.grass){e.parcel.rotation.x=revealed?-Math.min(1,e.revealAge/.6)*1.5:0;if(Math.hypot(p.x-s.x,p.z-s.z)<6&&p.y>s.y+2)e.dropArmed=true;if(Math.hypot(p.x-s.x,p.z-s.z)>8)e.dropArmed=false;}
   if(s.manhole){const across=Math.hypot(p.x-s.x,p.z-s.z);if(flying&&across<RING_ENTER&&p.y>s.y+2.5)e.dropArmed=true;else if(across>12)e.dropArmed=false;
    if(!revealed){if(flying&&p.y>s.y+1&&(across<RING_ENTER||lock===e&&across<RING_KEEP)){lock=e;lingering=RING_LINGER;}}/* No glint: finding manholes from the air is part of the challenge (user, Sep 25). */covers.setGlint(e.cover,false);}
   e.coin.visible=revealed;if(revealed&&distanceSquared<64*64){stats.animated++;e.coin.rotation.y=reduced?0:time*(s.truck!==undefined?.55:1.8);if(s.truck===undefined)e.coin.position.y=e.base+(s.wall?.high&&!reduced?Math.max(0,1-e.revealAge/.6)*(s.wall.y-1.25):0)+(s.tree&&!reduced?Math.max(0,1-e.revealAge/.6)**2*(s.tree.top-s.y-e.base):0)+(s.reveal==='score'&&!reduced?-Math.max(0,1-e.revealAge/.6)*1.6:0)+(s.manhole&&!reduced?-((1-Math.min(1,e.revealAge/.6))**2)*1.55:0)+(s.buoy?(buoyHeave.get(s.id)??0)-BUOY_SINK:reduced?0:Math.sin(time*2+s.x)*.09);}// a buoy's ball rides its buoy (no hover of its own)
   const d=Math.sqrt(distanceSquared),sameFloor=Math.abs(p.y-s.y)<(s.buoy?6:s.parachute?2.5:s.ramp||s.summit?2.5:.75);
   // Summit Isle: a gentle twinkle within a few metres (a hint for a ball tucked into a cave, hut or rocks). Scale only, no new draw.
   if(e.loose){const k=revealed&&d<8&&!reduced?1+.12*Math.max(0,Math.sin(time*4+s.z)):1;if(e.coin.scale.x!==k)e.coin.scale.setScalar(k);}if((sameFloor||!!s.manhole&&flying&&!revealed&&Math.hypot(p.x-s.x,p.z-s.z)<6)&&(s.kickFrom?Math.hypot(p.x-s.kickFrom.x,p.z-s.kickFrom.z):d)<nearest){nearest=s.kickFrom?Math.hypot(p.x-s.kickFrom.x,p.z-s.kickFrom.z):d;near=e;}const pickupDistance=s.kind==='hidden'&&!s.parachute&&!s.ramp&&s.truck===undefined&&!e.loose?Math.hypot(p.x-s.x,p.z-(s.z-1.35)):d;if(revealed&&(!s.parachute||parachuting||s.perch&&Math.abs(p.y-s.y)<.8)&&s.truck===undefined&&(!s.ramp||airRamp===s.ramp)&&sameFloor&&pickupDistance<(s.buoy?4.5:s.parachute?3:s.ramp?2:s.reveal==='score'?4:e.loose?1.1:s.kind==='hidden'?.7:1.3)&&e.revealAge>.6&&(!s.manhole||!collected.has(s.id)&&(covers.settle(e.cover,reduced),true))&&recordCoin(s.id,'collect')){stats.collections++;if(s.summit)countSummitBall();/* manhole: the cover settles back as a plain one, started before the save so the listener does not snap it */effects.collect(s);pendingLessons.push(s);onCollect(s);}
  }
  // The lock lingers after a quick fly-over; it ends when the flyer lands, leaves, or the cover opens.
  if(lock&&!lingering){lingering=flying?held-dt:0;if(lingering<=0){lingering=0;lock=null;}}
  if(lock&&revealedIds.has(lock.spot.id))lock=null;
  if(!lock)overManhole=null;else if(!overManhole||overManhole.x!==lock.spot.x||overManhole.z!==lock.spot.z)overManhole={x:lock.spot.x,z:lock.spot.z};
  const hint=entries.find(e=>e.spot.id===progress.hint&&!collected.has(e.spot.id));marker.visible=!!hint;if(hint){marker.position.set(hint.spot.x,hint.spot.y+.08,hint.spot.z);marker.scale.setScalar(reduced?1:1+Math.sin(time*2)*.08);}
  let text=near?(near.spot.near&&!progress.revealed.includes(near.spot.id)?near.spot.near:near.spot.manhole&&!progress.revealed.includes(near.spot.id)?(flying?(lock===near?'Land inside the ring to open the manhole!':'Fly over the football manhole cover, then drop down onto it.'):'A football manhole cover! Fly over it, then drop down onto it to open it.'):near.spot.buoy?'Stand on the chalk mark at the rail and kick the ball at the buoy.':near.spot.parachute?'Open your parachute above the ball and steer down through it.':near.spot.truck!==undefined?'Fly near the truck and choose Land on truck. Steer to drive; use Hop off to leave.':near.spot.ramp?'Ride the third rooftop ramp through the floating ball.':progress.revealed.includes(near.spot.id)||near.spot.kind==='hidden'?'A hidden soccer ball is nearby. Look around!':near.spot.truck!==undefined?'Fly near the truck and choose Land on truck. Steer to drive; use Hop off to leave.':near.spot.ramp?'Ride the third rooftop ramp through the floating ball.':near.spot.grass?'Drop from the roof onto the gold-marked grass lid.':near.spot.wall?.round?'Look up! Hold Kick for a high shot at the round football target.':near.spot.wall?.high?'Look up! Use a high shot or wall juggle to break the raised box.':near.spot.wall?'Face the soccer wall and kick its target.':near.spot.kind==='landing'?'Land on the padded box—or face it and kick the target.':'Face the football-marked parcel and kick its target.')+(hint&&near.spot.id===hint.spot.id?' Follow the gold ring.':''):'';
  // The riddle board at Summit Isle's sandbar landing reads out the riddles still to solve (one distance test, east of x 400 only).
  if(!text&&!flying&&p.x>400&&Math.hypot(p.x-RIDDLE_BOARD.x,p.z-RIDDLE_BOARD.z)<RIDDLE_REACH)text=riddleBoardText(collected);
  if(text!==nearText){nearText=text;onNear(text);}
  effects.update(dt,reduced);
  // Handoff follows rendered-effect simulation, never a wall-clock timeout.
  // Wait for every overlapping collection to settle before pausing the island.
  if(pendingLessons.length&&effects.settled){for(const spot of pendingLessons)onCollectionFinished?.(spot);pendingLessons.length=0;}
 }
 /** `p`: the bed point, where you land (the hunt measures from it). `seat`: where the truck's ball sits and how the truck leans (streetTraffic.ballSeat). */
 function moveTruck(index:number,p:Point,riding:boolean,seat?:{position:T.Vector3;quaternion:T.Quaternion}){const e=entries.find(e=>e.spot.truck===index);if(!e)return;Object.assign(e.spot,p);if(!collected.has(e.spot.id)){if(seat){e.group.position.copy(seat.position);e.group.quaternion.copy(seat.quaternion);}else e.group.position.set(p.x,p.y,p.z);}if(enabled&&riding&&!collected.has(e.spot.id)&&recordCoin(e.spot.id,'collect')){stats.collections++;effects.collect(e.spot,seat?.position);pendingLessons.push(e.spot);onCollect(e.spot);}}
 return{root,stats,covers,moveTruck,connectCollisions,hit,land,aim,update,treeHit,manholeTarget:()=>overManhole,buoySolid,buoyScenery,setSceneryVisible(visible:boolean){covers.root.visible=visible;buoyScenery.visible=visible;},dispose(){covers.dispose();buoyScenery.removeFromParent();aerialRingGeometry.dispose();aerialRingMaterial.dispose();effects.dispose();unsubscribe();root.removeFromParent();box.dispose();disc.dispose();ring.dispose();targetDisc.dispose();marker.geometry.dispose();labelGeo.dispose();labelMaterial.dispose();labelTexture.dispose();materials.forEach(m=>m.dispose());packedMaterial.dispose();packedGeometries.forEach(g=>g.dispose());}};
}
