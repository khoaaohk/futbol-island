// Comic heat trim (Nov 29 2026, lib/graphics/comicHeatTrim.ts) guards. Run: node tests/comic-heat-trim.cjs
// 1. People geometry is SHARED by every bean and lib/graphics/npcShadowBatch.ts calls a bean mesh's onBeforeShadow by hand (to sync
//    its rows) without onAfterShadow: a shadow hook on a bean must never change the geometry's draw range (Nov 29 regression: a
//    far-people shadow cut did, and every near body vanished from the main view). beanSkin.ts's hooks may only sync.
// 2. The trims read "off" without the look (no window: Node).
// 3. The trim hooks stay where they are documented (world.ts shadow rule / bore hide, trainWorld.ts boreDepth).
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const bean=read('lib/graphics/beanSkin.ts');
const hooks=[...bean.matchAll(/onBeforeShadow\s*=([^;]*;)/g)].map(m=>m[1]);
assert(hooks.length>=1,'bean shadow hook not found');
for(const h of hooks)assert(!/setDrawRange|drawRange/.test(h),'a bean onBeforeShadow hook touches the shared draw range: '+h);
assert(!/onAfterShadow\s*=/.test(bean),'beanSkin.ts must not pair shadow hooks (npcShadowBatch calls onBeforeShadow alone)');
const trim=read('lib/graphics/comicHeatTrim.ts');
assert(/comicOn\(\)/.test(trim)&&/return false/.test(trim),'comicTrim must return false when the look is off');
const world=read('lib/town/world.ts');
assert(/comicTrim\('shadow'\)/.test(world)&&/comicTrim\('tunnel'\)/.test(world),'world.ts trims missing');
assert(/get boreDepth\(\)/.test(read('lib/town/trainWorld.ts')),'trainWorld.ts boreDepth missing');
console.log('comic-heat-trim: ok ('+hooks.length+' bean shadow hook(s) sync only)');
