// Stadium 2 NIGHT (N1, Dec 12 2026): where the bowl is INDOORS, and the glow mark of every bowl vertex (night.ts's ONE rule, fed from
// the geometry). Pure (no three.js): mount.ts paint() and the concourse call it once per piece at build; Node tests call it directly.
// Indoors = the ground ring + its halls + the gate passages and corner tunnels through the outer block (under the mid slab), the mid
// concourse (between the slab and the upper deck's soffit), the corner vomitories under their bridging rows, the Main / West passages
// through the lower deck, and the VIP box. The zone test is interiorView.ts's own (ringAt / ceilingAt: the camera's "am I inside").
import {s2Params,inS2Bowl,sideById,S2_TUNNEL} from './layout';
import {ringAt,ceilingAt} from './interiorView';
import {inS2Skybox,S2_SKYBOX} from './skybox';
import {s2NightWeight,s2StandW,r2,S2N,S2N_OWN,S2N_NONE,type S2Mark} from './night';
import {S2C} from './palette';
import {CONCOURSE_Q} from './concourseData';
/** the quarter colours: on the wing walls (the passages' and the corner tunnels' bands) they take the STAND rule, not indoors (N1: the bands glowed blue / green) */
const QUARTER=new Set<string>(Object.values(CONCOURSE_Q).map(q=>(q as {paint:string}).paint.toLowerCase()));

type PassageBox={axis:'x'|'z';out:number;a:number;half:number;d0:number;d1:number;h:number};
let K:{B:number;LB:number;SLAB:number;midFloor:number;soffit:number;cx:number;cz:number;rim:number;pass:PassageBox[];sky:{axis:'x'|'z';out:number;d0:number;d1:number;a:number};hx:number;hz:number;CX:number;CZ:number;over:number}|null=null;
const k=()=>{if(K)return K;const P=s2Params(),LB=P.lower.rows*P.lower.rowDepth;
 return K={B:P.baseY,LB,SLAB:P.concourse.top-P.concourse.thick,midFloor:P.concourse.top,soffit:P.upper.soffit,cx:P.centre.x,cz:P.centre.z,rim:P.outer.top,
  pass:P.sides.flatMap(s=>s.passages.map(m=>({axis:s.axis,out:s.out,a:m.a,half:m.half+S2_TUNNEL.wing+.05,d0:s.inner-.5,d1:s.inner+LB+.1,h:m.h+.05}))),
  over:P.upper.overhang+.5,hx:P.footprint.halfX,hz:P.footprint.halfZ,CX:sideById('north').span-.01,CZ:sideById('east').span-.01,
  sky:(()=>{const s=sideById(S2_SKYBOX.side);return {axis:s.axis,out:s.out,d0:s.inner,d1:S2_SKYBOX.back+1,a:S2_SKYBOX.a+1};})()};};

/** = layout.ts inS2Bowl, the straight sides answered by the rectangle alone (the corner test only where a corner can be: both
 *  coordinates past the straight stands' ends; tests/stadium2-night.cjs checks it equals inS2Bowl). ~3x faster at mount. */
export function s2InBowlFast(x:number,z:number,m:number){const Q=k(),lx=Math.abs(x-Q.cx),lz=Math.abs(z-Q.cz);if(lx>Q.hx-m||lz>Q.hz-m)return false;
 return lx<Q.CX||lz<Q.CZ?true:inS2Bowl(x,z,m);}
/** True when the world point is inside the bowl's covered spaces (see the head of this file). Cheap tests first (~27k calls at mount). */
export function s2Indoor(x:number,y:number,z:number):boolean{return indoorIn(x,y,z,s2InBowlFast(x,z,0));}
function indoorIn(x:number,y:number,z:number,inBowl:boolean):boolean{const Q=k(),h=y-Q.B;
 if(h<-.3||h>Q.rim||!inBowl)return false;if(h>Q.soffit+.05)return sky(x,y,z);
 const r=ringAt(x,z),d=r.d,oS=r.oS;
 if(d>=Q.LB-.05){if(h<=Q.SLAB+.05)return true;// the ground ring, its halls, the gate passages + corner tunnels through the outer block
  if(d<=oS+.7&&h>=Q.midFloor-.05&&h<=Q.soffit+.05)return true;}// the mid concourse (floor, back wall, soffit ceiling)
 else if(d>=Q.LB-.3&&h>=Q.midFloor-.05&&h<=Q.soffit+.05)return true;
 else if(d>=Q.LB-Q.over&&h>=Q.soffit-.35&&h<=Q.soffit+.05)return true;// the upper deck's soffit where it overhangs the lower deck (the mid concourse's ceiling, seen from the rows)
 if(h<=Q.SLAB){const lx=x-Q.cx,lz=z-Q.cz;
  for(const m of Q.pass){const dd=(m.axis==='x'?lx:lz)*m.out,a=m.axis==='x'?lz:lx;if(dd>=m.d0&&dd<=m.d1&&h<=m.h&&Math.abs(a-m.a)<=m.half)return true;}// the Main / West passages through the lower deck
  if(r.q){const c=ceilingAt(x,z)-Q.B;if(c<Q.SLAB&&h<=c+.05)return true;}}// a corner vomitory under its bridging rows
 return sky(x,y,z);}
function sky(x:number,y:number,z:number){const Q=k(),h=y-Q.B;if(h<=8)return false;const S=Q.sky,lx=x-Q.cx,lz=z-Q.cz,sd=(S.axis==='x'?lx:lz)*S.out,sa=S.axis==='x'?lz:lx;// the VIP box (its own test, inside its box only)
 return sd>=S.d0&&sd<=S.d1&&Math.abs(sa)<=S.a&&(inS2Skybox(x,z,y)||inS2Skybox(x,z,y-1.6));}

/** The glow marks of one painted piece (non-indexed triangles): uv (weight, flag) per vertex into `out` (length = vertices x 2).
 *  `indoor` is decided by the triangle's centroid (a face is in or out as a whole); the stand rule reads the vertex height (rows grade
 *  smoothly). `kind` = the part's kind, `tone` = its palette colour (s2Tone). */
export function s2NightUV(pos:ArrayLike<number>,nor:ArrayLike<number>,kind:string,tone:string,out:Float32Array=new Float32Array(pos.length/3*2)):Float32Array{
 const Q=k(),n=pos.length/3,role0=tone===S2C.lamp?'strip':undefined,trim=tone===S2C.trim;
 for(let t=0;t+2<n;t+=3){const cx=(pos[t*3]+pos[t*3+3]+pos[t*3+6])/3,cy=(pos[t*3+1]+pos[t*3+4]+pos[t*3+7])/3,cz=(pos[t*3+2]+pos[t*3+5]+pos[t*3+8])/3;
  const nx=nor[t*3],ny=nor[t*3+1],nz=nor[t*3+2],radial=nx*(cx-Q.cx)+nz*(cz-Q.cz),outward=radial>0&&!s2InBowlFast(cx,cz,.2);
  const inBowl=!outward&&s2InBowlFast(cx,cz,0),band=inBowl&&QUARTER.has(tone.toLowerCase())&&ringAt(cx,cz).d<Q.LB-.05,indoor=inBowl&&!band&&indoorIn(cx,cy,cz,true),facesPitch=band||inBowl&&!indoor&&ny>-.5&&(ny>.5||radial<0);
  /* round3-R2 (owner D1): the CROWN (palette.ts s2Face: the rim parapet's outward trim face, its lowest vertex >= rim - .15) takes the
     'crown' role: S2N.crown, a thin lit line round the bowl at night (0 = unlit) */
  const role=role0??(trim&&outward&&ny>-.5&&ny<.7&&Math.min(pos[t*3+1],pos[t*3+4],pos[t*3+7])-Q.B>=Q.rim-.15?'crown':undefined);
  const graded=!indoor&&role===undefined&&(facesPitch||outward),one:S2Mark=graded?S2N_NONE:s2NightWeight({ny,h:cy-Q.B,kind,tone:0,outward,indoor,facesPitch,role});
  if(graded&&facesPitch){const cm=kind==='card'?S2N.stand.card:1;for(let v=t;v<t+3;v++){const w=r2(s2StandW(pos[v*3+1]-Q.B)*cm);out[v*2]=w;out[v*2+1]=w>0?S2N_OWN:0;}continue;}/* = the rule's stand branch, no allocation */
  for(let v=t;v<t+3;v++){const m:S2Mark=graded?s2NightWeight({ny,h:pos[v*3+1]-Q.B,kind,tone:0,outward,indoor,facesPitch,role}):one;out[v*2]=m[0];out[v*2+1]=m[0]>0?m[1]:0;}}
 return out;}

/** mount.ts: the entrance mesh (entrances.ts, N2's) keeps every mark it carries; its UNMARKED faces that stand indoors (the ring's slab
 *  floor, the passage walls) take the indoor level, so the ring's floor pattern is lit with the walls. Returns the faces changed. */
export function s2FillIndoorUV(pos:ArrayLike<number>,nor:ArrayLike<number>,uv:{[i:number]:number;length:number}):number{let c=0;const n=pos.length/3;
 for(let t=0;t+2<n;t+=3){if(uv[t*2]>0||uv[t*2+2]>0||uv[t*2+4]>0||uv[t*2+1]<-1||uv[t*2+3]<-1||uv[t*2+5]<-1)continue;
  const cx=(pos[t*3]+pos[t*3+3]+pos[t*3+6])/3,cy=(pos[t*3+1]+pos[t*3+4]+pos[t*3+7])/3,cz=(pos[t*3+2]+pos[t*3+5]+pos[t*3+8])/3;
  if(!s2Indoor(cx,cy,cz))continue;const m=s2NightWeight({ny:nor[t*3+1],h:0,kind:'mesh',tone:0,outward:false,indoor:true,facesPitch:false});
  for(let v=t;v<t+3;v++){uv[v*2]=m[0];uv[v*2+1]=m[1];}c++;}
 return c;}
export {S2N_NONE};
