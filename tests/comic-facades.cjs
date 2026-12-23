// Comic look building facade kit (lib/town/comicFacades.ts, comicFacadesDress.ts; Nov 28 2026).   usage: node tests/comic-facades.cjs
// 1. Every FacadeDef builds: tints match triangles, finite, deterministic, inside its triangle budget; storeys fit the shell; extra
//    storeys and solid roof pieces stay inside the footprint and out of the roof ramp lane, each with a level top at its bounds' top;
//    no level face 0.4 m or more across of the decoration layers stands more than 0.4 m above the surface under it (the landing audit); awnings slope
//    20 degrees or more; lettering regions inside the atlas; our own names.
//    THE COLOUR RULE: every colour a building is built with is a shared neutral, its wall tone's hue or its accent's hue (at most
//    two non-neutral hues); a street uses at most four wall tones; neighbours never share a shape.
// 2. The island built with ?look=comic: footprints, colliders and roof heights of the dressed buildings are the shipped ones, every
//    extra storey is a roof obstacle landable on its top, the roof ramp lane is clear, the roof ramps are planned as before.
// Prints triangles per building: the soft house it replaces, the far level of detail, the near one.
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const tri=m=>{const g=m.geometry;return (g.index?g.index.count:g.getAttribute('position').count)/3;};
 const SHELLS={},PIN={'BAKERY':[-3,-23,12,11,9.5,1.5],'RUA DO SOL':[14,-23,12,12,11,1.5],'FISH MARKET':[32,-23,12,12,10,0]};
 // the shipped look first: what each building costs today (every mesh inside its footprint, before batching)
 const count=([x,z,w,d,h])=>{let n=0;for(const [x0,y0,z0,x1,y1,z1,t] of snap){const cx=(x0+x1)/2,cz=(z0+z1)/2;
   if(Math.abs(cx-x)<w/2+1.6&&Math.abs(cz-z)<d/2+1.6&&y1>.3&&x1-x0<w+3&&z1-z0<d+3&&(y0>h-.5||Math.abs(cx-x)<w/2+.9&&cz-z<d/2+1.5))n+=t;}return Math.round(n);};
 const before={};let plain,comic,first=null;const T3=require(path.join(base,'node_modules/three'));
 // the soft houses are counted on a scene snapshot of step 0 (bounds only; the meshes are merged later)
 const snap=[];
 {let last=null;plain=await loadIslandWorld(base,{onStep:(scene,i)=>{let chunks=false;scene.traverse(o=>{if(String(o.name).startsWith('island-chunk-'))chunks=true;});if(!chunks){snap.length=0;const b=new T3.Box3();scene.traverse(o=>{if(!o.isMesh||!o.geometry||String(o.name).startsWith('island-chunk-'))return;b.setFromObject(o);if(!b.isEmpty())snap.push([b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z,tri(o)]);});}last=scene;if(i===0){first=scene;}}});void last;}
 for(const b of plain.world.buildings)SHELLS[b.name]=[b.x,b.z,b.w,b.d,+(b.height-.23).toFixed(4),b.cornerRadius||0];
 let placed=null;comic=await loadIslandWorld(base,{search:'?look=comic',onStep:(scene)=>{if(!placed)scene.traverse(o=>{if(o.userData&&o.userData.comicFacades)placed=o.userData.comicFacades;});}});
 const {L,world}=comic,F=L('lib/town/comicFacades.ts'),D=L('lib/town/comicFacadesDress.ts');
 // 1. the kit
 const okKit=(name,k)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv');};
 const BUDGET={far:4200,near:11000};const table=[];
 assert.ok(D.BAKERY_ROW.length>=3,'the hero street has at least three buildings');
 for(const k in PIN)assert.deepEqual(SHELLS[k],PIN[k],k+': the shell the first pass was built on');
 // small separate-code houses (keeper's hut, Coral Cay homes): no town building record; their shell is their own footprint (SMALL_BUILDINGS)
 for(const b of D.SMALL_BUILDINGS){assert.ok(!SHELLS[b.label],b.label+': not a town building record');SHELLS[b.label]=[b.x,b.z,b.w,b.d,b.h,0];}
 for(const def of D.ALL_FACADES){assert.ok(SHELLS[def.label],def.label+': a building of the town');before[def.label]=count(SHELLS[def.label]);}
 // the colour rule: chroma = (max - min) of sRGB; a colour is neutral when it is on the kit's list or nearly grey
 const hsv=hex=>{const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),mx=Math.max(...c),mn=Math.min(...c),ch=mx-mn;let hue=0;if(ch>0)hue=mx===c[0]?((c[1]-c[2])/ch+6)%6:mx===c[1]?(c[2]-c[0])/ch+2:(c[0]-c[1])/ch+4;return {ch,hue:hue*60};};
 const hueGap=(a,b)=>{const g=Math.abs(a-b)%360;return Math.min(g,360-g);},NEUTRAL=new Set(F.NEUTRALS.map(c=>c.toLowerCase())),col=new T3.Color();
 const coloursOf=B=>{const set=new Set(B.shell.map(p=>p.c.toLowerCase()));for(const k of [B.mid,B.fine,B.lit,B.pane,B.paneN,...B.masses.map(m=>m.kit)]){if(!k)continue;for(let i=0;i<k.tint.length;i+=9)set.add('#'+col.setRGB(k.tint[i],k.tint[i+1],k.tint[i+2]).getHexString());}return [...set];};
 for(const tone of Object.values(F.WALL_TONES))assert.ok(hsv(tone).ch<.3,'wall tone '+tone+' is a calm, pale tone');
 // Nov 30 (owner: "too many colours"; neighbours in one related family): a street uses at most three accents, and Bakery Row's three
 // shops share one warm family (warm whites, muted earth accents: no blue wall, no bright sea accent)
 for(const street of D.FACADE_STREETS)assert.ok(new Set(street.defs.map(d=>d.accent)).size<=3,street.id+': a family of at most three accents ('+[...new Set(street.defs.map(d=>d.accent))].join(', ')+')');
 for(const d of D.BAKERY_ROW){assert.ok(['cream','sand','stone','linen'].includes(d.wall),d.label+': Bakery Row walls are warm whites');assert.ok(['brick','olive','slate'].includes(d.accent),d.label+': Bakery Row accents are muted earth');}
 // every town building record wears the kit, a wall dress, or is listed here with the reason it does not
 {const NOT_KIT={'PALM STREET FUTSAL':'open timber frame over a court (no walls)','CLUB GROUNDS':'merged into the Kit Shop flagship','COMMUNITY HALL':'merged into the Kit Shop flagship','CAFÉ BY THE SEA':'its own comic dressing (seasideCafeComic.ts: the Half-Time Hatch, the detail reference)'};
  const dressed=new Set([...D.ALL_FACADES.map(d=>d.label),...D.WALL_DRESS.map(d=>d.label)]),left=[];
  for(const b of plain.world.buildings)if(!dressed.has(b.name)&&!NOT_KIT[b.name])left.push(b.name);
  assert.deepEqual(left,[],'every town building wears the facade kit or a wall dress (or is listed in NOT_KIT with a reason)');}
 for(const street of D.FACADE_STREETS){assert.ok(new Set(street.defs.map(d=>d.wall)).size<=4,street.id+': a family of at most four wall tones');
  street.defs.forEach((d,i)=>{if(i)assert.ok(d.shape.kind!==street.defs[i-1].shape.kind||d.parapet!==street.defs[i-1].parapet,street.id+': '+d.label+' and its neighbour differ in shape');});
  assert.ok(street.defs.filter(d=>d.side&&(d.side.left||d.side.right)).length<=1&&street.defs.filter(d=>d.span).length<=1,street.id+': a mural / a strung line is an occasional accent (one a street)');}
 assert.ok(new Set(D.BAKERY_ROW.map(d=>d.shape.kind)).size===D.BAKERY_ROW.length,'Bakery Row: a different shape on each building');
 const names=new Set();let farSum=0,nearSum=0,beforeSum=0;
 for(const [slot,def] of D.ALL_FACADES.entries()){const [, ,w,d,h,radius]=SHELLS[def.label],B=F.comicFacade(def,{w,d,h,radius,seed:7,slot}),roofY=h+.215;def.rows=B.rows;farSum+=B.tris.far;nearSum+=B.tris.near;beforeSum+=before[def.label];
  {const wh=hsv(B.paint.wall),ah=hsv(B.paint.accent),extra=[];
   for(const c of coloursOf(B)){if(NEUTRAL.has(c))continue;const q=hsv(c);if(q.ch<.1)continue;if(wh.ch>=.04&&hueGap(q.hue,wh.hue)<=10)continue;if(hueGap(q.hue,ah.hue)<=10)continue;extra.push(c);}
   assert.deepEqual(extra,[],`${def.label}: colours outside its wall tone, its accent and the neutrals (the colour rule: at most two non-neutral hues)`);}
  for(const [n,k] of [['mid',B.mid],['fine',B.fine],['lit',B.lit]]){assert.ok(k,def.label+': has a '+n+' layer');okKit(def.label+' '+n,k);}
  const again=F.comicFacade(def,{w,d,h,radius,seed:7});assert.deepEqual(Array.from(B.mid.geometry.getAttribute('position').array.slice(0,90)),Array.from(again.mid.geometry.getAttribute('position').array.slice(0,90)),def.label+': deterministic');
  assert.ok(B.tris.far<=BUDGET.far&&B.tris.near<=BUDGET.near,`${def.label}: ${B.tris.far} far / ${B.tris.near} near triangles over the budget`);
  assert.ok(def.rows.reduce((s,r)=>s+r.h,0)<=h-.33,def.label+': the storeys fit the shell');
  assert.ok(!names.has(def.name)&&def.name===def.name.toUpperCase(),def.label+': its own name');names.add(def.name);
  assert.ok(!def.lane||B.masses.length,def.label+': a shape on the roof');
  // masses: inside the footprint, clear of the lane, level top at the bounds' top
  for(const m of B.masses){assert.ok(m.x0>=-w/2&&m.x1<=w/2&&m.z0>=-d/2&&m.z1<=d/2,`${def.label} ${m.kind}: inside the footprint`);
   if(def.lane)assert.ok(m.z1<=def.lane[0]-.5||m.z0>=def.lane[1],`${def.label} ${m.kind}: clear of the roof ramp lane`);
   okKit(def.label+' '+m.kind,m.kit);m.kit.geometry.computeBoundingBox();const bb=m.kit.geometry.boundingBox;assert.ok(Math.abs(bb.max.y-(m.top-m.y0))<1e-3&&bb.min.y>=-1e-6,`${def.label} ${m.kind}: stands on the roof, top = bounds top`);
   if(m.x1-m.x0>=.9){const N=m.kit.geometry.getAttribute('normal'),P=m.kit.geometry.getAttribute('position');let level=false;for(let i=0;i<P.count;i+=3)if(N.getY(i)>.99&&bb.max.y-P.getY(i)<.45)level=true;assert.ok(level,`${def.label} ${m.kind}: a level top to land on`);}}
  // decoration: no level face more than 0.4 m above the surface below it, inside the footprint (it would let a landing through)
  const under=(x,z)=>{let y=roofY;for(const m of B.masses)if(x>m.x0-.1&&x<m.x1+.1&&z>m.z0-.1&&z<m.z1+.1&&m.x1-m.x0>=.9)y=Math.max(y,m.top);return y;};
  for(const [n,k] of [['mid',B.mid],['fine',B.fine],['lit',B.lit]]){const P=k.geometry.getAttribute('position'),N=k.geometry.getAttribute('normal');
   for(let i=0;i<P.count;i+=3){if(N.getY(i)<.95)continue;const x=(P.getX(i)+P.getX(i+1)+P.getX(i+2))/3,y=P.getY(i),z=(P.getZ(i)+P.getZ(i+1)+P.getZ(i+2))/3;if(Math.abs(x)>w/2-.3||Math.abs(z)>d/2-.3)continue;
    const ax=Math.max(P.getX(i),P.getX(i+1),P.getX(i+2))-Math.min(P.getX(i),P.getX(i+1),P.getX(i+2)),az=Math.max(P.getZ(i),P.getZ(i+1),P.getZ(i+2))-Math.min(P.getZ(i),P.getZ(i+1),P.getZ(i+2));
    assert.ok(y<=under(x,z)+.4||Math.min(ax,az)<.4,`${def.label} ${n}: a level face ${(y-under(x,z)).toFixed(2)} m above the roof at ${x.toFixed(1)}, ${z.toFixed(1)}`);}
   // nothing but the front parapet in the lane above the roof
   if(def.lane&&n!=='fine')for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);if(y>roofY+.45&&Math.abs(x)<w/2-.1&&z>def.lane[0]&&z<def.lane[1]&&z<d/2-.3)assert.fail(`${def.label} ${n}: a piece in the roof ramp lane at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);}}
  for(const q of B.signs){const r=D.facadeRegion(q.r);assert.ok(r[0]>=0&&r[1]>=0&&r[0]+r[2]<=D.FACADE_ATLAS.w&&r[1]+r[3]<=D.FACADE_ATLAS.h,def.label+': sign region '+q.r+' inside the atlas');}
  assert.ok(B.lit.triangles>=10&&(B.pane||B.paneN),def.label+': lit at Sunset (lit layer: lamp lenses; window panes)');
  table.push(`${def.label}: soft house ${before[def.label]} -> comic far ${B.tris.far} (shell ${B.tris.shell}, mid ${B.tris.mid}, lit ${B.tris.lit}, storeys ${B.tris.mass}), near ${B.tris.near} (+${B.tris.fine} fine); ${B.signs.length} signs, ${B.spots.length} glow spots`);}
 // FLICKER (owner Nov 28: "a lot of them are flickering"): no two faces of a building in one plane overlap with a different colour or
 // layer (15 mm stand-off for the far layers, 3 mm for the near-only fine layer), and none lies on the shell (the ground storey's skin).
 {const {coplanar}=require('./lib/facade-coplanar.cjs');let moved=0;const bad=[];
  for(const [slot,def] of D.ALL_FACADES.entries()){const [, ,w,d,h,radius]=SHELLS[def.label],B=F.comicFacade(def,{w,d,h,radius,seed:7,slot});moved+=B.standoff;const hits=coplanar(B);if(hits.length)bad.push(`${def.label}: ${hits.length} (${hits[0].why} at ${hits[0].at})`);}
  assert.deepEqual(bad,[],'coplanar overlapping faces (z-fighting)');console.log(`flicker: no coplanar overlaps on ${D.ALL_FACADES.length} buildings (${moved} panels stood off)`);}
 // WINDOWS (owner Nov 28: "the windows are also just white"; "i like the colors of the windows of the old one"): a window is a frame
 // (accent or a soft neutral, never white), glass (blue-grey, sky above) and, when lit, it glows in the old buildings' window paint.
 {const P=F.facadePaint('cream','teal','tile'),lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],cols=k=>{const o=new Set();for(let i=0;i<k.tint.length;i+=3)o.add('#'+col.setRGB(k.tint[i],k.tint[i+1],k.tint[i+2]).getHexString());return [...o];};
  for(const kind of ['sash','shut','arch','french']){let seed=1;while(F.paneLayer(kind,seed)!=='pane')seed++;const f=new F.Fac();f.at(0,0,0,1,0);F.windowPiece(f,kind,0,1,1,1.5,P,seed);
   const mid=f.mid.done(),pane=f.pane.done(),fine=f.fine.done();assert.ok(mid&&pane&&fine,kind+': frame (mid), pane and near detail');
   const frame=cols(mid);assert.ok(frame.every(c=>c!=='#ffffff'),kind+': no bright white frame ('+frame+')');
   for(let i=0;i<pane.tint.length;i+=3)assert.ok(lum([pane.tint[i],pane.tint[i+1],pane.tint[i+2]])<.25,kind+': the lit pane is painted glass by Day, not white');
   let seed2=1;while(F.paneLayer(kind,seed2)!=='mid')seed2++;const g=new F.Fac();g.at(0,0,0,1,0);F.windowPiece(g,kind,0,1,1,1.5,P,seed2);assert.ok(!g.pane.done()&&!g.paneN.done(),kind+': an unlit window has no glowing pane');
   assert.ok(cols(g.mid.done()).includes(F.FACADE.glass)&&cols(g.mid.done()).includes(F.FACADE.glassSky),kind+': unlit glass, sky above');}
  const src=require('node:fs').readFileSync(path.join(base,'lib/town/world.ts'),'utf8');assert.ok(new RegExp(`windowSources=\\[[^\\]]*'${F.PANE_SOURCE}'`).test(src),'lit panes use one of the shipped window materials (the old warm glow)');
  assert.ok(/windowPaint\.emissive\.set\(windowColor\)/.test(src)&&/'#ffd294'/.test(src),'the shipped window glow is the warm peach, not white');
  let share=0,n=0;for(let s2=0;s2<400;s2++){const l=F.paneLayer('sash',s2);n++;if(l!=='mid')share++;}assert.ok(share/n>.45&&share/n<.75,'about 40 % lit at Sunset, about 60 % at Night');}
 // GROUND SPOTS (owner Nov 28: "remove these light spots in front of buildings"): the facade dresser registers no ground glow spots.
 {const src=require('node:fs').readFileSync(path.join(base,'lib/town/comicFacadesDress.ts'),'utf8');assert.ok(!/glowSpot\(/.test(src),'the facade dresser places no ground glow spots');}
 // ROOFS (owner Nov 28: "the roof has a gap"): every pitched extra storey is closed: rays aimed through a gable end below the roof line hit
 // the wall, and rays up through the eave / verge overhang hit the roof's underside (no background through any junction).
 {const ray=new T3.Raycaster(),mat=new T3.MeshBasicMaterial({side:T3.DoubleSide});let roofs=0;const open=[];
  for(const [slot,def] of D.ALL_FACADES.entries()){const [, ,w,d,h,radius]=SHELLS[def.label],B=F.comicFacade(def,{w,d,h,radius,seed:7,slot});
   for(const m of B.masses){if(!m.roof||m.roof.kind==='flat')continue;roofs++;const mesh=new T3.Mesh(m.kit.geometry,mat);mesh.updateMatrixWorld();m.kit.geometry.computeBoundingBox();const bb=m.kit.geometry.boundingBox;
    const a=(m.x1-m.x0)/2,b=(m.z1-m.z0)/2,eave=m.roof.eave-m.y0,top=m.top-m.y0;
    // up through the overhang band all round (0.05 to 0.14 m outside the walls)
    for(const [x,z] of [[a+.1,0],[-a-.1,0],[0,b+.1],[0,-b-.1],[a*.5,b+.1],[-a*.5,-b-.1],[a+.1,b*.5],[-a-.1,-b*.5]]){ray.set(new T3.Vector3(x,eave-1,z),new T3.Vector3(0,1,0));ray.far=top+2;
     if(!ray.intersectObject(mesh).length)open.push(`${def.label} ${m.roof.kind}: sky up through the eave at ${x.toFixed(2)}, ${z.toFixed(2)}`);}
    // level rays across the building between the eave and the top: anything under the roof surface is solid
    for(let k=1;k<6;k++){const y=eave+(top-eave)*k/6;for(const [o,dir] of [[new T3.Vector3(-a-2,y,0),new T3.Vector3(1,0,0)],[new T3.Vector3(0,y,-b-2),new T3.Vector3(0,0,1)]]){
     ray.set(o,dir);ray.far=2*Math.max(a,b)+4;const hits=ray.intersectObject(mesh);if(!hits.length)continue;// above the roof line here
     const first=hits[0].distance,last=hits[hits.length-1].distance,span=last-first;if(hits.length<2||span<.05)open.push(`${def.label} ${m.roof.kind}: a single sheet at ${y.toFixed(2)} (no closed form)`);}}}}
  assert.deepEqual(open.slice(0,8),[],'pitched roofs are closed forms');console.log(`roofs: ${roofs} pitched extra storeys closed (eaves, verges, gable ends)`);}
 // NO BLANK FACE (Nov 28, four-face audit; owner: "see here how they are just flat?"): every wall of every kit building and every
 // wall a landmark's wall dress / designed front lists carries glass (at least two windows' worth of glazed triangles facing out),
 // (one window on a wall under 6.5 m) unless it is flagged blank on purpose (FACE_BLANK: a wall against a neighbour, a builder's own front, a stair wall's upper flight).
 {const FACE_BLANK={...Object.fromEntries(D.ALL_FACADES.filter(d=>d.blind).flatMap(d=>Object.keys(d.blind).map(k=>[d.label+':'+k,'stands against a lower neighbour (blind)']))),
   'KEEPER\'S HUT:back':'a 3.2 m wall: its back door (with a glazed panel) fills it','BEACH KITCHEN:front':'its cafe front is a full shop window in the shop-window paint (looked at: faces-beach-front.jpg), not the window glass counted here'};
  const glass=new Set([F.FACADE.glass,F.FACADE.glassSky,F.FACADE.glassD].map(h=>{const c=new T3.Color(h);return [c.r,c.g,c.b].map(v=>v.toFixed(3)).join(',');}));
  const faces=(layers,w,d)=>{const n={front:0,back:0,left:0,right:0};for(const [k,glassOnly] of layers){if(!k)continue;const g=k.geometry,P=g.getAttribute('position'),I=g.index,cnt=I?I.count:P.count,t=k.tint;
   for(let i=0;i<cnt;i+=3){const ids=[0,1,2].map(j=>I?I.getX(i+j):i+j);if(glassOnly&&!glass.has([t[ids[0]*3],t[ids[0]*3+1],t[ids[0]*3+2]].map(v=>v.toFixed(3)).join(',')))continue;
    const v=ids.map(q=>new T3.Vector3().fromBufferAttribute(P,q)),nm=new T3.Vector3().subVectors(v[1],v[0]).cross(new T3.Vector3().subVectors(v[2],v[0])).normalize(),c=v[0].clone().add(v[1]).add(v[2]).divideScalar(3);
    if(nm.z>.9&&c.z>d*.3)n.front++;else if(nm.z<-.9&&c.z<-d*.3)n.back++;else if(nm.x>.9&&c.x>w*.3)n.right++;else if(nm.x<-.9&&c.x<-w*.3)n.left++;}}return n;};
  const bad=[];let checked=0;
  for(const [slot,def] of D.ALL_FACADES.entries()){const [, ,w,d,h,radius]=SHELLS[def.label],B=F.comicFacade(def,{w,d,h,radius,seed:7,slot}),n=faces([[B.mid,true],[B.pane,false],[B.paneN,false]],w,d);
   for(const [k,v] of Object.entries(n)){checked++;const run=k==='front'||k==='back'?w:d;if(v<(run<6.5?4:8)&&!FACE_BLANK[def.label+':'+k])bad.push(`${def.label} ${k}: ${v} glazed triangles`);}}
  for(const dress of D.WALL_DRESS){const S=SHELLS[dress.label],[, ,w,d]=S,h=dress.label==='HALF-TIME CAFÉ'?18:S[4],B=D.comicWalls(dress,{w,d,h,seed:7}),n=faces([[B.mid,true],[B.pane,false],[B.paneN,false]],w,d);
   for(const q of dress.faces){if(!q.rows.length)continue;checked++;if(n[q.side]<8)bad.push(`${dress.label} ${q.side} (wall dress): ${n[q.side]} glazed triangles`);}
   if(dress.front){checked++;const own=dress.faces.some(q=>q.side==='front'&&q.rows.length);if(!own&&n.front<8&&!['konbini','cayKonbini'].includes(dress.front))bad.push(`${dress.label} front (designed): ${n.front}`);}}
  assert.deepEqual(bad,[],'no blank faces');console.log(`no blank face: ${checked} faces carry windows (${Object.keys(FACE_BLANK).length} flagged blank on purpose)`);}
 // WALL DRESS (Nov 28: landmarks with their own fronts: the Konbini, the Kit Shop, the History Museum, the Half-Time Café, Rooftop
 // Knockout): every listed blank wall gets windows; the colour rule; no coplanar faces; nothing solid; inside a budget.
 {const {coplanar}=require('./lib/facade-coplanar.cjs');let far=0,near=0;const rows=[];
  for(const dress of D.WALL_DRESS){const S=SHELLS[dress.label];assert.ok(S,dress.label+': a building of the town');const [, ,w,d]=S,h=dress.label==='HALF-TIME CAFÉ'?18:S[4];
   const B=D.comicWalls(dress,{w,d,h,seed:7});assert.ok(B.mid&&B.fine&&(B.pane||B.paneN),dress.label+': frames, near detail and lit panes');for(const k of [B.mid,B.fine,B.pane,B.paneN])if(k)okKit(dress.label+' walls',k);
   assert.ok(B.windows>=dress.faces.filter(q=>q.rows.length).length*2,dress.label+': windows on every dressed wall ('+B.windows+')');assert.ok(B.far<=(dress.front?7000:2600)&&B.near<=(dress.front?11000:5200),`${dress.label}: wall dress ${B.far} far / ${B.near} near triangles over the budget`);
   const P=F.facadePaint(dress.wall,dress.accent,'slate'),wh=hsv(P.wall),ah=hsv(P.accent),extra=[];
   for(const c of coloursOf({shell:[],mid:B.mid,fine:B.fine,lit:null,pane:B.pane,paneN:B.paneN,masses:[]})){if(NEUTRAL.has(c))continue;const q=hsv(c);if(q.ch<.1)continue;if(wh.ch>=.04&&hueGap(q.hue,wh.hue)<=10)continue;if(hueGap(q.hue,ah.hue)<=10)continue;extra.push(c);}
   assert.deepEqual(extra,[],dress.label+': wall dress colours outside its tone, its accent and the neutrals');
   const hits=coplanar({shell:[],mid:B.mid,fine:B.fine,lit:null,pane:B.pane,paneN:B.paneN,masses:[]});assert.equal(hits.length,0,dress.label+': coplanar faces in the wall dress '+(hits[0]?hits[0].why+' at '+hits[0].at:''));
   // every piece hugs a wall (nothing over the roof, nothing more than 1.4 m off the footprint)
   for(const k of [B.mid,B.fine]){k.geometry.computeBoundingBox();const bb=k.geometry.boundingBox;assert.ok(bb.max.y<=h+(dress.front?1.9:.2)&&bb.min.y>=-.01&&bb.max.x<=w/2+1.4&&bb.min.x>=-w/2-1.4&&bb.max.z<=d/2+1.4&&bb.min.z>=-d/2-1.4,dress.label+': the dress stays on its walls (an awning reaches 1.3 m; a designed front\'s false front rises 1.9 m over the wall)');}
   if(dress.front)for(const c of B.cloth){assert.ok(c.kit&&c.kit.triangles<200,dress.label+': a banner is one small cloth piece');}
   const b=world.buildings.find(q=>q.name===dress.label),p0=plain.world.buildings.find(q=>q.name===dress.label);assert.equal(JSON.stringify(b),JSON.stringify(p0),dress.label+': the building record is the shipped one');
   far+=B.far;near+=B.near;rows.push(`${dress.label}: wall dress ${B.windows} windows, far ${B.far}, near ${B.near}`);}
  console.log(rows.join('\n'));console.log(`WALL DRESS ${D.WALL_DRESS.length} landmarks: far ${far}, near ${near}`);}
 // awnings: steep enough never to read as a level canopy
 {const f=new F.Fac();f.at(0,0,0,1,0);F.awning(f,-2,2,3,1.28,.52,8,'#ffffff','#000000','scallop');const N=f.mid.done().geometry.getAttribute('normal');let top=0;for(let i=0;i<N.count;i++)top=Math.max(top,N.getY(i));assert.ok(top<.95&&top>.8,'the awning cloth slopes 20 degrees or more (normal y '+top.toFixed(3)+')');}
 // 2. the island with the facades
 assert.ok(placed&&placed.length===D.ALL_FACADES.length,'the dressed buildings are placed ('+(placed&&placed.length)+')');
 const R=L('lib/town/rooftopTravel.ts'),TL=L('lib/town/trainLayout.ts'),RR=L('lib/town/rideRamps.ts');
 const rt=R.createRooftopTravel([...world.buildings,...world.walkSurfaces],world.obstacles,{x:0,z:0},world.roofObstacles,(x,z)=>TL.trainWalkHeight(x,z),world.landingExclusions,world.canopies);
  // GROUND-FIX Dec 22 2026: a tree's box is its trunk now (same spot, or where a leaning trunk stands, smaller), and an oversized box gives way to the boxes of what is drawn in it (colliderFixes `swaps`)
  const trunkOf=(k,now)=>{const [x,z,w,,r]=k.split(':').map(Number);return r>0&&w>=.8&&w<=1.5&&now.some(n=>{const [X,Z,W,,R]=n.split(':').map(Number);return R>0&&Math.abs(W-(w-.4))<.01&&Math.hypot(X-x,Z-z)<.4;});};
  const swapped=k=>{const [x,z,w,d]=k.split(':').map(v=>Math.round(v*100));return SWAPS.some(([b])=>Math.abs(b[0]-x)<1&&Math.abs(b[1]-z)<1&&Math.abs(b[2]-w)<1&&Math.abs(b[3]-d)<1);};
  const CF=(()=>{const m={exports:{}},ts=require('typescript');new Function('exports','module',ts.transpileModule(require('node:fs').readFileSync(require('node:path').join(__dirname,'../lib/town/colliderFixes.data.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m);return m.exports.COLLIDER_FIXES;})(),SWAPS=CF.swaps,HOUSE_FRONTS=new Set([...CF.adds.filter(g=>g.name==='house fronts').flatMap(g=>g.rows),...SWAPS.flatMap(s=>s[1])].map(r=>(r[0]/100).toFixed(2)+':'+(r[1]/100).toFixed(2)));
 for(const def of D.ALL_FACADES){const [x,z,w,d,h,radius]=SHELLS[def.label],b=world.buildings.find(q=>q.name===def.label),p0=plain.world.buildings.find(q=>q.name===def.label);
  if(D.COMIC_SMALL.has(def.label)){// a small separate-code house: still no town record, its own colliders kept, its roof under a no-landing strip
   assert.ok(!b&&!p0,def.label+': no town building record in either look');const ob=q=>q.obstacles.filter(o=>!o.pocket&&Math.abs(o.x-x)<Math.max(w,d)/2+1.5&&Math.abs(o.z-z)<Math.max(w,d)/2+1.5).map(o=>[o.x,o.z,o.w,o.d,o.cornerRadius||0].join(':')).sort();
   {const was=new Set(ob(plain.world)),now=ob(world);const gone=[...was].filter(k=>!now.includes(k)&&!trunkOf(k,now)&&!swapped(k));assert.deepEqual(gone,[],def.label+': ground colliders kept');}const me=placed.find(q=>q.label===def.label);assert.ok(me&&me.masses.length,def.label+': placed with its roof');
   for(const m of me.masses)assert.ok(world.roofObstacles.some(o=>o.noLanding&&Math.abs(o.x-m.x)<o.w/2&&Math.abs(o.z-m.z)<o.d/2&&o.top>=m.top-.02),`${def.label} ${m.kind}: under a no-landing strip (top ${m.top.toFixed(2)})`);continue;}
  assert.equal(JSON.stringify([b.x,b.z,b.w,b.d,b.height,b.cornerRadius]),JSON.stringify([p0.x,p0.z,p0.w,p0.d,p0.height,p0.cornerRadius]),def.label+': the building record is the shipped one');
  assert.ok(Math.abs(b.height-(h+.23))<1e-3&&b.x===x&&b.z===z&&(b.cornerRadius||0)===radius,def.label+': shell as the test expects');
  // TESTS-TRIAGE Dec 9 2026: pocket bridges (invisible boxes over sub-0.64 m gaps a walker could wedge in) are not facade colliders, a07ca051c
  const ob=q=>q.obstacles.filter(o=>!o.pocket&&Math.abs(o.x-x)<w/2+1.5&&Math.abs(o.z-z)<d/2+1.5).map(o=>[o.x,o.z,o.w,o.d,o.cornerRadius||0].join(':')).sort();
  // (a comic place kit may stand a planter in front of a landmark's door: extra colliders are allowed only outside the footprint)
  {const was=new Set(ob(plain.world)),now=ob(world),extra=now.filter(k=>!was.has(k));{const gone=[...was].filter(k=>!now.includes(k)&&!trunkOf(k,now)&&!swapped(k));assert.deepEqual(gone,[],def.label+': ground colliders kept');};
   for(const k of extra){const [ox,oz]=k.split(':').map(Number);if(HOUSE_FRONTS.has(ox.toFixed(2)+':'+oz.toFixed(2)))continue;/* GROUND-FIX Dec 22 2026: the benches and counters drawn on the house fronts are solid now (colliderFixes 'house fronts', measured from the drawing) */assert.ok(Math.abs(ox-x)>w/2+.3||Math.abs(oz-z)>d/2+.3,def.label+': ground colliders unchanged (new one at '+k+')');}}
  const me=placed.find(q=>q.label===def.label);
  for(const m of me.masses){const ro=world.roofObstacles.find(o=>Math.abs(o.x-m.x)<.05&&Math.abs(o.z-m.z)<.05&&Math.abs(o.top-m.top)<.02);assert.ok(ro,`${def.label} ${m.kind}: registered as a roof obstacle (top ${m.top.toFixed(2)})`);
   if(m.w>=1.6&&m.d>=1.6&&m.kind==='storey'){assert.ok(Math.abs(rt.surface(m.x,m.z,Infinity)-m.top)<.4||world.roofObstacles.some(o=>o!==ro&&Math.abs(o.x-m.x)<o.w/2&&Math.abs(o.z-m.z)<o.d/2&&o.top>m.top),`${def.label}: a landing on the extra storey stands on its top`);}}
  if(def.lane)for(const fx of [-.3,0,.3]){const px=x+fx*w,pz=z+2.7;assert.ok(Math.abs(rt.surface(px,pz,Infinity)-b.height)<1e-6&&rt.canLand(px,pz,Infinity),`${def.label}: the roof ramp lane is open roof at ${px}, ${pz}`);}
  if(me.masses.some(m=>m.kind==='storey'&&m.top>b.height+2.2))assert.ok(world.walls.some(q=>q.top>b.height+2&&Math.abs(q.x-x)<w/2&&Math.abs(q.z-z)<d/2),def.label+': the extra storey is in the occlusion / ball wall list');}
 assert.deepEqual(JSON.stringify(RR.planRoofRamps(world.buildings)),JSON.stringify(RR.planRoofRamps(plain.world.buildings)),'the roof ramps are planned as before');
 let signs=0;comic.scene.traverse(o=>{if(String(o.name).startsWith('comic-facade-signs-'))signs++;});
 console.log(table.join('\n'));console.log(`TOTAL ${D.ALL_FACADES.length} buildings: soft houses ${beforeSum} -> comic far ${farSum}, near ${nearSum}`);console.log(`placed ${placed.length} buildings, ${placed.reduce((s,p)=>s+p.masses.length,0)} roof pieces; signs meshes ${signs} (0 in Node: no canvas)`);
 console.log('comic-facades: ok');
})().catch(e=>{console.error(e);process.exit(1);});
