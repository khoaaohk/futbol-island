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
