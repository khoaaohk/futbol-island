/**
 * TROPIC-CLEAR (Dec 24 2026, part of sea_surf; _recovery-nov20/ISLAND-SURF-WATER.md): the sea floor one sees through the water further out than the modelled bed (clearWindow.ts) reaches. A lazy piece.
 * No new picture and no new read: it is painted into the free channels of the shore field every ocean pixel reads anyway (islandShore.ts, 2 m a texel, about 60 to 80 m out to sea):
 *  - A (was: how open the coast is; only read within 4 m of the sand now): 2 + reef (over 2, so that the unpainted field shows none). Up to 20 m offshore the very patches of reefTropical.ts `patchAt`, so a patch keeps its place where the modelled corals end; further out larger ones.
 *  - B past 18 m: sandbars (over .5 = shallower) and channels. G past 18 m: the colour of a patch, 0 rosy .. 1 violet.
 * Shapes are soft here and get their crisp edge in the shader (seaSurfText.ts SURF_BASE).
 */
import * as T from 'three';
import {releaseAfterUpload} from './releaseAfterUpload';
import {WATER_UNIFORMS,clearWinNoise} from './waterSurface';
import {patchAt,type Patch} from '../town/water/reefTropical';
type Field={distance(x:number,z:number):number;lift(x:number,z:number):number};
const sm=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
const hash=(i:number,j:number,k:number)=>{let h=Math.imul(i|0,73856093)^Math.imul(j|0,19349663)^Math.imul(k,83492791);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
export const FLOOR={/** from here on the two noises of the shore's waves are free (m offshore) */free:[18,27] as const,/** the open coast's flag ends */lee:[4,7] as const,cell:15,/** the outer patches (m offshore) */out:[19,150] as const,/** texels at the map's rim that go calm: what lies past it repeats them */rim:12} as const;
/** One patch of the outer reef, or nothing. */
export function outerAt(f:Field,i:number,j:number,o:Patch):boolean{const C=FLOOR.cell,x=(i+.12+.76*hash(i,j,31))*C,z=(j+.12+.76*hash(i,j,32))*C,d=f.distance(x,z);if(!(d>FLOOR.out[0])||d>FLOOR.out[1])return false;
 const g=sm(.22,.60,clearWinNoise(x,z,.027,.041,17));if(hash(i,j,33)>.10+.72*g)return false;
 const gx=f.distance(x+4,z)-f.distance(x-4,z),gz=f.distance(x,z+4)-f.distance(x,z-4),l=Math.hypot(gx,gz)||1,q=hash(i,j,34)<.45?1:0,t=(hash(i,j,35)-.5)*1.3,c=Math.cos(t),s=Math.sin(t),r=hash(i,j,36);
 let a=gx/l*c-gz/l*s,b=gx/l*s+gz/l*c;if(q)[a,b]=[-b,a];o.x=x;o.z=z;o.d=d;o.i=i;o.j=j;o.c=a;o.s=b;o.a=4.5+r*r*11;o.b=2.8+r*4.4;o.fam=Math.floor(hash(i,j,37)*6);return true;}
/** Paints `data` (half floats, RGBA, w x h texels of `step` m from x0, z0) in small steps: call the result until it says true. */
export function floorSteps(data:Uint16Array,w:number,h:number,x0:number,z0:number,step:number,f:Field):()=>boolean{
 const to=T.DataUtils.toHalfFloat,from=T.DataUtils.fromHalfFloat,R=new Float32Array(w*h),H=new Float32Array(w*h).fill(.5),p={} as Patch;
 const splat=(k:number)=>{const m=Math.max(p.a,p.b)*1.45+step,u0=Math.max(0,Math.floor((p.x-m-x0)/step)),u1=Math.min(w-1,Math.ceil((p.x+m-x0)/step)),v0=Math.max(0,Math.floor((p.z-m-z0)/step)),v1=Math.min(h-1,Math.ceil((p.z+m-z0)/step)),t=p.i*1.7+p.j*2.9,hue=[.15,0,1,.3,.75,.05][p.fam];
  for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){const dx=x0+(u+.5)*step-p.x,dz=z0+(v+.5)*step-p.z,a=(dx*p.c+dz*p.s)/p.a,b=(-dx*p.s+dz*p.c)/p.b,g=Math.atan2(b,a),q=Math.hypot(a,b)*(1+.20*Math.sin(g*3+t)+.15*Math.sin(g*5+t*1.7)+.08*Math.sin(g*9+t)),e=k*(1-sm(.35,1.4,q)),n=v*w+u;if(e>R[n]){R[n]=e;H[n]=hue;}}};
 const rowsOf=(C:number,at:(i:number,j:number)=>void):[number,(k:number)=>void]=>{const i0=Math.floor(x0/C),i1=Math.ceil((x0+w*step)/C),j0=Math.floor(z0/C),n=Math.ceil((z0+h*step)/C)-j0+1;return[n,k=>{for(let i=i0;i<=i1;i++)at(i,j0+k);}];};
 // broad shapes on an 8 m lattice
 const L=4,W=Math.ceil(w/L)+2,B=Math.ceil(h/L)+2,wide=new Float32Array(W*B),fine=new Float32Array(W*B);
 const jobs:[number,(k:number)=>void][]=[
  [B,j=>{for(let i=0;i<W;i++){const x=x0+i*L*step,z=z0+j*L*step;wide[j*W+i]=clearWinNoise(x,z,.021,.034,5);fine[j*W+i]=clearWinNoise(x,z,.060,.097,71);}}],
  rowsOf(9.2,(i,j)=>{if(patchAt(f,i,j,p)&&p.sort!==3)splat(1);}),rowsOf(FLOOR.cell,(i,j)=>{if(outerAt(f,i,j,p))splat(1);}),
  [h,v=>{const V=v/L,j=Math.floor(V),t=V-j;for(let u=0;u<w;u++){const n=v*w+u,o=n*4,d=from(data[o]);if(d<FLOOR.lee[0])continue;
   const U=u/L,i=Math.floor(U),s=U-i,mix=(a:Float32Array)=>(a[j*W+i]*(1-s)+a[j*W+i+1]*s)*(1-t)+(a[(j+1)*W+i]*(1-s)+a[(j+1)*W+i+1]*s)*t,rim=sm(1,FLOOR.rim,Math.min(u,v,w-1-u,h-1-v)),lee=sm(FLOOR.lee[0],FLOOR.lee[1],d),k=sm(FLOOR.free[0],FLOOR.free[1],d);
   data[o+3]=to(from(data[o+3])*(1-lee)+(2+R[n]*rim)*lee);if(k<=0)continue;
   // bars run along the coast and break up; between them the sea reaches in
   const a=mix(wide),b=mix(fine),bar=sm(.35,1,Math.sin(d*.17+a*9+b*2.2))*sm(.25,.6,b),c=Math.min(1,Math.max(0,.5+rim*((a-.5)*.75+(b-.5)*.35+bar*.42-.06)));
   data[o+2]=to(from(data[o+2])*(1-k)+c*k);data[o+1]=to(from(data[o+1])*(1-k)+H[n]*k);}}]];
 let job=0,at=0;return()=>{if(job<jobs.length){jobs[job][1](at);if(++at>=jobs[job][0]){job++;at=0;}}return job>=jobs.length;};}
/** Paints `data` (the live field's own array, taken before its upload let it go) in slices of 4 ms and swaps the new field in, one upload. Returns the clean-up. */
export function paintSeaFloor(field:Field,was:T.Texture,data:Uint16Array):()=>void{
 const U=WATER_UNIFORMS.uIsleTex,B=WATER_UNIFORMS.uIsleBox.value as T.Vector4,{width:w,height:h}=was.image as {width:number;height:number};let gone=false,made:T.DataTexture|null=null;const own=data.slice(),step=floorSteps(own,w,h,B.x,B.y,B.z/w,field);
 const go=()=>{if(gone||U.value!==was)return;const t=performance.now();let done=false;while(!done&&performance.now()-t<4)done=step();if(!done){setTimeout(go,12);return;}
  const n=made=new T.DataTexture(own,w,h,T.RGBAFormat,T.HalfFloatType);n.magFilter=n.minFilter=T.LinearFilter;n.generateMipmaps=false;n.name='island-shore-field-floor';n.needsUpdate=true;releaseAfterUpload(n);U.value=n;was.dispose();};
 setTimeout(go,0);return()=>{gone=true;made?.dispose();};}
