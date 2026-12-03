// mem_unload COOP test switch (Dec 3 2026, _recovery-nov20/MEM-UNLOAD-DEC2.md): next.config.mjs sends Cross-Origin-Opener-Policy
// on /play only when the URL has ?mu_coop=1 (DARK until a real iPhone ran it). The game's own rebuilt links back to /play (room exits
// through withComicQuery, the privacy page opened directly) carry it, so a phone test session keeps it on every return to the island.
export function muCoopOn():boolean{try{return new URLSearchParams(location.search).get('mu_coop')==='1';}catch{return false;}}
export function keepMuCoop(url:string):string{if(!muCoopOn()||/[?&]mu_coop=/.test(url))return url;const h=url.indexOf('#'),base=h<0?url:url.slice(0,h),hash=h<0?'':url.slice(h);return `${base}${base.includes('?')?'&':'?'}mu_coop=1${hash}`;}
/**
 * The reload case (Dec 3 2026): COOP gives /play a fresh web process when it is entered from, or left for, another page, but NOT on a
 * same-URL reload (same browsing-context group: WebKit keeps the process, so the old game's JS heap can stay under the new load).
 * With ?mu_coop=1 (and not &mu_bounce=0), a RELOAD of /play in a tab that already ran the game bounces once through the tiny static
 * page public/mu-r.html (no COOP header): /play -> mu-r.html -> /play are two COOP switches = a fresh process. location.replace both
 * ways (no history entry). No loop: the page mu-r.html replaces back to is a 'navigate', not a 'reload', and a sessionStorage stamp
 * blocks a second bounce within 10 s. The rest of the pre-paint boot (crash marks, resume) is skipped on the page that bounces, so
 * it runs once, on the page that stays (lib/rootView.ts ROOT_VIEW_BOOT). Pre-paint, ES5.
 */
export const MU_BOUNCE_PAGE='/mu-r.html',MU_BOUNCE_KEY='fi2-mu-bounce',MU_BOUNCE_GUARD_MS=10_000;
export const MU_BOUNCE_BOOT=`var fiMB=0;try{var mq=location.search;if(/[?&]mu_coop=1(&|$)/.test(mq)&&!/[?&]mu_bounce=0(&|$)/.test(mq)){var mt='';try{mt=performance.getEntriesByType('navigation')[0].type}catch(e){}`
 +`var mS=sessionStorage,mb=Number(mS.getItem(${JSON.stringify(MU_BOUNCE_KEY)}))||0,mn=Date.now();`
 +`if(mt==='reload'&&!(mn>=mb&&mn-mb<${MU_BOUNCE_GUARD_MS})&&(mS.getItem('fi2-playing-v1')||mS.getItem('fi2-in-game'))){mS.setItem(${JSON.stringify(MU_BOUNCE_KEY)},String(mn));fiMB=1;location.replace(${JSON.stringify(MU_BOUNCE_PAGE)}+mq+location.hash)}}}catch(e){}`;
