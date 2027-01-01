/**
 * rail-stops (Dec 12 2026, owner: "the train tracks on the outside need a stop there to get off and go to the shuttle. without it
 * players have to walk far to get to the shuttle"; "need to move the north one a little further east ... maybe right near the kit shop?").
 *
 * DARK behind `lag_stadium2`: pure data, NO imports, re-exported by ../stadium2Land.ts (the switch-on lazy chunk). The island's
 * first-frame modules read it through the handed-over global `__fiStadium2Land` (trainTrack.ts TRAIN_STATIONS, trainSchedule.ts LAP,
 * stationNpcs.ts s2Station), so with the switch off nothing here is loaded and every table stays today's.
 *
 *  - Two HALTS on the Island Line (a platform, shelter, name board, lamp, bench and a "Stadium Shuttle" sign; no station house, no stamp
 *    stand): KICK-ABOUT SANDS on the north shore opposite the shuttle's north end stop, and LILY POND on the south shore beside the
 *    park-south-east-trail crossing, just west of it (a stopped train stands clear of the crossing). Both platforms face the shuttle side.
 *  - NORTH moves back to the Kit Shop (166,-207: 4 m west of where it stood until Nov 24 2026), platform on the town side.
 *  - The lap grows from 360 s to S2_LAP = 432 s (two more stops at the normal dwell; cruise 13.56 m/s, under the land job's 14.92).
 *    Every switch-on client computes the same table from the shared clock; a switch-off friend runs today's table (as with the moved
 *    West station): see Town.tsx trainSeat (fail closed).
 */
import {S2_SHUTTLE_ON} from './shuttleFirst';
/** trainTrack.ts station('north', ...) with the switch on: x, z, towardX, towardZ (4 m west of the pre-Nov-24 Kit Shop spot 170,-207: the curve at its east end tightens to 194 m) and its subtitle. */
export const S2_NORTH_STATION_ARGS=[166,-207,166,-170] as const;
export const S2_NORTH_SUB='Kit Shop';
/** The two halts, in lap order after `after` (x, z = the platform centre's foot on the line; toward = the platform side). */
/** ROUND4-Q10: the halts' sub-line: the shuttle's name while it runs, else where to walk (shuttleFirst S2_SHUTTLE_ON; the names stay). */
const HALT_SUB=S2_SHUTTLE_ON?'Stadium Shuttle':'Walk to the Stadium';
export const S2_HALTS=[
 {id:'sands',number:6,name:'Kick-about Sands',sub:HALT_SUB,x:-99.1,z:-204.3,towardX:-99.1,towardZ:-180,shirt:'No. 6: the holding midfielder',after:'north',sign:false/* merge-a: the shuttle's sign (shuttleLine SHUTTLE_LINKS) is the one sign here */,
  fact:'a kick-about on the sand is beach soccer: five a side, barefoot, and three periods of 12 minutes.'},
 {id:'lily',number:7,name:'Lily Pond',sub:HALT_SUB,x:-120.4,z:120.2,towardX:-120.4,towardZ:100,shirt:'No. 7: a winger on the right',after:'west',sign:false/* merge-a: the shuttle's sign is the one sign here */,
  fact:'fans who travel to watch their team play away are the away fans. At the ground they sit together in the away end.'},
] as const;
/** The switch-on lap (s): 7 stops at the normal 14 s dwell; cruise comes out 13.56 m/s (live 12.67, the 5-stop switch-on line 14.92: keeping
 *  360 s would need > 16 m/s). HEADWAY = S2_LAP / 3 = 144 s (a train every 2:24 at every stop). */
export const S2_LAP=432;
/** round4-Q9 (owner Dec 13: "the tracks have increased. we should add another train"): FOUR trains with the switch on (live: 3), the
 *  same design (train 3 takes livery 0 again: trainRunning lv = i % LIVERIES.length), evenly spaced on the shared clock: HEADWAY =
 *  S2_LAP / 4 = 108 s (a train every 1:48 at every stop, live 2:00), the same dwells. Read inline by trainSchedule.ts TRAIN_COUNT.
 *  The wire carries 3 trains (multiplayer/protocol/seat.ts TRAIN_WIRE_TRAINS, untouched): a rider of train 3 is sent as a plain Idle
 *  pose at the platform they last stood at (presence.ts), as an old client draws any rider. */
export const S2_TRAINS=4;
/** stationNpcs.ts: North's attendant + bench spots at the Kit Shop platform (their pre-Nov-24 spots, git 7993fbfd2, moved with the platform). */
export const S2_NORTH_NPC={stand:{x:172.41,z:-202.24,yaw:6.215},bench:{x:175.18,z:-201.75,yaw:3.073}} as const;/* (moved -3.91, -0.3 with the platform: 166 not 170, the curve east of it is 194 m) */
/** The paved links (trainWorld.ts): flat strips [x0, z0, x1, z1, width] from a platform to the shuttle stop / the street; Z2: an optional
 *  end-edge direction [.., ex, ez] (unit): the far end is cut along it through (x1, z1) (a link ending on a path's edge). */
export type S2Link=readonly [number,number,number,number,number,number?,number?,number?,number?];
export const S2_RAIL_LINKS:readonly S2Link[]=[
 /* merge-a: the Kick-about Sands link is stadium-shuttle2's SHUTTLE_LINKS[0] (re-aimed at this platform's back edge); its second leg to
    (-91.5,105.5) is gone (shuttle2's south link now joins the pond walk by the footpath junction, shuttleLine.ts) */
 /* Z2 (owner 198 / AUDIT-3: the pale slab crossed the north path at another angle and ran 1.1 m past its centre): the Lily Pond link carries
    the platform's line on from its EAST END (u 15: from under the end footing), v 2..5.45 (the deck's foot line to the platform's back
    edge: no grass sliver against the track bed or the deck's foot corner), and stops ON the south-east-beach trail's west edge: its end edge
    runs along that edge (ex, ez = the trail's straight: westParkLayout trailPoints), one shared edge, no overlap (5 m) */
 /* RC-49b (stadium2-railstops: the near crossing gate's post (trainRunning buildCrossing, 0.3 m collider at (-102.4, 112.4)) stood 0.66 m
    inside this link's track-side end; the gates stay on one side of the path, 5a was dropped for bytes): the link leaves a notch round it:
    its track-side far corner is open from 0.4 m short of the post (along) and 0.4 m path-side of it (across) out to the deck's foot line and
    the trail edge, so the post stands on the ground beside the path and the walk platform -> link -> trail keeps 1.9 m of shared edge */
 [-106.83,112.98,-101.75,111.62,3.45,.0364,.9993/* RC-49b: no notch: with 5a the far gate stands across the path (s2LinkQuads keeps the notch option, L[7] / L[8]) */],
 [154.3,-200.9,148,-191.5,2.6],[148,-191.5,148,-166,2.6],// North platform (u 12, west end) -> between the Kit Shop and its west neighbour -> its door side (39 m)
];
/** The switch-on station table: today's five with North moved, plus the two halts in lap order. */
export function s2RailStations<S extends {id:string}>(base:readonly S[],mk:(id:string,number:number,name:string,sub:string,cx:number,cz:number,tx:number,tz:number,shirt:string)=>S):S[]{
 const by=(id:string)=>base.find(s=>s.id===id)!,out:S[]=[];
 for(const s of base){
  if(s.id==='north'){const n=s as unknown as {number:number;name:string;shirt:string};out.push(mk('north',n.number,n.name,S2_NORTH_SUB,...S2_NORTH_STATION_ARGS,n.shirt));}
  else out.push(by(s.id));
  for(const h of S2_HALTS)if(h.after===s.id){const st=mk(h.id,h.number,h.name,h.sub,h.x,h.z,h.towardX,h.towardZ,h.shirt);Object.assign(st,{halt:true,fact:h.fact,sign:h.sign});out.push(st);}}
 return out;
}
/** stationNpcs.ts: North's NPC spots follow the station. */
export function s2NorthNpc(stand:Record<string,{x:number;z:number}>,bench:Record<string,{x:number;z:number}>){stand.north={...stand.north,...S2_NORTH_NPC.stand};bench.north={...bench.north,...S2_NORTH_NPC.bench};}

// ---- Builders (called by trainWorld.ts with its own kit: the island's Geo / paints / board material; no imports here).
type G3={p:number[];box(x:number,y:number,z:number,tx:number,tz:number,hl:number,hw:number,hh:number):void;quad(a:number[],b:number[],c:number[],d:number[],inside?:number[]):void;beam(a:number[],b:number[],r:number,smooth?:boolean):void};
type Attr={count:number;getX(k:number):number;getY(k:number):number;setXY(k:number,x:number,y:number):void};
type Kit={T:{PlaneGeometry:new(w:number,h:number)=>{getAttribute(n:string):unknown};Mesh:new(g:never,m:never)=>{position:{set(x:number,y:number,z:number):void};rotation:{y:number};userData:Record<string,unknown>}};
 Geo:new()=>G3;town:{add(m:never):void};boardMat:unknown;solid(o:{x:number;z:number;w:number;d:number}):void;emit(g:G3,color:string,ox:number,oz:number):unknown;lit(m:never,k:number,f:'lantern'):unknown;
 lite:boolean;C:Record<string,string>;lanterns:{x:number;y:number;z:number;floor:number;wx:number;wz:number}[];feet:number[];tris:Record<string,number>;row:number;k:number;stations:readonly {id:string}[]};
/** A HALT's furniture on its platform (trainWorld.ts buildStation made the platform pieces in `g`): a three-bay shelter (back wall,
 *  four posts, a lean-to roof falling toward the line) at u -4.9..1.9 (clear of trainRunning's departure board at u -6.2), a bench under
 *  it, a lamp post with a lit lantern at u -9.5, the name board at u 10 (the atlas row's two faces) and a "STADIUM SHUTTLE" sign at u 7.2
 *  (the row's free right part), each on two posts with one
 *  solid footprint. Every part in the station paints / board material: +0 materials, textures, programs. */
export function s2Halt(k:Kit,st:{id:string},c:{tx:number;tz:number},nrm:{x:number;z:number},sg:number,top:number,v0:number,v1:number,P:(u:number,v:number,y:number)=>number[],ox:number,oz:number,g:G3[]){
 const [plat,footing,platSide,edge,plaster,timber,roof,ridge,cap,bench,lantern]=g,C=k.C,B=(q:G3,u:number,v:number,y:number,hl:number,hw:number,hh:number)=>{const a=P(u,v,0);q.box(a[0],y,a[2],c.tx,c.tz,hl,hw,hh);};
 const SU=-1.5,wb=v1-.25,wf=2.7,H=2.45;B(plaster,SU,wb,top+.1+(H-.1)/2,3,.07,(H-.1)/2);
 for(const u of [SU-2.9,SU+2.9])for(const v of [wf,wb-.12])B(timber,u,v,top+H/2,.07,.07,H/2);
 {const a=P(SU-3.4,wf-.6,top+H-.05),b=P(SU+3.4,wf-.6,top+H-.05),cc=P(SU+3.4,wb+.3,top+H+.35),d=P(SU-3.4,wb+.3,top+H+.35);
  roof.quad(a,b,cc,d,P(SU,(wf+wb)/2,top+1));roof.quad(a,d,cc,b,P(SU,(wf+wb)/2,top+H+3));ridge.beam(P(SU-3.45,wf-.6,top+H-.08),P(SU+3.45,wf-.6,top+H-.08),.06,true);}
 B(bench,SU,wb-.6,top+.6,1.3,.325,.04);B(bench,SU,wb-.6+.25,top+.91,1.3,.045,.225);for(const u of [SU-1.1,SU+1.1])B(timber,u,wb-.6,top+.28,.04,.26,.28);
 {const u=-9.5,v=v1-.7,a=P(u,v,0);B(timber,u,v,top+1.6,.06,.06,1.6);B(lantern,u,v,top+3.35,.16,.16,.2);B(cap,u,v,top+3.6,.12,.12,.03);
  k.lanterns.push({x:a[0],y:top+3.35,z:a[2],floor:top,wx:-nrm.x*sg,wz:-nrm.z*sg});k.solid({x:a[0],z:a[2],w:.3,d:.3});}
 /* Z1 (AUDIT-3 minor 8: the halts read unlit at night beside the stations' six lanterns): a second lantern hung under the shelter's
    roof by its back wall; it joins STATION_LANTERNS, so world.ts gives it the same halo, platform pool and wall pool as a station's
    (one instanced draw island-wide, the lantern paint's emissive): +0 lights / materials / programs / draws, +36 triangles a halt (lantern, cap, hanger) */
 {const v=wb-HALT_LAMP_BACK,a=P(SU,v,0),y=top+HALT_LAMP_Y;B(lantern,SU,v,y,.14,.14,.17);B(cap,SU,v,y+.2,.1,.1,.03);{const rh=top+H-.05+.4*(v-wf+.6)/(wb-wf+.9),y0=y+.23;B(timber,SU,v,(y0+rh)/2,.015,.015,(rh-y0)/2);}/* its hanger up to the roof's underside */k.lanterns.push({x:a[0],y,z:a[2],floor:top,wx:-nrm.x*sg,wz:-nrm.z*sg});}
 const row=k.stations.indexOf(st),r0=row*k.row/1024,r1=(row+1)*k.row/1024,K=k.k,sx0=Math.ceil(1024*K)/1024;
 const board=(u:number,v:number,y:number,w:number,h:number,face:number,uv:[number,number,number,number])=>{
  const geo=new k.T.PlaneGeometry(w,h),a=geo.getAttribute('uv') as Attr;for(let i=0;i<a.count;i++)a.setXY(i,uv[0]+a.getX(i)*(uv[2]-uv[0]),1-uv[3]+a.getY(i)*(uv[3]-uv[1]));
  const m=new k.T.Mesh(geo as never,k.boardMat as never),p=P(u,v,y);m.position.set(p[0],p[1],p[2]);m.rotation.y=Math.atan2(-nrm.x*sg*face,-nrm.z*sg*face);m.userData.train=true;m.userData.skipRoofObstacle=true;k.town.add(m as never);};
 /* polish2-P3 (audit A9: "Kick-about Sands' board is hard to read side-on"; the shelter's back a blank cream wall): the name board 1.4 x
    (HALT_BOARD) and a third face of the same atlas row on the shelter's back wall, facing the path; the three faces are ONE mesh (was two
    meshes for two faces: one draw fewer) */
 {const B=HALT_BOARD,quads:[number,number,number,number,number,number,[number,number,number,number]][]=[[10,v0+2.1,top+B.y,B.w,B.h,1,[0,r0,.5*K,r1]],[10,v0+2.14,top+B.y,B.w,B.h,-1,[.5*K,r0,K,r1]],
   [SU,wb+.07+B.backProud,top+B.backY,B.backW,B.backW*B.h/B.w,-1,[.5*K,r0,K,r1]]];
  const geo=new (k.T.PlaneGeometry as unknown as new(w:number,h:number,ws:number,hs:number)=>PlaneLike)(1,1,5,1),pos:number[]=[],nor:number[]=[],uvs:number[]=[],idx:number[]=[];
  quads.forEach(([u,v,y,w,h,face,uv],q)=>{const c0=P(u,v,y),th=Math.atan2(-nrm.x*sg*face,-nrm.z*sg*face),cs=Math.cos(th),sn=Math.sin(th);
   for(const [lx,ly,tu,tv] of [[-.5,-.5,0,0],[.5,-.5,1,0],[.5,.5,1,1],[-.5,.5,0,1]]){pos.push(c0[0]+lx*w*cs,c0[1]+ly*h,c0[2]-lx*w*sn);nor.push(sn,0,cs);uvs.push(uv[0]+tu*(uv[2]-uv[0]),1-uv[3]+tv*(uv[3]-uv[1]));}
   idx.push(q*4,q*4+1,q*4+2,q*4,q*4+2,q*4+3);});
  for(const [n,a] of [['position',pos],['normal',nor],['uv',uvs]] as const){const at=geo.getAttribute(n);at.array.set(a);at.needsUpdate=true;}geo.setIndex(idx);geo.computeBoundingSphere();
  const m=new k.T.Mesh(geo as never,k.boardMat as never);m.userData.train=true;m.userData.skipRoofObstacle=true;m.userData.s2HaltBoards=st.id;
  /* polish2-merge (P3 RED: the global pack +224 B): the merged mesh sits at the origin, so the batcher put it in cell 0:0 = the island-wide station-sign batch (a GLOBAL chunk); its own station's cell, as the two placed meshes were */
  {const c=P(10,v0+2.1,top+B.y);m.userData.batchCell=`${Math.floor(c[0]/50)}:${Math.floor(c[2]/50)}`;}k.town.add(m as never);}
 const sw=1.9,sh=sw*k.row/(1024-1024*sx0),sign=(st as {sign?:boolean}).sign;if(sign){board(7.2,v0+2.1,top+1.7,sw,sh,1,[sx0,r0,1,r1]);board(7.2,v0+2.14,top+1.7,sw,sh,-1,[sx0,r0,1,r1]);}
 const posts=new k.Geo();for(const [u,hw] of sign?[[10,HALT_BOARD.w/2+.07],[7.2,sw/2+.08]]:[[10,HALT_BOARD.w/2+.07]]){for(const s of [-1,1]){const a=P(u+s*hw,v0+2.12,0);posts.box(a[0],top+1.2,a[2],c.tx,c.tz,.06,.06,1.2);}
  const n=Math.ceil(hw*2/.5);for(let i=0;i<=n;i++){const a=P(u-hw+hw*2*i/n,v0+2.12,0);k.solid({x:a[0],z:a[2],w:.45,d:.45});k.feet.push(a[0],a[2]);}}
 for(let u=SU-2.9;u<=SU+2.91;u+=.58){const a=P(u,wb,0);k.solid({x:a[0],z:a[2],w:.6,d:.6});}/* overlapping tiles: no 0.2-0.64 m pocket between them (tests/obstacle-pockets) */for(const u of [SU-2.9,SU+2.9]){const a=P(u,wf,0);k.solid({x:a[0],z:a[2],w:.3,d:.3});}
 k.tris[st.id]=[...g,posts].reduce((t,q)=>t+q.p.length/9,0);
 const paint:[G3,string][]=[[plat,C.platform],[footing,C.footing],[platSide,C.platformSide],[edge,C.edge],[plaster,C.plaster],[timber,C.timber],[posts,C.timber],[roof,C.roof],[ridge,C.ridge],[cap,C.cap],[bench,k.lite?C.timber:C.bench]];
 for(const [q,col] of paint)k.emit(q,col,ox,oz);{const m=k.emit(lantern,C.lantern,ox,oz);if(m)k.lit(m as never,.42,'lantern');}
}
type PlaneLike={getAttribute(n:string):{array:Float32Array;needsUpdate:boolean};setIndex(i:number[]):void;computeBoundingSphere():void};
/** polish2-P3: a halt's name board (was 2.9 x 1 m at 1.95 m: 1.4 x) and its copy on the shelter's back wall (facing the path). */
/** Z1: the shelter lantern: m in front of the shelter's back wall, and its body centre over the platform top (above the bench, under the roof). */
export const HALT_LAMP_BACK=.45,HALT_LAMP_Y=2.15;
export const HALT_BOARD={w:4.06,h:1.4,y:2.05,backW:3.6,backY:1.45,backProud:.04} as const;
/** The paved links (S2_RAIL_LINKS): flat strips 3 cm over the ground in the platform paint (2 triangles each; 4 with a notch), each merged into its
 *  50 m cell's platform batch. */
export function s2Links(k:Kit){k.tris.links=0;for(const L of S2_RAIL_LINKS){const [x0,z0,x1,z1]=L,q=new k.Geo(),y=.03,inside=[(x0+x1)/2,-1,(z0+z1)/2],Q=s2LinkQuads(L);
 for(const P of Q)q.quad([P[0][0],y,P[0][1]],[P[1][0],y,P[1][1]],[P[2][0],y,P[2][1]],[P[3][0],y,P[3][1]],inside);k.tris.links+=Q.length*2;k.emit(q,k.C.platform,Math.round((x0+x1)/2),Math.round((z0+z1)/2));}}
/** RC-49b: a link's paving as convex quads (x, z; start left, far left, far right, start right). With a notch (L[7] = along from the start,
 *  L[8] = across, its sign picks the side: + = left) the far corner on that side is left open from (L[7], L[8]) out to the side and the
 *  end edges (a crossing gate's post stands in it): one quad on that side up to L[7], one over the rest up to the end edge. */
export function s2LinkQuads(L:S2Link):[number,number][][]{const [x0,z0,x1,z1,w,,,ta,sa]=L,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,h=w/2;
 const [a,b]=s2LinkEnd(L),S=(t:number,s:number):[number,number]=>[x0+ux*t-uz*s,z0+uz*t+ux*s];if(ta===undefined||sa===undefined)return [[S(0,h),a,b,S(0,-h)]];
 const sg=Math.sign(sa)||1,F=sg>0?a:b,G=sg>0?b:a,k=(sg*h-sa)/(2*sg*h)/* F -> G along the end edge */,E:[number,number]=[F[0]+(G[0]-F[0])*k,F[1]+(G[1]-F[1])*k];
 return sg>0?[[S(0,h),S(ta,h),S(ta,sa),S(0,sa)],[S(0,sa),E,b,S(0,-h)]]:[[S(0,sa),S(ta,sa),S(ta,-h),S(0,-h)],[S(0,h),a,E,S(0,sa)]];}
/** Z2: a link's far corners (left = +normal side, right): square across, or on the end edge (ex, ez) through (x1, z1). */
export function s2LinkEnd(L:S2Link):[[number,number],[number,number]]{const [x0,z0,x1,z1,w,ex,ez]=L,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz)||1,nx=-dz/l*w/2,nz=dx/l*w/2;
 if(ex===undefined||ez===undefined)return [[x1+nx,z1+nz],[x1-nx,z1-nz]];const hit=(sx:number,sz:number):[number,number]=>{const t=((x1-sx)*ez-(z1-sz)*ex)/(dx*ez-dz*ex);return [sx+dx*t,sz+dz*t];};return [hit(x0+nx,z0+nz),hit(x0-nx,z0-nz)];}
/** The board atlas (trainWorld.ts stationAtlas): a halt's "STADIUM SHUTTLE" sign in its row's free right part (x0 .. 1024). */
export function s2HaltSign(g:CanvasRenderingContext2D,y0:number,x0:number,H:number,sans:string){const W=1024-x0,cx=x0+W/2;
 g.fillStyle='#fbfaf4';g.fillRect(x0,y0,W,H);g.fillStyle='#2e8b57';g.fillRect(x0+4,y0+4,W-8,H-8);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';
 g.font=`800 30px ${sans}`;g.fillText('STADIUM',cx,y0+34,W-24);g.fillText('SHUTTLE ▶',cx,y0+68,W-24);g.font=`600 17px ${sans}`;g.fillText('Trams to the stadium',cx,y0+100,W-20);}
/** The line board's two lines with the switch on (all seven stops; S2_LAP / S2_TRAINS = 108 s). */
export const S2_LINE_TEXT=['North · Kick-about Sands · West Beach · Lily Pond · South · Summit Isle · Coral Cay','A train every 1 min 48 s · Free ride'] as const;
/** The seven switch-on platforms' centres on the line (pinned against trainTrack by tests/stadium2-railstops.cjs). */
export const S2_STATION_XZ:readonly (readonly [number,number])[]=[[166.5,-206],[-99.5,-204.3],[-403.2,-52.8],[-120.4,120.2],[160.5,223.2],[508.5,198.4],[587.8,-74.1]];
/** Town.tsx (fail closed): a friend riding is drawn in our train only when the platform they last stood at is one of ours. */
export const s2RiderOurs=(x:number,z:number)=>S2_STATION_XZ.some(([a,b])=>Math.abs(a-x)<26&&Math.abs(b-z)<26);
