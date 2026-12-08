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
import {GAME_FROM} from './rootViewState';
export {IN_GAME_KEY,GAME_QUERY_KEYS,GAME_FROM,isInGame,rememberInGame,enterGame,subscribeRootView,rootViewSnapshot,type RootView} from './rootViewState';/* asset-stable2: the client state lives in lib/rootViewState.ts (no game imports) */

/** Inline, pre-paint: <html data-root-view="game|landing">. Mirrors isInGame(). */
/* mem_unload (Dec 3 2026, lib/muCoop.ts): with ?mu_coop=1 a reload that already ran the game bounces first; the rest then runs on the page that stays. */
export const ROOT_VIEW_BOOT=MU_BOUNCE_BOOT+'if(!fiMB){'+CRASH_BOOT+RESUME_BOOT+`try{var g=!!document.documentElement.dataset.islandHandoff;try{g=g||!!sessionStorage.getItem('fi2-island-handoff')}catch(e){}if(!g){var q=new URLSearchParams(location.search);g=q.has('panel')||${JSON.stringify(GAME_FROM)}.indexOf(q.get('from')||'')>=0}document.documentElement.dataset.rootView=g?'game':'landing'}catch(e){}`+'}';
