#!/usr/bin/env node
// X3-load N5 (Dec 15 2026): the loading cast must not make a phone fetch the WebP set beside the AVIF it shows. React sets an <img>'s
// attributes in prop order while the img is detached; WebKit starts a fetch the moment `src` is set, before `loading="lazy"` / srcset /
// sizes exist (measured on :10105, WebKit iPhone profile: 10 WebP + 3 AVIF after the Play tap; m3.cjs: 3 AVIF with src last).
// Checks (server render of the real component, both variants): every cast <img> has `src` as its LAST attribute, after loading=lazy,
// sizes and srcset; the pictures a phone can pick (portrait row group, DPR 2 / 3, widths 320-430 px, the <source> AVIF for the island,
// WebP for the arcade) are files that exist and were already in the old set; the hidden groups' imgs stay lazy.
// Usage: node tests/x3-loading-cast.cjs
const assert=require('node:assert/strict'),path=require('path'),fs=require('fs'),vm=require('vm');
const base=path.resolve(__dirname,'..'),ts=require(path.join(base,'node_modules/typescript'));
const _warn=console.error;console.error=(m,...a)=>{if(/fetchPriority/.test(String(m)))return;_warn(m,...a);};
const React=require(path.join(base,'node_modules/react')),{renderToStaticMarkup}=require(path.join(base,'node_modules/react-dom/server'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).slice(0,1200));}};
function load(rel){const file=process.env.X3_CAST_FILE||path.join(base,rel),m={exports:{}};
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const req=id=>{if(id==='react'||id==='react/jsx-runtime')return require(path.join(base,'node_modules',id));if(id.endsWith('.module.css'))return new Proxy({},{get:(o,k)=>k==='__esModule'?false:String(k)});
  if(id.endsWith('.json'))return JSON.parse(fs.readFileSync(id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.join(base,'components'),id),'utf8'));throw new Error('unexpected import '+id);};
 vm.runInNewContext(out,{module:m,exports:m.exports,require:req,Object,Math,String,Array,JSON});return m.exports.default;}
const Cast=load('components/LoadingBeanCast.tsx');
const imgs=html=>[...html.matchAll(/<img ([^>]*)\/?>/g)].map(m=>[...m[1].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)].map(a=>[a[1].toLowerCase(),a[2]]));
const sources=html=>[...html.matchAll(/<source ([^>]*)\/?>/g)].map(m=>Object.fromEntries([...m[1].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)].map(a=>[a[1].toLowerCase(),a[2]])));
ok('island: all five inline placeholders on Play, no inline bytes in the static loader',()=>{
 const html=renderToStaticMarkup(React.createElement(Cast));
 const lite=renderToStaticMarkup(React.createElement(Cast,{lite:true}));
 for(const [id,uri] of Object.entries(require('../components/splashInline.json'))){
  assert.ok(html.includes('--inline-'+id+':url('+uri+')'),id+' placeholder');
 }
 assert.ok(!lite.includes('data:image/'));
});
for(const variant of ['island','arcade']){
 const html=renderToStaticMarkup(React.createElement(Cast,{variant,variation:1})),list=imgs(html),dir=variant==='arcade'?'arcade-loading':'splash';
 ok(`${variant}: ${list.length} cast imgs, src is the last attribute, after loading=lazy / sizes / srcset`,()=>{assert.ok(list.length>=8,'imgs: '+list.length);
  for(const a of list){const k=a.map(x=>x[0]),i=k.indexOf('src');assert.equal(i,k.length-1,'attribute order: '+k.join(' '));
   for(const need of ['loading','sizes','srcset'])assert.ok(k.indexOf(need)>=0&&k.indexOf(need)<i,need+' before src: '+k.join(' '));
   assert.equal(Object.fromEntries(a).loading,'lazy');}});
 ok(`${variant}: what a phone can pick (row group, DPR 2-3, 320-430 px) exists and was in the old set`,()=>{
  const old=new Set(fs.readdirSync(path.join(base,'public',dir)).filter(f=>/\.(webp|avif)$/.test(f)));const srcs=sources(html);const picked=new Set();
  const pick=(srcset,sizes,vw,dpr)=>{const w=parseFloat(sizes)/100*vw*dpr;const c=srcset.split(',').map(s=>s.trim().split(/\s+/)).map(([u,d])=>[u,parseFloat(d)]).sort((a,b)=>a[1]-b[1]);return (c.find(x=>x[1]>=w)||c[c.length-1])[0];};
  const rowStart=list.length-3;// GROUPS order: left, right, row (the row is portrait's group)
  for(let j=rowStart;j<list.length;j++){const a=Object.fromEntries(list[j]),s=variant==='island'?srcs[j]:null;assert.ok(variant!=='island'||(s&&s.type==='image/avif'),'island: an AVIF <source> per img');
   for(const vw of [320,375,390,430])for(const dpr of [2,3]){const u=s?pick(s.srcset,s.sizes,vw,dpr):pick(a.srcset,a.sizes,vw,dpr);picked.add(u);}}
  for(const u of picked){const f=u.split('/').pop();assert.ok(u.startsWith('/'+dir+'/'),u);assert.ok(old.has(f),'not in the old set: '+f);}
  console.log('     picked: '+[...picked].map(u=>u.split('/').pop()).join(' '));});
}
console.log(failed?`${failed} FAILED`:'all ok');process.exit(failed?1:0);
