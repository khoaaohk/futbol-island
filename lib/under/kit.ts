/** The models behind kinds.ts, built once in a few milliseconds from shapes.ts: `lod` 0 = near you, 1 = further off. */
import type * as T from 'three';
import {Shape,dice,rgb,type Paint,type V3} from './shapes';
import type {KindId} from './kinds';
const ROCK=rgb('#7d6f8f'),ROCK2=rgb('#9a8a96'),WOOD=rgb('#a9713f'),WOOD2=rgb('#7d4f2c'),STALK=rgb('#d8c6a4');
const TAU=Math.PI*2;
type Lod=0|1;
const pick=<X,>(l:Lod,a:X,b:X)=>l?b:a;

function branch(s:Shape,at:V3,h:number,n:number,thick:number,seed:number,l:Lod,P:Paint,spread=.9,fork=true){
 const r=dice(seed),seg=pick(l,5,3);
 for(let i=0;i<n;i++){const a=i/n*TAU+r()*.9,b=(.25+r()*.75)*spread,H=h*(.65+r()*.45),bend=(r()-.5)*.5;
  const pt=(t:number):V3=>[at[0]+Math.cos(a+bend*t)*b*H*.62*t,at[1]+H*t*(1-.12*b*t),at[2]+Math.sin(a+bend*t)*b*H*.62*t];
  s.tube([pt(0),pt(.5),pt(1)],[thick*1.15,thick*.9,thick*.62],seg,{...P,tip:[0,P.tip?.[1]??.75]});
  if(fork)for(let k=0;k<pick(l,2,1);k++){const t0=.4+k*.22,q=pt(t0),a2=a+(k?-1:1)*(.8+r()*.5),L=H*(.36+r()*.14);s.tube([q,[q[0]+Math.cos(a2)*L*.42,q[1]+L*.55,q[2]+Math.sin(a2)*L*.42],[q[0]+Math.cos(a2)*L*.55,q[1]+L,q[2]+Math.sin(a2)*L*.55]],[thick*.85,thick*.75,thick*.5],seg,{...P,tip:[.15,P.tip?.[1]??.75]});}}
 return s;}
function rock(s:Shape,at:V3,r:V3,seed:number,l:Lod){return s.blob(at,r,{c:seed%2?ROCK:ROCK2,tip:[0,.12],pat:.35,ps:.5},{seg:pick(l,14,8),rings:pick(l,8,4),rough:.15,freq:1.25,seed,low:.75});}
function brain(s:Shape,at:V3,r:number,slot:.5|1,l:Lod){return s.blob(at,[r,r*.8,r],{slot,tip:[0,.28],pat:.75,ps:.36},{seg:pick(l,12,7),rings:pick(l,6,4),rough:.05,freq:1.2,seed:r*7,low:.8});}
/** Stacked round shelves on a short foot: thin rims, light edges. */
function table(s:Shape,at:V3,r:number,h:number,tiers:number,slot:.5|1,l:Lod,seed=1){
 const d=dice(seed);s.tube([[at[0],at[1],at[2]],[at[0],at[1]+h*.6,at[2]],[at[0],at[1]+h,at[2]]],[r*.22,r*.13,r*.3],pick(l,6,4),{slot,ao:[.5,.6]});
 for(let k=0;k<tiers;k++){const y=at[1]+h*(1-k*.42),R=r*(1-k*.13)*(k?.72:1),ox=at[0]+(k?(d()-.5)*r*1.1:0),oz=at[2]+(k?(d()-.5)*r*1.1:0),w=d()*9;
  const rim=(a:number)=>R*(1+.09*Math.sin(a*3+w)+(l?0:.05)*Math.sin(a*7+w*2));
  s.sheet(pick(l,24,11),pick(l,3,2),(u,v)=>{const a=u*TAU,q=rim(a)*v;return[ox+Math.cos(a)*q,y+.16*R*v*v+.04*R*v*Math.sin(a*4+w),oz+Math.sin(a)*q];},{slot,tip:[.04,.6],pat:.55,ps:1,ao:[.8,1]},R*3.4,R*1.1);
  if(!l||!k)s.sheet(pick(l,16,7),1,(u,v)=>{const a=u*TAU,q=rim(a)*(1-v*.8);return[ox+Math.cos(a)*q,y+.16*R*(1-v)-.03*R-.14*R*v,oz+Math.sin(a)*q];},{slot,ao:[.7,.3]});}
 return s;}
function tubes(s:Shape,at:V3,h:number,n:number,slot:.5|1,l:Lod,seed:number){const r=dice(seed);
 for(let i=0;i<n;i++){const a=i/n*TAU+r(),d=i?.16+r()*.16:0,H=h*(i?.5+r()*.42:1),R=.105+.035*r(),lx=Math.cos(a)*d,lz=Math.sin(a)*d;
  const A:V3=[at[0]+lx*.6,at[1],at[2]+lz*.6],B:V3=[at[0]+lx*1.1,at[1]+H*.55,at[2]+lz*1.1],C:V3=[at[0]+lx*1.55,at[1]+H,at[2]+lz*1.55];s.tube(l?[A,C]:[A,B,C],l?[R*.8,R*1.2]:[R*.75,R,R*1.22],pick(l,8,6),{slot,tip:[0,.55],pat:.3,ps:3},{open:true});}
 return s;}
/** A flat fan with holes read from its pattern: ribs bend with the water. */
function fan(s:Shape,at:V3,w:number,h:number,slot:.5|1,l:Lod,yaw=0,seed=1){
 const c=Math.cos(yaw),n=Math.sin(yaw);s.tube([[at[0],at[1],at[2]],[at[0],at[1]+h*.22,at[2]]],[.045,.035],4,{slot,ao:[.5,.9]});
 s.sheet(pick(l,12,8),pick(l,6,3),(u,v)=>{const a=(u-.5)*2.5,q=h*(.16+.84*v)*(1+.07*Math.sin(u*17+seed)*v)*(1-.10*Math.pow(Math.abs(u-.5)*2,3)),x=Math.sin(a)*q*w/h,y=Math.cos(a*.82)*q,z=(.22*(u-.5)*(u-.5)*4+.04*Math.sin(u*7+seed))*v*h;return[at[0]+x*c+z*n,at[1]+y+h*.05,at[2]-x*n+z*c];},{slot,tip:[0,.6],pat:.7,ps:1.3,sway:[0,.5],ao:[.75,1]},w*2.2,h*1.7);
 return s;}
/** Ruffled leaves round a middle, like a big sea lettuce. */
function lettuce(s:Shape,at:V3,r:number,slot:.5|1,l:Lod,seed=2){const d=dice(seed),rings=2;
 for(let k=0;k<rings;k++){const n=k?3:5;for(let i=0;i<n;i++){const a0=(i+.5*k)/n*TAU+d()*.4,wd=TAU/n*(k?.95:.72),R=r*(k?.62:1),lift=k?1.05:.62,w=d()*6;
  s.sheet(pick(l,9,4),pick(l,4,2),(u,v)=>{const a=a0+(u-.5)*wd*(1+.25*v),q=R*(.12+.88*v),wave=.13*R*v*v*Math.sin(u*(k?12:14)+w);return[at[0]+Math.cos(a)*q*(1-.12*v*v),at[1]+R*lift*(v*.55+v*v*.35)+wave,at[2]+Math.sin(a)*q*(1-.12*v*v)];},{slot,tip:[-.3,.62],pat:.3,ps:1,ao:[.35,1],sway:[0,.12]},1.2,1.1);}}
 return s;}
function anemone(s:Shape,at:V3,r:number,l:Lod,seed=3){const d=dice(seed),n=pick(l,18,9);s.tube([[at[0],at[1],at[2]],[at[0],at[1]+r*.55,at[2]]],[r*.42,r*.55],pick(l,8,6),{slot:.5,ao:[.5,.9]});
 for(let i=0;i<n;i++){const a=i*2.4,q=r*.52*Math.sqrt((i+.5)/n),o=.25+.75*q/(r*.52),L=r*(.75+d()*.35),x=at[0]+Math.cos(a)*q,z=at[2]+Math.sin(a)*q,y=at[1]+r*.55;
  s.tube([[x,y,z],[x+Math.cos(a)*o*L*.35,y+L*.6,z+Math.sin(a)*o*L*.35],[x+Math.cos(a)*o*L*.75,y+L*.95,z+Math.sin(a)*o*L*.75]],[r*.075,r*.065,r*.085],pick(l,4,3),{slot:1,tip:[0,.8],sway:[.1,1],ao:[.55,1]});}
 return s;}

const MAKE:Record<KindId,(l:Lod)=>Shape>={
 rock:l=>{const s=new Shape();rock(s,[0,-.25,0],[1,.95,.9],3,l);if(!l){rock(s,[.72,-.2,.42],[.5,.5,.46],4,1);rock(s,[-.6,-.2,.6],[.42,.36,.4],5,1);}return s.ground(.9,.5);},
 heap:l=>{const s=new Shape();rock(s,[0,-.3,0],[1.05,.8,.95],3,l);brain(s,[.35,.28,.38],.42,1,l);table(s,[-.42,.3,-.12],.72,.42,2,.5,l,5);branch(s,[.42,.32,-.42],.72,6,.07,9,l,{slot:1,tip:[0,.8]},.8,!l);tubes(s,[-.3,.1,.72],.5,3,.5,l,4);s.blob([.95,-.02,-.05],[.28,.24,.26],{slot:.5,tip:[0,.4],pat:.6,ps:.7},{seg:pick(l,8,5),rings:4,low:.7});return s.ground(.55,.5);},
 bouquet:l=>{const s=new Shape();rock(s,[0,-.32,0],[1,.72,1],4,l);lettuce(s,[-.22,.22,.18],.72,1,l,6);fan(s,[.48,.2,-.32],.95,1.05,.5,l,.5,2);branch(s,[-.55,.1,-.52],.8,5,.055,21,l,{slot:.5,tip:[0,.85]},.7,!l);brain(s,[.66,.02,.5],.33,.5,l);tubes(s,[.12,.22,-.62],.62,3,1,l,8);return s.ground(.55,.5);},
 stag:l=>branch(new Shape(),[0,-.05,0],.95,pick(l,10,7),.062,33,l,{slot:1,tip:[0,.85]},1.25).ground(.5,.4),
 table:l=>table(new Shape(),[0,-.05,0],1,.62,3,1,l,12).ground(.5,.45),
 tubes:l=>tubes(new Shape(),[0,-.05,0],1,6,1,l,17).ground(.6,.45),
 fan:l=>{const s=new Shape();fan(s,[0,-.03,0],1.25,1.25,1,l,.1,4);if(!l)fan(s,[.12,-.03,.14],.8,.8,1,1,1.1,7);return s.ground(.4,.55);},
 brain:l=>{const s=new Shape();brain(s,[0,-.1,0],.72,1,l);if(!l)brain(s,[.62,-.08,.32],.34,.5,1);return s.ground(.4,.5);},
 lettuce:l=>lettuce(new Shape(),[0,-.03,0],.8,1,l,11).ground(.3,.5),
 anemone:l=>anemone(new Shape(),[0,-.03,0],.55,l),
 grass:()=>{const s=new Shape(),d=dice(5);for(let i=0;i<7;i++){const a=i*2.4,q=.05+.22*Math.sqrt(i/7),h=.5+d()*.45,x=Math.cos(a)*q,z=Math.sin(a)*q,b=a+d()*2;s.sheet(1,2,(u,v)=>{const w=(u-.5)*.085*(1-v*.9);return[x+Math.cos(b)*w+Math.cos(a)*v*v*.22,h*v-.03,z+Math.sin(b)*w+Math.sin(a)*v*v*.22];},{slot:1,tip:[0,.45],ao:[.35,1],sway:[0,1]});}return s;},
 // One metre tall: the piece stretches it to its height (8 to 14 m) through the scale of its y.
 kelp:l=>{const s=new Shape(),d=dice(8),n=pick(l,14,10),st=pick(l,8,4);for(const [ox,oz,H] of pick(l,[[0,0,1],[.34,.2,.8]],[[0,0,1]]) as V3[]){
   const path=(t:number):V3=>[ox+.16*Math.sin(t*5+ox*9),t*H,oz+.16*Math.cos(t*4.2+oz*7)];s.tube(Array.from({length:st+1},(_,i)=>path(i/st)),Array.from({length:st+1},(_,i)=>.034*(1-.55*i/st)),3,{slot:.5,sway:[0,H],ao:[.5,1]});
   for(let i=0;i<n;i++){const t=.10+.88*i/(n-1),q=path(t),a=i*2.4+d()*.6,L=(.92-.38*t)*(.8+d()*.4);const y0=q[1];
    s.sheet(1,pick(l,3,2),(u,v)=>{const w=(u-.5)*(l?.46:.34)*Math.sin(Math.PI*Math.min(1,v*.86+.10))*(1+.2*Math.sin(v*9)),o=L*v;return[q[0]+Math.cos(a)*o-Math.sin(a)*w,y0+(.030*Math.sin(v*2.6)-.034*v*v)*1.35+Math.abs(u-.5)*.006,q[2]+Math.sin(a)*o+Math.cos(a)*w];},{slot:1,tip:[0,.42],ao:[.72,1],sway:[t*H,Math.min(1,t*H+.07)]});}}
  return s;},
 star:()=>{const s=new Shape();s.sheet(10,1,(u,v)=>{const a=u*TAU,k=Math.round(u*10)%2?.075:.2;return[Math.cos(a)*k*v,.055*(1-v)+.012,Math.sin(a)*k*v];},{slot:1,tip:[.4,0]});return s;},
 glow:l=>{const s=new Shape(),d=dice(14),n=pick(l,6,4);for(let i=0;i<n;i++){const a=i*2.4,h=.55+d()*.7,x=Math.cos(a)*.12,z=Math.sin(a)*.12,bx=Math.cos(a)*h*.34,bz=Math.sin(a)*h*.34;s.tube([[x,-.03,z],[x+bx*.4,h*.6,z+bz*.4],[x+bx,h,z+bz]],[.035,.028,.022],pick(l,4,3),{c:STALK,slot:.5,ao:[.4,1],sway:[0,.5]});
   s.blob([x+bx,h+.06,z+bz],[.105,.125,.105],{slot:1,tip:[1,1],sway:[.5,.5]},{seg:pick(l,7,5),rings:pick(l,5,3)});}return s;},
 buds:()=>{const s=new Shape(),d=dice(4);for(let i=0;i<5;i++){const a=i*2.4,q=.24*Math.sqrt(i/5);s.blob([Math.cos(a)*q,-.01,Math.sin(a)*q],[.10+d()*.07,.12+d()*.10,.10+d()*.07],{slot:i%2?.5:1,tip:[0,.5],pat:.5,ps:2},{seg:5,rings:2,low:.6});}return s.ground(.14,.5);},
 crate:l=>{const s=new Shape();s.box([0,.45,0],[l?.92:.8,.8,l?.92:.8],{c:l?WOOD:WOOD2,ao:[.55,.9]});if(!l)for(const y of [.1,.45,.8])for(const [x,z,w,d] of [[0,.42,.96,.07],[0,-.42,.96,.07],[.42,0,.07,.9],[-.42,0,.07,.9]])s.box([x,y,z],[w,.2,d],{c:WOOD,ao:[.75,1],tip:[0,.12]});return s.ground(.4,.6);},
};
export function kitShape(id:KindId,lod:Lod){return MAKE[id](lod);}
export function kitGeometry(id:KindId,lod:Lod,into?:T.BufferGeometry){return kitShape(id,lod).geometry(into);}
