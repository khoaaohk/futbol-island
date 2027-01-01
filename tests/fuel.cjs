// Fuel (30 Sep 2026, docs/economy/FUEL_2026-09-30.md): drain/refill rules, fly > rides > walk, walking always works at 0, learning
// never costs fuel, the zero-coin refuel path (garden fruit from the basket), persistence, no offline drain, gentle notes, the
// wiring (HUD tick, ride gate, coins bar, pocket, Konbini, toast lane) and the economy guard. usage: node tests/fuel.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const ROOT=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const F=require('../lib/town/fuel.ts'),food=require('../lib/konbini/food.ts'),drinks=require('../lib/town/drinkMachines.ts');
const M=require('../lib/town/market/market.ts'),goods=require('../lib/town/market/goods.ts');

// 1. Rates: the easier the travel, the more fuel per second. Fly > moped > bike > scooter > sprint > walk.
{const R=F.FUEL_RATE,order=['jetpack','moped','bike','scooter','sprint','walk'];
 for(let i=1;i<order.length;i++)assert(R[order[i-1]]>R[order[i]],`${order[i-1]} costs more than ${order[i]}`);
 for(const ride of ['scooter','bike','moped'])assert(R.jetpack>R[ride]&&R[ride]>R.walk,`fly > ${ride} > walk`);
 const minute=m=>{let s=F.fullFuel('d');for(let i=0;i<120;i++)s=F.drain(s,m,.5);return F.FUEL_MAX-s.fuel;};
 assert(minute('jetpack')>minute('bike')&&minute('bike')>minute('walk'),'a minute of flying drains more than a minute of riding, more than walking');
 assert(F.FUEL_MAX/R.jetpack/60>=6,'a full tank flies for at least 6 minutes');assert(F.FUEL_MAX/R.walk/3600>=2,'walking: 2+ hours per tank');}

// 2. Walking always works at 0; the easy modes rest at 0 and return after any snack.
{assert(F.canUse('walk',0),'walk at 0');for(const m of ['jetpack','scooter','bike','moped','sprint'])assert(!F.canUse(m,0),`${m} rests at 0`);
 let s={version:1,fuel:0,day:'d'};s=F.drain(s,'walk',.5);assert.equal(s.fuel,0,'walking at 0 never goes negative');
 s=F.refill(s,F.produceFuel('banana','produce','fruit'));assert(F.canUse('jetpack',s.fuel),'one banana and you can fly again');
 assert.equal(F.fuelLevel(0),'empty');assert.equal(F.fuelLevel(.4),'empty');assert.equal(F.fuelShown(.4),0,'the bar reads 0 exactly when empty');
 assert.equal(F.fuelLevel(20),'low');assert.equal(F.fuelLevel(60),'ok');assert.equal(F.fuelLevel(100),'full');
 assert.equal(F.refill({version:1,fuel:95,day:'d'},30).fuel,100,'clamped at 100');assert.equal(F.drain({version:1,fuel:5,day:'d'},'jetpack',9).fuel,5-F.FUEL_RATE.jetpack*F.MAX_SAMPLE_SECONDS,'one sample counts at most MAX_SAMPLE_SECONDS');}

// 3. Learning never costs fuel: every learning activity is free, and a paused sample (lesson, field menu, truck) drains nothing.
{for(const a of ['lesson','quiz','play','path','book','story','review','ball-hunt'])assert.equal(F.activityCost(a),0,`${a} costs no fuel`);
 const sample=F.createTravelSampler();sample({now:0,mode:'jetpack',x:0,z:0,paused:true});
 assert.equal(sample({now:150,mode:'jetpack',x:4,z:0,paused:true}),0,'paused (a lesson) never drains, even moving');
 assert(sample({now:300,mode:'jetpack',x:8,z:0,paused:false})>0,'flying when not paused drains');
 assert.equal(sample({now:450,mode:'jetpack',x:8.02,z:0,paused:false}),0,'standing still drains nothing');
 assert.equal(sample({now:600,mode:'walk',x:400,z:0,paused:false}),0,'a teleport (map travel, ferry, field trip) is never charged');
 assert.equal(sample({now:600+3600e3,mode:'walk',x:401,z:0,paused:false}),0,'an hour asleep is not movement');
 assert.equal(sample({now:600+3600e3+150,mode:'walk',x:401.5,z:0,paused:false}),.15,'normal walking counts its 150 ms');
 const town=read('components/Town.tsx');
 assert(town.includes("!active||!!learning||!!lessonRef.current||fieldMenu.current||streetTraffic.rider.index>=0,"),'Town pauses fuel in lessons, field menus and truck beds');
 assert(/rideRef\.current==='jetpack'&&overLand\(flight\.height\)>\.5,!fuelArmed,/.test(town),'climbing on the jetpack with input is charged as flying (after the opening hover)');}

// 4. Refills: every Konbini item and every machine drink refuels; carbs and meals most, treats least; sports drink > water.
{for(const f of food.FOOD_MENU)assert(F.foodFuel(f)>0,f.id);for(const d of drinks.DRINKS)assert(F.foodFuel(d)>0,d.id);
 const g=F.FUEL_BY_GROUP;assert(g.balanced>g.carb&&g.carb>g.protein&&g.protein>=g.hydration&&g.hydration>=g.treat,'meal > carbs > protein ≥ water ≥ treat');
 assert.equal(F.foodFuel({id:'drink-sports-drinksplaza',group:'hydration'}),30);assert.equal(F.foodFuel({id:'drink-water',group:'hydration'}),25);
 assert.equal(F.FUEL_BY_GROUP.balanced,F.FUEL_MAX,'one balanced meal fills the tank (kids game ease-up)');assert.equal(F.FUEL_NEW_DAY,F.FUEL_MAX,'a full tank every day');
 assert(F.foodFuel(food.foodItem('onigiri-ume'))/3>=F.foodFuel(food.foodItem('sweet-melonpan'))/4,'rice gives more fuel per coin than a sweet');
 for(const p of goods.PRODUCE_GOODS)if(p.id!=='sweet-potato')assert(F.produceFuel(p.id,'produce')>0,p.id+' is edible');
 assert.equal(F.produceFuel('sweet-potato','produce'),0,'sweet potato needs cooking');assert.equal(F.produceFuel('sardine','fish'),0,'no raw fish');
 assert(F.produceFuel('banana','produce')>F.produceFuel('tomato','produce'),'fruit carbs > veg');}

// 5. Zero-coin path: free garden fruit leaves the basket and refuels, with no wallet involved.
{const mem=new Map(),market=M.createMarket({read:()=>JSON.parse(mem.get('m')??'null'),write:v=>mem.set('m',JSON.stringify(v)),credit:async()=>{throw new Error('no coins needed');}});
 assert.equal(market.gather('banana',2),2);assert.equal(market.take('banana'),1,'eat one banana');assert.equal(market.read().basket.banana,1);
 assert.equal(market.take('banana',5),1,'only what is there');assert.equal(market.read().basket.banana,undefined);assert.equal(market.take('banana'),0);
 const store=memStore(),{s}=store;s.travel('jetpack',.5);for(let i=0;i<8000;i++)s.travel('jetpack',.5);
 assert.equal(s.read().fuel,0,'flown empty');assert(!s.canUse('jetpack'));assert(s.canUse('walk'),'walk at 0');
 assert(s.eat(F.produceFuel('banana','produce'))>0&&s.canUse('jetpack'),'a free banana refuels: no coins needed');}

// 6. Persistence (only when the shown number changes) and no offline drain (time away never lowers fuel; a new day is breakfast).
function memStore(start){const data=new Map(),clock={t:start??Date.UTC(2026,8,30,9)},writes={n:0};
 const ports={read:()=>JSON.parse(data.get(F.FUEL_STORAGE_KEY)??'null'),write:v=>{writes.n++;data.set(F.FUEL_STORAGE_KEY,JSON.stringify(v));},now:()=>clock.t,day:t=>new Date(t).toISOString().slice(0,10)};
 return {s:F.createFuelStore(ports),ports,data,clock,writes};}
{const m=memStore();assert.equal(m.s.read().fuel,100,'a new player starts full');
 for(let i=0;i<40;i++)m.s.travel('bike',.15);// 6 s of riding = 0.66 fuel: the shown number moves once at most
 assert(m.writes.n<=2,`saved ${m.writes.n} times for 40 ticks (only when the number on the bar changes)`);
 for(let i=0;i<400;i++)m.s.travel('jetpack',.5);const left=m.s.read().fuel;
 const again=F.createFuelStore(m.ports);assert(Math.abs(again.read().fuel-left)<1,'a reload keeps the tank (within the last unshown fraction)');
 m.clock.t+=6*3600e3;assert(Math.abs(F.createFuelStore(m.ports).read().fuel-left)<1,'six hours away, same day: no drain');
 m.clock.t+=3*86400e3;const next=F.createFuelStore(m.ports).read();assert(next.fuel>=F.FUEL_NEW_DAY&&next.fuel>=left-1,'days away: never lower, breakfast lifts to the new-day floor');
 const full=memStore();full.clock.t+=5*86400e3;assert.equal(full.s.read().fuel,100,'a full tank stays full while away');
 assert.deepEqual(F.sanitizeFuel({version:1,fuel:'x'},'d'),F.fullFuel('d'),'broken save → full');assert.equal(F.sanitizeFuel({version:1,fuel:250,day:'d'},'d').fuel,100);
 const src=read('lib/town/fuelStore.ts');assert(!/setInterval|requestAnimationFrame|setTimeout/.test(src),'the store has no timers or loops');
 assert(/typeof localStorage==='undefined'/.test(src)&&/\(\)=>100\)/.test(src),'SSR-safe: no storage at import, a full server snapshot');}

// 7. Gentle notes: low once when crossing the line, "time to walk" once at empty on a ride, a note when a ride is refused.
{const m=memStore();const seen=[];m.s.subscribe(()=>{const n=m.s.notice;if(n&&!seen.find(x=>x.id===n.id))seen.push(n);});
 for(let i=0;i<8000;i++)m.s.travel('jetpack',.5);
 assert.deepEqual(seen.map(n=>n.kind),['low','empty'],'one low note, then one empty note');
 m.s.blocked('jetpack');assert.equal(m.s.notice.kind,'blocked');assert.match(m.s.notice.title,/jetpack needs fuel/);
 for(const c of [F.FUEL_COPY.low,F.FUEL_COPY.empty,F.FUEL_COPY.blocked('Bike')])assert(/Konbini|fruit|banana|garden/i.test(c.detail),'every note names a way to refuel');
 assert(/half time/i.test(F.FUEL_COPY.low.detail),'teaches the half-time refuel');assert(/walking always works/i.test(F.FUEL_COPY.empty.detail));
 const all=JSON.stringify(F.FUEL_COPY);assert(!/hurry|now or|only today|buy now|weight|diet|calorie/i.test(all),'no pressure, no diet talk');}

// 8. Wiring (surgical hooks): HUD tick + ride gate + sprint in Town, the counter in the coins bar, the pocket's Fuel section with
//    Eat buttons, the Konbini eat paths, and low-fuel notes through the shared toast lane (no new floating element).
{const town=read('components/Town.tsx'),jobs=read('components/IslandJobs.tsx'),pocket=read('components/IslandBalanceDrawer.tsx'),toast=read('components/FuelToast.tsx'),store=read('lib/konbini/foodStore.ts');
 assert(/if\(hudTick&&fuelTravel\(/.test(town),'drain is sampled on the existing HUD tick, not a new loop');
 assert(/const selectRide=[^\n]*if\(!fuelAllowsRide\(mode\)\)return;/.test(town),'rides and the jetpack ask for fuel; walking never does');
 assert(/&&fuelCanSprint\(\)/.test(town),'sprint rests at 0 fuel');assert(/<FuelToast blocked=\{stackCovered/.test(town),'fuel notes wait under every overlay, the pocket included');
 assert(/<FuelCount className=\{styles\.basketCount\}\/>/.test(jobs),'fuel counter sits in the coins bar with the fish/fruit counter style');
 assert(/data-pocket-fuel-section/.test(pocket)&&/islandMarket\.take\(r\.id,1\)/.test(pocket)&&/eatFuel\(/.test(pocket),'pocket Fuel section eats from the basket');
 assert(/toastLane\.request\('fuel'\)/.test(toast)&&/<HudSlot>/.test(toast)&&/data-hud-slot="toast"/.test(toast),'fuel notes use the toast lane and slot');
 assert(/export const resolveFood=/.test(store)&&/export const keepFood=/.test(store)&&/export const eatFromPouch=/.test(store)&&/fuelFrom\(/.test(store),'every Konbini/drink eat path refuels');
 const count=read('components/FuelCount.tsx');assert(/data-fuel-level/.test(count)&&/Empty/.test(count)&&/Low/.test(count)&&/empty=\{level==='empty'\}/.test(count),'state by colour + icon + text');}

// 9. Economy guard (the full checks live in tests/economy.cjs §9): buying every refill stays a small share and keeps the pace target
//    (85–120 days for a regular player since the 14 Oct 2026 rebalance; 60–90 before).
//    Nov 21 2026: +20 player books (owner asked for them); price/income unchanged. Like tests/economy.cjs, the pace is measured
//    without the twenty optional Nov 21 player books (economy.cjs §5b checks the full shelf).
{const S=require('../scripts/economy-sim.cjs');const {PLAYER_BOOKS:PB}=require('../lib/books/catalog.ts');const NOV21=Object.keys(PB).slice(Object.keys(PB).indexOf('oshoala')+1);
 const core=cfg=>({...cfg,name:cfg.name+'-core',excludeBooks:[...(cfg.excludeBooks||[]),...NOV21]});
 const reg=S.averaged(core(S.FUEL_BUY),'regular',200,3),free=S.averaged(core(S.FUEL_FREE),'casual15',200,3);
 assert(reg.fuelSharePct<=12,`regular spends ${reg.fuelSharePct}% of income on fuel`);assert(reg.allBought>=85&&reg.allBought<=120,`regular owns everything by day ${reg.allBought}`);
 assert.equal(free.fuelShortDays,0,'a casual child with no coins to spare is never short of fuel');}

// 10. Deploy 11 audit regressions (Sep 30 2026, lane A).
(async()=>{
 // A4: the pocket's full-tank guard uses the real (unrounded) tank; an item that would add < 1 is not spent.
 assert.equal(F.fuelShown(99.6),99,'the bar reads 99 at 99.6');assert(!F.worthEating(99.6,25),'at 99.6 an orange is not worth eating (+0.4)');
 assert(Math.abs(F.eatGain(99.6,25)-.4)<1e-9);assert(F.worthEating(98.5,25)&&F.eatGain(98.5,25)===1.5);assert(F.worthEating(0,25)&&F.eatGain(0,25)===25);assert(!F.worthEating(100,100));
 const pocket=read('components/IslandBalanceDrawer.tsx');assert(/if\(!worthEating\(fuelStore\.read\(\)\.fuel,r\.fuel\)\)\{setAte\('Your tank is full/.test(pocket),'the Eat button checks the stored fuel before taking the item');
 assert(pocket.indexOf('worthEating(fuelStore.read().fuel')<pocket.indexOf('islandMarket.take(r.id,1)'),'checked before the basket is touched');
 // A3: a low / empty / ride-refused note stops being true once the tank is back above its line, and eating clears it.
 {const m=memStore();for(let i=0;i<2600&&m.s.read().fuel>20;i++)m.s.travel('jetpack',.5);assert.equal(m.s.notice?.kind,'low');
  m.s.eat(2);assert.equal(m.s.notice?.kind,'low','still low after a nibble: the note stays');m.s.eat(100);assert.equal(m.s.notice,null,'eaten to full: "Fuel running low" is gone');
  for(let i=0;i<8000;i++)m.s.travel('jetpack',.5);assert.equal(m.s.notice?.kind,'empty');m.s.eat(25);assert.equal(m.s.notice,null,'eaten: "Out of fuel" is gone');
  m.s.travel('jetpack',.5);for(let i=0;i<8000;i++)m.s.travel('jetpack',.5);m.s.blocked('bike');assert.equal(m.s.notice?.kind,'blocked');m.s.eat(30);assert.equal(m.s.notice,null,'eaten: the ride-refused note is gone');
  assert(F.noticeApplies({kind:'low'},25.9)&&!F.noticeApplies({kind:'low'},26)&&F.noticeApplies({kind:'empty'},.5)&&!F.noticeApplies({kind:'empty'},1));}
 // S2 + A3: a new day (breakfast) fills the tank, tells the bar (idle screen at midnight) and drops a stale low note.
 {const m=memStore(Date.UTC(2026,8,30,23,59));for(let i=0;i<2600&&m.s.read().fuel>20;i++)m.s.travel('jetpack',.5);let heard=0;m.s.subscribe(()=>heard++);
  m.clock.t+=2*60e3;assert.equal(m.s.read().fuel,100,'midnight: breakfast');assert.equal(m.s.notice,null,'the low note went with yesterday');
  await Promise.resolve();await Promise.resolve();assert(heard>=1,'the rollover notifies the bar (it used to save silently)');}
 // A6: the scripted arrival and opening hover are never charged and never force a landing.
 {const smp=F.createTravelSampler();smp({now:0,mode:'jetpack',x:0,z:0,paused:false,airborne:true,arrival:true});
  assert.equal(smp({now:300,mode:'jetpack',x:0,z:0,paused:false,airborne:true,arrival:true}),0,'the opening hover drains 0');
  assert(smp({now:450,mode:'jetpack',x:0,z:0,paused:false,airborne:true,driving:true})>0,'once the player has moved, climbing in place with input drains as before');
  assert.equal(smp({now:1200,mode:'jetpack',x:0,z:0,paused:false,airborne:true,driving:false}),0,'a hands-off hover after the arrival drains 0');
  const town=read('components/Town.tsx'),fs_=read('lib/town/fuelStore.ts');
  assert(/let fuelArmed=false;/.test(town)&&/if\(!fuelArmed&&\([^\n]*characterArrival\.getState\(\)\.done\)fuelArmed=true;/.test(town),'armed only by a first move after the arrival');
  assert(/return !paused&&!arrival&&mode!=='walk'/.test(fs_),'the arrival can never trigger "Out of fuel" / a forced landing');}
 // S1 + A3: FuelToast never replays a shown note on remount, its timer pauses while covered, a stale note is dropped.
 {const toast=read('components/FuelToast.tsx');assert(/^let shownId=0;/m.test(toast),'the shown note id outlives a remount');
  assert(/if\(!shown\|\|held\)return;const t=setTimeout/.test(toast),'no timer while held (the pocket or a dialog is open)');
  assert(/noticeApplies\(notice,fuelStore\.read\(\)\.fuel\)/.test(toast)&&/noticeApplies\(shown,fuelStore\.read\(\)\.fuel\)/.test(toast),'a note that stopped being true is not shown');}
 console.log('fuel: audit regressions A3 A4 A6 S1 S2 pass');
})().catch(e=>{console.error(e);process.exit(1);});
console.log('PASS fuel: fly > rides > walk, walking always works at 0, learning never costs fuel, free fruit refuels with 0 coins, saves only on change, no offline drain, gentle notes via the toast lane, economy guard');
// Sep 30 2026 (user): rates halved; hovering/climbing on the jetpack burns fuel, standing on foot still does not.
{const ts=require('typescript'),fs=require('node:fs'),vm=require('node:vm');const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/town/fuel.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:m.exports,module:m,require,Math,Number,Object,JSON});
 const F=m.exports,assert=require('node:assert/strict');assert.equal(F.FUEL_RATE.jetpack,.06);assert.equal(F.FUEL_RATE.walk,.003);assert(F.FUEL_MAX/F.FUEL_RATE.jetpack/60>=25,'25+ min of flying per tank');
 const hover=F.createTravelSampler();hover({now:0,mode:'jetpack',x:0,z:0,paused:false,airborne:true});assert(hover({now:300,mode:'jetpack',x:0,z:0,paused:false,airborne:true})>0,'climbing on the spot (input) drains');
 const stand=F.createTravelSampler();stand({now:0,mode:'walk',x:0,z:0,paused:false});assert.equal(stand({now:300,mode:'walk',x:0,z:0,paused:false}),0,'standing still is free');
 console.log('fuel: halved rates, climbing drains, standing free');}

// Oct 3 2026 (user: "fix the matter of standing idle. it still drains the energy bar"): idle never drains. Fuel is charged only
// for travel the player drives (joystick / move keys; on the jetpack also a take-off or a boost they started). A hands-off
// jetpack hover, a parked ride, standing with the ball, a bobbing deck or boat, an idle animation's drift, a knock-back or a
// ramp launch cost nothing; climbing / steering on the jetpack and real travel still drain.
{const run=(mode,steps,{airborne=false,driving=false,dx=0,tick=150}={})=>{const smp=F.createTravelSampler();let x=0,z=0,t=0,sum=0;
  smp({now:t,mode,x,z,paused:false,airborne,driving});
  for(let i=0;i<steps;i++){t+=tick;x+=typeof dx==='function'?dx(i):dx;z+=typeof dx==='function'?dx(i+7)*.5:0;
   sum+=smp({now:t,mode,x,z,paused:false,airborne,driving:typeof driving==='function'?driving(i):driving});}return sum;};
 const MIN=400;// 60 s of 150 ms HUD ticks
 const wobble=i=>Math.sin(i*1.3)*.12;// an idle animation / bobbing platform nudge (up to 0.8 m/s between two ticks)
 // Idle: every state, with and without a drifting `location`, drains nothing.
 for(const mode of ['walk','sprint','scooter','bike','moped','jetpack']){
  assert.equal(run(mode,MIN),0,`${mode}: standing idle drains 0`);
  assert.equal(run(mode,MIN,{dx:wobble}),0,`${mode}: idle drift (ball nudges, bob, idle animation) drains 0`);
  assert.equal(run(mode,MIN,{dx:.6}),0,`${mode}: carried at 4 m/s with no input (a platform, a knock-back, a ramp launch) drains 0`);}
 assert.equal(run('jetpack',MIN,{airborne:true}),0,'jetpack: a hands-off hover drains 0');
 assert.equal(run('jetpack',MIN,{airborne:true,dx:wobble}),0,'jetpack: hover bob drains 0');
 assert.equal(run('walk',MIN,{dx:wobble}),0,'on the jetty / a rooftop / the deep-sea boat: the deck bob drains 0');
 // Driving still drains, on every mode; the jetpack also when climbing in place with input.
 for(const mode of ['walk','sprint','scooter','bike','moped','jetpack'])assert(run(mode,40,{driving:true,dx:1})>5.9,`${mode}: moving with input drains`);
 assert(Math.abs(run('jetpack',40,{airborne:true,driving:true})-6)<1e-9,'jetpack: climbing / pushing with input drains even at no ground speed');
 assert.equal(run('walk',40,{driving:true,dx:.02}),0,'pressing into a wall on foot (no travel) drains 0');
 // Letting go: the momentum of the next tick still counts (DRIVE_GRACE_MS), then nothing, even while coasting.
 const coast=run('bike',40,{driving:i=>i<10,dx:1});assert(coast>=1.5&&coast<=1.5+.45,`bike: let go after 1.5 s, charged ${coast}s (grace ${F.DRIVE_GRACE_MS} ms only)`);
 assert(F.DRIVE_GRACE_MS>=150&&F.DRIVE_GRACE_MS<=600,'the grace covers one HUD tick, not a long coast');
 // Old guards still hold with input: paused, arrival, teleport, sample cap.
 {const smp=F.createTravelSampler();smp({now:0,mode:'bike',x:0,z:0,paused:false,driving:true});
  assert.equal(smp({now:150,mode:'bike',x:3,z:0,paused:true,driving:true}),0,'paused');
  assert.equal(smp({now:300,mode:'bike',x:6,z:0,paused:false,arrival:true,driving:true}),0,'arrival');
  assert.equal(smp({now:450,mode:'bike',x:600,z:0,paused:false,driving:true}),0,'teleport');
  assert.equal(smp({now:5450,mode:'bike',x:610,z:0,paused:false,driving:true}),F.MAX_SAMPLE_SECONDS,'max sample seconds');}
 // Wiring: Town passes the player's own input (joystick / move keys, take-off, a boost) as `driving`.
 const town=read('components/Town.tsx'),store=read('lib/town/fuelStore.ts');
 assert(/overLand\(flight\.height\)>\.5,!fuelArmed,Math\.hypot\(driveX,driveZ\)>\.1\|\|rideRef\.current==='jetpack'&&\(flight\.takeoffTime<1\.05\|\|jetActions\.state\.phase==='dash'\|\|jetActions\.state\.phase==='charge'\|\|jetActions\.state\.phase==='blast'\)\)/.test(town),'Town passes driving = steering, or a jetpack take-off / boost');
 assert(/arrival=false,driving=true\):boolean/.test(store)&&/sampler\(\{now,mode,x,z,paused,airborne,arrival,driving\}\)/.test(store),'fuelTravel forwards driving');
 assert(/Standing still or hovering uses none/.test(F.FUEL_COPY.cost)&&!/hover[^.]*burn/i.test(JSON.stringify(F.FUEL_COPY)),'the copy says idling and hovering are free');
 console.log('fuel: idle never drains (foot, ball, rides, jetpack hover, decks), driving still does');}
