// Rising shores (Dec 30 2026, owner: "their island has hills and topography on the main island ... on the shore have it slope up more to
// give it more of an island feel"). Behind `?shorehills=1` (gate.ts), off by default. This file: the shared builder, no three.js.
//
// A LOFT is a hill between a closed outline (where it meets the water, the old sand or the lawn) and a ridge line. One rule for every
// hill of the family (the cove's headland, the causeway's shoulders, Coral Cay's bluff), so they share slopes, rock and planting:
//  - each outline point says what the edge is: `rock` (how high the rock face stands there, m; 0 = none) and `sand` (how wide the pale
//    beach is, m). Between the edge and the ridge lies grass.
//  - the rock faces are drawn from here (flat, layered, vertex colours); the ground between them is ground.ts, which reads its height off this shape.
export type P2={x:number;z:number};
export type Edge={x:number;z:number;/** height of the rock face, m */rock?:number;/** width of the beach, m */sand?:number;/** true = this edge lies on dry ground at height y (default: the water's edge) */land?:number};
export type Ridge={x:number;z:number;h:number};
/** Triangles for one mesh. `mix`: on the ground [metres into the grass, metres across the trail, the trail's half width, how light the lawn is], all 0 on rock; `shore`: metres from the water. */
export type Shell={pos:number[];nor:number[];col:number[];mix:number[];shore:number[];index:number[]};
export const newShell=():Shell=>({pos:[],nor:[],col:[],mix:[],shore:[],index:[]});
/** One corner of a rock face. */
const rockCorner=(out:Shell,p:readonly number[],n:readonly number[],c:readonly number[])=>{out.index.push(out.pos.length/3);out.pos.push(p[0],p[1],p[2]);out.nor.push(n[0],n[1],n[2]);out.col.push(c[0],c[1],c[2]);out.mix.push(0,9,.3,-1);out.shore.push(-9);/* the west cliffs' own stone, its beds and its wet foot (shoreWest/look.ts ROCK), on every rock of the cove: the two coasts are one island (Jan 1 2027) */};

/** A repeatable scatter value 0..1. */
export const jit=(i:number,k=0)=>{const s=Math.sin(i*127.1+k*311.7+17.3)*43758.5453;return s-Math.floor(s);};
export const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const srgb=(v:number)=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
export type RGB=[number,number,number];
/** Linear colour of a hex tone. */
export const lin=(hex:string):RGB=>[1,3,5].map(i=>srgb(parseInt(hex.slice(i,i+2),16)/255)) as RGB;
const TONE=[1,1.25,.64];const green=(hex:string):RGB=>{const c=lin(hex);return [c[0]*TONE[0],c[1]*TONE[1],c[2]*TONE[2]];};
/** The island's own tones (comicSummit.ts TONE / STONE, summitIsleWorld.ts sand). */
export const PAINT={lawn:green('#608870'),sun:green('#76a07f'),dry:green('#7fa384'),cool:green('#4c7866'),deep:green('#3e6758'),
 sand:lin('#f1d6a1'),wet:lin('#dfc99e'),worn:lin('#d9c08d'),
 rock:['#aaa395','#9b9488','#b6ae9f','#8d8679'].map(lin),crack:lin('#6f695f'),foot:lin('#67625a'),moss:green('#587f63')} as const;
export const mixc=(a:readonly number[],b:readonly number[],t:number):RGB=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];

/** Catmull-Rom through a list (closed or open), carrying every numeric field; a point every ~`step(i)` metres. */
export function spline<T extends P2>(pts:readonly T[],closed:boolean,step:number|((a:T,b:T)=>number)):T[]{
 const n=pts.length,out:T[]=[],keys=[...new Set(pts.flatMap(p=>Object.keys(p)))] as (keyof T)[],v=(p:T,k:keyof T)=>(p[k] as unknown as number)??0;
 for(let i=0;i<(closed?n:n-1);i++){const g=(k:number)=>pts[closed?(k+n)%n:Math.max(0,Math.min(n-1,k))],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);
  const len=Math.hypot(c.x-b.x,c.z-b.z),m=Math.max(1,Math.round(len/(typeof step==='number'?step:step(b,c))));
  for(let j=0;j<m;j++){const t=j/m,o={} as T;for(const k of keys){const lineOnly=k!=='x'&&k!=='z',p=v(b,k),q=v(c,k);
    (o as Record<string,unknown>)[k as string]=lineOnly?p+(q-p)*t:.5*(2*p+(q-v(a,k))*t+(2*v(a,k)-5*p+4*q-v(d,k))*t*t+(3*p-v(a,k)-3*q+v(d,k))*t*t*t);}out.push(o);}}
 if(!closed)out.push({...pts[n-1]});return out;}

/** Water level (waterDepth.ts WATER_LEVEL) and how far a rock face goes on under it. */
export const SEA=-.43,FOOT=-1.5;
export type LoftSpec={edge:readonly Edge[];ridge:readonly Ridge[];/** grass rings between edge and ridge */rings?:number;/** rock layers */layers?:number;seed?:number;/** metres between edge points: rock, soft */step?:readonly [number,number];
 /** How the grass climbs: 0 = a plain dome, 1 = a long hollow foot. */hollow?:number};
export type Col={pts:[number,number,number][];rock:number;sand:number;land:boolean};
export type Loft={spec:LoftSpec;cols:Col[];ridgeAt:(t:number)=>Ridge;skirt:number;rings:number;outline:P2[]};

export function loft(spec:LoftSpec):Loft{
 const rings=spec.rings??6,layers=spec.layers??6,seed=spec.seed??1,[sr,ss]=spec.step??[2.7,3.6],hollow=spec.hollow??.35;
 let area=0;spec.edge.forEach((a,i)=>{const b=spec.edge[(i+1)%spec.edge.length];area+=a.x*b.z-b.x*a.z;});const edge=spline(area<0?spec.edge:[...spec.edge].reverse(),true,(a,b)=>((a.rock??0)+(b.rock??0)>1?sr:ss)),ridge=spline(spec.ridge,false,2);
 // The ridge as a line by length.
 const at:number[]=[0];for(let i=1;i<ridge.length;i++)at.push(at[i-1]+Math.hypot(ridge[i].x-ridge[i-1].x,ridge[i].z-ridge[i-1].z));const total=at[at.length-1];
 const ridgeAt=(s:number):Ridge=>{s=Math.max(0,Math.min(total,s));let i=1;while(i<ridge.length-1&&at[i]<s)i++;const t=(s-at[i-1])/(at[i]-at[i-1]||1),a=ridge[i-1],b=ridge[i];return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),h:mix(a.h,b.h,t)};};
 // Each edge point looks at the nearest ridge point; smoothed round the hill so that neighbouring rays never cross.
 const n=edge.length;let near=edge.map(e=>{let best=1e9,bs=0;for(let k=0;k<=80;k++){const s=total*k/80,r=ridgeAt(s),d=Math.hypot(r.x-e.x,r.z-e.z);if(d<best){best=d;bs=s;}}return bs;});
 for(let q=0;q<3;q++)near=near.map((v,i)=>(near[(i+n-1)%n]+2*v+near[(i+1)%n])/4);
 const cols:Col[]=[];
 for(let i=0;i<n;i++){const e=edge[i],r=ridgeAt(near[i]),L=Math.hypot(r.x-e.x,r.z-e.z)||1,ux=(r.x-e.x)/L,uz=(r.z-e.z)/L,isLand=(e as {land?:number}).land!==undefined&&spec.edge.some(p=>p.land!==undefined)&&nearLand(spec.edge,e);
  const rock=Math.max(0,e.rock??0),sand=Math.max(0,e.sand??0),k=sm(.3,1.6,rock),pts:Col['pts']=[];
  // Rock: buttresses (slow) and columns (every point), so the face breaks into planes instead of a smooth wall.
  const butt=(Math.sin(i*.9+seed)*.55+Math.sin(i*.37+seed*2.1)*.7)*k,column=(jit(i,seed)-.5)*1.7*k;
  for(let j=0;j<=layers;j++){const f=j/layers;
   // the beach's own section: under the water's edge to the top of the sand
   const sandD=sand*f,sandY=isLand?(e.land??0)-.06+.06*Math.min(1,f*3):mix(-.62,.75,Math.pow(f,.85));
   // the rock's section: layers of uneven height, each set back a little; the lower ones stand out like a foot
   const lay=(f+(j>0&&j<layers?(jit(j,seed+5)-.5)*.55/layers:0)),ry=mix(isLand?(e.land??0)-.4:FOOT,(isLand?e.land??0:0)+rock,lay)+(j>0&&j<layers?(jit(i*3+j,seed+9)-.5)*Math.min(.9,rock*.09):0);
   const batter=.5+rock*.17,ledge=(jit(j,seed+3)-.5)*.9+(jit(i+j*31,seed+4)-.5)*.8,rd=(batter*Math.pow(lay,.8)+ledge*(j>0&&j<layers?1:.25)-(1-lay)*.7)+butt+column*(.55+.45*jit(i*5+j,seed+6));
   const d=mix(sandD,rd,k),y=mix(sandY,ry,k);pts.push([e.x+ux*d,y,e.z+uz*d]);}
  const top=pts[layers],d0=Math.hypot(r.x-top[0],r.z-top[2])||1,y0=top[1];
  for(let j=1;j<=rings;j++){const t=j/rings,ease=hollow*sm(0,1,t)+(1-hollow)*(1-(1-t)*(1-t));pts.push([top[0]+(r.x-top[0])*t,y0+(r.h-y0)*mix(ease,1-(1-t)*(1-t),k*.6),top[2]+(r.z-top[2])*t]);}
  cols.push({pts,rock,sand,land:isLand});void d0;}
 return {spec,cols,ridgeAt,skirt:layers,rings,outline:edge.map(e=>({x:e.x,z:e.z}))};}
function nearLand(list:readonly Edge[],e:P2){let best=1e9,l=false;for(const p of list){const d=Math.hypot(p.x-e.x,p.z-e.z);if(d<best){best=d;l=p.land!==undefined;}}return l;}

/** The soft part of a loft (sand and grass) as bare triangles, to read heights off. */
export function softFaces(L:Loft):number[]{const {cols,skirt,rings}=L,n=cols.length,out:number[]=[];for(let i=0;i<n;i++){const A=cols[i],B=cols[(i+1)%n],k=(sm(.3,1.6,A.rock)+sm(.3,1.6,B.rock))/2;for(let j=k>.35?skirt:0;j<skirt+rings;j++){const a=A.pts[j],b=B.pts[j],c=B.pts[j+1],d=A.pts[j+1];out.push(...a,...b,...c,...a,...c,...d);}}return out;}
/** The rock faces of a loft, painted: flat faces, layered tones, light ledges, a dark wet foot. `pair(i)` = there is rock between columns i and i+1. */
export function layRock(out:Shell,L:Loft,pair:(i:number)=>boolean){
 const {cols,skirt,spec}=L,n=cols.length,seed=spec.seed??1;
 for(let i=0;i<n;i++){if(!pair(i))continue;const A=cols[i],B=cols[(i+1)%n];
  for(let j=0;j<skirt;j++){const a=A.pts[j],b=B.pts[j],c=B.pts[j+1],d=A.pts[j+1],tris=jit(i*7+j,seed+11)>.5?[[a,b,d],[b,c,d]]:[[a,b,c],[a,c,d]];
   tris.forEach(([p,q,r],m)=>{const u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],w=[r[0]-p[0],r[1]-p[1],r[2]-p[2]],x=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(x[0],x[1],x[2]);if(l<1e-5)return;
    const fn=[x[0]/l,x[1]/l,x[2]/l],cy=(p[1]+q[1]+r[1])/3,id=i*13+j*5+m,band=PAINT.rock[(j*2+Math.floor(jit(j,seed+21)*4)+(jit(i,seed+22)>.7?1:0))%4];
    let col:RGB=mixc(band,PAINT.rock[Math.floor(jit(id,seed+23)*4)],.45);col=mixc(col,PAINT.crack,.55*sm(.62,.95,jit(i,seed+24))+.22*jit(id,seed+25));
    col=mixc(col,PAINT.rock[2],sm(.45,.9,fn[1])*.7);if(j>=skirt-1)col=mixc(col,PAINT.moss,sm(.25,.7,fn[1])*.6);col=mixc(PAINT.foot,col,sm(-.5,.75,cy));for(const v of [p,q,r])rockCorner(out,v,fn,col);});}}}
/** A boulder: a squashed, jittered 20-sided stone in the island's rock tones. */
const ICO=(()=>{const t=(1+Math.sqrt(5))/2,v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(p=>p.map(q=>q/Math.hypot(1,t))),f=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];return {v,f};})();
export function boulder(out:Shell,x:number,y:number,z:number,r:number,seed:number,squash=.72,/** what lies under this is left out */from=SEA-.9){const P=ICO.v.map((q,i)=>{const k=r*(.78+.44*jit(i,seed));return [x+q[0]*k,y+q[1]*k*squash,z+q[2]*k];});
 for(let i=0;i<60;i+=3){const a=P[ICO.f[i]],b=P[ICO.f[i+1]],c=P[ICO.f[i+2]],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(n[0],n[1],n[2])||1,cy=(a[1]+b[1]+c[1])/3;if(cy<from)continue;
  let col=mixc(PAINT.rock[Math.floor(jit(i,seed+1)*4)],PAINT.rock[(seed+i)%4],.5);col=mixc(col,PAINT.rock[2],Math.max(0,n[1]/l)*.6);col=mixc(PAINT.foot,col,sm(-.55,.35,cy));for(const p of [a,b,c])rockCorner(out,p,[n[0]/l,n[1]/l,n[2]/l],col);}}
/** A crag: a tapering stack of tall broken facets out of the water. `rows` = [height, radius, x off, z off] from the foot to the top. */
export type Crag={x:number;z:number;sides:number;seed:number;rows:readonly (readonly [number,number,number,number])[]};
export function crag(out:Shell,c:Crag){const n=c.sides,R=c.rows.map(([y,r,dx,dz],l)=>Array.from({length:n},(_,s)=>{const a=(s+.55*(jit(s,c.seed)-.5)+(l%2)*.18)/n*Math.PI*2,k=r*(.84+.32*jit(s*3+l,c.seed+5));return [c.x+dx+Math.cos(a)*k,y+(l&&l<c.rows.length?(jit(s+l*7,c.seed+9)-.5)*r*.55:0),c.z+dz+Math.sin(a)*k];})),top=c.rows[c.rows.length-1],tip=[c.x+top[2]*1.06,top[0]+top[1]*.9,c.z+top[3]*1.06];
 const face=(p:number[],q:number[],r:number[],s:number)=>{const u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],w=[r[0]-p[0],r[1]-p[1],r[2]-p[2]],m=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(m[0],m[1],m[2])||1,cy=(p[1]+q[1]+r[1])/3;
  /* one tone a side, so the tall planes read from afar */let col=mixc(PAINT.rock[Math.floor(jit(s,c.seed+1)*4)],PAINT.rock[(c.seed+s)%4],.35);col=mixc(col,PAINT.rock[2],Math.max(0,m[1]/l)*.5);col=mixc(PAINT.foot,col,sm(-.55,.45,cy));for(const v of [p,q,r])rockCorner(out,v,[m[0]/l,m[1]/l,m[2]/l],col);};
 for(let l=0;l+1<R.length;l++)for(let s=0;s<n;s++){const a=R[l][s],b=R[l][(s+1)%n],d=R[l+1][s],e=R[l+1][(s+1)%n];if((s+l)%2){face(a,d,b,s);face(b,d,e,s);}else{face(a,d,e,s);face(a,e,b,s);}}
 const T=R[R.length-1];for(let s=0;s<n;s++)face(T[s],tip,T[(s+1)%n],s);}
export const triangles=(s:Shell)=>s.index.length/3;
