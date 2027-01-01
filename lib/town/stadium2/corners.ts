// Stadium 2, stadium-shape (Dec 11 2026; owner: "we need to fix the stadium, it's too rectangular and also the roof is blocking a lot
// of the views. i don't think we need the roofs"): THE FOUR CORNER STANDS. Pure (no three.js), like parts.ts: the corners are swept
// profiles (the same rows, mid concourse, upper deck and outer block as the straight stands, by their depth `u` from the front row)
// along the faceted rings of layout.ts (`cornerXZ` / `cornerDU`), emitted as raw triangle pieces ('mesh': only the faces that can be
// seen, ~1/3 of the boxes' triangles) on the island's shared vertex-colour paint (0 draws: they join the bowl's merged meshes; 0
// materials / textures / programs). Gates A-D are tunnels through each corner's middle facet (outer block, ground floor) and a
// vomitory through its lower deck (the rows up to `vomCeil` cut, the rows above bridging it). Colliders: layout.ts `cornerRaster`.
import {s2Params,s2Corners,cornerSides,cornerXZ,cornerDU,cornerWallU,cornerAxis,cornerCutT,cornerDeltas,cornerRaster,inCornerCorridor,lowerRowTop,upperRowTop,cornerTunnel,standU,wingTop,S2_TUNNEL,type CornerQ} from './layout';
import type {Part,Group,LabelPart,Collider} from './parts';
import {S2C,S2C_WALK} from './palette';
import {CONCOURSE_Q} from './concourseData';// POLISH2 P2: the quarter colours (wing-wall bands)
import {S2N,S2N_OWN,S2N_WARM,type S2Mark} from './night';
import {s2Drain} from './standsParts';import {FACE} from './faceGate';
/* night-N2 (NIGHT-SPEC N2; owner Dec 12: "the tunnel opposite + the corner tunnels were black rectangles"): pieces that carry their own
   night mark `night` = [weight, flag] (the bowl's paint() writes it into uv, ahead of N1's rule): the gate tunnels through the outer block
   and the ring -> pitch tunnels at the INDOOR level (a lit opening seen from the pitch / the forecourt), the glazing bands dim warm
   (S2N.window.dim: never a black hole; the lit panes are entrances.ts's), the sills under the upper bands a warm line. */
const N_FLOOR:S2Mark=[S2N.indoor.floor,S2N_OWN],N_WALL:S2Mark=[S2N.indoor.wall,S2N_OWN],N_CEIL:S2Mark=[S2N.indoor.ceiling,S2N_OWN],N_DIM:S2Mark=[S2N.window.dim,S2N_WARM];

/* merge-b (owner Dec 12: corner tunnel "walls blend in with the floor"): the trench + tunnel floor in the walk-in floor role, the tunnel + wing walls
   in the wall role (were RIB #cdc6b5 on CONCRETE_D #bdb39d: a lighter tan floor between near-tan walls = the "tan wedge" before each pitch tunnel) */
const TUN_FLOOR=S2C_WALK.floor,TUN_WALL=S2C.wall;
/** POLISH2 P2 (audit E1): the gate's name on the pitch-side lintel at 1.6 x (was 4.4 x 0.66: unreadable from the far rows) */
export const GATE_LABEL={w:4.4*1.6,h:.66*1.6} as const;
const TRIM='#efe9dc',SEAT=['#d8cfbd','#cec4af'],SOFFIT_LIT='#ede6d6',LAMP='#fffbe8',/* stadium-open */CONCRETE='#d9d1bf',CONCRETE_D='#bdb39d',PAVING='#cfc3a8',RIB='#cdc6b5',
 CROWD=['#d6453d','#2f6fb5','#f2c230','#2f9a5a','#f4f1e6','#7a4fa0','#e98a3a','#3a3a3a'];
const hash=(i:number)=>{let h=Math.imul(i^0x7f4a7c15,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;};

/** A t sample: a fixed t, or one that depends on the ring (a cut line crossing it). */
type TS=number|((dE:number,dN:number)=>number);
type V3=[number,number,number];

/** Builds the corner's pieces (one corner, one call). */
function cornerBuilder(q:CornerQ,parts:Part[]){const P=s2Params(),{xs,zs}=cornerSides(q),C=P.centre;
 const tOf=(ts:TS,u:number)=>{if(typeof ts==='number')return ts;const [dE,dN]=cornerDU(q,u);return ts(dE,dN);};
 const pt=(t:number,u:number,h:number):V3=>{const [dE,dN]=cornerDU(q,u),p=cornerXZ(q,t,dE,dN);return [p.x,P.baseY+h,p.z];};
 /** the plan direction OUT (increasing u) at (t, u) */
 const outDir=(t:number,u:number)=>{const a=pt(t,u,0),b=pt(t,u+.5,0),l=Math.hypot(b[0]-a[0],b[2]-a[2])||1;return [(b[0]-a[0])/l,(b[2]-a[2])/l];};
 const groupAt=(tall:boolean,t:number):Group=>!tall?'inner':(t<.5?xs.id:zs.id) as Group;
 const acc=new Map<string,{group:Group;far:boolean;c:string;pos:number[];night?:S2Mark}>();
 const push=(group:Group,far:boolean,c:string,tri:V3[],night?:S2Mark)=>{const k=group+'|'+far+'|'+c+'|'+(night?night.join(','):'');let e=acc.get(k);if(!e){e={group,far,c,pos:[],night};acc.set(k,e);}for(const v of tri)e.pos.push(v[0],v[1],v[2]);};
 /** a quad (p0 p1 p2 p3 in order round it) wound so its normal points along `want` */
 const quad=(group:Group,far:boolean,c:string,p:[V3,V3,V3,V3],want:V3,night?:S2Mark)=>{const e1=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],e2=[p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]];
  const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],area=Math.hypot(n[0],n[1],n[2]);if(area<1e-6)return;
  if(n[0]*want[0]+n[1]*want[1]+n[2]*want[2]>=0)push(group,far,c,[p[0],p[1],p[2],p[0],p[2],p[3]],night);else push(group,far,c,[p[0],p[2],p[1],p[0],p[3],p[2]],night);};
 /** sweep one profile segment (u0,h0) -> (u1,h1) over the t samples; `nu` / `nh`: the face's normal in the profile (out / up) */
 const seg=(ts:TS[],u0:number,h0:number,u1:number,h1:number,nu:number,nh:number,c:string,o:{tall?:boolean;far?:boolean;grp?:Group;night?:S2Mark}={})=>{
  for(let i=0;i+1<ts.length;i++){const ta0=tOf(ts[i],u0),ta1=tOf(ts[i],u1),tb0=tOf(ts[i+1],u0),tb1=tOf(ts[i+1],u1);if(tb0-ta0<1e-4&&tb1-ta1<1e-4)continue;
   const tm=(ta0+tb0)/2,d=outDir(tm,(u0+u1)/2),g=o.grp??groupAt(!!o.tall,tm);
   quad(g,!!o.far,c,[pt(ta0,u0,h0),pt(tb0,u0,h0),pt(tb1,u1,h1),pt(ta1,u1,h1)],[d[0]*nu,nh,d[1]*nu],o.night);}};
 /** a wall along a cut line (t = ts(ring)) from ring u0 to u1, heights h0..h1, facing `side` (+1: towards larger t) */
 const cutWall=(ts:TS,u0:number,u1:number,h0:number,h1:number,side:1|-1,c:string,tall=false,night?:S2Mark)=>{const t0=tOf(ts,u0),t1=tOf(ts,u1),A=cornerAxis(q);
  quad(groupAt(tall,(t0+t1)/2),false,c,[pt(t0,u0,h0),pt(t1,u1,h0),pt(t1,u1,h1),pt(t0,u0,h1)],[A.tx*side,0,A.tz*side],night);};
 const flush=()=>{for(const e of acc.values())parts.push((e.night?{kind:'mesh',group:e.group,far:e.far,c:e.c,pos:e.pos,id:'corner',night:e.night}:{kind:'mesh',group:e.group,far:e.far,c:e.c,pos:e.pos,id:'corner'}) as Part);acc.clear();};
 return {tOf,pt,outDir,seg,cutWall,quad,flush};}

/** The facet vertices between t0 and t1 (exclusive), sorted. */
const facetTs=(t0:number,t1:number)=>{const n=s2Params().corner.facets.length-1,out:number[]=[];for(let k=1;k<n;k++){const t=k/n;if(t>t0+1e-4&&t<t1-1e-4)out.push(t);}
 if(.5>t0+1e-4&&.5<t1-1e-4&&!out.includes(.5))out.push(.5);return out.sort((a,b)=>a-b);};

/** The corners' crowd card shares (the straight stands: .4 / .42). stadium-shape2: .37 / .39 in the corners pay for the rim walk (its
 *  parapets' walk faces + the two rim stairs) so the bowl stays inside its pre-reshape 22,728 triangles. */
const CARD_LO=.37,CARD_UP=.39;
/** Every visible piece of the four corners (stands, outer block + its dress, crowd cards, gate tunnels) and their labels. */
export function s2CornerParts():{parts:Part[];labels:LabelPart[]}{return s2Drain(s2CornerParts__steps());}
/** w2b: the same build as a generator (yields at each corner and between its rows / walls / tunnel): identical output. */
export function* s2CornerParts__steps():Generator<void,{parts:Part[];labels:LabelPart[]},unknown>{const P=s2Params(),parts:Part[]=[],labels:LabelPart[]=[],K=P.corner,Cd=cornerDeltas();
 const L=P.lower,U=P.upper,mid=P.concourse.top,slab=mid-P.concourse.thick,top=P.outer.top,aisleU=Cd.upperFront+P.decks.aisle.depth,aisleH=upperRowTop(0);
 const aisleRows=Math.round(P.decks.aisle.depth/U.rowDepth),accent=P.sides[0].accent;let seq=0;
 for(const q of s2Corners()){yield;const B=cornerBuilder(q,parts),{seg,cutWall}=B,wU=cornerWallU(q);
  const cut=(half:number,side:-1|1)=>(dE:number,dN:number)=>cornerCutT(q,dE,dN,side*half);
  const vL=cut(K.vomHalf,-1),vR=cut(K.vomHalf,1),gL=cut(K.tunnelHalf,-1),gR=cut(K.tunnelHalf,1);
  const all=[0,...facetTs(0,1),1],/* stadium-shape3 (sibling camera job, Dec 11: rows drawn across the corner vomitories): near the pitch a ring is short, so the cut line
     can fall before a facet vertex; the facets are clamped to the cut (a facet past it collapses to zero width) so no row face crosses the trench. */
  left=(c:TS):TS[]=>[0,...facetTs(0,.5-.02).map(f=>(dE:number,dN:number)=>Math.min(f,(c as (a:number,b:number)=>number)(dE,dN))),c],
  right=(c:TS):TS[]=>[c,...facetTs(.5+.02,1).map(f=>(dE:number,dN:number)=>Math.max(f,(c as (a:number,b:number)=>number)(dE,dN))),1];
  // LOWER DECK: risers + treads (the rows up to vomCeil are cut by the vomitory: an open trench; the rows above bridge it)
  for(let i=0;i<L.rows;i++){yield;const u0=i*L.rowDepth,u1=u0+L.rowDepth,h=lowerRowTop(i),hp=i?lowerRowTop(i-1):0,c=SEAT[i%2],cutRow=h<=K.vomCeil+1e-6;
   const runs:TS[][]=cutRow?[left(vL),right(vR)]:[all];
   for(const ts of runs){seg(ts,u0,hp,u0,h,-1,0,c);seg(ts,u0,h,u1,h,0,1,c);}
   /* stadium-corners: the trench's per-row side walls (a stepped, ragged edge: owner report 1) are gone: the WING WALLS (s2CornerTunnelParts) close the cut rows */}
  // the bridge over the vomitory: its ceiling and the passage walls under it; the lower deck's back (the ground ring's inner wall)
  /* stadium-corners: the bridge's ceiling, its walls and the floor are the tunnel BOX (s2CornerTunnelParts); the ring-side lintel stays here */
  yield;const lb=Cd.lowerBack;
  for(const ts of [left(vL),right(vR)])seg(ts,lb,slab,lb,0,1,0,CONCRETE_D);
  // MID CONCOURSE: the slab (front edge, floor, ceiling of the ground ring) and its parapet on the pitch side
  yield;seg(all,lb,slab,lb,mid,-1,0,CONCRETE);seg(all,lb,mid,Cd.outerStart,mid,0,1,CONCRETE);seg(all,Cd.outerStart,slab,lb,slab,0,-1,CONCRETE);
  const pr=P.decks.rail;seg(all,lb-.1,mid,lb-.1,mid+pr.h-.1,-1,0,CONCRETE_D);seg(all,lb-.14,mid+pr.h-.1,lb-.14,mid+pr.h,-1,0,accent);
  seg(all,lb-.14,mid+pr.h,lb+pr.t+.04,mid+pr.h,0,1,accent);seg(all,lb+pr.t,mid+pr.h-.1,lb+pr.t,mid,1,0,CONCRETE_D);
  // UPPER DECK (tall): the front parapet, the cross aisle, the rows, the soffit, the rear wall over the back row
  const uf=Cd.upperFront,tall={tall:true},pp=aisleH+P.decks.aisle.parapet;
  // (the aisle's floor and parapet are 'inner', as on the straight sides: the floor a player stands on never drops out with the tall mesh)
  yield;seg(all,uf-.3,U.soffit-.6,uf-.3,pp,-1,0,accent);seg(all,uf-.3,pp,uf,pp,0,1,accent);seg(all,uf,pp,uf,aisleH,1,0,accent);
  seg(all,uf,U.soffit-.6,uf-.3,U.soffit-.6,0,-1,accent);seg(all,uf,U.soffit,uf,U.soffit-.6,1,0,accent);
  seg(all,uf,aisleH,aisleU,aisleH,0,1,PAVING);
  for(let i=aisleRows;i<U.rows;i++){yield;const u0=uf+i*U.rowDepth,u1=u0+U.rowDepth,h=upperRowTop(i),hp=i===aisleRows?aisleH:upperRowTop(i-1),c=SEAT[i%2];
   seg(all,u0,hp,u0,h,-1,0,c,tall);seg(all,u0,h,u1,h,0,1,c,tall);}
  yield;const ub=Cd.upperBack;seg(all,ub,U.soffit,uf,U.soffit,0,-1,SOFFIT_LIT,tall);/* stadium-open: lit (was CONCRETE) + a light strip round the corner along the concourse's middle */{const um=(lb+Cd.outerStart)/2;seg(all,um+.22,U.soffit-.03,um-.22,U.soffit-.03,0,-1,LAMP,tall);}/* stadium-shape4: a light soffit over the corner passage's mouth (was the dark concrete) */
  seg(all,ub,upperRowTop(U.rows-1),ub,top,-1,0,CONCRETE_D);
  /* stadium-fix14 (owner H, Dec 12 04:55: "stadium is see through" from outside by Gate B): the corner's OUTSIDE (outer wall, its dress
     bands, the rooftop slab, the rim parapets) was in 'inner', which draws only inside / from the air / within 13 m of a gate, so from the
     grass by a corner only the piers ('outer') stood: the corner was open. The shell is 'outer' now (drawn whenever the region is). */
  const SH={grp:'outer' as Group};
  // OUTER BLOCK: the ground ring's back wall (cut by the gate tunnel), the mid concourse's back wall, the top, the outer wall
  yield;const os=Cd.outerStart;for(const ts of [left(gL),right(gR)])seg(ts,os,0,os,slab,-1,0,CONCRETE_D);
  seg(all,os,mid+1,os,U.soffit,-1,0,SOFFIT_LIT);seg(all,os,mid,os,mid+1,-1,0,'#244d49');/* stadium-open: the lit back wall + the ink dado (was CONCRETE_D to the soffit) */
  seg(all,os,top,wU,top,0,1,CONCRETE_D,SH);/* stadium-fix9 (owner D): the rooftop slab, the outer wall and the rim's parapets are the shell ('outer'): never dropped */
  yield;for(const ts of [left(gL),right(gR)])seg(ts,wU,0,wU,mid,1,0,CONCRETE_D,SH);
  seg([gL,gR],wU,slab,wU,mid,1,0,CONCRETE_D,SH);seg(all,wU,mid,wU,top,1,0,CONCRETE_D,SH);
  // the gate tunnel: its walls and ceiling (the outer block's ground floor), paved floor through to the vomitory's mouth
  yield;cutWall(gL,os,wU,0,slab,1,CONCRETE_D,false,N_WALL);cutWall(gR,os,wU,0,slab,-1,CONCRETE_D,false,N_WALL);seg([gL,gR],wU,slab,os,slab,0,-1,CONCRETE,{night:N_CEIL});
  seg([gL,gR],os,.06,wU,.06,0,1,TUN_FLOOR,{night:N_FLOOR});/* merge-b: one floor role through the gate (entrances' hall floor overlays it) */
  /* stadium-fix11's split passage floor is replaced by the tunnel box's floor strips (stadium-corners: every strip edge straight, exact) */
  // the ground ring's floor (paved: it was the island's grass in the open corners)
  yield;seg(all,lb,.06,os,.06,0,1,TUN_FLOOR);/* merge-b: the floor role too (entrances.ts lays the same role over it at .065; the tunnel floor meets it coplanar: one colour) */
  // DRESS (the facade language of the straight stands, one trim colour round the bowl): plinth, glazing bands, the accent band,
  // coping and the rear wall's cap; piers on the facet joints and mid-facets
  const D=P.sides[0];void D;
  yield;for(const ts of [left(gL),right(gR)]){seg(ts,wU+.22,0,wU+.22,.85,1,0,'#8d8474',SH);seg(ts,wU,.85,wU+.22,.85,0,1,'#8d8474',SH);if(!FACE.m)seg(ts,wU+.05,2.3,wU+.05,5.9,1,0,'#3e5f73',{...SH,night:N_DIM});}
  yield;seg(all,wU+.08,mid+.2,wU+.08,mid+1.1,1,0,accent,SH);if(!FACE.m){seg(all,wU+.05,11.6,wU+.05,13.8,1,0,'#365b56',{...SH,night:N_DIM});seg(all,wU+.05,18.4,wU+.05,21.4,1,0,'#3e5f73',{...SH,night:N_DIM});}
  /* stadium-shape2: the rim walk's parapets: the facade coping and the rear wall's cap rise to P.outer.parapet over the rim, each with
     its face to the walk */
  {const pt=top+P.outer.parapet,po=pt+.1;seg(all,wU+.5,top-.1,wU+.5,po,1,0,'#efe9dc',SH);seg(all,wU,po,wU+.5,po,0,1,'#efe9dc',SH);seg(all,wU+.5,top-.1,wU,top-.1,0,-1,'#efe9dc',SH);
   yield;seg(all,wU,top,wU,po,-1,0,'#efe9dc',SH);
   /* stadium-stands: the inner parapet opens at the corner aisle's stair head (its two ends closed) */
   const aL=cut(P.stands.corner.width/2,-1),aR=cut(P.stands.corner.width/2,1);
   yield;for(const ts of [left(aL),right(aR)]){seg(ts,ub-.15,top,ub-.15,pt,-1,0,'#efe9dc');seg(ts,ub-.15,pt,ub+.35,pt,0,1,'#efe9dc');seg(ts,ub+.35,pt,ub+.35,top,1,0,'#efe9dc');}
   cutWall(aL,ub-.15,ub+.35,top,pt,-1,'#efe9dc');cutWall(aR,ub-.15,ub+.35,top,pt,1,'#efe9dc');
   /* POLISH2 P2 (the roof deck kind): an ink skirting 0.2 m at the foot of both parapets' rooftop faces (7 cm proud: the faceted sweep's normal gap is under the u offset) */
   for(const ts of [left(aL),right(aR)])seg(ts,ub+.42,top,ub+.42,top+.2,1,0,'#244d49',SH);seg(all,wU-.04,top+.2,wU-.04,top,-1,0,'#244d49',SH);}
  B.flush();yield;
  s2CornerTunnelParts(q,parts,labels);yield;
  // piers (oriented boxes, 12 triangles each): full height on the facet joints and mid-facets, clear of the gate
  for(let k=1;k<10;k++){const t=k/10;if(Math.abs(t-.5)<.15)continue;/* the gate's portal frames the middle facet */const [dE,dN]=cornerDU(q,wU),p=cornerXZ(q,t,dE,dN),d=B.outDir(t,wU-.5),yaw=Math.atan2(-d[0],-d[1])+Math.PI;
   parts.push({kind:'obox',group:'outer',far:false,x:p.x+d[0]*.175,z:p.z+d[1]*.175,yaw,w:1,d:.35,y0:P.baseY,y1:P.baseY+mid,c:'#e8dfcd',id:'dress'});
   parts.push({kind:'obox',group:'outer',far:false,x:p.x+d[0]*.175,z:p.z+d[1]*.175,yaw,w:1,d:.35,y0:P.baseY+mid,y1:P.baseY+top-.05,c:'#e8dfcd',id:'dress'});}
  /* stadium-corners (fix14's KNOWN seam leaks: rays from outside slipped through the joint between a straight side's outer wall and the
     corner's first / last facet): a pier on each of the corner's two side-end seams, full height, like the facet-joint piers */
  for(const t of [0,1]){const [dE,dN]=cornerDU(q,wU),p=cornerXZ(q,t,dE,dN),d=B.outDir(t,wU-.5),yaw=Math.atan2(-d[0],-d[1])+Math.PI;
   parts.push({kind:'obox',group:'outer',far:false,x:p.x+d[0]*.2,z:p.z+d[1]*.2,yaw,w:1.04,d:.35,y0:P.baseY,y1:P.baseY+top-.07,c:'#e8dfcd',id:'dress'});}/* 2.5 cm off the wall, 2 cm under the coping, 1.04 wide: never in a plane with the walls' own dress */
  // CROWD CARDS on the corner rows (near only: drawRange), ~40 % lower / 42 % upper like the straight stands; none over the vomitory trench
  const cards=(u:number,h:number,share:number,tallRow:boolean,skip:(t:number)=>boolean)=>{const [dE,dN]=cornerDU(q,u);let len=0,prev=cornerXZ(q,0,dE,dN);const pts:{t:number;l:number}[]=[];
   for(let k=1;k<=60;k++){const t=k/60,p=cornerXZ(q,t,dE,dN);len+=Math.hypot(p.x-prev.x,p.z-prev.z);prev=p;pts.push({t,l:len});}
   for(let l=.6;l<len-.3;l+=1.2){if(hash(++seq+q.sx*7919+q.sz*104729)>share)continue;const t=(pts.find(e=>e.l>=l)??pts[pts.length-1]).t;if(skip(t))continue;
    const p=cornerXZ(q,t,dE,dN),d=B.outDir(t,u),g:Group=tallRow?(t<.5?cornerSides(q).xs.id:cornerSides(q).zs.id) as Group:'inner';
    parts.push({kind:'card',group:g,far:true,x:p.x,y:P.baseY+h+.36,z:p.z,w:.5,h:.72,yaw:Math.atan2(-d[0],-d[1]),c:CROWD[Math.floor(hash(seq*7+3)*CROWD.length)]});}};
  void cards;void CARD_LO;void CARD_UP;/* stadium-stands: the corner cards moved onto the seat grid (standsParts.ts s2StandCards) */
  // stadium-fix13 (owner pictures 06a/b/d: two "GATE B" signs overlapped over each corner tunnel): the tunnel's inner mouth carries ONE
  // sign, the mid concourse's hanging "GATE X >" board in the opening plane (concourse.ts); this label at the same spot is gone (the
  // facade's portal name is the dress's, outside; the portal into the corner passage keeps its own below)
  {const A=cornerAxis(q),g=s2Params().gates.find(x=>x.corner&&x.corner[0]===q.sx&&x.corner[1]===q.sz);
   /* stadium-shape4: the PORTAL from the ground ring into the corner passage (the lower deck's back line, 8 m x 7 m to the slab): the
      gate's name hangs under the slab facing the ring, an arrow either side pointing on to the pitch (clear height under them 6.0 m) */
   const [qE,qN]=cornerDU(q,lb+.3),c=cornerXZ(q,A.tMid,qE,qN),y0=P.baseY+slab-1;
   if(g){labels.push({kind:'label',text:g.name,x:c.x,y:y0+.4,z:c.z,w:4.4,h:.66,yaw:Math.atan2(A.nx,A.nz)});
    /* round4-merge (Q4 line, T6): the name hung in the air under the slab: an ink backing board behind it, hung from the slab's underside
       (4.7 m x the label's foot -.1 .. the slab), 15 mm behind the label: +2 tris */
    {const bw=2.35,yb=y0+.4-.43,yt=y0+1,bp=(t:number,y:number)=>[c.x+A.tx*t-A.nx*.015,y,c.z+A.tz*t-A.nz*.015],q=[bp(-bw,yb),bp(bw,yb),bp(bw,yt),bp(-bw,yt)],e1=[q[1][0]-q[0][0],0,q[1][2]-q[0][2]],e2=[q[2][0]-q[0][0],q[2][1]-q[0][1],q[2][2]-q[0][2]],nx=e1[1]*e2[2]-e1[2]*e2[1],nz=e1[0]*e2[1]-e1[1]*e2[0],fl=nx*A.nx+nz*A.nz<0;
     parts.push({kind:'mesh',group:'inner',far:false,pos:(fl?[0,2,1,0,3,2]:[0,1,2,0,2,3]).flatMap(i=>q[i]),c:'#244d49',id:'portal-board'});}
    const tri:number[]=[],pt=(t:number,y:number)=>[c.x+A.tx*t+A.nx*.02,y,c.z+A.tz*t+A.nz*.02],fw=(a:number[],b:number[],d:number[])=>{const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];tri.push(...(n[0]*A.nx+n[2]*A.nz>=0?[...a,...b,...d]:[...a,...d,...b]));};
    for(const t0 of [-2.95,2.95]){const a=pt(t0-.1,y0+.05),b=pt(t0+.1,y0+.05),c2=pt(t0+.1,y0+.45),d=pt(t0-.1,y0+.45);fw(a,b,c2);fw(a,c2,d);fw(pt(t0-.32,y0+.45),pt(t0+.32,y0+.45),pt(t0,y0+.85));}
    parts.push({kind:'mesh',group:'inner',far:false,pos:tri,c:'#f4f1e6',id:'portal-arrow'});}}
 }
 return {parts,labels};}

/** The corners' colliders (axis-aligned, conservative: never on walkable ground): the lower deck round the vomitory, the outer block
 *  round the gate tunnel. */
export function s2CornerColliders():Collider[]{const P=s2Params(),K=P.corner,Cd=cornerDeltas(),out:Collider[]=[];
 for(const q of s2Corners()){const wU=cornerWallU(q);
  for(const r of cornerRaster(q,(u,_t,x,z)=>u>P.stands.colliderFrom&&u<Cd.lowerBack&&!inCornerCorridor(q,x,z,K.vomHalf),'in'))out.push({...r,id:'lower-corner-'+q.id});
  const A=cornerAxis(q),G=P.gates.find(g=>g.corner&&g.corner[0]===q.sx&&g.corner[1]===q.sz),open=G?Math.min(G.width/2,P.gate.turnstile.off-P.gate.turnstile.w/2):5;/* stadium-shape4: the turnstiles stand against the posts: the mouth's wall raster takes them in (no separate boxes: no pocket between the two) */
  /* the gate's posts stand in the mouth (the last P.gate.post + .3 m): there the corridor is the gate's clear opening, so posts + wall are one solid */
  for(const r of cornerRaster(q,(u,_t,x,z)=>u>Cd.outerStart&&u<wU+.6&&!inCornerCorridor(q,x,z,(x-A.x)*A.nx+(z-A.z)*A.nz>-(P.gate.post+.3)?open:K.tunnelHalf),'in'))out.push({...r,id:'outer-corner-'+q.id});}
 return out;}

/** stadium-corners (owner Dec 12, reports 1 + 2): ONE CORNER'S TUNNEL + TRENCH as named pieces (layout.ts cornerTunnel is the geometry):
 *  `tunnel-<q>-floor` / `-wall-l` / `-wall-r` / `-ceil` / `-lintel-pitch` / `-lintel-ring` (the box: tests/stadium2-solid.cjs pins this
 *  list and that nothing else reaches into it), `trench-<q>-floor`, `wing-<q>-l` / `-r` (the vertical wing walls ending the cut rows, a
 *  cream coping on top: the parapet along the trench) and the gate's name on the lintel facing the pitch. Every wall in the wall role. */
export function s2CornerTunnelParts(q:CornerQ,parts:Part[],labels:LabelPart[]){const P=s2Params(),K=P.corner,T=cornerTunnel(q),{A,W,half}=T,B=P.baseY,wg=S2_TUNNEL.wing,
 Cd=cornerDeltas(),slab=P.concourse.top-P.concourse.thick;
 const V=(o:number,s:number,h:number):V3=>{const p=W(o,s);return [p.x,B+h,p.z];};
 const face=(out:number[],p:V3[],want:V3)=>{const e1=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],e2=[p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]];
  const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];if(Math.hypot(n[0],n[1],n[2])<1e-7)return;const f=n[0]*want[0]+n[1]*want[1]+n[2]*want[2]>=0;
  const o=p.length===3?(f?[0,1,2]:[0,2,1]):(f?[0,1,2,0,2,3]:[0,2,1,0,3,2]);for(const i of o)out.push(...p[i]);};
 const piece=(id:string,c:string,pos:number[],night?:S2Mark)=>{if(pos.length)parts.push((night?{kind:'mesh',group:'inner',far:false,c,pos,id,night}:{kind:'mesh',group:'inner',far:false,c,pos,id}) as Part);};
 const UP:V3=[0,1,0],DOWN:V3=[0,-1,0],TO_PITCH:V3=[-A.nx,0,-A.nz],TO_RING:V3=[A.nx,0,A.nz],TAN:V3=[A.tx,0,A.tz],NTAN:V3=[-A.tx,0,-A.tz];
 const sM=T.sM,dl=T.lintelD,top=T.lintelTop,ceil=K.vomCeil,fy=.06;
 // the TRENCH floor: the stands' front line (exact, through the corner ring's facet vertices) to the mouth's chord
 {const f:number[]=[];for(let k=0;k+1<T.front.length;k++){const a=T.front[k],b=T.front[k+1];face(f,[V(a.o,a.s,fy),V(b.o,b.s,fy),V(b.o,sM(b.o),fy),V(a.o,sM(a.o),fy)],UP);}piece('trench-'+q.id+'-floor',TUN_FLOOR,f);}
 /* round4-q0 (owner picture: grey trench floor -> a tan apron with a CURVED edge -> grass): the SILL. The trench floor's tone carried on
    across the tunnel's width (its walls' lines) from under the trench floor's curved front to the turf's own straight edges, so the walk
    out reads grey -> grass. Height B - .045 (the feet on the pitch ring, STADIUM_PITCH_Y): 4 cm over the shared pitch ring's top (B - .085,
    stadiumWorld.ts PITCH_RING, untouched) and never over the turf (B - .06: clipped to its outside); its back edge runs 0.3 m under the
    trench floor (10.5 cm above it): no coplanar pair. Switch-on only (this file is the new bowl's); +0 materials (the floor paint). */
 {const C=P.centre,TX=(P.pitch.w+8)/2,TZ=(P.pitch.l+8)/2,sx=Math.sign(q.sx),sz=Math.sign(q.sz),nx=A.nx,nz=A.nz,tx=A.tx,tz=A.tz,y=B-.045;
  let back=-Infinity,ox=0,oz=0;for(const p of T.front){const w=W(p.o,p.s),d=(w.x-C.x)*nx+(w.z-C.z)*nz;if(d>back){back=d;}}
  {const m=W(0,T.front[Math.floor(T.front.length/2)].s);const d=(m.x-C.x)*nx+(m.z-C.z)*nz;ox=m.x+nx*(back-d+.3);oz=m.z+nz*(back-d+.3);}
  const L=14;let quad:[number,number][]=[[ox+tx*half,oz+tz*half],[ox-tx*half,oz-tz*half],[ox-tx*half-nx*L,oz-tz*half-nz*L],[ox+tx*half-nx*L,oz+tz*half-nz*L]];
  const clip=(pg:[number,number][],f:(x:number,z:number)=>number)=>{const o:[number,number][]=[];for(let i=0;i<pg.length;i++){const a=pg[i],b=pg[(i+1)%pg.length],fa=f(a[0],a[1]),fb=f(b[0],b[1]);if(fa>=0)o.push(a);if(fa>=0!==fb>=0){const t=fa/(fa-fb);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return o;};
  const ex=(x:number)=>sx*(x-C.x)-TX,ez=(_x:number,z:number)=>sz*(z-C.z)-TZ;
  const f:number[]=[];for(const pg of [clip(quad,ex),clip(clip(quad,x=>-ex(x)),ez)])for(let i=1;i+1<pg.length;i++)face(f,[[pg[0][0],y,pg[0][1]],[pg[i][0],y,pg[i][1]],[pg[i+1][0],y,pg[i+1][1]]],UP);
  piece('trench-'+q.id+'-sill',TUN_FLOOR,f);}
 // the TUNNEL box: floor + ceiling strips (the chord -> the ground ring's faceted line), the two walls, the two lintels
 {const f:number[]=[],c:number[]=[],bL=T.back[0],bR=T.back[T.back.length-1],sBc=(o:number)=>bL.s+(bR.s-bL.s)*(o+half)/(2*half);
  /* the ring end is the CHORD between the two walls' ends on the ground ring's line (the ring-side lintel is flat: the passage's fixed
     portal camera (interiorView) stands just behind it); the floor runs on to the faceted ring line, the slab's underside closes over the
     pocket between the chord and the facets */
  for(let k=0;k+1<T.back.length;k++){const a=T.back[k],b=T.back[k+1];face(f,[V(a.o,sM(a.o),fy),V(b.o,sM(b.o),fy),V(b.o,b.s,fy),V(a.o,a.s,fy)],UP);}
  face(c,[V(-half,sM(-half),ceil),V(half,sM(half),ceil),V(half,bR.s,ceil),V(-half,bL.s,ceil)],DOWN);
  piece('tunnel-'+q.id+'-floor',TUN_FLOOR,f,N_FLOOR);piece('tunnel-'+q.id+'-ceil',CONCRETE_D,c,N_CEIL);
  {const w:number[]=[];face(w,[V(-half,sM(-half),0),V(-half,bL.s,0),V(-half,bL.s,ceil),V(-half,sM(-half),ceil)],TAN);piece('tunnel-'+q.id+'-wall-l',TUN_WALL,w,N_WALL);}
  {const w:number[]=[];face(w,[V(half,sM(half),0),V(half,bR.s,0),V(half,bR.s,ceil),V(half,sM(half),ceil)],NTAN);piece('tunnel-'+q.id+'-wall-r',TUN_WALL,w,N_WALL);}
  // the ring-side lintel (vomCeil -> the slab's underside, facing the ground ring) + the slab's underside over the chord's pocket
  {const w:number[]=[];face(w,[V(-half,bL.s,ceil),V(half,bR.s,ceil),V(half,bR.s,slab),V(-half,bL.s,slab)],TO_RING);
   const pk:number[]=[];for(let k=0;k+1<T.back.length;k++){const a=T.back[k],b=T.back[k+1];face(pk,[V(a.o,sBc(a.o),slab),V(b.o,sBc(b.o),slab),V(b.o,b.s,slab),V(a.o,a.s,slab)],DOWN);}
   piece('tunnel-'+q.id+'-lintel-ring',CONCRETE_D,w,N_WALL);if(pk.length)parts.push({kind:'mesh',group:'inner',far:false,c:CONCRETE,pos:pk,id:'tunnel-'+q.id+'-lintel-ring'});}/* the pocket: the slab's own paint */
  // the pitch-side lintel: a solid block over the mouth (the chord, extended over both wing walls), lintelD deep (it takes in the first
  // bridged row's curved riser), its top level with the wing walls' coping; a cream coping on top = the rail over the opening
  {const w:number[]=[],cp:number[]=[],o0=-half-wg-.015,o1=half+wg+.015/* round4-merge (Q2's finding): 15 mm past the row ends (they met coplanar at the 4 mouths) */,r9=lowerRowTop(Math.round(T.mouthU/P.lower.rowDepth));
   face(w,[V(o0,sM(o0),ceil),V(o1,sM(o1),ceil),V(o1,sM(o1),top),V(o0,sM(o0),top)],TO_PITCH);
   face(w,[V(o0,sM(o0)-dl,r9-.02),V(o1,sM(o1)-dl,r9-.02),V(o1,sM(o1)-dl,top),V(o0,sM(o0)-dl,top)],TO_RING);
   for(const [o,n] of [[o0,NTAN],[o1,TAN]] as const)face(w,[V(o,sM(o),ceil),V(o,sM(o)-dl,ceil),V(o,sM(o)-dl,top),V(o,sM(o),top)],n);
   face(cp,[V(o0,sM(o0),top),V(o1,sM(o1),top),V(o1,sM(o1)-dl,top),V(o0,sM(o0)-dl,top)],UP);
   piece('tunnel-'+q.id+'-lintel-pitch',CONCRETE_D,w);piece('tunnel-'+q.id+'-lintel-cap',TRIM,cp);}}
 // the WING WALLS: vertical, on the cut lines from the stands' front to the mouth; their top a clean slope `rail` m over the rake
 for(const e of [-1,1] as const){const o=e*half,ow=e*(half+wg),S=T.wingS(o),ht=(s:number)=>{const p=W(o,s);return Math.min(top,wingTop(Math.max(0,standU(q,p.x,p.z))));};
  const w:number[]=[],wo:number[]=[],cp:number[]=[],IN:V3=e<0?TAN:NTAN,OUT:V3=e<0?NTAN:TAN;
  for(let k=0;k+1<S.length;k++){const a=S[k],b=S[k+1],ha=ht(a),hb=k+2===S.length?top:ht(b);
   face(w,[V(o,a,0),V(o,b,0),V(o,b,hb),V(o,a,ha)],IN);face(wo,[V(ow,a,0),V(ow,b,0),V(ow,b,hb),V(ow,a,ha)],OUT);face(cp,[V(o,a,ha),V(o,b,hb),V(ow,b,hb),V(ow,a,ha)],UP);}
  const h0=ht(S[0]);face(wo,[V(o,S[0],0),V(ow,S[0],0),V(ow,S[0],h0),V(o,S[0],h0)],TO_PITCH);
  /* POLISH2 P2 (audit E1, VERIFY #3: "big blank grey slopes" from the rows): a 0.5 m band in the quarter's colour under the coping on
     both faces (3 cm proud; the ink dado at the trench foot is entrances.ts's skirting), the quarter = the stand the wall's rows belong to */
  {const pm=W(o,S[Math.floor(S.length/2)]),C=P.centre,ew=P.sides.find(x=>x.id==='east')!,ns=P.sides.find(x=>x.id==='north')!,dx=Math.abs(pm.x-C.x)-ew.inner,dz=Math.abs(pm.z-C.z)-ns.inner;
   /* round3-R2 (owner's night picture 2a: the two wing walls of one tunnel did not match: two quarters' bands meeting at the corner): ONE band
      colour a tunnel = its GATE's colour (the gate letter's quarter, as the ring's gate panels: concourse.ts 13), both walls the wall role,
      and both walls the same night level (the indoor wall level: before, one wall took the stand rule and the other the indoor one) */
   const gq=P.gates.find(x=>x.corner&&x.corner[0]===q.sx&&x.corner[1]===q.sz),gl=gq?gq.id.slice(-1):'',
    qc=gl&&(({a:'north',b:'east',c:'south',d:'west'} as Record<string,keyof typeof CONCOURSE_Q>)[gl])?CONCOURSE_Q[({a:'north',b:'east',c:'south',d:'west'} as Record<string,keyof typeof CONCOURSE_Q>)[gl]].paint:CONCOURSE_Q[dx>dz?(pm.x>C.x?'east':'west'):(pm.z>C.z?'south':'north')].paint,oi=o-e*.03,oo=ow+e*.03,bi:number[]=[],bo:number[]=[];
   for(let k=0;k+1<S.length;k++){const a=S[k],b=S[k+1],ha=ht(a),hb=k+2===S.length?top:ht(b);face(bi,[V(oi,a,ha-.5),V(oi,b,hb-.5),V(oi,b,hb),V(oi,a,ha)],IN);face(bo,[V(oo,a,ha-.5),V(oo,b,hb-.5),V(oo,b,hb),V(oo,a,ha)],OUT);}
   piece('wing-'+q.id+(e<0?'-l':'-r')+'-band',qc,[...bi,...bo],N_WALL);
   /* round3-merge (owner picture 2 (a): "huge blank slabs"): on the trench face a cream dado line (1.0-1.1 m, the ring's rule) and the gate's
      name large where the wall is tallest (the label atlas' existing word: +2 triangles a wall, no new cell) */
   /* ROUND4-Q1 item 3: the cream dado line here is entrances.ts's tunnel skirting (1.0-1.1 m, the full wall: sF..sB); this file's own copy
      lay in its exact plane (both walls, all four trenches): deleted */
   if(gq){let sb=S[0],hb=0;for(let k=0;k+1<S.length;k++){const sm=(S[k]+S[k+1])/2,hm=Math.min(ht(S[k]),ht(S[k+1]));if(hm>hb){hb=hm;sb=sm;}}
    {const lw=Math.min(3.6,Math.abs(S[S.length-1]-S[0])-1),lh=lw*GATE_LABEL.h/GATE_LABEL.w,p0=W(o-e*.09,sb)/* 9 cm proud: clear of the band's plane (3 cm) */,sg=Math.sign(S[S.length-1]-S[0]);let hm=1e9;for(const f of [-.5,-.25,0,.25,.5])hm=Math.min(hm,ht(sb+sg*f*lw));/* the band's bottom over the label's whole width */
     const yc=Math.min(hm-.5-.08-lh/2,3.2);if(lw>1.5&&yc-lh/2>1.25)labels.push({kind:'label',text:gq.name,x:p0.x,y:B+yc,z:p0.z,w:lw,h:lh,yaw:Math.atan2(IN[0],IN[2])});}}}
  piece('wing-'+q.id+(e<0?'-l':'-r'),TUN_WALL,w,N_WALL);if(wo.length)parts.push({kind:'mesh',group:'inner',far:false,c:CONCRETE_D,pos:wo,id:'wing-'+q.id+(e<0?'-l':'-r')});/* merge-b: the trench face in the wall role; the face to the rows + the end keep CONCRETE_D (coplanar with the lintel's end) */piece('wing-'+q.id+(e<0?'-l':'-r')+'-cap',TRIM,cp);}
 // the gate's name on the lintel, facing the pitch (on the chord's own normal: the lintel is ~10 deg off square)
 {const g=P.gates.find(x=>x.corner&&x.corner[0]===q.sx&&x.corner[1]===q.sz);if(g){const a=W(-half,sM(-half)),b=W(half,sM(half)),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);let nx=dz/l,nz=-dx/l;
  if(nx*TO_PITCH[0]+nz*TO_PITCH[2]<0){nx=-nx;nz=-nz;}const m=W(0,sM(0));labels.push({kind:'label',text:g.name,x:m.x+nx*.04,y:B+(ceil+top)/2,z:m.z+nz*.04,w:GATE_LABEL.w,h:GATE_LABEL.h,yaw:Math.atan2(nx,nz)});}}
 void Cd;}
