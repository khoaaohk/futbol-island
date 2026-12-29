// White water (Dec 29 2026, the owner from inside the tunnel: "fix the foam at this angle"): round heaps cut out of a solid block, never a picture drawn out over a sheet; a wake that begins behind the nose; drops of many sizes. node tests/surf-foam.cjs
const assert=require('assert'),fs=require('fs'),path=require('path'),{load}=require('../scripts/surf/bundle.cjs'),T=require('three');
const {foamSolid}=load('lib/surf/foamSolid.ts'),{SurfFoam}=load('lib/surf/surfFoam.ts'),{surfUniforms}=load('lib/surf/surfLight.ts'),{WAVE_PRESETS}=load('lib/surf/waveShape.ts'),{createWash}=load('lib/surf/rideWash.ts');
let n=0;const ok=async(name,f)=>{const r=await f();n++;console.log('ok',name,r===undefined?'':JSON.stringify(r));},wait=ms=>new Promise(r=>setTimeout(r,ms));
/** What the wave's foam drew before (commit 7ae7e18c2), per tier: triangles of sheet and lumps, draws. It may never cost more. */
const BEFORE=[9232,8024,5184];
(async()=>{
await ok('the block of foam is made in small pieces, tiles without a seam and is full of round heaps',async()=>{
 const s=foamSolid();assert.equal(s.texture.image.width,1,'a quiet even one until it is there');await wait(600);const i=s.texture.image,N=i.width,d=i.data;assert(N>=32&&N<=48&&i.height===N&&i.depth===N);assert(d.length<=48**3*4,'more memory than planned');
 const at=(x,y,z,c)=>d[((z%N)*N*N+(y%N)*N+(x%N))*4+c],step=(axis,from)=>{let sum=0;for(let a=0;a<N;a++)for(let b=0;b<N;b++){const p=[a,b];p.splice(axis,0,from);const q=[...p];q[axis]=from+1;sum+=Math.abs(at(...p,3)-at(...q,3));}return sum/N/N;};
 const seams=[0,1,2].map(a=>{let inside=0;for(let k=4;k<N-4;k+=4)inside=Math.max(inside,step(a,k));return +(step(a,N-1)/inside).toFixed(2);});assert(seams.every(v=>v<1.25),'a seam where the block repeats: '+seams);
 const h=[];for(let k=3;k<d.length;k+=4)h.push(d[k]);h.sort((a,b)=>a-b);const q=v=>h[Math.floor(v*(h.length-1))];assert(q(.95)-q(.05)>110,'flat: '+q(.05)+' to '+q(.95));assert(q(.001)>=0&&h.filter(v=>v===0||v===255).length/h.length<.02,'cut off');
 const again=foamSolid();assert.equal(again.texture.image.data,d,'worked out once for everybody');s.dispose();again.dispose();return{size:N,seams};});
await ok('the same sheet for a new wave as for a moved one, dense where the tunnel closes, never more than before',async()=>{const out=[];
 for(const tier of [0,1,2]){const spec={...WAVE_PRESETS.green},long={...spec,tunnelLen:spec.tunnelLen+1.7},moved=new SurfFoam(surfUniforms(),tier,spec),fresh=new SurfFoam(surfUniforms(),tier,long),get=f=>{let m;f.group.traverse(o=>{if(o.name==='surf-roll')m=o;});return m;};
  const g=get(moved).geometry;moved.setSpec(long);assert.equal(get(moved).geometry,g,'nothing made anew while a wave comes');const a=get(moved).geometry.attributes.position.array,b=get(fresh).geometry.attributes.position.array;assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)assert(Math.abs(a[i]-b[i])<1e-5,'row '+i);
  const rows=[...new Set([...Array(b.length/3)].filter((_,i)=>b[i*3+2]<.5).map((_,i)=>b[i*3+1]))].sort((x,y)=>y-x),L=long.tunnelLen;let wide=0;for(let i=1;i<rows.length;i++)if(rows[i]<-L-1.2&&rows[i]>-L-3.4)wide=Math.max(wide,rows[i-1]-rows[i]);assert(wide<[.11,.12,.15][tier],'rows too far apart where the heaps stand against the light: '+wide.toFixed(3));
  let tri=0,draws=0;fresh.group.traverse(o=>{if(!o.isMesh||!/roll|puffs/.test(o.name))return;draws++;tri+=o.geometry.index.count/3*(o.geometry.instanceCount&&o.geometry.isInstancedBufferGeometry?o.geometry.instanceCount:1);});assert(tri<=BEFORE[tier],tri+' triangles, before '+BEFORE[tier]);assert(draws<=2);out.push({tier,tri,draws,widest:+wide.toFixed(3)});moved.dispose();fresh.dispose();}
 return out;});
await ok('the hand in the wall throws a short spray on the water, no line through the air',async()=>{
 const {waveAt,wavePoint}=load('lib/surf/waveShape.ts'),c=new T.Color(),wash=createWash({foam:c,shade:c,sun:c},new T.Texture()),g=wash.mesh.geometry,up=g.attributes.up.array,pos=g.attributes.position.array,p=wavePoint(),out=[];
 for(const stall of [0,1])for(const name of ['green','wall']){const spec={...WAVE_PRESETS[name]},D=-1.1,t=.82,ht=.76,mount=new T.Object3D();waveAt(D,t,3,spec,p);const at={x:p.pos.x,y:p.pos.y,z:p.pos.z},nn={...p.normal};mount.position.set(at.x,at.y,at.z);mount.updateMatrixWorld();
  const S={pos:at,nose:{x:0,y:0,z:spec.dir},normal:nn,phase:'ride',pt:1,t,D,v:7,carve:0,stall,thRate:0,tube:1,spec,waveTime:3,rush:1,paddling:0};waveAt(D,ht,3,spec,p);const hand={on:1,x:p.pos.x,y:p.pos.y,z:p.pos.z,nx:p.normal.x,ny:p.normal.y,nz:p.normal.z,t:ht,D,lean:0};
  for(let i=0;i<30;i++)wash.update(S,1/60,mount,hand);
  let far=0,off=0;for(let i=0;i<up.length;i++){if(up[i]<1.5)continue;const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];far=Math.max(far,Math.hypot(x-hand.x,y-hand.y,z-hand.z));let near=9;for(let a=-14;a<=6;a++)for(let b=-14;b<=14;b++){waveAt(D+a*.05/spec.H,ht+b*.006,3,spec,p);near=Math.min(near,Math.hypot(x-p.pos.x,y-p.pos.y,z-p.pos.z));}off=Math.max(off,near);}
  assert(far<1.25,'a line '+far.toFixed(2)+' m long');assert(off<.30,'spray '+off.toFixed(2)+' m off the wall');out.push({name,stall,long:+far.toFixed(2),off:+off.toFixed(2)});}
 wash.dispose();return out;});
await ok('the sheet, the sprays and the beads: three draws',async()=>{const f=new SurfFoam(surfUniforms(),0,{...WAVE_PRESETS.green}),names=[];f.group.traverse(o=>o.isMesh&&names.push(o.name));assert.deepEqual(names.sort(),['surf-beads','surf-drops','surf-roll'],'one draw less than before Dec 29 2026');f.dispose();return names;});
console.log(n+' surf foam checks passed');
})().catch(e=>{console.error(e);process.exit(1);});
