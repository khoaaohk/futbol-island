/**
 * The stadium bowl's INTERIOR under the comic look (`?look=comic`, Nov 29 2026; coverage audit batch F, rows 6 and 24; `&stadium=0`
 * = the bowl as shipped, for before / after). Owner's rulings: everything custom with football identity and our own names; muted
 * per-structure colours, one main (the club's teal, the gate sign's #244d49 family) + one accent (the gate's gold), neutral concrete
 * and steel. Drip FC marks, sponsor boards and the screen's content are untouched; no collider, walk surface or seat moves.
 *
 * What is here (pure data + two painted kits, stadium-local: origin on the centre spot, y above the stadium's own ground):
 *  - seats: the same benches, back strips and per-seat back tops as the shipped strips, as ONE painted kit: blocks of related teal
 *    tones, a tone per seat on the tops, and lettering in the seating (DRIP FC west, FUT | BOL either side of the gate, ISLAND north,
 *    gold diagonals south). No hidden faces, so fewer triangles than the shipped boxes; out of the shadow pass.
 *  - dressing: step nosings and row numbers on every stair aisle, block letters (on the concourse floor and on a sign at the back
 *    rail), EXIT portals at the back stairs, toe boards + mid rails + fan banners on the concourse rail, the NORTH BANK board, the
 *    stand-end name panels, ad-board caps and stays (the faces are the sponsors': untouched), dugout seats and HOME / AWAY fascias,
 *    the players' tunnel, floodlight mast plinths / ladder hoops / platforms / lamp grids, and the big screen's FRAME (cheeks, cap,
 *    speaker stacks, a catwalk with the ISLAND VISION name plate and bracing; nothing over either face).
 *  - roof trusses: boxes the roof mesh takes itself (stadiumWorld.ts), so they fade with the roof.
 * Heat: everything joins the stadium's own two paint batches (0 draws, 0 materials, 0 textures); the lettering is painted quads from
 * a 5 x 5 block font, not an atlas. Small dressing does not cast. Nothing animates.
 */
import {comicOn,urlSearch} from '../graphics/comicLook';
import {PaintSoup,type Kit} from './comicProps';
import {STANDS,ROWS,ROW_DEPTH,RISE,TREAD_RISE,CONCOURSE_HEIGHT as CONCOURSE_W,SEAT_DEPTH,SEAT_TOP,SEAT_PITCH,AISLE_WIDTH,STAIR_WIDTH,ROOF as ROOF_W,SCREEN as SCREEN_W,MASTS,
 standBack,standSpans,spanSeats,stadiumSponsorLayout,type StandDef,type StandId} from './stadiumSeats';
import {STADIUM} from './westParkLayout';
import {STADIUM_BASE} from './westElevation';
import {STADIUM_PITCH_Y} from './venues';
import {DUGOUTS} from './stadiumNpcs';
import {SCREEN_FRAME} from './stadiumFeed';

let flag:boolean|null=null;
/** The bowl's comic dressing is on: the look is on and `&stadium=0` was not asked for. */
export function stadiumComicOn():boolean{if(!comicOn())return false;if(flag===null){try{flag=new URLSearchParams(urlSearch()).get('stadium')!=='0';}catch{flag=true;}}return flag;}

/** One main colour + one accent; neutral concrete and steel. */
export const BOWL_PAINT={teal:'#2f6b63',tealL:'#3b7a70',tealD:'#27594f',deep:'#244d49',gold:'#d9bd5c',goldD:'#b59a55',cream:'#efe6cf',steel:'#cfc9b8',steelD:'#9aa29c',iron:'#3f4650',ink:'#2c2433',concrete:'#cdbf9f',
 seat:'#4f9186',seatL:'#5fa093',seatD:'#43857b',away:'#c9705c',awayL:'#e3a48c',navy:'#34506b'} as const;
const C=BOWL_PAINT,B=STADIUM_BASE,CONC=CONCOURSE_W-B,PY=STADIUM_PITCH_Y;
/** Our own names for the four stands, the blocks (one letter per stair aisle, round the bowl) and the fans' banners. */
export const STAND_NAMES:Record<StandId,string>={west:'TIDE STAND',east:'GATE STAND',north:'NORTH BANK',south:'SCREEN END'};
export const BLOCK_LETTERS='ABCDEFGHKLMNPR';
export const FAN_BANNERS=['ISLAND BORN','UP THE DRIP','PLAY FAIR','WE GO AGAIN','NORTH BANK','SEA WALL','TIDE END','PASS AND MOVE','ONE MORE GOAL','HEADS UP'] as const;
/** The lettering in the seating: text, its centre along the stand (reading metres, left to right from the pitch) and a pixel's width. */
export const SEAT_WORDS:Record<StandId,readonly {text:string;at:number;px:number}[]>={west:[{text:'DRIP FC',at:0,px:2.4}],east:[{text:'FUT',at:-29.5,px:2.4},{text:'BOL',at:29.5,px:2.4}],north:[{text:'ISLAND',at:0,px:1.8}],south:[]};

/** 5 x 5 block font: five rows top to bottom, bit 16 = the left pixel. */
export const FONT:Record<string,readonly number[]>={A:[14,17,31,17,17],B:[30,17,30,17,30],C:[15,16,16,16,15],D:[30,17,17,17,30],E:[31,16,30,16,31],F:[31,16,30,16,16],G:[15,16,19,17,15],H:[17,17,31,17,17],
 I:[31,4,4,4,31],K:[17,18,28,18,17],L:[16,16,16,16,31],M:[17,27,21,17,17],N:[17,25,21,19,17],O:[14,17,17,17,14],P:[30,17,30,16,16],R:[30,17,30,18,17],S:[15,16,14,1,30],T:[31,4,4,4,4],U:[17,17,17,17,14],
 V:[17,17,17,10,4],W:[17,17,21,27,17],X:[17,10,4,10,17],Y:[17,10,4,4,4],'0':[14,19,21,25,14],'1':[4,12,4,4,14],'2':[30,1,14,16,31],'3':[30,1,14,1,30],'4':[18,18,31,2,2],'5':[31,16,30,1,30],'6':[14,16,30,17,14],
 '7':[31,1,2,4,4],'8':[14,17,14,17,14],'9':[14,17,15,1,14],' ':[0,0,0,0,0]};
/** A text as pixel columns (each a 5-bit mask, bit 0 = the top row): 5 per letter, 1 between letters, 2 for a space. */
export function textColumns(text:string):number[]{const out:number[]=[];
 for(const ch of text){if(out.length)out.push(0);if(ch===' '){out.push(0);continue;}const g=FONT[ch]??FONT.O;for(let c=0;c<5;c++){let m=0;for(let r=0;r<5;r++)if(g[r]&(16>>c))m|=1<<r;out.push(m);}}
 return out;}

type V3=number[];
const hash=(a:number,b:number,c:number)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s);};
/** Stand-local (depth out from the centre, along) to stadium-local [x, z]. */
const at=(s:StandDef,d:number,a:number):[number,number]=>s.axis==='x'?[d*s.out,a]:[a,d*s.out];
const alongDir=(s:StandDef):[number,number]=>s.axis==='x'?[0,1]:[1,0];
const outDir=(s:StandDef):[number,number]=>s.axis==='x'?[s.out,0]:[0,s.out];
/** Reading direction along the stand as the pitch sees it: +1 when the text runs with `along`. */
export const readDir=(s:StandDef)=>s.axis==='x'?s.out:-s.out;
const shade=(hex:string,f:number)=>{const n=parseInt(hex.slice(1),16),q=(v:number)=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,'0');return '#'+q(n>>16&255)+q(n>>8&255)+q(n&255);};

const wordCols=new Map<string,number[]>();
/** The paint of the seat at (row, along) in block k of a stand: lettering first, then the stand's pattern, then the block's tone. */
export function seatColour(s:StandDef,row:number,a:number,k:number):string{
 const u=a*readDir(s),g=Math.floor((ROWS-1-row)/2);
 for(const w of SEAT_WORDS[s.id]){let cols=wordCols.get(w.text);if(!cols)wordCols.set(w.text,cols=textColumns(w.text));
  const c=Math.floor((u-w.at)/w.px+cols.length/2);if(c>=0&&c<cols.length&&cols[c]>>g&1)return C.cream;}
 if(s.id==='south'){if(row===ROWS-1)return C.cream;if(((Math.floor(a/1.8)+row)%6+6)%6===0)return C.gold;}
 if(s.id==='north'&&row===ROWS-1)return C.gold;
 return [C.seat,C.seatL,C.seatD][(k+(s.axis==='x'?0:1))%3];
}
/** Runs of equally painted seats along a span of a row: [first seat, last seat, paint]. */
export function seatRuns(s:StandDef,row:number,a0:number,a1:number,k:number){const {n,start}=spanSeats(a0,a1),runs:[number,number,string][]=[];
 for(let i=0;i<n;i++){const c=seatColour(s,row,start+i*SEAT_PITCH,k),last=runs[runs.length-1];if(last&&last[2]===c)last[1]=i;else runs.push([i,i,c]);}
 return {n,start,runs};}

/** Painted block text: centre o, T = the reader's right, U = the text's up (unit vectors), u = a pixel; faces away from `inside`. */
function text(P:PaintSoup,str:string,o:V3,T:V3,U:V3,u:number,col:string,inside:V3){const cols=textColumns(str),n=cols.length;
 const p=(c:number,r:number):V3=>[o[0]+T[0]*(c-n/2)*u+U[0]*(2.5-r)*u,o[1]+T[1]*(c-n/2)*u+U[1]*(2.5-r)*u,o[2]+T[2]*(c-n/2)*u+U[2]*(2.5-r)*u];
 for(let r=0;r<5;r++){let c=0;while(c<n){if(!(cols[c]>>r&1)){c++;continue;}let e=c;while(e+1<n&&cols[e+1]>>r&1)e++;P.quad(p(c,r+1),p(e+1,r+1),p(e+1,r),p(c,r),col,inside);c=e+1;}}
 return n*u;}
/** Upright text on a face whose normal is (nx, nz). */
const wallText=(P:PaintSoup,str:string,x:number,y:number,z:number,nx:number,nz:number,u:number,col:string)=>text(P,str,[x,y,z],[nz,0,-nx],[0,1,0],u,col,[x-nx,y,z-nz]);
/** Text lying on a floor, read by someone facing (fx, fz). */
const floorText=(P:PaintSoup,str:string,x:number,y:number,z:number,fx:number,fz:number,u:number,col:string)=>text(P,str,[x,y,z],[-fz,0,fx],[fx,0,fz],u,col,[x,y-50,z]);
/** A quad seen from both sides (cloth). */
const both=(P:PaintSoup,a:V3,b:V3,c:V3,d:V3,col:string)=>{P.quad(a,b,c,d,col);P.quad(a,d,c,b,col);};

/** The seats of every stand as one kit (the shipped strips' sizes: nothing a sitter touches moves). */
export function comicSeatKit():Kit{const P=new PaintSoup();
 for(const s of STANDS){const spans=standSpans(s).seats,[tx,tz]=alongDir(s);
  // A box section along the stand between depths d0..d1 and alongs a0..a1: top, pitch face and back face (ends: `caps`).
  const section=(d0:number,d1:number,a0:number,a1:number,y0:number,y1:number,col:string,caps:number,faces=7)=>{const p=(d:number,a:number,y:number):V3=>{const [x,z]=at(s,d,a);return [x,y,z];},[cx,cz]=at(s,(d0+d1)/2,(a0+a1)/2),c=[cx,(y0+y1)/2,cz];
   if(faces&1)P.quad(p(d0,a0,y1),p(d0,a1,y1),p(d1,a1,y1),p(d1,a0,y1),col,[cx,y1-50,cz]);if(faces&2)P.quad(p(d0,a0,y0),p(d0,a1,y0),p(d0,a1,y1),p(d0,a0,y1),col,c);if(faces&4)P.quad(p(d1,a0,y0),p(d1,a1,y0),p(d1,a1,y1),p(d1,a0,y1),col,c);
   for(const [bit,a] of [[1,a0],[2,a1]] as const)if(caps&bit)P.quad(p(d0,a,y0),p(d1,a,y0),p(d1,a,y1),p(d0,a,y1),col,c);};
  void tx;void tz;
  for(let i=0;i<ROWS;i++){const d0=s.inner+i*ROW_DEPTH,h=RISE*(i+1);
   spans.forEach(([a0,a1],k)=>{const {n,start,runs}=seatRuns(s,i,a0,a1,k);
    for(const [f,l,c] of runs){const r0=f===0?a0+.05:start+(f-.5)*SEAT_PITCH,r1=l===n-1?a1-.05:start+(l+.5)*SEAT_PITCH,caps=(f===0?1:0)|(l===n-1?2:0),dark=shade(c,.78);
     // Per run: what the pitch sees (the pad's top and front, the back strip's front). The strip's top and back are one piece per block
     // (below), and the pad's back is left out (the next row's riser stands 10 cm behind it).
     section(d0+SEAT_DEPTH-.25,d0+SEAT_DEPTH+.25,r0,r1,h,h+SEAT_TOP,c,caps,3);section(d0+SEAT_DEPTH+.2,d0+SEAT_DEPTH+.3,r0,r1,h+SEAT_TOP,h+.92,dark,caps,2);}
    section(d0+SEAT_DEPTH+.2,d0+SEAT_DEPTH+.3,a0+.05,a1-.05,h+SEAT_TOP,h+.92,shade([C.seat,C.seatL,C.seatD][(k+(s.axis==='x'?0:1))%3],.78),0,5);
    // One back top per seat (pitch-facing), a tone per seat.
    const d=d0+SEAT_DEPTH+.196,hw=(SEAT_PITCH-.12)/2,[ix,iz]=at(s,d+1,0),[ox,oz]=at(s,d,0);
    for(let q=0;q<n;q++){const sa=start+q*SEAT_PITCH,c=shade(seatColour(s,i,sa,k),.74+.1*hash(i,sa,k)),[lx,lz]=at(s,d,sa-hw),[rx,rz]=at(s,d,sa+hw);
     P.quad([lx,h+.92,lz],[rx,h+.92,rz],[rx,h+1.13,rz],[lx,h+1.13,lz],c,[lx+ix-ox,h+1,lz+iz-oz]);}
   });}
 }
 return P.done();}

/** The roof trusses of a roofed stand as boxes for the roof mesh: stand-local depths and alongs, y relative to the roof's own y. */
export function comicRoofTruss(s:StandDef){const out:{d0:number;d1:number;a0:number;a1:number;y0:number;y1:number;c:string}[]=[],u=-ROOF_W.thick/2,f=ROOF_W.front+1.4,b=ROOF_W.back-.3,m=(f+b)/2;
 for(const a of [-50,-38,-25,-12,0,12,25,38,50]){out.push({d0:f,d1:m,a0:a-.13,a1:a+.13,y0:u-.42,y1:u,c:C.steelD});out.push({d0:m,d1:b,a0:a-.16,a1:a+.16,y0:u-.86,y1:u,c:C.steelD});}
 for(const d of [f+1.2,m,b-1.6])out.push({d0:d-.09,d1:d+.09,a0:s.from,a1:s.to,y0:u-.2,y1:u,c:C.steel});
 return out;}

export type BowlDress={seats:Kit;dress:Kit;placed:Record<string,number>};
/** The whole bowl's dressing (two kits to `put` at the centre spot) and what was placed. */
export function dressStadiumBowl():BowlDress{const P=new PaintSoup(),placed:Record<string,number>={},count=(k:string,n=1)=>{placed[k]=(placed[k]??0)+n;};
 let block=0,banner=0;
 for(const s of STANDS){const [tx,tz]=alongDir(s),[ox,oz]=outDir(s),back=standBack(s),rowsEnd=s.inner+ROWS*ROW_DEPTH,{pieces}=standSpans(s),rd=readDir(s);
  const bar=(d:number,a0:number,a1:number,hw:number,y0:number,y1:number,col:string,top=col)=>{const [x,z]=at(s,d,(a0+a1)/2);P.box(x,z,tx,tz,Math.abs(a1-a0)/2,hw,y0,y1,col,top);};
  const post=(d:number,a:number,r:number,y0:number,y1:number,col:string)=>{const [x,z]=at(s,d,a);P.box(x,z,tx,tz,r,r,y0,y1,col);};
  // Stair aisles: a gold nosing on every tread, the row's number beside it, the block's letter where the aisle meets the concourse.
  for(const c of s.aisles){const letter=BLOCK_LETTERS[block++%BLOCK_LETTERS.length],hw=AISLE_WIDTH/2-.06;
   for(let i=0;i<ROWS;i++){const d0=s.inner+i*ROW_DEPTH,h=RISE*(i+1);
    for(const [d,y] of [[d0,h-TREAD_RISE],[d0+ROW_DEPTH/2,h]] as const){const p=(dd:number,a:number):V3=>{const [x,z]=at(s,dd,a);return [x,y+.012,z];};P.up(p(d+.01,c-hw),p(d+.01,c+hw),p(d+.09,c+hw),p(d+.09,c-hw),C.gold);count('nosing');}
    const [x,z]=at(s,d0+ROW_DEPTH*.76,c+rd*-.62);floorText(P,String(i+1),x,h+.013,z,ox,oz,.062,C.deep);count('rowNumber');}
   {const [x,z]=at(s,rowsEnd+1.25,c);floorText(P,letter,x,CONC+.013,z,ox,oz,.2,C.goldD);const p=(dd:number,a:number):V3=>{const [qx,qz]=at(s,dd,a);return [qx,CONC+.012,qz];};
    P.up(p(rowsEnd+.5,c-.7),p(rowsEnd+.5,c+.7),p(rowsEnd+.58,c+.7),p(rowsEnd+.58,c-.7),C.goldD);count('blockFloor');}
   // The block's sign on a post at the back rail, facing the pitch (not under the big screen: nothing stands in front of it).
   if(!(s.id==='south'&&Math.abs(c)<SCREEN_FRAME.w/2)){const d=back-.1;post(d,c,.05,CONC,CONC+2.05,C.iron);bar(d,c-.5,c+.5,.05,CONC+2.05,CONC+2.85,C.deep,C.gold);const [x,z]=at(s,d-.056,c);wallText(P,letter,x,CONC+2.45,z,-ox,-oz,.1,C.cream);count('blockSign');}
  }
  // EXIT portals over the back stairs' openings.
  for(const c of s.stairs){const d=back-.09,hw=STAIR_WIDTH/2+.1;for(const e of [-1,1])post(d,c+e*hw,.07,CONC,CONC+2.6,C.iron);
   bar(d,c-hw-.15,c+hw+.15,.09,CONC+2.6,CONC+3.1,C.deep);bar(d,c-hw-.2,c+hw+.2,.12,CONC+3.1,CONC+3.16,C.gold);const [x,z]=at(s,d-.096,c);wallText(P,'EXIT',x,CONC+2.85,z,-ox,-oz,.07,C.cream);count('exitPortal');}
  // The concourse's back rail: a toe board and a mid rail on every run, the fans' banners hung on the long ones.
  for(const [p0,p1] of pieces){let from=p0;const cuts=[...s.stairs.filter(c=>c>p0&&c<p1).map(c=>[c-STAIR_WIDTH/2,c+STAIR_WIDTH/2]),[p1,p1]];
   for(const [a,b] of cuts){if(a-from>.5){bar(back-.08,from,a,.04,CONC,CONC+.14,C.concrete);bar(back-.08,from,a,.022,CONC+.52,CONC+.57,C.tealD);count('railRun');
     const len=a-from,n=Math.floor((len-2)/14);for(let i=0;i<n;i++){const mid=from+(i+.5)*len/n,str=FAN_BANNERS[banner%FAN_BANNERS.length],paint=([[C.deep,C.cream],[C.cream,C.deep],[C.gold,C.deep],[C.tealL,C.cream]] as const)[banner++%4];
      if(Math.abs(mid)<5.5&&s.id==='west')continue;// the broadcast gantry's desk
      const w=3.6,d=back-.2,p=(aa:number,y:number):V3=>{const [x,z]=at(s,d,aa);return [x,y,z];},q=(aa:number,y:number):V3=>{const [x,z]=at(s,d-.004,aa);return [x,y,z];},[ix,iz]=at(s,d+1,mid);
      P.quad(p(mid-w/2,CONC+.22),p(mid+w/2,CONC+.22),p(mid+w/2,CONC+1.06),p(mid-w/2,CONC+1.06),paint[0],[ix,CONC+.6,iz]);
      for(const y of [.27,.98])P.quad(q(mid-w/2+.06,CONC+y),q(mid+w/2-.06,CONC+y),q(mid+w/2-.06,CONC+y+.035),q(mid-w/2+.06,CONC+y+.035),paint[1],[ix,CONC+.6,iz]);
      const [x,z]=at(s,d-.008,mid);wallText(P,str,x,CONC+.64,z,-ox,-oz,Math.min(.085,3.2/(str.length*6)),paint[1]);count('banner');}}
    from=b;}}
  // The stand's name on each end wall (the open corners see these), a teal panel with a gold line.
  for(const [e,sign] of [[s.from,-1],[s.to,1]] as const){const a=e+sign*.03,d0=s.inner+6.7,d1=s.inner+12.7,nx=tx*sign,nz=tz*sign,p=(d:number,y:number,o=0):V3=>{const [x,z]=at(s,d,a+sign*o);return [x,y,z];},[ix,iz]=at(s,(d0+d1)/2,e-sign);
   P.quad(p(d0,.75),p(d1,.75),p(d1,2.45),p(d0,2.45),C.deep,[ix,1.6,iz]);for(const y of [.86,2.28])P.quad(p(d0+.12,y,.004),p(d1-.12,y,.004),p(d1-.12,y+.05,.004),p(d0+.12,y+.05,.004),C.gold,[ix,1.6,iz]);
   const [x,z]=at(s,(d0+d1)/2,a+sign*.008);wallText(P,STAND_NAMES[s.id],x,1.6,z,nx,nz,.095,C.cream);count('endName');}
  // The North Bank's board over the back rail.
  if(s.id==='north'){const d=back-.09;for(const a of [-6.4,6.4])post(d,a,.08,CONC,CONC+1.5,C.iron);bar(d,-7.2,7.2,.08,CONC+1.5,CONC+3,C.deep,C.gold);const [x,z]=at(s,d-.086,0);wallText(P,STAND_NAMES.north,x,CONC+2.25,z,-ox,-oz,.19,C.cream);
   bar(d-.085,-6.9,6.9,.004,CONC+1.6,CONC+1.66,C.gold);count('standBoard');}
 }
 // Pitchside boards: a gold cap and stays behind; the faces are the sponsors' (untouched).
 for(const b of stadiumSponsorLayout([]).boards){const side=Math.abs(Math.sin(b.yaw))>.5,fx=Math.sin(b.yaw),fz=Math.cos(b.yaw),tx=side?0:1,tz=side?1:0;
  P.box(b.x-fx*.085,b.z-fz*.085,tx,tz,b.w/2+.04,.07,b.h,b.h+.045,C.gold);count('boardCap');
  const n=Math.max(2,Math.round(b.w/5));for(let i=0;i<n;i++){const o=(i+.5)/n*b.w-b.w/2,x=b.x+tx*o,z=b.z+tz*o;P.beam([x-fx*.13,b.h-.1,z-fz*.13],[x-fx*.42,.02,z-fz*.42],.03,C.iron);count('boardStay');}}
 // Dugouts: bucket seats with a gold top, bottles on the bench end, HOME / AWAY on a fascia under the roof's front edge.
 for(const d of DUGOUTS){const x=d.x-STADIUM.x,z=d.z-STADIUM.z,y=PY+.445;
  for(let i=0;i<6;i++){const sz=z+(i-2.5)*.9;P.box(x+.3,sz,0,1,.32,.27,y,y+.09,C.teal,C.tealL);P.box(x-.42,sz,0,1,.32,.05,y,y+.72,C.tealD);P.box(x-.42,sz,0,1,.32,.055,y+.72,y+.77,C.gold);count('dugoutSeat');}
  for(let i=0;i<3;i++)P.cyl(x+.5,z+d.side*(2.72-i*.12)*-1,.035,.03,y,y+.2,5,[C.cream,C.gold,C.tealL][i],C.deep);
  P.box(x+.95,z,0,1,d.d/2+.1,.04,PY+1.86,PY+2.16,C.deep,C.gold);wallText(P,d.side<0?'HOME':'AWAY',x+.995,PY+2.01,z,1,0,.042,C.cream);count('dugoutFascia');}
 // The players' tunnel: a striped concertina canopy from the west stand's front to the gap in the boards.
 {const x0=-39.72,bays=4,step=.9,hw=1.28,ys=1.9,yt=2.3,hc=.86,rib=(x:number)=>{const pts:V3[]=[[x,PY-.02,-hw],[x,ys,-hw],[x,yt,-hc],[x,yt,hc],[x,ys,hw],[x,PY-.02,hw]];for(let i=0;i<5;i++)P.beam(pts[i],pts[i+1],.045,C.steel);return pts;};
  let prev=rib(x0);for(let i=1;i<=bays;i++){const cur=rib(x0+i*step),col=i%2?C.deep:C.cream;for(let k=0;k<5;k++){const lo=k===0||k===4?.18:0,a=[...prev[k]],b=[...cur[k]];if(k===0){a[1]+=.2;b[1]+=.2;}void lo;
    const c2=[...cur[k+1]],d2=[...prev[k+1]];if(k===4){c2[1]+=.2;d2[1]+=.2;}both(P,a,b,c2,d2,col);}prev=cur;}
  const xe=x0+bays*step+.05;P.box(xe,0,0,1,hw+.06,.04,yt,yt+.42,C.deep,C.gold);wallText(P,'PLAYERS',xe+.045,yt+.21,0,1,0,.05,C.cream);count('tunnel');}
 // Floodlight masts: a plinth, the club's band, ladder hoops, a service platform with a rail, and a lamp grid on the head.
 for(const m of MASTS){const x=m.x-STADIUM.x-m.sx*.55,z=m.z-STADIUM.z-m.sz*.55;
  P.cyl(x,z,.95,.8,0,1.1,8,C.concrete,C.steel);P.cyl(x,z,.5,.5,1.1,2.3,8,C.deep);P.cyl(x,z,.53,.53,2.3,2.42,8,C.gold);
  for(let y=4.4;y<26.5;y+=2.4){P.cyl(x,z,.64,.64,y,y+.07,6,C.steelD);count('mastHoop');}
  P.cyl(x,z,.5,1.5,26.9,27.1,8,C.steelD,C.steel);P.cyl(x,z,1.5,1.5,28.05,28.11,8,C.deep);for(let k=0;k<8;k++){const a=(k+.5)/8*Math.PI*2;P.beam([x+Math.cos(a)*1.46,27.1,z+Math.sin(a)*1.46],[x+Math.cos(a)*1.46,28.05,z+Math.sin(a)*1.46],.03,C.deep);}
  const yaw=Math.atan2(-m.sx,-m.sz),fx=Math.sin(yaw),fz=Math.cos(yaw),ax=Math.cos(yaw),az=-Math.sin(yaw),hx=m.x-STADIUM.x+fx*.275,hz=m.z-STADIUM.z+fz*.275;
  for(let i=1;i<6;i++){const o=-3+i;P.box(hx+ax*o,hz+az*o,ax,az,.035,.03,28.85,32.15,C.iron);}for(const y of [29.63,30.47,31.3])P.box(hx,hz,ax,az,2.96,.03,y,y+.07,C.iron);count('mastDress');}
 // The big screen's FRAME: teal cheeks, a gold cap and sill, speaker stacks, a catwalk with the ISLAND VISION plate and bracing between
 // the posts (above head height). Nothing crosses either face.
 {const z=SCREEN_W.z,cy=SCREEN_W.y-B,hw=SCREEN_FRAME.w/2,hh=SCREEN_FRAME.h/2,top=cy+hh,bot=cy-hh;
  for(const e of [-1,1]){P.box(e*(hw+.17),z,1,0,.17,.33,bot-.1,top+.1,C.deep);P.box(e*(hw+.36),z,1,0,.03,.36,bot+.6,top-.6,C.gold);
   P.box(e*(hw+1.05),z,1,0,.45,.3,cy-2.9,cy-.4,C.iron,C.steelD);for(let k=0;k<4;k++)for(const f of [-1,1])P.box(e*(hw+1.05),z+f*.305,1,0,.34,.004,cy-2.7+k*.58,cy-2.36+k*.58,C.ink);
   P.beam([e*(hw+.3),cy-1.2,z],[e*(hw+1.05),cy-.4,z],.05,C.steelD);P.beam([e*(hw+.3),cy-3.3,z],[e*(hw+1.05),cy-2.9,z],.05,C.steelD);count('speaker');}
  P.box(0,z,1,0,hw+.4,.36,top+.1,top+.24,C.gold);P.box(0,z,1,0,hw+.34,.33,bot-.24,bot-.1,C.gold);
  const px=SCREEN_W.w/2-1.5,cw=bot-1.25;P.box(0,z,1,0,px+.5,.55,cw-.1,cw,C.steelD,C.steel);for(const f of [-1,1]){P.box(0,z+f*.53,1,0,px+.5,.02,cw+.95,cw+1,C.deep);for(let k=0;k<=6;k++)P.beam([-px-.5+k*(px*2+1)/6,cw,z+f*.53],[-px-.5+k*(px*2+1)/6,cw+.95,z+f*.53],.022,C.deep);}
  // The screen's name on a plate along the catwalk rail, both ways (the shipped board above the frame stays as it is).
  for(const f of [-1,1]){P.box(0,z+f*.56,1,0,4.6,.02,cw+.12,cw+.88,C.deep,C.gold);wallText(P,'ISLAND VISION',0,cw+.5,z+f*.586,0,f,.092,C.cream);}
  P.beam([-px,cw-2.6,z],[0,cw-.1,z],.07,C.steelD);P.beam([px,cw-2.6,z],[0,cw-.1,z],.07,C.steelD);P.beam([-px,cw-2.6,z],[px,cw-2.6,z],.06,C.steelD);count('screenFrame');}
 const dress=P.done();
 return {seats:comicSeatKit(),dress,placed};}
