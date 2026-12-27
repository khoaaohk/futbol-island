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
 * NO LIMIT DECIDES ABOUT THE SEA. It is in every view. With limits the card went without it: in 2 of 27 starts on a quiet Mac (the limit ran out in ONE picture of 0.9 to 2 s: the swell's first use waits behind all first draws
 * of the island), in 8 of 11 beside other programs (light stripes at the horizon, the swell up to 3, the shore waves up to 3.8 s late). So the card stays while a part of it is being made, and then until one whole picture (`whole`:
 * everything essential in the last one had its own program) has drawn it. SETTLE_MADE_MS is for a real fault only: a picture counts SETTLE_STILL_MS at most in it, a driver that stands still for seconds is none.
 */
export const SETTLE_MADE_MS=6000,SETTLE_STILL_MS=200,SETTLE_SEA_MS=600,SETTLE_MS=350,SETTLE_PICTURES=3,SETTLE_GAP_MS=40,SETTLE_DRAWS_MS=2000;
/** The longest wait. `since` = ms since the island was first drawn behind the card. */
export function settleMax(search:string,since=Infinity):number{const usual=Math.max(SETTLE_MS,SETTLE_DRAWS_MS-since);try{const v=new URLSearchParams(search).get('settle_ms');return v&&/^\d{1,4}$/.test(v)?+v:usual;}catch{return usual;}}
/** Asked once at the start of each picture, from the first one after which the card could go: true = let it go. */
type Fence={insert():void;busy():boolean;dispose():void}|null;
export function createSettle(max:number,now:()=>number=()=>performance.now(),fence:Fence=null,behind:Fence=null,/** the sea was still being made when the island was first drawn */late=false):(waiting?:boolean,sea?:boolean,whole?:boolean)=>boolean{let from=-1,last=0,good=0,caught=-1,fresh=0,made=0,part=late?2:0/* of the sea: 2 = one is being made, 1 = the next whole picture draws the last of them, 0 = it is there */;
 return (waiting=false,sea=false,whole=true)=>{const t=now();part=sea?2:part===2?1:whole?0:part;if(from<0){from=last=t;if(max>0)behind?.insert();return max<=0;}if(part)made+=Math.min(t-last,SETTLE_STILL_MS);if(caught<0&&!behind?.busy())caught=t;
  fresh=sea?SETTLE_PICTURES:waiting&&fresh?fresh:Math.max(0,fresh-1);const more=fresh?SETTLE_SEA_MS:0;if(waiting||sea||t-last>SETTLE_GAP_MS){good=0;fence?.dispose();}else if(++good===1)fence?.insert();last=t;
  const go=(!part||made>=SETTLE_MADE_MS)&&(t-from>=max+more||caught>=0&&t-caught>=SETTLE_MS+more||good>=SETTLE_PICTURES&&!fence?.busy());if(go){fence?.dispose();behind?.dispose();}return go;};}
/** The card's watch, from `first` ms on. When no picture came since its last look (a driver that stands still, a browser that draws none), it has one drawn by hand, every WATCH_MS: what the card waits for gets drawn, and the rule
 *  above ends the wait. It lifts the card itself only after WATCH_MOST looks (a real fault). A hidden page: nothing, its pictures come when it is seen again. `on` false (`&lag_calm=0`): it lifts at its first look, as before. */
export const WATCH_MS=500,WATCH_MOST=20;
export function watchCard(c:{held():boolean;hidden():boolean;/** the time of the last picture */last():number;draw():void;lift():void},first:number,on=true,setT:(f:()=>void,ms:number)=>unknown=(f,ms)=>setTimeout(f,ms)){let seen=c.last(),n=0;
 const look=()=>{if(!c.held())return;if(!on||!c.hidden()&&n++>=WATCH_MOST){c.lift();return;}setT(look,WATCH_MS);if(!c.hidden()&&c.last()===seen)c.draw();seen=c.last();};setT(look,first);}
