#!/usr/bin/env node
// ROUND4-Q2 (Dec 13 2026): T1, BOWL + ROOFTOP scope (ROUND4-SPEC (i) R1 / R2). The switch-on bowl's pieces (stadium2/parts.ts s2Parts: the stands,
// rows, decks, stairs, skybox, rooftop, masts, screen legs; corners.ts pieces are read too because they meet the stands) as triangles, in Node
// (no three.js: boxes, oriented boxes and raw meshes exactly as mount.ts builds them; beams and crowd cards are thin / animated: left out).
// R1: no two faces of different colour, facing the same way, closer than 3 mm, overlapping > 40 cm2, where at least one is a BOWL piece.
// R2: up-facing faces with open sky above (no piece over them): >= 15 mm between different colours; under cover >= 5 mm.
// Skip by RULE only: down-facing faces on the ground datum (they face the earth). The interior (entrances / concourse) and the land / dress have their own scopes.
// Also pins the bowl's triangle budget (<= 24,000).   usage: node tests/stadium2-coplanar-bowl.cjs [--list]
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..');
function graph(){const cache=new Map();let LAND=null;
 function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,
   require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});
  return m.exports;}
 LAND=load(path.join(base,'lib/town/stadium2Land'));return f=>load(path.join(base,'lib/town',f));}
const load=graph(),PT=load('stadium2/parts');
const {parts}=PT.s2Parts({}),PT_BASE=load('stadium2/layout').s2Params().baseY;
const tris=PT?parts.reduce((n,p)=>n+PT.partTris(p),0):0;
// Which pieces are the bowl's (this test's scope) vs a neighbour's (corners.ts: Q1's; read only as the other face of a pair)
const NEIGHBOUR=/^(corner|trench-|tunnel-|wing-|portal-)/;
const T=[];// {p:[9], n:[3], d, c, own, id}
const addTri=(a,b,c,col,own,id)=>{const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const l=Math.hypot(...n);if(l<1e-7)return;n=n.map(v=>v/l);
 T.push({p:[...a,...b,...c],n,d:n[0]*a[0]+n[1]*a[1]+n[2]*a[2],c:col,own,id});};
const boxTris=(cx,cz,w,d,y0,y1,yaw,col,own,id)=>{const cs=Math.cos(yaw),sn=Math.sin(yaw),P=(u,y,v)=>[cx+u*cs+v*sn,y,cz-u*sn+v*cs],hw=w/2,hd=d/2;
 const v=[P(-hw,y0,-hd),P(hw,y0,-hd),P(hw,y0,hd),P(-hw,y0,hd),P(-hw,y1,-hd),P(hw,y1,-hd),P(hw,y1,hd),P(-hw,y1,hd)];
 for(const [a,b,c,e] of [[0,1,2,3],[4,7,6,5],[0,4,5,1],[2,6,7,3],[1,5,6,2],[0,3,7,4]]){addTri(v[a],v[b],v[c],col,own,id);addTri(v[a],v[c],v[e],col,own,id);}};
for(const p of parts){const id=p.id||'-',own=!NEIGHBOUR.test(id);
 if(p.kind==='box')boxTris(p.box.x,p.box.z,p.box.w,p.box.d,p.box.y0,p.box.y1,0,p.c,own,id);
 else if(p.kind==='obox')boxTris(p.x,p.z,p.w,p.d,p.y0,p.y1,p.yaw,p.c,own,id);
 else if(p.kind==='mesh')for(let i=0;i+8<p.pos.length;i+=9)addTri(p.pos.slice(i,i+3),p.pos.slice(i+3,i+6),p.pos.slice(i+6,i+9),p.c,own,id);}
// pairs: bucket by quantised normal, sweep by plane distance
const proj=(t,ax)=>{const o=[];for(let j=0;j<3;j++){const x=t.p[j*3],y=t.p[j*3+1],z=t.p[j*3+2];o.push(ax===0?[y,z]:ax===1?[x,z]:[x,y]);}return o;};
const area2=q=>{let a=0;for(let i=0;i<q.length;i++){const [x0,y0]=q[i],[x1,y1]=q[(i+1)%q.length];a+=x0*y1-x1*y0;}return a/2;};
function clip(A,B){let out=A;if(area2(B)<0)B=[B[0],B[2],B[1]];for(let i=0;i<3&&out.length;i++){const [ax,ay]=B[i],[bx,by]=B[(i+1)%3],inp=out;out=[];const side=p=>(bx-ax)*(p[1]-ay)-(by-ay)*(p[0]-ax);
 for(let j=0;j<inp.length;j++){const P=inp[j],Q=inp[(j+1)%inp.length],sp=side(P),sq=side(Q);if(sp>=1e-9)out.push(P);if((sp>=1e-9)!==(sq>=1e-9)){const t=sp/(sp-sq);out.push([P[0]+(Q[0]-P[0])*t,P[1]+(Q[1]-P[1])*t]);}}}return out;}
// open sky over a point: no triangle of the bowl above it (vertical ray)
const ups=T.filter(t=>t.n[1]<-.2||t.n[1]>.2);
function covered(x,y,z){for(const t of ups){const p=t.p,minx=Math.min(p[0],p[3],p[6]),maxx=Math.max(p[0],p[3],p[6]),minz=Math.min(p[2],p[5],p[8]),maxz=Math.max(p[2],p[5],p[8]);if(x<minx||x>maxx||z<minz||z>maxz)continue;
 const d1=(p[3]-p[0])*(z-p[2])-(p[5]-p[2])*(x-p[0]),d2=(p[6]-p[3])*(z-p[5])-(p[8]-p[5])*(x-p[3]),d3=(p[0]-p[6])*(z-p[8])-(p[2]-p[8])*(x-p[6]);if((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))continue;
 const yy=(t.d-t.n[0]*x-t.n[2]*z)/t.n[1];if(yy>y+.05&&yy<y+60)return true;}return false;}
const fails=[],seen=new Set(),TOL=.016,MINA=.004;
for(const off of [0,.5]){const B=new Map();T.forEach((t,i)=>{const k=t.n.map(v=>Math.round(v*10+off)).join(',');let b=B.get(k);if(!b)B.set(k,b=[]);b.push(i);});
 for(const b of B.values()){if(b.length<2)continue;const n0=T[b[0]].n,ax=Math.abs(n0[0])>Math.abs(n0[1])?(Math.abs(n0[0])>Math.abs(n0[2])?0:2):(Math.abs(n0[1])>Math.abs(n0[2])?1:2);
  const E=b.map(i=>{const q=proj(T[i],ax);return {i,q,x0:Math.min(q[0][0],q[1][0],q[2][0]),x1:Math.max(q[0][0],q[1][0],q[2][0]),y0:Math.min(q[0][1],q[1][1],q[2][1]),y1:Math.max(q[0][1],q[1][1],q[2][1]),d:T[i].d};}).sort((a,b)=>a.d-b.d);
  for(let a=0;a<E.length;a++){const ea=E[a],ta=T[ea.i];for(let c=a+1;c<E.length&&E[c].d-ea.d<=TOL+.02;c++){const eb=E[c],tb=T[eb.i];if(ta.c===tb.c||!(ta.own||tb.own))continue;
    if(eb.x0>=ea.x1||eb.x1<=ea.x0||eb.y0>=ea.y1||eb.y1<=ea.y0)continue;if(ta.n[0]*tb.n[0]+ta.n[1]*tb.n[1]+ta.n[2]*tb.n[2]<.99985)continue;
    const cb=[(tb.p[0]+tb.p[3]+tb.p[6])/3,(tb.p[1]+tb.p[4]+tb.p[7])/3,(tb.p[2]+tb.p[5]+tb.p[8])/3],gap=Math.abs(ta.n[0]*cb[0]+ta.n[1]*cb[1]+ta.n[2]*cb[2]-ta.d);if(gap>TOL)continue;
    const pk=ea.i<eb.i?ea.i+':'+eb.i:eb.i+':'+ea.i;if(seen.has(pk))continue;const poly=clip(ea.q,eb.q);if(poly.length<3)continue;const ar=Math.abs(area2(poly))/(Math.abs(n0[ax])||1);if(ar<MINA)continue;seen.add(pk);
    let px=0,py=0;for(const q of poly){px+=q[0];py+=q[1];}px/=poly.length;py/=poly.length;const o=[0,0,0],ai=[0,1,2].filter(j=>j!==ax);o[ai[0]]=px;o[ai[1]]=py;o[ax]=(ta.d-ta.n[ai[0]]*px-ta.n[ai[1]]*py)/ta.n[ax];
    if(ta.n[1]<-.9&&o[1]<=PT_BASE+.005)continue;/* rule: bottoms on the ground datum face the earth (never seen) */
    let lim=.003;if(ta.n[1]>.9)lim=covered(o[0],o[1],o[2])?.005:.015;if(gap>=lim-1e-6)continue;
    fails.push({gapMm:+(gap*1000).toFixed(1),lim:lim*1000,a:ta.id+' '+ta.c,b:tb.id+' '+tb.c,n:ta.n.map(v=>+v.toFixed(2)).join(','),at:o.map(v=>+v.toFixed(2)),area:ar});}}}}
const G=new Map();for(const f of fails){const k=[f.a,f.b,f.gapMm,f.n].join('|');const g=G.get(k);if(g){g.area+=f.area;g.n2++;}else G.set(k,{...f,n2:1});}
const groups=[...G.values()].sort((a,b)=>b.area-a.area);
for(const g of groups.slice(0,process.argv.includes('--list')?999:40))console.log(`FAIL ${g.gapMm}mm (< ${g.lim}) ${g.area.toFixed(3)}m2 x${g.n2} n(${g.n}) | ${g.a} vs ${g.b} | at ${g.at.join(',')}`);
console.log('bowl triangles',tris,'faces checked',T.length,'pairs failing',fails.length,'groups',groups.length);
let ok=0;const t=(name,fn)=>{fn();ok++;console.log('ok  ',name);};
t('bowl <= 24,000 triangles',()=>assert.ok(tris<=24000,String(tris)));
t('R1 / R2: no coplanar pair in the bowl + rooftop',()=>assert.equal(groups.length,0,groups.slice(0,5).map(g=>g.a+' vs '+g.b+' at '+g.at).join('; ')));
console.log(ok,'checks passed');
