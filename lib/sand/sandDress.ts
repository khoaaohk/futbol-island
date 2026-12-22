/**
 * SAND-13 (Dec 21 2026, `lag_sand`; owner: "each sand castle place is different"): what grows and lies round each castle beach. One small merged
 * geometry a beach, made from the spot's own seed: the same pieces stand on the island (child of the castle's preview, one draw, only near)
 * and in the building view (one draw, plus one for the soft contact shadows). Edges only: never where a castle goes, a hint on phones.
 * Plants thin out from a dense back into single tufts and runners; stones sit in the sand with a dark damp foot.
 */
import * as T from 'three';
import type {SandSpot} from './sandSpots';
import {spotToWorld} from './sandSpots';

export type DressKind='dune'|'strand'|'palm'|'creeper'|'lawn'|'coral'|'rock'|'bare';
export type DressItem={k:'stem'|'tuft'|'grass'|'turf'|'reed'|'leafy'|'flower'|'daisy'|'rock'|'pebble'|'shell'|'star'|'rubble'|'log'|'frond'|'nut'|'shade';x:number;z:number;/** size (m) */s:number;/** turn */a:number;/** 0..1, its own chance */q:number};

const KIND:Record<string,DressKind>={'north-west':'dune','north-east':'strand','palm-coast':'palm','south-east':'creeper','pond-beach':'lawn','coral-cay':'coral',summit:'rock',sandbar:'bare'};
export const dressKind=(s:SandSpot)=>KIND[s.id]??'bare';
const rng=(seed:number)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
/** Metres outside the castle's ground (6.2 m to both sides, 4.9 m inland, round corners: they are what the picture's edges show); below 0 nothing lies. */
export const dressOut=(x:number,z:number)=>{const u=Math.abs(x-8)/6.2,v=Math.max(0,z-8.5)/4.9;return ((u**3+v**3)**(1/3)-1)*5.4;};
const out=dressOut;
const hush=(x:number,z:number)=>.5+.5*Math.sin(x*1.13+1.7*Math.sin(z*.71+.6))*Math.sin(z*.97+1.3*Math.sin(x*.53));

/** PURE: the pieces of one beach. `tall` = a phone held upright: only a few at the far back. */
export function dressItems(spot:SandSpot,tall=false):DressItem[]{const kind=dressKind(spot),o:DressItem[]=[];if(kind==='bare')return o;
 const r=rng(spot.id.split('').reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7)),put=(k:DressItem['k'],x:number,z:number,s:number)=>{o.push({k,x,z,s,a:r()*6.283,q:r()});};
 // a field of plants: thick far out, single ones near; `z0` = how close to the sea it comes
 const field=(n:number,z0:number,reach:number,make:(x:number,z:number,thick:number)=>void)=>{for(let i=0;i<n;i++){const x=-3+r()*22,z=z0+r()*(19.5-z0),d=out(x,z);if(d<.15)continue;const th=Math.min(1,d/reach+.12)*(.45+.75*hush(x,z));if(r()<th*th*1.4)make(x,z,Math.min(1,th));}};
 const strew=(n:number,z0:number,z1:number,make:(x:number,z:number)=>void)=>{for(let i=0;i<n;i++){const x=-3+r()*22,z=z0+r()*(z1-z0);if(out(x,z)>.1)make(x,z);}};
 if(kind==='dune')field(760,7,2.8,(x,z,t)=>put('reed',x,z,.4+.52*t*(.6+.4*r())));
 if(kind==='lawn'){field(3000,8,.95,(x,z,t)=>{put('grass',x,z,.12+.12*t+.05*r());if(t>.45&&r()<.3)put('turf',x,z,.5+.35*t);});field(170,10,2.4,(x,z)=>put('daisy',x,z,.09+.04*r()));}
 if(kind==='creeper'){// runners: long stems that wander from the back towards the castle, leaves on both sides, a flower here and there
  for(let k=0;k<17;k++){const side=k%4===0?-1:k%4===1?1:0;let x=side<0?-2.6+r():side>0?17.6+r():2+r()*13,z=side?8+r()*7:18.6,a=side<0?-.2+r()*.5:side>0?3.34-r()*.5:-1.57+(r()-.5)*.8;const n=side?19:25;
   for(let i=0;i<n;i++){a+=(r()-.5)*.42;o.push({k:'stem',x,z,s:.27,a,q:r()});x+=Math.cos(a)*.24;z+=Math.sin(a)*.24;const d=out(x,z);if(d<.2)break;const sz=.17+.08*Math.min(1,d/2.5)+.04*r();o.push({k:'leafy',x:x+Math.cos(a+1.4)*.05,z:z+Math.sin(a+1.4)*.08,s:sz,a:a+1.1,q:r()},{k:'leafy',x:x-Math.cos(a+1.4)*.05,z:z-Math.sin(a+1.4)*.08,s:sz*.92,a:a-1.1,q:r()});if(i>1&&r()<.16)put('flower',x+(r()-.5)*.2,z+(r()-.5)*.2,.15+.05*r());}}
  field(210,13,3.2,(x,z,t)=>{for(let i=0;i<4;i++)put('leafy',x+(r()-.5)*.6,z+(r()-.5)*.6,.18+.09*t);});}
 if(kind==='strand'){o.push({k:'log',x:1,z:10.6,s:2.7,a:1.05,q:.3},{k:'log',x:14.8,z:10.3,s:1.9,a:2.2,q:.7},{k:'log',x:10.6,z:15.2,s:2.6,a:.25,q:.5});strew(130,4.7,6.4,(x,z)=>put(r()<.55?'shell':'pebble',x,z+.5*Math.sin(x*.8),.1+.08*r()));strew(150,6,17,(x,z)=>put(r()<.55?'shell':'pebble',x,z,.08+.09*r()));field(120,12.6,4.5,(x,z,t)=>put('reed',x,z,.3+.28*t));}
 if(kind==='palm'){o.push({k:'frond',x:.4,z:9.6,s:2.1,a:.9,q:.2},{k:'frond',x:14.9,z:12,s:1.9,a:2.5,q:.6},{k:'frond',x:9.4,z:15.6,s:2.2,a:.2,q:.8},{k:'frond',x:5.2,z:14.8,s:1.7,a:2.9,q:.4},{k:'nut',x:1.3,z:11.4,s:.16,a:0,q:.3},{k:'nut',x:1.65,z:11.65,s:.15,a:1,q:.6},{k:'nut',x:14.7,z:9.9,s:.16,a:2,q:.9},{k:'nut',x:8.4,z:14.4,s:.15,a:2,q:.1},{k:'shade',x:13.3,z:14.1,s:4.4,a:.3,q:.5},{k:'shade',x:2.4,z:13.9,s:4.2,a:1,q:.2},{k:'frond',x:12.2,z:14.9,s:2,a:1.2,q:.5},{k:'frond',x:2.7,z:13.6,s:1.8,a:2,q:.9});field(120,12,3.5,(x,z,t)=>put('tuft',x,z,.2+.16*t));}
 if(kind==='coral'){strew(520,4.2,17,(x,z)=>{const u=r();put(u<.5?'rubble':u<.86?'shell':'pebble',x,z,u<.5?.17+.2*r():u<.86?.1+.09*r():.06+.05*r());});o.push({k:'star',x:1.2,z:8.2,s:.21,a:.4,q:.2},{k:'star',x:14.8,z:7.4,s:.19,a:1.2,q:.8},{k:'star',x:13.4,z:13.2,s:.2,a:2.1,q:.4},{k:'star',x:3.1,z:12.9,s:.18,a:.9,q:.6},{k:'star',x:9.2,z:15.3,s:.2,a:3,q:.1});}
 if(kind==='rock'){/* the island's own two boulders stand at -.5, 6.5 and -6.1, 6.1: these belong to them */o.push({k:'rock',x:1.05,z:4.1,s:.62,a:.4,q:.2},{k:'rock',x:.75,z:8.9,s:.8,a:1.9,q:.5},{k:'rock',x:14.9,z:5.1,s:1.05,a:2.6,q:.7},{k:'rock',x:16.3,z:6.3,s:1.3,a:.9,q:.1},{k:'rock',x:15.1,z:7.1,s:.5,a:3.9,q:.9},{k:'rock',x:16.2,z:3.4,s:.75,a:5,q:.4},{k:'rock',x:9.9,z:15.9,s:.95,a:4.1,q:.6},{k:'rock',x:8.5,z:16.6,s:.6,a:.1,q:.3},{k:'rock',x:5.4,z:15.3,s:.55,a:2.2,q:.8});
  const big=o.slice();for(const b of big)for(let i=0;i<7;i++){const a=r()*6.283,d=b.s*(1.05+.9*r()),x=b.x+Math.cos(a)*d,z=b.z+Math.sin(a)*d;if(out(x,z)>.05)put('pebble',x,z,.07+.13*r()*r());}
  field(70,12.5,4.5,(x,z,t)=>put('tuft',x,z,.16+.12*t));}
 // (the upright view shows the back's two corners: a hint of the place there, no more)
 return tall?o.filter(i=>i.z>14.9&&(i.k!=='rock'&&i.k!=='log'&&i.k!=='shade')):o;}
/** Stones that are solid for the water, the tools and feet: centre and radius (m). */
export const dressRocks=(items:readonly DressItem[])=>items.filter(i=>i.k==='rock').map(i=>({x:i.x,z:i.z,r:i.s*.86}));
/** ... and as things that stand on the beach (island metres) */
export const dressObstacles=(spot:SandSpot,items:readonly DressItem[])=>items.filter(i=>i.k==='rock'||i.k==='log').flatMap(i=>i.k==='rock'?[{x:i.x,z:i.z,d:i.s*1.72}]:[-.35,0,.35].map(u=>({x:i.x+Math.cos(i.a)*i.s*u,z:i.z+Math.sin(i.a)*i.s*u,d:.34}))).map(i=>({...spotToWorld(spot,i.x,i.z),w:i.d,d:i.d,cornerRadius:i.d/2}));

type RGB=readonly [number,number,number];
const hex=(h:string):RGB=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255) as unknown as RGB,mix=(a:RGB,b:RGB,k:number):RGB=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const C={root:hex('#a59a5c'),green:hex('#5f9a45'),tip:hex('#a9c763'),straw:hex('#d9cf8a'),lawn:hex('#5fae45'),lawnTip:hex('#8fd05c'),leaf:hex('#4c9446'),leafB:hex('#79b553'),pink:hex('#e58fc0'),pinkIn:hex('#b9508f'),white:hex('#fbf7ec'),yolk:hex('#f0c443'),stone:hex('#a39a8c'),stoneTop:hex('#c6bcab'),stoneFoot:hex('#6d6456'),
 shell:hex('#f6e6d3'),shellB:hex('#eebfa6'),shellIn:hex('#d79a86'),star:hex('#e8854a'),rub:hex('#f4ece2'),rubB:hex('#efb9ac'),wood:hex('#d2c2a8'),woodDark:hex('#a18d72'),frond:hex('#a8a24f'),frondB:hex('#c9a45c'),nut:hex('#7b5a3a')} as const;

/** Builds the pieces. Plot metres, y from the sand under each piece. `bend` = how far a vertex sways (0 at the root). */
export function dressGeometry(items:readonly DressItem[],ground:(x:number,z:number)=>number,linear:boolean):T.BufferGeometry|null{if(!items.length)return null;
 const P:number[]=[],N:number[]=[],K:number[]=[],B:number[]=[],col=new T.Color();
 const v=(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:RGB,b=0)=>{P.push(x,y,z);N.push(nx,ny,nz);if(linear){col.setRGB(c[0],c[1],c[2],T.SRGBColorSpace);K.push(col.r,col.g,col.b);}else K.push(c[0],c[1],c[2]);B.push(b);};
 /** a flat face */const face=(a:number[],b:number[],c:number[],k:RGB,up=false)=>{let nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),nz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const L=Math.hypot(nx,ny,nz)||1;if(up&&ny<0){nx=-nx;ny=-ny;nz=-nz;}for(const p of [a,b,c])v(p[0],p[1],p[2],nx/L,ny/L,nz/L,k);};
 const blade=(x:number,y:number,z:number,a:number,h:number,lean:number,w:number,lo:RGB,hi:RGB)=>{const cx=Math.cos(a),cz=Math.sin(a),sx=-cz*w,sz=cx*w,m=lean*.38,mid=mix(lo,hi,.55),q=(t:number,s:number,c:RGB)=>{const u=t<.3?0:t<.8?m:lean,yy=t<.3?-.06:t<.8?h*.62:h;v(x+cx*u+sx*s,y+yy,z+cz*u+sz*s,cx*.25,.92,cz*.25,c,t*t*h);};
  q(0,-1,lo);q(0,1,lo);q(.6,.72,mid);q(0,-1,lo);q(.6,.72,mid);q(.6,-.72,mid);q(.6,-.72,mid);q(.6,.72,mid);q(1,0,hi);};
 const ico=new T.IcosahedronGeometry(1,2),low=new T.IcosahedronGeometry(1,0),IP=ico.attributes.position,LP=low.attributes.position;
 for(const it of items){const {x,z,s,a,q}=it,y=ground(x,z),ca=Math.cos(a),sa=Math.sin(a),turn=(u:number,w:number):[number,number]=>[x+u*ca-w*sa,z+u*sa+w*ca],R=rng(Math.floor(q*1e6)+17);
  switch(it.k){
   case 'reed':{const n=9+Math.floor(q*5);for(let i=0;i<n;i++){const b=a+i*2.4,h=s*(.62+.5*R());blade(x+Math.cos(b)*.05*(1+R()),y,z+Math.sin(b)*.05*(1+R()),b,h,h*(.25+.55*R()),.017+.008*s,C.root,mix(R()<.3?C.straw:C.tip,C.green,R()*.7));}break;}
   case 'tuft':{const n=5+Math.floor(q*3);for(let i=0;i<n;i++){const b=a+i*2.4,h=s*(.7+.5*R());blade(x+Math.cos(b)*.05,y,z+Math.sin(b)*.05,b,h,h*(.3+.45*R()),.02,C.lawn,mix(C.lawnTip,C.lawn,R()*.6));}break;}
   case 'leafy':{/* goat's foot: a round leaf folded along its middle */const c=mix(C.leaf,C.leafB,q),t=.045+.03*q;const pt=(u:number,w:number,h:number)=>{const e=turn(s*u,s*w);return [e[0],y+.02+h,e[1]];},o=pt(0,0,0),m=pt(.98,0,t*.5),mid=pt(.5,0,t*.9);for(const g of [1,-1]){const k=g>0?c:mix(c,C.leaf,.4),p1=pt(.12,g*.36,t*1.2),p2=pt(.55,g*.52,t*1.9),p3=pt(.9,g*.3,t*1.3);face(o,mid,p1,k,true);face(p1,mid,p2,k,true);face(p2,mid,p3,k,true);face(p3,mid,m,k,true);}break;}
   case 'stem':{const e=turn(s,0),n=turn(0,.014);face([x-n[0]+x,y+.018,z-n[1]+z],[n[0],y+.018,n[1]],[e[0],y+.02,e[1]],C.root,true);break;}
   case 'grass':{for(let i=0;i<8;i++){const b=a+i*2.4,h=s*(.7+.6*R()),d=.09*R(),bx=x+Math.cos(b)*d,bz=z+Math.sin(b)*d,w=.017,l=h*(.2+.5*R()),c=mix(C.lawn,C.leaf,R()*.6);v(bx-Math.sin(b)*w,y-.03,bz+Math.cos(b)*w,0,.95,.2,c);v(bx+Math.sin(b)*w,y-.03,bz-Math.cos(b)*w,0,.95,.2,c);v(bx+Math.cos(b)*l,y+h,bz+Math.sin(b)*l,0,.95,.2,mix(C.lawnTip,C.lawn,R()*.5),h);}break;}
   case 'flower':case 'daisy':{const h=it.k==='daisy'?.16:.12,five=it.k==='daisy'?7:5,pc=it.k==='daisy'?C.white:C.pink,ic=it.k==='daisy'?C.yolk:C.pinkIn;for(let i=0;i<five;i++){const b=a+i/five*6.283,d=3.1/five,pt=(g:number,k:number,yy:number)=>[x+Math.cos(b+g)*k*s,y+h+yy,z+Math.sin(b+g)*k*s];face([x,y+h-.01,z],pt(-d,.9,.03),pt(d,.9,.03),pc,true);face([x,y+h+.006,z],pt(-d,.34,.012),pt(d,.34,.012),ic,true);}break;}
   case 'rock':case 'pebble':case 'nut':{const G=it.k==='rock'?IP:LP,flat=it.k==='nut'?1:it.k==='rock'?.72+.2*q:.6,sink=it.k==='rock'?-.16:.15,put=(i:number)=>{const X=G.getX(i),Y=G.getY(i),Z=G.getZ(i),k=it.k==='rock'?1+.14*Math.sin(X*3.1+q*20)*Math.sin(Z*2.7+q*9)+.09*Math.sin(Y*5+X*3+q*40)+.05*Math.sin(X*9+Z*7+q*5):1+.2*Math.sin(X*4+q*30);const t=turn(X*k*s*(.86+.26*q),Z*k*s*(1.05-.2*q));return [t[0],y+(Y*k*flat+sink)*s,t[1]];};
    for(let i=0;i<G.count;i+=3){const p=[put(i),put(i+1),put(i+2)],top=(p[0][1]+p[1][1]+p[2][1])/3-y;if(top<-.12-.1*s)continue;const c=it.k==='nut'?C.nut:mix(C.stoneFoot,mix(mix(C.stone,C.stoneTop,Math.min(1,Math.max(0,top/(s*.8)))),q>.6?C.root:C.stone,.18),it.k==='rock'?Math.min(1,Math.max(0,(top-.03)/.16)):.55+.4*q);const e=.03*(R()-.5);face(p[0],p[1],p[2],[c[0]+e,c[1]+e,c[2]+e]);}break;}
   case 'shell':{/* a fan */const c=mix(C.shell,C.shellB,q);for(let i=0;i<5;i++){const g=-1+i*.4,p=turn(Math.cos(g)*s,Math.sin(g)*s),w=turn(Math.cos(g+.4)*s,Math.sin(g+.4)*s);const m=turn(s*.1,0),hy=(k:number)=>y+.012+s*.3*(1-Math.abs(k)*.8);face([m[0],y+.01,m[1]],[p[0],hy(g),p[1]],[w[0],hy(g+.4),w[1]],i%2?c:mix(c,C.shellIn,.35),true);}break;}
   case 'star':{for(let i=0;i<5;i++){const b=a+i*1.2566,e=(g:number,k:number,h:number)=>[x+Math.cos(b+g)*k*s,y+h,z+Math.sin(b+g)*k*s];const c=[x,y+s*.28,z],t=e(0,1.05,.012);face(c,e(-.628,.42,.012),t,C.star,true);face(c,e(.628,.42,.012),t,mix(C.star,C.shell,.22),true);}break;}
   case 'rubble':{/* a broken branch of coral: three short fingers */const c=mix(C.rub,C.rubB,q>.55?.85:q*.3);for(let i=0;i<3;i++){const g=(i-1)*.75+(R()-.5)*.4,L=s*(.7+.5*R()),w=s*.17,e=turn(Math.cos(g)*L,Math.sin(g)*L),n=turn(-Math.sin(g)*w,Math.cos(g)*w),m=turn(Math.sin(g)*w,-Math.cos(g)*w),h=y+w*1.7;face([n[0],y+.004,n[1]],[e[0],y+w,e[1]],[x,h,z],c,true);face([m[0],y+.004,m[1]],[e[0],y+w,e[1]],[x,h,z],mix(c,C.stone,.18),true);}break;}
   case 'log':{const n=7,sg=7,rad=(u:number)=>s*(.062-.026*u)*(1+.12*Math.sin(u*9+q*20)),pt=(i:number,j:number):number[]=>{const u=i/sg,g=j/n*6.283,rr=rad(u),w=Math.cos(g)*rr+.09*s*Math.sin(u*2.6+q*6),t=turn((u-.5)*s,w);return [t[0],y+rr*.42+Math.sin(g)*rr+.05*s*Math.max(0,u-.6),t[1]];};
    for(let i=0;i<sg;i++)for(let j=0;j<n;j++){const c=mix(C.woodDark,C.wood,.35+.65*(Math.sin((j+.5)/n*6.283)*.5+.5)-(j*3+i)%4*.04);const A=pt(i,j),D=pt(i+1,j),E=pt(i+1,j+1),F=pt(i,j+1);face(A,D,F,c);face(D,E,F,c);}
    for(const i of [0,sg])for(let j=1;j<n-1;j++)face(pt(i,0),pt(i,i?j:j+1),pt(i,i?j+1:j),mix(C.wood,C.shell,.25));
    {const b=pt(4,1),t=turn(s*.16,-s*.24),w=s*.02;face([b[0]-w,y+.02,b[2]],[b[0]+w,y+.02+w,b[2]],[t[0],y+.12*s,t[1]],C.wood);face([b[0],y+.02+2*w,b[2]],[b[0]-w,y+.02,b[2]],[t[0],y+.12*s,t[1]],C.woodDark);}break;}
   case 'frond':{/* dry: a bent rib with leaflets that lie on the sand */const n=13,rib=(u:number)=>{const t=turn((u-.5)*s,.16*s*Math.sin(u*2.4));return [t[0],y+.03+.1*s*Math.sin(u*3.1)*.6,t[1]];};
    for(let i=0;i<n;i++){const u=i/n,p=rib(u),m=rib(u+1/n),L=s*.27*Math.sin(.35+u*2.5),c=mix(C.frond,C.frondB,Math.min(1,q*.7+.5*R()));for(const g of [-1,1]){const t=turn((u-.5)*s+L*.55,.16*s*Math.sin(u*2.4)+g*L);face(p,m,[t[0],y+.012+.02*R(),t[1]],c,true);}face([p[0],p[1]+.012,p[2]],[m[0],m[1]+.012,m[2]],[p[0],p[1]-.01,p[2]+.03],C.wood,true);}break;}
  }}
 ico.dispose();low.dispose();if(!P.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setAttribute('bend',new T.Float32BufferAttribute(B,1));g.computeBoundingSphere();return g;}

/** The soft dark round a piece where it meets the sand, a little away from the sun; and the shade of a palm's head that leans in from outside. */
export function dressShadows(items:readonly DressItem[],sun:T.Vector3):T.BufferGeometry|null{const P:number[]=[],A:number[]=[],G:number[]=[],sx=-sun.x,sz=-sun.z;
 const oval=(x:number,z:number,a:number,l:number,w:number,k:number,green=0)=>{const n=l>.4?14:8,c=Math.cos(a),s=Math.sin(a),e=(i:number,q:number)=>{const g=i/n*6.283,u=Math.cos(g)*l*q,v=Math.sin(g)*w*q;return [x+u*c-v*s,z+u*s+v*c];};
  for(let i=0;i<n;i++){const p=e(i,.55),q=e(i+1,.55),r=e(i,1),t=e(i+1,1);const v=(o:number[],y:number)=>{P.push(o[0],0,o[1]);A.push(y);G.push(green);};v([x,z],k);v(p,k*.8);v(q,k*.8);v(p,k*.8);v(r,0);v(q,k*.8);v(q,k*.8);v(r,0);v(t,0);}};
 for(const i of items){const {x,z,s,a,k}=i;if(k==='rock')oval(x+sx*s*.45,z+sz*s*.45,Math.atan2(sz,sx),s*1.55,s*1.25,.42);else if(k==='reed')oval(x+sx*s*.3,z+sz*s*.3,Math.atan2(sz,sx),s*.62,s*.3,.26);else if(k==='tuft')oval(x+sx*s*.3,z+sz*s*.3,0,s*.85,s*.7,.2);else if(k==='turf')oval(x,z,a,s*1.15,s*.9,.3,1);else if(k==='log')oval(x+sx*.07,z+sz*.07,a,s*.58,s*.13,.42);else if(k==='frond')oval(x+sx*.06,z+sz*.06,a,s*.56,s*.24,.24);else if(k==='nut')oval(x+sx*.05,z+sz*.08,0,s*1.7,s*1.5,.36);else if(k==='pebble'||k==='rubble'||k==='star')oval(x+sx*s*.2,z+sz*s*.2,a,s*(k==='pebble'?1.35:.95),s*(k==='pebble'?1.1:.7),.2);
  else if(k==='shade')for(let f=0;f<9;f++){const g=a+f*.698,L=s*(.4+.09*Math.sin(f*2.3));oval(x+Math.cos(g)*L,z+Math.sin(g)*L,g,s*.46,s*.105,.24);}}
 if(!P.length)return null;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('dark',new T.Float32BufferAttribute(A,1));g.setAttribute('green',new T.Float32BufferAttribute(G,1));return g;}
