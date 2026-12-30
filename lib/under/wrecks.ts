/** The bow of the cargo ship on the reef, the little ball boat in the bay, the sunken goal. Models and what you bump into. */
import * as T from 'three';
import {Shape,rgb,whole,type Paint,type V3} from './shapes';
import {BOW,GOAL,STERN} from './stretch';
const RED=rgb('#d4543c'),TEAL=rgb('#2a8f96'),TEAL2=rgb('#237a86'),CREAM=rgb('#f6e8c8'),DARK=rgb('#1d2f45'),DECK=rgb('#c79a62'),GOLD=rgb('#eab04a'),ORANGE=rgb('#ee7f3e'),WHITE=rgb('#fffaf0'),ROPE=rgb('#e6d3a6'),INSIDE=rgb('#6b4a37');
type Hull={u0:number;u1:number;steps:number;/** Half width at the rail. */half(u:number):number;/** Height of the rail. */top(u:number):number;rake:number;/** true = this bit of plank is gone. */hole?(u:number,y:number,side:number):boolean};
/** A round ship's body: the rail, wide painted planks, a cream line, a red belly, all in one smooth curve. */
function* hull(s:Shape,o:Hull):Generator<void,void>{const from=s.n,bands:[number,number,V3,number][]=[[0,.42,TEAL,4],[.42,.50,CREAM,1],[.50,1,RED,4]];
 const at=(q:number,w:number,side:number):V3=>{const u=o.u0+(o.u1-o.u0)*q,H=o.half(u),y=o.top(u)*(1-w),round=Math.pow(Math.max(0,1-Math.pow(w,2.7)),.62);return[side*Math.max(.02,H*round*(1-.10*Math.sin(w*3.14)*Math.max(0,q*2-1))),y,u+o.rake*(1-w)*(1-w)*q*q*q];};
 for(const side of [-1,1])for(const [a,b,c,rows] of bands){const i0=s.idx.length;s.sheet(o.steps,rows,(q,v)=>at(q,a+(b-a)*v,side),{c,ao:[1,c===RED?.72:.95],pat:c===CREAM?0:-.8},(o.u1-o.u0)*.8,o.top(0)*(b-a));
  if(o.hole){const keep:number[]=[];for(let i=i0;i<s.idx.length;i+=3){const t=[s.idx[i],s.idx[i+1],s.idx[i+2]],y=(s.pos[t[0]*3+1]+s.pos[t[1]*3+1]+s.pos[t[2]*3+1])/3,u=(s.pos[t[0]*3+2]+s.pos[t[1]*3+2]+s.pos[t[2]*3+2])/3;if(!o.hole(u,y,side))keep.push(...t);}s.idx.length=i0;for(const i of keep)s.idx.push(i);}yield;}
 s.weld(from);yield;
 // the rail: a thick rope of wood along the whole edge
 for(const side of [-1,1]){const n=o.steps,P:V3[]=[];for(let i=0;i<=n;i+=2){const p=at(i/n,0,side);P.push([p[0],p[1]+.05,p[2]]);}s.tube(P,P.map(()=>.12),6,{c:CREAM,tip:[.2,.2]});}}
/** A round window: brass ring, dark glass with a glint. `n` = which way it looks. */
function port(s:Shape,at:V3,yaw:number,r=.26){const o=new Shape(),k=14;o.lathe([0,0,0],[[r*1.32,-.05],[r*1.34,.05],[r*1.16,.10],[r*.98,.05]],k,{c:GOLD,tip:[.2,.4]});o.lathe([0,0,0],[[r,.03],[r*.5,.055],[0,.06]],k,{c:DARK,tip:[0,.12]});
 for(let i=0;i<o.n;i++){const y=o.pos[i*3+1],z=o.pos[i*3+2];o.pos[i*3+1]=-z;o.pos[i*3+2]=y;}s.add(o,at,yaw);}
const ring=(s:Shape,at:V3,R:number,r:number,yaw:number,a:V3,b:V3)=>{for(let k=0;k<4;k++){const P:V3[]=[];for(let i=0;i<=4;i++){const t=(k+i/4)*1.5708+.4;P.push([at[0]+Math.cos(t)*R*Math.cos(yaw),at[1]+Math.sin(t)*R,at[2]-Math.cos(t)*R*Math.sin(yaw)]);}s.tube(P,P.map(()=>r),7,{c:k%2?a:b,tip:[.15,.15]});}};
const HALF=(u:number)=>u<-4.6?2.5*Math.pow(Math.max(0,1-Math.pow((-4.6-u)/4.0,2.4)),.5)+.02:u<1?2.5:2.5*Math.pow(Math.max(0,1-Math.pow((u-1)/7.2,2.1)),.80)+.02,TOP=(u:number)=>3.0+1.35*Math.pow(Math.max(0,u)/8,1.9)+.55*Math.pow(Math.max(0,-u-2)/6,2);
export const CANVAS=rgb('#f4e7c6'),BAND=rgb('#d8705a');
/** The captain's is a sailing ship, as the island's sign and words say (Dec 29 2026: a steamer lay there): a mast where the funnel was, a sail on each, a jib to the bowsprit, and one that
 *  came down and hangs over the side into the water, where one swims in. Old canvas with a red cloth in it, torn at the foot. Nothing solid but what stood there before. */
function* rig(s:Shape):Generator<void,void>{const W:Paint={c:DECK,tip:[0,.3]},to=(a:V3,b:V3,k:number):V3=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k],cloths=[[0,.36,CANVAS],[.36,.62,BAND],[.62,1,CANVAS]] as const;
 s.tube([[0,5.2,-5.35],[0,7.6,-5.45],[0,9.7,-5.6]],[.15,.12,.07],8,W,{ball:true});s.tube([[0,3.9,6.8],[0,4.95,8.9],[0,5.5,10.6]],[.14,.11,.06],7,W,{ball:true});
 for(const [a,b,r] of [[[0,3.70,3.95],[.10,3.84,-1.35],.09],[[0,7.55,3.85],[.30,8.95,.10],.08],[[0,5.93,-5.6],[.05,6.08,-8.9],.07],[[0,8.45,-5.65],[.2,9.35,-7.7],.06]] as [V3,V3,number][])s.tube([a,b],[r,r*.8],6,W);yield;
 /** Between four corners (fore foot, aft foot, aft head, fore head), the wind in it. */
 const sail=(A:V3,B:V3,C:V3,D:V3,full:number,tear:number)=>{for(const [v0,v1,c] of cloths)s.sheet(6,2,(u,w)=>{const v=v0+(v1-v0)*w,q=to(to(A,B,u),to(D,C,u),v);return[q[0]+full*Math.sin(3.14*(.05+u*.92))*Math.sin(3.14*(.12+v*.80)),q[1]+(v?0:tear*(.5+.5*Math.sin(u*19+1))*(u>.02&&u<.98?1:0)),q[2]];},{c,tip:[0,.10]},2.6,1);};
 sail([0,3.82,3.75],[.10,3.96,-1.15],[.30,8.85,.25],[0,7.5,3.72],.55,.24);sail([0,6.03,-5.75],[.05,6.18,-8.7],[.2,9.25,-7.6],[0,8.4,-5.8],.34,.16);yield;
 s.sheet(5,5,(u,v)=>{const q=to(to([0,5.42,10.1],[.32,4.62,4.75],u),[0,7.95,4.2],v);return[q[0]+.42*Math.sin(3.14*u)*Math.sin(3.14*Math.min(1,v+.1)),q[1],q[2]];},{c:CANVAS,tip:[0,.10]},2.2,1);
 // the fallen one: its spar lies on the rail, the cloth hangs straight down (the ship leans)
 s.tube([[-2.46,3.30,-1.2],[-2.52,3.42,1.2],[-2.50,3.62,3.7]],[.09,.10,.07],6,W,{ball:true});
 for(const [v0,v1,c] of cloths)s.sheet(8,2,(u,w)=>{const v=v0+(v1-v0)*w,d=v*(2.6+.30*Math.sin(u*5+.5))-(v>.99?.24*(.5+.5*Math.sin(u*23)):0);return[-2.64+.218*d-.14*Math.sin(u*11+v*2.2)*v,3.34+.24*u-.976*d,-1.0+4.4*u+.10*Math.sin(v*6)];},{c,tip:[.10,0]},2.6,1);}
/** The ship, a part a step. */
export function* sternSteps(sails=false):Generator<void,Shape>{const s=new Shape();
 // the hole in her side (toward the reef), where the footballs rolled out
 yield* hull(s,{u0:-8.4,u1:8.1,steps:30,half:HALF,top:TOP,rake:1.0,hole:(u,y,side)=>side>0&&Math.hypot((u-1.6)/1.75,(y-1.55)/.95)<1+.16*Math.sin(u*9)+.12*Math.sin(y*11)});
 yield;
 for(const [u,y,l,t] of [[.2,1.0,.9,.5],[3.0,2.1,.8,-.6],[.3,2.15,.7,-.3],[2.9,1.0,.9,.35]] as const)s.box([2.38,y,u],[.10,.24,l],{c:TEAL2,tip:[.1,.1]},.25*t,t*.5);
 // deck: planks from end to end, round hatch edge in the middle
 const deck=(u0:number,u1:number,x0:number,x1:number)=>s.sheet(4,6,(q,v)=>{const u=u0+(u1-u0)*v,h=HALF(u)*.97,x=x0+(x1-x0)*q;return[Math.max(-h,Math.min(h,x)),TOP(u)-.32,u];},{c:DECK,pat:-.6,ao:[.92,.92]},.01,0);
 {const a=s.n;deck(-8.1,.3,-2.5,2.5);deck(.3,3.1,-2.5,-1.15);deck(.3,3.1,1.15,2.5);deck(3.1,7.7,-2.5,2.5);for(let i=a;i<s.n;i++){s.p[i*3]=s.pos[i*3+2];s.p[i*3+1]=s.pos[i*3];}}
 yield;
 for(const [x,z,w,d] of [[0,.22,2.5,.18],[0,3.18,2.5,.18],[-1.2,1.7,.18,3.1],[1.2,1.7,.18,3.1]] as const)s.pad([x,2.88,z],[w,.42,d],{c:CREAM,tip:[.1,.3]},8,8);
 s.sheet(2,2,(u,v)=>[(u-.5)*2.2,1.7,.4+2.6*v],{c:INSIDE,ao:[.35,.35]});
 // the cabin: round corners, a warm roof, round windows, a funnel with a football on it
 s.pad([0,4.05,-3.9],[3.2,2.3,3.3],{c:CREAM,ao:[.78,1]},20,5);s.pad([0,5.30,-3.9],[3.75,.30,3.85],{c:ORANGE,tip:[.1,.35]},20,5);s.pad([0,5.85,-3.5],[2.0,1.0,1.9],{c:CREAM,ao:[.8,1]},16,5);s.pad([0,6.42,-3.5],[2.4,.24,2.3],{c:ORANGE,tip:[.1,.35]},16,5);
 yield;
 for(const x of [-.78,.78]){port(s,[x,4.25,-2.24],0,.36);}for(const u of [-4.7,-3.2])for(const side of [-1,1])port(s,[side*1.61,4.25,u],side*1.5708,.34);port(s,[0,5.9,-2.54],0,.30);for(const side of [-1,1])port(s,[side*1.01,5.9,-3.5],side*1.5708,.27);
 yield;
 for(const u of [-5.4,-1.2,4.4])for(const side of [-1,1])port(s,[side*(HALF(u)-.02),TOP(u)-.80,u],side*1.5708,.22);
 yield;
 if(!sails){s.lathe([0,5.2,-5.3],[[.60,0],[.56,.9],[.56,1.0]],16,{c:RED},{lean:[.03,-.14]});s.lathe([.03,6.2,-5.44],[[.575,0],[.57,.62]],16,{c:WHITE},{lean:[.03,-.14]});s.lathe([.05,6.82,-5.53],[[.57,0],[.60,.42],[.66,.52],[.50,.55],[.42,.2],[0,.1]],16,{c:RED,tip:[0,.2]},{lean:[.03,-.14]});}
 // the mast, its yard, ropes to both ends, a lantern
 yield;
 s.tube([[0,2.6,4.1],[0,6.2,4.0],[0,8.9,3.85]],[.17,.13,.08],8,{c:DECK,tip:[0,.3]},{ball:true});s.tube([[-1.35,7.35,3.92],[1.35,7.35,3.92]],[.07,.07],6,{c:DECK});s.blob([0,9.05,3.85],[.20,.22,.20],{c:GOLD,tip:[.4,.6]},{seg:10,rings:6});
 for(const e of [sails?[0,5.45,10.5]:[0,4.45,8.7],sails?[0,9.6,-5.6]:[0,6.5,-3.3],[1.9,3.0,1.6],[-1.9,3.0,1.6]] as V3[]){const P:V3[]=[];for(let i=0;i<=5;i++){const t=i/5;P.push([e[0]*t,8.5+(e[1]-8.5)*t-.7*Math.sin(3.14*t)*(Math.abs(e[0])>1?.2:1),3.86+(e[2]-3.86)*t]);}s.tube(P,P.map(()=>.032),4,{c:ROPE});}
 // a pennant, a lifebuoy, the anchor, a rail round the bow, the screw and the rudder
 yield;
 s.sheet(8,3,(u,v)=>[.10+1.7*u,8.35-.75*v*(1-u*.55)-.10*u-.12*u*v,3.86+.16*Math.sin(u*6)],{c:RED,tip:[0,.2],sway:[0,0]});
 ring(s,[1.30,3.75,-2.12],.34,.10,0,ORANGE,WHITE);
 yield;
 for(const side of [-1,1]){for(const u of [4.6,6.0,7.3]){const x=side*HALF(u)*.96;s.tube([[x,TOP(u),u+.2],[x,TOP(u)+.75,u+.2]],[.045,.045],5,{c:CREAM});}const P=[4.6,5.4,6.2,7.0,7.8,8.3].map(u=>[side*HALF(u)*.96,TOP(u)+.75,u+.25+(u>7?.35*(u-7):0)] as V3);s.tube(P,P.map(()=>.05),5,{c:CREAM});
  const a=6.3,x=side*(HALF(a)+.02);s.tube([[x,TOP(a)-.55,a+.5],[x+side*.08,TOP(a)-1.65,a+.4]],[.07,.07],6,{c:DARK});s.tube([[x+side*.10,TOP(a)-1.30,a-.12],[x+side*.12,TOP(a)-1.70,a+.12],[x+side*.12,TOP(a)-1.78,a+.4],[x+side*.12,TOP(a)-1.70,a+.68],[x+side*.10,TOP(a)-1.30,a+.92]],[.03,.075,.09,.075,.03],6,{c:DARK});}
 yield;
 s.pad([0,1.2,-8.75],[.18,2.0,.95],{c:RED},8,6);for(let i=0;i<4;i++){const a=i*1.571+.5;s.sheet(3,4,(u,v)=>{const w=(u-.5)*.62*Math.sin(.5+2.3*v),R=.10+.85*v;return[Math.cos(a)*R-Math.sin(a)*w,1.0+Math.sin(a)*R+Math.cos(a)*w,-8.35+w*.5];},{c:GOLD,tip:[0,.4]});}s.blob([0,1.0,-8.40],[.18,.18,.26],{c:GOLD,tip:[.3,.3]},{seg:10,rings:6});
 if(sails){yield;yield* rig(s);}
 return s.ground(2.2,.62);}
export const sternShape=()=>whole(sternSteps());
const BOW_HALF=(u:number)=>1.98*Math.pow(Math.max(0,1-Math.pow(Math.max(0,(u+1)/6.6),2.1)),.72)+.02,BOW_TOP=(u:number)=>2.75+.85*Math.pow(Math.max(0,u+1)/6.4,1.8);
export function bowShape(){const s=new Shape(),half=BOW_HALF,top=BOW_TOP;
 whole(hull(s,{u0:-4.6,u1:5.4,steps:22,half,top,rake:1.0,hole:(u,y)=>u<-3.2+.55*Math.sin(y*5.2)+.35*Math.sin(y*11+1)}));
 {const a=s.n;s.sheet(4,8,(q,v)=>{const u=-2.9+7.9*v,h=half(u)*.97;return[(q-.5)*2*h,top(u)-.30,u];},{c:DECK,pat:-.6});for(let i=a;i<s.n;i++){s.p[i*3]=s.pos[i*3+2];s.p[i*3+1]=s.pos[i*3];}}
 // the wall inside, so the broken end shows a hold and not two empty shells
 s.sheet(8,8,(q,v)=>{const w=v,H=half(-2.3)*Math.pow(Math.max(0,1-Math.pow(w,2.7)),.62)*.97;return[(q-.5)*2*H,(top(-2.3)-.32)*(1-w)+.03,-2.3];},{c:rgb('#9a6a45'),pat:-.7,ao:[.85,.55]},.01,3);s.pad([0,.95,-2.36],[.9,1.35,.10],{c:DARK},12,5);
 for(const u of [-1.8,.3,2.2])for(const side of [-1,1])port(s,[side*(half(u)-.01),top(u)-.75,u],side*(1.5708-(u>1?.25:0)),.24);
 for(const u of [-2.9,-1.6])for(const side of [-1,1]){const x=side*half(u)*.93;s.tube([[x*.3,.18,u],[x*.8,.5,u],[x,1.4,u],[x,top(u)-.1,u]],[.09,.09,.09,.08],5,{c:INSIDE,ao:[.7,.9]});}
 for(const side of [-1,1]){const P=[.8,2.0,3.2,4.2,5.0,5.4].map(u=>[side*half(u)*.96,top(u)+.62,u+(u>4?.5*(u-4)+.2:.1)] as V3);s.tube(P,P.map(()=>.045),5,{c:CREAM});for(const u of [.8,2.6,4.2])s.tube([[side*half(u)*.96,top(u),u+.1],[side*half(u)*.96,top(u)+.62,u+.12]],[.04,.04],5,{c:CREAM});}
 s.pad([0,2.85,1.4],[1.0,.55,1.0],{c:ORANGE,tip:[.1,.3]},12,5);s.tube([[0,2.5,-.9],[-.12,4.2,-1.15],[-.3,5.2,-1.4]],[.15,.12,.09],8,{c:DECK,tip:[0,.3]},{ball:true});
 return s.ground(1.4,.62);}
export function goalShape(){const s=new Shape(),w=2.1,h=2,P:Paint={c:WHITE,tip:[.5,.5]};
 for(const x of [-w,w]){s.tube([[x,-.3,0],[x,h,0]],[.09,.09],10,P);s.tube([[x,h,0],[x,h*.94,-.7],[x,-.1,-1.5]],[.04,.04,.04],5,P);}s.tube([[-w-.09,h,0],[w+.09,h,0]],[.09,.09],10,P);
 return s;}
/** The net: a sheet read as string by its own small shader. */
export function goalNet(){const s=new Shape(),w=2.05;s.sheet(8,6,(u,v)=>{const x=(u-.5)*2*w,sag=.16*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);return[x,1.95-2.0*v*v-.05*v,-.06-1.5*Math.pow(v,.62)-sag];},{c:WHITE},21,14);
 for(const x of [-w,w])s.sheet(3,4,(u,v)=>[x,1.95*(1-v)-.05,-.06-(1.45*Math.pow(v,.62))*u],{c:WHITE},8,11);return s;}

/** What nobody can pass, in a wreck's own frame: the hull as it is drawn (rails count as its edge), boxes (middle, half sizes), posts (from, to, how thick: masts, a yard, a pennant). */
type HullSide={u0:number;u1:number;half(u:number):number;top(u:number):number;/** Rail over the edge: from, to, how high. */rail:readonly [number,number,number]};
export type Solid={inv:T.Matrix4;mat:T.Matrix4;/** Further than this from its middle (across, along) nothing is asked; 8, 14 when not given. */reach?:readonly [number,number];/** The same for something that stands upright, in the sea's own directions: further off along x or z than this nobody need be turned into its frame (the railway has 59 of them). */far?:number;boxes:readonly (readonly [number,number,number,number,number,number])[];hull?:HullSide;posts?:readonly (readonly [number,number,number,number,number,number,number])[]};
/** A whole ship in other paint: 1 the night boat of the trench, 2 the captain's (she has sails), 3 the trawler of the kelp. */
export const shipShape=(n=0)=>whole(shipSteps(n));
export function* shipSteps(n=0):Generator<void,Shape>{const s=yield* sternSteps(n===2);yield;const to=[null,['#24476e','#1e3c60','#d8a53c','#3f5f86'],['#8a2f3c','#742733','#2f5f7d','#d8a53c'],['#e0a13a','#cf8f2c','#2f7f6a','#d4543c']][n];if(!to)return s;const from=[TEAL,TEAL2,RED,ORANGE],near=(k:number,c:V3)=>Math.abs(s.col[k]-c[0])+Math.abs(s.col[k+1]-c[1])+Math.abs(s.col[k+2]-c[2])<.004,C=to.map(rgb);for(let i=0;i<s.col.length;i+=3)for(let q=0;q<4;q++)if(near(i,from[q])){s.col[i]=C[q][0];s.col[i+1]=C[q][1];s.col[i+2]=C[q][2];break;}return s;}
export const frame=(x:number,y:number,z:number,yaw:number,pitch:number,roll:number)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),new T.Vector3(1,1,1));
const S=(mat:T.Matrix4,boxes:Solid['boxes'],o:Partial<Solid>={}):Solid=>({mat,inv:mat.clone().invert(),boxes,far:o.reach&&Math.abs(mat.elements[5]-1)<1e-9?Math.hypot(...o.reach):undefined,...o});
/** Is the way from a to b (or a place: b = a) certainly out of its reach? */
export const beyond=(s:Solid,ax:number,az:number,bx=ax,bz=az)=>{if(!s.far)return false;const e=s.mat.elements,x=e[12],z=e[14],R=s.far;return Math.min(ax,bx)>x+R||Math.max(ax,bx)<x-R||Math.min(az,bz)>z+R||Math.max(az,bz)<z-R;};
export const boxSolid=S;
export const shipSolid=(m:T.Matrix4)=>S(m,[[0,4.1,-3.9,1.65,1.4,1.7],[0,5.9,-3.5,1.1,.7,1.05],[0,6.2,-5.4,.62,1.3,.6],[0,1.2,-8.7,.4,1.2,.6]],{hull:{u0:-8.4,u1:8.1,half:HALF,top:TOP,rail:[4.6,8.4,.75]},posts:[[0,2.6,4.1,0,9.1,3.85,.16],[-1.35,7.35,3.92,1.35,7.35,3.92,.08],[.1,8,3.86,1.75,7.75,3.86,.3]]});
export function wreckFrames(floor:(x:number,z:number)=>number){
 const stern=frame(STERN.x,floor(STERN.x,STERN.z)-.55,STERN.z,STERN.yaw,STERN.pitch,STERN.roll),bow=frame(BOW.x,floor(BOW.x,BOW.z)-.7,BOW.z,BOW.yaw,BOW.pitch,BOW.roll),goal=frame(GOAL.x,floor(GOAL.x,GOAL.z)-.05,GOAL.z,GOAL.yaw,0,.05);

 return{stern,bow,goal,solids:[shipSolid(stern),
  S(bow,[[0,2.85,1.4,.5,.28,.5]],{hull:{u0:-4.3,u1:5.4,half:BOW_HALF,top:BOW_TOP,rail:[.8,5.4,.64]},posts:[[0,2.5,-.9,-.3,5.3,-1.4,.15]]}),
  S(goal,[[-2.1,1,0,.1,1,.1],[2.1,1,0,.1,1,.1],[0,2,0,2.1,.1,.1]]),
 ]};}
/** Push `q` (in the wreck's frame) out to `r` from its hull. The side leans with the drawn planks; over the rail it goes up. */
function hullPush(h:HullSide,q:T.Vector3,r:number){const u=Math.max(h.u0,Math.min(h.u1,q.z)),edge=h.top(u)+(u>h.rail[0]&&u<h.rail[1]?h.rail[2]:.12);if(q.y>edge+r||q.y<-3)return false;
 const w=1-Math.max(0,Math.min(1,q.y/edge)),lean=((u-h.u0)/(h.u1-h.u0))**3*(1-w)*(1-w),z=q.z-lean,v=Math.max(h.u0,Math.min(h.u1,z));if(z>h.u1+r||z<h.u0-r)return false;
 const round=Math.pow(Math.max(0,1-Math.pow(w,2.7)),.62),W=h.half(v)*round,s=Math.max(-2.5,Math.min(2.5,(h.half(Math.min(h.u1,v+.2))-h.half(Math.max(h.u0,v-.2)))*2.5*round)),e=q.x<0?-1:1,ax=Math.abs(q.x)-W,out=z-v;
 let d,nx,nz;if(Math.abs(out)>1e-5){const x=Math.max(0,ax);d=Math.hypot(x,out);nx=x/d;nz=out/d;}else{const l=Math.hypot(1,s);d=ax/l;nx=1/l;nz=-s/l;if(z-h.u0<-d){d=h.u0-z;nx=0;nz=-1;}}
 if(d>=r)return false;const up=q.y-edge;if(up>0&&d>0){const c=Math.hypot(up,d);if(c>=r)return false;const k=(r-c)/c;q.y+=up*k;q.x+=e*nx*d*k;q.z+=nz*d*k;return true;}
 if(edge+r-q.y<r-d)q.y=edge+r;else{q.x+=e*nx*(r-d);q.z+=nz*(r-d);}return true;}
/** Out of one wreck, all its parts. true = it had to move. */
export function wreckPush(s:Solid,q:T.Vector3,r:number){let hit=!!s.hull&&hullPush(s.hull,q,r);
 for(const b of s.boxes){const ax=q.x-b[0],ay=q.y-b[1],az=q.z-b[2],ox=b[3]+r-Math.abs(ax),oy=b[4]+r-Math.abs(ay),oz=b[5]+r-Math.abs(az);if(ox<=0||oy<=0||oz<=0)continue;hit=true;if(ox<=oy&&ox<=oz)q.x+=Math.sign(ax||1)*ox;else if(oy<=oz)q.y+=Math.sign(ay||1)*oy;else q.z+=Math.sign(az||1)*oz;}
 for(const p of s.posts??[]){const dx=p[3]-p[0],dy=p[4]-p[1],dz=p[5]-p[2],t=Math.max(0,Math.min(1,((q.x-p[0])*dx+(q.y-p[1])*dy+(q.z-p[2])*dz)/(dx*dx+dy*dy+dz*dz))),x=q.x-p[0]-dx*t,y=q.y-p[1]-dy*t,z=q.z-p[2]-dz*t,d=Math.hypot(x,y,z),R=p[6]+r;if(d>=R)continue;hit=true;const k=d>1e-4?R/d-1:0;q.x+=x*k+(d>1e-4?0:R);q.y+=y*k;q.z+=z*k;}
 return hit;}
const wa=new T.Vector3(),wb=new T.Vector3(),wc=new T.Vector3(),wd=new T.Vector3();
/** How far you see from `a` toward `b` before a wreck is in the way (0..1). `r` = room round the line. */
export function wreckSight(s:Solid,a:T.Vector3,b:T.Vector3,r0:number,wide=0){wa.copy(a).applyMatrix4(s.inv);wb.copy(b).applyMatrix4(s.inv);{const X=s.reach?.[0]??8,Z=s.reach?.[1]??12;if(Math.min(wa.x,wb.x)>X||Math.max(wa.x,wb.x)<-X||Math.min(wa.z,wb.z)>Z||Math.max(wa.z,wb.z)<-Z)return 1;}
 let free=1;const n=Math.max(4,Math.ceil(wa.distanceTo(wb)/.4));for(let i=1;i<=n;i++){const r=r0+wide*(1-i/n);wc.lerpVectors(wa,wb,i/n);wd.copy(wc);const all=s.posts;let hit=!!s.hull&&hullPush(s.hull,wd,r);if(!hit)for(const q of s.boxes)if(Math.abs(wc.x-q[0])<q[3]+r&&Math.abs(wc.y-q[1])<q[4]+r&&Math.abs(wc.z-q[2])<q[5]+r){hit=true;break;}
  if(!hit&&all)for(const p of all){const dx=p[3]-p[0],dy=p[4]-p[1],dz=p[5]-p[2],t=Math.max(0,Math.min(1,((wc.x-p[0])*dx+(wc.y-p[1])*dy+(wc.z-p[2])*dz)/(dx*dx+dy*dy+dz*dz)));if(Math.hypot(wc.x-p[0]-dx*t,wc.y-p[1]-dy*t,wc.z-p[2]-dz*t)<p[6]+Math.max(r,.21)){hit=true;break;}}
  if(hit){free=(i-1)/n;break;}}
 return free;}
