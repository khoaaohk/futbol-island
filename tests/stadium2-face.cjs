#!/usr/bin/env node
// THE BALL (?shore=1: lib/town/stadium2/face.ts), measured on the bowl mount.ts really builds, its walkers' limits and the flight's own test.
//  1. budget: draws as before, near at most NEAR triangles more, from afar no more than the raised stadium without it (2 % in the middle distance); nothing casts a shadow
//  2. the pattern is a ball's: from every corner of a pentagon one seam to a corner of another; every closed white panel is a hexagon, three pentagons round it
//  3. the six ways in, the shops, the names and the Laws boards stay clear; nothing under 3 m stands more than 0.6 m out of the wall
//  4. the rooftop: nothing on the walk, one looks out between the sails at every corner gate; every sail stands on the crest and reaches the rim;
//     the runs of the outer mesh follow each other [soft][afar][always][mid][near]
//  5. flight: every new corner that stands out of the wall lies in a box; a body flown at the skin, the struts and the bow is stopped; the hold passes well over;
//     the rim's landing places are the same and no box reaches over them
//  6. no gap: rays from outside at the skin, the hem and the crest never reach the old wall's plane between two pieces
// usage: node tests/stadium2-face.cjs
const assert=require('node:assert/strict'),{make}=require('../scripts/stadface/load.cjs'),{count}=require('../scripts/stadface/count.cjs');const NEAR=5850;
(async()=>{const old=await make('today'),r=await make('ball'),F=r.F,L=r.L('lib/town/stadium2/layout'),FL=r.L('lib/town/stadium2/flight'),P=L.s2Params(),B=P.baseY,C0=P.centre,say=(...a)=>console.log('ok  ',...a);
 // 1
 const a=count(old),b=count(r);assert.equal(r.meshes.length,old.meshes.length);assert(b.near-a.near<=NEAR,`near +${b.near-a.near}`);assert(b.afar<=a.afar&&b.mid<=a.afar*1.02,`afar ${b.afar}, middle distance ${b.mid} > ${a.afar}`);assert(r.meshes.every(m=>!m.castShadow));say(`budget: near ${a.near} -> ${b.near} (+${b.near-a.near}), afar ${a.afar} -> ${b.afar}, middle distance ${b.mid}, the same ${r.meshes.length} meshes`);
 // 2
 const G=F.faceBall(),nb=G.P.map(()=>Array(5).fill(0));for(const s of G.seams){nb[s.a][s.ka]++;if(s.b>=0)nb[s.b][s.kb]++;}G.P.forEach((q,i)=>{nb[i].forEach((n,k)=>assert.equal(n,1,`pentagon ${i} corner ${k}: ${n} seams`));void q;});
 {const n=G.n,E=new Set(G.seams.filter(s=>s.b>=0).map(s=>[s.a,s.b].sort((x,y)=>x-y).join()));let hex=0;const j=(x,y)=>E.has([x,y].sort((p,q)=>p-q).join());for(let k=0;k<n;k++){const u=k,u2=(k+1)%n,l=n+k,l2=n+(k+1)%n;assert(j(u,u2)&&j(u,l)&&j(u2,l)&&j(l,l2)&&j(u2,l2));hex+=2;}
  say(`pattern: ${G.P.filter(q=>q.shown==='all').length} whole pentagons, ${G.P.filter(q=>q.shown==='cut').length} cut by the curtain's edge; every corner has its seam, ${hex} hexagons between three pentagons and three seams each`);}
 // 3 + 4: every corner and middle of the new pieces
 const pts=[];for(const p of F.facePieces())for(let i=0;i<p.pos.length;i+=9){const t=[0,3,6].map(k=>[p.pos[i+k],p.pos[i+k+1]-B,p.pos[i+k+2]]);t.push([0,1,2].map(k=>(t[0][k]+t[1][k]+t[2][k])/3));for(const q of t)pts.push([...q,p.c,p.fo]);}
 const gates=L.s2Gates(),D=r.L('lib/town/stadium2/dress'),laws=D.s2LawBoards(),sides=Object.fromEntries(P.sides.map(s=>[s.id,s]));let low=0,over=1e9;
 for(const [x,h,z,c] of pts){const w=c+' '+[x,h,z].map(v=>v.toFixed(1));if(h<3&&!L.inS2Bowl(x,z,0)){assert(L.inS2Bowl(x,z,-.6),'stands out '+w);low++;}
  for(const g of gates){const dx=x-g.x,dz=z-g.z,al=Math.abs(dx*g.alongX+dz*g.alongZ),o=dx*g.outX+dz*g.outZ;assert(!(h<(g.passage?6.4:6.2)&&al<g.width/2-.05&&Math.abs(o)<3),'in the way in '+g.id+' '+w);}
  for(const l of laws){const dx=x-l.x,dz=z-l.z;assert(!(Math.abs(dx*l.nz-dz*l.nx)<1.75&&Math.abs(dx*l.nx+dz*l.nz)<1.5&&h>.95&&h<2.06),'on a Laws board '+w);}
  {const s=sides.east,o=x-C0.x-s.wall,al=z-C0.z;for(const t of s.stores)assert(!(o>.05&&al>Math.min(t.a0,t.a1)-.3&&al<Math.max(t.a0,t.a1)+.3&&h<7.3),'before a shop '+w);}
  for(const [id,a0,h0,h1] of [['east',13.1,13,17.4],['west',6,14.98,17.2],['north',6,14.98,17.2],['south',6,14.98,17.2]]){const s=sides[id],o=(s.axis==='x'?x-C0.x:z-C0.z)*s.out-s.wall,al=Math.abs(s.axis==='x'?z-C0.z:x-C0.x);assert(!(o>.1&&o<8&&al<a0&&h>h0&&h<h1),'before a name '+w);}
  if(h>26.05&&h<30)assert(FL.s2WalkSurfaceAt(x,z)?.kind!=='rim','on the rooftop walk '+w);if(h>26)over=Math.min(over,FL.s2FlightNeed(x,z)-B-h);}
 say(`clear: six ways in, six shops' fronts, four names, ${laws.length} boards, the rooftop walk; ${low} points under 3 m, none over 0.6 m out`);
 // 4: from the walk (eyes 1.6 m, and a lens 3 m over it) straight out at the four corner gates, 12 m to either side
 const T=[];for(const m of r.meshes)if(m.name==='stadium2-outer'){const p=m.geometry.attributes.position.array;for(let i=m.userData.s2From*3;i<p.length;i+=9)T.push([...p.slice(i,i+9)]);}
 const hit=(o,d,max)=>{let best=max;for(const t of T){const e1=[t[3]-t[0],t[4]-t[1],t[5]-t[2]],e2=[t[6]-t[0],t[7]-t[1],t[8]-t[2]],q=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],det=e1[0]*q[0]+e1[1]*q[1]+e1[2]*q[2];if(det<1e-9)continue;/* back faces are not drawn */const s=[o[0]-t[0],o[1]-t[1],o[2]-t[2]],u=(s[0]*q[0]+s[1]*q[1]+s[2]*q[2])/det;if(u<0||u>1)continue;const w=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],v=(d[0]*w[0]+d[1]*w[1]+d[2]*w[2])/det;if(v<0||u+v>1)continue;const k=(e2[0]*w[0]+e2[1]*w[1]+e2[2]*w[2])/det;if(k>1e-3&&k<best)best=k;}return best;};
 let free=0,all=0;for(const g of gates.filter(g=>!g.passage))for(let al=-12;al<=12;al+=1.5)for(const eye of [1.6,3]){const o=[g.x+g.alongX*al-g.outX*4,B+P.outer.top+eye,g.z+g.alongZ*al-g.outZ*4];all++;if(hit(o,[g.outX,0,g.outZ],40)===40)free++;}assert(free>=all*.7,`the view out ${free} of ${all}`);
 {const q=F.faceSails();assert.equal(q.length,20);for(const s of q)assert(s.l<s.s&&s.s<s.r&&Math.abs(s.r-s.l-9.27)<1,'a sail of its own width');for(let i=0;i<q.length;i++)if(q[i].k<2)assert(Math.abs(q[i].r-q[i+1].l)<1e-6,'the sails meet at the rim');const m=r.meshes.find(m=>m.name==='stadium2-outer').userData;assert(m.s2Soft>0&&m.s2Soft<m.s2From&&m.s2From<m.s2Near&&m.s2Near<m.s2Mid&&m.s2Mid<m.s2All);}
 say(`rooftop corners: ${free} of ${all} looks straight out are free, 20 sails`);
 // 5
 const S=FL.s2Solids(),body=.6,inside=(x,y,z,m)=>S.some(q=>{if(y<q.y0-m||y>q.y1+m)return false;const dx=x-q.x,dz=z-q.z;return q.round?Math.hypot(dx,dz)<q.hw+m:Math.abs(dx*q.c+dz*q.s)<q.hw+m&&Math.abs(-dx*q.s+dz*q.c)<q.hd+m;});
 let out=0;for(const [x,h,z,c,fo] of pts){if(fo||h<9.2||h>34.5||L.inS2Bowl(x,z,-.6))continue;out++;assert(inside(x,B+h,z,.35),`no box: ${c} ${[x,h,z].map(v=>v.toFixed(1))}`);}
 const R=F.faceRing(),SF=r.L('lib/town/stadiumFlight').createStadiumFlight(S);let flown=0;for(const b of R)for(const h of [12,16,20,25]){if(F.faceCurves(R).lip(b.s)>h)continue;let y=B+h,stop=null;for(let d=12;d>0;d-=.2){const p={x:b.x+b.nx*d,z:b.z+b.nz*d};if(SF.test(p.x,p.z,y)){stop=d;break;}}assert(stop!==null&&stop>F.skinD(h)-.1,`flown into the skin at ${b.at} ${b.a} ${h} m: ${stop}`);flown++;}
 assert(over>2,'the hold passes only '+over.toFixed(2)+' m over');const O=old.L('lib/town/stadium2/flight');let land=0;for(let x=C0.x-90;x<=C0.x+90;x+=1.5)for(let z=C0.z-110;z<=C0.z+110;z+=1.5){const p=O.s2WalkSurfaceAt(x,z),q=FL.s2WalkSurfaceAt(x,z);assert.equal(q?.kind,p?.kind);if(q?.kind==='rim'){land++;for(const e of F.faceBoxes())if(e.h1>26.1){const dx=x-e.x,dz=z-e.z;assert(!(Math.abs(dx*e.c+dz*e.s)<e.hw+body&&Math.abs(-dx*e.s+dz*e.c)<e.hd+body)||e.h1<=27.6,'a box over the landing at '+x+','+z);}}}
 say(`flight: ${F.faceBoxes().length} boxes (all ${S.length}), ${out} points covered, ${flown} runs at the skin stopped, the hold passes ${over.toFixed(2)} m over, ${land} landing places on the rim as before`);
 // 6
 let rays=0;for(const b of R)for(let u=-.98;u<1;u+=.14){const l=F.faceCurves(R).lip(b.s+b.hw*u);for(const [h,dy] of [[l+.45,0],[l+1.2,0],[l+3,.1],[24,0],[26.6,0],[26.7,-.25],[27.4,-.4],[27.5,-.6]]){const o=[b.x+b.tx*b.hw*u+b.nx*14,B+h-dy*11,b.z+b.tz*b.hw*u+b.nz*14],d=[-b.nx,dy,-b.nz],k=hit(o,d,40);rays++;assert(k<13.75,`a gap at ${b.at} ${b.a} u ${u.toFixed(2)} h ${h.toFixed(1)}: ${k.toFixed(2)}`);}}say(`no gap: ${rays} looks at the skin, the hem and the crest`);
 console.log('stadium2-face: all ok');})().catch(e=>{console.error(e);process.exit(1);});
