// The clouds' picture (lib/graphics/comicSky.ts comicSkyAtlas, 2048x512, worked out on the device): Dec 26 2026 each row looks only at the lobes
// that reach it. The picture must stay the one the owner knows, to the byte, and the shader warm-up must not work it out for nothing.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
global.location={search:'?look=comic'};global.window={location,addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:true}),devicePixelRatio:3};
const cache=new Map();let made=0;
function load(file){file=path.resolve(file);for(const e of ['','.ts','.tsx','/index.ts'])if(fs.existsSync(file+e)&&fs.statSync(file+e).isFile()){file+=e;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 let src=fs.readFileSync(file,'utf8');if(file.endsWith('comicSky.ts'))src=src.replace('comicSkyAtlas():Uint8Array{','comicSkyAtlas():Uint8Array{(globalThis as any).__skyMade();');
 const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const r=id=>id==='three'?T:id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):require(id);
 new Function('exports','module','require',code)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
global.__skyMade=()=>{made++;};
const S=load(path.join(base,'lib/graphics/comicSky.ts')),D=load(path.join(base,'lib/graphics/skyDome.ts'));

const px=S.comicSkyAtlas();assert.equal(px.length,2048*512*4);
// the bytes of the picture before the change (a wanted change of the clouds: put the new sum here)
assert.equal(crypto.createHash('sha256').update(px).digest('hex').slice(0,24),'4e9e319bb02ac8a99e30d046','the clouds are not the ones they were');

made=0;const bg=new T.Color('#e8b98b'),real=D.createSkyDome(bg).mesh;assert.equal(made,1,'Town makes the picture');
const dot=new T.DataTexture(new Uint8Array(4),1,1),warm=D.createSkyDome(bg,dot).mesh;assert.equal(made,1,'a sky with a picture of its own makes none');
assert.equal(warm.material.uniforms.uAtlas.value,dot);
for(const k of ['vertexShader','fragmentShader','depthWrite','fog','side','transparent','blending'])assert.equal(warm.material[k],real.material[k],'the warm-up compiles the program Town draws: '+k);
assert.equal(warm.material.customProgramCacheKey(),real.material.customProgramCacheKey());
const recipe=fs.readFileSync(path.join(base,'lib/graphics/progWarm.ts'),'utf8').match(/\{id:'sky',make:.*/)[0];assert.match(recipe,/createSkyDome\(c\.scene\.background as T\.Color,dot\)/,'the warm-up hands in a dot');
console.log('sky atlas: the same clouds to the byte, made once');
