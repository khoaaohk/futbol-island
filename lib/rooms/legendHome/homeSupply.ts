import type {HomeStart} from './homeLayout';
import type {CollectKind} from './homeCollection';
/** THE ONE SEAM for a later story: a module may set these before the room is prepared (start spot, his first words, how full a shelf is). Empty now; nothing sets it, and the house never asks for a save beyond reading the finds. */
export type HomeSupply={start?:HomeStart;greeting?:string;found?:(kind:CollectKind,places:number)=>number|undefined};
export const homeSupply:HomeSupply={};
