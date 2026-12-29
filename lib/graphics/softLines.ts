import * as T from 'three';
// The pitch markings of the comic look (Dec 28 2026, owner: lines softer and thinner with distance instead of jagged). The strips of
// pitchStripes.ts lineStripGeometry with a little room on both sides; the paint works out how much of a pixel the line covers, so no
// line flickers or breaks into steps far away. Same draws; one shader program of its own; nothing is sampled.
/** The same strips with half a metre of room on both sides and, a corner, how far it is from the line's middle (aLine.x) and half the line's width (aLine.y): softLines draws a line in them as wide as it is, its edge one pixel soft. */
export function softLineGeometry(segs:readonly number[],y:number,width:number){
 const n=segs.length/4,ROOM=.5,pos=new Float32Array(n*12),nor=new Float32Array(n*12),a=new Float32Array(n*8),idx:number[]=[],h=width/2,H=h+ROOM;
 for(let i=0;i<n;i++){const [ax,az,bx,bz]=[0,1,2,3].map(k=>segs[i*4+k]),l=Math.hypot(bx-ax,bz-az)||1,ux=(bx-ax)/l,uz=(bz-az)/l,e=l>2?h:h*.12;
  [[ax-ux*e,az-uz*e,1],[bx+ux*e,bz+uz*e,1],[bx+ux*e,bz+uz*e,-1],[ax-ux*e,az-uz*e,-1]].forEach(([x,z,s],k)=>{const v=i*4+k;pos.set([x-uz*H*s,y,z+ux*H*s],v*3);nor[v*3+1]=1;a[v*2]=H*s;a[v*2+1]=h;});
  const v=i*4;idx.push(v,v+1,v+2,v,v+2,v+3);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('aLine',new T.BufferAttribute(a,2));g.setIndex(idx);g.computeBoundingSphere();return g;
}
/** The paint of softLineGeometry: how much of a pixel the line covers (so a line far away gets thinner and paler, and never breaks into steps). A quarter more than that, or the pitch loses its markings from the air. */
export function softLines<M extends T.Material>(m:M):M{m.transparent=true;m.depthWrite=false;
 m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aLine;varying vec2 vLine;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLine=aLine;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vLine;').replace('#include <color_fragment>','#include <color_fragment>\n{float px=max(fwidth(vLine.x),1e-4);diffuseColor.a*=min(1.,1.25*(min(vLine.x+px*.5,vLine.y)-max(vLine.x-px*.5,-vLine.y))/px);if(diffuseColor.a<.01)discard;}');};
 m.customProgramCacheKey=()=>'pitch-lines-soft';return m;}
