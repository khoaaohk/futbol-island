/**
 * Comic look prop library (rollout stage 1, Nov 27 2026 night; owner: "everything feels more custom and different and not generic").
 * Crafted, low-poly, PAINTED props for the hero scenes: each builder returns ONE merged geometry with a per-vertex tint, so a whole
 * prop is one `put` (world.ts) into the chunk's shared paint batch: no draw call, no material, no texture, no light.
 *   const k=bistroChair(seedAt(x,z));const m=put(k.geometry,'#ffffff',x,y,z);m.rotation.y=yaw;m.userData.vertexTint=k.tint;
 * (the batch multiplies its baked light by `vertexTint`, world.ts batchObject; the base paint is white).
 * Variants are picked from a seed (use seedAt(x,z)): the same spot always gets the same prop, neighbours differ.
 * Style (docs/comic-style.md): flat colour fields, silhouette detail (slats, rims, scallops, turned posts), no noise, no gradients.
 * Budget: a chair ~200 triangles, a table ~170, a planter 150 to 400, a parasol ~230. Origin = the prop's foot, front = +z.
 * Pure three.js geometry (no DOM): safe to import from tests.
 */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** "Lit at Sunset / Night" glow spots (comic look only): one call anywhere on the island adds a soft warm pool on the floor under a
 *  light and, with `halo`, a soft halo round the light itself. world.ts draws every spot in ONE instanced additive draw on the lamp
 *  pools' material (no light, no new program or texture; 4 triangles a pool, +8 with a halo), visible at Sunset (softer) and Night.
 *  Pair it with a prop whose paint is marked `1+DUSK_LIT` (machineNightGlow.ts) so the bulb / lantern itself glows at Sunset too. */
export type GlowSpot={x:number;y:number;z:number;floor:number;r:number;halo?:number};
export const COMIC_GLOW_SPOTS:GlowSpot[]=[];
export function glowSpot(x:number,y:number,z:number,floor:number,r=3,halo=0){COMIC_GLOW_SPOTS.push({x,y,z,floor,r,halo});}
export type Kit={geometry:T.BufferGeometry;tint:Float32Array;triangles:number};
export type P3=readonly [number,number,number];
type Col=string|((x:number,y:number,z:number)=>string);
const _c=new T.Color(),_m=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(),_v=new T.Vector3(),_d=new T.Vector3(),_one=new T.Vector3(1,1,1),UP=new T.Vector3(0,1,0);
const linear=new Map<string,readonly [number,number,number]>();
const rgb=(hex:string)=>{let v=linear.get(hex);if(!v){_c.set(hex);v=[_c.r,_c.g,_c.b];linear.set(hex,v);}return v;};
/** 0…1 hash of a seed and a channel. */
export const rnd=(seed:number,k=0)=>{const s=Math.sin(seed*12.9898+k*78.233+1.7)*43758.5453;return s-Math.floor(s);};
/** A stable seed for a world spot. */
export const seedAt=(x:number,z:number)=>Math.round(x*10)*7.13+Math.round(z*10)*3.71;
export function pick<V>(list:readonly V[],seed:number,k=0):V{return list[Math.floor(rnd(seed,k)*list.length)%list.length];}

export const COMIC_PAINT={wood:'#c9995e',woodD:'#96683f',woodL:'#e0b983',ink:'#4a3a33',cream:'#f6efe0',white:'#fdfaf0',teal:'#3f8f8a',tealD:'#2f6f70',sea:'#4d9fd0',navy:'#2f5f8f',
 coral:'#e0775a',orange:'#ea8a3e',yellow:'#f4cc4c',pink:'#f08fb4',rose:'#e7609a',red:'#e4505a',violet:'#b98ae0',leaf:'#6aa85c',leafD:'#447f55',leafL:'#9ccf6a',terracotta:'#c8693f',terracottaD:'#a4522f',
 rope:'#e3d3ae',metal:'#8f98a8',chalk:'#2e3b36',soil:'#6b4a35',glass:'#a9d8e8',stone:'#b9b4c4'} as const;
const K=COMIC_PAINT;

/** Collects painted parts and merges them into one Kit. Colours are per triangle (flat fields), from a hex or a function of the
 *  triangle's centre in the part's own space (stripes, bands). */
export class KitBuilder{
 private parts:T.BufferGeometry[]=[];private tints:number[]=[];
 /** Add a part with a full matrix. flip: reverse the winding (the inside of an open shell). */
 addM(g:T.BufferGeometry,c:Col,m:T.Matrix4,flip=false){
  const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.deleteAttribute('uv');
  const P=n.getAttribute('position') as T.BufferAttribute,N=n.getAttribute('normal') as T.BufferAttribute;
  for(let i=0;i<P.count;i+=3){const col=rgb(typeof c==='string'?c:c((P.getX(i)+P.getX(i+1)+P.getX(i+2))/3,(P.getY(i)+P.getY(i+1)+P.getY(i+2))/3,(P.getZ(i)+P.getZ(i+1)+P.getZ(i+2))/3));
   for(let k=0;k<3;k++)this.tints.push(col[0],col[1],col[2]);
   if(flip){const a=i+1,b=i+2;for(const A of [P,N]){const x=A.getX(a),y=A.getY(a),z=A.getZ(a);A.setXYZ(a,A.getX(b),A.getY(b),A.getZ(b));A.setXYZ(b,x,y,z);}
    for(let k=0;k<3;k++)N.setXYZ(i+k,-N.getX(i+k),-N.getY(i+k),-N.getZ(i+k));}}
  n.applyMatrix4(m);this.parts.push(n);return this;}
 /** Add a part at a position with yaw / pitch / roll (applied roll, pitch, then yaw). */
 add(g:T.BufferGeometry,c:Col,x=0,y=0,z=0,rx=0,ry=0,rz=0,flip=false){return this.addM(g,c,_m.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,rz,'YXZ')),_one),flip);}
 box(w:number,h:number,d:number,c:Col,x=0,y=0,z=0,rx=0,ry=0,rz=0){return this.add(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);}
 /** A cylinder / cone frustum standing at y (its centre). */
 cyl(rTop:number,rBot:number,h:number,c:Col,x=0,y=0,z=0,seg=8){return this.add(new T.CylinderGeometry(rTop,rBot,h,seg),c,x,y,z);}
 /** A straight member from a to b with a w x d section. */
 beam(a:P3,b:P3,w:number,d:number,c:Col,round=0){_d.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const len=_d.length();_q.setFromUnitVectors(UP,_d.normalize());
  return this.addM(round?new T.CylinderGeometry(w/2,w/2,len,round,1,true):new T.BoxGeometry(w,len,d),c,_m.compose(_v.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),_q,_one));}
 /** A sagging rope / cable from a to b (n straight pieces). */
 rope(a:P3,b:P3,sag:number,r:number,c:Col,n=5){let p:P3=a;for(let i=1;i<=n;i++){const u=i/n,q:P3=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-Math.sin(u*Math.PI)*sag,a[2]+(b[2]-a[2])*u];this.beam(p,q,r*2,r*2,c,4);p=q;}return this;}
 /** A flat leaf / petal: a thin diamond from the origin along +z, lifted by `pitch` and turned by `yaw`. */
 leaf(len:number,wid:number,c:Col,x:number,y:number,z:number,pitch:number,yaw:number,thick=.012){return this.add(new T.OctahedronGeometry(1,0).scale(wid/2,thick,len/2).translate(0,0,len/2),c,x,y,z,-pitch,yaw,0);}
 /** Another kit, placed. */
 kit(k:Kit,x=0,y=0,z=0,ry=0,s=1,rx=0){const g=k.geometry.clone();g.applyMatrix4(_m.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,0,'YXZ')),new T.Vector3(s,s,s)));this.parts.push(g);for(let i=0;i<k.tint.length;i++)this.tints.push(k.tint[i]);return this;}
 done():Kit{const geometry=mergeGeometries(this.parts)!;this.parts.forEach(p=>p.dispose());this.parts=[];return {geometry,tint:new Float32Array(this.tints),triangles:geometry.getAttribute('position').count/3};}
}
const kb=()=>new KitBuilder();

// ---------------------------------------------------------------------------------------------------------------- furniture
const CHAIR_PAINTS=[[K.wood,K.woodD],[K.teal,K.tealD],[K.cream,K.woodL],[K.wood,K.woodD],[K.coral,'#b85a44']] as const;
const CUSHIONS=[[K.orange,K.cream],[K.sea,K.white],[K.teal,K.cream],null,[K.yellow,K.white]] as const;
/** A folding bistro chair: two crossed leg frames, a slatted seat, a slatted back, sometimes a striped cushion. ~200 triangles. */
export function bistroChair(seed:number):Kit{const b=kb(),[c,cd]=pick(CHAIR_PAINTS,seed,1),cushion=pick(CUSHIONS,seed,2),three=rnd(seed,3)>.4;
 for(const x of [-.19,.19]){b.beam([x,0,.2],[x,.88,-.22],.028,.04,cd);b.beam([x,0,-.2],[x,.45,.19],.028,.04,cd);}
 b.box(.36,.022,.03,cd,0,.1,.15).box(.36,.022,.03,cd,0,.1,-.15);
 for(let i=0;i<5;i++)b.box(.41,.018,.062,c,0,.455,-.15+i*.075);
 const back=(y:number)=>-.22*(y/.88)+.2*(1-y/.88)-.012;
 for(const y of three?[.6,.71,.82]:[.64,.8])b.box(.41,.07,.016,c,0,y,back(y),-.44);
 if(cushion){const [c1,c2]=cushion;b.add(new T.BoxGeometry(.36,.04,.34,6,1,1),(x)=>Math.floor((x+.18)/.06)%2?c2:c1,0,.485,0);}
 return b.done();}
const TABLE_TOPS=[[K.woodL,K.wood],[K.cream,K.teal],[K.woodL,K.woodD],[K.white,K.orange]] as const;
/** A round café table: a top with a painted rim, on crossed legs or a pedestal with three feet. ~170 triangles. */
export function roundTable(seed:number,r=.46):Kit{const b=kb(),[top,rim]=pick(TABLE_TOPS,seed,1),cross=rnd(seed,2)>.45,h=.74;
 b.cyl(r,r,.03,top,0,h,0,14).cyl(r+.012,r+.012,.03,rim,0,h-.028,0,14).cyl(r*.55,r*.55,.008,rim,0,h+.016,0,12).cyl(r*.5,r*.5,.009,top,0,h+.017,0,12);
 if(cross){const s=r*.62;for(const [x,z] of [[1,1],[1,-1]] as const){b.beam([-x*s,0,-z*s],[x*s,h-.04,z*s],.03,.03,K.ink);b.beam([x*s,0,z*s],[-x*s,h-.04,-z*s],.03,.03,K.ink);}b.cyl(.03,.03,.04,K.metal,0,h*.5,0,6);}
 else{b.cyl(.03,.04,h-.06,K.ink,0,(h-.06)/2+.03,0,8).cyl(.07,.09,.03,K.ink,0,h-.06,0,8);for(let i=0;i<3;i++){const a=i*2.094+rnd(seed,4);b.beam([0,.1,0],[Math.cos(a)*.3,.015,Math.sin(a)*.3],.035,.03,K.ink);}}
 return b.done();}
/** What stands on a table (origin = the table top's centre): a cup and saucer, a plate with a pastry or orange slices, a vase with flowers or a little ball. */
export function tableSetting(seed:number):Kit{const b=kb(),a=rnd(seed,1)*6.28,at=(k:number,r:number):[number,number]=>[Math.cos(a+k)*r,Math.sin(a+k)*r];
 {const [x,z]=at(0,.22);b.cyl(.062,.05,.008,K.white,x,.004,z,10).cyl(.036,.028,.05,pick([K.white,K.sea,K.orange],seed,2),x,.033,z,8).cyl(.03,.03,.004,'#6b3f2a',x,.059,z,8).box(.012,.03,.03,K.white,x+.042,.035,z);}
 {const [x,z]=at(2.2,.22);b.cyl(.09,.07,.01,K.cream,x,.005,z,10);
  if(rnd(seed,3)>.5)for(let i=0;i<4;i++){const q=i*1.57+.4;b.add(new T.CylinderGeometry(.034,.034,.012,6,1,false,0,Math.PI),i%2?K.orange:'#f6a63c',x+Math.cos(q)*.035,.018,z+Math.sin(q)*.035,0,q,.5);}
  else b.add(new T.IcosahedronGeometry(.045,0).scale(1.3,.6,.9),'#c98a4b',x,.035,z,0,a).add(new T.IcosahedronGeometry(.02,0),K.cream,x,.058,z);}
 {const [x,z]=at(4.2,.2);if(rnd(seed,4)>.3){b.cyl(.026,.036,.11,pick([K.glass,K.sea,K.white],seed,5),x,.055,z,7);const col=pick([[K.pink,K.rose],[K.yellow,K.orange],[K.white,K.pink]] as const,seed,6);
   for(let i=0;i<3;i++){const q=i*2.1+a,tx=x+Math.cos(q)*.05,tz=z+Math.sin(q)*.05,ty=.24+rnd(seed,7+i)*.07;b.beam([x,.1,z],[tx,ty,tz],.008,.008,K.leafD);b.add(new T.ConeGeometry(.03,.07,5),col[i%2],tx,ty+.03,tz,Math.PI);b.leaf(.11,.035,K.leaf,x,.11,z,.9,q+1);}}
  else b.kit(football(.07),x,.07,z,a);}
 return b.done();}
const STOOL_PAINTS=[[K.woodL,K.wood],[K.teal,K.tealD],[K.woodL,K.wood],[K.cream,K.wood],[K.orange,K.woodD]] as const;
/** A bar stool: a round seat on four splayed legs with a foot ring. */
export function barStool(seed:number,h=.74):Kit{const b=kb(),[seat,leg]=pick(STOOL_PAINTS,seed,1),r=.17+rnd(seed,2)*.02,s=.2;
 b.cyl(r,r-.015,.045,seat,0,h-.022,0,10).cyl(r-.03,r-.03,.006,leg,0,h+.003,0,10);
 const feet:[number,number][]=[[s,s],[s,-s],[-s,-s],[-s,s]];feet.forEach(([x,z],i)=>{b.beam([x,0,z],[x*.55,h-.045,z*.55],.03,.03,leg);const [nx,nz]=feet[(i+1)%4],k=.72;b.beam([x*k,h*.38,z*k],[nx*k,h*.38,nz*k],.02,.02,leg);});
 return b.done();}
const PARASOLS=[[K.orange,K.cream,'rings'],[K.teal,K.cream,'sectors'],[K.cream,K.sea,'rings'],[K.yellow,K.white,'sectors']] as const;
/** A café parasol: pole, weighted foot, a shallow striped canopy (rings or sectors) with ribs and a scalloped valance. ~260 triangles. */
export function parasol(seed:number,r=1.45,h=2.45):Kit{const b=kb(),[c1,c2,mode]=pick(PARASOLS,seed,1),rise=.42,top=h+rise;
 b.cyl(.022,.022,top+.06,K.cream,0,(top+.06)/2,0,6).cyl(.2,.24,.07,K.stone,0,.035,0,10).cyl(.03,.03,.2,K.metal,0,.17,0,6);
 return parasolCanopy(b,r,h,c1,c2,mode,rise).done();}
/** The parasol's canopy on its own (the café parasol's, shared so every parasol on the island has the same sound cloth): a shallow
 *  cone of two paints in `rings` or `sectors`, a pale underside, a striped valance, ribs and a finial. h = the canopy's rim height. */
export function parasolCanopy(b:KitBuilder,r:number,h:number,c1:string,c2:string,mode:'rings'|'sectors',rise=.42,n=8){const top=h+rise;
 const sector=(x:number,_y:number,z:number)=>Math.floor((Math.atan2(z,x)+Math.PI)/(Math.PI*2)*n+.001)%2?c1:c2;
 // Four stacked frusta, not one cone with height segments: three r169 builds only ONE triangle per quad of a cone's upper rows
 // (ConeGeometry heightSegments > 1), which left triangular holes in the canopy (owner, Nov 27).
 for(let k=0;k<4;k++)b.add(new T.CylinderGeometry(r*k/4,r*(k+1)/4,rise/4,n,1,true),mode==='rings'?(k%2?c2:c1):sector,0,h+rise-(k+.5)*rise/4,0);
 b.add(new T.ConeGeometry(r,rise,n,1,true),K.woodL,0,h+rise/2-.012,0,0,0,0,true);
 b.add(new T.CylinderGeometry(r,r,.13,n,1,true),(x,y,z)=>Math.floor((Math.atan2(z,x)+Math.PI)/(Math.PI*2)*n*2+.001)%2?c1:c2,0,h-.06,0).add(new T.CylinderGeometry(r,r,.13,n,1,true),c2,0,h-.06,0,0,0,0,true);
 for(let i=0;i<n;i++){const a=i*Math.PI*2/n;b.beam([0,h-.25,0],[Math.cos(a)*r*.62,h+rise*.36,Math.sin(a)*r*.62],.014,.014,K.woodD);}
 b.add(new T.OctahedronGeometry(.05,0),c1,0,top+.07,0);return b;}

// ------------------------------------------------------------------------------------------------------------------- plants
const BLOOMS=[[K.pink,K.rose,K.white],[K.red,K.orange,K.yellow],[K.yellow,K.white,K.orange],[K.violet,K.pink,K.white],[K.white,K.yellow,K.sea]] as const;
/** Leaves and flowers growing from a pot's rim (origin = the soil's centre). kind: flowers, rosette (long arching leaves), bushy (a leafy mound with a few blooms), grass. */
export function plantOn(b:KitBuilder,seed:number,kind:'flowers'|'rosette'|'bushy'|'grass',r:number,y:number,scale=1){const greens=[K.leaf,K.leafD,K.leafL],bl=pick(BLOOMS,seed,11);
 const bloom=(x:number,yy:number,z:number,i:number)=>{const c=bl[i%3],t=Math.floor(rnd(seed,20+i)*3);
  if(t===0){b.add(new T.ConeGeometry(.085*scale,.04*scale,5),c,x,yy,z,Math.PI+rnd(seed,i)*.5,i).add(new T.OctahedronGeometry(.032*scale,0),c===K.yellow?K.orange:K.yellow,x,yy+.012,z);}
  else if(t===1)b.add(new T.ConeGeometry(.055*scale,.12*scale,5),c,x,yy+.03,z,Math.PI);
  else for(let k=0;k<4;k++)b.leaf(.09*scale,.07*scale,c,x,yy,z,.25,k*1.57+i,.012);};
 if(kind==='flowers'){const n=5+Math.floor(rnd(seed,12)*3);for(let i=0;i<n;i++){const a=i*2.4+rnd(seed,30+i),rr=r*(.2+.8*rnd(seed,40+i)),h=(.22+.3*rnd(seed,50+i))*scale,tx=Math.cos(a)*(rr+h*.3),tz=Math.sin(a)*(rr+h*.3);
   b.beam([Math.cos(a)*rr*.5,y,Math.sin(a)*rr*.5],[tx,y+h,tz],.02*scale,.02*scale,K.leaf);bloom(tx,y+h,tz,i);b.leaf(.2*scale,.1*scale,greens[i%3],Math.cos(a)*rr*.5,y+.02,Math.sin(a)*rr*.5,.5+rnd(seed,60+i)*.6,-a+1.57+rnd(seed,70+i));}
  for(let i=0;i<5;i++)b.leaf(.24*scale,.12*scale,greens[(i+1)%3],0,y,0,.35+rnd(seed,80+i)*.3,i*1.3);}
 else if(kind==='rosette'){const n=9;for(let i=0;i<n;i++){const a=i*2.4,up=i<3;b.leaf((up?.42:.34)*scale*(.8+.4*rnd(seed,30+i)),.15*scale,greens[i%3],Math.cos(a)*r*.2,y,Math.sin(a)*r*.2,up?1.15:.35+.4*rnd(seed,40+i),a);}}
 else if(kind==='grass'){for(let i=0;i<6;i++){const a=i*2.4+rnd(seed,30+i);b.leaf((.3+.25*rnd(seed,40+i))*scale,.1*scale,i%3?'#c3d283':'#9dbb70',Math.cos(a)*r*.4,y,Math.sin(a)*r*.4,.8+.55*rnd(seed,50+i),a);}}
 else{for(let i=0;i<4;i++){const a=i*1.7+rnd(seed,30),rr=i?r*.45:0;b.add(new T.IcosahedronGeometry((i?.17:.22)*scale,0).scale(1,.8,1),greens[i%3],Math.cos(a)*rr,y+(i?.12:.2)*scale,Math.sin(a)*rr,rnd(seed,40+i),i);}
  for(let i=0;i<7;i++){const a=i*.9+rnd(seed,50),el=.3+rnd(seed,60+i)*.9,rr=.24*scale;bloom(Math.cos(a)*Math.cos(el)*rr*1.1,y+.16*scale+Math.sin(el)*rr,Math.sin(a)*Math.cos(el)*rr*1.1,i);}
  for(let i=0;i<6;i++)b.leaf(.2*scale,.11*scale,greens[i%3],0,y+.05,0,.2+rnd(seed,70+i)*.5,i*1.05);}
 return b;}
export type PotKind='terracotta'|'bucket'|'barrel'|'crate'|'glazed'|'tall';
const POT_KINDS:readonly PotKind[]=['terracotta','bucket','barrel','crate','glazed','tall'],PLANT_KINDS=['flowers','bushy','rosette','flowers','bushy'] as const;
/** A planter: one of six pots (terracotta with a rim, a white bucket with a band, a hooped half barrel, a slatted crate, a glazed bowl, a
 *  tall cream urn) with one of four plantings. Pass pot / plant to pin them; otherwise the seed picks. */
export function planter(seed:number,opt:{pot?:PotKind;plant?:'flowers'|'rosette'|'bushy'|'grass';scale?:number}={}):Kit{const b=kb(),pot=opt.pot??pick(POT_KINDS,seed,1),plant=opt.plant??pick(PLANT_KINDS,seed,2),s=opt.scale??1;
 let r=.2,top=.3;
 if(pot==='terracotta'){r=.2*s;top=.3*s;b.cyl(r,r*.68,top,K.terracotta,0,top/2,0,9).cyl(r+.02*s,r+.02*s,.05*s,K.terracottaD,0,top-.025*s,0,9);}
 else if(pot==='bucket'){r=.21*s;top=.36*s;b.cyl(r,r*.8,top,K.white,0,top/2,0,9).cyl(r+.006,r*.98,.05*s,pick([K.sea,K.teal,K.orange],seed,3),0,top*.62,0,9);}
 else if(pot==='barrel'){r=.27*s;top=.34*s;b.cyl(r,r*.86,top,K.wood,0,top/2,0,10).cyl(r+.008,r+.004,.03,K.ink,0,top*.8,0,10).cyl(r*.93,r*.9,.03,K.ink,0,top*.25,0,10);}
 else if(pot==='crate'){r=.24*s;top=.3*s;const w=r*2;b.box(w-.03,top-.02,w-.03,K.soil,0,top/2-.01,0);for(let k=0;k<3;k++){const y=top*(.18+k*.32);b.box(w,.07*s,.02,k%2?K.woodL:K.wood,0,y,r).box(w,.07*s,.02,k%2?K.woodL:K.wood,0,y,-r).box(.02,.07*s,w,k%2?K.wood:K.woodL,r,y,0).box(.02,.07*s,w,k%2?K.wood:K.woodL,-r,y,0);}
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(.035,top,.035,K.woodD,x*r,top/2,z*r);}
 else if(pot==='glazed'){r=.25*s;top=.22*s;const c=pick([K.sea,K.teal,K.navy],seed,3);b.cyl(r,r*.6,top,c,0,top/2,0,10).cyl(r+.015,r+.015,.03,K.white,0,top-.015,0,10).cyl(r*.65,r*.75,.03,K.white,0,.015,0,10);}
 else{r=.17*s;top=.52*s;b.cyl(r,r*.62,top*.7,K.cream,0,top*.35,0,9).cyl(r*.8,r,top*.3,K.cream,0,top*.85,0,9).cyl(r*.86,r*.86,.035,pick([K.teal,K.orange,K.sea],seed,3),0,top-.02,0,9);}
 b.cyl(r*.86,r*.86,.012,K.soil,0,top-.012,0,8);plantOn(b,seed,plant,r,top-.01,s);return b.done();}
/** A clump for the edge where grass meets sand: dune grass blades, sometimes with a few small flowers. Origin on the ground. */
export function edgeClump(seed:number,scale=1):Kit{const b=kb();plantOn(b,seed,'grass',.25*scale,0,scale);
 if(rnd(seed,5)>.45){const bl=pick(BLOOMS,seed,6);for(let i=0;i<3;i++){const a=i*2.3+rnd(seed,7),r=.12+.2*rnd(seed,8+i),h=.14+.12*rnd(seed,11+i);b.beam([Math.cos(a)*r,0,Math.sin(a)*r],[Math.cos(a)*r,h,Math.sin(a)*r],.02,.02,K.leaf).add(new T.ConeGeometry(.07*scale,.04,5),bl[i%3],Math.cos(a)*r,h,Math.sin(a)*r,Math.PI);}}
 return b.done();}

// -------------------------------------------------------------------------------------------------------- rails, signs, kit
/** A turned rail post (square foot, tapered shaft, collar, ball or pyramid cap). h = the rail height. */
export function railPost(seed:number,h=.95,paint:string=K.cream,accent:string=K.teal):Kit{const b=kb(),ball=rnd(seed,1)>.5;
 b.box(.13,.16,.13,paint,0,.08,0).cyl(.042,.055,h-.3,paint,0,.16+(h-.3)/2,0,7).cyl(.066,.066,.035,accent,0,h-.13,0,7).box(.11,.08,.11,paint,0,h-.07,0);
 if(ball)b.add(new T.IcosahedronGeometry(.06,0),accent,0,h+.05,0);else b.add(new T.ConeGeometry(.075,.1,4),accent,0,h+.05,0,0,.785);return b.done();}
/** A hanging sign's ironwork: wall plate, arm with a curl, brace, two chains and the board's frame (the face is the caller's sign
 *  quad, w x h, hanging under the arm at x = reach/2 + .08). Origin = the wall plate; the arm runs along +x. */
export function signBracket(w:number,h:number,frame:string=K.tealD):Kit{const b=kb(),reach=w+.22,drop=.16;
 b.box(.03,.34,.1,K.ink,0,-.08,0).beam([0,0,0],[reach,0,0],.03,.03,K.ink).beam([0,-.22,0],[reach*.55,0,0],.022,.022,K.ink).add(new T.TorusGeometry(.05,.012,4,8),K.ink,reach+.03,-.03,0);
 for(const x of [.2,reach-.12])b.beam([x,0,0],[x,-drop,0],.012,.012,K.metal);
 b.box(w+.06,h+.06,.035,frame,reach/2+.04,-drop-h/2-.03,0);return b.done();}
/** An A-frame board's timber (two leaning framed panels w x h, hinged at the top, a tie rail; the faces are the caller's quads on the
 *  front panel: centre (0, .13 + h/2, .17), tilted back by A_FRAME_TILT). */
export const A_FRAME_TILT=.2;
export function aFrame(w:number,h:number,wood:string=K.wood):Kit{const b=kb(),L=h+.3,sp=.2;
 for(const s of [-1,1]){const rx=s*A_FRAME_TILT*-1,z=s*sp*.5+s*.07;
  b.box(w+.12,h+.1,.03,s>0?K.chalk:wood,0,.13+h/2,z*.95,rx);for(const x of [-1,1])b.box(.05,L,.04,wood,x*(w/2+.045),L/2-.01,z,rx);b.box(w+.14,.05,.045,wood,0,.1,z+s*.03,rx).box(w+.14,.05,.045,wood,0,.16+h,z-s*.035,rx);}
 b.box(.02,.02,sp+.16,K.rope,w/2+.05,.3,0).box(w*.5,.03,.06,K.metal,0,L-.01,0);return b.done();}
/** Stacked board signs hanging on two ropes: `n` planks of slightly different length / tilt in the given paints. The lettering is the
 *  caller's quads: plank i's centre is (0, -i * pitch, .016), size BOARD_SIGN. Origin = the top plank's centre. */
export const BOARD_SIGN={w:.92,h:.19,pitch:.245} as const;
export function boardSigns(seed:number,paints:readonly string[]):Kit{const b=kb(),S=BOARD_SIGN,n=paints.length;
 for(const x of [-.34,.34])b.beam([x,.3,0],[x,-(n-1)*S.pitch-.02,0],.016,.016,K.rope);
 paints.forEach((c,i)=>{const w=S.w+.1+(rnd(seed,i)-.5)*.12,y=-i*S.pitch;b.box(w,S.h+.02,.028,c,(rnd(seed,i+9)-.5)*.05,y,0,0,0,(rnd(seed,i+20)-.5)*.05);});
 b.box(.9,.03,.05,K.ink,0,.3,0).beam([-.3,.3,0],[-.3,.42,-.04],.02,.02,K.ink).beam([.3,.3,0],[.3,.42,-.04],.02,.02,K.ink);return b.done();}
/** A flat framed board on a wall (menu, poster, timetable): the frame only; the face is the caller's quad at z = .022. */
export function wallFrame(w:number,h:number,c:string=K.woodD):Kit{const b=kb(),t=.045;b.box(w+t*2,t,.04,c,0,h/2+t/2,0).box(w+t*2,t,.04,c,0,-h/2-t/2,0).box(t,h,.04,c,-w/2-t/2,0,0).box(t,h,.04,c,w/2+t/2,0,0).box(w,h,.012,K.chalk,0,0,0);return b.done();}
/** A striped awning sloping out from a wall along +z: cloth strips, a scalloped valance, two iron arms and a front bar.
 *  Origin = the middle of its wall edge. */
export function awning(w:number,out:number,drop:number,stripes:number,c1:string,c2:string):Kit{const b=kb(),sw=w/stripes,ang=Math.atan2(drop,out),len=Math.hypot(out,drop),yc=-drop/2,zc=out/2;
 for(let i=0;i<stripes;i++){const x=-w/2+sw*(i+.5),c=i%2?c2:c1;b.box(sw+.004,.03,len,c,x,yc,zc,ang);
  const sc=new T.CircleGeometry(sw/2,6,Math.PI,Math.PI);b.add(sc,c,x,-drop-.03,out+.005).add(new T.CircleGeometry(sw/2,6,Math.PI,Math.PI),c,x,-drop-.03,out+.003,0,0,0,true).box(sw+.004,.07,.02,c,x,-drop+.005,out);}
 for(const x of [-w/2+.04,w/2-.04]){b.beam([x,-.02,0],[x,-drop,out],.028,.028,K.ink).beam([x,-drop-.42,0],[x,-drop*.75,out*.72],.022,.022,K.ink).box(.03,.5,.05,K.ink,x,-drop/2-.2,.012);}
 b.beam([-w/2,-drop+.01,out],[w/2,-drop+.01,out],.03,.03,K.ink);return b.done();}
/** A lifebuoy on a wall hook: a ring in two paints (four bands) with a rope loop. Faces +z. */
export function lifebuoy(seed:number,r=.3):Kit{const b=kb(),c=pick([K.orange,K.teal,K.red,K.navy],seed,1);
 b.add(new T.TorusGeometry(r,r*.26,6,16),(x,y)=>Math.floor((Math.atan2(y,x)+Math.PI)/(Math.PI/4)+.5)%2?K.white:c,0,0,.07).add(new T.TorusGeometry(r*1.1,.012,4,12),K.rope,0,0,.1).box(.05,.09,.06,K.ink,0,r+.1,.03);return b.done();}
/** A surfboard standing on its tail (lean it with the mesh's rotation): two paints, a stringer line, a pitch-line circle as its mark, a fin. */
export function surfboard(seed:number,len=2.05):Kit{const b=kb(),[c1,c2]=pick([[K.white,K.sea],[K.cream,K.orange],[K.white,K.teal],[K.yellow,K.navy]] as const,seed,1),h=len/2,cut=rnd(seed,2)*.4-.1;
 b.add(new T.SphereGeometry(1,10,7).scale(.27,h,.035),(x,y,z)=>Math.abs(x)<.018?K.woodD:y+x*1.6>h*cut+.2?c2:y+x*1.6>h*cut+.08?K.white:c1,0,h,0);
 b.add(new T.TorusGeometry(.085,.012,4,10),c2,0,h*.55,.036).box(.012,.2,.09,K.ink,0,.3,-.07,.5);return b.done();}
/** A slatted crate; fill: oranges (half-time oranges), balls or empty. */
export function crate(seed:number,fill:'oranges'|'balls'|'none'='none',w=.5,h=.3,d=.36):Kit{const b=kb();
 for(let k=0;k<2;k++){const y=h*(.27+k*.46);for(const s of [-1,1]){b.box(w,h*.34,.018,k?K.woodL:K.wood,0,y,s*d/2).box(.018,h*.34,d,k?K.wood:K.woodL,s*w/2,y,0);}}
 for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(.03,h,.03,K.woodD,x*(w/2-.02),h/2,z*(d/2-.02));b.box(w-.02,.02,d-.02,K.woodD,0,.03,0);
 if(fill==='oranges')for(let i=0;i<8;i++)b.add(new T.IcosahedronGeometry(.062,0),i%3?K.orange:'#f6a63c',(rnd(seed,i)-.5)*(w-.16),h*.72+rnd(seed,i+9)*.07,(rnd(seed,i+20)-.5)*(d-.14),i);
 if(fill==='balls')for(let i=0;i<2;i++)b.kit(football(.11),(i-.5)*.24,h*.75,(rnd(seed,i)-.5)*.08,i*2);
 return b.done();}
const BALL_AXES=(()=>{const t=(1+Math.sqrt(5))/2,out:T.Vector3[]=[];for(const [a,c] of [[1,t],[-1,t],[1,-t],[-1,-t]])out.push(new T.Vector3(0,a,c).normalize(),new T.Vector3(a,c,0).normalize(),new T.Vector3(c,0,a).normalize());return out;})();
/** A football: white with dark patches where a classic ball has its pentagons. Origin = its centre. 80 triangles. */
export function football(r=.11,dark:string=K.ink):Kit{const b=kb(),p=new T.Vector3();
 b.add(new T.IcosahedronGeometry(r,1),(x,y,z)=>{p.set(x,y,z).normalize();for(const a of BALL_AXES)if(p.dot(a)>.93)return dark;return K.white;});return b.done();}
/** A row of jars, bottles and tins on a shelf of width w (origin = the shelf top's middle). */
export function shelfRow(seed:number,w:number):Kit{const b=kb(),cols=[K.glass,K.orange,K.cream,K.teal,K.yellow,K.coral,K.white,K.leaf,K.sea];let x=-w/2+.06,i=0;
 while(x<w/2-.05){const t=rnd(seed,i),c=pick(cols,seed,i+40),r=.028+rnd(seed,i+80)*.022;
  if(t<.4){const h=.16+rnd(seed,i+9)*.08;b.cyl(r*.9,r*.9,h,c,x,h/2,0,6).cyl(r*.35,r*.6,.06,c,x,h+.03,0,6).cyl(r*.4,r*.4,.02,K.ink,x,h+.07,0,6);}
  else if(t<.75){const h=.1+rnd(seed,i+9)*.05;b.cyl(r*1.15,r*1.15,h,c,x,h/2,0,7).cyl(r*1.2,r*1.2,.02,K.woodD,x,h+.01,0,7);}
  else if(t<.9)b.box(r*2.4,.11,.07,c,x,.055,0,0,(t-.8)*2);
  else b.cyl(r*1.2,r*.9,.07,K.terracotta,x,.035,0,7).leaf(.11,.04,K.leaf,x,.07,0,1,0).leaf(.1,.04,K.leafD,x,.07,0,.9,2.1).leaf(.1,.04,K.leafL,x,.07,0,1.1,4.2);
  x+=r*2.4+.03+rnd(seed,i+120)*.03;i++;}
 return b.done();}
/** Small things for the sand: shells (fans, spirals), pebbles, a starfish, and a short trail of footprints (yaw = its heading).
 *  Each is nearly flat; `sand` = the sand's own colour here (linear rgb), so prints are a darker sand, not a foreign colour. */
export function sandBits(seed:number,kind:'shells'|'pebbles'|'prints',sand:readonly [number,number,number]=[.78,.68,.5]):Kit{const b=kb();
 if(kind==='prints'){_c.setRGB(sand[0]*.9,sand[1]*.88,sand[2]*.9);const dark='#'+_c.getHexString();
  for(let i=0;i<7;i++){const s=i%2?1:-1,z=i*.34;b.add(new T.CircleGeometry(.06,7).scale(1,1.7,1),dark,s*.1+(rnd(seed,i)-.5)*.03,.006,z,-Math.PI/2,s*.12);}}
 else if(kind==='shells'){for(let i=0;i<3;i++){const x=(rnd(seed,i)-.5)*1.2,z=(rnd(seed,i+9)-.5)*1.2,c=pick([K.cream,K.pink,'#f3c9a8',K.white,'#d9b6e6'],seed,i+20),a=rnd(seed,i+30)*6.28;
   if(i%3===2){b.add(new T.ConeGeometry(.06,.16,6),c,x,.04,z,1.3,a);}
   else{b.add(new T.CircleGeometry(.11,5,0,Math.PI),c,x,.02,z,-Math.PI/2+.3,a).add(new T.CircleGeometry(.06,5,0,Math.PI),K.white,x,.03,z,-Math.PI/2+.3,a);}}}
 else for(let i=0;i<3;i++){const r=.07+rnd(seed,i)*.07;b.add(new T.IcosahedronGeometry(r,0).scale(1,.5,1.3),pick([K.stone,'#9d97ad','#cfc8d6','#a9a0b4'],seed,i+5),(rnd(seed,i+9)-.5)*1.4,r*.2,(rnd(seed,i+20)-.5)*1.4,0,rnd(seed,i+30)*6);}
 return b.done();}
/** A string-light bulb: a cap and a teardrop bulb hanging below the origin (mark the mesh `lit` so it glows at night). */
export function bulb(seed:number,warm=true):Kit{const b=kb(),c=warm?pick(['#ffe9a8','#ffd98a','#fff1c4'],seed,1):pick([K.orange,K.sea,K.yellow,K.pink],seed,1);
 b.add(new T.OctahedronGeometry(.05,1).scale(1,1.25,1),c,0,-.085,0).cyl(.022,.026,.035,K.ink,0,-.02,0,5);return b.done();}
