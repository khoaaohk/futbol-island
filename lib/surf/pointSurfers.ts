/**
 * WHO SURFS, SEEN FROM THE ISLAND (Dec 29 2026; owner: "You should be able to see anyone that's playing on the public game"). The other players who are out surfing sit on their boards in the water off
 * The Point, where the ride itself lies in the island's sea, looking out for the next wave.
 *  what is known   of a surfer the relay tells one thing: they are busy, on the deck (lib/multiplayer/presence.ts `onThePoint`). Where on the wave they are it does not say, so nobody is shown riding one;
 *                  before, they stood in a green bubble on the planks
 *  who draws them  the island's own layer (lib/graphics/remoteAvatars.ts), by all its rules: a stranger's made-up name, Hide and Report, how many bodies, the line "Surfing". Here are only the seat, by
 *                  the hook in roomParty.ts (`elsewhere`), and the boards: one drawing each, in the deck's own paint, made when the first of them is out there
 *  coming, going   they shrink away where they stood and grow where they are, as whoever jumps to another place on the island; whoever leaves the game takes their board along
 * Part of the deck people's chunk (deckPeople.ts): fetched within 190 m of the deck, nothing of it is in the first download.
 */
import * as T from 'three';
import {Mode} from '../../multiplayer/protocol';
import {npcSeatPose,BENCH} from '../graphics/npcSeatPose';
import {SEA_SURF} from '../graphics/seaSurf';
import type {TrickPose} from '../graphics/trickPose';
import {onThePoint,presenceIconAt,presenceTextAt} from '../multiplayer/presence';
import {elsewhere} from '../multiplayer/roomParty';
import {POINT} from './islandArea';
import {boardShape,Parts,SPOTS} from './islandLook';
import {swayAt,type Sway} from './islandSway';
/** The places in the line-up, from the spot where a ride begins (m): beside it and further out, never in the way from the ramp to it. */
export const LINE_UP:readonly (readonly [x:number,z:number,/** how far they look round from straight out */turn:number])[]=[[-5.5,-1.5,.35],[5.5,-1,-.3],[-11,-3,.5],[11,-2.5,-.45],[-16,-5,.3],[16,-4.5,-.5]];
export const SIT={/** m: the deck of the board over the water with somebody on it */board:.06,/** s to go here and to come there */go:.35,/** what a remote body is drawn at (remoteAvatars.ts BODY_SCALE) */size:1.12} as const;
const /** the line they had on the deck */SURFING=presenceIconAt('busy',0,POINT.x,POINT.z)+' '+presenceTextAt('busy',0,POINT.x,POINT.z),SEA=-.43,PAINT=[['#ee7b52','#fff2cd'],['#2f9fc4','#ffffff'],['#f0c04e','#ee7b52'],['#5fa777','#fff2cd'],['#ffffff','#2f9fc4'],['#fff2cd','#ee7b52']] as const;
/** Astride: the island's bench seat with the legs either side of the board, in the water. */
export function astride(){const p=npcSeatPose('bench');p.w=1;p.headPitch=-.04;p.torsoPitch=.05;p.legs.forEach((l,i)=>{l.x=i?.34:-.34;l.y=p.pelvisY-.40;l.z=p.pelvisZ+.24;l.toe=.35;});return p;}
export type Seated={x:number;y:number;z:number;yaw:number;fade:number;speed:number;mode:number;zone:number;flags?:number;activity?:number;seated?:boolean;sit?:TrickPose|null;say?:string};
type Out={slot:number;/** 0 = where the wire has them .. 1 = on the board */u:number;seen:number;on:boolean};
export function createPointSurfers(o:{place:T.Group;mat:T.Material;sway:Sway;now?:()=>number}){
 const now=o.now??(()=>performance.now()),out=new Map<number,Out>(),boards:T.Mesh[]=[],used:number[]=LINE_UP.map(()=>-1e9),pose=astride();let t0=now();
 const board=(i:number)=>{let m=boards[i];if(m)return m;const [a,b]=PAINT[i];m=boards[i]=new T.Mesh(new Parts().add(boardShape(2.3,.62,.1),0,0,0,a).add(boardShape(1.9,.18,.13),0,0,0,b).done(),o.mat);m.name='surf-point-board-'+i;m.castShadow=false;m.matrixAutoUpdate=false;m.visible=false;o.place.add(m);return m;};
 const free=()=>{const t=new Set<number>();for(const q of out.values())t.add(q.slot);return LINE_UP.findIndex((_,i)=>!t.has(i));};
 /** The island's sample of one of the others, once a picture: whoever surfs is put on their board. */
 const sit=(id:number,p:Seated)=>{const t=now(),surfs=p.mode===Mode.Busy&&!((p.flags??0)&2)&&onThePoint('busy',p.activity??0,p.x,p.z);let q=out.get(id);if(!q){if(!surfs)return;const slot=free();if(slot<0)return;/* the line-up is full: they stand on the deck, as before */out.set(id,q={slot,u:0,seen:t,on:true});}
  const dt=Math.min(.1,Math.max(0,(t-q.seen)/1000));if(t-q.seen>1000&&surfs)q.u=1;/* the island slept in between: they have been there all along */q.seen=t;q.on=surfs;q.u=Math.max(0,Math.min(1,q.u+(surfs?dt:-dt)/(2*SIT.go)));if(!surfs&&q.u<=0){out.delete(id);return;}
  const k=Math.abs(q.u*2-1);p.fade*=k;if(q.u<.5){if(surfs)p.mode=Mode.Idle;return;}
  const [x,z,turn]=LINE_UP[q.slot],X=POINT.x+SPOTS.start.x+x,Z=POINT.z+SPOTS.start.z+z,w=t/1000+q.slot*1.7,lift=(SEA_SURF.lift?.(X,Z,true)??0)+.03*Math.sin(w*1.3),y=SEA+lift+SIT.board,yaw=Math.PI+turn+.12*Math.sin(w*.31);
  p.x=X;p.y=y-(BENCH.seatTop+.004)*SIT.size;p.z=Z;p.yaw=yaw;p.speed=0;p.mode=Mode.Idle;p.zone=0;p.flags=0;p.seated=true;p.sit=pose;p.say=SURFING;
  /* the board is in the deck's paint, and that sways with the deck: taken off again */const m=board(q.slot);m.rotation.set(.05+.025*Math.sin(w*1.1),yaw+Math.PI,.03*Math.sin(w*.9+1),'YXZ');m.position.set(X,y-.05-swayAt(o.sway,X,Z),Z);m.scale.setScalar(Math.max(.001,k));m.updateMatrix();m.updateMatrixWorld(true);m.visible=true;used[q.slot]=t;};
 elsewhere.f=(id,p)=>{const t=now();if(t-t0>250){t0=t;tidy();}sit(id,p as Seated);};
 /** Whoever left takes their board along (their body goes in a second: remoteAvatars.ts SAVER_FADE_SECONDS); also when nobody is left to sample. */
 const tidy=()=>{const t=now();for(const [id,q] of out)if(t-q.seen>1500)out.delete(id);boards.forEach((m,i)=>{if(!m?.visible)return;const k=1-(t-used[i]-80)/900;if(k<=.02)m.visible=false;else if(k<1){m.scale.setScalar(k);m.updateMatrix();m.updateMatrixWorld(true);}});};
 return{tidy,boards,out:out as ReadonlyMap<number,Out>,pose,dispose(){elsewhere.f=null;for(const m of boards)if(m){m.removeFromParent();m.geometry.dispose();}boards.length=0;out.clear();}};}
