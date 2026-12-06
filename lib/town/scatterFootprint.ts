// Dec 6 2026 (benches2): seats that were turned or mirrored on Dec 6 (benches, the North Beach lounger sets) keep their OLD footprint
// for the seeded scatter passes (West Park trees and palms, the ground decals). Those passes draw from one random sequence and stop at
// a cap, so a seat collider that blocks one extra candidate re-seeds everything after it: turning a pond bench removed a park tree at
// (-214, -140) and re-rolled the west-beach palms; mirroring the loungers moved 86 pebbles island-wide. Collision still uses the real
// colliders; only the scatter reads these. Kept off the obstacle rows (a WeakMap), so the baked world data is unchanged by it.
// The old footprint is stored as an offset from the box, so a district's later shift() (which moves the box) moves it too.
export type Rect={x:number;z:number;w:number;d:number};
export type OldFootprint={dx:number;dz:number;w:number;d:number};
const OLD=new WeakMap<object,OldFootprint|null>();
/** Mark a collider: `old` = the footprint the scatter passes clear instead, as an offset from the box (null: they ignore this box). */
export function withScatterFootprint<O extends object>(o:O,old:OldFootprint|null):O{OLD.set(o,old);return o;}
/** The colliders as the scatter passes see them: marked boxes replaced by their old footprint (or dropped), the rest as they are. */
export function scatterRects<R extends Rect>(list:readonly R[]):(R|Rect)[]{
 const out:(R|Rect)[]=[];for(const o of list){if(!OLD.has(o)){out.push(o);continue;}const r=OLD.get(o);if(r)out.push({x:o.x+r.dx,z:o.z+r.dz,w:r.w,d:r.d});}return out;}
