import {conductor,inTurns} from '../conductor';
/**
 * calm-start (Dec 26 2026; `&lag_calm=0` = as before): a preparation that is broken off (the player walked on) ran the rest of the build in one go, because only the finished scene knows how to free what it made: 124 to 233 ms. Now it is worked off in turns too;
 * the next room waits for it (one room at a time), and hurries it.
 */
type Build=Iterator<unknown,{dispose():void},void>;
let ending:Promise<void>|null=null,wanted=false;
/** Run a broken-off build to its end and free it. */
export function finishRoom(g:Build){
 const rest=()=>{for(;;){const q=g.next();if(q.done){q.value.dispose();return;}}};if(!conductor.on){rest();return;}
 const mine=inTurns('room-end',{next(){const q=g.next();if(q.done)q.value.dispose();return q;}},{rank:5,now:()=>wanted?12:0}).then(done=>{if(!done)rest();}).catch(()=>{/* its build threw: nothing more to free */});
 const all:Promise<void>=Promise.all([ending,mine]).then(()=>{if(ending===all){ending=null;wanted=false;}});ending=all;}
/** The broken-off build that is still being freed (null: none); asking hurries it. */
export function roomEnding():Promise<void>|null{if(ending)wanted=true;return ending;}
