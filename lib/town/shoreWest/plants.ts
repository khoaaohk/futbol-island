// What grows on the west cliffs (?shore=1): coconut palms in groves, undergrowth in layers, creepers over the brinks (shapes: tropic.ts, places: tropicPlan.ts, written by scripts/west/plant.cjs).
// KEPT FREE, by plant.cjs and again by tests/west-tropic.cjs: the ways up, a lawn to land on on every top, the windows to the sea, the arch and what one sees through it, the rails.
// The low growth rides in the cliffs' own mesh (look.ts), so it costs no draw; it holds 65,535 corners, rock and all. The palms are one mesh of their own (palms.ts). Nothing here is solid but the palms' trunks.
import type {WALLS} from '../walls';
import type {Part} from '../coveParts';
import {sweepLine,trunkRadius} from '../palmSweep';
import {trunk} from './trunk';
import {grassAt,topAt} from './index';
import {edgeAt,letEdgesGo} from './brink';
import {coco,grow,Maker,type Coco,type Spot} from './tropic';
import {COCOS,SPOTS} from './tropicPlan';
import {BEACH_COCOS,BEACH_SPOTS} from './beachPalms.data';
const RAD=Math.PI/180;
const read=(t:string):readonly Coco[]=>t.split(';').filter(Boolean).map(l=>{const [x,z,length,foot,tip,to,bow,nuts,dry,crown]=l.split(',').map(Number);return {x:x/10,z:z/10,length:length/10,foot,tip,to:to*RAD,bow:bow/100,nuts,dry,crown:crown/100};});
export const WEST_PALMS=read(COCOS);
/** West Beach, between the rails and the sea: groups on the sand, and palms that lie out over the water (scripts/west/beach.cjs; Khoa, Dec 31 2026: "some curve and over the water"). */
export const BEACH_PALMS=read(BEACH_COCOS);
export const WEST_SPOTS:readonly Spot[]=SPOTS.split('|').flatMap(k=>k.slice(1).split(';').map(l=>{const [x,z,s,v,a]=l.split(',').map(Number);return [k[0],x/10,z/10,s/100,v,a*RAD] as const;}));
type Art=NonNullable<typeof WALLS.m>;
/** Beyond this share of the lamps' distance (squared; 57 m, less on a warm phone) what grows is drawn as a few faces, small things not at all; the few faces also throw the shadows. */
export const SKETCH=.9;
/** One thing that grows: its pieces (lod 1 from far, 2 from near, 0 always, 3 a few faces), where its distance is measured from, how far its fine form reaches (a share of the lamps' distance), and what the game wants to know of it. */
export type Grown={kind:string;parts:Part[];near:number;spot:{x:number;y:number;z:number};box:{min:{x:number;y:number;z:number};max:{x:number;y:number;z:number}};foot:{x:number;y:number;z:number};record?:object;posts?:object[];beams?:object[]};
const planted=(p:Coco,art:Art):Grown=>{const line=sweepLine(p),rad=trunkRadius(p),{g,hub:[X,Y,Z],at}=coco(p,line,rad,grassAt,art);
  /* the crown's own place: where the camera keeps out, where leaves fall from; its box reaches back to the foot */
  return {...g,...trunk(p,at,rad,grassAt),record:{kind:'palm',x:X,z:Z,w:2*Math.abs(X-p.x)+.45,d:2*Math.abs(Z-p.z)+.45,visualW:6.5*p.crown,visualD:6.5*p.crown,canopyHeight:Y,baseY:g.foot.y}};};
/** The beach's palms, each with the tufts at its feet as part of itself: the cliffs' mesh is full, and these are gone with the palm's plain form. */
export function* growBeach(art:Art):Generator<undefined,Grown[]>{const feet=BEACH_SPOTS.split('|').filter(Boolean).flatMap(k=>k.slice(1).split(';').map(l=>{const [i,x,z,s,v,a]=l.split(',').map(Number);return {i,g:grow([k[0],x/10,z/10,s/100,v,a*RAD],grassAt,topAt,art,new Maker(),edgeAt)};})),out:Grown[]=[];
 for(const [i,p] of BEACH_PALMS.entries()){const g=planted(p,art);out.push({...g,parts:[...g.parts,...feet.filter(f=>f.i===i).flatMap(f=>f.g.parts)]});if(i%6===5)yield;}return out;}
export function* growWest(art:Art):Generator<undefined,Grown[]>{const out:Grown[]=[];
 for(const [k,p] of WEST_PALMS.entries()){out.push(planted(p,art));if(k%6===5)yield;}
 for(const [k,s] of WEST_SPOTS.entries()){out.push(grow(s,grassAt,topAt,art,new Maker(null,true),edgeAt));if(k%16===15)yield;}letEdgesGo();return out;}
