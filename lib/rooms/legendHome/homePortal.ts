import {HOME,OPENINGS,HATCH as H} from './homeLayout';
import {ONE_ROUND as ROUND} from '../../town/stilt/onePlan';
/**
 * Nando's home: what of the island can be seen from inside. PURE. Three draws everything that lies in the picture, also what the walls of the room will cover a moment later: behind the front wall lies the whole town. Each
 * opening of the house is a frame; from the eye's place its four edges make a narrow pyramid. What touches none of these pyramids cannot be seen and is not drawn (homeWorld.ts). MARGIN is added round each frame for sills and sway.
 */
export type V=readonly [number,number,number];
/** The glass in the floor (HATCH) and the round window of the loft. */
const HATCH=[H.x0,H.x1,H.z0,H.z1] as const,MARGIN=.18;
const frame=(wall:'n'|'s'|'e'|'w',a:number,b:number,y0:number,y1:number):V[]=>{const A=a-MARGIN,B=b+MARGIN,l=y0-MARGIN,h=y1+MARGIN,at=(v:number,y:number):V=>wall==='n'?[v,y,-HOME.hd]:wall==='s'?[v,y,HOME.hd]:wall==='e'?[HOME.hw,y,v]:[-HOME.hw,y,v];return [at(A,l),at(B,l),at(B,h),at(A,h)];};
export const FRAMES:readonly V[][]=[...OPENINGS.map(o=>frame(o.wall,o.a,o.b,Math.max(-.1,o.y0),o.y1)),frame('s',ROUND.x-ROUND.r,ROUND.x+ROUND.r,ROUND.y-ROUND.r,ROUND.y+ROUND.r),[[HATCH[0]-MARGIN,0,HATCH[2]-MARGIN],[HATCH[1]+MARGIN,0,HATCH[2]-MARGIN],[HATCH[1]+MARGIN,0,HATCH[3]+MARGIN],[HATCH[0]-MARGIN,0,HATCH[3]+MARGIN]]];
/** For an eye in the room: a test for balls, and for the boxes round them where they are known (half sizes; a flat wide piece of island fills little of its ball) (room's frame). Ten numbers per frame are worked out once per place of the eye. */
export function portals(x:number,y:number,z:number):(cx:number,cy:number,cz:number,r:number,hx?:number,hy?:number,hz?:number)=>boolean{
 const P:number[][]=[];let all=false;
 for(const f of FRAMES){const mx=(f[0][0]+f[2][0])/2-x,my=(f[0][1]+f[2][1])/2-y,mz=(f[0][2]+f[2][2])/2-z,planes:number[]=[];
  for(let i=0;i<4;i++){const a=f[i],b=f[(i+1)%4],ax=a[0]-x,ay=a[1]-y,az=a[2]-z,bx=b[0]-x,by=b[1]-y,bz=b[2]-z;let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz);if(l<.02){all=true;break;}const s=(nx*mx+ny*my+nz*mz<0?-1:1)/l;nx*=s;ny*=s;nz*=s;planes.push(nx,ny,nz);}
  /* nothing on this side of the frame */const ux=f[1][0]-f[0][0],uy=f[1][1]-f[0][1],uz=f[1][2]-f[0][2],vx=f[3][0]-f[0][0],vy=f[3][1]-f[0][1],vz=f[3][2]-f[0][2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz),d=(nx*mx+ny*my+nz*mz)/l,s=d<0?-1:1;if(Math.abs(d)<.12)all=true;planes.push(nx/l*s,ny/l*s,nz/l*s,Math.abs(d));P.push(planes);}
 if(all)return ()=>true;
 return (cx,cy,cz,r,hx=r,hy=r,hz=r)=>{const X=cx-x,Y=cy-y,Z=cz-z;for(const p of P){const R=(i:number)=>Math.min(r,Math.abs(p[i])*hx+Math.abs(p[i+1])*hy+Math.abs(p[i+2])*hz);if(p[12]*X+p[13]*Y+p[14]*Z<p[15]-R(12)-.5)continue;let ok=true;for(let i=0;i<12;i+=3)if(p[i]*X+p[i+1]*Y+p[i+2]*Z<-R(i)){ok=false;break;}if(ok)return true;}return false;};}
