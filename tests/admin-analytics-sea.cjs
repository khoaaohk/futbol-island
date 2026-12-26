#!/usr/bin/env node
// Admin analytics: surfing and the underwater world (Dec 26 2026). The wv: / uw: / bk: ids against the sea's own lists; a surf visit and dives driven
// through the REAL tracker (tracker.ts) and the real watchers on a fake browser, a fake ride and a fake sea: what is counted, that a thumb resting on the
// stick is somebody playing, hidden time left out, each thing once, no extra request, few bytes; the days kept on the device (a new player, coming
// back, no key with Do Not Track); the database step (old names until it is in, the file itself); the report's sums and sentences; the daily layer;
// the admin tab (data, too few, empty, before counting, waiting for the step); the hooks in the game's files, so that a merge cannot lose them silently.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');process.chdir(ROOT);
const {createLoader}=require('./summit-harness.cjs');
const read=f=>fs.readFileSync(f,'utf8');
const todo=[];const ok=(name,fn)=>todo.push([name,fn]);
const css=new Proxy({},{get:(_,k)=>typeof k==='string'?k:undefined});
const L=createLoader({'admin.module.css':css,'SandSection.module.css':css,'SeaSection.module.css':css,'IslandTravelMap.module.css':css,'regionNames.json':{default:require('../lib/analytics/regionNames.json')},'narration.json':{},'positionPlayers.json':require('../lib/town/positionPlayers.json'),'cardRoster.json':require('../lib/town/cardRoster.json')});
const K=L('lib/analytics/countIds.ts'),WV=L('lib/analytics/surfCountIds.ts'),UW=L('lib/analytics/diveCountIds.ts'),C=L('lib/analytics/core.ts'),R=L('lib/analytics/seaReport.ts');
const near=(a,b,d,m)=>assert(Math.abs(a-b)<=d,`${m}: ${a} vs ${b}`);

/** One browser tab with the real tracker, on a clock of its own. `keep` = the device's storage, `day` = its date, `dnt` = asks not to be counted. */
function rig({keep={},day='2026-12-27',dnt=false,phone=false,start=true}={}){
 const load=createLoader(),ls={},timers=new Map(),session={},sent=[];let id=0,t=1000;
 const later=(f,ms,every)=>{timers.set(++id,{f,at:t+ms,every});return id;},w={location:{hostname:'futbolisland.app',pathname:'/play',search:''},addEventListener:(k,f)=>{(ls[k]??=[]).push(f);},removeEventListener:(k,f)=>{ls[k]=(ls[k]||[]).filter(x=>x!==f);},setTimeout:(f,ms)=>later(f,ms),clearTimeout:i=>timers.delete(i)};
 const d={visibilityState:'visible',referrer:'',addEventListener:w.addEventListener,removeEventListener:w.removeEventListener};
 const storage=new Proxy(keep,{get:(o,k)=>k==='getItem'?i=>o[i]??null:k==='setItem'?(i,v)=>{o[i]=String(v);}:k==='removeItem'?i=>{delete o[i];}:o[k]});
 class Day extends Date{constructor(...a){super(...(a.length?a:[day+'T12:00:00']));}}
 const put=(k,v)=>Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
 put('localStorage',storage);put('navigator',{doNotTrack:dnt?'1':null});put('performance',{now:()=>t});put('matchMedia',()=>({matches:phone}));put('setInterval',(f,ms)=>later(f,ms,ms));put('clearInterval',i=>timers.delete(i));put('Date',Day);
 const T=load('lib/analytics/tracker.ts');let tr=null;
 if(start&&!dnt){tr=T.startTracker({window:w,document:d,navigator:{sendBeacon:(u,b)=>{sent.push(b);return true;}},storage:{getItem:k=>session[k]??null,setItem:(k,v)=>{session[k]=v;}},now:()=>t,random:k=>new Uint8Array(k).map((_,i)=>i*7)});tr?.pageview('/play');}
 T.islandFrame(80,-430,'walk',()=>'sea');
 const adv=ms=>{const end=t+ms;for(;;){const due=[...timers].filter(([,x])=>x.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;t=due[1].at;if(due[1].every)due[1].at+=due[1].every;else timers.delete(due[0]);due[1].f();}t=end;};
 const fire=k=>{for(const f of ls[k]||[])f({type:k});};
 const beats=()=>sent.map(b=>JSON.parse(b)).filter(x=>x.t==='beat');
 return{load,T,keep,sent,adv,fire,beats,ms:()=>t,touch:()=>fire('pointerdown'),show:v=>{d.visibilityState=v?'visible':'hidden';fire('visibilitychange');},close:()=>{fire('pagehide');d.visibilityState='hidden';fire('visibilitychange');},timers:()=>timers.size,
  sum(){const o={e:0,pl:{},ac:{},k:{}};for(const b of beats()){o.e+=b.e||0;for(const x of ['pl','ac','k'])for(const [i,n] of Object.entries(b[x]||{}))o[x][i]=(o[x][i]||0)+n;}return o;}};
}
const own=(k,p)=>Object.fromEntries(Object.entries(k).filter(([i])=>i.startsWith(p)).map(([i,n])=>[i.slice(p.length),n]));

/** A ride that does what it is told (what surfWatch.ts reads of lib/surf/islandRoom.ts). */
function surf(x){
 const S={phase:'sit',stands:0,missed:0,level:0,turns:0,cuts:0,slides:0,result:{no:0,points:0,cause:'',tube:0,airs:0,giant:false}},room={state:{phase:'in'},ride:{input:{hold:false,touch:false},state:S}};
 return{room,S,go(phase,s){S.phase=phase;x.adv(s*1000);},hand(v){room.ride.input.hold=v;},
  ride(s,points,{cause='',tube=0,airs=0,turns=0,cuts=0,giant=false,next=S.level}={}){S.missed=0;S.stands++;S.phase='popup';x.adv(400);S.phase='ride';S.turns+=turns;S.cuts+=cuts;x.adv(s*1000-400);S.phase=cause?'fall':'kickout';S.result={no:S.result.no+1,points,cause,tube,airs,giant};S.level=next;x.adv(2000);S.phase='sit';}};
}
/** A sea that does what it is told (what diveWatch.ts reads of lib/under/underWorld.ts), local metres. */
function sea(x){
 const W={state:{x:0,y:-1,z:0,lifting:false},travel:{now:'swim'},flow:{mode:0}},log=x.load('lib/analytics/diveWatch.ts').diveLog(()=>W);
 return{W,log,/** Go to (x, z) in `s` seconds, or stay. */to(s,p={},d=W.state.y){const S=W.state,a=S.x,b=S.z,n=Math.max(1,Math.round(s*4));S.y=d;for(let i=1;i<=n;i++){if(p.x!==undefined){S.x=a+(p.x-a)*i/n;S.z=b+(p.z-b)*i/n;}x.adv(250);log.beat();}}};
}

ok('ids: from the sea’s own lists, well-formed, few enough, refused without their list, named in the admin',()=>{
 const places=[...L('lib/under/stretch.ts').NAMES,...L('lib/under/seaFinds.ts').SEA_NAMES],nooks=L('lib/under/seaPlaces.ts').NOOKS,animals=L('lib/under/seaIds.ts').SEA_IDS;
 for(const p of places)for(const k of 'pvfgo')assert(K.isCountId(`uw:${k}_${UW.seaKey(p.id)}`),p.id);for(const n of nooks)assert(K.isCountId('uw:v_'+UW.seaKey(n.id)));for(const a of animals)assert(K.isCountId('uw:a_'+UW.seaKey(a)),a);
 const all=[...WV.SURF_COUNT_IDS,...UW.DIVE_COUNT_IDS];assert.equal(new Set(all).size,all.length,'no id twice');
 for(const i of all){assert.match(i,K.COUNT_KEY_RE);assert(K.isCountId(i),i);assert(!K.FIXED_COUNT_IDS.includes(i),i+' stays out of the first download');}
 for(const i of ['uw:c0_0','uw:c23_22','uw:c39_39'])assert(K.isCountId(i),i);for(const i of ['uw:c40_1','uw:c1_40','uw:c01_1','uw:c1','uw:c1_1_1','uw:v_atlantis','wv:name','bk:who','uw:a_mermaid'])assert(!K.isCountId(i),i);
 assert(!createLoader()('lib/analytics/countIds.ts').isCountId('uw:dive'),'a page that never loads the sea does not know its ids');
 const names=new Map(R.SEA_LABELS);assert.deepEqual(all.filter(i=>!names.get(i)),[],'every one has a name');assert.equal(names.size,all.length);
 // The whole sea, wherever a later map ends: its squares have ids, and the server takes a beat of them.
 const G=L('lib/under/seaRegions.ts'),k={};for(const [i,j] of [[G.GRID.i0,G.GRID.j0],[G.GRID.i1,G.GRID.j1],[-13,-9],[15,9]]){const q=UW.squareOf(G.PIECE_X0+i*G.PIECE+1,G.PIECE_Z0+j*G.PIECE+1);assert(q&&K.isCountId('uw:'+q),i+' '+j);assert.deepEqual({...UW.squareAt('uw:'+q)},{c:i+20,r:j+20});k['uw:'+q]=3;}
 assert.equal(UW.squareOf(1e5,0),null);assert.deepEqual({...C.clampCounts({...k,'uw:c99_1':2,'wv:open':1,'uw:v_atlantis':1})},{...k,'wv:open':1});
});

ok('a surf visit: the way to a second ride, what each ride was, seconds, one length; Done ends it',()=>{
 const x=rig({phone:true}),W=x.load('lib/analytics/surfWatch.ts'),log=W.surfLog(),s=surf(x);x.touch();
 log.start(s.room);s.go('paddle',3);s.room.state.phase='play';s.go('sit',10);s.hand(true);s.go('paddle',4);s.S.missed=1;s.go('sit',6);s.go('lift',3);
 s.ride(8,40,{cause:'lip',turns:1});s.go('sit',5);s.go('paddle',4);s.ride(20,400,{tube:1.2,airs:1,turns:2,cuts:1,next:2});s.go('sit',4);s.go('paddle',3);s.ride(15,900,{giant:true});s.hand(false);
 log.stop();const before=x.timers();x.adv(30_000);log.stop();x.close();
 const k=own(x.sum().k,'wv:');near(k.t*5,91,6,'seconds');near(k.r*5,43,8,'seconds standing');delete k.t;delete k.r;
 assert.deepEqual(k,{deck:1,open:1,phone:1,d1:1,play:1,try:1,miss:1,up:3,phone_up:3,up1:1,up2:1,ride:3,fall1:1,fall1_up:1,end_lip:1,end_ok:2,p_0:1,p_3:1,p_4:1,w_0:2,w_2:1,m_turn:2,m_cut:1,m_tunnel:1,m_air:1,m_giant:1,left:1,l_3m:1});
 assert(before<=2,'no clock of its own runs on after Done');
});
ok('stopped before the first wave, and a tab closed in the middle',()=>{
 let x=rig(),W=x.load('lib/analytics/surfWatch.ts'),log=W.surfLog(),s=surf(x);x.touch();log.start(s.room);s.go('paddle',3);s.room.state.phase='play';s.S.phase='sit';x.adv(20_000);s.S.missed=1;x.adv(3000);log.stop();x.close();
 let k=own(x.sum().k,'wv:');assert(k.play&&!k.try&&!k.miss&&!k.up1&&k.left,'a wave that went by untouched is not a try: '+JSON.stringify(k));
 x=rig();W=x.load('lib/analytics/surfWatch.ts');log=W.surfLog();s=surf(x);x.touch();log.start(s.room);s.room.state.phase='play';s.go('sit',4);s.go('paddle',4);x.close();log.stop(false);k=own(x.sum().k,'wv:');
 assert.equal(k.open,1);assert.equal(k.try,1);assert(!k.left,'closed, not Done');assert.equal(k.l_1m,1,'its length still goes out');near(k.t*5,8,3,'and its seconds');
});
ok('the teachers and the balance drill: one call each',()=>{
 const x=rig(),W=x.load('lib/analytics/surfWatch.ts');W.surfTalk('surf-umi');W.surfTalk('surf-umi',true);W.surfTalk('surf-nobody');W.surfDrill();W.surfDrill(true);x.touch();x.adv(2000);x.close();
 assert.deepEqual(own(x.sum().k,'wv:'),{talk:2,talk_umi:1,talk_end:1,drill:1,drill_ok:1});
 if(fs.existsSync('lib/surf/deckTalk.ts'))assert.deepEqual([...L('lib/surf/deckTalk.ts').DECK_CAST].map(c=>c.id),[...WV.SURF_TEACHERS].map(t=>'surf-'+t),'the teachers of the deck and their ids');
});

ok('a dive: places, depth, ways, squares, what was done; came up',()=>{
 const x=rig(),s=sea(x),P=Object.fromEntries([...L('lib/under/stretch.ts').NAMES,...L('lib/under/seaFinds.ts').SEA_NAMES].map(p=>[p.id,p])),O=L('lib/under/stretch.ts').ORIGIN,off=n=>{/* a hidden place whose way from the Moon Arch does not lead through the canyon */const a=P['moon-arch'],q=P['quiet-canyon'],vx=n.x-O.x-a.x,vz=n.z-O.z-a.z,t=Math.max(0,Math.min(1,((q.x-a.x)*vx+(q.z-a.z)*vz)/(vx*vx+vz*vz)));return Math.hypot(a.x+vx*t-q.x,a.z+vz*t-q.z)>q.r+20;},N=L('lib/under/seaPlaces.ts').NOOKS.find(off);x.touch();
 s.W.state.x=P.reef.x;s.W.state.z=P.reef.z;s.log.start();s.to(20,{},-3);s.log.heard({did:'kick',power:1});s.log.heard({did:'kick',power:1});s.log.heard({did:'ping'});s.log.heard({bump:'turtle',power:.5});s.log.heard('leap');s.log.heard({find:'hidden-ball',title:'',line:'',ball:true});s.log.heard({find:'hidden-ball',title:'',line:''});
 s.log.map();s.log.pick('trench');s.W.travel.now='manta';s.log.heard({did:'boost'});s.to(15,P['captains-cup'],-12);s.log.heard('leap');s.W.travel.now=null;s.to(1,{},-12);s.W.travel.now='sailfish';s.to(14,{},-12);s.log.heard({did:'boost'});s.log.heard({did:'boost'});s.log.heard('leap');s.W.travel.now='manta';s.to(2,{},-14);s.W.travel.now='sailfish';s.to(8,{},-15);s.log.heard({find:'captains-cup:ball',title:'',line:'',ball:true});
 s.W.travel.now='sub';s.to(40,P.trench,-30);s.to(10,{},-45);s.log.heard({deep:2});s.log.heard({did:'fire'});s.log.heard({place:'Trench',line:''});s.log.book();s.log.heard('goal-ball');
 s.W.flow.mode=1;s.log.heard({did:'boost'});s.to(10,P['quiet-canyon'],-20);s.to(10,P['moon-arch'],-20);s.W.flow.mode=0;s.W.travel.now='swim';s.to(8,{},-20);s.to(6,{x:N.x-O.x,z:N.z-O.z},-6);s.log.pick(null);s.log.stop();s.log.stop();s.log.beat();x.adv(20_000);x.close();
 const o=x.sum(),k=own(o.k,'uw:'),cells=Object.entries(k).filter(([i])=>/^c\d/.test(i)).reduce((n,[,v])=>n+v,0);near(k.t*5,144,4,'seconds of the dive');
 for(const [name,re] of [['by travel',/^w_/],['by depth',/^z_/],['by place',/^p_/]])near(Object.entries(k).filter(([i])=>re.test(i)).reduce((n,[,v])=>n+v,0)*5,144,14,'seconds '+name);near(cells*5,144,30,'seconds by square');
 near(k.p_reef*5,20,8,'at the reef');near(k.w_stream*5,20,6,'in the Current');near(k.z_deep*5,10,9,'below 40 m');near(k.first_t*5,144,4,'all of it on a first dive');
 const want={dive:1,d1:1,first:1,v_reef:1,v_captains_cup:1,v_trench:1,v_moon_arch:1,['v_'+UW.seaKey(N.id)]:1,kick:2,ping:1,bump:1,leap:3,boost:4,r_manta:1,r_sailfish:1,r_sub:1,rb_manta:1,rb_sailfish:2,rl_manta:1,rl_sailfish:1,find:2,ball:2,f_reef:1,f_captains_cup:1,map:1,pick:1,g_trench:1,there:1,grab:1,fire:1,goal:1,book:1,s_in:1,o_moon_arch:1,m_deep:1,end_up:1,first_up:1,l_3m:1};
 for(const [i,n] of Object.entries(want))assert.equal(k[i],n,i+' '+k[i]);const leg=(a,b)=>Math.hypot(P[a].x-P[b].x,P[a].z-P[b].z);near(k.s_m,Math.round((leg('trench','quiet-canyon')+leg('quiet-canyon','moon-arch'))/100),1,'hundreds of metres in the Current');
 for(const i of ['end_air','phone','phone_t','d2','w_jet','rb_sub','rb_swim','r_swim'])assert(!k[i],i);assert(k.w_sailfish>2&&k.w_manta>1&&k.w_sub>4,'each ride its own seconds');assert(k.p_moon_arch>0);assert(!k.v_quiet_canyon&&!k.p_quiet_canyon,'carried past is no visit');
});
ok('out of air; closed while below; the second dive of the day is no first one; animals once',()=>{
 let x=rig({phone:true}),s=sea(x);x.touch();s.log.start();s.to(60,{x:40,z:10},-8);x.touch();s.log.heard('empty');s.W.state.lifting=true;s.to(4,{},-2);s.W.state.lifting=false;s.to(2,{},-1);
 s.log.stop();let k=own(x.sum().k,'uw:');x.touch();s.log.start();s.to(12,{},-3);x.close();s.log.stop(false);k=own(x.sum().k,'uw:');
 assert.deepEqual([k.dive,k.d1,k.first,k.phone,k.end_air,k.first_air,k.end_up,k.l_3m,k.l_1m],[2,1,1,2,1,1,undefined,1,1],JSON.stringify(k));near(k.phone_t*5,78,5,'both on a phone');near(k.first_t*5,66,5,'the first one only');
 const ids=L('lib/under/seaIds.ts').SEA_IDS;x=rig();s=sea(x);x.load('lib/under/saves.ts').keepBook([ids[4]],[]);x.touch();s.log.start();s.to(6,{},-3);x.load('lib/under/saves.ts').keepBook([ids[0],ids[1]],[]);s.to(6,{},-3);s.log.stop();s.log.start();s.to(4,{},-3);s.log.stop();x.close();k=own(x.sum().k,'uw:');
 assert.deepEqual([k['a_'+UW.seaKey(ids[0])],k['a_'+UW.seaKey(ids[1])]],[1,1],'met once, though there were two dives');assert.equal(Object.keys(k).filter(i=>i.startsWith('a_')).length,2,'not the one it had met before');assert(!k.first,'a Sea Book with an animal in it: no first dive');
});

ok('a thumb that rests on the stick for minutes is somebody playing; nobody there is not; hidden time is left out',()=>{
 let x=rig(),s=sea(x);x.touch();s.log.start();s.to(240,{x:400,z:60},-8);s.log.stop();x.close();let o=x.sum();near(o.ac.dive/1000,240,8,'diving, not idle');assert(!(o.ac.idle>6000),'idle '+o.ac.idle);near(o.k['uw:t']*5,240,8,'seconds under water');
 x=rig();let log=x.load('lib/analytics/surfWatch.ts').surfLog(),r=surf(x);x.touch();log.start(r.room);r.room.state.phase='play';r.hand(true);r.go('ride',240);log.stop();x.close();o=x.sum();near(o.ac.surf/1000,240,8,'surfing, not idle');near(o.pl.surf_sea/1000,240,8,'at the surf');near(o.k['wv:r']*5,240,8,'seconds standing');
 x=rig();log=x.load('lib/analytics/surfWatch.ts').surfLog();r=surf(x);x.touch();log.start(r.room);r.room.state.phase='play';r.go('sit',240);log.stop();x.close();o=x.sum();near(o.k['wv:t']*5,60,6,'nobody at the glass: one minute, then no more');
 x=rig();s=sea(x);x.touch();s.log.start();s.to(30,{x:40,z:0},-8);x.show(false);s.to(120,{x:60,z:0},-8);x.adv(480_000);x.show(true);x.touch();s.to(30,{x:80,z:0},-8);s.log.stop();x.close();near(x.sum().k['uw:t']*5,60,6,'ten hidden minutes are no dive');
});
ok('nothing is sent for it: the same requests with and without, few bytes, no timer under water, no storage but the day key',()=>{
 const run=(busy,rush=false)=>{const x=rig();const s=busy?sea(x):null,r=()=>Math.sin(x.ms()*.00037)*600;x.touch();s?.log.start();for(let m=0;m<10;m++){x.touch();for(let q=0;q<4;q++)if(s){s.W.travel.now=['swim','manta','sub','sailfish'][(m+q)%4];if(rush)s.log.heard({did:'boost'});s.to(15,{x:r(),z:r()*.6},-4-5*q);s.log.heard({did:'ping'});}else{for(let i=0;i<3;i++){x.adv(5000);x.T.islandFrame(100+i*3,40,'walk',()=>'sea');}}}s?.log.stop();x.close();return x;};
 const a=run(false),b=run(true),bytes=x=>x.sent.reduce((n,s)=>n+s.length,0);assert(b.sent.length-a.sent.length<=1,`requests in ten minutes: ${b.sent.length} with, ${a.sent.length} without`);
 const most=Math.max(...b.sent.map(s=>s.length)),ids=Math.max(...b.beats().map(q=>Object.keys(q.k||{}).length));assert(most<=4000&&ids<=64,most+' B, '+ids+' ids');assert(bytes(b)-bytes(a)<3500,'bytes in ten minutes of diving everywhere: '+(bytes(b)-bytes(a)));
 {const c=run(true,true);assert(c.sent.length===b.sent.length&&bytes(c)-bytes(b)<400,'a boost every fifteen seconds, each ride on its own: '+(bytes(c)-bytes(b))+' B more');}
 console.log(`  ten minutes under water: ${b.sent.length} requests (${a.sent.length} without), ${bytes(b)} bytes (${bytes(a)} without), largest ${most}, at most ${ids} ids a beat`);
 for(const f of ['diveWatch','seaTime','diveCountIds','surfCountIds']){const src=read(`lib/analytics/${f}.ts`).replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');assert(!/fetch\(|sendBeacon|localStorage|sessionStorage|setTimeout|setInterval|requestAnimationFrame|three/.test(src),f);}
 const w=read('lib/analytics/surfWatch.ts');assert(!/fetch\(|sendBeacon|localStorage|requestAnimationFrame|three/.test(w));assert(/setInterval\(look,1000\)/.test(w)&&/clearInterval\(timer\)/.test(w),'one look a second while you surf');
 const c=read('lib/analytics/countIds.ts');assert(!/surfCountIds'|diveCountIds'|lib\/under|\.\.\/under/.test(c.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'')),'the first download does not load the sea’s lists');assert(!/islandLabels/.test(read('lib/analytics/tracker.ts')+read('lib/analytics/islandIds.ts').replace(/\/\*[\s\S]*?\*\//g,'')),'nor the admin’s names');
});
ok('what goes wrong in counting never reaches the game',()=>{
 const x=rig(),s=sea(x);x.touch();s.log.start();s.W.travel=null;s.to(2);s.log.heard({did:'kick'});s.log.stop();x.load('lib/analytics/surfWatch.ts').surfLog().start(null);x.close();
});

ok('days on the device: a new player, the sea on day one, back within a week once; nobody else; no key with Do Not Track',()=>{
 const day=(keep,d,what,o={})=>{const x=rig({keep,day:d,...o}),D=x.load('lib/analytics/seaDays.ts');D.islandDay();D.islandDay();for(const w of what)D.seaDay(w);x.touch();x.adv(2000);x.close();return own(x.sum().k,'bk:');};
 let a={};assert.deepEqual(day(a,'2026-12-27',['dive','dive']),{i:1,n:1,n_sea:1,n_dive:1});assert.deepEqual(day(a,'2026-12-27',['surf']),{i:1,n_surf:1});assert.deepEqual(day(a,'2026-12-30',[]),{i:1,b:1,b_sea:1,b_dive:1,b_surf:1});assert.deepEqual(day(a,'2026-12-31',['dive']),{i:1},'once');
 a={};day(a,'2026-12-27',[]);assert.deepEqual(day(a,'2026-12-28',['dive']),{i:1,b:1},'the sea on a later day: with the others');
 a={};day(a,'2026-12-27',['surf']);assert.deepEqual(day(a,'2027-01-04',[]),{i:1},'after a week it is no return');assert.deepEqual(day(a,'2027-01-05',[]),{i:1});
 a={'fi2-last-visit-day-v1':'2026-11-02'};assert.deepEqual(day(a,'2026-12-27',['dive']),{i:1},'played here before this was counted');
 a={};const quiet=rig({keep:a,dnt:true}).load('lib/analytics/seaDays.ts');quiet.islandDay();assert.equal(quiet.seaDay('dive'),0);assert.deepEqual(a,{},'nothing is kept');
 a={};for(const [d,n] of [['2026-12-27',1],['2026-12-27',0],['2026-12-29',2],['2027-02-01',3],['2027-02-02',3]])assert.equal(rig({keep:a,day:d}).load('lib/analytics/seaDays.ts').seaDay('surf'),n,d);
 const key=L('lib/analytics/seaDays.ts').SEA_DAYS_KEY;assert.deepEqual(Object.keys(a),[key]);assert(JSON.stringify(a).length<120,'small');
});

ok('the database step: old names until it is in; asked only when needed, yes for good, no for ten minutes',async()=>{
 const S=L('lib/analytics/seaStep.ts'),ST=L('lib/analytics/store.ts'),e={type:'beat',placeMs:{surf_sea:4000,surf_platform:1000,sea:500},activityMs:{dive:3000,surf:2000,swim:500}};
 assert(S.needsSeaStep(e)&&!S.needsSeaStep({placeMs:{sea:1},activityMs:{swim:1}}));const f=S.beforeSeaStep(e);assert.deepEqual({...f.placeMs},{sea:5500});assert.deepEqual({...f.activityMs},{swim:5500});assert.equal(f.type,'beat');
 const asked=[],answer={v:404};const store=ST.createSupabaseStore('https://example.invalid','test-key',async u=>{asked.push(u);return answer.v===404?{ok:false,status:404,text:async()=>''}:{ok:true,status:200,text:async()=>String(answer.v)};});
 {const now=Date.now;let t=now();Date.now=()=>t;try{assert.equal(await store.seaStep(),false);answer.v=1;assert.equal(await store.seaStep(),false,'a no holds for ten minutes');assert.equal(asked.length,1);t+=11*60_000;assert.equal(await store.seaStep(),true);answer.v=404;t+=11*60_000;assert.equal(await store.seaStep(),true,'a yes holds');assert.equal(asked.length,2);assert(asked.every(u=>u.endsWith('/rpc/analytics_sea_version')));}finally{Date.now=now;}}
 const src=read('lib/analytics/ingest.ts');assert(src.includes('needsSeaStep(clean)&&!await store.seaStep()?beforeSeaStep(clean):clean'),'the ingest asks');
});
ok('the database file: the earlier function plus four names, safe twice, for the server only, five plain lines',()=>{
 const F=L('lib/analytics/seaStep.ts').SEA_STEP_FILE,sql=read(F),old=read('supabase/migrations/20261216_analytics_popup.sql'),body=s=>s.slice(s.indexOf('create or replace function public.analytics_ingest'),s.indexOf('revoke all on function public.analytics_ingest'));
 assert.equal(body(sql).replace(",'surf_platform','surf_sea'",'').replace(",'surf','dive'",''),body(old),'nothing else is changed');assert(body(sql).includes(",'surf_platform','surf_sea')")&&body(sql).includes(",'surf','dive')"));
 assert(!/\b(drop|truncate|delete from|alter table|create table)\b/i.test(sql.replace(/--.*$/gm,'')));for(const f of ['analytics_ingest(jsonb)','analytics_sea_version()']){assert(sql.includes(`revoke all on function public.${f} from public, anon, authenticated;`));assert(sql.includes(`grant execute on function public.${f} to service_role;`));}
 for(let i=1;i<=5;i++)assert(new RegExp(`^-- ${i}\\. `,'m').test(sql),'line '+i);assert(/NOT APPLIED/.test(sql));assert(sql.includes(L('lib/analytics/seaStep.ts').SEA_STEP_OK));
});

// ---- the report, on invented numbers
const counts={'bk:i':900,'bk:n':200,'bk:b':50,'bk:n_sea':60,'bk:b_sea':24,'bk:n_dive':50,'bk:b_dive':21,'bk:n_surf':20,'bk:b_surf':7,'wv:deck':150,'wv:open':100,'wv:play':90,'wv:try':80,'wv:up1':60,'wv:up2':40,'wv:up':240,'wv:ride':230,'wv:t':3600,'wv:r':600,'wv:phone':70,'wv:phone_up':140,'wv:left':85,'wv:fall1':30,'wv:fall1_up':18,
 'wv:end_ok':100,'wv:end_lip':90,'wv:end_foam':30,'wv:end_air':10,'wv:p_0':100,'wv:p_1':60,'wv:p_2':40,'wv:p_3':20,'wv:p_4':10,'wv:m_turn':80,'wv:m_tunnel':25,'wv:w_0':150,'wv:w_1':50,'wv:w_2':20,'wv:w_3':10,'wv:l_1m':30,'wv:l_3m':40,'wv:l_5m':20,'wv:l_10m':10,'wv:d1':50,'wv:d2':12,'wv:talk':44,'wv:talk_umi':30,'wv:talk_keola':14,'wv:talk_end':20,'wv:drill':9,'wv:drill_ok':4,
 'uw:dive':400,'uw:t':9600,'uw:first':100,'uw:first_t':1200,'uw:first_air':40,'uw:first_up':50,'uw:first_place':150,'uw:phone':300,'uw:phone_t':6000,'uw:end_up':280,'uw:end_air':90,'uw:w_swim':5200,'uw:w_manta':300,'uw:w_sub':2000,'uw:w_sailfish':500,'uw:w_jet':600,'uw:w_stream':1000,'uw:r_manta':60,'uw:r_sub':90,'uw:r_sailfish':80,'uw:rb_manta':40,'uw:rb_sub':120,'uw:rb_sailfish':300,'uw:rl_manta':12,'uw:rl_sailfish':25,'uw:z_5':4800,'uw:z_10':2400,'uw:z_20':1200,'uw:z_40':900,'uw:z_deep':300,'uw:m_5':200,'uw:m_10':100,'uw:m_20':60,'uw:m_40':30,'uw:m_deep':10,
 'uw:p_reef':3000,'uw:p_open':4800,'uw:p_trench':240,'uw:v_reef':390,'uw:v_trench':12,'uw:v_captains_cup':60,'uw:f_reef':20,'uw:g_trench':8,'uw:v_nook4':3,'uw:c23_22':4000,'uw:c23_23':2000,'uw:c29_24':1000,'uw:s_in':50,'uw:s_m':600,'uw:s_1000':30,'uw:s_far':20,'uw:o_trench':9,'uw:o_reef':20,'uw:a_turtle':40,'uw:kick':900,'uw:ping':200,'uw:map':50,'uw:pick':20,'uw:there':8,'uw:book':25,'uw:l_1m':100,'uw:l_3m':250,'uw:l_5m':50,'uw:d1':150,'uw:d2':30};
const sessions={'bk:i':900,'wa:swim_start':600,'wv:deck':150,'wv:open':80,'wv:play':75,'wv:try':70,'wv:up1':55,'wv:up2':36,'wv:talk':33,'uw:dive':210,'uw:w_swim':210,'uw:w_manta':25,'uw:w_sub':70,'uw:w_sailfish':44,'uw:w_jet':31,'uw:w_stream':40,'uw:v_reef':205,'uw:v_trench':10,'uw:v_captains_cup':50,'uw:v_nook4':3,'uw:s_in':40,'uw:kick':120,'uw:ping':90,'uw:map':45,'uw:book':22};
const range={from:'2026-12-20',to:'2026-12-29'},build=(c=counts,s=sessions,r=range,days=[],step=true)=>R.buildSea({counts:c,countSessions:s},r,days,step);
ok('report: the sums, each with its base; what nobody finds; the sentences; too few, none, before counting',()=>{
 const r=build();assert.equal(r.status,'ok');assert(r.partial);assert.equal(r.step,'in');assert.equal(build(counts,sessions,range,[],false).step,'waiting');
 const f=r.surf;assert.deepEqual(f.found.steps.map(x=>x.value),[900,150,80,75,70,55,36]);assert.deepEqual(f.stops.rows.map(x=>x.value),[10,10,20,20,40]);assert.equal(f.stops.rows.reduce((n,x)=>n+x.value,0),100,'every visit stops somewhere');
 assert.equal(f.time.avgSec,180);assert.equal(f.time.medianSec,120);assert.equal(f.time.rideSec,12.5);assert.equal(f.time.perPlayer,3);assert.deepEqual(f.device.rows.map(x=>[x.visits,x.rides]),[[70,140],[30,100]]);assert.equal(f.teachers.rows[0].id,'umi');
 assert(f.ends.say.includes('130 of 230 rides ended in a fall')&&f.ends.say.includes('18 of 30 got up'),f.ends.say);assert(f.points.say.includes('119 or fewer points')&&f.points.say.includes('30 of 230 reached 350'),f.points.say);assert(f.found.say.includes('150 of 900')&&f.found.say.includes('80 of these 150 went surfing'),f.found.say);
 const d=r.dive;assert.equal(d.who.avgSec,120);assert(d.who.say.startsWith('210 of 600 players who swam also dived (35%)'),d.who.say);assert.deepEqual(d.leave.rows.map(x=>x.value),[280,90,30]);{const W=Object.fromEntries(d.ways.rows.map(w=>[w.id,w])),v=w=>[w.value,w.divers,w.dives,w.boosts,w.leaps];assert.deepEqual(d.ways.rows.map(w=>w.id),['swim','manta','sub','sailfish','stream','jet'],'in the order of the button, what is gone last');assert.deepEqual(v(W.sailfish),[2500,44,80,300,25]);assert.deepEqual(v(W.sub),[10000,70,90,120,null],'the submarine cannot leap');assert.deepEqual(v(W.swim),[26000,210,null,null,null]);assert.deepEqual(v(W.jet).slice(0,2),[3000,31],'the old jetpack is still read');assert(/no longer/.test(W.jet.label));const {'uw:w_jet':_a,...now}=counts,{'uw:w_jet':_b,...nowS}=sessions;assert(!build(now,nowS).dive.ways.rows.some(w=>w.id==='jet'),'and gone where there is nothing of it');}assert(d.ways.say.includes('submarine (70 of 210 divers)'),d.ways.say);
 assert.equal(d.places.rows[0].id,'reef');assert.equal(d.places.never.length,d.places.rows.length-3);assert(!d.places.never.includes('Trench'));assert.equal(d.hidden.rows.filter(h=>h.divers).length,1);assert(d.squares.say.includes('Half of the time under water is spent in 1 square of'),d.squares.say);assert(d.squares.say.includes('50% of all the time'));
 assert.deepEqual([...d.squares.cells[0]],[69+3*80,22+2*80,20000]);assert.equal(d.stream.avgM,1200);assert(d.stream.say.includes('1,200 metres')&&d.stream.say.includes('near '+d.stream.out[0].label),d.stream.say);assert.equal(d.animals.never.length,d.animals.all-1);
 assert.deepEqual(d.first.rows.map(x=>[x.dives,x.avgSec,x.air.n,x.air.of]),[[100,60,40,100],[300,140,50,300]]);assert.equal(d.first.rows[0].places,1.5);assert.deepEqual(r.back.rows.map(g=>[g.share.n,g.share.of]),[[24,60],[26,140],[21,50],[7,20]]);assert(r.back.say.includes('40% came back within a week')&&r.back.say.includes('19%'),r.back.say);
 // Who swam before the sea was there is not in the base.
 const days=[{day:'2026-12-20',countSessions:{'wa:swim_start':400}},{day:'2026-12-27',countSessions:{'wa:swim_start':250,'bk:i':900}}];assert.equal(build(counts,sessions,range,days).dive.who.swimmers,250);
 const few=build({'uw:dive':3,'uw:t':60,'uw:end_up':3,'uw:w_swim':60},{'uw:dive':2,'uw:w_swim':2});assert(few.dive.leave.say.startsWith('Too few to judge (3 dives).')&&few.dive.leave.few);assert.equal(few.surf.ends.n,0);assert.equal(few.surf.ends.say,'Nothing to tell yet: no rides in this range.');
 for(const v of [...Object.values(few.surf),...Object.values(few.dive),few.back,...Object.values(r.surf),...Object.values(r.dive),r.back])assert(!/NaN|undefined|Infinity|null/.test(v.say),v.say);
 assert.equal(build({},{},{from:'2026-12-01',to:'2026-12-07'}).status,'not_yet');assert.equal(build({},{},{from:'2026-12-27',to:'2026-12-28'}).status,'empty');
});
ok('daily layer: the same totals, not tracked before the first day; the dashboard keeps them, the export has every counter with data',()=>{
 const D=L('lib/analytics/daily.ts'),DB=L('lib/analytics/dashboard.ts'),A=L('lib/analytics/dashboardAdmin.ts');
 const roll=(day,c,s)=>({day,visitors:9,sessions:9,pageviews:9,bounces:0,engagedMs:9e6,hist:[],dims:{},areaMs:{},placeMs:{},placeSessions:{},activityMs:{},cells:{},counts:c,countSessions:s,flags:{}});
 const layer=D.buildDailyLayer({rollups:[roll('2026-12-25',{},{'wa:swim_start':50}),roll('2026-12-26',{},{}),roll('2026-12-27',counts,sessions)],from:'2026-12-25',to:'2026-12-27',today:'2026-12-28'}),T=k=>D.totalOf(D.seriesByKey(layer,k)).value;
 assert.equal(T('surf.people.all'),80);assert.equal(T('surf.rides.all'),240);assert.equal(T('surf.minutes.all'),300);assert.equal(T('surf.on_deck.all'),150);assert.equal(T('dive.people.all'),210);assert.equal(T('dive.visits.all'),400);assert.equal(T('dive.minutes.all'),800);assert.equal(T('dive.avg_seconds.all'),120);near(T('dive.share_of_swimmers.all'),.35,1e-9,'share of swimmers');near(T('dive.place_minutes.reef'),250,1e-9,'the reef');
 assert.equal(D.seriesByKey(layer,'dive.people.all').points[0].value,null,'not tracked, not 0');for(const k of ['surfPeople','surfRides','surfMinutes','surfDeck','divePeople','diveVisits','diveMinutes','diveAvg'])assert(DB.DASH_KEYS.includes(DB.K[k]),k);
 const keys=new Set(layer.series.map(s=>s.key));for(const i of Object.keys(counts))assert(keys.has(`counters.${i}.total`),i);assert(!keys.has('counters.uw:v_dunes.total'),'no rows without data');assert.equal(D.counterLabel('uw:c23_22'),'Diving: square x 309, z 182');assert.equal(D.introducedOn('uw:dive'),WV.SEA_SINCE);
 assert(A.releasesFrom({'2026-10-08':['en:x']},'2026-12-01','2026-12-31').some(r=>r.label==='Surfing and diving'));assert(layer.series.filter(s=>s.section==='counters'&&/^(wv|uw|bk):/.test(s.metric)).every(s=>s.label!==`${s.metric} (total)`),'every one has a name');
});
ok('the admin tab: data, few, empty, before counting, waiting for the step; every view a sentence and a table; wired',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),S=L('app/admin/SeaSection.tsx'),html=r=>renderToStaticMarkup(React.createElement(S.default,{report:{sea:r}})),h=html(build());
 const esc=s=>s.replace(/&/g,'&amp;').replace(/'/g,'&#x27;');for(const v of [...Object.entries(build().surf),...Object.entries(build().dive),['back',build().back]]){if(v[0]==='hidden')continue;assert(h.includes(esc(v[1].say)),v[0]+': '+v[1].say);}
 for(const want of ['Counted since Dec 26, 2026','No visitor in this range:','Hidden places not found:','This shows a link, not a cause','<b>250</b> min','data-sea-place="reef"'])assert(h.includes(want),want);assert.equal((h.match(/<circle /g)||[]).length,build().dive.places.rows.length,'every place on the map');assert.equal((h.match(/data-none=""\/?>/g)||[]).length>=build().dive.places.never.length,true);
 assert(!h.includes('Waiting for the database step'));const w=html(build(counts,sessions,range,[],false));assert(w.includes('Waiting for the database step')&&w.includes('20261226_analytics_sea.sql')&&w.includes('OK, surf and sea analytics installed'));
 const e=html(build({},{},{from:'2026-12-27',to:'2026-12-28'}));assert(e.includes('Nobody has been on the surf deck'));assert(html(build({},{},{from:'2026-12-01',to:'2026-12-02'})).includes('before counting began'));assert(html(undefined).includes('did not load'));
 for(const f of ['app/admin/SeaSection.tsx','app/admin/SeaHeatmap.tsx'])assert(!/^import(?! type)[^\n]*(seaReport|analytics\/report|analytics\/store|countIds)'/m.test(read(f)),f+': the server’s part stays there');
 const dash=read('app/admin/AnalyticsDashboard.tsx');assert(dash.includes("{tab==='sea'&&<SeaSection report={report}"));assert(read('lib/analytics/report.ts').includes('report.sea=buildSea(merged,range,rollups,'));
});
ok('the hooks lie where they belong (a merge that loses one is seen here)',()=>{
 const page=read('lib/under/page.ts'),isle=read('lib/under/isle.ts'),deck=read('lib/surf/islandPlace.ts');
 for(const want of ["import {diveLog} from '../analytics/diveWatch';",'const log=o.isle?diveLog(()=>w):null;','const heard=(e:UnderEvent)=>{log?.heard(e);','log?.pick(id);','if(on)log?.map();','rest(on){if(on)log?.book();','const beat=()=>{log?.beat();',"root.setAttribute('data-dive','');log?.start();","root.removeAttribute('data-dive');log?.stop();",'dispose(){log?.stop(false);'])assert(page.includes(want),'page.ts: '+want);
 assert(isle.includes('islandDay();'));for(const want of ["void import('../analytics/surfWatch')",'log?.start(room);','onClosed:best=>{log?.stop();','gone=true;log?.stop(false);','if(standing&&!asked)listen();','islandDay();'])assert(deck.includes(want),'islandPlace.ts: '+want);
 const talk=read('components/NpcConversation.tsx');for(const want of ["startsWith('surf-')","import('@/lib/analytics/surfWatch')",'surfTalk(id)','surfTalk(id,true)'])assert(talk.includes(want),'NpcConversation.tsx: '+want);
 /* the balance board comes with the branch surf-npcs: two calls there, _recovery-nov20/ANALYTICS-HANDOFF.md */if(fs.existsSync('lib/surf/deckPeople.ts')){const d=read('lib/surf/deckPeople.ts');assert(d.includes('surfDrill();')&&d.includes('surfDrill(true);'),'lib/surf/deckPeople.ts: surfDrill() when the balance board starts, surfDrill(true) when ten seconds are held (lib/analytics/surfWatch.ts)');}
 const P=L('lib/analytics/islandPlaces.ts'),A=read('lib/surf/islandArea.tsx');const m=/POINT\s*=\s*\{x:(-?[\d.]+),z:(-?[\d.]+),w:([\d.]+),d:([\d.]+)/.exec(A);assert(m,'where the deck is');assert.equal(P.placeAt(+m[1],+m[2]),'surf_platform');assert.equal(P.placeAt(+m[1]+ +m[3]/2+6,+m[2]),'surf_sea');
});

(async()=>{let n=0,bad=0;const RealDate=Date,only=process.argv[2];for(const [name,fn] of todo){if(only&&!name.includes(only))continue;try{await fn();n++;}catch(e){bad++;console.error('FAIL',name,'\n ',String(e&&e.stack||e).split('\n').slice(0,6).join('\n  '));}finally{Object.defineProperty(globalThis,'Date',{configurable:true,writable:true,value:RealDate});}}
 console.log(`admin-analytics-sea: ${n} groups passed${bad?', '+bad+' FAILED':''}`);process.exit(bad?1:0);})();
