// The Island Line rattles a little on the trestle (Nov 28 2026, owner 290). Run: node tests/train-bridge-rattle.cjs
//  1. the bridge factor (lib/town/trainRattle.ts, from the line's own row kinds): 0 on land / tunnel / sea wall, 1 well inside every
//     trestle span, a smooth ramp (no step, monotone) over about a car length at each bridge head, STARTING at the joint (readability
//     pass, Nov 28: it was centred on the joint and began 6 m early, over the sand)
//  2. the rattle: 0 at a stop and off the bridge; bounded at full speed (≤ 1.8 cm dip, ≤ ~3 mm lift, ≤ ~1° roll (readability pass:
//     was 0.5°; the roll carries the rattle now, drawn as a shear about the rail plane so the wheels stay on the rail), tiny pitch);
//     reduced motion / still is a third; neighbouring cars (and a car's two bogies) out of step; the camera term ≤ 6.5 mm / 0.19° and
//     gone with reduced motion
//  3. the real trains (the island world in Node): with a train at speed on the trestle, the drawn car matrices move with the rattle
//     while the LOGICAL ones (carMatrixOf: seats, roof, colliders, the hover outline), the seat poses and the roof test are identical
//     with the rattle full or reduced; the train's s and v are the timetable's
//  4. wiring: drawn matrix only; Town passes the still flag; the ride camera shakes only in the seat / inside / driver views
const assert=require('node:assert/strict');
const {L,read}=require('./lib/tsLoad.cjs');
const R=L('lib/town/trainRattle.ts'),tt=L('lib/town/trainTrack.ts'),TL=L('lib/town/trainLayout.ts'),S=L('lib/town/trainSchedule.ts');
const prof=TL.trainLayout().profile,tab=R.bridgeTable(prof.kind),n=tt.TRACK.n,DS=tt.TRACK_DS,Sea=tt.TrackKind.Sea;
// 1. the bridge factor
{let spans=0,inside=0;const f=s=>R.bridgeFactor(tab,s);
 for(let i=0;i<n;i++){const s=i*DS,sea=prof.kind[i]===Sea;
  if(sea&&tab[i]>R.RATTLE.ease+.01){assert.equal(f(s),1,`row ${i}: deep in a span is 1`);inside++;}
  if(!sea)assert.equal(f(s),0,`row ${i}: off the bridge is 0`);
  if(sea&&prof.kind[(i-1+n)%n]!==Sea){spans++;// a bridge head (land → trestle): monotone, smooth, starting AT the joint, full a car length on
   const j=s-DS/2;let prev=-1,maxStep=0;for(let x=-10;x<=16;x+=.25){const v=f(j+x);assert(v>=prev-1e-6,`head at ${j.toFixed(1)}: monotone`);if(prev>=0)maxStep=Math.max(maxStep,v-prev);prev=v;}
   const run=(()=>{let k=0;while(prof.kind[(i+k)%n]===Sea&&k<n)k++;return k*DS;})();
   if(run>R.RATTLE.ease+2){assert(f(j-.3)===0&&f(j)<.02,`head at ${j.toFixed(1)}: nothing before the joint (${f(j)})`);assert(Math.abs(f(j+R.RATTLE.ease/2)-.5)<.08,'half way half a car on');assert(f(j+R.RATTLE.ease+.5)>1-1e-6,'full a car length on');}
   assert(maxStep<.04,`head at ${j.toFixed(1)}: no step (${maxStep})`);}}
 assert(spans>=2&&inside>20,`trestle spans found from the data (${spans} heads, ${inside} rows)`);
 for(const s of [tt.TUNNEL.west.s+20,...tt.TRAIN_STATIONS.map(st=>st.s)])if(prof.kind[Math.round(tt.wrapS(s)/DS)%n]!==Sea&&tab[Math.round(tt.wrapS(s)/DS)%n]<-R.RATTLE.ease)assert.equal(f(s),0,`no rattle at s ${s.toFixed(0)}`);}
// a car centre deep in the longest trestle span
let deep=0,best=-1;for(let i=0;i<n;i++)if(tab[i]>best){best=tab[i];deep=i*DS;}
assert(best>R.RATTLE.ease+R.RATTLE.bogie,`a span longer than a car (${best})`);
// 2. the rattle
{const r={dy:0,slope:0,roll:0},V=S.CRUISE;
 for(let k=0;k<200;k++){R.carRattle(tab,deep+k*.13,0,1,r);assert(r.dy===0&&r.slope===0&&r.roll===0&&r.heave===0,'stopped: no rattle');}
 let off=0;for(let i=0;i<n;i++)if(tab[i]<-R.RATTLE.ease-R.RATTLE.bogie-1){R.carRattle(tab,i*DS+.37,V,1,r);off+=Math.abs(r.dy)+Math.abs(r.roll)+Math.abs(r.heave);}assert.equal(off,0,'plain track: no rattle');
 let minDy=0,maxDy=0,maxRoll=0,maxSlope=0,moved=0;const A=[],B=[],bA=[],bB=[],SA=[],SB=[];const rq={dy:0,slope:0,roll:0},cs={dy:0,roll:0};
 for(let k=0;k<2000;k++){const s=deep-6+k*.006;// 12 m of travel at cruise
  R.carRattle(tab,s,V,1,r);minDy=Math.min(minDy,r.dy);maxDy=Math.max(maxDy,r.dy);maxRoll=Math.max(maxRoll,Math.abs(r.roll));maxSlope=Math.max(maxSlope,Math.abs(r.slope));if(Math.abs(r.dy)>.003)moved++;
  A.push(r.dy);R.carRattle(tab,s-(S.CAR_LENGTH+S.CAR_GAP),V,1,rq,1);B.push(rq.dy);SA.push(r.roll);R.carRattle(tab,s-(S.CAR_LENGTH+S.CAR_GAP),V,1,rq,1);SB.push(rq.roll);
  const yA=r.dy+r.slope*R.RATTLE.bogie,yB=r.dy-r.slope*R.RATTLE.bogie;bA.push(yA);bB.push(yB);
  assert(yA>-R.RATTLE.bounce-1e-6&&yA<.0035&&yB<.0035,`a wheel never lifts more than a hair (${(Math.max(yA,yB)*1000).toFixed(1)} mm)`);
  assert(Math.abs(r.heave)<=R.RATTLE.heave+R.RATTLE.heave2+1e-9,'the slow heave of the body: under 1.7 cm at the middle of the body (drawn as a scale about the rail: the treads stay put)');
  R.carRattle(tab,s,V,R.RATTLE.quiet,rq);assert(Math.abs(rq.dy-r.dy/3)<1e-9&&Math.abs(rq.roll-r.roll/3)<1e-9&&Math.abs(rq.heave-r.heave/3)<1e-9,'reduced / still: a third');
  R.cameraShake(r,3,false,cs);assert(Math.abs(cs.dy)<=.0065&&Math.abs(cs.roll)<=.0021,`camera: a few mm, under 0.2° (${cs.dy}, ${cs.roll})`);
  R.cameraShake(rq,3,true,cs);assert(cs.dy===0&&cs.roll===0,'reduced motion: no camera shake');}
 assert(minDy<-.012&&minDy>=-R.RATTLE.bounce-1e-6,`dip 1.2 … 1.8 cm (${(minDy*100).toFixed(2)} cm)`);assert(maxDy<.0035,`rebound ≤ 3.5 mm (${(maxDy*1000).toFixed(1)})`);
 assert(maxRoll>.008&&maxRoll<=.0214,`roll 0.5 … 1.22° (motion audit 2: sway .012) (${(maxRoll*180/Math.PI).toFixed(2)}°)`);assert(maxSlope<.003,`pitch ≤ 0.17° (${maxSlope})`);assert(moved>200,'it does rattle');
 const corr=(x,y)=>{const mx=x.reduce((a,b)=>a+b)/x.length,my=y.reduce((a,b)=>a+b)/y.length;let sxy=0,sx=0,sy=0;for(let i=0;i<x.length;i++){sxy+=(x[i]-mx)*(y[i]-my);sx+=(x[i]-mx)**2;sy+=(y[i]-my)**2;}return sxy/Math.sqrt(sx*sy);};
 const cc=corr(A,B),cb=corr(bA,bB);const cr=corr(SA,SB);assert(cr>-.35&&cr<.75,`motion audit 2: the two cars' roll neither mirrored nor in step (r ${cr.toFixed(2)}; was -0.6)`);assert(cc<.6,`neighbouring cars out of step (r ${cc.toFixed(2)})`);assert(cb<.6,`a car's two bogies out of step (r ${cb.toFixed(2)})`);
 // clickety-clack: each bogie knocks twice per rail joint per rail (two axles), so 4 dips a bogie a 10.7 m rail
 let dips=0,was=false;for(const y of bA){const d=y<-.004;if(d&&!was)dips++;was=d;}assert(dips>=3&&dips<=6,`two beats per bogie per joint (${dips} dips in 12 m)`);}
// 4. wiring (source)
{const run=read('lib/town/trainRunning.ts'),ride=read('lib/town/trainRide.ts'),town=read('components/Town.tsx');
 const cm=run.slice(run.indexOf(' function carMatrix('),run.indexOf(' const seatM='));assert(cm.length>100&&!/rattle|Rattle/.test(cm),'the logical car matrix has no rattle');
 assert(/carMatrix\(st\.s,c,m4,st\.v,i\);\n\s*if\(animate\)\{carRattle\(bridgeTab,carCentreS\(st\.s,c\),st\.v,rattleK,rt,c\);if\(rt\.dy!==0\|\|rt\.roll!==0\)applyRattle\(m4,rt,rev\);\}/.test(run),'the drawn matrix only');
 assert(/rattleK=f\.reduced\|\|f\.still\?RATTLE\.quiet:1;/.test(run),'reduced / still: a third');assert(/trainFrame\.still=heat\.staticAmbience;/.test(town),'Town passes the still flag');
 assert(/run\.rattleOf&&\(camView==='seat'\|\|camView==='inside'\|\|camView==='driver'\)/.test(ride),'camera shake: the views from inside the car only');
 assert.equal((run.match(/new T\.InstancedMesh\(/g)||[]).length,2,'no new instanced meshes');}
// 3. the real trains
(async()=>{const {loadIslandWorld}=require('../scripts/island-world-load.cjs');const {T,L:LW}=await loadIslandWorld(require('node:path').join(__dirname,'..'),globalThis.__fiStadium2Land?{search:'?lag_stadium2=1'}:undefined);/* merge-b: switch-on run (node -r s2pre): the world loads with the switch too, or the timetable (switch on) and the drawn trains (switch off) disagree by a lap */
 const scene=new T.Scene(),w=LW('lib/town/world.ts').buildTown(scene),run=w.trainRun;assert(run,'trains built');
 const cam=new T.PerspectiveCamera(50,1,1,500),player={x:0,y:-50,z:0};
 // find a moment train 0's car 0 is deep on the trestle at speed (timetable only)
 let now=-1;for(let t=0;t<S.LAP*2;t+=.1){const st=S.trainAt(0,t);if(st.v>8&&R.bridgeFactor(tab,R.carCentreS(st.s,0))===1&&R.bridgeFactor(tab,R.carCentreS(st.s,1))===1){now=t;break;}}
 assert(now>=0,'train 0 crosses the trestle at speed');
 const st0=S.trainAt(0,now);const p=tt.trackAt(R.carCentreS(st0.s,0));cam.position.set(p.x+25,12,p.z+25);cam.lookAt(p.x,1,p.z);cam.updateMatrixWorld(true);
 const snap=(reduced)=>{run.update({dt:1/30,camera:cam,player,nowSec:now,reduced});const st=run.states[0],m=new T.Matrix4(),d=[],lg=[],seat={x:0,y:0,z:0,yaw:0,lean:0},roof={k:-1,x:0,u:0,y:0};
  const mesh=scene.getObjectByName('island-line-trains');let im=null;mesh.traverse(o=>{if(!im&&o.isInstancedMesh&&o.count===S.TRAIN_CARS&&/^train-/.test(o.name))im=o;});
  for(let c=0;c<S.TRAIN_CARS;c++){im.getMatrixAt(c,m);d.push([...m.elements]);run.carMatrixOf(0,c,m);lg.push([...m.elements]);}
  const pose=run.seatPose(0,3,seat);const rp=run.roofAt(p.x,p.z,roof);return {s:st.s,v:st.v,d,lg,pose:{...pose},rp,roof:{...roof}};};
 const full=snap(false),quiet=snap(true);
 assert.deepEqual(full.lg,quiet.lg,'logical car matrices identical');assert.deepEqual(full.pose,quiet.pose,'seat pose identical');assert.deepEqual([full.rp,full.roof],[quiet.rp,quiet.roof],'roof test identical');
 assert.equal(full.s,quiet.s);assert.equal(full.v,quiet.v);
 const dif=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));const dd=dif(full.d[0],full.lg[0])+dif(full.d[1],full.lg[1]);
 assert(dd>1e-4&&dd<.05,`drawn cars rattle on the trestle (${dd})`);
 // readability pass: the rattle is a shear / scale about the rail plane, so only the matrix's y column differs: a point on the rail
 // head (the wheel treads, y = 0 in the car) is drawn exactly where the logical car has it (no sinking, no lift)
 for(const c of [0,1])for(let i=0;i<16;i++)if(i<4||i>6)assert(Math.abs(full.d[c][i]-full.lg[c][i])<3e-4,`car ${c}: the rail plane does not move (element ${i})`);
 console.log('train-bridge-rattle: ok (bridge heads, bounds, phases, camera, drawn-only)');})().catch(e=>{console.error(e);process.exit(1);});
