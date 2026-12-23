/**
 * Comic look trees, bushes and hedges: ONE builder for every non-palm tree on the islands (Nov 28 2026; owner: tree crowns were
 * "dark faceted lumps" on stick trunks with no lit side; "custom and different and not generic").
 *
 * The leaf CLUSTER is the unit everything is made of (`cluster`): a rosette, not a ball: a small lit cap, an upper whorl of leaf
 * blades that droop outward, a lower whorl half a step round (it shows in the gaps of the upper one, a tone darker) and a shaded,
 * star-shaped belly out to the leaf tips. The outline is leaf tips with notches of sky between them. 4 n triangles (n = 4 to 9 sides:
 * 16 to 36), flat normals, three tones painted per face (absolute colours, the look's own greens), a little value shift per face. A
 * crown is 3 to 5 clusters plus small leaf sprays tipped outward, with gaps between them: the sun comes through, so the cast shadow is
 * broken with no extra technique. The trunk tapers and bends, and two or three boughs run from its fork into the clusters.
 *
 * Species (`TreeSpecies`): shade (broad round), tall (narrow stack), blossom (small ornamental, pink), fruit (low wide dome: orchard,
 * farm, Summit), street (clipped cloud tree for grates), conifer (scalloped skirts: `comicPine`), plus `comicBush` and `comicHedgeClump`.
 * Each has seeded variants (cluster count, ring radius, heights, sizes, bend), picked from the tree's position.
 *
 * How the shipped trees are re-skinned: broadleafTrees.ts (`broadleafTree`, `broadleafBush`, `pineTiers`, `hedgeClump`) hands the
 * build to this kit when the comic look is on (`installComicTrees`), and gets back the SAME data (leaves + per-vertex colour, bark,
 * lobes, crown box, top, reach), so every caller keeps its position, trunk collider, asset, kick / fruit rig, landing rule and shadow.
 * The leaves' paint is white (`paint`) and the `shade` array carries the colours. Look off: nothing here runs.
 * Cost: a tree 100 to 150 triangles (shipped 112 to 150), low tier ~70; a bush 40 to 80 (shipped 60 to 240); a pine 72 (72).
 * `heroTree` is the same tree with more sides, satellite clusters and root flares (~380) for the comic kits (shadeTree was 812).
 * Wind: the island wind (islandWind.ts) already sways props of kind tree / bush by height in the vertex shader; nothing added.
 */
import * as T from 'three';
import {spotHash,treeSize,FOLIAGE_TYPE,setComicTreeKit,type BroadleafTree} from './broadleafTrees';
import {comicOn,comicDevFlag} from '../graphics/comicLook';

export type TreeSpecies='shade'|'tall'|'blossom'|'fruit'|'street';
/** Where a tree stands decides the species mix (a street is not a park). */
export type TreeContext='street'|'park'|'summit'|'orchard';
type V=[number,number,number];type Pal={top:string;mid:string;under:string};
/** Greens of the approved look (comicPlants SHADE_TREE, comicPark PARK), one family a species. */
export const TREE_PAL:Record<TreeSpecies|'conifer'|'bush'|'hedge'|'blossomLeaf',Pal>={
 shade:{top:'#9ccf6a',mid:'#6fae5e',under:'#4f8a5c'},tall:{top:'#a6d26e',mid:'#74b062',under:'#4f8a5c'},
 fruit:{top:'#8fc866',mid:'#5fa25a',under:'#44795a'},street:{top:'#93c97a',mid:'#68a868',under:'#48856a'},
 blossom:{top:'#f6c3d2',mid:'#e99ab8',under:'#b96f92'},blossomLeaf:{top:'#a6d26e',mid:'#74b062',under:'#4f8a5c'},
 conifer:{top:'#7fb57a',mid:'#4f8f66',under:'#356f58'},bush:{top:'#9ccf6a',mid:'#68a868',under:'#48856a'},hedge:{top:'#93c97a',mid:'#5fa25a',under:'#44795a'}};
export const TREE_BARK={bark:'#8a6a4c',barkD:'#6f533b'} as const;
const lin=(()=>{const m=new Map<string,V>(),c=new T.Color();return (hex:string):V=>{let v=m.get(hex);if(!v){c.set(hex);v=[c.r,c.g,c.b];m.set(hex,v);}return v;};})();

/** Triangle soup with a colour per vertex; faces are turned to look away from an inside point. */
class Soup{p:number[]=[];c:number[]=[];
 tri(a:V,b:V,c:V,col:V,inside:V,k=1){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,d=nx*((a[0]+b[0]+c[0])/3-inside[0])+ny*((a[1]+b[1]+c[1])/3-inside[1])+nz*((a[2]+b[2]+c[2])/3-inside[2]);
  if(d<0)this.p.push(a[0],a[1],a[2],c[0],c[1],c[2],b[0],b[1],b[2]);else this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
  for(let i=0;i<3;i++)this.c.push(col[0]*k,col[1]*k,col[2]*k);}
 get triangles(){return this.p.length/9;}
 geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.computeVertexNormals();return g;}
}
const _v=new T.Vector3();
/**
 * One leaf cluster in the unit frame (about 1.15 wide each way, y -0.6 to 1), placed by `m`. n sides = 4 n triangles.
 * `flat`: 0 a domed mass, 1 a flatter pad (conifer / hedge).
 */
function cluster(S:Soup,m:T.Matrix4,pal:Pal,seed:number,n:number,value=1,closed=false){
 const h=(k:number)=>spotHash(seed*1.37+k*.61,seed*.71+3.1,k),P=(x:number,y:number,z:number):V=>{_v.set(x,y,z).applyMatrix4(m);return [_v.x,_v.y,_v.z];};
 const apex=P((h(1)-.5)*.3,1,(h(2)-.5)*.3),low=P(0,closed?-.95:.12,0),inside=P(0,.3,0),above=P(0,1.2,0),U:V[]=[],Tp:V[]=[],Vr:V[]=[],Sp:V[]=[],a0=h(3)*6.28,vr=closed?.95:.84;
 for(let k=0;k<n;k++){const a=a0+k/n*6.2832,b=a+3.1416/n,c=a+6.2832/n,ur=(closed?.8:.74)*(.92+.16*h(10+k)),tr=(closed?1.06:1.12)*(.9+.2*h(30+k)),sr=(closed?1:1.16)*(.9+.2*h(60+k));// closed (an orchard lobe): rounder, the fruit rig's ball
  U.push(P(Math.cos(a)*ur,.62*(.86+.28*h(20+k)),Math.sin(a)*ur));Tp.push(P(Math.cos(b)*tr,.1-.2*h(40+k),Math.sin(b)*tr));
  Vr.push(P(Math.cos(b)*vr,closed?-.08:.42,Math.sin(b)*vr));Sp.push(P(Math.cos(c)*sr,(closed?-.5:-.45)-.2*h(70+k),Math.sin(c)*sr));}
 const top=lin(pal.top),mid=lin(pal.mid),under=lin(pal.under),belly:V=closed?under:[(top[0]+under[0])*.62,(top[1]+under[1])*.58,(top[2]+under[2])*.42];// seen from below a leaf lets the light through (as the palms): a warm green, never a black blade
 if(closed){// an orchard lobe: a whole leafy ball (cap, a toothed body band, a belly), no notches: the fruit sits on it
  for(let k=0;k<n;k++){const k1=(k+1)%n,j=value*(.95+.1*h(50+k)),a=a0+(k+.5)/n*6.2832,rr=(k%2?.94:1.1)*(.94+.12*h(80+k));Tp[k]=P(Math.cos(a)*rr,(k%2?-.2:-.42)-.1*h(90+k),Math.sin(a)*rr);}
  for(let k=0;k<n;k++){const k1=(k+1)%n,j=value*(.95+.1*h(50+k));
   S.tri(apex,U[k],U[k1],top,inside,j);S.tri(U[k],Tp[k],U[k1],k%2?top:mid,inside,j*(k%2?.92:1.06));S.tri(Tp[k],Tp[k1],U[k1],k%2?mid:under,inside,j*(k%2?.9:1.15));S.tri(Tp[k],Tp[k1],low,under,inside,value);}
  return;}
 for(let k=0;k<n;k++){const k1=(k+1)%n,j=value*(.95+.1*h(50+k));
  S.tri(apex,U[k],U[k1],top,inside,j);// the lit cap
  S.tri(U[k],Tp[k],U[k1],k%2?top:mid,inside,j*(k%2?.93:1.08));// the upper whorl of leaves
  S.tri(Vr[k],Sp[k],Vr[k1],k%2?mid:under,inside,j*(k%2?.88:1.12));// the lower whorl, half a step round: it shows in the upper whorl's gaps
  S.tri(Sp[k],Sp[k1],low,belly,closed?inside:above,value);}// the shaded belly, out to the leaf tips (the crown is whole from below)
}
/** A tapered limb from a to b (open tube, `sides` x 2 triangles). `level`: rings stay horizontal (a trunk's joints close up). */
function limb(S:Soup,a:V,b:V,r0:number,r1:number,sides:number,col:V,level=false,k=1){
 const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=new T.Vector3(),w=new T.Vector3();
 if(level){u.set(1,0,0);w.set(0,0,1);}else{u.set(Math.abs(d.y)>.9?1:0,Math.abs(d.y)>.9?0:1,0).cross(d).normalize();w.crossVectors(d,u);}
 const ring=(c:V,r:number)=>Array.from({length:sides},(_,i):V=>{const t=i/sides*6.2832,cx=Math.cos(t)*r,sx=Math.sin(t)*r;return [c[0]+u.x*cx+w.x*sx,c[1]+u.y*cx+w.y*sx,c[2]+u.z*cx+w.z*sx];});
 const A=ring(a,r0),B=ring(b,r1),mid:V=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
 for(let i=0;i<sides;i++){const j=(i+1)%sides,kk=k*(i%2?.9:1.04);S.tri(A[i],A[j],B[j],col,mid,kk);S.tri(A[i],B[j],B[i],col,mid,kk);}
}

/** [x, y, z, radius, squash y, stretch xz, sides, palette (0 own, 1 second)] in tree space (trunk foot at 0, scale 1), measured from the fork's top. */
type Lobe=[number,number,number,number,number,number,number,number?];
/** The layouts were drawn at the shipped clump radii; the clusters grow to read as one leafy mass with gaps, not a bonsai. */
export const CROWN_GROW=1.2;
/** The species' crown: the biggest clusters first (the low tier keeps three). Fits the shipped tree's envelope (~4.4 m wide, ~5 m tall). */
export function treeLayout(sp:TreeSpecies,h:(k:number)=>number):{fork:number;lobes:Lobe[]}{const out:Lobe[]=[];
 switch(sp){
  case 'shade':{const n=3+(h(101)>.45?1:0),a0=h(102)*6.28,wide=.9+.3*h(103);out.push([(h(104)-.5)*.5,3.85+.3*h(105),(h(106)-.5)*.5,1.02+.12*h(107),.8,1.05,6]);
   for(let i=0;i<n;i++){const a=a0+i*6.2832/n+(h(110+i)-.5)*.5,rr=wide*(.85+.2*h(120+i));out.push([Math.cos(a)*rr,2.95+.5*h(130+i),Math.sin(a)*rr,.95+.25*h(140+i),.76,1.08,i<2?6:5]);}
   return {fork:1.75+.3*h(108),lobes:out};}
  case 'tall':{const n=4+(h(101)>.6?1:0);for(let i=0;i<n;i++){const t=i/(n-1);out.push([(h(110+i)-.5)*.45,2.25+t*2.75,(h(120+i)-.5)*.45,(1-.5*t)*(.92+.16*h(130+i)),.92+.14*h(140+i),1,i<2?6:5]);}
   return {fork:1.35+.25*h(108),lobes:out};}
  case 'blossom':{const n=3,a0=h(102)*6.28;out.push([(h(104)-.5)*.3,3.3+.2*h(105),(h(106)-.5)*.3,.85,.8,1,6,0]);
   for(let i=0;i<n;i++){const a=a0+i*2.094+(h(110+i)-.5)*.4,rr=.72+.2*h(120+i);out.push([Math.cos(a)*rr,2.6+.4*h(130+i),Math.sin(a)*rr,.74+.16*h(140+i),.78,1.05,5,i===1?1:0]);}
   {const a=a0+1+h(150)*4;out.push([Math.cos(a)*1.3,2.45+.3*h(151),Math.sin(a)*1.3,.48,.75,1,5,h(152)>.5?1:0]);}
   return {fork:1.45+.2*h(108),lobes:out};}
  case 'fruit':{const n=3+(h(101)>.55?1:0),a0=h(102)*6.28;out.push([(h(104)-.5)*.3,3.2+.25*h(105),(h(106)-.5)*.3,1.05,.82,1.05,6]);
   for(let i=0;i<n;i++){const a=a0+i*6.2832/n+(h(110+i)-.5)*.4,rr=.82+.18*h(120+i);out.push([Math.cos(a)*rr,2.5+.3*h(130+i),Math.sin(a)*rr,.9+.15*h(140+i),.84,1.05,i<2?6:5]);}
   return {fork:1.3+.2*h(108),lobes:out};}
  default:{const a0=h(102)*6.28,v=Math.floor(h(101)*3);// street: a clipped cloud tree, three shapes (stacked, leaning pair, three pads)
   if(v===0){out.push([0,3.1,0,1.18,.82,1,7],[.2,4.05,.12,.86,.82,1,6],[Math.cos(a0)*.95,2.85,Math.sin(a0)*.95,.62,.78,1,5]);}
   else if(v===1){out.push([Math.cos(a0)*.45,3.05,Math.sin(a0)*.45,1.05,.8,1,6],[-Math.cos(a0)*.6,3.7,-Math.sin(a0)*.6,.92,.8,1,6],[Math.cos(a0+1.6)*.5,4.3,Math.sin(a0+1.6)*.5,.6,.8,1,5],[Math.cos(a0+3.6)*1.05,2.75,Math.sin(a0+3.6)*1.05,.55,.75,1,5]);}
   else{for(let i=0;i<3;i++){const a=a0+i*2.094;out.push([Math.cos(a)*.7,2.9+i*.55,Math.sin(a)*.7,.98-.12*i,.72,1.05,6]);}out.push([0,4.45,0,.55,.8,1,5]);}
   return {fork:1.95+.25*h(108),lobes:out};}
 }
}
/** The species at a spot: deterministic, mixed by where the tree stands (blossom is rare). */
export function speciesAt(x:number,z:number,ctx:TreeContext='park'):TreeSpecies{const r=spotHash(x,z,77);
 if(ctx==='street')return r<.4?'street':r<.62?'shade':r<.86?'tall':r<.94?'fruit':'blossom';
 if(ctx==='summit')return r<.5?'fruit':r<.8?'shade':'tall';
 if(ctx==='orchard')return 'fruit';
 return r<.4?'shade':r<.6?'tall':r<.76?'street':r<.9?'fruit':'blossom';}

export type ComicTree=BroadleafTree&{paint:string;species:TreeSpecies};
type TreeOpt={trunkTop?:number;trunkFoot?:number;sides?:number;low?:boolean;context?:TreeContext;species?:TreeSpecies};
function buildTree(h:(k:number)=>number,sp:TreeSpecies,pose:T.Matrix4,o:{foot:number;top:number;low?:boolean;hero?:boolean},leaves:Soup,bark:Soup){
 const L=treeLayout(sp,h),fork=L.fork,bx=(h(6)-.5)*.5,bz=(h(7)-.5)*.5,lobes=o.low?L.lobes.slice(0,3):o.hero?L.lobes:L.lobes.slice(0,4),mats:T.Matrix4[]=[];
 const W=(x:number,y:number,z:number):V=>{_v.set(x,y,z).applyMatrix4(pose);return [_v.x,_v.y,_v.z];},sc=Math.cbrt(Math.abs(pose.determinant()));
 const B=lin(TREE_BARK.bark),BD=lin(TREE_BARK.barkD),ts=o.hero?6:5;
 // the trunk: a root flare, a bend half way, the fork (rings stay level so the joints are shut)
 const p0=W(0,0,0),p1=W(bx*.2+(h(8)-.5)*.16,fork*.5,bz*.2+(h(9)-.5)*.16),p2=W(bx,fork,bz);
 if(o.low)limb(bark,p0,p2,o.foot*1.1*sc,o.top*sc,ts,B,true);else{limb(bark,p0,p1,o.foot*1.2*sc,(o.foot+o.top)*.5*sc,ts,B,true);limb(bark,p1,p2,(o.foot+o.top)*.5*sc,o.top*sc,ts,B,true);}
 if(o.hero)for(let i=0;i<3;i++){const a=i*2.1+h(15)*6,q=W(Math.cos(a)*o.foot*2.6,0,Math.sin(a)*o.foot*2.6),t=W(0,fork*.22,0),s1=W(Math.cos(a+1.5)*o.foot*.9,0,Math.sin(a+1.5)*o.foot*.9),s2=W(Math.cos(a-1.5)*o.foot*.9,0,Math.sin(a-1.5)*o.foot*.9);bark.tri(q,t,s1,BD,p1);bark.tri(q,s2,t,BD,p1);}
 const UP=new T.Vector3(0,1,0);
 lobes.forEach(([lx,ly,lz,r,sy,sxz,n,pk],k)=>{const cx=lx+bx,cz=lz+bz,pal=sp==='blossom'?(pk?TREE_PAL.blossomLeaf:TREE_PAL.blossom):TREE_PAL[sp];
  const g=r*CROWN_GROW,m=new T.Matrix4().compose(new T.Vector3(cx,ly,cz),new T.Quaternion().setFromEuler(new T.Euler((h(160+k)-.5)*.3,h(170+k)*6.28,(h(180+k)-.5)*.3)),new T.Vector3(g*sxz,g*sy*1.1,g*sxz)).premultiply(pose);
  mats.push(m);cluster(leaves,m,pal,h(190+k)*997+k,o.hero?n+2:n>=7&&!o.low?6:5,k===0?1.04:.94+.1*h(200+k));
  // boughs: from the fork into the first clusters (they show in the gaps and from below)
  if(!o.low&&k<(o.hero?4:2)){const e=W(bx+(cx-bx)*.85,fork+(ly-fork)*.82,bz+(cz-bz)*.85);limb(bark,p2,e,o.top*.62*sc,o.top*.28*sc,o.hero?4:3,BD);}
  // leaf sprays: small clusters tipped outward on the mass's shoulder and rim (a tree: one on each of three masses; the crafted
  // tier: three a mass). They break the dome's outline and its top into leaves.
  const sprays=o.low?0:o.hero?3:k<(lobes.length>3?2:3)?1:0,out=Math.hypot(lx,lz)>.25?Math.atan2(lz,lx):h(205+k)*6.28;
  for(let j=0;j<sprays;j++){const upper=(j+k)%2===0,a=out+(o.hero?j*2.1+(h(210+k*3+j)-.5)*1.2:(h(210+k)-.5)*1.7),sr=g*(.44+.14*h(250+k*3+j)),rr=g*sxz*(upper?.6:1),tilt=upper?.4:.85;
   const q=new T.Quaternion().setFromAxisAngle(_v.set(Math.sin(a),0,-Math.cos(a)).normalize(),tilt).multiply(new T.Quaternion().setFromAxisAngle(UP,h(230+k*3+j)*6.28));
   const sm=new T.Matrix4().compose(new T.Vector3(cx+Math.cos(a)*rr,ly+g*sy*(upper?.52:-.02),cz+Math.sin(a)*rr),q,new T.Vector3(sr,sr*.8,sr)).premultiply(pose);
   cluster(leaves,sm,pal,h(290+k*3+j)*991+j,o.hero?5:4,upper?1.07:.93);}});
 return {mats,name:sp};
}
/** A comic tree in tree space (trunk foot at the origin), the same data as broadleafTrees.ts broadleafTree. */
export function comicTree(x:number,z:number,s:number,o:TreeOpt={}):ComicTree{
 const h=(k:number)=>spotHash(x,z,k),sp=o.species??speciesAt(x,z,o.context),size=treeSize(x,z);s*=size.height;
 const sx=s*(.92+.16*h(3))*size.crown,sy=s*(.9+.2*h(4));
 const pose=new T.Matrix4().compose(new T.Vector3(),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),h(2)*6.2832),new T.Vector3(sx,sy,sx));
 const LS=new Soup(),BS=new Soup(),{mats}=buildTree(h,sp,pose,{foot:o.trunkFoot??.2,top:o.trunkTop??.12,low:o.low},LS,BS);
 const leaves=LS.geometry(),bark=BS.geometry();(leaves as unknown as {type:string}).type=FOLIAGE_TYPE;leaves.computeBoundingBox();const bb=leaves.boundingBox!;
 return {leaves,shade:new Float32Array(LS.c),bark,shape:'comic-'+sp,triangles:LS.triangles+BS.triangles,top:bb.max.y,reach:Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z)/2,lobes:mats,crown:{min:bb.min.clone(),max:bb.max.clone()},paint:'#ffffff',species:sp};
}
type BushLobe=[number,number,number,number,number?,number?];
const BUSH:BushLobe[]=[[0,0,0,.82],[.48,-.12,.22,.62],[-.38,.1,-.32,.6]];
/**
 * One mound of a bush (Dec 23 2026; it was `cluster`, a tree's leaf mass: from a player's height a flat crown on hanging spikes with nothing
 * under it, an umbrella floating over the grass). Two whorls of leaves hang over a closed dark BODY whose sides run down INTO the ground at
 * `foot` (they meet in a point below it, never seen, so there is no underside). `foot` null: closed under itself. 4 n triangles, as before.
 */
function mound(S:Soup,c:V,rx:number,ry:number,rz:number,foot:number|null,yaw:number,pal:Pal,seed:number,n:number,value:number){
 const h=(k:number)=>spotHash(seed*1.37+k*.61,seed*.71+3.1,k),top=lin(pal.top),mid=lin(pal.mid),under=lin(pal.under),R:V[]=[],Q:V[]=[],p=6.2832/n,inside:V=[c[0],c[1]+.2*ry,c[2]];
 const at=(a:number,r:number,y:number):V=>[c[0]+Math.cos(a+yaw)*r*rx,c[1]+y*ry,c[2]+Math.sin(a+yaw)*r*rz],cap=at(h(1)*6.28,.14,1);
 const fy=foot===null?-.75:(foot-c[1])/ry,low:V=[c[0],foot===null?c[1]-ry:c[1]+ry*(fy-2.4*Math.max(.2,.1-fy)),c[2]];
 for(let k=0;k<n;k++){const r=.95*(.93+.14*h(10+k)),y=.26+.16*(h(20+k)-.5);R.push(at(k*p,r,y));Q.push(at(k*p,r*.56,1-(1-y)*.44));}
 for(let k=0;k<n;k++){const q=(k+1)%n,j=value*(.95+.1*h(50+k)),m=(k+.5)*p,t=h(30+k)-.5;
  S.tri(cap,R[k],R[q],top,inside,j);S.tri(R[k],R[q],low,under,inside,j*(k%2?.88:1));// the body: a lit cap, dark sides into the ground
  S.tri(Q[k],Q[q],at(m+t*.3,1.12+.16*h(60+k),.1-.24*h(40+k)),k%2?top:mid,inside,j*(k%2?.88:1.06));// upper leaves, tips past the body's outline
  S.tri(R[k],R[q],at(m-t*.4,1.02+.12*h(70+k),Math.max(fy+.04,-.34-.3*h(80+k))),k%2?mid:under,inside,j*(k%2?.84:1.2));}// lower leaves, never under the ground
}
/** A comic bush (broadleafBush's data): one mound per lobe the caller asks for (planter rows, ramp bushes, cay pairs), or three.
 *  `foot`: the ground's height in the bush's own space; without it the bush is closed underneath (a clipped ball on a stem). */
export function comicBush(x:number,z:number,r:number,o:{soft?:boolean;low?:boolean;lobes?:BushLobe[];stretch?:readonly [number,number,number];foot?:number}={}):{leaves:T.BufferGeometry;shade:Float32Array;triangles:number;paint:string}{
 const h=(k:number)=>spotHash(x,z,40+k),L=o.lobes??BUSH,st=o.stretch??[1,1,1],yaw=o.lobes?0:h(0)*6.28,S=new Soup(),up=new T.Vector3(0,1,0),hedge=h(31)>.6;
 L.forEach(([lx,ly,lz,lr,sqy=.9,sqxz=1],k)=>{const c=new T.Vector3(lx*r*st[0],ly*r*st[1],lz*r*st[2]).applyAxisAngle(up,yaw),q=1+.12*(h(12+k)-.5),ry=lr*r*sqy*st[1]*q*1.15;
  mound(S,[c.x,c.y,c.z],lr*r*sqxz*st[0]*q*1.02,ry,lr*r*sqxz*st[2]*q*1.02,o.foot??null,h(5+k)*6.28,hedge?TREE_PAL.hedge:TREE_PAL.bush,h(20+k)*977+k,o.soft&&!o.low&&k===0?6:5,.96+.1*h(25+k));});
 const leaves=S.geometry();(leaves as unknown as {type:string}).type=FOLIAGE_TYPE;return {leaves,shade:new Float32Array(S.c),triangles:S.triangles,paint:'#ffffff'};
}
/** One small mound (a shrub in a tub, a clump of flowers in a bed) in place of a 20-sided ball: 20 triangles too. `flower`: the leaves of the
 *  cap and the whorls take the bloom's paint over a green body. Its colours ride in userData.leafShade (white paint), as `comicLobe`. */
export function comicClump(rx:number,ry:number,rz:number,seed:number,foot:number,flower?:string):T.BufferGeometry{
 const S=new Soup(),P=flower?{top:flower,mid:flower,under:TREE_PAL.bush.mid}:spotHash(seed,2,9)>.5?TREE_PAL.hedge:TREE_PAL.bush;mound(S,[0,0,0],rx,ry,rz,foot,spotHash(seed,1,7)*6.28,P,seed*3.7+1,5,.96+.1*spotHash(seed,3,5));
 const g=S.geometry();(g as unknown as {type:string}).type=FOLIAGE_TYPE;g.userData.leafShade=new Float32Array(S.c);return g;}
/** A comic conifer (pineTiers' data and envelope: radius 1.6 s, 4.2 s tall from `base`): three skirts of drooping boughs, scalloped rims. */
export function comicPine(x:number,z:number,s:number,o:{low?:boolean;base?:number}={}):{leaves:T.BufferGeometry;shade:Float32Array;triangles:number;top:number;paint:string}{
 const h=(k:number)=>spotHash(x,z,60+k),size=treeSize(x,z),S=new Soup(),P=TREE_PAL.conifer,top=lin(P.top),mid=lin(P.mid),under=lin(P.under);s*=size.height;const base=(o.base??1.9)*s;
 const tiers:[number,number,number][]=o.low?[[0,2.4,1.6],[1.6,2.6,1.05]]:[[0,1.9,1.62],[1.05,1.75,1.25],[2.05,2.15,.85]],n=6;
 tiers.forEach(([b,ht,rr],k)=>{const R=rr*s*(.94+.12*h(k))*size.crown,H=ht*s,y0=base+b*s,ox=(h(10+k)-.5)*.22*s*(k?1:0),oz=(h(20+k)-.5)*.22*s*(k?1:0),a0=h(30+k)*6.28;
  const apex:V=[ox,y0+H,oz],cen:V=[ox,y0+H*.3,oz],inside:V=[ox,y0+H*.5,oz],above:V=[ox,y0+H*2,oz],M:V[]=[],E:V[]=[];
  for(let i=0;i<n;i++){const a=a0+i/n*6.2832,long=i%2===0,er=R*(long?1.08:.74)*(.92+.16*h(40+k*7+i));M.push([ox+Math.cos(a+.5)*R*.46,y0+H*.56,oz+Math.sin(a+.5)*R*.46]);E.push([ox+Math.cos(a)*er,y0-(long?H*.1:0)+H*.04*h(50+k*7+i),oz+Math.sin(a)*er]);}
  for(let i=0;i<n;i++){const j=(i+1)%n,v=.95+.1*h(70+k*7+i);
   if(o.low){S.tri(apex,E[i],E[j],i%2?mid:top,inside,v);S.tri(E[i],E[j],cen,under,above);continue;}
   S.tri(apex,M[i],M[j],top,inside,v);S.tri(M[i],E[j],M[j],i%2?top:mid,inside,v*(i%2?.92:1.05));S.tri(M[i],E[i],E[j],mid,inside,v*.95);S.tri(E[i],E[j],cen,under,above);}});
 const leaves=S.geometry();(leaves as unknown as {type:string}).type=FOLIAGE_TYPE;leaves.computeBoundingBox();
 return {leaves,shade:new Float32Array(S.c),triangles:S.triangles,top:leaves.boundingBox!.max.y,paint:'#ffffff'};
}
/**
 * The crafted tree for the comic kits (plaza, park, beach, matchday: comicPlants shadeTree / comicPark parkTree are built on it): the
 * same species and clusters with more sides, satellite clusters, root flares and four boughs. Plain data (positions + a tint per
 * vertex, bark included): the caller makes one `put`. h = height in metres.
 */
export function heroTree(seed:number,h=5,sp:TreeSpecies='shade'):{positions:number[];tint:number[];triangles:number;top:number;reach:number;masses:[number,number,number,number][]}{
 const hh=(k:number)=>spotHash(seed*1.37+k*.13,seed*.71+3.1,k),L=new Soup(),s=h/5,ys=sp==='tall'?1.12:1;
 const pose=new T.Matrix4().compose(new T.Vector3(),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),hh(2)*6.2832),new T.Vector3(s,s*ys,s));
 const {mats}=buildTree(hh,sp,pose,{foot:.2,top:.125,hero:true},L,L),masses=mats.map((m):[number,number,number,number]=>[m.elements[12],m.elements[13],m.elements[14],Math.hypot(m.elements[0],m.elements[1],m.elements[2])]);
 let top=0,reach=0;for(let i=0;i<L.p.length;i+=3){top=Math.max(top,L.p[i+1]);reach=Math.max(reach,Math.hypot(L.p[i],L.p[i+2]));}
 return {positions:L.p,tint:L.c,triangles:L.triangles,top,reach,masses};
}
/** A hedge-top swell (hedgeClump's place: unit radius, the lower half sunk in the hedge): a six-toothed leafy cap, 6 triangles. */
export function comicHedgeClump(seed:number):T.BufferGeometry{const p:number[]=[],h=(k:number)=>spotHash(seed*1.37,seed*.71+3.1,k),R:V[]=[];
 for(let k=0;k<6;k++){const a=k*1.0472,r=(k%2?.8:1.12)*(.94+.12*h(k));R.push([Math.cos(a)*r,k%2?.12:0,-Math.sin(a)*r]);}
 for(let k=0;k<6;k++){const a=R[k],b=R[(k+1)%6];p.push(a[0],a[1],a[2],b[0],b[1],b[2],0,1,0);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();(g as unknown as {type:string}).type=FOLIAGE_TYPE;return g;}

/** An orchard / farm crown lobe in place of an icosahedron of radius r (summitOrchard.ts, coralCayWorld.ts): a CLOSED cluster (a leafy
 *  belly, not a hollow) that follows the ball the fruit rig hangs its fruit on. Colours in `userData.leafShade`, paint white. */
export function comicLobe(r:number,seed:number,sides=6):T.BufferGeometry{const S=new Soup();cluster(S,new T.Matrix4().makeScale(r*1.04,r*1.08,r*1.04),TREE_PAL.fruit,seed*3.7+1,sides,.96+.1*spotHash(seed,3,5),true);
 const g=S.geometry();(g as unknown as {type:string}).type=FOLIAGE_TYPE;g.userData.leafShade=new Float32Array(S.c);return g;}
/** Hand the shipped tree builders to this kit (comic look only; safe to call from every world file, runs once). */
let installed=false;
export function installComicTrees(){if(installed||!comicOn()||comicDevFlag('ctrees')==='0')return;/* dev: &dev_ctrees=0 = the shipped trees in the comic look (before / after) */installed=true;setComicTreeKit({tree:comicTree,bush:comicBush,pine:comicPine,hedgeClump:comicHedgeClump,lobe:comicLobe,clump:comicClump});}
