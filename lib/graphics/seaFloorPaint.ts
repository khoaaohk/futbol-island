/**
 * TROPIC-CLEAR (Dec 24 2026, part of sea_surf; _recovery-nov20/ISLAND-SURF-WATER.md): the sea floor one sees through the water further out than the modelled bed (clearWindow.ts) reaches. A lazy piece.
 * No new picture and no new read: it is painted into the free channels of the shore field every ocean pixel reads anyway (islandShore.ts, 2 m a texel, about 60 to 80 m out to sea):
 *  - A (was: how open the coast is; only read within 4 m of the sand now): 2 + reef (over 2, so that the unpainted field shows none). Up to 20 m offshore the very patches of reefTropical.ts `patchAt`, so a patch keeps its place where the modelled corals end; further out larger ones.
 *  - B past 18 m: sandbars (over .5 = shallower) and channels. G past 18 m: the colour of a patch, 0 rosy .. 1 violet.
 *  - R (metres to the sand) past 3 m: its square corners rounded and the shelf made wider here, narrower there (the owner, Dec 24: bands that copy the beach line "look like a swimming pool"). Up to 3 m it is the shore's own.
 * Shapes are soft here and get their crisp edge in the shader (seaSurfText.ts SURF_BASE).
 */
import * as T from 'three';
import {releaseAfterUpload} from './releaseAfterUpload';
import {WATER_UNIFORMS,clearWinNoise} from './waterSurface';
import {reefPlanAt} from './reefPlan';
import {cove} from '../town/shoreHills/gate';
import {patchAt,type Patch} from '../town/water/reefTropical';
type Field={distance(x:number,z:number):number;lift(x:number,z:number):number};
const sm=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
const hash=(i:number,j:number,k:number)=>{let h=Math.imul(i|0,73856093)^Math.imul(j|0,19349663)^Math.imul(k,83492791);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
export const FLOOR={/** from here on the two noises of the shore's waves are free (m offshore) */free:[18,27] as const,/** the open coast's flag ends */lee:[4,7] as const,/** the distance itself goes soft (m offshore) */round:[3,13] as const,/** the big reefs of reefPlan.ts, the same as further out and under water, come in (m offshore) */out:[20,44] as const,/** texels at the map's rim that go calm: what lies past it repeats them */rim:12} as const;
/** Paints `data` (half floats, RGBA, w x h texels of `step` m from x0, z0) in small steps: call the result until it says true. */
export function floorSteps(data:Uint16Array,w:number,h:number,x0:number,z0:number,step:number,f:Field):()=>boolean{
 const to=T.DataUtils.toHalfFloat,from=T.DataUtils.fromHalfFloat,R=new Float32Array(w*h),H=new Float32Array(w*h).fill(.5),p={} as Patch;
 const splat=(k:number)=>{const m=Math.max(p.a,p.b)*1.45+step,u0=Math.max(0,Math.floor((p.x-m-x0)/step)),u1=Math.min(w-1,Math.ceil((p.x+m-x0)/step)),v0=Math.max(0,Math.floor((p.z-m-z0)/step)),v1=Math.min(h-1,Math.ceil((p.z+m-z0)/step)),t=p.i*1.7+p.j*2.9,hue=[.15,0,1,.3,.75,.05][p.fam];
  for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){const dx=x0+(u+.5)*step-p.x,dz=z0+(v+.5)*step-p.z,a=(dx*p.c+dz*p.s)/p.a,b=(-dx*p.s+dz*p.c)/p.b,g=Math.atan2(b,a),q=Math.hypot(a,b)*(1+.20*Math.sin(g*3+t)+.15*Math.sin(g*5+t*1.7)+.08*Math.sin(g*9+t)),e=k*(1-sm(.35,1.4,q)),n=v*w+u;if(e>R[n]){R[n]=e;H[n]=hue;}}};
 const rowsOf=(C:number,at:(i:number,j:number)=>void):[number,(k:number)=>void]=>{const i0=Math.floor(x0/C),i1=Math.ceil((x0+w*step)/C),j0=Math.floor(z0/C),n=Math.ceil((z0+h*step)/C)-j0+1;return[n,k=>{for(let i=i0;i<=i1;i++)at(i,j0+k);}];};
 // broad shapes on an 8 m lattice
 const L=4,W=Math.ceil(w/L)+2,B=Math.ceil(h/L)+2,wide=new Float32Array(W*B),fine=new Float32Array(W*B);
 /* R, three soft passes each way */const S=[new Float32Array(w*h),new Float32Array(w*h)] as const,r=9;
 const blur=(n:number,row:(v:number)=>void):[number,(k:number)=>void]=>[n,row],pass=(a:Float32Array,b:Float32Array,o:number,d:number,n:number)=>{let t=0;const q=(i:number)=>a[o+d*Math.min(n-1,Math.max(0,i))];for(let i=-r;i<=r;i++)t+=q(i);for(let i=0;i<n;i++){b[o+d*i]=t/(2*r+1);t+=q(i+r+1)-q(i-r);}};
 const jobs:[number,(k:number)=>void][]=[
  blur(h,v=>{for(let u=0,n=v*w;u<w;u++,n++)S[0][n]=from(data[n*4]);}),...[0,1,2].flatMap(()=>[blur(h,v=>pass(S[0],S[1],v*w,1,w)),blur(w,u=>pass(S[1],S[0],u,w,h))]),
  [B,j=>{for(let i=0;i<W;i++){const x=x0+i*L*step,z=z0+j*L*step;wide[j*W+i]=clearWinNoise(x,z,.021,.034,5);fine[j*W+i]=clearWinNoise(x,z,.060,.097,71);}}],
  rowsOf(9.2,(i,j)=>{if(patchAt(f,i,j,p)&&p.sort!==3)splat(1);}),
  [h,v=>{const V=v/L,j=Math.floor(V),t=V-j;for(let u=0;u<w;u++){const n=v*w+u,o=n*4,d=from(data[o]);if(d<FLOOR.lee[0])continue;
   const U=u/L,i=Math.floor(U),s=U-i,mix=(a:Float32Array)=>(a[j*W+i]*(1-s)+a[j*W+i+1]*s)*(1-t)+(a[(j+1)*W+i]*(1-s)+a[(j+1)*W+i+1]*s)*t,rim=sm(1,FLOOR.rim,Math.min(u,v,w-1-u,h-1-v)),lee=sm(FLOOR.lee[0],FLOOR.lee[1],d),k=sm(FLOOR.free[0],FLOOR.free[1],d);
   {const K=sm(FLOOR.round[0],FLOOR.round[1],d)*rim;if(K>0){const a=mix(wide),b=mix(fine),e=Math.max(FLOOR.round[0],d+(S[0][n]-d)*K);data[o]=to(e+Math.min(e,24)*K*sm(3,9,d)*Math.max(-.5,Math.min(.8,(a-.5)*1.6+(b-.5)*1.0)));}}
   if(d>FLOOR.out[0]){const x=x0+(u+.5)*step,z=z0+(v+.5)*step,e=Math.min(1,.62*sm(FLOOR.out[0],FLOOR.out[1],d)*(reefPlanAt(x,z)+.7));if(e>R[n]){R[n]=e;H[n]=clearWinNoise(x,z,.03,.05,29);}}
   data[o+3]=to(from(data[o+3])*(1-lee)+(2+R[n]*rim)*lee);if(k<=0)continue;
   // bars run along the coast and break up; between them the sea reaches in
   const a=mix(wide),b=mix(fine),bar=sm(.35,1,Math.sin(d*.17+a*9+b*2.2))*sm(.25,.6,b),c=Math.min(1,Math.max(0,.5+rim*((a-.5)*.75+(b-.5)*.35+bar*.42-.06)));
   data[o+2]=to(from(data[o+2])*(1-k)+c*k);data[o+1]=to(from(data[o+1])*(1-k)+H[n]*k);}}]];
 let job=0,at=0;return()=>{if(job<jobs.length){jobs[job][1](at);if(++at>=jobs[job][0]){job++;at=0;}}return job>=jobs.length;};}
/** Paints `data` (the live field's own array, taken before its upload let it go) in slices of 4 ms and swaps the new field in, one upload. `turn`: when the next slice may run, with its milliseconds (the island's
 *  conductor). Returns the clean-up. */
export function paintSeaFloor(field:Field,was:T.Texture,data:Uint16Array,turn:(go:(ms:number)=>void)=>void=go=>{setTimeout(go,12,4);}):()=>void{
 const U=WATER_UNIFORMS.uIsleTex,B=WATER_UNIFORMS.uIsleBox.value as T.Vector4,{width:w,height:h}=was.image as {width:number;height:number};let gone=false,made:T.DataTexture|null=null;
 // both are let go when the floor is painted: with them went 5 MB of work arrays that the clean-up below kept for the whole visit
 let own:Uint16Array|null=data.slice(),step:(()=>boolean)|null=floorSteps(own,w,h,B.x,B.y,B.z/w,field);
 const go=(ms:number)=>{if(gone||ms<0||!step||!own||U.value!==was){own=step=null;return;}const t=performance.now();let done=false;while(!done&&performance.now()-t<ms)done=step();if(!done){turn(go);return;}
  cove()?.sea?.mark(own,w,h,B.x,B.y,B.z/w,T.DataUtils.toHalfFloat,T.DataUtils.fromHalfFloat,field.distance);
  const n=made=new T.DataTexture(own,w,h,T.RGBAFormat,T.HalfFloatType);n.magFilter=n.minFilter=T.LinearFilter;n.generateMipmaps=false;n.name='island-shore-field-floor';n.needsUpdate=true;releaseAfterUpload(n);U.value=n;was.dispose();own=step=null;};
 turn(go);return()=>{gone=true;own=step=null;made?.dispose();};}
