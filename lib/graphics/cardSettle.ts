/**
 * calm-start (Dec 26 2026; `&lag_calm=0` or `&settle_ms=0` = as before): THE LAST PICTURES BEHIND THE CARD.
 * The card went after two pictures. The eight that followed took 70 to 150 ms each on a phone (the code of a picture runs for the first time, things draw for the first time), then it was smooth: the player
 * saw exactly those. Now the island goes on drawing behind the card until SETTLE_PICTURES pictures in a row came in time, SETTLE_MS at most: a phone that is ready loses 50 ms.
 * Pictures in time are no proof alone: the driver works 2 or 3 pictures behind the page. So none counts while something in view still waits for its program or its first draw (`waiting`: the people in the
 * street came a third of a second after the card, 117 ms in one picture; on a slow driver only what is ready and not drawn yet counts, its programs take too long), and the driver has to be done with the first of them (`fence`).
 * The driver needs its time for the first draws of the island's programs however they come, about SETTLE_DRAWS_MS from the first one on. Most often the card waits for programs meanwhile. When all of them were
 * ready before (a longer stay on the title), the first picture came at once and all those draws with it: 500 and 667 ms of frozen pictures after control in the 2 runs of 35 where it happened, 0 to 400 in the others.
 * Such a start may take longer, but only as long as the driver IS behind (`behind`, a fence right after the first picture): SETTLE_MS after it has caught up the card goes, also on a phone that never makes a
 * picture in time.
 * `sea`: a part of the first picture is still being made (the sea's floor, its swell and shore waves, lib/graphics/seaSurf.ts `busy`): SETTLE_SEA_MS more at most, and the pictures that draw it for the first
 * time are the card's too (the swell's program is asked for when its mesh is made: on the way back from a shop 0.4 s before it can be drawn). Without it the shore waves came 1.1 s after the card in one start of three.
 * And the limit counts pictures, not a standstill: the swell's first use waits behind all first draws of the island in ONE picture of 0.9 to 2 s; the whole limit ran out in it, the sea had had two turns (light stripes at the
 * horizon and the shore waves 1.2 and 1.7 s late in 2 of 27 starts). While the sea is being made a picture counts SETTLE_STILL_MS at most.
 */
export const SETTLE_STILL_MS=200,SETTLE_SEA_MS=600,SETTLE_MS=350,SETTLE_PICTURES=3,SETTLE_GAP_MS=40,SETTLE_DRAWS_MS=2000;
/** The longest wait. `since` = ms since the island was first drawn behind the card. */
export function settleMax(search:string,since=Infinity):number{const usual=Math.max(SETTLE_MS,SETTLE_DRAWS_MS-since);try{const v=new URLSearchParams(search).get('settle_ms');return v&&/^\d{1,4}$/.test(v)?+v:usual;}catch{return usual;}}
/** Asked once at the start of each picture, from the first one after which the card could go: true = let it go. */
type Fence={insert():void;busy():boolean;dispose():void}|null;
export function createSettle(max:number,now:()=>number=()=>performance.now(),fence:Fence=null,behind:Fence=null):(waiting?:boolean,sea?:boolean)=>boolean{let from=-1,last=0,good=0,caught=-1,fresh=0;
 return (waiting=false,sea=false)=>{const t=now();if(from<0){from=last=t;if(max>0)behind?.insert();return max<=0;}const still=sea?Math.max(0,t-last-SETTLE_STILL_MS):0;from+=still;if(caught>=0)caught+=still;if(caught<0&&!behind?.busy())caught=t;
  fresh=sea?SETTLE_PICTURES:waiting&&fresh?fresh:Math.max(0,fresh-1);const more=fresh?SETTLE_SEA_MS:0;if(waiting||sea||t-last>SETTLE_GAP_MS){good=0;fence?.dispose();}else if(++good===1)fence?.insert();last=t;
  const go=t-from>=max+more||caught>=0&&t-caught>=SETTLE_MS+more||good>=SETTLE_PICTURES&&!fence?.busy();if(go){fence?.dispose();behind?.dispose();}return go;};}
