#!/usr/bin/env node
// ROUND4 T1 (ROUND4-SPEC (i) R1 / R2; round4-audit: 21 live coplanar fights, almost all indoors): the ALL-MESH coplanar sweep of the
// switch-on world (`?look=comic&lag_stadium2=1`, built once in Node). Every drawn triangle near the bowl (incl. the ring's concourse
// mesh, which the game hides until the camera is in the ring, and the concourse sign atlas from concourseArrays) is bucketed by facing;
// two faces of DIFFERENT colour facing the same way whose planes are closer than EPS with > 40 cm2 overlap = a fight (R1: 3 mm walls;
// R2: up-facing floors 5 mm indoors / 15 mm under open sky). Listed by piece (mesh + the entrance quad's kind) + colours + point.
// SCOPE (Q1, the interior): FAILS on pairs that touch the ring / halls / gates / tunnels / mid meshes (stadium2-entrances, stadium2-concourse,
// its signs; corners.ts' pieces meet them there). Pairs of the bowl's own merged meshes inside the interior (behind the lower deck's back,
// under the upper soffit; the corner tunnels) and everything else in the stadium box are REPORTED (other packages' files); `--all` fails
// on them too (the merge build).
// Skip list by RULE only: both faces transparent with depthWrite off (ground shadows).
// Run: node tests/stadium2-coplanar-all.cjs [--all] [--top=N]
const path=require('path');const base=path.resolve(__dirname,'..');
const ALL=process.argv.includes('--all'),TOP=+((process.argv.find(a=>a.startsWith('--top='))||'').slice(6)||40);
const EPS_WALL=.003,EPS_FLOOR_IN=.005,EPS_SKY=.015,MINA=.004;
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,+(process.env.MSG||8000)));}};
(async()=>{const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),T=on.T,scene=on.scene,L=on.L;scene.updateMatrixWorld(true);
 const LY=L('lib/town/stadium2/layout.ts'),IV=L('lib/town/stadium2/interiorView.ts'),EN=L('lib/town/stadium2/entrances.ts'),CO=L('lib/town/stadium2/concourse.ts'),P=LY.s2Params(),B=P.baseY;
 const LBk=LY.sideDepths(LY.sideById('east')).lowerBack-LY.sideById('east').inner,vc=P.corner.vomCeil;
 const near=(x,z)=>LY.inS2Bowl(x,z,-12);
 const interior=(x,y,z)=>{if(y<B-.2||y>B+P.upper.soffit+.05)return false;if(!LY.inS2Bowl(x,z,.3))return false;const r=IV.ringAt(x,z);if(r.d>LBk-3)return true;return !!r.q&&y<B+vc+.05;};
 /* R2 indoor floors (5 mm; the spec's item 11 stack: ring / hall / passage / tunnel floors 4.26, overlays +5 mm): the ground floor inside the bowl's
    footprint and the mid concourse floor (under the upper soffit) */
 const indoorFloor=(x,y,z)=>LY.inS2Bowl(x,z,.3)&&(y<B+.2||interior(x,y,z));
 const OWN=new Set(['stadium2-entrances','stadium2-concourse','stadium2-concourse-signs']);
 const tris=[],meshes=[];const v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],im=new T.Matrix4(),wm=new T.Matrix4();
 const kinds=EN.entranceQuads().map(q=>q.kind+':'+q.gate);
 const add=(mi,P9,c,trans)=>{const [ax,ay,az,bx,by,bz,cx,cy,cz]=P9,e1x=bx-ax,e1y=by-ay,e1z=bz-az,e2x=cx-ax,e2y=cy-ay,e2z=cz-az;let nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x;const l=Math.hypot(nx,ny,nz);if(l<2*MINA)return;nx/=l;ny/=l;nz/=l;
  tris.push({mi,c,n:[nx,ny,nz],d:nx*ax+ny*ay+nz*az,p:P9,trans,k:null});};
 scene.traverse(m=>{if(!m.isMesh||m.isSkinnedMesh)return;const forced=m.name==='stadium2-concourse';/* the ring's dress: hidden until the camera is in the ring */
  for(let q=m;q;q=q.parent)if(q.visible===false&&!(forced&&q===m))return;const g=m.geometry,pos=g&&g.attributes.position;if(!pos)return;const mat=Array.isArray(m.material)?m.material[0]:m.material;if(!mat||mat.visible===false||mat.colorWrite===false)return;
  const nm=m.name||'?',mi=meshes.length;meshes.push({nm});const col=g.attributes.color,ix=g.index,n=m.isInstancedMesh?m.count:1,cnt=ix?ix.count:pos.count,mc=mat.color||{r:1,g:1,b:1},trans=!!mat.transparent&&mat.depthWrite===false;
  for(let k=0;k<n;k++){if(m.isInstancedMesh){m.getMatrixAt(k,im);wm.multiplyMatrices(m.matrixWorld,im);}else wm.copy(m.matrixWorld);
   for(let i=0;i+2<cnt;i+=3){const I=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);for(let j=0;j<3;j++)v[j].fromBufferAttribute(pos,I[j]).applyMatrix4(wm);if(!near((v[0].x+v[1].x+v[2].x)/3,(v[0].z+v[1].z+v[2].z)/3))continue;
    let c;if(mat.map)c='map:'+(mat.name||'tex');else{const r=col?col.getX(I[0])*mc.r:mc.r,gg=col?col.getY(I[0])*mc.g:mc.g,b=col?col.getZ(I[0])*mc.b:mc.b;c='#'+[r,gg,b].map(x=>Math.round(Math.min(1,Math.sqrt(Math.max(0,x)))*255).toString(16).padStart(2,'0')).join('');}
    const before=tris.length;add(mi,[v[0].x,v[0].y,v[0].z,v[1].x,v[1].y,v[1].z,v[2].x,v[2].y,v[2].z],c,trans);if(tris.length>before&&nm==='stadium2-entrances')tris[tris.length-1].k=kinds[Math.floor(i/6)]||null;}}});
 /* the concourse's sign atlas (built in the browser only, from these same arrays) */
 {const A=CO.concourseArrays().atlas.pos,mi=meshes.length;meshes.push({nm:'stadium2-concourse-signs'});for(let i=0;i+8<A.length;i+=9)add(mi,A.slice(i,i+9),'map:s2-concourse-signs',false);}
 const names={};for(const t of tris){const nm=meshes[t.mi].nm;names[nm]=(names[nm]||0)+1;}
 console.log('     '+tris.length+' triangles near the bowl; concourse '+(names['stadium2-concourse']||0)+', signs '+(names['stadium2-concourse-signs']||0)+', entrances '+(names['stadium2-entrances']||0));
 // pairs: bucket by quantised normal (two offsets), sweep by plane distance, clip the two triangles in the dominant plane
 const proj=(t,ax)=>{const p=t.p,o=[];for(let j=0;j<3;j++){const x=p[j*3],y=p[j*3+1],z=p[j*3+2];o.push(ax===0?[y,z]:ax===1?[x,z]:[x,y]);}return o;};
 const area2=q=>{let a=0;for(let i=0;i<q.length;i++){const [x0,y0]=q[i],[x1,y1]=q[(i+1)%q.length];a+=x0*y1-x1*y0;}return a/2;};
 function clip(A,Bq){let out=A;if(area2(Bq)<0)Bq=[Bq[0],Bq[2],Bq[1]];for(let i=0;i<3&&out.length;i++){const [ax,ay]=Bq[i],[bx,by]=Bq[(i+1)%3],inp=out;out=[];const side=p=>(bx-ax)*(p[1]-ay)-(by-ay)*(p[0]-ax);
   for(let j=0;j<inp.length;j++){const Pp=inp[j],Q=inp[(j+1)%inp.length],sp=side(Pp),sq=side(Q);if(sp>=0)out.push(Pp);if((sp>=0)!==(sq>=0)){const t=sp/(sp-sq);out.push([Pp[0]+(Q[0]-Pp[0])*t,Pp[1]+(Q[1]-Pp[1])*t]);}}}return out;}
 const groups=new Map(),seen=new Set(),TOLMAX=EPS_SKY;
 // open sky over an up-facing point: no triangle of the gathered set above it within 60 m (a coarse 2 m grid of covering faces)
 const cover=new Map();for(const t of tris){if(t.trans)continue;const p=t.p,x0=Math.min(p[0],p[3],p[6]),x1=Math.max(p[0],p[3],p[6]),z0=Math.min(p[2],p[5],p[8]),z1=Math.max(p[2],p[5],p[8]),y=Math.max(p[1],p[4],p[7]);if(x1-x0>40||z1-z0>40)continue;
  for(let gx=Math.floor(x0/2);gx<=Math.floor(x1/2);gx++)for(let gz=Math.floor(z0/2);gz<=Math.floor(z1/2);gz++){const k=gx+':'+gz;const c=cover.get(k);if(c===undefined||c<y)cover.set(k,y);}}
 const sky=(x,y,z)=>{const c=cover.get(Math.floor(x/2)+':'+Math.floor(z/2));return c===undefined||c<y+.5;};
 for(const off of [0,.5]){const Bk=new Map();tris.forEach((t,i)=>{const k=[0,1,2].map(j=>Math.round(t.n[j]*10+off)).join(',');let b=Bk.get(k);if(!b)Bk.set(k,b=[]);b.push(i);});
  for(const b of Bk.values()){if(b.length<2)continue;const n0=tris[b[0]].n,ax=Math.abs(n0[0])>Math.abs(n0[1])?(Math.abs(n0[0])>Math.abs(n0[2])?0:2):(Math.abs(n0[1])>Math.abs(n0[2])?1:2);
   const E=b.map(i=>{const q=proj(tris[i],ax);return {i,q,x0:Math.min(q[0][0],q[1][0],q[2][0]),x1:Math.max(q[0][0],q[1][0],q[2][0]),y0:Math.min(q[0][1],q[1][1],q[2][1]),y1:Math.max(q[0][1],q[1][1],q[2][1]),d:tris[i].d};}).sort((a,b)=>a.d-b.d);
   for(let a=0;a<E.length;a++){const ea=E[a],ta=tris[ea.i];for(let c=a+1;c<E.length&&E[c].d-ea.d<=TOLMAX+.02;c++){const eb=E[c],tb=tris[eb.i];if(ta.c===tb.c)continue;if(ta.trans&&tb.trans)continue;
     if(eb.x0>=ea.x1||eb.x1<=ea.x0||eb.y0>=ea.y1||eb.y1<=ea.y0)continue;const dot=ta.n[0]*tb.n[0]+ta.n[1]*tb.n[1]+ta.n[2]*tb.n[2];if(dot<.99985)continue;
     const cb=[(tb.p[0]+tb.p[3]+tb.p[6])/3,(tb.p[1]+tb.p[4]+tb.p[7])/3,(tb.p[2]+tb.p[5]+tb.p[8])/3],gap=ta.n[0]*cb[0]+ta.n[1]*cb[1]+ta.n[2]*cb[2]-ta.d;if(Math.abs(gap)>TOLMAX)continue;
     const pk=ea.i<eb.i?ea.i+':'+eb.i:eb.i+':'+ea.i;if(seen.has(pk))continue;const poly=clip(ea.q,eb.q);if(poly.length<3)continue;const scale=Math.abs(n0[ax])||1,ar=Math.abs(area2(poly))/scale;if(ar<MINA)continue;seen.add(pk);
     let px=0,py=0;for(const q of poly){px+=q[0];py+=q[1];}px/=poly.length;py/=poly.length;const o=[0,0,0],ai=[0,1,2].filter(j=>j!==ax);o[ai[0]]=px;o[ai[1]]=py;o[ax]=(ta.d-ta.n[ai[0]]*px-ta.n[ai[1]]*py)/ta.n[ax];
     const up=ta.n[1]>.9,eps=up?(indoorFloor(o[0],o[1],o[2])||!sky(o[0],o[1],o[2])?EPS_FLOOR_IN:EPS_SKY):EPS_WALL;if(Math.abs(gap)>=eps-1e-6)continue;
     const nA=meshes[ta.mi].nm,nB=meshes[tb.mi].nm,mine=OWN.has(nA)||OWN.has(nB),inn=!mine&&nA.startsWith('stadium2-')&&nB.startsWith('stadium2-')&&interior(o[0],o[1],o[2]);
     const pa=nA+(ta.k?'['+ta.k+']':''),pb=nB+(tb.k?'['+tb.k+']':''),lo=gap>=0?[pa,ta.c,pb,tb.c]:[pb,tb.c,pa,ta.c],mm=Math.round(Math.abs(gap)*1000);
     const gk=lo.join('|')+'|'+mm+'|'+ta.n.map(x=>Math.round(x)).join('');let g=groups.get(gk);if(!g)groups.set(gk,g={lo,mm,eps:eps*1000,n:ta.n.map(x=>+x.toFixed(2)),area:0,pairs:0,mine:false,inn:false,at:[]});
     g.area+=ar;g.pairs++;if(mine)g.mine=true;if(inn)g.inn=true;if(g.at.length<3&&!g.at.some(q=>Math.hypot(q[0]-o[0],q[2]-o[2])<6))g.at.push(o.map(x=>+x.toFixed(2)));}}}}
 const G=[...groups.values()].sort((a,b)=>b.area-a.area),line=g=>`${g.mm}mm(<${g.eps}) ${g.area.toFixed(2)}m2 x${g.pairs} n${g.n} | ${g.lo[0]} ${g.lo[1]} UNDER ${g.lo[2]} ${g.lo[3]} | at ${JSON.stringify(g.at)}`;
 const mine=G.filter(g=>g.mine),inner=G.filter(g=>!g.mine&&g.inn),rest=G.filter(g=>!g.mine&&!g.inn);
 await ok(`R1 / R2 interior (ring, halls, gates, tunnels, mid): no two faces of different colour facing one way within 3 mm (walls) / 5 mm (indoor floors) / 15 mm (floors under open sky), overlap > 40 cm2`,()=>{
  if(mine.length)throw new Error(mine.length+' groups ('+mine.reduce((a,g)=>a+g.pairs,0)+' pairs, '+mine.reduce((a,g)=>a+g.area,0).toFixed(2)+' m2):\n  '+mine.slice(0,TOP).map(line).join('\n  '));});
 console.log('     interior pairs in the bowl / stands / store-front meshes (parts.ts, standsParts.ts, storeFronts.ts: other packages; FAIL with --all): '+inner.length+' groups');for(const g of inner.slice(0,ALL?TOP:20))console.log('       '+line(g));
 console.log('     other packages (stadium box, reported'+(ALL?', FAILS with --all':'')+'): '+rest.length+' groups, '+rest.reduce((a,g)=>a+g.area,0).toFixed(1)+' m2');for(const g of rest.slice(0,ALL?TOP:8))console.log('       '+line(g));
 if(ALL)await ok('R1 / R2 whole stadium box (--all)',()=>{if(rest.length+inner.length)throw new Error((rest.length+inner.length)+' groups');});
 console.log(failed?`\n${failed} failed`:'\nall ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
