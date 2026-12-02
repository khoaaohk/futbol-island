/**
 * Rooms party (Dec 2 2026, _recovery-nov20/ROOMS-PARTY-HANDOFF.md): friends' characters inside the IN-PAGE rooms (switch `room_inpage`).
 * No switch of its own: on wherever a room opens in-page. `&room_party=0` (or `off`) turns it off for troubleshooting: an in-page room
 * then draws no friends and sends no room pose; the island runtime keeps its beat and says "in the <room>" (presence only, the in-page
 * behaviour before this change). The page's first read is kept (a later replaceState that drops the query does not flip it); never throws.
 * Pure and tiny (no connection, no three.js): the room pages import it statically.
 */
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
/** Pure: is the in-page room party on for this query string. */
export function inpagePartyAt(q:string):boolean{
 let v:string|null=null;try{v=new URLSearchParams(q).get('room_party');}catch{v=null;}
 return !(v==='0'||v==='off');
}
let first:boolean|null=null;
/** True unless the page was opened with `room_party=0`. `q`: test a given query string instead of the page's. */
export function inpagePartyOn(q?:string):boolean{
 if(q!==undefined)return inpagePartyAt(q);
 if(first===null){const on=inpagePartyAt(search());if(typeof window!=='undefined')first=on;return on;}
 return first;
}
