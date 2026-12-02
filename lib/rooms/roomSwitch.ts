/**
 * Rooms R2 switch (Dec 1 2026, _recovery-nov20/ROOMS-LOADING-PLAN-DEC1.md): `room_inpage`. DEFAULT ON for the comic look since
 * Dec 2 2026 (on for everyone; owner tested everything-on on an iPhone XS on live; shipped dark Dec 1).
 *   absent                  comic look (the default look): every allow-listed room opens INSIDE the island page, on the island's
 *                           renderer (no navigation, no return load); every other room keeps its page. Classic look (`?look=classic`):
 *                           every door navigates to its page as before (the in-page rooms are proven on the comic island only).
 *   &room_inpage=1          the allow-listed rooms in-page on any look (as before).
 *   &room_inpage=konbini    the same, naming the rooms (comma list; only allow-listed ids count).
 *   &room_inpage=0          every door navigates to its page, exactly as before (tests/rooms-inpage.cjs pins it).
 * The page's first read is kept (a later history.replaceState that drops the query does not flip it mid-session); never throws.
 */
export type InpageRoom='konbini'|'museum'|'shop'|'arcade';
/** Rooms that have an in-page module. R4 adds museum / shop, R5 the arcade room. */
export const ROOM_INPAGE_ALLOW:readonly InpageRoom[]=['konbini','museum','shop','arcade'];
let LOOK_COMIC=false;try{LOOK_COMIC=process.env.NEXT_PUBLIC_LOOK_DEFAULT==='comic';}catch{/* no process (tests): off */}
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
/** Pure: which rooms a query string turns on. */
export function roomsInpageAt(q:string):ReadonlySet<InpageRoom>{
 let v:string|null=null,look:string|null=null;try{const p=new URLSearchParams(q);v=p.get('room_inpage');look=p.get('look');}catch{v='0';}
 if(v===null||v===''){/* the default: on for the comic look (same rule as lib/graphics/comicLook.ts comicOn) */const comic=look==='comic'||(LOOK_COMIC&&look!=='classic');return comic?new Set(ROOM_INPAGE_ALLOW):new Set();}
 if(v==='0'||v==='off')return new Set();
 if(v==='1'||v==='on'||v==='all')return new Set(ROOM_INPAGE_ALLOW);
 return new Set(v.split(',').map(s=>s.trim()).filter((s):s is InpageRoom=>(ROOM_INPAGE_ALLOW as readonly string[]).includes(s)));
}
let first:ReadonlySet<InpageRoom>|null=null;
/** True when `room` opens in the island page. `q`: test a given query string instead of the page's. */
export function roomInpageOn(room:InpageRoom,q?:string):boolean{
 if(q!==undefined)return roomsInpageAt(q).has(room);
 if(!first){const s=roomsInpageAt(search());if(typeof window!=='undefined')first=s;return s.has(room);}
 return first.has(room);
}
