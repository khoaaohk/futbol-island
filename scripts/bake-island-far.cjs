#!/usr/bin/env node
// FAR-1 (Dec 17 2026): far-detail stand-ins for the island, an ADD-ON bake step. Reads a finished pre-built island bake (the default
// comic bake and, with FI_BAKE_S2=1, the lag_stadium2 bake: public/island/current*.json -> <bakeId>/packs/{manifest,chunks-meta,
// materials}.json + the content-addressed /island/p/*.bin packs) and writes, per bake, ONE extra pack of low-detail meshes: one mesh per
// 100 m area tile (the area packs' own tile: scripts/island-area-plan.cjs TILE), made of
//  - every building / big structure piece of the tile's chunks (the bake's own merged geometry, pieces from chunks-meta): a simple piece
//    (<= EXACT triangles: wall boxes, gable roofs, canopies) as its own triangles; a complex one simplified by vertex clustering on a
//    FAR_GRID m grid (cluster = the mean of its vertices: inside a convex hull, so the detailed batch covers it); flat faces, albedo per
//    face = material colour x vertex colour (area-weighted; no textures),
//  - every tree / palm / bush as one green lump (an 8-triangle octahedron over its canopy),
//  - no lamps, poles, signs, benches, fences ... (the fishing backdrop's DROPPED_KINDS), no ground overlays (flat pieces, ground / path /
//    trail / pond / sign materials).
// The output is ONE small add-on file per bake ('FIF1', encodeFar below: the camera views' chunk reads it without the pack decoder),
// written as public/island/far/<sha16>.bin with the pointer public/island/far/current2.json (current.json = file v1: island-lists.cjs). NOTHING of the bakes is
// read-modified: the default + s2 bake folders, their packs and ids are untouched (the far step runs after both, and only writes under
// public/island/far/). Runtime: lib/town/camViews/far.ts (lag_far, the camera views' own chunk).
//
// usage: node scripts/bake-island-far.cjs [--root=public/island] [--only=comic|s2] [--tiles=t2_-1,t3_-1] [--grid=3] [--report]
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..');
const P=require('./bake-island-packs.cjs');
const FAR_V=2,TILE=100,CELL=50;
/** grid (m) of the vertex clustering; raised per tile when a tile is over TILE_CAP triangles */
const FAR_GRID=3,TILE_CAP=6000,TOTAL_CAP=60000;
/** fishingBackdrop.ts DROPPED_KINDS + the goals / nets (thin) */
const DROP=new Set(['lamp','pole','signal','flag','sign','bench','table','planter','fence','net','post','bike','crate','bollard','lifebuoy','goal']);
const TREES=new Set(['tree','palm','bush']);
/** materials (materials.json recipe) never in the far layer: ground overlays, signs, glass, neon, water, the beach dressing's own fade */
const SKIP_RECIPE=/applyGroundTint|createTrailMaterial|groundingMaterial|Pond|summitHill|signPlate|arcadeNeon|gashaponGlass|farFadeMaterial|boardMaterial|pitchLogo/;
/** roles never in the far layer: the window panes (a separate dark layer over the walls: clustered, it z-fights with the wall it sits on
 *  and reads as a dark slab) */
const SKIP_ROLE=/windowPaint/;
/** a textured material's colour stands for its picture's average (no picture decode in Node): a warm light grey */
const TEX_AVG=[.72,.68,.62];
const SMALL=2,FLAT=.6,LOW=1.1,LOW_SIZE=5;
/** pieces of at most EXACT triangles (wall boxes, gable roofs, canopies) keep their own triangles; the rest are clustered */
const EXACT=24;

const loadDecoder=()=>require('./pack-decoder.cjs').loadDecoder();
/** POP-1 (Dec 18 2026, AUDIT-R2 F1 / F2): the island's own land + structure tests, read from the game's TS sources (vm, no three):
 *  - `wet(box)`: no point of a piece's footprint (5 x 5 samples) is land (landmass.ts onLand: the island, the cays, Summit Isle, the
 *    ferry boarding, the landable decks: the East Jetty spiral, the cafe deck) -> the piece floats over open sea;
 *  - `deck(box)`: on a deck but on no ground (a pier / jetty / deck surface: kept although flat, the sea does not carry it);
 *  - the train's trestle (trainLayout.ts sea rows): its baked pieces (deck, sleepers, rails, bents) are long thin lattices the clustering
 *    turned into floating dark bits (F1: "a dark slab + 5-6 small dark blocks above the water" seen from the east); they are dropped and
 *    the trestle gets a clean proxy instead (`trestleFaces`: a deck box + the pier columns), only where its pieces were baked;
 *  - LANDMARKS (F2: "the lighthouse + the East Jetty spiral mostly gone from the east"): listed by their owners' constants; every piece
 *    inside one bypasses the drop rules and keeps its silhouette (a hull per piece, `hullFaces`). tests/far-packs.cjs 5 / 6. */
const GEO={};
/** `world` 's2': the lag_stadium2 island (its west extension's coast + land): the modules see the handed-over global as on the page
 *  (scripts/island-world-load.cjs; one shared global object for every module's context). */
function loadGeo(world='comic'){if(GEO[world])return GEO[world];const rq=require('node:module').createRequire(path.join(base,'package.json')),ts=rq('typescript'),vm=require('node:vm'),mods=new Map(),G0={};
 const load=file=>{file=path.resolve(file);if(mods.has(file))return mods.get(file);const mod={exports:{}};mods.set(file,mod.exports);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  const req=q=>{if(q.startsWith('.')||q.startsWith('@/')){let f=q.startsWith('@/')?path.join(base,q.slice(2)):path.resolve(path.dirname(file),q);for(const e of ['.ts','.tsx','/index.ts'])if(fs.existsSync(f+e)){f=f+e;break;}return load(f);}return rq(q);};
  const sb={module:mod,exports:mod.exports,require:req,console,globalThis:G0,window:{location:{search:''},matchMedia:()=>({matches:false})},location:{search:''},navigator:{userAgent:'node'},URLSearchParams,performance};
  vm.runInNewContext(out,sb);mods.set(file,mod.exports);return mod.exports;};
 if(world==='s2'){G0.__fiStadium2Land=load(path.join(base,'lib/town/stadium2Land.ts'));load(path.join(base,'lib/town/stadium2Lazy.ts')).setStadium2Mod(load(path.join(base,'lib/town/stadium2/mount.ts')));}
 const L=load(path.join(base,'lib/town/landmass.ts')),Sh=load(path.join(base,'lib/town/shoreline.ts')),Cy=load(path.join(base,'lib/town/coralCay.ts')),Su=load(path.join(base,'lib/town/summitIsle.ts')),
  TL=load(path.join(base,'lib/town/trainLayout.ts')),TT=load(path.join(base,'lib/town/trainTrack.ts')),EP=load(path.join(base,'lib/town/eastPier.ts')),ZP=load(path.join(base,'lib/town/zipline.ts'));
 /* Summit Isle's land test is its WALKABLE ground (steep hill slopes are not): for the far layer its whole terrain up to the coast counts */
 const isle=(x,z)=>{const dx=x-Su.SUMMIT_CENTER.x,dz=z-Su.SUMMIT_CENTER.z;return Math.hypot(dx,dz)<=Su.coastRadius(Math.atan2(dz,dx));},onLand=(x,z)=>L.onLand(x,z)||isle(x,z);
 const ground=(x,z)=>Sh.onIsland(x,z)||Cy.onCayLand(x,z)||Su.onSummitLand(x,z)||isle(x,z);
 const lay=TL.trainLayout(),T=TT.TRACK,rows=[];for(let i=0;i<T.n;i++)if(lay.profile.kind[i]===TT.TrackKind.Sea)rows.push(i);
 const RH=new Map(),rk=(x,z)=>Math.floor(x/8)+','+Math.floor(z/8);for(const i of rows){const k=rk(T.x[i],T.z[i]);let a=RH.get(k);if(!a){a=[];RH.set(k,a);}a.push(i);}
 /** distance (m) from (x, z) to the nearest trestle row's centre point (Infinity past 16 m) */
 const trestleD=(x,z)=>{let d=Infinity;for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const q=RH.get((Math.floor(x/8)+a)+','+(Math.floor(z/8)+b));if(q)for(const i of q)d=Math.min(d,Math.hypot(T.x[i]-x,T.z[i]-z));}return d;};
 /** the nearest trestle row {d, bed} (tests: a far face over the sea must be the trestle's proxy: within its width, not over its bed) */
 const trestleRow=(x,z)=>{let d=Infinity,k=-1;for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const q=RH.get((Math.floor(x/8)+a)+','+(Math.floor(z/8)+b));if(q)for(const i of q){const e=Math.hypot(T.x[i]-x,T.z[i]-z);if(e<d){d=e;k=i;}}}return {d,bed:k<0?NaN:lay.profile.bed[k]};};
 const AH=new Map();for(let i=0;i<T.n;i++){const k=rk(T.x[i],T.z[i]);let a=AH.get(k);if(!a){a=[];AH.set(k,a);}a.push(i);}
 /** distance (m) to the nearest point of the whole line (land, sea, wall rows) (Infinity past 16 m) */
 const lineD=(x,z)=>{let d=Infinity;for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const q=AH.get((Math.floor(x/8)+a)+','+(Math.floor(z/8)+b));if(q)for(const i of q)d=Math.min(d,Math.hypot(T.x[i]-x,T.z[i]-z));}return d;};
 const B=EP.JETTY_BEACON,Z=ZP.ZIP_TOWER;
 const LANDMARKS=[{id:'lighthouse',owner:'lib/town/eastPierWorld.ts (JETTY_BEACON)',x:B.x,z:B.z,r:B.r+2.2},{id:'zipline-tower',owner:'lib/town/zipline.ts (ZIP_TOWER)',x:Z.x,z:Z.z,r:2.2}];
 /* memo on a 0.5 m lattice (onIsland is a polygon walk: 25 samples x 15,000 pieces) */
 const memo=f=>{const m=new Map();return (x,z)=>{const k=Math.round(x*2)*1e6+Math.round(z*2);let v=m.get(k);if(v===undefined){v=!!f(Math.round(x*2)/2,Math.round(z*2)/2);m.set(k,v);}return v;};},land=memo(onLand),gnd=memo(ground);
 const samples=(b,f)=>{let n=0;for(let i=0;i<=4;i++)for(let j=0;j<=4;j++)if(f(b[0]+(b[3]-b[0])*i/4,b[2]+(b[5]-b[2])*j/4))n++;return n;};
 GEO[world]={world,onLand:land,ground,trestleD,trestleRow,lineD,rows,lay,T,LANDMARKS,DECK_HALF:TL.DECK_HALF,PIER_COLUMN_OFFSET:TL.PIER_COLUMN_OFFSET,PIER_COLUMN_HALF:TL.PIER_COLUMN_HALF,MAIN_COLUMN_HALF:TL.MAIN_COLUMN_HALF,
  wet:b=>samples(b,land)===0,landN:b=>samples(b,land),deck:b=>samples(b,gnd)===0&&samples(b,land)>0,
  landmark:(x,z)=>{for(const m of LANDMARKS)if(Math.hypot(x-m.x,z-m.z)<=m.r)return m.id;return null;}};
 return GEO[world];}
const tileOf=(x,z)=>'t'+Math.floor(x/TILE)+'_'+Math.floor(z/TILE);
const cellOfKey=k=>{const [cx,cz]=k.split(':');return [Number(cx),Number(cz)];};
const tileOfKey=k=>{const [cx,cz]=cellOfKey(k);return 't'+Math.floor(cx*CELL/TILE)+'_'+Math.floor(cz*CELL/TILE);};

/** One material's albedo multiplier (linear) or null = skipped. */
function matInfo(rec){if(!rec)return null;if(SKIP_RECIPE.test(rec.recipe||'')||SKIP_ROLE.test(rec.role||''))return null;const pr=rec.params?.props||{};
 if(pr.visible===false||pr.transparent&&(pr.opacity??1)<.6||pr.opacity!==undefined&&pr.opacity<.6)return null;
 const c=pr.color?.$c?[...pr.color.$c]:[1,1,1];if(rec.tex&&rec.tex.map){c[0]*=TEX_AVG[0];c[1]*=TEX_AVG[1];c[2]*=TEX_AVG[2];}
 return {c,vc:!!pr.vertexColors};}

/** FAR-2: window panes near a vertical far face: rows (y bands) + lit fraction; the face is cut into those bands (the night look: lit
 *  window rows from the sea; by day a light blend toward the panes' colour). `wins` = this tile's panes, hashed by 4 m xz cells. */
const WIN_CELL=4,DAYWIN=.3,MAXROWS=10;
function winHash(list){const h=new Map();for(const w of list){const k=Math.floor(w.x/WIN_CELL)+','+Math.floor(w.z/WIN_CELL);let a=h.get(k);if(!a){a=[];h.set(k,a);}a.push(w);}return h;}
function faceRows(f,H,tol){const [A,B,C]=f.p,n=f.n;if(!H||Math.abs(n[1])>.3)return null;const hl=Math.hypot(n[0],n[2]);if(hl<1e-3)return null;const hx=-n[2]/hl,hz=n[0]/hl;
 let h0=Infinity,h1=-Infinity,y0=Infinity,y1=-Infinity,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const q of f.p){const h=q[0]*hx+q[2]*hz;if(h<h0)h0=h;if(h>h1)h1=h;if(q[1]<y0)y0=q[1];if(q[1]>y1)y1=q[1];if(q[0]<x0)x0=q[0];if(q[0]>x1)x1=q[0];if(q[2]<z0)z0=q[2];if(q[2]>z1)z1=q[2];}
 if(h1-h0<.8||y1-y0<1)return null;const got=[];
 for(let cx=Math.floor((x0-tol)/WIN_CELL);cx<=Math.floor((x1+tol)/WIN_CELL);cx++)for(let cz=Math.floor((z0-tol)/WIN_CELL);cz<=Math.floor((z1+tol)/WIN_CELL);cz++){const a=H.get(cx+','+cz);if(!a)continue;
  for(const w of a){if(w.nx*n[0]+w.nz*n[2]<.6*hl)continue;const d=(w.x-A[0])*n[0]+(w.y-A[1])*n[1]+(w.z-A[2])*n[2];if(Math.abs(d)>tol)continue;const hc=w.x*hx+w.z*hz;if(hc<h0-.2||hc>h1+.2||w.y<y0||w.y>y1)continue;got.push(w);}}
 if(!got.length)return null;got.sort((a,b)=>a.y0-b.y0);const rows=[];
 for(const w of got){const r=rows[rows.length-1];if(r&&w.y0<=r.b+.15){r.b=Math.max(r.b,w.y1);r.w+=w.hw;r.c[0]+=w.c[0]*w.a;r.c[1]+=w.c[1]*w.a;r.c[2]+=w.c[2]*w.a;r.a+=w.a;}else rows.push({a0:w.y0,b:w.y1,w:w.hw,c:[w.c[0]*w.a,w.c[1]*w.a,w.c[2]*w.a],a:w.a});}
 const out=[];for(const r of rows){const a=Math.max(y0,r.a0),b=Math.min(y1,r.b);if(b-a<.3)continue;/* panes of both faces of a quad counted (each triangle sees the quad's panes): the fraction is per face width */
  const fr=Math.min(1,r.w/(h1-h0));if(fr<.08)continue;out.push({a,b,fr,c:r.c.map(v=>v/r.a)});}
 return out.length?out.slice(0,MAXROWS):null;}
/** the part of a triangle between y=a and y=b (a polygon, Sutherland-Hodgman on two planes) */
function slab(p,a,b){let poly=p;const clip=(pl,keep,cut)=>{const o=[];for(let i=0;i<pl.length;i++){const P=pl[i],Q=pl[(i+1)%pl.length],kp=keep(P[1]),kq=keep(Q[1]);if(kp)o.push(P);if(kp!==kq){const t=(cut-P[1])/(Q[1]-P[1]);o.push([P[0]+(Q[0]-P[0])*t,cut,P[2]+(Q[2]-P[2])*t]);}}return o;};
 poly=clip(poly,y=>y>=a,a);if(poly.length<3)return [];poly=clip(poly,y=>y<=b,b);return poly.length<3?[]:poly;}
/** dominant world axis bucket of a normal: 0 +x 1 -x 2 +y 3 -y 4 +z 5 -z */
const bucket=(x,y,z)=>{const ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z);return ax>=ay&&ax>=az?(x>=0?0:1):ay>=az?(y>=0?2:3):(z>=0?4:5);};
/** FAR-2: the piece's main horizontal direction (rad, 0..pi/2): the length-weighted histogram of its horizontal edges (mod 90 deg) */
function pieceAngle(pos,idx,i0,i1){const H=new Float64Array(90);for(let i=i0;i<i1;i+=3)for(let e=0;e<3;e++){const a=idx[i+e],b=idx[i+(e+1)%3],dx=pos[b*3]-pos[a*3],dy=pos[b*3+1]-pos[a*3+1],dz=pos[b*3+2]-pos[a*3+2],lh=Math.hypot(dx,dz);
  if(lh<.3||Math.abs(dy)>.3*lh)continue;let d=Math.atan2(dz,dx)*180/Math.PI;d=((d%90)+90)%90;H[Math.min(89,Math.floor(d))]+=lh;}
 let pk=0;for(let i=1;i<90;i++)if(H[i]>H[pk])pk=i;let s=0,w=0;for(let k=-2;k<=2;k++){const j=(pk+k+90)%90;const off=pk+k<0?-90:pk+k>89?90:0;s+=(j+.5+off)*H[j];w+=H[j];}
 return w>0?(s/w)*Math.PI/180:0;}
const INSET=.15,BODY=2.5,BODY_PAD=1.3,BODY_UP=.9;
/** FAR-2 (owner 218: black hatched strokes along the stadium's roofline): in a complex piece, a sliver triangle (its height over its
 *  longest edge under THIN m: the faces of rails, lattices, trusses, wires) is not a skyline shape: clustered, the bars became dark
 *  strokes. Dropped before the clustering. */
const THIN=.2;
/** FAR-2 (owner 218): in the lag_stadium2 world the new bowl (stadium2-*, built at run time, always drawn) stands here: no far piece may
 *  draw over / inside it (both at once = double image). = lib/town/stadium2/layout.ts s2Params() centre + footprint (tests/far-packs.cjs 5). */
const S2_BOWL={x:-287.5,z:-53.5,hx:82.5+3,hz:102.5+3};
/** FAR-2: one complex piece -> faces, clustered per piece on a grid in its own frame; a box-like piece (a building body: walls on four
 *  sides, a filled footprint) has its clusters near the box's main wall planes / top / base snapped onto them (straight walls, the roof
 *  line kept), never outside them (balconies / trims fold onto the wall). Colours: per output face, from the source faces that face the
 *  same way (dominant axis bucket), not the mean of everything that collapsed onto it (the dark rooftop bits). */
function clusterPiece(s,grid,albedo,faces,inBody){const {pos,idx,i0,i1:t}=s;let dropped=0,thin=0;const th=pieceAngle(pos,idx,i0,t),cs=Math.cos(th),sn=Math.sin(th);
 const toL=(x,z)=>[x*cs+z*sn,-x*sn+z*cs],toW=(u,v)=>[u*cs-v*sn,u*sn+v*cs];
 let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;const [,y0,,,y1]=s.box;
 for(let v=s.v0;v<s.v1;v++){const [u,w]=toL(pos[v*3],pos[v*3+2]);if(u<u0)u0=u;if(u>u1)u1=u;if(w<v0)v0=w;if(w>v1)v1=w;}
 // walls: area-weighted median plane of the faces facing each side; footprint fill from the up-facing faces (1 m cells)
 const side=[[],[],[],[]],sideA=[0,0,0,0];const du=u1-u0,dv=v1-v0,dy=y1-y0;const cu=Math.max(1,Math.ceil(du)),cv=Math.max(1,Math.ceil(dv)),occ=cu*cv<=40000?new Uint8Array(cu*cv):null;
 for(let i=i0;i<t;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];const ax=pos[a*3],ay=pos[a*3+1],az=pos[a*3+2],bx=pos[b*3],by=pos[b*3+1],bz=pos[b*3+2],cx=pos[c*3],cy=pos[c*3+1],cz=pos[c*3+2];
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(!(l>1e-6))continue;nx/=l;ny/=l;nz/=l;const ar=l/2;
  const [nu,nv]=toL(nx,nz),[mu,mv]=toL((ax+bx+cx)/3,(az+bz+cz)/3);
  if(nu>.8){side[0].push([mu,ar]);sideA[0]+=ar;}else if(nu<-.8){side[1].push([mu,ar]);sideA[1]+=ar;}else if(nv>.8){side[2].push([mv,ar]);sideA[2]+=ar;}else if(nv<-.8){side[3].push([mv,ar]);sideA[3]+=ar;}
  if(occ&&ny>.5){const P=[toL(ax,az),toL(bx,bz),toL(cx,cz)];let pu0=Infinity,pu1=-Infinity,pv0=Infinity,pv1=-Infinity;for(const q of P){pu0=Math.min(pu0,q[0]);pu1=Math.max(pu1,q[0]);pv0=Math.min(pv0,q[1]);pv1=Math.max(pv1,q[1]);}
   const d=(P[1][1]-P[2][1])*(P[0][0]-P[2][0])+(P[2][0]-P[1][0])*(P[0][1]-P[2][1]);if(Math.abs(d)<1e-9)continue;
   for(let iu=Math.max(0,Math.floor(pu0-u0));iu<=Math.min(cu-1,Math.floor(pu1-u0));iu++)for(let iv=Math.max(0,Math.floor(pv0-v0));iv<=Math.min(cv-1,Math.floor(pv1-v0));iv++){const pu=u0+iu+.5,pv=v0+iv+.5;
    const l1=((P[1][1]-P[2][1])*(pu-P[2][0])+(P[2][0]-P[1][0])*(pv-P[2][1]))/d,l2=((P[2][1]-P[0][1])*(pu-P[2][0])+(P[0][0]-P[2][0])*(pv-P[2][1]))/d;if(l1>=-.05&&l2>=-.05&&1-l1-l2>=-.05)occ[iu*cv+iv]=1;}}}
 let fill=0;if(occ){let k=0;for(const q of occ)k+=q;fill=k/occ.length;}
 const med=(L)=>{L.sort((a,b)=>a[0]-b[0]);let tot=0;for(const q of L)tot+=q[1];let acc=0;for(const q of L){acc+=q[1];if(acc>=tot/2)return q[0];}return NaN;};
 const box=occ&&fill>=.8&&du>=2.5&&dv>=2.5&&dy>=2&&sideA[0]>=.25*dv*dy&&sideA[1]>=.25*dv*dy&&sideA[2]>=.25*du*dy&&sideA[3]>=.25*du*dy;
 let W=null;if(box){W=[med(side[1])+INSET,med(side[0])-INSET,med(side[3])+INSET,med(side[2])-INSET];if(!(W[1]-W[0]>1&&W[3]-W[2]>1))W=null;}
 const snap=(u,v,y)=>{if(!W)return [u,v,y];const g=grid;
  if(u<W[0]+g*.75)u=W[0];else if(u>W[1]-g*.75)u=W[1];if(v<W[2]+g*.75)v=W[2];else if(v>W[3]-g*.75)v=W[3];if(y>y1-g*.5)y=y1;else if(y<y0+g*.5)y=y0;return [u,v,y];};
 const cl=new Map(),tri=new Map();
 const cid=(x,y,z)=>{const [u,v]=toL(x,z);const k=Math.floor(u/grid)+','+Math.floor(y/grid)+','+Math.floor(v/grid);let c=cl.get(k);if(!c){c={id:cl.size,u:0,y:0,v:0,n:0};cl.set(k,c);}c.u+=u;c.y+=y;c.v+=v;c.n++;return c.id;};
 for(let i=i0;i<t;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];
  const ax=pos[a*3],ay=pos[a*3+1],az=pos[a*3+2],bx=pos[b*3],by=pos[b*3+1],bz=pos[b*3+2],cx=pos[c*3],cy=pos[c*3+1],cz=pos[c*3+2];
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,ar=Math.hypot(nx,ny,nz)/2;if(!(ar>1e-6))continue;
  /* the facade detail (frames, sills, balconies, trims, parapets) on a building whose body is its own simple piece: the body carries it */
  if(!W&&inBody&&inBody((ax+bx+cx)/3,(ay+by+cy)/3,(az+bz+cz)/3)){dropped++;continue;}
  {const l1=Math.hypot(ux,uy,uz),l2=Math.hypot(vx,vy,vz),l3=Math.hypot(cx-bx,cy-by,cz-bz),lm=Math.max(l1,l2,l3);if(lm>.6&&2*ar/lm<THIN){thin++;continue;}}
  const A=cid(ax,ay,az),B=cid(bx,by,bz),C=cid(cx,cy,cz);if(A===B||B===C||A===C)continue;
  let k;if(A<B&&A<C)k=A+'/'+B+'/'+C;else if(B<C)k=B+'/'+C+'/'+A;else k=C+'/'+A+'/'+B;
  const ca=albedo(a),cb=albedo(b),cc=albedo(c);let e=tri.get(k);if(!e){e={k,nx:0,ny:0,nz:0,ar:0,q:new Float64Array(24)};tri.set(k,e);}
  const bk=bucket(nx,ny,nz)*4;e.q[bk]+=(ca[0]+cb[0]+cc[0])/3*ar;e.q[bk+1]+=(ca[1]+cb[1]+cc[1])/3*ar;e.q[bk+2]+=(ca[2]+cb[2]+cc[2])/3*ar;e.q[bk+3]+=ar;e.nx+=nx/2;e.ny+=ny/2;e.nz+=nz/2;e.ar+=ar;}
 const cp=new Map();for(const c of cl.values()){const [u,v,y]=snap(c.u/c.n,c.v/c.n,c.y/c.n);const [x,z]=toW(u,v);cp.set(c.id,[x,y,z]);}
 const done=new Set();
 for(const e of tri.values()){const [A,B,C]=e.k.split('/').map(Number);const a=cp.get(A);let b=cp.get(B),c=cp.get(C);
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],gx=uy*vz-uz*vy,gy=uz*vx-ux*vz,gz=ux*vy-uy*vx,gl=Math.hypot(gx,gy,gz);
  if(!(gl>1e-4))continue;
  const nl=Math.hypot(e.nx,e.ny,e.nz)||1;let n=[e.nx/nl,e.ny/nl,e.nz/nl];
  if(gx*n[0]+gy*n[1]+gz*n[2]<0){const q=b;b=c;c=q;}
  n=[gx/gl,gy/gl,gz/gl];if(n[0]*e.nx+n[1]*e.ny+n[2]*e.nz<0)n=n.map(v=>-v);
  /* snapped clusters can make the same face twice (both windings): once */const dk=[a,b,c].map(p=>p.map(v=>v.toFixed(2)).join(',')).sort().join('|');if(done.has(dk))continue;done.add(dk);
  const bk=bucket(n[0],n[1],n[2])*4;const tot=[0,0,0,0];for(let j=0;j<24;j+=4){tot[0]+=e.q[j];tot[1]+=e.q[j+1];tot[2]+=e.q[j+2];tot[3]+=e.q[j+3];}
  const use=e.q[bk+3]>=.15*tot[3]?[e.q[bk],e.q[bk+1],e.q[bk+2],e.q[bk+3]]:tot;faces.push({p:[a,b,c],n,col:[use[0]/use[3],use[1]/use[3],use[2]/use[3]],tol:grid*.6+.6});}
 return {box:!!W,fill,dropped,thin};}

/** POP-1: one flat face {p,n,col,tol} (n from the winding, flipped toward `out` when given) */
function face(A,B,C,col,out){const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];const l=Math.hypot(n[0],n[1],n[2]);if(!(l>1e-9))return null;n=n.map(q=>q/l);
 if(out&&n[0]*out[0]+n[1]*out[1]+n[2]*out[2]<0){n=n.map(q=>-q);return {p:[A,C,B],n,col,tol:.8};}return {p:[A,B,C],n,col,tol:.8};}
/** POP-1: a quad as two faces, facing `out` */
function quad(F,A,B,C,D,col,out){const f1=face(A,B,C,col,out),f2=face(A,C,D,col,out);if(f1)F.push(f1);if(f2)F.push(f2);}
/** POP-1 (F2: "the lighthouse ... mostly gone"; FAR-2's clustering on a 3 m grid flattened a 4.6 m round tower into a few slivers and the
 *  thin-triangle rule took masts / lattices): a small complex piece (footprint <= HULL_MAX m) or a landmark's piece keeps its SILHOUETTE as
 *  a hull: round (its vertices spread round >= 8 of 16 directions): an 8-sided stack over three rings (bottom / middle / top radius, 0.97 x:
 *  inside the real surface, so the detail covers it), else its box in its own frame (inset 5 cm). Colour: its side faces' albedo. */
const HULL_MAX=6,HULL_MIN_H=3;
function hullFaces(s,albedo,faces){const {pos,idx,i0,i1:t,v0,v1}=s;const [x0,y0,z0,x1,y1,z1]=s.box,dy=y1-y0;if(dy<.3)return 0;
 const c=[0,0,0],ca=[0,0,0];let w=0,wa=0;
 for(let i=i0;i<t;i+=3){const a=idx[i],b=idx[i+1],d=idx[i+2];const ux=pos[b*3]-pos[a*3],uy=pos[b*3+1]-pos[a*3+1],uz=pos[b*3+2]-pos[a*3+2],vx=pos[d*3]-pos[a*3],vy=pos[d*3+1]-pos[a*3+1],vz=pos[d*3+2]-pos[a*3+2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);if(!(l>1e-9))continue;const ar=l/2,A=albedo(a),B=albedo(b),C=albedo(d);
  for(let k=0;k<3;k++){const m=(A[k]+B[k]+C[k])/3*ar;ca[k]+=m;if(Math.abs(ny/l)<.6)c[k]+=m;}wa+=ar;if(Math.abs(ny/l)<.6)w+=ar;}
 const col=w>0?c.map(q=>q/w):wa>0?ca.map(q=>q/wa):[.5,.5,.5],n0=faces.length;
 const mx=(x0+x1)/2,mz=(z0+z1)/2;let rmax=0;for(let v=v0;v<v1;v++)rmax=Math.max(rmax,Math.hypot(pos[v*3]-mx,pos[v*3+2]-mz));
 const dirs=new Set();for(let v=v0;v<v1;v++){const dx=pos[v*3]-mx,dz=pos[v*3+2]-mz;if(Math.hypot(dx,dz)>.5*rmax)dirs.add(Math.floor((Math.atan2(dz,dx)+Math.PI)/(2*Math.PI)*16)%16);}
 const top=[0,1,0];
 if(dirs.size>=8&&rmax>.05){const lv=[y0,(y0+y1)/2,y1],R=lv.map(L=>{let r=0;for(let v=v0;v<v1;v++)if(Math.abs(pos[v*3+1]-L)<=dy*.3)r=Math.max(r,Math.hypot(pos[v*3]-mx,pos[v*3+2]-mz));return Math.max(r,rmax*.3)*.97;});
  /* one band (a straight / tapered tower: 22 triangles) unless the middle bulges past both ends by 15 % (a ball, a lantern: 38) */
  const one=R[1]<=Math.max(R[0],R[2])*1.15;if(one){lv.splice(1,1);R.splice(1,1);}
  const ring=(k)=>Array.from({length:8},(_,j)=>{const a=j/8*Math.PI*2;return [mx+Math.cos(a)*R[k],lv[k],mz+Math.sin(a)*R[k]];});const Rg=lv.map((_,k)=>ring(k));
  for(let k=0;k<Rg.length-1;k++)for(let j=0;j<8;j++){const j2=(j+1)%8,a=(j+.5)/8*Math.PI*2;quad(faces,Rg[k][j],Rg[k][j2],Rg[k+1][j2],Rg[k+1][j],col,[Math.cos(a),0,Math.sin(a)]);}
  for(let j=1;j<7;j++){const g=Rg[Rg.length-1],f=face(g[0],g[j],g[j+1],col,top);if(f)faces.push(f);}}
 else{const th=pieceAngle(pos,idx,i0,t),cs=Math.cos(th),sn=Math.sin(th);let u0=Infinity,u1=-Infinity,w0=Infinity,w1=-Infinity;
  for(let v=v0;v<v1;v++){const x=pos[v*3],z=pos[v*3+2],u=x*cs+z*sn,q=-x*sn+z*cs;if(u<u0)u0=u;if(u>u1)u1=u;if(q<w0)w0=q;if(q>w1)w1=q;}
  const ins=Math.min(.05,(u1-u0)/4,(w1-w0)/4);u0+=ins;u1-=ins;w0+=ins;w1-=ins;const P=(u,q,y)=>[u*cs-q*sn,y,u*sn+q*cs];
  const c4=[[u0,w0],[u1,w0],[u1,w1],[u0,w1]],ou=[[0,-1],[1,0],[0,1],[-1,0]];
  for(let j=0;j<4;j++){const a=c4[j],b=c4[(j+1)%4],o=ou[j],on=[o[0]*cs-o[1]*sn,0,o[0]*sn+o[1]*cs];quad(faces,P(a[0],a[1],y0),P(b[0],b[1],y0),P(b[0],b[1],y1),P(a[0],a[1],y1),col,on);}
  quad(faces,P(u0,w0,y1),P(u1,w0,y1),P(u1,w1,y1),P(u0,w1,y1),col,top);}
 return faces.length-n0;}
/** POP-1 (F1): the train's trestle as far proxy faces per 100 m tile: a deck box (half width DECK_HALF x 0.9, from 0.6 m under the rail bed
 *  to 0.1 m over it) along every second sea row, and the pier columns (two per bent) from the sea to the deck's underside; only where
 *  the bake had trestle pieces (`src`: the dropped ones). Colour = their mean albedo. */
function trestleFaces(G,src){const out=new Map();if(!src.length)return out;const c=[0,0,0];let n=0;
 for(const q of src){const m=q.mat.c;for(let v=q.v0;v<q.v1;v++){const k=q.mat.vc&&q.col?[m[0]*q.col[v*3],m[1]*q.col[v*3+1],m[2]*q.col[v*3+2]]:m;c[0]+=k[0];c[1]+=k[1];c[2]+=k[2];n++;}}
 /* FAR-4 (D: "no hard pop where the real bridge ends and the stand-in starts: match colours at the swap distance"): the deck top, the
    deck sides and the piers each take the AREA-weighted mean colour of the real trestle's faces of that orientation (the vertex mean was
    pulled by the many small rail / bolt / sleeper vertices: one colour for all, too dark on top, too pale on the girders) */
 const acc={top:[0,0,0,0],side:[0,0,0,0]};
 for(const q of src){const m=q.mat.c,P=q.pos,I=q.idx;if(!P||!I)continue;for(let t=q.i0;t<q.i1;t+=3){const a=I[t],b=I[t+1],d=I[t+2],ux=P[b*3]-P[a*3],uy=P[b*3+1]-P[a*3+1],uz=P[b*3+2]-P[a*3+2],vx=P[d*3]-P[a*3],vy=P[d*3+1]-P[a*3+1],vz=P[d*3+2]-P[a*3+2];
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,ar=Math.hypot(nx,ny,nz)/2;if(!(ar>1e-6))continue;const up=ny/(2*ar);const A=up>.6?acc.top:Math.abs(up)<.6?acc.side:null;if(!A)continue;
   for(const v of [a,b,d]){const k=q.mat.vc&&q.col?[m[0]*q.col[v*3],m[1]*q.col[v*3+1],m[2]*q.col[v*3+2]]:m;for(let e=0;e<3;e++)A[e]+=k[e]*ar/3;}A[3]+=ar;}}
 const mean=c.map(v=>v/Math.max(1,n)),avg=A=>A[3]>0?A.slice(0,3).map(v=>v/A[3]):mean,col=avg(acc.top),colS=avg(acc.side),colP=colS.map(v=>v*.92);
 const near=(x,z)=>src.some(q=>x>=q.box[0]-3&&x<=q.box[3]+3&&z>=q.box[2]-3&&z<=q.box[5]+3);
 const put=(x,z,F)=>{const k=tileOf(x,z);let a=out.get(k);if(!a){a=[];out.set(k,a);}a.push(...F);};
 const {T,rows,lay}=G,bed=lay.profile.bed,hw=G.DECK_HALF*.9,up=[0,1,0];
 for(let k=0;k+2<rows.length;k+=2){const i=rows[k],j=rows[k+2];if(j-i!==2)continue;const mx=(T.x[i]+T.x[j])/2,mz=(T.z[i]+T.z[j])/2;if(!near(mx,mz))continue;
  const S=q=>[T.tz[q],-T.tx[q]],ya=bed[i]+.1,yb=bed[j]+.1,Si=S(i),Sj=S(j);const L=(q,s,y,sd)=>[T.x[q]+s[0]*hw*sd,y,T.z[q]+s[1]*hw*sd];const F=[];
  quad(F,L(i,Si,ya,1),L(j,Sj,yb,1),L(j,Sj,yb,-1),L(i,Si,ya,-1),col,up);
  for(const sd of [1,-1]){const o=[Si[0]*sd,0,Si[1]*sd];quad(F,L(i,Si,ya-.7,sd),L(j,Sj,yb-.7,sd),L(j,Sj,yb,sd),L(i,Si,ya,sd),colS,o);}put(mx,mz,F);}
 for(const p of lay.piers){if(!near(p.x,p.z))continue;const h=p.main?G.MAIN_COLUMN_HALF:G.PIER_COLUMN_HALF,top=p.bed-.6;if(top<=-.3)continue;const F=[];
  for(const sd of [1,-1]){const cx=p.x+p.tz*G.PIER_COLUMN_OFFSET*sd,cz=p.z-p.tx*G.PIER_COLUMN_OFFSET*sd,ax=[p.tx,p.tz],bx=[p.tz,-p.tx];
   const C=(a,b,y)=>[cx+ax[0]*a*h+bx[0]*b*h,y,cz+ax[1]*a*h+bx[1]*b*h],c4=[[-1,-1],[1,-1],[1,1],[-1,1]];
   for(let q=0;q<4;q++){const a=c4[q],b=c4[(q+1)%4],m=[(a[0]+b[0])/2,(a[1]+b[1])/2],o=[ax[0]*m[0]+bx[0]*m[1],0,ax[1]*m[0]+bx[1]*m[1]];quad(F,C(a[0],a[1],-.5),C(b[0],b[1],-.5),C(b[0],b[1],top),C(a[0],a[1],top),colP,o);}}
  put(p.x,p.z,F);}
 return out;}

/** Builds the far geometry of one tile from its sources [{pos,col,idx,starts,kinds,mat}] (+ the island's window panes, hashed).
 *  Returns {pos,nrm,col,gl,tris,grid}: `gl` = per-vertex lit-window fraction (0..1, the night look). */
function buildTile(src,grid,H,extra){
 const faces=extra?extra.slice():[];let nHull=0;let lumps=[];let nExact=0,nClus=0,nBox=0,nDrop=0,nThin=0;
 /* FAR-2: the building bodies (simple pieces at least BODY m tall and wide), hashed by 10 m cells: complex pieces' triangles within
    BODY_PAD of one (outside or in) are facade detail the far body already stands for (clustered, they were the lumps + dark bits) */
 const BH=new Map();for(const s of src){if(TREES.has(s.kind)||(s.i1-s.i0)/3>EXACT)continue;const [x0,y0,z0,x1,y1,z1]=s.box;if(y1-y0<BODY||Math.max(x1-x0,z1-z0)<BODY||Math.max(x1-x0,z1-z0)>120)continue;
  const b=[x0-BODY_PAD,y0-.5,z0-BODY_PAD,x1+BODY_PAD,y1+BODY_UP,z1+BODY_PAD,Math.min(x1-x0,z1-z0)];for(let cx=Math.floor(b[0]/10);cx<=Math.floor(b[3]/10);cx++)for(let cz=Math.floor(b[2]/10);cz<=Math.floor(b[5]/10);cz++){const k=cx+','+cz;let a=BH.get(k);if(!a){a=[];BH.set(k,a);}a.push(b);}}
 /* POP-1: a solid body (both sides >= 1.5 m: a building, not a board / banner / wall plane; standing no higher than the piece's own base:
    not a banner / arch hung over a post): the hull rule's facade-detail test */
 const inSolid=(x,y,z,base)=>{const a=BH.get(Math.floor(x/10)+','+Math.floor(z/10));if(!a)return false;for(const b of a)if(b[6]>=1.5&&b[1]<=base+.3&&x>=b[0]&&x<=b[3]&&z>=b[2]&&z<=b[5]&&y>=b[1]&&y<=b[4])return true;return false;};
 const inBody=(x,y,z)=>{const a=BH.get(Math.floor(x/10)+','+Math.floor(z/10));if(!a)return false;for(const b of a)if(x>=b[0]&&x<=b[3]&&z>=b[2]&&z<=b[5]&&y>=b[1]&&y<=b[4])return true;return false;};
 for(const s of src){const {pos,col,idx,mat,i0,i1:t,kind}=s;
  const [x0,y0,z0,x1,y1,z1]=s.box;
  const size=Math.max(x1-x0,y1-y0,z1-z0);
  const albedo=i=>{const m=mat.c;return mat.vc&&col?[m[0]*col[i*3],m[1]*col[i*3+1],m[2]*col[i*3+2]]:m;};
  /* a palm's fronds are a piece each and their lumps overlap round the hub: every second one, a little bigger, is the same crown (Dec 29 2026: 32 triangles less a palm, for the lawns' own palms) */
  const frond=kind==='palm'&&y0>2.2;if(frond&&s.odd)continue;const wide=frond?1.12:.9;
  if(TREES.has(kind)){// the canopy: vertices in the top 45 % of the piece
   const cut=y0+(y1-y0)*(kind==='bush'?0:.55);let a=[0,0,0],n=0,cx0=Infinity,cz0=Infinity,cx1=-Infinity,cz1=-Infinity,cy0=Infinity;
   for(let v=s.v0;v<s.v1;v++){const y=pos[v*3+1];if(y<cut)continue;const x=pos[v*3],z=pos[v*3+2];if(x<cx0)cx0=x;if(x>cx1)cx1=x;if(z<cz0)cz0=z;if(z>cz1)cz1=z;if(y<cy0)cy0=y;const c=albedo(v);a[0]+=c[0];a[1]+=c[1];a[2]+=c[2];n++;}
   if(n&&size>=1.5)lumps.push({x:(cx0+cx1)/2,y:(cy0+y1)/2,z:(cz0+cz1)/2,rx:Math.max(.8,(cx1-cx0)/2*wide),ry:Math.max(.8,(y1-cy0)/2*.95),rz:Math.max(.8,(cz1-cz0)/2*wide),c:a.map(v=>v/n),bottom:y0});
   continue;}
  /* POP-1: a deck / pier surface over the sea (no ground under it): its up faces, exact (the far land does not carry it) */
  if(s.deck){if((t-i0)/3<=600)for(let i=i0;i<t;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];const f=face([pos[a*3],pos[a*3+1],pos[a*3+2]],[pos[b*3],pos[b*3+1],pos[b*3+2]],[pos[c*3],pos[c*3+1],pos[c*3+2]],albedo(a),null);if(f&&f.n[1]>.5){f.col=[0,1,2].map(k=>(albedo(a)[k]+albedo(b)[k]+albedo(c)[k])/3);faces.push(f);}}continue;}
  /* POP-1 (F2): a landmark's piece: its own triangles when simple, else its hull; never dropped by the size / flat / sliver rules */
  if(s.lm){if((t-i0)/3<=EXACT){if(size<.3)continue;}else{nHull+=hullFaces(s,albedo,faces);continue;}}
  else{
  if(!kind&&(size<SMALL||size<LOW_SIZE&&y1-y0<LOW))continue;/* + beds of flowers, planters: low and small, under a pixel or two out there */
  if(Math.max(x1-x0,z1-z0)>120)continue;// long thin runs (rails, wires, sea-wall rails): not a skyline shape
  if(y1-y0<FLAT)continue;// ground overlays / decks: the far land carries the ground
  /* POP-1 (F2): a small complex piece (a round tower tier, a mast, a giant ball, a chimney) keeps its silhouette as a hull, unless it is the
     facade detail of a building body (its top within the body's pad: the body carries it) */
  if((t-i0)/3>EXACT&&Math.max(x1-x0,z1-z0)<=HULL_MAX&&y1-y0>=HULL_MIN_H){if(!inSolid((x0+x1)/2,y1,(z0+z1)/2,y0))nHull+=hullFaces(s,albedo,faces);continue;}}
  const nt=(t-i0)/3;
  if(nt<=EXACT){nExact++;// a simple piece (a wall box, a gable roof, a canopy): its own triangles, flat
   for(let i=i0;i<t;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];const A=[pos[a*3],pos[a*3+1],pos[a*3+2]],Bv=[pos[b*3],pos[b*3+1],pos[b*3+2]],C=[pos[c*3],pos[c*3+1],pos[c*3+2]];
    const ux=Bv[0]-A[0],uy=Bv[1]-A[1],uz=Bv[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];const l=Math.hypot(...n);if(!(l>1e-6))continue;n=n.map(q=>q/l);
    const ca=albedo(a),cb=albedo(b),cc=albedo(c);faces.push({p:[A,Bv,C],n,col:[(ca[0]+cb[0]+cc[0])/3,(ca[1]+cb[1]+cc[1])/3,(ca[2]+cb[2]+cc[2])/3],tol:.8});}
   continue;}
  // a complex piece (a building with its windows / balconies / trims, a round tower, the bowl): per-piece clustering (clusterPiece).
  // (FAR-1 spike: its axis box in the dominant face colour read as dark slabs over the real fronts: rejected, far1/pictures/c6.jpg)
  nClus++;const q=clusterPiece(s,grid,albedo,faces,inBody);if(q.box)nBox++;nDrop+=q.dropped;nThin+=q.thin;}
 const P_=[],N=[],Cc=[],G=[];
 const push=(p,n,c,g)=>{P_.push(p[0],p[1],p[2]);N.push(n[0],n[1],n[2]);Cc.push(c[0],c[1],c[2]);G.push(g);};
 let nRows=0;
 for(const f of faces){const rows=H?faceRows(f,H,f.tol):null;
  if(!rows){for(const p of f.p)push(p,f.n,f.col,0);continue;}
  nRows+=rows.length;const ys=f.p.map(p=>p[1]),ymin=Math.min(...ys),ymax=Math.max(...ys),seg=[];let y=ymin;
  for(const r of rows){if(r.a>y)seg.push([y,r.a,null]);seg.push([Math.max(r.a,y),r.b,r]);y=Math.max(y,r.b);}if(y<ymax)seg.push([y,ymax,null]);
  for(const [a,b,r] of seg){if(b-a<1e-3)continue;const poly=slab(f.p,a,b);if(poly.length<3)continue;
   const c=r?f.col.map((v,i)=>v*(1-DAYWIN*r.fr)+r.c[i]*DAYWIN*r.fr):f.col,g=r?r.fr:0;
   for(let i=1;i+1<poly.length;i++){push(poly[0],f.n,c,g);push(poly[i],f.n,c,g);push(poly[i+1],f.n,c,g);}}}
 // tree lumps: octahedron (8 faces), flat normals
 const OCT=[[0,1,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,-1,0]],F=[[0,2,1],[0,3,2],[0,4,3],[0,1,4],[5,1,2],[5,2,3],[5,3,4],[5,4,1]];
 for(const l of lumps){const v=OCT.map(o=>[l.x+o[0]*l.rx,l.y+o[1]*l.ry,l.z+o[2]*l.rz]);
  for(const f of F){const a=v[f[0]],b=v[f[1]],c=v[f[2]];const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];const nl=Math.hypot(...n)||1;n=n.map(q=>q/nl);
   const sh=f[0]===5?.82:1;push(a,n,l.c.map(q=>q*sh),0);push(b,n,l.c.map(q=>q*sh),0);push(c,n,l.c.map(q=>q*sh),0);}}
 if(process.env.FAR_DEBUG)console.error('tile modes exact',nExact,'cluster',nClus,'box',nBox,'rows',nRows,'dropped',nDrop,'thin',nThin);return {pos:new Float32Array(P_),nrm:new Float32Array(N),col:Cc,gl:G,tris:P_.length/9,lumps:lumps.length,grid,nExact,nClus,nBox,nHull};}

/** FAR-2: the window panes (role windowPaint: their own chunks) as {x,y,z centre, nx,nz, y0,y1, hw width, a area, c colour}: the far
 *  layer's lit window rows (faceRows). Vertical triangles only. */
function panes(c,R,out){const pa=c.attributes.position,ca=c.attributes.color;if(!pa||pa.itemSize!==3)return;
 const toF=a=>a.array instanceof Float32Array?a.array:Float32Array.from(a.array,v=>a.normalized?v/(a.type==='u8'?255:a.type==='u16'?65535:1):v);
 const pos=toF(pa),col=ca&&ca.itemSize===3?toF(ca):null,idx=c.drawRange&&c.drawRange.count>=0?c.index.array.subarray(c.drawRange.start,c.drawRange.start+c.drawRange.count):c.index.array,mc=R.params?.props?.color?.$c||[1,1,1];
 for(let i=0;i+2<idx.length;i+=3){const a=idx[i],b=idx[i+1],d=idx[i+2];const P=[a,b,d].map(v=>[pos[v*3],pos[v*3+1],pos[v*3+2]]);
  const ux=P[1][0]-P[0][0],uy=P[1][1]-P[0][1],uz=P[1][2]-P[0][2],vx=P[2][0]-P[0][0],vy=P[2][1]-P[0][1],vz=P[2][2]-P[0][2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(!(l>1e-6))continue;nx/=l;ny/=l;nz/=l;
  if(Math.abs(ny)>.3)continue;const hl=Math.hypot(nx,nz),hx=-nz/hl,hz=nx/hl;let h0=Infinity,h1=-Infinity,y0=Infinity,y1=-Infinity;for(const q of P){const h=q[0]*hx+q[2]*hz;h0=Math.min(h0,h);h1=Math.max(h1,h);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}
  const cc=col?[0,1,2].map(k=>mc[k]*(col[a*3+k]+col[b*3+k]+col[d*3+k])/3):mc;
  out.push({x:(P[0][0]+P[1][0]+P[2][0])/3,y:(P[0][1]+P[1][1]+P[2][1])/3,z:(P[0][2]+P[1][2]+P[2][2])/3,nx:nx/hl*hl,nz:nz/hl*hl,y0,y1,hw:(h1-h0)/2,a:l/2,c:cc});}}

/** Reads one bake and returns the far chunks (writer input for encodePack). */
function farChunks(root,bakeId,L,o={}){
 const dir=path.join(root,bakeId,'packs'),man=JSON.parse(fs.readFileSync(require('./island-lists.cjs').manifestFile(dir),'utf8')),meta=JSON.parse(fs.readFileSync(path.join(dir,'chunks-meta.json'),'utf8')),
  mats=JSON.parse(fs.readFileSync(path.join(dir,'materials.json'),'utf8'));
 const metaBy=new Map(meta.chunks.map(c=>[c.key,c])),recBy=new Map(mats.recipes.map(r=>[r.mat,r]));
 let G=null;if(o.geo!==false)try{G=loadGeo(/^comics2-/.test(bakeId)?'s2':'comic');}catch(e){console.warn('[bake-island-far] POP-1 land / trestle / landmark rules OFF (could not load the world modules): '+(e&&e.message||e));}const st={wet:0,trestle:0,deck:0,landmark:0},trSrc=[];const s2=/^comics2-/.test(bakeId),want=o.tiles?new Set(o.tiles):null,byTile=new Map(),wins=[];let srcTris=0;
 for(const p of man.packs){const f=p.file.startsWith('/island/')?path.join(root,p.file.slice('/island/'.length)):path.join(dir,p.file);
  const gz=fs.readFileSync(f),raw=zlib.gunzipSync(gz),ab=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  for(const c of L.decodePack(ab,p.id)){const m=metaBy.get(c.key);if(!m||!c.index)continue;if(m.flags&&m.flags.vis===false)continue;
   const R=recBy.get(m.mat);if(R&&SKIP_ROLE.test(R.role||'')){panes(c,R,wins);continue;}if(!m.pieces)continue;
   const mat=matInfo(R);if(!mat)continue;
   const pa=c.attributes.position,ca=c.attributes.color;if(!pa||pa.itemSize!==3)continue;
   const toF=a=>a.array instanceof Float32Array?a.array:Float32Array.from(a.array,v=>a.normalized?v/(a.type==='u8'?255:a.type==='u16'?65535:1):v);
   const idx=c.drawRange&&c.drawRange.count>=0?c.index.array.subarray(c.drawRange.start,c.drawRange.start+c.drawRange.count):c.index.array;srcTris+=idx.length/3;
   const pos=toF(pa),col=ca&&ca.itemSize===3?toF(ca):null,starts=m.pieces.starts,kinds=m.pieces.kinds,nv=pos.length/3;let t=0;
   for(let p=0;p<starts.length;p++){const v0=starts[p],v1=p+1<starts.length?starts[p+1]:nv,i0=t;while(t<idx.length&&idx[t]<v1&&idx[t]>=v0)t+=3;const kind=kinds[p]||'';
    if(DROP.has(kind)||t===i0)continue;let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(let i=v0*3;i<v1*3;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
    /* FAR-1: a piece belongs to the tile of its own centre (a chunk's cell is where it was batched: the island-wide chunks sit in 0:0) */
    const tile=tileOf((x0+x1)/2,(z0+z1)/2);if(want&&!want.has(tile))continue;
    if(s2&&Math.abs((x0+x1)/2-S2_BOWL.x)<S2_BOWL.hx&&Math.abs((z0+z1)/2-S2_BOWL.z)<S2_BOWL.hz)continue;/* POP-1 (F1 / F2): over open sea = dropped (the trestle's pieces leave a proxy); a deck surface is kept although flat; a landmark keeps its hull */
    let lm=null,deck=false;if(G){const bx=[x0,y0,z0,x1,y1,z1],cx=(x0+x1)/2,cz=(z0+z1)/2;lm=G.landmark(cx,cz);
     /* the trestle: a piece mostly over the sea (<= 10 of its 25 footprint samples on land: its ends may rest on the bridge heads) beside the
        trestle's rows; else a piece with no land under it at all */
     const ln=lm?25:G.landN(bx);
     if(lm)st.landmark++;else if(ln<=10){let tr=Infinity;for(let i=0;i<=4&&tr>4;i++)for(let j=0;j<=4;j++)tr=Math.min(tr,G.trestleD(x0+(x1-x0)*i/4,z0+(z1-z0)*j/4));
      if(tr<=4){st.trestle++;if(!TREES.has(kind))trSrc.push({box:bx,mat,col,v0,v1,pos,idx,i0,i1:t});continue;}if(!ln){st.wet++;continue;}}
     if(!lm&&y1-y0<FLAT&&y0>-.6&&G.deck(bx)){deck=true;st.deck++;}}
    let q=byTile.get(tile);if(!q){q=[];byTile.set(tile,q);}
    const rec={pos,col,idx,mat,v0,v1,i0,i1:t,kind,odd:p&1,box:[x0,y0,z0,x1,y1,z1],mk:m.mat,ck:c.key,lm,deck};q.push(rec);if(o.all)o.all.push(rec);if(o.collect&&!TREES.has(kind)&&y1-y0>=FLAT&&(kind||Math.max(x1-x0,y1-y0,z1-z0)>=SMALL))o.collect.push(rec);}}}
 const out=[];let tris=0;const H=winHash(wins);const extra=G?trestleFaces(G,trSrc):new Map();for(const k of extra.keys())if(!byTile.has(k)&&(!want||want.has(k)))byTile.set(k,[]);
 for(const [tile,src] of [...byTile].sort((a,b)=>a[0]<b[0]?-1:1)){let g=o.grid||FAR_GRID,r=buildTile(src,g,H,extra.get(tile));while(r.tris>TILE_CAP&&g<12){g+=1;r=buildTile(src,g,H,extra.get(tile));}
  if(!r.tris)continue;tris+=r.tris;out.push({tile,r});}
 return {out,tris,srcTris,bakeId,panes:wins.length,pop1:{...st,trestleFaces:[...extra.values()].reduce((n,f)=>n+f.length,0)}};}

/** The far file (gzip of): 'FIF1' | u32 header bytes | header JSON (space-padded to 4) | per SUPER tile (SUPER x SUPER area tiles, 300 m),
 *  4-aligned: position i16x3 normalized (over the super tile's box: centre `c` + half size `h`), normal i8x3 normalized, colour u8x3
 *  normalized (linear albedo), FAR-2: then `gw` = u8 per vertex, the lit-window fraction (the night colours; readers of v1 ignore it). Not indexed (flat faces). The member 100 m tiles are contiguous vertex runs `m:[{k,s,n,b}]` (b = their
 *  x/z box): the runtime draws a whole super tile in ONE draw when all its members are far, else only the far members (a draw range each,
 *  the same GPU buffer). lib/town/camViews/far.ts reads it with typed-array views (no copies): 12 B per vertex on the GPU. */
const FAR_MAGIC=0x31464946,SUPER=3;// 'FIF1'
function encodeFar(out){const parts=[],head=[];let off=0;const put=u8=>{const o=off;parts.push(Buffer.from(u8.buffer,u8.byteOffset,u8.byteLength));off+=u8.byteLength;const pad=(4-off%4)%4;if(pad){parts.push(Buffer.alloc(pad));off+=pad;}return o;};
 const sk=t=>{const [x,z]=t.slice(1).split('_').map(Number);return 's'+Math.floor(x/SUPER)+'_'+Math.floor(z/SUPER);},groups=new Map();
 for(const o of out){const k=sk(o.tile);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(o);}
 let gpu=0;
 for(const [k,mem] of [...groups].sort((a,b)=>a[0]<b[0]?-1:1)){let n=0,x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;const ms=[];
  for(const {tile,r} of mem){const nv=r.pos.length/3;let a0=Infinity,b0=Infinity,a1=-Infinity,b1=-Infinity;for(let i=0;i<r.pos.length;i+=3){const x=r.pos[i],y=r.pos[i+1],z=r.pos[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;if(x<a0)a0=x;if(x>a1)a1=x;if(z<b0)b0=z;if(z>b1)b1=z;}
   ms.push({k:tile,s:n,n:nv,b:[a0,b0,a1,b1].map(v=>+v.toFixed(2)),t:r.tris,g:r.grid});n+=nv;}
  const c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],h=[Math.max(.01,(x1-x0)/2),Math.max(.01,(y1-y0)/2),Math.max(.01,(z1-z0)/2)];
  const P=new Int16Array(n*3),N=new Int8Array(n*3),C=new Uint8Array(n*3),G=new Uint8Array(n);let o3=0,o1=0;
  for(const {r} of mem)for(let v=0;v<r.pos.length/3;v++,o1++)G[o1]=Math.max(0,Math.min(255,Math.round((r.gl?r.gl[v]:0)*255)));
  for(const {r} of mem)for(let i=0;i<r.pos.length;i++,o3++){const j=i%3;P[o3]=Math.max(-32767,Math.min(32767,Math.round((r.pos[i]-c[j])/h[j]*32767)));N[o3]=Math.max(-127,Math.min(127,Math.round(r.nrm[i]*127)));C[o3]=Math.max(0,Math.min(255,Math.round(Math.max(0,r.col[i])*255)));}
  const po=put(new Uint8Array(P.buffer)),no=put(new Uint8Array(N.buffer)),co=put(C),go=put(G);gpu+=n*12;/* the glow bytes go to the GPU only at night (far.ts) */
  head.push({k,n,c:c.map(v=>+v.toFixed(3)),h:h.map(v=>+v.toFixed(3)),r:+Math.hypot(h[0],h[1],h[2]).toFixed(2),p:po,nr:no,cl:co,gw:go,m:ms});}
 let json=Buffer.from(JSON.stringify({v:1,tiles:head}),'utf8');const pad=(4-json.length%4)%4;if(pad)json=Buffer.concat([json,Buffer.alloc(pad,0x20)]);
 const pre=Buffer.alloc(8);pre.writeUInt32LE(FAR_MAGIC,0);pre.writeUInt32LE(json.length,4);return {buf:Buffer.concat([pre,json,...parts]),head,gpu};}

/** The far file as it is served (v2, Dec 29 2026, lane SLIM): the same numbers in fewer bytes. A place, a normal, a colour that came before is named, not
 *  repeated: ids in the order of first use, a byte each (island-pack-v4.cjs recent(): 0 the next new one, 1..250 one of the last 250 used, 255 = how
 *  far back, 3 bytes in the lanes x0..x2), a normal once a triangle (`f`: all faces flat). The different places as steps from the one before, an axis and a
 *  byte apart. A lane holds one kind of byte for all super tiles, one after the other; header `z` = their lengths. The page: far.ts farSteps. */
const LANES=['rm','x0','x1','x2','xl','xh','yl','yh','zl','zh','nc','nv','cc','cv','gw'];
function farLanes(v1){const {recent,idsOf}=require('./island-pack-v4.cjs'),hl=v1.readUInt32LE(4),head=JSON.parse(v1.subarray(8,8+hl).toString('utf8')),at=8+hl,L={};for(const k of LANES)L[k]=[];
 const far={push:v=>{if(!(v>0&&v<2**24))throw new Error('far: step '+v);L.x0.push(v&255);L.x1.push(v>>8&255);L.x2.push(v>>16);}};
 const tiles=head.tiles.map(t=>{const n=t.n,P=[0,1,2].map(d=>Int32Array.from({length:n},(_,i)=>v1.readInt16LE(at+t.p+(i*3+d)*2))),three=(o,i)=>[v1[o+i*3],v1[o+i*3+1],v1[o+i*3+2]],cols=(o,m,k)=>[0,1,2].map(d=>Int32Array.from({length:m},(_,i)=>v1[o+i*k*3+d]));
  const last=[0,0,0];for(const i of recent(idsOf(P,n),n,L.rm,far))for(let d=0;d<3;d++){const s=((P[d][i]-last[d])<<16)>>16,z=((s<<1)^(s>>31))&0xffff;L['xyz'[d]+'l'].push(z&255);L['xyz'[d]+'h'].push(z>>8);last[d]=P[d][i];}
  let f=n%3===0?1:0;for(let i=0;f&&i<n;i++)if(three(at+t.nr,i).join()!==three(at+t.nr,i-i%3).join())f=0;
  const N=cols(at+t.nr,f?n/3:n,f?3:1);for(const i of recent(idsOf(N,N[0].length),N[0].length,L.nc,far))L.nv.push(N[0][i],N[1][i],N[2][i]);
  const C=cols(at+t.cl,n,1);for(const i of recent(idsOf(C,n),n,L.cc,far))L.cv.push(C[0][i],C[1][i],C[2][i]);
  if(t.gw!==undefined)for(let i=0;i<n;i++)L.gw.push(v1[at+t.gw+i]);return {k:t.k,n,c:t.c,h:t.h,r:t.r,...(f?{f}:{}),...(t.gw!==undefined?{g:1}:{}),m:t.m};});
 const json=Buffer.from(JSON.stringify({v:FAR_V,z:LANES.map(k=>L[k].length),tiles}),'utf8'),pre=Buffer.alloc(8);pre.writeUInt32LE(FAR_MAGIC,0);pre.writeUInt32LE(json.length,4);
 const buf=Buffer.concat([pre,json,...LANES.map(k=>Buffer.from(L[k]))]);let o=8+json.length;const cuts=[o,...LANES.map(k=>o+=L[k].length)];
 // the page's own reader gets out of it what it got out of v1, or there is no far file
 const F=require('./pack-decoder.cjs').loadTs('lib/town/camViews/far.ts'),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length),A=F.parseFar(ab(v1)),B=F.parseFar(ab(buf)),eq=(a,b)=>a===b||!!a&&!!b&&Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength));
 if(A.length!==B.length)throw new Error('far: v2 tiles');A.forEach((a,i)=>{const b=B[i];if(JSON.stringify([a.k,a.n,a.c,a.h,a.r,a.m])!==JSON.stringify([b.k,b.n,b.c,b.h,b.r,b.m])||!['pos','nrm','col','gw'].every(q=>eq(a[q],b[q])))throw new Error('far: v2 is not what went in: '+a.k);});
 return {buf,cuts};}

function bakeFar(root,bakeId,L,o={}){const t=Date.now(),r=farChunks(root,bakeId,L,o),e=encodeFar(r.out),v1=e.buf,lanes=farLanes(v1),gz=require('./island-gzip.cjs').gzipIsland(lanes.buf,{cuts:lanes.cuts});e.buf=lanes.buf;const mem=e.head.flatMap(h=>h.m);
 const file=(buf,gz)=>({file:'/island/far/'+crypto.createHash('sha256').update(buf).digest('hex').slice(0,16)+'.bin',gz,raw:buf.length,bytes:gz.length,hash:P.fnv1a(gz)});
 return {bakeId,...file(e.buf,gz),old:file(v1,zlib.gzipSync(v1,{level:9}))/* v1, for older pages: island-lists.cjs */,tiles:mem.length,supers:e.head.length,tris:r.tris,srcTris:Math.round(r.srcTris),ms:Date.now()-t,gpu:e.gpu,pop1:r.pop1,hulls:r.out.reduce((n,q)=>n+(q.r.nHull||0),0),
  list:mem.map(h=>({k:h.k,t:h.t,g:h.g,b:h.b}))};}

module.exports={SKIP_RECIPE,S2_BOWL,FAR_V,FAR_MAGIC,SUPER,TILE,FAR_GRID,TILE_CAP,TOTAL_CAP,HULL_MAX,HULL_MIN_H,EXACT,DROP,TREES,buildTile,farChunks,encodeFar,farLanes,bakeFar,tileOf,loadGeo,loadDecoder};

if(require.main===module){
 const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
 const root=path.resolve(base,arg('root','public/island')),only=arg('only',''),tiles=arg('tiles','')?arg('tiles','').split(','):null,grid=Number(arg('grid','0'))||undefined;
 const L=loadDecoder(),ptr={},was={},farDir=path.join(root,'far');const W={comic:'current.json',s2:'current-s2.json'};let fail=0;
 for(const [k,f] of Object.entries(W)){if(only&&only!==k)continue;const pf=path.join(root,f);if(!fs.existsSync(pf))continue;
  try{const bakeId=JSON.parse(fs.readFileSync(pf,'utf8')).comic;const b=bakeFar(root,bakeId,L,{tiles,grid});
   if(args.includes('--report')){console.log(JSON.stringify({...b,gz:undefined,old:undefined,list:b.list}));continue;}
   fs.mkdirSync(farDir,{recursive:true});for(const [to,f] of [[ptr,b],[was,b.old]]){fs.writeFileSync(path.join(farDir,path.basename(f.file)),f.gz);to[k]={bakeId,file:f.file,bytes:f.bytes,raw:f.raw,hash:f.hash,tiles:b.tiles,supers:b.supers,tris:b.tris,gpu:b.gpu};}
   console.log(`[bake-island-far] ${k} ${bakeId}: ${b.tiles} tiles in ${b.supers} draws, ${b.tris} triangles (source ${b.srcTris}), ${(b.bytes/1024).toFixed(0)} KB gzip, ${(b.raw/1024).toFixed(0)} KB raw, GPU ${(b.gpu/1048576).toFixed(2)} MB, ${b.ms} ms`);
   if(b.tris>TOTAL_CAP){console.warn(`[bake-island-far] ${k}: ${b.tris} triangles over the cap ${TOTAL_CAP}`);}}
  catch(e){fail++;console.warn('[bake-island-far] '+k+' FAILED: '+(e&&e.stack||e));}}
 if(!args.includes('--report')&&Object.keys(ptr).length)for(const [f,v,p] of [['current2.json',FAR_V,ptr],['current.json',1,was]])fs.writeFileSync(path.join(farDir,f),JSON.stringify({format:'fi-island-far',v,...p}));
 process.exit(0);// never fails the site build: no pointer = no far layer (the camera views work as before)
}
