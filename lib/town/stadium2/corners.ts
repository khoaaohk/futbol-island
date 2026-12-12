// Stadium 2, stadium-shape (Dec 11 2026; owner: "we need to fix the stadium, it's too rectangular and also the roof is blocking a lot
// of the views. i don't think we need the roofs"): THE FOUR CORNER STANDS. Pure (no three.js), like parts.ts: the corners are swept
// profiles (the same rows, mid concourse, upper deck and outer block as the straight stands, by their depth `u` from the front row)
// along the faceted rings of layout.ts (`cornerXZ` / `cornerDU`), emitted as raw triangle pieces ('mesh': only the faces that can be
// seen, ~1/3 of the boxes' triangles) on the island's shared vertex-colour paint (0 draws: they join the bowl's merged meshes; 0
// materials / textures / programs). Gates A-D are tunnels through each corner's middle facet (outer block, ground floor) and a
// vomitory through its lower deck (the rows up to `vomCeil` cut, the rows above bridging it). Colliders: layout.ts `cornerRaster`.
import {s2Params,s2Corners,cornerSides,cornerXZ,cornerDU,cornerWallU,cornerAxis,cornerCutT,cornerDeltas,cornerRaster,inCornerCorridor,lowerRowTop,upperRowTop,type CornerQ} from './layout';
import type {Part,Group,LabelPart,Collider} from './parts';

const SEAT=['#d8cfbd','#cec4af'],SOFFIT_LIT='#ede6d6',LAMP='#fffbe8',/* stadium-open */CONCRETE='#d9d1bf',CONCRETE_D='#bdb39d',PAVING='#cfc3a8',RIB='#cdc6b5',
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
 const acc=new Map<string,{group:Group;far:boolean;c:string;pos:number[]}>();
 const push=(group:Group,far:boolean,c:string,tri:V3[])=>{const k=group+'|'+far+'|'+c;let e=acc.get(k);if(!e){e={group,far,c,pos:[]};acc.set(k,e);}for(const v of tri)e.pos.push(v[0],v[1],v[2]);};
 /** a quad (p0 p1 p2 p3 in order round it) wound so its normal points along `want` */
 const quad=(group:Group,far:boolean,c:string,p:[V3,V3,V3,V3],want:V3)=>{const e1=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]],e2=[p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]];
  const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],area=Math.hypot(n[0],n[1],n[2]);if(area<1e-6)return;
  if(n[0]*want[0]+n[1]*want[1]+n[2]*want[2]>=0)push(group,far,c,[p[0],p[1],p[2],p[0],p[2],p[3]]);else push(group,far,c,[p[0],p[2],p[1],p[0],p[3],p[2]]);};
 /** sweep one profile segment (u0,h0) -> (u1,h1) over the t samples; `nu` / `nh`: the face's normal in the profile (out / up) */
 const seg=(ts:TS[],u0:number,h0:number,u1:number,h1:number,nu:number,nh:number,c:string,o:{tall?:boolean;far?:boolean;grp?:Group}={})=>{
  for(let i=0;i+1<ts.length;i++){const ta0=tOf(ts[i],u0),ta1=tOf(ts[i],u1),tb0=tOf(ts[i+1],u0),tb1=tOf(ts[i+1],u1);if(tb0-ta0<1e-4&&tb1-ta1<1e-4)continue;
   const tm=(ta0+tb0)/2,d=outDir(tm,(u0+u1)/2),g=o.grp??groupAt(!!o.tall,tm);
   quad(g,!!o.far,c,[pt(ta0,u0,h0),pt(tb0,u0,h0),pt(tb1,u1,h1),pt(ta1,u1,h1)],[d[0]*nu,nh,d[1]*nu]);}};
 /** a wall along a cut line (t = ts(ring)) from ring u0 to u1, heights h0..h1, facing `side` (+1: towards larger t) */
 const cutWall=(ts:TS,u0:number,u1:number,h0:number,h1:number,side:1|-1,c:string,tall=false)=>{const t0=tOf(ts,u0),t1=tOf(ts,u1),A=cornerAxis(q);
  quad(groupAt(tall,(t0+t1)/2),false,c,[pt(t0,u0,h0),pt(t1,u1,h0),pt(t1,u1,h1),pt(t0,u0,h1)],[A.tx*side,0,A.tz*side]);};
 const flush=()=>{for(const e of acc.values())parts.push({kind:'mesh',group:e.group,far:e.far,c:e.c,pos:e.pos,id:'corner'});acc.clear();};
 return {tOf,pt,outDir,seg,cutWall,quad,flush};}

/** The facet vertices between t0 and t1 (exclusive), sorted. */
const facetTs=(t0:number,t1:number)=>{const n=s2Params().corner.facets.length-1,out:number[]=[];for(let k=1;k<n;k++){const t=k/n;if(t>t0+1e-4&&t<t1-1e-4)out.push(t);}
 if(.5>t0+1e-4&&.5<t1-1e-4&&!out.includes(.5))out.push(.5);return out.sort((a,b)=>a-b);};

/** The corners' crowd card shares (the straight stands: .4 / .42). stadium-shape2: .37 / .39 in the corners pay for the rim walk (its
 *  parapets' walk faces + the two rim stairs) so the bowl stays inside its pre-reshape 22,728 triangles. */
const CARD_LO=.37,CARD_UP=.39;
/** Every visible piece of the four corners (stands, outer block + its dress, crowd cards, gate tunnels) and their labels. */
export function s2CornerParts():{parts:Part[];labels:LabelPart[]}{const P=s2Params(),parts:Part[]=[],labels:LabelPart[]=[],K=P.corner,Cd=cornerDeltas();
 const L=P.lower,U=P.upper,mid=P.concourse.top,slab=mid-P.concourse.thick,top=P.outer.top,aisleU=Cd.upperFront+P.decks.aisle.depth,aisleH=upperRowTop(0);
 const aisleRows=Math.round(P.decks.aisle.depth/U.rowDepth),accent=P.sides[0].accent;let seq=0;
 for(const q of s2Corners()){const B=cornerBuilder(q,parts),{seg,cutWall}=B,wU=cornerWallU(q);
  const cut=(half:number,side:-1|1)=>(dE:number,dN:number)=>cornerCutT(q,dE,dN,side*half);
  const vL=cut(K.vomHalf,-1),vR=cut(K.vomHalf,1),gL=cut(K.tunnelHalf,-1),gR=cut(K.tunnelHalf,1);
  const all=[0,...facetTs(0,1),1],/* stadium-shape3 (sibling camera job, Dec 11: rows drawn across the corner vomitories): near the pitch a ring is short, so the cut line
     can fall before a facet vertex; the facets are clamped to the cut (a facet past it collapses to zero width) so no row face crosses the trench. */
  left=(c:TS):TS[]=>[0,...facetTs(0,.5-.02).map(f=>(dE:number,dN:number)=>Math.min(f,(c as (a:number,b:number)=>number)(dE,dN))),c],
  right=(c:TS):TS[]=>[c,...facetTs(.5+.02,1).map(f=>(dE:number,dN:number)=>Math.max(f,(c as (a:number,b:number)=>number)(dE,dN))),1];
  // LOWER DECK: risers + treads (the rows up to vomCeil are cut by the vomitory: an open trench; the rows above bridge it)
  for(let i=0;i<L.rows;i++){const u0=i*L.rowDepth,u1=u0+L.rowDepth,h=lowerRowTop(i),hp=i?lowerRowTop(i-1):0,c=SEAT[i%2],cutRow=h<=K.vomCeil+1e-6;
   const runs:TS[][]=cutRow?[left(vL),right(vR)]:[all];
   for(const ts of runs){seg(ts,u0,hp,u0,h,-1,0,c);seg(ts,u0,h,u1,h,0,1,c);}
   /* stadium-shape3: a cut line clamped onto the corner's end (t 0 / 1: the corridor is wider than the ring there) is not a trench side: no wall across the walk */
   if(cutRow){const B0=B.tOf(vL,u0)>1e-3&&B.tOf(vL,u1)>1e-3,B1=B.tOf(vR,u0)<1-1e-3&&B.tOf(vR,u1)<1-1e-3;if(B0)cutWall(vL,u0,u1,0,h,1,CONCRETE_D);if(B1)cutWall(vR,u0,u1,0,h,-1,CONCRETE_D);}}/* stadium-fix9 (owner C: "able to see through the stands"): the passage's side walls face INTO the passage (they faced the rows: one-sided, so from the passage they were not drawn and the hollow stand showed: grass, sky through the treads, crowd) */
  // the bridge over the vomitory: its ceiling and the passage walls under it; the lower deck's back (the ground ring's inner wall)
  const bridge0=Math.ceil(K.vomCeil/L.rise)*L.rowDepth,lb=Cd.lowerBack;
  seg([vL,vR],bridge0,K.vomCeil,lb,K.vomCeil,0,-1,CONCRETE_D);cutWall(vL,bridge0,lb,0,K.vomCeil,1,CONCRETE_D);cutWall(vR,bridge0,lb,0,K.vomCeil,-1,CONCRETE_D);
  for(const ts of [left(vL),right(vR)])seg(ts,lb,slab,lb,0,1,0,CONCRETE_D);
  seg([vL,vR],lb,slab,lb,K.vomCeil,1,0,CONCRETE_D);
  // MID CONCOURSE: the slab (front edge, floor, ceiling of the ground ring) and its parapet on the pitch side
  seg(all,lb,slab,lb,mid,-1,0,CONCRETE);seg(all,lb,mid,Cd.outerStart,mid,0,1,CONCRETE);seg(all,Cd.outerStart,slab,lb,slab,0,-1,CONCRETE);
  const pr=P.decks.rail;seg(all,lb-.1,mid,lb-.1,mid+pr.h-.1,-1,0,CONCRETE_D);seg(all,lb-.14,mid+pr.h-.1,lb-.14,mid+pr.h,-1,0,accent);
  seg(all,lb-.14,mid+pr.h,lb+pr.t+.04,mid+pr.h,0,1,accent);seg(all,lb+pr.t,mid+pr.h-.1,lb+pr.t,mid,1,0,CONCRETE_D);
  // UPPER DECK (tall): the front parapet, the cross aisle, the rows, the soffit, the rear wall over the back row
  const uf=Cd.upperFront,tall={tall:true},pp=aisleH+P.decks.aisle.parapet;
  // (the aisle's floor and parapet are 'inner', as on the straight sides: the floor a player stands on never drops out with the tall mesh)
  seg(all,uf-.3,U.soffit-.6,uf-.3,pp,-1,0,accent);seg(all,uf-.3,pp,uf,pp,0,1,accent);seg(all,uf,pp,uf,aisleH,1,0,accent);
  seg(all,uf,U.soffit-.6,uf-.3,U.soffit-.6,0,-1,accent);seg(all,uf,U.soffit,uf,U.soffit-.6,1,0,accent);
  seg(all,uf,aisleH,aisleU,aisleH,0,1,PAVING);
  for(let i=aisleRows;i<U.rows;i++){const u0=uf+i*U.rowDepth,u1=u0+U.rowDepth,h=upperRowTop(i),hp=i===aisleRows?aisleH:upperRowTop(i-1),c=SEAT[i%2];
   seg(all,u0,hp,u0,h,-1,0,c,tall);seg(all,u0,h,u1,h,0,1,c,tall);}
  const ub=Cd.upperBack;seg(all,ub,U.soffit,uf,U.soffit,0,-1,SOFFIT_LIT,tall);/* stadium-open: lit (was CONCRETE) + a light strip round the corner along the concourse's middle */{const um=(lb+Cd.outerStart)/2;seg(all,um+.22,U.soffit-.03,um-.22,U.soffit-.03,0,-1,LAMP,tall);}/* stadium-shape4: a light soffit over the corner passage's mouth (was the dark concrete) */
  seg(all,ub,upperRowTop(U.rows-1),ub,top,-1,0,CONCRETE_D);
  /* stadium-fix14 (owner H, Dec 12 04:55: "stadium is see through" from outside by Gate B): the corner's OUTSIDE (outer wall, its dress
     bands, the rooftop slab, the rim parapets) was in 'inner', which draws only inside / from the air / within 13 m of a gate, so from the
     grass by a corner only the piers ('outer') stood: the corner was open. The shell is 'outer' now (drawn whenever the region is). */
  const SH={grp:'outer' as Group};
  // OUTER BLOCK: the ground ring's back wall (cut by the gate tunnel), the mid concourse's back wall, the top, the outer wall
  const os=Cd.outerStart;for(const ts of [left(gL),right(gR)])seg(ts,os,0,os,slab,-1,0,CONCRETE_D);
  seg(all,os,mid+1,os,U.soffit,-1,0,SOFFIT_LIT);seg(all,os,mid,os,mid+1,-1,0,'#244d49');/* stadium-open: the lit back wall + the ink dado (was CONCRETE_D to the soffit) */
  seg(all,os,top,wU,top,0,1,CONCRETE_D,SH);/* stadium-fix9 (owner D): the rooftop slab, the outer wall and the rim's parapets are the shell ('outer'): never dropped */
  for(const ts of [left(gL),right(gR)])seg(ts,wU,0,wU,mid,1,0,CONCRETE_D,SH);
  seg([gL,gR],wU,slab,wU,mid,1,0,CONCRETE_D,SH);seg(all,wU,mid,wU,top,1,0,CONCRETE_D,SH);
  // the gate tunnel: its walls and ceiling (the outer block's ground floor), paved floor through to the vomitory's mouth
  cutWall(gL,os,wU,0,slab,1,CONCRETE_D);cutWall(gR,os,wU,0,slab,-1,CONCRETE_D);seg([gL,gR],wU,slab,os,slab,0,-1,CONCRETE);
  seg([gL,gR],os,.06,wU,.06,0,1,RIB);
  /* stadium-fix11 (owner C: "a green strip at Gate D's ring"): the passage floor was ONE quad between the cut lines' end points, but near the
     pitch the cut lines are clamped onto the corner's ends (t 0 / 1), so its pitch-end edge spanned only -3.4 .. -0.9 m of the 8 m passage:
     a skewed quad, and the island's grass showed along both walls. Now split where each cut line leaves the corner's end (its kink): the
     floor follows both walls exactly (+4 triangles a corner) */
  {const kink=(ts:TS,edge:number)=>{let lo=0,hi=lb;if(Math.abs(B.tOf(ts,0)-edge)>1e-4)return 0;if(Math.abs(B.tOf(ts,lb)-edge)<1e-4)return lb;for(let k=0;k<30;k++){const m=(lo+hi)/2;if(Math.abs(B.tOf(ts,m)-edge)<1e-4)lo=m;else hi=m;}return lo;};
   const us=[...new Set([0,kink(vL,0),kink(vR,1),lb].map(u=>+u.toFixed(4)))].sort((a,b)=>a-b);for(let k=0;k+1<us.length;k++)if(us[k+1]-us[k]>1e-3)seg([vL,vR],us[k],.06,us[k+1],.06,0,1,RIB);}
  // the ground ring's floor (paved: it was the island's grass in the open corners)
  seg(all,lb,.06,os,.06,0,1,RIB);
  // DRESS (the facade language of the straight stands, one trim colour round the bowl): plinth, glazing bands, the accent band,
  // coping and the rear wall's cap; piers on the facet joints and mid-facets
  const D=P.sides[0];void D;
  for(const ts of [left(gL),right(gR)]){seg(ts,wU+.22,0,wU+.22,.85,1,0,'#8d8474',SH);seg(ts,wU,.85,wU+.22,.85,0,1,'#8d8474',SH);seg(ts,wU+.05,2.3,wU+.05,5.9,1,0,'#3e5f73',SH);}
  seg(all,wU+.08,mid+.2,wU+.08,mid+1.1,1,0,accent,SH);seg(all,wU+.05,11.6,wU+.05,13.8,1,0,'#365b56',SH);seg(all,wU+.05,18.4,wU+.05,21.4,1,0,'#3e5f73',SH);
  /* stadium-shape2: the rim walk's parapets: the facade coping and the rear wall's cap rise to P.outer.parapet over the rim, each with
     its face to the walk */
  {const pt=top+P.outer.parapet,po=pt+.1;seg(all,wU+.5,top-.1,wU+.5,po,1,0,'#efe9dc',SH);seg(all,wU,po,wU+.5,po,0,1,'#efe9dc',SH);seg(all,wU+.5,top-.1,wU,top-.1,0,-1,'#efe9dc',SH);
   seg(all,wU,top,wU,po,-1,0,'#efe9dc',SH);
   /* stadium-stands: the inner parapet opens at the corner aisle's stair head (its two ends closed) */
   const aL=cut(P.stands.corner.width/2,-1),aR=cut(P.stands.corner.width/2,1);
   for(const ts of [left(aL),right(aR)]){seg(ts,ub-.15,top,ub-.15,pt,-1,0,'#efe9dc');seg(ts,ub-.15,pt,ub+.35,pt,0,1,'#efe9dc');seg(ts,ub+.35,pt,ub+.35,top,1,0,'#efe9dc');}
   cutWall(aL,ub-.15,ub+.35,top,pt,-1,'#efe9dc');cutWall(aR,ub-.15,ub+.35,top,pt,1,'#efe9dc');}
  B.flush();
  // piers (oriented boxes, 12 triangles each): full height on the facet joints and mid-facets, clear of the gate
  for(let k=1;k<10;k++){const t=k/10;if(Math.abs(t-.5)<.15)continue;/* the gate's portal frames the middle facet */const [dE,dN]=cornerDU(q,wU),p=cornerXZ(q,t,dE,dN),d=B.outDir(t,wU-.5),yaw=Math.atan2(-d[0],-d[1])+Math.PI;
   parts.push({kind:'obox',group:'outer',far:false,x:p.x+d[0]*.175,z:p.z+d[1]*.175,yaw,w:1,d:.35,y0:P.baseY,y1:P.baseY+mid,c:'#e8dfcd',id:'dress'});
   parts.push({kind:'obox',group:'outer',far:false,x:p.x+d[0]*.175,z:p.z+d[1]*.175,yaw,w:1,d:.35,y0:P.baseY+mid,y1:P.baseY+top-.05,c:'#e8dfcd',id:'dress'});}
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
