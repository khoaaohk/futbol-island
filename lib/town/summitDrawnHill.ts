// REL-14 (Dec 20 2026, owner: "go with your recommendation"; _recovery-nov20/AUDIT20-FIX.md item 6): the height of Summit Isle's DRAWN
// hill, from the same grid and triangulation summitIsleWorld.ts builds it with (192 bearings round the peak x 27 rings: the beach bands,
// then the slope rings at SLOPE_H; each quad split (a, c, b) + (b, c, d); quads the builder draws FINE, near the trails / the Island
// Line's cut / a portal, are drawn at the walked height). The baked island frees its meshes' CPU arrays after upload, so the height is
// recomputed here, lazily per bearing (two columns per query, memoised), no meshes read. Town hands it to summitIsle.ts
// setSummitDrawnHeight: the walk height on the hill then follows what is drawn (summitWalkGround). The builder is untouched (bakes
// byte-identical); tests/rel14-hill.cjs pins these constants to summitIsleWorld.ts's.
import {summitGround,summitDrawnGround,summitTrailDistance,peakCoastRadius,beachWidth,profileU,SUMMIT_HEIGHT,SUMMIT_PEAK,SUMMIT_VISUAL_DROP,SUMMIT_TRAIL_CARVE} from './summitIsle';
import {trainCutDistance,TUNNEL} from './trainTrack';

const BEARINGS=192,SKIRT=2.8,FINE_ERR=.25,TRAIN_CUT_DRAW=17,PORTAL_FINE=14;
const SLOPE_H=[0,.012,.03,.06,.1,.15,.21,.28,.35,.42,.49,.56,.63,.7,.76,.82,.87,.91,.945,.97,.988,1];
const R=5+SLOPE_H.length,DROP=SUMMIT_VISUAL_DROP,PK=SUMMIT_PEAK,TAU=Math.PI*2;
const cols:(Float64Array|undefined)[]=new Array(BEARINGS);
const fineQ=new Int8Array(BEARINGS*(R-1));/* 0 unknown, 1 coarse, 2 fine */
function col(i:number){const ii=((i%BEARINGS)+BEARINGS)%BEARINGS;let c=cols[ii];if(c)return c;c=new Float64Array(R*3);
 const a=ii/BEARINGS*TAU,rc=peakCoastRadius(a),bw=beachWidth(a),dx=Math.cos(a),dz=Math.sin(a);let n=0;
 const put=(r:number,y:number)=>{c![n++]=PK.x+dx*r;c![n++]=y;c![n++]=PK.z+dz*r;};
 for(const sd of [-SKIRT,0,bw*.4,bw*.8,bw*.93]){const r=rc-sd;put(r,sd<0?-.47:summitGround(PK.x+dx*r,PK.z+dz*r)-DROP);}
 for(const f of SLOPE_H){const u=f>=1?0:f<=0?1:profileU(.32+(SUMMIT_HEIGHT-.32)*f),r=f>=1?0:u*(rc-bw);put(r,summitGround(PK.x+dx*r,PK.z+dz*r)-DROP);}
 return cols[ii]=c;}
const nearPortal=(x:number,z:number)=>Math.hypot(x-TUNNEL.west.x,z-TUNNEL.west.z)<PORTAL_FINE||Math.hypot(x-TUNNEL.east.x,z-TUNNEL.east.z)<PORTAL_FINE;
/** summitIsleWorld's `fine` rule for quad (i, k): the carve / cut reaches it and the coarse quad misses the drawn ground by > FINE_ERR. */
function isFine(i:number,k:number){if(k<1)return false;const q=i*(R-1)+k;if(fineQ[q])return fineQ[q]===2;const A=col(i),B=col(i+1);let fine=false;
 for(let u=0;u<=4&&!fine;u++)for(let v=0;v<=4;v++){const fu=u/4,fv=v/4,o=k*3,p=o+3;
  const x=(A[o]*(1-fu)+B[o]*fu)*(1-fv)+(A[p]*(1-fu)+B[p]*fu)*fv,z=(A[o+2]*(1-fu)+B[o+2]*fu)*(1-fv)+(A[p+2]*(1-fu)+B[p+2]*fu)*fv;
  if(nearPortal(x,z)){fine=true;break;}
  if(summitTrailDistance(x,z)>=SUMMIT_TRAIL_CARVE+.5&&trainCutDistance(x,z)>=TRAIN_CUT_DRAW)continue;
  const y=fu+fv<=1?A[o+1]+(B[o+1]-A[o+1])*fu+(A[p+1]-A[o+1])*fv:B[p+1]+(A[p+1]-B[p+1])*(1-fu)+(B[o+1]-B[p+1])*(1-fv);
  if(Math.abs(y-(summitDrawnGround(x,z)-DROP))>FINE_ERR){fine=true;break;}}
 fineQ[q]=fine?2:1;return fine;}
/** The drawn hill's height at (x, z) (the grass under the feet; -Infinity off the grid). Fine quads: the walked height less DROP. */
export function summitDrawnHeight(x:number,z:number){let a=Math.atan2(z-PK.z,x-PK.x);if(a<0)a+=TAU;const f=a/TAU*BEARINGS,i0=Math.floor(f)%BEARINGS,A=col(i0),B=col(i0+1);
 for(let k=0;k<R-1;k++){const o=k*3,p=o+3;
  for(let t=0;t<2;t++){/* (p00, p01, p10) then (p10, p01, p11) */
   const ax=t?B[o]:A[o],ay=t?B[o+1]:A[o+1],az=t?B[o+2]:A[o+2],bx=A[p],by=A[p+1],bz=A[p+2],cx=t?B[p]:B[o],cy=t?B[p+1]:B[o+1],cz=t?B[p+2]:B[o+2];
   const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)continue;
   const l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,l3=1-l1-l2;
   if(l1>=-1e-6&&l2>=-1e-6&&l3>=-1e-6)return isFine(i0,k)?summitGround(x,z)-DROP:l1*ay+l2*by+l3*cy;}}
 return -Infinity;}

// CONTACT-1 (Dec 22 2026): the same hill with its refined quads as they are really drawn. summitDrawnHeight gives a fine quad the smooth walked
// height (the walk height keeps that); its mesh is FINE_U x FINE_V[ring] flat cells between points of the smooth ground, up to 20 cm off it
// beside the trails. Only for what is DRAWN on the hill (groundDrop.ts). tests/ground-contact.cjs checks it against the built meshes.
const FINE=2.5;
/** The refined quads' subdivisions, as summitIsleWorld.ts counts them (all 192 x 26 quads: a test's job; the game uses SUMMIT_FINE). */
export function countSummitFine(){let u=1;const v:number[]=[];for(let k=0;k<R-1;k++){let gap=0;for(let i=0;i<BEARINGS;i++){if(!isFine(i,k))continue;const A=col(i),B=col(i+1),o=k*3,p=o+3;u=Math.max(u,Math.ceil(Math.hypot(B[o]-A[o],B[o+2]-A[o+2])/FINE));gap=Math.max(gap,Math.hypot(A[p]-A[o],A[p+2]-A[o+2]));}v.push(Math.max(1,Math.ceil(gap/FINE)));}return {u,v};}
export const SUMMIT_FINE={u:3,v:[1,3,3,1,1,8,4,4,4,4,4,4,4,3,4,4,4,4,3,3,3,1,1,1,1,1]};
const fineY=(i:number,k:number,u:number,v:number,mu:number,mv:number)=>{const A=col(i),B=col(i+1),o=k*3,p=o+3,fu=u/mu,fv=v/mv,a=(1-fu)*(1-fv),b=fu*(1-fv),c=(1-fu)*fv,d=fu*fv;
 // on an edge shared with an unsplit quad the points lie on that quad's straight edge
 if((u===0||u===mu)&&(v===0||v===mv)||u===0&&!isFine((i+BEARINGS-1)%BEARINGS,k)||u===mu&&!isFine((i+1)%BEARINGS,k)||v===0&&!(k>0&&isFine(i,k-1))||v===mv&&!(k<R-2&&isFine(i,k+1)))return A[o+1]*a+B[o+1]*b+A[p+1]*c+B[p+1]*d;
 return summitDrawnGround(A[o]*a+B[o]*b+A[p]*c+B[p]*d,A[o+2]*a+B[o+2]*b+A[p+2]*c+B[p+2]*d)-DROP;};
/** The drawn hill's height at (x, z), its refined quads cell by cell; -Infinity off the grid. */
export function summitMeshHeight(x:number,z:number){let a=Math.atan2(z-PK.z,x-PK.x);if(a<0)a+=TAU;const f=a/TAU*BEARINGS,i=Math.floor(f)%BEARINGS,A=col(i),B=col(i+1);
 const a0=i/BEARINGS*TAU,a1=(i+1)/BEARINGS*TAU,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1),det=c0*s1-c1*s0,dx=x-PK.x,dz=z-PK.z,p0=(dx*s1-dz*c1)/det,p1=(dz*c0-dx*s0)/det;/* the point as p0 along this bearing + p1 along the next one */
 const rad=(C:Float64Array,k:number)=>Math.hypot(C[k*3]-PK.x,C[k*3+2]-PK.z);
 for(let k=0;k<R-1;k++){const ra=rad(A,k),rb=rad(B,k),rc=rad(A,k+1),rd=rad(B,k+1);
  if(p0/(rc||1e-9)+p1/(rd||1e-9)<1-1e-9&&k<R-2)continue;/* further in than this band's inner ring */if(p0/ra+p1/rb>1+1e-6)return -Infinity;
  if(!isFine(i,k))return summitDrawnHeight(x,z);
  let fv=.5;for(let n=0;n<5;n++){const P=ra+(rc-ra)*fv,Q=rb+(rd-rb)*fv,g=p0*Q+p1*P-P*Q,dg=p0*(rd-rb)+p1*(rc-ra)-(rc-ra)*Q-P*(rd-rb);fv-=g/dg;}
  fv=Math.max(0,Math.min(1,fv));const fu=Math.max(0,Math.min(1,p1/(rb+(rd-rb)*fv))),mu=SUMMIT_FINE.u||1,mv=SUMMIT_FINE.v[k]||1,u=Math.min(mu-1,Math.floor(fu*mu)),v=Math.min(mv-1,Math.floor(fv*mv)),du=fu*mu-u,dv=fv*mv-v;
  const y0=fineY(i,k,u,v,mu,mv),y1=fineY(i,k,u+1,v,mu,mv),y2=fineY(i,k,u,v+1,mu,mv),y3=fineY(i,k,u+1,v+1,mu,mv);
  if(Math.abs(y0-y3)+.05<Math.abs(y1-y2))return du<=dv?y0+(y2-y0)*dv+(y3-y2)*du:y0+(y1-y0)*du+(y3-y1)*dv;
  return du+dv<=1?y0+(y1-y0)*du+(y2-y0)*dv:y3+(y2-y3)*(1-du)+(y1-y3)*(1-dv);}
 return -Infinity;}
