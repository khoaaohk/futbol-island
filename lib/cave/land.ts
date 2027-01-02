// THE CAVE AS LAND (?cave=1). The hall lies under the headland: at one (x, z) there are two grounds. As with the Crossbar arch (shoreWest/index.ts `level`) ONE thing decides which: `here`, this page's one player is inside.
// Only then the shore's own words (`cove()`) answer for the cave: its floor is ground, its pool is water, the rock round it is a wall. Not inside, every question goes on to the shore as it was; without the switch this file is never fetched.
import type {Cove} from '../town/shoreHills/gate';
import {onNewLand,topAt} from '../town/shoreWest/index';
import {cutCliff} from './clipArch';
import {archU,archV,frontGround,PLAN,THROAT} from './cavePlan';
import {BLOCKS,blocked,FALLEN,shelf} from './shape';
import {CAVE_BOOK} from './caveBook';
import {setCave,type CaveOne} from './gate';
/** The height one walks at over the water line's metres: island y = w - .43, and the feet's height is .105 over what is drawn (shoreWest/mesh.ts DROP). */
export const WALK=-.43+.105;
/** At the pool's rim the water is as deep as at a beach .3 m out, and it gets deep quicker: over one's head from 1.3 m in. */
export const poolReach=(inset:number,steep=1.6)=>inset>0?.3+steep*inset:0;
/** ... at the Dressing Room the sand falls a metre and a half a metre, and there is little water to swim in. */
const reachAt=(x:number,z:number)=>PLAN.zone(x,z)==='water'?poolReach(PLAN.inset(x,z),3.2):/* over the shelf one wades a little further in */poolReach(PLAN.inset(x,z),1.6-.55*shelf(x,z));
export const IN_WATER=.15+WALK;
/** Before the arch, where the rock's foot sticks out of the sand, up to where one has left. */
const FRONT=-3.2;
type Kind='dry'|'wet'|'rock'|null;
function kind(x:number,z:number):Kind{if(x<-450||x>-335||z<-265||z>-138)return null;const k=PLAN.zone(x,z);if(k)return k==='pool'?blocked(x,z)>=0?'rock':'wet':k==='water'?'wet':'dry';const v=archV(x,z);if(v<=THROAT.from)return v>FRONT&&Math.abs(archU(x,z))<PLAN.arch.half&&onNewLand(x,z)?'dry':null;return PLAN.q(x,z)<1.6||onNewLand(x,z)&&topAt(x,z)>3?'rock':null;}
/** The walk height inside; NaN where the shore answers. */
export function caveGround(x:number,z:number){const k=kind(x,z);if(k==='wet')return IN_WATER;if(k!=='dry')return NaN;const g=PLAN.ground(x,z);return (g===g?g:frontGround(archU(x,z)))+WALK;}
export function enterCave(C:Cove):Cove{
 const hub:CaveOne={plan:PLAN,here:false,dry:null,wet:null,book:CAVE_BOOK,cut:cutCliff,land:(x,z)=>{if(!hub.here)return undefined;const k=kind(x,z);return k?k==='dry':undefined;},reach:(x,z)=>{if(!hub.here)return undefined;const k=kind(x,z);return k?k==='wet'?reachAt(x,z):0:undefined;}};
 setCave(hub);
 const at=(x:number,z:number)=>hub.here?kind(x,z):null,far=reachAt,W=C.WEST!;
 const ground=(f:(x:number,z:number)=>number)=>(x:number,z:number)=>{if(!hub.here)return f(x,z);const g=caveGround(x,z);return g===g?g:f(x,z);};
 const coveGround=ground(C.coveGround);
 return {...C,coveGround,drawn:(x,z)=>coveGround(x,z)-.1,
  onNewLand:(x,z)=>at(x,z)==='wet'?false:C.onNewLand(x,z),newLandDistance:(x,z)=>at(x,z)==='wet'?far(x,z):C.newLandDistance(x,z),
  standsOnHeadland:(x,z)=>{const k=at(x,z);return k?k==='dry':C.standsOnHeadland(x,z);},shelfLand:(x,z,d)=>{const k=at(x,z);return k?k==='wet'?far(x,z):0:C.shelfLand(x,z,d);},
  /* a stone in the pool is no wall to a swimmer, or one sticks to it: offRock lets one slide round */swimWallAt:(x,z)=>{const k=at(x,z);return k?k==='rock'&&PLAN.zone(x,z)!=='pool':C.swimWallAt(x,z);},offRock:(p,dt,y)=>{/* the large blocks that lie before the way in: round them, unless one is over them (gliding, or up on the cliff) */if(!hub.here&&y!==undefined&&y<2.2&&Math.abs(p.x+437)<14&&Math.abs(p.z+201)<9){const A=PLAN.arch,u=archU(p.x,p.z),v=archV(p.x,p.z);for(const b of FALLEN){const du=u-b[0],dv=v-b[1],d=Math.sqrt(du*du+dv*dv)||1e-3,r=b[2]*.86+.3;if(d<r&&y<b[3]+.5){const k=Math.min(r-d,Math.max(.08,4*dt))/d;p.x+=(A.ax*du+A.ix*dv)*k;p.z+=(A.az*du+A.iz*dv)*k;return true;}}}if(!at(p.x,p.z))return C.offRock(p,dt);/* against a stone or the boat in the pool, or up from below inside it: out, away from its middle */const b=PLAN.zone(p.x,p.z)==='pool'?blocked(p.x,p.z):-1;if(b<0)return false;const B=BLOCKS[b],dx=p.x-B[0],dz=p.z-B[1],d=Math.sqrt(dx*dx+dz*dz),deep=B[2]+.02-d,k=(deep<.3?deep:Math.min(deep,Math.max(.3,3*dt)))/(d||1);if(d<1e-3)p.x+=.01;else{p.x+=dx*k;p.z+=dz*k;}return true;},
  solidAt:(x,z,y,other)=>{const k=at(x,z);if(k==='dry'||k==='wet'){const r=PLAN.hallRoof(x,z);return r===r&&y>r-.43-.2;}return C.solidAt(x,z,y,other);},firm:(x,z)=>{const k=at(x,z);return k?k==='dry':C.firm(x,z);},
  WEST:{...W,groundFor:(x,z,h)=>{if(hub.here&&h<9){const g=caveGround(x,z);if(g===g)return g;}return W.groundFor(x,z,h);},
   decks:()=>(W.decks() as {contains(x:number,z:number):boolean;distance(x:number,z:number):number;heightAt(x:number,z:number):number}[]).map(d=>({...d,contains:(x:number,z:number)=>{const k=at(x,z);return k?k==='dry':d.contains(x,z);},distance:(x:number,z:number)=>at(x,z)==='wet'?far(x,z):d.distance(x,z),heightAt:ground(d.heightAt)})),
   regions:()=>(W.regions() as {ground(x:number,z:number):number}[]).map(r=>({...r,ground:ground(r.ground)}))}};}
/** Rock round the cave's mouth, for the walk and the lens (heights as drawn; NaN = open). */
export const cliffTop=(x:number,z:number)=>topAt(x,z);
