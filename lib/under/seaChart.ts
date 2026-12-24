/**
 * The large map of the whole sea: opened by a tap on the round map, as on the island. One small file (public/under/sea.bin, 8 m steps) fetched
 * at the first opening, painted once. Drag it; tap a place to be shown the way there on the round map. The dive rests while it is open.
 */
import {GRID,PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
import {DEPTH_STEPS,stepOf} from './seaMap';
export type ChartPlace={id:string;name:string;x:number;z:number;/** You have been there. */seen:boolean;/** Its lost football is found. */ball:boolean};
const X0=PIECE_X0+GRID.i0*PIECE,Z0=PIECE_Z0+GRID.j0*PIECE,CELL=8;
export const CHART_CSS=`.ud-chart{position:absolute;z-index:20;inset:0;display:grid;place-items:center;background:#0b3f5cb8;opacity:0;visibility:hidden;transition:opacity .2s,visibility 0s .2s}.ud-chart[data-on]{opacity:1;visibility:visible;transition:opacity .2s,visibility 0s}
.ud-chart section{display:flex;flex-direction:column;box-sizing:border-box;width:min(100% - 24px,1100px);height:min(100% - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px),720px);border:4px solid #fdfaf0;border-radius:26px;overflow:hidden;background:#26629d;box-shadow:0 0 0 2.5px #2c2433,0 6px 0 2.5px #2c243338}
.ud-chart header{display:flex;align-items:center;gap:12px;flex:none;padding:8px 8px 8px 18px;background:#fff1d3;color:#244d40}.ud-chart h2{flex:1;margin:0;font-size:20px;line-height:1.15;font-weight:800;text-wrap:balance}.ud-chart header button{flex:none;width:44px;height:44px;padding:0;border:3px solid #fff2cd;border-radius:50%;background:#a9cee1;box-shadow:0 4px 0 #6d98af;color:#244d40;cursor:pointer}.ud-chart header svg{display:block;width:22px;height:22px;margin:auto}
.ud-chart button:focus-visible{outline:3px solid #ffd451;outline-offset:2px}
.ud-chart-view{position:relative;flex:1;min-height:0;overflow:hidden;cursor:grab;touch-action:none;background:#2f83bb}.ud-chart-sea{position:absolute;left:0;top:0;transform-origin:0 0}.ud-chart-sea canvas{display:block;width:100%;height:100%}
.ud-spot{position:absolute;display:flex;flex-direction:column;align-items:center;gap:2px;width:92px;min-height:44px;margin:-14px 0 0 -46px;padding:0;border:0;background:none;color:#fff8e6;font:800 13px/1.1 var(--btn-font,Arial),sans-serif;text-align:center;text-shadow:0 1px 0 #0b3f5c,0 0 4px #0b3f5c,0 0 4px #0b3f5c;cursor:pointer;-webkit-tap-highlight-color:transparent}.ud-spot i{display:block;box-sizing:border-box;width:28px;height:28px;border:3px solid #2c2433;border-radius:50%;background:#bfe6ee}.ud-spot[data-up]{flex-direction:column-reverse;margin-top:0;translate:0 calc(-100% + 14px)}.ud-spot[data-seen] i{background:#ffd96a}.ud-spot svg{display:block;width:22px;height:22px}.ud-spot:not([data-ball]) svg{opacity:0}.ud-spot[aria-pressed=true] i{box-shadow:0 0 0 4px #ff9a3a}
.ud-here{position:absolute;width:30px;height:30px;margin:-15px;pointer-events:none}
.ud-chart footer{flex:none;padding:9px 16px 11px;background:#fff1d3;color:#244d40;font-size:14px;line-height:1.3;font-weight:700;text-align:center;text-wrap:balance}
@media(max-height:460px){.ud-chart h2{font-size:17px}.ud-chart header{padding:4px 6px 4px 16px}.ud-chart footer{padding:5px 12px 6px;font-size:13px}}@media(prefers-reduced-motion:reduce){.ud-chart{transition:none}}`;
const LAND='#8fbf6a',COAST='#f2dfae',hex=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),STEPS=DEPTH_STEPS.map(s=>hex(s[1])),BALL='<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="#fff8e6" stroke="#2c2433" stroke-width="2"/><path d="M13 8.200l4.600 3.300-1.800 5.400h-5.600l-1.800-5.400z" fill="#2c2433"/></svg>';
/** Two places close together: this one has its name above. */
const UP=new Set(['kelp-trawler','ball-crate','ray-meadow','captains-cup']);
/** The map file, fetched once for everybody who reads it (this map, the round map, the coast on the horizon); a failed try may be repeated. */
const files=new Map<string,Promise<ArrayBuffer>>();
export function seaFile(url:string){let p=files.get(url);if(!p){p=fetch(url).then(r=>{if(!r.ok)throw new Error('sea map '+r.status);return r.arrayBuffer();});files.set(url,p);p.catch(()=>files.delete(url));}return p;}
/** The coast as a line instead of the stairs of 8 m cells. The file knows how deep each cell is, only not how high the land stands: land gets a height of its own, the whole is
 *  softened once, and no cell changes sides (a bridge one cell wide stays). Under 0 = land; it crosses 0 at the water's edge. Worked out once a file (1 ms). */
const SHORES=new WeakMap<ArrayBufferLike,Float32Array>();
export function shoreOf(b:Uint8Array,w:number,h:number):Float32Array{const had=SHORES.get(b.buffer);if(had)return had;const f=new Float32Array(w*h),t=new Float32Array(w*h),o=new Float32Array(w*h),dry=(k:number)=>b[k]===255;for(let k=0;k<f.length;k++)f[k]=dry(k)?-10:Math.min(14,b[k]);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i;t[k]=(f[i?k-1:k]+2*f[k]+f[i<w-1?k+1:k])/4;}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i,v=(t[j?k-w:k]+2*t[k]+t[j<h-1?k+w:k])/4;/* thin: water on both sides of it */o[k]=dry(k)?Math.min(v,i&&i<w-1&&!dry(k-1)&&!dry(k+1)||j&&j<h-1&&!dry(k-w)&&!dry(k+w)?-4.5:-1.2):Math.max(v,1.2);}
 SHORES.set(b.buffer,o);return o;}
/** How much of a point is land and not sand, and sand (or land) and not water: soft over one point, so the line stays smooth when it is drawn larger. `px` = points a cell. */
const SANDY=3.6,share=(f:number,px:number)=>Math.max(0,Math.min(1,.5-f*px*.1));
/** Only the land, from row `y0` to `y1` of the picture (a bite at a time); the water stays clear. */
export function paintLand(b:Uint8Array,w:number,h:number,px:number,y0:number,y1:number){const W=w*px,H=y1-y0,o=new Uint8ClampedArray(W*H*4),land=hex(LAND),coast=hex(COAST),F=shoreOf(b,w,h),far=5/px;
  for(let y=0;y<H;y++){const v=(y+y0+.5)/px-.5,j=Math.floor(v),c=v-j,p=Math.max(0,Math.min(h-1,j))*w,q=Math.max(0,Math.min(h-1,j+1))*w;for(let x=0;x<W;x++){const u=(x+.5)/px-.5,i=Math.floor(u),a=u-i,e=i<0?0:i,f=i+1<w?i+1:w-1,A=F[p+e],B=F[p+f],C=F[q+e],D=F[q+f];if(A>far&&B>far&&C>far&&D>far)continue;const s=(A*(1-a)+B*a)*(1-c)+(C*(1-a)+D*a)*c,m=share(s,px);if(m<=0)continue;const g=share(s+SANDY,px),k=(y*W+x)*4;for(let n=0;n<3;n++)o[k+n]=coast[n]+(land[n]-coast[n])*g;o[k+3]=255*m;}}
  return{w:W,h:H,data:o};}
/** Where the map lies: island metres of its corner, metres of its sides. */
export const CHART_AT={x:X0,z:Z0,w:(GRID.i1-GRID.i0+1)*PIECE,h:(GRID.j1-GRID.j0+1)*PIECE} as const;
/** The whole sea as a picture, or some rows of it (`y0` to `y1`): `px` points a cell. A million points: nothing is made new for one of them. */
export function paintChart(b:Uint8Array,w:number,h:number,px=4,y0=0,y1=h*px){const W=w*px,H=y1-y0,o=new Uint8ClampedArray(W*H*4),land=hex(LAND),coast=hex(COAST),F=shoreOf(b,w,h);let last=new Int8Array(W),row=new Int8Array(W);
  // the row over the first one is worked out too: a step's edge knows its neighbour
  for(let y=Math.max(0,y0-1);y<y1;y++){const v=(y+.5)/px-.5,j=Math.floor(v),c=v-j,p=Math.max(0,Math.min(h-1,j))*w,q=Math.max(0,Math.min(h-1,j+1))*w;
   for(let x=0;x<W;x++){const u=(x+.5)/px-.5,i=Math.floor(u),a=u-i,e=i<0?0:i,f=i+1<w?i+1:w-1,A=b[p+e],B=b[p+f],C=b[q+e],D=b[q+f],ka=(1-a)*(1-c),kb=a*(1-c),kc=(1-a)*c,kd=a*c;let d=0,l=0;
    if(A===255)l+=ka;else d+=A*ka;if(B===255)l+=kb;else d+=B*kb;if(C===255)l+=kc;else d+=C*kc;if(D===255)l+=kd;else d+=D*kd;
    const z=l>0||F[p+e]<9||F[q+f]<9||F[p+f]<9||F[q+e]<9?F[p+e]*ka+F[p+f]*kb+F[q+e]*kc+F[q+f]*kd:9,m=share(z,px),s=m>=1?-1:stepOf(d/6/Math.max(.2,1-l)+.4);row[x]=s;if(y<y0)continue;
    const k=((y-y0)*W+x)*4,t=s<0?coast:STEPS[s],r=s>0&&(x>0&&row[x-1]>0&&row[x-1]!==s||y>0&&last[x]>0&&last[x]!==s)?.84:1,g=m>0?share(z+SANDY,px):0;for(let n=0;n<3;n++){const wet=t[n]*r;o[k+n]=m>0?wet+(coast[n]+(land[n]-coast[n])*g-wet)*m:wet;}o[k+3]=255;}
   const t=last;last=row;row=t;}
  return{w:W,h:H,data:o};}

export function createChart(root:HTMLElement,o:{file:string;places():ChartPlace[];/** What is found so far. */tally():string;/** Island metres. */you():{x:number;z:number;yaw:number};go(id:string|null):void;open(on:boolean):void}){
 const el=document.createElement('div');el.className='ud-chart';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Map of the whole sea');el.innerHTML=`<section><header><h2>The sea round the island</h2><button type="button" aria-label="Close the map"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header><div class="ud-chart-view"><div class="ud-chart-sea"><canvas></canvas></div></div><footer></footer></section>`;root.append(el);
 const view=el.querySelector('.ud-chart-view') as HTMLElement,sea=el.querySelector('.ud-chart-sea') as HTMLElement,canvas=el.querySelector('canvas')!,foot=el.querySelector('footer')!,shut=el.querySelector('header button') as HTMLButtonElement;let on=false,painted=false,scale=.5,x=0,y=0,w=0,h=0,to:string|null=null,id:number|null=null,px=0,py=0,moved=0;
 const place=()=>{x=Math.min(0,Math.max(view.clientWidth-w,x));y=Math.min(0,Math.max(view.clientHeight-h,y));if(w<view.clientWidth)x=(view.clientWidth-w)/2;if(h<view.clientHeight)y=(view.clientHeight-h)/2;sea.style.transform=`translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;names();};
 /** A place that can be seen has its whole name on the screen too: near an edge the name steps aside, or to the other side of its sign. */
 const names=()=>{const W=view.clientWidth,H=view.clientHeight;for(const e of sea.querySelectorAll<HTMLElement>('.ud-spot')){const l=parseFloat(e.style.left)+x,t=parseFloat(e.style.top)+y,n=e.lastElementChild as HTMLElement,half=n.offsetWidth/2+6,tall=n.offsetHeight+20;/* a sign outside the window is not there, one at its edge steps in: half a sign or half a name read as a fault */const R=17,off=l<0||l>W||t<0||t>H,dx=off?0:Math.max(R,Math.min(W-R,l))-l,dy=off?0:Math.max(R,Math.min(H-R,t))-t,k=l+dx,s=off?0:k<half?half-k:k>W-half?W-half-k:0;e.style.opacity=off?'0':'';e.style.pointerEvents=off?'none':'';e.style.transform=dx||dy?`translate(${dx.toFixed(0)}px,${dy.toFixed(0)}px)`:'';n.style.visibility=off?'hidden':'';n.style.translate=s?s.toFixed(0)+'px 0':'';const up=UP.has(e.dataset.id!),flip=t<0||t>H?up:up?t>=tall:t>H-tall;e.toggleAttribute('data-up',flip);}};
 const at=(a:number,b:number)=>({l:(a-X0)*scale,t:(b-Z0)*scale});
 const draw=()=>{sea.querySelectorAll('.ud-spot,.ud-here').forEach(e=>e.remove());for(const p of o.places()){const e=document.createElement('button'),q=at(p.x,p.z);e.type='button';e.className='ud-spot';e.dataset.id=p.id;e.toggleAttribute('data-seen',p.seen);e.toggleAttribute('data-ball',p.ball);e.setAttribute('aria-pressed',String(to===p.id));e.setAttribute('aria-label',p.name+(p.ball?', football found':p.seen?', football not found yet':', not seen yet'));e.style.left=q.l+'px';e.style.top=q.t+'px';e.innerHTML=`<i>${BALL}</i><span>${p.name}</span>`;e.addEventListener('click',v=>{if(v.detail===0||moved<9)pick(p.id,p.name);});sea.append(e);}
  const u=o.you(),q=at(u.x,u.z),m=document.createElement('div');m.className='ud-here';m.style.left=q.l+'px';m.style.top=q.t+'px';m.style.rotate=(180-u.yaw*57.2958).toFixed(0)+'deg';m.innerHTML='<svg viewBox="-13 -13 26 26"><path d="M0-12 7-2H-7z" fill="#ff9a3a" stroke="#2c2433" stroke-width="1.5" stroke-linejoin="round"/><circle r="6.5" fill="#ff9a3a" stroke="#2c2433" stroke-width="2"/></svg>';sea.append(m);};
 const rest=()=>o.tally()+' Tap a place to be shown the way.';
 const pick=(p:string,name:string)=>{to=to===p?null:p;o.go(to);foot.textContent=to?name+': follow the flag on your round map.':rest();sea.querySelectorAll<HTMLElement>('.ud-spot').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.id===to)));};
 const size=()=>{const W=(GRID.i1-GRID.i0+1)*PIECE,H=(GRID.j1-GRID.j0+1)*PIECE;scale=Math.max(view.clientWidth/W,view.clientHeight/H,.60);w=W*scale;h=H*scale;sea.style.width=w+'px';sea.style.height=h+'px';};
 const open=async()=>{if(on)return;on=true;el.setAttribute('data-on','');o.open(true);size();const u=o.you(),q=at(u.x,u.z);x=view.clientWidth/2-q.l;y=view.clientHeight/2-q.t;place();draw();names();void document.fonts?.ready.then(()=>{if(on)names();});if(!to)foot.textContent=rest();shut.focus({preventScroll:true});
  if(!painted){painted=true;try{const b=await seaFile(o.file),v=new DataView(b),n=v.getUint16(0,true),m=v.getUint16(2,true),f=new Uint8Array(b,4),PX=4,ROWS=16,all=m*PX,g=canvas.getContext('2d')!;canvas.width=n*PX;canvas.height=all;
   // strips of a few rows, first those you look at, a few milliseconds a picture: the map is open at once and the finger never waits
   const mid=(view.clientHeight/2-y)/h*all,strips=Array.from({length:Math.ceil(all/ROWS)},(_,i)=>i*ROWS).sort((p,q)=>Math.abs(p-mid)-Math.abs(q-mid));
   while(strips.length){const a=performance.now();do{const s=strips.shift()!,e=Math.min(all,s+ROWS),k=paintChart(f,n,m,PX,s,e);g.putImageData(new ImageData(k.data,k.w,k.h),0,s);}while(strips.length&&performance.now()-a<4);if(strips.length)await new Promise<void>(ok=>{document.hidden?setTimeout(ok,0):requestAnimationFrame(()=>ok());});}
  }catch(e){painted=false;console.warn(e);}}},
 close=()=>{if(!on)return;on=false;id=null;el.removeAttribute('data-on');o.open(false);};
 shut.addEventListener('click',close);el.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===el)close();});
 view.addEventListener('pointerdown',e=>{if(id!==null)return;id=e.pointerId;px=e.clientX;py=e.clientY;moved=0;});view.addEventListener('pointermove',e=>{if(id===null||e.pointerId!==id)return;moved+=Math.abs(e.clientX-px)+Math.abs(e.clientY-py);x+=e.clientX-px;y+=e.clientY-py;px=e.clientX;py=e.clientY;place();if(moved>9)try{view.setPointerCapture(id);}catch{/* a made-up touch */}});for(const n of ['pointerup','pointercancel'] as const)view.addEventListener(n,e=>{if(e.pointerId===id)id=null;});for(const n of ['pointermove','pointerup','pointercancel'] as const)el.addEventListener(n,e=>e.stopPropagation());
 const fit=()=>{if(on){size();place();draw();names();}};addEventListener('resize',fit);
 return{open,close,get on(){return on;},/** You are there. */reached(){to=null;},dispose(){removeEventListener('resize',fit);el.remove();}};}
