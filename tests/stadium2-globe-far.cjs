#!/usr/bin/env node
// Y7 (Dec 15 2026, owner: "from far away, i should see a faint hologram of the globe"): THE WORLD GLOBE'S FAR VIEW
// (lib/town/stadium2/globe/globeFar.ts + globeView.ts GLOBE_FAR + globe.ts's distance fade + mount.ts). Pins: (1) budget: ONE mesh,
// <= 300 triangles, position + colour only, ONE MeshBasicMaterial with the flags of a program the island already has (vertex colours, fog,
// not tone-mapped, front side, no patch / cache key: +0 programs), no texture / canvas / shader / text; (2) the cross-fade: the real
// globe's shown share + the far view's share = 1 at every distance and every frame of a walk / train ride / teleport through the band
// (never both at full, never neither), the far view at full while no real globe is shown, gone inside the plaza (0 draws), fading out
// before the island's fog; the band inside the real globe's mount range (hysteresis kept); (3) no data while far: globeFar.ts fetches
// nothing and imports neither the globe chunk nor its data / atlas; mount.ts makes it with the bowl's land (before the deferred mount).
// Run: node tests/stadium2-globe-far.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {makeLoader,base}=require('./lib/s2load.cjs');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const load=makeLoader(),PL=load('lib/town/stadium2/globe/placement.ts'),V=load('lib/town/stadium2/globe/globeView.ts'),F=load('lib/town/stadium2/globe/globeFar.ts');
const src=f=>fs.readFileSync(path.join(base,f),'utf8'),code=s=>s.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'');
const G=PL.globePlace(),FAR=V.GLOBE_FAR,FS=code(src('lib/town/stadium2/globe/globeFar.ts'));

ok('budget: one disc, <= 300 triangles, position + colour only; the beam under it; no text',()=>{
 const g=F.globeFarGeo(G.r,G.cy);assert.equal(g.tris,F.GLOBE_FAR_TRIS);assert.ok(g.tris<=300,'tris '+g.tris);
 assert.equal(g.pos.length,g.col.length);assert.ok(g.pos.length/3<=200);for(const i of g.idx)assert.ok(i<g.pos.length/3);
 let maxR=0,minY=0;for(let i=0;i<g.pos.length;i+=3){assert.equal(g.pos[i+2],0,"flat (camera-facing)");if(i<g.pos.length-12)maxR=Math.max(maxR,Math.hypot(g.pos[i],g.pos[i+1]));minY=Math.min(minY,g.pos[i+1]);}
 assert.ok(maxR<=G.r*1.15&&maxR>=G.r,'the sphere\'s size + a soft halo: '+maxR);assert.ok(minY+G.cy<3,'the beam reaches the projector: '+(minY+G.cy));
 for(const v of g.col)assert.ok(v>=0&&v<=1.4,'additive colour in range');
 let land=0,sea=0;for(let i=0;i<g.col.length;i+=3){if(g.col[i+1]>g.col[i+2]*1.05)land++;else sea++;}assert.ok(land>=10&&sea>=land,'a HINT of land: '+land+' / '+sea);
 assert.doesNotMatch(FS,/fillText|canvas|createElement|Texture|ShaderMaterial|RawShaderMaterial|onBeforeCompile|customProgramCacheKey|\bmap:/,'no texture, canvas, text, shader or patch');
});
ok('+0 programs: ONE MeshBasicMaterial with the island\'s existing vertex-colour program flags (fog on, no tone map, front side), one Mesh',()=>{
 assert.equal((FS.match(/new T\.\w*Material\(/g)||[]).length,1);const m=FS.match(/new T\.MeshBasicMaterial\(\{([^}]*)\}\)/);assert.ok(m);
 for(const f of ['vertexColors:true','transparent:true','blending:T.AdditiveBlending','depthWrite:false','fog:true','toneMapped:false'])assert.ok(m[1].includes(f),f);
 assert.doesNotMatch(m[1],/side:|alphaTest|map/);assert.equal((FS.match(/new T\.(Mesh|InstancedMesh|Points|Sprite)\(/g)||[]).length,1);
 assert.match(FS,/mesh\.renderOrder=3;/,'after the real sphere (renderOrder 1, depth-writing): hidden where the sphere is drawn');
});
// the real globe as globe.ts runs it: dF eased toward globeDistFade(d) by globeDistStep (1 s clock); shown share = 1 - max(vF, dF) (vF 0 off the plaza)
function ride(path,{shownAt=0}={}){const out=[];let dF=1,shown=false,prev=null;for(let i=0;i<path.length;i++){const [t,d]=path[i],dt=prev?t-prev[0]:0;
  if(!shown&&t>=shownAt&&d<PL.GLOBE_MOUNT.load+20)shown=true;let near=-1;
  if(shown){const on=d<520,tg=on?V.globeDistFade(d):1,jump=prev&&Math.abs(d-prev[1])>8;dF=jump&&dt>0?tg:V.globeDistStep(dF,tg,dt);near=on?dF:-1;}
  const nearShare=shown&&near>=0?1-near:0,farOp=V.globeFarOpacity(d,near,0,G.r),farShare=farOp/FAR.level;out.push({t,d,nearShare,farShare,fog:1-Math.min(1,Math.max(0,(d-FAR.fog[0])/(FAR.fog[1]-FAR.fog[0])))});prev=[t,d];}return out;}
ok(`cross-fade: band ${FAR.band.join('..')} m, never both at full, never neither (walk, train, jetpack, a late mount, a teleport)`,()=>{
 assert.ok(FAR.band[0]<FAR.band[1]&&FAR.band[1]<=PL.GLOBE_MOUNT.load-20,'the band ends well inside the mount range ('+PL.GLOBE_MOUNT.load+')');
 assert.ok(PL.GLOBE_MOUNT.load<PL.GLOBE_MOUNT.drop,'hysteresis kept');assert.ok(FAR.fog[1]<=500&&FAR.fog[0]>=380,'fades with the far draw');
 for(const [name,v,shownAt] of [['walk',1.6,0],['train',14,0],['jetpack',34,0],['late mount',14,12],['town gate (shown at 105 m)',1.6,(440-105)/1.6],['town gate, running',6,(440-105)/6]]){const p=[];for(let t=0;t<=420/v;t+=1/30)p.push([t,440-v*t]);
  for(const s of ride(p,{shownAt})){if(s.d<G.r+FAR.close)continue;const sum=s.nearShare+s.farShare;
   assert.ok(!(s.nearShare>.999&&s.farShare>.001),name+': both at '+s.d.toFixed(1)+' m');
   if(s.fog>.999)assert.ok(sum>.999,name+': neither / a dip at '+s.d.toFixed(1)+' m ('+s.nearShare.toFixed(3)+' + '+s.farShare.toFixed(3)+')');}}
 // a teleport from the beach to the plaza and back (a cut: set at once)
 const t=ride([[0,320],[1/30,320],[2/30,40],[3/30,40],[4/30,320],[5/30,320]]);for(const s of t)assert.ok(Math.abs(s.nearShare+s.farShare-1)<1e-9||s.d<G.r+FAR.close,'teleport '+JSON.stringify(s));
 // in the plaza with the real globe up: 0 far draws; far away / not mounted: full; far beyond the fog: gone
 assert.equal(V.globeFarOpacity(100,0,0,G.r),0);assert.equal(V.globeFarOpacity(100,-1,0,G.r),FAR.level,'no real globe shown yet: the far view stands in');
 assert.equal(V.globeFarOpacity(G.r+2,-1,0,G.r),0,'never round the camera');assert.equal(V.globeFarOpacity(480,-1,0,G.r),0);
 assert.ok(V.globeFarOpacity(320,-1,1,G.r)>V.globeFarOpacity(320,-1,0,G.r)&&V.globeFarOpacity(320,-1,1,G.r)<=FAR.level*1.25,'slightly brighter at night, no glare');
});
ok('globe.ts: the distance fade rides the same dither uniform (max with the see-through fade) and tells the far view; dispose hands back',()=>{
 const g=code(src('lib/town/stadium2/globe/globe.ts'));assert.match(g,/uni\.uFade\.value=Math\.max\(vF,dF\)/);assert.match(g,/globeFarLink\.near=on\?dF:-1/);
 assert.match(g,/dispose\(\)\{gone=true;globeFarLink\.near=-1;/);assert.match(g,/dF=1/,'starts hidden: eases in when first shown');assert.match(g,/dF=jump&&dt>0\?dt2:globeDistStep\(dF,dt2,dt\);/);
});
ok('no data while far: globeFar.ts fetches nothing, imports neither the globe chunk nor its data / atlas; mount.ts makes it with the land, updates it from the roof hook',()=>{
 assert.doesNotMatch(FS,/fetch\(|\/api\/globe|import\(/);const imps=[...FS.matchAll(/from '([^']+)'/g)].map(m=>m[1]);
 assert.deepEqual(imps.sort(),['../../../graphics/nightLight'/* one flag, no data */,'./globeView','./landMask','./placement','three'].sort());
 const M=code(src('lib/town/stadium2/mount.ts'));assert.match(M,/import \{mountGlobeFar,type GlobeFar\} from '\.\/globe\/globeFar';/);
 /* made on the game's first frame by the roof hook (every frame from the start, whatever the deferred bowl is doing); never in a bake */
 assert.match(M,/roofUpdate\(dt,px,py,pz,cx,cy,cz,reduced\);\(far\?\?=mountGlobeFar\(town\.parent\?\?town\)\)\.update\(cx,cy,cz,STADIUM_NIGHT\.value\);/);
 const hook=M.slice(M.indexOf('roofs.update=(dt,px,py,pz,cx,cy,cz,reduced)=>{'));assert.ok(hook.indexOf('mountGlobeFar')<hook.indexOf('if(!real&&!run.done'),'before the deferred slices of that frame');
 assert.match(M,/far\?\.dispose\(\);far=null;\}\};/);
 assert.match(M,/gd<GLOBE_MOUNT\.load/,'the real globe (and its one stats request) still only within GLOBE_MOUNT.load');
});
ok('the disc faces the camera from every side on its first shown frame (front faces only: a back face draws nothing)',()=>{
 const T=require(require.resolve('three',{paths:[base]})),sc=new T.Scene(),f=F.mountGlobeFar(sc),c=new T.Vector3(),n=new T.Vector3();
 for(const [x,z] of [[140,-207],[112,-12],[136,-106],[-400,-300],[-164,200]]){const y=G.y+G.cy+5;f.update(x,y,z,0);assert.ok(f.mesh.visible,'shown from '+x+','+z);
  f.mesh.updateMatrixWorld(true);n.set(0,0,1).transformDirection(f.mesh.matrixWorld);c.set(x-G.x,0,z-G.z).normalize();assert.ok(n.dot(c)>.999,'faces the camera from '+x+','+z+': '+n.dot(c));}
 assert.equal(sc.children.length,1);f.dispose();assert.equal(sc.children.length,0);
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('all ok');
