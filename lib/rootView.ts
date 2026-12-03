/**
 * What /play shows (Oct 9 2026 at `/`; moved to /play on Nov 3 2026 when the feature tour became the home page): the title
 * screen (components/landing) or the game, at the same URL. /start no longer exists.
 *
 *  - Every visit and every reload shows the title screen, with its water-fill Play for a returning player (user, Oct 9 2026:
 *    the old loader must not show on a reload). The only reload that goes straight to the game is the game's own hand-off
 *    reload (a restored save: markPillReload → sessionStorage fi2-island-handoff, read here or already moved onto <html
 *    data-island-handoff> by the loader's boot script), which lands on the title's sea with the "Loading…" pill (Nov 5 2026; was tan).
 *  - Links the game itself makes also open the game: `?from=` (the Arcade / Konbini / Museum return, normally rewritten to
 *    /island-return before it gets here) and `?panel=` (Settings → About, e.g. the Stripe return of a donation made from the
 *    game, which opens in a new tab).
 *  - ROOT_VIEW_BOOT decides BEFORE first paint (an inline script at the top of app/play/page.tsx sets <html data-root-view>, which
 *    globals.css uses to show one of the two prerendered screens), so neither screen ever flashes. The page stays static.
 *  - On the client, components/root/RootSwitch.tsx reads the same rule (isInGame) and switches in place on enterGame().
 */
import {CRASH_BOOT,RESUME_BOOT} from './playSession';
import {MU_BOUNCE_BOOT} from './muCoop';
export const IN_GAME_KEY='fi2-in-game';
/** Query keys only the game's own links carry. */
export const GAME_QUERY_KEYS=['from','panel'] as const;
/** Oct 15 2026: only the game's own return trips open the game with `?from=`; any other value (a printed link's tag, e.g. the QR
 *  card's ?from=flyer, read once by the visit counter) shows the title screen like a bare `/`. Same list as next.config.mjs (GAME_FROM: old `/?from=` links redirect to /play). */
export const GAME_FROM=['arcade','konbini','museum','shop','e2e','resume'] as const;// 'resume' = straight back in after an unplanned reload (lib/playSession.ts, Nov 30 2026)// 'e2e' = the Playwright suite's straight-into-the-game link (tests/e2e/helpers.ts), Oct 16 2026
const gameQuery=(q:URLSearchParams)=>q.has('panel')||(GAME_FROM as readonly string[]).includes(q.get('from')||'');
export type RootView='landing'|'game';

/** Inline, pre-paint: <html data-root-view="game|landing">. Mirrors isInGame(). */
/* mem_unload (Dec 3 2026, lib/muCoop.ts): with ?mu_coop=1 a reload that already ran the game bounces first; the rest then runs on the page that stays. */
export const ROOT_VIEW_BOOT=MU_BOUNCE_BOOT+'if(!fiMB){'+CRASH_BOOT+RESUME_BOOT+`try{var g=!!document.documentElement.dataset.islandHandoff;try{g=g||!!sessionStorage.getItem('fi2-island-handoff')}catch(e){}if(!g){var q=new URLSearchParams(location.search);g=q.has('panel')||${JSON.stringify(GAME_FROM)}.indexOf(q.get('from')||'')>=0}document.documentElement.dataset.rootView=g?'game':'landing'}catch(e){}`+'}';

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
