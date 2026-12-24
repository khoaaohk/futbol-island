// SEA-SURF (Dec 23 2026, on; `?sea_surf=0` = off): the surf's water on the island's ocean (lib/graphics/seaSurfText.ts). Run: node tests/sea-surf.cjs
// 1. Off: the ocean's and the strip's programs are byte for byte those of the switch-less build; the text is never imported statically. 2. On: every splice hits, braces balance, no lamp, no tone mapping.
// 3. Cost of the WHOLE fragment program (tests/glsl-program-cost.cjs), path by path: maths not above the shipped sea, + 15 % at the most over the deck's reef; texture reads pinned. 4. The clocks wrap, the colours are the surf's.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),T=require('three');
const {createLoader}=require('./summit-harness.cjs'),G=require('./glsl-program-cost.cjs'),{dropIf}=require('./water-tropical-glslcost.cjs');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),hash=s=>crypto.createHash('sha1').update(s).digest('hex').slice(0,12);
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
function programs(on){const had=globalThis.window;globalThis.window={location:{search:'?look=comic&grade=2',hostname:'localhost'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
 try{const load=createLoader();if(on)load('lib/graphics/seaSurf.ts').SEA_SURF.m=load('lib/graphics/seaSurfText.ts');const W=load('lib/graphics/waterSurface.ts'),S=load('lib/graphics/islandShore.ts');
  const run=(m,lib)=>{const s={uniforms:{},vertexShader:T.ShaderLib[lib].vertexShader,fragmentShader:T.ShaderLib[lib].fragmentShader};m.onBeforeCompile(s);return {v:s.vertexShader,f:s.fragmentShader,key:m.customProgramCacheKey(),u:s.uniforms};};
  const o=new T.MeshStandardMaterial({map:new T.Texture()});W.patchOceanMaterial(o);return {ocean:run(o,'physical'),strip:run(S.shoreWaterMaterial(null),'lambert'),load,W};}finally{globalThis.window=had;}}
const off=programs(false),on=programs(true),sum=p=>hash(p.v+p.f+p.key);
if(process.argv.includes('--print')){console.log(sum(off.ocean),sum(off.strip));process.exit(0);}
ok('off: byte for byte the shipped programs; nothing of it in the first download but the hand-over',()=>{
 assert.equal(sum(off.ocean),'da38a2e1e971');assert.equal(sum(off.strip),'d959f706191d');
 const h=src('lib/graphics/seaSurf.ts');assert(h.length<1200&&/import\('\.\/seaSurfText'\)/.test(h));for(const f of ['waterSurface','islandShore','islandSea'])assert(!/seaSurfText/.test(src(`lib/graphics/${f}.ts`)),f);
 const {seaSurfWanted:w}=off.load('lib/graphics/seaSurf.ts');assert(w('')&&w('?surf=1&sea_surf=1')&&!w('?sea_surf=0')&&!w('?lag=0')&&!w('?a=1&lag_islandsea=0'));});
ok('on: every splice hits; no lamp, no tone mapping, no shadow in the ocean any more',()=>{const {f,v,key,u}=on.ocean;for(const s of [f,v]){let b=0;for(const c of s)b+=c==='{'?1:c==='}'?-1:0;assert.equal(b,0,'braces');}
 assert(!/lights_fragment|tonemapping_fragment|directLight|irradiance|uSkyGlow\*/.test(f.slice(f.indexOf('void main'))));assert(key.endsWith('-isea-surf'));for(const k of ['uSf','uSfAt','uSfRip','uSfBed'])assert(u[k],k);assert(/vSeaA=vec4\(mat2\(/.test(v));});
ok('cost, whole program: maths a / texture reads, shipped -> surf',()=>{
 const fx=/if\(uSwimFx\.z>0\.\)/g,desk=/if\(uWaterDetail>1\.5\)/g,fish=/if\(uShore>/g,reach=/if\(reachS>0\.(&&dd<34\.)?\)/g,det=/if\(uWaterDetail>\.5\)/g,glit=/if\(uSunGlitter>0\.\)/g,
  froth=/if\(\(d<13\.\|\|byDeck\)&&pxS<1\.6\)/g,small=/if\(sfB>0\.\)/g,near=/if\(pxS<\.12&&d>2\.5&&uWaterDetail>\.5\)/g,reef=/if\(see>\.12&&byDeck\)/g,lace=/if\(deck<4\.\)/g,crest=/if\(d<16\.0&&d>-\.5\)/g,white=/if\(cap>\.12&&pxS<\.12\)/g/* a crest's froth: read in place of the ripples (else if), so the dearer of the two, the ripples, is counted */,coral=/if\(R>2\.1&&pxS<\.7\)/g/* a patch's painted coral: else if again; counted on its own below, in place of the ripples */,roll=/if\(uWaterDetail>\.5&&d<18\.&&pxS<1\.6\)/g,deskf=/if\(uWaterDetail>1\.5&&pxS<\.2\)/g;
 const P={open:[desk,reef,lace,crest,froth,roll],shore:[desk,reef,lace,small,deskf],hot:[desk,reef,lace,glit,small,deskf],still:[desk,reef,lace,glit,det,near,roll,froth],far:[desk,reef,lace,reach,small,near,froth,roll],deck:[desk,crest,near,roll,deskf],desktop:[reef,lace,small],patch:[desk,reef,lace,crest,near,froth,roll]};assert(/if\(byDeck\)r1\.xyz=lc\.bgg;else if\(R>2\.1&&pxS<\.7\)\{[^}]*\}else if\(cap>\.12&&pxS<\.12\)\{[^}]*\}else if\(pxS<\.12/.test(on.ocean.f),'never two of them');
 const cost=(s,cuts,k)=>G.programCost(G.assemble(s,T.ShaderChunk),{HIGH_PRECISION:'',USE_FOG:'',USE_MAP:'',MAP_UV:'uv',TONE_MAPPING:'',OPAQUE:''},[fx,fish,white,...(k==='patch'?[]:[coral]),...cuts]);
 /* and never above what the first version of this sea cost (83846ab24) */const WAS={open:1296,shore:1417,hot:1417,still:883,far:1067,deck:1368,desktop:1432,patch:1296};const READS={open:4,shore:4,hot:4,still:3,far:2,deck:5,desktop:5,patch:4},bad=[];
 for(const k in P){const a=cost(off.ocean.f,P[k]),b=cost(on.ocean.f,P[k],k);console.log(`     ${k}: ${a.alu}/${a.tex} -> ${b.alu}/${b.tex} (${((b.alu/a.alu-1)*100).toFixed(0)} %)`);if(b.alu>a.alu*(k==='deck'?1.15:1.0)||b.alu>WAS[k]||b.tex>READS[k])bad.push(k);}
 assert.deepEqual(bad,[]);});
ok('the swell and the ripples start again without a jump when the water clock wraps; the colours are the surf game\'s',()=>{const X=on.load('lib/graphics/seaSurfText.ts'),wrap=on.W.WATER_WRAP;
 for(const [,w] of X.swellVert().matchAll(/fract\(t\*([\d.]+)\)/g)){const n=+w*wrap;assert(Math.abs(n-Math.round(n))<4e-3,w);}
 const v=[...X.SURF_BASE.matchAll(/uWaterTime\*vec2\(([\d.]+),([\d.]+)\)/g)];assert.equal(v.length,1);for(const m of v)for(const w of m.slice(1))assert(Math.abs(w*wrap-Math.round(w*wrap))<4e-3,w);
 const L=on.load('lib/surf/surfLight.ts').SURF_LIGHT;for(const mode of ['day','sunset','night']){X.setSeaSurf(mode);for(let i=0;i<9;i++)X.stepSeaSurf(.5);const u=X.SEA_SURF_UNIFORMS.uSf.value;['deep','body','shallow','low','mid','zenith','sunCol','foam','foamShade'].forEach((k,i)=>{const c=new T.Color(L[mode][k]);/* sunset: the surf's colour times the shelf's tone, darker, never brighter */const tone=mode==='sunset'&&X.DUSK_TONE.find(q=>q[0]===i);if(tone){assert(tone[2]<1&&tone[3]<1);c.r*=tone[1];c.g*=tone[2];c.b*=tone[3];}assert(Math.hypot(c.r-u[i].x,c.g-u[i].y,c.b-u[i].z)<1e-6,mode+' '+k);});assert.equal(u[12].x,L[mode].calm);}});
ok('the swell (seaSwell.ts): flat near a shore, at its rim, round boats and the deck; a swimmer stands on one level disc; nothing without the switch',()=>{
 assert.equal(off.load('lib/graphics/seaSurf.ts').SEA_SURF.lift,undefined);const S=on.load('lib/graphics/seaSwell.ts'),X=on.load('lib/graphics/seaSurfText.ts');
 const px=new Uint8Array(512*512*4);for(let y=0;y<512;y++)for(let x=0;x<512;x++)px[(y*512+x)*4+2]=128+120*Math.sin(x/512*Math.PI*4)*Math.sin(y/512*Math.PI*6);
 const water={uWaterTime:{value:3},uWaterDetail:{value:1},uSunGlitter:{value:1},uIsleTex:{value:null},uIsleBox:{value:new T.Vector4(-400,-300,1200,600)}},surf={uSfSea:{value:null},uSfAt:{value:new T.Vector4(80,-440,7,4)}},ocean=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial());ocean.receiveShadow=true;
 const sw=S.createSeaSwell({ocean,water,surf,coords:X.swellVert(),distance:(x,z)=>-240-z,pixels:px,phone:true}),cam=new T.PerspectiveCamera(),clock={t:performance.now()},r=()=>{const w=performance.now;performance.now=()=>clock.t+=200;try{for(let i=0;i<40;i++)sw.mesh.onBeforeRender(null,null,cam);}finally{performance.now=w;}};
 cam.position.set(80,3,-360);cam.lookAt(80,0,-420);cam.updateMatrixWorld(true);r();let top=0;for(let i=0;i<4000;i++)top=Math.max(top,sw.height(40+i%80,-330-(i/80|0)));assert(top>.4&&top<1.8,'top '+top);
 for(let i=0;i<200;i++){assert.equal(sw.height(i,-255),0);assert.equal(sw.height(80+(i%10)-5,-441),0);assert.equal(sw.height(300+i,-400),0);}
 // where the program and the CPU agree: the same height from the one formula, and it moves without a jump
 let was=sw.height(70,-350),jump=0;for(let i=0;i<600;i++){water.uWaterTime.value+=1/60;const h=sw.height(70,-350);jump=Math.max(jump,Math.abs(h-was));was=h;}assert(jump<.04,'jump '+jump);
 // from high in the air, hot or with little detail: it sinks away and is not drawn
 cam.position.y=60;cam.updateMatrixWorld(true);r();assert.equal(sw.height(70,-350),0);assert.equal(sw.mesh.geometry.drawRange.count,0);
 cam.position.y=3;cam.updateMatrixWorld(true);r();assert(sw.mesh.geometry.drawRange.count>0);water.uSunGlitter.value=0;r();assert.equal(sw.mesh.geometry.drawRange.count,0);sw.dispose();});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('sea-surf: all ok');
