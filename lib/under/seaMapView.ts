/** The round map on the screen, in the island's look (cream rim, dark line): one layer that is only moved, pictures painted once, marks as small
 *  signs. North is up, you are the dot in the middle, its nose shows where you look. */
import {paintPiece,SEA_PLACES_MARKED,type SeaMark} from './seaMap';
import {PING} from './actions';
import {CHART_AT,paintChart,paintLand,shoreSteps} from './seaChart';
import {streamLines} from './currentLine';
import type {Piece} from './tile';
export const MAP_CSS=`.ud-map{position:absolute;z-index:3;width:var(--m);height:var(--m);box-sizing:border-box;border:4px solid #fdfaf0;border-radius:50%;box-shadow:0 0 0 2.5px #2c2433,0 5px 0 2.5px #2c243338;cursor:pointer;-webkit-tap-highlight-color:transparent;transform-origin:calc(100% - 29px) 100%;transition:opacity .2s,scale .2s,translate .2s,visibility 0s}
.ud-map[data-shut]{opacity:0;scale:.4;translate:0 28px;visibility:hidden;transition:opacity .2s,scale .2s,translate .2s,visibility 0s .2s}
.ud-map>div{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:rgba(91,143,168,.28)}
.ud-sea{position:absolute;left:50%;top:50%;width:0;height:0;transform-origin:0 0}
/* one small picture, painted again where you are: the sea's sheets themselves never come to the page (as layers they were 1680 x 1120 points, some 130 MB on a phone, moved every picture) */.ud-paint{position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:50%;opacity:.48}
.ud-mk{position:absolute;left:0;top:0;width:0;height:0;transition:opacity .3s}.ud-mk svg{position:absolute;left:-10px;top:-10px;width:20px;height:20px;transform:scale(calc(1/var(--k,2)));overflow:visible}
.ud-mk[data-found] svg{animation:udFound .5s ease-out}@keyframes udFound{from{transform:scale(calc(2.4/var(--k,2)));opacity:0}}
.ud-me{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;transition:rotate .16s linear}
.ud-ping{position:absolute;box-sizing:border-box;width:${PING.reach*2}px;height:${PING.reach*2}px;margin:-${PING.reach}px;border:1.5px solid #eafffb;border-radius:50%;opacity:0}.ud-ping[data-go]{animation:udPing ${(PING.reach/PING.speed).toFixed(2)}s linear}@keyframes udPing{from{scale:0;opacity:1}to{scale:1;opacity:.1}}
@media(prefers-reduced-motion:reduce){.ud-mk[data-found] svg,.ud-ping[data-go]{animation:none}}`;
const INK='#2c2433',disc=(f:string,inner:string,r=8.2)=>`<svg viewBox="-10 -10 20 20" aria-hidden="true"><circle r="${r}" fill="${f}" stroke="${INK}" stroke-width="1.6"/>${inner}</svg>`,five='<path d="M0-4.3 4.1-1.3 2.5 3.5h-5L-4.1-1.3z" fill="#2c2433"/>';
const SIGN:Record<SeaMark['kind'],string>={
 wreck:disc('#fff2cd',`<path d="M-5 1.2h10l-1.7 3.3h-6.6zM0 .5v-5.8l4 4z" fill="${INK}" stroke="${INK}" stroke-linejoin="round"/>`),
 glow:disc('#8d6bf2','<path d="M0-5.6 1.5-1.5 5.6 0 1.5 1.5 0 5.6-1.5 1.5-5.6 0-1.5-1.5z" fill="#d9fff7"/>'),
 goal:disc('#fff2cd',`<path d="M-4.6 3.8v-7h9.2v7M-1.6-3v6.5M1.6-3v6.5M-4.5.2h9" fill="none" stroke="${INK}" stroke-width="1.5"/>`),
 vent:'<svg viewBox="-10 -10 20 20" aria-hidden="true"><circle cx="-2" cy="2.5" r="3" fill="#eafffb" stroke="#2c2433" stroke-width="1.2"/><circle cx="3" cy="-2" r="2.2" fill="#eafffb" stroke="#2c2433" stroke-width="1.2"/></svg>',
 stop:disc('#fff2cd','<path d="M0 5.200c-2.800-3-4-4.700-4-6.300a4 4 0 0 1 8 0c0 1.600-1.200 3.300-4 6.300z" fill="#d9573f"/><circle cy="-1.200" r="1.400" fill="#fff2cd"/>'),
 /* an animal the sonar has found: a small fish */life:disc('#7fe3dc',`<path d="M-5 0c1.700-3 5.300-3.300 7.600 0l2.600-2.200v4.400l-2.600-2.200c-2.300 3.300-5.900 3-7.600 0z" fill="${INK}"/>`),
 flag:disc('#ff9a3a',`<path d="M-3.2 5v-9.500l7 2.600-7 2.700" fill="#fff8e6" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/>`,9),ball:disc('#fff8e6',five),deep:disc('#ff9a3a',five),find:disc('#ffd96a',`<path d="M0-4.8 1.4-1.5 4.9-1.3 2.2 1 3.1 4.4 0 2.5-3.1 4.4-2.2 1-4.9-1.3-1.4-1.5z" fill="${INK}"/>`)};
export function createSeaMapView(el:HTMLElement,o:{origin:{x:number;z:number};piece:number}){
 el.innerHTML=`<div><canvas class="ud-paint"></canvas><div class="ud-sea"><i class="ud-ping"></i></div></div><svg class="ud-me" viewBox="-13 -13 26 26" aria-hidden="true"><path d="M0-11.5 5-3h-10z" fill="#fff0cf" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/><circle r="5.5" fill="#fff0cf" stroke="${INK}" stroke-width="2"/></svg>`;
 const layer=el.querySelector('.ud-sea') as HTMLElement,glass=el.querySelector('.ud-paint') as HTMLCanvasElement,me=el.querySelector('.ud-me') as SVGElement,ring=el.querySelector('.ud-ping') as HTMLElement,marks=new Map<string,{e:HTMLElement;m:SeaMark}>();type Sheet={c:HTMLCanvasElement;x:number;z:number;w:number;h:number};const sheets=new Map<string,Sheet>();let deep:Sheet|null=null,land:Sheet|null=null,dirty=true,px_=0,X=0,Z=0,wide=0;
 const paint=()=>{const g=glass.getContext('2d');if(!g||!wide)return;const s=px_/wide*k0,h=px_/2;g.setTransform(1,0,0,1,0,0);g.fillStyle='#26629d';g.fillRect(0,0,px_,px_);g.setTransform(s,0,0,s,h-X*s,h-Z*s);const R=h/s,see=(q:Sheet|null)=>{if(q&&q.x<X+R&&q.x+q.w>X-R&&q.z<Z+R&&q.z+q.h>Z-R)g.drawImage(q.c,q.x,q.z,q.w,q.h);};see(deep);for(const q of sheets.values())see(q);see(land);/* the streams of the Current */if(!lines)lines=streamLines(o.origin.x,o.origin.z,9,90).map(q=>[new Path2D(q.line),new Path2D(q.arrow)] as const);g.strokeStyle='#fdfaf0';g.lineCap=g.lineJoin='round';for(const [a,b] of lines){g.globalAlpha=.55;g.lineWidth=3.2;g.stroke(a);g.globalAlpha=1;g.lineWidth=2;g.stroke(b);}dirty=false;};let lines:(readonly [Path2D,Path2D])[]|null=null;
 let turned=0,last='',k0=0,done=0;
 /** Signs that are not on the map now, by kind: they are used again. An element more or less in the page has the browser style the whole island's page anew (its rules ask `:has`): 3 ms here, a missed picture on a phone. */const spare=new Map<string,HTMLElement[]>(),away=(q:{e:HTMLElement;m:SeaMark})=>{q.e.style.visibility='hidden';q.e.removeAttribute('data-found');const l=spare.get(q.m.kind);if(l)l.push(q.e);else spare.set(q.m.kind,[q.e]);};
 const put=(m:SeaMark)=>{let q=marks.get(m.id);if(q&&q.m.kind!==m.kind){away(q);q=undefined;}if(!q){let e=spare.get(m.kind)?.pop();if(e)e.style.visibility='';else{e=document.createElement('span');e.className='ud-mk';e.innerHTML=SIGN[m.kind];layer.append(e);}if(m.found)e.dataset.found='';marks.set(m.id,q={e,m});}q.m=m;return q;},at=(e:HTMLElement,x:number,z:number)=>{const t=`translate(${x.toFixed(1)}px,${z.toFixed(1)}px)`;if(e.style.transform!==t)e.style.transform=t;};
 for(const m of SEA_PLACES_MARKED)at(put(m).e,m.x,m.z);
 return{
  /** Paint one piece (call it once a piece, between two pictures). */
  piece(p:Piece){const m=paintPiece(p,o.piece,1.25),c=document.createElement('canvas');c.width=m.w;c.height=m.h;c.getContext('2d')!.putImageData(new ImageData(m.data,m.w,m.h),0,0);sheets.set(p.i+'_'+p.j,{c,x:p.x0-o.origin.x,z:p.z0-o.origin.z,w:o.piece+.3,h:o.piece+.3});dirty=true;done++;},
  /** The whole sea under the pieces and the land over them, from the big map's file: a piece that is not there (all land, or still on its way) is never a dark hole.
   *  A list of small jobs, a few a picture. */
  base(file:ArrayBuffer):(()=>void)[]{const v=new DataView(file),w=v.getUint16(0,true),h=v.getUint16(2,true),b=new Uint8Array(file,4),PX=4,sheet=(px:number)=>{const c=document.createElement('canvas');c.width=w*px;c.height=h*px;return{c,x:CHART_AT.x-o.origin.x,z:CHART_AT.z-o.origin.z,w:CHART_AT.w,h:CHART_AT.h};},put_=(c:HTMLCanvasElement,m:{w:number;h:number;data:Uint8ClampedArray},y:number)=>c.getContext('2d')!.putImageData(new ImageData(m.data as unknown as ImageData["data"],m.w,m.h),0,y);
   const over=sheet(PX),under=sheet(1),n=h*PX,step=16,rows=20,jobs:(()=>void)[]=[];/* some rows at a time: the coast's line and all of the far water in one step was the longest one while you swim (8 ms here, 15 on a slow phone's processor) */const shore=shoreSteps(b,w,h,rows);for(let y=-2*rows;y<h*1.5+rows;y+=rows)jobs.push(()=>{shore.next();});for(let y=0;y<h;y+=rows)jobs.push(()=>put_(under.c,paintChart(b,w,h,1,y,Math.min(h,y+rows)),y));jobs.push(()=>{deep=under;dirty=true;});for(let y=0;y<n;y+=step)jobs.push(()=>put_(over.c,paintLand(b,w,h,PX,y,Math.min(n,y+step)),y));jobs.push(()=>{land=over;dirty=true;});return jobs;},
  /** Far away now: forgotten. */
  drop(key:string){const q=sheets.get(key);if(q){q.c.width=q.c.height=0;sheets.delete(key);dirty=true;}},
  get painted(){return done;},
  ping(x:number,z:number){ring.style.left=x+'px';ring.style.top=z+'px';ring.removeAttribute('data-go');void ring.offsetWidth;ring.setAttribute('data-go','');},
  /** A few times a second. `k` = screen points a metre. */
  show(x:number,z:number,yaw:number,k:number,now:readonly SeaMark[]){if(el.hasAttribute('data-shut'))return;if(k!==k0){k0=k;layer.style.setProperty('--k',String(k));}const t=`scale(${k}) translate(${(-x).toFixed(1)}px,${(-z).toFixed(1)}px)`;if(!wide||dirty&&el.clientWidth!==wide){wide=glass.clientWidth;const n=Math.round(wide*Math.min(2,devicePixelRatio||1));if(n!==px_)glass.width=glass.height=px_=n;}
   if(t!==last||dirty){last=t;layer.style.transform=t;X=x;Z=z;paint();}
   const a=Math.round((180-yaw*57.2958)/5)*5,b=turned+((a-turned+540)%360+360)%360-180;if(b!==turned){turned=b;me.style.rotate=b+'deg';}
   const R=(el.clientWidth/2-13)/k,here=new Set<string>();for(const m of now){here.add(m.id);const q=put(m);let dx=m.x-x,dz=m.z-z;const l=Math.hypot(dx,dz);if(m.edge&&l>R){dx*=R/l;dz*=R/l;}at(q.e,x+dx,z+dz);}
   for(const [id,q] of marks)if(!here.has(id)&&!SEA_PLACES_MARKED.some(m=>m.id===id)){away(q);marks.delete(id);}},
 };}
