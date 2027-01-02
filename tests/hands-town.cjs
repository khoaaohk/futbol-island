#!/usr/bin/env node
// The rod in the hand, played through (?hands=1): lib/town/fishing/handsTown.ts with the real fishing world, session and visuals, on a platform beside the south
// bridge (4.7 m over the sea) and on a beach: what the button is told, Cast, a whole catch wound up to the hands, putting the rod away, and nothing left behind.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),cache=new Map(),ctx2d=new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:10}):/Gradient/.test(String(k))?()=>({addColorStop(){}}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):()=>{},set:()=>true});
const document={createElement:()=>({width:0,height:0,getContext:()=>ctx2d,style:{}}),querySelector:()=>null,dispatchEvent(){},addEventListener(){}};
const context=vm.createContext({console,Set,Map,WeakMap,Math,Date,JSON,Promise,Object,Array,Number,String,Error,URL,URLSearchParams,structuredClone,queueMicrotask,Symbol,Float32Array,Float64Array,Uint8Array,Uint8ClampedArray,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,document,performance,setTimeout,clearTimeout});
function load(name){const file=path.resolve(ROOT,name),real=[file,file+'.ts',file+'.tsx',file+'/index.ts'].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());if(cache.has(real))return cache.get(real).exports;
 const mod={exports:{}};cache.set(real,mod);if(real.endsWith('.json'))return mod.exports=JSON.parse(fs.readFileSync(real,'utf8'));
 const code=ts.transpileModule(fs.readFileSync(real,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,jsx:ts.JsxEmit.React}}).outputText;
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,id=>id.startsWith('.')?load(path.resolve(path.dirname(real),id)):id.startsWith('@/')?load(path.resolve(ROOT,id.slice(2))):require(id));return mod.exports;}
(async()=>{
 const {createFishingWorld}=load('lib/town/fishing/fishingWorld.ts'),{createFishingSession}=load('lib/town/fishing/fishingSession.ts'),{createHands}=load('lib/town/fishing/handsTown.ts'),{handTool}=load('lib/town/handTool.ts'),R=load('lib/town/fishing/railPlatforms.ts'),D=load('lib/town/landableDecks.ts'),TL=load('lib/town/trainLayout.ts');load('lib/town/fishing/fishCatalog.ts');
 for(const d of TL.trestleDecks())D.registerLandableDeck(d);const ours=()=>D.landableDecks().filter(d=>d.id.startsWith('rod-platform')).length;
 const scene=new T.Scene(),player=new T.Group(),caught=[],session=createFishingSession((...a)=>{caught.push(a);return {isNew:false,isBiggest:false,inBasket:true};},()=>{}),world=createFishingWorld(scene,player,session),roof=[{x:0,z:0,w:1,d:1,floor:0,top:1}];
 for(const [n,y] of [['right-hand',.9],['player-head',1.5],['right-shoulder',1.2],['left-shoulder',1.2]]){const o=new T.Object3D();o.name=n;o.position.y=y;player.add(o);}
 const hands=createHands({scene,session,obstacles:[],roofObstacles:roof,buildings:[],ground:()=>0}),hand=handTool();assert.equal(ours(),4);assert(roof.length>50);
 const camera=new T.PerspectiveCamera(40,.46,.1,500);let now=1e4,at={x:0,z:0,y:0,yaw:0,away:false,wait:false,phone:true},tick=0;
 const step=(o={})=>{at={...at,...o};now+=50;if(tick++%3===0)hands.update(at,now);player.position.set(at.x,at.y,at.z);player.updateMatrixWorld(true);camera.position.set(at.x+16,at.y+23,at.z+33);
  world.update({x:at.x,z:at.z,onFoot:at.y<1.2&&!at.away,canEnter:true,ray:null,now,dt:.05,elapsed:now/1000,reduced:false,camera,width:390,height:844,mobile:true,blocked:false,ui:()=>null,place(){},hide(){}});world.applyCamera(camera,.05,false);camera.updateMatrixWorld();};
 const settle=(o)=>{for(let i=0;i<24;i++)step(o);},say=v=>JSON.stringify({...v.reach,tool:v.tool});
 // inland on grass: nothing; on the rails: no rod, and why
 settle({x:215,z:0});assert.equal(say(hand.view()),'{"rod":false,"shovel":false,"tool":null}','inland, no button');
 const p=R.railPlatforms()[0];settle({x:p.x,z:p.z,y:p.y});assert(!hand.view().reach.rod,'not on the rails');assert(scene.getObjectByName('rod-platforms').visible);
 const q=R.world(p,0,3.2);settle({...q,yaw:Math.atan2(p.nx,p.nz)});assert(hand.view().reach.rod&&!hand.view().reach.shovel&&!hand.view().reach.shovelWhy);
 // the rod, a cast, and on until something is caught
 await new Promise(r=>setTimeout(r,100));/* the visuals' chunk */
 assert(hand.use());step();assert(session.getView().active&&world.live,'a cast from the platform begins');assert.equal(session.getView().spotId,'open-water');assert(hand.view().busy);step();
 const held=()=>{let o=null;scene.traverse(x=>{if(x.name==='fishing-held-fish')o=x;});return o;};
 let top=-9,low=9,near=9,seen=false;for(let i=0;i<20*240&&!caught.length;i++){const ph=session.session.phase;if(ph==='ready'||ph==='caught'||ph==='bite')session.tap();if(ph==='reeling'){const m=session.fightMeter;session.hold(!(m&&(m.running||m.tension>.7)));}step();}
 assert(caught.length,'nothing caught in four minutes');
 for(let i=0;i<80;i++){step();const h=held();if(h?.visible){seen=true;top=Math.max(top,h.position.y);low=Math.min(low,h.position.y);if(h.position.y<p.y-.5)near=Math.min(near,R.local(p,h.position.x,h.position.z).v);}}assert(seen&&low<1&&near>4.3,`it comes up from the sea (${low.toFixed(1)}) outside the platform (${near.toFixed(1)})`);assert(top>p.y+1.5,'the catch ends over the head, '+top);
 // away: the session ends and the rod goes back
 settle({away:true});assert(!session.getView().active&&!world.live&&hand.view().tool===null&&!hand.view().busy,'a ride puts it away');
 settle({away:false});assert(hand.view().reach.rod,'back on foot: the pole again');settle({wait:true});assert(hand.view().reach.rod,'under a menu nothing changes');settle({wait:false});
 hands.dispose();assert.equal(ours(),0);assert.equal(roof.length,1);assert(!D.swimWall.h&&!D.swimWall.k&&!scene.getObjectByName('rod-platforms'));assert.equal(hand.view().tool,null);world.dispose();
 console.log('hands-town: all good; caught',JSON.stringify(caught[0]),'from',low.toFixed(1),'to',top.toFixed(1)+' m');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
