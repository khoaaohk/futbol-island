// The seven butterflies and the bee: what each looks like (painted by code on one small sheet) and how each one flies. No pictures from anywhere, no imports.
// WING SPACE: a right wing, its hinge at (0, 0), x out to the tip (the forewing's tip is about 1), y forward to the head. Outlines are real ones: fore and hind wing apart, a point with a third
// number is a corner (a scallop, a tail, the peacock's hook). SHEET: a column a kind (the bee last), rows: forewing above, hindwing above, forewing below, hindwing below; a cell is twice as high as wide.
export type Kind={name:string;/** half the wing span, metres (about twice the real one: the island's blossoms are as big as plates, and a phone is small) */span:number;/** wing beats a second, their size, share of time gliding */hz:number;amp:number;glide:number;/** m/s, how nervous */speed:number;nervous:number;/** flies this high over the blossoms */low:number;high:number;/** seconds on a flower, seconds for one opening of the wings, how far open and how far closed (angle over flat) */sit:number;breath:number;open:number;shut:number;/** body and its hair, sRGB */body:readonly [number,number,number];hair:readonly [number,number,number];stout:number;fore:Line;hind:Line};
const {PI,abs,atan2,cos,max,min,sin}=Math;
type Line=readonly (readonly number[])[];
/** An outline in hundredths: x,y or x,y,1 (a corner). */
const L=(s:string):Line=>s.split(' ').map(p=>p.split(',').map((v,i)=>i<2?+v/100:+v));
export const KINDS:readonly Kind[]=[
 {name:'Blue morpho',span:.17,hz:4.3,amp:1,glide:.5,speed:1.5,nervous:.35,low:.5,high:1.7,sit:7,breath:5.5,open:.12,shut:1.42,body:[.10,.08,.09],hair:[.17,.2,.32],stout:.95,
  fore:L('0,3 25,20 55,41 80,55 93,56 96,47 87,28 82,10 80,-6 71,-13 40,-10 10,-6'),
  hind:L('0,2 20,7 48,4 69,-8 77,-27 73,-45 65,-60 52,-73 38,-79 25,-77 14,-66 6,-42 2,-20')},
 {name:'Monarch',span:.136,hz:5.4,amp:.92,glide:.42,speed:1.35,nervous:.4,low:.35,high:1.4,sit:6,breath:4,open:.2,shut:1.45,body:[.06,.05,.06],hair:[.12,.1,.1],stout:1.05,
  fore:L('0,3 25,17 55,35 82,49 95,49 99,40 92,25 80,8 74,-8 64,-16 35,-12 8,-6'),
  hind:L('0,2 20,5 44,1 62,-13 66,-30 61,-46 50,-59 36,-65 23,-62 12,-50 5,-30 2,-12')},
 {name:'Swallowtail',span:.15,hz:6.6,amp:.8,glide:.18,speed:1.6,nervous:.45,low:.4,high:1.6,sit:5,breath:3,open:.35,shut:1.15,body:[.09,.08,.06],hair:[.75,.66,.3],stout:1.05,
  fore:L('0,3 25,20 55,42 82,60 95,63 98,55 90,33 82,12 77,-5 66,-9 35,-9 8,-5'),
  hind:L('0,2 20,5 40,1 54,-12 60,-24 57.5,-33 59,-43 54.5,-50 54.5,-60 48.5,-65.5,1 50,-80 52.5,-95 48.5,-102 43.5,-96 42,-80 38.5,-69,1 30,-70 25,-64.5,1 17,-60 9,-40 3,-18')},
 {name:'Peacock',span:.112,hz:7.4,amp:.9,glide:.3,speed:1.45,nervous:.6,low:.3,high:1.2,sit:8,breath:3.2,open:.08,shut:1.47,body:[.13,.08,.06],hair:[.36,.2,.12],stout:1.2,
  fore:L('0,3 25,21 55,44 78,57 90,57 96.5,49,1 87,40 83,27 86,16 80,3 74,-4,1 60,-8 35,-10 8,-6'),
  hind:L('0,2 22,6 46,3 60,-6 69,-18,1 64.5,-28 67,-38 62,-45 60,-55,1 49,-59 37,-65 24,-63 12,-50 5,-30 2,-12')},
 {name:'Glasswing',span:.106,hz:7.8,amp:.78,glide:.1,speed:.85,nervous:.3,low:.12,high:.8,sit:7,breath:4.6,open:.5,shut:1.4,body:[.14,.09,.07],hair:[.3,.17,.1],stout:.75,
  fore:L('0,3 30,17 60,33 85,43 97,42 100,34 93,21 81,8 68,-4 50,-10 25,-8 6,-5'),
  hind:L('0,2 22,5 45,2 59,-10 62,-25 56,-39 44,-49 30,-51 17,-44 7,-28 2,-12')},
 {name:'Owl butterfly',span:.19,hz:3.5,amp:.95,glide:.3,speed:1.05,nervous:.25,low:.1,high:.7,sit:10,breath:7,open:.7,shut:1.48,body:[.2,.14,.1],hair:[.36,.27,.18],stout:1.15,
  fore:L('0,3 20,21 45,41 70,53 87,54 95,45 93,29 87,12 81,-5 70,-15 40,-12 8,-6'),
  hind:L('0,2 22,8 50,5 70,-8 78,-26 74.5,-36 75,-48 68,-56 65,-67 55,-71 48,-79 38,-77.5 28,-80 16,-67 6,-42 2,-20')},
 {name:'Yellow sulphur',span:.092,hz:8.6,amp:.85,glide:0,speed:1.5,nervous:1,low:.2,high:1.1,sit:4,breath:3.4,open:1.1,shut:1.48,body:[.36,.34,.18],hair:[.8,.74,.36],stout:1,
  fore:L('0,3 25,21 55,43 78,55 89,53 92,44 88,27 82,10 77,-5 66,-12 35,-10 8,-6'),
  hind:L('0,2 22,6 47,3 64,-9 70,-26 67,-43 57,-56 42,-63 27,-62 14,-50 5,-30 2,-12')}];
export const BEE=7,BEE_WING:Line=L('0,3 30,16 70,24 95,16 100,4 88,-8 74,-13,1 70,-24 55,-32 30,-24 8,-8');

const lines=new Map<Line,[number,number][]>();
/** An outline as a fine line of points. */
export function outline(l:Line){let o=lines.get(l);if(o)return o;o=[];const n=l.length,at=(i:number)=>l[(i+n)%n];for(let i=0;i<n;i++){const [p,a,b,q]=[at(i-1),at(i),at(i+1),at(i+2)];
  for(let k=0;k<8;k++){const t=k/8,c=[0,1].map(d=>{const u=a[2]?0:(b[d]-p[d])/2,v=b[2]?0:(q[d]-a[d])/2;return (2*t*t*t-3*t*t+1)*a[d]+(t*t*t-2*t*t+t)*u+(3*t*t-2*t*t*t)*b[d]+(t*t*t-t*t)*v;});o.push([c[0],c[1]]);}}lines.set(l,o);return o;}
/** Where a wing lies on its cell: x0, y0, width, height in wing space, with a hand's width of air round it. */
export function box(l:Line):[number,number,number,number]{const p=outline(l),x=p.map(q=>q[0]),y=p.map(q=>q[1]),m=.025,a=min(...x)-m,b=min(...y)-m;return [a,b,max(...x)+m-a,max(...y)+m-b];}
export const wingOf=(kind:number,hind:boolean):Line=>kind===BEE?BEE_WING:hind?KINDS[kind].hind:KINDS[kind].fore;

type Ctx=CanvasRenderingContext2D;
const rgba=(hex:string,a:number)=>{const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${a})`;};
/** One wing on the easel: everything is drawn in wing space, clipped to the outline. */
function easel(c:Ctx,l:Line,hind:boolean,seed:number){const P=outline(l),R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},T=PI/180,/* the outer edge, seen from the hinge */from=(hind?2:36)*T,to=(hind?-100:-9)*T;
 const path=()=>{c.beginPath();P.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();};
 /** the edge in the direction u (0 = front, 1 = back of the outer edge), k of the way out */
 const rim=(u:number,k=1):[number,number]=>{const a=from+(to-from)*u,X=cos(a),Y=sin(a);let r=0;for(let i=0;i<P.length;i++){const [ax,ay]=P[i],[bx,by]=P[(i+1)%P.length],d=X*(by-ay)-Y*(bx-ax);if(abs(d)<1e-9)continue;const t=(ax*(by-ay)-ay*(bx-ax))/d,s=(ax*Y-ay*X)/d;if(s>=0&&s<=1&&t>r)r=t;}return [X*r*k,Y*r*k];};
 const E={R,rim,fill(inner:string,mid:string,outer:string,x=0,y=0,r=hind?.8:1){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,inner);g.addColorStop(.55,mid);g.addColorStop(1,outer);c.fillStyle=g;c.fillRect(-1,-2,3,3);return E;},
  /** scales: fine strokes that run out from the hinge */grain(dark:string,light:string,a=.16,n=520){c.lineWidth=.005;for(let i=0;i<n;i++){const u=R()*1.24-.12,k=.12+R()*.86,[x,y]=rim(u,k),L=.02+R()*.045;c.strokeStyle=rgba(i%2?dark:light,a*(.4+R()*.6));c.beginPath();c.moveTo(x,y);c.lineTo(x+x*L,y+y*L);c.stroke();}return E;},
  /** a soft edge all round, from outside in */edge(col:string,w:number,soft=3,a=1){for(let i=soft;i>0;i--){c.strokeStyle=rgba(col,i===1?a:a*.34);c.lineWidth=w*2*(1+(i-1)*.28);path();c.stroke();}return E;},
  /** a band along the outer edge, w(u) deep */band(col:string,w:(u:number)=>number,u0=0,u1=1,a=1,off=0){for(let s=2;s>=0;s--){c.fillStyle=rgba(col,s?a*.35:a);c.beginPath();const n=36;for(let i=0;i<=n;i++){const [x,y]=rim(u0+(u1-u0)*i/n,off?1-off:1.1);if(i)c.lineTo(x,y);else c.moveTo(x,y);}for(let i=n;i>=0;i--){const u=u0+(u1-u0)*i/n,[x,y]=rim(u,1-off-w(u)*(1+s*.14));c.lineTo(x,y);}c.fill();}return E;},
  /** veins: the long cell near the hinge and what runs from it to the edge */veins(col:string,w:number,n=hind?7:8,cell=.5,a=1){c.strokeStyle=rgba(col,a);c.lineCap='round';const at=(i:number)=>rim(.06+.86*i/(n-1),cell*(1+.16*sin(i/(n-1)*PI)-.1*(i%2)));
   c.lineWidth=w;c.beginPath();for(const i of [0,n-1]){const [x,y]=at(i),q=rim(i?.75:.2,cell*.5);c.moveTo(0,0);c.quadraticCurveTo(q[0],q[1],x,y);}for(let i=0;i<n;i++){const [x,y]=at(i);if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.stroke();
   for(let i=0;i<n;i++){const [x,y]=at(i),[X,Y]=rim(-.02+1.04*i/(n-1)),q=rim((.06+.86*i/(n-1)+(-.02+1.04*i/(n-1)))/2,(cell+1)/2+.03);c.lineWidth=w*(1-.25*(i%2));c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(q[0],q[1],X,Y);c.stroke();}
   if(hind){c.lineWidth=w*.8;c.beginPath();c.moveTo(0,0);const q=rim(1.02,.5),e=rim(1.05,.97);c.quadraticCurveTo(q[0],q[1],e[0],e[1]);c.stroke();}return E;},
  dots(col:string,off:number,r:number,n:number,u0=.04,u1=.96,long=1){c.fillStyle=col;for(let i=0;i<n;i++){const u=u0+(u1-u0)*(i+.5)/n,[x,y]=rim(u,1-off),s=r*(.8+.4*R());c.beginPath();c.ellipse(x,y,s*long,s,atan2(y,x),0,7);c.fill();}return E;},
  /** a row of half moons that open to the edge */moons(col:string,off:number,r:number,n:number,u0=.03,u1=.97,a=1){c.strokeStyle=rgba(col,a);c.lineWidth=r*.62;c.lineCap='round';for(let i=0;i<n;i++){const u=u0+(u1-u0)*(i+.5)/n,[x,y]=rim(u,1-off),t=atan2(y,x);c.beginPath();c.arc(x,y,r,t+1.9,t+4.4);c.stroke();}return E;},
  blot(col:string,x:number,y:number,rx:number,ry=rx,turn=0,a=1){for(let s=2;s>=0;s--){c.fillStyle=rgba(col,s?a*.3:a);c.beginPath();c.ellipse(x,y,rx*(1+s*.13),ry*(1+s*.13),turn,0,7);c.fill();}return E;},
  /** rings from the outside in: [colour, radius] */eye(x:number,y:number,rings:[string,number][],sx=1){for(const [col,r] of rings)E.blot(col,x,y,r*sx,r);return E;},
  streak(col:string,pts:[number,number][],w:number,a=1){c.lineCap=c.lineJoin='round';for(const s of [1.7,1]){c.strokeStyle=rgba(col,s>1?a*.35:a);c.lineWidth=w*s;c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length-1;i++){const m=[(pts[i][0]+pts[i+1][0])/2,(pts[i][1]+pts[i+1][1])/2];c.quadraticCurveTo(pts[i][0],pts[i][1],m[0],m[1]);}c.lineTo(...pts[pts.length-1]);c.stroke();}return E;},
  wipe(a:number){c.globalCompositeOperation='destination-out';c.fillStyle=`rgba(0,0,0,${a})`;c.fillRect(-1,-2,3,3);c.globalCompositeOperation='source-over';return E;}};
 path();c.clip();return E;}
type Easel=ReturnType<typeof easel>;
/** How each kind is painted: (easel, hindwing, underside). */
const PAINT:((e:Easel,h:boolean,u:boolean)=>void)[]=[
 (e,h,u)=>{if(!u){e.fill('#123a9c','#1f7df0','#39b4ff').grain('#0a3cb4','#8fe0ff',.2).veins('#0b2f88',.007,undefined,.5,.5);if(h)e.band('#0a0b16',v=>.1+.03*sin(v*22)).blot('#0c1330',.06,-.3,.08,.34,.1,.75).moons('#5a78b8',.055,.014,7,.05,.95,.8);else e.band('#0a0b16',v=>.12+.2*(1-v)**2).edge('#0a0b16',.022,2).dots('#f4f7ff',.09,.014,5,.02,.5).blot('#f4f7ff',.76,.44,.03,.014,.6);}
  else{e.fill('#5d4230','#846248','#a98a68').grain('#3d2a1e','#d9bd94',.3).veins('#4a3324',.008,undefined,.5,.7).band('#d5b98e',()=>.02,0,1,.9,.07).band('#4a3324',()=>.045);const ring=(x:number,y:number,r:number)=>e.eye(x,y,[['#d9b873',r],['#1a1412',r*.78],['#7a3b25',r*.46],['#f6f2e4',r*.17]]);if(h){ring(.44,-.14,.075);ring(.5,-.36,.062);ring(.42,-.53,.07);ring(.24,-.56,.05);}else{ring(.62,.32,.06);ring(.62,.12,.075);ring(.56,-.03,.045);e.streak('#d5b98e',[[.4,.3],[.42,.12],[.36,-.05]],.03,.8);}}},
 (e,h,u)=>{const o=u?['#e79a4a','#f0ab5c','#f3bd7c']:['#d9560f','#ee7414','#f58a22'];if(h&&u)e.fill('#eebd7a','#f2c88c','#f4d3a0');else e.fill(o[0],o[1],o[2]);e.grain(u?'#c07830':'#a83c08',u?'#fff0d0':'#ffc060',.16);if(!h&&!u)e.streak('#c23f06',[[.05,0],[.3,.1],[.5,.2]],.05,.3);e.veins('#15100e',h?.017:.019,h?7:7,.52).band('#15100e',v=>h?.135:.12+.27*max(0,1-v*2.6)).edge('#15100e',.03,2);
  if(!h){e.dots(u?'#fff6e4':'#f8d9a4',.24,.022,3,-.02,.24,1.7);e.streak(u?'#f0ab5c':'#f58a22',[[.66,.33],[.72,.36]],.045,.9);}e.dots('#fffaf0',.038,.0125,h?13:13).dots('#fffaf0',.088,.0125,h?12:12,.05,.97);},
 (e,h,u)=>{const y=u?['#f0d468','#f3dd84','#f5e6a2']:['#eebc12','#f6cb1c','#f8d63c'];e.fill(y[0],y[1],y[2]).grain('#b8901c','#fffbd0',.15).veins('#17130f',h?.012:.014,h?7:8,.5);
  if(!h){e.blot('#17130f',.05,.02,.17,.13,.4).streak('#17130f',[[.27,.24],[.29,.1]],.05).streak('#17130f',[[.45,.37],[.47,.2]],.055).band('#17130f',()=>.17).moons(y[1],.055,.021,8).edge('#17130f',.02,2);if(!u)e.band('#c9b85a',()=>.018,.04,.96,.55,.125);}
  else{e.band('#17130f',()=>.3,.02,1.02).band(u?'#7fa6d6':'#3f7be0',()=>.075,.06,.92,.95,.155).band('#17130f',()=>.03,0,1,1,.225).moons(y[1],.07,.026,6,.02,.86).streak('#17130f',[[.02,-.05],[.09,-.3],[.17,-.56]],.03);e.eye(.225,-.56,[['#17130f',.062],['#e5452a',.05],['#f58a3a',.026]]);e.streak('#17130f',[[.47,-.68],[.475,-.82],[.485,-.97]],.09).edge('#17130f',.012,1);}},
 (e,h,u)=>{if(u){e.fill('#4a382c','#5a4535','#3c2e25').grain('#1a120e','#b08a64',.42,800).veins('#120d0b',.008,undefined,.5,.8);for(let i=0;i<9;i++){const k=.24+i*.075;e.streak(i%2?'#1c1410':'#8a6b4e',[e.rim(0,k),e.rim(.3,k+.03),e.rim(.55,k-.02),e.rim(.8,k+.025),e.rim(1,k)],.011,.7);}e.band('#6d5440',()=>.028,0,1,.7,.05);return;}
  e.fill('#7c2b16','#b43a1e','#c2452a').grain('#6b1a0c','#f08a5a',.2).veins('#6b1f10',.007,undefined,.5,.55);
  if(!h){e.blot('#1c1210',.32,.27,.06,.055,.6).blot('#1c1210',.55,.42,.075,.05,.7).blot('#f2d27a',.44,.36,.045,.035,.6);e.eye(.75,.42,[['#f6dc8e',.155],['#211629',.125],['#b5482c',.095],['#6f86d8',.07],['#d7e2ff',.028]],1.05);e.dots('#e6ecff',.19,.0135,5,.24,.8).edge('#4b3a30',.035,3);}
  else{e.blot('#4a3a35',.12,-.3,.17,.3,.2,.6);e.eye(.44,-.2,[['#d9cdb8',.17],['#120d14',.14],['#3b5fd0',.09],['#9cc4ff',.05],['#120d14',.022]],1.02);e.edge('#5a4a40',.045,3);}},
 (e,h,u)=>{e.fill('#dff0ee','#eaf6f4','#dcefee').grain('#ffffff','#a9cfd2',.3,260).wipe(.76);e.veins(u?'#7a4a30':'#4a2a1e',.013,h?6:7,.52).band(u?'#a2562e':'#6e3320',v=>h?.13:.075+.13*(1-v)**2).edge(u?'#8f4a28':'#4a2418',.03,3);if(!h)e.streak('#fdfcf4',[[.6,.33],[.66,.22],[.665,.1]],.05,.95).streak('#e8823a',[[.72,-.03],[.84,.14],[.94,.3]],.022,.6);else e.streak('#e8823a',[e.rim(.08,.935),e.rim(.35,.935),e.rim(.65,.935),e.rim(.95,.935)],.02,.85).dots('#fdfcf4',.05,.009,4,.2,.75);},
 (e,h,u)=>{if(!u){e.fill('#6b4a2e',h?'#3a3f66':'#6f5b52','#2a2030').grain('#1c1420','#b7a184',.2).veins('#251a1c',.008,undefined,.5,.6);if(h)e.band('#12101c',()=>.24).blot('#4a5a9c',.3,-.26,.2,.24,.5,.55);else e.band('#1f1720',()=>.12).band('#d9b26a',v=>.05+.02*sin(v*19),.02,1,.85,.2);e.edge('#1a1318',.025,2);return;}
  e.fill('#a98a62','#c0a277','#8f6f4c').grain('#4a3422','#f3e2bc',.34,700);for(let i=0;i<13;i++){const k=.16+i*.062,w=.02*sin(i*2.4);e.streak(i%3?'#5e452f':'#e9d6ac',[e.rim(-.05,k),e.rim(.2,k+w+.02),e.rim(.42,k-w-.015),e.rim(.64,k+w+.025),e.rim(.86,k-w),e.rim(1.05,k)],i%3?.012:.016,.75);}e.veins('#4e3825',.008,undefined,.5,.75);
  if(h){e.band('#54402e',()=>.1,0,1,.85);e.eye(.43,-.4,[['#4e3825',.188],['#e6c268',.168],['#17110d',.132],['#3a2818',.075]]).streak('#fff4d6',[[.39,-.32],[.36,-.38],[.375,-.45]],.026);e.eye(.5,-.02,[['#e6c268',.05],['#1c140f',.034]]);}else{e.eye(.76,.36,[['#e6c268',.045],['#1c140f',.03]]);e.band('#54402e',()=>.07,0,1,.8);}e.moons('#f0ddb0',.05,.02,h?8:7,.04,.96,.7);},
 (e,h,u)=>{const y=u?['#e8d23a','#e2da50','#d6dc68']:['#ecc400','#f4da00','#f8e614'];e.fill(y[0],y[1],y[2]).grain('#c08a10','#fffde0',.2).veins(u?'#b5a848':'#d9a51c',.008,undefined,.52,.6);
  if(!u)e.band('#2a2119',v=>h?.07*max(.1,1-v):.1+.13*max(0,1-v*1.5)).edge('#a8791a',.012,2);else e.band('#d59a8e',()=>.022).edge('#c98a86',.012,2);if(!h&&!u)e.dots('#f9e472',.1,.011,5,.12,.95);
  if(!h)e.blot(u?'#8a4a3a':'#2a2119',.5,.235,.034,.028,.4);else if(u){e.eye(.36,-.19,[['#b5583e',.05],['#f4f1e4',.03]]);e.blot('#b5583e',.42,-.115,.02);e.dots('#b8875a',.2,.008,7,.1,.9);}else e.blot('#f29a1e',.34,-.2,.05,.045,0,.9);}];
const bee=(e:Easel)=>{e.fill('#f3ead0','#eef2f2','#e6eef2').wipe(.68).veins('#5a4632',.012,6,.45,.75).edge('#5a4632',.02,1,.8);};
/** Paints the sheet, a wing a step (32 cells of size x 2 size). */
export function* paintSheet(c:Ctx,size:number):Generator<undefined,void>{for(let kind=0;kind<=BEE;kind++)for(let row=0;row<4;row++){if(kind===BEE&&row)break;const hind=row%2===1,l=wingOf(kind,hind),[x0,y0,w,h]=box(l),X=kind*size,Y=row*size*2;c.save();c.beginPath();c.rect(X,Y,size,size*2);c.clip();
  /* forewing: out = down the cell, forward = across it; hindwing: out = across, forward = down */if(hind)c.setTransform(size/w,0,0,2*size/h,X-x0*size/w,Y-y0*2*size/h);else c.setTransform(0,2*size/w,size/h,0,X-y0*size/h,Y-x0*2*size/w);
  const e=easel(c,l,hind,kind*97+row*31+7);if(kind===BEE)bee(e);else PAINT[kind](e,hind,row>1);c.restore();yield;}}
