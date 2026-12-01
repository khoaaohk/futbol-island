/** pb5 (Dec 1 2026): tiny title -> loader signals for the packs-or-device choice (prebuiltIsland.ts). Kept apart from islandPacks.ts so
 *  the title bundle (components/root/islandPreload.ts) does not import the pack decoder. */
let playAt=0,pf:'none'|'requested'|'done'='none';
/** the Play pill was tapped (warmIsland 'play'). */
export const notePlayTap=()=>{if(!playAt)playAt=Date.now();};
export const playTapped=()=>playAt>0;
/** the title's pack prefetch: requested (starting / running) or done (finished, failed or cancelled). */
export const notePackPrefetch=(s:'requested'|'done')=>{pf=s;};
export const packPrefetchState=()=>pf;
/** release-2: the game is interactive (Town's first frame is up and the card gone): the device path's background prefetch waits for it. */
let interactive=false;const onI:(()=>void)[]=[];
export const noteInteractive=()=>{if(interactive)return;interactive=true;for(const f of onI.splice(0))try{f();}catch{}};
export const whenInteractive=(f:()=>void)=>{if(interactive)f();else onI.push(f);};
