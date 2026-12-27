/**
 * The sea's small file (public/under/sea.bin, 8 m steps) as a picture for the round map (seaMapView.ts): the coast as a soft line, the land, and the depths in
 * steps. Out of seaChart.ts since Dec 27 2026: the large map draws lines (seaChartLines.ts), and on land it needs nothing of this.
 */
import {DEPTH_STEPS,stepOf} from './seaMap';
const LAND='#8fbf6a',COAST='#f2dfae',hex=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),STEPS=DEPTH_STEPS.map(s=>hex(s[1]));
/** The coast as a line instead of the stairs of 8 m cells. The file knows how deep each cell is, only not how high the land stands: land gets a height of its own, the whole is
 *  softened once, and no cell changes sides (a bridge one cell wide stays). Under 0 = land; it crosses 0 at the water's edge. Worked out once a file (1 ms). */
const SHORES=new WeakMap<ArrayBufferLike,Float32Array>();
export function shoreOf(b:Uint8Array,w:number,h:number):Float32Array{const g=shoreSteps(b,w,h);let r=g.next();while(!r.done)r=g.next();return r.value;}
/** The same some rows a step: it is worked out while you swim. */
export function* shoreSteps(b:Uint8Array,w:number,h:number,rows=24):Generator<void,Float32Array>{const had=SHORES.get(b.buffer);if(had)return had;const f=new Float32Array(w*h),t=new Float32Array(w*h),o=new Float32Array(w*h),dry=(k:number)=>b[k]===255;for(let k=0;k<f.length;k++)f[k]=dry(k)?-10:Math.min(14,b[k]);yield;
 for(let j=0;j<h;j++){for(let i=0;i<w;i++){const k=j*w+i;t[k]=(f[i?k-1:k]+2*f[k]+f[i<w-1?k+1:k])/4;}if(j%(rows*2)===rows*2-1)yield;}yield;
 for(let j=0;j<h;j++){for(let i=0;i<w;i++){const k=j*w+i,v=(t[j?k-w:k]+2*t[k]+t[j<h-1?k+w:k])/4;/* thin: water on both sides of it */o[k]=dry(k)?Math.min(v,i&&i<w-1&&!dry(k-1)&&!dry(k+1)||j&&j<h-1&&!dry(k-w)&&!dry(k+w)?-4.5:-1.2):Math.max(v,1.2);}if(j%rows===rows-1)yield;}
 SHORES.set(b.buffer,o);return o;}
/** How much of a point is land and not sand, and sand (or land) and not water: soft over one point, so the line stays smooth when it is drawn larger. `px` = points a cell. */
const SANDY=3.6,share=(f:number,px:number)=>Math.max(0,Math.min(1,.5-f*px*.1));
/** Only the land, from row `y0` to `y1` of the picture (a bite at a time); the water stays clear. */
export function paintLand(b:Uint8Array,w:number,h:number,px:number,y0:number,y1:number){const W=w*px,H=y1-y0,o=new Uint8ClampedArray(W*H*4),land=hex(LAND),coast=hex(COAST),F=shoreOf(b,w,h),far=5/px;
  for(let y=0;y<H;y++){const v=(y+y0+.5)/px-.5,j=Math.floor(v),c=v-j,p=Math.max(0,Math.min(h-1,j))*w,q=Math.max(0,Math.min(h-1,j+1))*w;for(let x=0;x<W;x++){const u=(x+.5)/px-.5,i=Math.floor(u),a=u-i,e=i<0?0:i,f=i+1<w?i+1:w-1,A=F[p+e],B=F[p+f],C=F[q+e],D=F[q+f];if(A>far&&B>far&&C>far&&D>far)continue;const s=(A*(1-a)+B*a)*(1-c)+(C*(1-a)+D*a)*c,m=share(s,px);if(m<=0)continue;const g=share(s+SANDY,px),k=(y*W+x)*4;for(let n=0;n<3;n++)o[k+n]=coast[n]+(land[n]-coast[n])*g;o[k+3]=255*m;}}
  return{w:W,h:H,data:o};}
/** The whole sea as a picture, or some rows of it (`y0` to `y1`): `px` points a cell. A million points: nothing is made new for one of them. */
export function paintChart(b:Uint8Array,w:number,h:number,px=4,y0=0,y1=h*px){const W=w*px,H=y1-y0,o=new Uint8ClampedArray(W*H*4),land=hex(LAND),coast=hex(COAST),F=shoreOf(b,w,h);let last=new Int8Array(W),row=new Int8Array(W);
  // the row over the first one is worked out too: a step's edge knows its neighbour
  for(let y=Math.max(0,y0-1);y<y1;y++){const v=(y+.5)/px-.5,j=Math.floor(v),c=v-j,p=Math.max(0,Math.min(h-1,j))*w,q=Math.max(0,Math.min(h-1,j+1))*w;
   for(let x=0;x<W;x++){const u=(x+.5)/px-.5,i=Math.floor(u),a=u-i,e=i<0?0:i,f=i+1<w?i+1:w-1,A=b[p+e],B=b[p+f],C=b[q+e],D=b[q+f],ka=(1-a)*(1-c),kb=a*(1-c),kc=(1-a)*c,kd=a*c;let d=0,l=0;
    if(A===255)l+=ka;else d+=A*ka;if(B===255)l+=kb;else d+=B*kb;if(C===255)l+=kc;else d+=C*kc;if(D===255)l+=kd;else d+=D*kd;
    const z=l>0||F[p+e]<9||F[q+f]<9||F[p+f]<9||F[q+e]<9?F[p+e]*ka+F[p+f]*kb+F[q+e]*kc+F[q+f]*kd:9,m=share(z,px),s=m>=1?-1:stepOf(d/4/Math.max(.2,1-l)+.4);row[x]=s;if(y<y0)continue;
    const k=((y-y0)*W+x)*4,t=s<0?coast:STEPS[s],r=s>0&&(x>0&&row[x-1]>0&&row[x-1]!==s||y>0&&last[x]>0&&last[x]!==s)?.84:1,g=m>0?share(z+SANDY,px):0;for(let n=0;n<3;n++){const wet=t[n]*r;o[k+n]=m>0?wet+(coast[n]+(land[n]-coast[n])*g-wet)*m:wet;}o[k+3]=255;}
   const t=last;last=row;row=t;}
  return{w:W,h:H,data:o};}
