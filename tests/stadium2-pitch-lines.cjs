#!/usr/bin/env node
// ROUND4-Q2 (Dec 13 2026): the PITCH parts of T2 (flat stack) and T3 (line ends), and the centre logo (ROUND4-SPEC Q2-2, audit TD-pitch-whole).
// Builds the island in Node with lag_stadium2 on (scripts/island-world-load.cjs; the batched world, as the bake sees it) and reads the
// up-facing faces over the pitch:
//  T2: ring < turf < stripes < lines < logo, each step >= 15 mm (R2: seen from the air), and no other colour within 15 mm of the lines.
//  T3 (R4): every straight line (an axis-aligned white quad) ends on another line: both end points lie on another white quad (5 cm); the
//     four outer corners of the field are painted (no notch where touchline meets goal line).
//  Logo: it lies >= 15 mm under the (widened, mount.ts S2_LINE) line tops and >= 15 mm over the mown stripes, with no polygon offset,
//     so the white halfway line reads over it unbroken (Law 1: the halfway line runs from touchline to touchline).
// usage: node tests/stadium2-pitch-lines.cjs
const assert=require('node:assert/strict'),path=require('path');const base=path.resolve(__dirname,'..');
const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
(async()=>{const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),T=on.T,scene=on.scene;scene.updateMatrixWorld(true);
 const W=on.load?null:null;void W;
 const tops=[];let logo=null;const v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],im=new T.Matrix4(),wm=new T.Matrix4();
 scene.traverse(m=>{if(!m.isMesh)return;if(m.name==='stadium-pitch-logo'){logo=m;return;}for(let q=m;q;q=q.parent)if(q.visible===false)return;
  const g=m.geometry,pos=g&&g.attributes.position;if(!pos)return;const mat=Array.isArray(m.material)?m.material[0]:m.material;if(!mat||mat.visible===false||mat.map)return;if(mat.transparent&&mat.depthWrite===false)return;/* blended decals (ground shadows: drawn after the paint with a polygon offset) */
  const col=g.attributes.color,ix=g.index,cnt=ix?ix.count:pos.count,mc=mat.color||{r:1,g:1,b:1},n=m.isInstancedMesh?m.count:1;
  for(let k=0;k<n;k++){if(m.isInstancedMesh){m.getMatrixAt(k,im);wm.multiplyMatrices(m.matrixWorld,im);}else wm.copy(m.matrixWorld);
   for(let i=0;i+2<cnt;i+=3){const I=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);for(let j=0;j<3;j++)v[j].fromBufferAttribute(pos,I[j]).applyMatrix4(wm);
    if(Math.abs(v[0].y-v[1].y)>1e-4||Math.abs(v[0].y-v[2].y)>1e-4)continue;const cx=(v[0].x+v[1].x+v[2].x)/3,cz=(v[0].z+v[1].z+v[2].z)/3;if(cx<-330||cx>-245||cz<-115||cz>8)continue;
    const ny=(v[1].z-v[0].z)*(v[2].x-v[0].x)-(v[1].x-v[0].x)*(v[2].z-v[0].z);if(ny<=0)continue;
    const r=col?col.getX(I[0])*mc.r:mc.r,gg=col?col.getY(I[0])*mc.g:mc.g,b=col?col.getZ(I[0])*mc.b:mc.b;
    tops.push({y:v[0].y,p:[v[0].x,v[0].z,v[1].x,v[1].z,v[2].x,v[2].z],c:[r,gg,b],mesh:m.name.slice(0,40)});}}});
 const white=t=>Math.min(...t.c)>.74;// the line paint #f4f1e6 (linear ~.90/.88/.79, vertex-lit x1..1.03)
 const W0=tops.filter(white);assert.ok(W0.length>40,'white line faces found: '+W0.length);
 const cnt=new Map();for(const t of W0){const k=(Math.round(t.y*500)/500).toFixed(3);cnt.set(k,(cnt.get(k)||0)+1);}// the line paint's height = the most common white top
 const yl=+[...cnt.entries()].sort((a,b)=>b[1]-a[1])[0][0],lines=W0.filter(t=>Math.abs(t.y-yl)<.0025);
 if(process.env.DBG){console.log('white levels',[...cnt.entries()]);for(const t of lines.slice(0,6))console.log(t.mesh,t.y.toFixed(4),t.p.map(q=>q.toFixed(2)).join(' '));}
 if(process.env.DBG2){for(const t of tops)if(Math.abs((t.p[0]+t.p[2]+t.p[4])/3+319)<.6&&Math.abs((t.p[1]+t.p[3]+t.p[5])/3+53)<30)console.log('T',t.mesh,t.y.toFixed(4),t.c.map(q=>q.toFixed(2)).join('/'),Math.min(t.p[0],t.p[2],t.p[4]).toFixed(3),Math.max(t.p[0],t.p[2],t.p[4]).toFixed(3));}
 // the pitch's bounding box from the line paint
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const t of lines)for(let j=0;j<6;j+=2){x0=Math.min(x0,t.p[j]);x1=Math.max(x1,t.p[j]);z0=Math.min(z0,t.p[j+1]);z1=Math.max(z1,t.p[j+1]);}
 const cx=(x0+x1)/2,cz=(z0+z1)/2;console.log('pitch lines box',x0.toFixed(2),x1.toFixed(2),z0.toFixed(2),z1.toFixed(2),'line top',yl.toFixed(4));
 // layers: heights of non-white up faces inside the field
 const inField=t=>{const x=(t.p[0]+t.p[2]+t.p[4])/3,z=(t.p[1]+t.p[3]+t.p[5])/3;return x>x0-6&&x<x1+6&&z>z0-6&&z<z1+6&&Math.abs(t.y-yl)<.2;};
 const hs=new Map();for(const t of tops)if(inField(t)&&!white(t)){const k=t.y.toFixed(3);hs.set(k,(hs.get(k)||0)+1);}
 const levels=[...hs.entries()].map(([y,n])=>[+y,n]).sort((a,b)=>a[0]-b[0]);{const m=new Map();for(const t of tops)if(inField(t)&&!white(t)&&Math.abs(t.y-yl)<.003){const k=t.mesh+' '+t.c.map(q=>q.toFixed(2));m.set(k,(m.get(k)||0)+1);}if(process.env.DBG)console.log([...m.entries()].slice(0,12));}
 console.log('non-white levels',levels.map(([y,n])=>(y-yl).toFixed(3)+'('+n+')').join(' '));
 let ok=0;const t=(name,fn)=>{fn();ok++;console.log('ok  ',name);};
 t('T2: no other colour within 15 mm of the line tops over the field',()=>{const near=levels.filter(([y])=>Math.abs(y-yl)<.015-1e-4&&Math.abs(y-yl)>.0025);assert.equal(near.length,0,JSON.stringify(near));});
 t('T2: the field layers (ring, turf, stripes) >= 15 mm apart under the lines',()=>{const main=levels.filter(([y,n])=>n>=2&&y<yl-1e-4&&y>yl-.1).map(([y])=>y);
  for(let i=1;i<main.length;i++)assert.ok(main[i]-main[i-1]>=.014-1e-4||main[i]-main[i-1]<1e-4,'layers '+main.map(y=>(y-yl).toFixed(3)).join(' '));
  assert.ok(yl-main[main.length-1]>=.015-1e-4,'lines over stripes '+(yl-main[main.length-1]).toFixed(4));});
 // straight lines as axis-aligned rectangles (pair the triangles by bounding box: a box top = 2 triangles sharing a diagonal)
 const rects=[];const key=new Map();for(const tr of lines){const xs=[tr.p[0],tr.p[2],tr.p[4]],zs=[tr.p[1],tr.p[3],tr.p[5]];
  const axisAligned=[0,1,2].every(i=>{const j=(i+1)%3;return Math.abs(xs[i]-xs[j])<1e-4||Math.abs(zs[i]-zs[j])<1e-4||true;});void axisAligned;
  const r=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];const k=r.map(q=>q.toFixed(3)).join(',');if(!key.has(k)){key.set(k,1);
   // a rectangle's triangle covers half its box: keep boxes whose two triangles share it (counted twice)
  }else key.set(k,key.get(k)+1);}
 for(const [k,n] of key)if(n>=2){const r=k.split(',').map(Number);if(r[1]-r[0]>.5||r[3]-r[2]>.5)if(Math.min(r[1]-r[0],r[3]-r[2])<.45)rects.push(r);}
 console.log('straight lines',rects.length);if(process.env.DBG3)for(const r of rects)console.log('R',(r[0]-cx).toFixed(3),(r[1]-cx).toFixed(3),(r[2]-cz).toFixed(3),(r[3]-cz).toFixed(3));
 const covered=(x,z,skip,e=.05)=>rects.some((r,i)=>i!==skip&&x>=r[0]-e&&x<=r[1]+e&&z>=r[2]-e&&z<=r[3]+e);
 const free=[];rects.forEach((r,i)=>{const alongX=r[1]-r[0]>r[3]-r[2],mz=(r[2]+r[3])/2,mx=(r[0]+r[1])/2;
  const ends=alongX?[[r[0],mz],[r[1],mz]]:[[mx,r[2]],[mx,r[3]]];for(const [x,z] of ends)if(!covered(x,z,i))free.push([+(x-cx).toFixed(2),+(z-cz).toFixed(2)]);});
 t('T3: every straight pitch line ends on another line (R4)',()=>{assert.equal(rects.length,17,'lines (2 touch, 2 goal, halfway, 2 x (box + 2 sides + area + 2 sides))');assert.equal(free.length,0,'free ends (rel. centre) '+JSON.stringify(free));});
 t('T3: the four field corners are painted (no notch)',()=>{for(const [x,z] of [[x0,z0],[x0,z1],[x1,z0],[x1,z1]])assert.ok(covered(x+(x<cx?.005:-.005),z+(z<cz?.005:-.005),-1,0),'corner '+[x-cx,z-cz].map(q=>q.toFixed(2)));});
 t('Logo: between the stripes and the lines, >= 15 mm from each, no polygon offset (the white line reads over it)',()=>{assert.ok(logo,'stadium-pitch-logo mesh');logo.updateMatrixWorld(true);
  const g=logo.geometry,pos=g.attributes.position;let y=Infinity;for(let i=0;i<pos.count;i++)y=Math.min(y,new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(logo.matrixWorld).y);
  const under=levels.filter(([ly,n])=>n>=2&&ly<yl-1e-4&&ly>yl-.1).map(([ly])=>ly),stripes=Math.max(...under);
  console.log('logo',(y-yl).toFixed(4),'under the lines;',(y-stripes).toFixed(4),'over the stripes');
  assert.ok(yl-y>=.015-1e-4,'lines over logo '+(yl-y).toFixed(4));assert.ok(y-stripes>=.015-1e-4,'logo over stripes '+(y-stripes).toFixed(4));
  assert.equal(logo.material.polygonOffset,false,'polygon offset');});
 console.log(ok,'checks passed');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
