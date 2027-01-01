// The south cove's palms in the cliff palms' family (?shore=1; Khoa, Dec 31 2026: "the new palms should be for all palms"). They stand, sweep and are solid as ../covePalms.ts says; the crown, the bark and the forms are tropic.ts coco's.
// They stay in the cove's own meshes with its plants, which know two forms: near (31 m) every leaflet, beyond and in the shadows the plain one. A leaf is one face there, seen from both sides (leaves.ts): fewer triangles than before in both.
import * as T from 'three';
import type {growPalm,Kin} from '../covePalms';
import type {Part} from '../coveParts';
import {sweepLine,trunkRadius} from '../palmSweep';
import {once,twoSided} from './leaves';
import {coco} from './tropic';
import {trunk} from './trunk';
/** One form of a grown palm as a piece of its own: only the corners it uses. */
function form(parts:readonly Part[],lod:number,k:number):Part{const from=new Map<Part,number>();let n=0;for(const p of parts){from.set(p,n);n+=p.n;}const list=parts.filter(p=>p.lod===lod).flatMap(p=>once(p.idx).map(i=>i+from.get(p)!)),to=new Map<number,number>(),idx=Uint32Array.from(list,i=>{let v=to.get(i);if(v===undefined)to.set(i,v=to.size);return v;});
 const home=(i:number)=>{let q=parts[0];for(const p of parts)if(p.n&&from.get(p)!<=i)q=p;return [q,i-from.get(q)!] as const;},A=parts[0].A.map(([,w],a)=>{const o=new Float32Array(to.size*w);for(const [i,v] of to){const [p,j]=home(i);for(let q=0;q<w;q++)o[v*w+q]=p.A[a][0][j*w+q];}return [o,w] as [Float32Array,number];});return {palm:k,lod,A,idx,n:to.size};}
const grow:typeof growPalm=(p,k,ground,art)=>{const rad=trunkRadius(p),{g,hub:[X,Y,Z],at}=coco({x:p.x,z:p.z,length:p.length,foot:p.foot,tip:p.tip,to:Math.atan2(p.to[1],p.to[0]),bow:p.bow??0,nuts:p.nuts??0,dry:p.dry??0,crown:p.crown??1},sweepLine(p),rad,ground,art),y=g.foot.y;
 const {posts,beams}=trunk(p as never,at,rad,(x,z)=>{const h=ground(x,z);return h>0?h:Math.max(-.6,-.12*Math.hypot(x-p.x,z-p.z));/* over the shallows: a wader's feet */});
 return {parts:[form(g.parts,1,k),form(g.parts,2,k)],box:new T.Box3(new T.Vector3(g.box.min.x,g.box.min.y,g.box.min.z),new T.Vector3(g.box.max.x,g.box.max.y,g.box.max.z)),posts,beams,foot:{x:p.x,y,z:p.z},record:{kind:'palm',x:X,z:Z,w:2*Math.abs(X-p.x)+.45,d:2*Math.abs(Z-p.z)+.45,visualW:6.5,visualD:6.5,canopyHeight:Y,baseY:y}};};
export const COVE_KIN:Kin={grow,paint:m=>twoSided(T,m),once};
