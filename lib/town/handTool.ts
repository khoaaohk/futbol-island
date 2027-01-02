/**
 * Fishing anywhere and digging, one button (owner, Jan 1 2027, after playing: "We should only have the shovel option near a dig spot. Fishing will be anywhere
 * near the water" and "Don't need to choose. Keep it simpler").
 * One small store both halves read: fishing anywhere (lib/town/fishing/handsTown.ts) and digging (lib/town/digging/). No three.js, no DOM, nothing saved.
 *  - Town tells it a few times a second what works where the player stands (setReach); `offer()` is the one thing the button shows: the shovel beside a mark,
 *    else the pole by the water, else nothing. Beside a mark on the beach the shovel wins: a mark is small and rare, the water is everywhere.
 *  - `use()` is the whole button: takes that tool and casts / digs at once. The half that owns the tool listens with onUse and sets busy while it runs;
 *    when it is done (or could not begin) the tool goes away by itself.
 * Switch: `?hands=1` = on, `?hands=0` = off, without either newIsland.ts decides; off, no button and every stall as before.
 */
import {newIsland} from '../newIsland';
export type HandTool='rod'|'shovel';
export type Reach={rod:boolean;shovel:boolean};
export type HandView={tool:HandTool|null;reach:Reach;busy:boolean};
export const handsWanted=(q:string)=>newIsland(q,'hands');
export const offer=(v:HandView):HandTool|null=>v.busy?null:v.reach.shovel?'shovel':v.reach.rod?'rod':null;
export function createHandTool(){
 let v:HandView={tool:null,reach:{rod:false,shovel:false},busy:false};const subs=new Set<()=>void>(),uses=new Set<(t:HandTool)=>void>();
 const put=(n:Partial<HandView>)=>{v={...v,...n};subs.forEach(f=>f());};
 return{
  view:()=>v,subscribe(f:()=>void){subs.add(f);return()=>{subs.delete(f);};},
  /** Called often: tells nobody unless something changed. */
  setReach(r:Reach){if(r.rod!==v.reach.rod||r.shovel!==v.reach.shovel)put({reach:{rod:r.rod,shovel:r.shovel}});},
  /** A cast is out or a dig runs. Done: the hands are empty again. */
  setBusy(b:boolean){if(b!==v.busy)put(b?{busy:true}:{busy:false,tool:null});},
  use(){const t=offer(v);if(!t)return false;put({tool:t});uses.forEach(f=>f(t));if(!v.busy&&v.tool)put({tool:null});return true;},
  onUse(f:(t:HandTool)=>void){uses.add(f);return()=>{uses.delete(f);};},
 };}
export type HandToolStore=ReturnType<typeof createHandTool>;
let one:HandToolStore|null=null;
export const handTool=()=>one??=createHandTool();
