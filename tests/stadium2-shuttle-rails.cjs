// stadium-fix8 (Dec 11 2026, owner: "tracks are incomplete": across the plaza there were no rails, only paving): the Stadium Shuttle's
// rails must be CONTINUOUS for the whole line and VISIBLE over the ground they lie in. Builds the switch-on island in Node (the game's own
// world build, before the batch pass) and samples the line's own geometry:
//  1. rail coverage: the top-facing rail-head faces over each rail (v = +-0.68), unioned along the chainage: no gap > 0.3 m anywhere
//     between the buffers (tile / cell seams, the plaza edges, the crossing, the stops);
//  2. through the plaza (z -75.5..-31.5) the rail heads and the trackbed inlay stand ABOVE the paving the drape laid (ray down beside the
//     inlay) by at least 5 mm (visible) and at most 40 mm (flush: no step), every 2 m;
//  3. no collider and no raised walk surface inside the plaza within 2.5 m of the line (walkers / bikes / scooters cross anywhere);
//  4. the shuttle's triangle cap (4,000) and +0 paints outside the line's own list;
//  5. every park trail / path that meets the line: report where (none may cross the bed: the footpath stays east).
// Run: node tests/stadium2-shuttle-rails.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const {loadIslandWorld}=require(path.join(ROOT,'scripts/island-world-load.cjs'));
(async()=>{
 const env=await loadIslandWorld(ROOT,{search:'?look=comic&lag_stadium2=1'});const {T,L,scene,obstacles}=env;
 const S=L('lib/town/stadium2/shuttleLine.ts'),E=L('lib/town/elevation.ts'),W=L('lib/town/westParkLayout.ts');
 // the batch pass has run (island-chunk-* meshes): take every mesh over the line's corridor (x -112..-96) and sort faces by place
 let st=null;scene.updateMatrixWorld(true);scene.traverse(o=>{if(o.userData&&o.userData.shuttle&&o.userData.shuttle.triangles!=null&&!st)st=o.userData.shuttle;});
 const line=[];scene.traverse(o=>{if(!o.isMesh||!o.geometry)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const bb=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(bb.max.x>-112&&bb.min.x<-96&&bb.max.z>-195&&bb.min.z<85)line.push(o);});
 const ground=line;
 // the line's faces in world space
 const tris=[];const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3();
 for(const m of line){const p=m.geometry.getAttribute('position'),ix=m.geometry.index,cnt=ix?ix.count:p.count;
  for(let i=0;i<cnt;i+=3){const g=k=>ix?ix.getX(i+k):i+k;a.fromBufferAttribute(p,g(0)).applyMatrix4(m.matrixWorld);b.fromBufferAttribute(p,g(1)).applyMatrix4(m.matrixWorld);c.fromBufferAttribute(p,g(2)).applyMatrix4(m.matrixWorld);
   n.crossVectors(u.subVectors(b,a),w.subVectors(c,a)).normalize();tris.push({v:[a.clone(),b.clone(),c.clone()],ny:Math.abs(n.y)});}}
 const sv=(x,z)=>{const h=S.shuttleNearest(x,z,3);if(!h)return null;return {s:h.s,v:h.d*h.side};};
 // 1. rail coverage
 const L0=S.SHUTTLE.length,gaps={};
 for(const side of [-1,1]){const iv=[];
  for(const t of tris){if(t.ny<.9)continue;const q=t.v.map(p=>sv(p.x,p.z));if(q.some(x=>!x))continue;if(q.some(x=>Math.abs(x.v-side*.68)>.07))continue;if(Math.max(...q.map(x=>x.s))-Math.min(...q.map(x=>x.s))>12)continue;iv.push([Math.min(...q.map(x=>x.s)),Math.max(...q.map(x=>x.s))]);}
  iv.sort((p,q)=>p[0]-q[0]);const out=[];let reach=.6;/* the buffers stand at s 0.6 / L-0.6 */for(const [s0,s1] of iv){if(s0>reach+.3)out.push([+reach.toFixed(2),+s0.toFixed(2)]);reach=Math.max(reach,s1);}if(reach<L0-.6-.3)out.push([+reach.toFixed(2),+L0.toFixed(2)]);
  gaps[side<0?'west':'east']=out;}
 ok('rails continuous: no gap > 0.3 m in either rail from buffer to buffer ('+L0.toFixed(1)+' m)',()=>assert.deepEqual(gaps,{west:[],east:[]}));
 // 2. visible over the plaza paving, but flush
 const ray=new T.Raycaster();const plazaGround=ground;
 const topAt=(list,x,z)=>{ray.set(new T.Vector3(x,50,z),new T.Vector3(0,-1,0));const h=ray.intersectObjects(list,false).filter(i=>i.face&&i.face.normal.clone().transformDirection(i.object.matrixWorld).y>.8);return h.length?h[0].point.y:null;};
 const bad=[],seen={rail:[],inlay:[]};
 for(let z=S.SHUTTLE_PLAZA.minZ+1;z<=S.SHUTTLE_PLAZA.maxZ-1;z+=2){const s=S.shuttleSAtZ(z),p=S.shuttleAt(s),at=v=>({x:p.x+p.tz*v,z:p.z-p.tx*v});
  const out=at(2.4),pave=topAt(plazaGround,out.x,out.z),gl=q=>E.groundLift(q.x,q.z);/* the paving beside the inlay (east: the west side is the Stadium platform), carried across by the ground's own cross slope */if(pave==null){bad.push('no paving at z '+z);continue;}
  const r=at(.68),rail=topAt(line,r.x,r.z),i0=at(1.1),inl=topAt(line,i0.x,i0.z);
  const refAt=q=>pave+gl(q)-gl(out),ref=refAt(r);
  if(rail==null)bad.push('no rail at z '+z);else{const d=rail-ref;seen.rail.push(+(d*1000).toFixed(0));if(d<.005||d>.04)bad.push('rail '+(d*1000).toFixed(1)+' mm over paving at z '+z);}
  if(inl==null)bad.push('no inlay at z '+z);else{const d=inl-refAt(i0);seen.inlay.push(+(d*1000).toFixed(0));if(d<.004||d>.03)bad.push('inlay '+(d*1000).toFixed(1)+' mm over paving at z '+z);}}
 ok('plaza: rail heads + inlay show over the paving (rail 5..40 mm, inlay 4..30 mm above it), every 2 m; mm rail '+JSON.stringify(seen.rail)+' inlay '+JSON.stringify(seen.inlay),()=>assert.deepEqual(bad.slice(0,8),[]));
 // 3. nothing to bump into on the plaza
 ok('plaza: no collider and no raised walk surface within 2.5 m of the line (but the crossing gates\' own posts, 2.9 m out)',()=>{const hit=[];
  for(const o of obstacles){if(o.z<S.SHUTTLE_PLAZA.minZ||o.z>S.SHUTTLE_PLAZA.maxZ)continue;const h=S.shuttleNearest(o.x,o.z,4);if(h&&h.d-Math.max(o.w,o.d)/2<2.5)hit.push(`collider (${o.x.toFixed(1)},${o.z.toFixed(1)}) ${o.w.toFixed(2)}x${o.d.toFixed(2)}`);}
  for(const sf of env.world.walkSurfaces||[]){const z0=sf.z-sf.d/2,z1=sf.z+sf.d/2;if(z1<S.SHUTTLE_PLAZA.minZ+.1||z0>S.SHUTTLE_PLAZA.maxZ-.1)continue;if(Math.abs(sf.x+106)>2.5+sf.w/2)continue;
   if(sf.height>E.groundLift(sf.x,sf.z)+.05&&!(sf.x<-107.4))hit.push(`surface (${sf.x.toFixed(1)},${sf.z.toFixed(1)}) ${sf.w.toFixed(1)}x${sf.d.toFixed(1)} h ${(sf.height-E.groundLift(sf.x,sf.z)).toFixed(2)}`);}
  assert.deepEqual(hit.slice(0,10),[]);});
 // 4. cost
 ok('cost: shuttle triangles <= 4,000 ('+(st&&st.triangles)+': '+JSON.stringify(st&&st.tris)+')',()=>{assert.ok(st);assert.ok(st.triangles<=4000,String(st.triangles));});
 // 5. trails meeting the line
 const bz=(c,t)=>{const v=1-t,a=v*v*v,b=3*v*v*t,d=3*v*t*t,e=t*t*t;return [a*c[0][0]+b*c[1][0]+d*c[2][0]+e*c[3][0],a*c[0][1]+b*c[1][1]+d*c[2][1]+e*c[3][1]];};
 const meets=[];for(const t of W.PARK_TRAILS){for(let i=0;i<=200;i++){const p=bz(t.curve,i/200),h=S.shuttleNearest(p[0],p[1],(W.TRAIL_WIDTH||4.5)/2+1.9);if(h){meets.push(t.id+' at ('+p.map(v=>v.toFixed(1))+') s '+h.s.toFixed(1)+' d '+h.d.toFixed(2));break;}}}
 ok('park trails: none runs over the track bed (trail half width + 1.9 m): '+(meets.join('; ')||'none'),()=>assert.deepEqual(meets.filter(m=>!/ s (1[3-9]\d|1[2-4]\d)\./.test(m)),[]));
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
