#!/usr/bin/env node
// Test switches ride every page hop out of the island and back (lib/carryQuery.ts) + lag_mureturn (DARK): the arcade PAGE's Exit adds
// mu_coop=1 to the /play return. _recovery-nov20/MU-RETURN-DEC3.md. Run: node tests/mu-return.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={},extra={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,encodeURIComponent,Map,Set,require:n=>req[n]??{},...extra});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const C=load('lib/carryQuery.ts'),L=load('lib/lagSwitches.ts');
const keys=u=>new URLSearchParams(u.split('#')[0].split('?')[1]||'');
// every switch a phone test may set (one per allow-list entry / prefix)
const SW={mu_coop:'1',lag_field:'0',lag_mureturn:'1',pb_off:'1',mem_unload:'1',mu_bounce:'0',game_inpage:'0',room_inpage:'1',beacon:'1',fps:'1',shader_salt:'7',look:'comic',time:'night',lag:'1'};
const SWQ='?'+new URLSearchParams(SW).toString();
const allKept=(u,src,hop)=>{const k=keys(u),s=keys(src);for(const [n,v] of s)if(C.carriedKey(n))assert.equal(k.get(n),v,`${hop}: dropped ${n} (${u})`);};
// The hops as the code builds them (components/ArcadeRoom.tsx leave/back/play, Town.tsx door effects, room returns):
//   island (hosted room) Play -> leave('/arcade?game=<id>') -> carryQuery; page game Back -> keepLook('/arcade') = carryQuery;
//   room Exit -> leave('/play?from=arcade') -> carryQuery + withMuReturn(lagOn('mureturn')) (page only); rooms: withComicQuery -> carryQuery.
const exitUrl=src=>C.withMuReturn(C.carryQuery('/play?from=arcade',src),L.lagOn('mureturn',src));
ok('carryQuery: copies every allow-listed key, nothing else; keeps order + hash; never twice; no switch = unchanged',()=>{
 assert.equal(C.carryQuery('/play?from=arcade',''),'/play?from=arcade');
 assert.equal(C.carryQuery('/play','?coffee=thanks&utm_source=x&game=puzzle&from=x'),'/play','non-switch keys stay behind');
 assert.equal(C.carryQuery('/arcade?game=puzzle#c','?beacon=1&lag_x=0'),'/arcade?game=puzzle&beacon=1&lag_x=0#c');
 assert.equal(C.carryQuery('/play?look=classic','?look=comic&mu_coop=1'),'/play?look=classic&mu_coop=1','the target wins');
 assert.equal(C.carryQuery('/play?','?fps=1'),'/play?fps=1');
 for(const k of ['lag_','pb_','mem_','mu_'])assert.equal(C.carriedKey(k),false,'a bare prefix is not a key');
 for(const k of Object.keys(SW))assert(C.carriedKey(k),k);
});
ok('hop 1  /play -> in-page Arcade room -> page game (/arcade?game=puzzle) keeps every switch',()=>{allKept(C.carryQuery('/arcade?game=puzzle',SWQ),SWQ,'hop1');});
ok('hop 2  page game -> its "Arcade" back (/arcade) keeps every switch (was: room_inpage + look only)',()=>{
 const game='/arcade?game=puzzle&'+SWQ.slice(1);const room=C.carryQuery('/arcade',game.slice(game.indexOf('?')));allKept(room,SWQ,'hop2');assert(!keys(room).has('game'));
});
ok('hop 3  /arcade room -> Exit -> /play?from=arcade keeps every switch',()=>{const room='?'+keys(C.carryQuery('/arcade',SWQ)).toString();const u=exitUrl(room);allKept(u,SWQ,'hop3');assert.equal(keys(u).get('from'),'arcade');});
ok('the whole trip for each switch alone (a hop that drops one key fails here)',()=>{
 for(const [k,v] of Object.entries(SW)){const q=`?${k}=${v}`;let u=C.carryQuery('/arcade?game=puzzle',q);u=C.carryQuery('/arcade',u.slice(u.indexOf('?')));u=exitUrl(u.slice(u.indexOf('?')));assert.equal(keys(u).get(k),v,`${k} lost: ${u}`);}
});
ok('other doors: konbini / museum / shop / privacy trips keep every switch both ways',()=>{
 for(const [out,back] of [['/konbini?door=plaza','/play?from=konbini'],['/museum','/play?from=museum'],['/shop','/play?from=shop'],['/privacy','/play']]){
  const o=C.carryQuery(out,SWQ);allKept(o,SWQ,out);allKept(C.carryQuery(back,o.slice(o.indexOf('?'))),SWQ,back);}
});
ok('lag_mureturn: DARK; =1 adds mu_coop=1 to the /play return only; mu_coop=0 respected; lag=0 off',()=>{
 assert.equal(L.lagOn('mureturn',''),false);assert.equal(L.lagOn('mureturn','?lag_mureturn=1'),true);assert.equal(L.lagOn('mureturn','?lag_mureturn=1&lag=0'),false);
 assert(L.LAG_DEFAULT_OFF.includes('mureturn'));
 assert.equal(exitUrl('?look=comic'),'/play?from=arcade&look=comic','default: unchanged (today)');
 assert.equal(exitUrl('?look=comic&lag_mureturn=1'),'/play?from=arcade&look=comic&lag_mureturn=1&mu_coop=1');
 assert.equal(exitUrl('?mu_coop=1'),'/play?from=arcade&mu_coop=1','mu_coop alone: carried');
 assert.equal(exitUrl('?lag_mureturn=1&mu_coop=0'),'/play?from=arcade&lag_mureturn=1&mu_coop=0');
 assert.equal(C.withMuReturn('/arcade?game=x',true),'/arcade?game=x','not a /play hop');assert.equal(C.withMuReturn('/playground',true),'/playground');
 assert.equal(C.withMuReturn('/play#a',true),'/play?mu_coop=1#a');
});
ok('wiring: every hop builder runs the one allow-list; mureturn only on the PAGE room exit',()=>{
 const a=read('components/ArcadeRoom.tsx');assert.match(a,/const keepLook=\(url:string\)=>carryQuery\(url\);/);assert(!/const keepSwitch=|keepSwitch\(/.test(a));
 assert.match(a,/destination=carryQuery\(destination\);if\(!hosted\)destination=withMuReturn\(destination,lagOn\('mureturn'\)\);/);
 assert.match(a,/history\.replaceState\(null,'',keepLook\(`\/arcade\?game=\$\{id\}`\)\)/);assert.match(a,/history\.replaceState\(null,'',keepLook\('\/arcade'\)\)/);
 assert.match(read('lib/graphics/comicRoomLook.ts'),/return carryQuery\(url\);/);
 assert.match(read('components/ArcadeGameLoading.tsx'),/assign\(carryQuery\('\/arcade'\)\)/);
 assert.match(read('components/idp/useIdp.ts'),/assign\(carryQuery\('\/arcade\?game='/);
 assert.match(read('components/privacy/PrivacySheetPage.tsx'),/location\.assign\(carryQuery\(keepMuCoop\('\/play'\)\)\)/);
 assert.match(read('components/landing/saveCodeAdapter.tsx'),/replaceState\(window\.history\.state,'',carryQuery\('\/play'\)\)/);
 const t=read('components/Town.tsx');for(const m of t.matchAll(/location\.assign\(([^;]*?)\)\s*;/g))assert.match(m[1],/^withComicQuery\(/,'Town page hop without the carry: '+m[1]);
 for(const f of ['components/KonbiniRoom.tsx','components/MuseumRoom.tsx','components/shop/ShopRoom.tsx'])assert.match(read(f),/location\.assign\(withComicQuery\(/,f);
 assert.match(read('next.config.mjs'),/const COOP_PLAY_FOR_EVERYONE = false;/,'COOP for everyone stays the owner\'s call');
});
if(failed){console.log(`\n${failed} FAILED`);process.exit(1);}console.log('\nall mu-return tests passed');
