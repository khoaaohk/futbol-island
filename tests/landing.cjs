// The title screen at /play (at `/` from Oct 9 2026, moved to /play on Nov 3 2026 when the feature tour became the home page; docs/performance-guide.md "Title screen at /"; /start was removed): the route is static; a save code is REQUIRED to
// play (no Play until a code is made or restored, except the "saving is taking a break" outage state, and the returning-code fast
// path); the real save components are used through one adapter; motion stays heat-safe (spring rAF stops at rest, ambient loops
// calm after 8 s and pause when hidden, no parallax or tilt since Dec 1 2026, reduced motion is static); no WebGL; accessibility basics.
// usage: node tests/landing.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const ROOT=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const DIR='components/landing',files=fs.readdirSync(path.join(ROOT,DIR)).map(f=>`${DIR}/${f}`),tsx=files.filter(f=>/\.tsx?$/.test(f));
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');
function load(file){const out=ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};vm.runInNewContext(out,{module:m,exports:m.exports,require:()=>{throw new Error('no imports expected');},Math});return m.exports;}
const actions=read(`${DIR}/TitleActions.tsx`),scene=read(`${DIR}/TitleScene.tsx`),landing=read(`${DIR}/Landing.tsx`),adapter=read(`${DIR}/saveCodeAdapter.tsx`),css=read(`${DIR}/Title.module.css`);

// 1. The route is static: force-static, no request data, server components; after a build it is prerendered.
{const page=read('app/play/page.tsx'),rootFiles=['app/play/page.tsx','components/root/RootSwitch.tsx','components/root/Game.tsx','components/root/gameLoader.ts','components/root/useRootView.ts','lib/rootView.ts','components/IslandLoadingStatic.tsx'];
 assert.match(page,/export const dynamic='force-static';/,'force-static');
 assert(!/^'use client'/.test(page)&&!/^'use client'/.test(landing),'page and Landing are server components');
 for(const f of [...rootFiles,...tsx])assert(!/\b(cookies|headers|useSearchParams)\s*\(|searchParams/.test(strip(read(f))),`${f} reads no request data`);
 assert.match(page,/canonical:'\/play'/);assert.match(page,/openGraph:\{title,description,url:'\/play'/,'Open Graph tags point at /play');
 const DIST=process.env.NEXT_DIST_DIR||'.next',manifest=path.join(ROOT,DIST,'prerender-manifest.json'),html=path.join(ROOT,DIST,'server/app/play.html'),buildId=path.join(ROOT,DIST,'BUILD_ID');
 // Only a build made after this page changed tells us anything (the repo's .next can be an older build).
 const fresh=fs.existsSync(buildId)&&fs.existsSync(html)&&fs.statSync(buildId).mtimeMs>fs.statSync(path.join(ROOT,'app/play/page.tsx')).mtimeMs;
 if(fresh&&fs.existsSync(manifest)){const m=JSON.parse(fs.readFileSync(manifest,'utf8'));assert(m.routes['/play'],'/play is prerendered (next build ○)');assert(!m.routes['/start'],'no /start route');
  const h=fs.readFileSync(html,'utf8');assert.equal((h.match(/<h1[\s>]/g)||[]).length,1,'one h1 in the built page');
  assert(h.includes('data-root-landing')&&h.includes('data-root-game')&&h.includes('data-root-loader'),'both screens are prerendered');
  assert(h.indexOf('dataset.rootView')<h.indexOf('data-root-landing'),'the pre-paint flag runs before either screen');
  assert(!/<link[^>]+rel="preload"[^>]+\/splash\/(hero|keeper|cat|rival)/.test(h),'no loader-cast preloads for title-screen visitors');
  /* Nov 20 2026: since the Nov 14 retention release ('boot' state, TitleActions.tsx) the static HTML carries BOTH button sets, and this
     guard still said "no Play at all" (it failed on every real build, live site included; the full suite skipped its built part).
     The promise it protects is unchanged: a visitor with no save code never SEES Play. So: the page is built in 'boot', the only Play
     sits inside the returning card, and the stylesheet hides that card until the pre-paint <html data-title-code> flag is set. */
  if(h.includes('data-title-state')){assert(h.includes('data-title-state="boot"'),'the static title screen is in the boot state');
   const plays=[...h.matchAll(/data-landing-play/g)].map(m=>m.index),ret=h.indexOf('data-boot-card="returning"'),fresh2=h.indexOf('data-boot-card="new"');
   assert(ret>0&&fresh2>0&&plays.length===1&&plays[0]>ret&&ret>fresh2,'the only Play in the static HTML is inside the returning card (after the new-player card)');
   const css=read('components/landing/Title.module.css');
   assert(css.includes('.actions[data-title-state=boot] [data-boot-card=returning],:global(html[data-title-code]) .actions[data-title-state=boot] [data-boot-card=new]{display:none}'),'the returning card (Play) is hidden at boot unless a save code is known');
   assert(css.includes(':global(html[data-title-code]) .actions[data-title-state=boot] [data-boot-card=returning]{display:grid}'),'Play shows only with the pre-paint save-code flag');}}
 assert.match(read('next.config.mjs'),/source: '\/play', has: \[\{ type: 'query', key: 'from', value: '\^\(arcade\|konbini\|museum\|shop\|resume\)\$' \}\], destination: '\/island-return'/,'the /play?from= rewrite to the static island-return page');}

// 1b. Nov 3 2026 (owner): the feature tour is the home page `/`, the game is /play. /learn → `/` (308); the game's old `/?…`
//     links (door returns, Stripe returns, party invites, store, dev switches) → /play with the same query; the title screen's
//     Back goes to `/`; nothing in the game sends a player to a bare `/` or `/?…` any more.
{const cfg=read('next.config.mjs');
 assert.match(cfg,/\{ source: '\/learn', missing: \[\{ type: 'query', key: 'q' \}\], destination: '\/library', permanent: true \}/,'/learn is a permanent redirect to /library (except /learn?q=, the search)');
 assert.match(cfg,/source: '\/learn\/:slug\(\(\?!lessons\$\)/,'old lesson URLs still redirect to /learn/lessons/<id>');
 assert.match(cfg,/const GAME_FROM = 'arcade\|konbini\|museum\|shop\|e2e\|resume';/);
 for(const k of ['panel','party','store','coffee'])assert(cfg.includes(`'${k}'`),`/?${k}= redirects to /play`);
 assert.match(cfg,/\.map\(has => \(\{ source: '\/', has: \[has\], destination: '\/play', permanent: true \}\)\)/,'each old game query on / redirects to /play (query kept)');
 assert(!fs.existsSync(path.join(ROOT,'app/page.tsx')),'no app/page.tsx: `/` is app/(site)/page.tsx');
 {const lp=path.join(ROOT,'app/(site)/learn/page.tsx');/* seo-extras: /learn?q= is the noindex search, never the tour */
 assert(fs.existsSync(path.join(ROOT,'app/(site)/page.tsx'))&&(!fs.existsSync(lp)||/LearnSearch/.test(fs.readFileSync(lp,'utf8'))&&!/LearnTour|learn\.module\.css/.test(fs.readFileSync(lp,'utf8'))),'the tour is the home page');}
 assert.match(read('components/landing/LandingBack.tsx'),/window\.location\.assign\('\/'\)/,'the title screen Back goes to the home page /');
 assert.match(adapter,/window\.history\.replaceState\(window\.history\.state,'',carryQuery\('\/play'\)\)/,'a restored save reloads /play (test switches kept: lib/carryQuery.ts)');///,'a restored save reloads /play');
 for(const [f,v] of [['lib/shop/shopDoors.ts',"SHOP_RETURN_URL='/play?from=shop'"],['lib/konbini/konbiniDoors.ts',"KONBINI_RETURN_URL='/play?from=konbini'"],['lib/museum/museumDoors.ts',"MUSEUM_RETURN_URL='/play?from=museum'"],
  ['components/ArcadeRoom.tsx',"destination='/play?from=arcade'"],['lib/multiplayer/invite.ts','/play?party=${code}']])assert(read(f).includes(v),`${f}: ${v}`);
 const all=[];const walk=d=>{for(const e of fs.readdirSync(path.join(ROOT,d),{withFileTypes:true})){const f=`${d}/${e.name}`;if(e.isDirectory())walk(f);else if(/\.tsx?$/.test(e.name))all.push(f);}};
 for(const d of ['app','components','lib'])walk(d);
 const noComments=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1');
 for(const f of all){const s=noComments(read(f));
  assert(!/['"`]\/\?(from|panel|party|store|coffee)=/.test(s),`${f}: a game link to /?… (use /play?…)`);
  assert(!/href="\/learn"|assign\('\/learn'\)/.test(s),`${f}: a link to the old /learn (use /)`);}}

// 2. A save code is required to play.
{assert(!/PlayButton/.test(strip(landing)),'no Play on the title screen itself');
 const block=name=>{let i=actions.indexOf(`{state==='${name}'&&`);if(i<0)i=actions.indexOf(`{(state==='${name}'||state==='boot')&&`);/* Nov 14 2026: new / returning also render in 'boot' */assert(i>0,`state ${name} renders`);const j=actions.indexOf('</div>}',i);return actions.slice(i,j);};
 assert(!/PlayButton|data-landing-play/.test(block('new')),'new players see Start and "I have a save code", no Play');
 assert.match(block('new'),/data-title-start/);assert.match(block('new'),/data-title-restore/);
 // Every Play is the gold water pill (WaterPill): returning (tap), ready / restored (straight from the save flow), break (tap).
 assert.match(block('returning'),/<WaterPill card="returning" label="Play"/);
 assert.match(block('ready'),/<WaterPill card="ready" label="Play" autoStart\/>/);
 assert.match(block('restored'),/<WaterPill card="restored" label="Play" autoStart apply=\{\(\)=>applyRestore\.current\?\.\(\)\}\/>/);
 assert.match(block('break'),/<WaterPill card="break" label="Play"\/>/);
 assert.equal((strip(actions).match(/<WaterPill /g)||[]).length,4,'Play appears only in returning, ready, restored and break');
 // Nov 8 2026 (owner): one Play only. A pill the save flow starts by itself says "Loading…" from its first frame (it used to land as a
 // second "Play" after the sheet's own Play, fade its label in, then switch), and its label no longer fades in late.
 {const pill=read('components/landing/WaterPill.tsx');
  assert.match(pill,/\{loading\|\|autoStart\?'Loading…':label\}/,'autoStart pills say Loading… from the start');
  assert.match(pill,/data-loading=\{loading\|\|autoStart\|\|undefined\}/);assert.match(pill,/disabled=\{loading\|\|autoStart\}/);
  assert(!/:scope>span,:scope>small/.test(actions),'no late label fade on the landing pill');}
 assert(!/PlayButton/.test(strip(actions)),'the title screen no longer uses the nav-button Play');
 for(const f of tsx)assert(!/Play without a code|No code\? You can still play|showNotNow/.test(strip(read(f))),`${f}: no skip-the-code path`);
 // Returning fast path: a stored code goes straight to Welcome back + Play.
 assert.match(actions,/const have=m\.getLocalCode\(\);setCode\(have\);setState\(have\?'returning':'new'\);/,'stored code → returning');
 // Only these reach 'ready': the create component's onDone(code) after "I saved it".
 assert.match(actions,/const created=\(c:string\|null\)=>\{\s*if\(!c\)\{void leave\('break'\);return;\}/,'no code → break, never ready');
 assert.match(actions,/void leave\('ready'\)/);
 // The outage state: unavailable / server down / create error / restore "play today" → the distinct break card with Play.
 assert.match(actions,/const ok=!!m&&await m\.isSavingAvailable\(\)\.catch\(\(\)=>false\);/,'checks availability (a failed check counts as unavailable)');
 assert.match(actions,/if\(!ok\)\{pendingMorph\.current=el\.getBoundingClientRect\(\);setState\('break'\);return;\}/);
 assert.match(actions,/const onCreatePhase=\(p:string\)=>\{(?:setCreatePhase\(p\);)?if\(p==='unavailable'\|\|p==='error'\)void leave\('break'\);\};/);
 assert.match(actions,/onDone=\{restored=>\{if\(!restored\)void leave\('break'\);\}\}/);
 assert.match(actions,/\.then\(m=>\{[\s\S]*?\},\(\)=>\{if\(live\)setState\('break'\);\}\)/,'the save module failing to load is a saving break, not a lock-out');
 assert.match(block('break'),/Saving is taking a break/);assert.match(block('break'),/You can still play today/);
 assert.match(block('break'),/styles\.breakCard/);assert.match(css,/\.breakCard::before\{[^}]*background:var\(--deep\);border:3px dashed var\(--gold\)/,'the outage card looks different');}

// 3. The real save components, through one adapter, in required mode; no save logic of our own.
{assert.match(adapter,/import RealCreate from '@\/components\/saves\/SaveCodeCreate';/);
 assert.match(adapter,/import RealRestore from '@\/components\/saves\/SaveCodeRestore';/);
 assert.match(adapter,/export \{isSavingAvailable,getLocalCode\} from '@\/lib\/saves\/client';/);
 assert.match(adapter,/<RealCreate required autoStart /,'create: required (no "Not now"), starts on the Start tap');
 assert.match(adapter,/<RealRestore required /);
 assert.match(adapter,/if\(restored\)\{window\.history\.replaceState\(window\.history\.state,'',carryQuery\('\/play'\)\);/,'a restore reloads a bare /play (no ?coffee=thanks counted twice)');
 assert.match(adapter,/ onPlay=\{onPlay\}/,'the water loader runs before the save is applied');
 for(const f of tsx.filter(f=>!f.endsWith('saveCodeAdapter.tsx')))assert(!/from '@\/(lib|components)\/saves/.test(read(f)),`${f}: only the adapter imports the save code`);
 // The only storage use: the one-shot hand-off flags for the reload path (handoffMotion.ts / waterLaunch.ts); the in-game flag is
 // lib/rootView.ts's.
 for(const f of files)assert(!/localStorage|sessionStorage|indexedDB|sendBeacon|\/api\/save/.test(strip(read(f)).replace("sessionStorage.setItem(HANDOFF_STORAGE_KEY,'1')",'').replace("sessionStorage.setItem(HANDOFF_KEY,'tan')",'').replace(/sessionStorage\.setItem\(HANDOFF_KEY,r\?`pill:[^`]*`:'pill'\)/,'')),`${f}: no save logic or storage of its own`);
 assert.match(actions,/import\('\.\/saveCodeAdapter'\)/,'loaded on demand');
 const create=read('components/saves/SaveCodeCreate.tsx');assert.match(create,/required/,'the real create supports required mode');
 assert.doesNotMatch(create,/Which word comes first\?/,'no first-word check on any code screen (user, Oct 10 2026)');}

// 4. Motion is heat-safe.
{const M=load(`${DIR}/motion.ts`);
 assert.equal(M.CALM_MS,8000,'ambient calms after 8 s');
 const i=M.invert({left:10,top:20,width:100,height:50},{left:0,top:0,width:200,height:100});assert.deepEqual([i.x,i.y,i.sx,i.sy],[10,20,.5,.5],'FLIP inverse');
 // Dec 1 2026 (owner: "remove parallax for all. we will redo this screen"): nothing moves the layers, no frame loop, no tilt.
 assert.match(scene,/if\(matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\)\{el\.dataset\.calm='';return;\}/,'reduced motion attaches nothing');
 assert(!/requestAnimationFrame|deviceorientation|DeviceOrientation|requestPermission|data-depth|dataset\.moving|\.style\.transform/.test(scene),'TitleScene: no parallax, no rAF, no tilt, no motion permission');
 assert(!/springStep|tiltTarget|pointerTarget/.test(Object.keys(M).join()),'motion.ts: no parallax maths');
 assert.match(scene,/if\(document\.hidden\)el\.dataset\.hidden=''/,'hidden tab: ambient loops pause');
 assert(!/setInterval/.test(scene+actions),'no polling');
 assert.doesNotMatch(scene,/className=\{styles\.tilt\}/,'no Tilt button on the title screen (user)');
 // Dec 29 2026 (owner: "make version 1 live"): real pictures that change. One in the static HTML, the rest after the page has loaded, at most three
 // mounted, no frame loop; it rests when hidden, under a sheet and after two rounds, and lets the unseen ones go on Play.
 const pics=read(`${DIR}/titleShow.ts`),stat=read(`${DIR}/TitleScenes.tsx`),P=(()=>{const out=ts.transpileModule(pics,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,m={exports:{}};
  vm.runInNewContext(out,{module:m,exports:m.exports,require:()=>({trackStart(){}}),Infinity});return m.exports;})();
 assert.equal(P.TITLE_SCENES.map(s=>s[0]).join(),'beach,run,ride,fly,tube,dive');
 let phone=0;for(const [id,,alt] of P.TITLE_SCENES){assert(alt.length>20,`${id}: described`);for(const crop of ['tall','short','wide'])for(const type of ['avif','webp']){const n=fs.statSync(path.join(ROOT,`public/title/${id}-${crop}.${type}`)).size;assert(n<130e3,`${id}-${crop}.${type}: ${n} bytes`);if(crop==='tall'&&type==='avif')phone+=n;}}
 for(const crop of ['tall','short','wide'])assert(fs.statSync(path.join(ROOT,`public/title/beach-${crop}.avif`)).size<40e3,'the first picture is small: it is what a visitor waits for');assert(phone<260e3,'all six on a phone: '+phone);
 assert.doesNotMatch(strip(stat),/'use client'|useEffect|titleShow/,'the first picture is static markup');assert.equal((stat.match(/<picture/g)||[]).length,1,'the static HTML asks for one picture only');assert.match(stat,/title\/beach-/);
 assert.match(scene,/void import\('\.\/titleShow'\)/,'the rest is its own file');assert.match(scene,/document\.readyState==='complete'\)go\(\);else window\.addEventListener\('load',go/,'asked for after the page has loaded');
 assert.match(pics,/old\?\.remove\(\);old=null;if\(launched\(\)\)return;if\(again\|\|!still\)mount\(\);/,'the next one is mounted after the old one is gone: at most three');
 assert.match(pics,/m\.removeAttribute\('src'\)/,'Safari asks for one file a picture');
 assert.match(pics,/\.decode\(\)\.then/,'shown only once decoded');assert(!/requestAnimationFrame|setInterval/.test(pics),'no frame loop');
 assert.match(pics,/const resting=\(\)=>document\.hidden\|\|!box\.offsetParent\|\|quiet>=REST_AFTER\|\|!!document\.querySelector\('\[data-save-sheet\]'\)/,'rests hidden, under a sheet, after two quiet rounds');
 assert.match(pics,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\|\|!!net\?\.saveData/,'reduced motion or data saving: the first picture stays');
 // Owner, Dec 29 2026: a tap anywhere beside the buttons fades to the next scene.
 assert.match(pics,/screen\.addEventListener\('click',tap\)/,'a tap changes the scene');assert.match(pics,/closest\?\.\('a,button,input,label,form,\[role=dialog\]'\)\)return/,'never on a button, a link, a field or a sheet');assert.match(pics,/if\(launched\(\)\|\|busy\)return;/,'one change at a time');
 assert.match(pics,/if\(!launched\(\)\)return;clearTimeout\(timer\);next\?\.remove\(\);next=null/,'Play lets the unseen pictures go');
 assert.equal([500,1500,4000,9000].map(P.firstPicBand).join(),'st:pic_1,st:pic_3,st:pic_6,st:pic_more');
 assert.match(read('next.config.mjs'),/ASSET_DIRS = '[^']*\btitle\b/,'the pictures are kept by the browser');
 assert(!/trick-|spriteBox|castMember|\.boy\{|\.girl\{|\.palm|\.isleBox/.test(css),'Title CSS: nothing left of the drawn island');
 assert(!JSON.parse(read('public/splash/cast.json'))['trick-boy'],'trick sprites are not shipped');
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.page \*,\.page \*::before,\.page \*::after\{animation:none!important;transition:none!important\}\}/);
 assert(!/will-change|data-moving|\.tilt\b/.test(strip(css)),'no will-change, no parallax or tilt rules');
 for(const m of css.matchAll(/@keyframes \w+\{([\s\S]*?)\}\}/g))assert(!/(?:^|[{;])\s*(width|height|top|left|right|bottom|margin|padding)\s*:/.test(m[1]),`keyframes animate transform/opacity only: ${m[0].slice(0,40)}`);
 assert(!/::view-transition/.test(css),'no global view-transition rules in a CSS module');}

// 5. No WebGL, canvas, video or audio on the page.
{for(const f of files){const s=strip(read(f));assert(!/webgl|getContext\(|<canvas|from 'three'|@babylonjs|HoloFoil|PlayerCard|<video|<audio|autoPlay/i.test(s),`${f}: no WebGL, canvas or media`);}}

// 6. Accessibility basics.
{const all=tsx.map(read).join('\n');
 assert.equal((all.match(/<h1[\s>]/g)||[]).length,1,'one h1');assert.match(landing,/<h1 className=\{styles\.title\} aria-label="Play Futbol Island">/,'the split title keeps its name (SEO Nov 8: "Play Futbol Island")');
 for(const f of tsx){const s=read(f);for(const m of s.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){const [,attrs,body]=m;
  assert(/aria-label=/.test(attrs)||body.replace(/<[^>]+>/g,'').replace(/\{[^}]*\}/g,'x').trim().length>0,`${f}: button labelled: ${m[0].slice(0,80)}`);}}
 assert.match(read(`${DIR}/PlayButton.tsx`),/<NavigationButton label=\{label\}/,'Play has its label');
 assert(!/\bimmediate\b/.test(strip(read(`${DIR}/PlayButton.tsx`))),'nav buttons keep the shrink-to-icon press');
 assert.match(actions,/role="dialog" aria-modal="true" aria-labelledby="save-sheet-title"/);assert.match(actions,/e\.key==='Escape'/);
 // Contrast: text/background token pairs meet WCAG AA (4.5:1), light and dark.
 const tokens=b=>Object.fromEntries([...b.matchAll(/--([\w-]+):(#[0-9a-f]{6})\b/gi)].map(m=>[m[1],m[2]]));
 const light=tokens(css.slice(css.indexOf('.page{'),css.indexOf('@media(prefers-color-scheme:dark)')));
 const db=css.slice(css.indexOf('@media(prefers-color-scheme:dark)'));const dark={...light,...tokens(db.slice(0,db.indexOf('}}')))};
 const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
 const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
 for(const [scheme,t] of [['light',light],['dark',dark]])for(const [fg,bg] of [['on-sea','sea'],['on-pink','pink'],['on-deep','deep'],['deep-soft','deep'],['ink','paper'],['ink-soft','paper']]){
  assert(t[fg]&&t[bg],`${scheme} ${fg}/${bg}`);const r=ratio(t[fg],t[bg]);assert(r>=4.5,`${scheme} ${fg} on ${bg}: ${r.toFixed(2)} < 4.5`);}
 // Text inputs (the real restore boxes) are 16px or more.
 assert.match(read('components/saves/SaveCode.module.css'),/\.input\{[^}]*font:700 (1[6-9]|[2-9]\d)px/,'restore inputs ≥16px');}

// 8. Play hands off into the game's own loading screen (handoffMotion.ts, Handoff.tsx, IslandLoading's flag).
{const play=read(`${DIR}/PlayButton.tsx`),hand=read(`${DIR}/Handoff.tsx`),motion=read(`${DIR}/handoffMotion.ts`),loader=read('components/IslandLoading.tsx'),loaderCss=read('components/IslandLoading.module.css');
 // Order: mark the hand-off (html flag + [data-exit] + synced track) BEFORE the hidden loader mounts; the route switches only when
 // the sequence has shown the loader.
 // The morph hand-off is switched OFF (user, Oct 9 2026): Play shows the game's normal loader and navigates, as before.
 assert.match(play,/export const HANDOFF_ENABLED=false;/,'hand-off off');
 // `/` switches to the game in place (enterGame), never a navigation.
 assert.match(play,/onNavigate=\{\(\)=>\{if\(!HANDOFF_ENABLED\)\{enterGame\(\);return;\}warm\(\);markHandoff\(\);setLaunching\(true\);\}\}/);
 assert.match(play,/HANDOFF_ENABLED\?<Handoff onDone=\{enterGame\}\/>:<div className=\{styles\.launch\} data-landing-launch><IslandLoading\/><\/div>/,'off: the normal loader overlay');
 assert(!/useRouter|router\.(push|prefetch)/.test(strip(play)),'no route change');
 assert.match(hand,/<IslandLoading\/>/,'the hand-off target is the real IslandLoading');assert.match(hand,/style=\{\{opacity:0\}\}/,'mounted hidden');
 assert.match(motion,/document\.querySelector<HTMLElement>\('\[data-title-scene\]'\)\?\.setAttribute\('data-exit',''\)/);
 assert.match(motion,/document\.documentElement\.dataset\.islandHandoff=/);
 // Sequence: bottom row first, then the actions, then the track; the art morphs after; the loader fades in last.
 const delay=re=>Number((css.match(re)||[])[1]??0);
 assert(delay(/\.screen\[data-exit\] \.grownRow\{animation:exitDown \.22s/)===0||/\.screen\[data-exit\] \.grownRow\{animation:exitDown \.22s cubic/.test(css),'links out first');
 assert.match(css,/\.screen\[data-exit\] \.actions\{animation:exitDown \.3s \.07s/,'then the buttons');
 assert.match(css,/\.screen\[data-exit\] \.track\{display:block;animation:trackIn \.24s \.2s/,'then the loader track under the title');
 assert.match(css,/\.track\{display:none\}/,'no hidden infinite track animation at rest');
 assert.match(motion,/const reveal=loaderWrap\.animate\(\[\{opacity:0\},\{opacity:1\}\],\{delay:900,duration:260/,'one ~1.3 s sequence, loader last');
 // Compositor-only, run once, no frame loop.
 for(const m of strip(motion).matchAll(/\.animate\(\[([\s\S]*?)\],\{/g))assert(!/(width|height|top|left|background|filter)\s*:/.test(m[1]),`keyframes: transform/opacity only: ${m[1].slice(0,60)}`);
 assert(!/requestAnimationFrame|setInterval/.test(strip(motion)+strip(hand)),'no frame loop or polling');
 assert(!/iterations:\s*Infinity/.test(motion),'nothing left running');
 assert.match(motion,/if\(reduced\)\{await loaderWrap\.animate\(\[\{opacity:0\},\{opacity:1\}\],\{duration:160/,'reduced motion: a quick cross-fade');

 // IslandLoading: the flag only removes the entrance replay and syncs the track; cold start (no flag) is unchanged.
 assert.match(loaderCss,/:global\(html\[data-island-handoff\]\) \.screen:not\(\.exiting\) \.art,:global\(html\[data-island-handoff\]\) \.screen:not\(\.exiting\) \.castMember\{animation:none\}/);
 assert.match(loaderCss,/\.art\{transform-origin:50% 100%;animation:coastArrive 3s/,'the cold-start entrance is still there');
 assert.match(loader,/if\(!Number\.isFinite\(start\)\|\|start<=1\)return;/,'no flag: no track change');
 const key=(motion.match(/HANDOFF_STORAGE_KEY='([^']+)'/)||[])[1];assert(key&&read('components/islandLoadingBoot.ts').includes(`sessionStorage.getItem('${key}')`),'the reload path shares the key');
 assert.match(loader,/import \{HANDOFF_BOOT,islandCoverDone,islandCovered,takeLoaderContinuation\} from '\.\/islandLoadingBoot';/);
 // The restore path (a full reload into `/`) starts the game's loader settled too.
 assert.match(adapter,/if\(HANDOFF_ENABLED\)markReloadHandoff\(\);/,'the reload flag only when the hand-off is on');}

// 9. Play = the water loader, then the full-tan hand-off with no second loader (waterLaunch.ts, WaterPill.tsx, IslandLoading tan mode).
{const water=read(`${DIR}/waterLaunch.ts`),pill=read(`${DIR}/WaterPill.tsx`),restore=read('components/saves/SaveCodeRestore.tsx');
 // The level: rises, never fakes full before the game is ready, fills once ready (not before the minimum time).
 const src=ts.transpileModule(water.replace(/^'use client';/,'').replace(/export function waitForGame[\s\S]*?\n\}\n/,'').replace(/export function runWaterFill[\s\S]*$/,''),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};vm.runInNewContext(src,{module:m,exports:m.exports,Math,document:{},sessionStorage:{},require:id=>{if(id==='../root/islandPreload')return {islandWarmSettled:()=>Promise.resolve()};assert.equal(id,'../root/gameLoader');return {loadGame:()=>Promise.resolve(null)};}});const L=m.exports;
 assert(L.waitingLevel(200)<L.waitingLevel(1500)&&L.waitingLevel(60000)<=.9,'waiting: rises and stays below 90 %');
 // release-2: on the pre-built path the pack bytes move the water past PACK_TIME_CAP (a 30 s download never sits still); never down
 {let a=0;for(let t=0;t<20000;t+=16)a=L.nextLevel(a,t,.016,false,1100,0);assert(Math.abs(a-L.PACK_TIME_CAP)<.01,'no bytes: time alone stops at the cap');
  let b=a;for(let t=20000;t<25000;t+=16)b=L.nextLevel(b,t,.016,false,1100,.5);assert(b>a+.1&&b<.9,'half the bytes: higher');
  const c=L.nextLevel(.85,30000,.016,false,1100,0);assert(c>=.85,'never goes down');}
 let lv=0;for(let t=0;t<30000;t+=16)lv=L.nextLevel(lv,t,.016,false);assert(lv<.91,'not ready: never full');
 lv=0;for(let t=0;t<600;t+=16)lv=L.nextLevel(lv,t,.016,true);assert(lv<.9,'ready early: still eases, no jump');
 for(let t=600;t<3000;t+=16)lv=L.nextLevel(lv,t,.016,true);assert(lv>.995,'ready: fills to the top');
 // Real progress: the game's own code (Town and its module graph) is what the water waits for.
 assert.match(water,/return Promise\.race\(\[loadGame\(\)\.then\(\(\)=>islandWarmSettled\(\)\)/,'… and the island warm-up (components/root/islandPreload.ts)');{const gl=read('components/root/gameLoader.ts');assert.match(gl,/\n  const gate=secondLoadGate\(\);if\(gate\)bootMark\('mu:wait'\);\n  const math0=prebuiltMathWanted\(\)\?\(gate\?\?Promise\.resolve\(\)\)\.then\(\(\)=>import\('@\/lib\/crMathProbe'\)\)\.then\(p=>\{un=p\.installBakeMath\(Math\);\}\):gate;\n(?:  \/\*[^\n]*\*\/\n){0,3}  const math1=!\/\[\?&\]\(lag_stadium2\|lag\)=0\(&\|\$\)\/\.test\(location\.search\)\?\(math0\?\?Promise\.resolve\(\)\)\.then\(\(\)=>import\('@\/lib\/town\/stadium2Land'\)\)\.then\(m=>lineKnown\(chunksIn\(\)\)\.then\(\(\)=>m\.s2Enter\(m,beacon,prebuiltWanted\)\)\):math0;\n(?:  \/\*[^\n]*\*\/\n){0,3}  const mathC=coveWanted\(location\.search\)\?\(math1\?\?Promise\.resolve\(\)\)\.then\(\(\)=>import\('@\/lib\/town\/shoreHills'\)\)\.then<unknown>\(m=>shoreWanted\(location\.search\)\?Promise\.all\(\[import\('@\/lib\/town\/shoreWest\/join'\),import\('@\/lib\/town\/shoreAll'\),caveWanted\(location\.search\)&&import\('@\/lib\/cave\/land'\)(?:\/\*[^\n]*?\*\/)?\]\)\.then\(\(\[J,T,K\]\)=>\{const c=J\.withCliffs\(m\);setCove\(K\?K\.enterCave\(c\):c\);setShore\(T\);return import\('@\/lib\/town\/coveHook'\);\}\):setCove\(m\)\):math1;[^\n]*\n(?:  \/\*[^\n]*\*\/\n){0,3}  \{const all=chunksIn\(\);if\(all\)void Promise\.all\(\[math1,all\]\)\.then\(islandKnown,\(\)=>\{\}\);\}\n(?:  \/\*[^\n]*\*\/\n){0,3}  const math=lagOn\('islandsea'\)\?mathC:\(mathC\?\?Promise\.resolve\(\)\)\.then\(\(\)=>import\('@\/lib\/graphics\/oldStrip\.web'\)\)\.then\(m=>m\.loadOldStrip\(\)\);\n(?:  \/\*[^\n]*\*\/\n){0,3}  const q=location\.search,surf=surfWanted\(q\)&&surfEnter\(\),walls=lagOn\('walls'\)&&wallsEnter\(\),animals=animalsWanted\(q\)&&animalsEnter\(\),mathW=surf\|\|walls\|\|animals\|\|seaSurfWanted\(q\)\?\(math\?\?Promise\.resolve\(\)\)\.then\(\(\)=>Promise\.all<unknown>\(\[surf,walls,animals,\.\.\.\(seaSurfWanted\(q\)\?\[seaSurfEnter\(\),reefEnter\(\),\.\.\.\(seaMatchWanted\(q\)(?:\/\*[^\n]*?\*\/)?\?\[import\('@\/lib\/graphics\/seaMatch'\)\.then\(setSeaMatch,\(\)=>\{(?:\/\*[^\n]*?\*\/)?\}\)\]:\[\]\)\]:\[\]\)\]\)\):math;\n  const staged=idle&&stagesOn\(\)\?\(mathW\?\?Promise\.resolve\(\)\)\.then\(\(\)=>import\('\.\/gameStages'\)\)[^\n]*\n  return \(staged\?staged\.then\(\(\)=>import\('\.\/Game'\)\):mathW\?mathW\.then\(\(\)=>import\('\.\/Game'\)\):import\('\.\/Game'\)\)\.then\(/,'one shared import of the game chunk (release-2: crMath only when the pre-built path is wanted; site-push: fetched only then too)');assert.doesNotMatch(gl,/^import [^\n]*crMath/m,'no static crMath import: the dark default downloads none of it');assert.match(gl,/function prebuiltMathWanted\(\):boolean\{try\{const q=new URLSearchParams\(location\.search\);return prebuiltWanted\(\)&&/,'dark pre-built path = no crMath on the default load');
  /* ?cove=1 (Dec 30 2026): the south cove is fetched by whoever asks for it and by nobody else; the first load carries its switch alone */
  assert.doesNotMatch(gl,/^import [^\n]*(?:shoreWest|shoreHills(?!\/(?:gate|shoreGate)'))/m,'no static import of the cove itself');/* and the one line that says when the new island is on (lib/newIsland.ts, no imports of its own) */assert.doesNotMatch(read('lib/newIsland.ts'),/^\s*(import\s|export [^\n]* from )/m);const own=s=>s.replace(/^import \{newIsland\} from '[^']*\/newIsland';\n/m,''),gate=own(read('lib/town/shoreHills/gate.ts'))+own(read('lib/town/shoreAll/gate.ts'))+read('lib/town/shoreHills/shoreGate.ts').replace("export {shoreWanted} from '../shoreAll/gate';import {shoreWanted} from '../shoreAll/gate';",'')/* the one it may name is read here too */;assert.doesNotMatch(gate,/^\s*(import\s|export [^\n]* from )/m,'its switch brings no other file into the first load');
  const w={exports:{}};vm.runInNewContext(ts.transpileModule(gate,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:w,exports:w.exports,globalThis:{},newIsland:(()=>{const n={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/newIsland.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:n,exports:n.exports});return n.exports.newIsland;})()/* the real one */});for(const [q,on] of [['',false],['?under=1',false],['?cove=0',false],['?xcove=1',false],['?cove=1',true],['?a=1&cove=1',true],['?cove=1&lag=0',false]])assert.equal(w.exports.coveWanted(q),on,'coveWanted '+q);assert.equal(w.exports.cove(),null,'no cove without its chunk');}
 assert.match(read('components/root/Game.tsx'),/import Town from '@\/components\/Town';/,'the game chunk is Town and its module graph');
 assert.match(water,/requestAnimationFrame\(frame\);\s*\}\);\s*\}/,'the fill loop ends when full');assert(!/setInterval/.test(water+pill),'no polling');
 // Order: fade links/buttons ([data-launch]) → fill → pill out, pink down, items away → sand covers the screen → tan flag → route.
 assert.match(pill,/screen\?\.setAttribute\('data-launch',''\);/);assert(!/useRouter|router\./.test(strip(pill)),'no navigation: `/` switches in place');
 // Nov 4 2026 (user: no loader right before the island): only a restore (it reloads onto the tan loader) still runs the tan exit;
 // Play marks the cover and `/` switches to the game under the title screen, which fades straight into the island.
 // Nov 5 2026 (user: no tan sheet on a restore either): the restore fades the title to its sea with only the full "Loading…" pill
 // (runPillExit), hands that pill's box over the reload (markPillReload), and the reload's loader paints the same frame.
 assert.match(pill,/runWaterFill\(fill\.current,\{reduced,onLevel:setLevel\}\)[\s\S]*?\.then\(\(\)=>screen&&apply\?runPillExit\(screen,wrap\.current,\{reduced\}\):null\)\s*\.then\(box=>\{(?:bootMark\('[a-z-]+'\);)?if\(apply\)\{rememberInGame\(\);markPillReload\(box\);apply\(\);\}else\{markTanHandoff\(\);markIslandCover\(\);enterGame\(\);\}\}\);/);
 {const boot=read('components/islandLoadingBoot.ts'),lc=read('components/IslandLoading.module.css'),hp=read('components/LoadingHandoffPill.tsx');
  assert.match(water,/export const markPillReload=\(r:DOMRect\|null\)=>\{try\{sessionStorage\.setItem\(HANDOFF_KEY,r\?`pill:/,'the pill box rides the reload');
  assert.match(water,/background:PILL_SEA/);assert.match(water,/export const PILL_SEA='#2b53e5';/);assert.match(lc,/\.screen\.screen\{[^}]*background:#2b53e5/,'the title sea is the loader\'s own background');
  assert.match(boot,/if\(v\.slice\(0,4\)==='pill'\)\{h\.dataset\.islandHandoff='pill';/,'pre-paint: pill mode');assert.match(boot,/h\.style\.setProperty\('--handoff-pill-'\+k,n\+'px'\)/,'…at the same box');
  assert.match(lc,/:global\(html\[data-island-handoff=pill\]\) \.screen>\*\{visibility:hidden\}/,'no art, cast or tan: only the sea');
  assert.match(lc,/:global\(html\[data-island-handoff=pill\]\) \.screen>\.handoffPill\{visibility:visible;display:grid;position:fixed;[^}]*left:var\(--handoff-pill-x/,'the pill where it was');
  assert.match(lc,/:global\(html\[data-island-handoff=pill\]\) \.exiting\{animation:loadingDepart \.5s \.05s ease-in-out both\}/,'the same quick fade into the island');
  assert.match(hp,/className=\{`\$\{title\.start\} \$\{title\.waterPill\}`\} data-loading=""/,'the title\'s own pill classes, loading');assert.match(hp,/<span>Loading…<\/span>/);
  for(const f of ['components/IslandLoading.tsx','components/IslandLoadingStatic.tsx'])assert.match(read(f),/<LoadingHandoffPill\/>/,f+' carries the pill');}
 {const rs=read('components/root/RootSwitch.tsx'),il=read('components/IslandLoading.tsx'),boot=read('components/islandLoadingBoot.ts'),g=read('app/globals.css');
  assert.match(rs,/\{\(view!=='game'\|\|cover\)&&<div data-root-landing="" data-root-cover=\{cover\?'':undefined\}/,'the title screen stays mounted as the cover');
  assert.match(rs,/window\.addEventListener\(ISLAND_COVER_DONE,done\);if\(failed\)done\(\);/,'it lifts on the loader\'s exit, or a failed load');
  assert.match(rs,/el\.animate\(\[\{opacity:1\},\{opacity:0\}\],\{duration:500/,'one opacity cross-fade into the island');
  assert.match(il,/style=\{covered\?\{visibility:'hidden'\}:undefined\}/,'Town\'s tan loader is never seen under the cover');
  assert.match(il,/useEffect\(\(\)=>\{if\(exiting\)islandCoverDone\(\);\},\[exiting\]\);/,'the cover fades when the island\'s first frame is drawn');
  assert.match(boot,/export function islandCoverDone\(\)\{if\(islandCovered\(\)\)window\.dispatchEvent/);
  assert.match(g,/html\[data-root-view=game\] \[data-root-landing\]\[data-root-cover\]\{display:block;position:fixed/,'the cover sits over the game');}
 assert.match(pill,/data-landing-play="hero"/,'analytics: Play inside its data-title-card');
 assert.match(water,/const slide=\[\{transform:'none',opacity:1\},.*translateY\(.*opacity:0\}\]/,'pink slides down and fades');
 {const d=+water.match(/slideTiming:KeyframeAnimationOptions=\{delay:(\d+),duration:(\d+)/)[1],u=+water.match(/slideTiming:KeyframeAnimationOptions=\{delay:\d+,duration:(\d+)/)[1];
  assert.ok(d+u<=820,'the ground is gone before the sand expands');}
 assert.match(water,/qa\('\[data-x="cast"\]'\)\.forEach\(\(el,i\)=>hopAway\(el,i\*50\)\)/,'any number of characters hop away, before the ground moves');
 assert.match(water,/q\('\[data-x="near"\]'\)\?\.animate\(slide,slideTiming\);q\('\[data-x="far"\]'\)\?\.animate\(slide,slideTiming\);/,'the dark hills ride down with the pink (their flat bottom is never exposed)');
 assert.match(water,/\{transform:`scale\(\$\{k\}\)`\}/,'the sand grows in place, outward in every direction (user)');
 assert.doesNotMatch(water,/translate\(\$\{dx\}px/,'…without drifting to the screen centre');
 for(const k of strip(water).matchAll(/\.animate\(\[([\s\S]*?)\],\s*\{/g))assert(!/(width|height|top|left|background|filter)\s*:/.test(k[1]),`exit keyframes: transform/opacity only: ${k[1].slice(0,50)}`);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{\.waterPill\[data-loading\] \.waterCrest\{animation:crestRoll/,'the crest rolls only while loading');
 assert.match(css,/\.screen\[data-launch\] :is\(\.grownRow,\.haveCode,\.quiet,\.breakChip,\.cardTitle,\.cardBody(?:,\[data-title-join-stack\])?\)\{opacity:0;pointer-events:none\}/,'links and other buttons go first (Join friends included since Oct 22 2026)');
 assert.match(water,/if\(reduced\|\|!land\)\{/,'reduced motion: a plain fill, then a cross-fade to tan');
 // No intermediate loader: the game's IslandLoading starts as the same plain tan sheet; cold start (no flag) unchanged.
 const lcss=read('components/IslandLoading.module.css'),ltsx=read('components/IslandLoading.tsx');
 assert.match(lcss,/:global\(html\[data-island-handoff=tan\]\) \.screen\{background:#dfc587\}/);
 assert.match(lcss,/:global\(html\[data-island-handoff=tan\]\) \.screen>\*\{visibility:hidden\}/);
 assert.match(water,/export const TAN='#dfc587';/,'the same tan');
 assert.match(read('components/islandLoadingBoot.ts'),/else document\.documentElement\.dataset\.islandHandoff=v==='tan'\?'tan':'reload'/,'an older tab\'s tan reload still carries tan mode');
 assert.match(read('components/IslandLoadingStatic.tsx'),/<script dangerouslySetInnerHTML=\{\{__html:HANDOFF_BOOT\}\}\/>/,'… also when `/` paints the static loader first');
 assert.match(ltsx,/useEffect\(\(\)=>\(\)=>\{if\(exited\.current\)delete document\.documentElement\.dataset\.islandHandoff;\},\[\]\);/,'the flag lasts through the game loader\'s exit');
 assert.match(lcss,/\.art\{transform-origin:50% 100%;animation:coastArrive 3s/,'cold start unchanged');
 // The tan hold is as short as the island allows: no 3 s art minimum and an earlier fade, only in tan mode.
 const town=read('components/Town.tsx');
 assert.match(town,/const tanHandoff=\(\)=>\{const v=document\.documentElement\.dataset\.islandHandoff;return v==='tan'\|\|v==='pill';\};/,'pill mode keeps the plain-sheet timing');
 assert.match(town,/setMinimumLoadElapsed\(true\),tanHandoff\(\)\?0:3000\)/,'tan: no 3 s minimum; cold start keeps it');
 // Preload pass (Oct 9 2026): the tan sheet cross-fades as soon as the first frame is drawn; arrival with it, HUD as it ends.
 assert.match(lcss,/:global\(html\[data-island-handoff=tan\]\) \.exiting\{animation:loadingDepart \.5s \.05s ease-in-out both\}/);
 assert.match(town,/returningFromArcade\?1050:tanHandoff\(\)\?\(flOn\('pace'\)\?PACE_HUD_MS:600\):2050\)/,'tan: ready (HUD) when the 0.5 s fade ends');
 assert.match(town,/\?80:tanHandoff\(\)\?0:1500\)/,'tan: the arrival starts with the fade');
 assert.match(lcss,/\.exiting\{animation:loadingDepart \.5s 1\.55s ease-in-out both\}/,'cold-start exit timing unchanged');
 assert.equal(water.match(/HANDOFF_KEY='([^']+)'/)[1],'fi2-island-handoff','the same key IslandLoading reads');
 // Restore: the smallest backward-compatible prop on the real component.
 assert.match(restore,/const play=\(\)=>\{if\(!found\)return;onDone\(true\);const apply=\(\)=>applyRestoredSave\(found\);if\(onPlay\)onPlay\(apply\);else apply\(\);\};/);
 assert.match(actions,/onPlay=\{apply=>\{applyRestore\.current=apply;void leave\('restored'\);\}\}/);}

// 7. Analytics: the title screen is counted by what it shows (st:view while `/` shows it), not by a path; the old /start stays a
// known path only so its past sessions still show.
assert.match(read('lib/analytics/core.ts'),/isStartSession=[^\n]*\(s\.counts\?\.\['st:view'\]\|\|0\)>0/);
assert.match(read('components/VisitTracker.tsx'),/if\(pathname!=='\/play'\|\|view!=='landing'\|\|!tracker\.current\)return;return watchStart\(window\);/);

// 10. /play (was `/` until Nov 3 2026) = the title screen first, then the game in place (lib/rootView.ts, components/root/*); /start is gone.
{const rv=read('lib/rootView.ts'),page=read('app/play/page.tsx'),sw=read('components/root/RootSwitch.tsx'),css=read('app/globals.css');
 // The pre-paint rule, run as the browser runs it: fresh → title screen; a tab in the game, ?from=, ?panel= → the game.
 // rootView.ts composes CRASH_BOOT + RESUME_BOOT (lib/playSession.ts) into ROOT_VIEW_BOOT: transpile both and take the real string.
 const TSO={compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}};
 let PS;const loadRV=(ctx)=>{const ls={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/loadSwitches.ts'),TSO).outputText,{module:ls,exports:ls.exports,URLSearchParams,...ctx});const ps={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/playSession.ts'),TSO).outputText,{module:ps,exports:ps.exports,require:(m)=>{if(m==='./loadSwitches')return ls.exports;throw new Error('landing loader: unexpected require '+m);},URLSearchParams,...ctx});const mc={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/muCoop.ts'),TSO).outputText,{module:mc,exports:mc.exports,URLSearchParams,process:{env:{}},...ctx});const RS={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/rootViewState.ts'),TSO).outputText,{module:RS,exports:RS.exports,URLSearchParams,...ctx});/* asset-stable2: the state half */const R={exports:{}};vm.runInNewContext(ts.transpileModule(rv,TSO).outputText,{module:R,exports:R.exports,require:m=>m==='./muCoop'?mc.exports:m==='./rootViewState'?RS.exports:ps.exports,URLSearchParams,...ctx});PS=ps.exports;return R.exports;};
 const BOOT=loadRV({}).ROOT_VIEW_BOOT;
 assert(/"resume"/.test(JSON.stringify(loadRV({}).GAME_FROM)),'GAME_FROM includes resume');
 const boot=(search,stored={},nav='navigate')=>{const html={dataset:{}};vm.runInNewContext(BOOT,{document:{documentElement:html},location:{search,hash:'',replace(){}},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},Date,URLSearchParams,
  performance:{getEntriesByType:()=>[{type:nav}]},sessionStorage:{getItem:k=>stored[k]??null}});return html.dataset.rootView;};
 assert.equal(boot(''),'landing','a fresh session sees the title screen');
 assert.equal(boot('?coffee=thanks'),'landing','the title screen\'s own donation return stays on it');
 assert.equal(boot('',{'fi2-in-game':'1'},'reload'),'landing','a reload shows the title screen and its water-fill Play, never the old loader (user)');
 assert.equal(boot('',{'fi2-in-game':'1'},'navigate'),'landing','…and so does visiting the address again');
 assert.equal(boot('',{'fi2-island-handoff':'tan'},'reload'),'game','the game\'s own hand-off reload (a restored save) lands in the game');
 assert.equal(boot('?from=arcade'),'game','/play?from=arcade goes straight to the game');
 assert.equal(boot('?from=flyer'),'landing','a printed link\'s tag (the QR card\'s ?from=flyer) shows the title screen (Oct 15 2026)');
 assert.equal(boot('?panel=about&coffee=thanks'),'game','the game\'s About return opens the game');
 assert.equal(boot('',null),'landing');
 {const html={dataset:{}};vm.runInNewContext(BOOT,{document:{documentElement:html},location:{search:'',hash:'',replace(){}},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},Date,URLSearchParams,sessionStorage:{getItem:()=>{throw new Error('blocked');}}});assert.equal(html.dataset.rootView,'landing','storage blocked: the title screen');}
 // The client rule is the same one.
 const out=ts.transpileModule(rv,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const store={};const R={exports:{}};vm.runInNewContext(ts.transpileModule(read('lib/rootViewState.ts'),TSO).outputText,{module:R,exports:R.exports,URLSearchParams,location:{search:''},sessionStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}}});/* asset-stable2: the client state is lib/rootViewState.ts (lib/rootView.ts re-exports it) */
 const V=R.exports;assert.equal(V.isInGame(''),false);assert.equal(V.isInGame('?from=museum'),true);assert.equal(V.isInGame('?coffee=thanks'),false);assert.equal(V.isInGame('?from=flyer'),false);
 let heard=0;const off=V.subscribeRootView(()=>heard++);V.rememberInGame();assert.equal(heard,0,'remembering (before a restore reload) does not switch the page');
 assert.equal(store['fi2-in-game'],'1');V.enterGame();assert.equal(heard,1,'Play switches it');assert.equal(V.rootViewSnapshot(),'game');off();
 // Decided before first paint, static, both screens prerendered; the game is its own chunk.
 assert.match(page,/<script dangerouslySetInnerHTML=\{\{__html:ROOT_VIEW_BOOT\}\}\/>\s*<RootSwitch landing=\{<Landing\/>\} loader=\{<IslandLoadingStatic\/>\}\/>/,'the flag script comes before both screens');
 assert.match(css,/html\[data-root-view=game\] \[data-root-landing\],html:not\(\[data-root-view=game\]\) \[data-root-game\]\{display:none\}/,'one screen shows, from the first paint');
 for(const f of ['app/play/page.tsx','components/root/RootSwitch.tsx','components/root/useRootView.ts','components/root/gameLoader.ts','components/IslandLoadingStatic.tsx','components/islandLoadingBoot.ts','lib/rootView.ts',...files.filter(f=>!f.endsWith('/Handoff.tsx')/* loaded on demand by the unused PlayButton */)])
  assert(!/^\s*import [^;]*from '(@\/components|\.\.?)\/(Town|IslandLoading|root\/Game)'/m.test(read(f)),`${f}: no static import of the game or the client loader (first load stays light)`);
 assert(!/^'use client'/.test(read('components/IslandLoadingStatic.tsx'))&&!/^'use client'/.test(read('components/LoadingBeanCast.tsx')),'the placeholder loader is plain HTML (no JS)');
 assert.match(read('components/IslandLoadingStatic.tsx'),/<LoadingBeanCast lite\/>/,'no cast preloads or inline images for title-screen visitors');
 // Play: one synchronous swap (the game was loaded by the water fill); a reload continues the placeholder's animations.
 assert.match(sw,/const Loaded=Game\?\?\(view==='game'\?loadedGame\(\):null\);/);
 assert.match(sw,/continueLoaderFrom\(placeholderStart\(\)\);flushSync\(\(\)=>setGame\(\(\)=>G\)\);/);
 assert.match(sw,/\{\(view!=='game'\|\|cover\)&&<div data-root-landing=""[^>]*>\{landing\}<\/div>\}/,'the title screen, or (Nov 4 2026) Play\'s cover over the game');assert.match(sw,/\{view!=='landing'&&<div data-root-game="">/);
 assert.match(read('components/IslandLoading.tsx'),/const from=takeLoaderContinuation\(\);\s*if\(from!==null&&screen\.current\)for\(const a of screen\.current\.getAnimations\(\{subtree:true\}\)\)a\.startTime=from;/);
 // Every way into Town marks the tab: /play, /play?from= (island-return) and a restored save's reload.
 assert.match(read('components/Town.tsx'),/useEffect\(\(\)=>\{rememberInGame\(\);[^\n]*takeResumeKind\(\)[^\n]*\},\[\]\);/);
 assert.match(read('components/root/Game.tsx'),/<Town\/><DevUnlock\/><SaveSync\/>/,'DevUnlock and SaveSync come with the game, as before');
 // /start is gone: no route, no redirect, nothing links to it.
 assert(!fs.existsSync(path.join(ROOT,'app/start')),'no app/start route');
 assert(!/source:\s*'\/start'/.test(read('next.config.mjs')),'no /start redirect: it 404s like any unknown path');
 const code=[];const walk=d=>{for(const e of fs.readdirSync(path.join(ROOT,d),{withFileTypes:true})){const f=`${d}/${e.name}`;if(e.isDirectory())walk(f);else if(/\.(tsx?|mjs|json)$/.test(e.name))code.push(f);}};
 for(const d of ['app','components','lib'])walk(d);code.push('next.config.mjs');
 const strip2=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1');
 // Analytics keeps '/start' as a path KEY for sessions recorded before it was removed (not a link).
 const ANALYTICS_KEYS=['app/admin/AnalyticsDashboard.tsx','lib/analytics/core.ts','lib/analytics/startReport.ts'];
 for(const f of code.filter(f=>!ANALYTICS_KEYS.includes(f)))assert(!/[`'"](https:\/\/futbolisland\.app)?\/start(?=[?#`'"\/])/.test(strip2(read(f))),`${f} links to /start`);
 assert.match(read('app/coffee/checkout/route.ts'),/'start'\?'\/play\?coffee=thanks'/,'the title screen\'s donation returns to /play?coffee=thanks');}
// iPhone SE landscape (667x375, docs/LANDSCAPE_AUDIT_OCT23.md batch 1): tighter vertical gaps, so For grown-ups / Privacy show without scrolling.
{// a phone held sideways: the buttons stand in one row, and nothing makes the page scroll
 const m=css.match(/@media\(max-height:500px\) and \(min-aspect-ratio:4\/3\)\{([\s\S]*?)\n\}/);assert(m,'sideways phone block');
 for(const re of [/\.screen\{min-height:0;/,/\.actions\{[^}]*grid-auto-flow:column/,/\.choices\{grid-auto-flow:column/])assert.match(m[1],re);
 assert.match(css,/@media\(max-height:400px\)\{\.card\{gap:6px;padding:10px 18px 8px\}\}/,'the saving-break card fits a 375 px high screen');}
console.log('landing ok');
