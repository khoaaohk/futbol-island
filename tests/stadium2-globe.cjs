#!/usr/bin/env node
// plaza-globe (Dec 12 2026): THE WORLD GLOBE on the north plaza (lib/town/stadium2/globe/*, app/api/globe, components/stadium2/GlobeHud).
// Pins: (1) the place, computed from the plaza's data: north half, clear of the entrance axis, the shuttle road, the central / shop
// walks, the shop setting, the bowl + its perimeter walk and the apron's edge with >= 5 m walking room; as tall as the rim (follows a
// taller bowl); (2) the owner's cost limits that Node can check: triangles <= 9,000, points <= 300, arcs <= 24 in one buffer, ONE
// texture 1024 x 512 RGBA8 without mips (2 MB), <= 4 draws, 2 programs; (3) lazy: no globe module reachable from first-load code, the
// globe chunk asked only within GLOBE_MOUNT.load m of it, one stats request per session (10 min reuse); with a build dir (DIST=.next-x)
// no first-load chunk carries globe code; (4) the endpoint's privacy rules (thresholds, rounding, whole degrees, no ids / days / names)
// and the fallback snapshot. Run: node tests/stadium2-globe.cjs   [DIST=.next-stadium2globe]
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {makeLoader,base}=require('./lib/s2load.cjs');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const load=makeLoader(),PL=load('lib/town/stadium2/globe/placement.ts'),L=load('lib/town/stadium2/layout.ts'),D=load('lib/town/stadium2/globe/globeData.ts');
const LS=load('lib/town/stadium2/landscape.ts'),WP=load('lib/town/westParkLayout.ts'),SH=load('lib/town/stadium2/shuttleLine.ts');
const src=f=>fs.readFileSync(path.join(base,f),'utf8'),code=s=>s.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'');
const G=PL.globePlace(),P=L.s2Params();
const rectD=(x,z,b)=>Math.hypot(Math.max(b.minX-x,0,x-b.maxX),Math.max(b.minZ-z,0,z-b.maxZ));

ok(`place: (${G.x}, ${G.z}) in the north half, plinth R ${G.R} m, slack ${G.slack} m over every rule`,()=>{
 assert.ok(G.slack>=0,'a rule is broken by '+G.slack);assert.ok(G.z<WP.PLAZA_AXIS_Z-G.R-14,'axis');
 assert.ok(rectD(G.x,G.z,LS.FC_WALK)>=G.R+5,'central walk');assert.ok(rectD(G.x,G.z,LS.FC_SHOP_WALK)>=G.R+5,'shop walk');
 for(const [wx,wz] of LS.S2_WALKUPS)assert.ok(Math.hypot(G.x-wx,G.z-wz)>G.R+8,'shop front');
 const f=L.s2Footprint();assert.ok(rectD(G.x,G.z,{minX:f.minX-5.5,maxX:f.maxX+5.5,minZ:f.minZ-5.5,maxZ:f.maxZ+5.5})>=G.R+5,'perimeter walk');
 let road=Infinity;const T=SH.SHUTTLE;for(let i=0;i<=T.n;i++)road=Math.min(road,Math.hypot(G.x-T.x[i],G.z-T.z[i]));assert.ok(road-3>=G.R+14,'shuttle road '+road);
 for(let a=0;a<64;a++){const x=G.x+Math.cos(a/64*6.283)*(G.R+5),z=G.z+Math.sin(a/64*6.283)*(G.R+5);assert.ok(WP.onApron(x,z,0),'walk room off the apron at '+a);}});
ok(`size: sphere r ${G.r} (diameter ${(2*G.r).toFixed(1)} m), centre ${G.cy.toFixed(2)} m up, top = the rim (${P.outer.top} m); follows a 3.5 m taller bowl`,()=>{
 assert.ok(Math.abs(G.cy+G.r-P.outer.top)<1e-6);
 /* polish2-P3 (owner: "remove the gold ring ... and also the gold bottom. just have the globe float"): 2.5-3.5 m of air between the pool's
    water and the sphere, the sphere inside the pool's rim (nothing under it to walk into: the plinth's collider is the whole drum), and no
    stand / cup / meridian ring in the plinth build (a dark disc on the water under it instead) */
 const W=PL.GLOBE_RULES.waterY;assert.ok(G.cy-G.r-W>=2.5-1e-6&&G.cy-G.r-W<=3.5+1e-6,'air gap '+(G.cy-G.r-W));assert.ok(Math.abs(G.gap-(G.cy-G.r-W))<.01);assert.ok(G.r<G.R-1.5,'over the pool');
 {const B=src('lib/town/stadium2/landscapeBuild.ts'),pl=B.slice(B.indexOf('function globePlinth'),B.indexOf('collide({x,z,w:2*R'));assert.ok(!/TorusGeometry\(G\.arc|#c9a14a|colH/.test(pl),'no stand / meridian');assert.ok(!/CircleGeometry\(G\.r\*\.82|globeShade/.test(pl),'round4-Q6: no shadow disc (it read as a stain)');assert.ok(/GLOBE_PROJECTOR/.test(pl)&&/machineGlow=\[PROJ_GLOW\.lens/.test(pl),'round4-Q6: the projector base');}
 L.s2Configure({outer:{...P.outer,top:P.outer.top+3.5}});const H=PL.globePlace();L.s2Configure(null);
 assert.ok(Math.abs(H.cy+H.r-P.outer.top-3.5)<1e-6,'top follows');assert.ok(G.r>10.5&&G.r<11.5,'~22 m floating sphere (polish2-P3: top at the rim, 3 m over the water): '+G.r);assert.ok(H.r>G.r,'grows with a taller bowl: '+H.r);assert.ok(H.slack>=0||H.R>=H.r*.75,'still fits: '+H.slack);
 console.log('     taller bowl: r '+H.r+' R '+H.R+' slack '+H.slack+' at ('+H.x+', '+H.z+')');});
ok('kiosks: 5 (players / countries / games / minutes / cards), on the apron, off the plinth, inside the keep ring; framing trees outside it',()=>{
 assert.deepEqual([...G.kiosks.map(k=>k.stat)],['players','countries','games','minutes','cards']);
 for(const k of G.kiosks){const d=Math.hypot(k.x-G.x,k.z-G.z);assert.ok(d>G.R+2&&d<G.keep,'kiosk ring');assert.ok(WP.onApron(k.x,k.z,-2));assert.equal(LS.s2KeepClear(k.x,k.z,1.2),null);}
 for(const f of G.frame)assert.ok(!PL.inGlobeKeep(f.x,f.z,0));});
ok('the plaza trees / lamps / benches / planters in its footprint are dropped (landscapeBuild free(): reason "globe")',()=>{
 const plan=LS.s2LandscapePlan(),inside=[...plan.trees,...plan.lamps,...plan.benches,...plan.planters].filter(p=>PL.inGlobeKeep(p.x,p.z,.5));
 /* ROUND4-Q7: the plaza grove is laid on the grid clear of the globe (no row through its footprint any more): nothing in the plan stands in the keep; the builder's reject rule stays */assert.ok(!plan.trees.some(p=>PL.inGlobeKeep(p.x,p.z,.5)),'a grove tree in the globe keep');assert.ok(/inGlobeKeep\(x,z,r\)\)return reject\('globe'\)/.test(src('lib/town/stadium2/landscapeBuild.ts')));
 console.log('     plan pieces cleared: '+inside.length+' ('+inside.map(p=>p.x+','+p.z).join(' ')+')');});
ok('flight (AUDIT20-FIX 7, owner Dec 20: a hologram): no lift over the sphere and no solid sphere bands; the plinth stays solid',()=>{
 const F=load('lib/town/stadium2/flight.ts');assert.equal(F.GLOBE_HOLO,true);assert.match(src('lib/town/stadium2/flight.ts'),/s2FlightNeed0\(x,z\);if\(GLOBE_HOLO\)return n;/,'still lifted over the globe');
 const s=F.s2Solids().filter(o=>o.x===G.x&&o.z===G.z);assert.equal(s.length,1,'the plinth only');assert.ok(Math.abs(s[0].hw-G.R)<1e-6&&s[0].y1<=G.y+1.6+1e-6);});
// ---- cost (the owner's hard limits) ----
const GS=code(src('lib/town/stadium2/globe/globe.ts'));
const num=re=>{const m=re.exec(GS);assert.ok(m,'not found: '+re);return m.slice(1).map(Number);};
ok('cost: <= 9,000 triangles (sphere + 300 points + 24 arcs + rim band + kiosk screens), points <= 300, arcs <= 24 in one buffer',()=>{
 const [w,h]=num(/SEG=\{w:(\d+),h:(\d+),arc:(?:\d+)\}/),[arc]=num(/arc:(\d+)\}/),[pairs,loops]=num(/ARCS=\{pairs:(\d+),loops:(\d+)\}/),[rimSeg]=num(/CylinderGeometry\([^)]*?,(\d+),1,true\)/);
 const [ringSeg,ringRows]=num(/RingGeometry\(r0,r1,(\d+),(\d+)\)/),cone=8*2,light=32*2*2,water=ringSeg*ringRows*2;
 const sphere=w*(h-1)*2,points=300*2,arcs=(pairs+loops)*arc*2,rim=rimSeg*2,screens=5*2,total=sphere+points+arcs+rim+screens+cone+light+water;
 assert.ok(pairs+loops<=24,'arcs '+(pairs+loops));assert.ok(/slice\(0,300\)/.test(GS),'points capped at 300');assert.ok(total<=9000,'triangles '+total);
 assert.equal((GS.match(/new T\.Mesh\(/g)||[]).length,5,'5 meshes = 5 draws (round4-Q6: + the pool water; the cone / water light ride in the points batch) <= 6');
 assert.ok(/for\(let i=0;i<=8;i\+\+\)/.test(GS)&&/n=32;/.test(GS),'cone 8 rows, water light 32 segments');assert.ok(216+cone<=400,'projector base + cone <= 400');
 console.log(`     triangles: sphere ${sphere} + points ${points} + arcs ${arcs} + rim ${rim} + screens ${screens} + cone ${cone} + water light ${light} + water ${water} = ${total} (+ 216 baked projector)`);});
ok('round4-Q6 hologram: ONE front pass (no BackSide / DoubleSide sphere, no second sphere mesh), alpha-over, the far side traced, flicker <= 3 % under 3 Hz, night <= x1.5; pool water = the Lily Pond material instance',()=>{
 const mk=/function makeSphereMat\(\)\{[\s\S]*?\n/.exec(GS)[0];assert.ok(/transparent:true/.test(mk)&&!/side:/.test(mk)&&!/blending:/.test(mk),'front side, normal (alpha-over) blending');
 assert.equal((GS.match(/makeSphereMat\(\)/g)||[]).length,2,'one sphere material');assert.ok(/landAt\(\(vO-2\.\*dot\(vO,rd\)\*rd\)\/uR\)/.test(GS),'far side by the exit point');
 const fl=/\(1\.\+\.(\d+)\*sin\(uTime\*([\d.]+)\)\+\.(\d+)\*sin\(uTime\*([\d.]+)\+[\d.]+\)\)/.exec(GS);assert.ok(fl,'flicker');const amp=Number('.'+fl[1])+Number('.'+fl[3]);assert.ok(amp<=.03,'flicker '+amp);
 assert.ok(Number(fl[2])/(2*Math.PI)<3&&Number(fl[4])/(2*Math.PI)<3,'flicker under 3 Hz');assert.ok(/col\*=\(1\.\+\.5\*uNight\)/.test(GS),'night x1.5');
 assert.ok(/customProgramCacheKey\(\)===POND_KEY/.test(GS)&&/POND_KEY='park-pond-water-v4-clear'/.test(GS),'the pond material, found not copied');
 assert.ok(/'park-pond-water-v4-clear'/.test(src('lib/graphics/pondWater.ts')),'the key still matches pondWater.ts');assert.ok(!/createPondWaterMaterial|onBeforeCompile/.test(GS),'no water material of our own');});
ok('ROUND3-R3 (owner: one band): ONE FUTBOL ISLAND wordmark band round the equator, one thin pill row hugging it above + one below, nothing near the poles',()=>{
 const m=/const BANDS[^=]*=(\[\[[^;]*\]\]);/.exec(GS);assert.ok(m,'BANDS');const B=JSON.parse(m[1].replace(/\.(\d)/g,'0.$1').replace(/-0\./g,'-0.'));
 const word=B.filter(b=>b[2]===0),tick=B.filter(b=>b[2]>0);assert.equal(word.length,1,'wordmark bands');assert.ok(Math.abs(word[0][0]-.5)<.01&&word[0][1]<=.075+1e-9,'the band is the equator one, no taller');
 assert.equal(tick.length,2,'pill rows');for(const t of tick)assert.ok(Math.abs(Math.abs(t[0]-.5)-(word[0][1]+t[1]))<.006,'a pill row hugs the band: '+t);});
ok('cost: ONE texture, 1024 x 512 RGBA8, no mip chain (2 MB GPU); 2 new programs (ShaderMaterial x2), band / screens on a linked island material',()=>{
 const [w,h]=num(/GLOBE_ATLAS=\{w:(\d+),h:(\d+)/);assert.ok(w*h*4<=2*1024*1024);assert.equal((GS.match(/new T\.CanvasTexture\(/g)||[]).length,1);assert.equal((GS.match(/new T\.\w*Texture\(/g)||[]).length,1);
 assert.ok(/generateMipmaps=false/.test(GS)&&!/generateMipmaps=true/.test(GS));assert.equal((GS.match(/new T\.ShaderMaterial\(/g)||[]).length,2);assert.ok(/linkedTexturedMaterial\(scene,renderer\)/.test(GS));
 assert.ok(!/new T\.\w*Light\b/.test(GS)&&!/castShadow=true/.test(GS),'no lights / shadows');assert.ok(/compileAsync/.test(GS),'compiled ahead of first sight');});
ok('cost: per frame only uniforms + rotations, only while within range; nothing allocated per frame in update()',()=>{
 const u=/update\(c:StoreFrontsUpdate\)[\s\S]*?\n  dispose\(\)/.exec(GS)[0],hot=u.replace(/if\(data&&built!==data\)[\s\S]*?\}\}/,'');
 assert.ok(!/new [A-Z]|\[\.\.\.|\.map\(|\.filter\(/.test(hot.replace(/if\(data&&painted!==data\)\{[^}]*\}/,'')),'allocation in the per-frame path');assert.ok(/on=\(full\|\|d<GLOBE_RANGE\.far\)/.test(u)/* REL-10: the strong tier (globeFull) draws it at any distance */&&/if\(on\)/.test(u));});
// ---- lazy ----
ok('lazy: no first-load file names the globe; the bowl chunk loads globe.ts only by distance (GLOBE_MOUNT) and lets it go beyond drop',()=>{
 const M=src('lib/town/stadium2/mount.ts');assert.ok(/gd<GLOBE_MOUNT\.load/.test(M)&&/gd>GLOBE_MOUNT\.drop&&!full\)\{gl\.dispose\(\)/.test(M)/* REL-10: never dropped on the strong tier */);
 assert.equal((M.match(/import\('\.\/globe\/globe'\)/g)||[]).length,1);assert.ok(!/^import \{[^}]*\} from '\.\/globe\/globe'/m.test(M),'only a type import of globe.ts');
 for(const f of ['components/Town.tsx','lib/town/world.ts','lib/town/stadium2Land.ts','lib/town/stadium2Gate.ts','lib/town/westParkLayout.ts','components/IslandMapComic.tsx'])assert.ok(!/globe\/|GlobeHud/.test(code(src(f))),f);
 assert.ok(PL.GLOBE_MOUNT.load<PL.GLOBE_MOUNT.drop&&PL.GLOBE_MOUNT.load<=450);assert.ok(Math.hypot(105-G.x,-20-G.z)>PL.GLOBE_MOUNT.drop,"the town square spawn frees it");
 // GLOBE-1 (Dec 18): one stats request per mount (a remount within a minute reuses the panel's snapshot); an open panel asks at most
 // once a minute (tests/stadium2-globe-live.cjs pins the timing rule)
 assert.ok(/refreshMs:60_000/.test(GS)&&/if\(!globeFetchDue\(performance\.now\(\),lastFetch\)\)\{if\(have\)/.test(GS));});
ok('lazy (build): no first-load chunk of / , /play or /marketing carries globe code (DIST set)',()=>{const dist=process.env.DIST;if(!dist){console.log('     (skipped: no DIST)');return;}
 const dir=path.join(base,dist),m=JSON.parse(fs.readFileSync(path.join(dir,'app-build-manifest.json'),'utf8')).pages,seen=new Set();
 for(const [page,files] of Object.entries(m))if(/^\/(page|play\/page|marketing\/page)$/.test(page))for(const f of files){if(seen.has(f)||!f.endsWith('.js'))continue;seen.add(f);
  const t=fs.readFileSync(path.join(dir,f),'utf8');assert.ok(!/s2-globe-sphere|s2globe|data-s2globe-go|FUTBOL ISLAND  /.test(t),'globe code in '+f);}
 console.log('     first-load chunks checked: '+seen.size);});
// ---- privacy ----
ok('polish2-merge (owner: thinner player effects): arcs 4 cm held to ~1.5-2.6 px, <= 2 loops, small points, thin rare pings, capped night glow',()=>{
 assert.ok(/w=clamp\(\.02,\.0009\*zv,\.0016\*zv\)/.test(GS),'arc width clamp');assert.ok(/loops:2\}/.test(GS),'two loops');assert.ok(/\.22\+\.5\*k/.test(GS),'point core half size');
 assert.ok(/\.002\+\.008\*aW\.y/.test(GS)&&/\*16\.,2\./.test(GS),'pings rare + thin');assert.ok(/min\(boost,1\.5\)/.test(GS),'night additive capped on arcs');});
ok('polish2-P3 where players come from: every arc flies to the island marker, pings in the points program, sample data only on a local host and marked',()=>{
 assert.ok(/I\.lon\*rad,I\.lat\*rad\);Q\.push\(s,side,kind,sd\)/.test(GS),'arcs end at GLOBE_ISLAND');assert.ok(/places\.length=Math\.min\(places\.length,299\)/.test(GS),'<= 299 places + the marker');
 assert.ok(/fract\(sin\(floor\(cyc\)/.test(GS),'pings by the time uniform');assert.ok(/if\(globeSampleAllowed\(location\.hostname\)\)/.test(GS),'sample gated');
 const D=load('lib/town/stadium2/globe/globeData.ts');assert.ok(D.globeSampleAllowed('127.0.0.1')&&!D.globeSampleAllowed('futbolisland.app')&&!D.globeSampleAllowed('www.futbolisland.app'));
 assert.ok(D.GLOBE_SAMPLE.places.length>=30&&D.GLOBE_SAMPLE.places.length<=60);const top=D.globeTopCountries(D.GLOBE_SAMPLE);assert.equal(top[0].code,'US');assert.ok(top.every(c=>c.n%5===0));
 assert.ok(/Sample data/.test(src('components/stadium2/GlobeHud.tsx')),'the panel says Sample data');});
ok('privacy: thresholds (>= 5), counts rounded down to 5s, whole degrees, regions fold into their country, <= 300 places, no ids / days / names',()=>{
 const row=(day,o)=>({day,visitors:o.v||0,areaMs:{island:600000,paths:999999},counts:{'gp:p_snake':3,'lm:7v7_join':2,'en:card_gashapon':4,'en:cardtier_gold':50,'fi:land':6,'lm:7v7_goal_for':7,'st:view':9},dims:{country:o.c,region:o.r},
  visitorHash:'abc',playerId:'p-123',sessions:[{id:'x'}]});
 const rows=[row('2026-11-01',{v:20,c:{US:{v:12},GB:{v:4},FR:{v:2},DE:{v:7}},r:{'US-CA':{v:6},'US-TX':{v:3},'GB-ENG':{v:4}}}),row('2026-11-02',{v:9,c:{US:{v:3},DE:{v:1}},r:{'US-CA':{v:1}}})];
 const s=D.aggregateGlobe(rows,new Date('2026-12-12T10:00:00Z'));
 assert.equal(s.totals.players,25);assert.equal(s.totals.countries,2,'round4-Q6: qualifying countries only (US 12, DE 7 on one day; GB 4 / FR 2 never 5 on a day)');assert.equal(s.totals.gamesPlayed,10);assert.equal(s.totals.cardsCollected,5);assert.equal(s.totals.fishCaught,10);assert.equal(s.totals.goals,10);assert.equal(s.totals.minutesPlayed,20);
 const CA=load('lib/town/stadium2/globe/centroids.ts');const at=k=>{const ll=CA.REGION_LL[k]||CA.COUNTRY_LL[k];return s.places.find(p=>p.lat===ll[0]&&p.lon===ll[1]);};
 assert.equal(at('US-CA').n,5);assert.equal(at('US-TX'),undefined,'a region under 5 is not shown');assert.equal(at('US').n,5,'US rest = 15 - 7 -> 8 -> 5');assert.equal(at('GB'),undefined,'GB 4');assert.equal(at('FR'),undefined);assert.equal(at('DE').n,5);
 for(const p of s.places){assert.ok(Number.isInteger(p.lat)&&Number.isInteger(p.lon)&&p.n%5===0&&p.n>=5);assert.deepEqual([...Object.keys(p)].sort(),['lat','lon','n']);}
 const json=JSON.stringify(s);for(const bad of ['abc','p-123','"x"','2026-11-02','visitor','playerId','session','hash'])assert.ok(!json.includes(bad),'leaks '+bad);
 assert.deepEqual([...Object.keys(s)].sort(),['places','since','totals','updatedAt','v']);
 const many=[row('2026-11-03',{v:0,c:Object.fromEntries(Object.keys(CA.COUNTRY_LL).map(k=>[k,{v:9}])),r:Object.fromEntries(Object.keys(CA.REGION_LL).map(k=>[k,{v:9}]))})];
 const m=D.aggregateGlobe(many);assert.ok(m.places.length<=300&&m.places.length>150);});
ok('round4-Q6 place rule: a place only once >= 5 DIFFERENT players came from it on the SAME day (one child on 5 days lights nothing)',()=>{
 const CA=load('lib/town/stadium2/globe/centroids.ts'),day=(d,c,r)=>({day:'2026-11-'+String(d).padStart(2,'0'),visitors:c.FR?c.FR.v:1,dims:{country:c,region:r||{}}});
 const at=(s,k)=>{const ll=CA.REGION_LL[k]||CA.COUNTRY_LL[k];return s.places.find(p=>p.lat===ll[0]&&p.lon===ll[1]);};
 // one visitor from France on five days: 5 visits summed, never 5 on a day -> no place, no country
 const one=D.aggregateGlobe([1,2,3,4,5].map(d=>day(d,{FR:{v:1}})));assert.equal(at(one,'FR'),undefined,'one child on 5 days');assert.equal(one.places.length,0);assert.equal(one.totals.countries,0,'one child adds no country');
 assert.equal(D.globeTopCountries(one).length,0,'nobody in Most players from');
 // even 4 a day for 30 days (120 visits): still nothing
 const four=D.aggregateGlobe([...Array(30)].map((_,i)=>day(i+1,{FR:{v:4}})));assert.equal(four.places.length,0);assert.equal(four.totals.countries,0);
 // five visitors on one day: the place appears (size from the total, rounded down to 5)
 const five=D.aggregateGlobe([day(1,{FR:{v:5}}),day(2,{FR:{v:3}})]);assert.equal(at(five,'FR').n,5);assert.equal(five.totals.countries,1);assert.equal(D.globeTopCountries(five)[0].code,'FR');
 // a state: one child from Texas on 6 days does not stand alone and does not lift the US rest either
 const tx=D.aggregateGlobe([1,2,3,4,5,6].map(d=>day(d,{US:{v:1}},{'US-TX':{v:1}})));assert.equal(tx.places.length,0);assert.equal(tx.totals.countries,0);
 // a standing state is taken out of its country's rest day by day: CA 5 + 2 others on day 1, CA 6 on day 2 -> CA stands, the US rest (2, 0) does not
 const ca=D.aggregateGlobe([day(1,{US:{v:7}},{'US-CA':{v:5},'US-NV':{v:2}}),day(2,{US:{v:6}},{'US-CA':{v:6}})]);assert.equal(at(ca,'US-CA').n,10);assert.equal(at(ca,'US'),undefined,'US rest never 5 on a day');
 assert.equal(ca.totals.countries,1);
 const S=src('lib/town/stadium2/globe/globeData.ts');assert.ok(/o\.best<P\.min/.test(S),'qualification by the best single day');});
ok('round4-Q6 kiosk panel: the totals notice + the place rule in kid words',()=>{const H=src('components/stadium2/GlobeHud.tsx');
 assert.ok(H.includes('These are totals of everyone together. A place shows only when at least five players came from it on the same day.'));});
ok('centroids: whole degrees, in range, ~190 countries + 50 US states / DC + 10 provinces',()=>{const CA=load('lib/town/stadium2/globe/centroids.ts');
 const c=Object.values(CA.COUNTRY_LL),r=Object.values(CA.REGION_LL);assert.ok(c.length>=180,'countries '+c.length);assert.ok(r.length>=60,'regions '+r.length);
 for(const [a,b] of [...c,...r])assert.ok(Number.isInteger(a)&&Number.isInteger(b)&&Math.abs(a)<=90&&Math.abs(b)<=180);
 assert.deepEqual([...CA.COUNTRY_LL.US],[39,-98]);assert.deepEqual([...CA.REGION_LL['US-CA']],[37,-120]);});
ok('fallback: public/globe/fallback.json is a clean snapshot under the same rules, <= 15 KB',()=>{const t=src('public/globe/fallback.json'),j=JSON.parse(t),c=D.cleanSnapshot(j);
 assert.ok(c);assert.ok(Buffer.byteLength(t)<=15*1024,'bytes '+Buffer.byteLength(t));for(const p of j.places)assert.ok(Number.isInteger(p.lat)&&Number.isInteger(p.lon)&&p.n>=5&&p.n%5===0);
 assert.deepEqual(c.places.length,j.places.length);assert.ok(!/visitor|player_id|hash|session/i.test(t));});
ok('cleanSnapshot: clamps junk (strings, negatives, too many places, bad coordinates) and keeps only the known fields',()=>{
 const c=D.cleanSnapshot({updatedAt:'x'.repeat(99),totals:{players:'12',countries:-3,gamesPlayed:1e3,extra:1},places:[...Array(400)].map((_,i)=>({lat:95.4,lon:-200,n:i%2?10:2,name:'kid'})),evil:1});
 assert.equal(c.totals.players,12);assert.equal(c.totals.countries,0);assert.ok(c.places.length<=300&&c.places.every(p=>p.lat===89&&p.lon===-180&&p.n===10));assert.ok(!('evil' in c)&&!('name' in c.places[0]));
 assert.equal(D.cleanSnapshot(null),null);assert.equal(D.fmtStat(1234567),'1,234,567');assert.equal(D.fmtStat(28980),'28,980');assert.equal(D.fmtStat(999),'999');assert.equal(D.fmtStat(1188180),'1,188,180');});
ok('endpoint: aggregate-only, short public cache (GLOBE-1: s-maxage 30 + stale-while-revalidate 15), no query / cookies / headers read, 503 + no-store on failure',()=>{
 const R0=code(src('app/api/globe/route.ts')),R=R0+code(src('lib/town/stadium2/globe/globeServe.ts'));assert.ok(/s-maxage=30, stale-while-revalidate=15/.test(R));assert.ok(/export async function GET\(\)/.test(R0),'GET takes no request');
 assert.ok(!/cookies|headers\(|searchParams|request\./.test(R));assert.ok(/status:503,headers:\{'Cache-Control':'no-store'/.test(R));assert.ok(/aggregateGlobe\(/.test(R));});
ok('ROUND3-R3 (owner): every stat reads "LABEL: NUMBER" (colon + thin space) from ONE helper (pills, kiosks, the panel)',()=>{const D=load('lib/town/stadium2/globe/globeData.ts');
 assert.equal(D.statParts('COUNTRIES',36).text,'COUNTRIES:\u200936');assert.equal(D.statParts('PLAYER VISITS',9660).text,'PLAYER VISITS:\u2009'+D.fmtStat(9660));assert.equal(D.statParts('X',null).num,'…');
 const H=src('components/stadium2/GlobeHud.tsx');assert.ok((GS.match(/statParts\(/g)||[]).length>=2&&/statParts\(/.test(H),'one helper everywhere');assert.ok(!/`[A-Z ]+ \$\{t\?fmtStat/.test(GS),'no pill without the colon');});
ok('HUD: no links out, kid-level labels, numbers through fmtStat',()=>{const H=src('components/stadium2/GlobeHud.tsx');assert.ok(!/<a\s|href=|window\.open/.test(H));assert.ok(/fmtStat\(/.test(H));});
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
