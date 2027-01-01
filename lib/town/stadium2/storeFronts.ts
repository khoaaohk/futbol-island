/**
 * Stadium stores (S2, Dec 10 2026; DARK `&lag_stadium2=1`, lazy chunk): the two stores as SHOP FRONTS with a "Look inside" prompt
 * that opens the item panel (components/stadium2/StorePanel.tsx). Research "Futbol Union Stadium research Dec 10" section 4 option C.
 *
 * stadium-shape (Dec 11 2026, owner: "the stores / virtual shops should be here and not in the plaza"): the shops are BUILT INTO THE
 * EAST FACADE, one in each store bay either side of the Main Entrance (layout.ts s2Stores: store-2 = the north bay a -47..-21 = the
 * Club Shop, store-1 = the south bay a 21..47 = the Matchday Store). The two free-standing forecourt kiosks (and their colliders) are gone.
 *
 * ANCHOR CONTRACT (mountStoreFronts takes a list of StoreFrontMount; contractMounts() derives them from s2Stores, never retyped):
 *  - origin (x, y, z): the middle of the bay's back face (2 cm proud of the recess stone, = s2Stores sign.x/z) at its floor (y = the
 *    stadium's ground height, from the one layout file, never added twice);
 *  - yaw: the LAYOUT-CONTRACT convention (_recovery-nov20/stadium/LAYOUT-CONTRACT.md: yaw 0 looks along -z, yaw -PI/2 along -x): the
 *    shop front faces (sin yaw, 0, -cos yaw) (east bays: yaw PI/2, out of the wall along +x);
 *  - bay: the bay in the front's own frame (local x along the bay, metres from the origin): its width, recess depth, the door
 *    (centre, w, h), the window (x0..x1, h0..h1) and the sign zone (w, h0..h1), all from s2Stores (door / window / sign anchors);
 *  - store: a storeCatalog.json store id ('club-shop' | 'matchday-store').
 *  Every piece stands 2-90 cm out from the origin plane (nothing on the stone itself: no z-fighting), the awning reaches STORE_FRONT.awning
 *  m out (0.7 m past the facade line, over the window only, from 4.6 m down to 4.05 m). The walk-up is the line STORE_FRONT.walk m out from
 *  the bay back along the bay (1 m in from each end): within STORE_REACH of it = "at the store" (the 6 m strip in front of the bay).
 *  Solid for the walker: mount.ts S2_STORE_BOXES = storeFrontBoxes() numbers (each bay's front, STORE_FRONT.solid m deep).
 *
 * COST (research section 5 budget lines "store atlas 1", "programs 0", "transparent area 0"): both fronts are ONE merged mesh, ONE draw,
 * ONE 1024x1024 canvas atlas (4 MB; signs, "Store partner" placards, the window cards and the colour swatches the plain boxes use; the
 * same atlas and cells as the kiosks it replaces: re-laid, nothing new), opaque (no blending), no shadow casting, and NO new shader
 * program: the material is a clone of an opaque textured material the island has ALREADY linked (renderer.properties currentProgram set;
 * same program cache key), found at mount time; if none is found the fallback is a MeshLambertMaterial and the hand-back says so.
 * Work is paced one step per animation frame: atlas paint -> geometry -> texture upload (initTexture) -> shown. Built once per page.
 *
 * The prompt follows lib/graphics/cafePrompt.ts (HUD stack kind 'enter', key STORE_FOCUS_KEY): Town's HUD block calls update().
 * Idle cost: one point-to-segment distance per front per frame; the button is placed only while one is in reach and the stack gave us
 * the slot. Kid-safe: view-only; no link, price or form anywhere (lib/town/stadium2/storeCatalog.ts).
 */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {STORE_CATALOG,PARTNER_LABEL,storeById,type Store} from './storeCatalog';
import {drawBoot,drawJersey,createBallSpinner} from './itemArt';
import {storePanel,storeArt,storeDoor} from './storePanelState';
import {s2Stores,s2Params} from './layout';
import {STADIUM_NIGHT} from '../stadiumNight';
import {shopNightColor} from './nightOutside';
import {boxSpan,createPlaceOutlines,type OutlineTarget,type PlaceOutlines} from './outline';
Object.assign(storeArt,{createBallSpinner,drawBoot,drawJersey});/* the panel reads the art here (storePanelState storeArt) */

export const STORE_FOCUS_KEY='s2store';
/** stadium-shoprooms (mount.ts s2Stores): open the item panel (the room's fallback) / set the fronts' Enter (the walk-in shop room). */
export const openStorePanel=(id:string)=>storePanel.open(id);
export function setStoreEnter(f:((store:string)=>boolean)|null){storeDoor.enter=f;}
/** awning reach / walk-up line / solid depth, metres out from the bay back (the recess is 1.5 m deep) */
export const STORE_FRONT={awning:2.2,walk:2.8,solid:.95} as const;
/** Metres from the walk-up line that count as "at the store". */
export const STORE_REACH=3.2;
/** x1-phone-flow (audit B3, Dec 15: "Enter the Matchday Store" showed on the mid concourse 7.5 m above the door): a front's prompt shows only
 *  to a walker on the door's own level (|feet y - floor| <= STORE_LEVEL m) and on the outside of the bay back (>= -.2 m: never from behind
 *  the facade). The island's Enter prompts are radius-only (no facing rule), so neither is this one. */
export const STORE_LEVEL=1.5;
export function storeSpotOk(m:{x:number;y:number;z:number;yaw:number},x:number,z:number,y?:number){
 return (y==null||Math.abs(y-m.y)<=STORE_LEVEL)&&(x-m.x)*Math.sin(m.yaw)-(z-m.z)*Math.cos(m.yaw)>=-.2;}
/** round4-Q4: the shop atlas's anisotropy (the tilted name boards and the blades are read at a slant from the forecourt; was 1). */
export const STORE_ATLAS_ANISO=4;
/** stadium-entrances (owner Dec 12): the shop signs stand out of the facade. box = the bay board's reach past the facade line; the name
 *  board (w x h, its bottom edge `out` m past the facade, leaning back `tilt` degrees: its face turned up to the follow camera); the
 *  blades (out from the box sign, h tall, bottom at y: all above 5 m, nothing in the walk-up). */
export const STORE_SIGN={box:.22,out:.95,tilt:16,w:9.2,h:2.5,blade:{out:3.4,h:1.05,y:5.25}} as const;/* stadium-entrances2: blades 2.6 x .85 -> 3.4 x 1.05 (phone, walking past: the name was 5-12 px) */
export type StoreBay={width:number;depth:number;door:{x:number;w:number;h:number};window:{x0:number;x1:number;h0:number;h1:number};sign:{w:number;h0:number;h1:number}};
export type StoreFrontMount={store:string;x:number;y:number;z:number;yaw:number;bay:StoreBay;
 /** stadium-concourse: 'kiosk' = a slim shop window flush on the ground ring's wall (this atlas's cards, the same prompt + panel) */kind?:'kiosk'};

/** Which facade bay holds which shop (each keeps the side of its old kiosk: Club Shop north, Matchday Store south). */
export const STORE_BAY_OF:Readonly<Record<string,string>>={'store-2':'club-shop','store-1':'matchday-store'};
/** The anchors: the east facade's store bays (layout.ts s2Stores), in each front's own frame. */
export function contractMounts():StoreFrontMount[]{const P=s2Params();
 return s2Stores().filter(b=>STORE_BAY_OF[b.id]).map(b=>{const th=Math.PI-b.yaw,c=Math.cos(th),s=Math.sin(th),ox=b.sign.x,oz=b.sign.z,floor=b.front.y;
  const lx=(p:{x:number;z:number})=>{const v=(p.x-ox)*c-(p.z-oz)*s;return Math.abs(v)<1e-9?0:+v.toFixed(4);},wx=lx(b.window);
  return {store:STORE_BAY_OF[b.id],x:ox,y:floor,z:oz,yaw:b.yaw,bay:{width:b.sign.w+1,depth:P.store.recess,door:{x:lx(b.door),w:b.door.w,h:b.door.h},
   window:{x0:+(wx-b.window.w/2).toFixed(4),x1:+(wx+b.window.w/2).toFixed(4),h0:+(b.window.y-b.window.h/2-floor).toFixed(4),h1:+(b.window.y+b.window.h/2-floor).toFixed(4)},
   sign:{w:b.sign.w,h0:+(b.sign.y-b.sign.h/2-floor).toFixed(4),h1:+(b.sign.y+b.sign.h/2-floor).toFixed(4)}}};});
}
/** The fronts' solid bodies for the walker (axis-aligned world boxes; mount.ts S2_STORE_BOXES pins these numbers). */
export function storeFrontBoxes(){return contractMounts().map(m=>{const ox=Math.sin(m.yaw),oz=-Math.cos(m.yaw),d=STORE_FRONT.solid,w=m.bay.width-.1;
 const x=m.x+ox*d/2,z=m.z+oz*d/2;return Math.abs(ox)>.5?{x:+x.toFixed(3),z:+z.toFixed(3),w:d,d:w}:{x:+x.toFixed(3),z:+z.toFixed(3),w,d};});}

/** round4-Q8: each front's outline target (outline.ts, the island's "you can go in" outline): the SHOP FRONT only (the bay: window,
 *  door, fascia + box sign, awning, the tilted name board, the two blades), never the stadium wall round it. Frame = buildFront's (origin
 *  the bay back's middle at its floor, turned PI - yaw: local x along the bay, z out). A ring kiosk: its flush window + sign. */
export function storeOutlineTarget(m:StoreFrontMount,i:number):OutlineTarget{
 const B=m.bay,rotY=Math.PI-m.yaw,id=m.store+'#'+i;
 if(m.kind==='kiosk'){const w=B.width/2;return {id,x:m.x,y:m.y,z:m.z,rotY,parts:[boxSpan(-w,w,0,B.sign.h1+.1,0,.14)]};}
 const W=B.width-.1,S=STORE_SIGN,wl=B.depth-.02,sw=B.sign.w,{x0:wx0,x1:wx1,h1:head}=B.window,t=S.tilt*Math.PI/180,by=B.sign.h0-.1,bz=wl+S.out,zb=wl+S.box;
 const parts=[boxSpan(-W/2,W/2,0,B.sign.h1,0,Math.max(zb+.06,.92)),/* the bay: riser, window, door, fascia, the box sign */
  boxSpan(wx0,wx1,head-.6,head+.25,0,STORE_FRONT.awning),/* the awning */
  boxSpan(-S.w/2,S.w/2,by,by+S.h*Math.cos(t)+.12*Math.sin(t),Math.min(zb,bz-S.h*Math.sin(t)),bz+.13)];/* the tilted name board on its brackets */
 for(const sg of [-1,1]){const x=sg*(sw/2-.35);parts.push(boxSpan(x-.07,x+.07,S.blade.y,S.blade.y+S.blade.h+.12,zb,zb+.02+S.blade.out+.08));}/* the blades */
 return {id,x:m.x,y:m.y,z:m.z,rotY,parts};}

// --- the atlas -----------------------------------------------------------------------------------------------------------
const A=1024,SW=32;/* swatch cells across the top row */
const INK='#203a33',CREAM='#f7f3ea';
const BASE_SWATCHES=[INK,CREAM,'#2b4a52'/* window field */,'#c9a066'/* sign frame */,'#e8dfcc'/* plinths */,'#7a8f86'/* stone */,'#33474c'/* partner frame */];
type Rect={x:number;y:number;w:number;h:number};
const storeCol=(i:number)=>i*512;
const SIGN=(i:number):Rect=>({x:storeCol(i),y:40,w:512,h:128});
const PARTNER=(i:number):Rect=>({x:storeCol(i),y:176,w:256,h:128});
/* week-W3: a second card row (k 3, 4: the store's other items) at y 552 (free atlas rows: 552..784) */
const CARD=(i:number,k:number):Rect=>({x:storeCol(i)+(k%3)*170,y:k<3?312:552,w:168,h:232});
/** week-W3 (WEEK-AUDIT-DEC14 A-07: "the same item twice within five panes"): the shop window shows each of the store's items ONCE: its
 *  window picks first, then the rest of its catalogue (5 items: one card each, no repeat; the ring's kiosks keep the window picks) */
export function storeDisplay(s:{window:readonly string[];items:readonly {id:string}[]}):string[]{return [...s.window,...s.items.map(x=>x.id).filter(id=>!s.window.includes(id))].slice(0,5);}

function paintAtlas(stores:readonly Store[]):{canvas:HTMLCanvasElement;swatch:Map<string,number>;jobs:(()=>void)[]}{
 const canvas=document.createElement('canvas');canvas.width=A;canvas.height=A;const g=canvas.getContext('2d')!;
 g.fillStyle=CREAM;g.fillRect(0,0,A,A);
 const swatch=new Map<string,number>(),cols=[...BASE_SWATCHES];for(const s of stores)for(const c of [s.sign.ground,s.sign.ink])if(!cols.includes(c))cols.push(c);
 cols.slice(0,SW).forEach((c,k)=>{g.fillStyle=c;g.fillRect(k*SW,0,SW,SW);swatch.set(c,k);});
 const font=(px:number)=>`800 ${px}px ${getComputedStyle(document.body).getPropertyValue('--font-body').trim()||'Arial'}, Arial, sans-serif`;
 const jobs:(()=>void)[]=[];
 stores.forEach((s,i)=>jobs.push(()=>{
  // the store sign: its own colours, a rounded panel (a different frame shape from the stadium fascia)
  const r=SIGN(i);g.fillStyle=s.sign.ground;g.fillRect(r.x,r.y,r.w,r.h);g.fillStyle=s.sign.ink;g.textAlign='center';g.textBaseline='middle';
  let px=78;g.font=font(px);while(g.measureText(s.name).width>r.w-48&&px>30){px-=4;g.font=font(px);}g.fillText(s.name,r.x+r.w/2,r.y+r.h/2+4);
  // the empty partner placard: an outlined frame, the label, nothing else
  const p=PARTNER(i);g.fillStyle='#e8dfcc';g.fillRect(p.x,p.y,p.w,p.h);g.setLineDash([14,10]);g.lineWidth=6;g.strokeStyle='#33474c';g.strokeRect(p.x+12,p.y+12,p.w-24,p.h-24);g.setLineDash([]);
  g.fillStyle='#33474c';g.font=font(30);g.fillText(PARTNER_LABEL,p.x+p.w/2,p.y+p.h/2+2);
  // the window cards: each item on a cream card with its name
  }));
 stores.forEach((s,i)=>storeDisplay(s).forEach((id,k)=>jobs.push(()=>{const it=s.items.find(x=>x.id===id)!,c=CARD(i,k);g.fillStyle='#fbf7ee';g.fillRect(c.x,c.y,c.w,c.h);
   const art=document.createElement('canvas');art.width=c.w-16;art.height=c.h-64;const ag=art.getContext('2d')!;
   if(it.kind==='jersey')drawJersey(ag,it.asset,art.width,art.height);
   else if(it.kind==='ball'){const sp=createBallSpinner(it.asset,Math.min(art.width,art.height)-12),b=document.createElement('canvas');b.width=b.height=sp.size;sp.draw(b.getContext('2d')!,.7);ag.drawImage(b,(art.width-sp.size)/2,(art.height-sp.size)/2);b.width=b.height=1;}
   else if(it.kind==='boots')drawBoot(ag,it.asset,4,0,art.width-8,art.height);
   g.drawImage(art,c.x+8,c.y+8);art.width=art.height=1;
   g.fillStyle=INK;g.font=font(19);g.textAlign='center';const words=it.name.split(' ');let line='',y=c.y+c.h-38;const lines:string[]=[];
   for(const w of words){const t=line?line+' '+w:w;if(g.measureText(t).width>c.w-14&&line){lines.push(line);line=w;}else line=t;}lines.push(line);
   lines.slice(-2).forEach((l,n)=>g.fillText(l,c.x+c.w/2,y+(lines.length>1?n*21:10)));
  })));
 return {canvas,swatch,jobs};
}

// --- the geometry --------------------------------------------------------------------------------------------------------
function uvTo(geo:T.BufferGeometry,r:Rect){const uv=geo.attributes.uv as T.BufferAttribute;
 for(let i=0;i<uv.count;i++)uv.setXY(i,(r.x+uv.getX(i)*r.w)/A,1-(r.y+(1-uv.getY(i))*r.h)/A);}
function swatchUv(geo:T.BufferGeometry,k:number){const uv=geo.attributes.uv as T.BufferAttribute,u=(k*SW+SW/2)/A,v=1-(SW/2)/A;for(let i=0;i<uv.count;i++)uv.setXY(i,u,v);}

export function buildFront(/* exported for tests/stadium2-dress.cjs (coplanar sweep) */m:StoreFrontMount,s:Store,i:number,swatch:Map<string,number>):T.BufferGeometry[]{
 const B=m.bay,W=B.width-.1/* 5 cm clear of each side wall's accent strip */,parts:T.BufferGeometry[]=[];
 /* local frame: x along the bay, y up from the floor, z out of the wall (z 0 = 2 cm proud of the recess stone). Each box is given by its
    x / y / z RANGES; every face plane below is >= 12 mm from any other same-facing face it overlaps (tests/stadium2-dress.cjs sweep) */
 const box=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,colour:string,rotX=0,pivot?:[number,number])=>{const g=new T.BoxGeometry(x1-x0,y1-y0,z1-z0);swatchUv(g,swatch.get(colour)??0);
  if(rotX&&pivot){g.translate(0,(y1-y0)/2,(z1-z0)/2);g.rotateX(rotX);g.translate((x0+x1)/2,pivot[0],pivot[1]);}else g.translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);parts.push(g);};
 const quad=(w:number,h:number,x:number,y:number,z:number,r:Rect)=>{const g=new T.PlaneGeometry(w,h);uvTo(g,r);g.translate(x,y,z);parts.push(g);};
 const {x0:wx0,x1:wx1,h0:sill,h1:head}=B.window,wm=(wx0+wx1)/2,ww=wx1-wx0,FRONT=.9;
 // 1. THE SHOP WINDOW: the stall riser, a cream sill, the glass field (painted solid: no blending), an ink frame with mullions
 box(wx0,wx1,0,sill,0,.8,INK);// the riser under the window
 box(wx0-.06,wx1+.06,sill,sill+.08,0,FRONT+.02,CREAM);// the sill (the display shelf)
 box(wx0+.02,wx1-.02,sill+.06,head,.025,.065,'#2b4a52');// the window field
 const show=storeDisplay(s),len=s.window.length,n=Math.min(show.length,Math.max(len,Math.round(ww/3.3)))/* week-W3: each item once (was the window's 3 repeated to fill the width) */,pitch=ww/n;
 for(const x of [wx0+.06,wx1-.06])box(x-.06,x+.06,sill+.08,head,FRONT-.12,FRONT,INK);// the frame's end posts
 box(wx0,wx1,head-.1,head,FRONT-.12,FRONT,INK);// the head
 for(let k=1;k<n;k++){const x=wx0+k*pitch;box(x-.05,x+.05,sill+.08,head-.1,FRONT-.1,FRONT,INK);}// the mullions, one between each pair of cards
 // 2. THE DISPLAY: a plinth per card on the sill, the item card standing on it behind the glazing line
 /* night-D (NIGHT-C: "the 5 items are too small to tell apart at the game camera"): the cards take the window's full height (a low
    plinth, the card up to 0.15 m under the head) and 60 % of the pitch (was 1.5 m capped / 50 %): ~1.5x the size, the same 5 items */
 const PL=.3,cw=Math.min(pitch*.6,(head-.15-(sill+PL+.05))*168/232),ch=cw*232/168;
 for(let k=0;k<n;k++){const x=wx0+(k+.5)*pitch;box(x-cw/2-.15,x+cw/2+.15,sill+.08,sill+PL,.1,.6,'#e8dfcc');quad(cw,ch,x,sill+PL+.05+ch/2,.35,CARD(i,k));}
 // 3. THE DOOR (closed; the panel is the way in): an ink leaf with a glass light, cream jambs + head, a handle
 {const d=B.door,h=d.h;box(d.x-d.w/2,d.x+d.w/2,0,h,.02,.1,'#33474c');box(d.x-d.w/2+.3,d.x+d.w/2-.3,h*.45,h-.3,.1,.13,'#2b4a52');
  for(const sg of [-1,1])box(sg<0?d.x-d.w/2-.15:d.x+d.w/2,sg<0?d.x-d.w/2:d.x+d.w/2+.15,0,h,0,.3,CREAM);
  box(d.x-d.w/2-.15,d.x+d.w/2+.15,h,h+.15,0,.3,CREAM);const hx=d.x+Math.sign(wm-d.x)*(d.w/2-.25);box(hx-.04,hx+.04,1,1.3,.1,.16,CREAM);
  // the empty "Store partner" placard over the door, on the fascia band
  box(d.x-.8,d.x+.8,4.45,5.15,.45,.51,'#33474c');quad(1.3,.65,d.x,4.8,.53,PARTNER(i));}/* round4-Q4 (T6): the placard cell's own 2:1 (was 1.4 x .6: 17 % wide) */
 // 4. THE FASCIA BAND (the store's own colour) across the bay between the window head and the sign
 box(-W/2,W/2,head,B.sign.h0,0,.45,s.sign.ground);
 // 5. THE SIGN across the bay in the sign zone: a gold-wood frame, the board in the store's colour, the painted name panel centred
 /* stadium-entrances (owner Dec 12: "for the club shop and matchday signs, can we have them protrude out more. it's hard to see"): the
    sign was a flat board 1.1 m BACK in the recess (seen edge-on from the high camera, hidden by the recess walls from along the forecourt).
    Now (signTris pins the count; the same atlas cell SIGN(i), the same swatches: 0 textures / materials / programs, no collider: all >= 5 m up):
    a) the bay's board is a BOX SIGN reaching past the facade line (STORE_SIGN.box), b) the name on a big TILTED board in front of it
    (STORE_SIGN.tilt: its face turned up toward the follow camera; on two ink brackets), c) a double-sided BLADE at each end of the bay
    standing out across the walk (the name on both faces), readable walking along the forecourt either way. */
 {const sw=B.sign.w,S=STORE_SIGN,wl=B.depth-.02/* the facade line in this frame (z 0 = 2 cm proud of the recess stone) */;
  box(-sw/2-.1,sw/2+.1,B.sign.h0,B.sign.h1,.04,wl+S.box,'#c9a066');box(-sw/2,sw/2,B.sign.h0+.1,B.sign.h1-.1,.06,wl+S.box+.06,s.sign.ground);
  // the tilted name board: pivots on its bottom edge S.out past the facade, leaning back S.tilt (face up), a thin ink rim behind the name
  const by=B.sign.h0-.1,bz=wl+S.out,bw=S.w,bh=S.h,tilt=-S.tilt*Math.PI/180,sn=Math.sin(-tilt);
  box(-bw/2,bw/2,0,bh,0,.12,s.sign.ground,tilt,[by,bz]);
  {const g=new T.PlaneGeometry(bw-.3,(bw-.3)/4);uvTo(g,SIGN(i));g.translate(0,bh/2,.135);g.rotateX(tilt);g.translate(0,by,bz);parts.push(g);}
  for(const x of [-bw/2+.6,bw/2-.6]){box(x-.08,x+.08,by,by+.16,wl+S.box,bz+.02,INK);box(x-.08,x+.08,by+bh-.5,by+bh-.34,wl+S.box,bz-(bh-.42)*sn+.02,INK);}
  // the blades: at each end of the bay, standing out of the box sign across the walk, the name on both faces
  for(const sg of [-1,1]){const x=sg*(sw/2-.35),z0=wl+S.box+.02,z1=z0+S.blade.out,y0=S.blade.y,y1=y0+S.blade.h;
   box(x-.06,x+.06,y0,y1,z0,z1,s.sign.ground);box(x-.05,x+.05,y1,y1+.12,z0-.02,z1+.08,INK);/* the hanging bar */
   for(const f of [-1,1]){const tw=S.blade.out-.2,g=new T.PlaneGeometry(tw,tw/4);uvTo(g,SIGN(i));g.rotateY(f*Math.PI/2);g.translate(x+f*.075,(y0+y1)/2,(z0+z1)/2);parts.push(g);}}}
 // 6. THE AWNING over the window: stripes in the store's colour and cream sloping out and down from the band, each with a valance
 {const rise=.55,reach=STORE_FRONT.awning-.45,slope=Math.atan2(rise,reach),L=Math.hypot(rise,reach),na=Math.max(5,Math.round(ww/1.65)),aw=(ww-.04)/na,top=head+.2;/* 2 cm in from the frame's end posts (their side faces) */
  for(let k=0;k<na;k++){const x0=wx0+.02+k*aw,c=k%2?CREAM:s.sign.ground;box(x0,x0+aw,0,.05,0,L,c,slope,[top,.45]);box(x0,x0+aw,top-rise-.25,top-rise,STORE_FRONT.awning-.04,STORE_FRONT.awning,c);}}
 // place in the world
 const mat=new T.Matrix4().makeRotationY(Math.PI-m.yaw).setPosition(m.x,m.y,m.z);/* local +z (the front) -> (sin yaw, 0, -cos yaw) */
 for(const p of parts)p.applyMatrix4(mat);
 return parts;
}

/** stadium-concourse: a SLIM shop window flush on the ground ring's outer wall (<= 0.12 m proud): the store's window cards on a glass
 *  field, an ink frame, a sill, the store's sign over it. Same atlas, same mesh (0 draws). KIOSK_TRIS in concourse.ts pins its count. */
export function buildKiosk(m:StoreFrontMount,s:Store,i:number,swatch:Map<string,number>):T.BufferGeometry[]{
 const B=m.bay,parts:T.BufferGeometry[]=[],{x0,x1,h0,h1}=B.window,w=x1-x0,len=s.window.length;
 const quad=(qw:number,qh:number,x:number,y:number,z:number,r:Rect|null,colour?:string)=>{const g=new T.PlaneGeometry(qw,qh);if(r)uvTo(g,r);else swatchUv(g,swatch.get(colour!)??0);g.translate(x,y,z);parts.push(g);};
 const box=(bx0:number,bx1:number,y0:number,y1:number,z0:number,z1:number,colour:string)=>{const g=new T.BoxGeometry(bx1-bx0,y1-y0,z1-z0);swatchUv(g,swatch.get(colour)??0);g.translate((bx0+bx1)/2,(y0+y1)/2,(z0+z1)/2);parts.push(g);};
 quad(w+.3,h1-h0+.3,(x0+x1)/2,(h0+h1)/2,.02,null,INK);// the frame
 quad(w,h1-h0,(x0+x1)/2,(h0+h1)/2,.04,null,'#2b4a52');// the glass field (painted solid)
 const cw=Math.min(.9,w/len-.15),ch=cw*232/168;for(let k=0;k<len;k++)quad(cw,ch,x0+(k+.5)*w/len,h0+.12+ch/2,.07,CARD(i,k));
 box(x0-.1,x1+.1,h0-.08,h0,0,.12,CREAM);// the sill
 quad(B.width,.15,0,h0/2,.02,null,s.sign.ground);// a kick plate in the store's colour
 const sw=B.sign.w,sh=B.sign.h1-B.sign.h0;quad(sw+.2,sh+.2,0,(B.sign.h0+B.sign.h1)/2,.02,null,s.sign.ground);{const kw=Math.min(sw,sh*4);quad(kw,kw/4,0,(B.sign.h0+B.sign.h1)/2,.04,SIGN(i));}/* round4-Q4 (T6): the cell's 4:1 kept (a short zone narrows the name, never squashes it) */
 const mat=new T.Matrix4().makeRotationY(Math.PI-m.yaw).setPosition(m.x,m.y,m.z);for(const p of parts)p.applyMatrix4(mat);
 return parts;}

/** An opaque textured material the island has ALREADY linked (same program cache key for a clone), or null. */
export function linkedTexturedMaterial(scene:T.Object3D,renderer:T.WebGLRenderer):T.Material|null{
 let best:T.Material|null=null;
 const props=(renderer as unknown as {properties:{get(o:object):{currentProgram?:unknown}}}).properties;
 scene.traverse(o=>{if(best)return;const mesh=o as T.Mesh;if(!mesh.isMesh||(mesh as unknown as T.InstancedMesh).isInstancedMesh||(mesh as unknown as T.SkinnedMesh).isSkinnedMesh||Array.isArray(mesh.material)||mesh.morphTargetInfluences)return;
  const m=mesh.material as T.MeshStandardMaterial&T.MeshLambertMaterial;if(!m||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial)||m.type!=='MeshStandardMaterial'&&m.type!=='MeshLambertMaterial')return;
  if(!m.map||m.vertexColors||m.transparent||m.alphaTest>0||m.alphaMap||m.normalMap||m.bumpMap||m.emissiveMap||m.aoMap||m.lightMap||m.envMap||(m as T.MeshStandardMaterial).roughnessMap||(m as T.MeshStandardMaterial).metalnessMap||m.displacementMap||m.side!==T.FrontSide||m.flatShading||m.wireframe)return;
  if(mesh.geometry.attributes.color||mesh.geometry.attributes.uv1||mesh.geometry.morphAttributes.position)return;
  // a plain island material only: no shader patch of its own (the ocean / sponsor / ground patches hide, fade or tint by region)
  if(m.onBeforeCompile!==T.Material.prototype.onBeforeCompile||m.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey||m.defines&&Object.keys(m.defines).some(k=>k!=='STANDARD'))return;/* MeshStandardMaterial's own define is STANDARD */
  if(!props.get(m).currentProgram)return;// not linked yet: a clone would compile
  best=m;});
 return best;
}

export type StoreFrontsUpdate={x:number;z:number;/** x1 (B3): the walker's feet y (Town's groundY); a prompt shows only on its own level (STORE_LEVEL) */y?:number;onFoot:boolean;canEnter:boolean;focusKey:string|null;camera:T.Camera;width:number;height:number;
 ui:<E extends HTMLElement>(selector:string)=>E|null|undefined;place:(el:HTMLElement,x:number,y:number)=>void;hide:(el:HTMLElement,hidden:boolean)=>void};

export function mountStoreFronts(opts:{scene:T.Object3D;renderer:T.WebGLRenderer;mounts:readonly StoreFrontMount[];onOpen?:()=>void;/** stadium-concourse: the kiosk windows draw only while this is true (the ring is in view) */extraOn?:()=>boolean}){
 const {scene,renderer}=opts,mounts=opts.mounts.filter(m=>storeById(m.store));let baseIdx=-1,extraShown=true;
 /* stadium-shape: the walk-up is a LINE along the bay (STORE_FRONT.walk m out, 1 m in from each end; the bays are 26 m wide): world ends
    a -> b; the button's anchor is the nearest point of the window line (1 m out, 2.4 m up) */
 const spots=mounts.map(m=>{const th=Math.PI-m.yaw,c=Math.cos(th),s=Math.sin(th),at=(lx:number,lz:number)=>[m.x+lx*c+lz*s,m.z-lx*s+lz*c] as const,h=m.bay.width/2-1;
  const [ax,az]=at(-h,STORE_FRONT.walk),[bx,bz]=at(h,STORE_FRONT.walk),[wx,wz]=at(-h,1),[vx,vz]=at(h,1);return {m,ax,az,dx:bx-ax,dz:bz-az,wx,wz,wdx:vx-wx,wdz:vz-wz,ay:m.y+2.4,t:0};});
 const lineD2=(sp:typeof spots[number],x:number,z:number)=>{const l2=sp.dx*sp.dx+sp.dz*sp.dz,t=Math.max(0,Math.min(1,((x-sp.ax)*sp.dx+(z-sp.az)*sp.dz)/(l2||1)));sp.t=t;return (x-sp.ax-t*sp.dx)**2+(z-sp.az-t*sp.dz)**2;};
 let jobs:(()=>void)[]|null=null,atlas:HTMLCanvasElement|null=null,tries=0,timer:ReturnType<typeof setTimeout>|0=0,sourceName='',mesh:T.Mesh|null=null,map:T.CanvasTexture|null=null,material:T.Material|null=null,gone=false,raf=0,step=0,fallback=false;
 let nightAt=-1,stores:Store[]=[],swatch=new Map<string,number>(),geo:T.BufferGeometry|null=null,near:typeof spots[number]|null=null,goEl:HTMLButtonElement|null=null;
 const timings:Record<string,number>={};
 const anchor=new T.Vector3(),R2=STORE_REACH*STORE_REACH;
 /* round4-Q8: the shop fronts' outline (outline.ts): one target per front, nothing built until one is first shown */
 const targets=mounts.map(storeOutlineTarget);let outlines:PlaceOutlines|null=null;
 const unsub=storePanel.subscribe(()=>{if(storePanel.get())opts.onOpen?.();});
 // paced preparation: one step per animation frame (research 0.9 rule 2: uploads and first-use draws spread over calm frames)
 const tick=()=>{raf=0;if(gone)return;const t0=performance.now();
  if(step===0){if(!jobs){stores=STORE_CATALOG.stores.filter(s=>mounts.some(m=>m.store===s.id));const a=paintAtlas(stores);swatch=a.swatch;jobs=a.jobs;atlas=a.canvas;}
   const job=jobs.shift();if(job){job();timings['paint'+jobs.length]=+(performance.now()-t0).toFixed(1);raf=requestAnimationFrame(tick);return;}/* one sign / card per frame */
   map=new T.CanvasTexture(atlas!);map.colorSpace=T.SRGBColorSpace;map.anisotropy=STORE_ATLAS_ANISO;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.name='s2-store-atlas';}
  else if(step===1){const parts:T.BufferGeometry[]=[];for(const m of mounts){if(m.kind)continue;const i=stores.findIndex(s=>s.id===m.store);parts.push(...buildFront(m,stores[i],i,swatch));}
   baseIdx=parts.reduce((a,g)=>a+(g.index?g.index.count:g.attributes.position.count),0);/* stadium-concourse: the kiosk windows come after the fronts (drawRange) */
   for(const m of mounts){if(m.kind!=='kiosk')continue;const i=stores.findIndex(s=>s.id===m.store);parts.push(...buildKiosk(m,stores[i],i,swatch));}
   geo=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());geo.computeBoundingSphere();}
  else if(step===2){const src=linkedTexturedMaterial(scene,renderer);
   // the island links its ground chunks after frame 0: wait for one (1 s apart, <= 60 tries) rather than compile a program of our own
   if(!src&&tries<60){tries++;timer=setTimeout(()=>{timer=0;if(!gone)raf=requestAnimationFrame(tick);},1000);return;}
   if(src){const c=src.clone() as T.MeshStandardMaterial;c.map=map;map!.colorSpace=(src as T.MeshStandardMaterial).map!.colorSpace;sourceName=(src as T.MeshStandardMaterial).map!.name||src.type;c.color.set('#ffffff');
    if('emissive' in c)(c as T.MeshStandardMaterial).emissive.set('#000000');c.name='s2-store-fronts';material=c;}
   else{fallback=true;material=new T.MeshLambertMaterial({map});material.name='s2-store-fronts-fallback';}
   renderer.initTexture(map!);}
  else if(step===3){mesh=new T.Mesh(geo!,material!);mesh.name='s2-store-fronts';mesh.castShadow=false;mesh.receiveShadow=false;mesh.matrixAutoUpdate=false;mesh.updateMatrix();scene.add(mesh);mesh.updateMatrixWorld(true);}
  timings['step'+step]=+(performance.now()-t0).toFixed(1);step++;if(step<=3)raf=requestAnimationFrame(tick);};
 raf=requestAnimationFrame(tick);
 const api={
  get ready(){return !!mesh;},
  get near(){return near?.m.store??null;},
  /** Harness / hand-back numbers: triangles, draws, the atlas, whether the program had to be new. */
  counts(){const tris=geo?(geo.index?geo.index.count:geo.attributes.position.count)/3:0;return {fronts:mounts.length,triangles:tris,draws:mesh?1:0,atlas:map?A+'x'+A:null,fallback,tries,material:material?.type??null,source:sourceName,timings:{...timings}};},
  update(c:StoreFrontsUpdate):{key:string;distance:number}|null{
   if(!mesh){return null;}
   if(STADIUM_NIGHT.value!==nightAt){nightAt=STADIUM_NIGHT.value;const col=(material as T.MeshStandardMaterial|null)?.color;if(col){const [r,g,b]=shopNightColor(nightAt);col.setRGB(r,g,b);}}
   if(opts.extraOn){const on=opts.extraOn();if(on!==extraShown&&geo&&baseIdx>=0){extraShown=on;geo.setDrawRange(0,on?Infinity:baseIdx);}}
   near=null;let best=R2;
   let nt=0;if(c.onFoot&&c.canEnter&&!storePanel.get())for(const s of spots){if(!storeSpotOk(s.m,c.x,c.z,c.y))continue;const d2=lineD2(s,c.x,c.z);if(d2<best){best=d2;near=s;nt=s.t;}}
   /* stadium-fix2: the button lives in the store HUD's own root on <body> (mount.ts s2Stores), outside the game UI that c.ui searches:
      c.ui never found it, so the prompt never showed. Look it up on the document (kept while connected). */
   const el=goEl&&goEl.isConnected?goEl:(goEl=c.ui<HTMLButtonElement>('[data-s2store-go]')??document.querySelector<HTMLButtonElement>('[data-s2store-go]'));
   if(el){let hidden=!(near&&c.focusKey===STORE_FOCUS_KEY)||!!storeDoor.inside||performance.now()-(storeDoor.askedAt??-1e9)<4000/* stadium-fix8: the prompt floated inside the shop room: this pass ran once between the Enter tap and the swap, then the island paused with it shown */;
    if(!hidden&&near){anchor.set(near.wx+nt*near.wdx,near.ay,near.wz+nt*near.wdz).project(c.camera);hidden=anchor.z< -1||anchor.z>1;
     if(!hidden){const word=storeDoor.enter?'Enter':'Look inside';/* stadium-shoprooms: the walk-in shop room's door when the rooms are on */
      if(el.dataset.s2storeGo!==near.m.store||el.textContent!==word){el.dataset.s2storeGo=near.m.store;el.textContent=word;el.setAttribute('aria-label',word+' the '+storeById(near.m.store)!.name);}
      c.place(el,T.MathUtils.clamp((anchor.x+1)*c.width/2,75,c.width-75),T.MathUtils.clamp((1-anchor.y)*c.height/2,90,c.height-160));}}
    c.hide(el,hidden);}
   /* round4-Q8: the outline: the front in reach (its prompt) in gold, the one pointed at (desktop) in warm white (Town's building rule) */
   {const live=c.onFoot&&c.canEnter&&!storePanel.get()&&!storeDoor.inside;if(!outlines&&(live||near))outlines=createPlaceOutlines(scene,renderer.domElement,targets);
    outlines?.update({near:near?targets[spots.indexOf(near)].id:null,x:c.x,z:c.z,camera:c.camera,canHover:live,allow:t=>extraShown||mounts[targets.indexOf(t)].kind!=='kiosk',kind:t=>mounts[targets.indexOf(t)].kind==='kiosk'?'kiosk':'building'});}
   return near?{key:STORE_FOCUS_KEY,distance:Math.sqrt(best)}:null;
  },
  /** round4-Q8: the outline handle (probes: hover / built) */get outlines(){return outlines;},
  dispose(){gone=true;storeDoor.enter=null;/* AUDIT20-FIX (Dec 20): the fronts are let go by distance (mount.ts s2Stores, S2_RELEASE_M) after a map trip / train: the
    prompt lives in its own HUD root on <body> and stayed shown wherever the player went; hide it with the fronts */if(goEl){goEl.hidden=true;}goEl=null;near=null;outlines?.dispose();outlines=null;if(raf)cancelAnimationFrame(raf);if(timer)clearTimeout(timer);unsub();storePanel.close();mesh?.removeFromParent();geo?.dispose();map?.dispose();material?.dispose();mesh=null;geo=null;map=null;},
 };
 return api;
}
export type StoreFronts=ReturnType<typeof mountStoreFronts>;
