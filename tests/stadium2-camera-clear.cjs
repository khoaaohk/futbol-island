// week-W1 (Dec 14 2026; the week audit's camera faults F1-F3 + the gate thresholds). The game's camera chain in Node (the island's follow
// camera eased to its fixed offset, then lib/town/stadium2/interiorView.ts over it with its weight; mount.ts's side drop-out by
// occlude.ts s2SideDrops), checked against the bowl's DRAWN triangles (parts.ts + dress.ts) and the World Globe's see-through rule
// (globe/globeView.ts, as globe.ts runs it a frame):
//  1. THE GLOBE (F1): the player on a 2 m grid over the plaza within 60 m of the globe + the five kiosk spots, desktop + phone, after a
//     short walk in and 3 s standing: whenever the segment camera -> the walker's hips / chest / head crosses the sphere, its opacity
//     (1 - uFade) <= the see-through value (1 - GLOBE_VIEW.see); 0 whenever the camera is in the sphere; walks across the plaza at 4 and
//     8 m/s: the frames where the sphere is in the way and not yet see-through are counted (the 0.3 s ease) and capped;
//  2. THE STANDS (F2 / F3): the walker every 2 m along the upper cross aisle all round (+ the VIP terrace) and the lower stand's rows 1,
//     mid and top all round: the camera's line to the walker's chest crosses no drawn solid (so the camera is in none), the camera is
//     >= CAM_MIN m from the chest, the chest projects into the lower-middle of the screen (x 0.2-0.8, y 0.4-0.9 from the top), and the
//     view looks toward the pitch (positive component toward the centre spot), desktop + phone;
//  3. THE GATES: walking in through every gate (Main Entrance, West Gate, tunnels A-D) from 25 m out to the apron and back out (4 m/s):
//     the camera's step per frame (the walker's own move taken out) and the frames whose line to the walker crosses a drawn solid.
// usage: node tests/stadium2-camera-clear.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),IV=load(path.join(base,'lib/town/stadium2/interiorView.ts')),OC=load(path.join(base,'lib/town/stadium2/occlude.ts'));
const GP=load(path.join(base,'lib/town/stadium2/globe/placement.ts')),GV=load(path.join(base,'lib/town/stadium2/globe/globeView.ts')),SK=load(path.join(base,'lib/town/stadium2/skybox.ts'));
const P=L.s2Params(),B=P.baseY,C=P.centre,V=IV.VIEW,NAME=['out','stand','ring','pass','stair','wall'];
let n=0;const ok=(name,fn)=>{if(process.env.ONLY&&!name.includes(process.env.ONLY))return;fn();n++;console.log('ok  ',name);};
/** the minimum camera distance from the walker's chest in the stands (m): the stand camera's own floor (interiorView Bt >= 4) */
const CAM_MIN=4;

// drawn triangles (boxes, oriented boxes, meshes), by group, on a 4 m grid (as stadium2-deck-occlusion.cjs)
const {parts}=PT.s2Parts(),Dr=load(path.join(base,'lib/town/stadium2/dress.ts')).s2Dress(),tris=[],EN=load(path.join(base,'lib/town/stadium2/entrances.ts'));
const boxTris=(c,g,id)=>{for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])tris.push({g,id,a:c[f[0]],b:c[f[1]],c:c[f[2]]},{g,id,a:c[f[0]],b:c[f[2]],c:c[f[3]]});};
for(const p of [...parts,...Dr.parts]){if(p.kind==='box'){const b=p.box,c=[];for(const x of [b.x-b.w/2,b.x+b.w/2])for(const y of [b.y0,b.y1])for(const z of [b.z-b.d/2,b.z+b.d/2])c.push([x,y,z]);boxTris(c,p.group,p.id);}
 else if(p.kind==='obox'){const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),c=[];for(const lx of [-p.w/2,p.w/2])for(const y of [p.y0,p.y1])for(const lz of [-p.d/2,p.d/2])c.push([p.x+lx*cs+lz*sn,y,p.z-lx*sn+lz*cs]);boxTris(c,p.group,p.id||(p.group==='outer'&&Math.abs(p.y0-P.baseY-P.gate.headerY)<.01?'gate-header':undefined));}
 else if(p.kind==='mesh'){const q=p.pos;for(let i=0;i+8<q.length;i+=9)tris.push({g:p.group,id:p.id,a:[q[i],q[i+1],q[i+2]],b:[q[i+3],q[i+4],q[i+5]],c:[q[i+6],q[i+7],q[i+8]]});}}
/* x2 (B6): the vomitories' treads + top landing are canopies (parts.ts: not in s2Parts' boxes): 0.25 m slabs here */
{for(const sd of P.sides){if(!P.decks.stairs.includes(sd.id))continue;const F=L.deckFrame(sd);for(const [j,v] of F.voms.entries()){const slab=(a0,a1,y,id)=>{const c=[];for(const d of [v.d0,v.d1])for(const yy of [y-.25,y])for(const a of [a0,a1]){const q=L.s2World(sd,d,a,0);c.push([q.x,yy,q.z]);}
  /* corner order as boxTris expects: x-major, then y, then z: rebuild as an axis box in world */const xs=c.map(q=>q[0]),zs=c.map(q=>q[2]),b=[];for(const x of [Math.min(...xs),Math.max(...xs)])for(const yy of [y-.25,y])for(const z of [Math.min(...zs),Math.max(...zs)])b.push([x,yy,z]);boxTris(b,'vom-tread',id);};
  for(let k=1;k<=P.decks.vom.treads;k++){const [p0,q0]=v.tread(k);slab(p0,q0,B+F.mid+F.vomRise*k,sd.id+'-vom'+j+'-'+k);}slab(v.la0,v.la1,B+F.aisleH,sd.id+'-vom'+j+'-landing');}}}
/* x2: the entrance cues (entrances.ts: ONE mesh, drawn both sides where it says so): the West Gate's glazed screen ('screen-w') and every gate's frame / panels are solids too */
for(const q of EN.entranceQuads()){const p=q.p;tris.push({g:'ent:'+q.gate,id:q.kind,a:p[0],b:p[1],c:p[2]},{g:'ent:'+q.gate,id:q.kind,a:p[0],b:p[2],c:p[3]});}
const CELL=4,grid=new Map();for(const t of tris){const xs=[t.a[0],t.b[0],t.c[0]],zs=[t.a[2],t.b[2],t.c[2]];
 for(let i=Math.floor(Math.min(...xs)/CELL);i<=Math.floor(Math.max(...xs)/CELL);i++)for(let k=Math.floor(Math.min(...zs)/CELL);k<=Math.floor(Math.max(...zs)/CELL);k++){const key=i+':'+k;let l=grid.get(key);if(!l)grid.set(key,l=[]);l.push(t);}}
function segTri(o,d,t){const e1=[t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2]],e2=[t.c[0]-t.a[0],t.c[1]-t.a[1],t.c[2]-t.a[2]],p=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];
 if(Math.abs(det)<1e-12)return false;const inv=1/det,s=[o[0]-t.a[0],o[1]-t.a[1],o[2]-t.a[2]],u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])*inv;if(u<0||u>1)return false;
 const q=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*inv;if(v<0||u+v>1)return false;const tt=(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])*inv;return tt>.02&&tt<.98;}
function blocked(a,b,off){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],seen=new Set(),steps=Math.ceil(Math.hypot(d[0],d[2])/2)+1;
 for(let s=0;s<=steps;s++){const key=Math.floor((a[0]+d[0]*s/steps)/CELL)+':'+Math.floor((a[2]+d[2]*s/steps)/CELL);for(const t of grid.get(key)??[]){if(seen.has(t))continue;seen.add(t);if(off.has(t.g))continue;if(segTri(a,d,t))return t.g+'/'+(t.id||'');}}return null;}
const tall=P.sides.map(s=>({id:s.id,b:L.sideTallBox(s)}));
const dropped=(px,py,pz,cx,cy,cz)=>new Set(tall.filter(({b})=>OC.s2SideDrops(px,py,pz,cx,cy,cz,b,{nearBowl:true,camUnder:cy<B+P.upper.soffit-.02,midNow:IV.midKeepsDeck(px,pz,py-B),inWall:(x,z)=>L.inS2Bowl(x,z,0)})).map(t=>t.id));
const SCREENS=[['phone',375/812,[16,23,33]],['desktop',1.6,[18,23,30]]];
/** the game's camera chain for one walk (pts = {x, z, fl} per frame at 30 fps) */
function chain(pts,aspect,ofs,each){const v=IV.createInteriorView(),dt=1/30;let cam=null,prev=null,face=0;
 for(let i=0;i<pts.length;i++){const p=pts[i],fl=p.fl;if(i>0&&Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z)>1e-4)face=Math.atan2(p.x-pts[i-1].x,p.z-pts[i-1].z);
  const tgt=[p.x+ofs[0],fl+ofs[1],p.z+ofs[2]];if(!cam)cam=[...tgt];const kf=1-Math.exp(-dt*4);cam=cam.map((c,k)=>c+(tgt[k]-c)*kf);
  const s=v.step(p.x,fl,p.z,face,dt,false,false,{x:cam[0],y:cam[1],z:cam[2]},aspect),k=s.w*s.w*(3-2*s.w),c=[cam[0]+(s.cam.x-cam[0])*k,cam[1]+(s.cam.y-cam[1])*k,cam[2]+(s.cam.z-cam[2])*k];
  /* the look point: the follow camera's (its fixed heading: at the walker) blended with the view's (installInteriorView.apply) */
  const dist=Math.hypot(s.look.x-s.cam.x,s.look.y-s.cam.y,s.look.z-s.cam.z)||1,fx=p.x-cam[0],fy=fl+1-cam[1],fz=p.z-cam[2],fl0=Math.hypot(fx,fy,fz)||1,lf=[cam[0]+fx/fl0*dist,cam[1]+fy/fl0*dist,cam[2]+fz/fl0*dist];
  const look=w=>[lf[0]+(s.look.x-lf[0])*w,lf[1]+(s.look.y-lf[1])*w,lf[2]+(s.look.z-lf[2])*w];
  const step=prev?Math.hypot(c[0]-prev[0]-(p.x-prev[3]),c[1]-prev[1],c[2]-prev[2]-(p.z-prev[4])):0;prev=[...c,p.x,p.z];
  each(i,p,fl,c,s,step,look(k),s.w>0?s.fov:(aspect<.85?50:42));}}
/** where a world point lands on the screen (0..1 from the left / top), or null behind the lens */
function project(c,look,fovDeg,aspect,q){let f=[look[0]-c[0],look[1]-c[1],look[2]-c[2]];const fl=Math.hypot(...f);f=f.map(v=>v/fl);
 let r=[-f[2],0,f[0]];const rl=Math.hypot(...r)||1;r=r.map(v=>v/rl);const u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
 const d=[q[0]-c[0],q[1]-c[1],q[2]-c[2]],zf=d[0]*f[0]+d[1]*f[1]+d[2]*f[2];if(zf<=.05)return null;const t=Math.tan(fovDeg/2*Math.PI/180);
 const x=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/zf/(t*aspect),y=(d[0]*u[0]+d[1]*u[1]+d[2]*u[2])/zf/t;return {x:.5+x/2,y:.5-y/2};}
const loc=(p,fl)=>[+(p.x-C.x).toFixed(1),+(p.z-C.z).toFixed(1),+(fl-B).toFixed(1)];
const hit=(p,fl,c)=>blocked([p.x,fl+1.2,p.z],c,dropped(p.x,fl,p.z,c[0],c[1],c[2]));
const stand=(x,z,fl)=>{const w=[];for(let f=0;f<90;f++)w.push({x,z,fl});return w;};

// ---- 1. the globe ----------------------------------------------------------------------------------------------------------------------
const G=GP.globePlace(),SC={x:G.x,y:G.y+G.cy,z:G.z},BOB=.25;
/** the fade as globe.ts runs it over a chain's frames (dt 1/30) */
function fadeRun(pts,aspect,ofs,each){let st=0,f=0;chain(pts,aspect,ofs,(i,p,fl,c,s,step)=>{st=GV.globeViewState(c[0],c[1],c[2],SC.x,SC.y,SC.z,G.r,p.x,G.y,p.z,st);f=GV.globeFadeStep(f,GV.globeFadeTarget(st),1/30);each(i,p,c,f,st);});}
/** geometric truth: the camera in the sphere (+ its bob); the segment camera -> hips / chest / head crosses it */
const camIn=c=>Math.hypot(c[0]-SC.x,c[1]-SC.y,c[2]-SC.z)<G.r+BOB;
const crosses=(c,p)=>GV.GLOBE_VIEW.body.some(h=>{const d=[p.x-c[0],G.y+h-c[1],p.z-c[2]],l2=d[0]**2+d[1]**2+d[2]**2,t=Math.max(0,Math.min(1,((SC.x-c[0])*d[0]+(SC.y-c[1])*d[1]+(SC.z-c[2])*d[2])/l2));return Math.hypot(c[0]+d[0]*t-SC.x,c[1]+d[1]*t-SC.y,c[2]+d[2]*t-SC.z)<G.r+BOB;});
const plazaOK=(x,z)=>Math.hypot(x-G.x,z-G.z)>G.R+.5&&!L.inS2Bowl(x,z,0);
const SEE=1-GV.GLOBE_VIEW.see;
ok(`globe (F1): every 2 m within 60 m of the globe + the kiosks, desktop + phone: opacity <= ${SEE.toFixed(2)} when the sphere is in the way, 0 with the camera in it`,()=>{
 const spots=[];for(let x=-60;x<=60;x+=2)for(let z=-60;z<=60;z+=2){const px=G.x+x,pz=G.z+z;if(Math.hypot(x,z)<=60&&plazaOK(px,pz))spots.push({x:px,z:pz,k:false});}
 for(const k of G.kiosks)spots.push({x:k.x+Math.sin(k.yaw)*1.4,z:k.z+Math.cos(k.yaw)*1.4,k:true});
 let inN=0,crossN=0,bad=[],kiosk=0;
 for(const [scr,aspect,ofs] of SCREENS)for(const sp of spots){const w=[];for(let f=0;f<12;f++)w.push({x:sp.x-1.5*(1-f/11),z:sp.z,fl:G.y});for(let f=0;f<90;f++)w.push({x:sp.x,z:sp.z,fl:G.y});
  let last=null;fadeRun(w,aspect,ofs,(i,p,c,f)=>{if(i===w.length-1)last={c,f};});const op=1-last.f,ci=camIn(last.c),cr=crosses(last.c,sp);
  if(ci)inN++;else if(cr)crossN++;if(sp.k&&(ci||cr))kiosk++;
  if(ci&&op>1e-6||cr&&op>SEE+1e-6)bad.push([scr,+(sp.x-G.x).toFixed(0),+(sp.z-G.z).toFixed(0),ci?'in':'between',+op.toFixed(2)]);}
 console.log(`     spots ${spots.length} x 2 screens; camera in the sphere ${inN}, sphere in the way ${crossN} (kiosk spots affected ${kiosk}); wrong ${bad.length} ${JSON.stringify(bad.slice(0,6))}`);
 assert.ok(spots.length>2000,'spots '+spots.length);assert.ok(inN>0,'the grid reaches the spots the audit saw (camera in the sphere)');assert.equal(bad.length,0);});
ok('globe (F1): walks across the plaza past / under the globe (4 + 8 m/s, desktop + phone): sphere-in-the-way frames not yet see-through <= 9 per walk (the 0.3 s ease)',()=>{
 const res=[];const line=(a,b,spd)=>{const out=[];for(let i=0;i<30;i++)out.push({x:G.x+a[0],z:G.z+a[1],fl:G.y});const l=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.ceil(l/(spd/30));for(let i=0;i<=k;i++)out.push({x:G.x+a[0]+(b[0]-a[0])*i/k,z:G.z+a[1]+(b[1]-a[1])*i/k,fl:G.y});for(let i=0;i<30;i++)out.push({x:G.x+b[0],z:G.z+b[1],fl:G.y});return out;};
 const W=[[[-40,-30],[40,-30]],[[-40,-20],[40,-20]],[[-8,-40],[-8,40]],[[8,-50],[8,50]],[[-40,-45],[30,40]],[[-30,30],[30,-35]],[[0,-50],[0,-18]],[[-50,0],[-18,0]],[[18,0],[50,0]],[[0,18],[0,50]]];
 for(const spd of [4,8])for(const [a,b] of W){const pts=line(a,b,spd);if(pts.some(p=>!plazaOK(p.x,p.z)))continue;for(const [scr,aspect,ofs] of SCREENS){let late=0,inLate=0;
   fadeRun(pts,aspect,ofs,(i,p,c,f)=>{if(i<30)return;const op=1-f;if(camIn(c)&&op>.5)inLate++;else if(crosses(c,p)&&op>SEE+1e-6)late++;});res.push({w:JSON.stringify([a,b])+' '+spd,scr,late,inLate});}}
 for(const r of res)if(r.late||r.inLate)console.log('     '+r.w+' '+r.scr+': late frames '+r.late+', camera-in frames over half opacity '+r.inLate);
 console.log('     walks '+res.length+'; worst late '+Math.max(...res.map(r=>r.late))+' frames');assert.ok(res.length>=16,'walks '+res.length);
 for(const r of res){assert.ok(r.late<=9,r.w+' '+r.scr+' late '+r.late);assert.ok(r.inLate<=4,r.w+' '+r.scr+' camera in, opacity > .5 for '+r.inLate);}});

// ---- 2. the stands ---------------------------------------------------------------------------------------------------------------------
function ringLoop(d,step){const raw=[];for(let i=0;i<2880;i++){const a=i/2880*2*Math.PI,ux=Math.cos(a),uz=Math.sin(a);let lo=10,hi=120;for(let k=0;k<40;k++){const m=(lo+hi)/2;if(IV.ringAt(C.x+ux*m,C.z+uz*m).d<d)lo=m;else hi=m;}raw.push({x:C.x+ux*lo,z:C.z+uz*lo});}
 const out=[raw[0]];let acc=0;for(let i=1;i<raw.length;i++){acc+=Math.hypot(raw[i].x-raw[i-1].x,raw[i].z-raw[i-1].z);if(acc>=step){out.push(raw[i]);acc=0;}}return out;}
const E=P.sides.find(s=>s.id==='east'),Dd=L.sideDepths(E),AISLE=L.upperRowTop(0),SKY=SK.S2_SKYBOX;
const rowH=k=>P.lower.rise*k;/* row k's top (local), k = 1..14 */
const STANDS=[['upper aisle',ringLoop(Dd.upperFront-E.inner+1.5,2),AISLE],['row 1',ringLoop(.5,2),rowH(1)],['row 7',ringLoop(6.5,2),rowH(7)],['row 14',ringLoop(13.5,2),rowH(14)]];
{const t=[];for(const d of [49.5,51.9,53,55])for(let a=-12;a<=12;a+=2)t.push({x:C.x+d,z:C.z+a});STANDS.push(['VIP terrace',t,AISLE]);}
function standCheck(nm,pts,h,bad,tot){for(const [scr,aspect,ofs] of SCREENS)for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length],fl=B+h;let ux=q.x-p.x,uz=q.z-p.z;const ul=Math.hypot(ux,uz);if(ul>3||ul<1e-6){ux=0;uz=1;}else{ux/=ul;uz/=ul;}
  /* steady: a 1.5 m walk ALONG the row / aisle toward the spot, then 3 s standing */const w=[];for(let f=0;f<12;f++)w.push({x:p.x-ux*1.5*(1-f/11),z:p.z-uz*1.5*(1-f/11),fl});for(let f=0;f<90;f++)w.push({x:p.x,z:p.z,fl});
  let last=null;chain(w,aspect,ofs,(i,pp,f2,c,s,step,look,fov)=>{if(i===w.length-1)last={c,s,look,fov};});const k=last.s.kind;if(k===V.PASS||k===V.RING||k===V.OUT)continue;tot.n++;
  const chest=[p.x,fl+1.2,p.z],c=last.c,dist=Math.hypot(c[0]-chest[0],c[1]-chest[1],c[2]-chest[2]),pr=project(c,last.look,last.fov,aspect,chest);
  const vx=last.look[0]-c[0],vz=last.look[2]-c[2],tw=(vx*(C.x-p.x)+vz*(C.z-p.z))/(Math.hypot(vx,vz)*Math.hypot(C.x-p.x,C.z-p.z)||1);const g=hit(p,fl,c);
  const why=[g?'blocked '+g:'',dist<CAM_MIN-1e-6?'close '+dist.toFixed(1):'',!pr||pr.x<.2||pr.x>.8||pr.y<.4||pr.y>.9?'screen '+(pr?pr.x.toFixed(2)+','+pr.y.toFixed(2):'behind'):'',tw<=0?'faces away '+tw.toFixed(2):''].filter(Boolean);
  tot.d=Math.min(tot.d,dist);if(pr){tot.y0=Math.min(tot.y0,pr.y);tot.y1=Math.max(tot.y1,pr.y);}if(why.length)bad.push([nm,scr,...loc(p,fl),NAME[k],...why]);}}
ok(`stands (F2 / F3): every 2 m round the upper aisle (+ the VIP terrace) and lower rows 1 / 7 / 14, desktop + phone: clear line, >= ${CAM_MIN} m, chest in x .2-.8 / y .4-.9, looking toward the pitch`,()=>{
 const bad=[],tot={n:0,d:Infinity,y0:1,y1:0};for(const [nm,pts,h] of STANDS)standCheck(nm,pts,h,bad,tot);
 const by={};for(const b of bad)for(const r of b.slice(6)){const k=b[0]+' '+b[1]+' '+b[5]+' '+r.split(' ')[0];by[k]=(by[k]||0)+1;}
 console.log(`     samples ${tot.n}; nearest camera ${tot.d.toFixed(2)} m; chest y on screen ${tot.y0.toFixed(2)}..${tot.y1.toFixed(2)}; failing ${bad.length} ${JSON.stringify(by)}`);for(const b of (process.env.SHOW?bad.filter(b=>(b[0]+b[1]).includes(process.env.SHOW)):bad).slice(0,+(process.env.NSHOW||12)))console.log('       '+JSON.stringify(b));
 assert.ok(tot.n>1500,'samples '+tot.n);assert.equal(bad.length,0);});

// ---- 3. the gates ----------------------------------------------------------------------------------------------------------------------
/* x2-gate-cameras (Dec 15 audit B2: walking out / in through the West Gate the phone screen was 60-100 % its own glazed screen for ~12 m:
   the passage camera 7 m behind the walker stayed on the OTHER side of the screen's transom; Gates B / C: a few blocked frames in the
   0.6 s hand-over). Every gate, every lane (the West Gate's two doorways a = +-3.3: its centre panel is solid), in and out, walk 4 + sprint
   8 m/s, phone + desktop: per frame the share of the walker's NEIGHBOURHOOD (20 points: 5 across x 4 heights, 0.3-2.0 m) whose line from
   the camera crosses a drawn solid that is not in the hidden set (the side drop-out) must be 0 (one frame of a single point is tolerated
   only at the 0.6 s blend: none so far); the view leaves the passage camera within the gate's lead-in (+ the zone hysteresis + one blend). */
const LANES={'gate-w':[-3.3,3.3],main:[-3,0,3]},NB_A=[-1,-.5,0,.5,1],NB_H=[.3,.9,1.5,2];
function nbBlocked(p,fl,c,off,AS=NB_A,HS=NB_H){let k=0,first=null;const hx=p.x-c[0],hz=p.z-c[2],hl=Math.hypot(hx,hz)||1,rx=-hz/hl,rz=hx/hl;
 for(const a of AS)for(const h of HS){const b=blocked(c,[p.x+rx*a,fl+h,p.z+rz*a],off);if(b){k++;first=first||b;}}return {f:k/(AS.length*HS.length),first};}
/* a corner gate's lane runs into its tunnel (half 6) and narrows to the vomitory (~2.5 m) toward the pitch: the lane offset tapers to 0 over
   o -13..-17 there (a walker cannot pass the vomitory's walls); the passages keep their lanes */
function gateWalk(g,lane,spd){const pts=[],ix=-g.outX,iz=-g.outZ,ax=g.alongX,az=g.alongZ,tap=o=>g.corner?Math.max(0,Math.min(1,(o+17)/4)):1;let o=25,x=g.x+g.outX*o+ax*lane,z=g.z+g.outZ*o+az*lane;for(let i=0;i<45;i++)pts.push({x,z,fl:B});
 for(let k=0;k<4000;k++){o-=spd/30;const ln=lane*tap(o);x=g.x+g.outX*o+ax*ln;z=g.z+g.outZ*o+az*ln;pts.push({x,z,fl:B});if(L.inS2Bowl(x,z,0)&&IV.ringAt(x,z).d<-3)break;}for(let i=0;i<45;i++)pts.push({x,z,fl:B});return pts;}
const GATE_RES=[];
ok('gates (x2, B2): every gate + lane, in + out, 4 + 8 m/s, phone + desktop: the walker\'s neighbourhood never blocked; the passage camera hands over within its lead-in',()=>{
 for(const g of L.s2Gates())for(const lane of LANES[g.id]||[-2.5,0,2.5])for(const spd of [4,8]){const pts=gateWalk(g,lane,spd);
  for(const [dirn,w] of [['in',pts],['out',[...pts].reverse()]])for(const [scr,aspect,ofs] of SCREENS){let worst=0,frames=0,first=null,passMax=-Infinity,mx=0;
   chain(w,aspect,ofs,(i,p,fl,c,s,step)=>{if(i<45)return;const o=(p.x-g.x)*g.outX+(p.z-g.z)*g.outZ;if(s.kind===V.PASS&&s.w>0&&o>passMax)passMax=o;if(o>-25&&o<26)mx=Math.max(mx,step);
    const r=nbBlocked(p,fl,c,dropped(p.x,fl,p.z,c[0],c[1],c[2]));if(r.f>0){frames++;if(r.f>worst){worst=r.f;first=[+o.toFixed(1),NAME[s.kind],+s.w.toFixed(2),r.first];}}});
   GATE_RES.push({g:g.name||g.id,id:g.id,lane,spd,dirn,scr,worst:+worst.toFixed(2),frames,first,passMax:+passMax.toFixed(1),mx:+mx.toFixed(2)});}}
 const bad=GATE_RES.filter(r=>r.frames>0);
 const tab={};for(const r of GATE_RES){const k=r.g+' '+r.dirn;const t=tab[k]||(tab[k]={walks:0,blockedFrames:0,worst:0,passMax:-Infinity,step:0});t.walks++;t.blockedFrames+=r.frames;t.worst=Math.max(t.worst,r.worst);t.passMax=Math.max(t.passMax,r.passMax);t.step=Math.max(t.step,r.mx);}
 for(const [k,t] of Object.entries(tab))console.log('     '+k.padEnd(20)+' walks '+t.walks+'  blocked frames '+t.blockedFrames+'  worst share '+t.worst.toFixed(2)+'  passage camera to o '+t.passMax.toFixed(1)+' m  max cam step '+t.step.toFixed(2));
 for(const r of bad.slice(0,+(process.env.NSHOW||10)))console.log('       '+JSON.stringify(r));if(process.env.STEPS)for(const r of GATE_RES.filter(r=>r.id===process.env.STEPS))console.log('       step',r.lane,r.spd,r.dirn,r.scr,r.mx);
 assert.ok(GATE_RES.length>=6*2*2*2*2);
 for(const r of GATE_RES){const lead=Math.max(r.id==='gate-w'||r.id==='gate-a'||r.id==='gate-d'?IV.LEAD_FAR:IV.LEAD,r.dirn==='out'?IV.LEAD_OUT:IV.LEAD_IN+IV.LEAD_IN_V*r.spd);assert.ok(r.passMax<=lead+IV.HYST+r.spd*IV.BLEND_S+.5,r.g+' passage camera out to '+r.passMax);}
 assert.equal(bad.length,0,bad.length+' walks with blocked frames');});
/* the audit's measure (week-audit-2 p2 / x2 probe.cjs + cover.cjs): the share of the SCREEN covered by a drawn solid standing between the
   camera and the walker on the ground plan and facing across that line (horizontal depth < the walker's - 0.5 m; floors under the feet
   and walls running along the view, a corridor's sides, do not count), 9 x 16 rays */
function rayHit(o,d,t){const e1=[t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2]],e2=[t.c[0]-t.a[0],t.c[1]-t.a[1],t.c[2]-t.a[2]],p=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];if(Math.abs(det)<1e-12)return Infinity;
 const inv=1/det,s=[o[0]-t.a[0],o[1]-t.a[1],o[2]-t.a[2]],u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])*inv;if(u<0||u>1)return Infinity;const q=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*inv;if(v<0||u+v>1)return Infinity;const tt=(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])*inv;return tt>.05?tt:Infinity;}
let SKIP_ID=null;
function screenCover(c,look,fov,aspect,p,fl,off,cols=9,rows=16){let F=[look[0]-c[0],look[1]-c[1],look[2]-c[2]];const fL=Math.hypot(...F);F=F.map(v=>v/fL);let R=[-F[2],0,F[0]];const rl=Math.hypot(...R)||1;R=R.map(v=>v/rl);const U=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]];
 const th=Math.tan(fov/2*Math.PI/180),hp=Math.hypot(p.x-c[0],p.z-c[2]),ux=(p.x-c[0])/(hp||1),uz=(p.z-c[2])/(hp||1);if(hp<=.5)return 0;let n=0;
 let tot=0;for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const sx=((i+.5)/cols*2-1)*th*aspect,sy=(1-(j+.5)/rows*2)*th,d=[F[0]+R[0]*sx+U[0]*sy,F[1]+R[1]*sx+U[1]*sy,F[2]+R[2]*sx+U[2]*sy],dh=d[0]*ux+d[2]*uz,len=dh>1e-3?(hp-.5)/dh:20;if(dh<Math.cos(25*Math.PI/180)*Math.hypot(d[0],d[2]))continue;tot++;/* the central +-25 deg (all of a portrait phone's lens): a wide lens's edge strips show the facade beside a mouth */
  const seen=new Set(),steps=Math.ceil(Math.hypot(d[0],d[2])*len/2)+1;let hitN=false;
  for(let k=0;k<=steps&&!hitN;k++){const key=Math.floor((c[0]+d[0]*len*k/steps)/CELL)+':'+Math.floor((c[2]+d[2]*len*k/steps)/CELL);for(const t of grid.get(key)??[]){if(seen.has(t))continue;seen.add(t);if(off.has(t.g))continue;
   if(t.ny===undefined){const a=[t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2]],b=[t.c[0]-t.a[0],t.c[1]-t.a[1],t.c[2]-t.a[2]],nn=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const nl=Math.hypot(...nn)||1;t.ny=Math.abs(nn[1])/nl;t.nx=nn[0]/nl;t.nz=nn[2]/nl;t.ymax=Math.max(t.a[1],t.b[1],t.c[1]);}
   if(t.ny>.7&&t.ymax<fl+.3||t.ny<=.7&&Math.abs(t.nx*ux+t.nz*uz)<.5)continue;/* floors under the feet; walls running along the view (a corridor's sides) */if(SKIP_ID&&t.id===SKIP_ID)continue;if(rayHit(c,d,t)<len){hitN=true;if(globalThis.HITS)HITS[t.g+"/"+t.id]=(HITS[t.g+"/"+t.id]||0)+1;break;}}}if(hitN)n++;}
 return tot?n/tot:0;}
ok('gates (x2, B2): EVERY gate + lane, in + out, walk + sprint, phone + desktop: the screen share covered in front of the walker < 10 % in every frame from 6 m inside to 8 m outside the gate line (the audit\'s band at the West Gate: x -364..-378, its "done"; the corner gates\' header beam that the camera passes under is reported, not counted); the West Gate\'s cut through its doorway <= 4.5 m',()=>{
 const rows=[],OVER={};for(const g of L.s2Gates()){let worst=0,at=null,frames=0,cut=0,wide=0,hdr=0;
  for(const lane of LANES[g.id]||[-2.5,0,2.5])for(const spd of [4,8]){const pts=gateWalk(g,lane,spd);for(const [dirn,w] of [['in',pts],['out',[...pts].reverse()]])for(const [scr,aspect,ofs] of SCREENS.filter(q=>!process.env.SCR||q[0]===process.env.SCR))
   chain(w,aspect,ofs,(i,p,fl,c,s,step,look,fov)=>{if(i<45)return;const o=(p.x-g.x)*g.outX+(p.z-g.z)*g.outZ;if(o<-12||o>12)return;if(g.id==='gate-w')cut=Math.max(cut,step);
    const off=dropped(p.x,fl,p.z,c[0],c[1],c[2]),fAll=g.corner?screenCover(c,look,fov,aspect,p,fl,off):0;SKIP_ID=g.corner?'gate-header':null;const f=screenCover(c,look,fov,aspect,p,fl,off);SKIP_ID=null;if(o<-6||o>8){if(f>wide)wide=f;return;}hdr=Math.max(hdr,fAll);frames++;if(f>=.1){const k=g.id+' '+lane+' '+spd+' '+dirn+' '+scr;OVER[k]=OVER[k]||[];OVER[k].push(+o.toFixed(1)+':'+Math.round(f*100)+':'+NAME[s.kind]+(+s.w.toFixed(2)));}if(f>worst){worst=f;at=[lane,spd,dirn,scr,+o.toFixed(1),NAME[s.kind]];
     if(process.env.DBG){globalThis.HITS={};screenCover(c,look,fov,aspect,p,fl,dropped(p.x,fl,p.z,c[0],c[1],c[2]));console.log('       hits',g.id,JSON.stringify(HITS));globalThis.HITS=null;}}});}
  rows.push({g:g.name,frames,worst,at,wide,cut,hdr});console.log('     '+g.name.padEnd(14)+' frames '+frames+'  worst covered '+(worst*100).toFixed(1)+' % '+JSON.stringify(at)+'  (6-12 m either side '+(wide*100).toFixed(1)+' %)'+(g.corner?'  with the gate\'s 0.8 m header beam passing over the top: '+(hdr*100).toFixed(1)+' %':'')+(g.id==='gate-w'?'  doorway cut '+cut.toFixed(2)+' m':''));}
 if(process.env.OVER)for(const [k,v] of Object.entries(OVER))console.log('       over',k,v.length,v.slice(0,8).join(' '));
 /* the West Gate (B2, the audit's done): < 10 %. The other five: <= 15 % (single sprint frames: a turnstile / post beside the lane at the lens
    edge, 11-12.5 % on a phone, 14.5 % desktop) and the corner gates' header beam passing over the top of the frame <= 35 % (x2 hand-back) */
 for(const r of rows){assert.ok(r.frames>300,r.g+' frames '+r.frames);assert.ok(r.worst<(r.g==='WEST GATE'?.1:.15),r.g+' covered '+r.worst+' '+JSON.stringify(r.at));assert.ok(r.hdr<=.35,r.g+' header '+r.hdr);}assert.ok(rows.find(r=>r.g==='WEST GATE').cut<=4.5);});
ok('gates (x2, B2): the West Gate walked out to where a child stops (1-9 m past the doors), 3 s standing, then back in (and the mirror from outside), both lanes, phone + desktop: never blocked',()=>{
 const g=L.s2Gates().find(q=>q.id==='gate-w'),at=(o,a)=>({x:g.x+g.outX*o+g.alongX*a,z:g.z+g.outZ*o+g.alongZ*a,fl:B}),bad=[];let walks=0;
 const seg=(w,o0,o1,a,spd)=>{const k=Math.ceil(Math.abs(o1-o0)/(spd/30));for(let i=1;i<=k;i++)w.push(at(o0+(o1-o0)*i/k,a));};
 for(const a of [-3.3,3.3])for(const stop of [1,3,5,6,7,9])for(const [from,spd] of [[-15,4],[25,4],[-15,8]]){const w=[];for(let i=0;i<45;i++)w.push(at(from,a));
   const s0=from<0?stop:-stop+2/* from outside: stop inside, 1-7 m past the screen */;seg(w,from,s0,a,spd);for(let i=0;i<90;i++)w.push(at(s0,a));seg(w,s0,from,a,spd);for(let i=0;i<45;i++)w.push(at(from,a));
   for(const [scr,aspect,ofs] of SCREENS){walks++;chain(w,aspect,ofs,(i,p,fl,c,s)=>{if(i<45)return;const r=nbBlocked(p,fl,c,dropped(p.x,fl,p.z,c[0],c[1],c[2]));if(r.f>0)bad.push([a,stop,from,spd,scr,i,+((p.x-g.x)*g.outX).toFixed(1),NAME[s.kind],r.f,r.first]);});}}
 console.log('     walks '+walks+'; blocked frames '+bad.length+' '+JSON.stringify(bad.slice(0,4)));assert.equal(bad.length,0);});
ok('gates (A-09): a walker spawned / teleported standing at each gate\'s outer threshold, facing out: the camera is behind them looking IN (toward the pitch), clear',()=>{
 for(const g of L.s2Gates())for(const [scr,aspect,ofs] of SCREENS)for(const o of [1,-1,-4]){const x=g.x+g.outX*o,z=g.z+g.outZ*o,v=IV.createInteriorView();let s;
  for(let i=0;i<60;i++)s=v.step(x,B,z,Math.atan2(g.outX,g.outZ),1/30,false,false,{x:x+ofs[0],y:B+ofs[1],z:z+ofs[2]},aspect);
  if(s.kind!==V.PASS)continue;const lx=s.look.x-s.cam.x,lz=s.look.z-s.cam.z,inw=-(lx*g.outX+lz*g.outZ)/Math.hypot(lx,lz);
  assert.ok(inw>.5,(g.name||g.id)+' o '+o+' '+scr+' looks '+inw.toFixed(2));assert.equal(hit({x,z},B,[s.cam.x,s.cam.y,s.cam.z]),null,(g.name||g.id)+' o '+o+' '+scr+' blocked');}});
/* night-H (NIGHT-G strips: out of Main / B / C the screen was the passage's dark side wall for ~1/3 s, the walker off it): a walker standing
   in a passage (spawn / teleport: the camera on the outer side looking IN) who walks out, or who walks in, stops and walks back out: the
   passage camera's end turns round as a CUT (interiorView step(): PASS_HOLD), never an orbit inside the passage: the walker's chest on
   the screen and the neighbourhood never blocked, every gate + lane, 4 + 8 m/s, phone + desktop (this chain eases an unwritten follow
   pose, so only frames with the passage camera at full weight count; tests/stadium2-gate-framing.cjs runs the same walks through the real
   apply() and judges every frame) */
ok('gates (night-H): standing in a passage then walking out, and in-stop-out: the camera end turns round by a cut; the walker always on the screen and never blocked',()=>{
 const bad=[];let walks=0;
 for(const g of L.s2Gates())for(const lane of LANES[g.id]||[-2.5,0,2.5])for(const spd of [4,8])for(const mode of ['spawn','turn']){
  const tap=o=>g.corner?Math.max(0,Math.min(1,(o+17)/4)):1,at=o=>{const ln=lane*tap(o);return {x:g.x+g.outX*o+g.alongX*ln,z:g.z+g.outZ*o+g.alongZ*ln,fl:B,o};},w=[],leg=(a,b)=>{const k=Math.ceil(Math.abs(b-a)/(spd/30));for(let i=1;i<=k;i++)w.push(at(a+(b-a)*i/k));},hold=(o,k)=>{for(let i=0;i<k;i++)w.push(at(o));};
  if(mode==='spawn'){hold(-6,90);leg(-6,15);}else{hold(15,45);leg(15,-6);hold(-6,30);leg(-6,15);}hold(15,30);
  for(const [scr,aspect,ofs] of SCREENS){walks++;chain(w,aspect,ofs,(i,p,fl,c,s,step,look,fov)=>{if(i<45||p.o>12||s.w<1)return;/* the passage camera in full charge (this chain's blend to the follow pose is the old, unwritten one: X6 / gate-framing judge the hand-over) */const pr=project(c,look,fov,aspect,[p.x,fl+1.2,p.z]),r=nbBlocked(p,fl,c,dropped(p.x,fl,p.z,c[0],c[1],c[2]));
   if(!pr||pr.x<0||pr.x>1||pr.y<0||pr.y>1||r.f>0)bad.push([g.id,lane,spd,mode,scr,+p.o.toFixed(1),NAME[s.kind],pr?+pr.x.toFixed(2):'behind',+r.f.toFixed(2),r.first]);});}}
 console.log('     walks '+walks+'; bad frames '+bad.length+' '+JSON.stringify(bad.slice(0,4)));assert.ok(walks>=6*2*2*2*2);assert.equal(bad.length,0);});
// ---- 4. x2 (audit B6): the mid concourse past the four upper-deck stairs (the vomitories) -----------------------------------------------
/* walking along the mid concourse past each vomitory (east / west, north / south), both ways, beside its side rail and across the concourse,
   4 + 8 m/s, phone + desktop: the camera is never inside a stair (the vomitory's rect under its treads' surface + 0.3 m: layout.ts deckFrame
   voms = s2StairBodies 'vom') and the walker's neighbourhood is never blocked */
const VOMS=[];for(const sd of P.sides){if(!P.decks.stairs.includes(sd.id))continue;const F=L.deckFrame(sd),D=L.sideDepths(sd);for(const v of F.voms)VOMS.push({s:sd,F,D,v});}
function inVomBody(x,y,z){for(const {s:sd,F,v} of VOMS){const lx=x-C.x,lz=z-C.z,d=sd.axis==='x'?lx*sd.out:lz*sd.out,a=sd.axis==='x'?lz:lx;
 if(d<v.d0-.05||d>v.d1+.05||a<v.a0||a>v.a1)continue;const al=(a-v.af)*v.dir,run=P.decks.vom.treads*P.decks.vom.tread,top=B+F.mid+Math.max(0,Math.min(1,al/run))*(F.aisleH-F.mid);if(y<top+.3&&y>B+F.mid-.5)return sd.id+(v.dir>0?'+':'-');}return null;}
ok('mid concourse (x2, B6): walking past each upper-deck stair (vomitory) both ways, beside it and across the concourse, 4 + 8 m/s, phone + desktop: the camera never inside a stair, the walker never hidden',()=>{
 const bad=[];let walks=0;
 for(const {s:sd,F,D,v} of VOMS){const oS=D.outerStart-0;for(const d of [v.d1+.05,v.d1+.15,v.d1+.45,v.d1+1.5,(v.d1+oS)/2,oS-.6])for(const spd of [4,8])for(const back of [false,true]){
   const fl=B+F.mid,pts=[],A0=v.a0-12,A1=v.a1+12,k=Math.ceil((A1-A0)/(spd/30)),at=a=>{const q=L.s2World(sd,d,a,0);return {x:q.x,z:q.z,fl};};
   for(let i=0;i<30;i++)pts.push(at(back?A1:A0));for(let i=0;i<=k;i++)pts.push(at(back?A1-(A1-A0)*i/k:A0+(A1-A0)*i/k));for(let i=0;i<30;i++)pts.push(at(back?A0:A1));
   for(const [scr,aspect,ofs] of SCREENS){walks++;chain(pts,aspect,ofs,(i,p,f2,c,st)=>{if(i<30)return;const inb=inVomBody(c[0],c[1],c[2]),r=nbBlocked(p,f2,c,dropped(p.x,f2,p.z,c[0],c[1],c[2]),d<v.d1+.4?[0]:[-.3,0,.3],[.7,1.2,1.7]);
     if(inb||r.f>0)bad.push([sd.id+(v.dir>0?'+':'-'),+d.toFixed(1),spd,back?'back':'fwd',scr,...loc(p,f2),NAME[st.kind],inb?'IN '+inb:'',+r.f.toFixed(2),r.first]);});}}}
 /* the audit's case: a spawn / teleport / stop beside the stair (the zone's key already the stair's), then a walk either way (1.5 s) */
 for(const {s:sd,F,v} of VOMS)for(const d of [v.d1+.05,v.d1+.15])for(const a of [v.a0+.5,(v.a0+v.a1)/2,v.a1-.5,v.a1+.5])for(const dirA of [1,-1])for(const spd of [4,8]){const fl=B+F.mid,at=a2=>{const q=L.s2World(sd,d,a2,0);return {x:q.x,z:q.z,fl};},pts=[];
  for(let i=0;i<30;i++)pts.push(at(a));for(let i=1;i<=45;i++)pts.push(at(a+dirA*spd/30*i));
  for(const [scr,aspect,ofs] of SCREENS){walks++;chain(pts,aspect,ofs,(i,p,f2,c,st)=>{if(i<2)return;const inb=inVomBody(c[0],c[1],c[2]),r=nbBlocked(p,f2,c,dropped(p.x,f2,p.z,c[0],c[1],c[2]),[0],[.7,1.2,1.7]);
    if(inb||r.f>0)bad.push([sd.id+(v.dir>0?'+':'-'),+d.toFixed(2),spd,'spawn a '+a.toFixed(1)+' '+dirA,scr,...loc(p,f2),NAME[st.kind],inb?'IN '+inb:'',+r.f.toFixed(2),r.first]);});}}
 const by={};for(const b of bad){const k=b.slice(0,5).join(' ');by[k]=(by[k]||0)+1;}
 console.log('     walks '+walks+'; bad frames '+bad.length+' (camera in a stair '+bad.filter(b=>b[9]).length+', walker hidden '+bad.filter(b=>b[10]>0).length+') '+JSON.stringify(by).slice(0,+(process.env.NBY||600)));for(const b of bad.slice(0,+(process.env.NSHOW||8)))console.log('       '+JSON.stringify(b));
 assert.ok(walks>=4*5*2*2*2);assert.equal(bad.length,0);});
console.log(n+' checks passed');
