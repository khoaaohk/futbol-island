// rc-26 (Dec 7 2026): which colliders a walker climbs instead of walking round, shared by scripts/gen-pocket-bridges.cjs and
// tests/obstacle-pockets.cjs. A gap beside a stair tread / step / ramp piece is no pocket (the walker steps up onto the tread), and a
// pocket bridge joined to one made an inside corner on the Drip FC concourse (post -269.35,-57.85 + tread) where an eastbound walker stopped.
// Climbable = a collider flagged stepAccess / stepUp, or the plain collider twin of such a walk surface (zipline / school stairs), that is
// tread-sized (narrow side <= 1.2 m) and part of a flight: another step surface within 0.4 m at most one step (0.36 m) higher or lower, or
// itself at most one step off the ground. A lone high deck stays a wall.
const STEP=.36,NEAR=.4,TREAD_MAX=1.2;
function stepPieces(world,obstacles){
 const steps=(world.walkSurfaces||[]).filter(s=>(s.stepAccess||s.stepUp)&&s.height!=null);
 const same=(a,b)=>Math.abs(a.x-b.x)<1e-3&&Math.abs(a.z-b.z)<1e-3&&Math.abs(a.w-b.w)<1e-3&&Math.abs(a.d-b.d)<1e-3;
 const near=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+NEAR&&Math.abs(a.z-b.z)<(a.d+b.d)/2+NEAR;
 const flight=s=>Math.min(s.w,s.d)<=TREAD_MAX&&(s.height<=STEP||steps.some(t=>t!==s&&near(s,t)&&Math.abs(t.height-s.height)<=STEP+1e-6));
 const treads=steps.filter(flight);
 const surfaceOf=o=>(o.stepAccess||o.stepUp)&&o.height!=null?o:steps.find(s=>same(s,o));
 const climbable=o=>{if(o.pocket)return false;const s=surfaceOf(o);return !!s&&treads.includes(s);};
 /** a box [x0,x1]x[z0,z1] touching (within 0.05 m) any climbable tread */
 const touchesTread=(x0,x1,z0,z1)=>treads.some(s=>x0<s.x+s.w/2+.05&&x1>s.x-s.w/2-.05&&z0<s.z+s.d/2+.05&&z1>s.z-s.d/2-.05);
 return {treads,climbable,touchesTread};}
module.exports={stepPieces};
