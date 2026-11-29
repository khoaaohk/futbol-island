/**
 * Comic look: in-world labels and balloons (Nov 29 2026, coverage audit batch B). Only with `?look=comic`: every caller checks
 * `comicPlates()` and keeps its old drawing otherwise, so the look off is exactly as before.
 *
 * Plates (name tags, friend tags, status / hint chips): a cream caption plate, a soft hand-drawn ink outline, a hard ink offset shadow
 * (a print shadow, not a blurred grey one), dark ink lettering in the island's sign face, and a colour tab with a small mark for the
 * kind: neighbour (ball), coach (whistle), shopkeeper (awning), island helper (cap), friend (heart, the friend's ring colour). A
 * friend is told apart by the mark as well as the colour.
 * Balloons (chatter, emote lines, traffic, truck protests, friend bump words): white fill, an ink outline with a slight wobble, a tail
 * at the bottom centre pointing down at the speaker (every caller anchors its sprite above the head). Tones only where the code already
 * tells them apart: 'speech' (banter, emote lines, the conductor), 'thought' (the townsfolk's near / idle thoughts: a cloud with
 * two puffs), 'shout' (a crashed driver: a spiky burst), 'whisper' (dashed; no caller has whispers yet).
 * Every drawing goes into the caller's existing canvas, at its existing size, with its existing text layout: no new texture, no new
 * draw, nothing per frame (callers redraw only when the words change, as before).
 * Pure canvas 2D: tests/comic-labels.cjs runs these against a recording context.
 */
import {comicOn,urlSearch} from './comicLook';

export const PLATE_INK='#231a2e',PLATE_PAPER='#fff7e6',BALLOON_FILL='#ffffff',PLATE_SHADOW='rgba(35,26,46,.3)',PLATE_SUB='#5a4766';
/** The island's in-world sign face (comicFacadesDress / comicBeachDress lettering): never IslandBrush (AGENTS.md). */
export const plateFont=(px:number,weight=800,italic=false)=>`${italic?'italic ':''}${weight} ${px}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`;
/** The look's switch for labels (one place, so tests and callers agree). */
let platesFlag:boolean|null=null;
/** `&labels=0` keeps the old labels under the look (before / after in one build, like `&facades=0`). */
export const comicPlates=():boolean=>{if(!comicOn())return false;if(platesFlag===null){try{platesFlag=new URLSearchParams(urlSearch()).get('labels')!=='0';}catch{platesFlag=true;}}return platesFlag;};
/** Solid plates (owner, Nov 29 2026: "hard to read when you can see through the things in the back. make that solid"). The ink pass
 *  reads the picture's depth, and a sprite that does not write depth lets the ink lines of whatever stands behind it (a fence, a
 *  bunting wire) be drawn across its paper. With the comic plates on, a tag / balloon sprite writes depth where its drawing is
 *  solid (alpha test at half of its current opacity, so a fading sprite keeps its shape and the soft drop shadow never counts).
 *  Call once per sprite at creation; nothing happens with the plates off. */
export function solidPlate<S extends {material:any;onBeforeRender:any}>(sprite:S):S{
 if(!comicPlates())return sprite;const m=sprite.material;m.depthWrite=true;m.alphaTest=.5;
 /* A tag drawn over everything (depthTest off: the townspeople's name tags) writes NO depth in WebGL, so the ink of a pole behind it
    still crossed its paper (owner's phone shot, Nov 29 2026). Same picture, but through an always-pass depth test, which does write. */
 if(m.depthTest===false){m.depthTest=true;m.depthFunc=1/* THREE.AlwaysDepth */;}
 sprite.onBeforeRender=()=>{const a=Math.max(.01,.5*(m.opacity??1));if(m.alphaTest!==a)m.alphaTest=a;};return sprite;}

export type TagKind='neighbour'|'coach'|'shop'|'helper'|'friend';
export type TagMark='ball'|'whistle'|'awning'|'cap'|'heart';
export const TAG_KIND:Record<TagKind,{tab:string;mark:TagMark}>={
 neighbour:{tab:'#f0a43a',mark:'ball'},
 coach:{tab:'#e0584b',mark:'whistle'},
 shop:{tab:'#3f8ed6',mark:'awning'},
 helper:{tab:'#4fae6a',mark:'cap'},
 friend:{tab:'#9a6be0',mark:'heart'},
};
/** A townsperson's kind from the free-text role (npcDialogues.ts `role`). */
export function npcKind(role:string):Exclude<TagKind,'friend'>{
 const r=(role||'').toLowerCase();
 if(/coach|captain|organiser|organizer|trainer|referee|skills club/.test(r))return 'coach';
 if(/shop|owner|vendor|seller|barista|baker|chef|cook|kitchen|stall|market|café|cafe|kiosk|bento|lunch crew/.test(r))return 'shop';
 if(/ranger|guide|attendant|lifeguard|keeper|skipper|crew|hand|volunteer|conductor|staff|warden|groundsman/.test(r))return 'helper';
 return 'neighbour';
}

type G=CanvasRenderingContext2D;
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;};
type Pt=[number,number];
/** Points round a rounded rectangle, clockwise from the top-left corner's end, about every `step` px. */
function rrPoints(x:number,y:number,w:number,h:number,r:number,step=22):Pt[]{
 r=Math.max(2,Math.min(r,w/2,h/2));const out:Pt[]=[];
 const edge=(ax:number,ay:number,bx:number,by:number)=>{const n=Math.max(1,Math.round(Math.hypot(bx-ax,by-ay)/step));for(let i=0;i<n;i++)out.push([ax+(bx-ax)*i/n,ay+(by-ay)*i/n]);};
 const arc=(cx:number,cy:number,a0:number)=>{for(let i=0;i<6;i++){const a=a0+i*Math.PI/12;out.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}};
 edge(x+r,y,x+w-r,y);arc(x+w-r,y+r,-Math.PI/2);edge(x+w,y+r,x+w,y+h-r);arc(x+w-r,y+h-r,0);edge(x+w-r,y+h,x+r,y+h);arc(x+r,y+h-r,Math.PI/2);edge(x,y+h-r,x,y+r);arc(x+r,y+r,Math.PI);
 return out;
}
/** Hand-drawn wobble: each point moved along its outward normal by a smooth, seeded low-frequency wave (amp px). */
function wobble(p:Pt[],amp:number,seed:number):Pt[]{
 const n=p.length,a=seed*6.283,b=seed*17.1;
 return p.map((q,i)=>{const pr=p[(i+n-1)%n],nx=p[(i+1)%n],tx=nx[0]-pr[0],ty=nx[1]-pr[1],l=Math.hypot(tx,ty)||1,t=i/n*6.283;
  const o=amp*(Math.sin(t*3+a)*.6+Math.sin(t*7+b)*.4);return [q[0]+ty/l*o,q[1]-tx/l*o] as Pt;});
}
/** A closed smooth path through the points (midpoint quadratics). */
function smooth(g:G,p:Pt[]){const n=p.length;g.beginPath();const m=(i:number):Pt=>{const a=p[i%n],b=p[(i+1)%n];return [(a[0]+b[0])/2,(a[1]+b[1])/2];};
 const s=m(n-1);g.moveTo(s[0],s[1]);for(let i=0;i<n;i++){const c=p[i],e=m(i);g.quadraticCurveTo(c[0],c[1],e[0],e[1]);}g.closePath();}
/** Straight closed polygon (bursts). */
function poly(g:G,p:Pt[]){g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();}

/** Draws `shapes` as one comic object: hard offset shadow, ink outline (outer half only), fill. Each shape is a path builder. */
function inked(g:G,shapes:((g:G)=>void)[],fill:string,ink:number,shadow:number,dash?:number[]){
 g.save();g.lineJoin='round';g.lineCap='round';
 if(shadow>0){g.translate(0,shadow);g.fillStyle=PLATE_SHADOW;for(const s of shapes){s(g);g.fill();}g.lineWidth=ink*2;g.strokeStyle=PLATE_SHADOW;for(const s of shapes){s(g);g.stroke();}g.translate(0,-shadow);}
 g.strokeStyle=PLATE_INK;g.lineWidth=ink*2;if(dash)g.setLineDash(dash.map(d=>d));for(const s of shapes){s(g);g.stroke();}if(dash)g.setLineDash([]);
 g.fillStyle=fill;for(const s of shapes){s(g);g.fill();}
 g.restore();
}

export type BalloonTone='speech'|'thought'|'shout'|'whisper';
export type Box={x:number;y:number;w:number;h:number};
/** Shape points for a tone (exported for tests: shout has spikes, thought scallops, speech / whisper a smooth body). */
export function balloonOutline(box:Box,tone:BalloonTone,seed:number):{pts:Pt[];kind:'smooth'|'burst'|'cloud'}{
 const {x,y,w,h}=box;
 if(tone==='shout'){const base=rrPoints(x,y,w,h,h*.45,12),out:Pt[]=[],m=base.length,spike=Math.min(18,h*.24);
  // every other point pushed out along the outline's normal: an even zig-zag of spikes the same length all round
  base.forEach((q,i)=>{const pr=base[(i+m-1)%m],nx=base[(i+1)%m],tx=nx[0]-pr[0],ty=nx[1]-pr[1],l=Math.hypot(tx,ty)||1,k=i%2?0:spike*(.7+.6*hash(seed+':'+i));
   out.push([q[0]+ty/l*k,q[1]-tx/l*k]);});return {pts:out,kind:'burst'};}
 if(tone==='thought')return {pts:rrPoints(x,y,w,h,h*.5,Math.max(40,h*.62)),kind:'cloud'};
 return {pts:wobble(rrPoints(x,y,w,h,Math.min(30,h*.42)),1.6,seed),kind:'smooth'};
}
/**
 * A comic balloon in `box` (the text area's card, as the caller sized it), tail from the bottom centre down `tail` px. The caller
 * draws its own text afterwards in PLATE_INK (same lines, same wrapping, same max width as before).
 */
export function drawBalloon(g:G,box:Box,tone:BalloonTone,text:string,tail=16,ink=3,shadow=4){
 const seed=hash(text),{pts,kind}=balloonOutline(box,tone,seed),cx=box.x+box.w/2,by=box.y+box.h;
 const body=(c:G)=>{if(kind==='smooth')smooth(c,pts);else if(kind==='burst')poly(c,pts);else{const n=pts.length;c.beginPath();
  for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],ex=(a[0]+b[0])/2,ey=(a[1]+b[1])/2,tx=b[0]-a[0],ty=b[1]-a[1],l=Math.hypot(tx,ty)||1,bulge=Math.max(4,Math.min(14,box.h*.22,box.y-2,l*.45));
   if(!i)c.moveTo(a[0],a[1]);c.quadraticCurveTo(ex+ty/l*bulge*2,ey-tx/l*bulge*2,b[0],b[1]);}c.closePath();}};
 const shapes:((c:G)=>void)[]=[body];
 if(tone==='thought'){const r1=Math.max(5,tail*.4),r2=Math.max(3,tail*.24);
  shapes.push(c=>{c.beginPath();c.arc(cx-tail*.2,by+r1*.9,r1,0,Math.PI*2);},c=>{c.beginPath();c.arc(cx-tail*.55,by+r1*2+r2,r2,0,Math.PI*2);});}
 else{const tw=Math.max(8,tail*.75),lean=tone==='shout'?0:tail*.25;
  shapes.push(c=>{c.beginPath();c.moveTo(cx-tw,by-ink*2-2);c.quadraticCurveTo(cx-tw*.2,by+tail*.4,cx+lean,by+tail);c.quadraticCurveTo(cx+tw*.3,by+tail*.3,cx+tw,by-ink*2-2);c.closePath();});}
 inked(g,shapes,BALLOON_FILL,ink,shadow,tone==='whisper'?[10,8]:undefined);
}

/** The small mark in a tag's tab (white with ink lines), centred at (x, y), size s (px). */
function mark(g:G,m:TagMark,x:number,y:number,s:number){
 g.save();g.translate(x,y);g.lineJoin='round';g.lineCap='round';g.lineWidth=Math.max(2,s*.12);g.strokeStyle=PLATE_INK;g.fillStyle='#ffffff';
 if(m==='ball'){g.beginPath();g.arc(0,0,s*.5,0,Math.PI*2);g.fill();g.stroke();g.fillStyle=PLATE_INK;g.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*2/5;g.lineTo(Math.cos(a)*s*.2,Math.sin(a)*s*.2);}g.closePath();g.fill();}
 else if(m==='whistle'){g.beginPath();g.arc(-s*.12,s*.1,s*.34,0,Math.PI*2);g.fill();g.stroke();g.beginPath();g.rect(-s*.1,-s*.24,s*.62,s*.26);g.fill();g.stroke();g.fillStyle=PLATE_INK;g.beginPath();g.arc(-s*.12,s*.1,s*.1,0,Math.PI*2);g.fill();}
 else if(m==='awning'){g.beginPath();g.moveTo(-s*.5,-s*.1);g.lineTo(-s*.38,-s*.45);g.lineTo(s*.38,-s*.45);g.lineTo(s*.5,-s*.1);g.closePath();g.fill();g.stroke();g.beginPath();g.rect(-s*.4,-s*.1,s*.8,s*.55);g.fill();g.stroke();g.beginPath();g.moveTo(-s*.12,s*.45);g.lineTo(-s*.12,s*.12);g.lineTo(s*.12,s*.12);g.lineTo(s*.12,s*.45);g.stroke();}
 else if(m==='cap'){g.beginPath();g.moveTo(-s*.42,s*.1);g.quadraticCurveTo(-s*.42,-s*.42,0,-s*.42);g.quadraticCurveTo(s*.42,-s*.42,s*.42,s*.1);g.closePath();g.fill();g.stroke();g.beginPath();g.moveTo(-s*.42,s*.1);g.lineTo(s*.62,s*.1);g.lineTo(s*.5,s*.26);g.lineTo(-s*.42,s*.24);g.closePath();g.fill();g.stroke();}
 else{g.beginPath();g.moveTo(0,s*.42);g.bezierCurveTo(-s*.6,0,-s*.42,-s*.5,0,-s*.2);g.bezierCurveTo(s*.42,-s*.5,s*.6,0,0,s*.42);g.closePath();g.fill();g.stroke();}
 g.restore();
}

export type TagSpec={name:string;status?:string;kind:TagKind;tab?:string;namePx:number;statusPx?:number;/** plate box in the canvas */box:Box;/** shrink the plate to the words (centred in `box`) */fit?:boolean};
/**
 * A caption plate: hard shadow, ink outline, cream plate, the kind's colour tab with its mark at the left, the name in ink (and the
 * status under it, smaller, in a softer ink). Returns the name's letter height in canvas px (tests: legibility).
 */
export function drawTag(g:G,t:TagSpec):number{
 if(t.fit){g.font=plateFont(t.namePx);let tw=g.measureText(t.name).width;if(t.status){g.font=plateFont(t.statusPx??Math.round(t.namePx*.58),800);tw=Math.max(tw,g.measureText(t.status).width);}
  const fw=Math.max(Math.min(300,t.box.w),Math.min(t.box.w,tw+Math.round(t.box.h*.62)+56));t={...t,box:{...t.box,x:t.box.x+(t.box.w-fw)/2,w:fw}};}
 const {x,y,w,h}=t.box,r=Math.min(24,h*.3),seed=hash(t.name),pts=wobble(rrPoints(x,y,w,h,r),1.2,seed),tab=Math.round(h*.62),style=TAG_KIND[t.kind],ink=Math.max(2.5,h*.035);
 const plate=(c:G)=>smooth(c,pts);
 inked(g,[plate],PLATE_PAPER,ink,Math.max(4,h*.06));
 g.save();plate(g);g.clip();g.fillStyle=t.tab??style.tab;g.fillRect(x-4,y-4,tab+4,h+8);g.strokeStyle=PLATE_INK;g.lineWidth=ink;g.beginPath();g.moveTo(x+tab,y-4);g.lineTo(x+tab,y+h+4);g.stroke();g.restore();
 mark(g,style.mark,x+tab/2,y+h/2,Math.min(tab*.62,h*.42));
 const cx=x+tab+(w-tab)/2,max=w-tab-28;g.textAlign='center';g.textBaseline='middle';g.fillStyle=PLATE_INK;
 if(t.status){g.font=plateFont(t.namePx);g.fillText(t.name,cx,y+h*.36,max);g.fillStyle=PLATE_SUB;g.font=plateFont(t.statusPx??Math.round(t.namePx*.58),800);g.fillText(t.status,cx,y+h*.74,max);}
 else{g.font=plateFont(t.namePx);g.fillText(t.name,cx,y+h/2+2,max);}
 return t.namePx*.72;// cap height of the face, about .72 em
}
/** A small one-line chip (status lines, door hints): cream plate, ink outline and text; no tab. */
export function drawChip(g:G,box:Box,text:string,px:number){
 const seed=hash(text),pts=wobble(rrPoints(box.x,box.y,box.w,box.h,box.h*.42),.8,seed);
 inked(g,[c=>smooth(c,pts)],PLATE_PAPER,2.5,3);
 g.fillStyle=PLATE_INK;g.font=plateFont(px,700);g.textAlign='center';g.textBaseline='middle';g.fillText(text,box.x+box.w/2,box.y+box.h/2+1,box.w-20);
}
/**
 * An emoji as a die-cut sticker (white border, thin ink rim, hard shadow) instead of the soft blurred shadow. No disc behind it
 * (owner, Oct 22 2026: "remove the round background"). Drawn once per emote into the caller's cached canvas.
 */
export function drawSticker(g:G,size:number,glyph:string,px:number){
 if(typeof document==='undefined')return;const c=document.createElement('canvas');c.width=c.height=size;const s=c.getContext('2d');if(!s)return;
 s.font=`${px}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;s.textAlign='center';s.textBaseline='middle';s.fillText(glyph,size/2,size/2+4);
 const sil=(col:string)=>{const k=document.createElement('canvas');k.width=k.height=size;const q=k.getContext('2d');if(!q)return k;q.drawImage(c,0,0);q.globalCompositeOperation='source-in';q.fillStyle=col;q.fillRect(0,0,size,size);return k;};
 const ink=sil(PLATE_INK),white=sil('#ffffff'),shadowC=sil(PLATE_SHADOW),ring=(img:HTMLCanvasElement,r:number,dy=0)=>{for(let i=0;i<16;i++){const a=i*Math.PI/8;g.drawImage(img,Math.cos(a)*r,Math.sin(a)*r+dy);}};
 g.clearRect(0,0,size,size);ring(shadowC,5,4);ring(ink,5.5);ring(white,3.5);g.drawImage(c,0,0);
}
/** Pop-in for a balloon (scale overshoot), 1 when reduced motion is on or after `dur` s. */
export function popScale(age:number,reduced:boolean,dur=.22){if(reduced||age>=dur)return 1;const t=Math.max(0,age/dur),c1=1.70158,u=t-1;return Math.max(.01,1+(c1+1)*u*u*u+c1*u*u);}

/**
 * The JOB marker (comic look), into jobBadges.ts's one 256 x 128 canvas: a small sign hanging from a red pin on two cords, a gold
 * plank (the highlight language's "can enter" gold, comicHighlight.ts HI_STYLE.enter), ink outline and hard shadow, a cream coin
 * with a star (jobs pay coins), JOB in ink. Every badge is the same sign (owner, Sep 30 2026: a dimmed "done today" badge looked different;
 * a running job's badge hides), so there are no further states to draw.
 */
export const JOB_PIN={board:{x:44,y:40,w:168,h:70},gold:'#ffd257',pin:[128,14] as const};
export function drawJobPin(g:G){
 const {x,y,w,h}=JOB_PIN.board,[px,py]=JOB_PIN.pin,tab=58;
 g.clearRect(0,0,256,128);g.save();g.lineCap='round';g.lineJoin='round';
 // cords from the pin to the board's top corners (ink, drawn first so the board covers their ends)
 g.strokeStyle=PLATE_INK;g.lineWidth=3.2;g.beginPath();g.moveTo(x+26,y+4);g.lineTo(px,py);g.lineTo(x+w-26,y+4);g.stroke();
 const pts=wobble(rrPoints(x,y,w,h,14,16),1,.37),board=(c:G)=>smooth(c,pts);
 // gold plank (findable from across a street, like the island's yellow signs), ink lettering, a cream coin at the left
 inked(g,[board],JOB_PIN.gold,3.4,5);
 g.save();board(g);g.clip();g.fillStyle='#f0b93a';g.fillRect(x-4,y+h-14,w+8,18);g.fillStyle='rgba(255,255,255,.55)';g.fillRect(x+10,y+6,w-20,5);g.restore();// the plank's shade step + a light edge
 const cx=x+tab/2+2,cy=y+h/2;g.fillStyle=PLATE_PAPER;g.strokeStyle=PLATE_INK;g.lineWidth=3.2;g.beginPath();g.arc(cx,cy,20,0,Math.PI*2);g.fill();g.stroke();
 g.fillStyle=PLATE_INK;g.font=plateFont(26,900);g.textAlign='center';g.textBaseline='middle';g.fillText('★',cx,cy+1);// a coin with a star: jobs pay coins
 // pin head (gold, ink rim, a white glint)
 g.fillStyle='#e0584b';g.beginPath();g.arc(px,py,8,0,Math.PI*2);g.fill();g.stroke();g.fillStyle='#ffffff';g.beginPath();g.arc(px-2.5,py-2.5,2.2,0,Math.PI*2);g.fill();
 g.fillStyle=PLATE_INK;g.font=plateFont(44,900);g.textAlign='center';g.textBaseline='middle';g.fillText('JOB',x+tab+(w-tab)/2-2,y+h/2+2,w-tab-10);
 g.restore();
}

/**
 * One cell of the job boards' label atlas (comic look, jobScene.ts labelAtlas): a timber-framed cork board with ONE pinned cream card
 * (a slight tilt, a curled bottom corner, a pin in the job's colour), the title and the role in ink. Same cell, same UVs as before.
 */
export function drawJobCard(g:G,x:number,y:number,w:number,h:number,title:string,role:string,color:string,seed:string){
 const k=hash(seed);g.save();
 g.fillStyle='#6b4a32';g.fillRect(x,y,w,h);g.fillStyle='#c79a62';g.fillRect(x+9,y+9,w-18,h-18);// timber frame, cork
 g.fillStyle='rgba(90,60,30,.35)';for(let i=0;i<70;i++){const a=hash(seed+'c'+i),b=hash(seed+'d'+i);g.fillRect(x+12+a*(w-24),y+12+b*(h-24),2,2);}
 g.strokeStyle=PLATE_INK;g.lineWidth=3;g.strokeRect(x+9,y+9,w-18,h-18);
 // the card
 const cw=w-56,ch=h-30,ccx=x+w/2,ccy=y+h/2+1,tilt=(k-.5)*.035;g.translate(ccx,ccy);g.rotate(tilt);
 const l=-cw/2,t=-ch/2,curl=18;
 g.fillStyle=PLATE_SHADOW;g.beginPath();g.moveTo(l+4,t+5);g.lineTo(l+cw+4,t+5);g.lineTo(l+cw+4,t+ch+5-curl);g.lineTo(l+cw+4-curl,t+ch+5);g.lineTo(l+4,t+ch+5);g.closePath();g.fill();
 g.fillStyle=PLATE_PAPER;g.strokeStyle=PLATE_INK;g.lineWidth=2.6;g.beginPath();g.moveTo(l,t);g.lineTo(l+cw,t);g.lineTo(l+cw,t+ch-curl);g.lineTo(l+cw-curl,t+ch);g.lineTo(l,t+ch);g.closePath();g.fill();g.stroke();
 g.fillStyle='#e9d6b0';g.beginPath();g.moveTo(l+cw,t+ch-curl);g.lineTo(l+cw-curl,t+ch-curl+3);g.lineTo(l+cw-curl,t+ch);g.closePath();g.fill();g.stroke();// the curl
 g.fillStyle=color;g.fillRect(l+1.5,t+1.5,cw-3,13);g.beginPath();g.moveTo(l,t+15);g.lineTo(l+cw,t+15);g.stroke();
 g.fillStyle=PLATE_INK;g.textAlign='center';g.textBaseline='middle';g.font=plateFont(20,700,true);g.fillText(role,0,t+31,cw-30);
 g.font=plateFont(42,900);g.fillText(title,0,t+ch*.66,cw-30);
 g.fillStyle=color;g.beginPath();g.arc(0,t+7,7,0,Math.PI*2);g.fill();g.stroke();g.fillStyle='#ffffff';g.beginPath();g.arc(-2,t+5,2,0,Math.PI*2);g.fill();
 g.restore();
}
