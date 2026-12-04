// ONE exit animation from every arcade game into the Arcade room (owner, Dec 3 2026: "when playing the arcade games and exit the
// arcade games into the arcade, make sure they all have the same animations"). _recovery-nov20/ARCADE-EXIT-DEC3.md.
// Fails when a game (new or old, in-page or /arcade page) closes without the shared exit (ArcadeRoom exitGame + the cabinet glow).
// Run: node tests/arcade-exit-shared.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const read=f=>fs.readFileSync(f,'utf8');
const room=read('components/ArcadeRoom.tsx'),layer=read('components/arcade/GameLayer.tsx'),glow=read('components/arcade/GameGlow.tsx'),css=read('components/arcade/GameGlow.module.css');
const {arcadeCabinets,arcadeUnplaced,arcadeStand}=require('../lib/arcade/arcadeCatalog.ts');
const X=require('../lib/arcade/gameExit.ts');

// 1. Every game the room can open closes through exitGame: no game gets the raw `back` any more.
assert.doesNotMatch(room,/onExit=\{back\}/,'no game closes with the raw back (it skips the exit glow)');
const branch=room.slice(room.indexOf('{game&&hosted&&gameOpensInpage(game)?'),room.indexOf('</div>:<>',room.indexOf('{game&&hosted&&gameOpensInpage(game)?')));
assert.ok(branch.length>200,'found the game branch');
const exits=branch.match(/onExit=\{[^}]*\}/g)||[];
assert.ok(exits.length>=13);for(const e of exits)assert.equal(e,'onExit={exitGame}',`every game's onExit is exitGame (${e})`);
assert.match(branch,/<GameLayer id=\{game\}[^/]*?onExit=\{exitGame\}\/>/,'in-page games: the layer closes through exitGame');
const fallback3d=(room.match(/const gameComponents=\{([^}]*)\}/)||[])[1]||'';
for(const c of [...arcadeCabinets,...arcadeUnplaced]){
 const named=branch.includes(`game==='${c.id}'?`),stage=new RegExp(`\\b${c.id}:`).test(fallback3d);
 assert.ok(named||stage,`${c.id}: the room renders it (named branch or the shared 3D stage) with onExit={exitGame}`);
}
// 2. The other ways out are the same exit: the rotate card's shared event, an in-page game's history pop (GameLayer -> onExit).
assert.match(room,/const leave=\(\)=>gameOpen\.current\?exitGameRef\.current\(\):leaveRef\.current\(\);window\.addEventListener\(ARCADE_EXIT_EVENT/,'shared exit event -> exitGame');
assert.match(layer,/<Game kind=\{id\} onExit=\{\(\)=>\{backed\.current=true;onExit\(\);\}\}\/>/,'in-page game Back -> the layer onExit');
assert.match(layer,/backed\.current=true;exitRef\.current\(\);/,'swipe / browser Back -> the layer onExit');
// 3. The games themselves: every game component hands its Back controls (top bar + pause card) to its onExit prop.
const gameFiles=fs.readdirSync('components/games').filter(f=>/Game(3D)?\.tsx$/.test(f)&&!/^ArcadeGame3D/.test(f));
for(const f of gameFiles){const s=read(`components/games/${f}`);if(!/ArcadeTopBar|ArcadeGame3D/.test(s))continue;
 if(/ArcadeTopBar/.test(s)){assert.match(s,/<ArcadeTopBar[\s\S]{0,400}?onBack=\{/,`${f}: top bar Back`);assert.match(s,/onExit\(\)/,`${f}: its Back calls onExit()`);}
 else assert.match(s,/onExit=\{onExit\}|onExit=\{props\.onExit\}/,`${f}: passes onExit to the shared 3D stage`);}
// 4. One glow: opening and leaving share the module and the cabinet colour; the page games open with it too.
assert.match(layer,/import \{GamePowerOn\} from '\.\/GameGlow';/);assert.match(layer,/<GamePowerOn color=\{color\}\/>/);
assert.doesNotMatch(read('components/arcade/GameLayer.module.css'),/powerOn/,'the power-on lives in GameGlow only');
assert.match(branch,/<GamePowerOn color=\{arcadeCabinets\.find\(c=>c\.id===game\)\?\.color\}\/>$/,'/arcade page games open with the same glow');
assert.match(room,/\{gameExit&&<GameExitGlow phase=\{gameExit\.phase\} color=\{gameExit\.color\} onDone=/,'one exit glow element');
assert.match(glow,/data-game-exit=\{phase\}/);
// 5. Timing: cover 0.14 s ease-in, reveal = the power-on (0.26 s ease-out, same keyframes); opacity only; reduced motion: none.
assert.equal(X.GAME_EXIT_COVER_MS,140);assert.equal(X.GAME_EXIT_REVEAL_MS,260);assert.ok(X.GAME_EXIT_HOLD_CAP_MS<=2000);
assert.match(css,/\.powerOn\{[^}]*animation:powerOn \.26s ease-out both\}/);
assert.match(css,/\.exit\[data-game-exit="cover"\]\{animation:exitCover \.14s ease-in both\}/);
assert.match(css,/\.exit\[data-game-exit="reveal"\]\{animation:powerOn \.26s ease-out both\}/,'the reveal IS the power-on');
for(const k of css.match(/@keyframes [^{]+\{(?:[^{}]*\{[^}]*\})+\}/g))assert.doesNotMatch(k.replace(/@keyframes \w+/,''),/transform|width|height|top|left|filter/,'opacity-only keyframes');
assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{[^}]*\}\.exit\{display:none\}\}/);
assert.match(room,/if\(matchMedia\('\(prefers-reduced-motion:reduce\)'\)\.matches\)\{back\(\);return;\}/,'reduced motion: the game closes at once');
// 6. Landing: a game opened by its own link (/arcade?game=<id>) lands at its cabinet, like an in-page game.
assert.match(room,/if\(!hosted&&cab&&!position\.current\)position\.current=arcadeStandSpot\(cab\);/);
for(const c of arcadeCabinets){const s=X.arcadeStandSpot(c);assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.z));
 assert.ok(Math.abs(Math.hypot(s.x-c.x,s.z-c.z)-arcadeStand(c.id))<1e-9,`${c.id}: stands arcadeStand() from the cabinet`);}
// 7. rc-lag7: the hold ends when the room has drawn (polled), never keyed on `ready`: on /arcade a game opened from a built room keeps
//    ready=true and the rebuild batches false->true into one render, so a ready-keyed effect waited the whole HOLD_CAP (lineup / rollball 1.6 s).
{const m=room.match(/useEffect\(\(\)=>\{if\(gameExit\?\.phase!=='hold'\|\|game\)return;[\s\S]*?\},\[([^\]]*)\]\);/);
 assert.ok(m,'the hold effect exists');assert.equal(m[1].replace(/\s/g,''),'gameExit?.phase,game','hold effect deps: phase + game only (not ready)');
 assert.match(m[0],/room\.current\?\.state\.draws\?\?0\)>0&&\+\+n>=2/,'reveal after two drawn frames of the live room');
 assert.match(m[0],/cancelAnimationFrame\(f\)/,'the poll stops on cleanup');}
// rc-lag9 (Dec 3 2026): the top bar's Back fires on the tap (no NavigationButton 240 ms fold), so the cover starts on the same frame
{const bar=read('components/arcade/ArcadeTopBar.tsx');assert.match(bar,/<BackButton label="Arcade"[^>]*\bimmediate\b[^>]*\/>/,'ArcadeTopBar Back is immediate (glow starts at the tap)');
 const nav=read('components/DoneButton.tsx');assert.match(nav,/if\(immediate\|\|[^\n]*?\)\{onNavigate\(\);busy\.current=false;return;\}/,'NavigationButton immediate calls onNavigate synchronously');
 const room=read('components/ArcadeRoom.tsx');assert.match(room,/exitGameBusy\.current=true;setGameExit\(\{phase:'cover'/,'exitGame sets the cover phase synchronously (no timer before the cover)');}
console.log(`arcade-exit-shared: PASS (${exits.length} game exits, ${gameFiles.length} game files, ${arcadeCabinets.length} cabinets)`);
