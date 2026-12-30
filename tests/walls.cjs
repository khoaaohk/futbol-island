#!/usr/bin/env node
// THE WALLS' LIGHT (lib/town/wallArt.ts, Dec 25 2026): every building and every crown of the island carries it, it costs what it says, and
// `?lag_walls=0` leaves nothing of it. Usage: node --max-old-space-size=6144 tests/walls.cjs
//  1. the marks in the uv slot: every class in its own range, no two classes meet, wind (< -500) and night glow (1000 / 2000 / 3000) keep theirs;
//  2. the shader text: no "--", brackets shut, every mark the painter writes is read;
//  3. coverage, from the finished island in Node: all buildings of the town (world.buildings), the kinds that are no town building
//     (stations, garage, lighthouse, cay huts), all trees, palms and bushes (world.assets); a building stripped of its marks is found out;
//  4. cost: triangles of the facade kit off -> on, uv bytes; no mesh and no material more;
//  6. sums and picture reads a pixel, each kind of surface on its own;
//  5. off: the kit draws exactly what it drew (same triangles, no marks), the paint has no patch.
const assert=require('node:assert/strict'),path=require('node:path'),base=path.resolve(__dirname,'..'),{load}=require('./lib/ts-load.cjs');
{// both ways in (Node / server and the client's walls.web.ts) hand wallArt.ts the switch before anybody can build with it, and there is no ring of imports
 const r=f=>require('node:fs').readFileSync(path.join(base,f),'utf8');assert.match(r('lib/town/walls.web.ts'),/then\(m=>\{m\.own\.w=WALLS;WALLS\.m=m;\}/);assert.match(r('lib/town/walls.ts'),/art\.own\.w=WALLS;/);assert.doesNotMatch(r('lib/town/wallArt.ts'),/from '\.\/walls'/);}
const {WALLS}=load('lib/town/walls.ts'),A=WALLS.m,F=load('lib/town/comicFacades.ts'),D=load('lib/town/comicFacadesDress.ts'),T=require('node:module').createRequire(base+'/package.json')('three');
assert(A,'on by default');
// ---- 1. classes
const TOP=50,CLASS=[['crown',A.CROWN_UV-1,A.CROWN_UV+1],['frond',A.LEAF_UV-100,A.LEAF_UV+101]/* + a fraction: its bough (windBoughs) */,['wall',A.WALL_UV,A.WALL_UV+TOP],['trim',A.PAINT_UV,A.PAINT_UV],['glass',A.GLASS_UV-1,A.GLASS_UV+10],['wall, own glow',A.WALL_OWN_UV,A.WALL_OWN_UV+TOP],['trim, own glow',A.WALL_OWN_UV+65,A.WALL_OWN_UV+65],['glass at night',A.GLASS_NIGHT_UV-1,A.GLASS_NIGHT_UV+10],['wall, warm glow',A.WALL_NIGHT_UV,A.WALL_NIGHT_UV+TOP],['trim, warm glow',A.WALL_NIGHT_UV+65,A.WALL_NIGHT_UV+65],['glow',1000,1000],['glow warm',2000,2000],['lantern',3000,3000],['sway',-1000,-999]].sort((a,b)=>a[1]-b[1]);
for(let i=1;i<CLASS.length;i++)assert(CLASS[i][1]>CLASS[i-1][2],`${CLASS[i-1][0]} (to ${CLASS[i-1][2]}) meets ${CLASS[i][0]} (from ${CLASS[i][1]})`);
const cls=(y,x=0)=>x>=1048576?y>=256&&y<384?'cloth':'?':y>-500&&y<250?'':/* a shape's own coordinates, never read */(CLASS.find(c=>y>=c[1]-.01&&y<=c[2]+.01)||['?'])[0];
for(const k of ['low','sky','dark','streak'])assert.equal(A.GLASS_PAINT[k],{low:F.FACADE.glass,sky:F.FACADE.glassSky,dark:F.FACADE.glassD,streak:F.FACADE.streak}[k],'the glass paints are the kit\'s: '+k);
for(const [k,v] of Object.entries(A.TONES)){const q=[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)/255),hi=Math.max(...q),lo=Math.min(...q),light=(hi+lo)/2;assert(F.WALL_TONES[k],k+' is a wall tone of the kit');assert(light>.72,k+' is a pale paint ('+light.toFixed(2)+')');
 /* no khaki, olive, mustard: a paint with little blue is nearly white */if(q[2]===lo&&q[1]>q[0]*.92)assert(hi-lo<.2&&light>.88,`${k} ${v} is no mustard`);}
console.log('ok 1 '+CLASS.length+' classes in the uv slot, none meets another; '+Object.keys(A.TONES).length+' wall paints');
// ---- 2. the shader
for(const summit of [undefined,1]){const m=new T.MeshStandardMaterial();A.patchWalls(m,summit);const s={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};m.onBeforeCompile(s);
 for(const k of ['vertexShader','fragmentShader']){const t=s[k];assert(!/--|\+\+(?![;)])/.test(t.replace(/\/\/.*|\/\*[\s\S]*?\*\//g,'').replace(/i ?\+\+/g,'')),k+': two signs in a row');for(const [a,b] of ['()','{}','[]'])assert.equal(t.split(a).length,t.split(b).length,k+' '+a+b);assert(/vWall/.test(t));if(k==='vertexShader'&&!summit)assert(t.includes('uv.x>1e5?-99.'),'cloth is never a wall');assert(!/NaN|undefined|\[object/.test(t),k+': a number is missing');}
 assert(/wPop\.y/.test(s.fragmentShader)&&/wLeaf/.test(s.fragmentShader)&&s.fragmentShader.indexOf('wPop.y')>s.fragmentShader.indexOf('#include <tonemapping_fragment>'),'light and colour come back after the curve');assert(/walls-\d/.test(m.customProgramCacheKey()));}
console.log('ok 2 shader text');
// ---- 4 + 5. the kit, off and on
{let off=[0,0],on=[0,0],worst=0;for(const [slot,def] of D.ALL_FACADES.entries()){const o={w:12,d:12,h:11,radius:0,seed:7,slot};WALLS.m=null;const p=F.comicFacade(def,o);for(const g of p.shell)assert(!g.g.userData.wall,def.label+': no marks when off');for(const k of ['mid','fine','pane','paneN'])if(p[k])assert(!p[k].geometry.userData.wall,def.label+' '+k+': no marks when off');
  WALLS.m=A;const n=F.comicFacade(def,o);for(const [k,lo,hi] of [['fine',-4000,-1500],['mid',-1500,-500]]){const w=n[k]&&n[k].geometry.userData.wall;if(w)for(let i=0;i<w.length;i+=2)if(w[i]<-500)assert(w[i]>=lo&&w[i]<hi,def.label+': shade of the '+(k==='fine'?'near parts must fade before they come in':'far parts must stay')+' ('+w[i]+')');}assert(n.shell.some(g=>g.g.userData.wall),def.label+': its walls are marked');assert(!p.mid||n.mid.geometry.userData.wall,def.label+': what stands out is marked');off[0]+=p.tris.far;off[1]+=p.tris.near;on[0]+=n.tris.far;on[1]+=n.tris.near;worst=Math.max(worst,n.tris.near-p.tris.near);}
 assert(on[0]<=off[0]*1.02,`far layer ${off[0]} -> ${on[0]} triangles: at most 2 % more`);assert(on[1]<=off[1]*1.09,`near layer ${off[1]} -> ${on[1]} triangles: at most 9 % more`);
 WALLS.m=null;const m=load('lib/graphics/machineNightGlow.ts').patchMachineGlowPaint(new T.MeshStandardMaterial());assert(!m.userData.walls&&!/walls/.test(m.customProgramCacheKey()),'off: the paint has no patch');WALLS.m=A;
 console.log(`ok 4 kit of ${D.ALL_FACADES.length} buildings, triangles far ${off[0]} -> ${on[0]}, near ${off[1]} -> ${on[1]} (worst building + ${worst}); off = as before`);}
// ---- 3. the island
// ---- 6. sums and picture reads a pixel (the project's own estimator, tests/glsl-program-cost.cjs), each kind of surface on its own path
{const P=require('./glsl-program-cost.cjs'),G=load('lib/graphics/machineNightGlow.ts');
 const end=(s,i)=>{let d=0;for(let k=i;k<s.length;k++)if(s[k]==='{')d++;else if(s[k]==='}'&&!--d)return k;throw new Error('open bracket');};
 const empty=(s,head)=>{const i=s.indexOf(head);assert(i>=0,'the shader has no '+head);const o=s.indexOf('{',i+head.length-1);return s.slice(0,o+1)+s.slice(end(s,o));};
 const make=on=>{WALLS.m=on?A:null;const m=G.patchMachineGlowPaint(new T.MeshStandardMaterial({vertexColors:true})),p=P.patched(T,m,'physical','AgXToneMapping');WALLS.m=A;return p;},on=make(true),def={...on.defines,COMIC_LIT:''},cost=s=>P.programCost(s,def);
 const CROWN='if(vWall.y>450.&&uWallGrain>0.){',LEAF='if(vWall.y>150.){',WALL='else if(vWall.y<85.){',HOUSE='else if(vWall.y>-5.){',drop=(s,...h)=>h.reduce(empty,s);
 const noGlass=s=>{const e=end(s,s.indexOf('{',s.indexOf(WALL))),o=s.indexOf('{',e);return s.slice(0,o+1)+s.slice(end(s,o));};
 const paths=s=>({other:cost(drop(s,CROWN,LEAF,HOUSE)),wall:cost(noGlass(drop(s,CROWN,LEAF))),glass:cost(drop(s,CROWN,LEAF,WALL)),frond:cost(drop(s,CROWN,HOUSE)),crown:cost(drop(s,HOUSE))}),off=cost(make(false).source);
 const LIMIT={other:[14,0],wall:[130,1],glass:[135,0],frond:[84,0],crown:[159,1]}/* Dec 25 2026: over the paint without the walls */,over=s=>Object.entries(paths(s)).filter(([k,c])=>c.alu-off.alu>LIMIT[k][0]||c.tex-off.tex>LIMIT[k][1]).map(([k,c])=>`${k} +${c.alu-off.alu} sums +${c.tex-off.tex} reads`);
 assert.deepEqual(over(on.source),[],'a pixel costs more than on Dec 25 2026');
 assert(over(on.source.replace('reflectedLight.directDiffuse*=wt*','wt*=texture2D(uWallTile,P.xy).rgb;reflectedLight.directDiffuse*=wt*')).some(l=>/^wall/.test(l)),'one more read in the wall is not found');
 assert.equal((on.source.match(/varying vec2 vWall;/g)||[]).length,1,'two numbers a corner, no more');
 console.log('ok 6 a pixel, sums / reads over the paint without the walls ('+off.alu+' / '+off.tex+'): '+Object.entries(paths(on.source)).map(([k,c])=>`${k} +${c.alu-off.alu} / +${c.tex-off.tex}`).join(', '));}
const PETALS=5054;
(async()=>{const r=await require(base+'/scripts/bake-island-data.cjs').bakeWorld('?look=comic&lag_stadium2=1'),w=r.world,M=[],n={},v3=new T.Vector3();let bytes=0,verts=0,strange=0,above=0,petals=0,dull=0;const odd=new Map(),high=new Map();
 r.scene.updateMatrixWorld(true);r.scene.traverse(o=>{if(!o.isMesh||!o.geometry.getAttribute('color'))return;const g=o.geometry,p=g.getAttribute('position'),u=g.getAttribute('uv'),t=g.getAttribute('aTree');if(t){for(let i=0;i<t.count;i++){const f=t.getX(i)%1;if(f<.1)continue;v3.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);M.push([v3.x,v3.y,v3.z,'crown']);n['crown, Summit']=(n['crown, Summit']||0)+1;}return;}
  if(!u||o.material.map||!o.name.startsWith(r.PM.CHUNK_PREFIX)||!/walls-/.test(o.material.customProgramCacheKey()))return;verts+=u.count;let mine=0,other=0;for(let i=0;i<u.count;i++){const k=cls(u.getY(i),u.getX(i));if(!k){if(u.getX(i))other++;continue;}if(k==='?'){strange++;const q=o.name.slice(0,24)+' '+(o.material.name||'')+' '+Math.round(u.getY(i));odd.set(q,(odd.get(q)||0)+1);}n[k]=(n[k]||0)+1;if(/^wall/.test(k)&&u.getX(i)<-1&&u.getX(i)>-500)/* down to -.94: the strip behind the cornice itself */{above++;const q=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v)).join(' ');high.set(q,(high.get(q)||0)+1);}
   if(k==='crown'){const c=g.getAttribute('color'),R=c.getX(i),G=c.getY(i),B=c.getZ(i);if(R>G*1.3)petals++;/* what the first version did: a pink cluster pulled .6 to the crown's mean of pink and green */if(R*.4+.18>(G*.4+.24)*1.3&&R>G*1.3)dull++;}if(/^(cloth|glow|lantern|sway)/.test(k))other++;else if(!/^(crown|frond)/.test(k))mine++;if(/wall|trim|glass|crown|frond/.test(k)){v3.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);M.push([v3.x,v3.y,v3.z,k]);}}if(mine&&!other)bytes+=u.count*8;});
 assert.equal(strange,0,strange+' marks outside every class: '+[...odd].sort((a,b)=>b[1]-a[1]).slice(0,14).map(x=>x.join(' x')).join(' | '));
 console.log('  pink blossom: '+petals+' corners, '+dull+' if mixed with green');
 assert.equal(above,0,above+' wall corners above the top of their own wall (they came out blue): '+[...high].slice(0,8).map(x=>x[0]).join(' | '));
 assert(petals>PETALS*.9,petals+' corners of pink blossom, '+PETALS+' on Dec 25 2026: blossom keeps its pink');assert(dull<PETALS*.9,'the check bites: blossom mixed with the green of its crown is found ('+dull+')');
 const cells=new Map(),key=(x,z)=>Math.floor(x/8)+':'+Math.floor(z/8);for(const m of M){const k=key(m[0],m[2]);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(m);}
 const count=(x,z,hw,hd,re,skip)=>{let c=0;for(let i=Math.floor((x-hw)/8);i<=Math.floor((x+hw)/8);i++)for(let j=Math.floor((z-hd)/8);j<=Math.floor((z+hd)/8);j++)for(const m of cells.get(i+':'+j)||[])if(Math.abs(m[0]-x)<=hw&&Math.abs(m[2]-z)<=hd&&re.test(m[3])&&!(skip&&skip(m)))c++;return c;};
 const houses=[...w.buildings]/* the island's own realm */,missing=skip=>houses.filter(b=>count(b.x,b.z,b.w/2+.7,b.d/2+.7,/wall/,skip)<8||count(b.x,b.z,b.w/2+.7,b.d/2+.7,/wall|trim/,skip)<100).map(b=>b.name);
 assert.deepEqual(missing(),[],'buildings without light on their walls');const b0=w.buildings.find(b=>b.name==='BAKERY')||w.buildings[0];
 assert.deepEqual(missing(m=>Math.abs(m[0]-b0.x)<=b0.w/2+.7&&Math.abs(m[2]-b0.z)<=b0.d/2+.7),houses.filter(b=>Math.abs(b.x-b0.x)<.1&&Math.abs(b.z-b0.z)<.1).map(b=>b.name),'the check bites: a house without marks is found');
 const others=[...A.PLACES.map(p=>[p.id,count(p.x,p.z,p.w+1,p.d+1,/wall|trim/)]),...w.assets.filter(a=>a.kind==='hut').map((a,i)=>['cay hut '+(i+1),count(a.x,a.z,4,4,/wall|trim/)])];for(const [id,c] of others)assert(c>=24,id+': '+c+' marked corners');
 const green=w.assets.filter(a=>/^(tree|palm|small-tree|fruit-tree)$/.test(a.kind)),none=green.filter(a=>count(a.x,a.z,3.4,3.4,/crown|frond/)<18),paddle=a=>a.visualW===4.5&&a.x>440||a.kind==='fruit-tree'/* bananas and papayas: flat paddle leaves, no crown */,bare=none.filter(a=>!paddle(a)),paddles=none.length-bare.length;
console.log('  marks: '+Object.entries(n).sort((a,b)=>b[1]-a[1]).map(([k,c])=>k+' '+c).join(', '));if(bare.length)console.log('  bare: '+bare.slice(0,12).map(a=>a.kind+' '+a.x.toFixed(0)+','+a.z.toFixed(0)).join(' | '));
 assert.equal(bare.length,0,bare.length+' of '+green.length+' trees and palms have no light in their leaves');assert(paddles<=28/* 27 until Dec 29 2026: one stands by a palm whose fronds counted for it; the new crown is smaller there */,paddles+' banana and papaya plants without it: 28 at most');
 assert(bytes<6e6,'uv bytes for the marks: '+bytes);
 console.log(`ok 3 ${w.buildings.length} of ${w.buildings.length} buildings, ${others.length} of ${others.length} other places, ${green.length-paddles} of ${green.length} trees and palms (the other ${paddles}: bananas and papayas, flat paddle leaves); uv slots used by the marks alone ${(bytes/1e6).toFixed(2)} MB of ${(verts*8/1e6).toFixed(1)} MB`);process.exit(0);})().catch(e=>{console.error(e.message||e);process.exit(1);});
