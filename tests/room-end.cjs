#!/usr/bin/env node
// calm-start (Dec 26 2026): preparing a room no longer stops the island. lib/rooms/roomEnd.ts (a broken-off build is run to its end in turns, the next room waits for it), roomPieces.ts (every room's warm
// draw in pieces first), rooms.ts proximityPick (no room for a door the player only flies past). Fake conductor, no timers. usage: node tests/room-end.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=(f,stubs={})=>{const m={exports:{}};new Function('exports','module','require',ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,id=>{if(id in stubs)return stubs[id];return req(id);});return m.exports;};
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
let n=0;const ok=async(name,f)=>{await f();n++;console.log('ok   '+name);};const soon=()=>new Promise(r=>setImmediate(r));
/** The conductor's `turn` by hand: `give(ms)` answers the oldest ask. */
const hand=(on=true)=>{const asks=[],c={on,turn:(name,o)=>new Promise(go=>asks.push({name,o,go}))};const real=load('lib/conductor.ts',{'./lagSwitches':{lagOn:()=>true}});
 return {asks,stub:{conductor:c,inTurns:(name,steps,o)=>real.inTurns(name,steps,o,c)},give:async ms=>{const a=asks.shift();a.go(ms);await soon();await soon();return a;}};};
const build=(parts,log,bad=-1)=>{let i=0;return {next(){if(i===bad){i++;throw new Error('part');}log.push('p'+i);i++;return i>parts?{done:true,value:{dispose(){log.push('gone');}}}:{done:false,value:undefined};}};};
let ended=false;process.on('exit',code=>{if(!ended&&!code){console.error('stopped before the last line: a promise nobody settles');process.exitCode=1;}});
(async()=>{
await ok('a broken-off build: nothing in the call itself, then a piece a turn, freed once at its end; asking for the next room hurries it',async()=>{
 const h=hand(),R=load('lib/rooms/roomEnd.ts',{'../conductor':h.stub}),log=[];assert.equal(R.roomEnding(),null);R.finishRoom(build(3,log));assert.deepEqual(log,[]);
 assert.equal(h.asks.length,1);assert.equal(h.asks[0].o.rank,5);assert.equal(h.asks[0].o.now(),0,'nobody waits');await h.give(0);assert.deepEqual(log,['p0']);
 let over=false;const end=R.roomEnding();assert.ok(end);void end.then(()=>{over=true;});assert.ok(h.asks[0].o.now()>0,'the next room waits: at once');await h.give(0);await h.give(0);assert.equal(over,false);await h.give(0);assert.deepEqual(log,['p0','p1','p2','p3','gone']);await soon();assert.equal(over,true);assert.equal(R.roomEnding(),null);});
await ok('two of them: the next room waits for both; the island goes: the rest at once, freed; a build that throws lets the next one in; &lag_calm=0: in one go as before',async()=>{
 const h=hand(),R=load('lib/rooms/roomEnd.ts',{'../conductor':h.stub}),a=[],b=[];R.finishRoom(build(1,a));R.finishRoom(build(1,b));let over=false;void R.roomEnding().then(()=>{over=true;});await h.give(0);await h.give(0);await h.give(0);assert.equal(over,false);await h.give(0);await soon();assert.ok(over&&a.at(-1)==='gone'&&b.at(-1)==='gone');assert.equal(R.roomEnding(),null);
 const c=[];R.finishRoom(build(4,c));await h.give(-1);assert.equal(c.at(-1),'gone');assert.equal(c.length,6);await soon();assert.equal(R.roomEnding(),null);
 R.finishRoom(build(4,[],1));await h.give(0);await h.give(0);await soon();assert.equal(R.roomEnding(),null);
 const o=hand(false),Q=load('lib/rooms/roomEnd.ts',{'../conductor':o.stub}),d=[];Q.finishRoom(build(2,d));assert.deepEqual(d,['p0','p1','p2','gone']);assert.equal(o.asks.length,0);assert.equal(Q.roomEnding(),null);});
await ok('the room host: a new room is made only after the broken-off one is freed; let go while it waits: never made',async()=>{
 const H=load('lib/rooms/roomHost.ts',{});let free=null,end=null;const env=()=>({now:()=>0,yieldTask:async()=>{},blocked:()=>false,ending:()=>end});
 const room=log=>({key:'a',ctx:{},load:async()=>({create(){log.push('made');return {async prepare(){log.push('prepared');},enter(){},render(){},leave(){},dispose(){log.push('gone');}};}})});
 end=new Promise(r=>{free=r;});const l1=[],h=H.createRoomHost(env()),p=h.prepare(room(l1));await soon();await soon();assert.deepEqual(l1,[]);end=null;free();assert.equal(await p,true);assert.deepEqual(l1,['made','prepared']);
 end=new Promise(r=>{free=r;});const l2=[],g=H.createRoomHost(env()),q=g.prepare(room(l2));await soon();g.release('far');end=null;free();assert.equal(await q,false);assert.deepEqual(l2,[]);
 const l3=[];assert.equal(await H.createRoomHost({...env(),ending:undefined}).prepare(room(l3)),true);assert.deepEqual(l3,['made','prepared']);});
await ok('another door: the build that is let go notices at once, is run to its end in turns, freed, and only then is the next room made; a tap on that door does the rest in one go; a build that waits for the network holds nobody up',async()=>{
 const H=load('lib/rooms/roomHost.ts',{}),tick=async(k=6)=>{for(let i=0;i<k;i++)await soon();};
 const mk=()=>{const h=hand(),E=load('lib/rooms/roomEnd.ts',{'../conductor':h.stub}),log=[],env={now:()=>0,yieldTask:u=>u?new Promise(r=>setImmediate(r)):h.stub.conductor.turn('room',{rank:1}),blocked:()=>false,ending:E.roomEnding};
  const room=(key,parts,net)=>({key,ctx:{},load:async()=>{if(net)await net;return {create(){log.push(key+' made');return {async prepare(slice){const g=build(parts,{push:x=>log.push(key+' '+x)});for(;;){const r=g.next();if(r.done)return;try{await slice.step(true);}catch(e){E.finishRoom(g);throw e;}}},enter(){log.push(key+' in');},render(){},leave(){},dispose(){}};}};}});return {h,log,room,host:H.createRoomHost(env)};};
 {const {h,log,room,host}=mk();const a=host.prepare(room('a',5));await tick();await h.give(4);await tick();assert.deepEqual(log,['a made','a p0','a p1']);const b=host.prepare(room('b',1));await tick();assert.equal(await a,false);assert.ok(!log.includes('b made'),'one room at a time');
  const end=h.asks.find(x=>x.name==='room-end');assert.ok(end&&end.o.now()===12,'asked for by the next room');for(let i=0;i<30&&!log.includes('b made');i++){await h.give(0);await tick(2);}assert.equal(log[log.indexOf('b made')-1],'a gone');for(let i=0;i<9&&h.asks.length;i++){await h.give(4);await tick(2);}assert.equal(await b,true);}
 {const {h,log,room,host}=mk();void host.prepare(room('a',5));await tick();const b=host.prepare(room('b',1));await tick();const n=()=>h.asks.find(x=>x.name==='room-end').o.now();assert.equal(n(),12);const go=host.enter(room('b',1),()=>log.push('island rests'));await tick(1);assert.ok(n()>=100,'the tap');for(let i=0;i<30&&!log.includes('b in');i++){if(h.asks.length)await h.give(200);await tick(2);}assert.equal(await go,'entered');assert.equal(await b,true);assert.ok(log.indexOf('a gone')<log.indexOf('b made'));}
 {const {h,log,room,host}=mk();void host.prepare(room('a',5,new Promise(()=>{})));await tick();const b=host.prepare(room('b',1));await tick();assert.ok(log.includes('b made'),'the network of the other one is not waited for');for(let i=0;i<9&&h.asks.length;i++){await h.give(4);await tick(2);}assert.equal(await b,true);}});
await ok('a door flown past: no room begins and the one held stays; slower or on foot as always; it is still let go when far',async()=>{
 const R=load('lib/rooms/rooms.ts',{}),D={a:{x:0,front:0},b:{x:300,front:0}};
 assert.deepEqual(R.proximityPick(10,0,null,D,true),{want:null,release:false});assert.deepEqual(R.proximityPick(10,0,null,D,false),{want:'a',release:false});assert.deepEqual(R.proximityPick(10,0,null,D),{want:'a',release:false});
 assert.deepEqual(R.proximityPick(30,0,'a',D,true),{want:'a',release:false});assert.equal(R.proximityPick(295,0,'a',D,true).release,true);assert.equal(R.proximityPick(295,0,'a',D,true).want,null);assert.ok(R.ROOM_PASS_MS>=8&&R.ROOM_PASS_MS<=15,'faster than a run, slower than a cruise');
 const l=read('components/rooms/RoomLayer.tsx');assert.ok(l.includes('const passing=conductor.on&&!!air&&!!at&&'));assert.ok(l.includes('proximityPick(x,z,held,doors,passing)'));assert.ok(l.includes('ending:roomEnding'));});
await ok('every room\'s warm draw goes in pieces first, through the draw itself, and the whole draw still comes at the end; a room let go meanwhile is not drawn, its target is freed',async()=>{
 for(const [f,free] of [['lib/konbini/konbiniScene.ts','warm?.dispose();'],['lib/museum/museumScene.ts','warm?.dispose();'],['lib/shop/shopScene.ts','warm.dispose();'],['lib/rooms/stadium2/shopRoomScene.ts','warm.dispose();']])
  assert.ok(read(f).includes('try{if(pieces)await pieces(scene,renderer,()=>{if(!disposed)draw();});if(!disposed)draw();}finally{'+free+'}},'),f);
 for(const f of ['konbiniRoomModule.ts','museumRoomModule.ts','shopRoomModule.ts','stadium2/shopRoomModule.ts'])assert.match(read('lib/rooms/'+f),/prepareGpu\((\(\)=>slice\.step\(true\),)?roomPieces\(slice\)\)/,f);
 assert.ok(read('lib/rooms/arcadeRoomModule.ts').includes('longest=Math.max(longest,ms);},finishRoom);'));assert.ok(read('lib/rooms/shopRoomModule.ts').includes('t=performance.now();},()=>dead,finishRoom);'),'the shop gives its rest away too');assert.ok(read('lib/rooms/stadium2/shopRoomModule.ts').includes('finishRoom(it);throw e;}}'),'the stadium shops too');assert.ok(read('lib/rooms/arcadeRoomModule.ts').includes("prepareGpu(conductor.on||lagOn('roomslice')"));assert.ok(read('lib/arcade/arcadeRoomScene.ts').includes('const finish=()=>{if(end){end(g);return;}'));
 const calls=[],P=load('lib/rooms/roomPieces.ts',{'../conductor':{conductor:{on:true}},'../loadBeacon':{beacon:s=>calls.push(s)},'./roomSlice':{roomSliceBeacon:r=>'rs:'+r,roomSliceWorst:()=>null,roomSliceStep:(u,after,busy)=>({u,after,busy}),runRoomSlices:async(ports,step)=>{ports.draw();await step.after();calls.push('urgent '+step.u());return 'r';}},'./roomSliceBusy':{roomSliceBusy:()=>false},'./roomSlicePorts':{roomSlicePorts:(s,r,draw)=>({draw})}});
 await P.roomPieces({urgent:true,step:async force=>{calls.push('step '+force);}})({},{},()=>calls.push('drawn'));assert.deepEqual(calls,['drawn','step true','urgent true','rs:r']);
 assert.equal(load('lib/rooms/roomPieces.ts',{'../conductor':{conductor:{on:false}},'../loadBeacon':{},'./roomSlice':{},'./roomSliceBusy':{},'./roomSlicePorts':{}}).roomPieces({}),undefined);});
ended=true;console.log('room-end: '+n+' passed');
})().catch(e=>{console.error(e);process.exit(1);});
