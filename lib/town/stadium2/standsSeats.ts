// Stadium 2, stadium-stands (Dec 11 2026; owner: "be able to sit and watch anywhere in the stadium", and on the rooftop "space to sit
// and watch the game too"). THE SEAT TABLE as arithmetic, not objects: a seat is (place, deck, row, index) -> position + facing, from the
// layout (standsParts.ts runs / rings) and the walk field (standsWalk.ts: which row the player stands on). Thousands of seats, ~0 memory,
// no draws (the rows are the existing geometry; the rooftop benches are standsParts' faces). Handed to the first-frame sit runtime
// (stadiumSeats.ts nearestSeat / seatView -> stadiumSit.ts: the existing Sit / Stand up prompt, pose and seat-view camera) through
// S2RT.seats. Seat ids: the lower straight rows keep stadiumSeats' own `stand:row:a10` (the island crowd and old ids line up);
// the others are new strings that only switch-on clients resolve (stadiumSeatShare.ts: a seated friend's pose snaps onto OUR seat
// table; a pose on no seat of ours is hidden: fail closed, no relay change).
//  - taken: a seat with a crowd card (the same rule that draws the cards) or a friend on it; the first / last seat of every run (beside
//    each aisle) never carries a card.
//  - the prompt: the nearest free seat in the row the player stands on (or the rooftop bench seats on the rim), within PROMPT_REACH,
//    kept while it stays within reach and no other seat is HYST m nearer (no flicker walking a row).
import {s2Params,sideById,sideDepths,lowerRowTop,upperRowTop,s2Corners,inS2Bowl,type S2Side,type CornerQ} from './layout';
import {standAt} from './standsWalk';
import {SEAT_PITCH,SEAT_ROOT,CARD_SHARE,spanSeats,cardOn,upperCarded,seatKey,sideIx,cornerIx,lowerRuns,upperRuns,cornerRow,ringAt,ringProject,s2RimBenches,upperFirstRow,ringT,type Ring} from './standsParts';
import {lowerCardAt,S2_CROWD_TABLE} from './parts';
import {cornerSides} from './layout';
import type {Seat} from '../stadiumSeats';

export const PROMPT_REACH=1.6,HYST=.35,/** a rooftop seat's camera: closer and higher than a row's (the rim's 1 m parapet stays under the view) */RIM_VIEW={back:1.1,up:3.8,raisedBack:1.8,raisedUp:6.2};
/** stadium-fix7: every row / corner / skybox seat's camera (desktop and portrait): 1.8 m behind, 5.5 m over the seat, looking at the pitch level + lookUp. */
export const ROW_VIEW={back:1.8,up:5.5,lookUp:.4} as const;
type StandId=Seat['stand'];
const yawOf=(nx:number,nz:number)=>Math.atan2(nx,nz);
let prev:Seat|null=null;const made=new Map<string,Seat>();
/** One Seat object per id while it is offered (the prompt keeps comparing the same object; no allocation per frame). */
function seat(id:string,stand:StandId,row:number,x:number,z:number,y:number,yaw:number):Seat{let s=made.get(id);if(s)return s;if(made.size>256)made.clear();s={id,stand,row,x,z,y,yaw};made.set(id,s);return s;}

const crowdIx=(s:S2Side)=>S2_CROWD_TABLE.stands.findIndex(t=>t.id===s.id);
/** Is a lower straight seat carded (the island crowd table's rule). */
function lowerCarded(s:S2Side,i:number,k:number,n:number,sa:number){if(k<=0||k>=n-1)return false;const st=S2_CROWD_TABLE.stands[crowdIx(s)];return lowerCardAt(crowdIx(s),i,sa,Math.max(Math.abs(st.from),Math.abs(st.to)));}

type Best={s:Seat|null;d:number};
/** Seats of a straight row: runs along a, root at depth dRoot (side frame), local height h. */
function sideRow(s:S2Side,upper:boolean,row:number,runs:[number,number][],dRoot:number,h:number,x:number,z:number,a:number,occ:ReadonlySet<string>|undefined,best:Best){
 const P=s2Params(),C=P.centre,yaw=Math.atan2(-(s.axis==='x'?s.out:0),-(s.axis==='z'?s.out:0));
 for(const [a0,a1] of runs){if(a<a0-3||a>a1+3)continue;const {n,start}=spanSeats(a0,a1);if(!n)continue;const k0=Math.max(0,Math.min(n-1,Math.round((a-start)/SEAT_PITCH)));
  for(let off=0;off<8;off++)for(const k of off?[k0-off,k0+off]:[k0]){if(k<0||k>=n)continue;const sa=start+k*SEAT_PITCH;
   const wx=s.axis==='x'?C.x+dRoot*s.out:C.x+sa,wz=s.axis==='x'?C.z+sa:C.z+dRoot*s.out,d=Math.hypot(wx-x,wz-z);if(d>=best.d)continue;
   const carded=upper?upperCarded(s,row,k,n,start)/* N1: two-seat cards */:lowerCarded(s,row,k,n,sa);if(carded)continue;
   if(!upper&&lowerRowTop(row)<=P.corner.vomCeil+1e-6){const H=standAt(wx,wz,lowerRowTop(row));if(!H||H.kind==='hole'||H.kind==='wall')continue;}
   const id=upper?`${s.id}:U${row}:${Math.round(sa*10)}`:`${s.id}:${row}:${Math.round(sa*10)}`;if(occ?.has(id))continue;
   best.d=d;best.s=seat(id,s.id,upper?100+row:row,wx,wz,P.baseY+h,yaw);}}}
/** Seats of a corner row (its seat ring). */
function cornerRowSeats(q:CornerQ,upper:boolean,row:number,h:number,x:number,z:number,occ:ReadonlySet<string>|undefined,best:Best){
 const P=s2Params(),r:Ring=cornerRow(q,upper,row),{s:sp}=ringProject(r,x,z),{xs,zs}=cornerSides(q),ci=cornerIx(q);
 for(const [s0,s1] of r.runs){if(sp<s0-3||sp>s1+3)continue;const {n,start}=spanSeats(s0,s1);if(!n)continue;const k0=Math.max(0,Math.min(n-1,Math.round((sp-start)/SEAT_PITCH)));
  for(let off=0;off<8;off++)for(const k of off?[k0-off,k0+off]:[k0]){if(k<0||k>=n)continue;const p=ringAt(r,start+k*SEAT_PITCH),d=Math.hypot(p.x-x,p.z-z);if(d>=best.d)continue;
   if(cardOn(seatKey(ci,upper,row,k+Math.round(s0*10)),k,n,upper?CARD_SHARE.cornerUpper:CARD_SHARE.cornerLower))continue;
   const id=`${q.id}:${upper?'U':'L'}${row}:${k}:${Math.round(s0*10)}`;if(occ?.has(id))continue;
   best.d=d;best.s=seat(id,(ringT(q,p.x,p.z)<.5?xs.id:zs.id) as StandId,(upper?100:0)+row,p.x,p.z,P.baseY+h,yawOf(p.nx,p.nz));}}}
/** The rooftop bench seats (a short table, built once per parameter set). */
let rimCache:{P:unknown;seats:{id:string;stand:StandId;x:number;z:number;yaw:number}[]}|null=null;
export function rimSeats(){const P=s2Params();if(rimCache&&rimCache.P===P)return rimCache.seats;const R=P.stands.rim,out:{id:string;stand:StandId;x:number;z:number;yaw:number}[]=[];
 for(const b of s2RimBenches())for(let k=0;k<R.seats;k++){const t=(k-(R.seats-1)/2)*SEAT_PITCH,fwd=.15;/* the root a little in front of the seat's centre */
  out.push({id:'rim:'+b.id+':'+k,stand:b.side.id,x:b.x+b.tx*t+b.nx*fwd,z:b.z+b.tz*t+b.nz*fwd,yaw:yawOf(b.nx,b.nz)});}
 rimCache={P,seats:out};return out;}

/** x1 (B3): a held Sit prompt needs the walker's feet within this of the seat's row top (a row is .5 m; the next deck is metres off). */
export const SEAT_LEVEL=.75;
let askH=NaN;
/** THE nearest free seat for a player at (x, z) standing at world `height` (stadiumSeats.ts nearestSeat's contract: null = none). */
const memo={x:NaN,z:NaN,h:NaN,n:-1,s:null as Seat|null};
export function s2NearestSeat(x:number,z:number,height:number,occ?:ReadonlySet<string>,reach=2.1):Seat|null{
 askH=height;const P=s2Params(),lh=height-P.baseY,prompt=reach>=2,R=prompt?PROMPT_REACH:reach,best:Best={s:null,d:R};
 if(!inS2Bowl(x,z,-1))return keep(null,x,z,occ,prompt);/* the whole island outside the bowl: one test (stadiumSit asks every frame with the switch on) */
 if(prompt){if(Math.abs(x-memo.x)<.04&&Math.abs(z-memo.z)<.04&&height===memo.h&&(occ?.size??0)===memo.n)return memo.s;memo.x=x;memo.z=z;memo.h=height;memo.n=occ?.size??0;memo.s=s2NearestSeat0(x,z,height,occ,R,best,P,lh,prompt);return memo.s;}
 return s2NearestSeat0(x,z,height,occ,R,best,P,lh,prompt);}
function s2NearestSeat0(x:number,z:number,_height:number,occ:ReadonlySet<string>|undefined,_R:number,best:Best,P:ReturnType<typeof s2Params>,lh:number,prompt:boolean):Seat|null{
 if(Math.abs(lh-P.outer.top)<.3){for(const r of rimSeats()){const d=Math.hypot(r.x-x,r.z-z);if(d<best.d&&!occ?.has(r.id)){best.d=d;best.s=seat(r.id,r.stand,200,r.x,r.z,P.baseY+P.outer.top,r.yaw);}}}
 else{const H=standAt(x,z,lh);if(!H||!H.in||H.row<0||H.kind==='hole'||H.kind==='wall'||H.kind==='ground')return keep(null,x,z,occ,prompt);
  const upper=H.layer==='upper',row=H.row,h=upper?upperRowTop(row):lowerRowTop(row);if(Math.abs(lh-h)>.5)return keep(null,x,z,occ,prompt);
  if(upper&&row<upperFirstRow())return keep(null,x,z,occ,prompt);
  if(H.side){const s=H.side,D=sideDepths(s),dRoot=upper?D.upperFront+row*P.upper.rowDepth+SEAT_ROOT:s.inner+row*P.lower.rowDepth+SEAT_ROOT;
   sideRow(s,upper,row,upper?upperRuns(s,row):lowerRuns(s),dRoot,h,x,z,H.a,occ,best);}
  else cornerRowSeats(H.q!,upper,row,h,x,z,occ,best);}
 return keep(best.s,x,z,occ,prompt,best.d);}
/** The prompt's hysteresis: the seat offered last frame stays while it is in reach and not HYST m farther than the new best. */
function keep(s:Seat|null,x:number,z:number,occ:ReadonlySet<string>|undefined,prompt:boolean,d=Infinity){if(!prompt)return s;
 /* x1 (B3): the held seat only while the walker is still on its level (askH = this ask's feet y): walking down a stair or off the row
    used to keep last frame's "Sit and watch" for up to PROMPT_REACH + .2 m, from the floor below */
 if(prev&&prev!==s&&!occ?.has(prev.id)&&Math.abs(prev.y-(s?.y??prev.y))<.01&&Math.abs(askH-prev.y)<=SEAT_LEVEL){const dp=Math.hypot(prev.x-x,prev.z-z);if(dp<PROMPT_REACH+.2&&dp<d+HYST)return prev;}
 prev=s;return s;}
/** The seated camera for the new bowl's seats (null: a lower straight seat keeps stadiumSeats' own view). From behind the sitter and
 *  above, looking at the pitch (towards the near half from the corners and the rooftop); the rooftop seats sit close and high so the
 *  rim's parapet stays below the picture. */
export function s2SeatView(seat:Seat,raised:boolean){if(!/^(rim:|sky:|[a-z]+:[UL]?\d)/.test(seat.id))return null;/* only this table's seats + the skybox's armchairs (stadium-fix7) (not the lower straight rows' stadiumSeats ids) */const P=s2Params(),C=P.centre,fx=Math.sin(seat.yaw),fz=Math.cos(seat.yaw),rim=seat.row===200;
 /* stadium-fix7 (owner's pictures: the skybox / high-row seated views were the player's head + the glass rail): a row / corner / skybox seat
    looks from ROW_VIEW (close behind and high over the head: the head sits more than half a field of view under the look line, so it is
    out of the picture on desktop and portrait alike) at the pitch's own level (the old bowl's look heights were world heights for a
    pitch at y 0: this pitch is at baseY). The rooftop benches keep RIM_VIEW. */
 /* stadium-fix11 (owner B: "the player's head and an orange shape" from a lower seat): the LOWER straight rows used the old bowl's view
    (stadiumSeats: 0.4 m behind the seat at the mid concourse's level: the sitter's head filled the picture and a concourse sign's pennant
    hung in front of the lens). Now the sitter's own eyes (the player is not drawn while seated: stadiumSit hidesPlayer), looking at the pitch;
    a portrait phone aims at the centre spot with the portrait lens */
 if(/^(?!sky:|rim:)[a-z]+:\d/.test(seat.id)){const open=seat.row<LOWER_EYE.openRows,front=seat.row<2,bk=front?LOWER_EYE.frontBack:open?LOWER_EYE.openBack:LOWER_EYE.back,x=seat.x-fx*bk,z=seat.z-fz*bk,y=seat.y+(front?LOWER_EYE.frontUp:open?LOWER_EYE.openUp:LOWER_EYE.underUp),tw=open?LOWER_EYE.toward:LOWER_EYE.underToward;
  return raised?{x,y,z,lx:C.x,ly:P.baseY,lz:C.z,s2:true,fovP:S2_PORTRAIT_FOV}:{x,y,z,lx:C.x+(seat.x-C.x)*tw,ly:P.baseY+(open?ROW_VIEW.lookUp:0),lz:C.z+(seat.z-C.z)*tw,s2:true};}
 const back=rim?(raised?RIM_VIEW.raisedBack:RIM_VIEW.back):ROW_VIEW.back,up=rim?(raised?RIM_VIEW.raisedUp:RIM_VIEW.up):ROW_VIEW.up;
 /* stadium-fix10 (owner B): a portrait phone (raised) sits the row / corner / skybox camera PORTRAIT_ROW back and up and aims it at the
    pitch's centre spot (the lens is S2_PORTRAIT_FOV); a seat under the upper deck keeps its camera under the soffit (the camera sat inside
    the deck's front block: corner seats saw 1-4 % of the pitch) */
 if(!rim&&raised){const dx=C.x-seat.x,dz=C.z-seat.z,l=Math.hypot(dx,dz)||1;let x=seat.x-dx/l*PORTRAIT_ROW.back,z=seat.z-dz/l*PORTRAIT_ROW.back,y=seat.y+PORTRAIT_ROW.up;
  y=underSoffit(x,y,z,seat.y);return {x,y,z,lx:C.x,ly:P.baseY,lz:C.z,s2:true,fovP:S2_PORTRAIT_FOV};}
 const lx=C.x+(seat.x-C.x)*.3,lz=C.z+(seat.z-C.z)*.3,x=seat.x-fx*back,z=seat.z-fz*back,y=rim?seat.y+up:underSoffit(x,seat.y+up,z,seat.y);return {x,y,z,lx,ly:rim?(raised?-2:.4):P.baseY+ROW_VIEW.lookUp,lz,s2:true};}
/** stadium-fix10: the portrait seat camera (m back from the seat away from the centre spot, m up) and its vertical lens (deg; the game's
 *  portrait lenses run 55-78: the train's driver view is 78) */
/** stadium-fix11: a lower straight seat's camera (the sitter is not drawn): rows 0-1 (frontBack / frontUp) and rows 2-5 (openBack / openUp)
 *  in front of the upper deck's overhang look from behind and above like the other rows; rows 6-13 (under the overhang: a camera behind them
 *  sits among the mid concourse's hanging signs) from the sitter's eyes (back / up). toward: the look point's share of the seat's offset from the centre */
export const LOWER_EYE={back:.1,up:1.3,toward:.3,openRows:6,openBack:3,openUp:6,frontBack:6,frontUp:10,underToward:.5,underUp:1.1} as const;
/* stadium-fix13 (owner pictures: a low row under the overhang looked at a plain grey ceiling): rows under the upper deck sit the eye
   0.2 m lower and aim at a point half way from the centre spot to the seat, on the grass (was 0.3 of the way, 0.4 m up): the view tilts
   down ~6 deg more, the soffit leaves the top of the frame and the pitch fills it (the far touchline stays in: tests/stadium2-seatview.cjs) */
export const PORTRAIT_ROW={back:4,up:12} as const,S2_PORTRAIT_FOV=72;
/** A camera over a seat that is under the upper deck (ring depth past the deck's front edge, the seat below the soffit) stays 0.5 m under the soffit. */
function underSoffit(x:number,y:number,z:number,seatY:number){const P=s2Params(),cap=P.baseY+P.upper.soffit-.5;if(seatY>=cap||y<=cap)return y;
 const lx=Math.abs(x-P.centre.x),lz=Math.abs(z-P.centre.z),E=sideById('east'),N=sideById('north'),D=sideDepths(E),uf=D.upperFront-E.inner;
 const d=Math.max(lx-E.inner,lz-N.inner);return d>=uf-1.2?Math.max(seatY+1.9,cap):y;}
/** Every seat (tests / report; never at runtime): world root, facing yaw, local floor, carded, kind. */
export function s2EachSeat(fn:(x:number,z:number,yaw:number,h:number,carded:boolean,kind:'lower'|'upper'|'corner'|'rim',row:number)=>void){const P=s2Params(),C=P.centre,f0=upperFirstRow();
 for(const s of P.sides){const D=sideDepths(s),yaw=Math.atan2(-(s.axis==='x'?s.out:0),-(s.axis==='z'?s.out:0)),W=(d:number,a:number)=>s.axis==='x'?[C.x+d*s.out,C.z+a]:[C.x+a,C.z+d*s.out];
  for(let i=0;i<P.lower.rows;i++)for(const [a0,a1] of lowerRuns(s)){const {n,start}=spanSeats(a0,a1);for(let k=0;k<n;k++){const sa=start+k*SEAT_PITCH,[x,z]=W(s.inner+i*P.lower.rowDepth+SEAT_ROOT,sa);
   if(lowerRowTop(i)<=P.corner.vomCeil+1e-6){const H=standAt(x,z,lowerRowTop(i));if(!H||H.kind==='hole'||H.kind==='wall')continue;}fn(x,z,yaw,lowerRowTop(i),lowerCarded(s,i,k,n,sa),'lower',i);}}
  for(let j=f0;j<P.upper.rows;j++)for(const [a0,a1] of upperRuns(s,j)){const {n,start}=spanSeats(a0,a1);for(let k=0;k<n;k++){const sa=start+k*SEAT_PITCH,[x,z]=W(D.upperFront+j*P.upper.rowDepth+SEAT_ROOT,sa);
   fn(x,z,yaw,upperRowTop(j),upperCarded(s,j,k,n,start),'upper',j);}}}
 for(const q of s2Corners()){const ci=cornerIx(q);for(const upper of [false,true])for(let j=upper?f0:0;j<(upper?P.upper.rows:P.lower.rows);j++){const r=cornerRow(q,upper,j);
  for(const [s0,s1] of r.runs){const {n,start}=spanSeats(s0,s1);for(let k=0;k<n;k++){const p=ringAt(r,start+k*SEAT_PITCH);
   fn(p.x,p.z,yawOf(p.nx,p.nz),upper?upperRowTop(j):lowerRowTop(j),cardOn(seatKey(ci,upper,j,k+Math.round(s0*10)),k,n,upper?CARD_SHARE.cornerUpper:CARD_SHARE.cornerLower),'corner',(upper?100:0)+j);}}}}
 for(const r of rimSeats())fn(r.x,r.z,r.yaw,P.outer.top,false,'rim',200);}
/** Seat count (tests / report): lower straight, upper straight, corners, rooftop; free = without a card. */
export function s2SeatCount(){const c={lower:0,upper:0,corner:0,rim:0,free:0};s2EachSeat((_x,_z,_y,_h,carded,kind)=>{c[kind]++;if(!carded)c.free++;});return c;}
/** The runtime slot (stadium2Land.ts S2RT.seats). */
export const S2_STANDS_SEATS={near:s2NearestSeat,view:s2SeatView};
void sideById;
