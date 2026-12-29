import type {TownDress} from './townDress';
// Dec 28 2026: the client build's stand-in for townDress.ts. The ready-made island already holds what this builder makes (roofLife.ts),
// so it is no part of the game's own download; only a device that builds the island itself fetches it (world.ts asks
// and waits; a failed download = plain roofs).
export const TOWN_DRESS:TownDress={m:null,wait:null,enter(){if(!this.m&&!this.wait)this.wait=import('./roofLife').then(r=>{this.m={buildRoofLife:r.buildRoofLife};},()=>{}).finally(()=>{this.wait=null;});}};
