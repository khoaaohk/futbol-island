// tex-bake family table (P1a, Dec 1 2026). Classifies every texture constructed during the island build (capture.cjs) by its creation
// site: the first game frame of its constructor stack, "file fn" (line numbers only where one function makes two textures).
// Texture id scheme (shared with the material-table job): tex:<family>:<instance>. Families made in loops (sign plates) take the slug of
// the text drawn on them as instance (deduplicated in build order: ~2, ~3), which survives edits of the calling code.
// outcome: 'bake' (static: drawn at build in headless Chrome, shipped as an atlas) | 'split' (static art baked; a small live part stays on
// the phone: liveRect) | 'live' (changes at run time: never baked) | 'file' (already a downloaded image) | 'data' (a computed DataTexture,
// not a 2D canvas: out of P1a scope, listed) | 'unused' (made but bound to nothing in the comic look).
// area: the island area the picture belongs to (signs: one family of their own; P5 can split it by plate position later).
// signsRow: row of SIGNS-INVENTORY-DEC1.md section 1.
const RULES=[
 {at:/^lib\/graphics\/waterSurface\.ts:\d+ /,family:'water-surface',outcome:'data',area:'misc',why:'1x1 placeholder data texture of the live water'},
 {at:/^lib\/graphics\/waterRipples\.ts:\d+ (createWaterRipples|paintRipples)/,family:'ripple',inst:()=>'sea',outcome:'bake',area:'misc',standalone:true,signsRow:23,why:'static tile, only its offset animates (RepeatWrapping: own file)'},
 {at:/^lib\/town\/world\.ts:\d+ (sign|drawSignPlate)$/,family:'sign',inst:'text',outcome:'bake',area:'signs',signsRow:7,why:'static text plate'},
 {at:/^lib\/town\/parkingGarage\.ts:\d+ parkingFloorTexture/,family:'parking',inst:()=>'floor',outcome:'bake',area:'town',signsRow:15},
 {at:/^lib\/town\/parkingGarage\.ts:\d+ parkingSignTexture/,family:'parking',inst:()=>'signs',outcome:'bake',area:'town',signsRow:16},
 {at:/^lib\/town\/kitShopExterior\.ts:\d+ /,family:'kitshop',inst:()=>'lettering',outcome:'bake',area:'town',signsRow:13},
 {at:/^lib\/town\/world\.ts:\d+ (buildArcadeNeon|drawArcadeHalo)/,family:'arcade-neon',inst:()=>'halo',outcome:'bake',area:'town',signsRow:8,why:'static; only material opacity changes'},
 {at:/^lib\/town\/museumExterior\.ts:\d+ /,family:'museum',inst:()=>'lettering',outcome:'bake',area:'town',signsRow:14},
 {at:/^lib\/town\/seasideCafeWorld\.ts:\d+ /,family:'cafe',inst:()=>'signs',outcome:'split',area:'coast',signsRow:28,liveRect:[512,0,512,384],why:'chalkboard rect R.board is redrawn by drawFixtures (Town.tsx) near the café; the rest is static'},
 {at:/^lib\/town\/comicBeachDress\.ts:\d+ /,family:'comic-beach',inst:()=>'atlas',outcome:'bake',area:'beach',signsRow:3},
 {at:/^lib\/town\/comicFacadesDress\.ts:\d+ /,family:'comic-facades',inst:()=>'atlas',outcome:'bake',area:'town',signsRow:1},
 {at:/^lib\/town\/comicPlazaDress\.ts:\d+ /,family:'comic-plaza',inst:()=>'atlas',outcome:'bake',area:'plaza',signsRow:5},
 {at:/^lib\/town\/comicMatchdayDress\.ts:\d+ /,family:'comic-matchday',inst:()=>'atlas',outcome:'bake',area:'stadium',signsRow:2},
 {at:/^lib\/town\/comicHarbourDress\.ts:\d+ /,family:'comic-harbour',inst:()=>'atlas',outcome:'bake',area:'harbour',signsRow:6},
 {at:/^lib\/town\/comicParkDress\.ts:\d+ /,family:'comic-park',inst:()=>'atlas',outcome:'bake',area:'park',signsRow:4},
 {at:/^lib\/town\/plazaFlags\.ts:\d+ /,family:'plaza-flags',inst:()=>'atlas',outcome:'bake',area:'plaza',signsRow:12},
 {at:/^lib\/graphics\/comicGround\.ts:\d+ /,family:'comic-ground',outcome:'data',area:'misc',signsRow:27,why:'DataTexture computed in JS (no canvas); module singleton'},
 {at:/^lib\/town\/world\.ts:\d+ Object\.boardMaterial/,caller:/^lib\/town\/trainWorld\.ts/,family:'station-board',inst:()=>'atlas',outcome:'bake',area:'rail',signsRow:9},
 {at:/^lib\/town\/world\.ts:\d+ Object\.boardMaterial/,caller:/^lib\/town\/railComic\.ts/,family:'rail-comic',inst:()=>'atlas',outcome:'bake',area:'rail',signsRow:10},
 {at:/^lib\/town\/stadiumWorld\.ts:\d+ img\.onload/,family:'stadium-logo',outcome:'file',area:'stadium',why:'an image file the game already downloads (PITCH_LOGO.url)'},
 {at:/^lib\/town\/stadiumWorld\.ts:\d+ eval/,kind:'canvas',w:512,family:'stadium-logo',outcome:'file',area:'stadium',why:'brand-fi (Dec 14 2026): the centre mark drawn at run time by dripfc.ts brandArt (the wordmark; nothing baked, as the MLS GO picture was not)'},
 {at:/^lib\/town\/trainRunning\.ts:\d+ buildBoards/,family:'departure-boards',outcome:'live',area:'rail',signsRow:30,why:'next-train rows redrawn at 1 Hz'},
 {at:/^lib\/town\/trainWraps\.ts:\d+ /,family:'train-wraps',inst:()=>'atlas',outcome:'bake',area:'rail',signsRow:11,why:'baked AFTER the club art arrives (the final picture)'},
 {at:/^lib\/town\/fishing\/fishSilhouette\.ts:\d+ /,family:'fish-silhouette',outcome:'data',area:'misc',why:'computed DataTexture'},
 {at:/^lib\/graphics\/lighthouseBeam\.ts:\d+ /,family:'lighthouse',outcome:'data',area:'misc',why:'computed DataTexture (32x16 / 24x24)'},
 {at:/^lib\/town\/world\.ts:\d+ buildTownStepsInner/,kind:'data',family:'lamp-pool',outcome:'data',area:'misc',why:'half-float DataTexture (comic lamp pools): not RGBA8'},
 // ---- tex-more (Dec 2 2026): pictures made OUTSIDE the island build (Town / runtime modules), captured by the bake's `extra` step
 // (scripts/bake-textures.cjs calls the game's own makers). set 2 = off alone with `&pb_tex2=0`. codec 'raw' = the exact RGBA bytes
 // three uploads, gzip (lossless: data textures and masks whose values a shader thresholds); else UASTC like the rest. pack: small
 // pictures packed together (area 'extra'); job labels and vending are atlases of one.
 {at:/^lib\/town\/jobs\/jobScene\.ts:\d+ (?:Object\.)?labelAtlas$/,family:'job-labels',inst:()=>'atlas',outcome:'bake',area:'extra',set:2,signsRow:17},
 {at:/^lib\/town\/jobs\/jobBadges\.ts:\d+ (?:Object\.)?badgeTexture$/,family:'job-badge',inst:()=>'pin',outcome:'bake',area:'extra',set:2,pack:true,signsRow:18},
 {at:/^lib\/town\/coachPractice\.ts:\d+ (?:Object\.)?coachTagTexture$/,family:'coach-tag',inst:'text',outcome:'bake',area:'extra',set:2,pack:true,signsRow:21},
 {at:/^lib\/town\/fishing\/fishingWorld\.ts:\d+ (?:Object\.)?signTexture$/,family:'fishing-sign',inst:()=>'rosa',outcome:'bake',area:'extra',set:2,pack:true,signsRow:20},
 {at:/^lib\/graphics\/knockoutCountdown\.ts:\d+ (?:Object\.)?knockoutLabelTexture$/,family:'knockout',inst:'text',outcome:'bake',area:'extra',set:2,pack:true,signsRow:35},
 {at:/^lib\/graphics\/knockoutCountdown\.ts:\d+ (?:Object\.)?knockoutBurstTexture$/,family:'knockout-burst',inst:()=>'burst',outcome:'bake',area:'extra',set:2,pack:true,signsRow:35},
 {at:/^lib\/graphics\/vendingMachines\.ts:\d+ (?:Object\.)?drawAtlas$/,family:'vending',inst:()=>'atlas',outcome:'split',area:'extra',set:2,signsRow:29,liveRect:[376,440,112,101],why:'coin readout R.coin = the player balance (refreshCoins): a live canvas sampled over that rect'},
 {at:/^lib\/graphics\/beanSkin\.ts:\d+ (?:Object\.)?faceTexture$/,family:'bean-face',inst:()=>'atlas',outcome:'bake',area:'extra',set:2,codec:'raw',signsRow:25,why:'4 coverage masks packed in RGBA (data): lossless'},
 {at:/^lib\/graphics\/comicSky\.ts:\d+ (?:Object\.)?createComicSky$/,family:'sky',inst:()=>'atlas',outcome:'bake',area:'extra',set:2,codec:'raw',signsRow:26,why:'cloud fields the shader thresholds (data): lossless'},
 {at:/^lib\/graphics\/comicFx\.ts:\d+ (?:Object\.)?fxAtlas$/,family:'comic-fx',inst:()=>'atlas',outcome:'bake',area:'extra',set:2,codec:'raw',signsRow:19,why:'FX shape mask: lossless'},
 {at:/^lib\/graphics\/shirtNumbers\.ts:\d+ (?:Object\.)?shirtDigitAtlas$/,family:'shirt-digits',inst:()=>'atlas',outcome:'bake',area:'extra',set:2,codec:'raw',why:'digit coverage mask (R fill, G outline): lossless'},
 {at:/^lib\/town\/world\.ts:\d+ buildTownStepsInner/,kind:'canvas',w:128,family:'lamp-pool-classic',outcome:'unused',area:'misc',signsRow:22,why:'classic pool canvas: made, bound to nothing in the comic look (R candidate)'},
];
const slug=s=>String(s).normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'x';
/** textures: capture.cjs metas (build order). Returns the same array with .family .id .outcome .area ... set; unknown -> outcome 'unclassified'. */
function classify(textures){const used=new Map();
 for(const t of textures){const at=t.at[0]||'',caller=t.at[1]||'';
  const r=RULES.find(r=>r.at.test(at)&&(!r.caller||r.caller.test(caller))&&(!r.kind||r.kind===t.kind)&&(!r.w||r.w===t.w));
  if(!r){Object.assign(t,{family:'?',id:'tex:?:'+t.i,outcome:'unclassified',area:'?'});continue;}
  let inst=r.inst==='text'?slug((t.ink&&t.ink.texts.join(' '))||'blank'):typeof r.inst==='function'?r.inst(t):String(t.w)+'x'+t.h;
  let id=`tex:${r.family}:${inst}`;const n=(used.get(id)||0)+1;used.set(id,n);if(n>1)id+='~'+n;
  Object.assign(t,{family:r.family,id,outcome:r.outcome,area:r.area,standalone:!!r.standalone,set:r.set||1,codec:r.codec||'uastc',pack:!!r.pack,signsRow:r.signsRow??null,liveRect:r.liveRect||null,why:r.why||''});}
 return textures;}
module.exports={classify,RULES,slug};
