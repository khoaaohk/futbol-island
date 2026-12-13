#!/usr/bin/env node
// ROUND4 T3, ring part (ROUND4-SPEC R4; Q1): the ring + mid concourse floor lines (concourse.ts: the cross / lane / facet joints, the quarter
// guide stripe) and the hall / tunnel floor joints (entrances.ts). Every joint's two ends lie within 5 cm of a host line (a border course's
// edge, another joint, the guide stripe is NOT a host, the floor's own edge: the inner wall line / the ring floor's outer edge / a mitre
// line) and run no more than 2 cm into a border course; the guide stripe is ONE closed loop (each piece's ends = its neighbours', no two
// pieces overlapping in plan). Indoor floor stack (T2 interior part): the marks' heights over their floor pinned (>= 5 mm apart).
// Run: node tests/stadium2-line-ends-ring.cjs
const path=require('path'),{load}=require('./stadium2-coplanar-lib.cjs');const base=path.resolve(__dirname,'..');
const CO=load(path.join(base,'lib/town/stadium2/concourse.ts')),EN=load(path.join(base,'lib/town/stadium2/entrances.ts')),CD=load(path.join(base,'lib/town/stadium2/concourseData.ts')),LY=load(path.join(base,'lib/town/stadium2/layout.ts'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,4000));}};
const P=LY.s2Params(),B=P.baseY,M=P.concourse.top,RF=EN.RING_FLOOR_Y,S=CO.FLOOR_STACK,A=CO.concourseArrays(),PP=A.paint.pos;
// the paint's flat quads (two triangles each, written 0 1 2 / 0 2 3) by level
const quads=[];for(let i=0;i+17<PP.length;i+=18){const v=k=>[PP[i+k*3],PP[i+k*3+1],PP[i+k*3+2]];const t0=[v(0),v(1),v(2)],t1=[v(3),v(4),v(5)];
 const ys=[...t0,...t1].map(p=>p[1]);if(Math.max(...ys)-Math.min(...ys)>1e-4)continue;
 /* the quad's 4 corners (tri() may flip a triangle's winding): the unique points, ordered round their centre */
 const u=[];for(const v of [...t0,...t1])if(!u.some(w=>Math.hypot(w[0]-v[0],w[2]-v[2])<1e-6))u.push(v);if(u.length!==4)continue;
 const cx=u.reduce((a,v)=>a+v[0],0)/4,cz=u.reduce((a,v)=>a+v[2],0)/4;u.sort((a,b)=>Math.atan2(a[2]-cz,a[0]-cx)-Math.atan2(b[2]-cz,b[0]-cx));quads.push({p:u,y:ys[0]});}
const lvl=(y,h)=>quads.filter(q=>Math.abs(q.y-y)<1e-4).map(q=>q.p);
const D2=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
function segDist(p,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/l2));return Math.hypot(p[0]-a[0]-t*dx,p[2]-a[2]-t*dz);}
const edges=q=>[[q[0],q[1]],[q[1],q[2]],[q[2],q[3]],[q[3],q[0]]];
const inside=(p,q)=>{let s=0;for(const [a,b] of edges(q)){const c=(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);s+=c>1e-9?1:c<-1e-9?-1:0;}return Math.abs(s)===4;};
const depthIn=(p,q)=>inside(p,q)?Math.min(...edges(q).map(([a,b])=>segDist(p,a,b))):0;
/** a joint quad's two ends (mid points of its short edges) */
const ends=q=>{const e=edges(q).map(([a,b])=>({a,b,l:D2(a,b)})).sort((x,y)=>x.l-y.l);return e.slice(0,2).map(({a,b})=>[(a[0]+b[0])/2,0,(a[2]+b[2])/2]);};
// the floor's own edges: inner wall chain, ring outer edge, the facets' mitre lines; the halls' / passages' floor edges (entrances 'floor')
const MT=EN.ringMitre(),floorLines=[];for(const {sg,at} of MT){const a0=at(0,0),a1=at(sg.len,0),b0=at(0,EN.RING_W),b1=at(sg.len,EN.RING_W),c=x=>[x[0],0,x[1]];floorLines.push([c(a0),c(a1)],[c(b0),c(b1)],[c(a0),c(b0)]);}
for(const q of EN.entranceQuads())if(q.kind==='floor'||q.kind==='void'||q.kind==='mat')for(const e of edges(q.p))floorLines.push(e);
function check(level,jY,bY,extraHosts,label){const J=lvl(B+level+jY),Bd=lvl(B+level+bY),bad=[];
 for(let i=0;i<J.length;i++)for(const e of ends(J[i])){let d=1e9;
  for(const q of Bd)for(const [a,b] of edges(q))d=Math.min(d,segDist(e,a,b));
  for(let j=0;j<J.length;j++)if(j!==i)for(const [a,b] of edges(J[j]))d=Math.min(d,segDist(e,a,b));
  for(const [a,b] of [...floorLines,...extraHosts])d=Math.min(d,segDist(e,a,b));
  const over=Math.max(0,...Bd.map(q=>depthIn(e,q)));
  if(d>.05+1e-6||over>.02+1e-6)bad.push(`${label} joint end at ${e[0].toFixed(2)},${e[2].toFixed(2)}: host ${(d*100).toFixed(1)} cm, into a border ${(over*100).toFixed(1)} cm`);}
 return {n:J.length,bad};}
ok('R4: every ring floor joint ends on a host (border edge / joint / floor edge / mitre line) within 5 cm, <= 2 cm into a border',()=>{const r=check(RF,S.joint,S.border,[],'ring');console.log('     '+r.n+' joints');if(r.bad.length)throw new Error(r.bad.length+': '+r.bad.slice(0,25).join('\n  '));});
ok('R4: every mid concourse floor joint ends on a host (the parapet line, the back wall border, a joint) within 5 cm',()=>{
 /* the mid's parapet line: the inner chain at the rail's thickness (concourse.ts PAR = rail.t + .05) */const par=[];for(const {sg,at} of MT){const t=P.decks.rail.t;par.push([[at(0,t)[0],0,at(0,t)[1]],[at(sg.len,t)[0],0,at(sg.len,t)[1]]]);}
 /* the mid back wall's line (where its border course is cut by an opening, the joint ends at the wall) */const back=[];for(const sg of CD.concoursePlan().segs.filter(s=>s.wall==='out')){const o=.035,a=CD.segAt(sg,0,o),b=CD.segAt(sg,sg.len,o);back.push([[a.x,0,a.z],[b.x,0,b.z]]);}
 const r=check(M,S.joint,S.border,[...par,...back],'mid');console.log('     '+r.n+' joints');if(r.bad.length)throw new Error(r.bad.length+': '+r.bad.slice(0,25).join('\n  '));});
ok('the quarter guide stripe (ring + mid): ONE closed loop of mitred pieces, ends shared with the neighbours (< 1 mm), no overlap in plan',()=>{
 for(const [lv,y] of [['ring',B+RF+S.stripe],['mid',B+M+S.stripe]]){const Q=lvl(y);if(Q.length<20)throw new Error(lv+' stripe pieces '+Q.length);
  const shortE=q=>edges(q).map(([a,b])=>({a,b,l:D2(a,b)})).sort((x,y)=>x.l-y.l).slice(0,2);let free=0;
  for(let i=0;i<Q.length;i++)for(const e of shortE(Q[i])){const hit=Q.some((q,j)=>j!==i&&shortE(q).some(f=>(D2(e.a,f.a)<.001&&D2(e.b,f.b)<.001)||(D2(e.a,f.b)<.001&&D2(e.b,f.a)<.001)));if(!hit)free++;}
  if(free)throw new Error(lv+': '+free+' free stripe ends');
  for(let i=0;i<Q.length;i++)for(let j=i+1;j<Q.length;j++){const c=[(Q[j][0][0]+Q[j][2][0])/2,0,(Q[j][0][2]+Q[j][2][2])/2];if(inside(c,Q[i]))throw new Error(lv+' stripe pieces overlap at '+c[0].toFixed(2)+','+c[2].toFixed(2));}
  console.log('     '+lv+': '+Q.length+' pieces, closed');}});
ok('T2 interior stack: floor 0.06 < ring skin < border < joints < stripe < mats, each >= 5 mm; hall joints / void / mat / line; tunnel spill between the floor and its joints',()=>{
 const st=[['paving',.06],['ring skin',RF],['border',RF+S.border],['joints',RF+S.joint],['stripe',RF+S.stripe],['mats',RF+S.mat]];
 for(let i=1;i<st.length;i++)if(st[i][1]-st[i-1][1]<.005-1e-9)throw new Error(st[i][0]+' '+((st[i][1]-st[i-1][1])*1000).toFixed(1)+' mm over '+st[i-1][0]);
 const hall=[['ring skin',RF],['void floor',EN.Y_FLOOR],['mat',EN.Y_MAT]];for(let i=1;i<hall.length;i++)if(hall[i][1]-hall[i-1][1]<.005-1e-9)throw new Error(hall[i][0]+' over '+hall[i-1][0]);
 const sp=EN.entranceQuads().filter(q=>q.kind==='spill'&&q.gate.startsWith('tunnel-')),ys=sp.map(q=>q.p[0][1]-B);if(!sp.length)throw new Error('no tunnel spill');
 for(const y of ys)if(y-.06<.005-1e-9||RF+.008-y<.005-1e-9)throw new Error('tunnel spill at '+y.toFixed(3)+' (floor .06, joints '+(RF+.008).toFixed(3)+')');});
console.log(failed?`\n${failed} failed`:'\nall ok');process.exit(failed?1:0);
