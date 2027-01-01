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
import {memOn} from '../graphics/vertexPack';
import {ClothTrack,newClothId,CLOTH_FLAG,CLOTH_HUNG,CLOTH_RIM,CLOTH_PENNANT,pennantA} from '../graphics/clothWind';
export {CLOTH_FLAG,CLOTH_HUNG,CLOTH_RIM,CLOTH_PENNANT,pennantA};

/** "Lit at Sunset / Night" glow spots (comic look only): one call anywhere on the island adds a soft warm pool on the floor under a
 *  light and, with `halo`, a soft halo round the light itself. world.ts draws every spot in ONE instanced additive draw on the lamp
 *  pools' material (no light, no new program or texture; 4 triangles a pool, +8 with a halo), visible at Sunset (softer) and Night.
 *  Pair it with a prop whose paint is marked `1+DUSK_LIT` (machineNightGlow.ts) so the bulb / lantern itself glows at Sunset too. */
export type GlowSpot={x:number;y:number;z:number;floor:number;r:number;halo?:number};
export const COMIC_GLOW_SPOTS:GlowSpot[]=[];
export function glowSpot(x:number,y:number,z:number,floor:number,r=3,halo=0){COMIC_GLOW_SPOTS.push({x,y,z,floor,r,halo});}
/** `noLand`: no parachute / jetpack landing on it, narrow strips [dx, dz, w, d, floor, top] around its origin in WORLD axes (a crown or a cloth that is
 *  not a floor; the place copies them to `userData.noLanding`, world.ts makes them no-landing roof props). Keep them symmetric (yaw is not applied). */
/** `cloth`: per-vertex cloth-wind records (lib/graphics/clothWind.ts), present only when the kit has cloth; every place copies it to
 *  `userData.cloth` beside `vertexTint` (world.ts writes it into the chunk's uv slot). */
export type Kit={geometry:T.BufferGeometry;tint:Float32Array;triangles:number;noLand?:number[][];cloth?:Float32Array};
/** [pin weight 0..1, along / string weight 0..1] from a vertex position (the builder's own space). */
export type ClothWA=(x:number,y:number,z:number)=>readonly [number,number];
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
/** mem_kit (Nov 30 2026, memory lane C part 2): a part is only DESCRIBED when added (its source geometry, a matrix, flip) and written
 *  once, transformed, into the kit's final arrays at done(): no toNonIndexed copy, no in-place transform, no mergeGeometries copy.
 *  Same Float32 values as the copy path (`&mem_kit=0`): local values read as stored, transform in doubles, stored once as Float32.
 *  A part that is not plain Float32 position / normal (+ uv, dropped) is baked the old way; if such a part brings any other attribute,
 *  done() bakes every part and merges as before. Only INDEXED parts are described: a non-indexed one is transformed in place as before
 *  (no copy there either), because callers re-add it or its clone after the add (comicPark: `b.add(g,...).add(g.clone(),...)`) and the
 *  copy path's result depends on that mutation. A described source must not change before done() (checked by version in dev). */
type KitPart={g:T.BufferGeometry;m:T.Matrix4;flip:boolean;n:number;baked?:boolean;keep?:boolean;ver?:number};// keep: a placed kit's geometry (the caller's: not disposed here)
const _kv=new T.Vector3(),_kn=new T.Matrix3();
const verOf=(g:T.BufferGeometry)=>(g.attributes.position as T.BufferAttribute).version*7919+(g.attributes.normal as T.BufferAttribute).version*31+(g.index?.version??0);
const plainPart=(g:T.BufferGeometry)=>{if(Object.keys(g.morphAttributes).length)return false;const idx=g.index as (T.BufferAttribute&{isInterleavedBufferAttribute?:boolean})|null;if(idx?.isInterleavedBufferAttribute)return false;
 for(const k in g.attributes){if(k!=='position'&&k!=='normal'&&k!=='uv')return false;const a=g.attributes[k] as T.BufferAttribute&{isInterleavedBufferAttribute?:boolean};if(a.isInterleavedBufferAttribute||!a.isBufferAttribute||a.normalized||a.itemSize!==(k==='uv'?2:3)||!(a.array instanceof Float32Array))return false;}
 return !!g.attributes.position&&!!g.attributes.normal;};
export class KitBuilder{
 private parts:T.BufferGeometry[]=[];private tints:number[]=[];private nv=0;private cl=new ClothTrack();
 /** Vertices added so far (dressReact.ts rigidFrame: the frame is the kit's first vertices). */
 verts(){return this.nv;}
 private direct=memOn('kit');private desc:KitPart[]=[];
 /** A mark for `cloth`: everything added after it. */
 at(){return this.direct?this.desc.length:this.parts.length;}
 /** Mark every part added since `from` (see `at`) as ONE piece of cloth moving in the wind (clothWind.ts): kind (CLOTH_FLAG /
  *  CLOTH_HUNG / CLOTH_RIM), amp in metres at the free edge, `wa` -> [pin weight, along]. Call once per flag / pennant. */
 cloth(from:number,kind:number,amp:number,wa:ClothWA){let v0=0;const id=newClothId();
  if(this.direct){for(let i=0;i<from;i++)v0+=this.desc[i].n;
   for(let i=from;i<this.desc.length;i++){const d=this.desc[i];this.cl.mark(v0,d.n,k=>this.posAt(d,k),kind,amp,wa,id);v0+=d.n;}return this;}
  for(let i=0;i<from;i++)v0+=this.parts[i].getAttribute('position').count;
  for(let i=from;i<this.parts.length;i++){const P=this.parts[i].getAttribute('position');this.cl.mark(v0,P.count,k=>[P.getX(k),P.getY(k),P.getZ(k)],kind,amp,wa,id);v0+=P.count;}
  return this;}
 /** Source vertex of output vertex k of a described part (index, flip). */
 private src(d:KitPart,k:number){const t=k%3,j=d.flip&&t?k+(t===1?1:-1):k;return d.g.index?d.g.index.getX(j):j;}
 /** Output vertex k of a described part, transformed and rounded to Float32 (what the copy path stored). */
 private posAt(d:KitPart,k:number):[number,number,number]{if(d.baked){const P=d.g.attributes.position;return [P.getX(k),P.getY(k),P.getZ(k)];}
  _kv.fromBufferAttribute(d.g.attributes.position as T.BufferAttribute,this.src(d,k)).applyMatrix4(d.m);return [Math.fround(_kv.x),Math.fround(_kv.y),Math.fround(_kv.z)];}
 /** Add a part with a full matrix. flip: reverse the winding (the inside of an open shell). */
 addM(g:T.BufferGeometry,c:Col,m:T.Matrix4,flip=false){
  if(this.direct&&g.index&&plainPart(g)){const P=g.getAttribute('position'),idx=g.index,n=idx?idx.count:P.count;
   const X=(k:number,a:'getX'|'getY'|'getZ')=>P[a](idx?idx.getX(k):k);
   for(let i=0;i<n;i+=3){const col=rgb(typeof c==='string'?c:c((X(i,'getX')+X(i+1,'getX')+X(i+2,'getX'))/3,(X(i,'getY')+X(i+1,'getY')+X(i+2,'getY'))/3,(X(i,'getZ')+X(i+1,'getZ')+X(i+2,'getZ'))/3));
    for(let k=0;k<3;k++)this.tints.push(col[0],col[1],col[2]);}
   this.desc.push({g,m:m.clone(),flip,n,ver:verOf(g)});this.nv+=n;return this;}
  const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.deleteAttribute('uv');
  const P=n.getAttribute('position') as T.BufferAttribute,N=n.getAttribute('normal') as T.BufferAttribute;
  for(let i=0;i<P.count;i+=3){const col=rgb(typeof c==='string'?c:c((P.getX(i)+P.getX(i+1)+P.getX(i+2))/3,(P.getY(i)+P.getY(i+1)+P.getY(i+2))/3,(P.getZ(i)+P.getZ(i+1)+P.getZ(i+2))/3));
   for(let k=0;k<3;k++)this.tints.push(col[0],col[1],col[2]);
   if(flip){const a=i+1,b=i+2;for(const A of [P,N]){const x=A.getX(a),y=A.getY(a),z=A.getZ(a);A.setXYZ(a,A.getX(b),A.getY(b),A.getZ(b));A.setXYZ(b,x,y,z);}
    for(let k=0;k<3;k++)N.setXYZ(i+k,-N.getX(i+k),-N.getY(i+k),-N.getZ(i+k));}}
  n.applyMatrix4(m);if(this.direct)this.desc.push({g:n,m,flip:false,n:P.count,baked:true});else this.parts.push(n);this.nv+=P.count;return this;}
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
 kit(k:Kit,x=0,y=0,z=0,ry=0,s=1,rx=0){const m=_m.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,0,'YXZ')),new T.Vector3(s,s,s));let c:number;
  if(this.direct&&plainPart(k.geometry)&&!k.geometry.index){c=k.geometry.getAttribute('position').count;this.desc.push({g:k.geometry,m:m.clone(),flip:false,n:c,keep:true,ver:verOf(k.geometry)});}
  else{const g=k.geometry.clone();g.applyMatrix4(m);if(this.direct)this.desc.push({g,m,flip:false,n:g.getAttribute('position').count,baked:true});else this.parts.push(g);c=g.getAttribute('position').count;}
  for(let i=0;i<k.tint.length;i++)this.tints.push(k.tint[i]);this.cl.append(k.cloth,this.nv,c,s);this.nv+=c;return this;}
 done():Kit{const it=this.doneSteps(Infinity);for(;;){const r=it.next();if(r.done)return r.value;}}
 /** done() in pieces for a room that is built while the player walks (play-lag, Dec 27 2026): a stop after every `most` corners. Nothing may be added in between. */
 *doneSteps(most=2400):Generator<undefined,Kit,void>{const geometry=this.direct?yield* this.write(most):mergeGeometries(this.parts)!;this.parts.forEach(p=>p.dispose());this.parts=[];if(most<this.nv)yield;const cloth=this.cl.done(this.nv);return {geometry,tint:new Float32Array(this.tints),triangles:geometry.getAttribute('position').count/3,...(cloth?{cloth}:{})};}
 /** done() for described parts: one Float32 position + normal array each, every part transformed straight in. */
 private *write(most:number):Generator<undefined,T.BufferGeometry,void>{const D=this.desc;this.desc=[];
  const odd=D.some(d=>d.baked&&(Object.keys(d.g.attributes).some(k=>k!=='position'&&k!=='normal')||!(d.g.attributes.position.array instanceof Float32Array)||!(d.g.attributes.normal?.array instanceof Float32Array)||(d.g.attributes.position as T.BufferAttribute).normalized||(d.g.attributes.normal as T.BufferAttribute).normalized));
  if(odd||!D.length)return mergeGeometries(D.map(d=>d.baked?d.g:this.bake(d)))!;// a baked part with other attributes: the old merge decides
  if(typeof process==='undefined'||process.env.NODE_ENV!=='production')for(const d of D)if(d.ver!==undefined&&verOf(d.g)!==d.ver)console.error('KitBuilder (mem_kit): a part changed after it was added; set &mem_kit=0 and fix the caller');
  let V=0;for(const d of D)V+=d.n;const P=new Float32Array(V*3),N=new Float32Array(V*3);let o=0,rest=most;
  for(const d of D){if(o>=rest){rest=o+most;yield;}const G=d.g,sp=G.attributes.position as T.BufferAttribute,sn=G.attributes.normal as T.BufferAttribute;
   if(d.baked){P.set((sp.array as Float32Array).subarray(0,d.n*3),o*3);N.set((sn.array as Float32Array).subarray(0,d.n*3),o*3);o+=d.n;G.dispose();continue;}
   _kn.getNormalMatrix(d.m);const s=d.flip?-1:1;
   for(let k=0;k<d.n;k++,o++){const j=this.src(d,k);_kv.fromBufferAttribute(sp,j).applyMatrix4(d.m);P[o*3]=_kv.x;P[o*3+1]=_kv.y;P[o*3+2]=_kv.z;
    _kv.set(Math.fround(sn.getX(j)*s),Math.fround(sn.getY(j)*s),Math.fround(sn.getZ(j)*s)).applyNormalMatrix(_kn);N[o*3]=_kv.x;N[o*3+1]=_kv.y;N[o*3+2]=_kv.z;}
   if(!d.keep)G.dispose();}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));return g;}
 /** The copy path for one described part (only when the kit must be merged the old way). */
 private bake(d:KitPart):T.BufferGeometry{const P=new Float32Array(d.n*3),N=new Float32Array(d.n*3),sp=d.g.attributes.position as T.BufferAttribute,sn=d.g.attributes.normal as T.BufferAttribute,s=d.flip?-1:1;
  for(let k=0;k<d.n;k++){const j=this.src(d,k);P[k*3]=sp.getX(j);P[k*3+1]=sp.getY(j);P[k*3+2]=sp.getZ(j);N[k*3]=sn.getX(j)*s;N[k*3+1]=sn.getY(j)*s;N[k*3+2]=sn.getZ(j)*s;}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));return g.applyMatrix4(d.m);}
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
 const k=parasolCanopy(b,r,h,c1,c2,mode,rise).done();k.noLand=[-.5,.5].map(dz=>[0,dz*r,2*r+.3,.5,h-.4,top+.3]);return k;}
/** The parasol's canopy on its own (the café parasol's, shared so every parasol on the island has the same sound cloth): a shallow
 *  cone of two paints in `rings` or `sectors`, a pale underside, a striped valance, ribs and a finial. h = the canopy's rim height. */
export function parasolCanopy(b:KitBuilder,r:number,h:number,c1:string,c2:string,mode:'rings'|'sectors',rise=.42,n=8){const top=h+rise;
 const sector=(x:number,_y:number,z:number)=>Math.floor((Math.atan2(z,x)+Math.PI)/(Math.PI*2)*n+.001)%2?c1:c2;
 // Four stacked frusta, not one cone with height segments: three r169 builds only ONE triangle per quad of a cone's upper rows
 // (ConeGeometry heightSegments > 1), which left triangular holes in the canopy (owner, Nov 27).
 for(let k=0;k<4;k++)b.add(new T.CylinderGeometry(r*k/4,r*(k+1)/4,rise/4,n,1,true),mode==='rings'?(k%2?c2:c1):sector,0,h+rise-(k+.5)*rise/4,0);
 b.add(new T.ConeGeometry(r,rise,n,1,true),K.woodL,0,h+rise/2-.012,0,0,0,0,true);
 {const m=b.at();b.add(new T.CylinderGeometry(r,r,.13,n,1,true),(x,y,z)=>Math.floor((Math.atan2(z,x)+Math.PI)/(Math.PI*2)*n*2+.001)%2?c1:c2,0,h-.06,0).add(new T.CylinderGeometry(r,r,.13,n,1,true),c2,0,h-.06,0,0,0,0,true);
  // cloth in the wind: the valance's free (lower) edge bobs a little, travelling round the rim; its top edge stays on the canopy
  b.cloth(m,CLOTH_RIM,.067,/* motion audit 2 (Nov 28): .043 -> .067 (the next amp step); the valance now SWINGS about its top edge and rises as it swings, so it keeps its 13 cm drop (clothWind.ts kind 2) */(x,y,z)=>[y<h-.06?1:0,(Math.atan2(z,x)+Math.PI)/(Math.PI*2)]);}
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
/** A clump for the edge where grass meets sand: dune grass blades, sometimes with a few small flowers. Origin on the ground.
 *  `verge` (Dec 30 2026): the flowers come out of the middle of the blades and lean outward; without it they are bare sticks round it. */
export function edgeClump(seed:number,scale=1,verge=false):Kit{const b=kb();plantOn(b,seed,'grass',.25*scale,0,scale);
 if(rnd(seed,5)>.45){const bl=pick(BLOOMS,seed,6);for(let i=0;i<3;i++){const a=i*2.3+rnd(seed,7),r=.12+.2*rnd(seed,8+i),h=(.14+.12*rnd(seed,11+i))*(verge?scale*1.5:1),f=verge?.3:1;b.beam([Math.cos(a)*r*f,0,Math.sin(a)*r*f],[Math.cos(a)*r,h,Math.sin(a)*r],.02,.02,K.leaf).add(new T.ConeGeometry(.07*scale,.04,5),bl[i%3],Math.cos(a)*r,h,Math.sin(a)*r,Math.PI);}}
 return b.done();}

// -------------------------------------------------------------------------------------------------------- rails, signs, kit
/** A turned rail post (square foot, tapered shaft, collar, ball or pyramid cap). h = the rail height. */
export function railPost(seed:number,h=.95,paint:string=K.cream,accent:string=K.teal):Kit{const b=kb(),ball=rnd(seed,1)>.5;
 b.box(.13,.16,.13,paint,0,.08,0).cyl(.042,.055,h-.3,paint,0,.16+(h-.3)/2,0,7).cyl(.066,.066,.035,accent,0,h-.13,0,7).box(.11,.08,.11,paint,0,h-.07,0);
 if(ball)b.add(new T.IcosahedronGeometry(.06,0),accent,0,h+.05,0);else b.add(new T.ConeGeometry(.075,.1,4),accent,0,h+.05,0,0,.785);return b.done();}
/** A fruit tree's trunk (comic look, Nov 28 2026 night; the Coral Cay Farm orchard was a plain cylinder): a root flare, a bend half
 *  way, bark in two tones (the lit side lighter), a fork stub under the crown. Foot at the origin, h tall, radius r at the foot. */
export function fruitTrunk(seed:number,h:number,r:number,papaya=false):Kit{const b=kb(),bend=(rnd(seed,1)-.5)*.16,lean=rnd(seed,2)*6.28,dx=Math.cos(lean)*bend,dz=Math.sin(lean)*bend;
 b.cyl(r*.9,r*1.55,.22,K.woodD,0,.11,0,7);
 b.beam([0,.15,0],[dx,h*.52,dz],r*1.7,r*1.7,K.woodD).beam([dx,h*.5,dz],[dx*.4,h,dz*.4],r*1.4,r*1.4,K.woodD).beam([dx*.6+r*.35,.3,dz*.6],[dx+r*.3,h*.5,dz],r*.5,r*.4,K.wood);
 if(papaya)for(let i=1;i<6;i++)b.cyl(r*.95,r*.95,.035,K.wood,dx*i/6*.8,h*i/6,dz*i/6*.8,7);
 else for(const a of [0,2.2]){b.beam([dx*.4,h*.9,dz*.4],[dx*.4+Math.cos(lean+a)*h*.22,h*1.08,dz*.4+Math.sin(lean+a)*h*.22],r*.8,r*.8,K.woodD);}
 return b.done();}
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
  const m=b.at(),sc=new T.CircleGeometry(sw/2,6,Math.PI,Math.PI);b.add(sc,c,x,-drop-.03,out+.005).add(new T.CircleGeometry(sw/2,6,Math.PI,Math.PI),c,x,-drop-.03,out+.003,0,0,0,true);
  b.cloth(m,CLOTH_HUNG,Math.min(.07,sw*.2),/* motion audit 2 (Nov 28): .05 -> .07 (was .025 before the readability pass) */(_x,y)=>[Math.min(1,(-drop-.03-y)/(sw/2)),0]);// each scallop swings a little from its top edge
  b.box(sw+.004,.07,.02,c,x,-drop+.005,out);}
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
export function football(r=.11,dark:string=K.ink,big=false/* 320 triangles, a statue's: small dark patches on white */):Kit{const b=kb(),p=new T.Vector3();
 b.add(new T.IcosahedronGeometry(r,big?3:1),(x,y,z)=>{p.set(x,y,z).normalize();for(const a of BALL_AXES)if(p.dot(a)>(big?.97:.93))return dark;return K.white;});return b.done();}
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

// ================================================================================================ street furniture
// Moved out of railComic.ts (stations, Nov 28 2026) so streets, plazas and squares can use the same pieces. Built in a PaintSoup:
// flat-shaded painted triangles (the station kit's look), returned as a Kit (origin = the foot, front = +z, along = x). Place with
// put(kit.geometry,'#ffffff',x,y,z) + rotation.y + userData.vertexTint=kit.tint, or PaintSoup.kit(k,x,y,z,yaw) into a merged soup.
// Keep these in the CASTING batch: a mesh with castShadow=false loses its vertexTint and lands in its own batch (rail audit, Nov 27).
type V3=number[];
/** A painted triangle soup (flat normals, a tint per triangle). World or local space; `done()` turns it into a Kit. */
export class PaintSoup{
 p:number[]=[];n:number[]=[];t:number[]=[];cl=new ClothTrack();
 /** A mark for `cloth`: every triangle added after it. */
 at(){return this.p.length/3;}
 /** Mark the vertices added since `from` as ONE piece of cloth in the wind (KitBuilder.cloth, clothWind.ts). */
 cloth(from:number,kind:number,amp:number,wa:ClothWA){const p=this.p;this.cl.mark(from,p.length/3-from,i=>[p[(from+i)*3],p[(from+i)*3+1],p[(from+i)*3+2]],kind,amp,wa);return this;}
 tri(a:V3,b:V3,c:V3,col:string,inside?:V3){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  if(inside&&nx*((a[0]+b[0]+c[0])/3-inside[0])+ny*((a[1]+b[1]+c[1])/3-inside[1])+nz*((a[2]+b[2]+c[2])/3-inside[2])<0){const s=b;b=c;c=s;nx=-nx;ny=-ny;nz=-nz;}
  const l=Math.hypot(nx,ny,nz)||1,k=rgb(col);this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);for(let i=0;i<3;i++){this.n.push(nx/l,ny/l,nz/l);this.t.push(k[0],k[1],k[2]);}}
 quad(a:V3,b:V3,c:V3,d:V3,col:string,inside?:V3){this.tri(a,b,c,col,inside);this.tri(a,c,d,col,inside);}
 /** A quad facing up. */
 up(a:V3,b:V3,c:V3,d:V3,col:string){this.quad(a,b,c,d,col,[a[0],a[1]-50,a[2]]);}
 /** Four upright sides of a box (centre cx, cz; half length hl along (tx, tz), half width hw across; from y0 to y1). */
 ring(cx:number,cz:number,tx:number,tz:number,hl:number,hw:number,y0:number,y1:number,col:string){const nx=tz,nz=-tx,P=(a:number,b:number,y:number)=>[cx+tx*hl*a+nx*hw*b,y,cz+tz*hl*a+nz*hw*b],c=[cx,(y0+y1)/2,cz];
  this.quad(P(-1,-1,y0),P(1,-1,y0),P(1,-1,y1),P(-1,-1,y1),col,c);this.quad(P(-1,1,y0),P(1,1,y0),P(1,1,y1),P(-1,1,y1),col,c);this.quad(P(-1,-1,y0),P(-1,1,y0),P(-1,1,y1),P(-1,-1,y1),col,c);this.quad(P(1,-1,y0),P(1,1,y0),P(1,1,y1),P(1,-1,y1),col,c);}
 box(cx:number,cz:number,tx:number,tz:number,hl:number,hw:number,y0:number,y1:number,col:string,top:string=col){this.ring(cx,cz,tx,tz,hl,hw,y0,y1,col);const nx=tz,nz=-tx,P=(a:number,b:number)=>[cx+tx*hl*a+nx*hw*b,y1,cz+tz*hl*a+nz*hw*b];this.up(P(-1,-1),P(1,-1),P(1,1),P(-1,1),top);}
 /** A thin member from a to b: a diamond section of half size r (no level face). */
 beam(a:V3,b:V3,r:number,col:string){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1e-6,d=[dx/l,dy/l,dz/l],u=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];
  const s1=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]],l1=Math.hypot(s1[0],s1[1],s1[2]);for(let i=0;i<3;i++)s1[i]/=l1;
  const s2=[d[1]*s1[2]-d[2]*s1[1],d[2]*s1[0]-d[0]*s1[2],d[0]*s1[1]-d[1]*s1[0]],c=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],P=(e:V3,i:number,j:number)=>[e[0]+(s1[0]*i+s2[0]*j)*r,e[1]+(s1[1]*i+s2[1]*j)*r,e[2]+(s1[2]*i+s2[2]*j)*r];
  for(const [i,j,k,m] of [[1,0,0,-1],[0,-1,-1,0],[-1,0,0,1],[0,1,1,0]])this.quad(P(a,i,j),P(b,i,j),P(b,k,m),P(a,k,m),col,c);}
 /** An upright frustum (sides, and a top cap when `cap`). */
 cyl(cx:number,cz:number,r0:number,r1:number,y0:number,y1:number,sides:number,col:string,cap?:string){const c=[cx,(y0+y1)/2,cz],P=(k:number,r:number,y:number)=>{const a=k/sides*Math.PI*2;return [cx+Math.cos(a)*r,y,cz+Math.sin(a)*r];};
  for(let k=0;k<sides;k++){this.quad(P(k,r0,y0),P(k+1,r0,y0),P(k+1,r1,y1),P(k,r1,y1),col,c);if(cap)this.tri([cx,y1,cz],P(k,r1,y1),P(k+1,r1,y1),cap,[cx,y1-9,cz]);}}
 /** A disc facing down (an underside seen from the street: a lamp's hood is over your head). */
 under(cx:number,cz:number,r:number,y:number,sides:number,col:string){for(let k=0;k<sides;k++){const a=k/sides*Math.PI*2,b=(k+1)/sides*Math.PI*2;this.tri([cx,y,cz],[cx+Math.cos(a)*r,y,cz+Math.sin(a)*r],[cx+Math.cos(b)*r,y,cz+Math.sin(b)*r],col,[cx,y+9,cz]);}}
 /** A two-sided blade (a leaf of grass). */
 blade(a:V3,b:V3,tip:V3,col:string){this.tri(a,b,tip,col);this.tri(a,tip,b,col);}
 /** A Kit placed (yaw about y, then scale; rx tilts about x first). Consumes the kit's geometry. */
 kit(k:Kit,x:number,y:number,z:number,ry=0,s=1,rx=0){const P=k.geometry.getAttribute('position'),N=k.geometry.getAttribute('normal'),cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx);
  this.cl.append(k.cloth,this.p.length/3,P.count,s);
  const R=(vx:number,vy:number,vz:number)=>{const y1=vy*cx-vz*sx,z1=vy*sx+vz*cx;return [vx*cy+z1*sy,y1,-vx*sy+z1*cy];};
  for(let i=0;i<P.count;i++){const q=R(P.getX(i),P.getY(i),P.getZ(i)),m=R(N.getX(i),N.getY(i),N.getZ(i));this.p.push(x+q[0]*s,y+q[1]*s,z+q[2]*s);this.n.push(m[0],m[1],m[2]);}
  for(let i=0;i<k.tint.length;i++)this.t.push(k.tint[i]);k.geometry.dispose();}
 get tris(){return this.p.length/9;}
 done():Kit{const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(this.p,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
  const cloth=this.cl.done(this.p.length/3);return {geometry,tint:new Float32Array(this.t),triangles:this.p.length/9,...(cloth?{cloth}:{})};}
}
const ps=()=>new PaintSoup();
export const FURNITURE_INK='#2c2433',FURNITURE_IRON='#5f6a76',FURNITURE_TIMBER='#5e4630',FURNITURE_TIMBER_L='#8b6d50';

export type BinKind='drum'|'slatted'|'dome';
/** A litter bin. drum: a painted steel drum with a band and a lid (the first station bin); slatted: timber slats round a dark liner
 *  with a steel rim; dome: a round bin with a domed hood and a front slot. ~60 to 140 triangles. */
export function streetBin(opt:{kind?:BinKind;body?:string;band?:string}={}):Kit{const g=ps(),kind=opt.kind??'drum',body=opt.body??K.navy,band=opt.band??K.cream;
 if(kind==='drum'){g.cyl(0,0,.2,.23,.06,.68,8,body,FURNITURE_INK);g.cyl(0,0,.24,.24,.5,.58,8,band);g.cyl(0,0,.25,.2,.68,.76,8,FURNITURE_IRON,FURNITURE_INK);for(const e of [-1,1])g.ring(.15*e,0,1,0,.02,.02,0,.08,FURNITURE_INK);}
 else if(kind==='slatted'){g.cyl(0,0,.19,.19,.04,.7,8,FURNITURE_INK,FURNITURE_INK);for(let k=0;k<10;k++){const a=k/10*Math.PI*2,x=Math.cos(a)*.215,z=Math.sin(a)*.215;g.box(x,z,-Math.sin(a),Math.cos(a),.05,.018,.06,.72,k%2?K.woodL:K.wood,K.woodL);}
  for(const y of [.16,.6])g.cyl(0,0,.24,.24,y,y+.05,10,body);g.cyl(0,0,.25,.25,.72,.76,10,FURNITURE_IRON,FURNITURE_INK);}
 else{g.cyl(0,0,.22,.24,0,.62,10,body);g.cyl(0,0,.235,.235,.12,.17,10,band);g.cyl(0,0,.25,.16,.62,.78,10,body);g.cyl(0,0,.16,.04,.78,.84,10,band,band);g.box(0,.2,1,0,.12,.05,.48,.56,FURNITURE_INK,FURNITURE_INK);}
 return g.done();}

export type LampKind='lantern'|'box'|'globe'|'swan';
/** A platform / street lamp: a post (base in `dark`), an arm reaching `reach` m toward +z and a head. Returns the body (paint batch),
 *  the glass (put it in a glowing mesh: world.ts lit(m, .9, 'lantern')) and the lens centre for a floor pool. lantern: a tapered
 *  glass with a hood; box: a square lantern with an accent cap; globe: a round glass on a scrolled bracket; swan: a curved arm and a
 *  hanging bell shade. ~80 to 160 triangles + 12 to 40 glass. */
export function streetLamp(kind:LampKind,opt:{accent?:string;dark?:string;h?:number;reach?:number}={}):{body:Kit;glass:Kit;lens:P3}{
 const g=ps(),gl=ps(),hh=opt.h??2.62,r=opt.reach??.55,dark=opt.dark??K.navy,accent=opt.accent??K.red,ly=hh-.22,glass='#fff1c4';
 g.cyl(0,0,.07,.045,0,hh,6,FURNITURE_IRON,FURNITURE_INK);g.cyl(0,0,.13,.09,0,.3,6,dark);
 if(kind==='swan'){let p=[0,hh-.05,0];for(let k=1;k<=4;k++){const a=k/4*Math.PI/2,q=[0,hh-.05+Math.sin(a)*.3,r*(1-Math.cos(a))];g.beam(p,q,.03,FURNITURE_IRON);p=q;}
  g.beam(p,[0,hh+.25,r],.03,FURNITURE_IRON);g.beam([0,hh+.25,r],[0,ly+.2,r],.012,FURNITURE_INK);g.cyl(0,r,.2,.06,ly+.05,ly+.2,8,accent,FURNITURE_IRON);gl.cyl(0,r,.1,.1,ly-.06,ly+.05,8,glass);g.under(0,r,.2,ly+.05,8,FURNITURE_IRON);gl.under(0,r,.1,ly-.06,8,glass);/* hood and glass closed below: from the street you looked through both, the glass seemed to hang free of its shade (Dec 23 2026) */
  g.ring(0,.06,1,0,.015,.015,hh-.6,hh-.1,FURNITURE_IRON);}
 else{g.beam([0,hh-.05,0],[0,hh+.12,r],.035,FURNITURE_IRON);
  if(kind==='lantern'){g.cyl(0,r,.15,.02,ly+.14,ly+.25,6,FURNITURE_IRON);gl.cyl(0,r,.075,.11,ly-.06,ly+.14,6,glass,glass);g.cyl(0,r,.06,.075,ly-.1,ly-.06,6,FURNITURE_IRON);g.under(0,r,.15,ly+.14,6,FURNITURE_INK);g.under(0,r,.06,ly-.1,6,FURNITURE_IRON);}
  else if(kind==='box'){g.box(0,r,1,0,.13,.13,ly+.14,ly+.18,FURNITURE_IRON,accent);gl.ring(0,r,1,0,.085,.085,ly-.08,ly+.14,glass);g.box(0,r,1,0,.1,.1,ly-.11,ly-.08,FURNITURE_IRON,FURNITURE_IRON);const sq=(e:number,y:number,c:string)=>g.quad([-e,y,r-e],[e,y,r-e],[e,y,r+e],[-e,y,r+e],c,[0,y+9,r]);sq(.13,ly+.14,FURNITURE_INK);sq(.1,ly-.11,FURNITURE_IRON);}
  else{gl.cyl(0,r,.09,.13,ly-.04,ly+.06,8,glass);gl.cyl(0,r,.13,.07,ly+.06,ly+.16,8,glass,glass);g.cyl(0,r,.05,.08,ly-.1,ly-.04,8,accent);g.under(0,r,.05,ly-.1,8,accent);g.cyl(0,r,.03,.03,ly+.16,ly+.22,6,accent,accent);
   g.beam([0,hh-.45,0],[0,hh-.05,r*.6],.02,FURNITURE_IRON);}
  g.beam([0,ly+.2,r],[0,hh+.12,r],.012,FURNITURE_INK);}
 return {body:g.done(),glass:gl.done(),lens:[0,ly,r]};}

/** A notice / poster / timetable board: two posts, a dark backing panel w x h centred `yc` m up, a little pitched roof with accent
 *  gable ends. `face`: where the art quad goes (just in front of the panel, +z). ~70 triangles. */
export function noticeBoard(w:number,h:number,yc:number,opt:{dark?:string;accent?:string;roof?:boolean}={}):{kit:Kit;face:P3}{const g=ps(),dark=opt.dark??K.navy,accent=opt.accent??K.red,Y=yc+h/2+.12;
 for(const e of [-1,1])g.box(e*(w/2+.05),0,1,0,.045,.045,0,Y,FURNITURE_TIMBER,FURNITURE_TIMBER_L);
 g.box(0,0,1,0,w/2+.02,.03,yc-h/2-.04,yc+h/2+.04,dark,dark);
 if(opt.roof!==false){const a=[0,Y,.3],b=[0,Y,-.3],r=[0,Y+.18,0],E=(q:V3,e:number)=>[q[0]+e*(w/2+.16),q[1],q[2]],ins=[0,0,0];
  g.quad(E(a,-1),E(a,1),E(r,1),E(r,-1),'#566270',ins);g.quad(E(b,-1),E(b,1),E(r,1),E(r,-1),'#465160',ins);for(const e of [-1,1])g.tri(E(a,e),E(b,e),E(r,e),accent,ins);}
 return {kit:g.done(),face:[0,yc,.034]};}
/** The timetable board: a low wide notice board (departures + route) on the same frame. */
export const timetableBoard=(w:number,opt:{dark?:string;accent?:string}={})=>noticeBoard(w,.38,1.5,opt);

export type BenchKind='slatted'|'backless'|'scroll'|'log';
/** A bench (seat top .6 m like the island bench, 1.6 to 2 m long along x, back toward -z). slatted: three seat slats and two back
 *  slats on iron ends; backless: a plank on two timber blocks; scroll: cast-iron scroll ends with a painted back; log: a split
 *  log on two stumps. Decoration only (no seat pose): sitters use the station's own bench. ~60 to 180 triangles. */
export function streetBench(kind:BenchKind,opt:{paint?:string;iron?:string;len?:number}={}):Kit{const g=ps(),L=(opt.len??1.8)/2,paint=opt.paint??K.wood,iron=opt.iron??FURNITURE_IRON,st=.6;
 if(kind==='backless'){for(const e of [-1,1])g.box(e*(L-.22),0,1,0,.09,.17,0,st-.06,FURNITURE_TIMBER,FURNITURE_TIMBER_L);g.box(0,0,1,0,L,.2,st-.06,st,paint,K.woodL);g.box(0,.205,1,0,L,.012,st-.05,st-.01,K.woodD,K.woodD);}
 else if(kind==='log'){for(const e of [-1,1])g.cyl(e*(L-.25),0,.15,.17,0,st-.13,7,K.woodD,K.woodL);
  const n=7;for(let k=0;k<n;k++){const a0=Math.PI*k/n,a1=Math.PI*(k+1)/n,R=.19,y=st-.13,P=(x:number,a:number)=>[x,y+Math.sin(a)*R*.7,Math.cos(a)*R];g.quad(P(-L,a0),P(L,a0),P(L,a1),P(-L,a1),k%2?K.woodD:'#7a5436',[0,y-1,0]);}
  g.up([-L,st-.13+.002,-.19],[L,st-.13+.002,-.19],[L,st-.13+.002,.19],[-L,st-.13+.002,.19],K.woodL);for(const e of [-1,1])g.quad([e*L,st-.13,-.19],[e*L,st-.13,.19],[e*L,st-.13+.13,.0],[e*L,st-.13+.13,-.0],K.woodL,[0,st-.13,0]);}
 else{const scroll=kind==='scroll';
  for(const e of [-1,1]){const x=e*(L-.12);if(scroll){g.beam([x,0,.22],[x,st-.04,.12],.03,iron);g.beam([x,0,-.22],[x,st-.04,-.12],.03,iron);g.beam([x,st-.04,.2],[x,st-.04,-.2],.028,iron);g.beam([x,st-.04,-.2],[x,st+.5,-.3],.028,iron);g.beam([x,st+.25,-.25],[x,st+.42,.05],.022,iron);g.beam([x,st+.42,.05],[x,st+.24,.18],.022,iron);}
   else{g.box(x,.0,1,0,.03,.22,0,.06,iron,iron);g.beam([x,.05,.18],[x,st-.03,.12],.03,iron);g.beam([x,.05,-.18],[x,st-.03,-.15],.03,iron);g.beam([x,st-.03,-.15],[x,st+.45,-.27],.03,iron);g.box(x,0,1,0,.03,.2,st-.06,st-.03,iron,iron);}}
  for(let k=0;k<3;k++)g.box(0,.14-k*.135,1,0,L,.055,st-.03,st,k%2?K.woodL:paint,k%2?K.woodL:paint);
  for(let k=0;k<(scroll?1:2);k++){const y=st+.17+k*.17;g.box(0,-.2-k*.035,1,0,L,.02,y,y+(scroll?.26:.1),scroll?paint:k%2?K.woodL:paint,paint);}}
 return g.done();}

/** A hanging paper lantern (origin = the hook): a cap, a ribbed round body in `paper` and a tassel. Returns the frame (paint batch)
 *  and the paper (put it in a glowing mesh: lit(m, .42, 'lantern')); `centre` for a floor pool. ~40 + 50 triangles. */
export function paperLantern(paper:string=K.red,opt:{r?:number;drop?:number}={}):{frame:Kit;paper:Kit;centre:P3}{const f=ps(),pp=ps(),r=opt.r??.16,d=opt.drop??.3,cy=-d-r*1.1;
 f.beam([0,0,0],[0,-d+.02,0],.01,FURNITURE_INK);f.cyl(0,0,r*.55,r*.55,-d-.02,-d+.02,6,FURNITURE_INK,FURNITURE_INK);
 const rows=[[-1.1,.55],[-.7,.92],[0,1],[.7,.92],[1.1,.55]];for(let k=0;k<rows.length-1;k++)pp.cyl(0,0,r*rows[k][1],r*rows[k+1][1],cy+rows[k][0]*r,cy+rows[k+1][0]*r,8,paper,k===rows.length-2?paper:undefined);
 f.cyl(0,0,r*.55,r*.55,cy-r*1.14,cy-r*1.08,6,FURNITURE_INK);f.beam([0,cy-r*1.12,0],[0,cy-r*1.12-.14,0],.018,K.yellow);
 return {frame:f.done(),paper:pp.done(),centre:[0,cy,0]};}

// ------------------------------------------------------------------------------------------------ one-off pieces (stations, Nov 28)
/** A football shirt hanging flat (origin = the top of the collar, facing +z): body, sleeves, a collar and a side panel in `trim`,
 *  a two-piece number patch. For washing lines, shop fronts, a club's window. ~40 triangles. */
export function hangingShirt(body:string,trim:string=K.white,s=1):Kit{const g=ps(),w=.26*s,h=.5*s,z=0,F=[0,0,9];
 g.quad([-w,-.06*s,z],[w,-.06*s,z],[w,-h,z],[-w,-h,z],body,F);g.quad([-w,-.06*s,z-.004],[-w,-h,z-.004],[w,-h,z-.004],[w,-.06*s,z-.004],body,[0,0,-9]);
 for(const e of [-1,1]){const a=[e*w,-.04*s,z],b=[e*(w+.17*s),-.13*s,z],c=[e*(w+.11*s),-.25*s,z],d=[e*w,-.2*s,z];g.quad(a,b,c,d,body,F);g.quad(a,d,c,b,body,[0,0,-9]);g.quad(b,[e*(w+.2*s),-.17*s,z+.002],[e*(w+.14*s),-.28*s,z+.002],c,trim,F);
  g.quad([e*w*.92,-.08*s,z+.003],[e*w,-.08*s,z+.003],[e*w,-h+.02,z+.003],[e*w*.92,-h+.02,z+.003],trim,F);}
 g.quad([-.09*s,0,z+.004],[.09*s,0,z+.004],[.05*s,-.08*s,z+.004],[-.05*s,-.08*s,z+.004],trim,F);
 g.quad([-.07*s,-.2*s,z+.004],[.07*s,-.2*s,z+.004],[.07*s,-.36*s,z+.004],[-.07*s,-.36*s,z+.004],trim,F);
 g.quad([-.02*s,-.22*s,z+.006],[.02*s,-.22*s,z+.006],[.02*s,-.34*s,z+.006],[-.02*s,-.34*s,z+.006],body,F);
 g.cloth(0,CLOTH_HUNG,.11*s,(_x,y)=>[Math.min(1,Math.max(0,(-y-.06*s)/(h-.06*s))),0]);// pegged along the shoulders, the hem swings
 return g.done();}
/** A turnstile (stadium gate): a painted post with a ball top, a drum and three arms. ~110 triangles. */
export function turnstile(paint:string=K.navy,arms:string=K.metal):Kit{const g=ps();
 g.box(0,0,1,0,.17,.17,0,.95,paint,K.cream);g.box(0,0,1,0,.19,.19,0,.08,FURNITURE_INK,FURNITURE_INK);g.cyl(0,0,.06,.06,.95,1.05,6,FURNITURE_IRON);g.cyl(0,0,.08,.05,1.05,1.12,6,K.cream,K.cream);
 const hub=[.0,.86,.2];g.cyl(hub[0],hub[2],.07,.07,.78,.94,8,arms,arms);for(let k=0;k<3;k++){const a=k*Math.PI*2/3+.3,y=.86+Math.sin(a)*.0;g.beam([0,y,.2],[Math.cos(a)*.5,y+Math.sin(a)*.3,.2+.12],.025,arms);}
 g.box(0,.2,1,0,.14,.012,.5,.72,K.yellow,K.yellow);return g.done();}
/** A fingerpost: a timber post, a cap, and arrow boards pointing different ways (`paints`, one per board). ~30 triangles a board. */
export function fingerpost(paints:readonly string[],h=2.2):Kit{const g=ps();g.box(0,0,1,0,.055,.055,0,h,FURNITURE_TIMBER,FURNITURE_TIMBER_L);g.cyl(0,0,.09,.0,h,h+.12,4,K.cream);
 paints.forEach((c,k)=>{const y=h-.2-k*.27,a=[.7,-.5,2.4,-2.2][k%4],dx=Math.cos(a),dz=Math.sin(a),L=.72,t=.016,P=(u:number,v:number,o:number)=>[dx*u-dz*o,y+v,dz*u+dx*o];
  g.quad(P(.05,-.09,t),P(L,-.09,t),P(L+.12,0,t),P(L,.09,t),c,[-dz*-9,y,dx*-9]);g.tri(P(.05,-.09,t),P(L,.09,t),P(.05,.09,t),c,[-dz*-9,y,dx*-9]);
  g.quad(P(.05,-.09,-t),P(L,-.09,-t),P(L+.12,0,-t),P(L,.09,-t),c,[-dz*9,y,dx*9]);g.tri(P(.05,-.09,-t),P(L,.09,-t),P(.05,.09,-t),c,[-dz*9,y,dx*9]);
  g.quad(P(.12,-.02,t+.002),P(L-.05,-.02,t+.002),P(L-.05,.02,t+.002),P(.12,.02,t+.002),K.cream,[-dz*-9,y,dx*-9]);});
 return g.done();}
/** A mooring bollard with a coil of rope and a ship's bell on a little gallows (harbour stations). ~170 triangles. */
export function bollardBell(paint:string=FURNITURE_INK,bell:string=K.yellow):Kit{const g=ps();
 g.cyl(0,0,.17,.15,0,.42,8,paint);g.cyl(0,0,.22,.2,.42,.5,8,paint,paint);g.cyl(.0,0,.2,.2,.08,.13,10,K.rope);g.cyl(0,0,.21,.21,.16,.21,10,K.rope);
 for(let k=0;k<3;k++){const r=.26+k*.05;g.cyl(.55,.05,r,r,.0,.04,12,K.rope);}
 const gx=-.5;g.box(gx,0,1,0,.04,.04,0,1.35,FURNITURE_TIMBER,FURNITURE_TIMBER_L);g.beam([gx,1.3,0],[gx+.42,1.3,0],.03,FURNITURE_TIMBER);g.beam([gx+.38,1.3,0],[gx+.38,1.18,0],.008,FURNITURE_INK);
 g.cyl(gx+.38,0,.06,.13,.96,1.18,8,bell,bell);g.cyl(gx+.38,0,.13,.14,.94,.97,8,K.terracottaD);g.beam([gx+.38,.96,0],[gx+.38,.86,0],.012,FURNITURE_INK);return g.done();}
/** A stack of hostel luggage: a big suitcase on its side, a small one on top, a rolled mat and a backpack. Paints by seed. ~150 triangles. */
export function luggagePile(seed:number):Kit{const g=ps(),c1=pick([K.teal,K.orange,K.navy,K.coral],seed,1),c2=pick([K.yellow,K.sea,K.pink,K.cream],seed,2),c3=pick([K.red,K.leaf,K.violet],seed,3);
 g.box(0,0,1,0,.36,.16,0,.5,c1,c1);g.ring(0,0,1,0,.37,.165,.22,.27,FURNITURE_INK);g.beam([-.1,.5,0],[-.1,.56,0],.012,FURNITURE_INK);g.beam([.1,.5,0],[.1,.56,0],.012,FURNITURE_INK);g.beam([-.1,.56,0],[.1,.56,0],.015,FURNITURE_INK);
 g.box(.05,.02,1,0,.22,.12,.5,.8,c2,c2);g.ring(.05,.02,1,0,.225,.125,.62,.66,K.cream);
 g.box(.55,.05,1,0,.12,.1,0,.5,c3,c3);g.cyl(.55,.16,.09,.09,.08,.3,6,c3,c3);g.ring(.55,.05,1,0,.13,.11,.38,.42,FURNITURE_INK);
 const mat=[-.62,.12,.05];g.beam([mat[0],mat[1],-.2],[mat[0],mat[1],.25],.11,K.sea);g.beam([mat[0],mat[1],-.21],[mat[0],mat[1],-.15],.115,K.cream);return g.done();}
/** A branching coral in a pot (reef stations, gardens by the sea): stout zig-zag branches with round tips. ~200 triangles. */
export function coralPot(seed:number,coral:string=K.pink,pot:string=K.sea):Kit{const g=ps();g.cyl(0,0,.28,.2,0,.3,9,pot);g.cyl(0,0,.3,.3,.27,.33,9,K.white);g.cyl(0,0,.25,.25,.3,.31,9,K.soil,K.soil);
 for(let k=0;k<5;k++){const a=k*1.26+rnd(seed,k)*.6,l=.35+rnd(seed,k+9)*.35;let p=[Math.cos(a)*.06,.3,Math.sin(a)*.06];
  for(let j=0;j<3;j++){const q=[p[0]+Math.cos(a+(j%2?.5:-.5))*l*.25,p[1]+l*.33,p[2]+Math.sin(a+(j%2?.5:-.5))*l*.25];g.beam(p,q,.045-j*.008,j===2?K.white:coral);p=q;}
  g.cyl(p[0],p[2],.035,.05,p[1]-.02,p[1]+.05,5,coral,K.white);}
 return g.done();}
