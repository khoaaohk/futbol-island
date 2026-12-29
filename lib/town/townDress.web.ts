import type {TownDress} from './townDress';
// Dec 28 2026: the client build's stand-in for townDress.ts. The ready-made island already holds what these builders make (roofLife.ts,
// lawnLife.ts), so they are no part of the game's own download; only a device that builds the island itself fetches them (world.ts asks
// and waits; a failed download = plain roofs and lawns).
export const TOWN_DRESS:TownDress={m:null,wait:null,enter(){if(!this.m&&!this.wait)this.wait=Promise.all([import('./roofLife'),import('./lawnLife')]).then(([r,l])=>{this.m={buildRoofLife:r.buildRoofLife,lawnLife:l.lawnLife};},()=>{}).finally(()=>{this.wait=null;});}};
