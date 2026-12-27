/**
 * The large map of the sea as lines: sharp at every size, made once (a few milliseconds). It is the island's own map turned over (owner, Dec 25 2026: "this map needs
 * to look like the main island ui", "simpler and better"; Dec 27: "both maps need to look the same, just inverse the information"): the same water, waves and
 * rings at the same coasts (lib/town/mapCoast.ts, mapSheet.ts), but here the depths and the streams are strong, and the land is one quiet shape.
 */
import {CHART_AT,SHEET} from './seaChart';
import {streamLines} from './currentLine';
import {CAUSEWAY,COASTS,GRASS,JETTY,SUMMIT_GRASS} from '../town/mapCoast';
import {SHORE_RINGS,WAVES} from '../town/mapSheet';
/** The island map's colours (components/IslandMapComic.tsx COMIC_MAP; pinned equal in tests/under-sea.cjs). */
export const CHART_INK={ink:'#2c2433',sea:'#5b8fa8',seaMid:'#7fb2bd',shallows:'#b5d6cc',foam:'#fdfaf0'} as const;
/** The land here: its green and its sand, drawn back towards the water. */
export const QUIET_LAND={green:'#8aae8e',sand:'#c6ccac'} as const;
/** The water in three calm tones, by the real floor: the shelf in the island map's own blue, and from these depths on (m, softened over some 70 m) a little darker each: the slope, the deep. */
export const CHART_DEPTHS=[[14,'#5085a1'],[30,'#457797']] as const;
/** The closed lines round everything below `level`, as one SVG path. Points lie in the middle of the cells, `cell` units apart; loops smaller than `least` cells are left out. */
export function lineRound(f:Float32Array,w:number,h:number,level:number,cell:number,least=0):string{
 const W=w+2,at=(i:number,j:number)=>i<1||j<1||i>w||j>h?level+1:f[(j-1)*w+i-1],next=new Map<number,number>(),pt=new Map<number,[number,number]>();
 const T=(i:number,j:number)=>2*(j*W+i),L=(i:number,j:number)=>2*(j*W+i)+1;
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1),s=(a<level?1:0)|(b<level?2:0)|(c<level?4:0)|(d<level?8:0);if(!s||s===15)continue;
  const t=T(i,j),l=L(i,j),r=L(i+1,j),o=T(i,j+1),k=(p:number,q:number)=>(level-p)/(q-p);
  if((a<level)!==(b<level))pt.set(t,[i+k(a,b),j]);if((a<level)!==(d<level))pt.set(l,[i,j+k(a,d)]);if((b<level)!==(c<level))pt.set(r,[i+1,j+k(b,c)]);if((d<level)!==(c<level))pt.set(o,[i+k(d,c),j+1]);
  const go=(p:number,q:number)=>next.set(p,q);
  if(s===1)go(l,t);else if(s===14)go(t,l);else if(s===2)go(t,r);else if(s===13)go(r,t);else if(s===4)go(r,o);else if(s===11)go(o,r);else if(s===8)go(o,l);else if(s===7)go(l,o);else if(s===3)go(l,r);else if(s===12)go(r,l);else if(s===6)go(t,o);else if(s===9)go(o,t);else if(s===5){go(l,t);go(r,o);}else{go(t,r);go(o,l);}}
 let path='';const n=(v:number)=>((v-.5)*cell).toFixed(1);
 for(const first of [...next.keys()]){if(!next.has(first))continue;const loop:[number,number][]=[];let e:number|undefined=first;while(e!==undefined&&next.has(e)){loop.push(pt.get(e)!);const q:number=next.get(e)!;next.delete(e);e=q;}
  let area=0;for(let i=0;i<loop.length;i++){const p=loop[i],q=loop[(i+1)%loop.length];area+=p[0]*q[1]-q[0]*p[1];}if(Math.abs(area)/2<least||loop.length<3)continue;
  // round corners: a curve from the middle of one piece of the line to the middle of the next
  const mid=(i:number)=>{const p=loop[i%loop.length],q=loop[(i+1)%loop.length];return n((p[0]+q[0])/2)+' '+n((p[1]+q[1])/2);};path+='M'+mid(loop.length-1);for(let i=0;i<loop.length;i++)path+='Q'+n(loop[i][0])+' '+n(loop[i][1])+' '+mid(i);path+='Z';}
 return path;}
/** How deep the sea is over a wide stretch: no crumbs on the map. Land counts for nothing. */
export function broadDepth(b:Uint8Array,w:number,h:number,R=4):Float32Array{let v=new Float32Array(w*h),g=new Float32Array(w*h);for(let k=0;k<v.length;k++)if(b[k]!==255){v[k]=b[k]/4;g[k]=1;}
 const pass=(s:Float32Array,dx:number,dy:number)=>{const o=new Float32Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){let t=0;for(let r=-R;r<=R;r++)t+=s[Math.max(0,Math.min(h-1,j+r*dy))*w+Math.max(0,Math.min(w-1,i+r*dx))];o[j*w+i]=t;}return o;};
 for(let n=0;n<2;n++){v=pass(pass(v,1,0),0,1);g=pass(pass(g,1,0),0,1);const m=(2*R+1)**2;for(let k=0;k<v.length;k++){v[k]/=m;g[k]/=m;}}for(let k=0;k<v.length;k++)v[k]=g[k]>1e-4?v[k]/g[k]:0;return v;}
/** Where the slope and where the deep begin, from the small file (`cell` metres a cell), island metres from the file's corner. Every second cell is enough for lines this soft. */
export function chartDepths(b:Uint8Array,w:number,h:number,cell:number):string[]{const v=broadDepth(b,w,h),W=w>>1,H=h>>1,f=new Float32Array(W*H);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*2*w+i*2;f[j*W+i]=-(v[k]+v[k+1]+v[k+w]+v[k+w+1])/4;}
 return CHART_DEPTHS.map(([m])=>lineRound(f,W,H,-m,cell*2,16));}
/** The whole map as SVG, island metres; the names are the page's (seaChart.ts), they step aside for each other. Without the file: one blue. */
export function chartSvg(b?:Uint8Array,w=0,h=0,cell=8):string{const C=CHART_INK,Q=QUIET_LAND,S=SHEET,deep=b?chartDepths(b,w,h,cell):[],all=`d="M${S.x} ${S.z}h${S.w}v${S.h}h${-S.w}z"`,way=(p:string,wide:number)=>`<polyline points="${p}" fill="none" stroke="${Q.sand}" stroke-width="${wide}" stroke-linejoin="round" stroke-linecap="round"/>`;
 return `<svg viewBox="${S.x} ${S.z} ${S.w} ${S.h}" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="ud-wave" width="${WAVES.w}" height="${WAVES.h}" patternUnits="userSpaceOnUse"><path d="${WAVES.d}" fill="none" stroke="${C.foam}" stroke-width="${WAVES.line}" stroke-linecap="round" opacity="${WAVES.see}"/></pattern></defs><path fill="${C.sea}" ${all}/><g transform="translate(${CHART_AT.x} ${CHART_AT.z})" fill-rule="evenodd">${CHART_DEPTHS.map(([,tone],i)=>`<path class="ud-deep" d="${deep[i]??''}" fill="${tone}"/>`).join('')}</g><path fill="url(#ud-wave)" ${all}/><g class="ud-streams" fill="none" stroke="${C.foam}" stroke-linecap="round" stroke-linejoin="round">${streamLines(0,0,26,300).map(s=>`<path d="${s.line}" stroke-width="7" opacity=".5"/><path d="${s.arrow}" stroke-width="6"/>`).join('')}</g><g stroke-linejoin="round">${SHORE_RINGS.map(([tone,wide])=>`<path d="${COASTS}" fill="${C[tone]}" stroke="${C[tone]}" stroke-width="${wide}"/>`).join('')}<path d="${COASTS}" fill="${Q.sand}"/><path d="${GRASS}${SUMMIT_GRASS}" fill="${Q.green}"/></g>${way(JETTY,9)}${way(CAUSEWAY,15)}</svg>`;}
