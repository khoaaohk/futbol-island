// Flowers and tufts stand on the grass (Dec 30 2026, owner: "do an audit and move these flowers to the grass and not on the walkway and gutter
// area"). The real island is built; under every tuft, every triangle of every flower and every tuft along a pavement (with its leaves) the ground
// that is DRAWN there is looked up with a ray: paving, asphalt, kerb and deck are faults. LIST=1 prints each fault, AUDIT=1 the other plants.
const assert=require('node:assert/strict'),{groundWorld}=require('./lib/ground-world.cjs'),{drawnRays}=require('./lib/drawn-rays.cjs');
(async()=>{
 const W=await groundWorld('?look=comic&lag_stadium2=1'),{T,L,scene,world}=W,D=L('lib/town/townDepth.ts');let town;scene.traverse(o=>{if(o.userData.comicRoads)town=o;});
 const R=drawnRays(T,scene,o=>/^decals|shadow|sky|cloud|pool|glow|grounding/i.test((o.name||'')+(o.parent?.name||''))),col=new T.Color(),f=new T.Color();
 /** paving's colours are grey; lawn, sand and earth are not. A thing standing over the plant (more than .3 m up) is not its ground */
 const paved=(x,y,z)=>{const g=D.groundAt(x,z);if(g&&g.sort!=='lawn')return 'street: '+g.sort;const h=R.ray([x,y+.3,z],[0,-1,0],1.5);if(!h||h.n[1]<.7)return '';const m=Array.isArray(h.m.material)?h.m.material[0]:h.m.material,c=h.m.geometry.getAttribute('color');col.copy(m.color);if(c&&m.vertexColors)col.multiply(f.fromBufferAttribute(c,R.triOf(h.k).vert));
  const s=col.clone().convertLinearToSRGB(),a=Math.max(s.r,s.g,s.b),b=Math.min(s.r,s.g,s.b);return s.b>=s.g-.01||a-b<.09&&!(s.g>=a&&s.g-s.b>.03)?'paving #'+col.getHexString():'';};
 const ring=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]],bad={},n={},add=(k,w,x,z)=>{(bad[k]=bad[k]||new Map()).set(x.toFixed(1)+', '+z.toFixed(1),w);};
 const m=new T.Matrix4(),v=new T.Vector3();
 scene.traverse(o=>{if(!o.isInstancedMesh||!/^decals.*(tufts|flowers)$/.test(o.name))return;const k=o.name.replace('decals-','');
  if(/tufts/.test(k)){n[k]=o.count;for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);const e=m.elements,r=.3;for(const [a,b] of ring){const w=paved(e[12]+a*r,e[13],e[14]+b*r);if(w){add(k,w,e[12],e[14]);break;}}}}
  else{const p=o.geometry.getAttribute('position'),ix=o.geometry.index,N=ix?ix.count:p.count;n[k]=N/3;for(let i=0;i<N;i+=3){let x=0,y=1e9,z=0;for(let c=0;c<3;c++){v.fromBufferAttribute(p,ix?ix.getX(i+c):i+c).applyMatrix4(o.matrixWorld);x+=v.x/3;z+=v.z/3;y=Math.min(y,v.y);}const w=paved(x,y,z);if(w)add(k,w,x,z);}}});
 const marks=town.userData.comicRoads.marks.filter(q=>q.kind==='tuft');n['beside the pavements']=marks.length;
 for(const q of marks)for(const [a,b] of ring){const w=paved(q.x+a*.45,-.05,q.z+b*.45);if(w){add('beside the pavements',w,q.x,q.z);break;}}
 // the plan's beds and stepping stones: none of the tufts stands in one
 const lawn=(town.userData.lawnLife?.plan??[]).flatMap(i=>(i.pts??[]).map(([x,z])=>[x,z]));for(const q of marks)for(const [x,z] of lawn)if(Math.hypot(x-q.x,z-q.z)<.6)add('beside the pavements','a stepping stone',q.x,q.z);
 let all=0;for(const k in n){const b=bad[k]?.size??0;all+=b;console.log(k,n[k],/flowers/.test(k)?'triangles':'plants','· off the grass',b);if(process.env.LIST&&b)console.log('  '+[...bad[k]].slice(0,25).map(([p,w])=>p+' '+w).join('\n  '));}
 if(process.env.AUDIT){const c={};for(const a of world.assets){if(!/bush|shrub|flower|plant|hedge|tuft|fern/i.test(a.kind))continue;const g=D.groundAt(a.x,a.z),k=a.kind+' on '+(g?.sort??'other ground');c[k]=(c[k]??0)+1;}console.log(c);
  const p={};for(const i of town.userData.lawnLife.plan){let w='';for(const [a,b] of ring){const s=D.groundAt(i.x+a*.8,i.z+b*.8)?.sort;if(s&&s!=='lawn')w=s;}p[i.k+(w?' PAVED':'')]=(p[i.k+(w?' PAVED':'')]??0)+1;}console.log(p);}
 assert.ok(marks.length>=60,'the tufts beside the pavements were moved, not taken away: '+marks.length);assert.ok(n['main-island-tufts']>=445&&n['coral-cay-tufts']>=295&&n['summit-isle-tufts']>=295);
 assert.equal(all,0,all+' plants stand on paving (LIST=1 names them)');console.log('plants-on-grass ok');
})().catch(e=>{console.error(String(e.stack||e).slice(0,500));process.exit(1);});
