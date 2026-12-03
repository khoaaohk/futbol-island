// mem_unload COOP test switch (Dec 3 2026, _recovery-nov20/MEM-UNLOAD-DEC2.md): next.config.mjs sends Cross-Origin-Opener-Policy
// on /play only when the URL has ?mu_coop=1 (DARK until a real iPhone ran it). The game's own rebuilt links back to /play (room exits
// through withComicQuery, the privacy page opened directly) carry it, so a phone test session keeps it on every return to the island.
/** next.config.mjs COOP_PLAY_FOR_EVERYONE (the flip): COOP on every /play, so the client half runs without the query too. */
export const MU_COOP_ALL=process.env.NEXT_PUBLIC_MU_COOP_ALL==='1';
export function muCoopOn():boolean{if(MU_COOP_ALL)return true;try{return new URLSearchParams(location.search).get('mu_coop')==='1';}catch{return false;}}
export function keepMuCoop(url:string):string{if(MU_COOP_ALL||!muCoopOn()||/[?&]mu_coop=/.test(url))return url;const h=url.indexOf('#'),base=h<0?url:url.slice(0,h),hash=h<0?'':url.slice(h);return `${base}${base.includes('?')?'&':'?'}mu_coop=1${hash}`;}
/**
 * The reload case (Dec 3 2026): COOP gives /play a fresh web process when it is entered from, or left for, another page, but NOT on a
 * same-URL reload (same browsing-context group: WebKit keeps the process, so the old game's JS heap can stay under the new load).
 * With ?mu_coop=1 (and not &mu_bounce=0), a RELOAD of /play in a tab that already ran the game bounces once through the tiny static
 * page public/mu-r.html (no COOP header): /play -> mu-r.html -> /play are two COOP switches = a fresh process. location.replace both
 * ways (no history entry). No loop: the page mu-r.html replaces back to is a 'navigate', not a 'reload', and a sessionStorage stamp
 * blocks a second bounce within 10 s. The rest of the pre-paint boot (crash marks, resume) is skipped on the page that bounces, so
 * it runs once, on the page that stays (lib/rootView.ts ROOT_VIEW_BOOT). Pre-paint, ES5.
 *
 * pagehide on a COOP leave (WebKit, measured Dec 3 2026, scripts/dev/mem/coop-check.cjs): when /play is left for a page in another
 * browsing-context group (a process swap), WebKit fires ONLY beforeunload in the old page: no pagehide, no hidden visibilitychange, no
 * unload. Every pagehide job (saves, the play marker's `left`, the load mark that the crash boot reads, the crash record, analytics,
 * the multiplayer leave) was skipped: the next /play counted a false "died" load (fi2-crash-v1=1). Chrome fires pagehide as usual. So
 * in WebKit with ?mu_coop=1, beforeunload dispatches ONE synthetic pagehide (persisted:false) to the page's own listeners, and a real
 * pagehide after it (a same-process leave such as a reload) is swallowed so the jobs run once; a restore (pageshow) re-arms it.
 */
export const MU_BOUNCE_PAGE='/mu-r.html',MU_BOUNCE_KEY='fi2-mu-bounce',MU_BOUNCE_GUARD_MS=10_000;
export const MU_BOUNCE_BOOT=`var fiMB=0;try{var mq=location.search;if(${MU_COOP_ALL?'true':'/[?&]mu_coop=1(&|$)/.test(mq)'}){if(!/[?&]mu_bounce=0(&|$)/.test(mq)){var mt='';try{mt=performance.getEntriesByType('navigation')[0].type}catch(e){}`
 +`var mS=sessionStorage,mb=Number(mS.getItem(${JSON.stringify(MU_BOUNCE_KEY)}))||0,mn=Date.now();`
 +`if(mt==='reload'&&!(mn>=mb&&mn-mb<${MU_BOUNCE_GUARD_MS})&&(mS.getItem('fi2-playing-v1')||mS.getItem('fi2-in-game'))){mS.setItem(${JSON.stringify(MU_BOUNCE_KEY)},String(mn));fiMB=1;location.replace(${JSON.stringify(MU_BOUNCE_PAGE)}+mq+location.hash)}}`
 +`if(!fiMB&&/AppleWebKit/.test(navigator.userAgent)&&!/Chrome\\//.test(navigator.userAgent)){var fiPH=0;`
 +`addEventListener('pagehide',function(e){if(e.isTrusted&&fiPH){fiPH=0;e.stopImmediatePropagation()}},true);addEventListener('pageshow',function(){fiPH=0});`
 +`addEventListener('beforeunload',function(e){if(e.defaultPrevented||fiPH)return;fiPH=1;try{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))}catch(x){fiPH=0}})}}}catch(e){}`;
