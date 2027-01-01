import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Space,Turned} from './homeSpace';
import {BANDS,CELL,PRINT,TRIM,rnd,type Band,type Cell,type Hour,type Rect} from './homeArt';
/** Nando's home: the builder's tools. Everything still is merged per GROUP (a floor, a wall, the roof): what the camera cannot see is hidden whole. Light is baked into the vertex colours by the hour (no shadow map, no extra lamps). */
export type Group='g0'|'b0'|'c0'|'g1'|'g2'|'n'|'s'|'e'|'w'|'roof';
export const GROUPS:readonly Group[]=['g0','b0','c0','g1','g2','n','s','e','w','roof'];
export type Place={x?:number;y?:number;z?:number;rx?:number;ry?:number;rz?:number;s?:number;sx?:number;sy?:number;sz?:number};
export type V3=[number,number,number];
export type Lamp={at:V3;r:number;k:number};
/** The cords with bulbs (homeThings.ts hangs them): from, to, how far their light reaches, how strong. After dark they light the room as one long warm line each. */
export const CORDS:readonly {a:V3;b:V3;r:number;k:number}[]=[{a:[-2.5,4.8,-4.3],b:[5.2,4.8,-4.3],r:3.6,k:.42},{a:[-2.5,2.68,1.02],b:[4,2.68,1.02],r:3.5,k:.62},{a:[-4.9,5.26,1.44],b:[4.9,5.26,1.44],r:3.4,k:.5}];
/** How far the lamps are on, 0 (day, the whole sunset) to 1 (night): the house's one switch, lib/town/stilt/door.ts stiltLamps, read by homeScene.ts when the room is made. */
export const LAMP={on:0};
/** Light at a place: daylight from the open sea side fading into the house, and the lamps after dark. */
export function lightAt(hour:Hour,lamps:readonly Lamp[],x:number,y:number,z:number,out:V3){
 const open=Math.min(1,Math.max(0,(5-z)/9.5)),k=open*open,up=Math.min(1,Math.max(0,(y-5.5)/3.5));
 if(hour==='night'){/* the night itself is dim and only a little blue: the lamps are what one sees by */out[0]=.17+.08*k;out[1]=.19+.09*k;out[2]=.30+.15*k;}
 else if(hour==='sunset'){out[0]=.86+.3*k;out[1]=.77+.17*k;out[2]=.8-.06*k;}
 else{out[0]=.84+.24*k;out[1]=.82+.25*k;out[2]=.82+.26*k;}
 const d=1-.24*up;out[0]*=d;out[1]*=d;out[2]*=d;
 /* lit only after dark, like the lanterns outside (Khoa, Dec 31 2026: "the lights should be off at sunset"): by day and through the whole sunset the room lives from the sun */if(LAMP.on<=0)return;const kl=2.35*LAMP.on;
 for(const l of lamps){const q=Math.hypot(x-l.at[0],(y-l.at[1])*1.15,z-l.at[2])/l.r;if(q<1){const f=(1-q)*(1-q)*l.k*kl;out[0]+=1.5*f;out[1]+=.95*f;out[2]+=.42*f;}}
 for(const c of CORDS){const u=Math.min(1,Math.max(0,(x-c.a[0])/(c.b[0]-c.a[0]))),q=Math.hypot(x-c.a[0]-u*(c.b[0]-c.a[0]),y-c.a[1],z-c.a[2])/c.r;if(q<1){const f=(1-q)*(1-q)*c.k*kl;out[0]+=1.5*f;out[1]+=.92*f;out[2]+=.40*f;}}
 /* the eye takes a bright lamp in, it does not burn out */{const m=Math.max(out[0],out[1],out[2]);if(m>1){const s=(1+.35*(1-Math.exp(-(m-1)*1.6)))/m;out[0]*=s;out[1]*=s;out[2]*=s;}}}
type Opt={/** a rod or a ring without its lids: something runs through it, or it ends in something */open?:boolean;band?:Band;/** colour towards the bottom */low?:string;/** 0..1 random lightness per piece */vary?:number;seg?:number;/** keep only the faces that look these ways (in the box's own frame): what nobody can see is not built */keep?:readonly V3[]};
export function createKit(hour:Hour,lamps:readonly Lamp[],/** where every piece is written down for the camera */space?:{add(t:Turned,bit:number,picture?:boolean,wide?:number):void;bit:Record<string,number>}){
 const solid=new Map<Group,T.BufferGeometry[]>(),print=new Map<Group,T.BufferGeometry[]>(),glow:T.BufferGeometry[]=[],shade:T.BufferGeometry[]=[],beams:T.BufferGeometry[]=[];
 for(const g of GROUPS){solid.set(g,[]);print.set(g,[]);}
 const R=rnd(4242),m4=new T.Matrix4(),q=new T.Quaternion(),eu=new T.Euler(),p3=new T.Vector3(),s3=new T.Vector3(),col=new T.Color(),low=new T.Color(),L:V3=[1,1,1];
 let group:Group='g0';const stack:T.Matrix4[]=[];
 const local=(p:Place)=>{eu.set(p.rx??0,p.ry??0,p.rz??0,'YXZ');q.setFromEuler(eu);const s=p.s??1;return m4.compose(p3.set(p.x??0,p.y??0,p.z??0),q,s3.set(s*(p.sx??1),s*(p.sy??1),s*(p.sz??1)));};
 let taken:Turned[]=[],wide=0;const M=new T.Matrix4(),whole=(p:Place)=>{M.copy(local(p));for(let i=stack.length-1;i>=0;i--)M.premultiply(stack[i]);return M;};
 const turned=(b:T.Box3,m:T.Matrix4):Turned=>{const e=m.elements,cx=(b.min.x+b.max.x)/2,cy=(b.min.y+b.max.y)/2,cz=(b.min.z+b.max.z)/2,hx=Math.max(.004,(b.max.x-b.min.x)/2),hy=Math.max(.004,(b.max.y-b.min.y)/2),hz=Math.max(.004,(b.max.z-b.min.z)/2);/* a flat cloth has a side of its own too */return {c:[e[0]*cx+e[4]*cy+e[8]*cz+e[12],e[1]*cx+e[5]*cy+e[9]*cz+e[13],e[2]*cx+e[6]*cy+e[10]*cz+e[14]],a:[e[0]*hx,e[1]*hx,e[2]*hx],b:[e[4]*hy,e[5]*hy,e[6]*hy],d:[e[8]*hz,e[9]*hz,e[10]*hz]};};
 /** The piece just made belongs to this part of the house: its place is taken. */
 const take=(g:string,picture=false)=>{if(space)for(const t of taken)space.add(t,space.bit[g],picture,wide);taken=[];};
 const put=(g:T.BufferGeometry,p:Place)=>{if(space){g.computeBoundingBox();taken=[turned(g.boundingBox!,whole(p))];}const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.applyMatrix4(local(p));for(let i=stack.length-1;i>=0;i--)n.applyMatrix4(stack[i]);return n;};
 function paint(g:T.BufferGeometry,hex:string,o:Opt,lit=true){const pos=g.getAttribute('position'),n=pos.count,a=new Float32Array(n*3);const v=1+(R()-.5)*(o.vary??0);col.set(hex);col.r*=v;col.g*=v;col.b*=v;low.set(o.low??hex);let y0=0,y1=1;if(o.low){g.computeBoundingBox();y0=g.boundingBox!.min.y;y1=Math.max(y0+.01,g.boundingBox!.max.y);}
  for(let i=0;i<n;i++){const y=pos.getY(i),t=o.low?(y-y0)/(y1-y0):1;if(lit)lightAt(hour,lamps,pos.getX(i),y,pos.getZ(i),L);else L[0]=L[1]=L[2]=1;a[i*3]=(low.r+(col.r-low.r)*t)*L[0];a[i*3+1]=(low.g+(col.g-low.g)*t)*L[1];a[i*3+2]=(low.b+(col.b-low.b)*t)*L[2];}
  g.setAttribute('color',new T.BufferAttribute(a,3));return g;}
 /** The trim strip on a box: grain along its longest side. */
 function boxUv(g:T.BufferGeometry,w:number,h:number,d:number,band:Band){const pos=g.getAttribute('position'),nor=g.getAttribute('normal'),uv=g.getAttribute('uv') as T.BufferAttribute,[b0,b1]=BANDS[band],dim=[w,h,d],long=w>=h&&w>=d?0:h>=d?1:2,ox=R()*4,P=pos.array,N=nor.array;
  for(let i=0;i<pos.count;i++){const ax=Math.abs(N[i*3])>.5?0:Math.abs(N[i*3+1])>.5?1:2;let u=long,o=3-long-ax;if(ax===long){u=(long+1)%3;o=(long+2)%3;}const t=Math.min(1,Math.max(0,P[i*3+o]/Math.max(.001,dim[o])+.5));uv.setXY(i,ox+P[i*3+u]/1.7,1-(b0+(b1-b0)*t)/TRIM);}}
 function wrapUv(g:T.BufferGeometry,band:Band,along:number,swap:boolean){const uv=g.getAttribute('uv') as T.BufferAttribute,[b0,b1]=BANDS[band],ox=R()*4;for(let i=0;i<uv.count;i++){const a=uv.getX(i),b=uv.getY(i),u=swap?b:a,v=swap?a:b,w=Math.abs((v*2)%2-1);uv.setXY(i,ox+u*along,1-(b0+(b1-b0)*w)/TRIM);}}
 /** The ground floor in three parts (sea side, kitchen side, stair side): what one does not look at is not drawn. */
 const half=(g:T.BufferGeometry):Group=>{if(group!=='g0')return group;const p=g.getAttribute('position');return p.getZ(0)+p.getZ(p.count>>1)>2?p.getX(0)+p.getX(p.count>>1)<2.4?'b0':'c0':'g0';};
 /** Pictures are few: one mesh for the floors, one for the walls, one for the loft. */
 const sheet=(g:Group):Group=>g==='b0'||g==='c0'||g==='g1'?'g0':g==='n'||g==='e'||g==='w'||g==='roof'?'s':g;
 const add=(g:T.BufferGeometry)=>{const h=half(g);solid.get(h)!.push(g);take(h);return g;};
 /** Printed cloth has no light of its own: `aShade` carries its folds. */
 const shaded=(g:T.BufferGeometry)=>{const s=g.getAttribute('aShade'),c=g.getAttribute('color');if(s){for(let i=0;i<c.count;i++){const k=s.getX(i);c.setXYZ(i,c.getX(i)*k,c.getY(i)*k,c.getZ(i)*k);}g.deleteAttribute('aShade');}return g;};
 const wood:Band[]=['wood0','wood1','wood2','wood3'];
 const kit={
  hour,R,
  in(g:Group){group=g;},
  /** What is built in here wants more room before the lens: metres (a lantern right before the eye fills the picture). */
  apart(m:number,f:()=>void){wide=m;f();wide=0;},
  /** Build a thing in its own frame, set down at `p`. */
  at(p:Place,f:()=>void){stack.push(local(p).clone());f();stack.pop();},
  wood:():Band=>wood[Math.floor(R()*4)%4],
  box(w:number,h:number,d:number,hex:string,p:Place,o:Opt={}){const m=Math.max(w,h,d),n=o.seg??Math.max(1,Math.min(6,Math.round(m/1.1)));const g=new T.BoxGeometry(w,h,d,w===m?n:1,h===m&&w!==m?n:1,d===m&&w!==m&&h!==m?n:1);boxUv(g,w,h,d,o.band??'plain');if(o.keep){const ix=g.index!.array,nn=g.getAttribute('normal'),q:number[]=[];for(let i=0;i<ix.length;i+=3)if(o.keep.some(v=>v[0]*nn.getX(ix[i])+v[1]*nn.getY(ix[i])+v[2]*nn.getZ(ix[i])>.9))q.push(ix[i],ix[i+1],ix[i+2]);g.setIndex(q);}return add(paint(put(g,p),hex,o));},
  board(w:number,h:number,d:number,hex:string,p:Place,o:Opt={}){return kit.box(w,h,d,hex,p,{band:kit.wood(),vary:.22,...o});},
  cyl(r0:number,r1:number,h:number,seg:number,hex:string,p:Place,o:Opt={}){/* round enough for its size: a thin rod has five sides and, when it is long, no lids */const r=Math.max(r0,r1),thin=h>r*7;const g=new T.CylinderGeometry(r0,r1,h,Math.min(seg,r<.015?4:r<.03?5:r<.1?thin?6:9:seg),o.seg??Math.max(1,Math.min(4,Math.round(h/1.6))),o.open||thin&&r<.1&&(h>1.1||r<.02));wrapUv(g,o.band??'plain',Math.max(.4,h/1.7),true);return add(paint(put(g,p),hex,o));},
  ball(r:number,hex:string,p:Place,o:Opt&{w?:number;h?:number}={}){const [mw,mh]=r<.018?[4,2]:r<.03?[5,3]:r<.055?[6,4]:r<.09?[8,5]:[14,8],g=new T.SphereGeometry(r,Math.min(o.w??10,mw),Math.min(o.h??7,mh));wrapUv(g,o.band??'plain',2*r,false);return add(paint(put(g,p),hex,o));},
  lathe(pts:[number,number][],seg:number,hex:string,p:Place,o:Opt={}){const g=new T.LatheGeometry(pts.map(a=>new T.Vector2(a[0],a[1])),seg);wrapUv(g,o.band??'plain',.5,false);return add(paint(put(g,p),hex,o));},
  tube(pts:V3[],r:number,hex:string,o:Opt&{n?:number;k?:number}={},p:Place={}){const c=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)));const g=new T.TubeGeometry(c,Math.min(o.n??Math.max(2,pts.length*2),r<.012?10:40),r,Math.min(o.k??5,r<.012?3:r<.022?4:6),false);wrapUv(g,o.band??'rope',c.getLength()/1.2,false);const n=paint(put(g,p),hex,o);
   if(space){/* a bent thing is written down bit by bit, not as the box round all of it */const m=whole(p),N=Math.max(2,pts.length*3),a=new T.Vector3(),b=new T.Vector3();taken=[];for(let i=0;i<N;i++){c.getPoint(i/N,a).applyMatrix4(m);c.getPoint((i+1)/N,b).applyMatrix4(m);taken.push({c:[(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2],a:[Math.abs(b.x-a.x)/2+r,0,0],b:[0,Math.abs(b.y-a.y)/2+r,0],d:[0,0,Math.abs(b.z-a.z)/2+r]});}}return add(n);},
  /** Any geometry with normals (it is consumed). */
  geo(g:T.BufferGeometry,hex:string,p:Place,o:Opt={}){if(g.getAttribute('uv'))wrapUv(g,o.band??'plain',1,false);else{const n=g.getAttribute('position').count,a=new Float32Array(n*2),v=1-(BANDS.plain[0]+20)/TRIM;for(let i=0;i<n;i++)a[i*2+1]=v;g.setAttribute('uv',new T.BufferAttribute(a,2));}const n=paint(put(g,p),hex,o);/* the thatch is the house's own measure (roofY) */if(group==='roof')taken=[];return add(n);},
  shine(g:T.BufferGeometry,hex:string,p:Place,/** towards the bottom */low?:string){const n=paint(put(g,p),hex,{low},false);n.deleteAttribute('uv');n.deleteAttribute('normal');glow.push(n);take('glow');},
  /** A picture of the print sheet, w x h metres, facing +z; `bulge` = cloth that stands off the wall. */
  pic(cell:Cell|Rect,w:number,h:number,p:Place,o:{bulge?:number;tint?:string;n?:number;/** hanging cloth: how deep its folds are (m), how many; the light lies on them */folds?:[number,number]}={}){const r=typeof cell==='string'?CELL[cell]:cell,n=o.bulge?8:o.n??1,g=new T.PlaneGeometry(w,h,o.folds?o.folds[1]*6:n,o.folds?4:n),uv=g.getAttribute('uv'),pos=g.getAttribute('position');if(o.folds){const [d,c]=o.folds,sh=new Float32Array(pos.count);for(let i=0;i<pos.count;i++){const u=uv.getX(i),v=uv.getY(i),q=u*c*Math.PI*2+.6*Math.sin(v*2.2+u*3),k=.35+.65*(1-v);pos.setZ(i,d*k*Math.sin(q));pos.setX(i,pos.getX(i)*(.92+.08*(1-v)));sh[i]=1+.16*k*Math.sin(q)+.10*k*Math.cos(q);}g.setAttribute('aShade',new T.BufferAttribute(sh,1));}
   for(let i=0;i<uv.count;i++){if(o.bulge){const a=uv.getX(i)*2-1,b=uv.getY(i);pos.setZ(i,o.bulge*(Math.cos(a*1.45)*(.75+.25*Math.sin(b*3))+.09*Math.sin(a*9+b*4)));}uv.setXY(i,(r.x+.5+uv.getX(i)*(r.w-1))/PRINT,1-(r.y+.5+(1-uv.getY(i))*(r.h-1))/PRINT);}
   const m=shaded(paint(put(g,p),o.tint??'#ffffff',{}));m.deleteAttribute('normal');{const h=sheet(half(m));print.get(h)!.push(m);take(h,true);}return m;},
  picGeo(cell:Cell,g:T.BufferGeometry,p:Place){const r=CELL[cell],uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,(r.x+1+uv.getX(i)*(r.w-2))/PRINT,1-(r.y+1+(1-uv.getY(i))*(r.h-2))/PRINT);const m=shaded(paint(put(g,p),'#ffffff',{}));m.deleteAttribute('normal');{const h=sheet(half(m));print.get(h)!.push(m);take(h,true);}},
  /** A soft shadow on a floor under something (w x d); `box` = a square one. */
  shadow(x:number,y:number,z:number,w:number,d:number,k=.6,ry=0,box=false){const r=CELL[box?'softBox':'soft'],g=new T.PlaneGeometry(w,d),uv=g.getAttribute('uv');for(let i=0;i<4;i++)uv.setXY(i,(r.x+uv.getX(i)*r.w)/PRINT,1-(r.y+(1-uv.getY(i))*r.h)/PRINT);const n=put(g,{x,y:y+.013,z,rx:-Math.PI/2,ry});taken=[];n.deleteAttribute('normal');const a=new Float32Array(n.getAttribute('position').count*4);const c=box?[.09,.05,.15]:[1,1,1];for(let i=0;i<a.length;i+=4){a[i]=c[0];a[i+1]=c[1];a[i+2]=c[2];a[i+3]=k;}n.setAttribute('color',new T.BufferAttribute(a,4));shade.push(n);},
  /** A patch of low sun: four corners, soft edges, added light. */
  beam(c:[V3,V3,V3,V3],hex:string,k:number,cell:'softBox'|'glow'='softBox',/** where the four corners lie in the picture (0..1) */at?:[number,number][]){const r=CELL[cell],g=new T.BufferGeometry(),i=[0,1,2,0,2,3],uvs=at??[[0,0],[1,0],[1,1],[0,1]];col.set(hex);g.setAttribute('position',new T.Float32BufferAttribute(i.flatMap(j=>c[j]),3));g.setAttribute('uv',new T.Float32BufferAttribute(i.flatMap(j=>[(r.x+uvs[j][0]*r.w)/PRINT,1-(r.y+(1-uvs[j][1])*r.h)/PRINT]),2));g.setAttribute('color',new T.Float32BufferAttribute(i.flatMap(()=>[col.r*k,col.g*k,col.b*k,1]),4));beams.push(g);},
  /** A soft ring of light round the middle of the frame one builds in: an upright sheet, turned by `a`, r metres. */
  halo(a:number,r:number,hex:string,q:number){const m=whole({}).clone(),at=(x:number,y:number):V3=>{const v=new T.Vector3(Math.cos(a)*x,y,-Math.sin(a)*x).applyMatrix4(m);return [v.x,v.y,v.z];};kit.beam([at(-r,-r),at(r,-r),at(r,r),at(-r,r)],hex,q,'glow',[[.02,.02],[.98,.02],[.98,.98],[.02,.98]]);},
  /** For counting (lab). */debugLists():[string,T.BufferGeometry[]][]{return [...solid].map(([g,l]):[string,T.BufferGeometry[]]=>[g,l]).concat([...print].map(([g,l]):[string,T.BufferGeometry[]]=>[g+'-print',l]),[['glow',glow]]);},
  merge(){const out:{solid:Partial<Record<Group,T.BufferGeometry>>;print:Partial<Record<Group,T.BufferGeometry>>;glow:T.BufferGeometry|null;shade:T.BufferGeometry|null;beams:T.BufferGeometry|null}={solid:{},print:{},glow:null,shade:null,beams:null};
   const one=(l:T.BufferGeometry[],name:string)=>{if(!l.length)return null;const g=mergeGeometries(l);l.forEach(x=>x.dispose());if(!g)throw new Error('home merge '+name);g.computeBoundingSphere();return g;};
   for(const g of GROUPS){const a=one(solid.get(g)!,g),b=one(print.get(g)!,g+' print');if(a)out.solid[g]=a;if(b)out.print[g]=b;}
   out.glow=one(glow,'glow');out.shade=one(shade,'shade');out.beams=one(beams,'beams');return out;},
 };return kit;}
export type Kit=ReturnType<typeof createKit>;
