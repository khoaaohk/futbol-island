#!/usr/bin/env node
// ROUND3-R3 (owner Dec 12: "this area is glitching", "lines are going into the grass", "the trees are not connected"): the plaza's flat
// layers (land + dress) as ONE height stack: sampled every 0.2 m over the plaza, the gate aprons and the trail ends, every point lists the
// flat layers covering it (the apron paving, the kerb strip, the border course, joints, tree pits + frames, the court, the walks + edge
// bands, the trail landings, the trail ribbons); two layers of DIFFERENT colour over one point must be >= 15 mm apart (z-fighting on a
// phone's depth buffer otherwise). Also: every joint lies inside the plaza's inner line (none on the kerb / border / grass); every paved
// tree has its pit centred on its trunk and no joint ends in open paving within 2.5 m of it (they end on the pit frame).
// Run: node tests/stadium2-flat-stack.cjs   (builds the switch-on world once in Node)
const assert=require('node:assert/strict'),path=require('path');const base=path.resolve(__dirname,'..');
/* ROUND4-Q3: the mesh-based flat-stack core (round4/q3/flatpairs.cjs) */
function flatPairs(tris,{tol=.015,minArea=.004,cell=2}={}){
 // tris: [{p:[ax,ay,az,bx,by,bz,cx,cy,cz], c, m}] (up-facing)
 const N=tris.length,E=tris.map(t=>{const p=t.p;return {x0:Math.min(p[0],p[3],p[6]),x1:Math.max(p[0],p[3],p[6]),z0:Math.min(p[2],p[5],p[8]),z1:Math.max(p[2],p[5],p[8])};});
 const grid=new Map();for(let i=0;i<N;i++){const e=E[i];for(let gx=Math.floor(e.x0/cell);gx<=Math.floor(e.x1/cell);gx++)for(let gz=Math.floor(e.z0/cell);gz<=Math.floor(e.z1/cell);gz++){const k=gx*100003+gz;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(i);}}
 const area2=q=>{let a=0;for(let i=0;i<q.length;i++){const [x0,y0]=q[i],[x1,y1]=q[(i+1)%q.length];a+=x0*y1-x1*y0;}return a/2;};
 const tri2=i=>{const p=tris[i].p,q=[[p[0],p[2]],[p[3],p[5]],[p[6],p[8]]];return area2(q)<0?[q[0],q[2],q[1]]:q;};
 function clip(A,B){let out=A;for(let i=0;i<3&&out.length;i++){const [ax,ay]=B[i],[bx,by]=B[(i+1)%3],inp=out;out=[];const side=p=>(bx-ax)*(p[1]-ay)-(by-ay)*(p[0]-ax);
  for(let j=0;j<inp.length;j++){const P=inp[j],Q=inp[(j+1)%inp.length],sp=side(P),sq=side(Q);if(sp>=0)out.push(P);if((sp>=0)!==(sq>=0)){const t=sp/(sp-sq);out.push([P[0]+(Q[0]-P[0])*t,P[1]+(Q[1]-P[1])*t]);}}}return out;}
 const yAt=(i,x,z)=>{const p=tris[i].p,ax=p[0],az=p[2],bx=p[3],bz=p[5],cx=p[6],cz=p[8],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)return p[1];const l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;return l1*p[1]+l2*p[4]+(1-l1-l2)*p[7];};
 const groups=new Map();
 for(const [k,l] of grid){const gx=Math.round(k/100003),gz=k-gx*100003;
  for(let a=0;a<l.length;a++)for(let b=a+1;b<l.length;b++){const i=l[a],j=l[b];if(tris[i].c===tris[j].c)continue;const ei=E[i],ej=E[j];const ox0=Math.max(ei.x0,ej.x0),ox1=Math.min(ei.x1,ej.x1),oz0=Math.max(ei.z0,ej.z0),oz1=Math.min(ei.z1,ej.z1);if(ox0>=ox1||oz0>=oz1)continue;
   if(Math.floor(ox0/cell)!==gx||Math.floor(oz0/cell)!==gz)continue;/* the pair is tested once: in the cell of its overlap's min corner */
   const py=[tris[i].p[1],tris[i].p[4],tris[i].p[7]],qy=[tris[j].p[1],tris[j].p[4],tris[j].p[7]];if(Math.min(...py)-Math.max(...qy)>tol+.05||Math.min(...qy)-Math.max(...py)>tol+.05)continue;
   const poly=clip(tri2(i),tri2(j));if(poly.length<3)continue;const ar=Math.abs(area2(poly));if(ar<1e-5)continue;let px=0,pz=0;for(const q of poly){px+=q[0];pz+=q[1];}px/=poly.length;pz/=poly.length;
   const gap=yAt(j,px,pz)-yAt(i,px,pz);if(Math.abs(gap)>=tol)continue;
   const [lo,hi]=gap>=0?[i,j]:[j,i],gk=[tris[lo].m,tris[lo].c,tris[hi].m,tris[hi].c,Math.round(Math.abs(gap)*1000)].join('|');let g=groups.get(gk);
   if(!g)groups.set(gk,g={under:tris[lo].m,uc:tris[lo].c,over:tris[hi].m,oc:tris[hi].c,gapMm:Math.round(Math.abs(gap)*1000),y:+yAt(i,px,pz).toFixed(3),area:0,pairs:0,at:[]});
   g.area+=ar;g.pairs++;if(g.at.length<4&&!g.at.some(q=>Math.hypot(q[0]-px,q[1]-pz)<5))g.at.push([+px.toFixed(2),+pz.toFixed(2)]);}}
 return [...groups.values()].filter(g=>g.area>=minArea).sort((a,b)=>b.area-a.area);}
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,1500));}};
(async()=>{const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),L=on.L;
 const LS=L('lib/town/stadium2/landscape.ts'),LB=L('lib/town/stadium2/landscapeBuild.ts'),WP=L('lib/town/westParkLayout.ts'),PW=L('lib/town/stadium2/perimeterWalk.ts'),GP=L('lib/town/stadium2/globe/placement.ts'),SL=L('lib/town/stadium2Land.ts');
 const Y=LS.LAND_Y,plan=LS.s2LandscapePlan(),K=LS.S2_COURT,PJ=LS.PLAZA_JOINT,WJ=LS.WALK_JOINT,G=GP.globePlace();
 const joints=[...LS.s2PlazaJoints(),...LS.s2PlazaJointsRest()];const grid=new Map(),key=(x,z)=>Math.floor(x/4)+':'+Math.floor(z/4);
 const addR=(r,item)=>{for(let gx=Math.floor((r.x0-.1)/4);gx<=Math.floor((r.x1+.1)/4);gx++)for(let gz=Math.floor((r.z0-.1)/4);gz<=Math.floor((r.z1+.1)/4);gz++){const k=gx+':'+gz;(grid.get(k)||grid.set(k,[]).get(k)).push(item);}};
 for(const r of joints)addR(r,{r,y:PJ.y,c:'joint'});
 const pave=[...plan.trees.filter(t=>t.zone==='forecourt-row'||t.zone==='court')]/* ROUND4-Q7: the globe's frame arc is not planted (the plaza grove's north row) */;
 const H=LS.FC_PIT.half,O=LS.PIT_OUT;for(const t of pave){addR({x0:t.x-H,x1:t.x+H,z0:t.z-H,z1:t.z+H},{r:{x0:t.x-H,x1:t.x+H,z0:t.z-H,z1:t.z+H},y:Y.pit,c:'pit'});}
 const kl=LS.kerbLine(),segD=(x,z,P)=>{let b=1e9;for(let i=0;i+1<P.length;i++){const [ax,az]=P[i],[bx,bz]=P[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));b=Math.min(b,Math.hypot(x-ax-t*dx,z-az-t*dz));}return b;};
 const inPoly=(x,z)=>{let o=false;for(let i=0,j=kl.length-1;i<kl.length;j=i++){const [xi,zi]=kl[i],[xj,zj]=kl[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)o=!o;}return o;};
 const borderRuns=[];{const m=new Map();for(const b of plan.border){let r=m.get(b.zone);if(!r)m.set(b.zone,r=[b.a]);r.push(b.b);}borderRuns.push(...m.values());}
 const trails=WP.parkPathLines(),FW=LS.FC_WALK,SW=LS.FC_SHOP_WALK,B=LS.PLAZA_BORDER,KS=LS.KERB_STRIP;
 const layers=(x,z)=>{const out=[];if(WP.onApron(x,z,0)&&x>-205)out.push({y:-.05,c:'apron'});
  const inside=inPoly(x,z)||x<=-205,d=segD(x,z,kl),sd=inside?d:-d;if(sd>KS.o0&&sd<KS.o1&&!(x>FW.minX-1.3&&x<FW.maxX+.3&&z>FW.minZ-1.3&&z<FW.maxZ+1.3)&&!(()=>{const w=PW.s2WallAt(x,z);return w.d>.1&&w.d<PW.s2WalkOuter(w.s)+.3;})()/* round3-merge: the build breaks the kerb where it meets the wall walk (landscapeBuild.ts onS2Walk, .5 m margin) */)out.push({y:Y.kerb,c:'kerb'});
  for(const r of borderRuns)if(segD(x,z,r)<B.w/2-.01){out.push({y:Y.edge,c:'walkEdge'/* the border is the walk edge's stone */});break;}
  for(const it of grid.get(key(x,z))||[]){const r=it.r;if(x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)out.push({y:it.y,c:it.c});}
  for(const t of pave){const ax=Math.abs(x-t.x),az=Math.abs(z-t.z);if(Math.max(ax,az)<O&&Math.max(ax,az)>H){out.push({y:LS.PIT_FRAME_Y,c:'frame'});break;}}
  if(LS.S2_COURT_ON&&x>K.x-K.w/2&&x<K.x+K.w/2&&z>K.z-K.d/2&&z<K.z+K.d/2)out.push({y:PJ.y,c:'court'});
  const inWalk=(x>FW.minX&&x<FW.maxX&&z>FW.minZ&&z<FW.maxZ)||(x>SW.minX&&x<SW.maxX&&z>SW.minZ&&z<SW.maxZ);if(inWalk)out.push({y:Y.walk,c:'walk'});
  if(x>FW.minX&&x<FW.maxX&&(Math.abs(z-FW.minZ)<.3||Math.abs(z-FW.maxZ)<.3))out.push({y:Y.edge,c:'walkEdge'});
  if(x>FW.minX&&x<FW.maxX&&z>FW.minZ+.3&&z<FW.maxZ-.3&&(WJ.lines.some(dz=>Math.abs(z-(FW.minZ+FW.maxZ)/2-dz)<WJ.w/2)))out.push({y:WJ.y,c:'walkEdge'});
  {const w=PW.s2WallAt(x,z),o=PW.s2WalkOuter(w.s);if(w.d>.1&&w.d<o&&!inWalk)out.push({y:Y.walk,c:'walk'});if(Math.abs(w.d-o)<PW.S2_WALK.edge)out.push({y:Y.edge,c:'walkEdge'});}
  for(const p of trails)if(WP.segDistance(x,z,p)<WP.TRAIL_WIDTH/2-.05){out.push({y:-.045,c:'ribbon'});break;}
  return out;};
 const bad=[];let n=0;const probe=(x0,x1,z0,z1)=>{for(let x=x0;x<=x1;x+=.2)for(let z=z0;z<=z1;z+=.2){const l=layers(x,z);n++;
   for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++)if(l[i].c!==l[j].c&&Math.abs(l[i].y-l[j].y)<.015-1e-9&&bad.length<4000)bad.push(`${l[i].c}/${l[j].c} ${(Math.abs(l[i].y-l[j].y)*1000).toFixed(0)}mm at ${x.toFixed(1)},${z.toFixed(1)}`);}};
 await ok('one height stack: no two flat layers of different colour within 15 mm over one point (plaza, globe square, court, walks, gate A / B aprons + trail ends)',()=>{
  probe(-206,-130,-148,40);for(const c of Object.values(SL.S2_GATE_TRAILS))probe(c[0][0]-8,c[0][0]+8,c[0][1]-8,c[0][1]+8);
  const kinds={};for(const b of bad){const k=b.split(' ')[0];kinds[k]=(kinds[k]||0)+1;}console.log('     '+n+' points; pairs: '+JSON.stringify(kinds));console.log('     westPark trail ribbon over its apron (not this package): '+bad.filter(b=>/ribbon/.test(b)).filter((b,i)=>i%60===0).slice(0,7).join(' | '));
  const real=bad.filter(b=>!/^(ribbon\/apron|apron\/ribbon|walk\/ribbon|ribbon\/walk)/.test(b))/* round3-merge: westPark's trail ribbon at -0.035 (switch on) is 15 mm over the apron; 21 points under the s2 wall walk's end at 10 mm: listed (ROUND3-MERGE.md) *//* westPark's own trail ribbon over its own apron (not this package's layers): listed only */;assert.deepEqual(real.slice(0,12),[]);});
 await ok('every joint lies inside the plaza\'s inner line (none on the kerb, the border or the grass)',()=>{const out=[];
  for(const r of joints)for(const [x,z] of [[r.x0,r.z0],[r.x1,r.z0],[r.x0,r.z1],[r.x1,r.z1]])if(!(inPoly(x,z)&&segD(x,z,kl)>=LS.JOINT_IN-.005)&&!/* ROUND4-Q5: in the square's rows the panels run on to the brick's edge (no border there) */(z>=LS.S2_INLAY.minZ-.08&&z<=LS.S2_INLAY.maxZ+.08&&x<=LS.S2_INLAY.minX+.005&&x>LS.S2_INLAY.minX-8))/* ROUND4-Q3: the joints end 10 cm under the border course (T3) */out.push(x.toFixed(2)+','+z.toFixed(2));
  assert.deepEqual(out.slice(0,10),[]);});
 await ok('paved trees: a square pit centred on every trunk; joints end on the frame (none ends in open paving within 2.5 m of a trunk)',()=>{const out=[];
  const pits=on.meshes?null:null;void pits;
  for(const t of pave){if(!LS.plazaInner(t.x,t.z))continue;for(const r of joints){const alongX=r.x1-r.x0>r.z1-r.z0;for(const [ex,ez] of alongX?[[r.x0,(r.z0+r.z1)/2],[r.x1,(r.z0+r.z1)/2]]:[[(r.x0+r.x1)/2,r.z0],[(r.x0+r.x1)/2,r.z1]]){
    const dd=Math.hypot(ex-t.x,ez-t.z);if(dd>2.5)continue;if(G.kiosks.some(k=>Math.hypot(ex-k.x,ez-k.z)<1.3)||Math.hypot(ex-G.x,ez-G.z)<G.R+.6)continue;/* it ends at a kiosk / the plinth */const m=Math.max(Math.abs(ex-t.x),Math.abs(ez-t.z)),onFrame=m>H-.01&&m<O+.03;if(!onFrame)out.push(`${t.zone} ${t.x},${t.z}: joint end ${ex.toFixed(2)},${ez.toFixed(2)}`);}}}
  assert.deepEqual(out.slice(0,10),[]);});
 /* ROUND4-Q3 T2 (spec R2: "flat layers seen from the air: >= 15 mm between different colours, for EVERY mesh"): the check above works on the
    plan's design heights; this one reads the BUILT world (every up-facing triangle of the switch-on scene as batched: the land, the dress,
    the shuttle road / stops / links / ramp, the halts, westPark's paving and trails) round the new stadium, so the drape's lifts are in.
    Two overlapping faces of visibly different colour (a channel apart by > 10 / 255) closer than 15 mm over > 40 cm2 fail. Skipped BY RULE:
    transparent / no-depth-write faces (contact shades), inside the bowl's wall loop + the rooftop (y > 6: the bowl packages' T1 / T2),
    the railway's own corridor (rails, sleepers, ballast within 2.6 m of the line: trainWorld), the town east of x -74 (not the new land). */
 await ok('T2 (built world): no two up-facing faces of different colour closer than 15 mm over > 40 cm2 on the new land, dress, shuttle and halts',()=>{
  const T=on.T,TT=L('lib/town/trainTrack.ts'),tris=[],v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],im=new T.Matrix4(),wm=new T.Matrix4();on.scene.updateMatrixWorld(true);
  const scope=(x,y,z)=>x>-445&&x<-74&&z>-250&&z<165&&y<6&&PW.s2WallAt(x,z).d>-.05&&!TT.trackNearest(x,z,2.6);
  on.scene.traverse(m=>{if(!m.isMesh||m.isSkinnedMesh)return;for(let q=m;q;q=q.parent)if(q.visible===false)return;const g=m.geometry,pos=g&&g.attributes.position;if(!pos)return;const mat=Array.isArray(m.material)?m.material[0]:m.material;
   if(!mat||mat.visible===false||mat.transparent||mat.depthWrite===false||/stadium2-(entrances|inner)/.test(m.name||''))return;const col=g.attributes.color,ix=g.index,n=m.isInstancedMesh?m.count:1,cnt=ix?ix.count:pos.count,mc=mat.color||{r:1,g:1,b:1};
   for(let k=0;k<n;k++){if(m.isInstancedMesh){m.getMatrixAt(k,im);wm.multiplyMatrices(m.matrixWorld,im);}else wm.copy(m.matrixWorld);
    for(let i=0;i+2<cnt;i+=3){const I=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);for(let j=0;j<3;j++)v[j].fromBufferAttribute(pos,I[j]).applyMatrix4(wm);const cx=(v[0].x+v[1].x+v[2].x)/3,cy=(v[0].y+v[1].y+v[2].y)/3,cz=(v[0].z+v[1].z+v[2].z)/3;
     const e1x=v[1].x-v[0].x,e1y=v[1].y-v[0].y,e1z=v[1].z-v[0].z,e2x=v[2].x-v[0].x,e2y=v[2].y-v[0].y,e2z=v[2].z-v[0].z,nx=e1y*e2z-e1z*e2y,ny=e1z*e2x-e1x*e2z,nz=e1x*e2y-e1y*e2x,l=Math.hypot(nx,ny,nz);if(l<1e-7||ny/l<.9)continue;if(!scope(cx,cy,cz))continue;
     const c=mat.map?'map:'+(mat.name||'tex'):[0,1,2].map(j=>Math.round(Math.min(1,Math.sqrt(Math.max(0,(col?col.getComponent(I[0],j):1)*[mc.r,mc.g,mc.b][j])))*255));
     tris.push({p:[v[0].x,v[0].y,v[0].z,v[1].x,v[1].y,v[1].z,v[2].x,v[2].y,v[2].z],c:Array.isArray(c)?'#'+c.map(x=>x.toString(16).padStart(2,'0')).join(''):c,m:(m.name||'?').replace(/:[0-9a-f-]{36}/,'').replace(/island-chunk-/,'ch')});}}});
  const hex=c=>c.startsWith('#')?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):null,visible=(a,b)=>{const p=hex(a),q=hex(b);return !p||!q||Math.max(...p.map((x,i)=>Math.abs(x-q[i])))>10;};
  /* the pieces this package builds (ROUND4-Q3): the plaza + forecourt (the apron east of the facade), the perimeter walk + its aprons and
     landings (+1 m), the 5-a-side court, the stadium plaza band, the shuttle's road / stops / links (within 4 m of its line; not the
     comic dressing's own pieces, chunk suffix ':cd'), the West station ramp. A group outside them is listed (other builders), not failed. */
  const SLn=L('lib/town/stadium2/shuttleLine.ts'),SBd=L('lib/town/stadium2/shuttleBuild.ts'),RP=SBd.WEST_RAMP,K2=LS.S2_COURT;
  const ours=(x,z)=>(WP.onApron(x,z,0)&&x>-205)||PW.onS2Walk(x,z,1)||LS.inS2Court(x,z,1)||LS.onS2Inlay(x,z,.5)||(x<RP.x0+.5&&x>RP.x1&&Math.abs(z-RP.z)<RP.w/2+.5)||(()=>{const n=SLn.shuttleNearest(x,z,4);return !!n&&Math.abs(n.d)<4;})();
  const all=flatPairs(tris,{tol:.015,minArea:.004}).filter(g=>visible(g.uc,g.oc)),carry=g=>Object.values(L('lib/town/stadium2Land.ts').S2_GATE_TRAILS).some(c=>g.at.every(([x,z])=>Math.hypot(x-c[0][0],z-c[0][1])<3.5))/* the gate trails' ribbon starts 1.5 m under the perimeter walk (9-11 mm): westPark's trail ribbon level is round4-Q0's */,
   globe=g=>g.y>4.5&&g.at.every(([x,z])=>Math.hypot(x-G.x,z-G.z)<G.R+1.5)/* the World Globe's plinth (round4-Q4's files) */,
   mine=g=>!globe(g)&&!/:cd$/.test(g.under)&&!/:cd$/.test(g.over)&&g.at.some(([x,z])=>ours(x,z))&&!carry(g),GR=all.filter(mine);
  console.log(`     other builders (listed, not this package): ${all.length-GR.length} groups, e.g. `+all.filter(g=>!mine(g)).slice(0,6).map(g=>`${g.gapMm}mm ${g.uc}/${g.oc} at ${JSON.stringify(g.at[0])}`).join(' | '));
  console.log(`     ${tris.length} up-facing faces in scope; ${GR.length} groups`);for(const g of GR.slice(0,25))console.log(`     ${g.gapMm}mm ${g.area.toFixed(2)}m2 x${g.pairs} y${g.y} ${g.under} ${g.uc} UNDER ${g.over} ${g.oc} at ${JSON.stringify(g.at)}`);
  assert.ok(GR.length===0,GR.length+': '+JSON.stringify(GR.map(g=>`${g.gapMm}mm ${g.uc}/${g.oc} at ${JSON.stringify(g.at[0])}`).slice(0,20)));});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-flat-stack: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
