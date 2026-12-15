// x6-majors (NIGHT-F M2, Dec 15 2026): walking OUT of any gate and stopping 6-20 m outside, the walker is framed within ~1 s: his chest in the
// middle 60 % of the screen and not under a phone HUD control. Runs the REAL camera chain: Town's follow camera (Town.tsx: position eased
// from camera.position at 1 - exp(-4 dt) toward walker + (16 | 18, 23, 33 | 30), fixed heading) THEN installInteriorView().apply on a THREE
// camera, frame after frame, so whatever the view writes is what Town eases from next frame (the old chain models in
// tests/stadium2-camera-clear.cjs ease an unwritten follow pose, which hid the bug: the passage camera dragged Town's pose down and the
// follow camera's fixed heading framed the walker off-centre for ~1 s after the hand-over).
// usage: node tests/stadium2-gate-framing.cjs   (IV=<path to an interiorView.ts> runs another copy, e.g. the old one, for numbers)
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript'),T=require('three');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),IV=load(process.env.IV?path.resolve(process.env.IV):path.join(base,'lib/town/stadium2/interiorView.ts')),P=L.s2Params(),B=P.baseY;
/* the phone HUD (390 x 844, W6 measures: stadium/w6/after-table.txt): the round mini-map, the thumb-stick zone, the four action buttons */
const HUD={phone:[['minimap',244,546,128,128],['stick',0,640,200,204],['buttons',200,640,190,204]],desktop:[]};
const SCR={phone:{w:390,h:844,ofs:[16,23,33]},desktop:{w:1190,h:770,ofs:[18,23,30]}};
const gates=L.s2Gates();if(process.env.IDS)console.log(gates.map(g=>g.id+(g.passage?"*":"")).join(" "));
function run(g,d,speed,prof){const S=SCR[prof],cam=new T.PerspectiveCamera(40,S.w/S.h,1,500),view=IV.installInteriorView(),dt=1/30;
 const lane=g.id==='west'?3.3:0,at=(o)=>({x:g.x+g.outX*o+g.alongX*lane,z:g.z+g.outZ*o+g.alongZ*lane});
 const pts=[];for(let o=-6;o<d;o+=speed*dt)pts.push(at(o));pts.push(at(d));const stop=pts.length;for(let i=0;i<60;i++)pts.push(at(d));
 const root={rotation:{y:Math.atan2(g.outX,g.outZ)}},tgt=new T.Vector3(),q=new T.Vector3(),out=[];let first=true;
 for(let i=0;i<pts.length;i++){const p=pts[i];tgt.set(p.x+S.ofs[0],B+S.ofs[1],p.z+S.ofs[2]);
  if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  view.apply(cam,dt,p,B,root,false,{seated:false},{current:null},{joined:false},{active:false},false);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();q.set(p.x,B+1,p.z).project(cam);
  if(i>=stop)out.push({t:(i-stop)*dt,x:(q.x+1)/2*S.w,y:(1-q.y)/2*S.h,z:q.z});}
 return out;}
const bad=(s,prof)=>{const S=SCR[prof];if(!(s.z<1)||s.x<S.w*.2||s.x>S.w*.8||s.y<S.h*.2||s.y>S.h*.8)return 'outside the middle 60 %';const h=HUD[prof].find(r=>s.x>=r[1]&&s.x<=r[1]+r[3]&&s.y>=r[2]&&s.y<=r[2]+r[4]);return h?'under the '+h[0]:null;};
let n=0,fails=0;const table=[];
for(const prof of ['phone','desktop'])for(const g of gates)for(const d of [6,9,12,15,18,20])for(const sp of [4.5,8]){const r=run(g,d,sp,prof);
 const s0=r[0],s1=r.find(s=>s.t>=1-1e-6),late=r.filter(s=>s.t>=(process.env.FROM?+process.env.FROM:0)-1e-6),why=late.map(s=>bad(s,prof)).find(Boolean);n++;
 table.push(`${prof.padEnd(7)} ${g.id.padEnd(7)} ${String(d).padStart(2)} m ${sp} m/s  stop ${Math.round(s0.x)},${Math.round(s0.y)}  +1 s ${Math.round(s1.x)},${Math.round(s1.y)} ${why?'FAIL '+why:'ok'}`);if(why)fails++;}
if(process.env.TABLE)console.log(table.join('\n'));
try{assert.equal(fails,0,fails+' of '+n+' stops not framed from the stop on:\n'+table.filter(l=>l.includes('FAIL')).slice(0,12).join('\n'));console.log('ok   every gate, 6-20 m out, walk + sprint, phone + desktop: the walker framed from the stop on ('+n+' stops)');}
catch(e){console.log('FAIL '+e.message);process.exit(1);}

// ---- night-H (Dec 15 2026; NIGHT-G strips on BUILD A, phone: walking OUT of Main / Gate B / C the screen was ~70 % dark passage wall and the
// walker off it for ~1/3 s). The same REAL chain (Town's ease + apply + keepInFrame) walked through every gate against the DRAWN solids
// (stadium2-camera-clear.cjs's model: parts.ts + dress.ts boxes / meshes + the entrance quads; the side drop-out), every frame from 12 m inside
// to 15 m out: the walker is never HIDDEN (chest off the screen, the camera -> chest line through a solid, or half the walker's
// neighbourhood blocked: a camera inside / behind a wall), and the covered share in front of the walker (camera-clear's measure) is reported.
// Walks: straight out / in, a SPAWN standing 6 m inside (the camera on the outer side looking in, week-W1 A-09) then out, in + stop + back
// OUT ('turn'), out + stop 8 m out + back IN ('turnin'); lanes; 4.5 + 8 m/s; phone + desktop. Cause found: the passage camera's end turning
// round (REVERSE_HOLD) eased its yaw 180 deg round the walker inside the passage (7-10 frames per turn at EVERY gate; pre-x6 the same).
// usage: ONLY_STOPS=1 skips this part; GATE=<id> one gate
if(process.env.ONLY_STOPS)process.exit(0);
const PT=load(path.join(base,'lib/town/stadium2/parts.ts')),OC=load(path.join(base,'lib/town/stadium2/occlude.ts')),EN=load(path.join(base,'lib/town/stadium2/entrances.ts'));
const {parts}=PT.s2Parts(),Dr=load(path.join(base,'lib/town/stadium2/dress.ts')).s2Dress(),tris=[];
const boxTris=(c,g,id)=>{for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])tris.push({g,id,a:c[f[0]],b:c[f[1]],c:c[f[2]]},{g,id,a:c[f[0]],b:c[f[2]],c:c[f[3]]});};
for(const p of [...parts,...Dr.parts]){if(p.kind==='box'){const b=p.box,c=[];for(const x of [b.x-b.w/2,b.x+b.w/2])for(const y of [b.y0,b.y1])for(const z of [b.z-b.d/2,b.z+b.d/2])c.push([x,y,z]);boxTris(c,p.group,p.id);}
 else if(p.kind==='obox'){const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),c=[];for(const lx of [-p.w/2,p.w/2])for(const y of [p.y0,p.y1])for(const lz of [-p.d/2,p.d/2])c.push([p.x+lx*cs+lz*sn,y,p.z-lx*sn+lz*cs]);boxTris(c,p.group,p.id||(p.group==='outer'&&Math.abs(p.y0-B-P.gate.headerY)<.01?'gate-header':undefined));}
 else if(p.kind==='mesh'){const q=p.pos;for(let i=0;i+8<q.length;i+=9)tris.push({g:p.group,id:p.id,a:[q[i],q[i+1],q[i+2]],b:[q[i+3],q[i+4],q[i+5]],c:[q[i+6],q[i+7],q[i+8]]});}}
for(const q of EN.entranceQuads()){const p=q.p;tris.push({g:'ent:'+q.gate,id:q.kind,a:p[0],b:p[1],c:p[2]},{g:'ent:'+q.gate,id:q.kind,a:p[0],b:p[2],c:p[3]});}
const CELL=4,grid=new Map();for(const t of tris){const xs=[t.a[0],t.b[0],t.c[0]],zs=[t.a[2],t.b[2],t.c[2]];
 for(let i=Math.floor(Math.min(...xs)/CELL);i<=Math.floor(Math.max(...xs)/CELL);i++)for(let k=Math.floor(Math.min(...zs)/CELL);k<=Math.floor(Math.max(...zs)/CELL);k++){const key=i+':'+k;let l=grid.get(key);if(!l)grid.set(key,l=[]);l.push(t);}}
const rayT=(o,d,t)=>{const e1=[t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2]],e2=[t.c[0]-t.a[0],t.c[1]-t.a[1],t.c[2]-t.a[2]],p=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];if(Math.abs(det)<1e-12)return Infinity;
 const inv=1/det,s0=[o[0]-t.a[0],o[1]-t.a[1],o[2]-t.a[2]],u=(s0[0]*p[0]+s0[1]*p[1]+s0[2]*p[2])*inv;if(u<0||u>1)return Infinity;const q=[s0[1]*e1[2]-s0[2]*e1[1],s0[2]*e1[0]-s0[0]*e1[2],s0[0]*e1[1]-s0[1]*e1[0]],v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*inv;if(v<0||u+v>1)return Infinity;return (e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])*inv;};
function blocked(a,b,off){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],seen=new Set(),steps=Math.ceil(Math.hypot(d[0],d[2])/2)+1;
 for(let k=0;k<=steps;k++){const key=Math.floor((a[0]+d[0]*k/steps)/CELL)+':'+Math.floor((a[2]+d[2]*k/steps)/CELL);for(const t of grid.get(key)??[]){if(seen.has(t))continue;seen.add(t);if(off.has(t.g))continue;const tt=rayT(a,d,t);if(tt>.02&&tt<.98)return t.g+'/'+(t.id||'');}}return null;}
const tall=P.sides.map(sd=>({id:sd.id,b:L.sideTallBox(sd)}));
const dropped=(px,py,pz,cx,cy,cz)=>new Set(tall.filter(({b})=>OC.s2SideDrops(px,py,pz,cx,cy,cz,b,{nearBowl:true,camUnder:cy<B+P.upper.soffit-.02,midNow:IV.midKeepsDeck(px,pz,py-B),inWall:(x,z)=>L.inS2Bowl(x,z,0)})).map(t=>t.id));
function nbShare(p,c,off){let k=0;const hx=p.x-c[0],hz=p.z-c[2],hl=Math.hypot(hx,hz)||1,rx=-hz/hl,rz=hx/hl;for(const a of [-1,-.5,0,.5,1])for(const h of [.3,.9,1.5,2])if(blocked(c,[p.x+rx*a,B+h,p.z+rz*a],off))k++;return k/20;}
/* camera-clear's covered share: rays over the central +-25 deg, a solid nearer than the walker - 0.5 m (horizontal), facing across the view */
function covered(c,F,R,U,th,aspect,p,off,skip){const hp=Math.hypot(p.x-c[0],p.z-c[2]);if(hp<=.5)return 0;const ux=(p.x-c[0])/hp,uz=(p.z-c[2])/hp;let n=0,tot=0;
 for(let i=0;i<9;i++)for(let j=0;j<16;j++){const sx=((i+.5)/9*2-1)*th*aspect,sy=(1-(j+.5)/16*2)*th,d=[F[0]+R[0]*sx+U[0]*sy,F[1]+R[1]*sx+U[1]*sy,F[2]+R[2]*sx+U[2]*sy],dh=d[0]*ux+d[2]*uz;if(dh<Math.cos(25*Math.PI/180)*Math.hypot(d[0],d[2]))continue;tot++;
  const len=dh>1e-3?(hp-.5)/dh:20,seen=new Set(),steps=Math.ceil(Math.hypot(d[0],d[2])*len/2)+1;let hit=false;
  for(let k=0;k<=steps&&!hit;k++){const key=Math.floor((c[0]+d[0]*len*k/steps)/CELL)+':'+Math.floor((c[2]+d[2]*len*k/steps)/CELL);for(const t of grid.get(key)??[]){if(seen.has(t))continue;seen.add(t);if(off.has(t.g)||skip&&t.id===skip)continue;
   if(t.ny===undefined){const a=[t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2]],b=[t.c[0]-t.a[0],t.c[1]-t.a[1],t.c[2]-t.a[2]],nn=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const nl=Math.hypot(...nn)||1;t.ny=Math.abs(nn[1])/nl;t.nx=nn[0]/nl;t.nz=nn[2]/nl;t.ymax=Math.max(t.a[1],t.b[1],t.c[1]);}
   if(t.ny>.7&&t.ymax<B+.3||t.ny<=.7&&Math.abs(t.nx*ux+t.nz*uz)<.5)continue;const tt=rayT(c,d,t);if(tt>.05&&tt<len){hit=true;break;}}}if(hit)n++;}
 return tot?n/tot:0;}
const LANES={'gate-w':[-3.3,3.3],main:[-3,0,3]};
function walkPts(g,lane,spd,mode){const pts=[],tap=o=>g.corner?Math.max(0,Math.min(1,(o+17)/4)):1,at=o=>{const ln=lane*tap(o);return {x:g.x+g.outX*o+g.alongX*ln,z:g.z+g.outZ*o+g.alongZ*ln,o};};
 const leg=(o0,o1)=>{const k=Math.ceil(Math.abs(o1-o0)/(spd/30));for(let i=1;i<=k;i++)pts.push(at(o0+(o1-o0)*i/k));},hold=(o,k)=>{for(let i=0;i<k;i++)pts.push(at(o));};
 if(mode==='spawn'){hold(-6,90);leg(-6,25);hold(25,45);}else if(mode==='turn'){hold(25,45);leg(25,-6);hold(-6,30);leg(-6,25);hold(25,45);}
 else if(mode==='turnin'){hold(-20,45);leg(-20,8);hold(8,30);leg(8,-20);hold(-20,45);}else{const o0=mode==='out'?-20:25,o1=mode==='out'?25:-20;hold(o0,45);leg(o0,o1);hold(o1,45);}return pts;}
function walkChain(g,lane,spd,mode,prof){const S=SCR[prof],cam=new T.PerspectiveCamera(40,S.w/S.h,1,500),view=IV.installInteriorView(),dt=1/30,pts=walkPts(g,lane,spd,mode),tgt=new T.Vector3(),q=new T.Vector3(),root={rotation:{y:0}},r={hidden:[],cover:0,coverAt:null,hdr:0};
 for(let i=0;i<pts.length;i++){const p=pts[i];if(i>0){const dx=p.x-pts[i-1].x,dz=p.z-pts[i-1].z;if(Math.hypot(dx,dz)>1e-4)root.rotation.y=Math.atan2(dx,dz);}
  tgt.set(p.x+S.ofs[0],B+S.ofs[1],p.z+S.ofs[2]);if(i===0)cam.position.copy(tgt);else cam.position.lerp(tgt,1-Math.exp(-dt*4));cam.lookAt(cam.position.x-S.ofs[0],cam.position.y-S.ofs[1],cam.position.z-S.ofs[2]);
  view.apply(cam,dt,p,B,root,false,{seated:false},{current:null},{joined:false},{active:false},false);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  if(i<45||p.o<-12||p.o>15)continue;const c=[cam.position.x,cam.position.y,cam.position.z],off=dropped(p.x,B,p.z,c[0],c[1],c[2]);
  q.set(p.x,B+1.2,p.z).project(cam);const sx=(q.x+1)/2*S.w,sy=(1-q.y)/2*S.h,onScr=q.z<1&&sx>=0&&sx<=S.w&&sy>=0&&sy<=S.h,chest=blocked(c,[p.x,B+1.2,p.z],off);
  if(!onScr||chest||nbShare(p,c,off)>=.5)r.hidden.push([+p.o.toFixed(1),NAME[view.view.state.kind],+view.view.state.w.toFixed(2),Math.round(sx),Math.round(sy),chest]);
  if(p.o>=-6&&p.o<=8){const e=cam.matrixWorld.elements,F=[-e[8],-e[9],-e[10]],R=[e[0],e[1],e[2]],U=[e[4],e[5],e[6]],th=Math.tan(cam.fov/2*Math.PI/180),f=covered(c,F,R,U,th,cam.aspect,p,off,g.corner?'gate-header':null);
   if(f>r.cover){r.cover=f;r.coverAt=+p.o.toFixed(1);}if(g.corner)r.hdr=Math.max(r.hdr,covered(c,F,R,U,th,cam.aspect,p,off,null));}}
 return r;}
const NAME=['out','stand','ring','pass','stair','wall'];
const rows2=[];let hiddenAll=0,walks2=0;
for(const g of gates){if(process.env.GATE&&g.id!==process.env.GATE)continue;const row={id:g.id,walks:0,hidden:0,first:null,cover:{phone:0,desktop:0},hdr:0};
 for(const lane of LANES[g.id]||[-2.5,0,2.5])for(const spd of [4.5,8])for(const mode of ['out','in','spawn','turn','turnin'])for(const prof of ['phone','desktop']){const r=walkChain(g,lane,spd,mode,prof);row.walks++;walks2++;
  row.hidden+=r.hidden.length;if(r.hidden.length&&!row.first)row.first=[lane,spd,mode,prof,...r.hidden[0]];row.cover[prof]=Math.max(row.cover[prof],r.cover);row.hdr=Math.max(row.hdr,r.hdr);}
 hiddenAll+=row.hidden;rows2.push(row);console.log('     '+g.id.padEnd(7)+' walks '+row.walks+'  walker hidden frames '+row.hidden+(row.first?' '+JSON.stringify(row.first):'')+'  covered max phone '+(row.cover.phone*100).toFixed(1)+' % desktop '+(row.cover.desktop*100).toFixed(1)+' %'+(g.corner?'  (with the header beam '+(row.hdr*100).toFixed(1)+' %)':''));}
/* covered share: the West Gate (X2's done) < 10 %; the others: phone <= 12.5 % (a post / turnstile beside the lane at the lens edge for 1-3 sprint
   frames, as X2 accepted), desktop < 18 % (the corner gates' lane posts at the mouth, walk lanes +-2.5: 16.9 %; BUILD A 18.2 %: unchanged by
   night-H, not the exit swing); the header beam passing over the top <= 35 % */
try{assert.equal(hiddenAll,0,hiddenAll+' frames with the walker hidden');
 for(const r of rows2){assert.ok(r.cover.phone<(r.id==='gate-w'?.1:.13),r.id+' phone covered '+r.cover.phone);assert.ok(r.cover.desktop<(r.id==='gate-w'?.1:.18),r.id+' desktop covered '+r.cover.desktop);assert.ok(r.hdr<=.35,r.id+' header '+r.hdr);}
 console.log('ok   every gate: straight out / in, spawn-then-out, in-stop-out, out-stop-in; lanes; walk + sprint; phone + desktop: the walker never hidden ('+walks2+' walks)');}
catch(e){console.log('FAIL '+e.message);process.exit(1);}
