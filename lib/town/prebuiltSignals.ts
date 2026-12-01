/** pb5 (Dec 1 2026): tiny title -> loader signals for the packs-or-device choice (prebuiltIsland.ts). Kept apart from islandPacks.ts so
 *  the title bundle (components/root/islandPreload.ts) does not import the pack decoder. */
let playAt=0,pf:'none'|'requested'|'done'='none';
/** the Play pill was tapped (warmIsland 'play'). */
export const notePlayTap=()=>{if(!playAt)playAt=Date.now();};
export const playTapped=()=>playAt>0;
/** the title's pack prefetch: requested (starting / running) or done (finished, failed or cancelled). */
export const notePackPrefetch=(s:'requested'|'done')=>{pf=s;};
export const packPrefetchState=()=>pf;
/** release-2: a connection that says "device build" on its own, before any island request (Save-Data, 2g / 3g, a Network Information
 *  downlink under 6 Mbps: the same rules as islandPacks.ts choosePackPath, which would reject the packs anyway; below 6 Mbps nothing
 *  is ever prefetched, so the cache cannot be warm). Measured Slow 4G: waiting for current.json + manifest cost the device build ~4 s.
 *  Returns the reason, or null (no clear answer: ask the manifest). Never throws. */
export function connSaysDevice():string|null{try{const c=(navigator as unknown as {connection?:{effectiveType?:string;downlink?:number;saveData?:boolean}}).connection;if(!c)return null;
 if(c.saveData)return 'savedata';if(c.effectiveType&&/^(slow-2g|2g|3g)$/.test(c.effectiveType))return 'ect-'+c.effectiveType;
 if(typeof c.downlink==='number'&&c.downlink>0&&c.downlink<6)return 'downlink '+c.downlink;return null;}catch{return null;}}
/** release-2: the game is interactive (Town's first frame is up and the card gone): the device path's background prefetch waits for it. */
let interactive=false;const onI:(()=>void)[]=[];
export const noteInteractive=()=>{if(interactive)return;interactive=true;for(const f of onI.splice(0))try{f();}catch{}};
export const whenInteractive=(f:()=>void)=>{if(interactive)f();else onI.push(f);};
