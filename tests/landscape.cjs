// LANDSCAPE (owner, Dec 21 2026: "the option to rotate the game ... all the thumb controls, action buttons, menus, buttons, slide-outs,
// and all the UI elements are working properly"). The island plays upright AND sideways; the Arcade keeps its portrait-only card.
// Pure rules (orientation modes, the stick zone sideways, the camera's aspect rules) + the source wiring. The live check is the
// headless multi-touch run in .claude/worktrees/_recovery-nov20/landscape/. Run: node tests/landscape.cjs
const assert = require('node:assert/strict'), fs = require('node:fs'), ts = require('typescript'), vm = require('node:vm'), path = require('node:path');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const load = (f, ctx = {}) => { const m = { exports: {} }; vm.runInNewContext(ts.transpileModule(read(f), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { module: m, exports: m.exports, Math, ...ctx }); return m.exports; };

// ---- L1 orientation modes: island = any; Arcade pin = portrait; a landscape game > an either-way game > the pin > the island
{
  const loc = { search: '' }, O = load('lib/orientationMode.ts', { location: loc });
  assert.equal(O.getOrientationMode(), 'portrait', 'every other screen: portrait-only as before');
  // Owner Dec 21 11:45: rotation hidden for now (ISLAND_LANDSCAPE false): the island stays portrait-only unless ?landscape=1.
  assert.equal(O.ISLAND_LANDSCAPE, false, 'landscape is hidden by default');
  { const off = O.requestIslandOrientation(); assert.equal(O.getOrientationMode(), 'portrait', 'hidden: the island is portrait-only'); off(); }
  loc.search = '?landscape=1';
  const island = O.requestIslandOrientation();
  assert.equal(O.getOrientationMode(), 'any', 'with ?landscape=1 the island plays either way up');
  assert.equal(O.wrongOrientationQuery(O.getOrientationMode()), 'not all', 'no card and no pause (blur) on the island');
  const pin = O.pinPortraitOnly();
  assert.equal(O.getOrientationMode(), 'portrait', 'the Arcade inside the island: portrait-only, the card as before');
  assert.equal(O.arcadePinned(), true);
  assert.equal(O.portraitCardShown({ matches: true }), true, 'sideways in the Arcade: the card covers the screen');
  const run = O.requestAnyOrientation();
  assert.equal(O.getOrientationMode(), 'any', 'Breakaway Run in the Arcade: either way, as before');
  const strikers = O.requestLandscape();
  assert.equal(O.getOrientationMode(), 'landscape', 'Strikers: sideways, as before');
  strikers(); strikers(); run();
  assert.equal(O.getOrientationMode(), 'portrait', 'back in the Arcade room: portrait (a double release never under-counts)');
  pin();
  assert.equal(O.getOrientationMode(), 'any', 'back on the island: either way again, no stuck card');
  assert.equal(O.arcadePinned(), false);
  assert.equal(O.portraitCardShown({ matches: true }), false, 'sideways on the island: nothing waits behind a card');
  island();
  assert.equal(O.getOrientationMode(), 'portrait', 'leaving the game: portrait-only for the other screens');
  let n = 0; const off = O.subscribeOrientationMode(() => n++); const a = O.requestIslandOrientation(), b = O.requestIslandOrientation();
  assert.equal(n, 1, 'title screen + Town both hold it: one change'); a(); assert.equal(O.getOrientationMode(), 'any'); b(); assert.equal(O.getOrientationMode(), 'portrait'); off();
}

// ---- L2 the stick zone sideways: left part of the screen, sized by thumb reach, inside the safe area, never under the buttons
{
  const F = load('lib/town/floatingStick.ts');
  const land = { top: 0, right: 59, bottom: 21, left: 59 }, none = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const [w, h] of [[844, 390], [932, 430], [956, 440], [915, 412], [667, 375]]) {
    for (const ins of [land, none]) {
      const z = F.stickZone(w, h, ins, 64, w - 200);
      assert.equal(z.left, 12, `${w}x${h}: starts at the edge guard (the notch side is glass under the thumb; the ring is drawn inside the safe area)`);
      assert(z.right <= w * .5 + 1e-9, `${w}x${h}: never past the middle`);
      assert(z.right <= ins.left + F.LAND_REACH + 1e-9, `${w}x${h}: capped by thumb reach`);
      assert(z.right - z.left >= 300, `${w}x${h}: room for the thumb (${Math.round(z.right - z.left)} px)`);
      assert(z.bottom <= h - ins.bottom - 8 + 1e-9 && z.top >= 64 + 12 - 1e-9, `${w}x${h}: below the HUD row, above the home bar`);
    }
  }
  const wide = F.stickZone(1400, 480, none, 64, 1200);
  assert.equal(wide.right, F.LAND_REACH, 'a very wide short screen: thumb reach, not 50 % of the width');
  assert.equal(F.stickZone(844, 390, land, 64, 300).right, 288, 'the right-side buttons / radar still cut it (12 px clear)');
  // portrait unchanged
  assert.equal(F.stickZone(390, 844, none, 100, 166).right, 390 * F.STICK_ZONE_SHARE, 'portrait: the left 55 % as before');
  // the floating stick's neutral point is the touch itself in any orientation (no % of width in it)
  const o = { x: 300, y: 200 }; assert.deepEqual({ ...F.floatStick(o, 300, 200) }, { x: 0, y: 0, followed: false });
}

// ---- L3 the camera sideways: the wide-screen rules by ASPECT, never the portrait-phone ones
{
  const W = load('lib/town/walkControl.ts');
  for (const [w, h] of [[844, 390], [932, 430], [956, 440], [915, 412]]) {
    assert.equal(W.isPhoneViewport(w, h, true), true);
    const d = W.cameraDollyFor(w / h, true, 'walk'); assert(d < 1 && d > .4, `${w}x${h}: the follow camera dollies in (${d.toFixed(2)}), the view is not 4.7x wider`);
    assert.equal(W.cameraDollyFor(h / w, true, 'walk'), 1, 'portrait: unchanged');
    assert.equal(W.cameraDollyFor(w / h, false, 'walk'), 1, 'desktop: unchanged');
  }
  const core = read('lib/town/camViews/core.ts');
  assert.match(core, /export const portraitK=\(aspect:number\)=>clamp01\(\(1\.3-aspect\)\/\.5\)/, 'portrait framing fades out by aspect 1.3');
  assert.match(core, /lkPhone=!!f\.phone&&env\.aspect<1/, 'LOOK.phone arm: portrait only');
  assert.match(core, /cap=env\.aspect<1\?WIDE\.phone:WIDE\.desk/, 'Behind wide cap: desk rule sideways');
  assert.match(core, /!CAM6\.phoneOnly\|\|env\.aspect<1/, 'cam6 wall slide: portrait only');
}

// ---- L4 wiring: who holds what; the stick lets go on a turn; no pause on the island
{
  const town = read('components/Town.tsx'), sw = read('components/root/RootSwitch.tsx'), lock = read('components/RotateLock.tsx'), rt = read('lib/town/liveJoinRuntime.ts');
  assert.match(sw, /useEffect\(\(\)=>requestIslandOrientation\(\),\[\]\)/, 'the title screen holds it (first visit sideways: no card)');
  assert.match(town, /useEffect\(\(\)=>requestIslandOrientation\(\),\[\]\);useEffect\(\(\)=>\{if\(arcadeOpen\)return pinPortraitOnly\(\);\},\[arcadeOpen\]\)/, 'Town holds it; the Arcade pins portrait while open');
  assert.match(town, /matchMedia\('\(orientation:portrait\)'\),turned=\(\)=>\{fingers\.clear\(\);delete el\.dataset\.pinch;joystickBounds\.current=null;if\(joystickPointer\.current!==null\)releaseStick\(\);\}/, 'a turn mid-press lets the stick go and clears the pinch flag');
  assert.match(lock, /startsWith\('\/arcade'\) \|\| arcadePinned\(\)/, 'the card in the in-page Arcade has its Back');
  assert.match(rt, /get sideways\(\)\{return portraitCardShown\(sideways\);/, 'a joined live game only waits while the card shows');
  assert(!/requestIslandOrientation|pinPortraitOnly/.test(read('components/ArcadeRoom.tsx') + read('components/arcade/GameLayer.tsx')), 'the Arcade code is untouched');
}
// ---- L5 the CSS that makes the short sideways screen fit
{
  const g = read('app/globals.css'), cards = read('components/CardCollection.tsx'), cardCss = read('components/CardCollection.module.css');
  assert.match(g, /@media \(orientation:landscape\) and \(max-height:500px\) and \(min-height:351px\) and \(pointer:coarse\)\{\n \.town-app\.town-app:not\(\.in-lesson\):has\(\.hud-stack>\[data-hud-slot=toast\]\) \.town-minimap:not\(\.is-collapsed\):not\(\.is-minimized\)\{scale:\.76;transform-origin:100% 100%\}/, 'a docked note never lies over the radar on a 390 px tall phone');
  for (const f of ['IslandBalanceDrawer', 'Fishbook', 'CharacterCustomizer', 'NpcConversation']) assert.match(read(`components/${f}.module.css`), /@media\(orientation:landscape\) and \(pointer:coarse\)\{\.dialog\[open\] \.panel\.panel\{box-sizing:border-box;border-left:env\(safe-area-inset-left,0px\) solid transparent!important;border-right:env\(safe-area-inset-right,0px\) solid transparent!important\}\}/, f + ': content inside the notch side');
  assert.match(read('components/StampBook.module.css'), /max\(16px,env\(safe-area-inset-right\)\) max\(14px,env\(safe-area-inset-bottom\)\) max\(16px,env\(safe-area-inset-left\)\)/, 'stamp book: Done + pager inside the safe area');
  assert.match(cards, /land=!spread&&H>0&&H<480&&W>H/, 'card binder: the sideways phone layout');
  assert.match(cardCss, /@media\(orientation:landscape\) and \(max-height:479px\)\{\n \.dock\{left:auto;right:calc\(12px \+ env\(safe-area-inset-right,0px\)\)/, 'card binder: the dock at the side (same test as `land`)');
  // the binder page fits the height sideways (the geometry of CardCollection.tsx, land branch)
  for (const H of [375, 390, 412, 430, 440]) { const head = 64, dock = 26, cover = 5, headH = 26, inner = 8, gap = 10, pp = 2; const availH = H - head - dock - cover * 2, byH = ((availH - inner * 2 - headH - gap * 2) / 3 - pp * 2) / 1.4 + pp * 2, pocketW = Math.max(40, Math.floor(Math.min(byH, 230))), pocketH = Math.round((pocketW - pp * 2) * 1.4 + pp * 2), pageH = pocketH * 3 + gap * 2 + inner * 2 + headH; assert(head + pageH + cover * 2 <= H - dock + 2, `binder page fits at ${H} px (${head + pageH + cover * 2})`); assert(pocketW >= 50, `pockets stay readable at ${H} px (${pocketW})`); }
}
// ---- L6 (after build 2; CSS / one attribute, checked by injecting them into the served page): lure panel, capsule label, radar for a 2nd finger
{
  assert.match(read('components/FishingLureButton.module.css'), /@media\(orientation:landscape\) and \(max-height:500px\)\{\.panel\{right:calc\(var\(--fish-action-size,58px\) \+ 12px\);bottom:0;max-height:calc\(100dvh - var\(--control-bottom,16px\) - 76px - env\(safe-area-inset-top,0px\)\)/, 'lure panel: beside the button, under the top bar');
  assert.match(read('components/GashaponMachineFace.module.css'), /@media\(orientation:landscape\) and \(max-height:500px\)\{\.trayLabel\{left:calc\(100% \+ 10px\);top:50%;transform:translateY\(-50%\)\}\}/, 'capsule tray label: beside the tray sideways');
  assert.match(read('components/Town.tsx'), /id="corner-map" className="minimap-content" data-hud-press=""/, 'the radar opens the map for any finger');
  assert.match(read('lib/town/hudPress.ts'), /PRESS_SCOPE = '[^']*\[data-hud-press\]'/, 'hudPress honours data-hud-press');
}
// ---- L7 the Welcome tour card never passes the bottom edge (844 x 390: 'Follow your Path' had Back / Next cut)
{
  assert.match(read('components/IslandOnboarding.tsx'), /'--tour-max':`\$\{Math\.max\(160,viewportHeight-12-cardTop\)\}px`/, 'the placed top travels to the CSS as --tour-max');
  assert.match(read('components/IslandOnboarding.module.css'), /max-height:min\(calc\(100dvh - 24px\),var\(--tour-max,100dvh\)\)!important/, 'the card ends 12 px above the bottom wherever it was placed');
}
// ---- L8 LANDREL heat guard: weak / mid phones sideways draw a shorter content distance + a narrower Behind lens; strong phones + desktop as before
{
  const core = read('lib/town/camViews/core.ts'), idx = read('lib/town/camViews/index.ts');
  const m = core.match(/export const LAND_GUARD=\{aspect:([\d.]+),far:(\d+),fov:(\d+)\};/); assert(m, 'LAND_GUARD in core.ts');
  const [asp, far, fov] = m.slice(1).map(Number), LF = +core.match(/export const LOW_FAR=\{desktop:\d+,phone:(\d+)/)[1], BF = +core.match(/export const BEHIND=\{[^}]*?fov:(\d+)/)[1];
  assert.equal(asp, 1.3, 'sideways = the aspect where the portrait framing has faded out (portraitK)');
  assert(far > 40 && far <= LF, `content distance ${far} m: never over the phone's ${LF} m (MID's 180 never applies sideways)`);
  assert(fov >= 40 && fov <= BF, `Behind lens ${fov} deg: never wider than the landscape ${BF}`);
  assert.match(core, /if\(e\.land\)o\.fov=Math\.min\(o\.fov,LAND_GUARD\.fov\)/, 'Behind you: the lens cap only with the guard on');
  assert.match(core, /env\.land=!!f\.land;/, 'the frame hands the guard to the director every frame');
  assert.match(idx, /fr\.land=phone&&tc\.tier!=='strong'&&cam\.aspect>LAND_GUARD\.aspect;/, 'phones only (coarse pointer), weak / mid only, sideways only');
  assert.match(idx, /contentDist\(fr\.land\?LAND_GUARD\.far[^:]*:tc\.tier==='mid'&&!xs\?MID\.far:lowFar/, 'the content distance: the guard first, else MID / the device as before');
}
console.log('landscape: OK');
