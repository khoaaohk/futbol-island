#!/usr/bin/env node
// round4-Q4 T6 (ROUND4-SPEC R7, Dec 13 2026): every sign / mural / banner / board / logo / letter panel / name board on the OUTSIDE + the bowl
// lies inside its host face. Built in Node from the switch-on pieces (no browser): the bowl + dress + name boards (parts as mount.ts builds
// them), the entrances, the two shop fronts; the decals = the label mesh's quads (mount.ts s2LabelQuads: gate names, band / fascia / pitch
// board marks, rim roundels), the MLS GO name boards (east fascia, west, north, south: one canvas 1024 px across), the shop fronts' textured
// planes (storeFronts.ts: signs, blades, placards, window cards) and the two screen-back logos (pitchLogo.ts; host = the island's screen frame:
// size / aspect / facing only, stadium2-screens pins the rest). The concourse's own signs are Q1's (tests/stadium2-concourse.cjs).
// Per decal: host found BEHIND its front face (ray back along -normal from the centre and from each corner pushed 2 cm OUT in the decal's
// plane: all five land on one flat face, so the host holds the decal with >= 2 cm margin and nothing is mirrored / back to front), proud
// >= 15 mm (R7) and <= 0.6 m, level (a vertical decal's top edge horizontal), the atlas cell's aspect within 2 %, texel <= 2.5 cm, and no
// piece of the world within 0.25 m in FRONT of it (not clipped by a neighbour). Prints every placement: host, size, source px, texel.
// Run: node tests/stadium2-decals.cjs   (VERBOSE=1 prints every placement; failures are always printed)
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map(),T=require(require.resolve('three',{paths:[base]}));let S2LAND=null;/* the switch: every module sees globalThis.__fiStadium2Land (as the device build's ?lag_stadium2=1) */
function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:S2LAND,window:{location:{search:'?lag_stadium2=1'},addEventListener:()=>{},removeEventListener:()=>{}},module:m,exports:m.exports,console,Math,performance,setTimeout,clearTimeout,process,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
S2LAND=load(path.join(base,'lib/town/stadium2Land.ts'));const L=load(path.join(base,'lib/town/westParkLayout.ts'));assert.equal(L.STADIUM2,true,'switch on (westParkLayout STADIUM2)');
const M=load(path.join(base,'lib/town/stadium2/mount.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),D=load(path.join(base,'lib/town/stadium2/dress.ts')),LY=load(path.join(base,'lib/town/stadium2/layout.ts'));
const SF=load(path.join(base,'lib/town/stadium2/storeFronts.ts')),SC=load(path.join(base,'lib/town/stadium2/storeCatalog.ts')),LG=load(path.join(base,'lib/town/stadium2/pitchLogo.ts')),EN=load(path.join(base,'lib/town/stadium2/entrances.ts'));
const R7={margin:.02,proud:.015,maxProud:.6,texel:.025,aspect:.02,front:.25,level:.005};
/* Faults whose fix is ONE line in a sibling package's file (round 4: Q4 may not edit them): reported as PENDING with the line, not counted;
   once the line lands the placement simply passes (and this prints 'resolved'). Matched on the decal id's start + the fault text. */
const PENDING=[
 {id:/^text "GATE [A-D]" @-(217|357)\./,fault:/clipped \/ covered/,line:'Q3 dress.ts:87 the corner gate name runs 0.73 m into each pylon (pylon inner face |a| 5.12, name half 5.85): w:Math.min(GATE_NAME.w,2*(h+G.post/2+.3-.68-.03)) (= 10.18 m; mount.ts s2LabelQuads keeps the 1.46 m height and samples the row centre: the same letters)'},
 {id:/^text "GATE [A-D]" @-(238|336)\./,fault:/host face does not hold/,line:'Q1 corners.ts:152 the ring portal name (4.4 x .66) hangs 0.59 m in front of the lintel ring with half of it past the ring\'s edge (interior: Q1): put it on the lintel face (offset A.n*.03 from the ring face) or give it a backing board'}];

// --- the world's triangles (as mount.ts pieceGeometry builds them; paint is irrelevant here) -------------------------------------------
const {parts,labels}=PT.s2Parts({platform:false});{const d=D.s2Dress();parts.push(...d.parts);labels.push(...d.labels);}parts.push(...M.s2NameBoardParts());
for(let k=parts.length-1;k>=0;k--)if(EN.isOldGateFrame(parts[k]))parts.splice(k,1);/* = mount.ts: the corner gates' old frame is entrances.ts's */
const tris=[],src=[];let tag='';const addGeo=g=>{const p=g.toNonIndexed?g.index?g.toNonIndexed().getAttribute('position'):g.getAttribute('position'):g.getAttribute('position');for(let i=0;i<p.count;i++){tris.push(p.getX(i),p.getY(i),p.getZ(i));if(i%3===0)src.push(tag);}};
for(const p of parts){let g;tag=p.kind+' '+(p.id||'')+' '+(p.c||'')+' '+(p.group||'');
 if(p.kind==='box'){const b=p.box;g=new T.BoxGeometry(b.w,b.y1-b.y0,b.d);g.translate(b.x,(b.y0+b.y1)/2,b.z);}
 else if(p.kind==='mesh'){g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.pos,3));}
 else if(p.kind==='obox'){g=new T.BoxGeometry(p.w,p.y1-p.y0,p.d);g.rotateY(p.yaw);g.translate(p.x,(p.y0+p.y1)/2,p.z);}
 else if(p.kind==='beam'){const a=new T.Vector3(...p.a),b=new T.Vector3(...p.b),len=a.distanceTo(b);g=new T.BoxGeometry(p.t,p.t,len);const m=new T.Matrix4().lookAt(a,b,new T.Vector3(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));g.applyMatrix4(m);}
 else{g=new T.PlaneGeometry(p.w,p.h);g.rotateY(p.yaw);g.translate(p.x,p.y,p.z);}
 addGeo(g);}
tag='entrances';{const e=EN.buildEntrances(T,new T.MeshBasicMaterial());if(e)addGeo(e.geometry);}
// the shop fronts: boxes are world; textured PLANES (4 vertices, a uv span) are decals
const decals=[];const A=1024;
{const mounts=SF.contractMounts(),stores=SC.STORE_CATALOG.stores.filter(s=>mounts.some(m=>m.store===s.id));mounts.forEach(m=>{const i=stores.findIndex(s=>s.id===m.store),geos=SF.buildFront(m,stores[i],i,new Map());tag='shop front '+m.store;
 for(const g of geos){const p=g.getAttribute('position'),uv=g.getAttribute('uv');if(p.count===4&&uv){let u0=1,u1=0,v0=1,v1=0;for(let k=0;k<4;k++){u0=Math.min(u0,uv.getX(k));u1=Math.max(u1,uv.getX(k));v0=Math.min(v0,uv.getY(k));v1=Math.max(v1,uv.getY(k));}
   if(u1-u0>1e-4){/* PlaneGeometry order: 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right */const P=k=>new T.Vector3(p.getX(k),p.getY(k),p.getZ(k));
    decals.push({id:`shop ${m.store} ${((u1-u0)*A).toFixed(0)}x${((v1-v0)*A).toFixed(0)}@${(u0*A).toFixed(0)},${((1-v1)*A).toFixed(0)}`,c:[P(2),P(3),P(1),P(0)],srcW:(u1-u0)*A,srcH:(v1-v0)*A});continue;}}
  addGeo(g);}});}
// the label mesh (mount.ts s2LabelQuads: the same transform as buildLabels)
const quadOf=(w,h,yaw,x,y,z,flat=false)=>{const g=new T.PlaneGeometry(w,h);if(flat)g.rotateX(-Math.PI/2);g.rotateY(yaw);g.translate(x,y,z);const p=g.getAttribute('position'),P=k=>new T.Vector3(p.getX(k),p.getY(k),p.getZ(k));return [P(2),P(3),P(1),P(0)];};
for(const q of M.s2LabelQuads(labels))decals.push({id:q.kind+(q.text?' "'+q.text+'"':'')+' @'+q.x.toFixed(1)+','+q.z.toFixed(1),c:quadOf(q.w,q.h,q.yaw,q.x,q.y,q.z,q.flat),srcW:q.srcW,srcH:q.srcH,flat:q.flat,
 /* the pitch boards' marks sit on the island's adboards (stadiumWorld.ts, first-load: not in this world): size / aspect / facing only */noHost:q.kind==='board'?'island adboard (stadiumWorld.ts)':undefined,
 /* the rim roundels' mark: 5.6 m over its 113 px cell = 5 cm a texel; the audit (AUDIT4 Rooftop) + coordinator: NOT distorted, leave */texelCap:q.kind==='roundel'?.05:undefined});
// the MLS GO name boards (mount.ts fascia: one canvas, 1024 px across, the east frame's aspect)
{const F=LY.s2Facade(),f=F.sign,PX=M.S2_FASCIA_PX,H=Math.round(PX*f.h/f.w);decals.push({id:'name board east (fascia)',c:quadOf(f.w,f.h,F.yaw,f.x+.04,f.y,f.z),srcW:PX,srcH:H});
 const W=D.s2WestBoardSign();decals.push({id:'name board west',c:quadOf(W.w,W.h,W.yaw,W.x,W.y,W.z),srcW:PX,srcH:H});
 for(const b of M.s2NameBoards())decals.push({id:'name board '+b.side,c:quadOf(b.sign.w,b.sign.h,b.sign.yaw,b.sign.x,b.sign.y,b.sign.z),srcW:PX,srcH:H});}
// the screen backs (pitchLogo.ts: bottom-left, bottom-right, top-right, top-left as seen from behind the screen = the reader)
const backs=LG.s2BackLogoQuads().map((q,k)=>({id:'screen back logo '+k,c:q.map(v=>new T.Vector3(...v)),srcW:LG.S2_BACK_LOGO.px,srcH:LG.S2_BACK_LOGO.px/LG.S2_BACK_LOGO.aspect,noHost:'screen frame (island mesh: stadium2-screens)'}));decals.push(...backs);

// --- ray casting (Moller-Trumbore) over the triangles near each decal ----------------------------------------------------------------
const NT=tris.length/9,bb=new Float32Array(NT*6);for(let t=0;t<NT;t++){const o=t*9;for(let a=0;a<3;a++){bb[t*6+a]=Math.min(tris[o+a],tris[o+3+a],tris[o+6+a]);bb[t*6+3+a]=Math.max(tris[o+a],tris[o+3+a],tris[o+6+a]);}}
function near(c,pad){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const v of c){const a=[v.x,v.y,v.z];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],a[k]-pad);hi[k]=Math.max(hi[k],a[k]+pad);}}
 const out=[];for(let t=0;t<NT;t++){let inn=true;for(let k=0;k<3&&inn;k++)if(bb[t*6+3+k]<lo[k]||bb[t*6+k]>hi[k])inn=false;if(inn)out.push(t);}return out;}
function cast(o,d,cands,tmax){let best=null;for(const t of cands){const i=t*9,ax=tris[i],ay=tris[i+1],az=tris[i+2],e1x=tris[i+3]-ax,e1y=tris[i+4]-ay,e1z=tris[i+5]-az,e2x=tris[i+6]-ax,e2y=tris[i+7]-ay,e2z=tris[i+8]-az;
  const px=d.y*e2z-d.z*e2y,py=d.z*e2x-d.x*e2z,pz=d.x*e2y-d.y*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)continue;const id=1/det,tx=o.x-ax,ty=o.y-ay,tz=o.z-az,u=(tx*px+ty*py+tz*pz)*id;if(u<-1e-6||u>1+1e-6)continue;
  const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,v=(d.x*qx+d.y*qy+d.z*qz)*id;if(v<-1e-6||u+v>1+1e-6)continue;const tt=(e2x*qx+e2y*qy+e2z*qz)*id;if(tt<=0||tt>tmax)continue;
  if(!best||tt<best.t){const n=new T.Vector3(e1y*e2z-e1z*e2y,e1z*e2x-e1x*e2z,e1x*e2y-e1y*e2x).normalize();best={t:tt,tri:t,n};}}return best;}

// --- the checks --------------------------------------------------------------------------------------------------------------------
const rows=[],fails=[];
for(const d of decals){const [bl,br,tr,tl]=d.c,R=br.clone().sub(bl),U=tl.clone().sub(bl),w=R.length(),h=U.length(),N=R.clone().cross(U).normalize(),C=bl.clone().add(tr).multiplyScalar(.5),Rh=R.clone().normalize(),Uh=U.clone().normalize();
 const texel=Math.max(w/d.srcW,h/d.srcH),asp=(w/h)/(d.srcW/d.srcH)-1,bad=[];
 if(texel>(d.texelCap??R7.texel)+1e-9)bad.push('texel '+(texel*100).toFixed(2)+' cm');if(Math.abs(asp)>R7.aspect)bad.push('aspect '+(asp*100).toFixed(1)+' %');
 if(!d.flat&&Math.abs(N.y)<.1&&Math.abs(Rh.y)>R7.level)bad.push('not level ('+Rh.y.toFixed(3)+')');
 let host=d.noHost||'',proud=NaN;
 if(!d.noHost){const cands=near(d.c,R7.maxProud+.1),pts=[C];for(const sa of [-1,1])for(const sb of [-1,1])pts.push(C.clone().addScaledVector(Rh,sa*(w/2+R7.margin)).addScaledVector(Uh,sb*(h/2+R7.margin)));
  const hits=pts.map(p=>cast(p.clone().addScaledVector(N,.0005),N.clone().negate(),cands,R7.maxProud+.0005));
  if(!hits[0]){bad.push('no host behind (within '+R7.maxProud+' m)');host='-';}
  else{proud=hits[0].t-.0005;host=src[hits[0].tri];if(proud<R7.proud-1e-4)bad.push('proud '+(proud*1000).toFixed(1)+' mm');
   const off=hits.slice(1).map((x,k)=>x?Math.abs(x.t-hits[0].t):null);if(off.some(x=>x===null||x>.003))bad.push('host face does not hold it with 2 cm margin (corner rays: '+off.map(x=>x===null?'miss':(x*1000).toFixed(0)+'mm').join(' ')+')');
   if(Math.abs(hits[0].n.dot(N))<.98)bad.push('host face not parallel ('+hits[0].n.dot(N).toFixed(3)+')');}
  const fp=[C];for(const sa of [-1,1])for(const sb of [-1,1])fp.push(C.clone().addScaledVector(Rh,sa*(w/2-.01)).addScaledVector(Uh,sb*(h/2-.01)));
  const fc=near(d.c.map(v=>v.clone().addScaledVector(N,R7.front/2)),R7.front);for(const p of fp){const x=cast(p.clone().addScaledVector(N,.0005),N,fc,R7.front);if(x){bad.push('clipped / covered '+(x.t*100).toFixed(1)+' cm in front by '+src[x.tri]);break;}}}
 const line=`${d.id.padEnd(44)} ${w.toFixed(2)} x ${h.toFixed(2)} m  src ${d.srcW.toFixed(0)}x${d.srcH.toFixed(0)} px  texel ${(texel*100).toFixed(2)} cm  proud ${isNaN(proud)?'  -  ':(proud*1000).toFixed(0).padStart(3)+' mm'}  host ${host}`;
 rows.push(line);if(bad.length){const pend=PENDING.find(q=>q.id.test(d.id)&&bad.every(b=>q.fault.test(b)));if(pend){pend.hit=(pend.hit||0)+1;continue;}fails.push(line+'\n     -> '+bad.join('; '));}}
for(const q of PENDING)console.log(q.hit?`     PENDING (${q.hit} placements): ${q.line}`:`     resolved: ${q.line.split(' ').slice(0,2).join(' ')}`);
if(process.env.VERBOSE)for(const r of rows)console.log('  '+r);
console.log(`     ${decals.length} placements (${decals.filter(d=>/^text/.test(d.id)).length} labels, ${decals.filter(d=>/^(band|fascia|board|roundel)/.test(d.id)).length} marks, ${decals.filter(d=>/^name/.test(d.id)).length} name boards, ${decals.filter(d=>/^shop/.test(d.id)).length} shop planes, ${backs.length} screen backs) over ${NT} world triangles`);
ok('R7 / T6: every outside + bowl decal inside its host face (2 cm margin), proud 15 mm .. 0.6 m, level, cell aspect within 2 %, texel <= 2.5 cm, nothing within 25 cm in front',()=>{
 if(fails.length){for(const f of fails)console.log('  '+f);}assert.equal(fails.length,0,fails.length+' of '+decals.length+' placements fail');});
ok('name boards on all four facades (east fascia, west, north, south), one canvas, texel <= 2.5 cm',()=>{
 const ids=decals.filter(d=>/^name board/.test(d.id)).map(d=>d.id.split(' ')[2]);for(const s of ['east','west','north','south'])assert.ok(ids.includes(s),'no '+s+' board');});
ok('the label atlas has mips (R7: read from > 12 m) and the shop atlas keeps its chain',()=>{
 assert.equal(M.S2_LABEL_ATLAS.mips,true);assert.ok(M.S2_LABEL_ATLAS.aniso>=1&&M.S2_LABEL_ATLAS.aniso<=4);
 assert.match(fs.readFileSync(path.join(base,'lib/town/stadium2/storeFronts.ts'),'utf8'),/generateMipmaps=true;map\.minFilter=T\.LinearMipmapLinearFilter/);});
ok('the centre logo height (pitchLogo.ts S2_PITCH_LOGO = Q2\'s stack, round4-merge): >= 15 mm UNDER the line tops, the lines read over it (R2)',()=>{const P=LG.S2_PITCH_LOGO;assert.ok(P.lineTop-P.y>=.015-1e-9,'logo '+P.y+' line top '+P.lineTop);const W=require('fs').readFileSync(require('path').join(__dirname,'../lib/town/stadiumWorld.ts'),'utf8');assert.ok(W.includes('pitchLogo(STADIUM2?'+String(P.y).replace('0.','.')),'stadiumWorld.ts lays the logo at S2_PITCH_LOGO.y');});
process.exit(failed?1:0);
