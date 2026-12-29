/**
 * The /play root view's client state (asset-stable2, Dec 8 2026; _recovery-nov20/ASSET-STABLE2-DEC8.md), split out of lib/rootView.ts
 * with NO imports: components/root/useRootView.ts (VisitTracker, on every marketing page) needs only this, while rootView.ts's
 * ROOT_VIEW_BOOT pulls the game's playSession / loadSwitches / muCoop boot scripts. lib/rootView.ts re-exports all of it (one state).
 */
export const IN_GAME_KEY='fi2-in-game';
/** Query keys only the game's own links carry. */
export const GAME_QUERY_KEYS=['from','panel'] as const;
/** Oct 15 2026: only the game's own return trips open the game with `?from=`; any other value (a printed link's tag, e.g. the QR
 *  card's ?from=flyer, read once by the visit counter) shows the title screen like a bare `/`. Same list as next.config.mjs (GAME_FROM: old `/?from=` links redirect to /play). */
export const GAME_FROM=['arcade','konbini','museum','shop','e2e','resume'] as const;// 'resume' = straight back in after an unplanned reload (lib/playSession.ts, Nov 30 2026)// 'e2e' = the Playwright suite's straight-into-the-game link (tests/e2e/helpers.ts), Oct 16 2026
/** The page opens straight in the game, with no title in front of it (a room's leave, a resume, ?panel=). */
export const gameQuery=(q:URLSearchParams)=>q.has('panel')||(GAME_FROM as readonly string[]).includes(q.get('from')||'');
export type RootView='landing'|'game';

/** Set when sessionStorage is unavailable (private modes that throw), so the switch still holds for this page's life. */
let entered=false;
const listeners=new Set<()=>void>();

export function isInGame(search:string=typeof location==='undefined'?'':location.search):boolean{
 if(entered)return true;
 if(typeof document!=='undefined'&&document.documentElement.dataset.islandHandoff)return true;
 try{return gameQuery(new URLSearchParams(search));}catch{return false;}
}
/** Remember that this tab is in the game (no re-render): Town calls it on mount; a restore calls it before its reload. */
export function rememberInGame(){try{sessionStorage.setItem(IN_GAME_KEY,'1');}catch{/* the in-memory flag covers this page */}}
/** Play: remember it and switch `/` to the game in place (RootSwitch re-renders synchronously). */
export function enterGame(){rememberInGame();entered=true;for(const f of [...listeners])f();}
export function subscribeRootView(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};}
export const rootViewSnapshot=():RootView=>isInGame()?'game':'landing';
