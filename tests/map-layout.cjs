// Travel map layout (map restyle, Nov 28 2026; owner shot OURS-309): lib/town/mapLayout.ts is pure, so the whole label / mark pass
// runs here at the label steps a phone (portrait and landscape), a tablet and a desktop use, in the classic look's names and the
// comic look's: no two labels overlap, no mark sits on a label, no label on the rail line / a tap target / outside the map, no two
// marks overlap, every place has exactly one label and no name is drawn twice.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
// stadium-fix8: STADIUM2=1 runs the whole pass with the switch on (lag_stadium2: the land handed over as the page does)
let S2LAND=null;const loaded=new Map();function load(file){file=path.resolve(base,file);if(loaded.has(file))return loaded.get(file);const mod={exports:{}};loaded.set(file,mod.exports);
 const stub=new Proxy(function(){},{get:()=>stub,apply:()=>stub,construct:()=>stub});
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,{exports:mod.exports,module:mod,Math,JSON,Set,Map,Object,Array,console,__fiStadium2Land:S2LAND,require:id=>{
  const t=id.startsWith('@/')?path.join(base,id.slice(2)):id.startsWith('.')?path.resolve(path.dirname(file),id):null;if(!t)return stub;
  if(id.endsWith('.json')&&fs.existsSync(t))return require(t);
  for(const c of [t+'.ts',t+'.tsx',path.join(t,'index.ts'),t])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c.endsWith('.tsx')?stub:load(c);return stub;}});return loaded.set(file,mod.exports),mod.exports;}
if(process.env.STADIUM2==='1')S2LAND=load('lib/town/stadium2Land.ts');
const M=load('lib/town/mapLayout.ts');
const CM=load('lib/town/castleMarks.ts');{const S=load('lib/sand/sandSpots.ts').SAND_SPOTS;assert.equal(JSON.stringify(CM.CASTLE_BEACHES.map(b=>[b.id,b.x,b.z])),JSON.stringify(S.map(s=>[s.id,s.x,s.z])),'the map marks the real castle beaches');
 const lines=load('lib/sand/sandLines.ts').SAND_LINES;for(const s of S){const l=lines[s.id];assert(l&&l.length>=3&&new Set(l).size===l.length,s.id+' has its opening lines');for(const t of l)assert(t.length<=50,t);}}
const CLASSIC=M.CLASSIC_MAP_NAMES;
// the comic look's names come from the place data files (comicBeachDress, comicParkDress, comicHarbourDress, comicFacadesDress): read the words here
const word=(file,re)=>{const m=read(file).match(re);assert(m,file+': '+re);return m[1];};
const COMIC={northBeach:word('lib/town/comicBeachDress.ts',/north:\{name:'([^']+)'/),northBeachEast:word('lib/town/comicBeachDress.ts',/long:\{name:'([^']+)'/),westBeach:word('lib/town/comicBeachDress.ts',/west:\{name:'([^']+)'/),cove:word('lib/town/comicBeachDress.ts',/cove:\{name:'([^']+)'/),
 park:word('lib/town/comicParkDress.ts',/name:'(LILY POND PARK)'/),plaza:CLASSIC.plaza,jetty:word('lib/town/comicHarbourDress.ts',/jetty:'([^']+)'/),
 streets:[{name:'Bakery Row',x:-30,z:20},{name:'Palm Street',x:60,z:20},{name:'Stadium Road',x:-60,z:-60},{name:'Old Town Lane',x:50,z:-130},{name:'Market Street',x:190,z:60}]};
const VIEWS=[['phone',370,600,false],['phone landscape',800,270,true],['tablet',780,930,false],['desktop',1230,640,false]];
let checked=0;
for(const [look,names,comic] of [['classic',CLASSIC,false],['comic',COMIC,true]].filter(([,,c])=>c||!S2LAND)/* the switch-on island is the comic look's */)for(const [view,w,h,fit] of VIEWS){
 const k=M.mapLabelScale(M.mapFrameScale(w,h,fit)),L=M.layoutMap({k,names,comic}),issues=M.mapLayoutIssues(L);
 assert.equal(issues.length,0,`${look} / ${view} (k ${k}): ${issues.join("; ")}`);if(process.env.MAP_DEBUG)console.log(look,view,"k",k,"hidden:",L.labels.filter(l=>l.hidden).map(l=>l.id).join(" ")||"none","moved pins:",L.pins.filter(p=>Math.hypot(p.x-p.ox,p.z-p.oz)>1).length+"/"+L.pins.length,"left out:",L.pins.filter(p=>p.hidden).length);
 const shown=L.labels.filter(l=>!l.hidden);
 for(const id of ['square','coaches','cay','museum','shop','stadium','venue-7v7','venue-9v9','venue-11v11','venue-futsal','summit-pitch'])assert(shown.some(l=>l.id===id),`${look} / ${view}: ${id} keeps its label`);
 if(k<=1.2)for(const id of ['summit','market','cafe','north-beach','west-beach','park','jetty','beach-soccer'])assert(shown.some(l=>l.id===id||S2LAND&&id==='north-beach'&&l.id==='station-sands'/* round3-finish: with the switch on the beach's name IS the Kick-about Sands halt's chip (a tap target) */),`${look} / ${view}: major place ${id} is labelled`);
 // the sand castle beaches' small marks (owner, Dec 22 2026): on no name and no other mark, and near their beach
 const castles=CM.castleMarks(L);assert.equal(castles.length,8);for(const c of castles){const b=CM.CASTLE_BEACHES.find(q=>q.id===c.id),d=Math.hypot(c.x-b.x,c.z-b.z);assert(d<=(k<=1.5?26:44),`${look} / ${view}: castle ${c.id} is ${d.toFixed(0)} from its beach`);
  for(const p of L.pins)assert(p.hidden||Math.hypot(p.x-c.x,p.z-c.z)>=c.r+p.r,`${look} / ${view}: castle ${c.id} on ${p.kind}:${p.id}`);for(const l of shown)assert(Math.abs(l.x-c.x)>=l.w/2+c.r||Math.abs(l.z-c.z)>=l.h/2+c.r,`${look} / ${view}: castle ${c.id} on ${l.id}`);}
 for(const l of shown)assert(l.fs*M.mapFrameScale(w,h,fit)>=8.9,`${look} / ${view}: ${l.id} is ${(l.fs*M.mapFrameScale(w,h,fit)).toFixed(1)} px, too small to read`);
 const gone=L.pins.filter(p=>p.hidden).length;if(k<=1.5)assert.equal(gone,0,`${look} / ${view}: every mark is drawn`);else assert(gone<=L.pins.length*.25,`${look} / ${view}: ${gone} of ${L.pins.length} marks left out, too many`);
 for(const p of L.pins)assert(p.hidden||Math.hypot(p.x-p.ox,p.z-p.oz)<70,`${look} / ${view}: ${p.kind}:${p.id} stays near its place`);
 if(S2LAND){/* stadium-fix8: the switch-on map draws the new bowl (IslandMapComic S2Bowl, outer wall 82.5 x 102.5 m round STADIUM): no
   place / station / shuttle label but the stadium's own sits on it */const W=load('lib/town/westParkLayout.ts').STADIUM,in2=l=>Math.abs(l.x-W.x)<82.5+l.w/2-2&&Math.abs(l.z-W.z)<102.5+l.h/2-2;
  for(const l of shown)if(k<=1.5/* the 2.5x phone-landscape labels cover half the west end whatever their place */&&l.id!=="stadium"&&!/^venue-|^street-/.test(l.id)&&in2(l))assert.fail(`${look} / ${view}: ${l.id} "${l.text}" sits on the new bowl (label ${l.x.toFixed(0)},${l.z.toFixed(0)} ${l.w.toFixed(0)}x${l.h.toFixed(0)}; bowl ${W.x},${W.z})`);
  assert(!shown.some(l=>l.text==='WEST BEACH'),'switch on: the West station chip is not a second beach name');}
 checked++;}
// the owner's duplicates: one CORAL CAY, one SUMMIT ISLE, one WEST BEACH; the stations that share a place's name keep their pins
{const L=M.layoutMap({k:1}),texts=L.labels.filter(l=>!l.hidden).map(l=>l.text);
 for(const t of ['CORAL CAY','SUMMIT ISLE','WEST BEACH'])assert.equal(texts.filter(x=>x===t).length,1,t+' once');
 assert.equal(M.STATION_PINS.length,S2LAND?7:5,'five station pins (seven with lag_stadium2: rail-stops halts)');assert(texts.includes('NORTH')&&texts.includes('SOUTH'),'North and South stations keep their chips');
 const o=read('components/IslandOverview.tsx');assert(/layoutMap\(/.test(o),'the map draws its labels from the layout');}
console.log(`map-layout: ${checked} look x view layouts clean`);
