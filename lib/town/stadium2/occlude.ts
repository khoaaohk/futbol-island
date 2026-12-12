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
