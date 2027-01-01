// Lifts ready-made ground pieces onto the raised shore (Dec 30 2026). The island ships baked flat; with the switch on, every baked piece
// that lies on raised ground is carried up once, when it arrives: y += lift(x, z). Long triangles (a 24 m strip of asphalt) are cut where
// the ground bends under them, by a rule that looks at one edge alone, so two triangles that share an edge are cut alike and never crack.
// No three.js here: plain arrays in, plain arrays out.
export type Lift=(x:number,z:number)=>number;
export type Piece={index:ArrayLike<number>;count:number;/** world positions, 3 a vertex */pos:Float32Array;/** any other vertex data: raw arrays, cut in step */data:{array:ArrayLike<number>;size:number;whole:boolean}[]};
export type Lifted={index:number[];pos:Float32Array;data:number[][];from:number;added:number;moved:number;starts?:number[]};
/** The lift on a grid, read bilinearly (cheap where thousands of vertices ask). */
export function liftGrid(lift:Lift,box:{minX:number;maxX:number;minZ:number;maxZ:number},step=1){
 const nx=Math.ceil((box.maxX-box.minX)/step)+1,nz=Math.ceil((box.maxZ-box.minZ)/step)+1,h=new Float32Array(nx*nz);let peak=0;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const v=lift(box.minX+i*step,box.minZ+j*step);h[j*nx+i]=v;if(v>peak)peak=v;}
 const at:Lift=(x,z)=>{const fx=(x-box.minX)/step,fz=(z-box.minZ)/step,i=Math.floor(fx),j=Math.floor(fz);if(i<0||j<0||i>=nx-1||j>=nz-1)return 0;const tx=fx-i,tz=fz-j,o=j*nx+i;return (h[o]+(h[o+1]-h[o])*tx)*(1-tz)+(h[o+nx]+(h[o+nx+1]-h[o+nx])*tx)*tz;};
 return {at,peak,box};}
/** `tol`: how far (m) a drawn edge may stand off the ground's curve before it is cut; `flat`: pieces standing higher than this over the
 *  old ground are carried as they are (a lamp's top, a palm's crown), never cut. */
export function liftPiece(p:Piece,at:Lift,tol:number|((x:number,z:number)=>number)=.012,flat=1.2,minEdge:number|((x:number,z:number)=>number)=1/* by the place of an edge's middle */,starts?:readonly number[],keep?:(x:number,y:number,z:number)=>boolean):Lifted|null{
 const n=p.pos.length/3,L=new Float32Array(n);let any=false;for(let i=0;i<n;i++){const l=at(p.pos[i*3],p.pos[i*3+2]);L[i]=l;if(l>1e-4)any=true;}
 // a long triangle can cross a hill with all three corners outside it
 const px:number[]=Array.from(p.pos),lift:number[]=Array.from(L),data=p.data.map(d=>Array.from(d.array as ArrayLike<number>)),index:number[]=[];
 const mids=new Map<number,number>();let added=0;
 const bends=(a:number,b:number)=>{const ax=px[a*3],az=px[a*3+2],bx=px[b*3],bz=px[b*3+2],len=Math.hypot(bx-ax,bz-az),short=typeof minEdge==='number'?minEdge:minEdge((ax+bx)/2,(az+bz)/2);if(len<Math.min(short,2)||px[a*3+1]>flat||px[b*3+1]>flat)return false;const m=Math.min(24,Math.max(2,Math.ceil(len/1.5))),la=lift[a],lb=lift[b],most=(typeof tol==='number'?tol:tol((ax+bx)/2,(az+bz)/2))*Math.max(1,short/len)/* an edge shorter than minEdge: only where it is further off */;for(let k=1;k<m;k++){const t=k/m;if(Math.abs(at(ax+(bx-ax)*t,az+(bz-az)*t)-la-(lb-la)*t)>most)return true;}return false;};
 const mid=(a:number,b:number)=>{const k=a<b?a*4194304+b:b*4194304+a;let v=mids.get(k);if(v===undefined){v=px.length/3;mids.set(k,v);added++;for(let q=0;q<3;q++)px.push((px[a*3+q]+px[b*3+q])/2);lift.push(at(px[v*3],px[v*3+2]));p.data.forEach((d,i)=>{const s=d.size,arr=data[i];for(let q=0;q<s;q++){const w=(arr[a*s+q]+arr[b*s+q])/2;arr.push(d.whole?Math.round(w):w);}});}return v;};
 const cut=(a:number,b:number,c:number,deep:number)=>{const x=deep<9&&bends(a,b),y=deep<9&&bends(b,c),z=deep<9&&bends(c,a);
  if(!x&&!y&&!z){index.push(a,b,c);return;}
  const m=x?mid(a,b):-1,q=y?mid(b,c):-1,r=z?mid(c,a):-1,d=deep+1;any=true;
  if(x&&y&&z){cut(a,m,r,d);cut(m,b,q,d);cut(r,q,c,d);cut(m,q,r,d);}
  else if(x&&y){cut(m,b,q,d);cut(a,m,q,d);cut(a,q,c,d);}else if(y&&z){cut(r,q,c,d);cut(a,b,q,d);cut(a,q,r,d);}else if(z&&x){cut(a,m,r,d);cut(m,b,c,d);cut(m,c,r,d);}
  else if(x){cut(a,m,c,d);cut(m,b,c,d);}else if(y){cut(a,b,q,d);cut(a,q,c,d);}else {cut(a,b,r,d);cut(r,b,c,d);}};
 const moved0:number[]=[];let k0=0;
 for(let i=0;i<p.count;i+=3){while(starts&&k0<starts.length&&starts[k0]<=i){moved0.push(index.length);k0++;}const a=p.index[i],b=p.index[i+1],c=p.index[i+2];
  if(keep&&!keep((p.pos[a*3]+p.pos[b*3]+p.pos[c*3])/3,(p.pos[a*3+1]+p.pos[b*3+1]+p.pos[c*3+1])/3,(p.pos[a*3+2]+p.pos[b*3+2]+p.pos[c*3+2])/3)){any=true;continue;}cut(a,b,c,0);}
 while(starts&&k0++<starts.length)moved0.push(index.length);
 if(!any)return null;let moved=0;const pos=new Float32Array(px);for(let i=0;i<lift.length;i++)if(lift[i]){pos[i*3+1]+=lift[i];moved++;}
 return {index,pos,data,from:n,added,moved,...(starts?{starts:moved0}:{})};}
