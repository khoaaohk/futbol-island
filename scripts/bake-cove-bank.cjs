#!/usr/bin/env node
// Picks the corners of the cove's bank (lib/town/shoreHills/bankSheet.ts) and writes bankSheet.data.ts: it begins with a coarse net and adds a corner
// where the drawn sheet lies furthest off the walked ground, until no place is more than TOL off. Some seconds, Node alone.
// usage: node scripts/bake-cove-bank.cjs [TOL=.068] [GRASS=1]      check: node tests/cove-drawn.cjs
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),base=path.resolve(__dirname,'..'),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
load('lib/town/shoreHills/island.ts');const S=load('lib/town/shoreHills/bankSheet.ts'),G=load('lib/town/shoreHills/ground.ts'),{COVE_BOX:B}=load('lib/town/shoreHills/cove.ts');
const arg=(k,d)=>+(process.argv.find(a=>a.startsWith(k+'='))||'=' +d).split('=')[1],TOL=arg('TOL',.068),GT=arg('GRASS',1),st=.5,nx=Math.round((B.maxX-B.minX)/st),nz=Math.round((B.maxZ-B.minZ)/st),X=i=>B.minX+(i+.5)*st,Z=j=>B.minZ+(j+.5)*st;
const h=new Float32Array(nx*nz),g=new Float32Array(nx*nz),on=new Uint8Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;h[k]=G.bankAt(X(i),Z(j));}
const R=4;for(let j=R;j<nz-R;j++)for(let i=R;i<nx-R;i++){const k=j*nx+i;let w=h[k]>.005;for(let a=-R;a<=R&&!w;a+=2)for(let b=-R;b<=R;b+=2)if(h[k+a*nx+b]>.005){w=true;break;}if(w){on[k]=1;g[k]=h[k]>.01?S.sheetGrass(X(i),Z(j)):-9;if(h[k]>.02&&G.deepOnSkin(X(i),Z(j)))on[k]=2;}}
const q=v=>Math.round(v*100)/100,P=[],put=(x,z,r)=>{x=q(x);z=q(z);for(const p of P)if((p.x-x)**2+(p.z-z)**2<r*r)return false;P.push({x,z});return true;};
// the net it begins with: the rim (where the bank is 0) and a wide spread
for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;if(on[k]===1&&h[k]<=.005&&[1,-1,nx,-nx].some(d=>h[k+d]>.005))put(X(i),Z(j),3.2);}
for(let j=0;j<nz;j+=4)for(let i=0;i<nx;i+=4)if(on[j*nx+i]===1)put(X(i),Z(j),4.5);
const old=-G.DROP;let F;for(let round=0;round<60;round++){F=S.sheetFaces(P);const add=[],drawn=new Float32Array(nx*nz).fill(-1);let worst=0,wg=0;
 for(let t=0;t<F.length;t+=3){const [a,b,c]=[P[F[t]],P[F[t+1]],P[F[t+2]]],y=[a,b,c].map(p=>S.sheetY(p.x,p.z)),m=[a,b,c].map(p=>S.sheetGrass(p.x,p.z)),D=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z);let best=1,bi=0,bj=0;
  for(let j=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)-B.minZ)/st-.5));j<nz&&Z(j)<=Math.max(a.z,b.z,c.z);j++)for(let i=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)-B.minX)/st-.5));i<nx&&X(i)<=Math.max(a.x,b.x,c.x);i++){const x=X(i),z=Z(j),u=((x-a.x)*(c.z-a.z)-(c.x-a.x)*(z-a.z))/D,v=((b.x-a.x)*(z-a.z)-(x-a.x)*(b.z-a.z))/D;if(u<0||v<0||u+v>1)continue;const k=j*nx+i,w=y[0]+(y[1]-y[0])*u+(y[2]-y[0])*v;drawn[k]=Math.max(drawn[k],w);if(on[k]!==1)continue;
   const e=Math.abs(Math.max(S.paved(x,z)?-.18:old,w)-(h[k]-G.DROP))*(S.paved(x,z)?.75:1),G0=Math.max(-2,Math.min(2,g[k])),G1=Math.max(-2,Math.min(2,m[0]+(m[1]-m[0])*u+(m[2]-m[0])*v)),eg=h[k]>.1&&Math.min(Math.abs(G0),Math.abs(G1))<1?Math.abs(G0-G1):0,up=w-(h[k]-G.DROP),s=Math.max(e/TOL,eg/GT,up>.004&&S.paved(x,z)?1+up*40:0);worst=Math.max(worst,e);wg=Math.max(wg,eg);if(s>best){best=s;bi=i;bj=j;}}
  if(best>1)add.push([best,X(bi),Z(bj)]);}
 let holes=0;for(let k=0;k<nx*nz;k++)if(on[k]===1&&h[k]>TOL&&drawn[k]<=-1)holes++,add.push([9,X(k%nx),Z((k-k%nx)/nx)]);
 add.sort((a,b)=>b[0]-a[0]);let n=0;for(const [e,x,z] of add.slice(0,Math.max(20,add.length*.4)))if(put(x,z,e>1.6?.4:.75))n++;
 if(process.argv.includes('-v'))console.log(round,'corners',P.length,'triangles',F.length/3,'worst',worst.toFixed(3),'grass',wg.toFixed(2),'holes',holes,'added',n);if(!n)break;}
F=S.sheetFaces(P);const used=[...new Set(F)].map(i=>P[i]).sort((a,b)=>a.x-b.x||a.z-b.z),b=Buffer.alloc(used.length*4);used.forEach((p,i)=>{b.writeUInt16LE(Math.round((p.x+140)*100),i*4);b.writeUInt16LE(Math.round((p.z-80)*100),i*4+2);});
if(!process.argv.includes('--dry'))fs.writeFileSync(path.join(base,'lib/town/shoreHills/bankSheet.data.ts'),`// Written by scripts/bake-cove-bank.cjs: x + 140 and z - 80 in centimetres, two bytes each.\nexport const POINTS='${b.toString('base64')}';\n`);
console.log(`cove bank: ${used.length} corners, ${F.length/3} triangles`);
