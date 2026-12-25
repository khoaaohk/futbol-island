import * as T from 'three';
import {seaTurtleGeometry} from '../../graphics/seaTurtle';
import {comicOn} from '../../graphics/comicLook';
import {comicFish} from '../comicReef';

/**
 * Ambient sea life for the clear water window (Oct 19 2026, "I would like to see fish and other sea creatures moving").
 * Four tiny low-poly kinds, each ONE geometry (drawn as ONE InstancedMesh in clearWindow.ts): reef fish (~120 triangles), sea turtle
 * (seaTurtle.ts, ~440 triangles near / 160 / 31 far), jellyfish (~50), crab (~60). Facing -X (head), +Y up, centred on the origin, about 1 m long. Vertex colours are the paint
 * (pale belly, deeper back; the instance colour tints them); `aW` is the per-vertex motion weight the shader reads (tail / flippers /
 * tentacles / legs). Built on first use, a few hundred vertices in all. The fishing models (fishModels.ts) were too heavy for this
 * layer's budget (herring 393 triangles each), so these are their own simplified shapes.
 */
type Vec=[number,number,number];
type Part={pos:number[];nor:number[];col:number[];w:number[]};
const tmpN=new T.Vector3(),tmpA=new T.Vector3(),tmpB=new T.Vector3(),tmpC=new T.Vector3();
/** One triangle: its corners, their colours, their motion weights. */
function push(p:Part,v:Vec[],c:Vec[],w:number[]){
 tmpA.set(...v[0]);tmpN.crossVectors(tmpB.set(...v[1]).sub(tmpA),tmpC.set(...v[2]).sub(tmpA)).normalize();
 p.pos.push(...v.flat());p.col.push(...c.flat());p.w.push(...w);for(const _ of w)p.nor.push(tmpN.x,tmpN.y,tmpN.z);
}
const rgb=(h:string)=>new T.Color(h).toArray() as Vec,one=(v:number)=>Math.max(0,Math.min(1,v));
const mix=(a:Vec,b:Vec,k:number)=>a.map((v,i)=>v+(b[i]-v)*k) as Vec;
/** A flat triangle, drawn from both sides; `tip` = the colour of its second and third corner. */
function tri2(p:Part,a:Vec,b:Vec,c:Vec,col:Vec,[u,v,w]:Vec=[0,0,0],tip=col){push(p,[a,b,c],[col,tip,tip],[u,v,w]);push(p,[a,c,b],[col,tip,tip],[u,w,v]);}
const same=(a:Vec,b:Vec)=>a.every((v,i)=>v===b[i]);
/** A low-poly ellipsoid (flat shaded) that does not bend: back colour on top, belly colour below. */
function blob(p:Part,r:Vec,at:Vec,back:Vec,belly:Vec,seg:number,ring:number,top=Math.PI){
 const g=new T.SphereGeometry(1,seg,ring,0,Math.PI*2,0,top).toNonIndexed(),pos=g.getAttribute('position');
 for(let i=0;i<pos.count;i+=3){const v:Vec[]=[],cl:Vec[]=[];
  for(let j=0;j<3;j++){const y=pos.getY(i+j);v.push([pos.getX(i+j)*r[0]+at[0],y*r[1]+at[1],pos.getZ(i+j)*r[2]+at[2]]);cl.push(mix(belly,back,one(y*.9+.5)));}
  if(!v.some((q,k)=>same(q,v[(k+1)%3])))push(p,v,cl,[0,0,0]);}
 g.dispose();
}
function build(p:Part){
 const g=new T.BufferGeometry();
 // aTw zeros: "not a turtle" for the turtle shader library when a material is shared (zoneLife.ts).
 for(const [n,a,k] of [['position',p.pos,3],['normal',p.nor,3],['color',p.col,3],['aW',p.w,1],['aTw',Array(p.w.length*4).fill(0),4]] as [string,number[],number][])g.setAttribute(n,new T.Float32BufferAttribute(a,k));
 return g;
}
/** The reef fish (Dec 24 2026, the owner's picture: flat blue shapes with sharp corners): a rounded body of six rings with smooth light, a darker back, a pale belly, two bands, an eye, a forked tail and four fins.
 *  About 120 triangles, 24 fish at most. Light greys only: the school's own colour is multiplied in. Head -X. */
function reefFish(p:Part){
 const R=[[-.42,.012,.01,-.01],[-.35,.075,.048,0],[-.21,.15,.085,.008],[-.02,.17,.092,.01],[.15,.105,.055,.006],[.28,.034,.018,0]],T8=Math.PI/4,T6=Math.PI/3;
 const put=(j:number,i:number)=>{const [x,h,w,y]=R[j],s=Math.sin(i*T8),c=Math.cos(i*T8),l=R[j-1]||R[0],r=R[j+1]||R[5];tmpN.set((l[1]-r[1])/(r[0]-l[0]),s,c*h/w).normalize();
  p.pos.push(x,y+s*h,c*w);p.nor.push(tmpN.x,tmpN.y,tmpN.z);p.col.push(...mix(mix([1,1,1],[.52,.56,.66],one(s*.95+.42)),[.2,.22,.32],one(Math.max(1-Math.abs(x+.21)/.05,1-Math.abs(x-.1)/.06))*.8));p.w.push(Math.max(0,(x+.05)/.6)**1.5);};
 for(let j=0;j<5;j++)for(let i=0;i<8;i++)for(const [a,b] of [[0,0],[1,1],[0,1],[0,0],[1,0],[1,1]])put(j+a,i+b);
 // fins, drawn from both sides: x, y of three corners, their weights, how far out they stand
 const F:Vec=[.8,.83,.9],E:Vec=[.55,.58,.7],eye:Vec=[.03,.03,.05];
 for(const [a,b,c,d,e,f,u=0,v=0,w=0,o=0,q=0,r=0] of [[.25,0,.52,.19,.41,.03,.35,1,.7],[.25,0,.41,.03,.41,-.03,.35,.7,.7],[.25,0,.41,-.03,.52,-.19,.35,.7,1],[-.18,.14,-.02,.265,.02,.16],[.02,.16,-.02,.265,.17,.09],[-.02,-.15,.1,-.235,.16,-.08],...[-1,1].map(s=>[-.14,-.02,.02,-.03,0,-.11,0,0,0,s*.085,s*.17,s*.13])]){
  tri2(p,[a,b,o],[c,d,q],[e,f,r],F,[u,v,w],E);}
 for(const s of [-1,1])for(let i=0;i<6;i++){const q=(k:number):Vec=>[Math.cos(k*T6)*.024-.315,Math.sin(k*T6)*.024+.035,s*.069],k=s>0?0:1;push(p,[[-.315,.035,s*.075],q(i+k),q(i+1-k)],[eye,eye,eye],[0,0,0]);}
}
export type CreatureKind='fish'|'turtle'|'jelly'|'crab';
export function creatureGeometry(kind:CreatureKind):T.BufferGeometry{
 const p:Part={pos:[],nor:[],col:[],w:[]};
 if(kind==='fish'){
  reefFish(p);
 }else if(kind==='turtle'){
  return seaTurtleGeometry();// the realistic low-poly sea turtle (seaTurtle.ts: three LOD bands, posed in the shader by aTw)
 }else if(kind==='jelly'){
  const bell:Vec=[1,1,1],rim=rgb('#f2d6ff'),tent=rgb('#ffe2f6');
  blob(p,[.3,.22,.3],[0,0,0],bell,rim,8,3,Math.PI/2);
  for(const [n,o,r,h,y,k,c] of [[4,.4,.14,.03,-.55,1.6,tent],[2,1.2,.08,.04,-.38,1,rim]] as [number,number,number,number,number,number,Vec][])for(let i=0;i<n;i++){const a=i*Math.PI*2/n+o,x=Math.cos(a)*r,z=Math.sin(a)*r;tri2(p,[x-h,-.01,z],[x+h,-.01,z],[x*k,y,z*k],c,[0,0,1]);}
 }else{
  const shell:Vec=[1,1,1],under=rgb('#d9b9a0'),leg=rgb('#e8cdb8');
  blob(p,[.2,.08,.15],[0,.08,0],shell,under,6,3);
  for(const s of [-1,1]){blob(p,[.07,.04,.06],[-.2,.09,s*.2],shell,under,4,2);
   for(let i=0;i<3;i++){const x=-.06+i*.09;tri2(p,[x-.015,.06,s*.1],[x+.015,.06,s*.1],[x+.03,0,s*.3],leg,[0,0,1]);}}
 }
 const g=build(p);
 // Comic look: a readable two-tone fish with bars (bigger: it was a tiny grey shape from the play camera), smooth jelly and crab; same triangles.
 if(comicOn()){if(kind==='fish')g.scale(1.2,1.2,1.2);else comicFish(g,0,true);}
 return g;
}
