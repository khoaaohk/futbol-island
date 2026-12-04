import type {RoomPhase} from './roomHost';
/**
 * warm-miss part 2 (lag_warmmiss, Dec 3 2026; _recovery-nov20/WARM-MISS-DEC3.md PART 2): the Arcade ROOM's ~22 programs (its comic room
 * look, tone mapping 0: keys the island never makes) were linked at the door (a real iPhone 13 Pro Max froze 2.6 s arriving cold).
 * With the switch, once the load warm has nothing left (all tiers) and the player has been playing a while, the room is prepared ONCE in
 * the background through the same host path as the door (idle slices, the warm queue's one-program-per-frame job on lag_warm devices),
 * then released by the usual proximity rule when the player is not near it. lag_roomkeep (default ON) keeps the programs a preparation
 * links, so the door's later prepare acquires them by key: `room:load arcade:main` links 0 programs. Memory: one room build at a time,
 * freed at the release (the same bytes a door visit holds). Pure (Node tests: tests/warm-miss.cjs).
 */
/** Rooms warmed in the background, in order (the Arcade first: the cold-arrival freeze; others can join at a lower tier later). */
export const ROOM_WARM_KEYS:readonly string[]=['arcade:main'];
/** Play time (from the first proximity tick) before a background room warm may start: after the first tour's busiest seconds. */
export const ROOM_WARM_AFTER_MS=8000;
export type RoomWarmState={on:boolean;sinceStartMs:number;lwPending:number;phase:RoomPhase;want:string|null;blocked:boolean;done:ReadonlySet<string>;keys?:readonly string[]};
/** The room to warm now, or null (switch off, too early, the load warm still busy, the host busy, a door wanted, blocked, all done). */
export function roomWarmNext(s:RoomWarmState):string|null{
 if(!s.on||s.blocked||s.sinceStartMs<ROOM_WARM_AFTER_MS||s.lwPending>0||s.phase!=='idle'||s.want!==null)return null;
 for(const k of s.keys??ROOM_WARM_KEYS)if(!s.done.has(k))return k;
 return null;
}
/** While the warm's own preparation runs, the proximity rule must not release it as 'far' (it was never near). */
export function roomWarmHolds(warming:string|null,key:string|null,phase:RoomPhase,want:string|null):boolean{
 return !!warming&&key===warming&&(phase==='loading'||phase==='preparing')&&(want===null||want===warming);
}
