// What grows on the green bank round the raised stadium (?shore=1): coconut palms in loose groups, ferns, broad leaves, bananas, flowering shrubs, tufts and a few stones, open lawn between them.
// The shapes are the west cliffs' (../shoreWest/tropic.ts: one set of corners for near, plain and far), the places come from scripts/bake-stadium-bank.cjs (bank.data.ts), which keeps the ways, stairs, rails,
// walls, the West Gate with the stadium's name and Gate C free. northGreen.ts lays them in one mesh of their own. Only the trunks are solid.
import * as T from 'three';
import {sweepLine,trunkRadius} from '../palmSweep';
import {coco,grow,type Coco,type Spot} from '../shoreWest/tropic';
import {trunk} from '../shoreWest/trunk';
import type {Grown} from '../shoreWest/plants';
import type {WALLS} from '../walls';
import {BANK_PALMS,BANK_SPOTS} from './bank.data';
/** Fine to 22 m, plain to 62 (palms) and 41 (all else), a few faces beyond: shares of the lamps' distance squared (northGreen.ts). */const PALM={near:.1,few:.78},LOW={few:.35};
const RAD=Math.PI/180;
export const bankPalms=():Coco[]=>BANK_PALMS.split(';').map(l=>{const [x,z,length,foot,tip,to,bow,nuts,dry,crown]=l.split(',').map(Number);return {x:x/10,z:z/10,length:length/10,foot,tip,to:to*RAD,bow:bow/100,nuts,dry,crown:crown/100,...(foot<56?{hold:1.2}:{})};});
export const bankSpots=():Spot[]=>BANK_SPOTS.split('|').flatMap(k=>k.slice(1).split(';').map(l=>{const [x,z,s,v,a]=l.split(',').map(Number);return [k[0],x/10,z/10,s/100,v,a*RAD] as const;}));
export function* growBank(ground:(x:number,z:number)=>number,art:NonNullable<typeof WALLS.m>,palms=bankPalms(),spots=bankSpots()):Generator<undefined,Grown[]>{const out:Grown[]=[],box=(g:Grown)=>new T.Box3(new T.Vector3().copy(g.box.min as T.Vector3),new T.Vector3().copy(g.box.max as T.Vector3));
 for(const [k,p] of palms.entries()){const rad=trunkRadius(p),{g,hub:[x,y,z],at}=coco(p,sweepLine(p),rad,ground,art);
  out.push({...g,box:box(g),...trunk(p,at,rad,ground),...PALM,record:{kind:'palm',x,z,w:2*Math.abs(x-p.x)+.45,d:2*Math.abs(z-p.z)+.45,visualW:6.5*p.crown,visualD:6.5*p.crown,canopyHeight:y,baseY:g.foot.y}});if(k%6===5)yield;}
 for(const [k,s] of spots.entries()){const g=grow(s,ground,ground,art);out.push({...g,box:box(g),...LOW} as Grown);if(k%16===15)yield;}return out;}
