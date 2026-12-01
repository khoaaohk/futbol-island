// lag_players (lag-3, Dec 1 2026): teleporting next to a pitch that was never pre-built must not show a half team. A field on screen whose
// near edge is within LAG_CLEAR_VIEW_M of the camera builds all its missing rigs in that frame; the 2-per-frame cap only applies to far /
// off-screen fields. Teleports the camera next to every live pitch from far away and counts frames where the field is drawn with fewer rigs
// than players: must be 0. The lag-2 rule (cap everywhere) is loaded too, to prove the check catches the half team. Run: node tests/lag-players-clear-view.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),T=require('three');
const ctx=new Proxy({measureText:text=>({width:text.length*20}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:()=>{}});
const document={createElement:()=>({width:0,height:0,getContext:()=>ctx})},window={innerHeight:800,matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){}};
function loader(patch){const cache=new Map();return function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);let src=fs.readFileSync(file,'utf8');if(patch)src=patch(file,src);vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,{module:m,exports:m.exports,Math,Number,document,window,console,performance,require:id=>id.startsWith('.')?(id.endsWith('.json')?require(path.resolve(path.dirname(file),id)):load(path.resolve(path.dirname(file),id+'.ts'))):require(id)});return m.exports;};}
function run(load){
 const {createFieldRuntime,LAG_CLEAR_VIEW_M}=load('lib/town/fieldRuntime.ts');
 const scene=new T.Scene(),rt=createFieldRuntime(scene),camera=new T.PerspectiveCamera(55,390/844,.1,1000);
 const look=(x,y,z,tx,tz)=>{camera.position.set(x,y,z);camera.lookAt(tx,0,tz);camera.updateMatrixWorld();};
 const res=[];let t=0;
 for(const e of rt.entries){const v=e.venue;
  look(v.x+600,60,v.z+600,v.x+900,v.z+900);for(let i=0;i<5;i++)rt.update(1/30,(t+=1/30),camera,null,true);// far away, facing away
  const built0=e.rigs.size,half=Math.hypot(v.width,v.length)/2+2,d=half+Math.min(30,(LAG_CLEAR_VIEW_M??45)-5);// camera inside clear view
  look(v.x+d*.6,22,v.z+d*.8,v.x,v.z);let incomplete=0,drawn=0;
  for(let i=0;i<20;i++){rt.update(1/30,(t+=1/30),camera,null,true);if(!e.root.visible)continue;drawn++;const n=e.liveFrame.tokens.length;let shown=0;for(const r of e.rigs.values())if(r.root.visible)shown++;if(e.rigs.size<n||shown<n)incomplete++;}
  res.push({id:v.id,built0,drawn,incomplete,players:e.liveFrame.tokens.length});
 }
 return res;
}
const now=run(loader());
console.log('lag-3:',now.map(r=>r.id+' drawn '+r.drawn+' incomplete '+r.incomplete+' ('+r.players+' players, '+r.built0+' pre-built)').join('; '));
assert(now.length>=4,'at least 4 pitches');for(const r of now){assert(r.drawn>0,r.id+' is drawn');assert.equal(r.incomplete,0,r.id+': frames with an incomplete visible team');}
// The lag-2 rule (2 rigs / frame even in clear view, no dormant pre-build) must fail the same check: proves the check sees a half team.
const old=run(loader((f,s)=>f.endsWith('fieldRuntime.ts')?s.replace('&&!(visible&&camDistance-sphere.radius<LAG_CLEAR_VIEW_M)','').replace('if(dormant&&lagPlayers&&near<sphere.radius+LAG_PREBUILD_M)prebuildRig(e);',''):s));
console.log('lag-2:',old.map(r=>r.id+' incomplete '+r.incomplete).join('; '));
assert(old.some(r=>r.incomplete>0),'the lag-2 rule shows a half team somewhere (check is live)');
console.log('ok   lag_players: teleport next to '+now.length+' pitches: 0 frames with an incomplete visible team');
