// The small map's sea beyond its drawing (components/IslandOverview.tsx, app/globals.css). The small map lies on the running game, half
// see-through, and swimmers go further out than its drawing: the sea ended there in a straight line between two blues, and from the west
// beach the sand under the map looked like land out at sea (seen Dec 26 2026). The drawing must not grow for it (its layer is a picture
// in a phone's memory): four plain fields carry the same blue on.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const base=path.resolve(__dirname,'..'),loaded=new Map(),css=fs.readFileSync(path.join(base,'app/globals.css'),'utf8');
globalThis.window={location:{search:'?look=comic',hostname:'localhost',pathname:'/play'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
function load(file){file=path.resolve(base,file);if(loaded.has(file))return loaded.get(file).exports;const mod={exports:{}};loaded.set(file,mod);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},fileName:file}).outputText;
 vm.runInThisContext(`(function(exports,module,require){${out}\n})`,{filename:file})(mod.exports,mod,id=>{const t=id.startsWith('@/')?path.join(base,id.slice(2)):id.startsWith('.')?path.resolve(path.dirname(file),id):null;if(!t)return id.endsWith('.css')?{}:require(id);
  if(id.endsWith('.css'))return new Proxy({},{get:(_,k)=>String(k)});if(id.endsWith('.json'))return require(t);for(const c of [t+'.ts',t+'.tsx',path.join(t,'index.ts'),t])if(fs.existsSync(c)&&fs.statSync(c).isFile())return load(c);throw new Error('no '+id);});return mod.exports;}
let fail=0;const ok=(n,f)=>{try{f();console.log('ok '+n);}catch(e){fail++;console.log('FAIL '+n+'\n  '+String(e.message).slice(0,300));}};
const Overview=load('components/IslandOverview.tsx').default,{COMIC_MAP}=load('components/IslandMapComic.tsx');
const small=renderToStaticMarkup(React.createElement(Overview,{position:{x:-430,z:120},roads:[],buildings:[]}));
const rule=sel=>{const i=css.indexOf('\n'+sel+'{')+1;assert.ok(i>0,'no style '+sel);return css.slice(i+sel.length+1,css.indexOf('}',i));};
ok('four fields lie in the moving layer, after the drawing',()=>{const m=small.slice(small.indexOf('minimap-layer'),small.indexOf('minimap-player'));assert.deepEqual([...m.matchAll(/<i data-sea="(\w)"><\/i>/g)].map(q=>q[1]),['w','e','n','s']);assert.ok(m.indexOf('</svg>')<m.indexOf('<i data-sea'));});
ok('they wear exactly the drawing\'s blue at the drawing\'s strength',()=>{const rgb=[1,3,5].map(i=>parseInt(COMIC_MAP.sea.slice(i,i+2),16)).join(','),a=rule('.local-overview[data-look=comic] .minimap-terrain').match(/opacity:(\.\d+)/)[1];assert.match(rule('.minimap-layer>i'),new RegExp(`background:rgba\\(${rgb},\\${a}\\)`));});
ok('they touch the drawing on all four sides and nowhere lie on it or on each other',()=>{
 const box=k=>{const p={left:0,width:100,height:100};for(const r of [rule('.minimap-layer>i'),k==='w'||k==='e'?rule('.minimap-layer>[data-sea=w],.minimap-layer>[data-sea=e]'):'',rule(`.minimap-layer>[data-sea=${k}]`)])for(const q of r.split(';')){const m=q.match(/^(left|top|bottom|width|height):(-?\d+)%?$/);if(m)p[m[1]]=+m[2];}
  const y=p.top!==undefined?p.top:100-p.bottom-p.height;return [p.left,y,p.left+p.width,y+p.height];};
 const B=Object.fromEntries(['w','e','n','s'].map(k=>[k,box(k)]));assert.deepEqual(B,{w:[-100,-100,0,200],e:[100,-100,200,200],n:[0,-100,100,0],s:[0,100,100,200]});});
ok('as layers they are a colour and nothing else (no picture in memory)',()=>{const r=rule('.minimap-layer>i');assert.match(r,/will-change:transform/);assert.doesNotMatch(r,/border|shadow|radius|image|gradient|filter|clip|mask|opacity/);});
ok('the big map has none of them',()=>assert.ok(!renderToStaticMarkup(React.createElement(Overview,{roads:[],buildings:[]})).includes('data-sea')));
console.log(fail?`small-map-sea: ${fail} failed`:'small-map-sea: all ok');process.exit(fail?1:0);
