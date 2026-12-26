// Dev only: triangles of every facade-kit building without and with the walls' light. node scripts/dev/beauty/triangles.cjs
const {load}=require('../../../tests/lib/ts-load.cjs');
const {WALLS}=load('lib/town/walls.ts'),F=load('lib/town/comicFacades.ts'),D=load('lib/town/comicFacadesDress.ts');
/* sizes: the town's own records (scripts/dev/beauty/lab.cjs dump), or a middling house */const SIZE=JSON.parse(process.env.SIZES||'{}');
const art=WALLS.m,rows=[];let a=[0,0],b=[0,0];
for(const [slot,def] of D.ALL_FACADES.entries()){const o={w:12,d:12,h:SIZE[def.label]?.[2]??11,radius:SIZE[def.label]?.[3]??0,seed:7,slot};{const q=SIZE[def.label];if(q){o.w=q[0];o.d=q[1];}};WALLS.m=null;const p=F.comicFacade(def,o);WALLS.m=art;const n=F.comicFacade(def,o);
 a[0]+=p.tris.far;a[1]+=p.tris.near;b[0]+=n.tris.far;b[1]+=n.tris.near;const t=k=>k?k.tint.length/9:0;rows.push([def.label,p.tris.far,n.tris.far,p.tris.near,n.tris.near,'mid',t(p.mid),t(n.mid),'shell',p.shell.reduce((s,q)=>s+(q.g.index?q.g.index.count:q.g.getAttribute('position').count)/3,0),n.shell.reduce((s,q)=>s+(q.g.index?q.g.index.count:q.g.getAttribute('position').count)/3,0)]);}
rows.sort((p,q)=>q[2]-p[2]);console.log(rows.length+' buildings, far',a[0],'->',b[0],', near',a[1],'->',b[1]);for(const r of rows.slice(0,+(process.argv[2]||6)))console.log(' '+r.join(' '));
