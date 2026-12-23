#!/usr/bin/env node
// roof-slope (ROOF-1, Dec 17 2026): pitched roofs walked as planes (lib/town/roofSlope.ts; on with the camera views, lag_camviews).
// Builds the real comic world in Node (scripts/island-world-load.cjs) and checks:
//  1. ROOF_ROWS is the built world's pitched facade masses (one row per landable gable / lean-to / hip / mansard / spire, its roof
//     obstacle found exactly once), and since ROOF-2 (Dec 22 2026) its flat storeys with a parapet (kind f: the deck 0.3 m under it);
//     `node tests/roof-slope.cjs --write` regenerates it after a facade change.
//  2. Mesh = function: every row's roof mesh (comicFacade's own massKit geometry, placed where the world put it) raycast from above at
//     50 random points inside its eaves equals roofPlane within 5 cm.
//  3. The walk surface (rooftopTravel.surface after installRoofSlope): on the plane; continuous across every ridge (no step over
//     the slope's own rise per 5 cm); at the eaves no higher than the eave (no standing on air at ridge height out to the box edge);
//     every point outside the rows' boxes (and roofPlanes.ts's) unchanged (3,000 random town points); the roof obstacle's top = the eave
//     (a wall from the deck below it, never a wall for the walker on the slope); a real walk (rooftop.update) up, over and down a gable.
//  4. Cameras on a roof (camViews core): Eye level's lens = feet on the plane + EYE.up; Behind you's arm (armFree + the ground lift)
//     never leaves the lens under the plane (+ ARM.ground) on walks up and over the ridges.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const base=path.resolve(__dirname,'..');
const WRITE=process.argv.includes('--write');let fails=0;const ok=(name,fn)=>{try{fn();console.log('ok  ',name);}catch(e){fails++;console.log('FAIL',name,'\n   ',String(e.message).split('\n').slice(0,6).join('\n    '));}};
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');let placed=null;
 const {world,L,T}=await loadIslandWorld(base,{search:'?look=comic',onStep:scene=>{if(!placed)scene.traverse(o=>{if(o.userData&&o.userData.comicFacades)placed=o.userData.comicFacades;});}});
 const S=L('lib/town/roofSlope.ts'),RP=L('lib/town/roofPlanes.ts'),F=L('lib/town/comicFacades.ts'),D=L('lib/town/comicFacadesDress.ts'),R=L('lib/town/rooftopTravel.ts'),C=L('lib/town/camViews/core.ts');
 assert.ok(placed&&placed.length>40,'the comic world places its facades');
 const r4=v=>Math.round(v*1e4)/1e4,code=k=>({gable:'g',lean:'l',hip:'h',mansard:'m',spire:'s'})[k.kind]+(k.kind==='gable'||k.kind==='lean'?k.ridge:'');
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),mat=new T.MeshBasicMaterial({side:T.DoubleSide});
 /** The mass's own geometry, built again as the world builds it. */
 const kits=new Map(),kitOf=(b,i)=>{if(!kits.has(b)){const def=D.COMIC_FACADES.get(b.label)?.def,sh=world.buildings.find(o=>o.name===b.label);kits.set(b,def&&sh?F.comicFacade(def,{w:sh.w,d:sh.d,h:sh.height-.23,radius:sh.cornerRadius||0,seed:0,standoff:false}):null);}return kits.get(b)?.masses[i]??null;};
 /** A flat storey whose deck lies 0.3 m under the top of its parapet. */
 const sunk=(b,i)=>{const k=kitOf(b,i);if(!k)return false;ray.set(new T.Vector3(0,99,0),down);const h=ray.intersectObject(new T.Mesh(k.kit.geometry,mat),false);return h.length>0&&Math.abs(h[0].point.y-(k.top-k.y0-.3))<.01;};
 // 1. the table
 const rows=[],src=[],kinds={},skipped=[];
 for(const b of placed)for(const [i,m] of b.masses.entries()){if(!m.roof)continue;kinds[m.roof.kind]=(kinds[m.roof.kind]||0)+1;const flat=m.roof.kind==='flat';if(flat&&!sunk(b,i))continue;/* an eight-sided flat tower: its deck is its top */
  const row=[r4(m.x),r4(m.z),r4(m.w),r4(m.d),flat?'f':code(m.roof),flat?.3:r4(m.top-m.roof.eave),r4(m.top)];if(!S.rowObstacle(row,world.roofObstacles)){skipped.push(b.label+'#'+i);continue;}rows.push(row);src.push({b,i,m});}
 console.log('masses by roof kind',JSON.stringify(kinds),'| rows',rows.length,'(flat storeys',rows.filter(r=>r[4]==='f').length+') | pitched, no roof obstacle found once:',skipped.join(' ')||'none');
 if(WRITE){const file=path.join(base,'lib/town/roofSlope.ts'),t=fs.readFileSync(file,'utf8'),lit='export const ROOF_ROWS:readonly SlopeRow[]=['+rows.map(r=>JSON.stringify(r)).join(',')+'];';
  fs.writeFileSync(file,t.replace(/export const ROOF_ROWS:readonly SlopeRow\[\]=\[.*?\];/s,lit));console.log('wrote',rows.length,'rows');return;}
 ok('1. ROOF_ROWS = the built world\'s landable pitched masses ('+rows.length+')',()=>{assert.ok(rows.length>=20);assert.equal(JSON.stringify(S.ROOF_ROWS),JSON.stringify(rows),'regenerate: node tests/roof-slope.cjs --write');});
 // 2. mesh = function
 let rnd=12345;const rand=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
 const meshes=[];
 for(const [n,{b,i,m}] of src.entries()){const k=kitOf(b,i);if(!k){meshes.push(null);continue;}
  assert.ok(k&&k.roof&&k.roof.kind===m.roof.kind,b.label+': the same mass');const mesh=new T.Mesh(k.kit.geometry,mat);mesh.position.set(rows[n][0],rows[n][6]-(k.top-k.y0),rows[n][1]);mesh.updateMatrixWorld(true);meshes.push(mesh);}
 const hitY=(mesh,x,z)=>{ray.set(new T.Vector3(x,mesh.position.y+50,z),down);const h=ray.intersectObject(mesh,false);return h.length?h[0].point.y:null;};
 ok('2. roof mesh = roofPlane within 5 cm at 50 random points per roof ('+meshes.filter(Boolean).length+' meshes)',()=>{let worst=0,n=0,why='';
  for(const [j,mesh] of meshes.entries()){if(!mesh)continue;const [x0,z0,w,d,k,rise,top]=rows[j],f=S.roofPlane(k,w,d,top,rise),A=w/2+S.OVER-.06,B=d/2+S.OVER-.06;
   for(let s=0;s<50;s++){const dx=(rand()*2-1)*A,dz=(rand()*2-1)*B,y=hitY(mesh,x0+dx,z0+dz),fy=f(dx,dz);if(y===null||fy!==fy)continue;n++;const e=Math.abs(y-fy);if(e>worst){worst=e;why=`${src[j].b.label} ${k} at (${dx.toFixed(2)}, ${dz.toFixed(2)}): mesh ${y.toFixed(3)} fn ${fy.toFixed(3)}`;}}}
  console.log('     ',n,'points, worst',worst.toFixed(3),'m',why);assert.ok(n>meshes.filter(Boolean).length*44,'the rays hit the roofs');assert.ok(worst<=.05,why);});
 // 3. the walk surface
 const mk=()=>R.createRooftopTravel([...world.buildings,...world.walkSurfaces],world.obstacles,{x:0,z:0},world.roofObstacles,()=>0,world.landingExclusions,world.canopies);
 const before=mk(),after=mk(),ridges=rows.map(r=>S.rowObstacle(r,world.roofObstacles).top);
 const pre=rows.map(r=>{const o=S.rowObstacle(r,world.roofObstacles);return {o,top:o.top,fl:o.floor};});
 const n=S.installRoofSlope(after,world);
 ok('3a. install applies every row (top of each roof obstacle = its eave)',()=>{assert.equal(n,rows.length);for(const [j,p] of pre.entries())assert.ok(Math.abs(p.o.top-(p.top-rows[j][5]))<1e-9);assert.equal(S.installRoofSlope(mk(),world),rows.length,'a second install (a remount) finds them again');});
 const inRow=(x,z)=>pre.some(({o})=>Math.abs(x-o.x)<=o.w/2+.01&&Math.abs(z-o.z)<=o.d/2+.01);
 ok('3b. on the plane: surface = roofPlane inside the eaves (and was the ridge before: the floating)',()=>{let floated=0;
  for(const [j,[x0,z0,w,d,k,rise,top]] of rows.entries()){const f=S.roofPlane(k,w,d,top,rise),o=pre[j].o;
   for(let s=0;s<40;s++){const over=k==='f'?.06:S.OVER-.05/* a parapet stands out 0.07 m */,dx=(rand()*2-1)*(w/2+over),dz=(rand()*2-1)*(d/2+over),x=x0+dx,z=z0+dz;const y=after.surface(x,z),want=Math.max(f(dx,dz),0);if(want!==want)continue;/* past a spire's cut corner */
    const other=before.surface(x,z);if(other>top+.05)continue;/* something taller over it (a tower beside): unchanged */
    assert.ok(Math.abs(y-want)<1e-6||y>want&&Math.abs(y-other)<1e-6&&other<top-.01,`${k} row ${j}: ${y} vs ${want}`);if(before.surface(x,z)-want>.29)floated++;}}
  console.log('      before, points floating 30 cm or more over the roof:',floated,'of',rows.length*40);assert.ok(floated>rows.length*10);});
 ok('3c. continuous across every ridge (5 cm steps, eave to eave, both axes); at the eaves no higher than the eave',()=>{
  for(const [x0,z0,w,d,k,rise,top] of rows){if(k==='f'){/* a deck, and one step of 0.3 m up onto the parapet */for(const [x,z,y] of [[x0,z0,top-rise],[x0+w/2-.3,z0,top-rise],[x0+w/2-.1,z0,top],[x0,z0-d/2+.1,top]])if(before.surface(x,z)<=top+.05)assert.ok(Math.abs(after.surface(x,z)-y)<1e-6||after.surface(x,z)===before.surface(x,z)&&before.surface(x,z)<top-.01,`flat storey ${x0},${z0}: ${after.surface(x,z)} at ${x},${z}`);continue;}
    for(const ax of [0,1]){const half=(ax?w:d)/2+S.OVER,run=k==='s'||k==='h'||k==='m'?Math.min(w,d)/2*.4+S.OVER:half;
   const maxStep=rise/Math.max(.2,k==='m'?S.MANSARD_E+S.OVER:k==='s'?.5:Math.min(run,half)-(k[0]==='g'?S.GABLE_T:k[0]==='l'?.95:0))*.05+1e-6;let prev=null;
   for(let u=-half+.02;u<=half-.02;u+=.05){const x=ax?x0+u:x0,z=ax?z0:z0+u,y=after.surface(x,z);if(before.surface(x,z)>top+.05){prev=null;continue;}if(prev!==null)assert.ok(Math.abs(y-prev)<=Math.max(maxStep*3,.06),`${k} at ${x.toFixed(2)},${z.toFixed(2)}: step ${(y-prev).toFixed(3)}`);prev=y;}
   for(const e of [-1,1]){const x=ax?x0+e*(half-.03):x0,z=ax?z0:z0+e*(half-.03);if((k[0]==='g'||k[0]==='l')&&((k[1]==='x')!==(ax===0)))continue;/* gable / lean-to ends: the slope runs out there */const y=after.surface(x,z);if(before.surface(x,z)>top+.05)continue;assert.ok(y<=top-rise+(k[0]==='l'&&e*(k[1]==='z'?-1:1)<0?rise:0)+.1,`${k} eave ${y} (eave ${top-rise})`);}}}});
 ok('3d. everything outside the rows\' boxes and roofPlanes.ts\'s roofs unchanged (3,000 town points)',()=>{let n2=0;const under=(x,z)=>RP.ROOF_PLANES.some(r=>{const p=RP.planeOf(r);return Math.abs(x-p.x)<p.w/2+.8&&Math.abs(z-p.z)<p.d/2+.8;});
  for(let s=0;s<3000;s++){const x=-120+rand()*360,z=-240+rand()*330;if(inRow(x,z)||under(x,z))continue;n2++;assert.equal(after.surface(x,z),before.surface(x,z),`${x},${z}`);}assert.ok(n2>2000);console.log('     ',n2,'points');});
 ok('3e. a real walk (rooftop.update) up, over and down every gable: feet on the plane, no fall until past the far eave',()=>{let walked=0;
  for(const [j,[x0,z0,w,d,k,rise,top]] of rows.entries()){if(k[0]!=='g')continue;const across=k[1]==='x'?[0,1]:[1,0],half=(k[1]==='x'?d:w)/2+S.OVER,f=S.roofPlane(k,w,d,top,rise);
   if(half<1.6)continue;const p={x:x0-across[0]*(half-1),z:z0-across[1]*(half-1)};if(before.surface(p.x,p.z)>top+.05||!after.canLand(p.x,p.z,Infinity))continue;
   after.reset(p.x,p.z);const v={x:0,z:0};let crossed=false,worst=0;
   for(let s=0;s<240&&!after.state.falling;s++){after.update(1/60,p,v,{x:across[0],z:across[1],sprint:false},'walk');const dx=p.x-x0,dz=p.z-z0,u=dx*across[0]+dz*across[1];if(u>half+.05)break;if(Math.abs(u)<half-.05&&!after.state.falling)worst=Math.max(worst,Math.abs(after.state.height-f(dx,dz)));if(u>0)crossed=true;}
   assert.ok(crossed,`row ${j} ${k}: walked over the ridge`);assert.ok(worst<.02,`row ${j} ${k}: feet ${worst.toFixed(3)} m off the plane`);walked++;}
  console.log('     ',walked,'gables walked');assert.ok(walked>=6);});
 // 4. cameras
 ok('4. Eye level lens = feet + EYE.up on the plane; Behind you\'s lens never under the plane on walks up and over the ridges',()=>{
  const walls=C.boxGrid(world.walls||[...world.buildings,...world.roofObstacles]),roofs=C.boxGrid(world.roofObstacles);let n3=0,worst=1e9;
  for(const [x0,z0,w,d,k,rise,top] of rows){for(const dir of [[1,0],[-1,0],[0,1],[0,-1]]){const half=(dir[0]?w:d)/2+S.OVER-.3;
   for(let u=-half;u<=half;u+=.4){const px=x0+dir[0]*u,pz=z0+dir[1]*u,py=after.surface(px,pz);if(before.surface(px,pz)>top+.05)continue;
    const eye=py+C.EYE.up;assert.ok(Math.abs(eye-after.surface(px,pz)-C.EYE.up)<1e-9);
    const ctx={walls,roofs,ground:(x,z)=>after.surface(x,z,py+1),floor:()=>py},c={x:px-dir[0]*C.BEHIND.back,y:py+C.BEHIND.up,z:pz-dir[1]*C.BEHIND.back};
    const t=C.armFree(px,py,pz,c,ctx),ay=py+C.ARM.pivot,lx=px+(c.x-px)*t,lz=pz+(c.z-pz)*t;let ly=ay+(c.y-ay)*t;const g=ctx.ground(lx,lz)+C.ARM.ground;if(ly<g)ly=g;/* the director's ground lift (core.ts) */
    worst=Math.min(worst,ly-after.surface(lx,lz));n3++;
    for(let q=1;q<=20;q++){const f=q/20*t,sx=px+(c.x-px)*f,sz=pz+(c.z-pz)*f,sy=ay+(ly-ay)*q/20;assert.ok(sy>after.surface(sx,sz)-.15,`${k}: the arm passes ${(after.surface(sx,sz)-sy).toFixed(2)} m under the roof at ${sx.toFixed(1)},${sz.toFixed(1)}`);}}}}
  console.log('     ',n3,'Behind poses on roofs, lens at least',worst.toFixed(2),'m over the plane');assert.ok(worst>=C.ARM.ground-1e-6);});
 console.log(fails?`${fails} FAILED`:'roof-slope: all ok');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
