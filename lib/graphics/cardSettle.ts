/**
 * calm-start (Dec 26 2026; `&lag_calm=0` or `&settle_ms=0` = as before): THE LAST PICTURES BEHIND THE CARD.
 * The card went after two pictures. The eight that followed took 70 to 150 ms each on a phone (the code of a picture runs for the first time, things draw for the first time), then it was smooth: the player
 * saw exactly those. Now the island goes on drawing behind the card until SETTLE_PICTURES pictures in a row came in time, SETTLE_MS at most: a phone that is ready loses 50 ms.
 */
export const SETTLE_MS=350,SETTLE_PICTURES=3,SETTLE_GAP_MS=40;
export function settleMax(search:string):number{try{const v=new URLSearchParams(search).get('settle_ms');return v&&/^\d{1,4}$/.test(v)?+v:SETTLE_MS;}catch{return SETTLE_MS;}}
/** Asked once at the start of each picture, from the first one after which the card could go: true = let it go. */
export function createSettle(max:number,now:()=>number=()=>performance.now()):()=>boolean{let from=-1,last=0,good=0;
 return ()=>{const t=now();if(from<0){from=last=t;return max<=0;}good=t-last<=SETTLE_GAP_MS?good+1:0;last=t;return good>=SETTLE_PICTURES||t-from>=max;};}
