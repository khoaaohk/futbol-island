#!/usr/bin/env node
// ?garden=1: the name boards over the garden's gate and the greenhouse's south door hang above the lens that follows a walker (garden/gate.ts raiseBoards), in the REAL baked pieces of the raised town.
//  1. only the boards, their plates and the gate posts' tops move, straight up  2. nothing of them is left lower than 3.6 m over the ground  3. a piece that comes a second time is not raised twice
// usage: node tests/garden-boards.cjs [-v]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript'),T=require('three');
const base=path.resolve(__dirname,'..'),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
const isl=path.join(base,'public/island'),cur=path.join(isl,'current-s2.json');if(!fs.existsSync(cur)){console.log('SKIPPED: no public/island (npm run prebuild)');process.exit(0);}
load('lib/town/shoreHills/island.ts');const S=load('lib/town/shoreAll/index.ts'),{raiseBoards,BOARDS,GATE_UP}=load('lib/town/garden/gate.ts'),L=require('../scripts/pack-decoder.cjs').addV4(load('lib/town/islandPacks.ts')),D=load('lib/town/islandPackSmall.ts'),G=load('lib/town/islandPacksThree.ts');
const info=JSON.parse(fs.readFileSync(cur,'utf8')),half=v=>T.DataUtils.fromHalfFloat(v);
for(const [name,id,ground] of [['flat',info.info.comic?.id,()=>0],['raised',info.info['comic@up']?.id,S.townLift]]){if(!id||!fs.existsSync(path.join(isl,id))){console.log('SKIPPED '+name);continue;}
 const dir=path.join(isl,id,'packs'),man=JSON.parse(fs.readFileSync(path.join(dir,'manifest5.json'),'utf8')),metas=new Map((l=>(Array.isArray(l)?l:l.chunks??Object.values(l).find(Array.isArray)).map(m=>[m.key,m]))(JSON.parse(fs.readFileSync(path.join(dir,'chunks-meta.json'),'utf8'))));
 const raw=f=>{let b=fs.readFileSync(f.startsWith('/')?path.join(base,'public',f):path.join(dir,f));if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
 L.packWeld.on=undefined;L.packWeld.v=D.decodeSmall;L.packWeld.u=undefined;const got=BOARDS.map(()=>({n:0,lo:1e9,hi:-1e9,was:1e9,keys:new Set()}));let left=0,all=0;
 for(const p of man.packs)for(const c of L.decodePack(raw(p.file),p.id)){const b=c.box;if(!BOARDS.some(q=>b[3]>=q[0]&&b[0]<=q[1]&&b[5]>=q[2]&&b[2]<=q[3]))continue;const g=G.chunkToGeometry(c,metas.get(c.key)),a=g.attributes.position,h=!!a.isFloat16BufferAttribute,rd=v=>h?half(v):v,was=[];for(let i=0;i<a.count;i++)was.push([rd(a.getX(i)),rd(a.getY(i)),rd(a.getZ(i))]);
  const own=c.attributes.position.array,n=raiseBoards(a,b,own,T.DataUtils,ground);all+=n;let moved=0;
  for(let i=0;i<a.count;i++){const [x,y,z]=was[i],Y=rd(a.getY(i));assert.equal(rd(a.getX(i)),x);assert.equal(rd(a.getZ(i)),z);const k=BOARDS.findIndex(q=>x>=q[0]&&x<=q[1]&&z>=q[2]&&z<=q[3]),gr=k<0?0:ground(x,z);
   if(Y!==y){moved++;assert.ok(k>=0,'moved beside the boards');assert.ok(Math.abs(Y-y-BOARDS[k][6])<.02);const o=got[k];o.n++;o.lo=Math.min(o.lo,Y-gr);o.hi=Math.max(o.hi,Y-gr);o.was=Math.min(o.was,y-gr);o.keys.add(c.key);}else if(k>=0&&y-gr>1.2&&y-gr<BOARDS[k][5]+.4&&!(k===1&&y-gr<2.5))left++;}
  assert.equal(moved,n);assert.equal(raiseBoards(a,b,own,T.DataUtils,ground),0,'raised twice');}
 if(process.argv.includes('-v'))console.log(name,got.map(o=>({...o,keys:[...o.keys]})),'left',left);
 for(const o of got){assert.ok(o.n>=8,name+': no board found');assert.ok(o.lo>=3.6,name+': a board hangs at '+o.lo);}assert.equal(left,0,name+': a part stayed behind');console.log(`${name}: ${all} corners raised, lowest ${got.map(o=>o.lo.toFixed(2)+' m (was '+o.was.toFixed(2)+')').join(', ')}`);}
assert.ok(GATE_UP>1.5);console.log('garden boards passed');
