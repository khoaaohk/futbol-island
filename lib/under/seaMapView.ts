/** The round map on the screen, in the island's look (cream rim, dark line): one layer that is only moved, pictures painted once, marks as small
 *  signs. North is up, you are the dot in the middle, its nose shows where you look. */
import {paintPiece,SEA_PLACES_MARKED,type SeaMark} from './seaMap';
import {PING} from './actions';
import {CHART_AT,paintChart,paintLand} from './seaChart';
import type {Piece} from './tile';
export const MAP_CSS=`.ud-map{position:absolute;z-index:3;width:var(--m);height:var(--m);box-sizing:border-box;border:4px solid #fdfaf0;border-radius:50%;box-shadow:0 0 0 2.5px #2c2433,0 5px 0 2.5px #2c243338;cursor:pointer;-webkit-tap-highlight-color:transparent;transform-origin:calc(100% - 29px) 100%;transition:opacity .2s,scale .2s,translate .2s,visibility 0s}
.ud-map[data-shut]{opacity:0;scale:.4;translate:0 28px;visibility:hidden;transition:opacity .2s,scale .2s,translate .2s,visibility 0s .2s}
.ud-map>div{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:#26629d;opacity:.92}
.ud-sea{position:absolute;left:50%;top:50%;width:0;height:0;transform-origin:0 0;transition:transform .16s linear;will-change:transform}
.ud-sea canvas{position:absolute;display:block}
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
 flag:disc('#ff9a3a',`<path d="M-3.2 5v-9.500l7 2.600-7 2.700" fill="#fff8e6" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/>`,9),ball:disc('#fff8e6',five),deep:disc('#ff9a3a',five),find:disc('#ffd96a',`<path d="M0-4.8 1.4-1.5 4.9-1.3 2.2 1 3.1 4.4 0 2.5-3.1 4.4-2.2 1-4.9-1.3-1.4-1.5z" fill="${INK}"/>`)};
export function createSeaMapView(el:HTMLElement,o:{origin:{x:number;z:number};piece:number}){
 el.innerHTML=`<div><div class="ud-sea"><i class="ud-ping"></i></div></div><svg class="ud-me" viewBox="-13 -13 26 26" aria-hidden="true"><path d="M0-11.5 5-3h-10z" fill="#fff0cf" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/><circle r="5.5" fill="#fff0cf" stroke="${INK}" stroke-width="2"/></svg>`;
 const layer=el.querySelector('.ud-sea') as HTMLElement,me=el.querySelector('.ud-me') as SVGElement,ring=el.querySelector('.ud-ping') as HTMLElement,marks=new Map<string,{e:HTMLElement;m:SeaMark}>();const sheets=new Map<string,HTMLCanvasElement>();let turned=0,last='',k0=0,done=0;
 const put=(m:SeaMark)=>{let q=marks.get(m.id);if(q&&q.m.kind!==m.kind){q.e.remove();q=undefined;}if(!q){const e=document.createElement('span');e.className='ud-mk';e.innerHTML=SIGN[m.kind];if(m.found)e.dataset.found='';layer.append(e);marks.set(m.id,q={e,m});}q.m=m;return q;},at=(e:HTMLElement,x:number,z:number)=>{const t=`translate(${x.toFixed(1)}px,${z.toFixed(1)}px)`;if(e.style.transform!==t)e.style.transform=t;};
 for(const m of SEA_PLACES_MARKED)at(put(m).e,m.x,m.z);
 return{
  /** Paint one piece (call it once a piece, between two pictures). */
  piece(p:Piece){const m=paintPiece(p,o.piece,1.25),c=document.createElement('canvas');c.width=m.w;c.height=m.h;c.getContext('2d')!.putImageData(new ImageData(m.data,m.w,m.h),0,0);c.style.cssText=`left:${p.x0-o.origin.x}px;top:${p.z0-o.origin.z}px;width:${o.piece+.3}px;height:${o.piece+.3}px`;layer.prepend(c);sheets.get(p.i+'_'+p.j)?.remove();sheets.set(p.i+'_'+p.j,c);done++;},
  /** The whole sea under the pieces and the land over them, from the big map's file: a piece that is not there (all land, or still on its way) is never a dark hole.
   *  A list of small jobs, one a picture. */
  base(file:ArrayBuffer):(()=>void)[]{const v=new DataView(file),w=v.getUint16(0,true),h=v.getUint16(2,true),b=new Uint8Array(file,4),PX=4,sheet=(px:number)=>{const c=document.createElement('canvas');c.width=w*px;c.height=h*px;c.style.cssText=`left:${CHART_AT.x-o.origin.x}px;top:${CHART_AT.z-o.origin.z}px;width:${CHART_AT.w}px;height:${CHART_AT.h}px`;return c;},put_=(c:HTMLCanvasElement,m:{w:number;h:number;data:Uint8ClampedArray},y:number)=>c.getContext('2d')!.putImageData(new ImageData(m.data as unknown as ImageData["data"],m.w,m.h),0,y);
   const land=sheet(PX),n=h*PX,step=40,jobs:(()=>void)[]=[()=>{const c=sheet(1);put_(c,paintChart(b,w,h,1),0);c.style.zIndex='-1';layer.prepend(c);}];for(let y=0;y<n;y+=step)jobs.push(()=>put_(land,paintLand(b,w,h,PX,y,Math.min(n,y+step)),y));jobs.push(()=>ring.before(land));return jobs;},
  /** Far away now: forgotten. */
  drop(key:string){const c=sheets.get(key);if(c){c.width=c.height=0;c.remove();sheets.delete(key);}},
  get painted(){return done;},
  ping(x:number,z:number){ring.style.left=x+'px';ring.style.top=z+'px';ring.removeAttribute('data-go');void ring.offsetWidth;ring.setAttribute('data-go','');},
  /** A few times a second. `k` = screen points a metre. */
  show(x:number,z:number,yaw:number,k:number,now:readonly SeaMark[]){if(el.hasAttribute('data-shut'))return;if(k!==k0){k0=k;layer.style.setProperty('--k',String(k));}const t=`scale(${k}) translate(${(-x).toFixed(1)}px,${(-z).toFixed(1)}px)`;if(t!==last){last=t;layer.style.transform=t;}
   const a=Math.round((180-yaw*57.2958)/5)*5,b=turned+((a-turned+540)%360+360)%360-180;if(b!==turned){turned=b;me.style.rotate=b+'deg';}
   const R=(el.clientWidth/2-13)/k,here=new Set<string>();for(const m of now){here.add(m.id);const q=put(m);let dx=m.x-x,dz=m.z-z;const l=Math.hypot(dx,dz);if(m.edge&&l>R){dx*=R/l;dz*=R/l;}at(q.e,x+dx,z+dz);}
   for(const [id,q] of marks)if(!here.has(id)&&!SEA_PLACES_MARKED.some(m=>m.id===id)){q.e.remove();marks.delete(id);}},
 };}
