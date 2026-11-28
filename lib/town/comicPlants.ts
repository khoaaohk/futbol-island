/**
 * Comic look plant library (Nov 27 2026 night; owner: "are we making sure all these are reusable throughout the island").
 * Same contract as comicProps.ts: a builder returns plain geometry data with a per-vertex tint, the caller makes ONE `put` into the
 * chunk's paint batch (no draw call, material, texture or light), and variants come from a seed (`seedAt(x,z)`), so the same spot
 * always grows the same plant and neighbours differ. Pure maths (no DOM, no three objects kept): safe to import from tests.
 *
 * palmFrond: every palm on the island is re-skinned from this one builder (world.ts palmParts, comic look only): a frond is a
 * drooping midrib with chunky leaflets down both sides instead of one plain strip. Each leaflet is a flat triangle with its own
 * normal, so the look's light bands give the crown a lit side and a shade side leaflet by leaflet; the underside is painted a
 * lighter yellow-green (a leaf lets light through), so a crown seen from below against a sunset is green, never a black blade.
 * Cost: `full` 19 triangles a side (38 with the underside) = 266 a palm, against ~2.4k for the shipped ribbed palm (56 midrib
 * cylinders) and no double-sided batch; `full:false` (the West Beach's many palms) 9 a side = 126 a palm, against 168.
 */
import * as T from 'three';
import {rnd,KitBuilder,COMIC_PAINT,football,type Kit} from './comicProps';

export type FrondData={positions:number[];tint:number[];triangles:number};
/** Tint multipliers on the frond's base paint (world.ts keeps the shipped greens): top leaflets alternate, the underside is lighter and warmer, the midrib pale. */
export const PALM_TINT={top:[[1.1,1.1,1],[1.22,1.2,.95],[1,1.06,1.04]],under:[1.42,1.4,.96],rib:[1.5,1.38,1.02]} as const;
export const PALM_FROND={length:3.25,leaflets:6,leafletsLite:4,rise:.45,droop:1.05} as const;
/**
 * One frond in the palm crown's own frame (the hub at x = z = 0, y = `height`), pointing along `angle`.
 * Non-indexed triangles (flat normals); the underside is a mirrored copy, so the mesh stays in the front-sided paint batch.
 */
export function palmFrond(angle:number,height:number,seed:number,full=true):FrondData{
 const F=PALM_FROND,L=F.length*(.86+.3*rnd(seed,1)),droop=F.droop*(.75+.6*rnd(seed,2)),rise=F.rise*(.7+.6*rnd(seed,3)),twist=(rnd(seed,4)-.5)*.5;
 const ux=Math.cos(angle),uz=Math.sin(angle),sx=-uz,sz=ux,n=full?F.leaflets:F.leafletsLite;
 // the midrib: out along u, up a little, then down; `bend` swings the tip sideways so no two fronds are the same arc
 const rib=(t:number):[number,number,number]=>{const r=t*L,side=twist*t*t*L*.35;return [ux*r+sx*side,height+rise*Math.sin(t*Math.PI)-t*t*droop,uz*r+sz*side];};
 const positions:number[]=[],tint:number[]=[];
 const tri=(a:readonly number[],b:readonly number[],c:readonly number[],col:readonly number[])=>{positions.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);for(let k=0;k<3;k++)tint.push(col[0],col[1],col[2]);};
 const both=(a:readonly number[],b:readonly number[],c:readonly number[],col:readonly number[])=>{tri(a,b,c,col);tri(a,c,b,PALM_TINT.under);};
 if(full)for(let j=0;j<3;j++){const a=rib(j/3),b=rib((j+1)/3),w=.07-.015*j,wa=[sx*w,0,sz*w];// a narrow midrib ribbon the leaflets hang from
  both([a[0]-wa[0],a[1]+.02,a[2]-wa[2]],[a[0]+wa[0],a[1]+.02,a[2]+wa[2]],[b[0]+wa[0],b[1]+.02,b[2]+wa[2]],PALM_TINT.rib);both([a[0]-wa[0],a[1]+.02,a[2]-wa[2]],[b[0]+wa[0],b[1]+.02,b[2]+wa[2]],[b[0]-wa[0],b[1]+.02,b[2]-wa[2]],PALM_TINT.rib);}
 for(let k=0;k<n;k++)for(const s of [-1,1]){
  const t0=(k+.25+(s>0?.32:0))/(n+.9),t1=t0+1.02/(n+.9),tt=t0+1.2/(n+.9),a=rib(t0),b=rib(Math.min(t1,1)),c=rib(Math.min(tt,1.08));
  const w=(Math.sin(Math.pow(t0,.8)*Math.PI)*.5+.2)*(.85+.3*rnd(seed,10+k*2+(s>0?1:0))),hang=.12+.4*w;// the leaflet's reach and how far its tip hangs under the midrib
  const tip=[c[0]+sx*s*w,c[1]-hang,c[2]+sz*s*w],col=PALM_TINT.top[(k+(s>0?1:0)+Math.floor(rnd(seed,5)*3))%3];
  if(s>0)both(a,tip,b,col);else both(a,b,tip,col);}
 {const a=rib(.86),e=rib(1.12),w=.16;both([a[0]-sx*w,a[1],a[2]-sz*w],[a[0]+sx*w,a[1],a[2]+sz*w],[e[0],e[1]-.12,e[2]],PALM_TINT.top[0]);}// the end leaflet
 return {positions,tint,triangles:positions.length/9};
}

export const SHADE_TREE={top:'#9ccf6a',mid:'#6fae5e',under:'#467f58',bark:'#8a6a4c',barkD:'#6f533b'} as const;
/**
 * A leafy shade tree (one put, the casting batch): a leaning trunk with root flares, limbs, and a crown of SEPARATE flattened leaf
 * masses (a ring of five, a cap, three small outliers) in three flat tones (lit top, body, shade underside). The gaps between the
 * masses let the sun through, so its cast shadow is a broken, dappled patch and not one blob; no texture, no extra pass.
 * h = height in metres (the crown is about 0.95 h wide). opt.blossom: flame-tree blossoms; opt.ball: a football stuck in the crown.
 * ~700 triangles. Give the trunk a collider.
 */
export function shadeTree(seed:number,h=5,opt:{blossom?:boolean;ball?:boolean}={}):Kit{const b=new KitBuilder(),S=SHADE_TREE,lx=(rnd(seed,1)-.5)*.5*h*.2,lz=(rnd(seed,2)-.5)*.5*h*.2,th=h*.52;
 const q=new T.Quaternion(),up=new T.Vector3(0,1,0),d=new T.Vector3(),m=new T.Matrix4(),one=new T.Vector3(1,1,1);
 const limb=(a:readonly number[],c:readonly number[],r0:number,r1:number,col:string)=>{d.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);const L=d.length();q.setFromUnitVectors(up,d.normalize());
  b.addM(new T.CylinderGeometry(r1,r0,L,6,1,true),col,m.compose(new T.Vector3((a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2),q,one));};
 const fork=[lx,th,lz],r=h*.045;limb([0,0,0],[lx*.4,th*.5,lz*.4],r*1.5,r*1.15,S.bark);limb([lx*.4,th*.5,lz*.4],fork,r*1.15,r*.95,S.bark);
 for(let i=0;i<3;i++){const a=i*2.1+rnd(seed,3)*6;limb([Math.cos(a)*r*2.6,0,Math.sin(a)*r*2.6],[lx*.1,th*.2,lz*.1],r*.5,r*.9,S.barkD);}
 const mass=(x:number,y:number,z:number,rr:number,detail:number,k:number)=>b.add(new T.IcosahedronGeometry(rr,detail).scale(1,.6,1),(_x,yy)=>yy>rr*.17?S.top:yy<-rr*.14?S.under:S.mid,x,y,z,0,rnd(seed,k)*6);
 const cy=h*.8,R=h*.37;
 for(let i=0;i<5;i++){const a=i*1.2566+rnd(seed,4)*6,x=lx+Math.cos(a)*R,z=lz+Math.sin(a)*R,y=cy+(rnd(seed,10+i)-.5)*h*.1,rr=h*(.185+.04*rnd(seed,20+i));limb(fork,[x,y-rr*.2,z],r*.6,r*.3,S.barkD);mass(x,y,z,rr,1,30+i);}
 mass(lx,cy+h*.13,lz,h*.23,1,40);
 for(let i=0;i<3;i++){const a=i*2.1+rnd(seed,5)*6,x=lx+Math.cos(a)*R*1.85,z=lz+Math.sin(a)*R*1.85;mass(x,cy-h*.07+rnd(seed,50+i)*h*.08,z,h*.1,0,60+i);}
 if(opt.blossom)for(let i=0;i<9;i++){const a=rnd(seed,70+i)*6.28,rr=R*(.4+.9*rnd(seed,80+i));b.add(new T.OctahedronGeometry(h*.03,0),i%3?COMIC_PAINT.coral:COMIC_PAINT.orange,lx+Math.cos(a)*rr,cy+h*.1+rnd(seed,90+i)*h*.1,lz+Math.sin(a)*rr);}
 if(opt.ball){const a=rnd(seed,6)*6.28;b.kit(football(.12),lx+Math.cos(a)*R*.55,cy-h*.085,lz+Math.sin(a)*R*.55,seed);}
 // the crown is ~1.5 h across and not a floor: three no-landing strips across it (canLand keeps 1 m off each)
 const k=b.done();k.noLand=[-.42,0,.42].map(f=>[lx,lz+f*h,1.55*h,.5,h*.45,h*1.25]);return k;}
