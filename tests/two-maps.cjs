// One map, two sides (owner, Dec 27 2026: the island's map shows some of what waits under water, the underwater map some of the island; "both maps need to look the same, just inverse the
// information"; "not too much"). Every quiet mark stands where the real thing is, both windows draw one sheet at one scale, nothing has a dark line round it, and when a map has come to rest
// every name is whole, on nothing else and under no button. Run: node tests/two-maps.cjs       What needs a browser: scripts/check-ui-alignment.cjs, tests/e2e/travel-map.spec.ts.
const land=require('./stadium-land.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8'),loaded=new Map();
globalThis.window={location:{search:'?look=comic',hostname:'localhost',pathname:'/play'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
// the large map is drawn after the page has woken up (WebKit and the server differ in the last digit of a sine): here it counts as awake at once
const AWAKE={...React,useState:v=>React.useState(v===false?true:v)};
function load(file){file=path.resolve(base,file);if(loaded.has(file))return loaded.get(file).exports;const mod={exports:{}};loaded.set(file,mod);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true},fileName:file}).outputText;
 vm.runInThisContext(`(function(exports,module,require){${out}\n})`,{filename:file})(mod.exports,mod,id=>{const t=id.startsWith('@/')?path.join(base,id.slice(2)):id.startsWith('.')?path.resolve(path.dirname(file),id):null;if(!t)return id.endsWith('.css')?{}:id==='react'&&/IslandOverview/.test(file)?AWAKE:require(id);
  if(id.endsWith('.css'))return new Proxy({},{get:(_,k)=>String(k)});if(id.endsWith('.json'))return require(t);for(const c of [t+'.ts',t+'.tsx',path.join(t,'index.ts'),t])if(fs.existsSync(c)&&fs.statSync(c).isFile())return load(c);throw new Error('no '+id);});return mod.exports;}
globalThis.__fiSurf=load('lib/surf/islandArea.tsx');(land.S2RT??{}).map=load('lib/town/stadium2/mapArt.tsx');
let bad=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){bad++;console.log('FAIL '+n+'\n  '+String(e.message).slice(0,700));}};
const S=load('lib/town/mapSheet.ts'),M=load('lib/town/mapLayout.ts'),A=load('lib/under/isleMarks.ts'),C=load('lib/under/seaChart.ts'),Li=load('lib/under/seaChartLines.ts'),Fi=load('lib/under/seaFinds.ts'),St=load('lib/under/stretch.ts'),Cu=load('lib/under/currentLine.ts'),Co=load('lib/town/mapCoast.ts');
const surf=globalThis.__fiSurf,PIER=load('lib/town/eastPier.ts').EAST_PIER,V=load('lib/town/venues.ts'),W=load('lib/town/westParkLayout.ts'),K=load('lib/town/coralCay.ts'),I=load('lib/town/summitIsle.ts'),{COMIC_MAP}=load('components/IslandMapComic.tsx');
const far=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),near=(a,b,m,n)=>assert(far(a,b)<=m,`${n}: ${far(a,b).toFixed(1)} m from the real place`);
/* the sea's own small file: how many cells across and down, then a byte a cell of 8 m: a quarter metre a step, 255 = land */const bin=fs.readFileSync(path.join(base,'public/under/sea.bin')),raw=new Uint8Array(bin.buffer.slice(bin.byteOffset+4,bin.byteOffset+bin.length)),CELL=8,cols=bin.readUInt16LE(0),rows=bin.readUInt16LE(2),deepAt=(x,z)=>{const v=raw[Math.floor((z-C.CHART_AT.z)/CELL)*cols+Math.floor((x-C.CHART_AT.x)/CELL)];return v===255?null:v/4;};

ok('what waits under water: six to eight marks, each at the real place, under the name the sea\'s own map gives it, and on water',()=>{
 assert.deepEqual([raw.length,cols*CELL,rows*CELL],[cols*rows,C.CHART_AT.w,C.CHART_AT.h],'sea.bin is read the right way');assert(S.BELOW.length>=6&&S.BELOW.length<=8,S.BELOW.length+' marks');
 const real=new Map([['ball-crate',{x:St.ORIGIN.x,z:St.ORIGIN.z,name:'Ball Crate Reef'}],...Fi.SEA_NAMES.map(p=>[p.id,{x:p.x+St.ORIGIN.x,z:p.z+St.ORIGIN.z,name:p.name}])]);
 for(const m of S.BELOW){assert(deepAt(m.x,m.z)!==null,m.id+' lies on land');if(m.id==='whales'){assert.equal(m.z,surf.WHALE_ROW.z);assert(surf.WHALE_ROW.x.includes(m.x),'where a whale swims');assert(deepAt(m.x,m.z)>=40,'whales only in the deep: '+deepAt(m.x,m.z));continue;}
  const r=real.get(m.id);assert(r,m.id+' is a place of the sea');near(m,r,1.5,m.id);assert.equal(m.name,r.name);}});
ok('what one steers by on the island: six marks at the real places, on land, but The Point, which stands in the water',()=>{assert(A.ABOVE.length>=6&&A.ABOVE.length<=8);const by=Object.fromEntries(A.ABOVE.map(m=>[m.id,m]));
 near(by.stadium,W.STADIUM,3,'stadium');near(by.square,V.ARCADE_DOOR,25,'arcade');near(by.surf,surf.POINT,1,'The Point');near(by.lighthouse,{x:PIER.cx,z:PIER.cz},2,'lighthouse');near(by.summit,I.SUMMIT_PITCH,2,'summit');near(by.cay,K.CORAL_CAY_ARRIVAL,60,'Coral Cay');
 for(const m of A.ABOVE)assert.equal(deepAt(m.x,m.z)===null,!m.sea,m.id+(m.sea?' stands in the water':' is on land'));});
ok('no two quiet marks of a side lie on each other, at the smallest size too',()=>{for(const list of [S.BELOW,A.ABOVE])for(const a of list)for(const b of list)if(a!==b)assert(far(a,b)>2*S.markR(2.5)*S.QUIET_R+4,a.id+' / '+b.id);});
ok('the Current runs where it runs, all round, and its name lies along it',()=>{const R=Cu.theRing(),n=S.RING.length/2;let worst=0;// the soft line through the points, against the real one
 const m=i=>[(S.RING[i%n*2]+S.RING[(i+1)%n*2])/2,(S.RING[i%n*2+1]+S.RING[(i+1)%n*2+1])/2];for(let i=0;i<n;i++){const a=m(i+n-1),b=m(i),q=[S.RING[i*2],S.RING[i*2+1]];for(let t=0;t<1;t+=.1){const x=(1-t)**2*a[0]+2*t*(1-t)*q[0]+t*t*b[0],z=(1-t)**2*a[1]+2*t*(1-t)*q[1]+t*t*b[1];worst=Math.max(worst,Cu.offStream(x,z));}}
 assert(worst<=26,'at most a few steps off the tunnel (it weaves 11 m to each side): '+worst.toFixed(1));
 const T=S.RING_NAME;for(const d of [-26,0,26])assert(Cu.offStream(T.x+Math.cos(T.turn*Math.PI/180)*d,T.z+Math.sin(T.turn*Math.PI/180)*d)<16,'the name lies on the line');assert(R.length>1000);});

ok('one sheet: the same ground in both windows, the same scale, the same coasts, the same sizes',()=>{const F=M.MAP_FRAME,s=C.SHEET;assert.deepEqual([F.x0,F.z0,F.x1-F.x0,F.z1-F.z0],[s.x,s.z,s.w,s.h]);
 const isle=read('components/IslandTravelMap.tsx'),sea=read('lib/under/seaChart.ts');for(const src of [isle,sea]){assert.match(src,/sheetScale\(/);assert.match(src,/mapLabelScale\(/);assert.match(src,/clearOf\(/);assert.match(src,/YOU_MARK/);}
 assert(read('components/IslandMapComic.tsx').includes("from '@/lib/town/mapCoast'")&&read('lib/under/seaChartLines.ts').includes("from '../town/mapCoast'"),'one source for the coast');assert(Li.chartSvg().includes(Co.COASTS));
 for(const k of ['sea','seaMid','shallows','foam'])assert.equal(Li.CHART_INK[k],COMIC_MAP[k],k);
 for(const [w,h,least] of [[320,430,.69],[350,560,.82],[1230,640,.99]])assert(S.sheetScale(w,h)>=least,`${w}x${h}: ${S.sheetScale(w,h)}`);});
ok('one title, one name for each turn of the sheet, and the legend says in two or three words what the quiet marks are',()=>{assert.match(read('components/IslandTravelMap.tsx'),/>Find your way<\/h2>/);assert.match(read('lib/under/seaChart.ts'),/Find your way/);assert.deepEqual([S.SIDES.sea.key,S.SIDES.sea.turn,S.SIDES.land.key,S.SIDES.land.turn],['Under water','Sea map','On the island','Island map']);
 assert.match(read('components/IslandTravelMap.tsx'),/\{SIDES\.sea\.turn\}<\/button>/);assert.match(read('lib/under/seaChart.ts'),/SIDES\.land\.turn/);assert(load('lib/town/mapMarkers.ts').mapLegend(false).some(i=>i.quiet&&i.label===S.SIDES.sea.key),'the key\'s words are the sheet\'s');});
ok('a sign and the paper of a name have one shape on both sides (the surf\'s own sign writes the numbers out: it may import nothing)',()=>{const P=S.PAPER,pin=read('lib/surf/islandArea.tsx'),at=pin.slice(pin.indexOf('export function pointPin'),pin.indexOf('export function pointPin')+1200);for(const v of [P.rim,P.down,P.wide,P.shade,P.see])assert(at.includes(String(v).replace(/^0/,'')),'the surf sign: '+v);
 for(const f of ['components/IslandMapComic.tsx','components/IslandOverview.tsx','lib/under/seaChart.ts'])assert.match(read(f),/PAPER/,f);});

const light=h=>{const [r,g,b]=(h.length===4?[...h.slice(1)].map(c=>c+c):[h.slice(1,3),h.slice(3,5),h.slice(5,7)]).map(c=>{const v=parseInt(c,16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
/* the five streets where the built world has them (world.ts buildTown, Dec 27 2026: half a minute here, so written out) */const names={...load('components/IslandMapComic.tsx').comicMapNames([]),streets:[['Bakery Row',14.33,-23],['Palm Street',-30,13.1],['Stadium Road',-64,-34.5],['Old Town Lane',-29,-82.5],['Market Street',16.33,-134]].map(([name,x,z])=>({name,x,z}))},L1=M.layoutMap({k:1,names,comic:true});
const Overview=load('components/IslandOverview.tsx').default,isle=renderToStaticMarkup(React.createElement(Overview,{roads:[],buildings:[{x:50,z:50,w:12,d:9,name:'BAKERY'}],markerPosition:{x:103,z:-20},labelScale:1})),seaSvg=Li.chartSvg();
ok('nothing on either side has a dark line round it (owner: no black strokes)',()=>{assert(isle.length>50000,'the large map is really drawn: '+isle.length);let n=0;
 for(const [side,svg] of [['island',isle],['sea',seaSvg+C.CHART_CSS+C.MATE.replace(/<text.*$/,'')/* a friend's letter keeps its edge: white on eight colours */+S.YOU_MARK+S.BELOW.map(m=>S.quietMark(m.glyph,S.QUIET.sea)).join('')]])for(const [tag,hex] of svg.matchAll(/<[a-z]+ [^>]*?stroke="(#[0-9a-f]{3,8})"[^>]*>/gi)){n++;const o=hex.length===9?parseInt(hex.slice(7),16)/255:+(tag.match(/(?:stroke-)?opacity="([\d.]+)"/)?.[1]??1);if(o<.3)continue;/* the soft edge of a house or a pitch */
  /* the little drawings inside a sign (an icon's lines) are pictures, not outlines */const w=+(tag.match(/stroke-width="([\d.]+)"/)?.[1]??1),wash=/paint-order="stroke"/.test(tag);
  assert(light(hex)>=(wash?.1:.13)||w<=1.3||/stroke-dasharray/.test(tag)/* the sleepers of the line, the dots of its tunnel: ways, no outlines */,`${side}: ${hex} ${tag.slice(0,170)}`);}assert(n>40,'strokes seen: '+n);
 assert(!/stroke[=:]"?#(2c2433|294f43|1b3247|000)/i.test(seaSvg),'the sea\'s side');});
ok('calm: the island\'s side draws the quiet marks and nothing else out at sea, no letters, no badges; the small round map has them without names',()=>{assert.deepEqual([...isle.matchAll(/data-under-mark="([a-z-]+)"/g)].map(m=>m[1]).sort(),[...S.BELOW.map(m=>m.id),'current','stream'].sort(),'the places, the Current and its name');assert(!/>E<\/text>|jetpack/i.test(isle));
 const small=renderToStaticMarkup(React.createElement(Overview,{position:{x:300,z:200},roads:[],buildings:[]}));assert.deepEqual([...small.matchAll(/data-under-mark="([a-z-]+)"/g)].map(m=>m[1]).sort(),S.BELOW.map(m=>m.id).sort());for(const m of S.BELOW)assert(!small.includes('>'+m.name.split(' ')[0]+'<'),m.name+' has no name there');});
/* where they lie, and the canyons: tests/sea-shapes.cjs */ok('the sea floor in three calm tones, from the real depths, each a little darker than the one before',()=>{const F=Object.fromEntries(Li.CHART_FLOOR),t=[F.shallow,Li.CHART_INK.sea,F.deep].map(light);for(let i=1;i<t.length;i++){assert(t[i]<t[i-1]);assert((t[i-1]+.05)/(t[i]+.05)<1.25,'no contrasting rings');}
 const paths=[...seaSvg.matchAll(/class="ud-floor" d="([^"]+)"/g)].map(m=>m[1]);assert.equal(paths.length,4);for(const p of paths)assert(p.length>400);});

// ---- the first look, and every other place one can move the map to
/* measured on Dec 27 2026: 320 x 568, 320 x 640, 360 x 640, 375 x 667, 390 x 844, 430 x 932; 820 x 1180, 1280 x 800; sideways 568 x 320, 667 x 375, 844 x 390, 932 x 430 */
const PHONES=[[276,384],[276,456],[316,456],[331,483],[346,660],[386,748]],WIDE=[[760,1018],[1220,630]],SIDEWAYS=[[524,188,true],[623,243,true],[800,258,true],[888,298,true]],F=M.MAP_FRAME;
/** Where the buttons lie on a window (components/IslandTravelMap.module.css): the turn, and four arrows. */
const holesOf=(w,h,short)=>{const mid=(w-44)/2,y=w<600?h-60:h*.72-22,turn=[12,12,w<(short?660:300)?93:125,56];return(short?[turn,[w-56,8,w-12,52],[w-56,h/2-22,w-12,h/2+22],[w-56,h-54,w-12,h-10],[12,h/2-22,56,h/2+22]]:[turn,[mid,12,mid+44,56],[mid,h-60,mid+44,h-16],[12,y,56,y+44],[w-56,y,w-12,y+44]]).map(b=>[b[0]-4,b[1]-4,b[2]+4,b[3]+8]);};
const windowAt=(w,h,s,x,y,short)=>({x0:F.x0+(x+5)/s,z0:F.z0+(y+5)/s,x1:F.x0+(x+w-5)/s,z1:F.z0+(y+h-5)/s,holes:holesOf(w,h,short).map(([a,b,c,d])=>({x0:F.x0+(x+a)/s,z0:F.z0+(y+b)/s,x1:F.x0+(x+c)/s,z1:F.z0+(y+d)/s}))});
ok('at rest every name is whole, on no other name, on no sign and under no button; wherever one has moved the map',()=>{let seen=0,all=0;
 for(const [w,h,short] of [...PHONES,...WIDE,...SIDEWAYS]){const s=S.sheetScale(w,h,short),L=M.layoutMap({k:S.mapLabelScale(s),names,comic:true}),W=(F.x1-F.x0)*s-w,H=(F.z1-F.z0)*s-h;
  for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){const v=windowAt(w,h,s,W*i/6,H*j/6,short),castles=load('lib/town/castleMarks.ts').castleMarks(L),list=M.labelsIn(L,v,castles),at=l=>[l.x-l.w/2,l.z-l.h/2,l.x+l.w/2,l.z+l.h/2],hit=(a,b)=>a[0]<b[2]-.02&&a[2]>b[0]+.02&&a[1]<b[3]-.02&&a[3]>b[1]+.02;
   all+=L.labels.filter(l=>!l.hidden&&l.x>v.x0&&l.x<v.x1&&l.z>v.z0&&l.z<v.z1).length;seen+=list.length;
   list.forEach((l,n)=>{const b=at(l),who=`${w}x${h} at ${i},${j}: ${l.text}`;assert(b[0]>=v.x0-.03&&b[1]>=v.z0-.03&&b[2]<=v.x1+.03&&b[3]<=v.z1+.03,who+' is cut');for(const q of v.holes)assert(!hit(b,[q.x0,q.z0,q.x1,q.z1]),who+' lies under a button');const own=L.dots.find(d=>d.of===l.id);if(own)assert(Math.hypot(Math.max(b[0]-own.x,0,own.x-b[2]),Math.max(b[1]-own.z,0,own.z-b[3]))>=own.r-1.1,who+' covers its own sign');for(const c of castles)assert(!hit(b,[c.x-c.r*.7,c.z-c.r*.7,c.x+c.r*.7,c.z+c.r*.7]),who+' on the castle '+c.id);
    for(let m=0;m<n;m++)assert(!hit(b,at(list[m])),who+' on '+list[m].text);});}}
 assert(seen>all*.72,`most names in sight are there: ${seen} of ${all}`);});
ok('Rosa keeps her name in every size and every window',()=>{for(const [w,h,short] of [...PHONES,...WIDE,...SIDEWAYS]){const s=S.sheetScale(w,h,short),L=M.layoutMap({k:S.mapLabelScale(s),names,comic:true}),m=L.byId.market;assert.equal(m.text,'ROSA’S MARKET',w+'x'+h);if(m.less)assert.equal(m.less.text,'ROSA’S');}});
ok('the first look, from five places of the island in every window: you are in the picture, no button lies on a sign (at 320 on one at most), and something under water is there by name (owner: "so people know"; not on Summit Isle at 320 x 568)',()=>{const B=load('lib/town/simulation.ts').HOME_BOUNDS,held=(v,a,z)=>Math.max(a,Math.min(Math.max(a,z),v));
 assert.match(read('components/IslandTravelMap.tsx'),/top=you\[1\]-size\.h\*\(tall\?\.56:\.5\)/,'the wish below is the window\'s own');
 for(const [w,h] of [...PHONES,...WIDE])for(const you of [[103,-20],[-60,40],[309,40],[588,-120],[600,140]]){const s=S.sheetScale(w,h),L=M.layoutMap({k:S.mapLabelScale(s),names,comic:true}),castles=load('lib/town/castleMarks.ts').castleMarks(L),max=[(F.x1-F.x0)*s-w,(F.z1-F.z0)*s-h],p=[(you[0]-F.x0)*s,(you[1]-F.z0)*s];
  const isles=(B.maxZ-B.minZ+16)*s,tall=isles<=h,left=(B.minX-8-F.x0)*s,top=(B.minZ-8-F.z0)*s,want=[p[0]-w/2,p[1]-h*(tall?.56:.5)].map((v,i)=>tall?held(v,0,max[i]):i?held(v,top,top+isles-h):held(v,left,max[0])),holes=holesOf(w,h);
  const signs=[...M.signBoxes(L),...castles.map(c=>[c.x-c.r,c.z-c.r,c.x+c.r,c.z+c.r,20])].map(b=>[(b[0]-F.x0)*s,(b[1]-F.z0)*s,(b[2]-F.x0)*s,(b[3]-F.z0)*s,b[4]]),[x,y]=S.clearOf(want,{w,h,max,keep:[p],signs,holes,show:M.quietBoxes(L).map(b=>[(b[0]-F.x0)*s,(b[1]-F.z0)*s,(b[2]-F.x0)*s,(b[3]-F.z0)*s])}),who=`${w}x${h} at ${you}`;assert(p[0]-x>=60&&p[0]-x<=w-60&&p[1]-y>=60&&p[1]-y<=h-60,who+': you are in the picture: '+[p[0]-x,p[1]-y].map(Math.round));
  /* under the button itself, not the four points of air round it, and more than a tenth of the sign */const under=(X,Y)=>signs.filter(q=>q[4]>=50&&q[4]!==60&&holes.some(o=>Math.max(0,Math.min(q[2]-X,o[2]-4)-Math.max(q[0]-X,o[0]+4))*Math.max(0,Math.min(q[3]-Y,o[3]-4)-Math.max(q[1]-Y,o[1]+4))>.1*(q[2]-q[0])*(q[3]-q[1]))).length;assert(under(x,y)<=(w<300?1:0),`${who}: ${under(x,y)} signs under a button, ${under(...want)} before`);
  const said=M.labelsIn(L,windowAt(w,h,s,x,y),castles).filter(l=>l.style==='quiet');assert(said.length||h<400&&you[0]===600,who+': nothing under water has its name in the first picture');}});
ok('a phone held sideways: both sides equally large, all the islands whole, no sign (on the smallest one) and no name lost under a button (since the surf\'s sea they were drawn at two thirds of that, half the window empty)',()=>{
 assert.equal(S.SHORT,/MAP_FIT_QUERY='([^']+)'/.exec(read('components/IslandTravelMap.tsx'))[1]);assert.match(read('lib/under/seaChart.ts'),/sheetScale\(view\.clientWidth,view\.clientHeight,matchMedia\(SHORT\)\.matches\)/);
 const xs=[],zs=[];for(const m of Co.COASTS.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)){xs.push(+m[1]);zs.push(+m[2]);}for(const [w,h,short] of SIDEWAYS){const s=S.sheetScale(w,h,short),x=(S.ISLES.x-F.x0+S.ISLES.w/2)*s-w/2,y=(S.ISLES.z-F.z0+S.ISLES.h/2)*s-h/2,v=windowAt(w,h,s,x,y,true),L=M.layoutMap({k:S.mapLabelScale(s),names,comic:true});
  assert(Math.min(...xs)>v.x0&&Math.max(...xs)<v.x1&&Math.min(...zs)>v.z0&&Math.max(...zs)<v.z1,w+'x'+h+': the islands are whole');assert(s>(w<600?.29:.38),s+' a metre');
  const under=M.signBoxes(L).filter(b=>b[4]===50&&b[1]>S.ISLES.z&&b[3]<S.ISLES.z+S.ISLES.h&&b[2]<900&&v.holes.some(q=>b[0]<q.x1&&b[2]>q.x0&&b[1]<q.z1&&b[3]>q.z0));assert(under.length<=(w<660?1:0),w+'x'+h+': under a button: '+JSON.stringify(under));
  const got=new Set(M.labelsIn(L,v).map(l=>l.id));for(const id of ['square','coaches','cay','museum','shop','stadium','market','venue-7v7','venue-9v9','venue-11v11','venue-futsal','summit-pitch'])assert(got.has(id)||id==='cay'&&w<660/* 667 x 375: no room beside the arrows, it comes as soon as the map is moved */,w+'x'+h+': '+id+' has its name');}});
ok('a first visit: the stadium\'s sign (NEW) and you are both in the picture on every phone',()=>{const pan=vm.runInThisContext('('+ts.transpileModule(read('components/IslandTravelMap.tsx').match(/export const stadiumPan=([^\n]*?);\n/)[1],{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText.trim().replace(/;$/,'')+')'),D=M.MAP_PLACES[5].point;
 for(const [w,h] of PHONES.filter(p=>p[0]>300)/* at 320 there is no room for both: you */){const s=S.sheetScale(w,h),you=[(103-F.x0)*s,(-20-F.z0)*s],bowl=[(D.x-F.x0)*s,(D.z-F.z0)*s],L=M.layoutMap({k:S.mapLabelScale(s),names,comic:true}),[x,y]=S.clearOf([pan(you[0],bowl[0],w),you[1]-h*.56],{w,h,max:[(F.x1-F.x0)*s-w,(F.z1-F.z0)*s-h],keep:[you,bowl],holes:holesOf(w,h),show:[],signs:M.signBoxes(L).map(b=>[(b[0]-F.x0)*s,(b[1]-F.z0)*s,(b[2]-F.x0)*s,(b[3]-F.z0)*s,b[4]])});
  for(const [n,q] of [['stadium',bowl],['you',you]])assert(q[0]-x>=30&&q[0]-x<=w-30&&q[1]-y>=60&&q[1]-y<=h-60,`${w}x${h}: ${n} at ${(q[0]-x).toFixed(0)},${(q[1]-y).toFixed(0)}`);}});
ok('no work while a map is closed, none while it lies still: no loops on the island\'s side, the sea\'s side is asked for at the first press and is gone afterwards',()=>{const isle=read('components/IslandTravelMap.tsx'),side=read('lib/under/chartOnLand.ts');assert(!/requestAnimationFrame|setInterval/.test(isle+read('components/IslandOverview.tsx')+side));
 assert.match(isle,/import\('@\/lib\/under\/chartOnLand'\)/);assert(!/from '@\/lib\/under\//.test(isle+read('components/IslandOverview.tsx')+read('components/IslandMapComic.tsx')),'the first download carries nothing of the sea');assert.match(side,/chart\.dispose\(\);host\.remove\(\)/);});
ok('turning the phone and turning the map keep the centre, and only the visible side watches friends',()=>{
 // Use createChart's actual events. At this shoreline the centre has to move in a wide window,
 // then it should come back on rotating upright. Hold the depth download so no network is needed.
 let short=false,resize,chart,returned,id=0;
 const elements=new Map(),ticks=new Set(),centre={x:-580,z:230};
 function node(){return {style:{setProperty(){}},dataset:{},events:{},offsetHeight:20,offsetWidth:50,lastElementChild:{offsetHeight:14,offsetWidth:42,style:{}},
   addEventListener(n,f){this.events[n]=f;},setAttribute(){},removeAttribute(){},toggleAttribute(){},focus(){},append(){},remove(){},insertAdjacentHTML(){},
   querySelector(s){if(!elements.has(s))elements.set(s,node());return elements.get(s);},querySelectorAll(){return [];}};}
 const mocks={document:{createElement:node},fetch:()=>new Promise(()=>{}),matchMedia:()=>({matches:short}),
  addEventListener(n,f){if(n==='resize')resize=f;},removeEventListener(n,f){if(n==='resize'&&resize===f)resize=null;},
  clearInterval(i){ticks.delete(i);},window:{setInterval(){ticks.add(++id);return id;}}};
 const was=Object.keys(mocks).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]);
 try{
  Object.assign(globalThis,mocks);
  chart=C.createChart(node(),{file:'/mock/map',places:()=>[],mates:()=>[],tally:()=>({places:[0,0],balls:[0,0]}),next:()=>null,you:()=>centre,open(){},go(){},turn:p=>{returned=p;}});
  const view=elements.get('.ud-chart-view'),flip=elements.get('.ud-turn').events.click;
  function size(side){short=side;view.clientWidth=side?800:346;view.clientHeight=side?258:660;resize();}
  size(false);void chart.open(centre);assert.equal(ticks.size,1);
  size(true);size(false);flip();near(returned,centre,.01,'rotation');assert.equal(ticks.size,0,'island on top');
  const back={x:180,z:3};chart.look(back);assert.equal(ticks.size,1);flip();near(returned,back,.01,'after the turn');
  chart.look(centre);chart.close();assert.equal(ticks.size,0);chart.dispose();assert.equal(resize,null);
 }finally{for(const [k,d] of was)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}
});
ok('no travel from either side: it shows places (owner, Dec 26 2026)',()=>{const side=read('lib/under/chartOnLand.ts');assert.match(side,/go\(\)\{\}/);assert(!/mapGo|goField|teleport/i.test(side+read('lib/under/seaChart.ts').replace(/\/\*[^]*?\*\//g,'')));});
console.log(bad?`two-maps: ${bad} failed`:'two-maps: all ok');process.exit(bad?1:0);
