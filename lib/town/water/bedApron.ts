/**
 * The seabed's apron (`lag_bedapron`, Dec 22 2026; owner: "something wrong with the water with the orange color in the water").
 * The clear window's seabed sheet ends BED_MARGIN past the see-through rectangle (lag_seabed; without it at its own 232 m edge). A low
 * camera looks through the far water at a slant: with 4 m of depth and the camera 4 m up, the line of sight runs as far again under
 * the surface as it did above it, passed the sheet's end and met nothing, so the sky's background showed as a strip with a straight edge.
 * The apron is a shallow dish round the drawn cells: a flat ring at the open sea's floor depth, from just under the drawn border out to
 * APRON.reach, then a rim up to just under the surface. Every line of sight that enters the water over the drawn cells therefore ends
 * on the sheet or on the dish. It lives in the sheet's own geometry and program (12 vertices, 16 triangles, no draw call, no texture),
 * is written only when the drawn cells change, and is drawn after the opaque ocean frame, so only the pixels that used to be the hole
 * are shaded. Pure numbers here: tests/bed-apron.cjs shoots rays at it.
 */
export const APRON={inset:.5,sink:.02,reach:400,rim:24,top:.03,verts:12,tris:16} as const;
/** Triangles (local vertex numbers: 0-3 inner, 4-7 outer, 8-11 rim; each ring (x0,z0) (x1,z0) (x1,z1) (x0,z1)), facing up / inward. */
export const APRON_INDEX:readonly number[]=(()=>{const out:number[]=[];for(let r=0;r<2;r++)for(let k=0;k<4;k++){const a=r*4+k,b=r*4+(k+1)%4,c=b+4,d=a+4;out.push(a,b,c,a,c,d);}return out;})();
/** Writes the 12 vertices (x, y, z; y under the surface) round the drawn cells' border into `out` at vertex `at`. `floor` = the sheet's deepest y (> 0). */
export function writeApron(out:{[i:number]:number},at:number,x0:number,x1:number,z0:number,z1:number,floor:number){
 const A=APRON;let i=at*3;
 for(let r=0;r<3;r++){const g=r===0?-A.inset:r===1?A.reach:A.reach+A.rim,y=r===2?-A.top:-(floor+A.sink);
  for(let k=0;k<4;k++){out[i++]=k===0||k===3?x0-g:x1+g;out[i++]=y;out[i++]=k<2?z0-g:z1+g;}}
}
