// In rowSlide.ts's chunk (not in the first load): Town reaches it through simulation.ts rowNow().
import {TRACK,TRACK_DS,TrackKind,trackNearest} from './trainTrack';
import {swimWall} from './landableDecks';
import {trainLayout,trainWalkHeight,bridgeHeads,headRocks,KERB,DECK_HALF,HEAD_BACK,HEAD_SEAT,HEAD_HW} from './trainLayout';
// ---- The deck's kerb (GROUND-CAM-3, Dec 23 2026; drawn by trainWorld.ts): one low beam along both edges of every sea deck and round each
// bridge head's shoulders. It ALWAYS holds a walker and a ride that is on the deck (a jump goes over it). Before, the edge held or let go
// by the push: steeper than 37 deg to the edge = into the sea, at once on a ride, after .35 s on foot, never at a flatter angle; beside the
// beach the 0.6 m step down to the sand was open as well.
const KP={x:0,z:0,d:0};
/** m past the kerb's inner line (<= 0: inside; Infinity: no kerb here) for a body of radius r; KP = the way back, of length 1 */
function pastKerb(x:number,z:number,r:number){
 const h=trackNearest(x,z,3.6),P=trainLayout().profile;let d=Infinity;
 if(h){const i=Math.floor(h.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n;if(P.kind[i]===TrackKind.Sea||P.kind[k]===TrackKind.Sea){const t=h.s/TRACK_DS-Math.floor(h.s/TRACK_DS),l=h.d||1;KP.x=(TRACK.x[i]+(TRACK.x[k]-TRACK.x[i])*t-x)/l;KP.z=(TRACK.z[i]+(TRACK.z[k]-TRACK.z[i])*t-z)/l;d=h.d-(KERB-r);}}
 if(d>0)for(const b of bridgeHeads()){const X=x-b.x,Z=z-b.z,u=X*b.tx+Z*b.tz,q=X*b.tz-Z*b.tx,v=Math.abs(q);if(u<HEAD_BACK||u>HEAD_SEAT+1||v>HEAD_HW+1)continue;
  const a=v-(HEAD_HW-r),e=v>KERB-r?u-(HEAD_SEAT-r):-1,m=Math.max(a,e);if(m>=d)continue;d=m;if(a>=e){const n=q>0?-1:1;KP.x=b.tz*n;KP.z=-b.tx*n;}else{KP.x=-b.tx;KP.z=-b.tz;}}
 return d;}
/** A step from `a` to `p` (moved in place) by a body on the deck at height y: held by the kerb. True = it was held. */
export function kerbHold(a:{x:number;z:number},p:{x:number;z:number},y:number,r:number){
 if(swimWall.k&&(swimWall.k(p.x,p.z)||swimWall.k(a.x,a.z)))return false;
 if(!trackNearest(p.x,p.z,3.6)&&!trackNearest(a.x,a.z,3.6))return false;
 const top=trainWalkHeight(a.x,a.z,y),from=pastKerb(a.x,a.z,r);if(!top||y<top-.5||y>top+.15||from>r)return false;
 const ok=Math.max(0,from);let held=false;for(let n=0;n<3;n++){const d=pastKerb(p.x,p.z,r);if(d===Infinity||d<=ok+1e-4)break;p.x+=KP.x*(d-ok);p.z+=KP.z*(d-ok);held=true;}
 return held;}
/** Whoever falls past the deck's edge comes up beside it, never under it: (x, z) moved out from under a sea deck and off a head's rocks. */
export function besideDeck(p:{x:number;z:number}){
 const h=trackNearest(p.x,p.z,DECK_HALF+.9);if(!h)return;const i=Math.floor(h.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n,P=trainLayout().profile;if(P.kind[i]!==TrackKind.Sea&&P.kind[k]!==TrackKind.Sea)return;
 const nx=TRACK.tz[i],nz=-TRACK.tx[i],t=h.s/TRACK_DS-Math.floor(h.s/TRACK_DS),cx=TRACK.x[i]+(TRACK.x[k]-TRACK.x[i])*t,cz=TRACK.z[i]+(TRACK.z[k]-TRACK.z[i])*t,o=(p.x-cx)*nx+(p.z-cz)*nz<0?-1:1;
 for(let d=DECK_HALF+.9;d<4.2;d+=.3){p.x=cx+nx*o*d;p.z=cz+nz*o*d;if(!headRocks(p.x,p.z))break;}}
