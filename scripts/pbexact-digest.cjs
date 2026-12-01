// Per-chunk digest of the merged island (`island-chunk-…` meshes, merge order), shared by the bake (Node) and the browser dump
// (scripts/pbexact-dump.cjs injects digestScene's source into the page). Same code both sides, so a digest equal means the bytes
// are equal. fnv1a-32 over each attribute's raw bytes and the index; draw range; userData numbers; pieces starts / kinds.
'use strict';
function digestScene(scene){
 const fnv=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let h=0x811c9dc5;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0')+':'+u.length;};
 const fnvStr=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);};
 const out=[];scene.traverse(o=>{if(!o.isMesh||!o.name||o.name.indexOf('island-chunk-')!==0)return;const g=o.geometry,attrs={};
  for(const k of Object.keys(g.attributes).sort()){const a=g.attributes[k];attrs[k]=a.array?fnv(a.array):'freed';}
  const ud={};for(const k of Object.keys(o.userData).sort()){const v=o.userData[k];if(typeof v==='number'||typeof v==='boolean')ud[k]=v;}
  const p=o.userData.pieces||{};const starts=p.starts?Array.from(p.starts):[],kinds=p.kinds?Array.from(p.kinds):[];
  out.push({i:o.userData.mergeIndex,tag:o.name.slice(13).replace(o.material.uuid+':',''),mat:o.material.name||o.material.type,count:g.attributes.position?g.attributes.position.count:0,
   icount:g.index?g.index.count:0,attrs,index:g.index?(g.index.array?fnv(g.index.array):'freed'):null,draw:[g.drawRange.start,g.drawRange.count===Infinity?-1:g.drawRange.count],
   groups:g.groups.length,ud,pieces:{n:starts.length,starts:fnvStr(starts.join(',')),kinds:fnvStr(kinds.join(','))},cast:!!o.castShadow,_starts:starts,_kinds:kinds});});
 out.sort((a,b)=>a.i-b.i);return out;}
// userData flags the RUNTIME sets on chunks (renderer view / shadow culling), not the build: never compared.
const RUNTIME_UD=new Set(['viewGated','shadowCulled']);
// compact form for the committed fixture: [i, tag, count, icount, attrs 'name=hash;…', index, pieces.n, pieces.starts, pieces.kinds, ud JSON]
function compact(d){return d.map(c=>[c.i,c.tag,c.count,c.icount,Object.keys(c.attrs).map(k=>k+'='+c.attrs[k]).join(';'),c.index,c.pieces.n,c.pieces.starts,c.pieces.kinds,JSON.stringify(Object.fromEntries(Object.entries(c.ud).filter(([k])=>!RUNTIME_UD.has(k))))]);}
function uncompact(rows){return rows.map(r=>({i:r[0],tag:r[1],count:r[2],icount:r[3],attrs:Object.fromEntries(r[4].split(';').map(x=>x.split('='))),index:r[5],pieces:{n:r[6],starts:r[7],kinds:r[8]},ud:JSON.parse(r[9]),draw:[0,-1]}));}
// Compare two digest lists; returns {mismatches, lines}. opts.draw=false ignores draw ranges (some are set per frame by the camera).
function compareDigests(a,b,opts={}){const lines=[];let mism=0;const byI=new Map(b.map(c=>[c.i,c]));
 if(a.length!==b.length)lines.push(`chunk count ${a.length} vs ${b.length}`);
 for(const x of a){const y=byI.get(x.i);if(!y){mism++;lines.push(`#${x.i} ${x.tag}: missing on the other side`);continue;}const d=[];
  if(x.tag!==y.tag)d.push(`tag ${x.tag}/${y.tag}`);if(x.count!==y.count)d.push(`count ${x.count}/${y.count}`);if(x.icount!==y.icount)d.push(`icount ${x.icount}/${y.icount}`);
  for(const k of new Set([...Object.keys(x.attrs),...Object.keys(y.attrs)]))if(x.attrs[k]!==y.attrs[k])d.push(`attr ${k}`);
  if(x.index!==y.index)d.push('index');if(opts.draw!==false&&(x.draw[0]!==y.draw[0]||x.draw[1]!==y.draw[1]))d.push(`draw ${x.draw}/${y.draw}`);
  if(x.pieces.starts!==y.pieces.starts||x.pieces.kinds!==y.pieces.kinds)d.push(`pieces ${x.pieces.n}/${y.pieces.n}`);
  for(const k of new Set([...Object.keys(x.ud),...Object.keys(y.ud)]))if(!RUNTIME_UD.has(k)&&x.ud[k]!==y.ud[k])d.push(`ud.${k} ${x.ud[k]}/${y.ud[k]}`);
  if(d.length){mism++;lines.push(`#${x.i} ${x.tag}: ${d.join(', ')}`);}}
 if(b.length>a.length)mism+=b.length-a.length;
 return {mismatches:mism,lines};}
// Piece-level detail for a few chunks (debugging a difference): per piece its kind, vertex start / count, first vertex and a hash
// of each attribute's slice.
function pieceDetail(scene,want){
 const fnv=(a,from,to)=>{let h=0x811c9dc5;for(let i=from;i<to;i++){const v=a[i];h^=(v*1e4)|0;h=Math.imul(h,16777619);}return (h>>>0).toString(16);};
 const out={};scene.traverse(o=>{if(!o.isMesh||!o.name||o.name.indexOf('island-chunk-')!==0||want.indexOf(o.userData.mergeIndex)<0)return;const g=o.geometry,p=o.userData.pieces||{},st=p.starts||[],n=g.attributes.position.count;
  const rows=[];for(let k=0;k<st.length;k++){const a=st[k],b=k+1<st.length?st[k+1]:n,row={k,kind:p.kinds[k],a,c:b-a};const pos=g.attributes.position.array;row.v0=[pos[a*3],pos[a*3+1],pos[a*3+2]].map(x=>+x.toFixed(3));
   for(const name of Object.keys(g.attributes)){const at=g.attributes[name];row[name]=fnv(at.array,a*at.itemSize,b*at.itemSize);}rows.push(row);}
  out[o.userData.mergeIndex]={tag:o.name.slice(13).replace(o.material.uuid+':',''),rows};});return out;}
// Raw attribute slices of chosen pieces ('chunk:piece'), for measuring a difference's size.
function rawSlices(scene,list){const want=list.map(s=>s.split(':').map(Number)),out={};
 scene.traverse(o=>{if(!o.isMesh||!o.name||o.name.indexOf('island-chunk-')!==0)return;const i=o.userData.mergeIndex;for(const [c,k] of want){if(c!==i)continue;
  const g=o.geometry,st=o.userData.pieces.starts,a=st[k],b=k+1<st.length?st[k+1]:g.attributes.position.count,r={};
  for(const name of Object.keys(g.attributes)){const at=g.attributes[name];r[name]=Array.from(at.array.slice(a*at.itemSize,b*at.itemSize));}out[c+':'+k]=r;}});return out;}
module.exports={compact,uncompact,RUNTIME_UD,digestScene,compareDigests,pieceDetail,rawSlices};
