// The sea round the west cliffs: writes their cells of the shore map just before it is applied (islandShore.ts apply), as shoreHills/shorePatch.ts does for the cove. Only the map follows the new coast line;
// colours and movement of the water are the island's own. Outside PATCH_BOX every number stays the shipped file's.
import {DATA,HEAD} from './patch.data';
import {toHalf} from '../shoreHills/half';
import {outward} from '../shoreHills/outward';
import {footLine,newLandDistance,sandDistance,type FootPoint} from './index';
import {ROLL} from '../../graphics/islandSea';
type Tile={positions:Float32Array;lifts:Float32Array;shores:Float32Array;viss:Float32Array;opens:Float32Array;beaches:Float32Array;indices:Uint16Array|Uint32Array};
type Field={tex:Uint16Array;coarse:Float32Array;high2:Float32Array;tiles:Tile[]};
export const PATCH_BOX={x0:-602,x1:-340,z0:-322,z1:200} as const;
/** The map gets this many columns (of 2 m) more on its west side: the islet and the arm stand at the shipped one's edge, where the shore's water fades out. */
export const WIDER=60;
/** The strip of the wash is laid anew here. */
export const renew=(x:number,z:number)=>x>-530&&x<-340&&z>-290&&z<165&&newLandDistance(x,z)<8;
/** Only sand has a wash that runs up; at a rock's foot the sea itself goes to the stone (its froth: look.ts). Bake only. */
export const wash=(x:number,z:number)=>sandDistance(x,z,9)<6.5||x>-419.5||z>129;
/** Steps of a corner's numbers: how many to one, from where: x, z, height, lift, shore, seen, open, beach. */
export const SCALES=[[2,-540],[2,-300],[100,-2],[50,-3],[25,-8],[25,-2],[1,0],[16,0]] as const;
/** The rock's foot, and the time (s, islandSea.ts uSeaA.x) at which the line of a wave is at each of its points: what breaks there reads it (crash.ts). Filled with the map: afterwards nobody has its delays any more. */
export const SEAT:{points:FootPoint[];at:Float32Array}={points:[],at:new Float32Array(0)};
const fromHalf=(h:number)=>{const e=(h>>10)&31,m=h&1023,s=h&32768?-1:1;return s*(e?2**(e-15)*(1+m/1024):2**-14*m/1024);};
/** seaLag as the shore waves have it (seaCrest.ts CREST_LAG), 1 m in front of the stone. */
function seat(tex:Uint16Array,coarse:Float32Array,TX:number,TZ:number,x0:number,z0:number){const P=SEAT.points=footLine(()=>9);SEAT.at=Float32Array.from(P,p=>{const x=p.x+p.nx,z=p.z+p.nz,u=Math.max(0,Math.min(TX-1.01,(x-x0)/2-.5)),v=Math.max(0,Math.min(TZ-1.01,(z-z0)/2-.5)),a=Math.floor(u),b=Math.floor(v),s=u-a,t=v-b,k=b*TX+a,mix=(f:(i:number)=>number)=>(f(k)*(1-s)+f(k+1)*s)*(1-t)+(f(k+TX)*(1-s)+f(k+TX+1)*s)*t;
 return 2.7*mix(i=>fromHalf(tex[i*4+1]))+.35*mix(i=>fromHalf(tex[i*4+2]))+1.4+1.4*Math.sin(x*.031+z*.023)-(mix(i=>coarse[i])-1)/ROLL;});}
let done:WeakSet<object>|null=null;
export function patchWest(f:Field,g:{MIN_X:number;MIN_Z:number;TX:number;TZ:number}):number{
 if((done??=new WeakSet()).has(f))return WIDER;if(g.MIN_X!==HEAD.from[0]||g.MIN_Z!==HEAD.from[1])return 0;done.add(f);const s=atob(DATA);let at=0;const row=(n:number)=>{const o=new Int32Array(n);for(let i=0;i<n;i++){const z=s.charCodeAt(at+i)|s.charCodeAt(at+n+i)<<8;o[i]=z&1?-(z+1)/2:z/2;}at+=2*n;return o;};
 // the wider map: the old one on the right, its grain mirrored to the left
 const TX=g.TX+WIDER,tex=new Uint16Array(TX*g.TZ*4),coarse=new Float32Array(TX*g.TZ),high2=new Float32Array(TX*g.TZ).fill(-.5);
 for(let z=0;z<g.TZ;z++){coarse.set(f.coarse.subarray(z*g.TX,(z+1)*g.TX),z*TX+WIDER);high2.set(f.high2.subarray(z*g.TX,(z+1)*g.TX),z*TX+WIDER);tex.set(f.tex.subarray(z*g.TX*4,(z+1)*g.TX*4),(z*TX+WIDER)*4);for(let x=0;x<WIDER;x++){const o=(z*TX+x)*4,q=(z*g.TX+WIDER-1-x)*4;coarse[o/4]=f.coarse[z*g.TX]+(WIDER-x)*2;/* what the shader itself does past the map's edge */tex[o]=toHalf(coarse[o/4]);for(let c=1;c<4;c++)tex[o+c]=f.tex[q+c];}}
 const near=new Uint8Array(TX*g.TZ),w=HEAD.w,n=w*HEAD.h,D=row(n),H=row(n);for(let y=0;y<HEAD.h;y++)for(let x=0;x<w;x++){const o=y*w+x;D[o]+=x&&y?D[o-1]+D[o-w]-D[o-w-1]:x?D[o-1]:y?D[o-w]:0;if(x)H[o]+=H[o-1];const u=HEAD.x+x,v=HEAD.z+y;if(v>=g.TZ)continue;const k=v*TX+u,d=D[o]/8;if(Math.abs(d-coarse[k])>.07){near[k]=d<coarse[k]?1:0;coarse[k]=d;tex[k*4]=toHalf(d);}if(H[o])high2[k]=(H[o]-1)/25-.5;}
 outward(coarse,tex,near,TX,g.TZ,(k)=>{const u=k%TX-HEAD.x,v=(k-k%TX)/TX-HEAD.z;return u>=w||v>=HEAD.h;},()=>1);
 f.tex=tex;f.coarse=coarse;f.high2=high2;seat(tex,coarse,TX,g.TZ,g.MIN_X-WIDER*2,g.MIN_Z);
 for(const t of f.tiles){const P=t.positions,out:number[]=[];let cut=false;for(let i=0;i<t.indices.length;i+=6){let x=0,z=0;for(let q=0;q<6;q++){const v=t.indices[i+q];x+=P[v*3]/6;z+=P[v*3+2]/6;}if(renew(x,z)){cut=true;continue;}for(let q=0;q<6;q++)out.push(t.indices[i+q]);}if(cut)t.indices=t.indices instanceof Uint32Array?Uint32Array.from(out):Uint16Array.from(out);}
 /* what is left of a tile that lies wholly on this coast (72 and 710 faces) goes into the new piece: each was a draw of its own in most pictures of the west */const left:Tile[]=[];f.tiles=f.tiles.filter(t=>{if(!t.indices.length)return false;for(const i of t.indices)if(t.positions[i*3]>-345)return true;left.push(t);return false;});
 const m:number=HEAD.verts,col=SCALES.map(([k,o])=>{const d=row(m),v=new Float32Array(m);let l=0;for(let i=0;i<m;i++)v[i]=(l+=d[i])/k+o;return v;}),q=row(HEAD.quads*4),corner=new Uint16Array(q.length);let top=0;for(let i=0;i<q.length;i++){corner[i]=top-q[i];if(!q[i])top++;}
 // one piece: north and south apart cost a draw more in every picture of the whole coast
 {const own=new Map<number,number>(),index:number[]=[];for(let i=0;i<corner.length;i+=4){const c=[corner[i],corner[i+1],corner[i+2],corner[i+3]];const [a,b,d,e]=c.map(k=>{let j=own.get(k);if(j===undefined)own.set(k,j=own.size);return j;});index.push(a,d,b,b,d,e);}
  const ks=[...own.keys()],of=(c:number)=>Float32Array.from(ks,k=>col[c][k]),positions=new Float32Array(ks.length*3);ks.forEach((k,i)=>{positions[i*3]=col[0][k];positions[i*3+1]=col[2][k];positions[i*3+2]=col[1][k];});
  const west:Tile={positions,lifts:of(3),shores:of(4),viss:of(5),opens:Float32Array.from(ks,k=>col[6][k]/2),beaches:of(7),indices:Uint16Array.from(index)};
  for(const t of left){const n=west.lifts.length;for(const k of ['positions','lifts','shores','viss','opens','beaches'] as const)west[k]=Float32Array.from([...west[k],...t[k]]);west.indices=Uint16Array.from([...west.indices,...Array.from(t.indices,i=>i+n)]);}f.tiles.push(west);}
 return WIDER;}
