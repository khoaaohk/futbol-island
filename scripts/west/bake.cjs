#!/usr/bin/env node
// THE WEST CLIFFS, laid into triangles: node scripts/west/bake.cjs   ->  lib/town/shoreWest/mesh.data.ts   (about 40 s, plain Node; run it again after any change of shape.cjs)
// shape.cjs says where there is ground (one field, so arch, overhangs and sand are one skin); here: a fine skin over it, thinned to a few thousand triangles (Garland and Heckbert's collapse; the ways up,
// the brinks and the rims count for more), then parted into ground and rock and written as small numbers. What is drawn is what is walked on: the game reads its heights off these very triangles (lib/town/shoreWest/index.ts).
const fs=require('fs'),path=require('path'),zlib=require('zlib'),S=require('./shape.cjs'),{island}=require('./load.cjs'),I=island();
const {hyp,sm}=S,DROP=.105,CX=1.25,CY=1.05,oldIn=(x,z)=>S.sd(S.base,x,z);
const nearSand=(x,z)=>S.shoreD(x,z)>-7&&(oldIn(x,z)>-8||S.SAND.some(s=>S.sd(s,x,z)>-7))||S.HIDDEN.some(h=>hyp(x-h[0],z-h[1])<h[2]+5);
const wob=(x,z)=>.62*Math.sin(x*.47+1.9*Math.sin(z*.19))+.5*Math.sin(z*.61-x*.23+.8)+.3*Math.sin((x+z)*1.07);
const PARTS=[{id:'north',box:[-486,-352,-270,-8],want:+process.argv[2]||3350},{id:'south',box:[-512,-386,-12,142],want:+process.argv[3]||1640}];
/** Where the new skin lies (m inside its rim): over raised ground and rock, over new sand and 5 m of the old beside it. */
function rims(B){const st=1,nx=Math.round((B[1]-B[0])/st)+1,nz=Math.round((B[3]-B[2])/st)+1,on=new Uint8Array(nx*nz),d=new Float32Array(nx*nz).fill(1e3);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=B[0]+i,z=B[2]+j,c=S.column(x,z),t=S.topAt(x,z),o=oldIn(x,z);let y=t.L&&t.h>.05||c.st.length>0||c.land.some(l=>l[1]>-3&&o<2);
  if(!y&&S.SAND.some(s=>S.sd(s,x,z)>-7)&&c.d>-7&&o<5)y=true;if(!y&&S.HIDDEN.some(h=>hyp(x-h[0],z-h[1])<h[2]+7)&&o<0)y=true;if(I.seaSide(x,z)<5)y=false;on[j*nx+i]=y?1:0;}
 for(let k=0;k<on.length;k++)if(!on[k])d[k]=0;const q=Math.SQRT2,rel=(k,i,j,a,b,c)=>{const u=i+a,v=j+b;if(u>=0&&v>=0&&u<nx&&v<nz)d[k]=Math.min(d[k],d[v*nx+u]+c);};
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;rel(k,i,j,-1,0,1);rel(k,i,j,0,-1,1);rel(k,i,j,-1,-1,q);rel(k,i,j,1,-1,q);}for(let j=nz-1;j>=0;j--)for(let i=nx-1;i>=0;i--){const k=j*nx+i;rel(k,i,j,1,0,1);rel(k,i,j,0,1,1);rel(k,i,j,1,1,q);rel(k,i,j,-1,1,q);}
 return (x,z)=>{const fx=Math.max(0,Math.min(nx-1.001,x-B[0])),fz=Math.max(0,Math.min(nz-1.001,z-B[2])),i=Math.floor(fx),j=Math.floor(fz),a=fx-i,b=fz-j,k=j*nx+i;return (d[k]*(1-a)+d[k+1]*a)*(1-b)+(d[k+nx]*(1-a)+d[k+nx+1]*a)*b;};}
const norm=v=>{const l=hyp(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];},cross=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];return [u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];};
/** Thins a skin: X corners, F faces, `heavy(v)` how much a corner's faces count, `kind(f)` 0 ground 1 rock: their border keeps its line. */
function thin(X,F,want,heavy,kind){const n=X.length,Q=X.map(()=>new Float64Array(10)),of=X.map(()=>new Set()),dead=new Uint8Array(F.length),gen=new Uint32Array(n);
 const plane=(q,m,d,w)=>{const [a,b,c]=m;q[0]+=w*a*a;q[1]+=w*a*b;q[2]+=w*a*c;q[3]+=w*a*d;q[4]+=w*b*b;q[5]+=w*b*c;q[6]+=w*b*d;q[7]+=w*c*c;q[8]+=w*c*d;q[9]+=w*d*d;};
 const E=new Map(),ek=(a,b)=>a<b?a*2097152+b:b*2097152+a;
 F.forEach((f,t)=>{const c=cross(X[f[0]],X[f[1]],X[f[2]]),l=hyp(...c)||1e-9,m=[c[0]/l,c[1]/l,c[2]/l],d=-(m[0]*X[f[0]][0]+m[1]*X[f[0]][1]+m[2]*X[f[0]][2]);for(let k=0;k<3;k++){of[f[k]].add(t);plane(Q[f[k]],m,d,l*.5*heavy(X[f[k]]));const e=ek(f[k],f[(k+1)%3]);let g=E.get(e);if(!g)E.set(e,g=[]);g.push(t);}});
 const line=(a,b,m0,w)=>{const A=X[a],B=X[b],u=norm([B[0]-A[0],B[1]-A[1],B[2]-A[2]]),m=norm([u[1]*m0[2]-u[2]*m0[1],u[2]*m0[0]-u[0]*m0[2],u[0]*m0[1]-u[1]*m0[0]]),d=-(m[0]*A[0]+m[1]*A[1]+m[2]*A[2]),l=hyp(B[0]-A[0],B[1]-A[1],B[2]-A[2]);plane(Q[a],m,d,w*l);plane(Q[b],m,d,w*l);};
 const rim=new Uint8Array(n);for(const [e,g] of E){const a=Math.floor(e/2097152),b=e%2097152,nn=t=>norm(cross(...F[t].map(i=>X[i])));if(g.length===1){line(a,b,nn(g[0]),1.5);rim[a]=rim[b]=1;}else if(g.length===2&&kind(g[0])!==kind(g[1])){line(a,b,nn(g[0]),.9);line(a,b,nn(g[1]),.9);}}
 const cost=(q,x,y,z)=>q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9];
 const best=(a,b)=>{const q=Q[a].map((v,i)=>v+Q[b][i]),A=X[a],B=X[b],P=[A,B,[(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2]];const det=q[0]*(q[4]*q[7]-q[5]*q[5])-q[1]*(q[1]*q[7]-q[5]*q[2])+q[2]*(q[1]*q[5]-q[4]*q[2]);
  if(Math.abs(det)>1e-4){const r=[-q[3],-q[6],-q[8]],s=(c)=>{const m=[[q[0],q[1],q[2]],[q[1],q[4],q[5]],[q[2],q[5],q[7]]];for(let i=0;i<3;i++)m[i][c]=r[i];return (m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]))/det;},p=[s(0),s(1),s(2)];if(hyp(p[0]-P[2][0],p[1]-P[2][1],p[2]-P[2][2])<hyp(A[0]-B[0],A[1]-B[1],A[2]-B[2]))P.push(p);}
  let o=null;for(const p of rim[a]&&!rim[b]?[A]:rim[b]&&!rim[a]?[B]:P){const c=cost(q,...p);if(!o||c<o[0])o=[c,p];}return o;};
 const H=[],push=e=>{let i=H.length;H.push(e);while(i){const p=(i-1)>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p;}},pop=()=>{const r=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=H.length)break;if(c+1<H.length&&H[c+1][0]<H[c][0])c++;if(H[i][0]<=H[c][0])break;[H[c],H[i]]=[H[i],H[c]];i=c;}}return r;};
 const offer=(a,b)=>{const [c,p]=best(a,b),l=hyp(X[a][0]-X[b][0],X[a][1]-X[b][1],X[a][2]-X[b][2]);push([Math.max(0,c)+1e-5*l*l,a,b,gen[a],gen[b],p]);};
 for(const e of E.keys())offer(Math.floor(e/2097152),e%2097152);let left=F.length;const ring=v=>{const s=new Set();for(const t of of[v])for(const i of F[t])if(i!==v)s.add(i);return s;};
 while(left>want&&H.length){const [,a,b,ga,gb,p]=pop();if(gen[a]!==ga||gen[b]!==gb||!of[a].size||!of[b].size)continue;const ra=ring(a),rb=ring(b);let both=0;for(const v of ra)if(rb.has(v))both++;let shared=0;for(const t of of[a])if(of[b].has(t))shared++;if(!shared||both!==shared)continue;if(rim[a]&&rim[b]&&shared!==1)continue;
  let ok=true;for(const [v,o] of [[a,b],[b,a]]){for(const t of of[v]){if(of[o].has(t))continue;const f=F[t],u=cross(...f.map(i=>X[i])),w=cross(...f.map(i=>i===v?p:X[i])),lu=hyp(...u),lw=hyp(...w);if(lw<.02||(u[0]*w[0]+u[1]*w[1]+u[2]*w[2])<.35*lu*lw){ok=false;break;}
    /* no needles */const c=f.map(i=>i===v?p:X[i]),m=Math.max(hyp(c[0][0]-c[1][0],c[0][1]-c[1][1],c[0][2]-c[1][2]),hyp(c[1][0]-c[2][0],c[1][1]-c[2][1],c[1][2]-c[2][2]),hyp(c[2][0]-c[0][0],c[2][1]-c[0][1],c[2][2]-c[0][2]));if(lw/(m*m)<.06&&lw/(m*m)<.9*lu/(m*m)){ok=false;break;}if(m>19){ok=false;break;}}if(!ok)break;}
  if(!ok)continue;X[a]=p;for(let k=0;k<10;k++)Q[a][k]+=Q[b][k];rim[a]|=rim[b];for(const t of [...of[b]]){if(of[a].has(t)){for(const i of F[t])of[i].delete(t);dead[t]=1;left--;}else{F[t]=F[t].map(i=>i===b?a:i);of[a].add(t);}}of[b].clear();gen[a]++;gen[b]++;for(const v of ring(a)){offer(a,v);}}
 return F.filter((_,t)=>!dead[t]);}
const HARD=(x,z)=>S.STACKS.some(s=>hyp(x-s[0],z-s[1])<s[2]+1.5);
/** Rock: metres under the green brink over it (6 = far below, or bare on top): grass hangs over there (look.ts). */
const under=(x,y,z)=>{if(HARD(x,z))return 6;let h=-9;for(const r of [0,1.4,2.8])for(let a=0;a<(r?8:1);a++){const t=S.topAt(x+Math.cos(a*.785)*r,z+Math.sin(a*.785)*r);if(t.h>h)h=t.h;}return h<2.6?6:Math.max(0,Math.min(6,h-y));};
/** A low shelf at the foot of a face is rock, not a slab of sand. */
const wallNear=(x,y,z)=>[[3.5,0],[-3.5,0],[0,3.5],[0,-3.5],[2.5,2.5],[-2.5,-2.5],[2.5,-2.5],[-2.5,2.5]].some(([a,b])=>S.topAt(x+a,z+b).h>y+3.6);
const skirt=(x,y,z)=>y<3.6&&S.wayDist(x,z)>2.8&&y>S.sandY(x,z,S.shoreD(x,z))+.3&&S.LANDS.some(L=>S.sd(L.foot,x,z)>-.5)&&wallNear(x,y,z);
/** 0 ground, 1 rock; lone faces go with their neighbours. */
function kinds(X,F){const flat=F.map(f=>norm(cross(...f.map(i=>X[i])))),k=F.map((f,t)=>{const c=[0,1,2].map(q=>(X[f[0]][q]+X[f[1]][q]+X[f[2]][q])/3);if(HARD(c[0],c[2])&&c[1]>-1||skirt(...c))return 1;const d=S.wayDist(c[0],c[2]),low=c[1]<1.2&&nearSand(c[0],c[2])&&c[1]>S.sandY(c[0],c[2],S.shoreD(c[0],c[2]))-.6&&c[1]<S.sandY(c[0],c[2],S.shoreD(c[0],c[2]))+.35;return low||flat[t][1]>(d<2.4?.45:.66)&&(d<2.4||c[1]<3||under(...c)<1.7)&&c[1]>(nearSand(c[0],c[2])?0:2.6)?0:1;});
 const E=new Map(),nb=F.map(()=>[]);F.forEach((f,t)=>{for(let q=0;q<3;q++){const a=f[q],b=f[(q+1)%3],e=a<b?a*2097152+b:b*2097152+a,o=E.get(e);if(o===undefined)E.set(e,t);else{nb[t].push(o);nb[o].push(t);}}});
 for(let r=0;r<3;r++)for(let t=0;t<F.length;t++){const o=nb[t].filter(q=>k[q]!==k[t]).length;if(nb[t].length===3&&(o===3||o===2&&r<2))k[t]^=1;}
 // small islands of one kind in the other
 const seen=new Uint8Array(F.length);for(let t=0;t<F.length;t++){if(seen[t])continue;const st=[t],g=[t];seen[t]=1;while(st.length)for(const o of nb[st.pop()])if(!seen[o]&&k[o]===k[t]){seen[o]=1;st.push(o);g.push(o);}let a=0;for(const q of g)a+=hyp(...cross(...F[q].map(i=>X[i])))/2;/* a bare scar in the grass, high up: green too, unless it is big */const low=k[t]?Math.min(...g.map(q=>Math.min(...F[q].map(i=>X[i][1])))):0;if(a<14||k[t]&&low>2.4&&a<60)for(const q of g)k[q]^=1;}
 return k;}
/** A fallen stone: five or six sides, a leaning top; its foot is in the ground. */
const stone=([x,z,r,up,seed])=>{const h=k=>S.hash(seed,k,7),n=r>1.4?6:5,base=Math.max(S.sandY(x,z,S.shoreD(x,z)),S.SEA-.35),lx=(h(1)-.5)*.5,lz=(h(2)-.5)*.5,a0=h(3)*6.28,ring=(y,w,k)=>Array.from({length:n},(_,i)=>{const a=a0+(i+.35*(h(k+i)-.5))/n*6.283,q=r*w*(.86+.28*h(k+20+i));return [x+Math.cos(a)*q,y+(w<.9?(Math.cos(a)*lx+Math.sin(a)*lz)*q:0),z+Math.sin(a)*q*.86];}),deep=S.sandY(x,z,S.shoreD(x,z))<-1,lo=ring(base-(deep?2.1:1.2),deep?1.25:1.06,10),hi=ring(base+up*.92,.62,40),F=[];
 for(let i=0;i<n;i++){const j=(i+1)%n;F.push([lo[i],hi[i],hi[j]],[lo[i],hi[j],lo[j]]);}for(let i=1;i+1<n;i++)F.push([hi[0],hi[i+1],hi[i]]);return F;};
/* how much a way weighs when triangles go, tried for the least steep bits (2 m): */const [WN,WS,WR,SN]=(process.env.WAYS_W||'14,14,2.6,2.9').split(',').map(Number);
/** Where the ground ends in the water, cut along a clean line: sand as today's beach ends (1.5 m out, a hand under the surface: from there on it is the sea's own floor one sees, reefTropical.ts), rock under that floor. The sand
 *  went on down to 1.35 m before and ended there in steps of the net: a pale band with a saw's edge along West Beach (owner, Dec 30 2026: "fix the waves here"). */
const SAND_END=-.42,ROCK_END=-1.95;
function clip(X,F){const g=X.map(p=>p[1]-(p[1]<.3&&Math.abs(p[1]-S.sandY(p[0],p[2],S.shoreD(p[0],p[2])))<.3?SAND_END:ROCK_END)),cut=new Map(),at=(a,b)=>{const k=a<b?a+':'+b:b+':'+a;let i=cut.get(k);if(i===undefined){const t=g[a]/(g[a]-g[b]);cut.set(k,i=X.length);X.push([0,1,2].map(q=>X[a][q]+(X[b][q]-X[a][q])*t));}return i;},out=[];
 for(const f of F){const c=[];for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3];if(g[a]>=0)c.push(a);if(g[a]>0&&g[b]<0||g[a]<0&&g[b]>0)c.push(at(a,b));}for(let k=2;k<c.length;k++)out.push([c[0],c[k-1],c[k]]);}return out;}
const files=[];
for(const P of PARTS){const t0=Date.now(),B=P.box,rim=rims(B),M=S.mesh(B,CX,CY,-5.7,27),X=[];for(let i=0;i<M.pos.length;i+=3)X.push([M.pos[i],M.pos[i+1],M.pos[i+2]]);
 // near the sand the net's corners go exactly onto the profile
 for(const p of X){const d=S.shoreD(p[0],p[2]),y=S.sandY(p[0],p[2],d),t=S.topAt(p[0],p[2]);if(Math.abs(p[1]-y)<.5&&S.wayDist(p[0],p[2])>3&&!(t.L&&t.h>y+.25&&S.sd(t.L.foot,p[0],p[2])>1.5))p[1]=y;}
 let F=[];for(let i=0;i<M.tri.length;i+=3){const f=[M.tri[i],M.tri[i+1],M.tri[i+2]],c=[0,1,2].map(q=>(X[f[0]][q]+X[f[1]][q]+X[f[2]][q])/3);if(rim(c[0],c[2])<.55)continue;if(c[1]<-1.35&&!S.column(c[0],c[2]).land.some(l=>l[1]>-3.5)&&!HARD(c[0],c[2]))continue;/* deep sand */F.push(f);}
 // the south part begins where the north part ends
 const cut=-10;F=F.filter(f=>{const z=(X[f[0]][2]+X[f[1]][2]+X[f[2]][2])/3;return P.id==='north'?z<cut:z>=cut;});
 F=clip(X,F);
 for(const p of X){const r=rim(p[0],p[2]),d=S.shoreD(p[0],p[2]),o=oldIn(p[0],p[2]),up=p[1]>.35||S.wayDist(p[0],p[2])<2.5&&r>1.2;p[1]+=up?0:o>-2&&d>0?-.08+(.08+.12*sm(2,5,d))*sm(.6,2.4,r):0;}
 {const m=new Map(),Y=[];F=F.map(f=>f.map(i=>{let k=m.get(i);if(k===undefined){m.set(i,k=Y.length);Y.push(X[i]);}return k;}));X.length=0;X.push(...Y);}
 const raw=F.length,k0=kinds(X,F);F=thin(X,F,P.want,p=>p[1]<-1?.25:S.wayDist(p[0],p[2])<WR?p[2]>0?WS:WN:Math.abs(p[0]+461)<14&&Math.abs(p[2]+70)<15&&p[1]>4&&p[1]<16?5:p[1]<.6?2.2:1,t=>k0[t]);
 for(const f of F)for(const i of f){const p=X[i],w=S.wayNear(p[0],p[2]),q=S.LANDS.map(L=>S.wayAt(L.id,p[0],p[2])).sort((a,b)=>b[0]-a[0])[0];if(w.d<SN&&Math.abs(p[1]-q[1])<1.4)p[1]=q[1];}// the ways: exactly their height
 const kind=kinds(X,F),N=F.map(f=>cross(...f.map(i=>X[i]))),U=N.map(norm),by=X.map(()=>[]);F.forEach((f,t)=>{for(const i of f)by[i].push(t);});
 // corners: parted where ground meets rock and where rock folds sharply
 /* one phase of the beds for the whole of a face: between two bodies of rock it must not run (look.ts LAYERS) */const phaseAt=(x,z)=>S.STACKS.find(s=>hyp(x-s[0],z-s[1])<s[2]+1)?.[5]??S.LANDS.map(L=>[S.sd(L.foot,x,z),L.seed]).sort((a,b)=>b[0]-a[0])[0][1];
 const V=[],at=new Map(),out=[];F.forEach((f,t)=>{const ph=kind[t]?phaseAt((X[f[0]][0]+X[f[1]][0]+X[f[2]][0])/3,(X[f[0]][2]+X[f[1]][2]+X[f[2]][2])/3):0;for(const i of f){const w=[0,0,0],p=X[i];let g=0;for(const o of by[i])if(kind[o]===kind[t]&&(kind[t]===0||U[o][0]*U[t][0]+U[o][1]*U[t][1]+U[o][2]*U[t][2]>.5)){for(let q=0;q<3;q++)w[q]+=N[o][q]/Math.sqrt(hyp(...N[o])||1);g++;}
   let m=norm(w);if(!(hyp(...m)>.5))m=U[t];if(kind[t]===0){const s=1-sm(0,1,rim(p[0],p[2])/2.4);if(s>0&&p[1]<.6)m=norm([m[0]*(1-s),m[1]*(1-s)+s,m[2]*(1-s)]);}
   const key=i+':'+kind[t]+':'+ph+':'+m.map(v=>Math.round(v*24)).join();let j=at.get(key);if(j===undefined){at.set(key,j=V.length);V.push({p,m,k:kind[t],i,w:ph});}out.push(j);}});
 /* grass hangs only where a lawn is near above, not over every ledge */const lawns=F.flatMap((f,t)=>kind[t]?[]:[[0,1,2].map(q=>(X[f[0]][q]+X[f[1]][q]+X[f[2]][q])/3),...f.map(i=>X[i])]).filter(c=>c[1]>2.6),lawnBy=(x,y,z)=>lawns.some(c=>c[1]>y-.8&&c[1]<y+6&&hyp(c[0]-x,c[2]-z)<3.6);
 // what the ground's paint wants to know (skinMaterial.ts aMix, aShore)
 for(const v of V){const [x,y,z]=v.p,d=S.shoreD(x,z),w=wob(x,z),n=S.wayNear(x,z);v.d=Math.max(-3,Math.min(9.5,d));if(v.k){v.g=0;v.y=lawnBy(x,y,z)?under(x,y,z):6;continue;}
  const sandy=S.HIDDEN.some(h=>hyp(x-h[0],z-h[1])<h[2]+4)?1:0;v.g=Math.max(-6,Math.min(6,Math.min((y-.55-.12*w)*3.2,rim(x,z)-1.6-.4*w,sandy?(y-1.7)*3:9,/* at the foot of a face: sand */y<3.4&&S.wayDist(x,z)>2.6&&[[3.5,0],[-3.5,0],[0,3.5],[0,-3.5]].some(([a,b])=>S.topAt(x+a,z+b).h>y+3.6)?-3:9)));v.y=Math.max(-6,Math.min(6,n.d*n.s));const f=(-288*v.m[0]+252*v.m[1]+198*v.m[2])/431;v.w=1+.22*sm(.6,.95,f)-.16*sm(.62,.2,f);}
 for(const q of S.STONES)if((q[1]<cut)===(P.id==='north'))for(const f of stone(q)){const m=norm(cross(...f));for(const p of f){const key='s'+q[4]+':'+p.map(v=>v.toFixed(2))+m.map(v=>Math.round(v*24));let j=at.get(key);if(j===undefined){at.set(key,j=V.length);V.push({p,m,k:1,i:-V.length-1,g:0,y:6,w:q[4]%5,d:-3});}out.push(j);}}
 files.push({P,V,out,kind,raw,X,F});console.log(P.id,'fine',raw,'kept',F.length,'ground',kind.filter(k=>!k).length,'corners',V.length,'places',new Set(out.map(j=>V[j].i)).size,(Date.now()-t0)+' ms');}
module.exports={files};
fs.mkdirSync(path.join(__dirname,'../../lib/town/shoreWest'),{recursive:true});require('./write.cjs')(files);
