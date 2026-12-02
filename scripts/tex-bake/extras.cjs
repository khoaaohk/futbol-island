// tex-more (Dec 2 2026): the bake's `extra` step: pictures made OUTSIDE the island build, drawn by the game's own makers in the bake page
// after the build (capture.cjs `extra` / `extra2`, phase 'extra'). Shared by scripts/bake-textures.cjs and tests/tex-bake.cjs.
// Vending: its product pictures arrive async; the atlas is drawn twice (the first warms the decode cache, like the train wraps; its
// record dropped); the kept one is read after its pictures have landed (network idle + settle).
const EXTRA_MODULES=['lib/graphics/beanSkin.ts','lib/graphics/shirtNumbers.ts','lib/graphics/comicFx.ts','lib/graphics/comicSky.ts','lib/town/jobs/jobScene.ts',
 'lib/town/jobs/jobBadges.ts','lib/town/coachPractice.ts','lib/town/practiceNpcs.ts','lib/town/fishing/fishingWorld.ts','lib/graphics/knockoutCountdown.ts','lib/graphics/vendingMachines.ts','lib/town/vendingCatalog.ts'];
const extra=async()=>{const R=window.__req,T=R('node_modules/three/build/three.cjs');window.__phase('extra');
 R('lib/graphics/beanSkin.ts').beanFaceAtlas();R('lib/graphics/shirtNumbers.ts').shirtDigitAtlas();R('lib/graphics/comicFx.ts').fxAtlas();
 R('lib/graphics/comicSky.ts').createComicSky(new T.Color(),new T.Vector3(0,1,0));
 R('lib/town/jobs/jobScene.ts').labelAtlas();R('lib/town/jobs/jobBadges.ts').badgeTexture();
 const C=R('lib/town/coachPractice.ts');for(const d of R('lib/town/practiceNpcs.ts').PRACTICE_NPCS)C.coachTagTexture(d);
 R('lib/town/fishing/fishingWorld.ts').signTexture();
 const K=R('lib/graphics/knockoutCountdown.ts');for(const t of ['3','2','1','GO!'])K.knockoutLabelTexture(t);K.knockoutBurstTexture();
 const n=window.__REC.length;R('lib/graphics/vendingMachines.ts').drawAtlas(R('lib/town/vendingCatalog.ts').VENDING_MACHINES,()=>null);window.__REC.splice(n);};
const extra2=async()=>{const R=window.__req;R('lib/graphics/vendingMachines.ts').drawAtlas(R('lib/town/vendingCatalog.ts').VENDING_MACHINES,()=>null);};
module.exports={EXTRA_MODULES,extra,extra2};
