/**
 * SURF-ISLE (Dec 23 2026, on; `?surf_sea=0` = off): The Point on the island's side. Loaded by lib/town/sandLazy.ts ONLY with the switch on, after
 * the island is built. It puts the deck in the sea (walkable, landable, solid things on it), draws it and the far waves (islandLook.ts,
 * 3 draws), makes the sea reach on to the north, shows the "Surf" pill and starts the game's own download
 * when somebody flies north over the sea (islandTrigger.ts). The game itself is islandRoom.ts.
 * Idle cost: a few comparisons 4 times a second; the football swings only while the player is within 40 m.
 */
import * as T from 'three';
import {POINT,POINT_ARRIVAL} from './islandArea';
import {bestLine,type Visit} from './islandSeam';
import styles from '../../components/surf/SurfIsland.module.css';
import {createEdge,STAIRS,stairY,FOOT_END} from './islandEdge';
import {stepSway,swayAt} from './islandSway';
import {lampGlow,lampsLit} from './islandLamps';
import {createSurfTrigger} from './islandTrigger';
import {SPOTS,SOLID,ballGeometry,pointGeometry,pointMaterial,seaGeometry,seaMaterial} from './islandLook';
import {registerLandableDeck,swimWall} from '../town/landableDecks';
import type {SurfLog} from '../analytics/surfWatch';
import {islandDay} from '../analytics/seaDays';
import {onLand} from '../town/landmass';
import {DISTRICTS,FLIGHT_BOUNDS} from '../town/simulation';
import {retryImport} from '../retryImport';
import {SEA_SURF} from '../graphics/seaSurf';
import type {SandPorts,SandPromptArgs,SandSlot} from '../town/sandLazy';
import type {SurfRoom} from './islandRoom';
import {BOARD_SPOT,boardNear} from './deckSpots';
import type {DeckPeople} from './deckPeople';

/** The Surf button stands beside you, not on your head. */
const PILL={x:SPOTS.gate.x+2.1,z:SPOTS.gate.z} as const,BOARD_PILL={x:BOARD_SPOT.x+2.5,z:BOARD_SPOT.z} as const;
const CHECK_MS=250,/** m from the deck: its people are fetched and made, before they can be seen (72 m on a phone, 96 m) */PEOPLE=190,/** ... and this near they live (every picture) */LIVE=110,SEE=370,/** m round a pill's spot */REACH=4.2,SEA_Y=-.43,/** m */FLYER_SHORT=46,/** the arrival camera looks this way (Town: from x + 18, z + 30) */FLYER_X=.51,FLYER_Z=.86;
/** Where a deck point is in the world. */
export const deckToWorld=(x:number,z:number)=>({x:POINT.x+x,z:POINT.z+z});
/** How far (m) the sheet goes past the place one may fly to, on every side: more than the camera sees (about 1020 m), and what a camera hangs back. Dec 24: from the far west, looking down, the sky showed past its corner. */
export const SEA_PAST=1400;
/** The ocean's sheet reaches past every view from everywhere one may fly; its ripples keep their size and their place. */
export function stretchOcean(scene:T.Object3D):boolean{const o=scene.getObjectByName('surrounding-ocean') as T.Mesh|undefined,g=o?.geometry;if(!o||!g||o.userData.surfNorth)return false;
 const p=g.getAttribute('position'),uv=g.getAttribute('uv');if(!p||!uv||p.count!==4)return false;g.computeBoundingBox();const b=g.boundingBox!,w=b.max.x-b.min.x,h=b.max.y-b.min.y,F=FLIGHT_BOUNDS,cx=o.position.x,cz=o.position.z;
 /* the sheet lies on its back: its +y is north */const x0=Math.min(cx-w/2,F.minX-SEA_PAST),x1=Math.max(cx+w/2,F.maxX+SEA_PAST),z0=Math.min(cz-h/2,F.minZ-SEA_PAST),z1=Math.max(cz+h/2,F.maxZ+SEA_PAST),n=new T.PlaneGeometry(x1-x0,z1-z0),nu=n.getAttribute('uv'),np=n.getAttribute('position'),X=(x0+x1)/2,Z=(z0+z1)/2;let um=0,vm=0;for(let i=0;i<4;i++){um=Math.max(um,uv.getX(i));vm=Math.max(vm,uv.getY(i));}
 for(let i=0;i<4;i++)nu.setXY(i,((np.getX(i)+X-cx)/w+.5)*um,((np.getY(i)-Z+cz)/h+.5)*vm);
 for(const k of Object.keys(g.attributes))if(!n.getAttribute(k)){const a=g.getAttribute(k);n.setAttribute(k,new T.Float32BufferAttribute(new Float32Array(4*a.itemSize),a.itemSize));}
 o.geometry=n;o.position.x=X;o.position.z=Z;o.userData.surfNorth=true;o.updateMatrix();o.updateMatrixWorld(true);g.dispose();return true;}

export function mountSurf(ports:SandPorts,slot:SandSlot):()=>void{
 const sway={value:new T.Vector3()},over=(x:number,z:number)=>{const y=stairY(x,z);return y+swayAt(sway,x,z)*Math.min(1,(y-FOOT_END)/.5);/* the end of the steps meets the sea, not the deck */};let feet=true;const edge=createEdge(),{scene,obs}=ports,offDeck=registerLandableDeck({id:'surf-point',x:POINT.x,z:POINT.z,w:POINT.w,d:POINT.d,yaw:0,height:POINT.y,heightAt:(x,z)=>POINT.y+swayAt(sway,x,z),floating:true}),offStairs=STAIRS.map(s=>registerLandableDeck({id:'surf-stair-'+s.id,...deckToWorld(s.x,s.z),w:s.w,d:s.d,yaw:0,height:POINT.y,heightAt:over,contains:(x,z)=>feet||stairY(x,z)>-.1/* a ride goes no further than the water: there it splashes down as at any shore */,floating:true})),places=DISTRICTS as unknown as Record<string,{name:string;subtitle:string;x:number;z:number}>;
 places.surf={/* the map is open: somebody may come */get name(){wanted=true;return 'The Point';},subtitle:'',/* a flyer stays in the air (travelArrival.ts): short of the deck, so it lies in the middle of the view and not under the feet */get x(){return POINT_ARRIVAL.x+(ports.fly?.()?FLYER_SHORT*FLYER_X:0);},get z(){return POINT_ARRIVAL.z+(ports.fly?.()?FLYER_SHORT*FLYER_Z:0);}};
 const mine=SOLID.map(s=>({...deckToWorld(s.x,s.z),w:s.w,d:s.d,...(s.r?{cornerRadius:s.r}:{})}));obs?.push(...mine);
 stretchOcean(scene);const newSea=SEA_SURF.m?.SEA_SURF_UNIFORMS.uSfAt.value;newSea?.set(POINT.x,POINT.z,POINT.w/2,POINT.d/2);/* sea_surf: the reef, the lace round the deck and the swell are drawn by the ocean itself: no sheet of its own, one draw less */
 // --- what is seen
 const clock={value:0},gate={value:0},mat=pointMaterial(sway,clock,gate),deck=new T.Mesh(pointGeometry(),mat),ball=new T.Mesh(ballGeometry(),mat),sea=new T.Mesh(newSea?new T.BufferGeometry():seaGeometry(),seaMaterial(clock)),still=matchMedia('(prefers-reduced-motion: reduce)'),place=new T.Group();
 place.name='surf-point';deck.position.set(POINT.x,POINT.y,POINT.z);const bw=deckToWorld(SPOTS.ball.x,SPOTS.ball.z);ball.position.set(bw.x,POINT.y+3.05,bw.z);sea.position.y=SEA_Y;sea.name='surf-far-waves';sea.renderOrder=2;deck.name='surf-point-deck';ball.name='surf-point-ball';
 deck.matrixAutoUpdate=false;deck.updateMatrix();sea.matrixAutoUpdate=false;sea.updateMatrix();deck.castShadow=ball.castShadow=true;deck.receiveShadow=true;const lamps=lampGlow(sway);lamps.position.copy(deck.position);lamps.matrixAutoUpdate=false;lamps.updateMatrix();place.add(deck,ball,lamps);if(!newSea)place.add(sea);place.visible=false;
 let last=0;const swing={x:0,z:0,vx:.5,vz:.2};
 (newSea?deck:sea).onBeforeRender=()=>{const t=performance.now(),dt=Math.min(.1,(t-last)/1000);last=t;if(!still.matches){clock.value+=dt;if(near<90)stepSway(sway,dt,clock.value,SEA_SURF.lift);}
  if(near<40){/* the ball hangs still until somebody walks into it: then it swings, as any ball on a rope */const dx=ball.position.x-px,dz=ball.position.z-pz,d=Math.hypot(dx+swing.x*2.3,dz+swing.z*2.3);if(d<.75&&d>.01&&standing){const f=(.75-d)*26*dt*3;swing.vx+=dx/d*f;swing.vz+=dz/d*f;}
   swing.vx-=(swing.x*5.2+swing.vx*.35)*dt;swing.vz-=(swing.z*5.2+swing.vz*.35)*dt;swing.x+=swing.vx*dt;swing.z+=swing.vz*dt;const m=Math.hypot(swing.x,swing.z);if(m>1){swing.x/=m;swing.z/=m;swing.vx*=.5;swing.vz*=.5;}ball.rotation.set(-swing.z,0,swing.x);}};
 scene.add(place);
 // --- the download: once, shared, tried again after a failure
 let px=1e9,pz=1e9,near=1e9,standing=false,next=0,seen=0,load:'idle'|'loading'|'ready'|'fail'='idle',room:SurfRoom|null=null,gone=false,opening=false,since=0,rested=0,time='',lit=0,started=false,taken=0,parts=0,retakes=0;const want=createSurfTrigger(),marks:{want?:number;ready?:number}={};
 type RoomModule=typeof import('./islandRoom');let mod:Promise<RoomModule|null>|null=null,code:RoomModule|null=null;
 const fetchGame=()=>mod??=(load='loading',marks.want??=performance.now(),retryImport(()=>import('./islandRoom')).then(async m=>{await m.preload();code=m;load='ready';marks.ready=performance.now();return m;},e=>{console.error('surf: download',e);load='fail';mod=null;return null;}));
 const slow=()=>{try{const c=(navigator as unknown as {connection?:{saveData?:boolean;effectiveType?:string}}).connection;return !!c&&(!!c.saveData||/2g/.test(c.effectiveType??''));}catch{return false;}};
 const ready=()=>{if(room||!code||gone)return;try{retakes=0;room=code.createSurfRoom({...ports,gate,people:()=>[...(ports.people?.()??[]),...(people?.roots??[])],deck:place,ball,start:deckToWorld(SPOTS.start.x,SPOTS.start.z),onClosed:best=>{log?.stop();room=null;next=0;rested=0;people?.surfed(best);tell(best);}});}catch(e){console.error('surf: get ready',e);load='fail';mod=null;}};
 async function enter(going?:{x:number;z:number}){if(opening||room?.inside)return;hush();opening=true;since=performance.now();label();const m=await fetchGame();if(gone)return;if(m){ready();try{if(room){ports.onOpen();await room.open(going);log?.start(room);}}catch(e){console.error('surf: open',e);room?.dispose();room=null;load='fail';}}opening=false;label();}
 // --- back on the deck: the best ride of this visit, for a few seconds
 let line:HTMLElement|null=null,lineOff:ReturnType<typeof setTimeout>|undefined;
 /** The visit counter (lib/analytics/surfWatch.ts), from the first step on the deck on. */let log:SurfLog|null=null,asked=false;islandDay();const listen=()=>{asked=true;void import('../analytics/surfWatch').then(m=>{if(!gone){log=m.surfLog();if(room?.inside)log.start(room);}}).catch(()=>{});};
 const hush=()=>{clearTimeout(lineOff);line?.remove();line=null;};
 const tell=(best:Visit|null)=>{hush();const text=bestLine(best);if(!text||gone)return;line=document.createElement('p');line.className=styles.best;line.setAttribute('role','status');line.setAttribute('data-surf-best','');line.textContent=text;(document.querySelector('.town-app')??document.body).appendChild(line);lineOff=setTimeout(hush,5200);};
 const count=()=>{let n=0;for(const c of scene.children)n+=1+c.children.length;return n;};
 // --- the people who teach here (deckPeople.ts): a chunk of its own, fetched when you come near or look at the map
 let people:DeckPeople|null=null,peopleAsked=false,wanted=false;
 const fetchPeople=()=>{if(peopleAsked||!ports.npcs)return;peopleAsked=true;void retryImport(()=>import('./deckPeople')).then(m=>{if(!gone)people=m.createDeckPeople({ports,slot,sway,place,mat,still,surf:enter});},()=>{setTimeout(()=>{peopleAsked=false;},8000);});};
 /** Straight through the gate at a run: the way out to the waves goes on from there, nothing to press (owner, Dec 27 2026: "more seamless"). Only when the ride is ready to start at once, else it is the jump into the water as before; armed again once you have stood further in. */
 let qx=NaN,qz=0,qt=0,armed=true;
 const through=(c:SandPromptArgs,now:number)=>{const s=(now-qt)/1000,vx=(c.x-qx)/s,vz=(c.z-qz)/s,out=POINT.z-POINT.d/2-c.z;qx=c.x;qz=c.z;qt=now;if(out<-1.3)armed=true;return armed&&s>.004&&s<.12&&out>-.6&&out<.1&&Math.abs(c.x-POINT.x-SPOTS.gate.x)<1.35&&vz<-1.4&&Math.hypot(vx,vz)<9?{x:vx,z:vz}:null;};
 // --- the pills
 let surf:HTMLButtonElement|null=null,board:HTMLButtonElement|null=null;const at=new T.Vector3();
 const label=()=>{if(surf)surf.textContent=opening&&!room?.inside?performance.now()-since<250&&load==='ready'?'Surf':'Getting your board…':load==='fail'?'Try again':'Surf';};
 const pill=(c:SandPromptArgs,name:string,text:string,aria:string,go:()=>void)=>{const host=c.ui<HTMLElement>('[data-cafe-go]')?.parentElement;if(!host)return null;const b=document.createElement('button');b.type='button';b.className='store-enter-prompt';b.setAttribute(name,'');b.setAttribute('aria-label',aria);b.textContent=text;b.hidden=true;b.addEventListener('click',go);host.appendChild(b);return b;};
 const show=(c:SandPromptArgs,b:HTMLButtonElement|null,on:boolean,s:{x:number;z:number},up:number)=>{if(!b)return;let hidden=!on;if(on){const w=deckToWorld(s.x,s.z);at.set(w.x,POINT.y+up,w.z).project(c.camera);hidden=at.z<-1||at.z>1;if(!hidden)c.place(b,Math.max(75,Math.min(c.width-75,(at.x+1)*c.width/2)),Math.max(90,Math.min(c.height-160,(1-at.y)*c.height/2)));}c.hide(b,hidden);};
 swimWall.f=edge.wall;
 /* leaving the deck beside its stairs: the island's own jump, which ends in the splash. The roofs' chunk sets its rule for the same moment, sooner or later: both are kept */
 const hooks=ports.rt?.hooks;let theirs=hooks?.edge;if(hooks)Object.defineProperty(hooks,'edge',{configurable:true,enumerable:true,get:()=>edgeRule,set:f=>{theirs=f;}});
 const edgeRule:NonNullable<typeof theirs>=(p,v,mode,floor)=>edge.off(p,v,mode,ports.rt!.state.height)??theirs?.(p,v,mode,floor)??null;
 slot.s=c=>{if(room?.inside)return null;feet=c.onFoot||!!c.wading;edge.at(c.x,c.z,ports.rt!.state.height<.02);const t=performance.now();const dt=(t-seen)/1000,moved=Math.hypot(c.x-px,c.z-pz);
  if(t>=next){next=t+CHECK_MS;seen=t;px=c.x;pz=c.z;near=Math.hypot(px-POINT.x,pz-POINT.z);standing=c.onFoot&&Math.abs(px-POINT.x)<=POINT.w/2&&Math.abs(pz-POINT.z)<=POINT.d/2;if(standing&&!asked)listen();place.visible=near<SEE||pz<-150;deck.visible=ball.visible=near<SEE;lamps.visible=lampsLit();
   if(near<PEOPLE||wanted)fetchPeople();
   if(load==='idle'&&want(px,pz,dt,onLand(px,pz)&&!standing)&&!slow())void fetchGame();
   /* the programs and the water are made while you walk about the deck, so the tap answers at once; given back when you are gone */
   if(code&&code.islandTime()!==time){/* the light goes over in about 3 s: the island's picture waits for it */time=code.islandTime();if(room&&!opening){room.dispose();room=null;}lit=t+(started?3300:0);started=true;}
   rested=standing&&moved<1.5?rested+dt:0;if(rested>.3&&t>=lit&&load==='ready')ready();if(room&&near>TIDY&&!opening){room.dispose();room=null;}if(opening)label();}
  else if(standing){px=c.x;pz=c.z;}
  const busy=!!people&&near<LIVE&&people.tick({x:c.x,z:c.z,distance:near}),going=through(c,t);
  if(going&&c.onFoot&&c.canEnter&&!busy&&!opening&&t>=lit&&load==='ready'&&room?.seenIsland&&room.view.phase==='ready'){armed=false;void enter(going);return null;}
  if(room&&!opening&&t>=lit){if(!room.seenIsland){room.picture();if(room.seenIsland){taken=t;parts=count();}}
   else if(retakes<4&&t-taken>4000){taken=t-3000;/* once a second: did a part of the island come in later (the stadium is built when you are near it)? */if(count()!==parts){retakes++;room.retake();}}}
  if(!standing||!c.canEnter||busy){surf&&c.hide(surf,!opening);board&&c.hide(board,true);return null;}
  surf??=pill(c,'data-surf-go','Surf','Surf at The Point',()=>void enter());
  const lx=c.x-POINT.x,lz=c.z-POINT.z,dg=Math.hypot(lx-SPOTS.gate.x,lz-SPOTS.gate.z),db=people?.ready?boardNear(lx,lz):99,key=dg<REACH?'surf:gate':db<9?'surf:board':null;
  if(db<9)board??=pill(c,'data-surf-board','Balance','Balance on the board for ten seconds',()=>void people?.start());show(c,board,key==='surf:board'&&c.focusKey===key,BOARD_PILL,1.25);
  show(c,surf,opening||key==='surf:gate'&&c.focusKey===key,PILL,1.25);if(key==='surf:gate'&&!opening)label();
  return key?{key,distance:key==='surf:gate'?dg:db}:null;};
 const hook={get load(){return load;},get room(){return room;},get people(){return people;},enter,marks,fetchGame,ready};(window as unknown as {__surfIsle?:unknown}).__surfIsle=hook;
 return()=>{gone=true;log?.stop(false);hush();newSea?.set(0,0,0,0);slot.s=undefined;room?.dispose();room=null;people?.dispose();people=null;surf?.remove();board?.remove();offDeck();for(const f of offStairs)f();swimWall.f=undefined;if(hooks)Object.defineProperty(hooks,'edge',{configurable:true,enumerable:true,writable:true,value:theirs});delete places.surf;if(obs)for(const o of mine){const k=obs.indexOf(o);if(k>=0)obs.splice(k,1);}place.removeFromParent();for(const m of [deck,ball,sea,lamps])m.geometry.dispose();mat.dispose();(lamps.material as T.Material).dispose();(sea.material as T.Material).dispose();delete (window as unknown as {__surfIsle?:unknown}).__surfIsle;};
}
/** Further away than this the made water and programs are given back (m). */
const TIDY=140;
