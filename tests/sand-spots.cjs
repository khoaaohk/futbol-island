#!/usr/bin/env node
// sand-spots (SAND-13, switch lag_sand): the eight castle beaches against the town the game really builds (with the west extension's coast,
// as players have it): on sand, facing the sea at the right distance, nothing standing in the castle's area, clear of paths, rails, fishing
// posts and prompts, spread over the map; the sandbar lies on the crest with water on both sides and leaves a lane to walk past.
// Run: node tests/sand-spots.cjs (about a minute: it builds the town)
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
(async()=>{const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const cache=new Map(),store=new Map(),gradient={addColorStop(){}},g2=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const context=vm.createContext({console,Math,Set,Map,performance,Date,URLSearchParams,Float32Array,Float64Array,Uint8Array,Int8Array,Int16Array,Uint16Array,Uint32Array,Int32Array,window:{addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false}),location:{search:''}},requestAnimationFrame:()=>1,setTimeout:()=>1,setInterval:()=>1,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},document:{createElement:()=>({width:0,height:0,getContext:()=>g2})}});
function load(name){const file=path.resolve(base,name);if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,q=>{if(q==='three')return T;if(q.includes('BufferGeometryUtils'))return utils;if(!q.startsWith('.')&&!q.startsWith('@/'))return req(q);let f=q.startsWith('@/')?path.join(base,q.slice(2)):path.resolve(path.dirname(file),q);for(const e of ['.ts','.tsx','/index.ts','.json',''])if(fs.existsSync(f+e)&&fs.statSync(f+e).isFile()){f+=e;break;}return f.endsWith('.json')?JSON.parse(fs.readFileSync(f,'utf8')):load(f);});cache.set(file,mod.exports);return mod.exports;}
context.__fiStadium2Land=load('lib/town/stadium2Land.ts');
const S=load('lib/sand/sandSpots.ts'),I=load('lib/town/shoreline.ts'),C=load('lib/town/coralCay.ts'),U=load('lib/town/summitIsle.ts'),F=load('lib/town/fishing/fishSpots.ts'),R=load('lib/town/trainTrack.ts'),{onLand}=load('lib/town/landmass.ts');
const world=load('lib/town/world.ts').buildTown(new T.Scene()),obs=[...world.obstacles,...world.buildings];console.log('town built: '+obs.length+' things');
const sand=(x,z)=>U.onSummitSandbar(x,z)||I.onIsland(x,z)||C.onCay(x,z)||U.onSummitIsle(x,z);
const ok=(n,f)=>{f();console.log('ok  '+n);};
for(const s of S.SAND_SPOTS)ok(s.id+' ('+s.place+')',()=>{const at=(x,z)=>S.spotToWorld(s,x,z);
 // sand under the castle's ground, sea in front of it
 const wide=s.bar?[7.6,9.5,11.4]:[5,7,9,11,13];for(const x of [2,5,8,11,14])for(const z of wide){const p=at(x,z);assert.ok(sand(p.x,p.z),`sand at ${x}, ${z}`);}
 for(const x of [3,8,13]){const p=at(x,s.bar?3.4:1.2);assert.ok(!onLand(p.x,p.z),'open sea in front at '+x);if(s.bar){const q=at(x,15.6);assert.ok(!onLand(q.x,q.z),'... and behind it at '+x);}}
 {let shore=9.5;while(shore>-2){const p=at(8,shore);if(!sand(p.x,p.z))break;shore-=.1;}assert.ok(s.bar?shore>6&&shore<8:shore>2.2&&shore<4.6,'the shore is at plot z '+shore.toFixed(1));}
 // nothing stands where a castle goes; the rocks of the cove stand beside it
 for(const o of obs){const u=o.x-s.x,v=o.z-s.z,ix=-s.sx,iz=-s.sz,x=u*iz-v*ix+8,z=u*ix+v*iz+9.5,r=Math.min(o.w,o.d)/2;if(x>2.4-r&&x<13.6+r&&z>4.6-r&&z<14+r)assert.fail(`${s.id}: something stands at ${x.toFixed(1)}, ${z.toFixed(1)} (${o.w} x ${o.d})`);}
 for(const p of I.NORTH_BEACH_PATHS)assert.ok(Math.max(Math.abs(p.x-s.x)-p.w/2,Math.abs(p.z-s.z)-p.d/2)>8,'clear of the beach paths');
 for(const f of F.FISH_SPOTS)assert.ok(Math.hypot(f.x-s.x,f.z-s.z)>S.SAND_REACH+8,'clear of the Fish prompt of '+f.id);
 const rail=R.trackNearest(s.x,s.z,32);if(rail)assert.ok(rail.d>9,'the railway is '+rail.d.toFixed(1)+' m away');});
ok('the island keeps its own weed and logs off the same eight plots',()=>{const P=load('lib/town/groundDecalSites.ts');assert.deepEqual(P.CASTLE_PLOTS.map(p=>[...p]),S.SAND_SPOTS.map(s=>[s.x,s.z,s.sx,s.sz]));for(const s of S.SAND_SPOTS){const a=S.spotToWorld(s,8,4),b=S.spotToWorld(s,8,30);assert.ok(P.onCastlePlot(a.x,a.z)&&!P.onCastlePlot(b.x,b.z),s.id);}});
ok('spread: always one near, never two together',()=>{const L=S.SAND_SPOTS;for(const a of L){const d=Math.min(...L.filter(b=>b!==a).map(b=>Math.hypot(a.x-b.x,a.z-b.z)));assert.ok(d>55,a.id+' '+d);}});
ok('sandbar: half of it stays free to walk',()=>{const s=S.sandSpot('sandbar');let n=0;for(let z=9.6;z<11.7;z+=.1){const p=S.spotToWorld(s,8,z);if(U.onSummitSandbar(p.x,p.z))n++;}assert.ok(n>=18,'lane '+n/10+' m');});
ok('phones: every view holds the whole castle clear of the buttons, and the sea',()=>{const A=load('lib/sand/sandArea.ts'),K=load('lib/sand/sandCamera.ts'),P=load('lib/sand/sandPhysicsCore.ts');let least=1;
 for(const [w,h] of [[360,740],[390,844],[430,932],[844,390]])for(const s of S.SAND_SPOTS){const a=w/h,up=a<1,area=A.areaFor(a,s.bar?0:up?Math.max(20.5,s.back):s.back,s.bar?99:up?0:s.look,!!s.bar,s.id,true),G=P.packShore(s.shore),g=s.bar?P.barGround:(x,z)=>P.shoreGround(G,x,z);
  if(up)assert.ok(area.w*area.d<(s.bar?690:495),s.id+': no more sand to work out than before SAND-16, '+(area.w*area.d).toFixed(0)+' m2');
  A.viewsAt(a,!!s.bar,s.id,true).forEach((v,n)=>{const p={...v},e=[],tag=`${s.id} ${w}x${h} view ${n+1}`;A.fitPose(p,a,area);assert.ok(A.overlook(p,a,area)<.06,tag+': only its own beach');const cam=new T.PerspectiveCamera(K.sandCamera(p,a,e),a,.1,200);cam.position.set(e[0],e[1],e[2]);cam.lookAt(e[3],e[4],e[5]);cam.updateMatrixWorld();cam.updateProjectionMatrix();
   const at=(x,y,z)=>{const q=new T.Vector3(x,y,z).project(cam);return [(q.x+1)/2*w,(1-q.y)/2*h];},pts=[];for(const t of s.preset.towers)for(const u of [-.4,.4])for(const y of [0,1.2])pts.push(at(t[0]+u,g(t[0],t[1])+y,t[1]));for(const q of s.preset.walls)for(const i of [0,2])pts.push(at(q[i],g(q[i],q[i+1])+.4,q[i+1]));for(const u of [-1,1])for(const y of [0,1.05])pts.push(at(8+u,g(8,10.2)+y,10.2));
   // the tools along the foot (12 + 72 px; 8 + 62 sideways), the Wave button over their right end or in the corner, the round buttons on top
   for(const [x,y] of pts){assert.ok(x>4&&x<w-4&&y>(up?66:2)&&y<h-(up?90:70),`${tag}: a piece of the castle at ${x.toFixed(0)}, ${y.toFixed(0)}`);const wx=up?w-48:w-60,wy=up?h-138:h-60;assert.ok(Math.hypot(x-wx,y-wy)>40,tag+': under the Wave button');assert.ok(y>62||x>180&&x<w-108,tag+': under the round buttons');}
   let wet=0,sx=0,sy=0;const ray=new T.Raycaster();for(let j=0;j<24;j++)for(let i=0;i<12;i++){ray.setFromCamera(new T.Vector2((i+.5)/6-1,1-(j+.5)/12),cam);const o=ray.ray.origin,d=ray.ray.direction;let t=-o.y/d.y;for(let k=0;k<5;k++)t=(g(o.x+d.x*t,o.z+d.z*t)-o.y)/d.y;if(t<0||g(o.x+d.x*t,o.z+d.z*t)<P.PHYS_SEA){wet++;sx+=(i+.5)/12*w;sy+=(j+.5)/24*h;}}
   if(n===0){/* owner's reference: sand top left, sea right and below; the goal's open side towards the camera */const cx=pts.reduce((a,q)=>a+q[0],0)/pts.length,cy=pts.reduce((a,q)=>a+q[1],0)/pts.length;if(!s.bar)assert.ok(sx/wet>cx+w*.05&&sy/wet>cy+h*.05,`${tag}: the sea is not right of and below the castle: ${(sx/wet-cx).toFixed(0)}, ${(sy/wet-cy).toFixed(0)}`);assert.ok(cam.position.z<6,tag+': the camera stands on the sea side');}
  
   wet/=288;least=Math.min(least,up?wet:1);assert.ok(up?wet>.24&&wet<.47:wet>.05,tag+': sea '+wet.toFixed(2));if(n===0&&!up)assert.ok(wet>.16,tag+' '+wet);});}
 console.log('   least sea on a phone held upright: '+(least*100).toFixed(0)+' %');});
ok('each beach has its own dressing, at the edges only, within its budget',()=>{const D=load('lib/sand/sandDress.ts'),kinds=new Set();for(const s of S.SAND_SPOTS){kinds.add(D.dressKind(s));const L=D.dressItems(s),again=D.dressItems(s);assert.equal(JSON.stringify(L),JSON.stringify(again),'the same pieces every time');
 for(const i of L){assert.ok(!(i.x>3.4&&i.x<12.6&&i.z>4.5&&i.z<12),`${s.id}: ${i.k} on the castle's ground at ${i.x.toFixed(1)}, ${i.z.toFixed(1)}`);for(const t of s.preset.towers)assert.ok(Math.hypot(i.x-t[0],i.z-t[1])>1);}
 for(const r of D.dressRocks(L))assert.ok(D.dressOut(r.x,r.z)>r.r*.4,s.id+': a stone stands clear');const g=D.dressGeometry(L,()=>0,true),n=g?g.attributes.position.count/3:0,tall=D.dressGeometry(D.dressItems(s,true),()=>0,false),m=tall?tall.attributes.position.count/3:0;console.log('   '+s.id+': '+D.dressKind(s)+', '+L.length+' pieces, '+n+' triangles, upright '+m);assert.ok(n<26000&&m<9000,s.id+' '+n);}
 assert.equal(kinds.size,8,'no two alike');});
console.log('sand-spots: all passed');})().catch(e=>{console.error(e.message);process.exit(1);});
