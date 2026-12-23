/** The cargo ship that broke in two (its bow on the reef, its stern in the bay), the sunken goal, the footballs. Models and what you bump into. */
import * as T from 'three';
import {Shape,rgb,type Paint,type V3} from './shapes';
import {BOW,GOAL,STERN} from './stretch';
const RED=rgb('#c8452f'),RUST=rgb('#a8562f'),TEAL=rgb('#2f8f8d'),CREAM=rgb('#f3e2bd'),DARK=rgb('#2b3442'),DECK=rgb('#b98a55'),GOLD=rgb('#e6a93a'),ORANGE=rgb('#ee7b32'),WHITE=rgb('#fffaf0');
/** A ship's side: bands of colour along u, from the rail down to the keel and up again. half(u) = half width, `ragged` breaks its end. */
function hull(s:Shape,u0:number,u1:number,half:(u:number)=>number,top:(u:number)=>number,ragged:number,steps:number,rake=0){
 const bands:[number,number,V3][]=[[0,.10,CREAM],[.10,.42,TEAL],[.42,.50,CREAM],[.50,.80,RED],[.80,1,RUST]];
 for(const side of [-1,1])for(const [a,b,c] of bands){const rows=b-a>.25?2:1;s.sheet(steps,rows,(q,v)=>{const w=a+(b-a)*v,torn=ragged*(.55*Math.sin(w*17+side)+.45*Math.sin(w*41+side*2)),u=u0+(u1+torn-u0)*q+rake*(1-w)*q*q,H=half(u0+(u1-u0)*q),y=top(u)*(1-w);
   const x=H*(w<.5?1-.06*w:Math.pow(Math.max(0,1-Math.pow((w-.5)*2,2.6)),.5)*.97);return[side*x,y,u];},{c,ao:[1,.8],pat:c===RUST||c===RED?.5:.28,ps:.55},(u1-u0)*.8,top(0)*(b-a)*.8);}
}
const port=(s:Shape,x:number,y:number,u:number,side:number)=>{const ring=(r0:number,r1:number,d:number,P:Paint)=>s.sheet(8,1,(q,v)=>{const a=q*6.2832,r=r0+(r1-r0)*v;return[x+side*d,y+Math.sin(a)*r,u+Math.cos(a)*r];},P);ring(0,.24,.035,{c:DARK});ring(.21,.34,.05,{c:GOLD,tip:[.3,0]});};
export function sternShape(){const s=new Shape(),W=2.9;
 const half=(u:number)=>W*Math.pow(Math.min(1,Math.max(0,(u+9.3)/4.5)),.42);hull(s,-9.2,7,half,u=>4.3+.05*Math.max(0,-u-3)**1.5,1.5,9);
 s.sheet(6,1,(q,v)=>[(q-.5)*2*half(-9.05)*.98,4.6*(1-v)+.5*v,-9.15+.7*v],{c:TEAL,ao:[1,.7],pat:.3},3,3);
 // the deck, with a wide hatch you look down through
 const deck=(x0:number,x1:number,u0:number,u1:number)=>s.sheet(2,4,(q,v)=>{const u=u0+(u1-u0)*v,h=half(u)*.99;return[Math.max(-h,Math.min(h,x0+(x1-x0)*q)),4.22,u];},{c:DECK,pat:.4,ao:[.9,.9]},(x1-x0),(u1-u0));
 deck(-3,3,-9,-2.6);deck(-3,-1.7,-2.6,5.6);deck(1.7,3,-2.6,4.7);deck(-1.7,1.7,1.4,2.3);
 for(const u of [-5.8,-2.6,.8,4.2])for(const side of [-1,1])s.box([side*(half(u)-.12),2.2,u],[.16,4.1,.22],{c:RUST,ao:[.5,.8]});
 for(const u of [-5.5,-3.6,-1.7,.2,2.1])for(const side of [-1,1])port(s,side*half(u)*.985,3.05,u,side);
 // the house, its windows, a leaning funnel
 s.box([0,5.35,-6],[3.7,2.2,3.6],{c:CREAM,ao:[.75,1],pat:.25,ps:.7});s.box([0,6.55,-6],[4.2,.22,4.1],{c:ORANGE,tip:[.2,.2]});s.box([0,7.15,-6.5],[2.3,1.1,1.9],{c:CREAM,ao:[.8,1]});s.box([0,7.78,-6.5],[2.6,.18,2.2],{c:ORANGE,tip:[.2,.2]});
 for(const u of [-7,-6,-5])for(const side of [-1,1])s.box([side*1.86,5.65,u],[.05,.62,.62],{c:DARK});for(const x of [-1.1,0,1.1])s.box([x,5.65,-4.18],[.68,.66,.05],{c:DARK});
 s.tube([[0,7.7,-7],[.15,9,-7.25],[.3,10.1,-7.45]],[.55,.55,.62],9,{c:RED,ao:[.8,1]},{open:true});s.tube([[.13,8.75,-7.2],[.21,9.35,-7.32]],[.585,.60],9,{c:CREAM});
 s.tube([[0,4.2,3.2],[.5,7.2,3.5],[1.2,9.2,3.9]],[.15,.12,.08],6,{c:DECK,ao:[.6,1]});s.tube([[-1.3,7.7,3.6],[2.3,7.0,3.6]],[.07,.07],4,{c:DECK});s.tube([[.95,8.6,3.8],[-2.6,4.4,5.2]],[.025,.025],3,{c:CREAM});
 s.sheet(4,4,(q,v)=>[(q-.5)*3.2*(1-.15*v),7.45-.7*q-1.9*v*(1-.3*Math.abs(q-.5)),3.62+.5*Math.sin(v*2.2+q*3)],{c:CREAM,pat:.5,ao:[1,.7],sway:[0,.5]},2,2);
 // rudder and screw
 s.box([0,1.4,-9.7],[.16,2.4,1.1],{c:RUST});for(let i=0;i<4;i++){const a=i*1.571+.5;s.sheet(2,2,(u,v)=>{const w=(u-.5)*.55*Math.sin(.4+2.3*v),R=.12+.95*v;return[Math.cos(a)*R-Math.sin(a)*w,1.2+Math.sin(a)*R+Math.cos(a)*w,-9.15+w*.5];},{c:GOLD,tip:[0,.4]});}
 for(const [x,u,r] of [[1.6,8.6,.36],[-2.4,9.5,.36],[3.9,5.5,.36]] as const)s.tube([[x,.3,u],[x+.7,.3,u+.5]],[r,r],8,{c:ORANGE,pat:.2});
 return s.ground(3.4,.5);}
export function bowShape(){const s=new Shape(),half=(u:number)=>2.05*Math.pow(Math.max(0,1-Math.pow(Math.max(0,(u+1)/6.6),2.1)),.62)+.03;
 hull(s,-4.6,5.5,half,u=>3+.055*Math.max(0,u)**1.6,-1.1,9,.9);
 s.sheet(3,5,(q,v)=>{const u=-3+7.6*v,h=half(u)*.97;return[(q-.5)*2*h,2.72+.04*Math.max(0,u)**1.5,u];},{c:DECK,pat:.4},3,6);
 for(const u of [-2.4,-.4,1.6])for(const side of [-1,1])port(s,side*half(u)*.985,2.15,u,side);
 for(const side of [-1,1])s.tube([[side*.9,2.1,4.7],[side*1.05,1.2,4.9]],[.10,.10],5,{c:GOLD});s.box([0,3.2,1.6],[.9,.7,.9],{c:ORANGE});s.tube([[0,2.8,-1],[-.3,5.2,-1.5]],[.13,.08],6,{c:DECK});
 return s.ground(1.6,.55);}
export function goalShape(){const s=new Shape(),w=2.1,h=2,P:Paint={c:WHITE,tip:[.5,.5]};
 for(const x of [-w,w]){s.tube([[x,-.3,0],[x,h,0]],[.085,.085],7,P);s.tube([[x,h,0],[x,h*.94,-.7],[x,-.1,-1.5]],[.04,.04,.04],5,P);}s.tube([[-w-.08,h,0],[w+.08,h,0]],[.085,.085],7,P);
 return s;}
/** The net: a sheet read as string by its own small shader. */
export function goalNet(){const s=new Shape(),w=2.05;s.sheet(8,6,(u,v)=>{const x=(u-.5)*2*w,sag=.16*Math.sin(Math.PI*u)*Math.sin(Math.PI*v);return[x,1.95-2.0*v*v-.05*v,-.06-1.5*Math.pow(v,.62)-sag];},{c:WHITE},21,14);
 for(const x of [-w,w])s.sheet(3,4,(u,v)=>[x,1.95*(1-v)-.05,-.06-(1.45*Math.pow(v,.62))*u],{c:WHITE},8,11);return s;}

/** What the diver and the eye cannot pass: boxes in a wreck's own frame (middle, half sizes). */
export type Solid={inv:T.Matrix4;mat:T.Matrix4;boxes:readonly (readonly [number,number,number,number,number,number])[]};
const frame=(x:number,y:number,z:number,yaw:number,pitch:number,roll:number)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')),new T.Vector3(1,1,1));
export function wreckFrames(floor:(x:number,z:number)=>number){
 const stern=frame(STERN.x,floor(STERN.x,STERN.z)-.55,STERN.z,STERN.yaw,STERN.pitch,STERN.roll),bow=frame(BOW.x,floor(BOW.x,BOW.z)-.7,BOW.z,BOW.yaw,BOW.pitch,BOW.roll),goal=frame(GOAL.x,floor(GOAL.x,GOAL.z)-.05,GOAL.z,GOAL.yaw,0,.05);
 const S=(mat:T.Matrix4,boxes:Solid['boxes']):Solid=>({mat,inv:mat.clone().invert(),boxes});
 return{stern,bow,goal,solids:[
  S(stern,[[-2.9,2.1,-1,.22,2.2,7.6],[2.9,2.1,-1,.22,2.2,7.6],[0,.1,-1,2.6,.4,8.2],[0,4.2,-6,2.9,.2,3.4],[-2.3,4.2,1.5,.6,.15,4],[2.3,4.2,1,.6,.15,3.6],[0,5.6,-6,1.9,1.6,1.9],[0,7.2,-6.5,1.2,.7,1],[0,2.3,-8.8,2.6,2.3,.4],[.15,8.9,-7.2,.5,1.4,.5]]),
  S(bow,[[0,1.4,-1,1.75,1.5,3.4],[0,1.6,3.4,.8,1.6,1.4]]),
  S(goal,[[-2.1,1,0,.1,1,.1],[2.1,1,0,.1,1,.1],[0,2,0,2.1,.1,.1]]),
 ]};}
