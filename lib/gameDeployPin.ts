/**
 * The game keeps Vercel's Skew Protection for its own lazy chunks (Dec 5 2026, owner; next.config.mjs drops Next's site-wide `?dpl=`).
 *
 * Next 14.2 used to append `?dpl=<deployment id>` to EVERY script / style URL, so each release gave all ~340 asset URLs of the marketing
 * pages new addresses and Googlebot re-fetched them. That is off now. A game session is long, though: a release can go live while a
 * player is on the island, and a lazy game chunk fetched after that must still come from the deployment that served the page. Vercel
 * routes a request carrying `?dpl=<id>` to that deployment (vercel.com/docs/skew-protection, "How it works"; within the project's
 * Skew Protection maximum age). So once the game's loader is evaluated, webpack's chunk URL functions get the same suffix Next used to
 * add (node_modules/next/dist/client/app-webpack.js): lazy chunk JS (`u`), chunk CSS (`k`) and mini-css (`miniCssF`). The page's own
 * first scripts (in the HTML) stay without the query; components/root/chunkWave.ts builds its preload URLs with `u`, so they match.
 *
 * Only a Vercel deployment id (`dpl_…`, the build id next.config.mjs passes as NEXT_PUBLIC_BUILD_ID) turns it on: local builds and
 * commit-sha ids do nothing. Anything a pinned deployment cannot serve (older than the maximum age) still goes through
 * lib/retryImport.ts -> lib/buildUpdate.ts ("New update ready", resume after the reload).
 */
declare const __webpack_require__:{u?:(...a:unknown[])=>string;k?:(...a:unknown[])=>string;miniCssF?:(...a:unknown[])=>string;fiPinned?:string}|undefined;

export function deployPinSuffix(build:string):string{return /^dpl_[A-Za-z0-9]+$/.test(build)?`?dpl=${build}`:'';}

export function pinGameChunks(build:string=(typeof process!=='undefined'&&process.env.NEXT_PUBLIC_BUILD_ID)||''):boolean{
 const q=deployPinSuffix(build);
 try{
  /* browser only: on the server (prerender, SSR) the same `u` resolves require('./chunks/<id>.js'), which a query breaks */
  if(typeof window==='undefined')return false;
  if(!q||typeof __webpack_require__==='undefined'||!__webpack_require__||__webpack_require__.fiPinned)return false;
  const w=__webpack_require__;
  if(typeof w.u==='function'){const u=w.u;w.u=(...a)=>encodeURI(u(...a)+q);}
  if(typeof w.k==='function'){const k=w.k;w.k=(...a)=>k(...a)+q;}
  if(typeof w.miniCssF==='function'){const m=w.miniCssF;w.miniCssF=(...a)=>m(...a)+q;}
  w.fiPinned=q;return true;
 }catch{return false;}
}
