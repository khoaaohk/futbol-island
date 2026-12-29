import * as T from 'three';
import {airOf,comicOn,comicChunks} from './comicLook';
import {COMIC_LIGHT_PRESETS} from './islandLighting';
import {VENDING_MACHINES,VENDING_SIZE,type VendingMachine} from '../town/vendingCatalog';

/**
 * Vending machines under the comic look (`?look=comic`; owner Nov 29 2026: "we need to also take a look at the vending machines and
 * convert over to comic style"). Everything here is used ONLY when the look is on: with it off the machines, their close-up and the
 * item pictures are built exactly as before (tests/comic-vending.cjs, tests/comic-inert.cjs).
 *
 * - `comicCabinetExtras`: the cabinet as a designed street object, appended to the machine's ONE merged mesh (same material, same
 *   draw): canopy lip with a lit strip under it, a lit header sign on free-standing machines (three shapes, by data), kick plate with
 *   rivets, feet, and on each side a panel frame, vents, rivets and our own football decal. Flat details are single quads.
 * - `comicBayExtras`: the close-up's inside (built only while a machine is open): lit back panel in two flat tones, a spot of light
 *   per bay, lit strips under the header and each shelf, a little stand under each product.
 * - `VC`: the painted face's comic palette (price cards, flip-sign header, retro display) shared by the canvas painters in
 *   vendingMachines.ts; components/VendingFace.module.css `[data-look=comic]` mirrors it for the in-use HTML face.
 * - `comicBallOverlay` / `comicInk`: item pictures as drawn objects. Balls keep their baked picture (true colours) and get a painted
 *   shade band, a hard highlight and an ink line; flat art (books, packs) gets an ink line and a band.
 * Unlit parts sample a white swatch of the machine atlas (`VC_ATLAS.glow`): the machine material shows printed texels unlit and makes
 * them glow at night (machineNightGlow.ts), so the lit strips and the sign need no light and no second material.
 */
export const vendingComic=():boolean=>comicOn();
export const VC_INK='#231a2e';
/** Free block of the 1024² machine atlas (right of the three drink menus' glass, x 768–1024, y 872–1024). */
export const VC_ATLAS={glowPaint:[772,1004,16,16],glow:[778,1010,4,4],signShop:[772,876,248,56],signDrinks:[772,940,248,56]} as const;
export const VC={ink:VC_INK,frame:'#2b2238',glass0:'#fff1cf',glass1:'#f3d6a4',rail:'#3b3357',railTop:'#fff3d6',name:'#fff6e0',card:'#fffaf0',cardShade:'#e9dcc6',
 coin:'#f6b72c',coinRim:'#b8791a',price:'#231a2e',flip:'#fff6e0',flipShade:'#eadfc8',gold:'#ffcf4a',goldShade:'#f0b530',goldInk:'#5a2a00',
 led:'#0f1f17',ledEdge:'#231a2e',ledText:'#7cf29a',ledSub:'#b6f5c6',metal:'#d9d6ea',metalShade:'#aaa5cc',brass:'#f6b72c',tray:'#17121f',flap:'#8d86b3',flapLight:'#b9b3d8',
 backTop:'#fff1cf',backLow:'#f3d6a4',sideShade:'#d9b78d',sideLight:'#f6dfb6',slab:'#d9d6ea',strip:'#fff6d8',spot:'#fff8e0',on:'#3fd07f',onInk:'#0d3a22'} as const;
export type VendingHeaderShape='none'|'board'|'arch'|'crown';
/** Machines standing under a shop canopy, against a wall or inside a station keep a low top (no header sign). */
const LOW_TOP=new Set(['plaza','drinksplaza','caykonbini','drinkscay','summit','drinksummit','stadium','drinkstadium']);
const SHAPES:VendingHeaderShape[]=['board','arch','crown'];
export function vendingHeaderShape(m:VendingMachine):VendingHeaderShape{
 if(LOW_TOP.has(m.id)||m.station||m.drinks)return 'none';
 const i=VENDING_MACHINES.filter(x=>!LOW_TOP.has(x.id)&&!x.station&&!x.drinks).findIndex(x=>x.id===m.id);return SHAPES[Math.max(0,i)%3];
}
type Ctx=CanvasRenderingContext2D;
const rr=(c:Ctx,x:number,y:number,w:number,h:number,r:number)=>{c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);};
/** The comic cells of the machine atlas: the white swatch and the two header signs (cream board, ink text; tinted by vertex colour). */
export function paintComicAtlas(c:Ctx){
 const [gx,gy,gw,gh]=VC_ATLAS.glowPaint;c.save();c.fillStyle='#ffffff';c.fillRect(gx,gy,gw,gh);
 const sign=(r:readonly number[],text:string,sub:string)=>{const [x,y,w,h]=r;c.fillStyle='#ffffff';c.fillRect(x,y,w,h);c.strokeStyle=VC_INK;c.lineWidth=4;c.strokeRect(x+3,y+3,w-6,h-6);
  // a little ball at each end, the name between: the island's painted-sign style (flat field, ink, one accent)
  for(const bx of [x+26,x+w-26]){c.fillStyle='#ffffff';c.strokeStyle=VC_INK;c.lineWidth=3;c.beginPath();c.arc(bx,y+h/2,13,0,Math.PI*2);c.fill();c.stroke();c.fillStyle=VC_INK;c.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*2/5;c.lineTo(bx+Math.cos(a)*6,y+h/2+Math.sin(a)*6);}c.closePath();c.fill();}
  c.fillStyle=VC_INK;c.textAlign='center';c.textBaseline='middle';c.font='900 26px system-ui,sans-serif';c.fillText(text,x+w/2,y+h/2-(sub?6:0),w-90);if(sub){c.font='800 12px system-ui,sans-serif';c.fillText(sub,x+w/2,y+h-13,w-90);}};
 sign(VC_ATLAS.signShop,'ISLAND SHOP','BALLS · BOOKS · RIDES');sign(VC_ATLAS.signDrinks,'DRINKS','のみもの');c.restore();
}
/** `add(geometry,colour,unlit?)` paints and UV-maps one part into the machine's merged mesh; `quad` places an atlas rect. */
export type VcAdd=(g:T.BufferGeometry,color:string,unlit?:boolean)=>void;
export type VcQuad=(g:T.BufferGeometry,rect:readonly number[],color:string)=>void;
const box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
/** A flat detail on a cabinet side (x = ±): a quad in the y/z plane facing outward, `lift` proud of the panel. */
const sideQuad=(side:number,zw:number,yh:number,y:number,z:number,lift:number)=>new T.PlaneGeometry(zw,yh).rotateY(side*Math.PI/2).translate(side*(VENDING_SIZE.w/2+lift),y,z);
const sideDisc=(side:number,r:number,seg:number,y:number,z:number,lift:number,turn=0)=>new T.CircleGeometry(r,seg,turn).rotateY(side*Math.PI/2).translate(side*(VENDING_SIZE.w/2+lift),y,z);
export function comicCabinetExtras(m:VendingMachine,add:VcAdd,quad:VcQuad){
 const {w,d,h}=VENDING_SIZE,front=d/2,dark=new T.Color(m.color).multiplyScalar(.62).getStyle(),deep=new T.Color(m.color).multiplyScalar(.4).getStyle(),cream='#fff6e0';
 // Canopy lip over the face (above the face's top edge, so nothing covers the in-use HTML face), a lit strip under it, two brackets.
 add(box(w+.08,.036,.2,0,h-.092,front+.06),dark);add(box(w-.12,.012,.05,0,h-.116,front+.1),VC.strip,true);
 for(const s of [-1,1])add(box(.03,.07,.1,s*(w/2+.012),h-.14,front+.02),dark);
 // Kick plate with two rivets, and four feet.
 add(box(w*.72,.05,.014,0,.12,front+.014),deep);for(const s of [-1,1])add(box(.02,.02,.006,s*w*.3,.12,front+.024),cream);
 for(const sx of [-1,1])for(const sz of [-1,1])add(box(.14,.05,.14,sx*(w/2-.055),.025,sz*(d/2-.055)),VC_INK);
 // Sides: a panel frame, vents low down, rivets, and a football decal over two stripes. Single quads 6-10 mm proud.
 for(const s of [-1,1]){
  const zh=d/2-.1;
  add(sideQuad(s,d-.2,.02,1.82,0,.006),dark);add(sideQuad(s,d-.2,.02,.34,0,.006),dark);for(const z of [-zh,zh])add(sideQuad(s,.02,1.5,1.08,z,.006),dark);
  for(let i=0;i<4;i++)add(sideQuad(s,.34,.024,.46+i*.052,0,.006),deep);
  for(const y of [.4,1.76])for(const z of [-zh+.06,zh-.06])add(sideQuad(s,.024,.024,y,z,.008),cream);
  add(sideQuad(s,d-.26,.05,1.0,0,.006),m.light);add(sideQuad(s,d-.26,.03,.93,0,.006),cream);
  add(sideDisc(s,.2,16,1.36,0,.006),VC_INK);add(sideDisc(s,.178,16,1.36,0,.008),cream);add(sideDisc(s,.062,5,1.36,0,.01,Math.PI/2),VC_INK);
  for(let i=0;i<5;i++){const a=Math.PI/2+i*Math.PI*2/5;add(sideDisc(s,.04,5,1.36+Math.sin(a)*.135,Math.cos(a)*.135,.01,a+Math.PI),VC_INK);}
 }
 // Header sign on free-standing machines: a lit board in an ink frame on two posts; `arch` and `crown` add a pediment with a ball.
 const shape=vendingHeaderShape(m);if(shape==='none')return;
 const sy=h+.15,sz=front-.2,sw=.84,sh=sw*56/248;
 add(box(sw+.05,sh+.05,.07,0,sy,sz),m.ink);for(const s of [-1,1])add(box(.04,.07,.04,s*.3,h+.035,sz),VC_INK);
 quad(new T.PlaneGeometry(sw,sh).translate(0,sy,sz+.037),m.drinks?VC_ATLAS.signDrinks:VC_ATLAS.signShop,new T.Color('#ffffff').lerp(new T.Color(m.light),.55).getStyle());
 const top=sy+sh/2+.025,ball=(y:number)=>{add(new T.CircleGeometry(.075,12).translate(0,y,sz+.037),cream);add(new T.CircleGeometry(.03,5,Math.PI/2).translate(0,y,sz+.039),VC_INK);};
 if(shape==='arch'){add(new T.CylinderGeometry(.24,.24,.07,12,1,false,Math.PI/2,Math.PI).rotateX(Math.PI/2).translate(0,top,sz),m.color);ball(top+.1);}
 else if(shape==='crown'){add(box(.5,.07,.07,0,top+.035,sz),m.color);add(box(.26,.16,.07,0,top+.15,sz),m.color);add(box(.3,.03,.08,0,top+.245,sz),dark);ball(top+.15);}
}
/** The close-up's inside. `X`,`Y` map face fractions to machine-local metres; rows = the two shelf-line fractions and their tops. */
export function comicBayExtras(o:{add:VcAdd;x0:number;x1:number;zBack:number;zFront:number;rows:{top:number;floor:number}[];cols:number[];stands?:{x:number;y:number;z:number;w:number}[];light:string;backLow:string;spot:string}){
 const {add,x0,x1,zBack,zFront}=o,bw=x1-x0,cx=(x0+x1)/2;
 for(const r of o.rows){const hgt=r.top-r.floor;
  // the lower third of each bay's back panel a tone darker (two flat tones), a soft spot of light behind each product, a lit strip under the bay's ceiling
  add(new T.PlaneGeometry(bw,hgt*.3).translate(cx,r.floor+hgt*.15,zBack+.002),o.backLow,true);
  for(const x of o.cols){add(new T.CircleGeometry(1,18).scale(bw*.095,hgt*.3,1).translate(x,r.floor+hgt*.5,zBack+.004),o.spot,true);}
  add(box(bw-.04,.012,.03,cx,r.top-.008,zFront-.05),VC.strip,true);
 }
 for(const s of o.stands??[]){add(new T.CylinderGeometry(s.w*.5,s.w*.56,.014,14).translate(s.x,s.y+.007,s.z),o.light);add(new T.CylinderGeometry(s.w*.58,s.w*.58,.004,14).translate(s.x,s.y+.002,s.z),VC_INK);}
}
/** Soft warm pools the machines throw on the pavement at Sunset / Night (comicProps.glowSpot: the island's one instanced pool draw). */
export function vendingGlowSpots():{x:number;y:number;z:number;floor:number;r:number}[]{
 return VENDING_MACHINES.filter(m=>!m.station).map(m=>{const fx=Math.sin(m.yaw),fz=Math.cos(m.yaw);return {x:+(m.x+fx*1.25).toFixed(2),y:m.y+1.5,z:+(m.z+fz*1.25).toFixed(2),floor:m.y+.035,r:1.7};});
}
/** The glass as a hand-drawn highlight: two soft diagonal bands with a hard edge (64×64 tile for the close-up's pane). */
export function paintComicGlassTile(g:Ctx){
 g.clearRect(0,0,64,64);const band=(a:number,b:number,alpha:number)=>{g.fillStyle=`rgba(255,255,255,${alpha})`;g.beginPath();g.moveTo(a,0);g.lineTo(b,0);g.lineTo(b-16,64);g.lineTo(a-16,64);g.fill();};
 band(22,31,.13);band(34,37,.09);
}
/** Debug counters for tests/comic-vending.cjs: how many item pictures went through each comic path this page load. */
export const VENDING_COMIC_STATS={previews:0,costumes:0,balls:0,art:0};
if(typeof window!=='undefined'&&typeof process!=='undefined'&&process.env.NODE_ENV!=='production'){try{(window as unknown as {__fiVendComic?:typeof VENDING_COMIC_STATS}).__fiVendComic=VENDING_COMIC_STATS;}catch{}}
/**
 * Item pictures (scooters, bikes, mopeds, flight gear, animal costumes) rendered through the look's OWN shading path: the snapshot
 * renderer draws them with the look's shader chunks (band shading, shade wash), the look's day light and its tone curve (AgX), so an
 * item on the shelf is lit and coloured like the same item on the island. No ink pass here (the snapshot keeps its alpha); the face
 * inks the cut-out. `render` swaps the chunks in around the one render call and restores them, as the island renderer does.
 */
export function comicPreview(renderer:T.WebGLRenderer,scene:T.Scene){
 const D=COMIC_LIGHT_PRESETS.day,hemi=new T.HemisphereLight(D.upper,D.lower,D.hemi),sun=new T.DirectionalLight(D.sun,D.direct);sun.position.set(-3,5,4);scene.add(hemi,sun);
 const table=T.ShaderChunk as unknown as Record<string,string>;
 return {hemi,sun,render(camera:T.Camera):boolean{
  const p=comicChunks(table),tone=renderer.toneMapping;if(!p){renderer.render(scene,camera);return false;}
  airOf(scene);const keep:Record<string,string>={};for(const k of Object.keys(p)){keep[k]=table[k];table[k]=(p as Record<string,string>)[k];}
  renderer.toneMapping=T.AgXToneMapping;try{renderer.render(scene,camera);}finally{for(const k of Object.keys(keep))table[k]=keep[k];renderer.toneMapping=tone;}return true;}};
}
/** A ball's baked picture as a drawn ball: shade band (lower right, hard edge), a hard highlight and an ink line. The lit part of the
 *  ball is untouched, so its colours are the ones the player's ball has. `d` = ball diameter, (cx,cy) its centre, canvas pixels. */
export function comicBallOverlay(c:Ctx,cx:number,cy:number,d:number){
 const r=d/2;c.save();c.globalCompositeOperation='source-atop';
 c.beginPath();c.arc(cx,cy,r+1,0,Math.PI*2);c.arc(cx-r*.2,cy-r*.24,r*1.02,0,Math.PI*2,true);c.fillStyle='rgba(74,58,128,.34)';c.fill('evenodd');
 c.beginPath();c.ellipse(cx-r*.42,cy-r*.5,r*.2,r*.11,-.7,0,Math.PI*2);c.fillStyle='rgba(255,255,255,.62)';c.fill();
 c.beginPath();c.arc(cx,cy,r-Math.max(.5,d*.012),0,Math.PI*2);c.strokeStyle='rgba(35,26,46,.9)';c.lineWidth=Math.max(1.2,d*.035);c.stroke();c.restore();// the ink stays inside the ball's own silhouette (source-atop)
}
/** The overlay on a ball cell drawn at 0,0 (`w` × `h` px): the ball is found from the picture itself (the solid pixels of its upper
 *  part; the soft contact shadow below is ignored), so the band and the ink line sit exactly on it whatever the cell's margins. */
export function comicBallOnCell(g:Ctx,w:number,h:number){
 let l=w,r=-1,t=h;try{const hh=Math.max(1,Math.floor(h*.6)),px=g.getImageData(0,0,w,hh).data;for(let y=0;y<hh;y++)for(let x=0;x<w;x++)if(px[(y*w+x)*4+3]>200){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;}}catch{r=-1;}
 if(r<l){l=2;r=w-3;t=2;}const d=r-l+1;comicBallOverlay(g,(l+r+1)/2,t+d/2,d);
}
/** Ink a cut-out picture's silhouette in place (canvas `src` → returns a new canvas): eight offset copies in ink under the picture. */
export function comicInk(src:HTMLCanvasElement|HTMLImageElement,w:number,h:number,px=2):HTMLCanvasElement{
 const out=document.createElement('canvas');out.width=w;out.height=h;const c=out.getContext('2d')!,tint=document.createElement('canvas');tint.width=w;tint.height=h;const t=tint.getContext('2d')!;
 t.drawImage(src,0,0,w,h);t.globalCompositeOperation='source-in';t.fillStyle=VC_INK;t.fillRect(0,0,w,h);
 c.globalAlpha=.9;for(let i=0;i<8;i++){const a=i*Math.PI/4;c.drawImage(tint,Math.cos(a)*px,Math.sin(a)*px);}c.globalAlpha=1;c.drawImage(src,0,0,w,h);tint.width=tint.height=1;return out;
}
