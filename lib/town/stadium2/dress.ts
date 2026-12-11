// Stadium 2 dress (stadium-dress, Dec 10 2026; owner: "fix the surrounding space ... make sure they look good with the new stadium ...
// focus on memory, lag, and load times"): the block-out's flat walls broken into believable parts with GEOMETRY + VERTEX COLOUR ONLY.
// Pure (no three.js): mount.ts appends these pieces to the bowl's own merged meshes, so the dress adds 0 draws, 0 materials, 0 textures,
// 0 programs. Ground-floor pieces join 'outer' (drawn whenever the region is); anything above the concourse joins its side's tall mesh
// (hidden with it when it would block the camera: nothing floats). Gate names reuse the label atlas's existing cells (no new text).
// Not here: colliders (none added: every piece stands <= 0.6 m proud of a wall that already collides) and the land around (landscape.ts).
import {s2Params,sideDepths,worldBox,s2World,spans,cornerRuns,s2Gates,s2Facade,outYaw,type S2Side,type WBox} from './layout';
import type {Part,LabelPart,Group} from './parts';

/** The dress palette (vertex colours on the island's shared paint). GLAZE = the island's window glass (world.ts windowSources). */
export const DRESS_C={plinth:'#8d8474',pier:'#e8dfcd',glaze:'#3e5f73',glazeDark:'#365b56',coping:'#efe9dc',frame:'#244d49',cream:'#f4efe2',rib:'#cdc6b5',roofEdge:'#244d49'} as const;
/** Rhythm: a pier every BAY m along each stand face; roof ribs every RIB m. */
export const DRESS_RHYTHM={bay:8,rib:6,pierW:1,pierProud:.35,cornerPier:6} as const;

export function s2Dress():{parts:Part[];labels:LabelPart[]}{
 const P=s2Params(),parts:Part[]=[],labels:LabelPart[]=[],C=DRESS_C,R=DRESS_RHYTHM,top=P.outer.top,floor=P.concourse.top;
 const box=(group:Group,b:WBox,c:string,far=false)=>{if(b.w>1e-3&&b.d>1e-3&&b.y1-b.y0>1e-3)parts.push({kind:'box',group,far,box:b,c,id:'dress'});};
 // a piece on the face of side s: proud p (from the wall line out), along a0..a1, local heights h0..h1; split at the concourse line so
 // the part above it hides with the side's tall mesh
 const face=(s:S2Side,p0:number,p1:number,a0:number,a1:number,h0:number,h1:number,c:string,far=false)=>{const T=s.id as Group;
  if(h1<=floor+1e-6)box('outer',worldBox(s,s.wall+p0,s.wall+p1,a0,a1,h0,h1),c,far);
  else if(h0>=floor-1e-6)box(T,worldBox(s,s.wall+p0,s.wall+p1,a0,a1,h0,h1),c,far);
  else{box('outer',worldBox(s,s.wall+p0,s.wall+p1,a0,a1,h0,floor),c,far);box(T,worldBox(s,s.wall+p0,s.wall+p1,a0,a1,floor,h1),c,far);}};
 const fac=s2Facade(),signHalf=fac.frame.w/2+.6,signLo=fac.frame.y-fac.frame.h/2-P.baseY-.6;
 for(const s of P.sides){const D=sideDepths(s),east=s.id==='east',cuts=s.passages.map(p=>[p.a-p.half,p.a+p.half] as const),
   storeCuts=s.stores.map(st=>[Math.min(st.a0,st.a1),Math.max(st.a0,st.a1)] as const),inCut=(a:number,list:readonly (readonly [number,number])[],pad=0)=>list.some(([c0,c1])=>a>c0-pad&&a<c1+pad);
  // 1. BASE COURSE: a darker plinth along the ground floor (round the passages and the store recesses)
  for(const [a0,a1] of spans(-s.span,s.span,[...cuts,...storeCuts]))face(s,0,.22,a0,a1,0,.85,C.plinth);
  // 2. PIERS on a regular rhythm, full height; on the entrance face they stop at the concourse where the sign / partner frames hang
  const piers:number[]=[];for(let a=-s.span;a<=s.span+1e-6;a+=R.bay)piers.push(a);
  for(const a of piers){if(inCut(a,cuts,1))continue;const h0=inCut(a,storeCuts,.6)?P.store.sign.h1+.3:0,h1=east&&Math.abs(a)<signHalf+4.5?floor:top;
   face(s,0,R.pierProud,a-R.pierW/2,a+R.pierW/2,h0,h1,C.pier);}
  // 3. GLAZING BANDS between the piers (the island's window colour): ground floor (not on the store recesses / passages), the upper
  //    concourse (not on the entrance face: the partner frames), and the light gap under the roof on every face
  for(let k=0;k+1<piers.length;k++){const a0=piers[k]+R.pierW/2+.35,a1=piers[k+1]-R.pierW/2-.35,mid=(a0+a1)/2;
   if(!inCut(mid,[...cuts,...storeCuts],R.bay/2))face(s,0,.05,a0,a1,2.3,5.9,C.glaze);
   if(!east)face(s,0,.05,a0,a1,11.6,13.8,C.glazeDark);
   face(s,0,.05,a0,a1,18.4,21.4,C.glaze);// above the sign's frame (its top is 18.35 on the entrance face)
   face(s,0,.07,a0,a1,21.4,21.6,C.frame,true);// a slim transom under the top band (near only)
  }
  // 4. CORNICE: a coping proud of the wall at the outer block's top, the length of the stand
  face(s,0,.5,-s.span-.3,s.span+.3,top-.1,top+.5,C.coping);
  // 5. ROOF: an edge fascia on the back, an accent stripe on the front band, and a panel rhythm (raised ribs) so it reads from the air
  {const ra=s.span+2,T=s.id as Group,ry=P.roof.y;
   box(T,worldBox(s,s.wall+.5,s.wall+.78,-ra,ra,ry-1.1,ry+.25),C.roofEdge);
   box(T,worldBox(s,D.roofFront,D.roofFront+1.4,-ra,ra,ry,ry+.06),s.accent);
   for(let a=-ra+R.rib;a<ra-.5;a+=R.rib)box(T,worldBox(s,D.roofFront+1.6,s.wall+.4,a-.16,a+.16,ry,ry+.14),C.rib);}
  // 6. PASSAGES (Main Entrance, West Gate): a portal frame (two pylons + head), a cantilevered canopy above the name, tie rods
  for(const p of s.passages){const T=s.id as Group,ph=p.h,cw=p.half+1.5,depth=east?5:3.5,cy=east?8.8:8.2;
   for(const sg of [-1,1]){face(s,0,.6,sg*(p.half+.25),sg*(p.half+1.15),0,ph+1.2,C.pier);face(s,.6,.66,sg*(p.half+.35),sg*(p.half+1.05),.9,ph+.8,s.accent,true);}
   face(s,0,.6,-p.half-1.15,p.half+1.15,ph+.2,ph+1.2,C.pier);
   box(T,worldBox(s,s.wall,s.wall+depth,-cw,cw,cy,cy+.35),C.frame);
   box(T,worldBox(s,s.wall,s.wall+depth,-cw+.1,cw-.1,cy-.05,cy),C.cream,true);// the canopy's light soffit (near only)
   box(T,worldBox(s,s.wall+depth-.12,s.wall+depth+.05,-cw,cw,cy-.25,cy+.45),C.cream);
   for(const sg of [-1,1]){const a=s2World(s,s.wall,sg*(cw-.6),cy+3),b=s2World(s,s.wall+depth-.2,sg*(cw-.6),cy+.35);
    parts.push({kind:'beam',group:T,far:true,a:[a.x,a.y,a.z],b:[b.x,b.y,b.z],t:.14,c:C.frame});}}
  // 7. THE PERIMETER (corner walls between the stands): a coping and low piers on a rhythm (round the gate openings)
  const gateCuts=P.gates.filter(g=>g.side===s.id).map(g=>[g.a-g.width/2-P.gate.post-.8,g.a+g.width/2+P.gate.post+.8] as const);
  for(const [a0,a1] of cornerRuns(s)){box('outer',worldBox(s,s.wall-P.cornerWall.thick-.12,s.wall+.12,a0,a1,P.cornerWall.h,P.cornerWall.h+.28),C.coping);
   const n=Math.max(1,Math.round((a1-a0)/R.cornerPier));for(let k=0;k<=n;k++){const a=a0+(a1-a0)*k/n;if(inCut(a,gateCuts))continue;
    box('outer',worldBox(s,s.wall-P.cornerWall.thick-.18,s.wall+.18,a-.35,a+.35,0,P.cornerWall.h+.5),C.pier);}
   box('outer',worldBox(s,s.wall,s.wall+.14,a0,a1,0,.6),C.plinth);}
 }
 // 8. CORNER GATES A-D: each a portal readable from a distance: two tall pylons over the posts, a head beam, the side's accent band, and the
 //    gate's name large on both faces (the atlas's own "GATE A".. cells, scaled: no new text)
 for(const g of s2Gates()){if(g.passage)continue;const s=P.sides.find(q=>q.id===g.side)!,G=P.gate,h=g.width/2,dd=s.wall-P.cornerWall.thick/2,PY=9;
  for(const sg of [-1,1]){const a=g.a+sg*(h+G.post/2+.3);/* the pylon's inner face stays just outside the post's (the opening keeps its 10 m) */
   box('outer',worldBox(s,dd-.68,dd+.68,a-.68,a+.68,0,PY),C.pier);
   box('outer',worldBox(s,dd-.74,dd+.74,a-.74,a+.74,PY-2.6,PY-2),s.accent);
   box('outer',worldBox(s,dd-.78,dd+.78,a-.78,a+.78,0,.7),C.plinth);}
  box('outer',worldBox(s,dd-.55,dd+.55,g.a-h-G.post-.68,g.a+h+G.post+.68,PY-1.5,PY),C.frame);
  for(const side of [1,-1]){const p=s2World(s,dd+side*.58,g.a,PY-.75);labels.push({kind:'label',text:g.name,x:p.x,y:p.y,z:p.z,w:9,h:1.125,yaw:outYaw(s)+(side>0?0:Math.PI)});}}
 // 9. THE SIGN PANEL: a cream picture frame round the fascia's dark frame and a ledge under it (the sign's art itself is the old gate sign)
 {const s=P.sides.find(q=>q.id==='east')!,f=fac.frame,cy=f.y-P.baseY,hw=f.w/2,hh=f.h/2,b=.45,T='east' as Group;
  for(const [a0,a1,h0,h1] of [[-hw-b,hw+b,cy+hh,cy+hh+b],[-hw-b,hw+b,cy-hh-b,cy-hh],[-hw-b,-hw,cy-hh,cy+hh],[hw,hw+b,cy-hh,cy+hh]] as const)
   box(T,worldBox(s,s.wall,s.wall+.22,a0,a1,h0,h1),C.cream);
  box(T,worldBox(s,s.wall,s.wall+.7,-hw-b-.3,hw+b+.3,signLo+.1,signLo+.42),C.frame);}
 return {parts,labels};
}

/** The dress's own counts (tests/stadium2-dress.cjs): triangles as mount.ts builds them (box 12, beam 12), per group. */
export function s2DressStats(){const {parts,labels}=s2Dress(),byGroup:Record<string,number>={};let tris=0;
 for(const p of parts){const t=p.kind==='card'?2:12;tris+=t;byGroup[p.group]=(byGroup[p.group]??0)+t;}
 return {pieces:parts.length,tris,byGroup,labels:labels.length,labelTexts:[...new Set(labels.map(l=>l.text))]};}
