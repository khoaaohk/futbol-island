#!/usr/bin/env node
// Stage 2 inventory (Dec 1 2026): runs the image-mode Node build (tests/_steps.cjs harness) with every builder world.ts calls wrapped:
// per OUTERMOST call: ms, scene objects it added that survive image mode (not merged / freed), world arrays it grew, materials / textures.
// usage: node scripts/dev/_inventory.cjs [query]   (default ?look=comic&prebuilt=1)
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'../..');
const q=process.argv[2]||'?look=comic&prebuilt=1';process.env.Q=q;
const calls=[];let depth=0,sceneRef=null;
const src=fs.readFileSync(base+'/lib/town/world.ts','utf8');
const mods=[...new Set([...src.matchAll(/from '(\.\.?\/[^']+)'/g)].map(m=>m[1]))];
global.__beforeWorld=(load,context)=>{
 const crm=require(base+'/scripts/crMath.cjs');const un=q.includes('prebuilt=1')?crm.install(Math):null;
 try{load('lib/town/world.ts');}finally{un&&un();}
 for(const m of mods){const file=path.resolve(base,'lib/town',m);let ex;try{ex=load(file);}catch{continue;}
  for(const k of Object.keys(ex)){const f=ex[k];if(typeof f!=='function'||!/^(build|dress|finish|create|add)/.test(k)||/^[A-Z]/.test(k))continue;
   try{ex[k]=function(...args){if(depth>0||!sceneRef)return f.apply(this,args);
     const before=new Set();sceneRef.traverse(o=>before.add(o));
     const arrs=[];for(const a of args)if(a&&typeof a==='object'&&!Array.isArray(a)&&!a.isObject3D)for(const [n,v] of Object.entries(a))if(Array.isArray(v))arrs.push([n,v,v.length]);
     depth++;const t0=performance.now();let r;try{r=f.apply(this,args);}finally{depth--;}
     const ms=performance.now()-t0;const added=[];sceneRef.traverse(o=>{if(!before.has(o))added.push(o);});
     calls.push({name:m.replace(/^.*\//,'')+'.'+k,ms,added,grew:arrs.map(([n,v,l])=>[n,v.length-l]).filter(x=>x[1]),ret:r&&typeof r==='object'?Object.keys(r).slice(0,12):typeof r});return r;};}catch{/* read-only */}}}
 // the scene: first Scene constructed after this point
 const T=require(require('node:module').createRequire(base+'/package.json').resolve('three'));
 const add=T.Object3D.prototype.add;T.Object3D.prototype.add=function(...o){if(!sceneRef&&this.isScene)sceneRef=this;return add.apply(this,o);};
};
global.__afterWorld=(W,scene)=>{
 const alive=new Set();scene.traverse(o=>alive.add(o));
 const kind=o=>{if(o.isInstancedMesh)return 'inst';if(o.isLight)return 'light';if(o.isSprite)return 'sprite';if(o.isPoints)return 'points';if(o.isLine)return 'line';
  if(o.isMesh){const g=o.geometry;return g&&g.userData&&g.userData.imgFreed?'freed':'mesh';}return o.type==='Group'||o.type==='Object3D'?'group':o.type;};
 const rows=[];for(const c of calls){const by={};let verts=0;for(const o of c.added){if(!alive.has(o))continue;const k=kind(o);by[k]=(by[k]||0)+1;if(k==='mesh'||k==='inst'){const p=o.geometry.getAttribute('position');verts+=p?p.count:0;}}
  rows.push({n:c.name,ms:+c.ms.toFixed(1),alive:by,verts,grew:c.grew.map(x=>x.join(':')).join(' '),ret:Array.isArray(c.ret)?c.ret.join(','):c.ret});}
 const out=process.env.OUT||'/tmp/pb5-inventory.json';fs.writeFileSync(out,JSON.stringify(rows,null,1));
 for(const r of rows.sort((a,b)=>b.ms-a.ms))console.log(String(r.ms).padStart(7),r.n.padEnd(46),JSON.stringify(r.alive),'v'+r.verts,'|',r.grew,'| ret',r.ret.slice(0,90));
};
require('./_steps.cjs');
