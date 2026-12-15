// Stadium 2, stadium-stands (Dec 11 2026): the pieces the walkable stands add, and the SEAT RUNS shared by the seat table (standsSeats.ts)
// and the crowd cards (parts.ts / corners.ts): one rule decides where a seat is and whether a card sits on it, so a card is never a
// free seat and a free seat never has a card. Pure (no three.js), from layout.ts only.
//  - aisle steps (lower: foot step + a half step on each row's back half; upper: lead steps in the cross aisle's back, half steps, the top
//    row in thirds), drawn as faces on the shared paint (top in a light tread colour, the riser darker: the edge reads from the pitch and
//    from the air); a yellow chevron on the cross aisle at the foot of each upper aisle (the way up to the rooftop; vertex colour)
//  - the rooftop viewing benches (groups along the inner parapet: the island bench's colours, 4 faces each)
import {s2Params,sideById,sideDepths,lowerRowTop,upperRowTop,s2World,spans,s2Corners,cornerSides,cornerDU,cornerXZ,cornerCutT,cornerDeltas,cornerAxis,cornerWallU,
 deckFrame,rimStair,standAisles,S2_TUNNEL,s2RooftopZones,cornerRaster,type S2Side,type CornerQ} from './layout';
import type {Part,Group} from './parts';
import {upperCuts} from './standsWalk';
import {S2C,S2C_DRESS} from './palette';/* polish2-merge: the dress roles */

export const SEAT_PITCH=.6,/** the sitter's root from the row's front edge (stadiumSeats.ts SEAT_ROOT, switch on) */SEAT_ROOT=.6,/** a card from the row's front */CARD_D=.45;
/** Card shares per SEAT (the cards were one per 1.2 m slot at .42 / .37 / .39: the same density on a 0.6 m seat grid is half). */
export const CARD_SHARE={upper:.074,cornerLower:.14,cornerUpper:.066};/* round3-merge: the green upper seats read as seats: fewer upper cards (.08 / .0715) pay the corner wing dado + gate names *//* POLISH2 P2: the UPPER tier thinned evenly (.145 / .13 x .55: -554 cards, -1,108 triangles) to pay for the rooftop's dress, the wing-wall bands and the parapet skirtings; the lower tier (closest to the players) keeps its share *//* stadium-corners: .15 / .14 / .14 -> .145 / .14 / .13 (the stair bodies + corner tunnels) *//* stadium-open: thinned again (was .195 / .17 / .18) to pay for the longer vomitory stairs, the concourse light strips + lit back wall and the tunnel skirting *//* stadium-fix9: thinned (~7 %) to pay for the closing faces (passage walls, seam ends, bridge, shaft cap): the bowl stays <= 24,000 */
const hash=(i:number)=>{let h=Math.imul(i^0x2c1b3c6d,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;};
/** Seats along a span (centres): SEAT_PITCH apart, centred (stadiumSeats.ts spanSeats). */
export const spanSeats=(a0:number,a1:number)=>{const n=Math.max(0,Math.floor((a1-a0)/SEAT_PITCH+1e-9));return {n,start:(a0+a1)/2-(n-1)*SEAT_PITCH/2};};
/** A card on seat k of n (never the first / last of a run: the seats beside an aisle stay free). */
export const cardOn=(key:number,k:number,n:number,share:number)=>k>0&&k<n-1&&hash(key)<share;
/** N1 night (Dec 12 2026, the upper tier "looks abandoned"): an upper straight-side card is TWO seats wide (one colour per triangle: two
 *  people), +0 triangles. The pairs of a run of n seats, left to right: a drawn card on seat k also covers its partner (k + 1, or k - 1
 *  beside the run's last seat); a card whose seats are already covered is not drawn. `on(k)` = cardOn of seat k. Returns the drawn
 *  cards [k, partner] and every covered seat (the seat table's "carded"). */
export function upperPairs(n:number,on:(k:number)=>boolean){const cards:[number,number][]=[],covered=new Set<number>();
 for(let k=1;k<n-1;k++){if(!on(k)||covered.has(k))continue;const p=k+1<n-1?k+1:k-1;if(covered.has(p)||p<1)continue;cards.push([k,p]);covered.add(k);covered.add(p);}
 return {cards,covered};}
/** The width of a two-seat card (two .5 m people on .6 m seats). */
export const PAIR_W=1.1;
const pairMemo=new Map<string,ReturnType<typeof upperPairs>>();
/** Is upper straight seat k (of n, run start `start`) carded: the seat table's rule, = what s2StandCards draws. */
export function upperCarded(s:S2Side,row:number,k:number,n:number,start:number){const id=s.id+':'+row+':'+n+':'+start.toFixed(3);let r=pairMemo.get(id);
 if(!r){r=upperPairs(n,j=>cardOn(seatKey(sideIx(s),true,row,Math.round((start+j*SEAT_PITCH)*10)+2048),j,n,CARD_SHARE.upper));pairMemo.set(id,r);}return r.covered.has(k);}
const SIDE_IX={east:0,west:1,north:2,south:3} as const;
export const seatKey=(place:number,upper:boolean,row:number,k:number)=>((place*2+(upper?1:0))*32+row)*4096+k;
export const sideIx=(s:S2Side)=>SIDE_IX[s.id];
export const cornerIx=(q:CornerQ)=>4+s2Corners().findIndex(c=>c.id===q.id);

/** The upper deck's first seat row (rows 0-2 are the cross aisle). */
export const upperFirstRow=()=>{const P=s2Params();return Math.round(P.decks.aisle.depth/P.upper.rowDepth);};
/** Straight side: the along-spans with seats on the lower deck (the crowd table's: aisles + passages) and on upper row j (aisles,
 *  the vomitory slots over their stairs, the rim stair's slot). */
/* POLISH2 P2 (VERIFY #10, merge-b #7: seats sat on the passages' wing walls, a = half + 0.35): the runs stop 0.5 m clear of each wing wall's
   outer face (the wall stands on half .. half + S2_TUNNEL.wing) */
export function lowerRuns(s:S2Side){const m=S2_TUNNEL.wing+.5;return spans(-s.span,s.span,[...standAisles(s).lower,...s.passages.map(p=>[p.a-p.half-m,p.a+p.half+m] as [number,number])]);}
export function upperRuns(s:S2Side,j:number){return spans(-s.span,s.span,[...standAisles(s).upper,...(deckFrame(s).stairs?upperCuts(s,j):[])]);}

/** A corner row's seat line: the faceted ring at the seat root, as a polyline with its arc lengths, and the runs (arc spans) with seats:
 *  the lower rows up to vomCeil stop at the vomitory's trench, the upper rows at the corner aisle. Cached per parameter set. */
export type Ring={pts:{x:number;z:number}[];cum:number[];runs:[number,number][]};
const rings=new Map<string,{P:unknown;r:Ring}>();
export function cornerRow(q:CornerQ,upper:boolean,row:number,at=SEAT_ROOT):Ring{const P=s2Params(),key=q.id+(upper?'U':'L')+row+':'+at,c=rings.get(key);if(c&&c.P===P)return c.r;
 const Cd=cornerDeltas(),u=(upper?Cd.upperFront:0)+row*(upper?P.upper.rowDepth:P.lower.rowDepth)+at,[dE,dN]=cornerDU(q,u),n=P.corner.facets.length-1;
 const pts=Array.from({length:n+1},(_,k)=>cornerXZ(q,k/n,dE,dN)),cum=[0];for(let k=1;k<=n;k++)cum.push(cum[k-1]+Math.hypot(pts[k].x-pts[k-1].x,pts[k].z-pts[k-1].z));
 const sOf=(t:number)=>{const v=Math.min(n-1e-9,Math.max(0,t*n)),k=Math.floor(v);return cum[k]+(v-k)*(cum[k+1]-cum[k]);},len=cum[n];
 /* stadium-corners: the lower rows stop clear of the trench's wing walls (S2_TUNNEL.wing into the rows), and the first bridged row is cut over
    the mouth too (the lintel block takes in its front) */
 const half=upper?P.stands.corner.width/2:P.corner.vomHalf+S2_TUNNEL.wing+.5/* POLISH2 P2: 0.5 m clear of the wing wall's outer face (was .15) */,cut=upper||lowerRowTop(row)<=P.corner.vomCeil+P.lower.rise+1e-6;
 const runs:[number,number][]=cut?[[0,sOf(cornerCutT(q,dE,dN,-half))],[sOf(cornerCutT(q,dE,dN,half)),len]]:[[0,len]];
 const r={pts,cum,runs:runs.filter(([a,b])=>b-a>1e-6)};rings.set(key,{P,r});return r;}
/** The point at arc s of a ring and the inward (pitch-ward) unit normal there. */
export function ringAt(r:Ring,s:number){let k=0;while(k<r.pts.length-2&&s>r.cum[k+1])k++;const a=r.pts[k],b=r.pts[k+1],l=r.cum[k+1]-r.cum[k]||1,f=(s-r.cum[k])/l;
 const tx=(b.x-a.x)/l,tz=(b.z-a.z)/l,C=s2Params().centre,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;let nx=tz,nz=-tx;if(nx*(C.x-x)+nz*(C.z-z)<0){nx=-nx;nz=-nz;}return {x,z,nx,nz,tx,tz};}
/** A point's arc position on a ring (nearest segment) and its distance from the line. */
export function ringProject(r:Ring,x:number,z:number){let best=Infinity,bs=0;for(let k=0;k+1<r.pts.length;k++){const a=r.pts[k],b=r.pts[k+1],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
  const f=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2)),px=a.x+dx*f,pz=a.z+dz*f,d=Math.hypot(x-px,z-pz);if(d<best){best=d;bs=r.cum[k]+f*(r.cum[k+1]-r.cum[k]);}}
 return {s:bs,d:best};}

/** Every crowd card the stands carry outside the lower straight rows (those keep parts.ts s2LowerCards: the island crowd's table):
 *  upper straight rows and both decks' corner rows, on the seat grid (world, facing the pitch, the group each row is drawn in). */
/** w2b: drain a step generator in one go (the bake / Node / a near start). */
export function s2Drain<R>(g:Generator<unknown,R,unknown>):R{for(;;){const r=g.next();if(r.done)return r.value;}}
export function s2StandCards(){return s2Drain(s2StandCards__steps());}
/** w2b: the same list as a generator (yields per side / corner): identical output. */
export function* s2StandCards__steps(){const P=s2Params(),out:{x:number;y:number;z:number;yaw:number;group:Group;pick:number;/** N1: two-seat card width + its second person's pick */w?:number;pick2?:number}[]=[],U=P.upper,f0=upperFirstRow();
 for(const s of P.sides){yield;const D=sideDepths(s),yaw=Math.atan2(-(s.axis==='x'?s.out:0),-(s.axis==='z'?s.out:0));
  for(let j=f0;j<U.rows;j++)for(const [a0,a1] of upperRuns(s,j)){const {n,start}=spanSeats(a0,a1),key=(k:number)=>seatKey(sideIx(s),true,j,Math.round((start+k*SEAT_PITCH)*10)+2048);
   for(const [k,q] of upperPairs(n,k=>cardOn(key(k),k,n,CARD_SHARE.upper)).cards){const p=s2World(s,D.upperFront+j*U.rowDepth+CARD_D,start+(k+q)/2*SEAT_PITCH,upperRowTop(j));
    out.push({x:p.x,y:p.y+.36,z:p.z,yaw,group:s.id,pick:hash(key(k)*7+3),w:PAIR_W,pick2:hash(key(q)*7+3)});}}}
 for(const q of s2Corners()){yield;const {xs,zs}=cornerSides(q),ci=cornerIx(q);
  for(const upper of [false,true])for(let j=upper?f0:0;j<(upper?U.rows:P.lower.rows);j++){const r=cornerRow(q,upper,j),h=upper?upperRowTop(j):lowerRowTop(j),dc=SEAT_ROOT-CARD_D;/* the seat ring (the same runs + k as the seat table); the card stands dc in front */
   for(const [s0,s1] of r.runs){const {n,start}=spanSeats(s0,s1);for(let k=0;k<n;k++){const key=seatKey(ci,upper,j,k+Math.round(s0*10));if(!cardOn(key,k,n,upper?CARD_SHARE.cornerUpper:CARD_SHARE.cornerLower))continue;
    const p=ringAt(r,start+k*SEAT_PITCH),g:Group=upper?(ringT(q,p.x,p.z)<.5?xs.id:zs.id):'inner';out.push({x:p.x+p.nx*dc,y:P.baseY+h+.36,z:p.z+p.nz*dc,yaw:Math.atan2(p.nx,p.nz),group:g,pick:hash(key*7+3)});}}}}
 return out;}
/** Which half of a corner a point is in (t < .5: the east / west side's tall mesh carries it), by the gate axis. */
export function ringT(q:CornerQ,x:number,z:number){const A=cornerAxis(q),{xs}=cornerSides(q),E=s2World(xs,xs.inner,q.sz*xs.span);return Math.sign((x-A.x)*A.tx+(z-A.z)*A.tz)===Math.sign((E.x-A.x)*A.tx+(E.z-A.z)*A.tz)?.25:.75;}

/** The rooftop viewing benches: per side `rim.groups` (along-side centres), per corner one group at `rim.cornerT`; each group `benches`
 *  island benches facing the pitch, `off` m behind the inner parapet's back face. World centre, inward normal, tangent; the side whose
 *  mesh carries it. */
export type Bench={id:string;x:number;z:number;nx:number;nz:number;tx:number;tz:number;group:Group;side:S2Side};
export function s2RimBenches():Bench[]{const P=s2Params(),R=P.stands.rim,out:Bench[]=[],step=R.benchW+R.benchGap;
 for(const s of P.sides){const D=sideDepths(s),d=D.outerStart+.35+R.off+R.depth/2,o=s2World(s,d,0),n1=s2World(s,d-1,0),t1=s2World(s,d,1);
  for(const [g,c] of R.groups[s.id].entries())for(let b=0;b<R.benches;b++){const a=c+(b-(R.benches-1)/2)*step,p=s2World(s,d,a);out.push({id:s.id+g+'-'+b,x:p.x,z:p.z,nx:n1.x-o.x,nz:n1.z-o.z,tx:t1.x-o.x,tz:t1.z-o.z,group:s.id,side:s});}}
 const Cd=cornerDeltas();for(const q of s2Corners()){const r=cornerRow(q,false,0,Cd.outerStart+.35+R.off+R.depth/2),len=r.cum[r.cum.length-1],{xs}=cornerSides(q);
  const sc=R.cornerT*len;for(let b=0;b<R.benches;b++){const p=ringAt(r,sc+(b-(R.benches-1)/2)*step);out.push({id:q.id+'-'+b,x:p.x,z:p.z,nx:p.nx,nz:p.nz,tx:p.tx,tz:p.tz,group:xs.id,side:xs});}}
 return out;}

/** The pieces: aisle steps, the chevrons, the rim benches (raw faces: 'mesh' parts merged per group + colour). */
export function s2StandsParts():Part[]{return s2Drain(s2StandsParts__steps());}
/** w2b: the same build as a generator (yields per side / corner / the benches): identical output. */
export function* s2StandsParts__steps():Generator<void,Part[],unknown>{const P=s2Params(),acc=new Map<string,{group:Group;c:string;pos:number[]}>(),TREAD='#ece3cf',RISE='#7d7466',CHEV='#f2c230',WOOD='#a67d55',LEG='#385a4e';
 type V={x:number;y:number;z:number};
 const quad=(group:Group,c:string,q:V[],want:[number,number,number])=>{const e1=[q[1].x-q[0].x,q[1].y-q[0].y,q[1].z-q[0].z],e2=[q[2].x-q[0].x,q[2].y-q[0].y,q[2].z-q[0].z];
  const nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];if(Math.hypot(nn[0],nn[1],nn[2])<1e-9)return;const ord=nn[0]*want[0]+nn[1]*want[1]+nn[2]*want[2]>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
  const k=group+'|'+c;let e=acc.get(k);if(!e){e={group,c,pos:[]};acc.set(k,e);}for(const i of ord)e.pos.push(q[i].x,q[i].y,q[i].z);};
 /* a step in a side frame: top over d0..d1 x a0..a1 at h, riser at d0 from h0 to h (facing the pitch) */
 const sideStep=(s:S2Side,g:Group,d0:number,d1:number,a0:number,a1:number,h0:number,h:number)=>{const W=(d:number,a:number,y:number)=>s2World(s,d,a,y),o=W(0,0,0),i=W(-1,0,0),inw:[number,number,number]=[i.x-o.x,0,i.z-o.z];
  quad(g,TREAD,[W(d0,a0,h),W(d0,a1,h),W(d1,a1,h),W(d1,a0,h)],[0,1,0]);quad(g,RISE,[W(d0,a0,h0),W(d0,a1,h0),W(d0,a1,h),W(d0,a0,h)],inw);};
 const S=P.stands,e=sideById('east'),uf=sideDepths(e).upperFront-e.inner,ab=uf+P.decks.aisle.depth,lead0=ab-S.upper.lead.n*S.upper.lead.tread,aisleH=upperRowTop(0),f0=upperFirstRow(),U=P.upper,L=P.lower;
 for(const s of P.sides){yield;const A=standAisles(s),T=s.id as Group,I=s.inner;
  for(const [a0,a1] of A.lower){yield;sideStep(s,'inner',I-S.lower.foot,I,a0,a1,0,S.lower.half);for(let i=0;i<L.rows;i++){const d0=I+i*L.rowDepth+L.rowDepth/2;sideStep(s,'inner',d0,d0+L.rowDepth/2,a0,a1,lowerRowTop(i),lowerRowTop(i)+S.lower.half);}}
  for(const [a0,a1] of A.upper){yield;let prev=aisleH;
   for(let k=1;k<=S.upper.lead.n;k++){const h=aisleH+k*S.upper.half,d0=I+lead0+(k-1)*S.upper.lead.tread;sideStep(s,'inner',d0,I+ab,a0,a1,prev,h);prev=h;}
   for(const a of [a0,a1]){const W=(d:number,y:number)=>s2World(s,d,a,y),o=s2World(s,0,a0,0),t=s2World(s,0,a1,0),out:[number,number,number]=a===a0?[o.x-t.x,0,o.z-t.z]:[t.x-o.x,0,t.z-o.z];
    quad('inner',RISE,[W(I+lead0,aisleH),W(I+ab,aisleH),W(I+ab,prev),W(I+lead0,aisleH+S.upper.half)],out);}/* the lead's side (one face) */
   for(let j=f0;j<U.rows;j++){const d0=I+uf+j*U.rowDepth,top=upperRowTop(j);
    if(j<U.rows-1)sideStep(s,T,d0+U.rowDepth/2,d0+U.rowDepth,a0,a1,top,top+S.upper.half);
    else{const r=(P.outer.top-top)/3;sideStep(s,T,d0+U.rowDepth/3,d0+2*U.rowDepth/3,a0,a1,top,top+r);sideStep(s,T,d0+2*U.rowDepth/3,d0+U.rowDepth,a0,a1,top+r,top+2*r);}}
   /* the chevron on the cross aisle in front of the lead steps, pointing up the aisle */
   const am=(a0+a1)/2,y=aisleH+.015/* ROUND4-Q2: R2 (open sky: 15 mm over the aisle floor; was 12) */,dA=I+lead0-1.25,dB=I+lead0-.55,W=(d:number,a:number)=>s2World(s,d,a,y);
   for(const sg of [-1,1])quad('inner',CHEV,[W(dA,am+sg*.75),W(dA,am+sg*.55),W(dB,am),W(dB,am+sg*.2)],[0,1,0]);}}
 // the corners' upper aisles: the same steps across the aisle (between the cut lines at offsets +-width/2 from the gate axis)
 for(const q of s2Corners()){yield;const {xs}=cornerSides(q),w=S.corner.width/2,T=xs.id as Group;
  const pt=(u:number,side:-1|1,h:number)=>{const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,cornerCutT(q,dE,dN,side*w),dE,dN);return {x:p.x,y:P.baseY+h,z:p.z};};
  const A=cornerAxis(q),inw:[number,number,number]=[-A.nx,0,-A.nz];
  const step=(g:Group,u0:number,u1:number,h0:number,h:number)=>{quad(g,TREAD,[pt(u0,-1,h),pt(u0,1,h),pt(u1,1,h),pt(u1,-1,h)],[0,1,0]);quad(g,RISE,[pt(u0,-1,h0),pt(u0,1,h0),pt(u0,1,h),pt(u0,-1,h)],inw);};
  let prev=aisleH;for(let k=1;k<=S.upper.lead.n;k++){yield;const h=aisleH+k*S.upper.half;step('inner',lead0+(k-1)*S.upper.lead.tread,ab,prev,h);prev=h;}
  for(const sd of [-1,1] as const)quad('inner',RISE,[pt(lead0,sd,aisleH),pt(ab,sd,aisleH),pt(ab,sd,prev),pt(lead0,sd,aisleH+S.upper.half)],[A.tx*sd,0,A.tz*sd]);
  for(let j=f0;j<U.rows;j++){yield;const u0=uf+j*U.rowDepth,top=upperRowTop(j);if(j<U.rows-1)step(T,u0+U.rowDepth/2,u0+U.rowDepth,top,top+S.upper.half);
   else{const r=(P.outer.top-top)/3;step(T,u0+U.rowDepth/3,u0+2*U.rowDepth/3,top,top+r);step(T,u0+2*U.rowDepth/3,u0+U.rowDepth,top+r,top+2*r);}}
  {const y=aisleH+.015,c=(u:number,off:number)=>{const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,cornerCutT(q,dE,dN,off),dE,dN);return {x:p.x,y,z:p.z};};
   for(const sg of [-1,1])quad('inner',CHEV,[c(lead0-1.25,sg*.75),c(lead0-1.25,sg*.55),c(lead0-.55,0),c(lead0-.55,sg*.2)],[0,1,0]);}}
 // the rooftop benches: seat top, front skirt, backrest front + back (the island bench's wood / green)
 yield;{const R=S.rim,top=P.outer.top+P.baseY,hw=R.benchW/2,hd=R.depth/2;
  for(const b of s2RimBenches()){const W=(dn:number,dt:number,y:number)=>({x:b.x+b.nx*dn+b.tx*dt,y:top+y,z:b.z+b.nz*dn+b.tz*dt});/* dn > 0: towards the pitch */
   const inw:[number,number,number]=[b.nx,0,b.nz],outw:[number,number,number]=[-b.nx,0,-b.nz];
   quad('outer' as Group,WOOD,[W(hd,-hw,R.seatH),W(hd,hw,R.seatH),W(-hd+.08,hw,R.seatH),W(-hd+.08,-hw,R.seatH)],[0,1,0]);
   /* ROUND4-Q2 (R6: base within 3 cm of the surface under it): the front skirt and the back panel come down to the timber deck's top
      (they stopped 0.2 / 0.25 m over the roof, 12-17 cm over the deck: an open slot under a bench) */
   const foot=S2_ROOF_DRESS.garden.deck.y;
   quad('outer' as Group,LEG,[W(hd,-hw,foot),W(hd,hw,foot),W(hd,hw,R.seatH),W(hd,-hw,R.seatH)],inw);
   quad('outer' as Group,WOOD,[W(-hd+.08,-hw,R.seatH),W(-hd+.08,hw,R.seatH),W(-hd+.08,hw,R.seatH+.48),W(-hd+.08,-hw,R.seatH+.48)],inw);
   quad('outer' as Group,LEG,[W(-hd,-hw,foot),W(-hd,hw,foot),W(-hd,hw,R.seatH+.48),W(-hd,-hw,R.seatH+.48)],outw);}}
 yield;const out:Part[]=[];for(const v of acc.values())out.push({kind:'mesh',group:v.group,far:false,c:v.c,pos:v.pos,id:'stands'});return out;}
/** Triangles of the stands' own pieces (budget pin). */
export const s2StandsTris=()=>s2StandsParts().reduce((n,p)=>n+(p.kind==='mesh'?p.pos.length/9:0),0);

/* POLISH2 P2 (Dec 12 2026; audit F1 / F2, VERIFY #5: "the roof is an empty pale ring 20 m wide"; owner earlier: rooftop "greenery and
   gardens" + "space to sit and watch the game too"). The ROOF DECK kind of the design system: paving joints every 8 m on the pier rhythm
   (base role), an MLS GO ROUNDEL on each corner deck (an ink disc + a brand-green ring here; the mark itself is the label atlas's band cell,
   flat: mount.ts buildLabels reads s2RoofRoundels) and an ink skirting at the foot of both parapets (parts.ts / corners.ts). Raw faces on
   the shared paint in 'outer' (the shell: never dropped with a tall mesh): +0 draws / programs / materials / textures; joints near only.
   ROUND3 R1 (Dec 12 2026; audit finding #1 for the third time: "still a wide pale deck: 24 small boxes on a 12 m strip, no shade, no green";
   owner: "greenery and gardens", "space to sit and watch the game too", "many of the areas are flat"): the walking-lane lines and the 24
   planters are gone (-544 triangles); the GARDEN ZONE (layout s2RooftopZones, outer strip) carries LAWNS (one per free run: the stair-head
   keep-outs + .6 m and the bank struts' discs cut them), a HEDGE ROW against the outer parapet behind each lawn, 16 low TREES (< 3.5 m: the
   flight holds stand), and the bench strip by the inner parapet becomes WATCH TERRACES: a timber deck under every bench group, a parasol
   behind each side group, and two TACTICS BOARDS (football purpose: "watch the shape of the team" from above: the east board shows a back
   four, the west one a midfield triangle). The inner 4.5 m walk stays clear; joints stop at the lawns and decks (no coplanar paint). */
// polish2-merge: palette.ts S2C_DRESS.hedge
const ROOF_HEDGE=S2C_DRESS.hedge;
// polish2-merge: palette.ts S2C_DRESS.inkRoundel
const ROOF_ROUNDEL=S2C_DRESS.inkRoundel;
const ROOF_LAWN=S2C_DRESS.lawn;
/** ROUND4-Q7: the rooftop lawn's triangles (not a paint colour: see s2RoofLawnPositions / mount.ts s2RoofLawnMesh). */
export const ROOF_LAWN_KEY='#roof-lawn-island';
let roofLawnPos:number[]=[];
/** ROUND4-Q7: the rooftop lawn ring as world positions (triangles, CCW from above), from the last s2RooftopParts() call. */
export const s2RoofLawnPositions=()=>{if(!roofLawnPos.length)s2RooftopParts();return roofLawnPos;};
/** ROUND4-Q2: = layout.ts S2_SCREEN_HW (the north / south screen frame's half width, not exported there) */
const ROOF_SCREEN_HW=14;/* round3-merge: palette.ts S2C_DRESS.lawn (= landscape.ts LAND_C.pitGrass) */
export const S2_ROOF_DRESS={/** ROUND3 R1: one bay rule all round (rim path), ~10 m */joint:{step:10,w:.15,y:.015},
 /* ROUND4-Q2 (owner Dec 13: "the grass on top of building needs to go all the way around"): the roundel moves onto the walking route's middle
    (u = the route's inner edge + route / 2, was 33 = mid-rim) and shrinks to fit inside the 6.9 m route (r 4 -> 2.8, mark 5.6 -> 4.2), so the lawn
    ring runs on past it at every corner */
 roundel:{u:0,r:2.8,ring:.35,y:.045,mark:4.2,markY:.09,segs:12},
 /** in0 / out: the lawn's depth inside the garden zone; keep: the margin round a keep-out / strut disc; min: shorter runs dropped */
 garden:{/** the walking route's width from the inner parapet's back face (= the zone's walk strip + in0): constant all round */route:6.9,in0:1.6,out:1,y:.03,keep:.6,min:4,hedge:{dep:.85,h:.9},
  /** trees: targets along a (E / W, N / S), canopy fully inside a lawn run; two opposite corners take one each */
  tree:{in:2.4,trunk:1.1,trunkR:.2,c1:{r:1.5,h:1.4},c2:{r:1.1,h:1.2},top:3.4,rail:.6,
   /** ROUND4-Q2 (owner: group the trees): E / W a group of 3 at a 0 and a pair at a -24 (clear of the a 27..39 bank grid; the ball's rooftop kick lane at a -20 stays open: stadium2-ball) (clear of the lamp banks' a 8.5..13.5 / 30.5..35.5 and the
      stair heads); N / S one pair each (north at +30, south at -30: half-turn symmetric). [a, scale] per tree; same 16 trees in all */
   ew:[[-2.7,.8],[0,1],[2.6,.72],[-25.3,.9],[-22.7,.7]] as readonly (readonly [number,number])[],ns:{north:[[28.7,.95],[31.4,.72]],south:[[-31.4,.72],[-28.7,.95]]} as Record<string,readonly (readonly [number,number])[]>,corners:['ne','sw'],near:2},
  deck:{w:9,cw:7,dep:3.2,y:.075/* 15 mm over the roundel's ring (the coplanar sweep's 12 mm) */},
  parasol:{r:1.6,y0:2.5,y1:2.9,back:1.5,pole:.06,rail:.4},
  board:{a:33,w:1.6,v0:.6,v1:1.5,dt:5.5/* ROUND4-Q2 (R6): off the 9 m deck by 0.3 m (at 4.1 one leg stood on the deck, one on the roof) */,dn:-.55,rail:.3}}} as const;
/** The corner roundels' centres (world, on the rim) and the yaw that turns a flat mark's top toward the pitch centre (mount.ts labels). */
export function s2RoofRoundels(){const P=s2Params(),R=S2_ROOF_DRESS.roundel,C=P.centre;
 const u=cornerDeltas().outerStart+.35+S2_ROOF_DRESS.garden.route/2;/* the route's middle (s2RooftopZones: the corner walk starts at outerStart + .35) */
 return s2Corners().map(q=>{const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,.5,dE,dN),ux=C.x-p.x,uz=C.z-p.z,l=Math.hypot(ux,uz)||1;
  return {id:q.id,x:p.x,z:p.z,y:P.baseY+P.outer.top+R.markY,w:R.mark,yaw:Math.atan2(-ux/l,-uz/l)};});}
type PV={x:number;z:number};
/** ROUND3 R1 (owner Dec 12: "fix the lines of the roof. they don't line up": the lane lines stopped short and jumped ~1 m sideways where a
 *  straight met a corner, kinked at each facet; the joints changed spacing / direction without meeting). THE RIM PATH: the ONE outline
 *  every line round the rim is drawn from. A closed convex polygon of 24 vertices (each corner's 6 facet vertices, t = 0 .. 1; a straight
 *  = the edge between two corners) for the inner parapet's back face and for the outer wall's inner face; every band edge on the roof is a
 *  MITRED offset of one of them (the same perpendicular distance on every edge; shared vertices at every straight <-> corner join and every
 *  facet: no gap, no sideways step, no overlap). Edge e runs from vertex e to e + 1: `side` on a straight, `q` + its t range on a facet. */
export type RimEdge={side:S2Side|null;q:CornerQ|null;t0:number;t1:number};
export type RimPath={inner:PV[];wall:PV[];edges:RimEdge[]};
const pathMemo={P:null as unknown,r:null as RimPath|null};
export function s2RimPath():RimPath{const P=s2Params();if(pathMemo.P===P&&pathMemo.r)return pathMemo.r;
 const nF=P.corner.facets.length-1,inner:PV[]=[],wall:PV[]=[],edges:RimEdge[]=[];
 /* round the rim: ne (east -> north), the north straight, nw (north -> west), west, sw (west -> south), south, se (south -> east), east */
 for(const [id,rev,next] of [['ne',false,'north'],['nw',true,'west'],['sw',false,'south'],['se',true,'east']] as const){const q=s2Corners().find(c=>c.id===id)!,{xs,zs}=cornerSides(q),oE=sideDepths(xs).outerStart+.35,oN=sideDepths(zs).outerStart+.35;
  for(let k=0;k<=nF;k++){const t=(rev?nF-k:k)/nF;inner.push(cornerXZ(q,t,oE,oN));wall.push(cornerXZ(q,t,xs.wall,zs.wall));if(k<nF)edges.push({side:null,q,t0:t,t1:(rev?nF-k-1:k+1)/nF});}
  edges.push({side:sideById(next),q:null,t0:0,t1:0});}
 pathMemo.P=P;pathMemo.r={inner,wall,edges};return pathMemo.r;}
/** A mitred offset of a rim polygon: h > 0 outward (away from the pitch), < 0 inward; every edge moves exactly |h|. */
export function rimOffset(base:PV[],h:number):PV[]{const C=s2Params().centre,n=base.length,N:PV[]=[];
 for(let i=0;i<n;i++){const a=base[i],b=base[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;let nx=dz/l,nz=-dx/l;if(nx*((a.x+b.x)/2-C.x)+nz*((a.z+b.z)/2-C.z)<0){nx=-nx;nz=-nz;}N.push({x:nx,z:nz});}
 return base.map((v,i)=>{const n0=N[(i-1+n)%n],n1=N[i],k=h/(1+n0.x*n1.x+n0.z*n1.z);return {x:v.x+(n0.x+n1.x)*k,z:v.z+(n0.z+n1.z)*k};});}
/** A place on an edge: its start / end vertex (the mitre), a side's a on a straight (a cross line square to the side), a fraction on a facet. */
export type Prm=number|'v0'|'v1';
const sideA=(s:S2Side,p:PV)=>{const o=s2World(s,0,0),t=s2World(s,0,1);return (p.x-o.x)*(t.x-o.x)+(p.z-o.z)*(t.z-o.z);};
/** The point of path `L` at place `s` on edge e (every path shares the edges' order: one place = one cross line over all of them). */
export function rimAt(L:PV[],e:number,s:Prm):PV{const n=L.length,A=L[e],B=L[(e+1)%n];if(s==='v0')return A;if(s==='v1')return B;
 const E=s2RimPath().edges[e];let f=s;if(E.side){const la=sideA(E.side,A),lb=sideA(E.side,B);f=(s-la)/(lb-la);}return {x:A.x+(B.x-A.x)*f,z:A.z+(B.z-A.z)*f};}
/** The roof's band lines (paths): I0 = the joints' start (2 cm behind the inner parapet), A = the ROUTE's outer edge = the lawns' inner edge
 *  (`route` m from the inner parapet everywhere: the walking route is one constant width all round), B = the lawns' outer edge / the hedge's
 *  face (`out` + .3 m in from the wall), C = the hedge's back (0.45 m in from the wall), Wr = the outer parapet rail's inner face. */
export function s2RoofLines(){const R=s2RimPath(),G=S2_ROOF_DRESS.garden,P=s2Params();
 return {R,I0:rimOffset(R.inner,.02),A:rimOffset(R.inner,G.route),B:rimOffset(R.wall,-(.3+G.out)),C:rimOffset(R.wall,-(.3+.15)),Wr:rimOffset(R.wall,-P.decks.rail.t)};}
/** The radial JOINTS (one rule all round): a joint on every straight <-> corner join (the mitre line), then each straight and each corner
 *  (its 5 facets as one run, by arc length on the inner parapet) cut into equal bays of about `joint.step` m; each joint runs from the
 *  inner parapet (I0) to the route's outer edge (A). */
export function s2RoofJoints(){const R=s2RimPath(),step=S2_ROOF_DRESS.joint.step,out:{e:number;s:Prm}[]=[],n=R.edges.length,len=(e:number)=>{const a=R.inner[e],b=R.inner[(e+1)%n];return Math.hypot(b.x-a.x,b.z-a.z);};
 for(let e=0;e<n;e++){const E=R.edges[e];if(!E.side)continue;out.push({e,s:'v0'});const a0=sideA(E.side,R.inner[e]),a1=sideA(E.side,R.inner[(e+1)%n]),k=Math.max(1,Math.round(Math.abs(a1-a0)/step));
  for(let i=1;i<k;i++)out.push({e,s:a0+(a1-a0)*i/k});out.push({e,s:'v1'});}
 for(let e0=0;e0<n;){if(R.edges[e0].side){e0++;continue;}let e1=e0;while(e1<n&&!R.edges[e1].side)e1++;
  const L=Array.from({length:e1-e0},(_,i)=>len(e0+i)),tot=L.reduce((a,b)=>a+b,0),k=Math.max(1,Math.round(tot/step));
  for(let i=1;i<k;i++){let at=tot*i/k,e=e0;while(at>L[e-e0]&&e<e1-1){at-=L[e-e0];e++;}out.push({e,s:Math.min(1,at/L[e-e0])});}e0=e1;}
 return out;}
export type LawnPiece={e:number;s0:Prm;s1:Prm};
export type RoofLawn={id:string;pieces:LawnPiece[]};
export type RoofGarden={lawns:RoofLawn[];trees:{id:string;x:number;z:number;/** ROUND4-Q2: size (1 = the old tree) */s?:number}[];
 decks:{id:string;x:number;z:number;nx:number;nz:number;tx:number;tz:number;w:number;side:boolean;group:number}[];
 parasols:{id:string;x:number;z:number;c:string}[];boards:{id:string;x:number;z:number;nx:number;nz:number;tx:number;tz:number;shape:'back4'|'triangle'}[]};
const gardenMemo={P:null as unknown,g:null as RoofGarden|null};
/** ROUND3 R1: the rooftop garden's plan (pure; world positions), cached per parameter set. Lawns are runs of the band A .. B along the rim
 *  path, cut by the stair-head keep-outs (+ .6 m), the bank struts' discs and the corner roundels (+ .6 m): one lawn carries on round a
 *  corner from its straight (shared mitre vertices). */
export function s2RoofGarden():RoofGarden{const P=s2Params();if(gardenMemo.P===P&&gardenMemo.g)return gardenMemo.g;return s2Drain(s2RoofGarden__steps());}
/** w2b: the same memo build as a generator (yields per rim edge and between its passes): identical result. */
export function* s2RoofGarden__steps():Generator<void,RoofGarden,unknown>{const P=s2Params();if(gardenMemo.P===P&&gardenMemo.g)return gardenMemo.g;
 const G=S2_ROOF_DRESS.garden,T=G.tree,Z=s2RooftopZones(),RD=S2_ROOF_DRESS.roundel,rnd=s2RoofRoundels(),R=P.stands.rim,Ln=s2RoofLines(),RP=Ln.R,n=RP.edges.length;
 const g:RoofGarden={lawns:[],trees:[],decks:[],parasols:[],boards:[]};
 // 1. lawn pieces per edge (in the edge's direction), then chained into lawns over the shared vertices
 const per:LawnPiece[][]=[];
 for(let e=0;e<n;e++){yield;const E=RP.edges[e],out:LawnPiece[]=[];per.push(out);
  if(E.side){const s=E.side,z=Z.find(v=>v.id===s.id)!,o=s2World(s,0,0),ta=s2World(s,0,1),td=s2World(s,1,0),av0=sideA(s,RP.inner[e]),av1=sideA(s,RP.inner[(e+1)%n]);
   const dOf=(L:PV[])=>{const m=rimAt(L,e,(av0+av1)/2);return (m.x-o.x)*(td.x-o.x)+(m.z-o.z)*(td.z-o.z);},d0=dOf(Ln.A),d1=dOf(Ln.B);
   /* ROUND4-Q2 (owner: "the grass on top of building needs to go all the way around"): every stair head (aisle, rim, corner) opens at the
      inner parapet, 6.9 m inside the lawn band, so the lawn no longer stops at them; it stops only under the north / south screen (its frame
      stands across the whole rim, layout.ts S2_SCREEN_HW 14 m) and at the strut pads */
   const cuts:[number,number][]=s.id==='north'||s.id==='south'?[[-ROOF_SCREEN_HW-.3,ROOF_SCREEN_HW+.3]]:[];void z.keepOut;
   /* ROUND4-Q2 (owner Dec 13: "too many gaps for the green grass on the roof"): the lamp-bank strut feet (0.85 m, centred on the route's
      outer edge, strutD 71.6) stand on the lawn's inner edge: no cut (it split every bank into a 6.85 m gap) */
   void z.mastKeepOut;
   const lo=Math.min(av0,av1),hi=Math.max(av0,av1),at=(a:number):Prm=>Math.abs(a-av0)<1e-6?'v0':Math.abs(a-av1)<1e-6?'v1':a;
   for(const [r0,r1] of spans(lo,hi,cuts))if(r1-r0>1e-6)out.push(av0<av1?{e,s0:at(r0),s1:at(r1)}:{e,s0:at(r1),s1:at(r0)});
   if(av0>av1)out.reverse();continue;}
  const q=E.q!,r0=rnd.find(r=>r.id===q.id)!,ax=cornerAxis(q),z=Z.find(v=>v.id===q.id)!,half=Math.max(...(z.keepOut??[]).map(k=>Math.max(-k.a0,k.a1)))+G.keep,clear=RD.r+RD.ring+.15;/* ROUND4-Q2: the roundel sits on the route: the lawn keeps only 15 cm off its ring */
  const ok=(f:number)=>{const a=rimAt(Ln.A,e,f),c=rimAt(Ln.C,e,f);for(let i=0;i<=4;i++){const x=a.x+(c.x-a.x)*i/4,zz=a.z+(c.z-a.z)*i/4;if(Math.hypot(x-r0.x,zz-r0.z)<clear)return false;}void ax;void half;return true;};/* ROUND4-Q2: the corner stair head opens at the inner parapet: no cut */
  const N=200,edge=(fa:number,fb:number)=>{let lo=fa,hi=fb;const s=ok(lo);for(let i=0;i<24;i++){const m=(lo+hi)/2;if(ok(m)===s)lo=m;else hi=m;}return (lo+hi)/2;};
  let open:number|null=null;for(let i=0;i<=N;i++){const f=i/N,v=ok(f);if(v&&open===null)open=i===0?0:edge((i-1)/N,f);if((!v||i===N)&&open!==null){const f1=v?1:edge((i-1)/N,f);out.push({e,s0:open===0?'v0':open,s1:f1===1?'v1':f1});open=null;}}}
 // chains: a piece ending on its edge's end vertex carries on with the next edge's piece starting on that vertex
 const aLen=(p:LawnPiece)=>{const a=rimAt(Ln.A,p.e,p.s0),b=rimAt(Ln.A,p.e,p.s1);return Math.hypot(b.x-a.x,b.z-a.z);};
 yield;for(let e=0;e<n;e++)per[e]=per[e].filter(p=>aLen(p)>=1);/* slivers (< 1 m) are not worth 6 triangles */
 const startE=Math.max(0,per.findIndex((ps,e)=>!ps.length||ps[0].s0!=='v0'||!(per[(e-1+n)%n].at(-1)?.s1==='v1')));let cur:LawnPiece[]|null=null;
 const close=()=>{if(!cur)return;
  if(cur.length&&cur.reduce((s,p)=>s+aLen(p),0)>=G.min){const E=RP.edges[cur[0].e];g.lawns.push({id:(E.side?E.side.id:E.q!.id)+':'+g.lawns.length,pieces:cur});}cur=null;};
 yield;for(let k=0;k<n;k++){const e=(startE+k)%n;for(const p of per[e]){if(cur&&p.s0==='v0'&&cur[cur.length-1].e===(e-1+n)%n&&cur[cur.length-1].s1==='v1')cur.push(p);else{close();cur=[p];}if(p.s1!=='v1')close();}}
 close();
 // 2. trees: on the straights at the targets (the canopy inside one straight piece; the nearest allowed a), two corners at a facet vertex
 const inward=(e:number,s:Prm,d:number)=>{const b=rimAt(Ln.B,e,s),a=rimAt(Ln.A,e,s),l=Math.hypot(a.x-b.x,a.z-b.z)||1;return {x:b.x+(a.x-b.x)/l*d,z:b.z+(a.z-b.z)/l*d};};
 yield;for(let e=0;e<n;e++){const s=RP.edges[e].side;if(!s)continue;const pcs=g.lawns.flatMap(l=>l.pieces).filter(p=>p.e===e),av=(v:Prm)=>v==='v0'?sideA(s,RP.inner[e]):v==='v1'?sideA(s,RP.inner[(e+1)%n]):v;
  for(const [want,sc] of s.axis==='x'?T.ew:(T.ns[s.id]??[])){let best:number|null=null;const r1=T.c1.r*sc;
   for(const p of pcs){const x0=Math.min(av(p.s0),av(p.s1))+r1,x1=Math.max(av(p.s0),av(p.s1))-r1;if(x1<x0)continue;const c=Math.max(x0,Math.min(x1,want));if(best===null||Math.abs(c-want)<Math.abs(best-want))best=c;}
   if(best===null||Math.abs(best-want)>T.near)continue;const p=inward(e,best,T.in);g.trees.push({id:s.id+':'+best.toFixed(1),x:p.x,z:p.z,s:sc});}}
 yield;for(const id of T.corners){const e=RP.edges.findIndex((E,i)=>E.q?.id===id&&RP.edges[(i+1)%n].q?.id===id&&Math.min(E.t0,E.t1)<.3);/* the facet vertex t = .2 */
  if(e<0||!g.lawns.some(l=>l.pieces.some(p=>p.e===e&&p.s1==='v1')))continue;const p=inward(e,'v1',T.in);g.trees.push({id,x:p.x,z:p.z});}
 // 3. watch terraces: a deck under every bench group (its middle bench), a parasol behind each side group, the two tactics boards
 yield;const mids=s2RimBenches().filter(b=>b.id.endsWith('-'+((R.benches-1)>>1)));let gi=0;
 for(const b of mids){const side=!s2Corners().some(q=>b.id.startsWith(q.id+'-')),D=G.deck;
  g.decks.push({id:b.id,x:b.x,z:b.z,nx:b.nx,nz:b.nz,tx:b.tx,tz:b.tz,w:side?D.w:D.cw,side,group:gi});
  if(side){const K=G.parasol;g.parasols.push({id:b.id,x:b.x-b.nx*K.back,z:b.z-b.nz*K.back,c:gi%2?S2C.brandDeep:S2C.cream});gi++;
   const c=(b.x-P.centre.x)*b.tx+(b.z-P.centre.z)*b.tz;/* the group's a (side frame: the offset along the tangent from the centre) */
   if((b.side.id==='east'||b.side.id==='west')&&Math.abs(c-G.board.a)<1.5){const B=G.board,dt=-B.dt;g.boards.push({id:b.side.id+'-board',x:b.x+b.tx*dt+b.nx*B.dn,z:b.z+b.tz*dt+b.nz*B.dn,nx:b.nx,nz:b.nz,tx:b.tx,tz:b.tz,shape:b.side.id==='east'?'back4':'triangle'});}}}
 gardenMemo.P=P;gardenMemo.g=g;return g;}
/** ROUND3 R1: the garden's walk rails (the rim's band; never a landing floor: every box < 0.9 m on one side, rooftopTravel's landing-prop
 *  size): a straight hedge = two boxes (the hedge B .. C + the strip C .. the outer parapet's rail: no pocket), a corner hedge = the corner
 *  raster of its quads (B .. the rail) in 0.5 m strips; a tree = a 0.6 m square at the trunk, a parasol 0.4 m at the pole, a tactics board
 *  its 0.3 m plank (1.1 m clear of the inner parapet's rail). layout.ts s2Decks pushes them. */
export function s2RoofGardenRails(){const P=s2Params(),G=S2_ROOF_DRESS.garden,B=P.baseY,top=P.outer.top,R=P.decks.rail,gd=s2RoofGarden(),Ln=s2RoofLines(),floor=B+top-R.below,
 out:{x:number;z:number;w:number;d:number;id:string;floor:number;top:number}[]=[],hT=B+top+G.hedge.h;
 const box=(s:S2Side,d0:number,d1:number,a0:number,a1:number,id:string,tp:number)=>{const c=s2World(s,(d0+d1)/2,(a0+a1)/2),ax=s.axis==='x';out.push({x:c.x,z:c.z,w:ax?d1-d0:a1-a0,d:ax?a1-a0:d1-d0,id,floor,top:tp});};
 const quads=new Map<string,PV[][]>();
 for(const l of gd.lawns)for(const p of l.pieces){const E=Ln.R.edges[p.e];
  if(E.side){const s=E.side,dd=(L:PV[])=>{const m=rimAt(L,p.e,p.s0),o=s2World(s,0,0),t=s2World(s,1,0);return (m.x-o.x)*(t.x-o.x)+(m.z-o.z)*(t.z-o.z);};
   const a0=sideA(s,rimAt(Ln.B,p.e,p.s0)),a1=sideA(s,rimAt(Ln.B,p.e,p.s1)),lo=Math.min(a0,a1),hi=Math.max(a0,a1),dB=dd(Ln.B),dC=dd(Ln.C),dW=dd(Ln.Wr);
   box(s,dB,dC,lo,hi,'roof-hedge',hT);box(s,dC,dW,lo,hi,'roof-hedge',hT);continue;}
  const k=E.q!.id;if(!quads.has(k))quads.set(k,[]);quads.get(k)!.push([rimAt(Ln.B,p.e,p.s0),rimAt(Ln.B,p.e,p.s1),rimAt(Ln.Wr,p.e,p.s1),rimAt(Ln.Wr,p.e,p.s0)]);}
 const inQ=(Q:PV[],x:number,z:number)=>{let sg=0;for(let i=0;i<4;i++){const a=Q[i],b=Q[(i+1)%4],c=(b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x);if(Math.abs(c)<1e-9)continue;const v=Math.sign(c);if(sg&&v!==sg)return false;sg=v;}return true;};
 for(const q of s2Corners()){const Qs=quads.get(q.id);if(!Qs)continue;
  for(const r of cornerRaster(q,(_u,_t,x,z)=>Qs.some(Q=>inQ(Q,x,z)),'any',.5)){/* merged strips: cut back to 0.5 m slices (one side < 0.9 m) */
   const k=r.w>=.9&&r.d>=.9?Math.ceil(r.d/.5):1;for(let i=0;i<k;i++)out.push({x:r.x,z:r.z-r.d/2+(i+.5)*r.d/k,w:r.w,d:r.d/k,id:'roof-hedge',floor,top:hT});}}
 for(const t of gd.trees){const w=G.tree.rail;out.push({x:t.x,z:t.z,w,d:w,id:'roof-tree',floor,top:B+top+G.tree.top});}
 for(const p of gd.parasols){const w=G.parasol.rail;out.push({x:p.x,z:p.z,w,d:w,id:'roof-parasol',floor,top:B+top+G.parasol.y1});}
 for(const b of gd.boards){const K=G.board,alongX=Math.abs(b.tx)>.5;/* the plank only (0.3 m: not a landing floor), 1.1 m clear of the inner parapet's rail (no pocket) */
  out.push({x:b.x,z:b.z,w:alongX?K.w:K.rail,d:alongX?K.rail:K.w,id:'roof-board',floor,top:B+top+K.v1});}
 return out;}
export function s2RooftopParts():Part[]{return s2Drain(s2RooftopParts__steps());}
/** w2b: the same build as a generator (yields between its numbered blocks): identical output. */
export function* s2RooftopParts__steps():Generator<void,Part[],unknown>{const P=s2Params(),acc=new Map<string,{far:boolean;c:string;pos:number[]}>(),top=P.baseY+P.outer.top,Dz=S2_ROOF_DRESS,G=Dz.garden,INK='#244d49',BASE='#a2977f',BRAND='#5fbf4e'/* the roundel's frame: brand green (a cream ring vanished on the pale deck) */;
 type V={x:number;y:number;z:number};type N3=[number,number,number];
 const face=(c:string,q:V[],want:N3,far=false)=>{const e1=[q[1].x-q[0].x,q[1].y-q[0].y,q[1].z-q[0].z],e2=[q[2].x-q[0].x,q[2].y-q[0].y,q[2].z-q[0].z];
  const nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];if(Math.hypot(nn[0],nn[1],nn[2])<1e-9)return;const fl=nn[0]*want[0]+nn[1]*want[1]+nn[2]*want[2]<0;
  const ord=q.length===3?(fl?[0,2,1]:[0,1,2]):(fl?[0,2,1,0,3,2]:[0,1,2,0,2,3]);
  const k=c+(far?'|f':'');let e=acc.get(k);if(!e){e={far,c,pos:[]};acc.set(k,e);}for(const i of ord)e.pos.push(q[i].x,q[i].y,q[i].z);};
 const quad=face;
 const tri=(c:string,a:V,b:V,d:V)=>{const e1=[b.x-a.x,b.z-a.z],e2=[d.x-a.x,d.z-a.z],up=e1[1]*e2[0]-e1[0]*e2[1]>=0;let e=acc.get(c);if(!e){e={far:false,c,pos:[]};acc.set(c,e);}for(const v of up?[a,b,d]:[a,d,b])e.pos.push(v.x,v.y,v.z);};
 const UP:N3=[0,1,0],rnd=s2RoofRoundels(),RD=Dz.roundel;yield;const gd=yield* s2RoofGarden__steps();yield;
 const R=P.stands.rim,deckIn=R.off+R.depth/2;/* a bench's centre -> the inner parapet's back face */
 // 1. JOINTS (near only: a 15 cm line shimmers from the air). ROUND3 R1 (owner: "the lines of the roof don't line up"): one bay rule all
 //    round the rim path (s2RoofJoints: a joint on every straight <-> corner mitre, equal ~10 m bays on each straight and each corner);
 //    every joint runs from the inner parapet to the route's outer edge (the lawns' edge), square to its edge (the mitre line at a join)
 yield;{const J=Dz.joint,y=top+J.y,Ln=s2RoofLines();for(const j of s2RoofJoints()){const p=rimAt(Ln.I0,j.e,j.s),q=rimAt(Ln.A,j.e,j.s),l=Math.hypot(q.x-p.x,q.z-p.z)||1,ox=-(q.z-p.z)/l*J.w/2,oz=(q.x-p.x)/l*J.w/2;
   quad(BASE,[{x:p.x-ox,y,z:p.z-oz},{x:p.x+ox,y,z:p.z+oz},{x:q.x+ox,y,z:q.z+oz},{x:q.x-ox,y,z:q.z-oz}],UP,true);}}
 // 2. ROUNDELS: an ink disc (fan) and a brand-green ring, flat (the MLS GO mark lies on the disc: the label mesh)
 yield;for(const r of rnd){const y=top+RD.y,n=RD.segs,at=(k:number,rr:number):V=>({x:r.x+Math.cos(k/n*2*Math.PI)*rr,y,z:r.z+Math.sin(k/n*2*Math.PI)*rr}),c:V={x:r.x,y,z:r.z};
  for(let k=0;k<n;k++){tri(ROOF_ROUNDEL,c,at(k,RD.r),at(k+1,RD.r));{const r0=at(k,RD.r),r1=at(k+1,RD.r),r2=at(k+1,RD.r+RD.ring),r3=at(k,RD.r+RD.ring);for(const v of [r0,r1,r2,r3])v.y+=.015;quad(BRAND,[r0,r1,r2,r3],UP);}/* 15 mm over the disc (the coplanar sweep: they share an edge) */}}
 // 3. LAWNS (flush, 2 triangles a piece: A .. B on the rim path) + HEDGE ROWS behind them (B .. C: top, the pitch-side face, two ends):
 //    one lawn runs on round a corner from its straight over the shared mitre vertices (no gap, no step)
 yield;{const H=G.hedge,y=top+G.y,Ln=s2RoofLines(),at=(L:{x:number;z:number}[],e:number,s:Prm,h:number):V=>{const p=rimAt(L,e,s);return {x:p.x,y:h,z:p.z};};
  for(const l of gd.lawns){for(const p of l.pieces){const a0=at(Ln.A,p.e,p.s0,y),a1=at(Ln.A,p.e,p.s1,y),b0=at(Ln.B,p.e,p.s0,y),b1=at(Ln.B,p.e,p.s1,y);
    /* ROUND4-Q2 (owner: the lawn "needs texture"): no grass texture can join this vertex-colour paint batch (+0 textures / materials / programs),
       so the honest fake: a mown band in the fresher hedge green on the walk side and a darker olive edge band (65 / 35 %) along the hedge,
       both existing roof greens (stadium2-polish's colour cap), one split per piece (+2 triangles) */
    /* round4-merge (owner Dec 13, merge-build look): MOW STRIPES on the six straight pieces: a light worn edge by the walking route, six
       stripes along the band alternating light / dark (the order flips piece to piece: slight variation round the ring), and the darker olive
       edge by the hedge (ROOF_LAWN, flush: the same tone as the corner lawns it overlaps); 8 bands a piece = +12 tris x 6 pieces (rooftop
       cap 884). Palette roles S2C_DRESS.lawnWorn / lawnMowA / lawnMowB: vertex colour, +0 materials / textures / programs. */
    const lp=(t:number):[V,V]=>[{x:a0.x+(b0.x-a0.x)*t,y,z:a0.z+(b0.z-a0.z)*t},{x:a1.x+(b1.x-a1.x)*t,y,z:a1.z+(b1.z-a1.z)*t}];
    /* ROUND4-Q7 (owner Dec 13: "the grass texture on top of the stadium should match the grass on the island"): the stripes are gone; every
       lawn piece (straights and corner facets, 2 triangles each) goes to ROOF_LAWN_KEY, which is NOT a paint colour: s2RooftopParts hands
       those triangles to s2RoofLawnPositions() and mount.ts draws them as ONE mesh on the island's own ground-grass material INSTANCE
       (world-space mottle: the same scale, tone and day / sunset / night grade as the lawns below). The corner facets' A / B quads overlap
       their neighbours a little: one material, world-space shading = identical pixels there (nothing to fight). */
    quad(ROOF_LAWN_KEY,[a0,a1,b1,b0],UP);
    /* week-W3 (WEEK-AUDIT-DEC14 fix 8, A-05: "one flat green"): a PLANTED STRIP along the hedge's foot, ROOF_BED.w m deep, 20 mm over the
       lawn (W2's grass mesh), lavender in the garden's purple (one colour: the corner facets overlap their neighbours; +2 triangles a piece; paid in parts.ts: the
       inner parapet's buried faces) */
    {const wAB=Math.hypot(b0.x-a0.x,b0.z-a0.z)||1,t0=Math.max(0,1-ROOF_BED.w/wAB),[p0,p1]=lp(t0),[q0,q1]=lp(1),yb=y+ROOF_BED.y;
     quad(ROOF_BED.c,[{...p0,y:yb},{...p1,y:yb},{...q1,y:yb},{...q0,y:yb}],UP);}/* the corner facets' A / B quads overlap their neighbours a little (two base outlines): one tone there */const T=top+H.h,inw:N3=[(a0.x+a1.x-b0.x-b1.x)/2,0,(a0.z+a1.z-b0.z-b1.z)/2];
    quad(ROOF_HEDGE,[at(Ln.B,p.e,p.s0,T),at(Ln.B,p.e,p.s1,T),at(Ln.C,p.e,p.s1,T),at(Ln.C,p.e,p.s0,T)],UP);
    quad(ROOF_HEDGE,[at(Ln.B,p.e,p.s0,top),at(Ln.B,p.e,p.s1,top),at(Ln.B,p.e,p.s1,T),at(Ln.B,p.e,p.s0,T)],inw);}
   const f=l.pieces[0],k=l.pieces[l.pieces.length-1];
   for(const [e,s,sg] of [[f.e,f.s0,-1],[k.e,k.s1,1]] as [number,Prm,number][]){const b=at(Ln.B,e,s,top),c=at(Ln.C,e,s,top),A0=rimAt(Ln.B,e,'v0'),A1=rimAt(Ln.B,e,'v1');
    quad(ROOF_HEDGE,[b,c,{...c,y:top+H.h},{...b,y:top+H.h}],[(A1.x-A0.x)*sg,0,(A1.z-A0.z)*sg]);}}}
 // 4. TREES: a tapered 4-sided trunk (wood dark) under two stacked 4-sided cones (the lawn's green below, the lighter hedge green above: no new colour, stadium2-polish's 8-stray cap): 12 triangles
 yield;{const T=G.tree,cone=(c:string,x:number,z:number,y0:number,y1:number,r:number,rot:number)=>{for(let k=0;k<4;k++){const a0=rot+k*Math.PI/2,a1=a0+Math.PI/2,m=(a0+a1)/2;
   face(c,[{x:x+Math.cos(a0)*r,y:y0,z:z+Math.sin(a0)*r},{x:x+Math.cos(a1)*r,y:y0,z:z+Math.sin(a1)*r},{x,y:y1,z}],[Math.cos(m),.5,Math.sin(m)]);}};
  for(const t of gd.trees){const k=t.s??1;cone(S2C.woodDark,t.x,t.z,top,top+(T.trunk+.5)*k,T.trunkR*k,Math.PI/4);/* the trunk's tip hides in the lower cone */
   const c2y=top+(T.top-T.c2.h)*k;cone(ROOF_LAWN,t.x,t.z,top+T.trunk*k,top+(T.trunk+T.c1.h)*k,T.c1.r*k,0);cone(ROOF_HEDGE,t.x,t.z,c2y,top+T.top*k,T.c2.r*k,Math.PI/4);}}
 // 5. WATCH TERRACES: timber decks under the bench groups, parasols behind the side groups (canopy + a thin 3-sided pole)
 yield;{const D=G.deck,y=top+D.y;for(const k of gd.decks){const W=(dn:number,dt:number):V=>({x:k.x+k.nx*dn+k.tx*dt,y,z:k.z+k.nz*dn+k.tz*dt});
   quad(S2C.wood,[W(deckIn,-k.w/2),W(deckIn,k.w/2),W(deckIn-D.dep,k.w/2),W(deckIn-D.dep,-k.w/2)],UP);}
  const K=G.parasol;for(const p of gd.parasols){const k=gd.decks.find(d=>d.id===p.id)!,rot=Math.atan2(k.nz,k.nx);
   for(let i=0;i<4;i++){const a0=rot+i*Math.PI/2,a1=a0+Math.PI/2,m=(a0+a1)/2;face(p.c,[{x:p.x+Math.cos(a0)*K.r,y:top+K.y0,z:p.z+Math.sin(a0)*K.r},{x:p.x+Math.cos(a1)*K.r,y:top+K.y0,z:p.z+Math.sin(a1)*K.r},{x:p.x,y:top+K.y1,z:p.z}],[Math.cos(m),.6,Math.sin(m)]);}
   for(let i=0;i<3;i++){const a0=rot+i*2*Math.PI/3,a1=a0+2*Math.PI/3,m=(a0+a1)/2;face(S2C.ink,[{x:p.x+Math.cos(a0)*K.pole,y:top,z:p.z+Math.sin(a0)*K.pole},{x:p.x+Math.cos(a1)*K.pole,y:top,z:p.z+Math.sin(a1)*K.pole},{x:p.x,y:top+K.y1-.05,z:p.z}],[Math.cos(m),0,Math.sin(m)]);}}}
 // 6. TACTICS BOARDS (football purpose: "watch the shape of the team" from above): a little pitch on an ink board facing the walk (away
 //    from the pitch: a walker reads it with the real pitch behind it), stripes, a white border, the halfway line, one penalty box, one team's
 //    shape in yellow (a back four / a midfield triangle), two opponents in blue, a cream arrow (the move). Vertex colour only, no text.
 yield;{const K=G.board;for(const b of gd.boards){const nx=-b.nx,nz=-b.nz,hw=K.w/2,P0=(u:number,v:number,o:number):V=>({x:b.x+b.tx*u+nx*o,y:top+v,z:b.z+b.tz*u+nz*o}),FW:N3=[nx,0,nz],BK:N3=[-nx,0,-nz];
   const rect=(c:string,u0:number,u1:number,v0:number,v1:number,o:number,w:N3=FW,far=true)=>face(c,[P0(u0,v0,o),P0(u1,v0,o),P0(u1,v1,o),P0(u0,v1,o)],w,far);
   const v0=K.v0,v1=K.v1,vm=(v0+v1)/2,L=(u:number)=>-hw+.07+(u+1)/2*(K.w-.14),Vv=(v:number)=>vm+v*((v1-v0)/2-.07);/* pitch coords: u, v in [-1, 1] */
   rect(S2C.ink,-hw,hw,v0,v1,0,FW,false);rect(S2C.ink,-hw,hw,v0,v1,0,BK,false);/* the board, both faces */
   for(const u of [-hw+.12,hw-.12])rect(S2C.ink,u-.03,u+.03,0,v0,0,FW,false);/* two legs */
   rect(S2C.cream,-hw+.05,hw-.05,v0+.05,v1-.05,.015);rect(ROOF_LAWN,L(-1),L(1),Vv(-1),Vv(1),.03);
   for(const u of [-.6,.2])rect(ROOF_HEDGE,L(u),L(u+.4),Vv(-1),Vv(1),.045);/* mown stripes */
   rect(S2C.cream,L(0)-.006,L(0)+.006,Vv(-1),Vv(1),.06);/* halfway line */
   const pb=-1+.32;rect(S2C.cream,L(-1),L(pb),Vv(.55)-.006,Vv(.55)+.006,.06);rect(S2C.cream,L(-1),L(pb),Vv(-.55)-.006,Vv(-.55)+.006,.06);rect(S2C.cream,L(pb)-.006,L(pb)+.006,Vv(-.55),Vv(.55),.06);/* the penalty box */
   const dot=(c:string,u:number,v:number)=>{const r=.05,o=c===S2C.yellow?.075:.09;/* each colour its own layer (15 mm apart) */face(c,[P0(L(u)-r,Vv(v)-r*.8,o),P0(L(u)+r,Vv(v)-r*.8,o),P0(L(u),Vv(v)+r,o)],FW,true);};
   const shape:[number,number][]=b.shape==='back4'?[[-.45,-.75],[-.5,-.25],[-.5,.25],[-.45,.75]]:[[-.1,-.4],[-.1,.4],[.15,0]];
   for(const [u,v] of shape)dot(S2C.yellow,u,v);for(const [u,v] of (b.shape==='back4'?[[-.2,-.45],[-.15,.4]]:[[.45,-.3],[.45,.35]]) as [number,number][])dot(S2C.blue,u,v);
   /* the arrow: the move the shape makes (the line steps up / the triangle's tip goes forward) */
   const [au0,au1,av]=b.shape==='back4'?[-.4,-.05,0]:[.2,.55,0];rect(S2C.cream,L(au0),L(au1),Vv(av)-.012,Vv(av)+.012,.105);
   face(S2C.cream,[P0(L(au1),Vv(av)-.05,.105),P0(L(au1)+.08,Vv(av),.105),P0(L(au1),Vv(av)+.05,.105)],FW,true);}}
 yield;const out:Part[]=[];for(const v of acc.values()){if(v.c===ROOF_LAWN_KEY){roofLawnPos=v.pos;continue;}/* ROUND4-Q7: the lawn is its own mesh */out.push({kind:'mesh',group:'outer',far:v.far,c:v.c,pos:v.pos,id:'rooftop'});}return out;}
/** week-W3: the rooftop's planted strip along the hedges (m deep, lift over the lawn, the two flower colours: existing palette roles) */
/* night-D (NIGHT-C: "the rooftop strip reads green-lime, not lavender" at the play camera): 0.55 -> 1.0 m deep and LIGHT lavender
   (S2C.lavender: the comic tone darkens lit paint ~0.5x, so the old purple role read as a dark line beside the dark hedge). ONE colour
   (the corner facets overlap their neighbours: two colours there z-fight, stadium2-dress fix5). +0 triangles. */
export const ROOF_BED={w:1,y:.02,c:S2C.lavender} as const;
/** ROUND3 R1: the rooftop dress's triangles (budget pin: <= 884, the bowl <= 24,000). */
export const s2RooftopTris=()=>s2RooftopParts().reduce((n,p)=>n+(p.kind==='mesh'?p.pos.length/9:0),0);
