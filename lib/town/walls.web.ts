import type {Walls} from './wallArt';
// Dec 25 2026: the client build's stand-in for walls.ts: empty until components/root/gameLoader.ts has loaded the walls' light (wallArt.ts), before the island's modules are read; `?lag_walls=0` = never.
export const WALLS:Walls={m:null};
export const wallsEnter=()=>import('./wallArt').then(m=>{m.own.w=WALLS;WALLS.m=m;},()=>{/* a failed download = the walls as they are without it */});
