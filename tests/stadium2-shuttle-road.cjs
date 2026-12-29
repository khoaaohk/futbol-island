// stadium-shuttle2 (Dec 12 2026, the owner's ROAD design; replaces stadium2-shuttle-rails.cjs): the Stadium Shuttle's two-lane road must be
// CONTINUOUS for its whole length (incl. the plaza) and FLUSH (no bump for walkers / rides). Builds the switch-on island in Node (the
// game's own world build + batch pass) and ray-casts the road band:
//  1. every 1 m along the road, at 5 points across it (v -2.7 .. 2.7): the top face is road (asphalt / the plaza inlay / its paint),
//     0..90 mm over the ground off the plaza (the 11 % beach slope at the north end reads up to ~80) (flush), 4..30 mm over the paving on it (visible, flush);
//  2. no collider on the road anywhere and no raised walk surface on it (the bus pads stand beside it);
//  3. triangles <= 4,000 (road + stops + links + signs), +0 paints outside the line's own list;
//  4. the trails that meet the road (only across the plaza / at the ends).
// Run: node tests/stadium2-shuttle-road.cjs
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
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),from=new T.Vector3();
 const topHit=(x,z)=>{ray.set(from.set(x,60,z),down);const h=ray.intersectObjects(line,false).filter(i=>i.face&&i.face.normal.clone().transformDirection(i.object.matrixWorld).y>.8);return h.length?h[0]:null;};
 const colOf=i=>{const c=i.object.geometry.getAttribute('color');if(!c)return null;return [c.getX(i.face.a),c.getY(i.face.a),c.getZ(i.face.a)];};
 const ROAD=[.133,.178,.296];/* groundPaint.ts ROAD #667594, linear: the cool asphalt of Dec 28 2026 */
 const isRoad=c=>!!c&&(ROAD.every((q,i)=>Math.abs(c[i]-q)<.045)||(Math.abs(c[0]-c[1])<.09&&Math.abs(c[1]-c[2])<.09&&Math.max(...c)<.7)||Math.min(...c)>.8||(c[0]>.75&&c[1]>.55&&c[2]<.45));
 /* ROUND4-Q10: with the bus service off (S.S2_SHUTTLE_ON false) the road runs corner to corner (roadLink.ts RL_S): the stubs past them are gone */
 const RLk=L('lib/town/stadium2/roadLink.ts'),SA=S.S2_SHUTTLE_ON?.5:RLk.RL_S.n+.5,SB=S.S2_SHUTTLE_ON?S.SHUTTLE.length-.5:RLk.RL_S.s-.5,L0=S.SHUTTLE.length,bad=[],mm={off:[],plaza:[]};
 for(let s=SA;s<SB;s+=1){const p=S.shuttleAt(s),plaza=s>S.SHUTTLE_PLAZA_S.s0+.5&&s<S.SHUTTLE_PLAZA_S.s1-.5;
  for(const v of [-2.7,-1.5,0,1.5,2.7]){const x=p.x+p.tz*v,z=p.z-p.tx*v,h=topHit(x,z);if(!h){bad.push('nothing at s '+s.toFixed(1)+' v '+v);continue;}
   const c=colOf(h),d=h.point.y-E.groundLift(x,z);if(!isRoad(c)){bad.push('not road at s '+s.toFixed(1)+' v '+v+' colour '+(c&&c.map(q=>q.toFixed(2))));continue;}
   if(plaza){const dd=d+.0175;mm.plaza.push(Math.round(dd*1000));if(dd<.004||dd>.042/* ROUND4-Q3: inlay 16 mm + paint 24 mm (spec R2: >= 15 mm each, + the slope's margin) */)bad.push('plaza '+(dd*1000).toFixed(1)+' mm at s '+s.toFixed(1));}
   else{mm.off.push(Math.round(d*1000));if(d<-.012||d>.11/* ROUND4-Q3: + the paint's 24 mm (was 6) */)bad.push('off plaza '+(d*1000).toFixed(1)+' mm at s '+s.toFixed(1)+' v '+v);}}}
 const rng=a=>a.length?Math.min(...a)+'..'+Math.max(...a)+' mm':'-';
 ok('road continuous + flush, '+(SB-SA+1).toFixed(1)+' m x 5 lines a metre (off the plaza '+rng(mm.off)+' over the ground, on it '+rng(mm.plaza)+' over the paving)',()=>assert.deepEqual(bad.slice(0,8),[]));
 ok('nothing to bump into: no collider on the road; no raised walk surface on it',()=>{const hit=[];
  const near=obstacles.filter(o=>S.shuttleNearest(o.x,o.z,S.SHUTTLE_ROAD.half+Math.max(o.w,o.d)/2+.5));
  for(let s=0;s<=L0;s+=.5){const p=S.shuttleAt(s);for(let v=-S.SHUTTLE_ROAD.half+.1;v<=S.SHUTTLE_ROAD.half-.1;v+=.5){const x=p.x+p.tz*v,z=p.z-p.tx*v;for(const o of near)if(Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2){hit.push(`collider (${o.x.toFixed(1)},${o.z.toFixed(1)}) ${o.w.toFixed(2)}x${o.d.toFixed(2)} at s ${s}`);break;}}}
  for(const sf of env.world.walkSurfaces||[]){const h=S.shuttleNearest(sf.x,sf.z,8);if(!h||h.d>S.SHUTTLE_ROAD.half-.3)continue;if(sf.height>E.groundLift(sf.x,sf.z)+.08)hit.push(`surface (${sf.x.toFixed(1)},${sf.z.toFixed(1)}) ${sf.w.toFixed(1)}x${sf.d.toFixed(1)}`);}
  assert.deepEqual(hit.slice(0,10),[]);});
 if(S.S2_SHUTTLE_ON)ok('cost: road + stops + links + signs <= 4,000 triangles ('+(st&&st.triangles)+': '+JSON.stringify(st&&st.tris)+')',()=>{assert.ok(st);assert.ok(st.triangles<=4000,String(st.triangles));});
 else ok('cost (ROUND4-Q10, buses off): the road + its links + corners + paint + signs (no lamps) <= RL_CAP '+RLk.RL_CAP+'; the street lamps on their own line ('+(st&&st.triangles)+': '+JSON.stringify(st&&st.tris)+')',()=>{assert.ok(st);
  const road=st.triangles-(st.tris.lamps||0);console.log('     road '+road+' (links '+st.link.triangles+'), lamps '+(st.tris.lamps||0)+' ('+st.link.lamps.length+' lamps)');assert.ok(road<=RLk.RL_CAP,String(road));assert.ok((st.tris.lamps||0)<=RLk.RL_LAMP_CAP,String(st.tris.lamps));});
 const bz=(c,t)=>{const v=1-t,a=v*v*v,b=3*v*v*t,d=3*v*t*t,e=t*t*t;return [a*c[0][0]+b*c[1][0]+d*c[2][0]+e*c[3][0],a*c[0][1]+b*c[1][1]+d*c[2][1]+e*c[3][1]];};
 const meets=[];for(const t of W.PARK_TRAILS){for(let i=0;i<=200;i++){const p=bz(t.curve,i/200),h=S.shuttleNearest(p[0],p[1],(W.TRAIL_WIDTH||4.5)/2+S.SHUTTLE_ROAD.half);if(h){meets.push(t.id+' at ('+p.map(v=>v.toFixed(1))+') s '+h.s.toFixed(1)+' d '+h.d.toFixed(2));break;}}}
 ok('park trails meeting the road: '+(meets.join('; ')||'none')+' (only at the plaza edges)',()=>assert.deepEqual(meets.filter(m=>{const s=+m.split(' s ')[1].split(' ')[0];return !(s>S.SHUTTLE_PLAZA_S.s0-8&&s<S.SHUTTLE_PLAZA_S.s1+8);}),[]));
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
