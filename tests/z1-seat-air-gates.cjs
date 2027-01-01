// Z1 (Dec 15 2026, AUDIT-3 M1 / M2 / minor 10): one gate per family, pinned at the source (the frame loop is not runnable in Node).
//  M2  seated (stadium "Sit and watch" / café view seat): only Stand up, the view, the map, friends and settings show; the stick,
//      Shoot, Juggle, Emote and Change ride hide and take no tap / floating press; back the frame the player stands.
//  M1  building Enter / outline from the air only within 3 m of the building's base; a drink machine only at its own level.
//  10  no world prompt on the zipline or an animal ride (canEnter), seated neither (Stand up is the seat's own).
// usage: node tests/z1-seat-air-gates.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const T=read('components/Town.tsx'),css=read('app/globals.css'),sit=read('lib/town/stadiumSit.ts'),cafe=read('lib/town/cafeSeat.ts');

// ---- M2: the seated HUD list ----
{const rule=css.match(/\.town-app:has\(\.store-enter-prompt\[aria-label="Stand up"\]:not\(\[hidden\]\)\) :is\(([^)]*)\)\{visibility:hidden;pointer-events:none\}/);
 assert(rule,'one CSS gate: a shown Stand up seat prompt hides the walking / ball controls');
 const hidden=rule[1].split(',').sort();
 assert.deepEqual(hidden,['.joystick','.touch-actions','.touch-emote','.travel-mode'],'hidden while seated: the stick, Shoot / Juggle (touch-actions), Emote, Change ride');
 for(const keep of ['minimap','settings','friend','party','stadium-sit','cafe-sit'])assert(!hidden.some(h=>h.includes(keep)),`${keep} stays while seated`);
 // the label is the seat state: both seats write "Stand up" exactly while held, and both prompts are .store-enter-prompt buttons
 assert(/el\.setAttribute\('aria-label',seatedNow\?'Stand up':/.test(sit)&&/const seatedNow=held\(\)/.test(sit),'stadium seat: aria-label Stand up while held');
 assert(/el\.setAttribute\('aria-label',seated\?'Stand up':/.test(cafe)&&/const seated=held\(\)/.test(cafe),'café seat: aria-label Stand up while held');
 assert(/className="store-enter-prompt" data-stadium-sit=""/.test(T)&&/className="store-enter-prompt" data-cafe-sit=""/.test(T),'both seat prompts are .store-enter-prompt');
 // nothing else that is a .store-enter-prompt says "Stand up" (the moped's Stand up trick is a .touch-shoot, not a prompt)
 const prompts=T.match(/<button[^>]*className="store-enter-prompt"[^>]*>/g)||[];assert(prompts.length>5);
 for(const b of prompts)assert(!/aria-label="Stand up"/.test(b),`no static Stand up prompt: ${b.slice(0,80)}`);
 // a stood-up seat hides its prompt or relabels it (Sit) in the same frame: the gate is off the frame you stand
 assert(/const seat=held\(\)\?m\.seat:near;let hidden=!\(show&&seat\)/.test(sit)&&/let hidden=!\(show&&\(seated\|\|near\)\)/.test(cafe),'standing: the prompt hides or reads Sit');
 // the hidden stick takes no floating press (phones): the listener bails on visibility hidden
 assert(/if\(el\.offsetParent===null\|\|getComputedStyle\(el\)\.visibility==='hidden'\)return;/.test(T),'the floating stick listener ignores a hidden stick');
 // keys: Shoot / Juggle input is cleared in the stadium seat; both seats hold the player in one branch
 assert(/if\(hold\)\{input\.kick=input\.juggle=false;/.test(sit),'stadium seat: kick / juggle keys do nothing');
 assert(/if\(stadiumSit\.holdPlayer\(dt,input\.current,keys,so\)\|\|cafeSeat\.holdPlayer\(dt,input\.current,keys,so\)\)\{velocity\.x=velocity\.z=0;return;\}/.test(T),'both seats hold the player (one branch)');
 // the seat's own prompt survives the gate (want() answers a held seat before reading canSit)
 assert(/want\([^)]*\)[^{]*\{[\s\S]{0,1400}?if\(held\(\)\)return \{key:SIT_KEY,distance:0\};\s*near=canSit/.test(sit),'stadium: Stand up does not read canEnter');
 assert(/if\(held\(\)\)return \{key:CAFE_SEAT_KEY,distance:0\};\s*near=canSit/.test(cafe),'café: Stand up does not read canEnter');}

// ---- 10 + M2: canEnter (Y6's one gate) also off on the zipline, an animal ride and in a seat ----
{const m=T.match(/const canEnter=([^;]*);/);assert(m,'canEnter');
 for(const k of ['active','!fieldMenu.current','!lessonRef.current','!trainRide.active','!zipline.active','!animalRides.riding','!stadiumSit.seated','!cafeSeat.seated'])assert(m[1].split('&&').includes(k),`canEnter has ${k}`);
 assert(!m[1].includes('rider.index'),'trucks are not in canEnter (their Hop off reads it: the HUD stack gives a truck rider only Hop off)');
 assert(/const rideNear=canEnter\?animalRides\.state\.near:null/.test(T),'Hang on reads canEnter (off while riding)');
 assert(/forage\.update\([\s\S]{0,900}canEnter:canEnter&&!jobs\.run/.test(T),'the fruit trees ("Shake the banana plant") read canEnter: none on the zipline');}

// ---- M1: prompts for ground things need the player near the ground ----
{assert(/const flightNear=\(bounds:T\.Box3\)=>canEnter&&rideRef\.current==='jetpack'&&flight\.height<bounds\.min\.y\+3&&/.test(T),'Enter / outline from the air: within 3 m of the building base (was max.y+40)');
 assert(/const doorFoot=canEnter&&rideRef\.current!=='jetpack'&&!rooftop\.state\.falling&&Math\.abs\(overLand\(groundY\)\)<1,nearEntrance=/.test(T)&&/nearShop=doorFoot&&/.test(T)&&/konbiniNear=\(door:KonbiniDoor\)=>doorFoot&&/.test(T),'door / shop / Konbini Enter on foot only');
 const V=read('lib/graphics/vendingMachines.ts');assert(!/o\.flying|flightHeight/.test(V),'drink machines: no fly-in branch');
 assert(/hitsReboundTarget\(x,y,z,wallUp\(\)\)/.test(require('fs').readFileSync(require('path').join(__dirname,'../lib/town/jobs/jobScene.ts'),'utf8')),'the practice wall target counts from the raised town ground');
 assert(/x:156,z:-29\.5,w:26,d:\.35,top:2\.4\+lateLift\(156,-29\.5\)/.test(require('fs').readFileSync(require('path').join(__dirname,'../lib/town/world.ts'),'utf8')),'the practice wall the ball meets stands on the raised ground');
 assert(/const ok=dist<3\.2&&Math\.abs\(o\.groundY-m\.y\)<1\.2;/.test(V),'drink machine near only at its own level');
 assert(/trainWant=trainRide\.want\([^;]*canBoardFrom\(rideRef\.current\)/.test(T),'Board: not from the jetpack (canBoardFrom)');}
console.log('z1-seat-air-gates: ok');
