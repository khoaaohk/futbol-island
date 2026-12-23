// Looks audit (Dec 22 2026, owner: "the hut homes. See if there are any gaps and fix those"): what a walker sees of the homes and walls is closed.
// A surface is only drawn from its front, so a ray from a walker's eye that first meets a BACK face looks through the building.
//  1 thatched huts (wall + roof, every size and seed, full and low detail): closed from outside, from under the eave and from close by
//  2 soft wall runs (sea walls, gate piers, plaza walls): both rounded ends closed down to the foot
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript'),T=require('three');
const base=path.resolve(__dirname,'..');
(async()=>{
 const utils=await import('three/examples/jsm/utils/BufferGeometryUtils.js'),cache=new Map();
 const load=f=>{if(cache.has(f))return cache.get(f).exports;const m={exports:{}};cache.set(f,m);
  const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
  new Function('exports','module','require',js)(m.exports,m,id=>{if(id==='three')return T;if(id.includes('BufferGeometryUtils'))return utils;
   const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(f),id);return load([p+'.ts',p+'.tsx',path.join(p,'index.ts')].find(q=>fs.existsSync(q)));});return m.exports;};
 /** triangle soup of geometries */
 const soup=gs=>{const out=[];for(const g of gs){const q=g.index?g.toNonIndexed():g,p=q.getAttribute('position').array;for(const v of p)out.push(v);}return Float64Array.from(out);};
 /** first hit: 0 none, 1 front, -1 back */
 const first=(F,o,d,max)=>{let t=max,side=0;for(let k=0;k<F.length;k+=9){const e1x=F[k+3]-F[k],e1y=F[k+4]-F[k+1],e1z=F[k+5]-F[k+2],e2x=F[k+6]-F[k],e2y=F[k+7]-F[k+1],e2z=F[k+8]-F[k+2];
  const px=d[1]*e2z-d[2]*e2y,py=d[2]*e2x-d[0]*e2z,pz=d[0]*e2y-d[1]*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)continue;const i=1/det,tx=o[0]-F[k],ty=o[1]-F[k+1],tz=o[2]-F[k+2],u=(tx*px+ty*py+tz*pz)*i;if(u<0||u>1)continue;
  const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,v=(d[0]*qx+d[1]*qy+d[2]*qz)*i;if(v<0||u+v>1)continue;const h=(e2x*qx+e2y*qy+e2z*qz)*i;if(h>1e-6&&h<t){t=h;side=det>0?1:-1;}}return side;};
 let checks=0;const ok=(c,m)=>{checks++;assert(c,m);};
 // 1 -------------------------------------------------------------------------------------------------------------------- thatched huts
 const H=load(path.join(base,'lib/town/thatchHut.ts'));
 for(const low of [false,true])for(const [name,wr,wh,rr,rb,rh] of [['Cay hut',2.35,2.6,3.45,2.7,1.9],['Cay hut home',2.2,2.5,2.95,2.6,1.8],['Summit hut',2.3,2.3,3.05,2.43,1.8]])for(const seed of [1,8.4,213.7]){
  const w=H.hutWall(wr,wh,seed,low),r=H.thatchRoof(rr,rh,seed,low,{r:wr,y:wh-rb});r.geo.translate(0,rb,0);const F=soup([w.geo,r.geo]);let holes=0,seen=0;
  for(let a=0;a<12;a++)for(const [d,y] of [[wr+.2,1.5],[wr+.6,.5],[rr+.3,1.5],[rr+3,1.6]]){const o=[Math.sin(a*.5236+seed)*d,y,Math.cos(a*.5236+seed)*d];
   for(let i=0;i<70;i++){const u=.02+.93*((i+.5)/70),q=i*2.39996+a,l=Math.sqrt(1-u*u),s=first(F,o,[Math.cos(q)*l,u,Math.sin(q)*l],14);if(s)seen++;if(s<0)holes++;}}
  ok(seen>400&&holes===0,`${name}${low?' (low detail)':''} seed ${seed}: ${holes} of ${seen} looks go through the roof or over the wall`);}
 // the two builders pass their wall in, so the eave of every hut on the islands is closed
 for(const f of ['lib/town/coralCayWorld.ts','lib/town/summitIsleWorld.ts'])for(const m of fs.readFileSync(path.join(base,f),'utf8').matchAll(/thatchRoof\(([^;]*?)\);/g))ok(/\{r:[^}]+y:[^}]+\}\s*$/.test(m[1]),f+': a thatched roof without its wall (open eave): '+m[1]);
 // 2 ------------------------------------------------------------------------------------------------------------------ soft wall runs
 const {puffRun}=load(path.join(base,'lib/graphics/softBox.ts'));
 for(const [name,pts,o] of [['sea wall',[[0,0],[7,0],[14,1.5],[26,1.5]],{half:.33,lip:.12,capH:.22,dome:.05,belly:.03}],['gate pier',[[0,0],[1.1,0]],{half:.5,lip:.12,capH:.22,dome:.05,belly:.03,ends:[true,true]}],['the other way',[[9,2],[0,0]],{half:.33,lip:.1,capH:.2}]]){
  const F=soup(puffRun(pts.map(([x,z])=>({x,z,top:1.1,foot:-.3})),o).map(p=>p.geo.clone().translate(p.cx,0,p.cz)));let holes=0,seen=0;
  for(const [e,n] of [[0,1],[pts.length-1,pts.length-2]]){const [ex,ez]=pts[e],l=Math.hypot(ex-pts[n][0],ez-pts[n][1]),dx=(ex-pts[n][0])/l,dz=(ez-pts[n][1])/l;
   for(const s of [-1.2,-.4,0,.4,1.2])for(const y of [.4,1.6]){const p=[ex+dx*1.5-dz*s,y,ez+dz*1.5+dx*s];
    for(let i=0;i<60;i++){const ty=-.25+1.4*((i*.618)%1),q=(i/60-.5)*1.1,d=[ex-dz*q-p[0],ty-p[1],ez+dx*q-p[2]],k=Math.hypot(...d),h=first(F,p,d.map(v=>v/k),20);if(h)seen++;if(h<0)holes++;}}}
  ok(seen>300&&holes===0,`${name}: ${holes} of ${seen} looks at its ends go into the hollow wall`);}
 // 3 ------------------------------------------------------------------------- the huts' timber and small windows (hutTrim): nothing loose, no backs
 for(const [name,R,o] of [['Cay hut home',2.2,{y0:-.3,y1:2.47,ring:2.08,ports:[[Math.PI,1.5],[-Math.PI*.62,1.5]]}],['Summit hut',2.3,{y0:0,y1:2.27,ring:1.9,ports:[[Math.PI*.5,1.45],[Math.PI,1.45],[-Math.PI*.5,1.45]]}]]){
  const parts=H.hutTrim(R,o),F=soup(parts.map(p=>p.geo)),tris=F.length/9;ok(tris>60&&tris<900,`${name}: the timber trim has ${tris} triangles`);
  // every piece starts at the wall (a flat pane's corners stand 2 cm off the round wall; exact distances: tests/look-homes.cjs)
  for(const p of parts){const q=p.geo.getAttribute('position');let near=1e9;for(let i=0;i<q.count;i++)near=Math.min(near,Math.hypot(q.getX(i),q.getZ(i))-R);ok(near<.03,`${name}: a piece of trim hangs ${(near*100).toFixed(1)} cm off the wall`);}}
 // 4 ------------------------------------------------------------------------------------------------- soft boxes without an underside reach their foot
 const SB=load(path.join(base,'lib/graphics/softBox.ts'));
 for(const [w,h,d] of [[1,1,1],[4,.32,4],[.5,1.6,.5],[6,.5,1.2]]){const g=SB.softBoxGeometry(w,h,d,{openBottom:true,puff:w>3?0:1}),q=g.getAttribute('position'),ix=g.index?[...g.index.array]:[...Array(q.count).keys()],key=i=>[q.getX(i),q.getY(i),q.getZ(i)].map(v=>Math.round(v*1e4)).join(),edges=new Map();let lo=1e9;
  for(let i=0;i<q.count;i++)lo=Math.min(lo,q.getY(i));ok(Math.abs(lo+h/2)<.002,`open soft box ${w}x${h}x${d} ends ${((lo+h/2)*100).toFixed(1)} cm over its foot`);
  for(let k=0;k<ix.length;k+=3){const c=[0,1,2].map(j=>key(ix[k+j]));if(new Set(c).size<3)continue;for(let j=0;j<3;j++){const e=[c[j],c[(j+1)%3]].sort().join('|');edges.set(e,(edges.get(e)||0)+1);}}
  // the only open edges are the rim at the foot
  let open=0;for(const [e,n] of edges)if(n===1&&!e.split('|').every(v=>Math.abs(+v.split(',')[1]/1e4+h/2)<.003))open++;ok(open===0,`open soft box ${w}x${h}x${d}: ${open} open edges above its foot`);}
 // 5 ------------------------------------------------------------------------------------------------- a one-storey cottage's front windows are windows
 {const src=fs.readFileSync(path.join(base,'lib/town/comicFacades.ts'),'utf8'),m=src.match(/low\?\.9:1\.1,[^;]*?low\?Math\.max\((\.\d+),yF-/);ok(m&&+m[1]>=.6,'the low cottage front has windows of at least 60 cm (they were 15 cm slits)');}
 console.log('look-gaps: '+checks+' checks passed');
})().catch(e=>{console.error(e.message||e);process.exit(1);});
