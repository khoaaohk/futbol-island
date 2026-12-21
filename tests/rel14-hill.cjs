// REL-14 (Dec 20 2026, owner: "go with your recommendation"; _recovery-nov20/AUDIT20-FIX.md item 6): the walk height on Summit Isle's hill
// follows the DRAWN hill (lib/town/summitDrawnHill.ts, the builder's grid + triangulation recomputed; summitIsle.ts summitWalkGround).
// usage: node tests/rel14-hill.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,Float32Array,Float64Array,Int8Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,
  require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
const src=f=>fs.readFileSync(path.join(base,f),'utf8');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const S=load(path.join(base,'lib/town/summitIsle.ts')),D=load(path.join(base,'lib/town/summitDrawnHill.ts')),V=load(path.join(base,'lib/town/venues.ts')),TT=load(path.join(base,'lib/town/trainTrack.ts'));
ok('1 the grid constants are the builder\'s (summitIsleWorld.ts)',()=>{const w=src('lib/town/summitIsleWorld.ts'),d=src('lib/town/summitDrawnHill.ts');
 const sl=s=>s.match(/const SLOPE_H=(\[[^\]]*\])/)[1];assert.equal(sl(d),sl(w));assert.match(w,/const BEARINGS=192,SECTORS=8,SAND_BANDS=4,SKIRT=2\.8,FINE=2\.5,FINE_ERR=\.25;/);assert.match(w,/const TRAIN_CUT_DRAW=17;/);
 assert.match(d,/const BEARINGS=192,SKIRT=2\.8,FINE_ERR=\.25,TRAIN_CUT_DRAW=17,/);assert.match(w,/\[-SKIRT,0,bw\*\.4,bw\*\.8,bw\*\.93\]/);assert.match(d,/\[-SKIRT,0,bw\*\.4,bw\*\.8,bw\*\.93\]/);
 assert.match(w,/idx\.push\(a,c,b,b,c,d\)/,'the quad split (a, c, b) + (b, c, d)');});
ok('2 unset (bakes, Node, the title): the walk height is summitGround, fieldSurfaceHeight unchanged',()=>{S.setSummitDrawnHeight(null);
 for(const [x,z] of [[625,95],[548,143],[655,120],[686,116]]){assert.equal(S.summitWalkGround(x,z),S.summitGround(x,z));assert.equal(V.fieldSurfaceHeight(x,z),S.summitGround(x,z));}});
ok('3 the drawn model matches the measured live gaps (AUDIT20 probe: 0.329 / 0.170 / 0.178 / 0.105 flat)',()=>{
 for(const [x,z,g] of [[625,95,.329],[632,140,.17],[640,145,.178],[655,120,.105]])assert.ok(Math.abs(S.summitGround(x,z)-D.summitDrawnHeight(x,z)-g)<.012,x+','+z);});
ok('4 set: feet = drawn + SUMMIT_VISUAL_DROP on the slopes (8 steep spots); the terrace and the Island Line\'s cut keep the walked height',()=>{S.setSummitDrawnHeight(D.summitDrawnHeight);
 for(const [x,z] of [[548,101],[548,143],[578,119],[608,188],[644,167],[653,89],[686,116],[698,89],[625,95]])assert.ok(Math.abs(V.fieldSurfaceHeight(x,z)-D.summitDrawnHeight(x,z)-S.SUMMIT_VISUAL_DROP)<1e-9,x+','+z);
 assert.equal(S.summitWalkGround(632,118),S.PITCH_HEIGHT);let cut=0;for(let x=470;x<700;x+=3)for(let z=0;z<260;z+=3)if(TT.trainCutDistance(x,z)<1e3&&S.summitGround(x,z)>0){cut++;assert.equal(S.summitWalkGround(x,z),S.summitGround(x,z));}assert.ok(cut>50);
 S.setSummitDrawnHeight(null);});
ok('5 no steps: over the whole hill, 0.25 m apart, the walk height changes <= 0.25 m x (1 + 3 x slope) (continuous, no cliff at the blend)',()=>{S.setSummitDrawnHeight(D.summitDrawnHeight);const B=S.SUMMIT_BOX;let worst=0,cnt=0;
 for(let x=Math.ceil(B.minX);x<B.maxX;x+=2.3)for(let z=Math.ceil(B.minZ);z<B.maxZ;z+=2.3){if(S.summitGround(x,z)<=.5)continue;const a=S.summitWalkGround(x,z),b=S.summitWalkGround(x+.25,z),c=S.summitWalkGround(x,z+.25),sl=S.summitSlope(x,z);cnt++;
  const lim=.25*(1+3*Math.max(sl,1));const e=Math.max(Math.abs(a-b),Math.abs(a-c))/lim;if(e>worst)worst=e;}S.setSummitDrawnHeight(null);assert.ok(cnt>3000&&worst<=1,'worst '+worst.toFixed(2));});
ok('6 Town registers it once and lets it go on unmount; the builder and bakes never read it',()=>{const t=src('components/Town.tsx');assert.match(t,/setSummitDrawnHeight\(summitDrawnHeight\);disposers\.add\(\(\)=>setSummitDrawnHeight\(null\)\);/);
 assert.doesNotMatch(src('lib/town/summitIsleWorld.ts'),/summitWalkGround|summitDrawnHill/);assert.match(src('lib/town/venues.ts'),/parkingSurfaceHeight\(x,z\)\|\|summitWalkGround\(x,z\)\|\|groundLift\(x,z\)/);});
console.log('rel14-hill: '+n+' ok');
