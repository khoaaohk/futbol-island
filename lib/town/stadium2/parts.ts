// Stadium 2 (stadium-S1): every visible piece and every collider, generated from layout.ts (one source: build rule 8, "collision ...
// generated from the same data as the visuals"). Pure (no three.js): mount.ts turns the pieces into a few merged meshes, the tests read
// the colliders and the boxes. World coordinates throughout (layout.ts adds the ground height, once).
import {s2Params,sideDepths,lowerRowTop,upperRowTop,worldBox,s2World,spans,cornerRuns,s2Gates,s2Stores,s2Facade,s2Forecourt,s2Platform,outYaw,type S2Side,type WBox,type SideId} from './layout';

/** Which mesh a piece joins (stadiumView, F1): 'outer' (the shell seen from outside: outer blocks, perimeter, gates, facade, store fronts,
 *  forecourt; drawn whenever the region is), 'inner' (the bowl: lower decks, concourse slab, lower crowd; drawn INSIDE / from the air /
 *  near a gate) or a side's tall mesh (upper deck, outer block above
 *  the concourse, roof: hidden while it would block the game camera). `far`: drawn near only (crowd cards, trusses). */
export type Group='outer'|'inner'|SideId;
export type BoxPart={kind:'box';group:Group;far:boolean;box:WBox;c:string;id?:string};
export type BeamPart={kind:'beam';group:Group;far:boolean;a:[number,number,number];b:[number,number,number];t:number;c:string};
export type CardPart={kind:'card';group:Group;far:boolean;x:number;y:number;z:number;w:number;h:number;yaw:number;c:string};
/** A label quad on the sign atlas (one material, one draw): text = the atlas cell. */
export type LabelPart={kind:'label';text:string;x:number;y:number;z:number;w:number;h:number;yaw:number};
export type Part=BoxPart|BeamPart|CardPart;
export type Collider={x:number;z:number;w:number;d:number;id:string};

const SEAT=['#d8cfbd','#cec4af'],CONCRETE='#d9d1bf',CONCRETE_D='#bdb39d',STEEL='#e9e4d6',FRAME='#244d49',SHUTTER='#a59c8b',SHUTTER_D='#8d8474',
 PAVING='#cfc3a8',PLATFORM='#b9ad8f',STORE_SIGN='#f4efe2',PARTNER='#efe7d2',CROWD=['#d6453d','#2f6fb5','#f2c230','#2f9a5a','#f4f1e6','#7a4fa0','#e98a3a','#3a3a3a'];
/** Deterministic 0..1 (the crowd fill, never Math.random: the build is reproducible). */
const hash=(i:number)=>{let h=Math.imul(i^0x9e3779b9,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;};

/** stadium-fix5: the island crowd's seat table with the switch on (stadiumSeats.ts STANDS / spanSeats / standWorld, stadiumCrowd.ts
 *  crowdSeats key: copied, not imported, so this lazy chunk does not pull those first-load modules' exports across; tests/stadium2-pitch.cjs
 *  checks it seat for seat against crowdSeats()). Returns the seats the crowd never fills that carry a card. */
export const S2_CROWD_TABLE={rows:14,pitch:.6,aisle:2.2,seatDepth:.8,maxFill:.5,cardShare:.62,stands:[
 {id:'west',axis:'x',out:-1,inner:40,from:-56,to:56,aisles:[-39,-13,13,39],gap:[-5,5]},{id:'east',axis:'x',out:1,inner:40,from:-56,to:56,aisles:[-39,-21,21,39],gap:[-6,6]},
 {id:'north',axis:'z',out:-1,inner:57.5,from:-38,to:38,aisles:[-22,0,22],gap:null},{id:'south',axis:'z',out:1,inner:57.5,from:-38,to:38,aisles:[-22,0,22],gap:null}]} as const;
export function s2LowerCards(){const P=s2Params(),Q=S2_CROWD_TABLE,out:{x:number;y:number;z:number;yaw:number;pick:number;sa:number;row:number;stand:string}[]=[];
 const h3=(a:number,b:number,c:number)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v);};
 Q.stands.forEach((st,si)=>{const reach=Math.max(Math.abs(st.from),Math.abs(st.to)),cuts:[number,number][]=st.aisles.map(a=>[a-Q.aisle/2,a+Q.aisle/2]);if(st.gap)cuts.push([st.gap[0],st.gap[1]]);cuts.sort((p,q)=>p[0]-q[0]);
  const seats:[number,number][]=[];let at:number=st.from;for(const [a,b] of cuts){if(a>at)seats.push([at,a]);at=Math.max(at,b);}if(st.to>at)seats.push([at,st.to]);
  const inward=st.axis==='x'?(st.out>0?-Math.PI/2:Math.PI/2):(st.out>0?Math.PI:0);
  for(const [a0,a1] of seats){const n=Math.max(0,Math.floor((a1-a0)/Q.pitch)),start=(a0+a1)/2-(n-1)*Q.pitch/2;
   for(let k=1;k<n-1;k++){const sa=start+k*Q.pitch;for(let i=0;i<Q.rows;i++){const w=.45+.4*(1-Math.abs(sa)/reach)+.15*(1-i/Q.rows);
    if(h3(si,i,sa)/w<Q.maxFill||h3(sa+3.1,i+5,si+17)>=Q.cardShare)continue;const d=st.inner+i+Q.seatDepth-.04,wx=st.axis==='x'?P.centre.x+d*st.out:P.centre.x+sa,wz=st.axis==='x'?P.centre.z+sa:P.centre.z+d*st.out;
    out.push({x:wx,y:P.baseY+lowerRowTop(i)+.36,z:wz,yaw:inward,pick:h3(sa,i+9,si+29),sa,row:i,stand:st.id});}}}});
 return out;}

function sideCuts(s:S2Side){return s.passages.map(p=>[p.a-p.half,p.a+p.half] as const);}

export function s2Parts(opts:{platform?:boolean;lowerCards?:boolean}={}):{parts:Part[];labels:LabelPart[]}{
 const P=s2Params(),parts:Part[]=[],labels:LabelPart[]=[];let seq=0;
 const box=(group:Group,b:WBox,c:string,far=false,id?:string)=>{if(b.w>1e-3&&b.d>1e-3&&b.y1-b.y0>1e-3)parts.push({kind:'box',group,far,box:b,c,id});};
 for(const s of P.sides){const D=sideDepths(s),cuts=sideCuts(s),T=s.id as Group,inward=outYaw(s)+Math.PI;
  const run=spans(-s.span,s.span,cuts);
  // LOWER DECK (base): one stepped box per row and run, seat colours alternating; a crowd card on ~30% of the seats (drawn near only)
  for(let i=0;i<P.lower.rows;i++){const d0=s.inner+i*P.lower.rowDepth,d1=d0+P.lower.rowDepth;
   for(const [a0,a1] of run){box('inner',worldBox(s,d0,d1,a0,a1,0,lowerRowTop(i)),SEAT[i%2]);
    // S1b: the lower deck's crowd is the island's crowd blocks (stadiumCrowd.ts on the switched seat table); `lowerCards` keeps the cards
    if(opts.lowerCards)for(let a=a0+.6;a<a1-.3;a+=1.2){if(hash(++seq)>.3)continue;const p=s2World(s,d0+.45,a,lowerRowTop(i));
     parts.push({kind:'card',group:'inner',far:true,x:p.x,y:p.y+.36,z:p.z,w:.5,h:.72,yaw:inward,c:CROWD[Math.floor(hash(seq*7+3)*CROWD.length)]});}}}
  // MID CONCOURSE slab (base) over the ground concourse
  box('inner',worldBox(s,D.lowerBack,D.outerStart,-s.span,s.span,P.concourse.top-P.concourse.thick,P.concourse.top),CONCRETE);/* stadium-fix5 (REVIEW-DEC11 #6, the grey triangle in 08): the slab stopped 4 m short of the outer wall (concourseBack 60 < outerStart 64): the upper deck's dark soffit showed through the slot; it now reaches the wall */
  // OUTER BLOCK: ground floor (base) with the passages and the store recesses cut out; above the concourse (tall)
  const storeCuts=s.stores.map(st=>[Math.min(st.a0,st.a1),Math.max(st.a0,st.a1)] as const);
  const outerTop=P.concourse.top;
  for(const [a0,a1] of spans(-s.span,s.span,[...cuts,...storeCuts]))box('outer',worldBox(s,D.outerStart,s.wall,a0,a1,0,outerTop),CONCRETE_D);
  for(const p of s.passages)box('outer',worldBox(s,D.outerStart,s.wall,p.a-p.half,p.a+p.half,p.h,outerTop),CONCRETE_D);// the lintel over a passage
  for(const [a0,a1] of storeCuts){box('outer',worldBox(s,D.outerStart,s.wall-P.store.recess,a0,a1,0,outerTop),CONCRETE_D);
   box('outer',worldBox(s,s.wall-P.store.recess,s.wall,a0,a1,P.store.sign.h1+.3,outerTop),CONCRETE_D);// the facade over the shop window
   /* stadium-fix5 (REVIEW-DEC11 #2, the flickering red pillar strip): the accent strips shared the facade's front plane and the recess's side
      walls with the outer block: now 3 cm proud of both (tests/stadium2-dress.cjs coplanar sweep) */
   box('outer',worldBox(s,s.wall-P.store.recess,s.wall+.03,a0-.4,a0+.03,0,outerTop),s.accent);box('outer',worldBox(s,s.wall-P.store.recess,s.wall+.03,a1-.03,a1+.4,0,outerTop),s.accent);}
  box(T,worldBox(s,D.outerStart,s.wall,-s.span,s.span,outerTop,P.outer.top),CONCRETE_D);
  box(T,worldBox(s,s.wall-1,s.wall,-s.span,s.span,P.outer.top,P.roof.y-P.roof.thick),CONCRETE);// the facade up to the roof
  box(T,worldBox(s,s.wall,s.wall+.08,-s.span,s.span,outerTop+.2,outerTop+1.1),s.accent);// a team-colour band on the facade
  // UPPER DECK (tall): one box per row from the soffit, a parapet along its front; crowd cards (near only)
  for(let i=0;i<P.upper.rows;i++){const d0=D.upperFront+i*P.upper.rowDepth,d1=d0+P.upper.rowDepth;
   box(T,worldBox(s,d0,d1,-s.span,s.span,P.upper.soffit,upperRowTop(i)),SEAT[i%2]);
   for(let a=-s.span+.6;a<s.span-.3;a+=1.2){if(hash(++seq)>.42)continue;const p=s2World(s,d0+.45,a,upperRowTop(i));
    parts.push({kind:'card',group:T,far:true,x:p.x,y:p.y+.36,z:p.z,w:.5,h:.72,yaw:inward,c:CROWD[Math.floor(hash(seq*5+1)*CROWD.length)]});}}
  box(T,worldBox(s,D.upperFront-.3,D.upperFront,-s.span,s.span,P.upper.soffit-.6,P.upper.frontY+P.upper.parapet),s.accent);
  // ROOF (tall): slab, front frame, trusses on top (beams, near only)
  const ra=s.span+2;
  box(T,worldBox(s,D.roofFront,s.wall+.5,-ra,ra,P.roof.y-P.roof.thick,P.roof.y),STEEL);
  box(T,worldBox(s,D.roofFront-.12,D.roofFront,-ra,ra,P.roof.y-1,P.roof.y+.3),FRAME);
  for(let a=-ra+P.roof.trussEvery/2;a<=ra;a+=P.roof.trussEvery){const back=s2World(s,s.wall,a,P.roof.trussTop),front=s2World(s,D.roofFront+1,a,P.roof.y+.2),
    mid=s2World(s,(s.wall+D.roofFront)/2,a,P.roof.y);
   parts.push({kind:'beam',group:T,far:false,a:[back.x,back.y,back.z],b:[front.x,front.y,front.z],t:.45,c:FRAME});
   const midTop=s2World(s,(s.wall+D.roofFront)/2,a,(P.roof.trussTop+P.roof.y)/2+.1);
   parts.push({kind:'beam',group:T,far:true,a:[mid.x,mid.y,mid.z],b:[midTop.x,midTop.y,midTop.z],t:.3,c:FRAME});
   const backFoot=s2World(s,s.wall,a,P.roof.y);parts.push({kind:'beam',group:T,far:true,a:[backFoot.x,backFoot.y,backFoot.z],b:[back.x,back.y,back.z],t:.35,c:FRAME});}
  // THE PERIMETER between the stands (base): solid low walls in the open corners, round the gates
  for(const [a0,a1] of cornerRuns(s))box('outer',worldBox(s,s.wall-P.cornerWall.thick,s.wall,a0,a1,0,P.cornerWall.h),CONCRETE_D,false,'corner-wall');
 }
 // GATES: posts, header beam, turnstile islands, a sign on the header (both faces)
 for(const g of s2Gates()){if(g.passage)continue;const s=P.sides.find(q=>q.id===g.side)!,G=P.gate,h=g.width/2,dd=s.wall-P.cornerWall.thick/2;
  for(const sgn of [-1,1])box('outer',worldBox(s,dd-G.post/2,dd+G.post/2,g.a+sgn*(h+G.post/2)-G.post/2,g.a+sgn*(h+G.post/2)+G.post/2,0,G.postH),FRAME,false,g.id+'-post');
  box('outer',worldBox(s,dd-.4,dd+.4,g.a-h-G.post,g.a+h+G.post,G.headerY,G.headerY+.8),FRAME);
  /* stadium-fix2 (VERIFY-DEC11 #4 / #6): the turnstile islands read as bare grey cubes: a dark body in the posts' colour under a cream cap;
     the header carries no name (the dress's big arch name is the gate's one sign per face: "GATE A" showed twice) */
  /* stadium-fix5 (REVIEW-DEC11 #11: "two green bins"): every gate's turnstile = a steel cabinet under a dark cap with a hub and a drop arm
     reaching into the lane on each side (waist high, the island's turnstile read; same pieces at gates A-D; the arms are visual only:
     the colliders stay the cabinets, so the 2.3 m lanes keep their width) */
  for(const sgn of [-1,1]){const a0=g.a+sgn*G.turnstile.off-G.turnstile.w/2,a1=a0+G.turnstile.w;box('outer',worldBox(s,dd-G.turnstile.d/2,dd+G.turnstile.d/2,a0,a1,0,G.turnstile.h-.14),STEEL,false,g.id+'-turnstile');
   box('outer',worldBox(s,dd-G.turnstile.d/2-.04,dd+G.turnstile.d/2+.04,a0-.04,a1+.04,G.turnstile.h-.14,G.turnstile.h),FRAME,false,g.id+'-turnstile-cap');
   for(const e of [-1,1]){const fa=e<0?a0:a1,hub=s2World(s,dd,fa+e*.09,.92),tip=s2World(s,dd,fa+e*.72,.92);
    box('outer',worldBox(s,dd-.09,dd+.09,e<0?fa-.14:fa,e<0?fa:fa+.14,.83,1.01),FRAME,false,g.id+'-turnstile-hub');
    parts.push({kind:'beam',group:'outer',far:false,a:[hub.x,hub.y,hub.z],b:[tip.x,tip.y,tip.z],t:.06,c:FRAME});}}}
 // MAIN ENTRANCE: its name over the passage (the Drip FC fascia above it is the old gate sign, moved by mount.ts)
 for(const s of P.sides)for(const m of s.passages){const p=s2World(s,s.wall+.64,m.a,m.h+.7);/* fix5: on the dress's portal head (proud .6, ph+.2..ph+1.2): it was buried inside it */labels.push({kind:'label',text:m.name,x:p.x,y:p.y,z:p.z,w:Math.min(7.2,m.half*1.2),h:Math.min(7.2,m.half*1.2)/8,yaw:outYaw(s)});}
 // STORE FRONTS: window ("glass" painted solid: build rule 5), door, sign zone (its own frame shape / colour), "Store partner" tag
 for(const st of s2Stores()){const s=P.sides.find(q=>q.id===st.side)!,flat=(r:{x:number;z:number;y:number;w:number;h:number},c:string,proud:number)=>{
   const along=s.axis==='x';box('outer',{x:r.x+(along?s.out*proud:0),z:r.z+(along?0:s.out*proud),w:along?.06:r.w,d:along?r.w:.06,y0:r.y-r.h/2,y1:r.y+r.h/2},c);};
  flat(st.window,SHUTTER,.03);flat(st.door,SHUTTER_D,.03);/* stadium-fix2 (#12): the bays behind the forecourt shops read as empty blue panels: closed shutters in the facade's stone *//* stadium-join: the two shops stand on the forecourt (S2 storeFronts contractMounts, LAYOUT-CONTRACT bands): the facade bays keep glass + door, no STORE sign / partner tag */}
 // FASCIA frame + the empty partner frames under it (labelled "Store partner"; licensed art later via data, never in code)
 {const f=s2Facade(),s=P.sides.find(q=>q.id==='east')!,flat=(r:{x:number;z:number;y:number;w:number;h:number},c:string,proud:number)=>
   box('outer',{x:r.x+s.out*proud,z:r.z,w:.08,d:r.w,y0:r.y-r.h/2,y1:r.y+r.h/2},c);
  flat(f.frame,FRAME,0);
  for(const p of f.partners){flat({...p,w:p.w+.5,h:p.h+.5},FRAME,0);flat(p,PARTNER,.06);
   labels.push({kind:'label',text:p.label,x:p.x+s.out*.16,y:p.y,z:p.z,w:p.w*.7,h:p.w*.7/8,yaw:f.yaw});}}
 // stadium-fix5 (REVIEW-DEC11 #3): FLOODLIGHT MASTS. The lit lens grids (fieldLighting.ts, MASTS: stadiumSeats.ts, centre +-51 / +-67 at the
 // terrace + 30.5 m) hung in the air: the old bowl's poles / heads are cut with the switch on (mount.ts s2Cut). Each gets the old pole
 // (0.9 m, stopping under the head), the short bracket and a 6 x 3.5 m head panel behind its lenses: merged into 'outer' (0 draws).
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const){const mx=P.centre.x+sx*51,mz=P.centre.z+sz*67,y=P.baseY,yaw=Math.atan2(-sx,-sz),ax=Math.cos(yaw),az=-Math.sin(yaw);
  box('outer',{x:mx-sx*.55,z:mz-sz*.55,w:.9,d:.9,y0:y,y1:y+28.6},'#d9d6cc',false,'mast');
  box('outer',{x:mx-sx*.45,z:mz-sz*.45,w:.5,d:.5,y0:y+28.3,y1:y+29.5},'#53605f',false,'mast');
  for(let k=0;k<7;k++){const hy=y+28.75+.25+k*.5;parts.push({kind:'beam',group:'outer',far:false,a:[mx-ax*3,hy,mz-az*3],b:[mx+ax*3,hy,mz+az*3],t:.5,c:'#f7f3e3'});}}
 // stadium-fix5 (REVIEW-DEC11 #8: "lower deck nearly empty, upper full"): the lower deck's own cards, on the seats the island's crowd
 // (stadiumCrowd.ts crowdSeats on the switched seat table) NEVER fills (its key >= CROWD_MAX_FILL .5): a card never stands in a fan. About
 // 40 % of the lower seats get one, so with the crowd's own 22-36 % the lower deck reads fuller than the upper (42 % cards). Near / inside only
 // (far: drawRange), 2 triangles each, in the 'inner' mesh: 0 draws, no per-frame work. tests/stadium2-pitch.cjs pins the seat table.
 for(const c of s2LowerCards())parts.push({kind:'card',group:'inner',far:true,x:c.x,y:c.y,z:c.z,w:.5,h:.72,yaw:c.yaw,c:CROWD[Math.floor(c.pick*CROWD.length)%CROWD.length]});
 // FORECOURT paving + the stand-in platform (test flag only)
 if(opts.platform){const pl=s2Platform(),fc=s2Forecourt();
  box('outer',{x:(pl.minX+pl.maxX)/2,z:(pl.minZ+pl.maxZ)/2,w:pl.maxX-pl.minX,d:pl.maxZ-pl.minZ,y0:0,y1:pl.y-.02},PLATFORM);
  box('outer',{x:(fc.minX+fc.maxX)/2,z:(fc.minZ+fc.maxZ)/2,w:fc.maxX-fc.minX,d:fc.maxZ-fc.minZ,y0:fc.y-.03,y1:fc.y+.02},PAVING);}
 return {parts,labels};
}

/** The colliders (simple boxes, all axis-aligned): lower decks, outer blocks (round the passages / store recesses), corner walls, gate
 *  posts and turnstile islands. A player walks the forecourt, through any gate or the main entrance to the ground concourse, the
 *  corners and the pitch side; the decks above are not reachable (no stair or ramp is built in S1, so nothing is open to close). */
export function s2Colliders():Collider[]{const P=s2Params(),out:Collider[]=[];
 const add=(b:WBox,id:string)=>{if(b.w>1e-3&&b.d>1e-3)out.push({x:b.x,z:b.z,w:b.w,d:b.d,id});};
 for(const s of P.sides){const D=sideDepths(s),cuts=sideCuts(s);
  for(const [a0,a1] of spans(-s.span,s.span,cuts))add(worldBox(s,s.inner,D.lowerBack,a0,a1,0,1),'lower-'+s.id);
  const storeCuts=s.stores.map(st=>[Math.min(st.a0,st.a1),Math.max(st.a0,st.a1)] as const);
  for(const [a0,a1] of spans(-s.span,s.span,[...cuts,...storeCuts]))add(worldBox(s,D.outerStart,s.wall,a0,a1,0,1),'outer-'+s.id);
  for(const [a0,a1] of storeCuts)add(worldBox(s,D.outerStart,s.wall-P.store.recess,a0,a1,0,1),'store-back-'+s.id);
  for(const [a0,a1] of cornerRuns(s))add(worldBox(s,s.wall-P.cornerWall.thick,s.wall,a0,a1,0,1),'corner-wall-'+s.id);}
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const)add({x:P.centre.x+sx*50.45,z:P.centre.z+sz*66.45,w:1,d:1,y0:0,y1:1},'mast');/* fix5: the floodlight poles */
 for(const g of s2Gates()){if(g.passage)continue;const s=P.sides.find(q=>q.id===g.side)!,G=P.gate,h=g.width/2,dd=s.wall-P.cornerWall.thick/2;
  for(const sgn of [-1,1])add(worldBox(s,dd-G.post/2,dd+G.post/2,g.a+sgn*(h+G.post/2)-G.post/2,g.a+sgn*(h+G.post/2)+G.post/2,0,1),g.id+'-post');
  for(const sgn of [-1,1])add(worldBox(s,dd-G.turnstile.d/2,dd+G.turnstile.d/2,g.a+sgn*G.turnstile.off-G.turnstile.w/2,g.a+sgn*G.turnstile.off+G.turnstile.w/2,0,1),g.id+'-turnstile');}
 return out;}
