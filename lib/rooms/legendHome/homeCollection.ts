import {HOME} from './homeLayout';
/**
 * Nando's home: PLACES FOR WHAT A PLAYER COLLECTS (owner, Dec 31 2026: "the home can also house all of the items and badges collected").
 * Pure data. A slot = a place on a shelf (kind, index, middle, size, the way it faces). Empty places show a soft mark in the wood. ./homeCollect.ts
 * draws them and fills the kinds that have a reader. To add a kind: give it a reader in homeCollect.ts READERS (how many / which are owned
 * from the existing save) and a small model; the slots are here already.
 * The ten hooks on the gallery wall are slots too (kind 'shirt', index = the shirt number): a later badge wall, empty for now.
 */
export type CollectKind='ball'|'fish'|'card'|'book'|'trophy'|'sea'|'beach'|'shirt';
export type Slot={id:string;kind:CollectKind;n:number;at:[number,number,number];/** width, height, depth */size:[number,number,number];/** yaw it faces */face:number};
const L=HOME.floors[2],G=HOME.floors[1];
export type Shelf={x:number;y:number;z:number;/** along z */len:number;side:-1|1;h:number;kind:CollectKind;per:number;size:[number,number,number]};
/** The loft's shelf walls: two low walls under the slope (x = -2.2 and 2.2), three boards each; and two boards on the gable beside the window. */
export const SHELVES:readonly Shelf[]=[
 {side:1,x:2.08,y:L+.22,z:3.02,len:1.36,h:.3,kind:'fish',per:5,size:[.24,.16,.12]},{side:1,x:2.08,y:L+.56,z:3.02,len:1.36,h:.3,kind:'trophy',per:5,size:[.2,.22,.16]},{side:1,x:2.08,y:L+.9,z:3.02,len:1.36,h:.3,kind:'card',per:8,size:[.14,.2,.03]},
 {side:-1,x:-2.08,y:L+.62,z:3.42,len:2,h:.3,kind:'ball',per:9,size:[.18,.18,.18]},{side:-1,x:-2.08,y:L+.96,z:3.42,len:2,h:.3,kind:'ball',per:9,size:[.18,.18,.18]}];
export const GABLE_SHELVES=[{x:-1.12,y:L+1.02,z:4.34,len:.95,kind:'book' as const,per:8,size:[.07,.22,.16] as [number,number,number]},{x:-1.02,y:L+1.42,z:4.34,len:.75,kind:'sea' as const,per:4,size:[.14,.14,.14] as [number,number,number]},{x:1.7,y:L+1.36,z:4.34,len:.46,kind:'beach' as const,per:3,size:[.14,.14,.14] as [number,number,number]}];
export const HOOK_NUMBERS=[1,2,3,4,5,6,7,9,10,11] as const;
/** Hook n: two rows either side of his own shirt. */
export function hookAt(i:number):[number,number,number]{const row=i<6?0:1,k=row?i-6:i,xs=row?[-1.52,-.98,.98,1.52]:[-1.58,-1.08,-.62,.62,1.08,1.58];return [3.35+xs[k],G+(row?1.16:1.94),4.4];}
export const SLOTS:readonly Slot[]=[
 ...SHELVES.flatMap((s,j)=>Array.from({length:s.per},(_,i):Slot=>{const before=SHELVES.slice(0,j).filter(q=>q.kind===s.kind).reduce((a,q)=>a+q.per,0);return {id:`${s.kind}-${before+i}`,kind:s.kind,n:before+i,at:[s.x,s.y+.012+s.size[1]/2,s.z-s.len/2+s.len*(i+.5)/s.per],size:s.size,face:-s.side*Math.PI/2};})),
 ...GABLE_SHELVES.flatMap(s=>Array.from({length:s.per},(_,i):Slot=>({id:`${s.kind}-${i}`,kind:s.kind,n:i,at:[s.x-s.len/2+s.len*(i+.5)/s.per,s.y+.012+s.size[1]/2,s.z],size:s.size,face:Math.PI}))),
 ...HOOK_NUMBERS.map((n,i):Slot=>{const [x,y,z]=hookAt(i);return {id:`shirt-${n}`,kind:'shirt',n,at:[x,y-.3,z-.04],size:[.42,.5,.08],face:Math.PI};})];
