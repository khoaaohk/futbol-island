// stadium-polish (Dec 11 2026): what the bowl's walls hide. Pure (no three.js).
// While the camera is INSIDE the outer wall and BELOW the rim parapet's top, a thing that lies wholly outside the wall and wholly
// below that top can only be seen through an opening in the wall (the six gates). Everything else outside is drawn for nothing
// (and drawn again into the shadow map). `s2WallHides` answers for one box; mount.ts hides the island's static chunk meshes by it.
export type S2Opening={/** the opening's middle on the wall line */x:number;z:number;/** unit vector along the wall */ax:number;az:number;/** half width (m) */half:number};
export type S2Box={x0:number;x1:number;z0:number;z1:number;/** the box's top (world y) */top:number};
const wrap=(a:number)=>{while(a>Math.PI)a-=2*Math.PI;while(a<=-Math.PI)a+=2*Math.PI;return a;};
/** Bearing margin on each side of an opening (rad, about 4 degrees) and the distance from an opening inside which nothing is hidden. */
export const S2_OCC={pad:.07,nearOpening:8,/** the camera must be this far under the horizon (m) */under:.3} as const;
/** True when the wall hides the box from a camera at (cx, cy, cz).
 *  `foot` = the bowl's footprint (centre + half sizes: the box must not touch it), `horizon` = the rim parapet's top (world y),
 *  `inside(x,z)` = the camera is within the outer wall. Conservative: any doubt = not hidden. */
export function s2WallHides(cx:number,cy:number,cz:number,b:S2Box,ops:readonly S2Opening[],foot:{x:number;z:number;halfX:number;halfZ:number},horizon:number,inside:(x:number,z:number)=>boolean):boolean{
 if(cy>horizon-S2_OCC.under||b.top>=horizon||!inside(cx,cz))return false;
 if(b.x1>foot.x-foot.halfX&&b.x0<foot.x+foot.halfX&&b.z1>foot.z-foot.halfZ&&b.z0<foot.z+foot.halfZ)return false;
 const ang=(x:number,z:number)=>Math.atan2(z-cz,x-cx),c=ang((b.x0+b.x1)/2,(b.z0+b.z1)/2);let lo=0,hi=0;
 for(const [x,z] of [[b.x0,b.z0],[b.x0,b.z1],[b.x1,b.z0],[b.x1,b.z1]]){const d=wrap(ang(x,z)-c);if(d<lo)lo=d;if(d>hi)hi=d;}
 for(const o of ops){if(Math.hypot(o.x-cx,o.z-cz)<o.half+S2_OCC.nearOpening)return false;
  const m=wrap(ang(o.x,o.z)-c),d1=wrap(ang(o.x-o.ax*o.half,o.z-o.az*o.half)-c-m),d2=wrap(ang(o.x+o.ax*o.half,o.z+o.az*o.half)-c-m),w0=m+Math.min(d1,d2)-S2_OCC.pad,w1=m+Math.max(d1,d2)+S2_OCC.pad;
  for(const k of [-1,0,1])if(w0+k*2*Math.PI<=hi&&w1+k*2*Math.PI>=lo)return false;}
 return true;}

export type S2TallBox={x:number;z:number;w:number;d:number;y0:number;y1:number};
/** Segment (a -> b) crosses the box? */
export function s2SegHitsBox(ax:number,ay:number,az:number,bx:number,by:number,bz:number,b:S2TallBox){
 let t0=0,t1=1;const lo=[b.x-b.w/2,b.y0,b.z-b.d/2],hi=[b.x+b.w/2,b.y1,b.z+b.d/2],A=[ax,ay,az],Dv=[bx-ax,by-ay,bz-az];
 for(let k=0;k<3;k++){if(Math.abs(Dv[k])<1e-9){if(A[k]<lo[k]||A[k]>hi[k])return false;continue;}let u=(lo[k]-A[k])/Dv[k],v=(hi[k]-A[k])/Dv[k];if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return false;}return true;}
/** The camera drop-out rule (mount.ts update): does this side's tall mesh drop for player p / camera c? `inWall(x,z)` = within the
 *  outer wall. stadium-fix13 (owner, 04:55 "stadium is see through" by Gate B): a player OUTSIDE the outer wall never drops a side: the
 *  tall boxes are axis-aligned round the rounded corners, so a player on the grass by a corner stood "in" the south / east boxes and the
 *  follow camera's line crossed them: the side meshes (with their corner wall panels) vanished. `legacy` = the rule before fix13 (tests). */
export function s2SideDrops(px:number,py:number,pz:number,cx:number,cy:number,cz:number,b:S2TallBox,o:{nearBowl:boolean;camUnder:boolean;midNow:boolean;inWall:(x:number,z:number)=>boolean;legacy?:boolean}){
 if(!o.nearBowl||!(py+.2<b.y0)||o.camUnder||o.midNow)return false;if(!o.legacy&&!o.inWall(px,pz))return false;
 const under=cy>b.y1&&py<b.y0&&Math.abs(px-b.x)<b.w/2&&Math.abs(pz-b.z)<b.d/2;
 return under||s2SegHitsBox(px,py+.7,pz,cx,cy,cz,b)||s2SegHitsBox(px,py+1.55,pz,cx,cy,cz,b);}
/** round3-R4 (audit #8, F-02: on the north rooftop the 27 m screen stood between the follow camera and the player: "you cannot see
 *  yourself"): does a big screen (its frame + legs as one box) stand between camera c and player p (the line to the hips or the head)?
 *  The player must be up at the rim (feet over `rimY`): from the pitch side / the stands the screen is the picture, never in the way. */
export function s2ScreenBlocks(px:number,py:number,pz:number,cx:number,cy:number,cz:number,b:S2TallBox,rimY:number){
 if(py<rimY)return false;return s2SegHitsBox(px,py+.7,pz,cx,cy,cz,b)||s2SegHitsBox(px,py+1.55,pz,cx,cy,cz,b);}
/** round3-finish2: where the screen rule may act. `behind` = the player's greatest distance from the screen's plane, `side` = past the
 *  frame's ends, `stand` = feet over `rimY` (standing on the rooftop / rim, never flying), `inBox` = the camera this close to the frame box. */
export const S2_SCREEN_RULE={behind:14,side:6,stand:4.5,inBox:.6} as const;
/** round3-finish2 (the floating back logo): the WHOLE decision for one big screen. True = hide the frame, the back logo, the picture and
 *  the score plane TOGETHER (mount.ts). Only (a) the camera inside the frame's box (the picture would be black from inside), or (b) a
 *  player STANDING on the rooftop / rim within `behind` m of the screen's plane and the camera on the screen's other side with the frame
 *  between them (F-02). Never for a flying player, never from the air, the plaza, the town, the perimeter, the globe or the train. */
export function s2ScreenHides(px:number,py:number,pz:number,cx:number,cy:number,cz:number,b:S2TallBox,rimY:number){const R=S2_SCREEN_RULE;
 if(Math.abs(cx-b.x)<b.w/2+R.inBox&&Math.abs(cz-b.z)<b.d/2+R.inBox&&cy>b.y0-R.inBox&&cy<b.y1+R.inBox)return true;
 if(py<rimY||py>rimY+R.stand||Math.abs(pz-b.z)>R.behind||Math.abs(px-b.x)>b.w/2+R.side)return false;
 if(Math.sign(cz-b.z)===Math.sign(pz-b.z))return false;return s2ScreenBlocks(px,py,pz,cx,cy,cz,b,rimY);}
