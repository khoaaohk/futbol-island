#!/usr/bin/env node
// Every sitter of the island on the seat that is REALLY BUILT (owner, Dec 31 2026: "npc is not sitting on bench correctly": Kojo sat in the air beside the West Beach
// platform bench). tests/train-station-npcs.cjs builds the island of before the new stadium, where the written spots are right; this one builds the island people play
// (the new stadium's land, with and without ?shore=1), takes the triangles of the built scene round each sitter and asks with rays:
//  - a seat under the hips, and .12 m to either side of them, at most 4 cm over or under the sitter's bottom;
//  - a back rest, if there is one, is behind and not in front; no bin, gate or table in the body; the ground is not over the feet;
//  - a station bench: the sitter is on its middle line within 12 cm (along) and 2 cm (across), turned to the line like the bench.
// Run: node tests/seats-built.cjs (two builds, about a minute each); ONLY=shore|plain for one; LIST=1 prints each sitter.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{loadIslandWorld}=require('../scripts/island-world-load.cjs');
const ROOT=path.join(__dirname,'..'),BASE='?look=comic&lag_stadium2=1';
/** the built triangles whose box comes within r of (x, z), world metres */
function gather(T,scene,spots,r){const out=spots.map(()=>[]);scene.updateMatrixWorld(true);const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),M=new T.Matrix4(),box=new T.Box3();
 const one=(g,m,name)=>{if(!g.boundingBox)g.computeBoundingBox();box.copy(g.boundingBox).applyMatrix4(m);const near=spots.map((s,i)=>i).filter(i=>{const s=spots[i];return s.x+r>box.min.x&&s.x-r<box.max.x&&s.z+r>box.min.z&&s.z-r<box.max.z;});if(!near.length)return;
  const P=g.attributes.position,I=g.index,n=I?I.count:P.count;for(let i=0;i+2<n;i+=3){const k=j=>I?I.getX(i+j):i+j;a.fromBufferAttribute(P,k(0)).applyMatrix4(m);b.fromBufferAttribute(P,k(1)).applyMatrix4(m);c.fromBufferAttribute(P,k(2)).applyMatrix4(m);
   const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x),z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);for(const q of near){const s=spots[q];if(s.x+r>x0&&s.x-r<x1&&s.z+r>z0&&s.z-r<z1)out[q].push([a.clone(),b.clone(),c.clone(),name]);}}};
 scene.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position||/shadow|water|sky|glow|ring|marker/i.test(o.name))return;for(let p=o;p;p=p.parent)if(!p.visible)return;
  if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);one(o.geometry,M.premultiply(o.matrixWorld),o.name);}}else one(o.geometry,o.matrixWorld,o.name);});return out;}
const hit=(T,tris,o,d,far)=>{const R=new T.Ray(o,d),p=new T.Vector3();let best=far,name='';for(const t of tris){if(!R.intersectTriangle(t[0],t[1],t[2],false,p))continue;const k=p.distanceTo(o);if(k<best){best=k;name=t[3];}}return best<far?{d:best,name}:null;};
async function survey(search){const bad=[],rows=[];const {T,L,scene,world}=await loadIslandWorld(ROOT,{search});
 const D=L('lib/town/npcDialogues.ts').NPC_DIALOGUES,W=L('lib/town/venues.ts'),S=L('lib/graphics/npcSeatPose.ts'),TT=L('lib/town/trainTrack.ts'),TL=L('lib/town/trainLayout.ts');
 const GD=L('lib/town/groundDrop.ts'),DF=L('lib/town/drawnFloor.ts'),drop=GD.createGroundDrop(world,GD.s2LandPlaces());drop.table(L('lib/town/groundDrop.s2.data.ts').GROUND_DROP);DF.setGroundDrop(drop);/* as Town.tsx: who sits on the sand sits on the drawn sand */
 const shape=Object.values(L('lib/graphics/beanSkin.ts').BEAN_SHAPES)[0],{beanSurface}=L('lib/graphics/beanGearFit.ts'),AGE=L('lib/town/townsfolkCast.ts').AGE_PROFILES;
 /** how high over the root the body's lowest place is, near the hips */const bottom=n=>{const k=(AGE[n.age]?.height??1),o=S.npcSeatPose(n.pose,k,shape,n.lounger),f=o.pelvisPitch+o.torsoPitch;let low=9;for(let i=0;i<=40;i++)for(let j=0;j<48;j++){const q=beanSurface(shape,i/40,j/48*Math.PI*2);if(Math.abs(q.x)<.14)low=Math.min(low,q.y*Math.cos(f)-q.z*Math.sin(f));}return (o.pelvisY+low)*k;};
 const sit=D.filter(n=>n.pose),near=gather(T,scene,sit,1.7);
 sit.forEach((n,i)=>{const yaw=n.workYaw??0,f=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),s=new T.Vector3(f.z,0,-f.x),g=n.floor?n.floor():W.fieldSurfaceHeight(n.x,n.z),y=n.pose==='sit'&&!n.floor&&!n.lounger?DF.drawnY(n.x,n.z,g):g,tris=near[i],V=(u,h,v)=>new T.Vector3(n.x+s.x*u+f.x*v,y+h,n.z+s.z*u+f.z*v),down=new T.Vector3(0,-1,0),why=[];
  const bench=n.pose==='bench',want=bench?S.BENCH.seatTop:bottom(n),from=want+.3,at=(u,v)=>{const h=hit(T,tris,V(u,from,v),down,from+1.5);return h?from-h.d:NaN;};
  const hip=bench?-.03:0,h=[-.12,0,.12].map(u=>at(u,hip));for(const q of h)if(!(Math.abs(q-want)<=.04)){why.push('seat '+h.map(v=>v.toFixed(2)).join('/')+' wants '+want.toFixed(2));break;}
  if(bench){const back=hit(T,tris,V(0,.9,.05),f.clone().negate(),.6),front=hit(T,tris,V(0,.9,.2),f,.55);if(!back&&!n.station&&process.env.LIST)why.length||rows.push('     '+n.id+': no back rest');if(front)why.push('something '+(.2+front.d).toFixed(2)+' m before the chest');
   for(const u of [-.2,.2])for(const hh of [.75,1.05]){const w=hit(T,tris,V(0,hh,.1),s.clone().multiplyScalar(Math.sign(u)),.24);if(w)why.push('a thing in the body at '+(Math.sign(u)*w.d).toFixed(2));}
   const foot=at(0,.55),low=Math.max(at(-.12,.55),at(.12,.55));if(low>.2||foot>.2)why.push('feet in something '+low.toFixed(2));}
  if(n.station&&bench){const st=TT.TRAIN_STATIONS.find(q=>q.id===n.station),w=TL.stationSpot(st,-9,3.6),dx=n.x-w.x,dz=n.z-w.z,al=dx*Math.sin(w.along)+dz*Math.cos(w.along),ac=dx*Math.cos(w.along)-dz*Math.sin(w.along);
   // the bench as built: the two ends of its seat along the line, felt from the middle the layout gives
   if(Math.abs(al)>.12||Math.abs(ac)>.02)why.push(`off the bench by ${al.toFixed(2)} along, ${ac.toFixed(2)} across`);const q=Math.atan2(Math.sin(yaw-w.yaw),Math.cos(yaw-w.yaw));if(Math.abs(q)>.03)why.push('turned '+q.toFixed(2));
   const e=[-1,1].map(k=>{let u=0;while(u<1.6&&Math.abs(at(k*u,hip)-want)<=.04)u+=.02;return u;});if(Math.abs(e[0]-e[1])/2>.12)why.push('not in the middle of the built bench: ends at '+e.map(v=>v.toFixed(2)).join(' and '));}
  rows.push(`${why.length?'BAD ':'ok  '} ${n.id} ${n.pose} (${n.x.toFixed(2)}, ${n.z.toFixed(2)}) ${h.map(v=>v.toFixed(2)).join('/')}${why.length?': '+why.join('; '):''}`);if(why.length)bad.push(n.id+': '+why.join('; '));});
 return {bad,rows,n:sit.length};}
(async()=>{let fail=0;for(const [name,q] of [['plain',BASE],['shore',BASE+'&shore=1']]){if(process.env.ONLY&&process.env.ONLY!==name)continue;const r=await survey(q);if(process.env.LIST||r.bad.length)console.log(name+'\n'+r.rows.join('\n'));assert(r.n>=25,'sitters found: '+r.n);if(r.bad.length)fail++;console.log(`${r.bad.length?'FAIL':'ok  '} ${name}: ${r.n} sitters, ${r.bad.length} not on their seat`);}process.exit(fail?1:0);})().catch(e=>{console.error(e);process.exit(1);});
