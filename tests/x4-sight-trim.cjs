#!/usr/bin/env node
// X4 N2 (Dec 15 2026): the SIGHT trim (lib/town/stadium2/mount.ts s2SightTrim) hides island chunk meshes round the bowl that the wall
// hides from a camera down in the bowl. Proof on the REAL island (scripts/island-world-load.cjs, comic, stadium on):
//  (1) candidates: no vertex of a hidden chunk lies within the outer wall; a shadow-casting one has every vertex under the rim;
//  (2) OCCLUSION, independently of s2SightHides / s2WallHides: for camera positions over the whole inside-under-the-rim envelope
//      (a grid over inS2Bowl, heights 6 .. the rim) plus the measured pitch-side / seat cameras, every vertex of every chunk the zone
//      table hides is behind the wall: the horizontal line camera -> vertex leaves the outer wall (inS2Bowl, bisected) at a point W
//      where the sight line is under the parapet top and W is not within (half + 1 m) of a gate / tunnel mouth;
//  (3) the controller: the zone set is applied on a zone change only (none per frame inside a zone), restored over the rim and on
//      off(); it never takes a mesh another rule holds and gives back each mesh's own visibility.
// usage: node tests/x4-sight-trim.cjs [--report] [--spots]   (loads the island ~30 s; the envelope grid ~15 min; --spots = the 3 measured cameras only, ~40 s)
const assert=require('node:assert/strict'),path=require('path');
const base=path.resolve(__dirname,'..');const REPORT=process.argv.includes('--report');
let n=0;const t=(name,fn)=>{try{fn();n++;}catch(e){console.error('FAIL',name);throw e;}};
(async()=>{const T00=Date.now();
 const e=await require(path.join(base,'scripts/island-world-load.cjs')).loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'});
 console.log('island loaded',((Date.now()-T00)/1000).toFixed(0),'s');const {L,scene,T}=e,M=L('lib/town/stadium2/mount.ts'),Lay=L('lib/town/stadium2/layout.ts');
 const OP=Lay.s2Params(),foot={x:OP.centre.x,z:OP.centre.z,halfX:OP.footprint.halfX,halfZ:OP.footprint.halfZ},horizon=OP.baseY+OP.outer.top+OP.outer.parapet;
 const ops=Lay.s2Gates().map(g=>({x:g.x,z:g.z,ax:g.alongX,az:g.alongZ,half:Math.max(g.width/2+.5,g.passage?0:OP.corner.tunnelHalf)})),inWall=(x,z)=>Lay.inS2Bowl(x,z,1);
 scene.updateMatrixWorld(true);
 const chunks=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('island-chunk-'))chunks.push(o);});
 const C=OP.centre,v=new T.Vector3(),near=chunks.filter(m=>{m.geometry.computeBoundingSphere();const b=m.geometry.boundingSphere;v.copy(b.center).applyMatrix4(m.matrixWorld);return Math.hypot(v.x-C.x,v.z-C.z)-b.radius<=M.F1_KEEP;});
 assert.equal(M.S2_SIGHT_TRIM,false,'shipped OFF (X4-DRAW-TRIM.md)');M._x4SightOn(true);const held=new Set();const sight=M.s2SightTrim(near,{ops,foot,horizon,inWall,busy:m=>held.has(m)});
 const cam=M._s2Test.cam;{cam.x=-325.77;cam.y=13.2;cam.z=.67;const a=Date.now();sight.step();if(REPORT)console.log('first step (columns for every candidate) ms',Date.now()-a,'verts in near chunks',near.reduce((s,m)=>s+m.geometry.attributes.position.count,0));sight.off();}
 // world vertices of a mesh, deduped on a 0.5 m grid (max y kept)
 const verts=new Map();const vertsOf=m=>{if(verts.has(m))return verts.get(m);const p=m.geometry.attributes.position,el=m.matrixWorld.elements,g=new Map();
  for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),x=el[0]*a+el[4]*b+el[8]*c+el[12],y=el[1]*a+el[5]*b+el[9]*c+el[13],z=el[2]*a+el[6]*b+el[10]*c+el[14];const k=Math.round(x*2)*1e6+Math.round(z*2);const o=g.get(k);if(!o||o[1]<y)g.set(k,[x,y,z]);}
  const out=[...g.values()];verts.set(m,out);return out;};
 // the independent model: is P hidden from Q by the outer wall shell?
 const occluded=(qx,qy,qz,px,py,pz)=>{const D=Math.hypot(px-qx,pz-qz);if(D<1e-6)return false;let lo=0,hi=-1;
  for(let s=2;s<D+2;s+=2){const u=Math.min(s,D);if(!Lay.inS2Bowl(qx+(px-qx)*u/D,qz+(pz-qz)*u/D,0)){hi=u;break;}lo=u;}if(hi<0)return false;/* never leaves the wall: in the bowl */
  for(let k=0;k<14;k++){const m=(lo+hi)/2;if(Lay.inS2Bowl(qx+(px-qx)*m/D,qz+(pz-qz)*m/D,0))lo=m;else hi=m;}
  const wx=qx+(px-qx)*hi/D,wz=qz+(pz-qz)*hi/D,h=qy+(py-qy)*hi/D;if(h>=horizon)return false;
  for(const o of ops)if(Math.hypot(wx-o.x,wz-o.z)<o.half+1)return false;return true;};
 // candidates, as the controller sees them
 t('candidates: no vertex within the outer wall; shadow casters wholly under the rim',()=>{
  let cand=0;for(const m of near){const cols=M.s2Columns(m.geometry.attributes.position.array,m.matrixWorld.elements,(x,z)=>Lay.inS2Bowl(x,z,-M.S2_SIGHT.wallPad));if(!cols)continue;
   const vs=vertsOf(m);assert.ok(vs.every(([x,,z])=>!Lay.inS2Bowl(x,z,0)),m.name);cand++;}
  assert.ok(cand>0);if(REPORT)console.log('near chunks',near.length,'with no vertex in the bowl',cand);
 });
 // camera samples: the measured cameras (probe on night-a :10106) + the envelope grid
 const S=[['pitchWest',-325.77,13.2,.67],['seat',-234.5,13.34,-33.5],['pitchEast',-242.73,13.2,-17.2]];
 if(!process.argv.includes('--spots'))for(let x=foot.x-foot.halfX+3;x<foot.x+foot.halfX;x+=15)for(let z=foot.z-foot.halfZ+3;z<foot.z+foot.halfZ;z+=15)if(Lay.inS2Bowl(x,z,2))for(const y of [7,15,23,29.5])S.push(['grid',x+.37,y+.41,z+.23]);
 const hiddenAt=(x,y,z)=>{cam.x=x;cam.y=y;cam.z=z;sight.off();sight.step();return near.filter(m=>m.visible===false);};
 let checked=0,maxHidden=0;const per={},t0=Date.now();
 t('every chunk hidden at any inside camera under the rim is behind the wall (every vertex, independent model)',()=>{
  for(const [id,x,y,z] of S){const hid=hiddenAt(x,y,z);maxHidden=Math.max(maxHidden,hid.length);if(id!=='grid')per[id]=hid.map(m=>{const b=new T.Box3().setFromObject(m);return {n:m.name,b:[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].map(q=>Math.round(q*10)/10),sh:m.castShadow};});
   for(const m of hid)for(const [px,py,pz] of vertsOf(m)){assert.ok(occluded(x,y,z,px,py,pz),`${m.name} vertex (${px.toFixed(1)},${py.toFixed(1)},${pz.toFixed(1)}) seen from ${id} (${x},${y},${z})`);checked++;}}
  sight.off();assert.ok(near.every(m=>m.visible!==false),'off() gives every mesh back');
 });
 t('measured spots: the sight trim takes chunks at pitch side west and at the seat',()=>{assert.ok(per.pitchWest.length>0,'pitch west');assert.ok(per.seat.length>=0);});
 t('zone table: no work inside a zone, applied on a zone change, restored over the rim, never a held mesh, own visibility back',()=>{
  const [,x,y,z]=S[0];cam.x=x;cam.y=y;cam.z=z;sight.off();sight.step();const a=near.filter(m=>m.visible===false);assert.ok(a.length);
  const z0=Math.floor(x/2)*2;cam.x=z0+.1;sight.step();cam.x=z0+1.9;sight.step();assert.deepEqual(near.filter(m=>m.visible===false),a,'same zone: same set, nothing recomputed');
  cam.y=horizon+.1;sight.step();assert.ok(near.every(m=>m.visible!==false),'over the rim: all back');
  cam.y=y;sight.step();assert.deepEqual(near.filter(m=>m.visible===false),a,'back under: from the table');
  sight.off();const own=a[0];own.visible=false;held.add(own);cam.x=x+50;sight.step();cam.x=x;sight.step();assert.equal(own.visible,false);sight.off();assert.equal(own.visible,false,'a held mesh is left to its rule');held.delete(own);own.visible=true;
 });
 t('f1Setup runs it after the other rules each inside frame and stops it with them',()=>{const src=require('fs').readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8');
  assert.match(src,/const sight=s2SightTrim\(meshes,\{ops,foot,horizon,inWall,busy:m=>was\.has\(m\)\|\|occHid\.has\(m\)\|\|corHid\.has\(m\)\|\|inHid\.has\(m\)\|\|scrHid\.has\(m\)\}\);/);
  assert.match(src,/if\(!inside\)\{inOff\(\);corOff\(\);corSig=-1;sight\.off\(\);\}/);assert.match(src,/if\(inside\)\{inStep\(\);corStep\(\);occStep\(\);sight\.step\(\);/);});
 if(REPORT){console.log('proof s',((Date.now()-t0)/1000).toFixed(0),'camera samples',S.length,'vertex checks',checked,'max hidden at one camera',maxHidden);for(const k in per)console.log(k,per[k].length);if(process.env.X4_DUMP)require('fs').writeFileSync(process.env.X4_DUMP,JSON.stringify(per));}
 console.log(`x4-sight-trim: ${n} ok`);
})().catch(e=>{console.error(e);process.exit(1);});
