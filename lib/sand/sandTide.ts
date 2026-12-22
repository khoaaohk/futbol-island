import {clearSpot,lastSeen,SAND_SAVE_KEY,type SandSpot} from './sandSpots';
/**
 * The tide (owner, Dec 22 2026: "reset the sand castle after about 5 minutes"): TIDE_MS after the player left a beach, the castle there is the
 * beach's own starting one again, on the island and in the building view. Never while building: the clock starts when the room closes. The
 * clock is kept with the save, so it runs on while the game is closed. A castle without a clock (an older save, the page closed while
 * building) gets one when the island opens.
 */
export const TIDE_MS=5*60_000,LEFT_KEY='fi2-sand-left',PROPS_KEY='fi2-sand-props-v1'/* = SAND_PROPS_KEY in sandProps.ts, not imported: the island does not need that file */;
const read=(key:string):Record<string,unknown>=>{try{const v=JSON.parse(localStorage.getItem(key)??'null');if(v&&typeof v==='object'&&!Array.isArray(v))return v;}catch{/* private mode, broken: none */}return {};};
const write=(key:string,v:Record<string,unknown>)=>{try{localStorage.setItem(key,JSON.stringify(v));}catch{/* full, private: this visit only */}};
/** This visit's clocks: they work without storage too. */
const left=new Map<string,number>();
/** The player leaves this beach now. */
export function leave(id:string,now=Date.now()){left.set(id,now);write(LEFT_KEY,{...read(LEFT_KEY),[id]:now});}
/** Once when the island opens: the clocks of earlier visits. */
export function openTide(now=Date.now()){const v=read(LEFT_KEY),saved=(read(SAND_SAVE_KEY).spots??{}) as Record<string,unknown>;
 for(const id of Object.keys(v)){const t=v[id];if(typeof t==='number'&&Number.isFinite(t))left.set(id,Math.min(t,now));}
 for(const id of Object.keys(saved))if(!left.has(id))leave(id,now);}
/** Five minutes gone since this beach was left? Then its castle, goal, ball and flags are forgotten. True = it has just been reset. */
export function washed(spot:SandSpot,now=Date.now()):boolean{const t=left.get(spot.id);if(t===undefined||now-t<TIDE_MS)return false;
 left.delete(spot.id);const v=read(LEFT_KEY);delete v[spot.id];write(LEFT_KEY,v);
 clearSpot(spot);lastSeen.delete(spot.id);const p=read(PROPS_KEY);if(p[spot.id]){delete p[spot.id];write(PROPS_KEY,p);}return true;}
