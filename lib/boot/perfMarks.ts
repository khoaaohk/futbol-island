/**
 * User Timing marks for the title screen → island hand-off (Oct 9 2026, preload pass). One `performance.mark` per step, a few
 * per visit, no observers: they cost nothing measurable and let a trace (or scratchpad/preload measurement scripts) split the tan
 * hold into chunk load, scene build, shader compile and first frame. Names: `fi:<step>`.
 */
import {beacon} from '@/lib/loadBeacon';
export function bootMark(name:string){beacon(name);try{performance.mark(`fi:${name}`);}catch{/* old Safari without User Timing L3 */}}
/** SPEED-1 (Dec 29 2026): one signal for every way the island's preparation behind the title can end without an island: the error's name
 *  and its words, without addresses (nothing of the player is in them). */
export function warmError(e:unknown){const x=e as {name?:string;message?:string}|null;
 bootMark(`warm:error ${x?.name??typeof e} ${x?.message??''}`.replace(/\S*:\/\/\S*|[^\w .:-]+/g,' ').replace(/ +/g,' ').trim().slice(0,60));}
