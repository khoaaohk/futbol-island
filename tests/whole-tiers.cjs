#!/usr/bin/env node
// whole-tiers (REL-10, Dec 19 2026): the low views' device tiers (lib/town/camViews/tier.ts) + their wiring (index.ts).
//  1 class: desktop / candidate iPhones / XS class + other iPhones weak / crash + deviceMemory <= 4 weak / iPad / Android
//  2 live equivalence: desktop + weak reproduce index.ts wholeOn / farOn (FAR_DEFAULT) for every override combination
//  3 probe: pass / fail / keep probing; strong never on a weak class without a force
//  4 guard: heat / saver / slow renders step a strong phone down ONCE (sticky), whole kept until the stand-ins are ready (or GUARD.wait)
//  5 wiring: index.ts reads tc.whole per scan (getter), the far layer only while not whole, the render sample, no first-load imports
// Run: node tests/whole-tiers.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript');
function load(file){const m={exports:{}};const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,URLSearchParams,require:id=>{throw new Error('tier.ts may import nothing: '+id);}});return m.exports;}
const K=load(path.join(base,'lib/town/camViews/tier.ts'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15',MAC='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',AND='Mozilla/5.0 (Linux; Android 14; Pixel 8)';
const ph=(w,h,dpr=3,o={})=>K.tierClass({coarse:true,ua:IOS,touch:5,sw:w,sh:h,dpr,mem:null,cores:null,crash:0,...o});
ok('1 class',()=>{
 assert.equal(K.tierClass({coarse:false,ua:MAC,touch:0,sw:1440,sh:900,dpr:2,mem:8,cores:10,crash:0}),'desk');
 for(const [w,h] of [[390,844],[428,926],[393,852],[430,932],[402,874],[440,956],[420,912]]){assert.equal(ph(w,h),'cand',w+'x'+h);assert.equal(ph(h,w),'cand','landscape '+w);}
 for(const [w,h,d] of [[375,812,3],[414,896,3],[414,896,2],[375,667,2],[320,568,2],[360,780,3],[390,844,2]])assert.equal(ph(w,h,d),'weak',`${w}x${h}@${d}`);
 assert.equal(ph(390,844,3,{crash:1}),'weak','a crash mark');assert.equal(ph(440,956,3,{mem:4}),'weak','deviceMemory 4');
 assert.equal(K.tierClass({coarse:true,ua:MAC,touch:5,sw:820,sh:1180,dpr:2,crash:0}),'cand','iPad (desktop UA + touch)');
 assert.equal(K.tierClass({coarse:true,ua:AND,touch:5,sw:412,sh:915,dpr:2.6,mem:8,cores:8,crash:0}),'cand');
 assert.equal(K.tierClass({coarse:true,ua:AND,touch:5,sw:412,sh:915,dpr:2.6,mem:8,cores:6,crash:0}),'mid');
 assert.equal(K.tierClass({coarse:true,ua:AND,touch:5,sw:412,sh:915,dpr:2.6,mem:4,cores:8,crash:0}),'weak');
 // pxClass.ts: the XS class is never a candidate; the strong-iPhone screens are
 const px=fs.readFileSync(path.join(base,'lib/graphics/pxClass.ts'),'utf8'),xs=JSON.parse(px.match(/XS_CLASS_SIZES[^=]*=(\[\[.*?\]\])/)[1]),st=JSON.parse(px.match(/PX_CLASS_SIZES[^=]*=(\[\[.*?\]\])/)[1]);
 for(const [w,h] of xs)assert.equal(ph(w,h),'weak');for(const [w,h] of st)assert.equal(ph(w,h),'cand');});
// live rule (index.ts): wholeOn / farOn with FAR_DEFAULT
const idx=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8');const FD=/export const FAR_DEFAULT=(true|false);/.exec(idx)[1]==='true';
const wholeOn=q=>{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_whole')!=='0';},farOn=q=>{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&(p.get('lag_far')==='1'||FD&&p.get('lag_far')!=='0');};
const QS=[];for(const l of ['','lag=0'])for(const w of ['','lag_whole=0','lag_whole=1'])for(const f of ['','lag_far=0','lag_far=1'])QS.push('?'+[l,w,f].filter(Boolean).join('&'));
ok('2 live equivalence (desktop + weak, every override mix)',()=>{for(const q of QS){
 const d=K.createTierCtl('desk',K.tierQuery(q));assert.equal(d.whole,wholeOn(q),'desk whole '+q);assert.equal(d.far,farOn(q)&&!wholeOn(q),'desk far '+q);assert.equal(d.S.guard,false);
 if(/lag_whole=1/.test(q)&&!/lag=0/.test(q))continue;/* lag_whole=1 = the strong force (a test switch) */
 const w=K.createTierCtl('weak',K.tierQuery(q));assert.equal(w.whole,false,'weak whole '+q);assert.equal(w.far,farOn(q),'weak far '+q);
 for(let i=0;i<600;i++){w.frame(1/30,0,false,true);w.render(30,900);}assert.equal(w.whole,false);assert.equal(w.tier,'weak');}});
const run=(c,n,ms,draws,gap=1/30,heat=0,saver=false,ready=true)=>{for(let i=0;i<n;i++){c.render(ms,draws);c.frame(gap,heat,saver,ready);}};
ok('3 probe',()=>{
 let c=K.createTierCtl('cand',K.tierQuery(''),true);assert.equal(c.tier,'mid');assert.equal(c.far,true,'FAR-LAND: MID draws the stand-ins (REL-10 held them only because they drew black)');assert.equal(c.whole,false);
 run(c,30*(K.PROBE.settle+K.PROBE.win)+2,1.5,150);assert.equal(c.tier,'strong');assert.equal(c.whole,true);assert.equal(c.far,false);assert(c.S.probe.pass&&c.S.probe.us<=10);
 c=K.createTierCtl('cand',K.tierQuery(''),true);run(c,30*(K.PROBE.settle+K.PROBE.win)+2,6,150);assert.equal(c.tier,'mid','40 us per draw fails');assert.equal(c.S.why,'probe-fail');
 c=K.createTierCtl('cand',K.tierQuery(''),true);run(c,30*(K.PROBE.settle+K.PROBE.win)+2,1,150,.07);assert.equal(c.tier,'mid','70 ms frames fail');
 c=K.createTierCtl('cand',K.tierQuery(''),true);for(let i=0;i<300;i++)c.frame(1/30,0,false,true);assert.equal(c.S.stage,'probe','no renders: keeps probing');run(c,300,1,150);assert.equal(c.tier,'strong');
 c=K.createTierCtl('cand',K.tierQuery('?lag_whole=0'),true);run(c,600,1,150);assert.equal(c.tier,'mid');assert.equal(c.whole,false);
 c=K.createTierCtl('cand',K.tierQuery('?lag_far=0'),true);assert.equal(c.far,false,'lag_far=0: MID = live phone rule');
 c=K.createTierCtl('weak',K.tierQuery('?tier=strong'));assert.equal(c.tier,'strong');assert.equal(c.whole,true);assert.equal(c.S.guard,true);
 c=K.createTierCtl('cand',K.tierQuery('?tier=mid'));run(c,600,1,150);assert.equal(c.tier,'mid','forced mid: no probe');
 c=K.createTierCtl('weak',K.tierQuery(''));run(c,600,1,150);assert.equal(c.tier,'weak','weak never probes');
 c=K.createTierCtl('cand',K.tierQuery('?lag_whole=1'));assert.equal(c.tier,'strong');
 c=K.createTierCtl('cand',K.tierQuery('?lag=0'));assert.equal(c.whole,false);assert.equal(c.far,false);});
ok('4 guard',()=>{
 let c=K.createTierCtl('cand',K.tierQuery('?tier=strong&lag_far=1'));run(c,600,6,700);assert.equal(c.tier,'strong','6 ms renders: stays');
 run(c,30*K.GUARD.win*(K.GUARD.n-1),20,700);assert.equal(c.tier,'strong','two slow windows: not yet');run(c,30*K.GUARD.win*2+2,20,700,1/30,0,false,false);
 assert.equal(c.S.stage,'down');assert.equal(c.far,true,'stand-ins asked');assert.equal(c.whole,true,'whole kept until they are ready');
 run(c,10,20,700,1/30,0,false,true);assert.equal(c.tier,'mid');assert.equal(c.whole,false);assert.equal(c.S.trips,1);
 run(c,3000,1,100);assert.equal(c.tier,'mid','never back up');assert.equal(c.S.trips,1,'once');
 c=K.createTierCtl('cand',K.tierQuery('?tier=strong&lag_far=1'));run(c,5,6,700,1/30,1);assert.equal(c.S.stage,'down','heat tier 1');run(c,30*K.GUARD.wait+5,6,700,1/30,0,false,false);assert.equal(c.tier,'mid','after GUARD.wait without stand-ins');
 c=K.createTierCtl('cand',K.tierQuery('?tier=strong'));run(c,5,6,700,1/30,0,true);assert.equal(c.S.why,'guard:saver');
 c=K.createTierCtl('cand',K.tierQuery('?tier=strong'));run(c,5,6,700,1/30,2);assert.equal(c.tier,'mid');assert.equal(c.whole,false,'default (no stand-ins): at once');
 c=K.createTierCtl('desk',K.tierQuery(''));run(c,3000,30,1500,1/30,3,true);assert.equal(c.tier,'strong','desktop: no guard');assert.equal(c.whole,true);});
ok('5 wiring',()=>{
 assert.match(idx,/if\(wasW&&!tc\.whole\)cg\.soften\(\);/,'a step-down lets the drawn batches go only off screen');
 assert.match(idx,/get hold\(\)\{return tc\.tier==='mid'\?MID\.hold:0;\}/,'MID: the time hold');assert.match(idx,/contentDist\((?:fr\.land\?LAND_GUARD\.far[^:]*:)?tc\.tier==='mid'&&!xs\?MID\.far:lowFar/,/* LANDREL: the sideways heat guard goes first (tests/landscape.cjs L8) */'MID: the longer distance (never on the XS class)');
 assert.ok(K.MID.far>130&&K.MID.hold>=20,'MID: longer than the phone 130 m, held >= 20 s');
 const ct=fs.readFileSync(path.join(base,'lib/town/camViews/content.ts'),'utf8');assert.match(ct,/if\(!keep&&hold>0\)\{const t=lastIn\.get\(it\.o\);if\(t!==undefined&&clk-t<hold\)keep=true;\}/);
 assert.match(idx,/createContentGate\(\{get whole\(\)\{return tc\.whole;\}/,'the gate reads whole per scan');
 assert.match(idx,/const fo=!!farL&&tc\.far&&!tc\.whole;/,'the far layer only while not whole');
 assert.match(idx,/tc\.render\(performance\.now\(\)-t0,n\)/,'the probe / guard sample is the gated render');
 assert.match(idx,/tc\.frame\(dt,ht\?\.tier\?\?0,!!ht\?\.saver,!!farL\?\.ready\(\)\)/);
 assert.doesNotMatch(idx,/const whole=!phone&&!xs&&wholeOn\(\)/,'the old fixed split is gone');
 const src=fs.readFileSync(path.join(base,'lib/town/camViews/tier.ts'),'utf8');assert.doesNotMatch(src,/^import /m,'tier.ts imports nothing');
 assert.match(src,/fi2-crash-v1/);assert.match(fs.readFileSync(path.join(base,'lib/playSession.ts'),'utf8'),/CRASH_KEY='fi2-crash-v1'/,'crash key copy pinned');});
ok('7 phone tiers ON (owner Dec 19 after his phone test: "switch it on"); with auto=false: default phone = weak = live; tier=auto / strong / mid remembered; desktop unchanged',()=>{
 assert.equal(K.PHONE_TIERS_AUTO,true);
 for(const cls of ['cand','mid','weak']){const c=K.createTierCtl(cls,K.tierQuery(''),false);assert.equal(c.tier,'weak',cls);assert.equal(c.whole,false);assert.equal(c.far,true);assert.equal(c.S.stage,'set');run(c,900,1,150);assert.equal(c.tier,'weak','no probe');}
 for(const q of QS){if(/lag_whole=1/.test(q)&&!/lag=0/.test(q))continue;const c=K.createTierCtl('cand',K.tierQuery(q),false);assert.equal(c.whole,false,q);assert.equal(c.far,farOn(q),'live far rule '+q);}
 const d=K.createTierCtl('desk',K.tierQuery(''));assert.equal(d.whole,true,'desktop: whole');
 let st=null;const mem={get:()=>st,set:v=>{st=v;}};
 let c=K.createTierCtl('cand',K.tierQuery('?tier=auto',mem));assert.equal(st,'auto','remembered');assert.equal(c.S.stage,'probe','auto = the probe path');run(c,30*(K.PROBE.settle+K.PROBE.win)+2,1.5,150);assert.equal(c.tier,'strong');
 c=K.createTierCtl('cand',K.tierQuery('',mem));assert.equal(c.S.stage,'probe','a reload without the parameter keeps auto');
 c=K.createTierCtl('weak',K.tierQuery('?tier=mid',mem));assert.equal(c.tier,'mid');assert.equal(st,'mid');
 c=K.createTierCtl('cand',K.tierQuery('?tier=off',mem),false);assert.equal(st,null,'off forgets');assert.equal(c.tier,'weak');
 c=K.createTierCtl('cand',K.tierQuery('',mem),false);assert.equal(c.tier,'weak');
 c=K.createTierCtl('cand',K.tierQuery(''));assert.equal(c.S.stage,'probe','default ON: a candidate phone probes');c=K.createTierCtl('weak',K.tierQuery(''));assert.equal(c.tier,'weak','XS class stays as live');
 c=K.createTierCtl('cand',K.tierQuery(''),true);assert.equal(c.S.stage,'probe','PHONE_TIERS_AUTO true = the full automatic path');});
ok('6 full globe on the strong tier (owner Dec 19: "the strong devices show the full globe at all times")',()=>{
 const gv=fs.readFileSync(path.join(base,'lib/town/stadium2/globe/globeView.ts'),'utf8'),m={exports:{}};
 vm.runInNewContext(ts.transpileModule(gv,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,globalThis:{}});const V=m.exports;
 assert.equal(V.globeFull(),false,'no flag = today');assert.equal(V.globeFullFade(880,1050),0,'full detail inside the camera reach');
 for(const d of [10,150,199,250,520,800])assert.equal(V.globeFullFade(d,1050),0,'never the stand-in at '+d+' m (desktop / phone low views)');
 assert.equal(V.globeFarOpacity(300,0,0,6),0,'real globe shown (near 0): the far disc is off');
 const gl=fs.readFileSync(path.join(base,'lib/town/stadium2/globe/globe.ts'),'utf8');
 assert.match(gl,/on=\(full\|\|d<GLOBE_RANGE\.far\)&&!forceHide/);assert.match(gl,/dt2=on\?\(full\?0:globeDistFade\(d\)\):1;/,'never faded to the disc');assert.match(gl,/k=full&&d>pf\?pf\/d:1;group!\.scale\.setScalar\(k\)/,'pulled in past the far plane (Original / Close too)');assert.match(gl,/rim!\.visible=screens!\.visible=on&&\(full\|\|d<GLOBE_RANGE\.near\)/);assert.match(gl,/glow!\.visible=on&&\(full\|\|d<GLOBE_RANGE\.near\)/);
 const mt=fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8');assert.match(mt,/\(full\|\|gd<GLOBE_MOUNT\.load\)/);assert.match(mt,/gd>GLOBE_MOUNT\.drop&&!full/);
 assert.match(fs.readFileSync(path.join(base,'lib/town/stadium2Land.ts'),'utf8'),/a\.x<-60\|\|\(globalThis as \{__fiWhole\?:boolean\}\)\.__fiWhole===true/,'the globe hook at once');
 const ct=fs.readFileSync(path.join(base,'lib/town/camViews/content.ts'),'utf8');assert.match(ct,/if\(o\.whole&&GLOBE_ROOT\.test\(c\.name\)\)continue;/);
 const GR=/^s2-globe(-rim|-screens|-water)?$/;for(const n of ['s2-globe','s2-globe-rim','s2-globe-screens','s2-globe-water'])assert.ok(GR.test(n));assert.ok(!GR.test('s2-globe-far'),'the far disc is a landmark already');
 for(const n of ['s2-globe','s2-globe-rim','s2-globe-screens','s2-globe-water'])assert.match(gl,new RegExp("name='"+n+"'"),'root name '+n);
 assert.match(fs.readFileSync(path.join(base,'lib/town/areaResidency.ts'),'utf8'),/release:S\.low&&!S\.keep&&\(globalThis as \{__fiWhole\?:boolean\}\)\.__fiWhole!==true/,'the strong tier releases no packs');assert.match(fs.readFileSync(path.join(base,'lib/town/stadium2Area.ts'),'utf8'),/low:S\.low&&!S\.keep&&\(globalThis as \{__fiWhole\?:boolean\}\)\.__fiWhole!==true/,'nor the west area policy');assert.match(idx,/__fiWhole=tc\.whole/,'the flag follows the tier (guard step-down = today again)');});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('whole-tiers: all ok');
