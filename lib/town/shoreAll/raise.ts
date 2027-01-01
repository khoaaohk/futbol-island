// Carries the finished island up onto the raised town (?shore=1). The island is built exactly as today, on today's ground (elevation.ts holdLate), so
// every rule of its builders keeps working and the level town looks as it always did; then everything goes up once, before the pieces are merged:
//  - a thing (a tagged prop, a group, a palm, a bench) goes up WHOLE, by the ground under its foot; on a slope what touches the ground follows it down;
//  - what lies on the ground or runs along it (paths, kerbs, fences, walls, contact shade) follows it corner by corner, cut where the ground bends
//    (shoreHills/drape.ts: a rule that looks at one edge alone, so neighbours are cut alike and never crack);
//  - every record with a height (colliders, floors, roofs, lamps, signals) goes up by the ground at its own spot.
// Where the ground is not raised (beach, rails, stations, other islands) nothing is touched: not a number changes.
// It runs in the build, so the baked pieces hold it: a phone that takes them does none of this. three.js is handed in: no import, no chunk pulled forward.
import {thin} from './thin';
import type * as THREE from 'three';
import {liftPiece,type Lift,type Piece} from '../shoreHills/drape';
import {WALLS} from './plateau.data';
import {WAY} from './north.data';
import {dealTiles} from './lawnTiles';
import {onRock} from './isleBanks';
type T3=typeof THREE;
/** A thing wider than this on the ground is laid along it, not stood on it. */
const WIDE=3.5,EPS=1e-4,FOOT=.14;
export type RaiseStats={whole:number;stood:number;laid:number;instances:number;added:number;feet:number;records:number;later:string[]};
type Mesh=THREE.Mesh<THREE.BufferGeometry>;
const isMesh=(o:THREE.Object3D):o is Mesh=>!!(o as THREE.Mesh).isMesh&&!!(o as Mesh).geometry?.getAttribute?.('position');
const drawable=(o:THREE.Object3D)=>isMesh(o)||(o as THREE.LineSegments).isLine||(o as THREE.Points).isPoints;
/** Lowest and highest lift under a box, 1 m apart at most: a slope between two corners counts too. */
function span(at:Lift,x0:number,x1:number,z0:number,z1:number){let lo=1e9,hi=-1e9;const nx=Math.max(1,Math.min(400,Math.ceil(x1-x0))),nz=Math.max(1,Math.min(400,Math.ceil(z1-z0)));
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const v=at(x0+(x1-x0)*i/nx,z0+(z1-z0)*j/nz);if(v<lo)lo=v;if(v>hi)hi=v;}return {lo,hi};}
/** Nothing on the ground spans a low wall: what crosses its line is cut there, and the two halves keep a centimetre from it (inside the wall's stone), so
 *  each takes the height of its own side. */
function atWalls(p:Piece&{starts?:readonly number[]}):{piece:Piece;starts?:number[]}{let {pos}=p,index=p.index,count=p.count,data=p.data,starts=p.starts?[...p.starts]:undefined;const G=.01;
 for(const w of WALLS as readonly {axis:string;at:number;from:number;to:number}[]){const u=w.axis==='x'?0:2,v=2-u;let hit=false;
  const over=(i:number)=>{let lo=1e9,hi=-1e9,a=1e9,b=-1e9,y=1e9;for(let k=0;k<3;k++){const q=index[i+k]*3;lo=Math.min(lo,pos[q+u]);hi=Math.max(hi,pos[q+u]);a=Math.min(a,pos[q+v]);b=Math.max(b,pos[q+v]);y=Math.min(y,pos[q+1]);}return lo<w.at-G&&hi>w.at+G&&b>w.from&&a<w.to&&y<1.2;};
  for(let i=0;i<count&&!hit;i+=3)hit=over(i);if(!hit)continue;
  const P=Array.from(pos),D=data.map(d=>Array.from(d.array as ArrayLike<number>)),out:number[]=[],at:number[]=[],made=new Map<string,number>();let k0=0;
  const on=(a:number,b:number,s:number)=>{const key=Math.min(a,b)+','+Math.max(a,b)+','+s;let n=made.get(key);if(n!==undefined)return n;n=P.length/3;const t=(w.at-P[a*3+u])/(P[b*3+u]-P[a*3+u]);for(let c=0;c<3;c++)P.push(c===u?w.at+s*G:P[a*3+c]+(P[b*3+c]-P[a*3+c])*t);data.forEach((d,q)=>{for(let c=0;c<d.size;c++)D[q].push(D[q][a*d.size+c]+(D[q][b*d.size+c]-D[q][a*d.size+c])*t);});made.set(key,n);return n;};
  for(let i=0;i<count;i+=3){while(starts&&k0<starts.length&&starts[k0]<=i){at.push(out.length);k0++;}const t=[index[i],index[i+1],index[i+2]];if(!over(i)){out.push(...t);continue;}
   for(const s of [-1,1]){const poly:number[]=[];for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],da=(P[a*3+u]-w.at)*s,db=(P[b*3+u]-w.at)*s;if(da>=G)poly.push(a);if(da>=G!==db>=G&&da*db<0)poly.push(on(a,b,s));}for(let k=2;k<poly.length;k++)out.push(poly[0],poly[k-1],poly[k]);}}
  if(starts){while(k0++<starts.length)at.push(out.length);starts=at;}pos=new Float32Array(P);index=out;count=out.length;data=data.map((d,q)=>({...d,array:D[q]}));}
 return {piece:{index,count,pos,data},starts};}
/** A geometry laid over the lift, or null where it is level: attributes kept in their form, normals lean with the ground. `was`: the old ground, for what
 *  counts as high (never cut). */
/** From here east (the road to Coral Cay, the islets, the cay) sheets are cut coarser: soft slopes, no paving to follow. */
const EAST=240;
export function laid(T:T3,g:THREE.BufferGeometry,m:THREE.Matrix4,at:Lift,was:Lift,tol:number|((x:number,z:number)=>number)=.03,minEdge:number|((x:number,z:number)=>number)=2,starts?:readonly number[]):{geometry:THREE.BufferGeometry;added:number;starts?:number[]}|null{
 const P=g.getAttribute('position'),n=P.count,pos=new Float32Array(n*3),high=new Float32Array(n),v=new T.Vector3();let any=false;
 for(let i=0;i<n;i++){v.fromBufferAttribute(P as THREE.BufferAttribute,i).applyMatrix4(m);pos[i*3]=v.x;pos[i*3+1]=v.y-was(v.x,v.z);pos[i*3+2]=v.z;high[i]=v.y;if(at(v.x,v.z)>EPS)any=true;}void any;
 const names=Object.keys(g.attributes).filter(k=>k!=='position'),attrs=names.map(k=>g.getAttribute(k) as THREE.BufferAttribute),data=attrs.map(a=>{const s=a.itemSize,o=new Float32Array(n*s);for(let i=0;i<n;i++)for(let c=0;c<s;c++)o[i*s+c]=a.getComponent(i,c);return {array:o,size:s,whole:false};});
 const idx=g.index?g.index.array:Uint32Array.from({length:n},(_,i)=>i),count=g.index?g.index.count:n;
 const cut=atWalls({index:idx,count,pos,data:[...data,{array:high,size:1,whole:false}],starts}),r=liftPiece(cut.piece,at,tol,1.2,minEdge,cut.starts);if(!r)return null;
 /* only the corners it uses: the lawn's and the contact shadows' tiles share one list of corners, and bounds over all of it would draw every tile always */
 {const map=new Int32Array(r.pos.length/3).fill(-1),keep:number[]=[];for(let i=0;i<r.index.length;i++){const k=r.index[i];if(map[k]<0){map[k]=keep.length;keep.push(k);}r.index[i]=map[k];}
  const pick=(a:ArrayLike<number>,s:number)=>{const o=new Float32Array(keep.length*s);keep.forEach((k,i)=>{for(let c=0;c<s;c++)o[i*s+c]=a[k*s+c];});return o;};if(keep.length<map.length){r.pos=pick(r.pos,3);r.data=r.data.map((d,q)=>pick(d,q<data.length?data[q].size:1)) as unknown as typeof r.data;}
  else for(let i=0;i<r.index.length;i++)r.index[i]=keep[r.index[i]];}
 const N=r.pos.length/3,inv=m.clone().invert(),out=new Float32Array(N*3),ys=r.data[data.length],ng=new T.BufferGeometry();
 for(let i=0;i<N;i++){const x=r.pos[i*3],z=r.pos[i*3+2];v.set(x,ys[i]+at(x,z),z).applyMatrix4(inv);out[i*3]=v.x;out[i*3+1]=v.y;out[i*3+2]=v.z;}
 ng.setAttribute('position',new T.BufferAttribute(out,3));
 names.forEach((k,q)=>{const a=attrs[q],s=a.itemSize,A=a.array.constructor as new(n:number)=>Float32Array,b=new T.BufferAttribute(new A(N*s),s,a.normalized);for(let i=0;i<N;i++)for(let c=0;c<s;c++)b.setComponent(i,c,r.data[q][i*s+c]);ng.setAttribute(k,b);});
 const na=ng.getAttribute('normal') as THREE.BufferAttribute|undefined;if(na){const nm=new T.Matrix3().getNormalMatrix(m),back=new T.Matrix3().getNormalMatrix(inv);for(let i=0;i<N;i++){v.fromBufferAttribute(na,i).applyMatrix3(nm);if(v.y<.5)continue;const x=r.pos[i*3],z=r.pos[i*3+2],l=at(x,z),
   // a wall's step is no slope: only the side one stands on counts
   s1=at(x+.5,z)-l,s2=l-at(x-.5,z),s3=at(x,z+.5)-l,s4=l-at(x,z-.5),gx=Math.abs(s1)<Math.abs(s2)?s1*2:s2*2,gz=Math.abs(s3)<Math.abs(s4)?s3*2:s4*2;if(!gx&&!gz)continue;
   const y=v.y;v.x-=gx*y;v.z-=gz*y;v.normalize().applyMatrix3(back).normalize();na.setXYZ(i,v.x,v.y,v.z);}}
 ng.setIndex(new T.BufferAttribute(N>65535?new Uint32Array(r.index):new Uint16Array(r.index),1));ng.userData=g.userData;ng.name=g.name;{const a=ng as {type:string;parameters?:unknown},b=g as {parameters?:unknown};a.type=g.type;if(b.parameters)a.parameters=b.parameters;}ng.computeBoundingBox();ng.computeBoundingSphere();
 return {geometry:ng,added:(r.index.length-count)/3,starts:r.starts};}
/** The cove's one mesh (bank, knolls, rocks): up with the town where the town is the higher. Its first triangles are the ones that cast a shadow. */
export function raiseCove(T:T3,mesh:THREE.Mesh,at:Lift,was:Lift){mesh.updateMatrixWorld(true);const first=mesh.userData.shadowCount as number,r=laid(T,mesh.geometry,mesh.matrixWorld,at,was,.03,1.5,[first]);if(!r)return 0;const g=r.geometry,n=r.starts?.[0]??first;mesh.geometry.dispose();mesh.geometry=g;mesh.userData.shadowCount=n;
 mesh.onBeforeShadow=()=>{g.setDrawRange(0,n);};mesh.onAfterShadow=()=>{g.setDrawRange(0,Infinity);};return r.added;}
/** Where a straight run on the ground needs a corner: lines of the height field's own 2 m lattice, the ones the ground does not bend at left out. The
 *  same rule for a deck and for the seams on it, so they keep their distance. */
const LAT=2,LEVELNESS=.006;
function stations(from:number,to:number,height:(s:number)=>number[]):number[]{const all=[from];for(let q=Math.floor(from/LAT)*LAT+LAT;q<to-.01;q+=LAT)if(q>from+.01)all.push(q);all.push(to);
 const H=all.map(height),keep=[0];let a=0;while(a<all.length-1){let b=a+1;for(let c=a+2;c<all.length;c++){let ok=true;for(let k=a+1;k<c&&ok;k++){const t=(all[k]-all[a])/(all[c]-all[a]);for(let r=0;r<H[k].length;r++)if(Math.abs(H[a][r]+(H[c][r]-H[a][r])*t-H[k][r])>LEVELNESS){ok=false;break;}}if(!ok)break;b=c;}keep.push(b);a=b;}
 return keep.map(i=>all[i]);}
/** A long flat box on the ground (a boardwalk, the seam of its planks, a kerb) as slices: cutting its twelve triangles corner by corner made
 *  thousands of slivers of each. Top, sides where it is thick enough to show one, no underside. null: not such a box. */
function sliced(T:T3,c:Mesh,at:Lift,was:Lift):{geometry:THREE.BufferGeometry;added:number}|null{
 const g=c.geometry as THREE.BufferGeometry&{parameters?:{width:number;height:number;depth:number;widthSegments?:number}},p=g.parameters,e=c.matrixWorld.elements;
 if(g.type!=='BoxGeometry'||!p||(p.widthSegments??1)!==1||g.getAttribute('position').count!==24||p.height>.35||Math.max(p.width,p.depth)<4||Math.abs(e[0]-1)+Math.abs(e[5]-1)+Math.abs(e[10]-1)>1e-6)return null;
 if(Object.keys(g.attributes).some(k=>k!=='position'&&k!=='normal'&&k!=='uv'))return null;const X=e[12],Y=e[13],Z=e[14],hh=p.height/2;if(Y-was(X,Z)>.6)return null;
 /* where its corners stand NOW: a slab that ends at the street was cut short after it was made (world.ts clipToStreets), and by its first size it ran on over the pavement (owner, Dec 31 2026: "path goes onto the sidewalk") */
 const Q=g.getAttribute('position');let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(let i=0;i<24;i++){const x=Q.getX(i),z=Q.getZ(i);a0=Math.min(a0,x);a1=Math.max(a1,x);b0=Math.min(b0,z);b1=Math.max(b1,z);}if(a1-a0<.01||b1-b0<.01)return null;
 for(let i=0;i<24;i++){const x=Q.getX(i),z=Q.getZ(i);if(Math.min(x-a0,a1-x)>1e-4||Math.min(z-b0,b1-z)>1e-4||Math.abs(Math.abs(Q.getY(i))-hh)>1e-4)return null;}/* bent some other way: corner by corner (laid) */
 const x0=X+a0,x1=X+a1,z0=Z+b0,z1=Z+b1,W=a1-a0,D=b1-b0;for(const w of WALLS){const [a,b,c,d]=w.axis==='x'?[x0,x1,z0,z1]:[z0,z1,x0,x1];if(a<w.at&&b>w.at&&d>w.from&&c<w.to)return null;}/* over a low wall: cut there (atWalls) */
 const across=(a:number,b:number)=>{const n=Math.max(1,Math.ceil((b-a)/LAT));return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);},zs=across(z0,z1),xs=across(x0,x1);
 const U=stations(x0,x1,x=>zs.map(z=>at(x,z))),V=stations(z0,z1,z=>xs.map(x=>at(x,z))),pos:number[]=[],nor:number[]=[],uv:number[]=[],index:number[]=[];
 const put=(x:number,y:number,z:number,n:readonly number[],u:number,v:number)=>{pos.push(x-X,y+at(x,z),z-Z);nor.push(n[0],n[1],n[2]);uv.push(u,v);return pos.length/3-1;},nx=U.length,nz=V.length;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)put(U[i],hh,V[j],[0,1,0],(U[i]-x0)/W,1-(V[j]-z0)/D);
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,d=a+nx,f=d+1;index.push(a,d,b,d,f,b);}
 const side=(L:readonly number[],place:(s:number)=>[number,number],n:readonly number[],len:number,flip:boolean)=>{const base=pos.length/3;for(const s of L){const [x,z]=place(s),u=(s-L[0])/len;put(x,hh,z,n,u,1);put(x,-hh,z,n,u,0);}for(let i=0;i<L.length-1;i++){const a=base+i*2,b=a+1,d=a+2,f=a+3;if(flip)index.push(a,d,b,b,d,f);else index.push(a,b,d,b,f,d);}};
 if(p.height>.02){side(U,s=>[s,z1],[0,0,1],W,false);side(U,s=>[s,z0],[0,0,-1],W,true);side(V,s=>[x1,s],[1,0,0],D,true);side(V,s=>[x0,s],[-1,0,0],D,false);}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(g.getAttribute('normal'))o.setAttribute('normal',new T.Float32BufferAttribute(nor,3));if(g.getAttribute('uv'))o.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.setIndex(index);
 const N=o.getAttribute('normal');if(N)for(let i=0;i<nx*nz;i++){const x=pos[i*3]+X,z=pos[i*3+2]+Z,q=.5,gx=(at(x+q,z)-at(x-q,z)),gz=(at(x,z+q)-at(x,z-q));if(Math.abs(gx)+Math.abs(gz)>1.2)continue;const l=Math.hypot(gx,1,gz);N.setXYZ(i,-gx/l,1/l,-gz/l);}
 const k=o as {type:string;parameters?:unknown};k.type=g.type;k.parameters=p;o.userData=g.userData;o.name=g.name;o.computeBoundingBox();o.computeBoundingSphere();return {geometry:o,added:index.length/3-12};}
/** The metres of raised ground under or beside something laid on it (a path, a kerb, a trail): there the lawn has to follow the ground as closely as the paving does.
 *  Cut coarser, it came through the paving, and the path to North Beach was gone under the grass for 15 m. Filled by raiseTown, read by raiseGround. */
const PAVED=new Set<number>(),spot=(x:number,z:number)=>Math.floor(x+2048)*4096+Math.floor(z+2048),paved=(x:number,z:number)=>PAVED.has(spot(x,z));
function pave(pos:ArrayLike<number>,index:ArrayLike<number>,m:THREE.Matrix4,at:Lift,walk:Lift){const e=m.elements,w=(i:number)=>{const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];return [e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]];};
 for(let i=0;i<index.length;i+=3){const a=w(index[i]),b=w(index[i+1]),c=w(index[i+2]),ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],ny=uz*vx-ux*vz,l=Math.hypot(uy*vz-uz*vy,ny,ux*vy-uy*vx);if(ny<.8*l||ny<.01||Math.abs(a[1]-at(a[0],a[2])-walk(a[0],a[2]))>.2)continue;
  const x0=Math.min(a[0],b[0],c[0])-.3,x1=Math.max(a[0],b[0],c[0])+.3,z0=Math.min(a[2],b[2],c[2])-.3,z1=Math.max(a[2],b[2],c[2])+.3;if((x1-x0)*(z1-z0)>400)continue;for(let x=Math.floor(x0);x<=x1;x++)for(let z=Math.floor(z0);z<=z1;z++)PAVED.add(spot(x+.5,z+.5));}}
/** The worn tone on the paths is a sheet of the lawn's own geometry, 8 mm over the slab (surfaceEdges.ts pathWear: edge value 1). On a slope the two are cut from
 *  different corners and came through each other in patches: there it lies 2 cm higher. And no tuft of the lawn's lip on the paving where the footpath over the
 *  north hills comes out on a path. */
function wornPaths(g:THREE.BufferGeometry,at:Lift){const E=g.getAttribute('aEdge') as THREE.BufferAttribute|undefined,P=g.getAttribute('position') as THREE.BufferAttribute,I=g.index;if(!E||!I)return;
 const slope=(x:number,z:number)=>Math.hypot(at(x+.5,z)-at(x-.5,z),at(x,z+.5)-at(x,z-.5));
 for(let i=0;i<P.count;i++){const row=E.getY(i),x=P.getX(i),z=P.getZ(i);if(!(at(x,z)>EPS))continue;if(row>1.5){/* the lip of grass goes up with the worn sheet on the two paths to North Beach: else they cross in blades */if(E.getX(i)>.99||z<-165&&slope(x,z)>.01)P.setY(i,P.getY(i)+.02);}
  /* under the street beside the north hills: the lawn's rim has 2.4 cm to spare below the asphalt and came through on the slope at (-52,-159) */
  else if(x>-55&&x<-49&&z>-162.2&&z<-155.5)P.setY(i,P.getY(i)-.06);}
 /* the slab's edge, the middle of the footpath's end, its half width along the edge: the lips are cut off there, whatever their triangles' length */
 const ends=[[-43.5,WAY[1]/10,1.15],[78.5,WAY[WAY.length-1]/10,.95]],names=Object.keys(g.attributes),more:Record<string,number[]>=Object.fromEntries(names.map(n=>[n,[]])),keep:number[]=[];let count=P.count,cut=false;
 type C=[number,number][];/* a corner as shares of the sheet's own corners */const z=(c:C)=>c.reduce((s,[i,w])=>s+P.getZ(i)*w,0);
 const part=(p:C[],l:number,sign:number):C[]=>{const o:C[]=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],da=(z(a)-l)*sign,db=(z(b)-l)*sign;if(da>=0)o.push(a);if(da>=0!==db>=0){const t=da/(da-db);o.push([...a.map(([k,w])=>[k,w*(1-t)] as [number,number]),...b.map(([k,w])=>[k,w*t] as [number,number])]);}});return o;};
 const corner=(c:C)=>{if(c.length===1)return c[0][0];for(const n of names){const A=g.getAttribute(n) as THREE.BufferAttribute;for(let k=0;k<A.itemSize;k++)more[n].push(c.reduce((s,[i,w])=>s+A.getComponent(i,k)*w,0));}return count++;};
 /* and none on a steep ramp (the paved ways down to the jetties): cut from other corners it lay across the paving and the planks in blades */
 for(let i=0;i<I.count;i+=3){const t=[I.getX(i),I.getX(i+1),I.getX(i+2)],lip=E.getY(t[0])>1.5&&t.some(k=>E.getX(k)<.99);if(lip){const x=(P.getX(t[0])+P.getX(t[1])+P.getX(t[2]))/3,z=(P.getZ(t[0])+P.getZ(t[1])+P.getZ(t[2]))/3;if(slope(x,z)>.2||Math.abs(x-49.3)<1.2&&Math.abs(z-211)<3.5/* it lay over the planks of the jetty beside the path */){cut=true;continue;}}
  const e=lip?ends.find(e=>t.every(k=>Math.abs(P.getX(k)-e[0])<1.1)&&Math.min(...t.map(k=>P.getZ(k)))<e[1]+e[2]&&Math.max(...t.map(k=>P.getZ(k)))>e[1]-e[2]):undefined;
  if(!e){keep.push(...t);continue;}cut=true;const tri=t.map(k=>[[k,1]] as C);for(const p of [part(tri,e[1]-e[2],-1),part(tri,e[1]+e[2],1)])if(p.length>2){const n=p.map(corner);for(let k=2;k<n.length;k++)keep.push(n[0],n[k-1],n[k]);}}
 if(!cut)return;for(const n of names){const A=g.getAttribute(n) as THREE.BufferAttribute,F=A.array.constructor as unknown as new(n:number)=>Float32Array,a=new F(count*A.itemSize);a.set(A.array as Float32Array);const N=A.clone();N.array=a;(N as {count:number}).count=count;const base=P.count*A.itemSize;g.setAttribute(n,N);more[n].forEach((v,k)=>N.setComponent(Math.floor((base+k)/A.itemSize),(base+k)%A.itemSize,v));}
 g.setIndex(keep);}
/** The ground sheets of fields.ts. `sheets` (lawn, sand) are cut where the ground bends: 6 cm is allowed, the paving lies 11 cm over them. The
 *  foundation under them is one flat outline without corners inside: it stays, and a floor of its own goes over it on the field's lattice where the raised
 *  ground shows it (`bare`: near the lawn's edge); one rectangle after another where the town is level. */
const FLAT=.05;
export function raiseGround(T:T3,sheets:readonly THREE.Object3D[],land:THREE.Mesh,at:Lift,was:Lift,box:{minX:number;maxX:number;minZ:number;maxZ:number},bare:(x:number,z:number)=>boolean,/** well inside the lawn the floor keeps this much lower: on a steep hill the two sheets are cut differently and the sand came through */under:(x:number,z:number)=>number=()=>0,/** shorter than this an edge may stand further off (metres), by its place */fine:number|((x:number,z:number)=>number)=12,/** metres to the lawn's outline, for the beach under its soft rim */rim?:(x:number,z:number)=>number){let added=0;
 for(const o of sheets)o.traverse(c=>{if(!isMesh(c))return;c.updateMatrixWorld(true);const beach=c.name==='continuous-sandy-shore',b=(c.geometry.computeBoundingBox(),c.geometry.boundingBox!.clone().applyMatrix4(c.matrixWorld));if(span(at,b.min.x,b.max.x,b.min.z,b.max.z).hi<EPS)return;
  const r=laid(T,c.geometry,c.matrixWorld,at,was,(x:number,z:number)=>beach?.02/* the beach's long triangles bridged the foot of a slope: up to 6 cm of sand over the lawn's soft rim and across the path to North Beach */:at(x,z)<EPS?.04/* the foot of a slope: a long edge stood over the level ground beside it (a green bar across the pond's bed) */:.06,(x:number,z:number)=>beach?1.5:at(x,z)<EPS||paved(x,z)?4.6:Math.min(6,typeof fine==='function'?fine(x,z):fine)/* the lawn and the sand between things: 8 cm, short edges only where they are further off; a third less to draw than 6 cm and 4 m */);if(r&&beach&&rim){/* beside a slope the beach lies up to 4 cm lower under the lawn's soft rim (1.1 to 2 m wide): the rim is cut coarser and dips under its own line */const p=r.geometry.getAttribute('position') as THREE.BufferAttribute;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),d=rim(x,z);if(d<3&&[[0,0],[3,0],[-3,0],[0,3],[0,-3]].some(([a,b])=>at(x+a,z+b)>EPS))p.setY(i,p.getY(i)-.04*Math.min(1,3-d));}p.needsUpdate=true;}if(r){wornPaths(r.geometry,at);/* plain lawn only: its rims and the worn sheets on the paths lie a few mm over what is under them */const E=r.geometry.getAttribute('aEdge');if(E)r.added-=thin(r.geometry,{keep:(a,b,d)=>E.getX(a)+E.getX(b)+E.getX(d)+E.getY(a)+E.getY(b)+E.getY(d)>1e-4});c.geometry.dispose();c.geometry=r.geometry;added+=r.added;}});
 for(const o of sheets)dealTiles(T,o);
 const nx=Math.floor((box.maxX-box.minX)/LAT),nz=Math.floor((box.maxZ-box.minZ)/LAT),h=new Float32Array((nx+1)*(nz+1)),X=(i:number)=>box.minX+i*LAT,Z=(j:number)=>box.minZ+j*LAT,o=(i:number,j:number)=>j*(nx+1)+i;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)h[o(i,j)]=at(X(i),Z(j));
 /* beside a low wall a corner has two heights: the cell's own side counts */
 const wall=(i:number,j:number)=>{const x=X(i)+LAT/2,z=Z(j)+LAT/2;return WALLS.some(w=>{const u=(w.axis==='x'?x:z)-w.at,v=w.axis==='x'?z:x;return Math.abs(u)<LAT&&v>w.from-LAT&&v<w.to+LAT;});},own=(i:number,j:number,a:number,b:number)=>at(X(i+a)+(a?-.02:.02),Z(j+b)+(b?-.02:.02));
 const kind=new Uint8Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const W=wall(i,j),a=W?own(i,j,0,0):h[o(i,j)],b=W?own(i,j,1,0):h[o(i+1,j)],c=W?own(i,j,0,1):h[o(i,j+1)],d=W?own(i,j,1,1):h[o(i+1,j+1)],lo=Math.min(a,b,c,d),hi=Math.max(a,b,c,d);if(hi<.01)continue;kind[j*nx+i]=W?3:hi-lo<.002?2:bare(X(i)+LAT/2,Z(j)+LAT/2)?1:0;}
 land.updateMatrixWorld(true);land.geometry.computeBoundingBox();const top=land.geometry.boundingBox!.clone().applyMatrix4(land.matrixWorld).max.y,inv=land.matrixWorld.clone().invert(),v=new T.Vector3(),pos:number[]=[],nor:number[]=[],seen=new Map<number,number>(),index:number[]=[],turn=new T.Matrix3().getNormalMatrix(inv);
 /* on level ground the sheets are parallel and keep their distance */const slope=(i:number,j:number)=>{const y=h[o(i,j)];return [[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>Math.abs(h[o(Math.min(nx,Math.max(0,i+a)),Math.min(nz,Math.max(0,j+b)))]-y)>.002);};
 const corner=(i:number,j:number)=>{const k=o(i,j);let n=seen.get(k);if(n===undefined){n=pos.length/3;seen.set(k,n);v.set(X(i),top+h[k]-(slope(i,j)?under(X(i),Z(j)):0),Z(j)).applyMatrix4(inv);pos.push(v.x,v.y,v.z);const gx=(h[o(Math.min(nx,i+1),j)]-h[o(Math.max(0,i-1),j)])/(2*LAT),gz=(h[o(i,Math.min(nz,j+1))]-h[o(i,Math.max(0,j-1))])/(2*LAT);v.set(-gx,1,-gz).normalize().applyMatrix3(turn).normalize();nor.push(v.x,v.y,v.z);}return n;};
 const quad=(i:number,j:number,w:number,d:number)=>{const a=corner(i,j),b=corner(i+w,j),c=corner(i,j+d),e=corner(i+w,j+d);if(w===1&&d===1&&Math.abs(h[o(i,j)]-h[o(i+1,j)]-h[o(i,j+1)]+h[o(i+1,j+1)])>.24){/* a twisted square of a steep hill's foot: a corner in its middle */const m=pos.length/3,x=X(i)+LAT/2,z=Z(j)+LAT/2;v.set(x,top+at(x,z)-under(x,z),z).applyMatrix4(inv);pos.push(v.x,v.y,v.z);for(let q=0;q<3;q++)nor.push((nor[a*3+q]+nor[e*3+q])/2);index.push(a,c,m,c,e,m,e,b,m,b,a,m);return;}index.push(a,c,b,c,e,b);};
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=kind[j*nx+i];if(!k)continue;if(k===1){/* a straight slope: one rectangle as long as no lattice point is more than FLAT off it (what a crack could show is the same sand, a hand lower) */
   const even=(w:number,d:number)=>{const a=h[o(i,j)],b=h[o(i+w,j)],c=h[o(i,j+d)],e=h[o(i+w,j+d)];for(let q=0;q<=d;q++)for(let p=0;p<=w;p++){const u=p/w,t=q/d,y=u+t<=1?a+(b-a)*u+(c-a)*t:e+(c-e)*(1-u)+(b-e)*(1-t);if(Math.abs(h[o(i+p,j+q)]-y)>FLAT)return false;}return true;},free=(w:number,d:number)=>{if(i+w>nx||j+d>nz)return false;for(let q=0;q<d;q++)for(let p=0;p<w;p++)if(kind[(j+q)*nx+i+p]!==1)return false;return even(w,d);};
   let w=1,d=1;for(let grown=true;grown;){grown=false;if(w<8&&free(w+1,d)){w++;grown=true;}if(d<8&&free(w,d+1)){d++;grown=true;}}for(let q=0;q<d;q++)for(let p=0;p<w;p++)kind[(j+q)*nx+i+p]=0;quad(i,j,w,d);continue;}
  if(k===3){const n=pos.length/3;for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]]){v.set(X(i+a),top+own(i,j,a,b),Z(j+b)).applyMatrix4(inv);pos.push(v.x,v.y,v.z);v.set(0,1,0).applyMatrix3(turn).normalize();nor.push(v.x,v.y,v.z);}index.push(n,n+2,n+1,n+2,n+3,n+1);continue;}const y=h[o(i,j)],same=(a:number,b:number)=>kind[b*nx+a]===2&&Math.abs(h[o(a,b)]-y)<.002;let w=1;while(i+w<nx&&same(i+w,j))w++;let d=1;grow:while(j+d<nz){for(let q=0;q<w;q++)if(!same(i+q,j+d))break grow;d++;}
  for(let b=0;b<d;b++)for(let a=0;a<w;a++)kind[(j+b)*nx+i+a]=0;quad(i,j,w,d);}
 if(!index.length)return added;
 closer(T,pos,nor,index,land.matrixWorld,inv,at);
 const old=land.geometry.index?land.geometry.toNonIndexed():land.geometry,P=old.getAttribute('position'),N=old.getAttribute('normal'),n=P.count,m=index.length,op=new Float32Array((n+m)*3),on=new Float32Array((n+m)*3);op.set(P.array as Float32Array);on.set(N.array as Float32Array);
 index.forEach((k,q)=>{for(let c=0;c<3;c++){op[(n+q)*3+c]=pos[k*3+c];on[(n+q)*3+c]=nor[k*3+c];}});const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(op,3));g.setAttribute('normal',new T.BufferAttribute(on,3));
 const U=old.getAttribute('uv');if(U){const u=new Float32Array((n+m)*2);u.set(U.array as Float32Array);g.setAttribute('uv',new T.BufferAttribute(u,2));}
 g.computeBoundingBox();g.computeBoundingSphere();if(old!==land.geometry)old.dispose();land.geometry.dispose();land.geometry=g;return added+m/3;}
/** The short steep banks behind the rails where the road to Coral Cay leaves the island: 3 m up in 2, less than one square of the lattice, so the floor stood up to 0.7 m off the
 *  ground one walks on. There it is cut again, by the rule that looks at one edge alone. x0, x1, z0, z1. */
const GATE=[210,254,-176,-141] as const;
function closer(T:T3,pos:number[],nor:number[],index:number[],m:THREE.Matrix4,inv:THREE.Matrix4,at:Lift){const [x0,x1,z0,z1]=GATE,inside=(x:number,z:number)=>x>x0&&x<x1&&z>z0&&z<z1,v=new T.Vector3(),w=pos.map(()=>0),keep:number[]=[],cut:number[]=[],P:number[]=[],D:number[]=[],own=new Map<number,number>();
 for(let i=0;i<pos.length;i+=3){v.set(pos[i],pos[i+1],pos[i+2]).applyMatrix4(m);w[i]=v.x;w[i+1]=v.y;w[i+2]=v.z;}
 const mine=(k:number)=>{let n=own.get(k);if(n===undefined){n=P.length/3;own.set(k,n);const x=w[k*3],z=w[k*3+2];P.push(x,w[k*3+1]-at(x,z),z);D.push(nor[k*3],nor[k*3+1],nor[k*3+2]);}return n;};
 for(let i=0;i<index.length;i+=3){const t=[index[i],index[i+1],index[i+2]];if(t.some(k=>inside(w[k*3],w[k*3+2])))cut.push(...t.map(mine));else keep.push(...t);}
 const r=cut.length?liftPiece({index:cut,count:cut.length,pos:new Float32Array(P),data:[{array:D,size:3,whole:false}]},at,(x,z)=>inside(x,z)?.11:99,9,(x,z)=>inside(x,z)?.9:99):null;if(!r)return;
 const n=pos.length/3;for(let i=0;i<r.pos.length;i+=3){v.set(r.pos[i],r.pos[i+1],r.pos[i+2]).applyMatrix4(inv);pos.push(v.x,v.y,v.z);const a=r.data[0][i],b=r.data[0][i+1],c=r.data[0][i+2],l=Math.hypot(a,b,c)||1;nor.push(a/l,b/l,c/l);}
 index.length=0;for(const k of keep)index.push(k);for(const k of r.index)index.push(k+n);
 for(let i=0;i<pos.length;i+=3){v.set(pos[i],pos[i+1],pos[i+2]).applyMatrix4(m);if(v.x<225||v.x>275||v.z<-180||v.z>-140||!onRock(v.x,v.z))continue;v.y-=.9;v.applyMatrix4(inv);pos[i]=v.x;pos[i+1]=v.y;pos[i+2]=v.z;}}
/** Colours that a piece carries corner by corner beside its geometry (kerb strips, leaves, stairs; read by the batching pass): cut together with it. Left at their old
 *  length, the corners a cut added were painted black: a dark slot along the kerb at the street's end (-45,-163). Returns what takes them off again, null = none. */
const TINTS=['depthColors','leafShade','vertexTint'] as const;
function carry(T:T3,c:Mesh):((g?:THREE.BufferGeometry)=>void)|null{const g=c.geometry,n=g.getAttribute('position').count,u=c.userData as Record<string,unknown>,on=TINTS.filter(k=>{const l=u[k] as Float32Array|undefined;return !!l&&l.length>0&&l.length%n===0;});if(!on.length)return null;
 for(const k of on){const l=u[k] as Float32Array;g.setAttribute(k,new T.BufferAttribute(l,l.length/n));}
 return cut=>{for(const k of on){if(cut){u[k]=cut.getAttribute(k).array;cut.deleteAttribute(k);}g.deleteAttribute(k);}};}
/** The town group's children, before the batching pass. `group`: the rigid prop a piece belongs to (elevation.ts). */
/** The two beach houses below the street to Stadium Road (Beach Kitchen, Surf & Repair): their street side touches the raised pavement, their floor stays with the
 *  square on the beach. Every piece of theirs goes up by that floor, so none is cut by the wall behind them; what is low on the street side (the back door, its
 *  step and blind, two windows) would stand half under the pavement: it stays in the ground. x0, x1, z0 (the street side), z1. */
const HOUSES=[[-76,-64,77,87],[-55,-43,78,88]] as const,OUT=1.35,BURIED=-5,floorOf=(at:Lift,h:(typeof HOUSES)[number])=>at((h[0]+h[1])/2,(h[2]+h[3])/2);
const houseOf=(x0:number,x1:number,z0:number,z1:number)=>HOUSES.find(h=>x0>h[0]-OUT&&x1<h[1]+OUT&&z0>h[2]-OUT&&z1<h[3]+OUT&&z1>h[2]-.03&&z0<h[3]+.03);
/** Sinks those small low parts (pieces of one mesh that hang together) under the ground; `pave` = the pavement over the house's own floor. */
function streetSide(T:T3,c:Mesh,h:(typeof HOUSES)[number],pave:number){const P=c.geometry.getAttribute('position'),I=c.geometry.index,n=P.count,v=new T.Vector3(),up=Array.from({length:n},(_,i)=>i),seen=new Map<string,number>(),W=new Float32Array(n*3);
 const top=(i:number)=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;},join=(a:number,b:number)=>{up[top(a)]=top(b);};
 for(let i=0;i<n;i++){v.fromBufferAttribute(P as THREE.BufferAttribute,i).applyMatrix4(c.matrixWorld);v.toArray(W,i*3);const k=`${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`,o=seen.get(k);if(o===undefined)seen.set(k,i);else join(i,o);}
 for(let t=0,m=I?I.count:n;t<m;t+=3){const a=I?I.getX(t):t,b=I?I.getX(t+1):t+1,e=I?I.getX(t+2):t+2;join(a,b);join(b,e);}
 const B=new Map<number,number[]>();for(let i=0;i<n;i++){const r=top(i),x=W[i*3],y=W[i*3+1],z=W[i*3+2],b=B.get(r);if(!b)B.set(r,[x,x,y,y,z,z]);else{b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],y);b[3]=Math.max(b[3],y);b[4]=Math.min(b[4],z);b[5]=Math.max(b[5],z);}}
 let g:THREE.BufferGeometry|null=null;const inv=c.matrixWorld.clone().invert();
 for(let i=0;i<n;i++){const b=B.get(top(i))!;if(b[1]-b[0]>4||b[3]-b[2]>3.4||b[5]-b[4]>1.6||(b[4]+b[5])/2>h[2]+.6||b[2]>pave+.9)continue;if(!g){g=c.geometry.clone();(g as {type:string}).type=c.geometry.type;}
  v.set(W[i*3],W[i*3+1]+BURIED,W[i*3+2]).applyMatrix4(inv);g.getAttribute('position').setXYZ(i,v.x,v.y,v.z);}
 if(g){g.computeBoundingBox();g.computeBoundingSphere();c.geometry=g;}}
export function* raiseTown(T:T3,town:THREE.Object3D,at:Lift,was:Lift,walk:Lift,group:(o:THREE.Object3D)=>unknown,due:()=>boolean,skip:(o:THREE.Object3D)=>boolean=()=>false):Generator<unknown,RaiseStats,unknown>{
 const st:RaiseStats={whole:0,stood:0,laid:0,instances:0,added:0,feet:0,records:0,later:[]},box=new T.Box3(),v=new T.Vector3(),m4=new T.Matrix4();town.updateMatrixWorld(true);
 const units=new Map<unknown,THREE.Object3D[]>(),collect=(o:THREE.Object3D)=>{if(skip(o)||o.userData.raised/* built at its height (isleBanks.ts) */)return;
  if(!drawable(o)&&o.children.length&&o.position.lengthSq()===0&&!o.rotation.x&&!o.rotation.y&&!o.rotation.z){for(const c of o.children)collect(c);return;}// a holder at the origin
  const k=o.userData.propTag??group(o)??o,l=units.get(k);if(l)l.push(o);else units.set(k,[o]);};
 for(const o of town.children)collect(o);
 const up=(o:THREE.Object3D,d:number)=>{o.position.y+=d;if(!o.matrixAutoUpdate)o.updateMatrix();o.updateMatrixWorld(true);};// holders stand at the origin, unturned: the parent's space is the world's
 for(const [,list] of units){if(due())yield;box.makeEmpty();for(const o of list)box.expandByObject(o);if(box.isEmpty())continue;const s=span(at,box.min.x,box.max.x,box.min.z,box.max.z);if(s.hi<EPS)continue;
  {const h=houseOf(box.min.x,box.max.x,box.min.z,box.max.z);if(h){const d=floorOf(at,h);for(const o of list)o.traverse(c=>{if(isMesh(c)&&!(c as THREE.InstancedMesh).isInstancedMesh)streetSide(T,c,h,at((h[0]+h[1])/2,h[2]-.5)-d);});for(const o of list)up(o,d);st.whole++;continue;}}
  if(s.hi-s.lo<EPS){for(const o of list)up(o,s.hi);st.whole++;continue;}
  const inst=list.filter(o=>(o as THREE.InstancedMesh).isInstancedMesh);
  if(inst.length){for(const o of inst as THREE.InstancedMesh[]){for(let i=0;i<o.count;i++){o.getMatrixAt(i,m4);v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld);const d=at(v.x,v.z);if(d){m4.elements[13]+=d;o.setMatrixAt(i,m4);}}o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere?.();st.instances++;}
   if(inst.length===list.length)continue;}
  // where it touches the ground: the corners within FOOT of the lowest one, if that one is at the walked ground
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;const meshes:Mesh[]=[],others:THREE.Object3D[]=[];for(const o of list)o.traverse(c=>{if((c as THREE.InstancedMesh).isInstancedMesh||(c as THREE.Mesh).geometry?.userData.imgFreed/* image mode (world.ts imgFree): only the shell is left, the ready-made pieces take its place */)return;if(isMesh(c))meshes.push(c);else if(drawable(c))others.push(c);});
  const low=box.min.y+.35;for(const c of meshes){const P=c.geometry.getAttribute('position');for(let i=0;i<P.count;i++){v.fromBufferAttribute(P as THREE.BufferAttribute,i).applyMatrix4(c.matrixWorld);if(v.y>low)continue;x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);z0=Math.min(z0,v.z);z1=Math.max(z1,v.z);}}
  if(x0>x1){x0=box.min.x;x1=box.max.x;z0=box.min.z;z1=box.max.z;}
  const single=list.length===1&&isMesh(list[0])&&!list[0].children.length&&!list[0].userData.propTag&&!group(list[0]);
  if(!(Math.max(x1-x0,z1-z0)>WIDE||single&&Math.max(box.max.x-box.min.x,box.max.z-box.min.z)>1.6)||list.some(o=>o.userData.umbrellaAnimated)){
   // stands: whole, by the ground under the middle of its foot; its lowest corners go down with the ground on the far side
   const d=at((x0+x1)/2,(z0+z1)/2);for(const o of list)up(o,d);st.stood++;const f=span(at,x0,x1,z0,z1);if(f.hi-f.lo<.02)continue;
   for(const c of meshes){let g:THREE.BufferGeometry|null=null;const P=c.geometry.getAttribute('position'),inv=c.matrixWorld.clone().invert();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P as THREE.BufferAttribute,i).applyMatrix4(c.matrixWorld);const h=at(v.x,v.z)-d;if(h>-.004||v.y-d-walk(v.x,v.z)>FOOT)continue;if(!g){g=c.geometry.clone();(g as {type:string}).type=c.geometry.type;}v.y+=h;v.applyMatrix4(inv);g.getAttribute('position').setXYZ(i,v.x,v.y,v.z);}
    if(g){g.computeBoundingBox();g.computeBoundingSphere();c.geometry=g;st.feet++;}}
   continue;}
  // what is laid keeps its place and only its corners go up: its no-landing strips (world.ts: from its place) go up by the ground under each, or a crown's strip stood at a player's chest on the slope, a wall nobody sees
  for(const o of meshes){const n=o.userData.noLanding as number[][]|undefined;if(n)o.userData.noLanding=n.map(r=>{const d=at(o.position.x+r[0],o.position.z+r[1]);return [r[0],r[1],r[2],r[3],r[4]+d,r[5]+d];});}
  for(const c of [...meshes,...others] as Mesh[]){c.updateWorldMatrix(true,false);const P=c.geometry.getAttribute('position');if(others.includes(c)){const g=c.geometry.clone(),inv=c.matrixWorld.clone().invert();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P as THREE.BufferAttribute,i).applyMatrix4(c.matrixWorld);v.y+=at(v.x,v.z);v.applyMatrix4(inv);g.getAttribute('position').setXYZ(i,v.x,v.y,v.z);}g.computeBoundingSphere();c.geometry=g;continue;}
   const tints=carry(T,c),r=tints?laid(T,c.geometry,c.matrixWorld,at,was,(x:number)=>x>EAST?.07:.03,(x:number)=>x>EAST?3.4:2):sliced(T,c,at,was)??laid(T,c.geometry,c.matrixWorld,at,was,(x:number)=>x>EAST?.07:.03,(x:number)=>x>EAST?3.4:2);if(r&&/ground-tint-trail/.test((Array.isArray(c.material)?c.material[0]:c.material).customProgramCacheKey?.()??''))/* gravel: the trails, the Beach Kitchen's square */r.added-=thin(r.geometry);tints?.(r?.geometry);if(r){pave(r.geometry.getAttribute('position').array,r.geometry.index!.array,c.matrixWorld,at,walk);c.geometry=r.geometry;st.added+=r.added;st.laid++;c.updateMatrixWorld(true);}}}
 town.updateMatrixWorld(true);return st;}
type V3={x:number;y:number;z:number};
/** Meshes whose makers hold on to their vertex buffer (the plaza flags, the stadium's lamps: a kick shakes a run of it): each run goes up as one, in that
 *  very buffer, and its box with it. */
export function raiseRuns(at:Lift,runs:readonly {parts?:readonly {attribute:THREE.BufferAttribute;start:number;count:number}[];start?:number;count?:number;min?:V3;max?:V3;pivot?:V3}[],own?:THREE.BufferAttribute){
 for(const r of runs){const parts=r.parts??[{attribute:own!,start:r.start!,count:r.count!}];let x=0,z=0,n=0;if(r.pivot){x=r.pivot.x;z=r.pivot.z;}else {for(const p of parts)for(let i=p.start;i<p.start+p.count;i++){x+=p.attribute.getX(i);z+=p.attribute.getZ(i);n++;}x/=n||1;z/=n||1;}
  const d=at(x,z);if(!(d>EPS))continue;for(const p of parts){for(let i=p.start;i<p.start+p.count;i++)p.attribute.setY(i,p.attribute.getY(i)+d);p.attribute.needsUpdate=true;}for(const v of [r.min,r.max,r.pivot])if(v)v.y+=d;}}
/** A far stand-in tile (camViews/far.ts: ready-made, flat; heights in 1/32767 of the tile's own half height): raised corner by corner, the tile's box grown
 *  so that its tallest roof still fits. */
export function raiseFar(t:{n:number;pos:Int16Array;c:[number,number,number];h:[number,number,number];r:number},at:Lift){const n=t.n*3,up=new Float32Array(t.n);let top=0;
 for(let i=0,k=0;i<n;i+=3,k++){const x=t.c[0]+t.pos[i]/32767*t.h[0],z=t.c[2]+t.pos[i+2]/32767*t.h[2],h=t.c[1]+t.pos[i+1]/32767*t.h[1]>.3?houseOf(x,x,z,z):undefined;up[k]=h?floorOf(at,h):at(x,z);if(up[k]>top)top=up[k];}if(top<.05)return;
 const h=t.h[1]+top/2,c=t.c[1]+top/2;for(let i=1,k=0;i<n;i+=3,k++)t.pos[i]=Math.max(-32767,Math.min(32767,Math.round((t.c[1]+t.pos[i]/32767*t.h[1]+up[k]-c)/h*32767)));t.h=[t.h[0],h,t.h[2]];t.c=[t.c[0],c,t.c[2]];t.r+=top/2;}
/** Records: every one that has a place and heights. Each is raised once, whatever lists it stands in. */
export function raiseRecords(at:Lift,lists:readonly (readonly object[])[],keys:readonly string[]=['y','y0','floor','top','height','under','baseY','ground','maxY','minY','canopyHeight'],seen=new Set<object>()){let n=0;
 for(const l of lists)for(const o of l as {x:number;z:number}[]){if(!o||seen.has(o))continue;seen.add(o);const d=at(o.x,o.z);if(!(d>EPS))continue;const r=o as unknown as Record<string,unknown>;for(const k of keys)if(typeof r[k]==='number'&&Number.isFinite(r[k])){r[k]=(r[k] as number)+d;n++;}}return n;}
