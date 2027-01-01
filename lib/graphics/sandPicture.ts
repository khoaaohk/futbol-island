/**
 * SHORE-1 (Dec 29 2026; owner: "Shading, shadows, colours"): the beaches' own ground picture, in place of the small tile every ground shares (groundTint.ts groundTileData). The same one read a pixel and the same four
 * meanings, so no shader grows by it; four times as fine. Painted once on the processor in slices of a few milliseconds, behind the title. Every channel has a mean of exactly .5 and only (value - .5) is used, so far away it
 * fades to nothing by itself. Lazy (seaSurfText.ts).
 *  R grain and small clumps · G the wind's work: short strokes that taper out, a few beds of small ripples between them (over .5 = the shaded side, under it = the lit one) · B broken shells and grit (over .5), weed (under it) ·
 *  A blotches (the rim of the damp band, the wandering of the tide line)
 */
import * as T from 'three';
import {SAND_TILE} from './groundTint';
import {comicGroundTile} from './comicGround';import {shore} from '../town/shoreAll/gate';
/** pixels; a tile is 10 m (groundTint.ts) */
export const SAND_PICTURE=256;
export function* sandPictureSteps():Generator<void,Uint8Array>{
 const n=SAND_PICTURE,out=new Uint8Array(n*n*4);let s=20261229;const rnd=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 const noise=(cx:number,cy:number)=>{const gx=n/cx,gy=n/cy,l=Float32Array.from({length:gx*gy},rnd),o=new Float32Array(n*n),col=new Int16Array(n*2),w=new Float32Array(n);for(let x=0;x<n;x++){const a=Math.floor(x/cx),u=x/cx-a;col[x*2]=a;col[x*2+1]=(a+1)%gx;w[x]=u*u*(3-2*u);}
  for(let y=0;y<n;y++){const b=Math.floor(y/cy),v0=y/cy-b,v=v0*v0*(3-2*v0),p=b*gx,q=((b+1)%gy)*gx;for(let x=0;x<n;x++){const a=col[x*2],c=col[x*2+1],u=w[x],i=l[p+a]+(l[p+c]-l[p+a])*u,k=l[q+a]+(l[q+c]-l[q+a])*u;o[y*n+x]=i+(k-i)*v;}}return o;};
 const add=(m:Float32Array,x:number,y:number,v:number)=>{const i=(Math.round(y)&n-1)*n+(Math.round(x)&n-1);if(Math.abs(v)>Math.abs(m[i]))m[i]=v;};
 const wind=new Float32Array(n*n),grit=new Float32Array(n*n),fine=noise(2,2);yield;const clump=noise(8,8),wide=noise(64,32);yield;const bed=noise(32,32),mid=noise(16,16);yield;
 // strokes: long, thin, a little bent, thick in the middle; the shaded side below, the lit one right above it
 for(let k=0;k<120;k++){if(k%40===39)yield;const x=rnd()*n,y=rnd()*n,L=22+rnd()*62,w=1+rnd()*2.4,a=(rnd()-.5)*.30,bend=(rnd()-.5)*.010,p=.35+.65*rnd();
  for(let i=-L/2;i<=L/2;i+=.7){const q=1-Math.pow(Math.abs(2*i/L),1.7),ww=Math.max(.6,w*q),cy=y+a*i+bend*i*i;for(let j=-ww-1;j<=ww+1;j+=.7){const e=Math.max(0,1-(j/(ww+1))**2)*q*p;add(wind,x+i,cy+j,e);if(j<0)add(wind,x+i,cy+j-ww-1.2,-e*.8);}}}
 // bits: mostly specks, a few as long as a finger, light = shell, dark = weed (longer, bent)
 for(let k=0;k<260;k++){const x=rnd()*n,y=rnd()*n,weed=rnd()<.5,L=weed?.9+rnd()*rnd()*3.6:.5+rnd()*rnd()*1.7,a=rnd()*6.3,bend=(rnd()-.5)*.5,v=weed?-(.5+.5*rnd()):.45+.55*rnd();for(let i=-L;i<=L;i+=.5){const b=a+bend*i/L;for(let j=-.5;j<=.5;j+=.5)add(grit,x+Math.cos(b)*i-Math.sin(b)*j*.8,y+Math.sin(b)*i+Math.cos(b)*j*.8,v*(1-Math.abs(j)*.55));}}
 yield;const ch=[new Float32Array(n*n),new Float32Array(n*n),new Float32Array(n*n),new Float32Array(n*n)];
 for(let y=0;y<n;y++){if(y%64===63)yield;for(let x=0;x<n;x++){const i=y*n+x,ripple=Math.sin((y+(mid[i]-.5)*14+(bed[i]-.5)*10)*Math.PI*2*32/n)*Math.max(0,Math.min(1,(wide[i]-.50)*5));
  ch[0][i]=fine[i]*.55+clump[i]*.45;ch[1][i]=.5+.5*Math.max(-1,Math.min(1,wind[i]*1.25+ripple*.8*(1-Math.abs(wind[i]))));ch[2][i]=.5+.5*grit[i];ch[3][i]=bed[i]*.45+mid[i]*.35+clump[i]*.2;}}
 for(let k=0;k<4;k++){yield;const f=ch[k];let shift=0;for(let pass=0;pass<4;pass++){let m=0;for(let i=0;i<f.length;i++)m+=Math.min(1,Math.max(0,f[i]+shift));shift+=.5-m/f.length;}for(let i=0;i<f.length;i++)out[i*4+k]=Math.round(Math.min(1,Math.max(0,f[i]+shift))*255);}
 return out;}
let begun=false;
/** Paints it in slices and gives it to the beaches. Once a page; the texture lives as long as the page, like the shared tile. */
export async function sandPicture(){if(begun)return;begun=true;const g=sandPictureSteps();for(;;){const r=g.next();if(r.done){const t=new T.DataTexture(r.value,SAND_PICTURE,SAND_PICTURE);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=2;t.needsUpdate=true;t.name='sand-picture';SAND_TILE.value=t;shore()?.lendWind(comicGroundTile('grass'),r.value);return;}await new Promise(go=>setTimeout(go,0));}}
