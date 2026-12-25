/**
 * The big sea map drawn as the island's own map is (owner, Dec 25 2026: "this map needs to look like the main island ui", "simpler and better"):
 * flat colours, one ink line round the land, two pale rings at the shore, and one darker blue where the sea is really deep. Lines, not a picture: sharp at
 * every size, made once (a few milliseconds) from the same small file.
 */
import {CHART_AT,shoreOf} from './seaChart';
import {streamLines} from './currentLine';
/** The island map's colours (components/IslandMapComic.tsx COMIC_MAP; pinned equal in tests/under-sea.cjs). */
export const CHART_INK={ink:'#2c2433',sea:'#5b8fa8',seaMid:'#7fb2bd',shallows:'#b5d6cc',foam:'#fdfaf0',sand:'#ecd0a6',grass:'#8fae74'} as const;
/** Deeper than this (m, softened over some 70 m): the dark blue. */
export const CHART_DEEP=30;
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
/** The whole map as SVG, in metres from its corner. */
export function chartSvg(b:Uint8Array,w:number,h:number,cell:number,names:readonly {x:number;z:number;name:string}[]):string{const C=CHART_INK,F=shoreOf(b,w,h),deep=broadDepth(b,w,h),land=lineRound(F,w,h,0,cell),W=w*cell,H=h*cell,D=lineRound(deep.map(v=>-v),w,h,-CHART_DEEP,cell,60);
 return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="ud-wave" width="92" height="76" patternUnits="userSpaceOnUse"><path d="M8 18q5-5 10 0t10 0M54 56q5-5 10 0t10 0" fill="none" stroke="${C.seaMid}" stroke-width="2.4" stroke-linecap="round"/></pattern><clipPath id="ud-land"><path d="${land}" clip-rule="evenodd"/></clipPath></defs><path fill="${C.sea}" d="M0 0h${W}v${H}H0z"/><path d="${D}" fill="#47789a" fill-rule="evenodd"/><path fill="url(#ud-wave)" d="M0 0h${W}v${H}H0z"/><g class="ud-streams" fill="none" stroke="${C.foam}" stroke-linecap="round" stroke-linejoin="round">${streamLines(CHART_AT.x,CHART_AT.z,34).map(s=>`<path d="${s.line}" stroke-width="9" opacity=".5"/><path d="${s.arrow}" stroke-width="8"/>`).join('')}</g><g stroke-linejoin="round"><path d="${land}" fill="${C.seaMid}" stroke="${C.seaMid}" stroke-width="64"/><path d="${land}" fill="${C.shallows}" stroke="${C.shallows}" stroke-width="30"/><path d="${land}" fill="${C.grass}" fill-rule="evenodd"/><path clip-path="url(#ud-land)" d="${land}" fill="none" stroke="${C.sand}" stroke-width="34"/><path d="${land}" fill="none" stroke="${C.ink}" stroke-width="4"/></g>${names.map(n=>`<text x="${n.x}" y="${n.z}">${n.name}</text>`).join('')}</svg>`;}
