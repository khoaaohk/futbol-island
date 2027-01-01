/**
 * Poses the bodies of bodies.ts: every bone is a turn and a place, twelve numbers, written straight into the list the skin reads. "Here" = the animal's own
 * frame: its spot on the ground is 0, it looks along +z, y is up. A leg is told where its foot stands and finds its knee by itself, so a foot that stands,
 * stands, whatever the body above it does. No objects are made while it runs.
 */
import type {Body,LegRest,V} from './bodies';
const {sin,cos,hypot,sqrt,max,min,abs}=Math;
/** out[o..] = turn left by `yaw`, nose down by `pitch`, over to the side by `roll` (yaw outermost). Rows of a 3 x 3. */
export function turn(out:Float64Array,o:number,yaw:number,pitch:number,roll:number){const a=sin(yaw),b=cos(yaw),c=sin(pitch),d=cos(pitch),e=sin(roll),f=cos(roll);
 out[o]=b*f+a*c*e;out[o+1]=-b*e+a*c*f;out[o+2]=a*d;out[o+3]=d*e;out[o+4]=d*f;out[o+5]=-c;out[o+6]=-a*f+b*c*e;out[o+7]=a*e+b*c*f;out[o+8]=b*d;}
type Leg={u:number;parent:number;hind:boolean;side:number;j:Float64Array;l1:number;l2:number;/** rest frames of the two long bones, as columns */e1:Float64Array;e2:Float64Array;/** which way the knee goes, at rest */pole:Float64Array;foot:Float64Array};
const T9=new Float64Array(9),F9=new Float64Array(9),A3=new Float64Array(3),B3=new Float64Array(3),K3=new Float64Array(3),D3=new Float64Array(7),H3=new Float64Array(3);
/** Columns: along d, across n, and the third. */
function frame(out:Float64Array,dx:number,dy:number,dz:number,nx:number,ny:number,nz:number){out[0]=dx;out[3]=dy;out[6]=dz;out[1]=nx;out[4]=ny;out[7]=nz;out[2]=dy*nz-dz*ny;out[5]=dz*nx-dx*nz;out[8]=dx*ny-dy*nx;}
export class Rig{
 readonly n:number;/** 12 a bone: rows of the turn with the place as the fourth */readonly m:Float64Array;readonly legs:Leg[];private r=new Float64Array(9);/** For the next leg(): how far under the hip the hock must hang, and how strictly (0..1): a leg in the air never folds up over the back. */hang=0;strict=0;
 constructor(readonly body:Body){this.n=body.pivots.length/3;this.m=new Float64Array(this.n*12);for(let b=0;b<this.n;b++)this.m[b*12]=this.m[b*12+5]=this.m[b*12+10]=1;
  this.legs=body.legs.map((l:LegRest)=>{const [J0,J1,J2,J3]=l.j,sub=(a:V,b:V)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=(v:number[])=>hypot(v[0],v[1],v[2]),d=sub(J2,J0),D=len(d),d1=sub(J1,J0),d2=sub(J2,J1),l1=len(d1),l2=len(d2),t=(d1[0]*d[0]+d1[1]*d[1]+d1[2]*d[2])/D/D,b=[d1[0]-d[0]*t,d1[1]-d[1]*t,d1[2]-d[2]*t],B=len(b)||1,n=[(b[1]*d[2]-b[2]*d[1])/B/D,(b[2]*d[0]-b[0]*d[2])/B/D,(b[0]*d[1]-b[1]*d[0])/B/D];
   const e1=new Float64Array(9),e2=new Float64Array(9);frame(e1,d1[0]/l1,d1[1]/l1,d1[2]/l1,n[0],n[1],n[2]);frame(e2,d2[0]/l2,d2[1]/l2,d2[2]/l2,n[0],n[1],n[2]);return {u:l.bone,parent:l.parent,hind:l.hind,side:l.side,j:Float64Array.from([...J0,...J1,...J2,...J3]),l1,l2,e1,e2,pole:Float64Array.from([b[0]/B,b[1]/B,b[2]/B]),foot:new Float64Array(3)};});}
 pivot(b:number,k:number){return this.body.pivots[b*3+k];}
 /** Bone b: turned by the 3 x 3 `R`, thicker by (sx, sy, sz) along its own sides, its rest place moved to q. */
 private put(b:number,R:Float64Array,px:number,py:number,pz:number,qx:number,qy:number,qz:number,sx=1,sy=1,sz=1){const m=this.m,o=b*12;for(let i=0;i<3;i++){const a=R[i*3]*sx,c=R[i*3+1]*sy,e=R[i*3+2]*sz;m[o+i*4]=a;m[o+i*4+1]=c;m[o+i*4+2]=e;m[o+i*4+3]=(i===0?qx:i===1?qy:qz)-a*px-c*py-e*pz;}}
 /** Where the rest point (x, y, z) of bone b is now. */
 at(b:number,x:number,y:number,z:number,out:Float64Array){const m=this.m,o=b*12;out[0]=m[o]*x+m[o+1]*y+m[o+2]*z+m[o+3];out[1]=m[o+4]*x+m[o+5]*y+m[o+6]*z+m[o+7];out[2]=m[o+8]*x+m[o+9]*y+m[o+10]*z+m[o+11];}
 /** The first bone: its middle stands at (x, y, z). */
 root(b:number,x:number,y:number,z:number,yaw:number,pitch:number,roll:number,sx=1,sy=1,sz=1){turn(this.r,0,yaw,pitch,roll);this.put(b,this.r,this.pivot(b,0),this.pivot(b,1),this.pivot(b,2),x,y,z,sx,sy,sz);}
 /** A bone that hangs on another one; its turn is its own (not on top of the parent's). */
 link(b:number,parent:number,yaw:number,pitch:number,roll:number,sx=1,sy=1,sz=1){const px=this.pivot(b,0),py=this.pivot(b,1),pz=this.pivot(b,2);this.at(parent,px,py,pz,A3);turn(this.r,0,yaw,pitch,roll);this.put(b,this.r,px,py,pz,A3[0],A3[1],A3[2],sx,sy,sz);}
 /** A bone turned on top of its parent's turn (ears, eyes, wings). */
 rider(b:number,parent:number,yaw:number,pitch:number,roll:number,sx=1,sy=1,sz=1){const px=this.pivot(b,0),py=this.pivot(b,1),pz=this.pivot(b,2),m=this.m,o=parent*12;this.at(parent,px,py,pz,A3);turn(T9,0,yaw,pitch,roll);for(let i=0;i<3;i++)for(let j=0;j<3;j++)this.r[i*3+j]=m[o+i*4]*T9[j]+m[o+i*4+1]*T9[3+j]+m[o+i*4+2]*T9[6+j];this.put(b,this.r,px,py,pz,A3[0],A3[1],A3[2],sx,sy,sz);}
 /** Leg i with its toes at (x, y, z); heel: how far the foot stands up on its toes (radians); yaw: where the toes point. k: 1 whole, 0 drawn up into the body.
  *  If the foot is out of reach the heel comes up first, then the whole foot is let go. */
 leg(i:number,x:number,y:number,z:number,heel:number,yaw:number,k=1){const L=this.legs[i],j=L.j,m=this.m,p=L.parent*12,r=this.r;this.at(L.parent,j[0],j[1],j[2],H3);const reach=(L.l1+L.l2)*.996,least=Math.abs(L.l1-L.l2)*1.02+.002;let D=0,h=heel;if(this.strict>0){turn(F9,0,yaw,h,0);const over=y+F9[3]*(j[6]-j[9])+F9[4]*(j[7]-j[10])+F9[5]*(j[8]-j[11])-H3[1]+this.hang;if(over>0)y-=over*this.strict;}
  for(let q=0;q<5;q++){turn(F9,0,yaw,h,0);const a=j[6]-j[9],b=j[7]-j[10],c=j[8]-j[11];B3[0]=x+F9[0]*a+F9[1]*b+F9[2]*c;B3[1]=y+F9[3]*a+F9[4]*b+F9[5]*c;B3[2]=z+F9[6]*a+F9[7]*b+F9[8]*c;D=hypot(B3[0]-H3[0],B3[1]-H3[1],B3[2]-H3[2]);if(D<=reach||h>1.5)break;if(q===0){/* first the shoulder blade glides down the chest after the foot (the hip hardly does) */const g=min(D-reach,(L.l1+L.l2)*(L.hind?.07:.20))/D;for(let e=0;e<3;e++)H3[e]+=(B3[e]-H3[e])*g;D-=g*D;if(D<=reach+1e-6)break;}h+=.28;}
  let dx=(B3[0]-H3[0])/(D||1),dy=(B3[1]-H3[1])/(D||1),dz=(B3[2]-H3[2])/(D||1);if(D>reach||D<least){D=D>reach?reach:least;B3[0]=H3[0]+dx*D;B3[1]=H3[1]+dy*D;B3[2]=H3[2]+dz*D;}
  /* the knee's side: as at rest, carried by the body */const P=L.pole,N=L.e1;let bx=m[p]*P[0]+m[p+1]*P[1]+m[p+2]*P[2],by=m[p+4]*P[0]+m[p+5]*P[1]+m[p+6]*P[2],bz=m[p+8]*P[0]+m[p+9]*P[1]+m[p+10]*P[2];const g=bx*dx+by*dy+bz*dz;bx-=dx*g;by-=dy*g;bz-=dz*g;let q=hypot(bx,by,bz);if(q<.05){/* along the leg: ahead for a knee, behind for an elbow */bx=0;by=0;bz=L.hind?1:-1;const e=bz*dz;bx-=dx*e;by-=dy*e;bz-=dz*e;q=hypot(bx,by,bz)||1;}bx/=q;by/=q;bz/=q;
  /* a joint only ever folds one way, however far the leg swings back or ahead: the side is the one of its hinge, which goes across the body */if(abs(N[1])>.8){const u=m[p]*N[1]+m[p+1]*N[4]+m[p+2]*N[7],v=m[p+4]*N[1]+m[p+5]*N[4]+m[p+6]*N[7],w=m[p+8]*N[1]+m[p+9]*N[4]+m[p+10]*N[7],X=dy*w-dz*v,Y=dz*u-dx*w,Z=dx*v-dy*u,h=hypot(X,Y,Z);if(h>.3){bx=X/h;by=Y/h;bz=Z/h;}}
  const a=(L.l1*L.l1-L.l2*L.l2+D*D)/(2*D),t=sqrt(max(0,L.l1*L.l1-a*a));K3[0]=H3[0]+dx*a+bx*t;K3[1]=H3[1]+dy*a+by*t;K3[2]=H3[2]+dz*a+bz*t;const nx=by*dz-bz*dy,ny=bz*dx-bx*dz,nz=bx*dy-by*dx,s=max(.02,k);if(k<1)for(let e=0;e<3;e++){/* drawn up into the body */K3[e]=H3[e]+(K3[e]-H3[e])*s;B3[e]=H3[e]+(B3[e]-H3[e])*s;}
  D3[3]=nx;D3[4]=ny;D3[5]=nz;D3[6]=s;for(let e=0;e<3;e++)D3[e]=(K3[e]-H3[e])/L.l1/s;this.bone(L.u,L.e1,j,0,H3);for(let e=0;e<3;e++)D3[e]=(B3[e]-K3[e])/L.l2/s;this.bone(L.u+1,L.e2,j,3,K3);
  this.put(L.u+2,F9,j[6],j[7],j[8],B3[0],B3[1],B3[2],s,s,s);this.at(L.u+2,j[9],j[10],j[11],L.foot);}
 /* along D3[0..2], across D3[3..5], thick D3[6]: by list, so no number is boxed on the way */private bone(b:number,E:Float64Array,j:Float64Array,o:number,q:Float64Array){const r=this.r,dx=D3[0],dy=D3[1],dz=D3[2],nx=D3[3],ny=D3[4],nz=D3[5],s=D3[6];frame(T9,dx,dy,dz,nx,ny,nz);for(let i=0;i<3;i++)for(let k=0;k<3;k++)r[i*3+k]=T9[i*3]*E[k*3]+T9[i*3+1]*E[k*3+1]+T9[i*3+2]*E[k*3+2];this.put(b,r,j[o],j[o+1],j[o+2],q[0],q[1],q[2],s,s,s);}
 /** Into the skin's list (four columns of four), the animal at (x, y, z) looking along yaw. */
 write(out:Float32Array,first:number,x:number,y:number,z:number,yaw:number,k=1){const s=sin(yaw),c=cos(yaw),m=this.m;for(let b=0;b<this.n;b++){const o=b*12,q=(first+b)*16;for(let i=0;i<4;i++){const a=m[o+i],e=m[o+4+i],f=m[o+8+i];out[q+i*4]=(c*a+s*f)*k+(i===3?x:0);out[q+i*4+1]=e*k+(i===3?y:0);out[q+i*4+2]=(c*f-s*a)*k+(i===3?z:0);out[q+i*4+3]=i===3?1:0;}}}
}
export const near=(a:number,b:number)=>{let d=(a-b)%6.283185307;if(d>Math.PI)d-=6.283185307;else if(d<-Math.PI)d+=6.283185307;return d;},ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u),clamp=(v:number,a:number,b:number)=>max(a,min(b,v));
