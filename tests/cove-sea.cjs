// The cove's own water (?cove=1, lib/town/shoreHills/coveSea.ts): with the switch off not a letter of the sea's programs and not a number of the shore field differs; with it on only the texels inside the
// cove's limit are marked, the shaders' shelf is the one of bay.ts, and what stands outside pays one comparison.
const assert=require('assert/strict'),{execFileSync}=require('child_process'),{createLoader}=require('./summit-harness.cjs');
globalThis.window={location:{search:'?look=comic&grade=2',hostname:'localhost'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
const T=require('three'),make=on=>{const load=createLoader();if(on){load('lib/town/shoreHills/island.ts');load('lib/town/shoreHills/gate.ts').setCove(load('lib/town/shoreHills/index.ts'));}else load('lib/town/shoreHills/gate.ts').setCove(null);
 const X=load('lib/graphics/seaSurf.ts').SEA_SURF.m=load('lib/graphics/seaSurfText.ts'),A=load('lib/graphics/waterSurface.ts'),S=load('lib/graphics/islandShore.ts'),C=load('lib/graphics/seaCrest.ts');
 const run=(m,lib)=>{const s={uniforms:{},vertexShader:T.ShaderLib[lib].vertexShader,fragmentShader:T.ShaderLib[lib].fragmentShader};m.onBeforeCompile(s,null);return s;},o=new T.MeshStandardMaterial({map:new T.Texture()});A.patchOceanMaterial(o);
 const cr=C.createSeaCrest({field:{distance:()=>99,lift:()=>0},tiles:[],water:A.WATER_UNIFORMS,sea:load('lib/graphics/islandSea.ts').ISLAND_SEA_UNIFORMS,surf:X.SEA_SURF_UNIFORMS,foam:X.FROTH});
 return {load,ocean:run(o,'physical'),strip:run(S.shoreWaterMaterial(null),'lambert'),crest:cr.mesh.material};};
const off=make(false),on=make(true),both=k=>[off[k].vertexShader+off[k].fragmentShader,on[k].vertexShader+on[k].fragmentShader];
// 1. off: no word of the cove anywhere
for(const k of ['ocean','strip','crest'])assert(!/cove[A-Z]|s\.a<0|sh\.a<0|vSh\.z<0/.test(both(k)[0]),k+': the cove is in the text with the switch off');
const end=(f,i,a,b)=>{let n=0;for(;;i++){if(f[i]===a)n++;else if(f[i]===b&&!--n)return i+1;}};
// 2. on: the old text is all there; taking the cove's pieces out again gives today's
{const [a,b]=both('ocean');assert(b.includes('coveMetres')&&b.length>a.length);assert.equal((on.ocean.fragmentShader.match(/s\.a<0\./g)||[]).length,3,'the ocean asks three times: its colour, its froth (only within 18 m of a shore), its clearness (only in the window)');
 const strip=f=>{for(let i;(i=f.indexOf('if(s.a<0.)'))>=0;){let e=end(f,i+10,'{','}');if(f.startsWith('else ',e))e+=5;f=f.slice(0,i)+f.slice(e);}return f.replace(/float coveMetres[^]*?(?=void main\(\) \{)/,'');};
 assert.equal(strip(on.ocean.fragmentShader),off.ocean.fragmentShader,'outside the cove the ocean runs today\'s words');assert.equal(on.ocean.vertexShader,off.ocean.vertexShader);}
// 2b. the rock beside the cove has a number of its own: read out of vSw2.z (where the old way of sunset and night keeps 9 = how far out its wave breaks) it cut a hole in the shore where the cove begins
{const f=on.strip.fragmentShader,v=on.strip.vertexShader;assert.equal((f.match(/vSw2\.z/g)||[]).length,(off.strip.fragmentShader.match(/vSw2\.z/g)||[]).length,'the cove reads no rock out of vSw2.z');
 for(const t of [f,v])assert.equal((t.match(/varying float vRock;/g)||[]).length,1);assert((f.match(/\bvRock\b/g)||[]).length>=5);assert(v.indexOf('vRock=')<v.indexOf('{seaOld('),'set before the old way returns');}
// 3. the shelf the shaders see is the one of the ground
{const w=on.load('lib/town/shoreHills/coveWords.ts').COVE_GLSL,B=on.load('lib/town/shoreHills/bay.ts'),js=w.replace(/float (\w+)\(([^)]*)\)\{/g,(_,n,a)=>`function ${n}(${a.replace(/float |vec2 /g,'')}){`).replace(/float /g,'let ');
 const F=new Function('smoothstep','step','mix','sqrt','min','max','clamp',js+';return {coveMetres,coveOpen,coveBed};')((a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);},(e,v)=>v>=e?1:0,(a,b,t)=>a+(b-a)*t,Math.sqrt,Math.min,Math.max,(v,a,b)=>Math.min(b,Math.max(a,v)));
 let n=0,worst=0;for(let x=-116;x<46;x+=3)for(let z=99;z<231;z+=3)for(const d of [.5,3,8,13,16,20,25,31]){const a=B.shelfDistance(x,z,d),b=F.coveMetres(d,B.shelfAt(x,z),d);worst=Math.max(worst,Math.abs(a-b));n++;}
 assert(worst<.02,'shelf: shader and ground differ by '+worst.toFixed(3)+' m');for(let x=-130;x<60;x+=5)for(let z=100;z<245;z+=5){const o=F.coveOpen({x,y:z});assert(o>=0&&o<=1);}
 for(let d=0;d<30;d+=.5)assert(F.coveBed(d+.5,d+.5)>=F.coveBed(d,d),'the seen floor only falls');console.log('shelf',n,'places, worst',worst.toFixed(4),'m');}
// 4. the mark: only inside the limit, a painted reef that crosses it stays whole, no step from one square to the next, and half floats keep it
{const S=on.load('lib/town/shoreHills/coveSea.ts'),B=on.load('lib/town/shoreHills/bay.ts'),w=681,h=313,x0=-484,z0=-322,to=T.DataUtils.toHalfFloat,from=T.DataUtils.fromHalfFloat,a=new Uint16Array(w*h*4),X=i=>x0+(i+.5)*2,Z=j=>z0+(j+.5)*2;for(let i=0;i<a.length;i++)a[i]=to((i%7)*.31);
 const reef=(x,z)=>(x>-140&&x<-112&&z>168&&z<182)||(x>-60&&x<-50&&z>160&&z<172);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=(j*w+i)*4;a[o]=to(9);if(reef(X(i),Z(j)))a[o+3]=to(2.4);}
 const b=a.slice();S.mark(b,w,h,x0,z0,2,to,from,()=>9.5);let inn=0,full=0,step=0;const q=(i,j)=>{const v=from(b[(j*w+i)*4+3]);return v<0?-v-S.MARK:0;};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=(j*w+i)*4,x=X(i),z=Z(j),v=from(b[o+3]);if(!B.inLimit(x,z)||(reef(x,z)&&x<-100)){for(let c=0;c<4;c++)assert.equal(b[o+c],a[o+c],'outside the cove no number changes');continue;}
  if(v>=0){assert(x<-127||x>57||z<88||z>242);continue;}assert(v<=-S.MARK&&v>=-S.MARK-2.01);inn++;full+=q(i,j)>=1;step=Math.max(step,Math.abs(q(i,j)-q(i+1,j)),Math.abs(q(i,j)-q(i,j+1)));assert(from(b[o])>=9&&from(b[o])<=9.51);}
 assert(inn>5000&&full>4000&&step<.62,'marked '+inn+' '+full+' '+step);console.log('marked',inn,'texels,',full,'whole, largest step',step.toFixed(2));}
// 5. what a pixel pays (the counting of tests/sea-surf.cjs: maths / picture reads, the path by a shore, phone)
/** the cove's side of every question, whatever follows it (a block, one statement or a chain of ifs) */
const inCove=f=>{const stmt=i=>{while(/\s/.test(f[i]))i++;if(f[i]==='{')return end(f,i,'{','}');if(f.startsWith('if(',i)){let e=stmt(end(f,i+2,'(',')')),q=e;while(/\s/.test(f[q]))q++;return f.startsWith('else',q)?stmt(q+4):e;}return f.indexOf(';',i)+1;},take=(q)=>{for(let i;(i=f.indexOf(q))>=0;){const b=i+q.length,e=end(f,b,'{','}');let r=e;while(/\s/.test(f[r]))r++;f=f.slice(0,i)+f.slice(b,e)+f.slice(f.startsWith('else',r)?stmt(r+4):e);}};
 take('if(s.a<0.)');take('if(u>.5)');return f.replace(/if\(w<1\.\)c=mix[^;]*;/,'');/* on the cove's border alone: the old colour and the old way of running up */};
{const G=require('./glsl-program-cost.cjs'),{dropIf,takeIf}=require('./water-tropical-glslcost.cjs'),D={HIGH_PRECISION:'',USE_FOG:'',USE_MAP:'',MAP_UV:'uv',TONE_MAPPING:'',OPAQUE:''},R=[/if\(uWaterDetail>1\.5\)/g,/if\(see>\.12&&byDeck\)/g,/if\(deck<4\.\)/g,/if\(sfB>0\.\)/g,/if\(uWaterDetail>1\.5&&pxS<\.2\)/g,/if\(uSwimFx\.z>0\.\)/g,/if\(uShore>/g,/if\(cap>\.12&&pxS<\.12\)/g,/if\(R>2\.1&&pxS<\.7\)/g,/if\(wade\)\{/g,/if\((byDeck&&deck<60\.|bed>\.02)\)/g],
 mark=/if\(s\.a<0\.\)/g,mv=/if\(uSf\[25\]\.x>\.5\)/g,moon=/if\(uSf\[12\]\.z>9\.\)/g,hour=/if\(uSf\[12\]\.z>0\.\)/g,path=(src,lane,cove)=>{let f=G.assemble(src,T.ShaderChunk);if(cove==='out')f=dropIf(f,mark);else if(cove==='in')f=inCove(f);
  if(cove!=='in')f=lane==='day'?takeIf(f,mv):dropIf(f,mv);f=lane==='day'?takeIf(f,hour):lane==='night'?dropIf(f,hour,{keepElse:false}):f;return G.programCost(f,D,[...R,...(lane==='sunset'?[hour]:[]),...(lane==='night'?[/if\(E>0\.\)/g]:[moon])]);};
 for(const lane of ['day','sunset','night']){const a=path(off.ocean.fragmentShader,lane),b=path(on.ocean.fragmentShader,lane,'out'),c=path(on.ocean.fragmentShader,lane,'in');console.log(`ocean by a shore, ${lane}: today ${a.alu}/${a.tex}, outside the cove ${b.alu}/${b.tex} + 3 questions, in the cove ${c.alu}/${c.tex}`);assert.equal(b.alu,a.alu);assert.equal(b.tex,a.tex);assert(c.tex<=a.tex);assert(c.alu<a.alu*1.12,'the cove itself');}}
console.log('cove-sea ok');process.exit(0);
