/** NANDO'S HOUSE ON STILTS and the camera (Khoa, Dec 31 2026: "the house is hard to navigate and unable to see things at certain angles"). Two things, both the island's own way:
 *  1. CAM: the walls, roofs, floors overhead and cloths as boxes for the one camera arm (camViews/oneArm.ts): it gets shorter before a wall and goes under a roof, as at every shop. Until now the arm knew only floors here: the lens stood in the walls.
 *  2. cutAway: what of the house is still between the lens and the player (a post, leaves, a cloth, a roof in the Original view, the deck over a swimmer) is not drawn in a round hole about them, with a soft grained rim. It hangs on the two places
 *  alone, so nothing switches, jumps or flickers. */
import * as T from 'three';
import {BOATS,FLOORS,ROOFS,SOLIDS,WATER,type Rect} from './plan';
import {STILT_AT} from './door';
export type CamBox={x:number;z:number;w:number;d:number;floor:number;top:number;name:string};
const b=(r:Rect,floor:number,top:number):CamBox=>({x:STILT_AT.x+(r[0]+r[1])/2,z:STILT_AT.z+(r[2]+r[3])/2,w:r[1]-r[0],d:r[3]-r[2],floor,top,name:'stilt'});
const strips=(r:Rect,along:'u'|'v',n:number,y:(u:number,v:number)=>number,thick:number)=>Array.from({length:n},(_,i)=>{const k=along==='u'?0:2,l=(r[k+1]-r[k])/n,q:[number,number,number,number]=[...r];q[k]=r[k]+l*i;q[k+1]=q[k]+l;const c=[y(q[0],q[2]),y(q[1],q[2]),y(q[0],q[3]),y(q[1],q[3]),y((q[0]+q[1])/2,(q[2]+q[3])/2)];return b(q,Math.min(...c)-thick,Math.max(...c));});
/* all of it read off the plan: a new house body brings its own walls, floors and roofs */
const slope=(r:Rect,y:(u:number,v:number)=>number)=>{const m=(r[0]+r[1])/2,n=(r[2]+r[3])/2,h=y(m,n);return Math.abs(y(r[0],n)-h)+Math.abs(y(r[1],n)-h)>Math.abs(y(m,r[2])-h)+Math.abs(y(m,r[3])-h)?'u' as const:'v' as const;};
export const CAM:readonly CamBox[]=[
 ...SOLIDS.filter(s=>!s.rail&&s.top-s.floor>1.3&&s.top>3&&Math.min(s.w,s.d)>=1).map(s=>b([s.u-s.w/2,s.u+s.w/2,s.v-s.d/2,s.v+s.d/2],s.floor,s.top)),
 ...ROOFS.filter(r=>r.id!=='earth-top').flatMap(r=>{const a=slope(r.r,r.y),l=a==='u'?r.r[1]-r.r[0]:r.r[3]-r.r[2];return strips(r.r,a,Math.max(1,Math.round(l/.7)),r.y,.16);}),
 /* floors over a head: the balcony, the lookout, the deck over a swimmer (a walk so low over the water gives way instead) */...FLOORS.filter(f=>f.y>1).map(f=>b(f.r,f.y-.2,f.y)),
 ...BOATS.filter(q=>q.id==='motor').map(q=>{const s=Math.abs(Math.sin(q.yaw)),c=Math.abs(Math.cos(q.yaw)),w=(q.len*s+q.beam*c)/2*.8,d=(q.len*c+q.beam*s)/2*.8;return b([q.u-w,q.u+w,q.v-d,q.v+d],WATER-.5,WATER+1.9);})];
/** The hole: its radius at the lens and at the player (m), where it ends before them, and nothing lower than `low` over their feet is left out (rails, boards, pots stay; for a swimmer everything gives way). */
export const CUT={lens:.8,body:1.25,chest:1.15,end:.18,soft:.12,low:.92} as const;
const smooth=(a:number,c:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(c-a)));return t*t*(3-2*t);};
/** How much of a place is drawn, 0 to 1, for a lens at e and feet at p (the picture's own sum, for the tests). */
export function drawn(e:readonly number[],p:readonly number[],x:number,y:number,z:number){const dx=p[0]-e[0],dy=p[1]+CUT.chest-e[1],dz=p[2]-e[2],L=Math.hypot(dx,dy,dz)||1,qx=x-e[0],qy=y-e[1],qz=z-e[2],t=(qx*dx+qy*dy+qz*dz)/L,d=Math.sqrt(Math.max(0,qx*qx+qy*qy+qz*qz-t*t)),r=CUT.lens+(CUT.body-CUT.lens)*Math.max(0,Math.min(1,t/L));
 return Math.max(smooth(r*.74,r,d),smooth(L-CUT.end-CUT.soft,L-CUT.end,t),p[1]<-.9?0:1-smooth(CUT.low,CUT.low+.14,y-p[1]));}
const f=(n:number)=>n.toFixed(3);
/** The house's material with that hole. at = the player's feet, w = how far on (0 to 1). */
export function cutAway<M extends T.Material>(m:M,at:{value:T.Vector4}):M{const old=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();m.onBeforeCompile=(s,r)=>{old(s,r);s.uniforms.uCutAt=at;s.vertexShader='varying vec3 vCutP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvCutP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='uniform vec4 uCutAt;varying vec3 vCutP;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 if(uCutAt.w>0.){vec3 a=uCutAt.xyz+vec3(0.,${f(CUT.chest)},0.)-cameraPosition,q=vCutP-cameraPosition;float L=max(length(a),.01),t=dot(q,a)/L;if(t<L-${f(CUT.end)}){float d=sqrt(max(0.,dot(q,q)-t*t)),r=mix(${f(CUT.lens)},${f(CUT.body)},clamp(t/L,0.,1.));
  float k=max(max(smoothstep(r*.74,r,d),smoothstep(L-${f(CUT.end+CUT.soft)},L-${f(CUT.end)},t)),uCutAt.y<-.9?0.:1.-smoothstep(${f(CUT.low)},${f(CUT.low+.14)},vCutP.y-uCutAt.y));
  if(k<1.&&mix(1.,k,uCutAt.w)<fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*.98+.01)discard;}}`);};m.customProgramCacheKey=()=>key+'-cut';return m;}
