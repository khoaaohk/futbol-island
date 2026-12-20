// CAM-FIX-6 (C; CAM-FIX-5 "not done"): CAMERA-ONLY boxes for the station name boards, the halts' shelters and the beach umbrellas.
// These pieces are baked into merged chunk meshes (no mesh of their own at run time) and their walking colliders are low (a board's
// feet are 0.45 m cells, the arm took them for a 1.1 m counter; a shelter's back wall 0.6 m tiles, the same; the umbrellas a 0.25 m
// pole), so the Behind you arm passed through a board, the shelter's back wall or its lean-to roof, and an umbrella's canopy.
// Derived at run time from the SAME data that built them (no hand-typed coordinates):
//  - the train obstacles (`train: true`, trainWorld.ts solid()): every 0.45 m cell is a board's foot (trainWorld.ts:512 the station name
//    + line boards; stadium2/railStops.ts:113 the halts' name board + Stadium Shuttle sign): a column from BOARD.floor to BOARD.top over
//    the ground there (the boards hang 1.35-2.75 m up);
//  - every run of 0.6 m train tiles is a halt shelter's back wall (railStops.ts:114, 2.45 m tall): a wall to SHELTER.top; its lean-to
//    roof (railStops.ts:85: from 0.3 m behind the wall to 0.6 m in front of the front posts, 0.5 m past each end, 2.4-2.8 m up) is laid
//    in ROOF.cell boxes between the wall and its two 0.3 m front posts (found as the train posts 1.8-3.4 m in front of the run);
//  - the beach umbrellas (world.assets kind 'beach-umbrella', world.ts:1491 / coralCayWorld.ts:322: a 2 m cone at 2.27-2.93 m): a
//    canopy box (roofs grid).
// Used ONLY by the camera's arm / lens rules (index.ts armCtx: the walls + roofs grids): never by walking or any collision. Pure.
export type PBox={x:number;z:number;w:number;d:number;floor?:number;top?:number};
type Ob={x:number;z:number;w:number;d:number;train?:boolean};
type Asset={kind:string;x:number;z:number;visualW?:number};
export const PROP_CAM={cell:{board:.45,shelter:.6,post:.3},board:{pad:.08,floor:1,top:2.9},shelter:{pad:.04,top:2.5},
 roof:{floor:2.3,top:2.95,back:.35,front:.65,side:.5,cell:1,postMin:1.8,postMax:3.4},umbrella:{half:1.7,floor:2.2,top:3}} as const;
const is=(o:Ob,s:number)=>!!o.train&&Math.abs(o.w-s)<.01&&Math.abs(o.d-s)<.01;
type Run={cells:Ob[];ax:number;az:number;bx:number;bz:number;len:number;dx:number;dz:number};
/** Runs of equal cells (neighbours <= `gap` m apart): the board's feet, a shelter's wall. Its two farthest cells are the ends. */
export function cellRuns(cells:readonly Ob[],gap:number):Run[]{const seen=new Set<Ob>(),out:Run[]=[];
 for(const first of cells){if(seen.has(first))continue;const run:Ob[]=[first];seen.add(first);
  for(let i=0;i<run.length;i++)for(const t of cells)if(!seen.has(t)&&Math.hypot(t.x-run[i].x,t.z-run[i].z)<=gap){seen.add(t);run.push(t);}
  let a=run[0],b=run[0],m=0;for(const p of run)for(const q of run){const d=Math.hypot(p.x-q.x,p.z-q.z);if(d>m){m=d;a=p;b=q;}}
  out.push({cells:run,ax:a.x,az:a.z,bx:b.x,bz:b.z,len:m,dx:m?(b.x-a.x)/m:1,dz:m?(b.z-a.z)/m:0});}
 return out;}
/** A run as boxes along it, PIECE m long at most (the arm takes a box <= 1 m both ways for a see-through pole: the cells alone were). */
const PIECE=1.5;
function along(r:Run,half:number,floor:number,top:number,out:PBox[]){const n=Math.max(1,Math.ceil(r.len/PIECE));
 for(let i=0;i<n;i++){const t0=r.len*i/n,t1=r.len*(i+1)/n,x0=r.ax+r.dx*t0,z0=r.az+r.dz*t0,x1=r.ax+r.dx*t1,z1=r.az+r.dz*t1;
  out.push({x:(x0+x1)/2,z:(z0+z1)/2,w:Math.abs(x1-x0)+2*half,d:Math.abs(z1-z0)+2*half,floor,top});}}
/** `ground(x, z)`: the walkable surface there (platform / sand), m. Returns the walls + roofs boxes for the camera. */
export function propCamBoxes(obs:readonly Ob[],assets:readonly Asset[],ground:(x:number,z:number)=>number){
 const walls:PBox[]=[],roofs:PBox[]=[],B=PROP_CAM.board,S=PROP_CAM.shelter,R=PROP_CAM.roof,U=PROP_CAM.umbrella;
 const feet:Ob[]=[],tiles:Ob[]=[],posts:Ob[]=[];
 for(const o of obs){if(is(o,PROP_CAM.cell.board))feet.push(o);else if(is(o,PROP_CAM.cell.shelter))tiles.push(o);else if(is(o,PROP_CAM.cell.post))posts.push(o);}
 for(const r of cellRuns(feet,.7)){const y=ground((r.ax+r.bx)/2,(r.az+r.bz)/2);along(r,PROP_CAM.cell.board/2+B.pad,y+B.floor,y+B.top,walls);}
 // the shelters: runs of tiles
 for(const r of cellRuns(tiles,.8)){if(r.cells.length<3)continue;
  const cx=(r.ax+r.bx)/2,cz=(r.az+r.bz)/2,dx=r.dx,dz=r.dz,nx=-dz,nz=dx,half=r.len/2;
  // the front posts: train posts 1.8-3.4 m to one side of the wall, within its length
  let side=0,dist=0,n=0;for(const p of posts){const s=(p.x-cx)*nx+(p.z-cz)*nz,t=(p.x-cx)*dx+(p.z-cz)*dz;if(Math.abs(s)>=R.postMin&&Math.abs(s)<=R.postMax&&Math.abs(t)<=half+.6){if(!side)side=Math.sign(s);if(Math.sign(s)===side){dist+=Math.abs(s);n++;}}}
  // the platform's height: just in front of the roof's edge (the roof itself may be a landable deck)
  const y=side?ground(cx+nx*side*(dist/n+R.front+.5),cz+nz*side*(dist/n+R.front+.5)):ground(cx,cz);
  along(r,PROP_CAM.cell.shelter/2+S.pad,y-.5,y+S.top,walls);
  if(!side)continue;
  const f=dist/n,s0=-R.back,s1=f+R.front,t0=-half-R.side,t1=half+R.side,c=R.cell;
  for(let s=s0+c/2;s<s1+c/2-1e-6;s+=c)for(let t=t0+c/2;t<t1+c/2-1e-6;t+=c){const ss=Math.min(s,s1-c/2),tt=Math.min(t,t1-c/2);
   roofs.push({x:cx+dx*tt+nx*side*ss,z:cz+dz*tt+nz*side*ss,w:c*1.05,d:c*1.05,floor:y+R.floor,top:y+R.top});}}
 for(const u of assets){if(u.kind!=='beach-umbrella')continue;const y=ground(u.x,u.z),h=U.half*((u.visualW??4.2)/4.2);roofs.push({x:u.x,z:u.z,w:2*h,d:2*h,floor:y+U.floor,top:y+U.top});}
 return {walls,roofs};}
/** CAM-FIX-7 (2; audit R2: after "Get off" at West Beach the Behind you lens stood on the far side of the track and looked THROUGH the
 *  standing train: the cars are moving instanced meshes with no box in the arm's grids, and `vehicle` only tests the lens point): a car
 *  as camera boxes. Numbers copied from lib/town/trainCarModel.ts (HALF_W 1.4, ROOF_TOP 3.75 over the car's origin = the rail top) and
 *  trainSchedule.ts (CAR_LENGTH 12, CAR_GAP 0.4), not imported (first-load modules; pinned by tests/camviews-fix7.cjs). The car is laid in
 *  `piece` m slices along its own axis, each slice's axis box (on a diagonal line a slice's box overshoots the real side by <= 0.3 m). */
export const CAR_CAM={half:1.4,len:12,gap:.4,piece:.4,floor:-.3,top:3.85} as const;
export type CarBox=PBox&{name:string;ux:number;uz:number;/** CAM-4: the train is moving */mv?:boolean};
/** Car centre (cx, cy = its rail-top origin, cz), unit axis (ux, uz) along it: its slices appended to `out`. Allocation per slice only. */
export function carPieces(cx:number,cy:number,cz:number,ux:number,uz:number,out:CarBox[]){const n=Math.ceil(CAR_CAM.len/CAR_CAM.piece-1e-9),p=CAR_CAM.len/n/2,ax=Math.abs(ux),az=Math.abs(uz),hw=CAR_CAM.half;
 for(let i=0;i<n;i++){const t=-CAR_CAM.len/2+(2*i+1)*p;out.push({name:'train-car',x:cx+ux*t,z:cz+uz*t,w:2*(ax*p+az*hw),d:2*(az*p+ax*hw),floor:cy+CAR_CAM.floor,top:cy+CAR_CAM.top,ux,uz});}}
/** The axis (unit, either sign) of the car nearest (x, z) within `r` m, or null: a platform's long axis while a train stands at it. */
export function carAxis(cars:readonly CarBox[],x:number,z:number,r:number):{x:number;z:number}|null{let best=r,o:CarBox|null=null;
 for(const c of cars){const d=Math.hypot(Math.max(0,Math.abs(x-c.x)-c.w/2),Math.max(0,Math.abs(z-c.z)-c.d/2));if(d<best){best=d;o=c;}}return o?{x:o.ux,z:o.uz}:null;}
/** CAM-FIX-7 (4): a vending machine's REAL volume for the camera (graphics/vendingMachines.ts entries[].box, the cabinet's world bounds):
 *  its walking obstacle has no height, so the arm took a 2.8 m cabinet for a 1.1 m counter (the High School roof machine, (135, 8), hid
 *  the walker in Behind you). */
export function vendingCamBoxes(entries:readonly {box?:{min:{x:number;y:number;z:number};max:{x:number;y:number;z:number}}}[]):PBox[]{const out:PBox[]=[];
 for(const e of entries){const b=e.box;if(!b||!(b.max.x>b.min.x))continue;out.push({x:(b.min.x+b.max.x)/2,z:(b.min.z+b.max.z)/2,w:b.max.x-b.min.x,d:b.max.z-b.min.z,floor:b.min.y,top:b.max.y,name:'vending'} as PBox);}
 return out;}
/** CAM-FIX-7 (1; South station: the walker on the platform stood INSIDE the house's camera box, every lens spot round them illegal): the
 *  station houses' CAM_BOXES (index.ts) cover the hip roof's whole footprint from the ground, eaves included (trainCamClear.ts: the eaves
 *  ROOF_ED 1.25 m past the house, ROOF_Y0 3.04 m over the platform), so the platform under the eaves was "inside a wall". Split: the house
 *  itself (the train obstacle >= 2 m both ways inside the box: the walls the walker cannot enter) stays solid to the top; the rest of
 *  the box is roof from EAVE_FLOOR m over the box's floor (-0.45 = the bed: + 0.45 + 0.55 platform + 3.04 - 0.15). Other boxes unchanged. */
export const EAVE_FLOOR=3.9;
export function splitEaves<B extends PBox>(boxes:readonly B[],obs:readonly Ob[]):{walls:B[];roofs:B[]}{const walls:B[]=[],roofs:B[]=[];
 for(const b of boxes){const h=(b as {name?:string}).name?null:obs.find(o=>o.train&&Math.min(o.w,o.d)>=2&&Math.abs(o.x-b.x)+o.w/2<=b.w/2+.01&&Math.abs(o.z-b.z)+o.d/2<=b.d/2+.01&&(o.w<b.w-.5||o.d<b.d-.5));
  if(!h){walls.push(b);continue;}walls.push({...b,x:h.x,z:h.z,w:h.w,d:h.d});roofs.push({...b,floor:(b.floor??0)+EAVE_FLOOR});}
 return {walls,roofs};}
