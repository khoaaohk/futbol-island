/** The shared best keep-up streak (Jan 1 2027, moved out of ./konbiniBall.ts unchanged): the island's counter needs only this, not the store's ball. */
// ---- Per-player record (localStorage, versioned) -------------------------------------------------------------------------------
export const BALL_RECORD_KEY='fi2-konbini-ball-v1';
export type BallRecord={v:1;best:number;shotTip:boolean};
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
const store=():Store|null=>{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}};
export function readBallRecord(st:Store|null=store()):BallRecord{
 try{const raw=st?.getItem(BALL_RECORD_KEY);if(raw){const r=JSON.parse(raw);if(r&&r.v===1)return {v:1,best:Math.max(0,Math.floor(Number(r.best)||0)),shotTip:r.shotTip===true};}}catch{/* corrupt → fresh */}
 return {v:1,best:0,shotTip:false};}
function write(r:BallRecord,st:Store|null){try{st?.setItem(BALL_RECORD_KEY,JSON.stringify(r));}catch{/* private mode: the session still works */}}
/** A finished streak: saves it when it beats the best. */
export function recordStreak(n:number,st:Store|null=store()){const r=readBallRecord(st),newBest=n>r.best;if(newBest)write({...r,best:n},st);return {best:Math.max(r.best,n),newBest};}
/** The first-shot coaching tip shows once per player. Returns true the first time. */
export function takeShotTip(st:Store|null=store()){const r=readBallRecord(st);if(r.shotTip)return false;write({...r,shotTip:true},st);return true;}
