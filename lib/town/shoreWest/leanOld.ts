// The older palms of the west side (West Beach, the north-west beach by the rails) lean out to the sea like the cliffs' (Khoa, Dec 31 2026: "make the palm trees lean more on the west side"; ?shore=1).
// Their feet, their heights and their crowns stay as they were: only the trunk is a sweep now and the crown hangs that much further out. The shape is made where every palm is made (world.ts palmParts, palmArt.ts), so with a
// ready-made island it is in the packs: AFTER A CHANGE OF THE TABLE THE SHORE'S BAKE (FI_SHORE=1) MUST RUN. What is solid is set at the end of the build, and only for a palm that is drawn leaning.
import {tiltOut} from '../palmTilt';
import {trunk} from './trunk';
import {OLD_LEANS} from './leanOld.data';
export type Lean={x:number;z:number;/** ground to crown */h:number;/** degrees off the plumb line */tilt:number;/** the way it leans, radians from +x to +z */to:number};
export const LEANS:readonly Lean[]=OLD_LEANS.split(';').filter(Boolean).map(r=>{const [x,z,h,tilt,to]=r.split(',').map(Number);return {x:x/100,z:z/100,h:h/100,tilt,to:to/57.2958};});
/** The lean of the palm that stands at (x, z), or nothing. */
export const leanAt=(x:number,z:number)=>LEANS.find(l=>Math.abs(l.x-x)<.06&&Math.abs(l.z-z)<.06);
/** West Beach's open sand (Khoa, Dec 31 2026: "keep it simple"): two old palms stood in it. */
const GONE=[[-415,-56],[-415.5,-32]];export const noPalm=(x:number,z:number)=>GONE.some(([a,b])=>Math.abs(a-x)<.06&&Math.abs(b-z)<.06);
export const hubOf=(l:Lean)=>{const d=l.h*tiltOut(l.tilt,1);return {x:l.x+Math.cos(l.to)*d,z:l.z+Math.sin(l.to)*d};};
/** What is solid of it, over ground at height y. */
export const solidOf=(l:Lean,y:number,ground:(x:number,z:number)=>number)=>{const c=Math.cos(l.to),s=Math.sin(l.to);return trunk({length:l.h} as never,k=>{const d=l.h*tiltOut(l.tilt,k);return [l.x+c*d,y+l.h*k,l.z+s*d];},k=>.14+.1*Math.pow(1-k,1.3),ground);};
type Row={x:number;z:number};type Town={obstacles:object[];roofObstacles:object[];assets:object[];propSpecs:{kind:string;min:{x:number;y:number;z:number};max:{x:number;y:number;z:number};pivot?:unknown}[]};
export function leanRecords(town:Town){let n=0;for(const l of LEANS){const hub=hubOf(l),near=(o:Row,r:number)=>Math.hypot(o.x-l.x,o.z-l.z)<r,rec=(town.assets as (Row&{kind:string;w:number;d:number;canopyHeight?:number;baseY?:number})[]).find(a=>a.kind==='palm'&&near(a,.1));if(!rec)continue;
  /* its own prop: its box spans foot and crown. A palm still drawn upright (an older bake) keeps its old records */
  const s=town.propSpecs.find(q=>q.kind==='palm'&&!q.pivot&&l.x>q.min.x-.1&&l.x<q.max.x+.1&&l.z>q.min.z-.1&&l.z<q.max.z+.1&&Math.hypot((q.min.x+q.max.x)/2-(l.x+hub.x)/2,(q.min.z+q.max.z)/2-(l.z+hub.z)/2)<2.2/* a big crown hangs to one side */&&(l.tilt<14/* too little to tell */||(q.min.x+q.max.x-2*l.x)*Math.cos(l.to)+(q.min.z+q.max.z-2*l.z)*Math.sin(l.to)>Math.hypot(hub.x-l.x,hub.z-l.z)*.5));if(!s)continue;
  const y=s.min.y+.35,sol=solidOf(l,y,()=>y),out=(town.obstacles as (Row&{trunk?:boolean;w:number})[]).findIndex(o=>o.w<1.2&&o.trunk&&near(o,.6));
  if(out>=0)town.obstacles.splice(out,1);town.obstacles.push(...sol.posts);town.roofObstacles.push(...sol.beams);s.pivot={x:l.x,y,z:l.z};
  Object.assign(rec,{x:hub.x,z:hub.z,w:2*Math.abs(hub.x-l.x)+.45,d:2*Math.abs(hub.z-l.z)+.45,canopyHeight:y+l.h,baseY:y});n++;}return n;}
