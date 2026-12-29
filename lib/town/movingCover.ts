// In rowSlide.ts's chunk (not in the first load): the tags reach it through npcTagFocus.ts tagCover.
import {segmentHitsSolid,type TagSolid} from './tagOcclusion';
import {PICKUP_CAB} from './vehicleSizes';
// ---- Moving things that hide a person hide their tag too (owner, Dec 23 2026: "the text for the npc is showing through the train").
// tagOcclusion.ts knows what stands still; a train and a pickup are asked here, where they are now. The line goes from the person's
// HEAD to the camera (not from the tag over it): a person seen over the roof keeps the tag, one behind the car loses it (the windows
// do not count). A box holding the head or the lens is skipped: riders keep theirs, and so does the view from inside the car.
/** the drawn car (trainCarModel.ts HALF_W, ROOF_TOP; trainSchedule.ts CAR_LENGTH / 2 + half the gangway), the pickup's cab; the head (m over the feet); ms a set of boxes is good for */
export const COVER={hw:1.4,hd:6.2,y0:.3,y1:3.75,cab:PICKUP_CAB,head:1.5,fresh:40,reach:60} as const;
type V={x:number;y:number;z:number};
type Trains={states:readonly {s:number}[];carMatrixOf(k:number,c:number,out:never):{elements:ArrayLike<number>}};
type Car={pickup:boolean;group:{visible:boolean;position:{x:number;y:number;z:number};rotation:{y:number}}};
type Src={trains?:Trains|null;streetTraffic?:{root:{visible:boolean};cars:readonly Car[]}};
const boxes:TagSolid[]=[];let n=0,at=-1;
/** the 16 floats trainRunning.ts writes a car's place into (no three.js here; camViews/index.ts does the same) */
const mat={elements:new Float64Array(16),makeBasis(x:V,y:V,z:V){const e=this.elements;e[0]=x.x;e[1]=x.y;e[2]=x.z;e[4]=y.x;e[5]=y.y;e[6]=y.z;e[8]=z.x;e[9]=z.y;e[10]=z.z;return this;},setPosition(x:number,y:number,z:number){const e=this.elements;e[12]=x;e[13]=y;e[14]=z;return this;}};
const put=(x:number,z:number,c:number,s:number,hw:number,hd:number,y0:number,y1:number)=>{const q=boxes[n]??={x:0,z:0,hw:0,hd:0,c:1,s:0,y0:0,y1:0,reach:0,kind:'moving'};n++;q.x=x;q.z=z;q.c=c;q.s=s;q.hw=hw;q.hd=hd;q.y0=y0;q.y1=y1;q.reach=hw+hd;};
function gather(cx:number,cz:number){const g=globalThis as {__fi2?:Src},T=g.__fi2?.trains,S=g.__fi2?.streetTraffic;n=0;
 if(T){for(let k=0;k<T.states.length;k++)for(let c=0;c<2;c++){const e=T.carMatrixOf(k,c,mat as never).elements;if(Math.abs(e[12]-cx)+Math.abs(e[14]-cz)>COVER.reach)continue;
  const l=Math.sqrt(e[0]*e[0]+e[2]*e[2])||1;put(e[12],e[14],e[0]/l,e[2]/l,COVER.hw,COVER.hd,e[13]+COVER.y0,e[13]+COVER.y1);}}
 if(S?.root.visible)for(const q of S.cars){if(!q.pickup||!q.group.visible)continue;const p=q.group.position,C=COVER.cab;if(Math.abs(p.x-cx)+Math.abs(p.z-cz)>COVER.reach)continue;const c=Math.cos(q.group.rotation.y),s=Math.sin(q.group.rotation.y);put(p.x+s*C.at,p.z+c*C.at,c,-s,C.hw,C.hd,p.y,p.y+C.y1);}}
const inside=(x:number,y:number,z:number,q:TagSolid)=>{const dx=x-q.x,dz=z-q.z;return y>=q.y0&&y<=q.y1&&Math.abs(dx*q.c+dz*q.s)<=q.hw&&Math.abs(dz*q.c-dx*q.s)<=q.hd;};
/** Does a train or a pickup hide the person whose feet are at (x, y, z) from the camera at (cx, cy, cz)? No allocation. */
export function movingCover(x:number,y:number,z:number,cx:number,cy:number,cz:number,now=performance.now()){
 if(at<0||now-at>COVER.fresh||now<at){at=now;gather(cx,cz);}const h=y+COVER.head;
 for(let i=0;i<n;i++){const q=boxes[i],r=q.reach;if(Math.max(x,cx)<q.x-r||Math.min(x,cx)>q.x+r||Math.max(z,cz)<q.z-r||Math.min(z,cz)>q.z+r)continue;
  if(segmentHitsSolid(x,h,z,cx,cy,cz,q)&&!inside(x,h,z,q)&&!inside(cx,cy,cz,q))return true;}
 return false;}
