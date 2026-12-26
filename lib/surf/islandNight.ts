/** SURF-ISLE (Dec 23 2026): the time of day where island and surf meet. The surf's own colours and lamps are surfLight.ts and rideHost.ts. */
import {HORIZON,type SurfSky} from './surfLight';
export type IslandTime=SurfSky;
/** The foam in the seam of the opening water. */
export const RIM:Record<IslandTime,string>={day:'#ffffff',sunset:'#ffe9d6',night:'#8fa6d8'};
/** How the island's picture changes when the time is switched while it stands there: the change of the horizon's own colour. */
export function horizonShift(from:IslandTime,to:IslandTime):[number,number,number]{const h=(t:IslandTime)=>{const c=parseInt(HORIZON[t].slice(1),16);return[c>>16&255,c>>8&255,c&255];},a=h(from),b=h(to);return[0,1,2].map(i=>Math.min(2.2,b[i]/a[i])) as [number,number,number];}
