// Which look is on, and nothing else: plain data files (groundPaint, elevation, coinQuest, seaFloor) ask here, so they never pull three.js in.
// comicLook.ts passes both on; code that needs the look's materials keeps importing from there.
/** The page's query string, or '' with no window / no location (Node test sandboxes with a stub window, server render).
 *  Every URL flag reader in the comic code goes through this, so a missing window, location or search reads as "off" and never throws. */
export function urlSearch():string{try{if(typeof window==='undefined'||!window||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
/** The comic look is the DEFAULT for everyone (owner, Nov 29 2026: "i want the comic for everyone") where the build says so:
 *  NEXT_PUBLIC_LOOK_DEFAULT=comic (next.config sets it on Vercel builds; a local dev server / build passes it by hand). There,
 *  `?look=classic` shows the shipped look (the way back, and the before / after). Without it (Node tests, local runs) the look
 *  is on only with `?look=comic`, as before, so every pinned shipped-look test is untouched. */
let COMIC_DEFAULT=false;try{COMIC_DEFAULT=process.env.NEXT_PUBLIC_LOOK_DEFAULT==='comic';}catch{/* a sandbox with no `process` (tests): off */}
let cached:boolean|null=null;
export function comicOn():boolean{
 if(typeof window==='undefined')return false;
 if(cached===null){try{const look=new URLSearchParams(urlSearch()).get('look');cached=look==='comic'||(COMIC_DEFAULT&&look!=='classic');}catch{cached=false;}}
 return cached;
}
