// What the match buttons (components/LiveJoinHud.tsx) and the join runtime (liveJoinRuntime.ts) share. Its own file since Dec 29 2026:
// the buttons are in the first download, the runtime comes after it (liveJoinLazy.ts).
import type {SlotOption} from './liveJoin';

/** The picker's position list for the HUD's IslandSelect (components/LiveJoinHud.tsx SlotField); written only on taps. */
// One store per page on globalThis (not per module copy): after a dev hot reload Town's live runtime and the re-rendered HUD
// can hold different copies of this module, and a module-level store left the dropdown empty ("Choose", no rows).
type SlotStore={view:{options:SlotOption[];value:string};subs:Set<()=>void>};
/** Tap-and-drag on Shoot (owner Nov 4 2026): the HUD writes the drag (px from where the press started, y down) while the
 *  button holds the pointer; the runtime reads it to pick the corner. One store per page (dev hot reload, as above). */
type AimDrag={x:number;y:number;on:boolean};
export const joinAim:AimDrag=((globalThis as {__fi2JoinAim?:AimDrag}).__fi2JoinAim??={x:0,y:0,on:false});
const slotStore:SlotStore=((globalThis as {__fi2JoinSlots?:SlotStore}).__fi2JoinSlots??={view:{options:[],value:''},subs:new Set()});
export const joinSlots={get:()=>slotStore.view,subscribe(f:()=>void){slotStore.subs.add(f);return ()=>{slotStore.subs.delete(f);};}};
export const publishSlots=(options:SlotOption[],value:string)=>{slotStore.view={options,value};slotStore.subs.forEach(f=>f());};
