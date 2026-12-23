// Looks audit (Dec 22 2026, owner: "the hut homes. See if there are any gaps and fix those"): in the built island, nothing at a home hangs in
// the air. All 15 homes (6 cottages / hut homes, 5 Cay huts, 4 Summit huts): every part (a shell = triangles that share points)
// within the home's reach must come within 1 cm of a part that stands on the ground, or 4 cm for what the facade kit hangs on a wall (its
// plates stand 3 cm proud on purpose). Exact point / triangle distances, both ways, plus edges that pierce a face. usage: node tests/look-homes.cjs
const assert=require('node:assert/strict'),path=require('node:path'),base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');const {L,T}=await loadIslandWorld(base);
 const scene=new T.Scene(),it=L('lib/town/world.ts').buildTownSteps(scene);for(;;){const r=it.next();if(r.done)break;}scene.updateMatrixWorld(true);
 const ground=L('lib/town/venues.ts').fieldSurfaceHeight,EDGE=4;// EDGE: parts are collected this much further out, so that none is cut in two
 const cay=L('lib/town/coralCay.ts'),summit=L('lib/town/summitBalls.ts');const homes=[];
 for(const h of cay.CAY_HOMES)homes.push(['Cay '+h.style+' '+h.x+','+h.z,h.x,h.z,5.6]);for(const h of summit.SUMMIT_HUTS)homes.push(['Summit '+h.id,h.x,h.z,3.4]);
 for(const [x,z] of [[531,-139],[550,-134],[569,-139],[626,-222],[651,-190]])homes.push(['Cay hut '+x+','+z,x,z,3.6]);
 // the triangles near each home, from whatever mesh they were merged into (paint, not glow / signs text / people)
 const near=homes.map(()=>[]),v=[0,1,2].map(()=>new T.Vector3());
 scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh&&!/farm-decor/.test(o.name)||/glow|halo|night|wash|decal|marks|shadow|grounding/.test(o.name))return;const g=o.geometry,p=g.getAttribute('position');if(!p)return;if(!g.boundingSphere)g.computeBoundingSphere();
  const mats=o.isInstancedMesh?Array.from({length:o.count},(_,i)=>{const m=new T.Matrix4();o.getMatrixAt(i,m);return m.premultiply(o.matrixWorld);}):[o.matrixWorld],n=g.index?g.index.count:p.count;
  for(const m of mats){const c=g.boundingSphere.center.clone().applyMatrix4(m),r=g.boundingSphere.radius*m.getMaxScaleOnAxis(),hit=homes.map((h,i)=>Math.hypot(h[1]-c.x,h[2]-c.z)<r+h[3]+EDGE?i:-1).filter(i=>i>=0);if(!hit.length)continue;
   for(let i=0;i+2<n;i+=3){for(let k=0;k<3;k++)v[k].fromBufferAttribute(p,g.index?g.index.getX(i+k):i+k).applyMatrix4(m);const x=(v[0].x+v[1].x+v[2].x)/3,z=(v[0].z+v[1].z+v[2].z)/3;
    for(const h of hit)if(Math.hypot(x-homes[h][1],z-homes[h][2])<homes[h][3]+EDGE)near[h].push([...v[0].toArray(),...v[1].toArray(),...v[2].toArray()]);}}});
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const clamp=x=>Math.max(0,Math.min(1,x)),segd=(p,a,b)=>{const ab=sub(b,a),t=clamp(dot(sub(p,a),ab)/(dot(ab,ab)||1)),q=[a[0]+ab[0]*t,a[1]+ab[1]*t,a[2]+ab[2]*t];return Math.hypot(...sub(p,q));};
 const ptTri=(p,t)=>{const a=t.slice(0,3),b=t.slice(3,6),c=t.slice(6,9),n=cross(sub(b,a),sub(c,a)),l=Math.hypot(...n);if(l<1e-12)return Math.min(segd(p,a,b),segd(p,b,c),segd(p,c,a));const d=dot(sub(p,a),n)/l,q=[p[0]-n[0]/l*d,p[1]-n[1]/l*d,p[2]-n[2]/l*d];
  const s=[[a,b],[b,c],[c,a]].map(([e,f])=>dot(cross(sub(f,e),sub(q,e)),n));if(s.every(k=>k>=0)||s.every(k=>k<=0))return Math.abs(d);return Math.min(segd(p,a,b),segd(p,b,c),segd(p,c,a));};
 const pierce=(p,q,t)=>{const a=t.slice(0,3),e1=sub(t.slice(3,6),a),e2=sub(t.slice(6,9),a),d=sub(q,p),h=cross(d,e2),det=dot(e1,h);if(Math.abs(det)<1e-12)return false;const s=sub(p,a),u=dot(s,h)/det;if(u<0||u>1)return false;const k=cross(s,e1),w=dot(d,k)/det;if(w<0||u+w>1)return false;const r=dot(e2,k)/det;return r>=0&&r<=1;};
 const LIMIT=.01,HUNG=.04,bad=[];let shells=0;
 homes.forEach(([name,hx,hz],hi)=>{const tris=near[hi],ids=new Map(),par=tris.map((_,i)=>i),find=a=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a];}return a;};
  tris.forEach((t,i)=>{for(let k=0;k<9;k+=3){const key=t.slice(k,k+3).map(q=>q.toFixed(3)).join();if(ids.has(key))par[find(i)]=find(ids.get(key));else ids.set(key,i);}});
  const by=new Map();tris.forEach((t,i)=>{const r=find(i);(by.get(r)||by.set(r,[]).get(r)).push(t);});
  const S=[...by.values()].map(ts=>{const b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const t of ts)for(let k=0;k<9;k++){b[k%3]=Math.min(b[k%3],t[k]);b[k%3+3]=Math.max(b[k%3+3],t[k]);}const seen=new Set(),pts=[];for(const t of ts)for(let k=0;k<9;k+=3){const key=t.slice(k,k+3).map(q=>q.toFixed(3)).join();if(!seen.has(key)){seen.add(key);pts.push(t.slice(k,k+3));}}return {ts,b,pts,mine:pts.every(p=>Math.hypot(p[0]-hx,p[2]-hz)<homes[hi][3])};});shells+=S.filter(s=>s.mine).length;
  // what reaches the ground stands; then it spreads from part to part
  const inBox=(p,b,m)=>p[0]>b[0]-m&&p[0]<b[3]+m&&p[1]>b[1]-m&&p[1]<b[4]+m&&p[2]>b[2]-m&&p[2]<b[5]+m,tb=t=>[Math.min(t[0],t[3],t[6]),Math.min(t[1],t[4],t[7]),Math.min(t[2],t[5],t[8]),Math.max(t[0],t[3],t[6]),Math.max(t[1],t[4],t[7]),Math.max(t[2],t[5],t[8])];
  for(const s of S)s.tb=s.ts.map(tb);
  const touch=(A,B,m)=>{for(let k=0;k<3;k++)if(A.b[k]>B.b[k+3]+m||B.b[k]>A.b[k+3]+m)return false;for(const [P,Q] of [[A,B],[B,A]])for(const p of P.pts)if(inBox(p,Q.b,m))for(let i=0;i<Q.ts.length;i++)if(inBox(p,Q.tb[i],m)&&ptTri(p,Q.ts[i])<=m)return true;
   for(const [P,Q] of [[A,B],[B,A]])for(let j=0;j<P.ts.length;j++){const t=P.ts[j],o=P.tb[j];if(o[0]>Q.b[3]||o[3]<Q.b[0]||o[1]>Q.b[4]||o[4]<Q.b[1]||o[2]>Q.b[5]||o[5]<Q.b[2])continue;for(let i=0;i<Q.ts.length;i++){const q=Q.tb[i];if(o[0]>q[3]||o[3]<q[0]||o[1]>q[4]||o[4]<q[1]||o[2]>q[5]||o[5]<q[2])continue;for(let k=0;k<3;k++)if(pierce(t.slice(k*3,k*3+3),t.slice((k+1)%3*3,(k+1)%3*3+3),Q.ts[i]))return true;}}return false;};
  const spread=m=>{let q=S.filter(s=>s.on);while(q.length){const s=q.pop();for(const o of S)if(!o.on&&touch(s,o,m)){o.on=m;q.push(o);}}};
  for(const s of S)if(s.pts.some(p=>p[1]<=ground(p[0],p[2])+LIMIT))s.on=LIMIT;spread(LIMIT);const loose1=S.filter(s=>!s.on&&s.mine);spread(HUNG);
  for(const s of S)if(!s.on&&s.mine)bad.push(`${name}: a part of ${s.ts.length} triangles hangs at ${s.b.slice(0,3).map((q,k)=>((q+s.b[k+3])/2-[hx,0,hz][k]).toFixed(2)).join(', ')} (size ${[0,1,2].map(k=>(s.b[k+3]-s.b[k]).toFixed(2)).join(' x ')})`);
  if(/hut|Summit/i.test(name)&&process.env.VERBOSE)console.log(name,S.length,'shells, over 1 cm:',loose1.length);
  if(/Cay hut|Summit/.test(name))for(const s of loose1)if(s.on===HUNG)bad.push(`${name}: a part of ${s.ts.length} triangles stands over 1 cm off at ${s.b.slice(0,3).map((q,k)=>((q+s.b[k+3])/2-[hx,0,hz][k]).toFixed(2)).join(', ')}`);});
 assert(shells>400,'the homes were found in the built island ('+shells+' parts)');assert.equal(bad.length,0,bad.length+' loose parts at the homes:\n '+bad.slice(0,30).join('\n '));
 console.log('look-homes: '+homes.length+' homes, '+shells+' parts, none loose');
})().catch(e=>{console.error(e.message||e);process.exit(1);});
