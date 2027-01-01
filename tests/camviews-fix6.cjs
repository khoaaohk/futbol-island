#!/usr/bin/env node
// camviews-fix6 (CAM-FIX-6, Dec 18 2026): A the default view = Behind you; B Original / Close centred; C camera-only boxes (boards,
// shelters, umbrellas); D landmarks (the far globe) in the low views. Run: node tests/camviews-fix6.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,URLSearchParams,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const C=load(path.join(base,'lib/town/camViews/core.ts')),I=load(path.join(base,'lib/town/camViews/index.ts')),FS=load(path.join(base,'lib/town/floatingStick.ts'));
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};

const RS=load(path.join(base,'lib/town/rowSlide.ts'));
// ---------------- A: the default view = Behind you
ok('A1 no saved choice (absent / invalid) = Behind you; a saved choice wins',()=>{
 assert.equal(C.DEFAULT_VIEW,'behind');
 for(const v of [null,undefined,'','classic2','side','{}'])assert.equal(I.savedView(v),'behind',String(v));
 for(const v of ['classic','close','behind','eye'])assert.equal(I.savedView(v),v,'saved '+v+' kept');});
ok('A2 the cycle / list order starts at the default: Behind you -> Close -> Original -> Eye level (labels kept)',()=>{
 assert.equal(JSON.stringify(C.VIEWS),JSON.stringify(['behind','close','classic','eye']));assert.equal(C.VIEWS[0],C.DEFAULT_VIEW);
 assert.equal(JSON.stringify(C.VIEWS.map(v=>C.VIEW_LABEL[v])),JSON.stringify(['Behind you','Close','Original','Eye level']));
 const s=src('lib/town/camViews/index.ts');assert.ok(/choose\(VIEWS\[\(VIEWS\.indexOf\(d\.view\)\+1\)%VIEWS\.length\]\)/.test(s),'the button cycles from the current view');
 assert.ok(/const safeGet=\(\)=>\{try\{return savedView\(localStorage\.getItem\(CAM_VIEW_KEY\)\);\}catch\{return DEFAULT_VIEW;\}\};/.test(s),'storage blocked = the default too');});
ok('A3 first frames: the boot view set before the first frame is drawn from the FIRST frame (no Original frame, no swing); 30 frames steady',()=>{
 for(const [asp,ph] of [[390/844,true],[1440/900,false]]){const cam=new T.PerspectiveCamera(40,asp,1,500),d=C.createDirector(()=>undefined,{fast:true});
  d.setView(C.DEFAULT_VIEW,true);/* index.ts rt(): before any frame */const P={x:40,y:0,z:-20},poses=[];
  for(let i=0;i<30;i++){d.pre(cam);const tx=P.x+18,ty=P.y+23,tz=P.z+30;if(i===0)cam.position.set(tx,ty,tz);else cam.position.lerp(new T.Vector3(tx,ty,tz),1-Math.exp(-4/60));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
   d.post(cam,{dt:i===0?0:1/60,px:P.x,py:P.y,pz:P.z,face:Math.atan2(-16,-33),vx:0,vz:0,bits:0,reduced:false,phone:ph,lowFar:160});d.end(cam);poses.push(cam.position.clone());
   if(i===0){assert.ok(d.writing,'the view draws the first frame');const dist=Math.hypot(cam.position.x-P.x,cam.position.z-P.z);assert.ok(dist<9&&cam.position.y-P.y<5,'frame 1 is Behind you (low, close), not the high Original: '+dist.toFixed(1)+' m, '+(cam.position.y-P.y).toFixed(1)+' m up');}}
  let mx=0;for(let i=1;i<30;i++)mx=Math.max(mx,poses[i].distanceTo(poses[i-1]));assert.ok(mx<.05,'no swing over 30 frames: max step '+mx.toFixed(3)+' m');}});
ok('A4 (LIVE-1 Dec 18: ON for everyone) the switch OFF (?lag_camviews=0 / ?lag=0): the views chunk is never loaded; plain /play and returns load it',()=>{
 const tab={v:null,get(){return this.v;},set(x){this.v=x;}};
 for(const q of ['?lag=0&lag_camviews=1','?lag_camviews=0'])assert.equal(RS.camViewsWanted(q,tab),false,q);
 tab.v=null;for(const q of ['','?from=resume'])assert.equal(RS.camViewsWanted(q,tab),true,q);
 assert.equal(RS.camViewsWanted('?lag_camviews=1',tab),true);
 assert.ok(/const CX:\{[^}]*\}=\{c:\.857,s:\.515,f:\(\)=>\{\}(,l:beanLowSet)?(,m:meRingOff)?/.test(src('components/Town.tsx')),'Town\'s hook is a no-op until the chunk boots');
 assert.ok(/const v=safeGet\(\);if\(v!=='classic'\)g\.__fiCV\.d\.setView\(v,true\)/.test(src('lib/town/camViews/index.ts')),'the boot sets the saved / default view instantly');});

// ---------------- B: Original / Close centred (desktop: the walker sat left of centre)
const WC=load(path.join(base,'lib/town/walkControl.ts'));
const SIZES=[[1190,660,false],[1440,900,false],[1920,1080,false],[2200,900,false],[390,844,true],[440,956,true],[844,390,true]];
/** Town's own follow (Town.tsx:2873-2878): walkCameraOffset + cameraDollyFor + walkCameraLead, eased at rate 4, lookAt -(16, 23, 33) */
function townRig(W,H,phone,noDir=false){const asp=W/H,cam=new T.PerspectiveCamera(40,asp,1,500),d=C.createDirector(()=>undefined,{fast:true}),o={x:18,z:30},L={x:0,z:0},t=new T.Vector3();let first=true;
 return {cam,d,frame(dt,p){if(!noDir)d.pre(cam);WC.walkCameraOffset(asp,o);const k=WC.cameraDollyFor(asp,phone,'walk');WC.walkCameraLead(p.vx||0,p.vz||0,L);t.set(p.x+o.x*k+L.x,p.y+23*k,p.z+o.z*k+L.z);
  if(first){cam.position.copy(t);first=false;}else cam.position.lerp(t,1-Math.exp(-dt*4));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  if(!noDir){d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face??Math.atan2(-16,-33),vx:p.vx||0,vz:p.vz||0,bits:0,reduced:false,phone,lowFar:160});d.end(cam);}return cam;}};}
const sx=(cam,p)=>{cam.updateMatrixWorld();const v=new T.Vector3(p.x,p.y+1,p.z).project(cam);return (v.x+1)/2;};
ok('B1 the copies match lib/town/walkControl.ts (walkCameraOffset, cameraDollyFor walk)',()=>{const o={x:0,z:0};
 for(const a of [.3,.46,.8,1,1.1,1.25,1.3,1.6,1.8,2.16,2.44,3])for(const ph of [false,true]){WC.walkCameraOffset(a,o);const c=C.walkOffsetCopy(a);assert.ok(Math.abs(c.x-o.x)<1e-9&&Math.abs(c.z-o.z)<1e-9,'offset '+a);
  assert.ok(Math.abs(C.dollyCopy(a,ph)-WC.cameraDollyFor(a,ph,'walk'))<1e-9,'dolly '+a+' '+ph);}});
const rows=[];
ok('B2 the walker\'s screen x: Original / Close centred (|x - 0.5| <= 0.01 standing; walking straight up / left / right <= 0.03); Behind you + Eye level centred',()=>{
 for(const [W,H,ph] of SIZES){const r={size:W+'x'+H};
  {const a=townRig(W,H,ph,true);const p={x:0,y:0,z:0};let c;for(let i=0;i<90;i++)c=a.frame(1/60,p);r.off=+sx(c,p).toFixed(3);}/* the director never set: Town's camera alone (the switch off) */
  for(const v of ['classic','close','behind','eye']){const a=townRig(W,H,ph);const p={x:0,y:0,z:0};a.frame(1/60,p);a.d.setView(v,true);let c;for(let i=0;i<90;i++)c=a.frame(1/60,p);const st=sx(c,p);
   assert.ok(Math.abs(st-.5)<=.01,`${r.size} ${v} standing x ${st.toFixed(3)}`);let wk=0;
   for(const [vx,vz] of [[-1.6,-3.3],[-3.3,1.6],[3.3,-1.6]]){const q={x:0,y:0,z:0,vx,vz,face:Math.atan2(vx,vz)};const b=townRig(W,H,ph);b.frame(1/60,q);b.d.setView(v,true);for(let i=0;i<120;i++){q.x+=vx/60;q.z+=vz/60;c=b.frame(1/60,q);}wk=Math.max(wk,Math.abs(sx(c,q)-.5));}
   if(v==='classic'||v==='close')assert.ok(wk<=.03,`${r.size} ${v} walking |x-.5| ${wk.toFixed(3)}`);r[v]=+st.toFixed(3);r[v+'W']=+wk.toFixed(3);}
  rows.push(r);}
 console.log('     size        off    classic close  behind eye   (walk max |x-.5|: classic close)');for(const r of rows)console.log('     '+r.size.padEnd(11)+' '+[r.off,r.classic,r.close,r.behind,r.eye].map(x=>String(x).padEnd(6)).join(' ')+'  '+r.classicW+' '+r.closeW);
 assert.ok(rows.find(r=>r.size==='1190x660').off<.45,'the switch-off camera itself is unchanged (left of centre on desktop: measured live 0.443)');});
ok('B3 Original settled: Town\'s own follow pose is put back before its ease (pre), a turned Original pivots round the walker (centred)',()=>{
 const a=townRig(1190,660,false),p={x:5,y:0,z:5};a.frame(1/60,p);a.d.setView('classic',true);for(let i=0;i<60;i++)a.frame(1/60,p);
 const before=a.cam.position.clone();a.d.pre(a.cam);const back=a.cam.position.clone();assert.ok(before.distanceTo(back)>2.5&&Math.abs(back.x-(p.x+18))<.05&&Math.abs(back.z-(p.z+30))<.05,'pre() puts Town\'s (18, 30) pose back: '+back.toArray().map(v=>v.toFixed(2)));
 a.frame(1/60,p);for(const rad of [.6,1.5,-2.2]){a.d.orbitBy(rad,true);let c;for(let i=0;i<20;i++)c=a.frame(1/60,p);assert.ok(Math.abs(sx(c,p)-.5)<=.01,'turned '+rad+': x '+sx(c,p).toFixed(3));}
 a.d.orbitBy(0,false);});
ok('B4 the aim eases (no step on take-off / landing) and is 0 flying / portrait / a ride on a phone',()=>{
 for(const v of [C.classicAim(1190/660,false,true,false),C.classicAim(390/844,true,false,false),C.classicAim(844/390,true,false,true)])assert.ok(Math.abs(v)<1e-9,String(v));
 assert.ok(Math.abs(C.classicAim(1190/660,false,false,false)+3.109)<.01,'desktop: the walker 3.11 m left of the line');
 const a=townRig(1440,900,false),p={x:0,y:0,z:0};a.frame(1/60,p);a.d.setView('close',true);let prev=null,mx=0;
 for(let i=0;i<120;i++){const fly=i>=30&&i<80;a.d.pre(a.cam);const asp=1440/900,o={x:fly?16:18,z:fly?33:30};const t=new T.Vector3(p.x+o.x,23,p.z+o.z);a.cam.position.lerp(t,1-Math.exp(-4/60));a.cam.lookAt(a.cam.position.x-16,a.cam.position.y-23,a.cam.position.z-33);
  a.d.post(a.cam,{dt:1/60,px:0,py:0,pz:0,face:0,vx:0,vz:0,bits:fly?1:0,reduced:false,phone:false,lowFar:160});a.d.end(a.cam);if(prev)mx=Math.max(mx,a.cam.position.distanceTo(prev));prev=a.cam.position.clone();}
 assert.ok(mx<.25,'largest step per frame through take-off + landing '+mx.toFixed(3)+' m');});

// ---------------- C: camera-only boxes (station boards, halt shelters, beach umbrellas)
const PR=load(path.join(base,'lib/town/camViews/props.ts')),RSt=load(path.join(base,'lib/town/stadium2/railStops.ts'));
/* the CAM-FIX-5 rig (Town's follow + the director, phone portrait) */
function rig(ctx,aspect=390/844,opt){const cam=new T.PerspectiveCamera(40,aspect,1,500),d=C.createDirector(()=>ctx,opt);let first=true;const tgt=new T.Vector3();
 return {cam,d,frame(dt,p,o={}){d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face??0,vx:p.vx??0,vz:p.vz??0,bits:o.bits??0,reduced:false,phone:true,lowFar:160});d.end(cam);return cam;}};}
const onScreen=(cam,p)=>{cam.updateMatrixWorld();const v=new T.Vector3(p.x,(p.y||0)+1,p.z).project(cam);return Math.abs(v.x)<1&&Math.abs(v.y)<.97&&v.z<1;};
const yawOf=cam=>{const f=new T.Vector3();cam.getWorldDirection(f);return Math.atan2(f.x,f.z);};
class Geo{constructor(){this.p=[];}box(){}quad(){}beam(){}nose(){}}
/** A halt built by the REAL builder (railStops.ts s2Halt) with a stub kit: its train obstacles (the same `solid()` contract as trainWorld). */
function haltObs(h){const obs=[],solid=o=>{o.train=true;obs.push(o);},side=Math.sign(h.towardZ-h.z)||1,top=.55;
 const c={x:h.x,z:h.z,tx:1,tz:0},nrm={x:0,z:-1},sg=-side;/* leftNormal(1, 0) = (0, -1); trainWorld: P = c + t u + nrm sg v */
 const P=(u,v,y)=>[c.x+c.tx*u+nrm.x*sg*v,y,c.z+c.tz*u+nrm.z*sg*v];
 const k={T,Geo,town:{add(){}},boardMat:new T.MeshBasicMaterial(),solid,emit:()=>null,lit:()=>null,lite:false,C:{},lanterns:[],feet:[],tris:{},row:146,k:.75,stations:[h]};
 RSt.s2Halt(k,h,c,nrm,sg,top,1.45,5.45,P,Math.round(c.x),Math.round(c.z),Array.from({length:11},()=>new Geo()));return {obs,top,P};}
/** West Beach (a full station): the house (CAM-FIX-5 dump: 4.92 x 8.27 at (-395.46, -52.88)) + its two boards' 0.45 m feet (trainWorld.ts:512, track along z) */
function westBeach(){const obs=[{x:-395.46,z:-52.88,w:4.92,d:8.27,train:true}],P=(u,v)=>[-399.53-(v-3.57),.55,-52+u];
 for(const [u0,u1] of [[9.5-1.52,9.5+1.52],[-12.5-1.01,-12.5+1.01]]){const n=Math.ceil((u1-u0)/.5);for(let i=0;i<=n;i++){const a=P(u0+(u1-u0)*i/n,3.57);obs.push({x:a[0],z:a[2],w:.45,d:.45,train:true});}}return {obs,top:.55,P};}
const ground0=top=>(x,z)=>top;
ok('C1 boxes derived from the builders\' own data: every board foot, every shelter (wall + roof between its posts), every umbrella; nothing else',()=>{
 const H=RSt.S2_HALTS[0],{obs,top}=haltObs(H),um=[{kind:'beach-umbrella',x:-90,z:-195,visualW:4.2},{kind:'palm',x:0,z:0}],b=PR.propCamBoxes(obs,um,ground0(top));
 const feet=obs.filter(o=>Math.abs(o.w-.45)<.01).length,tiles=obs.filter(o=>Math.abs(o.w-.6)<.01).length;
 assert.ok(feet>=9&&tiles>=10,'the builder made the feet / tiles '+feet+' / '+tiles);for(const o of obs.filter(o=>Math.abs(o.w-.45)<.01||Math.abs(o.w-.6)<.01))assert.ok(b.walls.some(B=>Math.abs(o.x-B.x)<=B.w/2&&Math.abs(o.z-B.z)<=B.d/2),'cell covered');
 for(const B of [...b.walls,...b.roofs])assert.ok(Math.max(B.w,B.d)>1,'no box the arm takes for a see-through pole (<= 1 m both ways)');
 const roof=b.roofs.filter(r=>r.floor===top+PR.PROP_CAM.roof.floor);assert.ok(roof.length>=20,'the lean-to roof cells '+roof.length);
 for(const r of roof){const s=(r.z-H.z)*Math.sign(H.towardZ-H.z);assert.ok(s>1.5&&s<6.2,'roof cell on the shelter\'s span (v 2.1 .. 5.5): '+s.toFixed(2));assert.ok(Math.abs(r.x-(H.x-1.5))<=4,'within the shelter\'s length');}
 assert.equal(b.roofs.length-roof.length,1,'one umbrella canopy (the palm is not one)');
 assert.equal(PR.propCamBoxes(obs.map(o=>({...o,train:false})),[],ground0(top)).walls.length,0,'only train obstacles (never the island\'s own)');
 const s=src('lib/town/camViews/index.ts');assert.ok(/\.\.\.pc\.walls\]\)\)(?:,\(\)=>[^;]*?__fiHouseCam(?:\/\*[^*]*\*\/)?\))?,roofs:boxGrid\(\[/.test(s)&&s.includes('...pc.roofs,...(awn&&CTL2_AWNINGS&&comicLook()?risen(awningBoxes()):[])]),crowns:')/* Dec 31 2026: risen() = on the raised town with ?shore=1, the same list without *//* REL-9: CTL2_AWNINGS off *//* CTL-2: + the comic awnings (tests/ctl2.cjs C1) */,'camera grids only');/* CAM-FIX-7: the walls grid is wrapped (withCars) */
 assert.ok(!/propCamBoxes/.test(src('components/Town.tsx'))&&!/props/.test(src('lib/town/walkControl.ts')),'never walking / collision');});
ok('C2 Behind you at Kick-about Sands, Lily Pond (halts: board + shelter) and West Beach (boards), 8 headings: the player hidden by a board / the shelter (or the lens in the head) at most a third of before; the rest = the back against the shelter wall under its roof (no legal lens spot) and a board corner 1.3 m off',()=>{
 const res=[];
 for(const [name,st,spots] of [['Kick-about Sands',haltObs(RSt.S2_HALTS[0]),[[10,3.0],[10,4.3],[-1.5,4.3],[-1.5,3.0],[3,3.8],[-6,4.6]]],['Lily Pond',haltObs(RSt.S2_HALTS[1]),[[10,3.0],[10,4.3],[-1.5,4.3],[-4,3.2],[1.5,4.6]]],['West Beach',westBeach(),[[9.5,3.0],[9.5,4.2],[-12.5,3.0],[-12.5,4.2],[8,3.3]]]]){
  const um=name==='Kick-about Sands'?[{kind:'beach-umbrella',x:st.P(4,6.5,0)[0],z:st.P(4,6.5,0)[2],visualW:4.2}]:[];
  for(const withProps of [false,true]){const b=withProps?PR.propCamBoxes(st.obs,um,ground0(st.top)):{walls:[],roofs:[]};
   const ctx={walls:C.boxGrid(b.walls),roofs:C.boxGrid(b.roofs),obs:C.boxGrid(st.obs),ground:()=>0,floor:()=>st.top};let lost=0,n=0,inside=0;
   for(const [u,v] of spots)for(let i=0;i<8;i++){const face=i*Math.PI/4,q=st.P(u,v,st.top),p={x:q[0],y:st.top,z:q[2],face};const a=rig(ctx,390/844);a.frame(1/30,p);a.d.setView('behind',true);let cam;for(let f=0;f<45;f++)cam=a.frame(1/30,p);n++;
    {const real=PR.propCamBoxes(st.obs,um,ground0(st.top)),c=cam.position,hid=y=>[...real.walls,...real.roofs].some(B=>WC.segmentHitsBox(c.x,c.y,c.z,p.x,p.y+y,p.z,{...B,w:B.w-.1,d:B.d-.1}));/* the props' real volumes */
     if(!onScreen(cam,p)||c.distanceTo(new T.Vector3(p.x,p.y+1.5,p.z))<.9||hid(1)&&hid(1.5)){lost++;if(withProps&&process.env.DBG)console.log('      lost',name,u,v,i,'lens',c.toArray().map(x=>(x-0).toFixed(2)).join(','),'rel',(c.x-p.x).toFixed(2),(c.y-p.y).toFixed(2),(c.z-p.z).toFixed(2),'roofHit',hid(1),hid(1.5),JSON.stringify(a.d.debug().hit));}}
    for(const B of [...b.walls,...b.roofs])if(Math.abs(cam.position.x-B.x)<B.w/2&&Math.abs(cam.position.z-B.z)<B.d/2&&cam.position.y>B.floor&&cam.position.y<B.top)inside++;}
   res.push(`${name} ${withProps?'after':'before'}: lost ${lost}/${n}, lens inside a box ${inside}`);if(!withProps)res.before=(res.before||{}),res.before[name]=lost;if(withProps){assert.ok(lost<=5&&lost*3<=res.before[name],name+' lost '+lost+' (before '+res.before[name]+')');assert.equal(inside,0,name+' lens inside a prop box');}}}
 for(const r of res)console.log('     '+r);});
// ---------------- D: landmarks (the far globe) in the low views
const CT=load(path.join(base,'lib/town/camViews/content.ts')),GV=load(path.join(base,'lib/town/stadium2/globe/globeView.ts'));
ok('D1 the landmark allow-list is never hidden by the content gate, at any distance; ordinary small content is',()=>{
 const mk=(name,x,z,r=3)=>{const g=new T.Mesh(new T.SphereGeometry(r,4,3),new T.MeshBasicMaterial());g.name=name;g.position.set(x,10,z);return g;};
 const sc=new T.Scene();const names=[...CT.LANDMARKS];const objs=[];
 for(const [i,dd] of [[0,150],[1,400],[2,1000],[3,1900]].entries())for(const n of names){const a=(i*7+n.length)*.3,o=n==='stadium-floodlights'||n==='rooftop-floodlights'||n==='east-pier-lighthouse-beam'?new T.Group():mk(n,0,0);if(o.isGroup){o.name=n;o.add(mk('lamp',0,0,1));}o.position.set(Math.sin(a)*dd[1],10,Math.cos(a)*dd[1]);sc.add(o);objs.push(o);}
 const plain=mk('kiosk',0,900);sc.add(plain);const flagged=mk('somebody-tower',900,0);flagged.userData.landmark=true;sc.add(flagged);sc.updateMatrixWorld(true);
 const cam=new T.PerspectiveCamera(40,1,1,2000);cam.position.set(0,2,0);const gate=CT.createContentGate({inStadium:()=>false,bowl:()=>null,phone:true});
 gate.frame(sc,cam,true,130,1000,.3);const far=new Set(gate._far());
 for(const o of objs)assert.ok(!far.has(o),o.name+' at '+Math.round(o.position.length())+' m hidden');assert.ok(!far.has(flagged),'an owner-flagged landmark');assert.ok(far.has(plain),'small content past D is still hidden');});
ok('D2 the far globe in the low views: seen from >= 1 km (Coral Cay, Summit Isle, the sea), never brighter than in Original, faded past the sea; Original unchanged',()=>{
 const r=8,F=GV.GLOBE_FAR;for(const d of [300,450,600,1000,1300,1600,2000]){const o=GV.globeFarLowOpacity(d,-1,0,r),n=GV.globeFarLowOpacity(d,-1,1,r);
  assert.ok(o>=F.level*(1-GV.GLOBE_FAR_LOW.haze)-1e-9&&o<=F.level+1e-9,'day '+d+' m: '+o.toFixed(3));assert.ok(n>o&&n<=F.level*(1+F.night)+1e-9,'night a soft glow');}
 assert.equal(GV.globeFarLowOpacity(GV.GLOBE_FAR_LOW.max+GV.GLOBE_FAR_LOW.fade+1,-1,0,r),0);
 for(const d of [100,300,399])assert.equal(GV.globeFarLowOpacity(d,-1,0,r),GV.globeFarOpacity(d,-1,0,r),'same as Original inside the island fog');
 for(const d of [100,180,190,250])for(const k of [0,.4,1])assert.ok(GV.globeFarLowOpacity(d,k,0,r)<=GV.globeFarOpacity(d,k,0,r)+1e-12,'the real globe cross-fade is kept');
 assert.equal(GV.globeFarOpacity(1000,-1,0,r),0,'Original keeps its old cut (switch off unchanged)');
 const s=src('lib/town/stadium2/globe/globeFar.ts'),i=src('lib/town/camViews/index.ts');
 assert.ok(/GLOBE_FAR_LOW\.pull\*lf\/d/.test(s)&&/mesh\.scale\.setScalar\(p\)/.test(s),'pulled in + scaled alike past pull x far (same picture, never cut by the far plane)');
 assert.ok(/__fiCamFar/.test(i),'camViews tells the globe its camera far plane while a view other than Original draws');});

// ---------------- E: flying in Behind you keeps the horizon in the upper third
ok('E1 flight: Behind you\'s pitch never puts the horizon above 0.8 of the height (a raised lens looked straight down at the water); the flyer stays in frame; on foot untouched',()=>{
 const hor=o=>{const hd=Math.hypot(o.lx-o.x,o.lz-o.z),p=Math.atan2(o.ly-o.y,hd);return .5+Math.tan(-p)/Math.tan(o.fov*Math.PI/360)/2;};
 for(const up of [4.5,10,20,40])for(const fov of [55,66]){const o={x:0,y:30+up,z:9.8,lx:0,ly:30+1.5,lz:-2.5,fov,far:1000},before=hor(o);C.flyHorizon(o,0,31,0,1);const after=hor(o);
  assert.ok(after<=.8+1e-6||after<=before,'horizon '+after.toFixed(2)+' (was '+before.toFixed(2)+')');
  const hd=Math.hypot(o.lx-o.x,o.lz-o.z),p=Math.atan2(o.ly-o.y,hd),ch=Math.atan2(31-o.y,Math.hypot(o.x,o.z));assert.ok(ch-p>=-.8*fov*Math.PI/360-1e-9,'the chest on screen');
  if(up===4.5)assert.ok(Math.abs(after-before)<1e-9,'the normal flight pose (horizon '+before.toFixed(2)+') is left alone');}
 const o={x:0,y:50,z:5,lx:0,ly:31,lz:-2.5,fov:66,far:1000},c={...o};C.flyHorizon(o,0,31,0,0);assert.deepEqual({...o},c,'w = 0 (on foot): nothing');
 assert.ok(/if\(target==='behind'&&flyK>0\)flyHorizon\(D,/.test(src('lib/town/camViews/core.ts')),'applied to the drawn pose, flying, Behind you only');});
// ---------------- F: a one-finger drag turns the view while flying (phone)
ok('F1 the view drag takes ANY one finger on the view that is not the stick (flying, the drag is the second touch); a flying drag stays turned like on foot',()=>{
 const s=src('lib/town/camViews/index.ts');assert.ok(!/!e\.isPrimary\)return/.test(s),'no isPrimary gate on the view drag');
 assert.ok(/e\.pointerId===stick\.id\|\|d\.forced\)return;/.test(s)&&/start\(id:number,x:number,y:number,t:number,isTouch:boolean\)\{id=fingerId\(id\);if\(down>=0&&down!==id\)\{if\(isTouch&&touch\)second=id;return;\}/.test(s)/* MOBILE-FIX-1 E: a second finger is remembered (a pinch blocks the turn) */,'one drag at a time, never the stick (BOOST-1: the one-at-a-time rule lives in createViewGesture)');
 for(const fly of [0,1]){const a=rig({ground:()=>0,floor:()=>0},390/844),p={x:0,y:fly?28:0,z:0,face:Math.PI};a.frame(1/30,p,{bits:fly});a.d.setView('behind',true);for(let i=0;i<20;i++)a.frame(1/30,p,{bits:fly});
  const y0=yawOf(a.cam);a.d.orbitBy(.9,true);for(let i=0;i<10;i++)a.frame(1/30,p,{bits:fly});a.d.orbitBy(0,false);for(let i=0;i<60;i++)a.frame(1/30,p,{bits:fly});
  const dy=Math.abs(Math.atan2(Math.sin(yawOf(a.cam)-y0),Math.cos(yawOf(a.cam)-y0)));assert.ok(Math.abs(dy-.9)<.05,(fly?'flying':'on foot')+': turned '+dy.toFixed(2)+' rad 2 s after the release');}});

console.log(failed?failed+' FAILED':'camviews-fix6: all ok');process.exit(failed?1:0);
