#!/usr/bin/env node
// The south cove (?cove=1): the ground one SEES lies where one WALKS, everywhere, on a fine grid. Seen = every real mesh with ground in it:
// the island's base as fields.ts builds it (sand ribbon `continuous-sandy-shore`, lawn, foundation), the ready-made pieces laid over the bank as
// prebuiltIsland.ts does it, and the cove's own mesh. Walked = coveGround, drawn DROP under it (feet: groundDrop.ts).
// Dec 30 2026: in a real build the player hung up to a metre in the air on the beach side: nobody had raised the old sand, only the walk.
// usage: node tests/cove-drawn.cjs [-v] [STEP=.5]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript'),T=require('three');
const base=path.resolve(process.env.COVE_ROOT||path.join(__dirname,'..')),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile()),V=process.argv.includes('-v');
globalThis.window??={matchMedia:()=>({matches:false}),location:{search:'?look=comic'},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},addEventListener(){},devicePixelRatio:1};globalThis.localStorage??=window.localStorage;
const ctx=new Proxy({measureText:t=>({width:t.length*20}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>({addColorStop(){}}))});
globalThis.document??={createElement:()=>({width:0,height:0,style:{},getContext:()=>ctx}),addEventListener(){},dispatchEvent(){}};
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.React}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
load('lib/town/shoreHills/island.ts');const C=load('lib/town/shoreHills/index.ts');globalThis.__fiCove=C;
const B=C.COVE_BOX,scene=new T.Scene(),I=new T.Matrix4(),meshes=[];
load('lib/town/fields.ts').buildFormatFields(scene);scene.updateMatrixWorld(true);
scene.traverse(o=>{if(o.isMesh&&/^(continuous-sandy-shore|interior-island-grass|curved-island-foundation)/.test(o.name))meshes.push([o.name,o.geometry,o.matrixWorld]);});
assert.ok(meshes.some(m=>m[0].startsWith('continuous-sandy-shore')),'the sand has another name');
meshes.push(['cove',C.coveMesh(T,new T.MeshStandardMaterial()).geometry,I]);
const isl=path.join(base,'public/island');let packs=false;
if(fs.existsSync(path.join(isl,'current-s2.json'))){packs=true;const L=require('../scripts/pack-decoder.cjs').addV4(load('lib/town/islandPacks.ts')),S=load('lib/town/islandPackSmall.ts'),G=load('lib/town/islandPacksThree.ts');
 const dir=path.join(isl,JSON.parse(fs.readFileSync(path.join(isl,'current-s2.json'),'utf8')).comic,'packs'),man=JSON.parse(fs.readFileSync(path.join(dir,'manifest5.json'),'utf8')),file=f=>f.startsWith('/')?path.join(base,'public',f):path.join(dir,f);
 const raw=f=>{let b=fs.readFileSync(file(f));if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);},cm=JSON.parse(fs.readFileSync(path.join(dir,'chunks-meta.json'),'utf8')),list=Array.isArray(cm)?cm:cm.chunks??cm.meta??Object.values(cm).find(Array.isArray),metas=new Map(list.map(m=>[m.key,m]));
 L.packWeld.on=undefined;L.packWeld.v=S.decodeSmall;L.packWeld.u=undefined;
 for(const p of man.packs)for(const c of L.decodePack(raw(p.file),p.id)){const m=metas.get(c.key);if(!m)continue;const g=G.chunkToGeometry(c,m),b=g.boundingBox;if(b.max.x<B.minX||b.min.x>B.maxX||b.max.z<B.minZ||b.min.z>B.maxZ)continue;meshes.push([c.key,C.liftChunk(T,g,I,m)?.geometry??g,I]);}}
// the highest face that looks up, at each place of the grid; `ground` = the base and the cove alone, `any` = with the pieces (nothing higher than a step over the walk height counts: roofs, benches)
const st=+(process.argv.find(a=>a.startsWith('STEP='))||'STEP=.5').slice(5),nx=Math.round((B.maxX-B.minX)/st),nz=Math.round((B.maxZ-B.minZ)/st),walk=new Float32Array(nx*nz),ground=new Float32Array(nx*nz).fill(-99),any=new Float32Array(nx*nz).fill(-99),who=new Uint16Array(nx*nz),flat=new Float32Array(nx*nz).fill(-99),piece=new Float32Array(nx*nz).fill(-99),v=new T.Vector3();
const px=i=>B.minX+(i+.5)*st+.013,pz=j=>B.minZ+(j+.5)*st+.017;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)walk[j*nx+i]=C.coveGround(px(i),pz(j));
const count={};meshes.forEach(([name,g,M],w)=>{const own=!/^\d|^-|:/.test(name),pa=g.attributes.position,n=pa.count,P=new Float32Array(n*3);for(let i=0;i<n;i++){v.fromBufferAttribute(pa,i).applyMatrix4(M);P.set([v.x,v.y,v.z],i*3);}const ix=g.index?.array,cnt=ix?ix.length:n;
 for(let t=0;t<cnt;t+=3){const [a,b,c]=[0,1,2].map(q=>(ix?ix[t+q]:t+q)*3),ax=P[a],az=P[a+2],bx=P[b],bz=P[b+2],cx=P[c],cz=P[c+2],x0=Math.min(ax,bx,cx),x1=Math.max(ax,bx,cx),z0=Math.min(az,bz,cz),z1=Math.max(az,bz,cz);if(x1<B.minX||x0>B.maxX||z1<B.minZ||z0>B.maxZ)continue;if(own)count[name]=(count[name]||0)+1;const D=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);if(Math.abs(D)<1e-7)continue;
  if(Math.abs(D)/2<.3*Math.hypot((P[b+1]-P[a+1])*(cz-az)-(P[c+1]-P[a+1])*(bz-az),D,(bx-ax)*(P[c+1]-P[a+1])-(cx-ax)*(P[b+1]-P[a+1]))/2)continue;
  for(let i=Math.max(0,Math.ceil((x0-B.minX-.013)/st-.5));i<nx&&px(i)<=x1;i++)for(let j=Math.max(0,Math.ceil((z0-B.minZ-.017)/st-.5));j<nz&&pz(j)<=z1;j++){const x=px(i),z=pz(j),u=((x-ax)*(cz-az)-(cx-ax)*(z-az))/D,w2=((bx-ax)*(z-az)-(x-ax)*(bz-az))/D;if(u<-1e-6||w2<-1e-6||u+w2>1+1e-6)continue;const y=P[a+1]+u*(P[b+1]-P[a+1])+w2*(P[c+1]-P[a+1]),k=j*nx+i;if(own){if(y>ground[k])ground[k]=y;if(name!=='cove'&&y>flat[k])flat[k]=y;}else if(y<=walk[k]+.3&&y>piece[k])piece[k]=y;if(y<=walk[k]+.3&&y>any[k]){any[k]=y;who[k]=w;}}}});
module.exports={C,B,st,nx,nz,px,pz,walk,ground,any,who,flat,piece,meshes,count,load,packs};
if(require.main===module){const S=load('lib/town/shoreline.ts'),E=load('lib/town/elevation.ts');
 let all=0,rock=0,mean=0;const low=[],high=[],under=[];for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,x=px(i),z=pz(j);if(!E.insidePolygon(S.ISLAND_SHORE,x,z)&&!C.standsOnHeadland(x,z)||walk[k]<=0&&C.bank(x,z)<=0)continue;
  const l=walk[k]-C.DROP-any[k],h=ground[k]-(walk[k]-C.DROP);if(C.atRock(x,z)&&C.onNewLand(x,z)){if(Math.abs(l)>.12||h>.12)rock++;continue;/* brinks and crag: counted, printed with -v */}all++;mean+=Math.abs(l);if(l>.12)low.push([l,x,z,meshes[who[k]][0]]);if(h>.12)high.push([h,x,z]);
  // a piece that lay on the flat ground (a path, a kerb) still lies on it
  if(!C.onNewLand(x,z)&&piece[k]-C.bank(x,z)>flat[k]+.004&&ground[k]>piece[k]+.001)under.push([ground[k]-piece[k],x,z]);}
 const show=(n,L)=>{L.sort((a,b)=>b[0]-a[0]);const got=[];for(const q of L){if(got.every(g=>Math.hypot(g[1]-q[1],g[2]-q[2])>5))got.push(q);if(got.length>9)break;}return `${n}: ${L.length} of ${all} places\n`+got.map(q=>'  '+q.map(a=>a.toFixed?a.toFixed(2):a).join(' ')).join('\n');};
 if(V)console.log(show('too low',low),'\n'+show('too high',high),'\n'+show('piece under the ground',under),'\nbeside the rock faces',rock,count);
 assert.ok(all>15000,'the bank is not there: '+all);assert.equal(low.length,0,'the player stands in the air; '+show('drawn too low',low));assert.ok(high.length<=1,'the player sinks in; '+show('drawn too high',high));if(packs)assert.equal(under.length,0,show('pieces under the ground',under));
 console.log(`cove-drawn: ok, ${all} places, on average ${(mean/all*100).toFixed(1)} cm apart, none more than 12${packs?'':'; WITHOUT the ready-made pieces (no public/island)'}`);
}
