// Stadium 2, stadium-stands (Dec 11 2026): the pieces the walkable stands add, and the SEAT RUNS shared by the seat table (standsSeats.ts)
// and the crowd cards (parts.ts / corners.ts): one rule decides where a seat is and whether a card sits on it, so a card is never a
// free seat and a free seat never has a card. Pure (no three.js), from layout.ts only.
//  - aisle steps (lower: foot step + a half step on each row's back half; upper: lead steps in the cross aisle's back, half steps, the top
//    row in thirds), drawn as faces on the shared paint (top in a light tread colour, the riser darker: the edge reads from the pitch and
//    from the air); a yellow chevron on the cross aisle at the foot of each upper aisle (the way up to the rooftop; vertex colour)
//  - the rooftop viewing benches (groups along the inner parapet: the island bench's colours, 4 faces each)
import {s2Params,sideById,sideDepths,lowerRowTop,upperRowTop,s2World,spans,s2Corners,cornerSides,cornerDU,cornerXZ,cornerCutT,cornerDeltas,cornerAxis,cornerWallU,
 deckFrame,rimStair,standAisles,S2_TUNNEL,type S2Side,type CornerQ} from './layout';
import type {Part,Group} from './parts';
import {upperCuts} from './standsWalk';
import {S2C_DRESS} from './palette';/* polish2-merge: the dress roles */

export const SEAT_PITCH=.6,/** the sitter's root from the row's front edge (stadiumSeats.ts SEAT_ROOT, switch on) */SEAT_ROOT=.6,/** a card from the row's front */CARD_D=.45;
/** Card shares per SEAT (the cards were one per 1.2 m slot at .42 / .37 / .39: the same density on a 0.6 m seat grid is half). */
export const CARD_SHARE={upper:.08,cornerLower:.14,cornerUpper:.0715};/* POLISH2 P2: the UPPER tier thinned evenly (.145 / .13 x .55: -554 cards, -1,108 triangles) to pay for the rooftop's dress, the wing-wall bands and the parapet skirtings; the lower tier (closest to the players) keeps its share *//* stadium-corners: .15 / .14 / .14 -> .145 / .14 / .13 (the stair bodies + corner tunnels) *//* stadium-open: thinned again (was .195 / .17 / .18) to pay for the longer vomitory stairs, the concourse light strips + lit back wall and the tunnel skirting *//* stadium-fix9: thinned (~7 %) to pay for the closing faces (passage walls, seam ends, bridge, shaft cap): the bowl stays <= 24,000 */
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
export function s2StandCards(){const P=s2Params(),out:{x:number;y:number;z:number;yaw:number;group:Group;pick:number;/** N1: two-seat card width + its second person's pick */w?:number;pick2?:number}[]=[],U=P.upper,f0=upperFirstRow();
 for(const s of P.sides){const D=sideDepths(s),yaw=Math.atan2(-(s.axis==='x'?s.out:0),-(s.axis==='z'?s.out:0));
  for(let j=f0;j<U.rows;j++)for(const [a0,a1] of upperRuns(s,j)){const {n,start}=spanSeats(a0,a1),key=(k:number)=>seatKey(sideIx(s),true,j,Math.round((start+k*SEAT_PITCH)*10)+2048);
   for(const [k,q] of upperPairs(n,k=>cardOn(key(k),k,n,CARD_SHARE.upper)).cards){const p=s2World(s,D.upperFront+j*U.rowDepth+CARD_D,start+(k+q)/2*SEAT_PITCH,upperRowTop(j));
    out.push({x:p.x,y:p.y+.36,z:p.z,yaw,group:s.id,pick:hash(key(k)*7+3),w:PAIR_W,pick2:hash(key(q)*7+3)});}}}
 for(const q of s2Corners()){const {xs,zs}=cornerSides(q),ci=cornerIx(q);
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
export function s2StandsParts():Part[]{const P=s2Params(),acc=new Map<string,{group:Group;c:string;pos:number[]}>(),TREAD='#ece3cf',RISE='#7d7466',CHEV='#f2c230',WOOD='#a67d55',LEG='#385a4e';
 type V={x:number;y:number;z:number};
 const quad=(group:Group,c:string,q:V[],want:[number,number,number])=>{const e1=[q[1].x-q[0].x,q[1].y-q[0].y,q[1].z-q[0].z],e2=[q[2].x-q[0].x,q[2].y-q[0].y,q[2].z-q[0].z];
  const nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];if(Math.hypot(nn[0],nn[1],nn[2])<1e-9)return;const ord=nn[0]*want[0]+nn[1]*want[1]+nn[2]*want[2]>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
  const k=group+'|'+c;let e=acc.get(k);if(!e){e={group,c,pos:[]};acc.set(k,e);}for(const i of ord)e.pos.push(q[i].x,q[i].y,q[i].z);};
 /* a step in a side frame: top over d0..d1 x a0..a1 at h, riser at d0 from h0 to h (facing the pitch) */
 const sideStep=(s:S2Side,g:Group,d0:number,d1:number,a0:number,a1:number,h0:number,h:number)=>{const W=(d:number,a:number,y:number)=>s2World(s,d,a,y),o=W(0,0,0),i=W(-1,0,0),inw:[number,number,number]=[i.x-o.x,0,i.z-o.z];
  quad(g,TREAD,[W(d0,a0,h),W(d0,a1,h),W(d1,a1,h),W(d1,a0,h)],[0,1,0]);quad(g,RISE,[W(d0,a0,h0),W(d0,a1,h0),W(d0,a1,h),W(d0,a0,h)],inw);};
 const S=P.stands,e=sideById('east'),uf=sideDepths(e).upperFront-e.inner,ab=uf+P.decks.aisle.depth,lead0=ab-S.upper.lead.n*S.upper.lead.tread,aisleH=upperRowTop(0),f0=upperFirstRow(),U=P.upper,L=P.lower;
 for(const s of P.sides){const A=standAisles(s),T=s.id as Group,I=s.inner;
  for(const [a0,a1] of A.lower){sideStep(s,'inner',I-S.lower.foot,I,a0,a1,0,S.lower.half);for(let i=0;i<L.rows;i++){const d0=I+i*L.rowDepth+L.rowDepth/2;sideStep(s,'inner',d0,d0+L.rowDepth/2,a0,a1,lowerRowTop(i),lowerRowTop(i)+S.lower.half);}}
  for(const [a0,a1] of A.upper){let prev=aisleH;
   for(let k=1;k<=S.upper.lead.n;k++){const h=aisleH+k*S.upper.half,d0=I+lead0+(k-1)*S.upper.lead.tread;sideStep(s,'inner',d0,I+ab,a0,a1,prev,h);prev=h;}
   for(const a of [a0,a1]){const W=(d:number,y:number)=>s2World(s,d,a,y),o=s2World(s,0,a0,0),t=s2World(s,0,a1,0),out:[number,number,number]=a===a0?[o.x-t.x,0,o.z-t.z]:[t.x-o.x,0,t.z-o.z];
    quad('inner',RISE,[W(I+lead0,aisleH),W(I+ab,aisleH),W(I+ab,prev),W(I+lead0,aisleH+S.upper.half)],out);}/* the lead's side (one face) */
   for(let j=f0;j<U.rows;j++){const d0=I+uf+j*U.rowDepth,top=upperRowTop(j);
    if(j<U.rows-1)sideStep(s,T,d0+U.rowDepth/2,d0+U.rowDepth,a0,a1,top,top+S.upper.half);
    else{const r=(P.outer.top-top)/3;sideStep(s,T,d0+U.rowDepth/3,d0+2*U.rowDepth/3,a0,a1,top,top+r);sideStep(s,T,d0+2*U.rowDepth/3,d0+U.rowDepth,a0,a1,top+r,top+2*r);}}
   /* the chevron on the cross aisle in front of the lead steps, pointing up the aisle */
   const am=(a0+a1)/2,y=aisleH+.012,dA=I+lead0-1.25,dB=I+lead0-.55,W=(d:number,a:number)=>s2World(s,d,a,y);
   for(const sg of [-1,1])quad('inner',CHEV,[W(dA,am+sg*.75),W(dA,am+sg*.55),W(dB,am),W(dB,am+sg*.2)],[0,1,0]);}}
 // the corners' upper aisles: the same steps across the aisle (between the cut lines at offsets +-width/2 from the gate axis)
 for(const q of s2Corners()){const {xs}=cornerSides(q),w=S.corner.width/2,T=xs.id as Group;
  const pt=(u:number,side:-1|1,h:number)=>{const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,cornerCutT(q,dE,dN,side*w),dE,dN);return {x:p.x,y:P.baseY+h,z:p.z};};
  const A=cornerAxis(q),inw:[number,number,number]=[-A.nx,0,-A.nz];
  const step=(g:Group,u0:number,u1:number,h0:number,h:number)=>{quad(g,TREAD,[pt(u0,-1,h),pt(u0,1,h),pt(u1,1,h),pt(u1,-1,h)],[0,1,0]);quad(g,RISE,[pt(u0,-1,h0),pt(u0,1,h0),pt(u0,1,h),pt(u0,-1,h)],inw);};
  let prev=aisleH;for(let k=1;k<=S.upper.lead.n;k++){const h=aisleH+k*S.upper.half;step('inner',lead0+(k-1)*S.upper.lead.tread,ab,prev,h);prev=h;}
  for(const sd of [-1,1] as const)quad('inner',RISE,[pt(lead0,sd,aisleH),pt(ab,sd,aisleH),pt(ab,sd,prev),pt(lead0,sd,aisleH+S.upper.half)],[A.tx*sd,0,A.tz*sd]);
  for(let j=f0;j<U.rows;j++){const u0=uf+j*U.rowDepth,top=upperRowTop(j);if(j<U.rows-1)step(T,u0+U.rowDepth/2,u0+U.rowDepth,top,top+S.upper.half);
   else{const r=(P.outer.top-top)/3;step(T,u0+U.rowDepth/3,u0+2*U.rowDepth/3,top,top+r);step(T,u0+2*U.rowDepth/3,u0+U.rowDepth,top+r,top+2*r);}}
  {const y=aisleH+.012,c=(u:number,off:number)=>{const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,cornerCutT(q,dE,dN,off),dE,dN);return {x:p.x,y,z:p.z};};
   for(const sg of [-1,1])quad('inner',CHEV,[c(lead0-1.25,sg*.75),c(lead0-1.25,sg*.55),c(lead0-.55,0),c(lead0-.55,sg*.2)],[0,1,0]);}}
 // the rooftop benches: seat top, front skirt, backrest front + back (the island bench's wood / green)
 {const R=S.rim,top=P.outer.top+P.baseY,hw=R.benchW/2,hd=R.depth/2;
  for(const b of s2RimBenches()){const W=(dn:number,dt:number,y:number)=>({x:b.x+b.nx*dn+b.tx*dt,y:top+y,z:b.z+b.nz*dn+b.tz*dt});/* dn > 0: towards the pitch */
   const inw:[number,number,number]=[b.nx,0,b.nz],outw:[number,number,number]=[-b.nx,0,-b.nz];
   quad('outer' as Group,WOOD,[W(hd,-hw,R.seatH),W(hd,hw,R.seatH),W(-hd+.08,hw,R.seatH),W(-hd+.08,-hw,R.seatH)],[0,1,0]);
   quad('outer' as Group,LEG,[W(hd,-hw,.2),W(hd,hw,.2),W(hd,hw,R.seatH),W(hd,-hw,R.seatH)],inw);
   quad('outer' as Group,WOOD,[W(-hd+.08,-hw,R.seatH),W(-hd+.08,hw,R.seatH),W(-hd+.08,hw,R.seatH+.48),W(-hd+.08,-hw,R.seatH+.48)],inw);
   quad('outer' as Group,LEG,[W(-hd,-hw,.25),W(-hd,hw,.25),W(-hd,hw,R.seatH+.48),W(-hd,-hw,R.seatH+.48)],outw);}}
 const out:Part[]=[];for(const v of acc.values())out.push({kind:'mesh',group:v.group,far:false,c:v.c,pos:v.pos,id:'stands'});return out;}
/** Triangles of the stands' own pieces (budget pin). */
export const s2StandsTris=()=>s2StandsParts().reduce((n,p)=>n+(p.kind==='mesh'?p.pos.length/9:0),0);

/* POLISH2 P2 (Dec 12 2026; audit F1 / F2, VERIFY #5: "the roof is an empty pale ring 20 m wide"; owner earlier: rooftop "greenery and
   gardens" + "space to sit and watch the game too"). The ROOF DECK kind of the design system: paving joints every 8 m on the pier rhythm
   (base role), a painted WALKING LANE (two ink lines 3 m apart mid-deck, all the way round; they run into each corner's roundel), PLANTERS
   along the outer parapet in the garden zone (layout s2RooftopZones: clear of the masts, the stair heads, the screen and the inner walk's
   >= 4 m), an MLS GO ROUNDEL on each corner deck (an ink disc + a brand-green ring here; the mark itself is the label atlas's band cell, flat:
   mount.ts buildLabels reads s2RoofRoundels) and an ink skirting at the foot of both parapets (parts.ts / corners.ts). Raw faces on the
   shared paint in 'outer' (the shell: never dropped with a tall mesh): +0 draws / programs / materials / textures; joints near only. */
// polish2-merge: palette.ts S2C_DRESS.hedge
const ROOF_HEDGE=S2C_DRESS.hedge;
// polish2-merge: palette.ts S2C_DRESS.inkRoundel
const ROOF_ROUNDEL=S2C_DRESS.inkRoundel;
export const S2_ROOF_DRESS={joint:{step:8,w:.15,y:.015},lane:{u:33,gap:3,w:.25,y:.03},
 planter:{len:2.4,dep:.9,box:.45,top:.8,ew:[-52,-30,-8,8,30,50],ns:[-12,12],cornerT:[.2,.8]},
 roundel:{u:33,r:4,ring:.35,y:.045,mark:5.6,markY:.09,segs:12}} as const;
/** The corner roundels' centres (world, on the rim) and the yaw that turns a flat mark's top toward the pitch centre (mount.ts labels). */
export function s2RoofRoundels(){const P=s2Params(),R=S2_ROOF_DRESS.roundel,C=P.centre;
 return s2Corners().map(q=>{const [dE,dN]=cornerDU(q,R.u),p=cornerXZ(q,.5,dE,dN),ux=C.x-p.x,uz=C.z-p.z,l=Math.hypot(ux,uz)||1;
  return {id:q.id,x:p.x,z:p.z,y:P.baseY+P.outer.top+R.markY,w:R.mark,yaw:Math.atan2(-ux/l,-uz/l)};});}
/** The planters (world centre, along-axis unit tangent, inward normal): sides by `a`, corners on the ring at `cornerT`. */
export function s2RoofPlanters(){const P=s2Params(),K=S2_ROOF_DRESS.planter,out:{id:string;x:number;z:number;tx:number;tz:number;nx:number;nz:number;corner:boolean}[]=[];
 for(const s of P.sides){const d=s.wall-.3-.15-K.dep/2,o=s2World(s,d,0),i1=s2World(s,d-1,0),t1=s2World(s,d,1);
  for(const a of s.axis==='x'?K.ew:K.ns){const p=s2World(s,d,a);out.push({id:s.id+':'+a,x:p.x,z:p.z,tx:t1.x-o.x,tz:t1.z-o.z,nx:i1.x-o.x,nz:i1.z-o.z,corner:false});}}
 for(const q of s2Corners()){const r=cornerRow(q,false,0,cornerWallU(q)-.3-.15-K.dep/2),len=r.cum[r.cum.length-1];
  for(const t of K.cornerT){const p=ringAt(r,t*len);out.push({id:q.id+':'+t,x:p.x,z:p.z,tx:p.tx,tz:p.tz,nx:p.nx,nz:p.nz,corner:true});}}
 return out;}
/** The planters' walk rails (height-banded, the rim's band; never a landing floor: every box < 0.9 m on one side, rooftopTravel's
 *  landing-prop size): a side planter one box, a corner planter (at an angle) three 0.6 m squares along its axis. NOT JOINED YET: the
 *  rooftop's rails live in layout.ts s2Decks (not this package's file); like the rim benches the planters are walk-through until that one
 *  line (`rails.push(...s2RoofPlanterRails())`) lands with the merge. */
export function s2RoofPlanterRails(){const P=s2Params(),K=S2_ROOF_DRESS.planter,B=P.baseY,top=P.outer.top,R=P.decks.rail,band={floor:B+top-R.below,top:B+top+K.top},out:{x:number;z:number;w:number;d:number;id:string;floor:number;top:number}[]=[];
 for(const p of s2RoofPlanters()){if(!p.corner){const alongX=Math.abs(p.tx)>.5,G=.35;/* polish2-merge: the rail runs on 0.35 m to the outer parapet's rail (a 0.3 m walk pocket was left between them: stadium2-walk) */out.push({x:p.x-p.nx*G/2,z:p.z-p.nz*G/2,w:alongX?K.len:.8+G,d:alongX?.8+G:K.len,id:'roof-planter',...band});continue;}
  for(const o of [-.85,0,.85])for(const g of [0,.55])out.push({x:p.x+p.tx*o-p.nx*g,z:p.z+p.tz*o-p.nz*g,w:.6,d:.6,id:'roof-planter',...band});/* polish2-merge: + a second row 0.55 m out (to the outer rim rail: no 0.2-0.6 m pocket) */}
 return out;}
export function s2RooftopParts():Part[]{const P=s2Params(),acc=new Map<string,{far:boolean;c:string;pos:number[]}>(),top=P.baseY+P.outer.top,Dz=S2_ROOF_DRESS,INK='#244d49',BASE='#a2977f',WALLC='#d9d0bc',BRAND='#5fbf4e'/* the roundel's frame: brand green (a cream ring vanished on the pale deck) */;
 type V={x:number;y:number;z:number};
 const quad=(c:string,q:V[],want:[number,number,number],far=false)=>{const e1=[q[1].x-q[0].x,q[1].y-q[0].y,q[1].z-q[0].z],e2=[q[2].x-q[0].x,q[2].y-q[0].y,q[2].z-q[0].z];
  const nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];if(Math.hypot(nn[0],nn[1],nn[2])<1e-9)return;const ord=nn[0]*want[0]+nn[1]*want[1]+nn[2]*want[2]>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
  const k=c+(far?'|f':'');let e=acc.get(k);if(!e){e={far,c,pos:[]};acc.set(k,e);}for(const i of ord)e.pos.push(q[i].x,q[i].y,q[i].z);};
 const tri=(c:string,a:V,b:V,d:V)=>{const e1=[b.x-a.x,b.z-a.z],e2=[d.x-a.x,d.z-a.z],up=e1[1]*e2[0]-e1[0]*e2[1]>=0;let e=acc.get(c);if(!e){e={far:false,c,pos:[]};acc.set(c,e);}for(const v of up?[a,b,d]:[a,d,b])e.pos.push(v.x,v.y,v.z);};
 const UP:[number,number,number]=[0,1,0],rnd=s2RoofRoundels(),RD=Dz.roundel,inDisc=(x:number,z:number,m:number)=>rnd.some(r=>Math.hypot(x-r.x,z-r.z)<RD.r+RD.ring+m);
 const ring=(q:CornerQ,u:number,t:number,y:number):V=>{const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,t,dE,dN);return {x:p.x,y,z:p.z};};
 const Cd=cornerDeltas(),nF=P.corner.facets.length-1;
 // 1. JOINTS (near only: a 15 cm line shimmers from the air): straight sides every 8 m on the pier rhythm (none through the middle mast),
 //    the corners on their facet joints
 {const J=Dz.joint,y=top+J.y;for(const s of P.sides){const D=sideDepths(s),d0=D.outerStart+.37,d1=s.wall-.02,W=(d:number,a:number)=>s2World(s,d,a,P.outer.top+J.y);/* local height: s2World adds baseY */
   for(let a=-s.span+J.step;a<s.span-1;a+=J.step){if(Math.abs(a)<2)continue;quad(BASE,[W(d0,a-J.w/2),W(d0,a+J.w/2),W(d1,a+J.w/2),W(d1,a-J.w/2)],UP,true);}}
  for(const q of s2Corners()){const u0=Cd.outerStart+.37,u1=cornerWallU(q)-.02;for(let k=1;k<nF;k++){const t=k/nF,[dE,dN]=cornerDU(q,(u0+u1)/2),a=cornerXZ(q,t-.002,dE,dN),b=cornerXZ(q,t+.002,dE,dN),l=Math.hypot(b.x-a.x,b.z-a.z)||1,ox=(b.x-a.x)/l*J.w/2,oz=(b.z-a.z)/l*J.w/2;
    const p0=ring(q,u0,t,y),p1=ring(q,u1,t,y);quad(BASE,[{x:p0.x-ox,y,z:p0.z-oz},{x:p0.x+ox,y,z:p0.z+oz},{x:p1.x+ox,y,z:p1.z+oz},{x:p1.x-ox,y,z:p1.z-oz}],UP,true);}}}
 // 2. THE WALKING LANE: two ink lines `gap` m apart at ring depth u (mid-deck), straight on the sides, on the faceted ring round the
 //    corners (exact: both edges are rings), stopping at the roundel's ring
 {const Ln=Dz.lane,y=top+Ln.y;for(const uc of [Ln.u-Ln.gap/2,Ln.u+Ln.gap/2]){
   for(const s of P.sides){const d=s.inner+uc,W=(dd:number,a:number)=>s2World(s,dd,a,P.outer.top+Ln.y);/* local height */quad(INK,[W(d-Ln.w/2,-s.span),W(d-Ln.w/2,s.span),W(d+Ln.w/2,s.span),W(d+Ln.w/2,-s.span)],UP);}
   for(const q of s2Corners()){const ts:number[]=[];for(let k=0;k<=nF;k++)ts.push(k/nF);
    /* the roundel's cut: on the middle facet, bisect for where the line's centre meets the disc's outer edge + 0.2 m */
    const R0=rnd.find(r=>r.id===q.id)!,dd=(t:number)=>{const p=ring(q,uc,t,y);return Math.hypot(p.x-R0.x,p.z-R0.z)-(RD.r+RD.ring+.2);};
    const cut=(lo:number,hi:number)=>{for(let i=0;i<40;i++){const m=(lo+hi)/2;if(Math.sign(dd(m))===Math.sign(dd(lo)))lo=m;else hi=m;}return (lo+hi)/2;};
    const c0=cut(.3,.5),c1=cut(.5,.7);const pts=[...ts.filter(t=>t<c0),c0,c1,...ts.filter(t=>t>c1)];
    for(let k=0;k+1<pts.length;k++){if(pts[k]===c0)continue;const a=pts[k],b=pts[k+1];quad(INK,[ring(q,uc-Ln.w/2,a,y),ring(q,uc-Ln.w/2,b,y),ring(q,uc+Ln.w/2,b,y),ring(q,uc+Ln.w/2,a,y)],UP);}}}}
 // 3. ROUNDELS: an ink disc (fan) and a brand-green ring, flat (the MLS GO mark lies on the disc: the label mesh)
 for(const r of rnd){const y=top+RD.y,n=RD.segs,at=(k:number,rr:number):V=>({x:r.x+Math.cos(k/n*2*Math.PI)*rr,y,z:r.z+Math.sin(k/n*2*Math.PI)*rr}),c:V={x:r.x,y,z:r.z};
  for(let k=0;k<n;k++){tri(ROOF_ROUNDEL,c,at(k,RD.r),at(k+1,RD.r));{const r0=at(k,RD.r),r1=at(k+1,RD.r),r2=at(k+1,RD.r+RD.ring),r3=at(k,RD.r+RD.ring);for(const v of [r0,r1,r2,r3])v.y+=.015;quad(BRAND,[r0,r1,r2,r3],UP);}/* 15 mm over the disc (the coplanar sweep: they share an edge) */}}
 // 4. PLANTERS: a box in the wall role (4 sides) under a hedge band and a hedge top (the land's hedge green): 18 triangles each
 {const K=Dz.planter;for(const p of s2RoofPlanters()){if(inDisc(p.x,p.z,1))continue;const W=(o:number,n:number,h:number):V=>({x:p.x+p.tx*o+p.nx*n,y:top+h,z:p.z+p.tz*o+p.nz*n}),hl=K.len/2,hd=K.dep/2;
  const sides:[number,number,number,number,[number,number,number]][]=[[-hl,hd,hl,hd,[p.nx,0,p.nz]],[hl,-hd,-hl,-hd,[-p.nx,0,-p.nz]],[hl,hd,hl,-hd,[p.tx,0,p.tz]],[-hl,-hd,-hl,hd,[-p.tx,0,-p.tz]]];
  for(const [o0,n0,o1,n1,w] of sides){quad(WALLC,[W(o0,n0,0),W(o1,n1,0),W(o1,n1,K.box),W(o0,n0,K.box)],w);quad(ROOF_HEDGE,[W(o0,n0,K.box),W(o1,n1,K.box),W(o1,n1,K.top),W(o0,n0,K.top)],w);}
  quad(ROOF_HEDGE,[W(-hl,-hd,K.top),W(hl,-hd,K.top),W(hl,hd,K.top),W(-hl,hd,K.top)],UP);}}
 const out:Part[]=[];for(const v of acc.values())out.push({kind:'mesh',group:'outer',far:v.far,c:v.c,pos:v.pos,id:'rooftop'});return out;}
