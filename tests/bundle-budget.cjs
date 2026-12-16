// First-visit bundle budget (Dec 1 2026, first-visit diet; _recovery-nov20/FIRST-VISIT-BYTES-DEC1.md). Reads a PRODUCTION build's
// manifests and fails if what a first visit to /play needs grows more than 5 % above the numbers measured after the diet:
//  - JS before the first frame: the root main files, the /layout + /play/layout + /play/page client chunks and the Game chunk set
//    (components/root/gameLoader.ts -> ./Game), gzip as `next start` sends it (raw bytes too);
//  - title-blocking CSS: the stylesheets of /layout, /play/layout and /play/page (the game's own CSS loads with the Game chunk).
// usage: node tests/bundle-budget.cjs [distDir]   (or BUNDLE_DIST=.next-x). With no production build present it says so and passes
// (the pooled unit runner has no build); BUNDLE_BUDGET_REQUIRED=1 makes a missing build a failure (release checks).
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const ROOT=path.join(__dirname,'..');
// Budgets: the diet-1 build (Dec 1 2026) + 5 %. Raise them only on purpose, with a note in docs/performance-guide.md.
const MEASURED={jsGzip:2463*1024,jsRaw:7083*1024,cssGzip:54*1024};// diet-1 build .next-diet (before the diet, 305ad513: 2565 KB gzip / 7384 KB raw JS, 85 KB title CSS)
/* Dec 2 2026 (push 2, coordinator decision): JS gzip budget raised 2586 -> 2600 KB (measured 2594; push 1 = 2578) for what was added tonight:
   frame pacing (vsync / gov2 / pxmove / hover), the governor, the device-class pixel rule, in-page arcade games, the stadium, the detail budget,
   the warm fixes. Not trimmed. Raw JS likewise 7437 -> 7460 KB (measured 7448). CSS keeps diet-1 + 5 %. */
/* Dec 3 2026 (push 3, rc-lag3): raw JS 7460 -> 7475 KB (measured 7462; push 2 = 7448: +14 KB = lag_rt target sets + lag_noblock wrapper + lag_music prepare). Gzip 2600 -> 2610 KB (final build .next-rclag3b with vsync2: 2600.x KB, push 2 = 2594: +6 KB). */
/* Dec 3 2026 (push 5, rc-lag5): raw JS 7475 -> 7500 KB (measured 7487 in .next-rclag5: +12 KB = lag_loadwarm (loadWarm.ts), ?shader_salt (shaderSalt.ts), noblock3 batching; all dark). Gzip 2610 -> 2620 KB (measured 2609). */
/* Dec 3 2026 (push 8, rc-lag8): raw JS 7500 -> 7525 KB (measured 7507 in .next-rclag8; push 6 = 7488: +19 KB = lag_shore's sliced shore steps + the shore-field decoder (islandShore.ts, shoreFieldCodec.ts), shipped dark) + the arcade exit. Gzip 2620 -> 2630 KB (measured 2617). */
/* Dec 4 2026 (push 12, rc-lag15): raw JS 7525 -> 7545 KB (measured 7526 in .next-rclag15; push 11 = 7522: +4 KB = lag_load2 a/b/c (lib/graphics/load2.ts, shipped dark) + the wat beacon). Gzip unchanged (measured 2624). */
/* Dec 5 2026 (push 14, rc-lag17): raw JS 7545 -> 7560 KB, gzip 2630 -> 2640 KB (measured 7553 / 2635 in .next-rclag17; push 13 = 7535 / 2627: +18 / +8 KB = coldfreeze (lib/graphics/coldFreeze.ts, warmTrim.ts, calmSplit.ts + loadWarm / noblock changes, all DARK except the render-target size fix) + chunkwave's list (components/root/chunkWave.ts, DARK)). */
/* Dec 5 2026 (push 15, rc-lag19): raw JS 7560 -> 7570 KB (measured 7561 / 2638 in .next-rclag19; push 14 = 7558 / 2637: +3 / +1 KB = area-ride (the urgent refill chain, planner event log, ar:stuck invariant; shipped DARK) + arearefill ON); gzip budget unchanged */
/* Dec 5 2026 (push 16, rc-final16): gzip 2640 -> 2645 KB, raw 7570 -> 7580 KB (measured 2642 / 7572 in .next-final16; push 15 = 2638 / 7561:
   +4 / +11 KB = coldfreeze2 round 2 code, DARK (rc-lag20 measured +1 / +5 alone) + asset-stable (lib/gameDeployPin.ts in the game loader, the build-id
   runtime module) + chunkwave ON wiring + the swimres / arearide flips; a 3-5 KB headroom, not a new feature allowance) */
/* Dec 5 2026 (push 18, rc-18): gzip 2645 -> 2650 KB, raw 7580 -> 7595 KB (measured 2645 / 7583 in .next-rc18; push 17 = 2642 / 7572:
   +3 / +11 KB = three DARK lanes in the first-frame JS: arrive (lib/town/arrivePrep.ts + the stadpre generator), dl-area (lib/town/dlArea.ts),
   fishres (ActivityRes); a 5-12 KB headroom, not a new feature allowance; give it back when the dark switches are flipped or removed) */
/* Dec 6 2026 (rc-22): gzip 2650 -> 2655 KB, raw 7595 -> 7600 KB (measured 2650 / 7596 in .next-rc22; push 21 = 2648 / 7590: benches +1 / +4 KB
   (benchFacing, scatterFootprint), roomtex strips + lag_ink +1 / +2 KB). The ink pass code stays shipped for &lag_ink=1. */
/* Dec 6 2026 (kick-react): raw 7600 -> 7605 KB (measured 2652 / 7601 in .next-kick vs rc-22 2650 / 7596: the dress kit -> reaction maps + dressReact.ts, +2 / +5 KB) */
/* Dec 6 2026 (kick-react3): raw 7605 -> 7610 KB (measured 2655 / 7608 in .next-kick5: GPU readback path, seats, night-glow restore, +3 KB raw) */
/* Dec 7 2026 (rc-24): gzip 2655 -> 2658 KB (measured 2655.x / 7609 in .next-rc24 = rc-23 (xs-nostepup, S080, offline fix) + kick-react3: over by
   under 1 KB; raw unchanged) */
/* Dec 7 2026 (firstvisit2, FIRSTVISIT2-DEC6.md): raw 7600 -> 7605 KB (rc-25: main already at 7610: kept the higher) (measured 2652 / 7600.x in .next-fv2: lag_fv2's dark code, ~+4 KB raw;
   gzip unchanged): coordinator: revert if you prefer to trim (the scrolling-cache sc: label is the first candidate) */
/* Dec 7 2026 (rc-25): raw 7610 -> 7615 KB (measured 2656 / 7611 in .next-rc25 = push 24 7609 + lag_fv2 + roomslice3, all dark; gzip unchanged) */
/* Dec 7 2026 (walk-start): raw 7615 -> 7620 KB (measured 2657 / 7616 in .next-walkstart: the first-ever check in Town (walkStart.ts + snapshot hasProgress import; the chunk split moved ~5 KB raw before frame 0); gzip under 2658. Trim candidate: a 2-key progress check instead of the hasProgress import) */
/* Dec 7 2026 (lastspot, before rc-26): gzip 2658 -> 2661, raw 7620 -> 7626 KB (measured 2659 / 7623 in .next-lastspot3 = walk-start + lib/town/lastSpot.ts
   (decision + saver, in Town's chunk) + Town's save / validate lines; the title carries only lastSpotArm.ts) */
/* Dec 7 2026 (rc-26 = play-snags + walk-start): gzip 2658 -> 2662, raw 7620 -> 7630 KB (measured 2661 / 7627 in .next-rc26). Trimmed first:
   walk-start's hasProgress now its own module (walk-start alone had +5 KB raw; rc-26 measures the same as play-snags alone). Left: the
   pocket-bridge rows (lib/town/pocketBridges.data.ts, 383 boxes, ~3 KB gzip / ~10 KB raw): the prebuilt path already gets them from the
   baked gameplay pack, but the device-built path (slow-network desktops) and the Node bake read them synchronously in world.ts; moving
   them out needs an async load + wait step in buildTownSteps (follow-up). */
/* Dec 7 2026 (rc-27 = push 26 + lastspot + firstvisit3): gzip 2662 -> 2667, raw 7630 -> 7643 KB (measured 2666 / 7640 in .next-rc27; live
   push 26 2661 / 7627). Trimmed first: fv3Early.ts (title depth warm) is now its own chunk loaded only under lag_fv3 (-1 gzip / -3 raw). Left:
   Town's chunk +9 KB raw / +3.4 gzip (lastSpot.ts decision + saver + hold, Town's resume / ring / fallback lines, fv3 dep / room hooks),
   the title's islandWarm chunk +2.7 raw / +0.8 gzip (firstVisit3.ts classes used by loadWarm, startPointNow). */
/* Dec 7 2026 (welcome-freeze): gzip 2662 -> 2664 KB (measured 2662 / 7628 in .next-welcome vs rc-26 2661 / 7627: +1 KB = lib/town/welcomeWarm.ts
   + Town's first-ever warm call; the stage warm itself lives in the CharacterPreview chunk, loaded by a dynamic import). Raw unchanged. */
/* Dec 8 2026 (rc-28 = push 27 + welcome-freeze, then a TRIM): merged 2667 / 7641 KB (welcome-freeze +0.4 gzip); trimmed to 2658 / 7617
   measured in .next-rc28 (-8.6 gzip / -24 raw): the 383 pocket-bridge rows are a lazy chunk in the browser (lib/town/pocketBridges.ts;
   Node keeps them synchronous), lib/town/arrivePrep.ts (lag_stadpre / beachpre / stationpre, DARK) and lib/town/fps60.ts + fps60Badge.ts
   (lag_fps60, DARK) load only with their switch on (arriveLazy.ts, fps60Lazy.ts; tests/bundle-trim.cjs). Budget = measured + 3 KB:
   gzip 2667 -> 2661, raw 7643 -> 7620. RULE: a raise needs a trim attempt first: build with FI_SRCMAP=1 (next.config.mjs), list the
   top modules of the JS before the first frame (_recovery-nov20/rc-28/analyze.cjs) and move out what the first frame does not need;
   raise only by what is left, with the table in the hand-back. Left after rc-28 (RC-28-DEC8.md): crMathProbe.ts 4.2 gzip (image-mode
   build start), lastSpot.ts 1.5 (frame-0 resume), Icon / DoneButton / hasProgress duplicated in two first-frame chunks (~2.7). */
/* Dec 9 2026 (night-trim, NIGHT-TRIM-DEC9.md): trimmed 2660 / 7620 -> 2634 / 7551 KB measured in .next-nighttrim (-26 gzip / -69 raw): the
   pass-lesson engine (lib/passPuzzle + learningPass.ts' engine half, ~48 raw) loads when a coach lesson starts (learningPassLazy.ts), the
   train talk pools (~20 raw) on the first train ride, arcadeToday reads expertIds.ts instead of the expert scenarios. Budget LOWERED to
   measured + 8 raw / + 3 gzip (2661 -> 2637, 7620 -> 7559) so the freed room stays a guard: a raise still needs a trim attempt first. */
const JS_GZIP_BUDGET_KB=2706275/1024/* owner Dec 16: +150 B for crossing gates on both sides + lamps facing the path ("yes raise the limit"): 2,706,125 -> 2,706,275 B exact *//* brand-fi (owner Dec 14: "you can raise the limit"): 2642.5 -> 2642.7 for the Futbol Island Stadium name swap (build 3 measured 2642.654) *//* round5 release prep (owner Dec 14: "okay to raise limit"): the ceiling held all week */,JS_RAW_BUDGET_KB=7570/* release-gate (owner Dec 14: "yes on the two limits"): release build .next-rcrel measures 7568 KB raw */;
const BUDGET={jsGzip:JS_GZIP_BUDGET_KB*1024,jsRaw:JS_RAW_BUDGET_KB*1024,cssGzip:Math.round(MEASURED.cssGzip*1.05)};
const GAME_KEY='components/root/gameLoader.ts -> ./Game';

const pick=()=>{const want=process.argv[2]||process.env.BUNDLE_DIST;if(want)return path.resolve(ROOT,want);
 const c=['.next',...fs.readdirSync(ROOT).filter(d=>d.startsWith('.next-')&&d!=='.next-dev')].map(d=>path.join(ROOT,d)).filter(d=>fs.existsSync(path.join(d,'app-build-manifest.json'))&&fs.existsSync(path.join(d,'BUILD_ID')));
 c.sort((a,b)=>fs.statSync(path.join(b,'BUILD_ID')).mtimeMs-fs.statSync(path.join(a,'BUILD_ID')).mtimeMs);return c[0];};
const dist=pick();
if(!dist||!fs.existsSync(path.join(dist,'app-build-manifest.json'))){
 if(process.env.BUNDLE_BUDGET_REQUIRED==='1')assert.fail('bundle-budget: no production build found (run next build first)');
 console.log('bundle-budget: no production build here, skipped');process.exit(0);
}
const read=f=>JSON.parse(fs.readFileSync(path.join(dist,f),'utf8'));
const app=read('app-build-manifest.json').pages,build=read('build-manifest.json'),loadable=read('react-loadable-manifest.json');
assert(app['/play/page'],'the build has /play');assert(loadable[GAME_KEY],'the build has the Game chunk ('+GAME_KEY+')');
const js=new Set(),css=new Set();
for(const f of build.rootMainFiles||[])js.add(f);
for(const k of ['/layout','/play/layout','/play/page'])for(const f of app[k]||[])(f.endsWith('.css')?css:js).add(f);
for(const f of loadable[GAME_KEY].files)if(f.endsWith('.js'))js.add(f);
const size=set=>{let raw=0,gz=0;for(const f of set){const b=fs.readFileSync(path.join(dist,f));raw+=b.length;gz+=zlib.gzipSync(b).length;}return {raw,gz};};
const J=size([...js].filter(f=>f.endsWith('.js'))),C=size(css);
const kb=n=>(n/1024).toFixed(0)+' KB';
console.log(`bundle-budget (${path.basename(dist)}): JS before first frame ${js.size} files ${kb(J.gz)} gzip / ${kb(J.raw)} raw; title CSS ${css.size} files ${kb(C.gz)} gzip`);
if(process.env.BUNDLE_BUDGET_PRINT==='1')process.exit(0);
assert(J.gz<=BUDGET.jsGzip,`JS before the first frame grew: ${kb(J.gz)} gzip > budget ${kb(BUDGET.jsGzip)} (diet-1 ${kb(MEASURED.jsGzip)}; raised Dec 2 2026 for push 2)`);
assert(J.raw<=BUDGET.jsRaw,`JS before the first frame grew: ${kb(J.raw)} raw > budget ${kb(BUDGET.jsRaw)}`);
assert(C.gz<=BUDGET.cssGzip,`title-blocking CSS grew: ${kb(C.gz)} gzip > budget ${kb(BUDGET.cssGzip)}`);
console.log('bundle-budget ok');
