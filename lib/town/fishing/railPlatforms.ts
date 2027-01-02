/**
 * FISHING PLATFORMS BESIDE THE ISLAND LINE'S BRIDGES (Jan 1 2027, ?hands=1). The deck is the train's: nobody casts from the rails. Four small wooden platforms hang
 * outside the kerb, two on the south bridge and two by the Starfish Sandbar, each between two piers.
 * Pure but for `platformGeometry`; handsTown.ts puts them up at runtime, so the baked island knows nothing of them (tests/fish-anywhere.cjs).
 */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {SANDBAR_HUMP,SOUTH_BRIDGE,trackAt} from '../trainTrack';
import {trainLayout,trainWalkHeight,KERB} from '../trainLayout';
import type {LandableDeck} from '../landableDecks';

/** In the platform's own frame: u along the track, v out from the middle of the track. */
export const PLATFORM={long:3.4,v0:1.2,v1:4.1,/** the gap in the kerb and the rail */mouth:2.3,rail:.95} as const;
export type Platform={id:string;s:number;/** the middle of the track there */x:number;z:number;tx:number;tz:number;/** out */nx:number;nz:number;y:number};
/** s on the track, in the middle between two piers (the wire's poles stand at the piers only), and the side: by the sandbar the north one, where no shark swims close by. */
const AT=()=>[[SOUTH_BRIDGE.mid-58,1],[SOUTH_BRIDGE.mid+58,1],[SANDBAR_HUMP.mid-22,-1],[SANDBAR_HUMP.mid+18,-1]] as const;
let made:Platform[]|null=null;
export function railPlatforms():readonly Platform[]{if(made)return made;trainLayout();
 return made=AT().map(([s,side],i)=>{const t=trackAt(s);return {id:'rod-platform-'+i,s,x:t.x,z:t.z,tx:t.tx,tz:t.tz,nx:t.tz*side,nz:-t.tx*side,y:trainWalkHeight(t.x,t.z)};});}
export const local=(p:Platform,x:number,z:number)=>({u:(x-p.x)*p.tx+(z-p.z)*p.tz,v:(x-p.x)*p.nx+(z-p.z)*p.nz});
export const world=(p:Platform,u:number,v:number)=>({x:p.x+p.tx*u+p.nx*v,z:p.z+p.tz*u+p.nz*v});
const inside=(p:Platform,x:number,z:number)=>{const {u,v}=local(p,x,z);return Math.abs(u)<=PLATFORM.long/2&&v>=PLATFORM.v0&&v<=PLATFORM.v1;};
const near=(p:Platform,x:number,z:number)=>Math.abs(x-p.x)<6&&Math.abs(z-p.z)<6;
/** Ground for a walker, no shelf round it in the sea. */
export const platformDeck=(p:Platform):LandableDeck=>{const c=world(p,0,(PLATFORM.v0+PLATFORM.v1)/2);return {id:p.id,x:c.x,z:c.z,w:PLATFORM.v1+1,d:PLATFORM.v1+1,yaw:0,height:p.y,floating:true,contains:(x,z)=>inside(p,x,z),
 distance:(x,z)=>{const {u,v}=local(p,x,z);return Math.hypot(Math.max(0,Math.abs(u)-PLATFORM.long/2),Math.max(0,PLATFORM.v0-v,v-PLATFORM.v1));}};};
export const onPlatform=(x:number,z:number)=>railPlatforms().some(p=>near(p,x,z)&&inside(p,x,z));
/** Where the kerb lets a walker out to the platform and back. */
export const platformGap=(x:number,z:number)=>railPlatforms().some(p=>{if(!near(p,x,z))return false;const {u,v}=local(p,x,z);return Math.abs(u)<PLATFORM.mouth/2&&v>KERB-.5&&v<PLATFORM.v1;});
export type RailBox={x:number;z:number;w:number;d:number;floor:number;top:number};
/** The rail as a row of small boxes (colliders lie square to the map, the track does not): three sides, and a post on either side of the mouth. */
export function platformSolids(p:Platform):RailBox[]{const o:RailBox[]=[],step=.28,w=.3,put=(u:number,v:number)=>{const q=world(p,u,v);o.push({x:q.x,z:q.z,w,d:w,floor:p.y-.2,top:p.y+PLATFORM.rail});},h=PLATFORM.long/2;
 for(let v=PLATFORM.v0+.1;v<=PLATFORM.v1;v+=step){put(-h,v);put(h,v);}for(let u=-h;u<=h+1e-6;u+=PLATFORM.long/12)put(u,PLATFORM.v1);for(const s of [-1,1])for(let u=PLATFORM.mouth/2+.2;u<h;u+=step)put(s*u,PLATFORM.v0+.1);return o;}

const WOOD=['#c98f5a','#bd834f','#d29b66'],BEAM='#8a5a38',CREAM='#fff0cc',CORAL='#ee7b52',GREEN='#294f43';
/** Planks, rail, two struts to the pier's side, a holder for rods and a bucket: one merged, vertex coloured mesh for all four. */
export function platformGeometry(){const all:T.BufferGeometry[]=[],m=new T.Matrix4(),q=new T.Quaternion(),c=new T.Color();
 for(const p of railPlatforms()){const X=new T.Vector3(p.tx,0,p.tz),Y=new T.Vector3(0,1,0),Z=new T.Vector3().crossVectors(X,Y),flip=Z.x*p.nx+Z.z*p.nz<0?-1:1;
  const add=(g:T.BufferGeometry,color:string,u:number,y:number,v:number)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.deleteAttribute('uv');n.translate(u,y,v*flip);const k=n.getAttribute('position').count,a=new Float32Array(k*3);c.set(color);for(let i=0;i<k;i++)c.toArray(a,i*3);n.setAttribute('color',new T.BufferAttribute(a,3));
   q.setFromRotationMatrix(m.makeBasis(X,Y,Z));n.applyMatrix4(m.compose(new T.Vector3(p.x,p.y,p.z),q,new T.Vector3(1,1,1)));all.push(n);};
  const h=PLATFORM.long/2,{v0,v1,rail}=PLATFORM,mid=(v0+v1)/2,deep=v1-v0,box=(w:number,y:number,d:number)=>new T.BoxGeometry(w,y,d);
  for(let i=0;i<10;i++)add(box(PLATFORM.long/10-.03,.08,deep),WOOD[i%3],-h+(i+.5)*PLATFORM.long/10,-.04,mid);
  for(const u of [-h+.25,h-.25]){add(box(.16,.2,deep+.3),BEAM,u,-.18,mid-.15);add(box(.14,.14,Math.hypot(deep,1.5)).rotateX(flip*-Math.atan2(1.5,deep)),BEAM,u,-.95,mid);}
  for(const [u,v] of [[-h,v0+.1],[h,v0+.1],[-h,mid],[h,mid],[-h,v1],[0,v1],[h,v1]])add(box(.13,rail+.1,.13),CREAM,u,rail/2,v);
  for(const y of [rail*.5,rail]){add(box(PLATFORM.long+.13,.09,.09),y===rail?CORAL:CREAM,0,y,v1);for(const u of [-h,h])add(box(.09,.09,deep),y===rail?CORAL:CREAM,u,y,mid);}
  add(new T.CylinderGeometry(.19,.15,.3,10),'#8fb3c2',h-.4,.15,v1-.4);add(box(.5,.34,.12),GREEN,-h+.4,.62,v1-.14);for(const k of [-.14,.14])add(new T.CylinderGeometry(.018,.03,1.7,5).rotateX(flip*.18),'#213d49',-h+.4+k,1.15,v1-.02);
 }
 const g=mergeGeometries(all)!;all.forEach(x=>x.dispose());g.computeBoundingSphere();return g;}
