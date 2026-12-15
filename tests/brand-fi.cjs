// brand-fi (Dec 14 2026, owner: "swap out all the MLS GO Stadium Branding to be called 'Futbol Island Stadium'. Save the MLS GO Stadium
// changes until we get final clearance"). ONE switch: lib/stadium/dripfc.ts STADIUM_BRAND ('fi' default | 'mlsgo').
//  1. SOURCE: outside comments, no string the player or a site visitor can see says "MLS GO" except the switch's own 'mlsgo' record and
//     the 'mlsgo' branch of the sign lock-up (dripfc.ts); bare "MLS" only as the football league in football facts (ALLOW_LEAGUE).
//  2. RUNTIME 'fi': every string table the game shows about the stadium (names, hunt balls, NPC lines, map label, HUD bar, murals,
//     machines, stamps, fishing, gashapon, venues, train talk) says Futbol Island Stadium and never MLS GO; the gate sign letters the
//     wordmark and draws no picture.
//  3. RUNTIME 'mlsgo' (golden): the same tables equal the MLS GO build (the coin-quest hash of round5, the lock-up layout, the strings).
//  4. BUILT OUTPUT (when a production dist is given: arg or BRAND_DIST): no pre-rendered page (HTML / RSC) mentions MLS GO; in the JS,
//     "MLS GO" appears only as the switch's 'mlsgo' values (ALLOW_JS) and "/stadium/mlsgo/" only as the kept file paths.
// usage: node tests/brand-fi.cjs [distDir]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..');let fails=0;
const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){fails++;console.log('FAIL '+name+'\n     '+(e&&e.message||e).split('\n').slice(0,6).join('\n     '));}};

// ---- a tiny TS loader whose brand.ts can be switched (source transform of the one line)
function loader(brand){const cache=new Map();
 const ld=file=>{if(!/\.(ts|tsx)$/.test(file)){for(const e of ['.ts','.tsx','/index.ts'])if(fs.existsSync(file+e)){file+=e;break;}}
  if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  let src=fs.readFileSync(file,'utf8');if(file.endsWith(path.join('lib','stadium','dripfc.ts'))){assert.ok(src.includes("STADIUM_BRAND=('fi')"),'the switch line moved: update tests/brand-fi.cjs');src=src.replace("STADIUM_BRAND=('fi')",`STADIUM_BRAND=('${brand}')`);}
  const out=ts.transpileModule(src,{...(file.endsWith('.tsx')?{fileName:file}:{}),compilerOptions:{esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,Date,performance,URL,setTimeout,clearTimeout,process:{env:{}},
   require:id=>id.startsWith('.')||id.startsWith('@/')?ld(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});
  return m.exports;};
 return rel=>ld(path.join(base,rel));}
const TABLES=['lib/stadium/dripfc.ts','lib/town/stadiumScreen.ts','lib/town/coinQuest.ts','lib/town/stadiumBalls.ts','lib/town/stadium2/huntBalls.ts',
 'lib/town/stadiumNpcs.ts','lib/town/npcThoughts.ts','lib/town/comicMatchdayDress.ts','lib/town/venues.ts','lib/town/fishing/fishSpots.ts',
 'lib/town/fishing/fishingHooks.ts','lib/town/drinkMachines.ts',/* vendingCatalog.ts: a load-order cycle in Node (pre-existing): covered by the source scan */'lib/town/islandStamps.ts','lib/gashapon/machines.ts',
 'lib/town/trainPassengerTalkPools.ts','lib/town/trainTrack.ts','lib/town/stampArt.ts'];
// every string reachable from a module's exports (functions are called only where named below)
function strings(v,out=[],seen=new Set(),d=0){if(d>8||v==null)return out;if(typeof v==='string'){out.push(v);return out;}
 if(typeof v!=='object'&&typeof v!=='function')return out;if(seen.has(v))return out;seen.add(v);if(typeof v==='function')return out;
 for(const k of Object.keys(v)){try{strings(v[k],out,seen,d+1);}catch{}}return out;}
function loadAll(brand){const L=loader(brand),mods={},failed=[];for(const f of TABLES){try{mods[f]=L(f);}catch(e){failed.push(f+': '+String(e.message).slice(0,90));}}return {L,mods,failed};}
const signCalls=(D,band)=>{const calls=[],c={measureText:t=>({width:t.length*10}),fillRect(){},strokeText(){},drawImage:(...a)=>calls.push(['img',...a]),fillText:(t,x,y)=>calls.push(['text',t,x,y])};D.drawGateSign(c,512,118,band);return calls;};

// ---- 1. source
const ALLOW_SRC={// file -> the only "MLS GO" string literals it may hold (the 'mlsgo' side of the switch)
 'lib/stadium/dripfc.ts':['MLS GO Stadium']};
const ALLOW_LEAGUE=new Set(['lib/books/spreads/davies.ts','lib/site/cardNotes.json','lib/town/curatedClips.ts','lib/town/islandClipsServer.ts','lib/town/newsLeagues.ts',
 'lib/town/playerPhotos.json','lib/town/playerProfiles.json','lib/town/fishing/northWestFish.ts','lib/town/fishing/shoreSignatures.ts']);// football facts: MLS = the league
function walk(d,out=[]){for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.name==='node_modules'||e.name.startsWith('.'))continue;const p=path.join(d,e.name);
 if(e.isDirectory())walk(p,out);else if(/\.(tsx?|json|mdx?|html|txt|xml|webmanifest)$/.test(e.name))out.push(p);}return out;}
ok('source: no visible "MLS GO" outside the switch; bare MLS only as the league in football facts',()=>{const bad=[];
 for(const dir of ['lib','components','app','content','data','locales','public'].map(d=>path.join(base,d)).filter(fs.existsSync))for(const f of walk(dir)){
  const rel=path.relative(base,f);if(rel.startsWith('public/island/'))continue;let s=fs.readFileSync(f,'utf8');
  if(/\.tsx?$/.test(f))s=s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"`\\])\/\/.*$/gm,'$1');
  const go=[...s.matchAll(/['"`]([^'"`\n]*MLS GO[^'"`\n]*)['"`]/g)].map(m=>m[1]).filter(t=>!(ALLOW_SRC[rel]||[]).includes(t));
  if(go.length)bad.push(rel+': '+go.join(' | '));
  if(!ALLOW_LEAGUE.has(rel)&&!ALLOW_SRC[rel]&&/\bMLS\b/.test(s.replace(/MLS_GO\w*|MLS_GREEN/g,'')))bad.push(rel+': bare MLS');}
 assert.deepEqual(bad,[]);});
ok('source: the switch is one line and defaults to fi',()=>{const s=fs.readFileSync(path.join(base,'lib/stadium/dripfc.ts'),'utf8');assert.match(s,/^export const STADIUM_BRAND=\('fi'\) as 'fi'\|'mlsgo';$/m);});

// ---- 2. runtime 'fi'
const FI=loadAll('fi');
ok('fi: every stadium string table loads in Node',()=>assert.deepEqual(FI.failed,[]));
ok('fi: no string the tables export says MLS GO; the stadium is named Futbol Island Stadium',()=>{const hits=[];
 for(const [f,m] of Object.entries(FI.mods))for(const s of strings(m))if(/MLS ?GO/i.test(s)&&f!=='lib/stadium/dripfc.ts')hits.push(f+': '+s);
 assert.deepEqual(hits,[]);const B=FI.mods['lib/stadium/dripfc.ts'];assert.equal(B.STADIUM_NAME,'Futbol Island Stadium');assert.equal(B.STADIUM_NAME_CAPS,'FUTBOL ISLAND STADIUM');assert.equal(B.MLSGO,false);assert.equal(B.BRAND_WORD,'FUTBOL ISLAND');});
ok('fi: HUD bar, venue, map label, hunt balls, greeters, arch',()=>{const M=FI.mods;
 assert.equal(M['lib/town/stadiumScreen.ts'].stadiumBarText(true).tag,'FUTBOL ISLAND STADIUM · EXHIBITION');
 assert.equal(M['lib/town/venues.ts'].STADIUM_VENUE.name,'Futbol Island Stadium');
 assert.match(fs.readFileSync(path.join(base,'lib/town/mapLayout.ts'),'utf8'),/\{id:'stadium',label:STADIUM_NAME_CAPS,short:'STADIUM'/,'map label (mapLayout.ts needs the browser: read as source)');
 const hb=strings(M['lib/town/stadium2/huntBalls.ts']).filter(s=>s.includes('Stadium · '));assert.ok(hb.length>=1&&hb.every(s=>s.startsWith('Futbol Island Stadium · ')),'hunt ball names');
 assert.ok(strings(M['lib/town/stadiumNpcs.ts']).some(s=>/^Welcome to the Stadium!/.test(s)),'greeter (generic, Dec 14 round 2)');
 assert.equal(M['lib/town/comicMatchdayDress.ts'].MATCHDAY_WORDS.arch,'WELCOME TO THE STADIUM','arch (generic)');});
ok('fi: the gate sign: the wordmark lock-up (fiMark.ts) or plain lettering until it is in; centred; no picture',()=>{const D=FI.mods['lib/stadium/dripfc.ts'];
 const FM=FI.L('lib/stadium/fiMark.ts');
 for(const band of [null,{width:1284,height:176},{width:1284,height:176,fi:FM.fiGateSign}]){const c=signCalls(D,band);assert.ok(!c.some(k=>k[0]==='img'));
  if(band&&band.fi){assert.equal(c.map(k=>k[1]).join(''),'FutbolIslandStadium');const l=c[c.length-1];assert.ok(Math.abs(c[0][2]-(512-(l[2]+70)))<1,'even margins');}
  else assert.deepEqual(c.map(k=>[k[1],k[2]]),[['Futbol Island Stadium',256]],'plain, centred, until fiMark.ts is in');}});

// ---- 3. runtime 'mlsgo' (golden: today's MLS GO output)
const MG=loadAll('mlsgo');
ok('mlsgo: tables load',()=>assert.deepEqual(MG.failed,[]));
ok('mlsgo: the names and lines are the MLS GO build\'s',()=>{const M=MG.mods;
 assert.equal(M['lib/stadium/dripfc.ts'].STADIUM_NAME,'MLS GO Stadium');assert.equal(M['lib/stadium/dripfc.ts'].BRAND_WORD,'MLS GO');assert.equal(M['lib/town/stadiumScreen.ts'].stadiumBarText(true).tag,'MLS GO STADIUM · EXHIBITION');
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(M['lib/town/coinQuest.ts'].COIN_QUEST)).digest('hex').slice(0,16),'3cabfe204705eb32','COIN_QUEST = round5 golden');
 const npc=strings(M['lib/town/stadiumNpcs.ts']);for(const s of ['Welcome to the Stadium! Come on in, cheer loud and enjoy the match.','Hello, and welcome to the Stadium! First time here?','Welcome to the Stadium! Enjoy the match.'])assert.ok(npc.includes(s),s);
 assert.equal(M['lib/town/comicMatchdayDress.ts'].MATCHDAY_WORDS.arch,'WELCOME TO THE STADIUM','welcomes are generic in every mode (round 2)');
 assert.ok(strings(M['lib/town/stadium2/huntBalls.ts']).some(s=>s.startsWith('MLS GO Stadium · ')));
 assert.ok(strings(M['lib/town/fishing/fishSpots.ts']).some(s=>s.includes('a short walk from the MLS GO Stadium.')));});
ok('mlsgo: the sign lock-up is the MLS GO one (band cell 0 + "Stadium", centred, ~90% tall; plain "MLS GO Stadium" until the strip is in)',()=>{const D=MG.mods['lib/stadium/dripfc.ts'],FM=MG.L('lib/stadium/fiMark.ts');
 const calls=signCalls({drawGateSign:(c,w,h,band)=>FM.mgGateSign(c,w,h,band,'#ffffff')},{width:1284,height:176}),img=calls.find(k=>k[0]==='img'),txt=calls.find(k=>k[0]==='text');
 assert.ok(img&&img[2]===0&&img[4]===D.MLS_GO_BAND.cellW&&img[5]===D.MLS_GO_BAND.cellH);assert.ok(txt&&txt[1]==='Stadium'&&txt[2]>img[6]+img[8]-1);
 assert.ok(Math.abs(img[8]/img[9]-img[4]/img[5])<1e-9&&img[7]>=0&&img[7]+img[9]<=118);assert.ok(Math.abs((img[7]+img[9]/2)-59)<.5&&img[9]>=118*.85);
 assert.ok(Math.abs(img[6]-(512-(txt[2]+'Stadium'.length*10)))<1);
 assert.deepEqual(signCalls(D,null).map(k=>[k[1],k[2]]),[['MLS GO Stadium',256]]);});

// ---- 3b. welcomes are generic in EVERY mode (Dec 14 2026 round 2, owner: "change the welcome ... to be more generic for any future changes")
const WELCOME_ALLOW=new Set(['WELCOME TO THE STADIUM','Enjoy the match and cheer loud!','Welcome to the Stadium! Come on in, cheer loud and enjoy the match.',
 'Hello, and welcome to the Stadium! First time here?','Welcome to the Stadium! You are just in time for the build-up.','Welcome to the Stadium! Enjoy the match.',
 'Welcome! Head through the gate, the stands are open.','Big smiles at the gate today. Welcome in!','Welcome, welcome! The pitch looks perfect today.']);
const BRANDISH=/MLS ?GO|DRIP|\bDFC\b|FUTBOL ISLAND STADIUM/i;
for(const [mode,R] of [['fi',FI],['mlsgo',MG]])ok(mode+': every stadium welcome / home-of line names no club, sponsor or stadium brand',()=>{const bad=[];
 for(const [f,m] of Object.entries(R.mods))for(const t of strings(m))if(/welcome|home of|welcomes you/i.test(t)&&BRANDISH.test(t))bad.push(f+': '+t.slice(0,90));
 assert.deepEqual(bad,[]);const W=R.mods['lib/town/comicMatchdayDress.ts'].MATCHDAY_WORDS;assert.equal(W.arch,'WELCOME TO THE STADIUM');assert.equal(W.crest,undefined,'no club monogram');
 for(const t of strings(R.mods['lib/town/stadiumNpcs.ts']).filter(t=>/^(Hello, and )?welcome/i.test(t)&&t.length<90))assert.ok(WELCOME_ALLOW.has(t)||!/stadium/i.test(t),'greeter not allow-listed: '+t);
 assert.deepEqual([...R.L('lib/stadium/sponsors/placeholders.ts').WELCOME_LINES].filter(t=>!WELCOME_ALLOW.has(t)),[]);});
ok('source: no canvas / text source builds "Welcome to <name>" or "home of <club>" for the stadium; the arch crest paints a ball',()=>{const bad=[];
 for(const dir of ['lib','components','app'].map(d=>path.join(base,d)))for(const f of walk(dir)){if(!/\.tsx?$/.test(f))continue;const rel=path.relative(base,f);
  const s=fs.readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"`\\])\/\/.*$/gm,'$1');
  for(const m of s.matchAll(/(welcome to|home of|welcomes you)[^'"`\n]{0,4}\$\{(STADIUM_NAME|STADIUM_NAME_CAPS|BRAND_WORD)\b/gi))bad.push(rel+': '+m[0]);
  for(const m of s.matchAll(/['"`][^'"`\n]*(welcome to|home of)\s+(the )?(MLS|DRIP|FUTBOL ISLAND STADIUM)[^'"`\n]*['"`]/gi))bad.push(rel+': '+m[0].slice(0,80));}
 assert.deepEqual(bad,[]);const d=fs.readFileSync(path.join(base,'lib/town/comicMatchdayDress.ts'),'utf8');assert.ok(!/W\.crest/.test(d)&&/\{const \[x,y,w,h\]=A\.crest;[^}]*ball\(/.test(d)&&!/\{const \[x,y,w,h\]=A\.(crest|arch);[^}]*drop\(/.test(d),'arch + crest: plain balls, no club drop');
 assert.ok(fs.readFileSync(path.join(base,'lib/town/railComic.ts'),'utf8').includes("home of ${st.id==='west'?'the Stadium':I.club}"),'West Beach board: home of the Stadium');});

// ---- 4. built output
const DIST=process.argv[2]||process.env.BRAND_DIST;
if(DIST){const dist=path.resolve(base,DIST);
 const ALLOW_JS=new Set(['MLS GO Stadium','MLS GO']);// the switch's 'mlsgo' values, unreachable with 'fi'
 ok('built: no pre-rendered page (HTML / RSC / body) mentions MLS GO',()=>{const bad=[];const w=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);
   if(e.isDirectory())w(p);else if(/\.(html|rsc|body|txt|xml|json)$/.test(e.name)){const s=fs.readFileSync(p,'utf8');if(/MLS ?GO/.test(s))bad.push(path.relative(dist,p));}}};
  for(const d of ['server/app','server/pages'].map(x=>path.join(dist,x)).filter(fs.existsSync))w(d);assert.deepEqual(bad,[]);});
 ok('built: in the JS, MLS GO only as the switch\'s mlsgo values / kept file paths',()=>{const bad=[];let n=0;const w=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);
   if(e.isDirectory())w(p);else if(e.name.endsWith('.js')){const s=fs.readFileSync(p,'utf8');for(const m of s.matchAll(/(["'`])([^"'`\n]{0,200}?MLS ?GO[^"'`\n]{0,200}?)\1/g)){n++;if(!ALLOW_JS.has(m[2]))bad.push(path.relative(dist,p)+': '+m[2].slice(0,90));}}}};
  for(const d of ['static/chunks','server'].map(x=>path.join(dist,x)).filter(fs.existsSync))w(d);console.log('     allowed occurrences: '+n);assert.deepEqual(bad,[]);});}
else console.log('skip built-output scan (no dist given)');
if(fails){console.log(fails+' failed');process.exit(1);}console.log('brand-fi: ok');
