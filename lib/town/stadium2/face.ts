// THE BALL (Dec 31 2026, Khoa's choice from two designs: "Sorry actually A"): the stadium's outside with ?shore = 1. A white skin sewn like a football hangs in
// front of a sea-green wall like a curtain, lifted over every way in; its green rim climbs over the four corner gates on white sails, panels of the same ball
// with their points on the wall (one looks out between them from the rooftop walk). Goal frames with nets hold the names. On the ground slanted struts, turnstiles and ticket windows instead of the glass row.
// WHAT IT TEACHES: the pattern is the middle belt of a real ball, unrolled: two rows of black pentagons, a seam from every corner of a pentagon to a corner of
// the next one, so every closed white panel is a hexagon with a pentagon on every second side. The curtain's edge cuts through it.
// Pure (no three.js). The pieces join mount.ts's own meshes: 0 draws, 0 materials, 0 textures. Three kinds: always, near only (`far`, the bowl's own flag),
// from afar only (`fo`: a calmer twin). `mid` = near and in the middle distance,
// `soft` = only beyond it: at 230 m the shapes change and every mark stays, at MID_FAR only the seams go from thin and black to broad and grey (the same tone by then). Under 3 m nothing stands more than 0.6 m out of the wall (no colliders needed). Numbers: tests/stadium2-face.cjs.
import {s2Params,s2World,s2Corners,cornerXZ,cornerDU,cornerWallU} from './layout';
import {s2PierLine,s2LawBoards} from './dress';
import type {Part} from './parts';import {paneNight} from './faceNight';export {faceNight,roofGlows} from './faceNight';
type V=[number,number,number];type O={sh?:number|number[];night?:readonly [number,number];far?:boolean;fo?:boolean;mid?:boolean;soft?:boolean};
const BALL='#22303a',BEVEL='#3a4c58',TILE='#4f9f98',DEEP='#2c6f72',SHELL='#fbf8f1',CREAM='#f4efe2',INK='#1d2b2a',DADO='#22585c',GLASS='#2f5d62',BRAND='#5fbf4e',SOFT='#5d6568';
/** for wallArt.ts bowlOutside: these paints stand in the walls' light too */
export const FACE_WALLS={tile:TILE,tileDeep:DEEP,shell:SHELL} as const;
const LIT:[number,number]=[.95,2000],NONE:[number,number]=[0,0],OWN=1000;
/** metres from the bowl's middle: up to here the outside keeps its thin black seams and the ground floor's marks (a seam is about one pixel wide there) */
export const MID_FAR=430;
/** gates A-D: the colours their passages already carry (entrances.ts CAP_ROLE) */
const QUARTER=['#3f8fd0','#2e8048','#f2c230','#8f6ad8'];
/** the skin: its top, the crest over it, the bow's peak and half length, the height of the green rim (the same on the bow), the hem, the pentagons (two rows, radius) */
export const SKIN={top:26.65,crest:27.55,peak:33.6,bow:25.5,rim:.9,hem:1.05,rows:[14.3,22.3],r:2.35,raise:.32,seam:{w:.21,h:.13}} as const;
/** how far the skin stands off the wall at height h */
export const skinD=(h:number)=>1.75+(h-11)*.08;
/** One bay of the outer wall: its middle on the wall line, the along axis t (clockwise from above), the outward normal n, half its length. */
type Bay={x:number;z:number;tx:number;tz:number;nx:number;nz:number;hw:number;at:'east'|'south'|'west'|'north'|'corner';a:number;ci:number;corner:number;s:number;q:number};
export function faceRing():Bay[]{const P=s2Params(),out:Bay[]=[],c=P.centre;let s=0;
 const add=(p:{x:number;z:number},q:{x:number;z:number},at:Bay['at'],a:number,ci:number,corner:number)=>{const l=Math.hypot(q.x-p.x,q.z-p.z),tx=(q.x-p.x)/l,tz=(q.z-p.z)/l,x=(p.x+q.x)/2,z=(p.z+q.z)/2;let nx=tz,nz=-tx;if(nx*(x-c.x)+nz*(z-c.z)<0){nx=-nx;nz=-nz;}
  out.push({x,z,tx,tz,nx,nz,hw:l/2,at,a,ci,corner,s:s+l/2,q:x>c.x?z<c.z?0:1:z>c.z?2:3});s+=l;};
 const side=(id:'east'|'south'|'west'|'north',dir:1|-1)=>{const S=P.sides.find(q=>q.id===id)!,L=s2PierLine(S.span);if(dir<0)L.reverse();for(let k=0;k+1<L.length;k++){const m=(L[k]+L[k+1])/2;add(s2World(S,S.wall,L[k]),s2World(S,S.wall,L[k+1]),id,m,Math.floor(Math.abs(m)/8),-1);}};
 const corner=(i:number,dir:1|-1)=>{const q=s2Corners()[i],[dE,dN]=cornerDU(q,cornerWallU(q)),T=Array.from({length:11},(_,k)=>k/10);if(dir<0)T.reverse();for(let k=0;k<10;k++)add(cornerXZ(q,T[k],dE,dN),cornerXZ(q,T[k+1],dE,dN),'corner',k,k,i);};
 side('east',1);corner(1,1);side('south',-1);corner(2,-1);side('west',-1);corner(3,1);side('north',1);corner(0,-1);return out;}

class Pen{m=new Map<string,{c:string;night:readonly [number,number];far:boolean;fo:boolean;mid:boolean;soft:boolean;id:string;pos:number[];sh:number[]}>();id='face';
 tri(p:V[],want:V,c:string,o:O={}){const n=o.night??NONE,key=c+n+!!o.far+!!o.fo+!!o.mid+!!o.soft+this.id;let e=this.m.get(key);if(!e)this.m.set(key,e={c,night:n,far:!!o.far,fo:!!o.fo,mid:!!o.mid,soft:!!o.soft,id:this.id,pos:[],sh:[]});const s=o.sh??1;
  const [a,b,q]=p,u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[q[0]-a[0],q[1]-a[1],q[2]-a[2]],f=(u[1]*v[2]-u[2]*v[1])*want[0]+(u[2]*v[0]-u[0]*v[2])*want[1]+(u[0]*v[1]-u[1]*v[0])*want[2]<0?[0,2,1]:[0,1,2];
  for(const i of f){e.pos.push(...p[i]);e.sh.push(typeof s==='number'?s:s[i]);}}
 quad(p:V[],want:V,c:string,o:O={}){const s=o.sh,pick=(i:number[])=>typeof s==='object'?i.map(k=>s[k]):s;this.tri([p[0],p[1],p[2]],want,c,{...o,sh:pick([0,1,2])});this.tri([p[0],p[2],p[3]],want,c,{...o,sh:pick([0,2,3])});}
 parts():FacePart[]{return [...this.m.values()].map(e=>({kind:'mesh',group:'outer',far:e.far,c:e.c,pos:e.pos,id:e.id,night:e.night,sh:e.sh,fo:e.fo,mid:e.mid,soft:e.soft}));}}
export type FacePart=Extract<Part,{kind:'mesh'}>&{night:readonly [number,number];/** the shade painted into each corner */sh:number[];/** drawn from afar only */fo:boolean;/** a near piece kept up to MID_FAR */mid:boolean;/** a far piece from MID_FAR on */soft:boolean};

const at=(b:Bay,a:number,d:number,h:number):V=>[b.x+b.tx*a+b.nx*d,s2Params().baseY+h,b.z+b.tz*a+b.nz*d];
const N=(b:Bay,a:number,d:number,h=0):V=>[b.tx*a+b.nx*d,h,b.tz*a+b.nz*d];
/** a flat rectangle facing out, at d */
const pane=(p:Pen,b:Bay,a0:number,a1:number,h0:number,h1:number,d:number,c:string,o:O={})=>p.quad([at(b,a0,d,h0),at(b,a1,d,h0),at(b,a1,d,h1),at(b,a0,d,h1)],N(b,0,1),c,o);
/** a bar standing off the wall: its faces (f l r t b k); all but the front are near only */
function bar(p:Pen,b:Bay,a0:number,a1:number,h0:number,h1:number,d0:number,d1:number,c:string,faces='flr',o:O={}){const far={...o,far:true},q=(v:V[],n:V,k=1)=>p.quad(v,n,c,{...far,sh:k*(typeof o.sh==='number'?o.sh:1)});
 if(faces.includes('f'))pane(p,b,a0,a1,h0,h1,d1,c,o);if(faces.includes('k'))q([at(b,a0,d0,h0),at(b,a1,d0,h0),at(b,a1,d0,h1),at(b,a0,d0,h1)],N(b,0,-1));
 if(faces.includes('l'))q([at(b,a0,d0,h0),at(b,a0,d1,h0),at(b,a0,d1,h1),at(b,a0,d0,h1)],N(b,-1,0),.82);if(faces.includes('r'))q([at(b,a1,d0,h0),at(b,a1,d1,h0),at(b,a1,d1,h1),at(b,a1,d0,h1)],N(b,1,0),.82);
 if(faces.includes('t'))q([at(b,a0,d0,h1),at(b,a1,d0,h1),at(b,a1,d1,h1),at(b,a0,d1,h1)],[0,1,0]);if(faces.includes('b'))q([at(b,a0,d0,h0),at(b,a1,d0,h0),at(b,a1,d1,h0),at(b,a0,d1,h0)],[0,-1,0],.7);}
/** a flat line in the wall's plane from (a0,h0) to (a1,h1), w wide */
function line(p:Pen,b:Bay,a0:number,h0:number,a1:number,h1:number,w:number,d:number,c:string,o:O={}){const l=Math.hypot(a1-a0,h1-h0)||1,u=-(h1-h0)/l*w/2,v=(a1-a0)/l*w/2;
 p.quad([at(b,a0+u,d,h0+v),at(b,a0-u,d,h0-v),at(b,a1-u,d,h1-v),at(b,a1+u,d,h1+v)],N(b,0,1),c,o);}
const disc=(p:Pen,b:Bay,a:number,h:number,r:number,n:number,d:number,c:string,rot:number,o:O={})=>{const q=(k:number):V=>at(b,a+Math.cos(rot+k/n*Math.PI*2)*r,d,h+Math.sin(rot+k/n*Math.PI*2)*r);for(let k=1;k+1<n;k++)p.tri([q(0),q(k),q(k+1)],N(b,0,1),c,o);};
/** a ball as a flat badge: a pale disc, a black pentagon, a seam from each of its corners to the pentagon beyond */
function ballBadge(p:Pen,b:Bay,a:number,h:number,r:number,d:number){const P2=(t:number,q:number):V=>at(b,a+Math.cos(t)*q,d+.1,h+Math.sin(t)*q);disc(p,b,a,h,r,8,d+.05,SHELL,0,{night:[.5,OWN]});disc(p,b,a,h,r*.4,5,d+.1,INK,Math.PI/2);
 for(let k=0;k<5;k++){const t=Math.PI/2+k/5*Math.PI*2,x=Math.cos(t),y=Math.sin(t);line(p,b,a+x*r*.38,h+y*r*.38,a+x*r*.76,h+y*r*.76,r*.07,d+.1,INK,{far:true});p.quad([P2(t,r*.7),P2(t+.34,r*.97),P2(t,r),P2(t-.34,r*.97)],N(b,0,1),INK,{far:true});}}
/** a goal net: a diagonal lattice of thin cords in a rectangle, left open where the name stands */
function net(p:Pen,b:Bay,a0:number,a1:number,h0:number,h1:number,step:number,d:number,hole?:readonly [number,number,number,number]){const H=h1-h0;for(const sg of [1,-1])for(let u=a0-H;u<a1;u+=step){let x0=sg>0?u:u+H,y0=h0,x1=sg>0?u+H:u,y1=h1;
  const clip=(x:number)=>Math.max(a0,Math.min(a1,x)),X0=clip(x0),X1=clip(x1);y0+=Math.abs(X0-x0);y1-=Math.abs(X1-x1);x0=X0;x1=X1;if(y1-y0<.3)continue;const cord=(k:number,e:number)=>line(p,b,x0+(x1-x0)*k,y0+(y1-y0)*k,x0+(x1-x0)*e,y0+(y1-y0)*e,.1,d,CREAM,{far:true,mid:true,sh:.95});
  if(!hole){cord(0,1);continue;}const [q0,q1,r0,r1]=hole,n=24;let on=-1;for(let k=0;k<=n;k++){const x=x0+(x1-x0)*k/n,y=y0+(y1-y0)*k/n,inn=x>q0&&x<q1&&y>r0&&y<r1;if(!inn&&on<0)on=k;if((inn||k===n)&&on>=0){const e=inn?k-1:k;if(e-on>1)cord(on/n,e/n);on=-1;}}}}

/** The backs of the two big screens: a pale frame, two trussed wings with a ball badge, the mark's dark board untouched in the middle. */
function screenBacks(p:Pen,R:Bay[]){const P=s2Params();for(const id of ['south','north'] as const){const S=P.sides.find(q=>q.id===id)!,c=s2World(S,83.25,0),b:Bay={...R.find(b=>b.at===id)!,x:c.x,z:c.z,hw:14,a:0},h0=27.43,h1=43.62;
 for(const sg of [-1,1]){const [a0,a1]=[sg*6.6,sg*13.4].sort((x,y)=>x-y),q=h0+8.1;pane(p,b,a0,a1,h0+.6,h1-.6,.12,TILE);
  for(const [x0,x1] of [[a0+.2,a1-.2],[a1-.2,a0+.2]])for(const [y0,y1] of [[h0+.8,q-2.9],[q+2.9,h1-.8]])line(p,b,x0,y0,x1,y1,.3,.3,CREAM,{far:true});ballBadge(p,b,sg*10,q,2.3,.34);
  bar(p,b,Math.min(sg*6.2,sg*6.7),Math.max(sg*6.2,sg*6.7),h0,h1,0,.55,CREAM,'flr');bar(p,b,Math.min(sg*13.3,sg*14.1),Math.max(sg*13.3,sg*14.1),h0-.1,h1+.1,-.4,.6,CREAM,'flr');}
 bar(p,b,-14.1,14.1,h1-.35,h1+.45,-.4,.6,CREAM,'ftbk');bar(p,b,-14.1,14.1,h0-.45,h0+.35,-.1,.6,CREAM,'ftb');
 for(const a of [-13.2,-4.5,4.5,13.2]){/* the raking props down to the roof */const w=.22;p.quad([at(b,a-w,.6,h0+3),at(b,a+w,.6,h0+3),at(b,a+w,1.25,26.2),at(b,a-w,1.25,26.2)],N(b,0,1),CREAM,{far:true});for(const s of [1,-1])p.quad([at(b,a,.3,h0+3.2),at(b,a,.6,h0+3),at(b,a,1.25,26.2),at(b,a,.8,26.2)],N(b,s,0),CREAM,{far:true,sh:.8});}}}

type Curves={len:number;lip:(s:number)=>number;/** the crest: level, but the bow over a corner gate */bow:(s:number)=>number;gates:number[];mids:Record<'east'|'south'|'west'|'north',number>};
/** the skin's lower edge along the wall (lifted over the names and the six ways in) and the bow's top */
export function faceCurves(R=faceRing()):Curves{const len=R.reduce((n,b)=>n+2*b.hw,0),K:[number,number][]=[],wrap=(s:number)=>(s%len+len)%len,add=(s:number,l:number)=>K.push([wrap(s),l]),mids={} as Curves['mids'],gates:number[]=[];
 for(const id of ['east','south','west','north'] as const){const S=R.filter(b=>b.at===id),m=mids[id]=(S[0].s-S[0].hw+S[S.length-1].s+S[S.length-1].hw)/2,f=id==='east'?16.5:9,dr=id==='east'?33:id==='west'?31:25;for(const g of [-1,1]){add(m+g*f,19.6);add(m+g*dr,10.2);}}
 for(const c of [0,1,2,3]){const S=R.filter(b=>b.corner===c),m=(S[4].s+S[5].s)/2;gates.push(m);for(const g of [-1,1]){add(m+g*7,15.4);add(m+g*29,10.4);}}
 K.sort((a,b)=>a[0]-b[0]);const lip=(s:number)=>{s=wrap(s);let i=K.findIndex(k=>k[0]>s);if(i<0)i=0;const b=K[i],a=K[(i-1+K.length)%K.length],g=wrap(b[0]-a[0])||1,t=wrap(s-a[0])/g;return a[1]+(b[1]-a[1])*t*t*(3-2*t);};
 const bow=(s:number)=>{let top:number=SKIN.crest;for(const m of gates){const x=Math.abs(wrap(s-m+len/2)-len/2)/SKIN.bow;if(x<1){const t=1-x;top=Math.max(top,SKIN.crest+(SKIN.peak-SKIN.crest)*t*t*(3-2*t));}}return top;};return {len,lip,bow,gates,mids};}

/** The ball's belt: where its pentagons stand (s along the wall, h; f 1 = a corner up, -1 = a corner down) and which corners the seams join. */
export function faceBall(C=faceCurves()){const {len}=C,P:{s:number;h:number;f:1|-1;r:number;row:number;/** how much of it stands over the curtain's edge */shown:'all'|'cut'|'no'}[]=[],seams:{a:number;ka:number;/** the other pentagon and its corner; -1 = runs on to the rim or the curtain's edge */b:number;kb:number}[]=[];
 const marks=[C.mids.east,C.gates[1],C.mids.south,C.gates[2],C.mids.west,C.gates[3],C.mids.north,C.gates[0]],up:number[]=[];
 marks.forEach((m,i)=>{const q=marks[(i+1)%8],d=((q-m)%len+len)%len,n=Math.round(d/9.27);for(let k=0;k<n;k++)up.push(m+d*k/n);});const n=up.length,at=(k:number)=>{const j=(k%n+n)%n;return up[j]+(k-j)/n*len;};
 // corner numbers go round from the one that points (90 or -90 degrees), counted the way s runs: +1 = towards larger s on a corner-up pentagon
 const shown=(s:number,h:number,r:number)=>{const o=[-r,-r/2,0,r/2,r].map(e=>h-(r-Math.abs(e)*.35)-C.lip(s+e));return o.every(q=>q>SKIN.hem)?'all' as const:h+r>C.lip(s)+.3?'cut' as const:'no' as const;};
 for(let k=0;k<n;k++)P.push({s:at(k),h:SKIN.rows[1],f:1,r:SKIN.r,row:1,shown:shown(at(k),SKIN.rows[1],SKIN.r)});for(let k=0;k<n;k++){const s=(at(k)+at(k+1))/2;P.push({s,h:SKIN.rows[0],f:-1,r:SKIN.r,row:0,shown:shown(s,SKIN.rows[0],SKIN.r)});}
 for(let k=0;k<n;k++){const u=k,u2=(k+1)%n,l=n+k,l2=n+(k+1)%n;seams.push({a:u,ka:1,b:u2,kb:4},{a:u,ka:2,b:l,kb:3},{a:u2,ka:3,b:l,kb:2},{a:l,ka:1,b:l2,kb:4},{a:u,ka:0,b:-1,kb:0},{a:l,ka:0,b:-1,kb:0});}
 /** corner k of pentagon i, as (s, h) */const corner=(i:number,k:number,q=1):[number,number]=>{const p=P[i],t=Math.PI/2-k/5*Math.PI*2;return [p.s+Math.cos(t)*p.r*q,p.h+p.f*Math.sin(t)*p.r*q];};
 return {P,seams,corner,n};}

/** The sails over a corner gate: each stands with its point where a seam of the skin ends (s) and holds the rim from l to r. */
export function faceSails(C=faceCurves(),ball=faceBall(C)){const {P,n}=ball,{len}=C,out:{gate:number;m:number;s:number;l:number;r:number;k:number}[]=[];
 C.gates.forEach((m,gate)=>{const off=(i:number)=>{const j=(i%n+n)%n;return ((P[j].s-m+len/2)%len+len)%len-len/2;};let c=0;for(let i=0;i<n;i++)if(Math.abs(off(i))<Math.abs(off(c)))c=i;
  for(let k=-2;k<=2;k++){const s=off(c+k);out.push({gate,m,k,s:m+s,l:m+(s+off(c+k-1))/2,r:m+(s+off(c+k+1))/2});}});return out;}

/** The whole outside, as pieces. */
export function facePieces():FacePart[]{const p=new Pen(),R=faceRing(),n=R.length,C=faceCurves(R),{len}=C,SK=SKIN,B=s2Params().baseY;
 // columns at the bays' ends with the mitre of the two walls that meet there; a middle one where the lip bends
 type Col={x:number;z:number;nx:number;nz:number;s:number;lip:number};const ends:Col[]=R.map((b,i)=>{const q=R[(i-1+n)%n],k=1/(1+q.nx*b.nx+q.nz*b.nz),s=b.s-b.hw;return {x:b.x-b.tx*b.hw,z:b.z-b.tz*b.hw,nx:(q.nx+b.nx)*k,nz:(q.nz+b.nz)*k,s,lip:C.lip(s)};});
 const mid=(b:Bay,t:number):Col=>({x:b.x+b.tx*b.hw*t,z:b.z+b.tz*b.hw*t,nx:b.nx,nz:b.nz,s:b.s+b.hw*t,lip:C.lip(b.s+b.hw*t)});
 const Q=(c:Col,d:number,h:number):V=>[c.x+c.nx*d,B+h,c.z+c.nz*d];
 R.forEach((b,i)=>{const e0=ends[i],e1={...ends[(i+1)%n]},m=mid(b,0),out=N(b,0,1),bent=Math.abs(m.lip-(e0.lip+e1.lip)/2),strip=(o:O,cols:Col[])=>{const far=!!o.fo;for(let k=0;k+1<cols.length;k++){const a=cols[k],c=cols[k+1],h=SK.hem,q=(da:number,ha:number,dc:number,hc:number,da2:number,ha2:number,dc2:number,hc2:number,want:V,col:string,sh:number[])=>p.quad([Q(a,da,ha),Q(c,dc,hc),Q(c,dc2,hc2),Q(a,da2,ha2)],want,col,{...o,sh});
   const la=a.lip,lc=c.lip,Da=skinD(la+h)+.34,Dc=skinD(lc+h)+.34,dT=skinD(SK.top);
   if(far)q(skinD(la),la,skinD(lc),lc,dT,SK.top,dT,SK.top,out,SHELL,[.93,.93,1.05,1.05]);else{
    q(skinD(la+h),la+h,skinD(lc+h),lc+h,dT,SK.top,dT,SK.top,out,SHELL,[.95,.95,1.05,1.05]);
    q(Da,la,Dc,lc,skinD(la+h),la+h,skinD(lc+h),lc+h,out,SHELL,[1.12,1.12,.84,.84]);/* the hem: a thick edge that swells out */
    q(.04,la+.25,.04,lc+.25,Da,la,Dc,lc,[0,-1,0],SHELL,[.38,.38,.86,.86]);/* its underside, back to the wall: the skin reads two metres thick */}
   const up=far?1.7:.27;q(.05,8.7,.05,8.7,.05,la+up,.05,lc+up,out,TILE,[1,1,.42,.42]);}};
  p.id='face';strip({far:true},bent>.32?[e0,m,e1]:[e0,e1]);strip({fo:true},bent>1.2?[e0,m,e1]:[e0,e1]);
  });
 // straight runs of the wall get one long face instead of one a bay
 const spans:[Col,Col,Bay][]=[];R.forEach((b,i)=>{const o=spans[spans.length-1];const l=o&&o[2];if(l&&l.at===b.at&&l.corner===b.corner&&l.nx*b.nx+l.nz*b.nz>.9999)o[1]=ends[(i+1)%n];else spans.push([ends[i],ends[(i+1)%n],b]);});
 // the crest: green, but white where the bow has left it; the white ledge behind it, down to the coping
 for(const [a,c,b] of spans){const lift=b.at==='corner'&&C.bow((a.s+c.s)/2)>SK.crest+.9,dT=skinD(SK.top),out=N(b,0,1);p.id=lift?'face':'crest';p.quad([Q(a,dT+.02,SK.top-.04),Q(c,dT+.02,SK.top-.04),Q(c,2.75,SK.crest),Q(a,2.75,SK.crest)],out,lift?SHELL:BRAND,lift?{sh:1.04}:{night:[.15,OWN]});
  p.id='face';p.quad([Q(a,2.75,SK.crest),Q(c,2.75,SK.crest),Q(c,.48,27.16),Q(a,.48,27.16)],[0,1,0],SHELL,{sh:.92});}
 const onWall=(s:number,d:number,h:number):V=>{s=(s%len+len)%len;let i=n-1;while(i>0&&ends[i].s>s+1e-6)i--;const a=ends[i],b=ends[(i+1)%n],t=(s-a.s)/(2*R[i].hw),k=(x:number,y:number)=>x+(y-x)*t;return [k(a.x+a.nx*d,b.x+b.nx*d),B+h,k(a.z+a.nz*d,b.z+b.nz*d)];};
 const dirAt=(s:number):V=>{const a=onWall(s-.5,0,0),b=onWall(s+.5,0,0),i=R.findIndex(b=>Math.abs(((s-b.s+len/2)%len+len)%len-len/2)<=b.hw+1e-6),r=R[i];const x=b[2]-a[2],z=a[0]-b[0],g=x*r.nx+z*r.nz<0?-1:1,l=Math.hypot(x,z);return [x*g/l,0,z*g/l];};
 // the green rim over a corner gate and the sails that carry it: panels of the ball, a black pentagon in each, open sky between them. Front and back.
 const ball=faceBall(C),sails=faceSails(C,ball),rimLow=(s:number)=>C.bow(s)-SK.rim,TIP=SK.crest-.06,E2:O[]=[{far:true},{fo:true}];
 const both=(q:[number,number][],d:(h:number)=>number,c:string,o:O,back=.8,e=.02)=>{const a=dirAt(q.reduce((x,v)=>x+v[0],0)/q.length);for(let k=1;k+1<q.length;k++)for(const s of back?[1,-1]:[1])p.tri([q[0],q[k],q[k+1]].map(v=>onWall(v[0],d(v[1])+e*s,v[1])),[a[0]*s,0,a[2]*s],c,{...o,sh:s>0?o.sh??1.04:back});};
 for(const w of E2){const cut=w.far?3:2;for(const m of C.gates){const L=sails.filter(q=>q.m===m),S=[m-SK.bow];for(const q of L)for(let k=0;k<cut;k++)S.push(q.l+(q.r-q.l)*k/cut);S.push(L[4].r,m+SK.bow);const xs=S.filter((s,i)=>Math.abs(s-m)<SK.bow-.3||i===0||i===S.length-1);p.id='crest';
   for(let k=0;k+1<xs.length;k++){const a=xs[k],b=xs[k+1],D=skinD(SK.top)+.03,o=dirAt((a+b)/2),q=[onWall(a,D,Math.max(rimLow(a),SK.top)),onWall(b,D,Math.max(rimLow(b),SK.top)),onWall(b,2.72,C.bow(b)),onWall(a,2.72,C.bow(a))];for(const s of [1,-1])p.quad(q,[o[0]*s,0,o[2]*s],BRAND,{...w,night:[.15,OWN]});}
   p.id='face';for(const q of L){const top:[number,number][]=[];for(let k=0;k<=cut;k++){const s=q.l+(q.r-q.l)*k/cut;top.push([s,rimLow(s)+.12]);}both([[q.s,TIP],...top.filter(v=>v[1]>TIP+.25)],()=>2.8,SHELL,w);
    if(Math.abs(q.k)>1)continue;const mid=(rimLow(q.s)+TIP)/2+.55,R5=q.k?1.12:1.45,K:[number,number][]=[0,1,2,3,4].map(k=>{const a=-Math.PI/2+k/5*Math.PI*2;return [q.s+Math.cos(a)*R5,mid+Math.sin(a)*R5];});both(K,()=>2.8,BALL,{...w,night:LIT,sh:1},1,.12);}}}
 p.id='face';
 // THE PATTERN, cut by the curtain's edge. Its places are (s, h, how far it stands off the skin); the skin bends out at the hem, from afar it is one plane that lies nowhere before the near one: the near seams lie on both.
 type S3=[number,number,number];const surf=(s:number,h:number)=>{const l=C.lip(s)+SK.hem;return h>=l?skinD(h):skinD(l)+.34*(l-h)/SK.hem;},afar=(_s:number,h:number)=>skinD(h);
 const clip=(q:S3[],g:(s:number,h:number)=>number)=>{const out:S3[]=[];q.forEach((a,i)=>{const b=q[(i+1)%q.length],x=g(a[0],a[1]),y=g(b[0],b[1]);if(x>=0)out.push(a);if(x>=0!==y>=0){let u=0,v=1;for(let k=0;k<14;k++){const m=(u+v)/2;if(g(a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m)>=0===x>=0)u=m;else v=m;}out.push([0,1,2].map(k=>a[k]+(b[k]-a[k])*u) as S3);}});return out;};
 const edge=(s:number,h:number)=>h-C.lip(s)-.01,crease=(s:number,h:number)=>h-C.lip(s)-SK.hem,below=(s:number,h:number)=>-crease(s,h);
 const fan=(q:S3[],D:(s:number,h:number)=>number,want:V,c:string,o:O)=>{for(let k=1;k+1<q.length;k++)p.tri([q[0],q[k],q[k+1]].map(v=>onWall(v[0],D(v[0],v[1])+v[2],v[1])),want,c,o);};
 ball.P.forEach((q,i)=>{if(q.shown==='no')return;const v=(k:number,m:number,l:number):S3=>{const t=Math.PI/2-(k%5)/5*Math.PI*2;return [q.s+Math.cos(t)*q.r*m,q.h+q.f*Math.sin(t)*q.r*m,l];},K=[0,1,2,3,4],o=dirAt(q.s),night=paneNight(q.h,i*3+q.row),whole=q.shown==='all';
  const lay=(z:S3[],want:V,c:string,w:O)=>{if(whole)return fan(z,surf,want,c,w);fan(clip(z,crease),surf,want,c,w);fan(clip(clip(z,below),edge),surf,want,c,w);};
  lay(K.map(k=>v(k,.86,SK.raise)),o,BALL,{far:true,night});fan(whole?K.map(k=>v(k,.97,.2)):clip(K.map(k=>v(k,.97,.2)),edge),afar,o,BALL,{fo:true,night});
  // the bevelled edge: only the sides one sees from below
  for(const k of K){const t=Math.PI/2-(k+.5)/5*Math.PI*2,c=Math.cos(t),y=q.f*Math.sin(t);if(y>.5)continue;const e=onWall(q.s+.5,0,0),g=onWall(q.s-.5,0,0);fan(whole?[v(k,1,.02),v(k+1,1,.02),v(k+1,.86,SK.raise),v(k,.86,SK.raise)]:clip([v(k,1,.02),v(k+1,1,.02),v(k+1,.86,SK.raise),v(k,.86,SK.raise)],crease),surf,[o[0]*.3+c*(e[0]-g[0]),y,o[2]*.3+c*(e[2]-g[2])],BEVEL,{far:true,sh:y>0?1.25:.85});}});
 // the seams: flat black bands, cut at the wall's folds and at the curtain's edge; beyond MID_FAR a broader grey line (a thin black one would crawl)
 const folds=ends.filter((_,i)=>{const r=R[(i-1+n)%n],b=R[i];return r.nx*b.nx+r.nz*b.nz<.9999;}).map(e=>e.s),seam=(s0:number,h0:number,s1:number,h1:number,stub:boolean)=>{const at=(t:number):[number,number]=>[s0+(s1-s0)*t,h0+(h1-h0)*t],root=(g:(s:number,h:number)=>number,a:number,b:number)=>{const x=g(...at(a))>=0;for(let k=0;k<16;k++){const m=(a+b)/2;if(g(...at(m))>=0===x)a=m;else b=m;}return a;};
  const K=24,G=Array.from({length:K+1},(_,k)=>edge(...at(k/K))>=0);let a=G.indexOf(true),e=G.lastIndexOf(true);if(a<0)return;const t0=a?root(edge,a/K,(a-1)/K):0,t1=e<K?root(edge,e/K,(e+1)/K):1;if((t1-t0)*Math.hypot(s1-s0,h1-h0)<.35)return;
  const T=[t0,t1],l=Math.hypot(s1-s0,h1-h0),u=-(h1-h0)/l,v=(s1-s0)/l;for(const q of folds)for(const w of [0,len,-len]){const t=(q+w-s0)/(s1-s0||1e-9);if(t>t0+.02&&t<t1-.02)T.push(t);}const F2=[...T].sort((x,y)=>x-y);
  for(let k=0;k<K;k++){const x=crease(...at(k/K)),y=crease(...at((k+1)/K));if(x>=0!==y>=0){const t=root(crease,k/K,(k+1)/K);if(t>t0+.01&&t<t1-.01)T.push(t);}}T.sort((x,y)=>x-y);
  const g=(t:number,w:number,q:number,D:(s:number,h:number)=>number):V=>{const [s,h]=at(t);return onWall(s+u*w,D(s,h)+q,h+v*w);},W=SK.seam.w,H=SK.seam.h;
  for(let k=0;k+1<T.length;k++){const o=dirAt(at((T[k]+T[k+1])/2)[0]);p.quad([g(T[k],W,H,surf),g(T[k+1],W,H,surf),g(T[k+1],-W,H,surf),g(T[k],-W,H,surf)],o,BALL,{far:true,mid:true});}
  if(stub&&h1<20)return;const T2=F2.filter((t,i)=>i===0||i===F2.length-1||t>t0+.3&&t<t1-.3);for(let k=0;k+1<T2.length;k++)p.quad([g(T2[k],.25,.13,afar),g(T2[k+1],.25,.13,afar),g(T2[k+1],-.25,.13,afar),g(T2[k],-.25,.13,afar)],dirAt(at((T2[k]+T2[k+1])/2)[0]),SOFT,{fo:true,soft:true});};
 for(const q of ball.seams){const A=ball.corner(q.a,q.ka,.97),row=ball.P[q.a].row;if(q.b<0){seam(A[0],A[1],A[0]+.001,row?SK.top-.02:8,true);continue;}let Z=ball.corner(q.b,q.kb,.97);if(Z[0]<A[0]-len/2)Z=[Z[0]+len,Z[1]];else if(Z[0]>A[0]+len/2)Z=[Z[0]-len,Z[1]];seam(A[0],A[1],Z[0],Z[1],false);}
 ground(p,R,C);
 // the goals: a pale frame and the cords of a net round every name and over the four corner gates
 const goal=(b:Bay,w:number,h0:number,h1:number,d:number,hole?:readonly [number,number,number,number])=>{for(const s of [-1,1])bar(p,b,s*w-.42,s*w+.42,h0,h1,0,d,CREAM,'flrb');bar(p,b,-w-.42,w+.42,h1-.75,h1+.1,0,d+.02,CREAM,'ftb');net(p,b,-w+.42,w-.42,h0,h1-.75,3,.3,hole);};
 for(const id of ['east','west','north','south'] as const){const S=R.filter(b=>b.at===id),b0=S[S.length/2],b={...b0,x:b0.x-b0.tx*b0.hw,z:b0.z-b0.tz*b0.hw};goal(b,id==='east'?15.6:8.2,id==='east'?10.2:11.4,19.2,1.5,id==='east'?[-14.2,14.2,11.2,18.4]:[-6.9,6.9,14.3,17.9]);}
 for(const c of [0,1,2,3]){const b0=R.filter(b=>b.corner===c)[5],b={...b0,x:b0.x-b0.tx*b0.hw,z:b0.z-b0.tz*b0.hw};goal(b,5.8,9,14.6,1.3);pane(p,b,-5.4,5.4,9.05,13.9,.14,QUARTER[c],{sh:[1,1,.7,.7],night:[.3,OWN]});/* the quarter's colour behind the net */}
 screenBacks(p,R);return p.parts();}

/** What stands on the ground in a bay: a turnstile, a ticket window, a plain arcade (the Laws boards keep theirs), nothing (gates, shops). */
export type GroundKind='turnstile'|'ticket'|'plain'|'shop'|'gate';
export function groundPlan(R=faceRing()):GroundKind[]{const laws=s2LawBoards();return R.map(b=>{if(b.at==='corner')return b.ci===4||b.ci===5?'gate':b.ci===3||b.ci===6||b.ci===0||b.ci===9?'turnstile':b.ci===1||b.ci===8?'ticket':'plain';
 if((b.at==='east'||b.at==='west')&&b.ci<1)return 'gate';if(b.at==='east'&&b.ci>=2&&b.ci<=5)return 'shop';if(laws.some(l=>l.side===b.at&&Math.abs(l.a-b.a)<4))return 'plain';return b.at==='east'?b.ci===1?'ticket':'turnstile':b.at==='west'?b.ci===4?'turnstile':'ticket':b.ci===1?'turnstile':'ticket';});}
/** THE GROUND FLOOR: slanted struts carry the skin and make a deep arcade; in it turnstiles and ticket windows, as at any old ground. */
function ground(p:Pen,R:Bay[],C:Curves){const plan=groundPlan(R);
 // the arcade's back wall and its beam, one face for every straight run: a dark painted dado, a pale line, sea-green panels growing dark under the beam
 const runs:[Bay,number,number][]=[];R.forEach((b,i)=>{if(plan[i]==='gate'||plan[i]==='shop')return;const o=runs[runs.length-1],q=R[i-1];if(o&&q&&b.at!=='corner'&&q.at===b.at&&plan[i-1]!=='gate'&&plan[i-1]!=='shop')o[2]+=2*b.hw;else runs.push([b,-b.hw,b.hw]);});
 for(const [b,a0,a1] of runs){pane(p,b,a0,a1,.86,2.2,.03,DADO,{sh:[1.12,1.12,.95,.95]});pane(p,b,a0,a1,2.2,2.36,.035,SHELL,{far:true,sh:.92});pane(p,b,a0,a1,2.2,6.6,.03,DEEP,{sh:[1.45,1.45,.5,.5]});bar(p,b,a0,a1,6.5,6.95,0,.5,SHELL,'fb');}
R.forEach((b,i)=>{const k=plan[i],e=b.hw,sign=b.at!=='corner'&&(b.at==='east'?b.ci<2:b.ci<1),far={far:true},mark:O={},cm=C.lip(b.s);if(k==='gate')return;
  // the struts: a slim four-sided leg from the bay's end, leaning in up to the lip
  if(!(sign&&b.at==='west'))for(const sg of [-1,1]){const h1=sign?8.75:(C.lip(b.s+sg*b.hw)+cm)/2+.15,a1=sg*b.hw*(sign?.74:.42),h0=k==='shop'?8.7:0,a0=sg*(b.hw-.2),D=(h:number)=>Math.min(1.08,.42+.056*h),F=(s:number,h:number):V=>{const t=(h-h0)/(h1-h0);return at(b,a0+(a1-a0)*t+s*(.36-.08*t),D(h),h);},W=(s:number,h:number):V=>{const t=(h-h0)/(h1-h0);return at(b,a0+(a1-a0)*t+s*(.36-.08*t),.04,h);};
   if(h1-h0<1.2)continue;p.id='strut';p.quad([F(-1,h0),F(1,h0),F(1,h1),F(-1,h1)],N(b,0,1),SHELL,{far:true,sh:[.94,.94,.78,.78]});p.quad([F(-1.1,h0),F(1.1,h0),F(1.1,h1),F(-1.1,h1)],N(b,0,1),SHELL,{fo:true,sh:[.9,.9,.75,.75]});for(const s of [-1,1])p.quad([W(s,h0),F(s,h0),F(s,h1),W(s,h1)],N(b,s,0),SHELL,{far:true,sh:[.72,.8,.6,.55]});p.id='face';}
  if(k==='shop')return;
  // the panels' joints
  for(const a of [-e*.3,e*.3])pane(p,b,a-.045,a+.045,2.36,6.5,.045,DADO,{far:true,sh:[1.05,1.05,.45,.45]});
  pane(p,b,-e+.3,e-.3,6.95,7.5,.03,DEEP,{sh:.62});/* over the beam, under the marks' line (it used to lie in one plane with the back wall below) */
  if(k==='turnstile'){const w=1.9,q=QUARTER[b.q];pane(p,b,-w,w,.02,3,.26,INK,{...mark,sh:[1.5,1.5,.8,.8],night:[.08,2000]});for(const [a,f] of [[-w,'fr'],[0,'f'],[w,'fl']] as const)bar(p,b,a-.15,a+.15,0,3,.1,a?.5:.42,SHELL,f,a?far:mark);pane(p,b,-w-.15,w+.15,3,3.75,.52,q,mark);bar(p,b,-w-.15,w+.15,3,3.75,.05,.52,q,'b',far);bar(p,b,-w-.3,w+.3,3.75,3.95,.04,.5,SHELL,'ft',far);
   for(const s of [-1,1])for(const h of [.6,1.2])pane(p,b,s*w/2-.8,s*w/2+.5,h,h+.09,.4,CREAM,{far:true});}
  if(k==='ticket'){const w=1.35,q=QUARTER[b.q];pane(p,b,-w-.3,w+.3,.9,3.1,.24,SHELL,mark);pane(p,b,-w,w,1.35,2.75,.3,GLASS,{...mark,night:LIT,sh:[1.1,1.1,.7,.7]});pane(p,b,-.07,.07,1.35,2.75,.33,SHELL,far);bar(p,b,-w-.4,w+.4,1.15,1.35,.2,.5,CREAM,'ftb',far);
   const y=3.45,s0=w+.55;p.quad([at(b,-s0,.05,y+.35),at(b,s0,.05,y+.35),at(b,s0,.5,y-.55),at(b,-s0,.5,y-.55)],[b.nx,.6,b.nz],q,mark);p.quad([at(b,-s0,.5,y-.55),at(b,s0,.5,y-.55),at(b,s0,.5,y-.8),at(b,-s0,.5,y-.8)],N(b,0,1),CREAM,far);}});}

/** The island's marks on the band over the ground floor stand in the middle of a bay, clear of the struts (mount.ts). */
export const markA=(span:number,a:number)=>{const k=Math.floor(Math.abs(a)/8)*8;return Math.sign(a)*(k+Math.min(k+8,span))/2;};
/** Called by mount.ts with the bowl's own pieces: what is too small to be seen from afar is drawn near only, then the new outside joins. */
export function faceJoin(parts:Part[]){const B=s2Params().baseY;for(const q of parts){const id=(q as {id?:string}).id;if(q.group!=='outer'||id==='rows')continue;if(q.kind==='beam'||/turnstile(-cap|-hub)?$/.test(id??'')){q.far=true;continue;}if(q.kind!=='mesh'||id!=='dress')continue;let hi=-1e9;for(let i=1;i<q.pos.length;i+=3)hi=Math.max(hi,q.pos[i]-B);const c=q.c.toLowerCase();
  if((hi<2.1&&c!=='#8d8474')||(q.pos.length===18&&c===CREAM))q.far=true;}/* the Laws boards, paving joints, turnstile arms */
 // what pays for the seams and marks in the middle distance: faces of the old wall wholly behind the skin are left out, and specks (under .34 m2: a pixel or two at 230 m) are near only
 const R=faceRing(),C=faceCurves(R),hid=(x:number,h:number,z:number)=>{let bd=1e9,q=false;for(const b of R){const al=(x-b.x)*b.tx+(z-b.z)*b.tz,o=(x-b.x)*b.nx+(z-b.z)*b.nz,d=Math.hypot(Math.max(0,Math.abs(al)-b.hw),Math.min(0,o)*3,Math.max(0,o));if(d<bd){bd=d;q=o>-.3&&o<1.5&&h>C.lip(b.s+al)+.3&&h<26.6;}}return q;};
 for(const q of [...parts]){if(q.group!=='outer'||q.kind!=='mesh'||q.far)continue;const big:number[]=[],small:number[]=[];for(let i=0;i<q.pos.length;i+=9){const v=q.pos.slice(i,i+9) as number[];if([0,3,6].every(k=>hid(v[k],v[k+1]-B,v[k+2])))continue;
   const u=[0,1,2].map(k=>v[k+3]-v[k]),w=[0,1,2].map(k=>v[k+6]-v[k]),A=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;(A<.34?small:big).push(...v);}
  if(big.length===q.pos.length)continue;q.pos=big;if(small.length)parts.push({...q,pos:small,far:true});}
 for(let i=parts.length-1;i>=0;i--){const q=parts[i];if(q.kind==='mesh'&&!q.pos.length)parts.splice(i,1);}
 parts.push(...facePieces());}
const lin=(h:string)=>[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
/** mount.ts paint(): the shade in the corners of the new pieces, and the old wall behind them in sea green. */
export function facePaint(p:Part,P:ArrayLike<number>,N3:ArrayLike<number>,out:Float32Array,outside:(x:number,z:number,nx:number,nz:number,deep:number)=>boolean){const sh=(p as {sh?:number[]}).sh,id=(p as {id?:string}).id;
 if(sh){for(let v=0;v<sh.length;v++){if(id==='crest'){out[v*3]=.2;out[v*3+1]=3.3;out[v*3+2]=.14;}else for(let k=0;k<3;k++)out[v*3+k]*=sh[v];}return;}
 if(p.c!=='#bdb39d')return;const t=lin(TILE),B=s2Params().baseY;for(let v=0;v<out.length/3;v+=3){if(Math.abs(N3[v*3+1])>.5)continue;const x=(P[v*3]+P[v*3+3]+P[v*3+6])/3,z=(P[v*3+2]+P[v*3+5]+P[v*3+8])/3;if(!outside(x,z,N3[v*3],N3[v*3+2],.2))continue;
  for(let e=v;e<v+3;e++){const f=.8+.12*Math.min(1,(P[e*3+1]-B)/8);for(let k=0;k<3;k++)out[e*3+k]=t[k]*f;}}}

/** THE FLIGHT'S BOXES (flight.ts s2Solids): along each wall the struts' zone and the skin, over each corner gate the bow. Local metres over the plaza. */
export type FaceBox={x:number;z:number;hw:number;hd:number;c:number;s:number;h0:number;h1:number;what:'legs'|'skin'|'bow'};
export function faceBoxes():FaceBox[]{const R=faceRing(),C=faceCurves(R),plan=groundPlan(R),sails=faceSails(C),out:FaceBox[]=[];
 const add=(what:FaceBox['what'],b:Bay,a0:number,a1:number,d0:number,d1:number,h0:number,h1:number)=>{const a=(a0+a1)/2,d=(d0+d1)/2;out.push({what,x:b.x+b.tx*a+b.nx*d,z:b.z+b.tz*a+b.nz*d,hw:(a1-a0)/2,hd:(d1-d0)/2,c:b.tx,s:b.tz,h0,h1});};
 R.forEach((b,i)=>{const lip=Math.min(C.lip(b.s),C.lip(b.s-b.hw),C.lip(b.s+b.hw)),m=b.at==='corner'?.3:0,o=out[out.length-1];
  // neighbours on a straight side whose edges lie within 1.5 m share a box
  const j=b.at!=='corner'&&o&&o.what==='skin'&&R[i-1]?.at===b.at&&Math.abs(o.h0-lip)<1.5?o:null;if(j){const w=b.hw;j.x+=b.tx*w;j.z+=b.tz*w;j.hw+=w;j.h0=Math.min(j.h0,lip);}else add('skin',b,-b.hw-m,b.hw+m,0,3.4,lip,SKIN.crest);void plan;});
 for(const id of ['east','south','west','north'] as const){const S=R.filter(b=>b.at===id),b=S[0],w=S.reduce((t,q)=>t+q.hw,0);add('legs',b,-b.hw,2*w-b.hw,0,1.6,8.7,19.6);}
 for(const b of R){if(b.at!=='corner')continue;add('legs',b,-b.hw-.1,b.hw+.1,0,1.4,b.ci===4||b.ci===5?9:3,Math.max(10.4,C.lip(b.s)));const l=C.bow(b.s-b.hw),r=C.bow(b.s+b.hw),top=Math.max(l,r,C.bow(b.s));if(top>SKIN.crest+.3)add('bow',b,-b.hw-.2,b.hw+.2,2.5,3.2,Math.max(SKIN.crest,Math.min(l,r)-SKIN.rim),top);
  /* the sails: what of each stands over this bay, in two steps (narrow below, wide above) */for(const q of sails)for(const [w,y] of [[.5,0],[1,.45]]){const f=(s:number)=>((s-b.s+C.len/2)%C.len+C.len)%C.len-C.len/2,a0=Math.max(-b.hw-.1,f(q.s+(q.l-q.s)*w)),a1=Math.min(b.hw+.1,f(q.s+(q.r-q.s)*w)),hi=Math.max(C.bow(q.l),C.bow(q.s),C.bow(q.r))-SKIN.rim,h0=SKIN.crest+(hi-SKIN.crest)*y;if(a1-a0>.2&&hi>SKIN.crest+.3)add('bow',b,a0,a1,2.5,3.2,h0,w<1?SKIN.crest+(hi-SKIN.crest)*.5:hi);}}
 return out;}
