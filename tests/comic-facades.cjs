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
 for(const def of D.ALL_FACADES){assert.ok(SHELLS[def.label],def.label+': a building of the town');before[def.label]=count(SHELLS[def.label]);}
 // the colour rule: chroma = (max - min) of sRGB; a colour is neutral when it is on the kit's list or nearly grey
 const hsv=hex=>{const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),mx=Math.max(...c),mn=Math.min(...c),ch=mx-mn;let hue=0;if(ch>0)hue=mx===c[0]?((c[1]-c[2])/ch+6)%6:mx===c[1]?(c[2]-c[0])/ch+2:(c[0]-c[1])/ch+4;return {ch,hue:hue*60};};
 const hueGap=(a,b)=>{const g=Math.abs(a-b)%360;return Math.min(g,360-g);},NEUTRAL=new Set(F.NEUTRALS.map(c=>c.toLowerCase())),col=new T3.Color();
 const coloursOf=B=>{const set=new Set(B.shell.map(p=>p.c.toLowerCase()));for(const k of [B.mid,B.fine,B.lit,...B.masses.map(m=>m.kit)]){if(!k)continue;for(let i=0;i<k.tint.length;i+=9)set.add('#'+col.setRGB(k.tint[i],k.tint[i+1],k.tint[i+2]).getHexString());}return [...set];};
 for(const tone of Object.values(F.WALL_TONES))assert.ok(hsv(tone).ch<.3,'wall tone '+tone+' is a calm, pale tone');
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
  assert.ok(B.spots.length>=2&&B.lit.triangles>=10,def.label+': lit at Sunset (lit layer, glow spots)');
  table.push(`${def.label}: soft house ${before[def.label]} -> comic far ${B.tris.far} (shell ${B.tris.shell}, mid ${B.tris.mid}, lit ${B.tris.lit}, storeys ${B.tris.mass}), near ${B.tris.near} (+${B.tris.fine} fine); ${B.signs.length} signs, ${B.spots.length} glow spots`);}
 // awnings: steep enough never to read as a level canopy
 {const f=new F.Fac();f.at(0,0,0,1,0);F.awning(f,-2,2,3,1.28,.52,8,'#ffffff','#000000','scallop');const N=f.mid.done().geometry.getAttribute('normal');let top=0;for(let i=0;i<N.count;i++)top=Math.max(top,N.getY(i));assert.ok(top<.95&&top>.8,'the awning cloth slopes 20 degrees or more (normal y '+top.toFixed(3)+')');}
 // 2. the island with the facades
 assert.ok(placed&&placed.length===D.ALL_FACADES.length,'the dressed buildings are placed ('+(placed&&placed.length)+')');
 const R=L('lib/town/rooftopTravel.ts'),TL=L('lib/town/trainLayout.ts'),RR=L('lib/town/rideRamps.ts');
 const rt=R.createRooftopTravel([...world.buildings,...world.walkSurfaces],world.obstacles,{x:0,z:0},world.roofObstacles,(x,z)=>TL.trainWalkHeight(x,z),world.landingExclusions,world.canopies);
 for(const def of D.ALL_FACADES){const [x,z,w,d,h,radius]=SHELLS[def.label],b=world.buildings.find(q=>q.name===def.label),p0=plain.world.buildings.find(q=>q.name===def.label);
  assert.equal(JSON.stringify([b.x,b.z,b.w,b.d,b.height,b.cornerRadius]),JSON.stringify([p0.x,p0.z,p0.w,p0.d,p0.height,p0.cornerRadius]),def.label+': the building record is the shipped one');
  assert.ok(Math.abs(b.height-(h+.23))<1e-9&&b.x===x&&b.z===z&&(b.cornerRadius||0)===radius,def.label+': shell as the test expects');
  const ob=q=>q.obstacles.filter(o=>Math.abs(o.x-x)<w/2+1.5&&Math.abs(o.z-z)<d/2+1.5).map(o=>[o.x,o.z,o.w,o.d,o.cornerRadius||0].join(':')).sort();
  assert.equal(ob(world).join('|'),ob(plain.world).join('|'),def.label+': ground colliders unchanged');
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
