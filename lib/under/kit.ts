/** The models behind kinds.ts, built once in a few milliseconds from shapes.ts: `lod` 0 = near you, 1 = further off.
 *  One rule for all of them: round outlines and one flowing light, so nothing looks cut out of paper. */
import type {BufferGeometry} from 'three';
import {Shape,dice,rgb,type Paint,type V3} from './shapes';
import type {KindId} from './kinds';
const ROCK=rgb('#6f7592'),ROCK2=rgb('#7f86a0'),WOOD=rgb('#b57a45'),WOOD2=rgb('#7d5230'),STALK=rgb('#cdbfa6'),BRASS=rgb('#e0a63c'),FOOT=rgb('#5c6285');
const TAU=Math.PI*2;
export type Lod=0|1;
const pick=<X,>(l:Lod,a:X,b:X)=>l?b:a;

/** Staghorn: thick round fingers, each forking once or twice, light at the tips. */
function branch(s:Shape,at:V3,h:number,n:number,thick:number,seed:number,l:Lod,P:Paint,spread=.9,fork=2,/** Branches and forks of the simple model: the first ones of the full one, in the same places. */few=n,forks=l?fork:Math.min(1,fork),dealt=fork){
 const r=dice(seed),seg=pick(l,5,4),b0=s.n;
 for(let i=0;i<n;i++){s.more=!l&&i>=few;const a=i*2.4+r()*.5,b=(i?.35+r()*.65:.05)*spread,H=h*(.72+r()*.36)*(1-.18*b),bend=(r()-.5)*.5;
  const pt=(t:number):V3=>[at[0]+Math.cos(a+bend*t)*b*H*.72*t,at[1]+H*t*(1-.10*b*t),at[2]+Math.sin(a+bend*t)*b*H*.72*t];
  s.tube(l?[pt(0),pt(1)]:[pt(0),pt(.5),pt(1)],l?[thick*1.25,thick*.8]:[thick*1.25,thick*1.02,thick*.78],seg,{...P,tip:[0,P.tip?.[1]??.75]},{ball:!l});
  for(let k=0;k<dealt;k++){const t0=.34+k*.26,q=pt(t0),a2=a+(k%2?-1:1)*(.8+r()*.6),L=H*(.40+r()*.16);if(k>=(l?Math.min(1,fork):fork))continue;s.more=!l&&(i>=few||k>=forks);s.tube(l?[q,[q[0]+Math.cos(a2)*L*.5,q[1]+L*.9,q[2]+Math.sin(a2)*L*.5]]:[q,[q[0]+Math.cos(a2)*L*.42,q[1]+L*.45,q[2]+Math.sin(a2)*L*.42],[q[0]+Math.cos(a2)*L*.56,q[1]+L*.92,q[2]+Math.sin(a2)*L*.56]],l?[thick*.8,thick*.7]:[thick*.92,thick*.86,thick*.72],seg,{...P,tip:[.12,P.tip?.[1]??.75]},{ball:!l});}}
 s.more=false;return s.soft(b0,[at[0],at[1]-h*.15,at[2]],.35);}
/** `foot`: at the floor it spreads: sand has drifted against it (field.ts paints it there), so it never meets the ground in a straight upright line. */
function rock(s:Shape,at:V3,r:V3,seed:number,l:Lod,c=seed%2?ROCK:ROCK2,fine=26,foot=false){const b=s.n;s.blob(at,r,{c,tip:[0,.10],pat:.30,ps:.5,ao:[.7,1]},{seg:pick(l,fine,13),rings:pick(l,fine>26?10:9,6),rough:.17,freq:1.35,seed,low:.75});
 if(foot)for(let i=b;i<s.n;i++){const t=Math.max(0,Math.min(1.3,(.30-s.pos[i*3+1])/.34)),k=1+.30*t*t;s.pos[i*3]=at[0]+(s.pos[i*3]-at[0])*k;s.pos[i*3+2]=at[2]+(s.pos[i*3+2]-at[2])*k;}return s;}
/** Brain coral: a full cushion, lumpy as something that has grown, with winding grooves (field.ts cuts them). */
function brain(s:Shape,at:V3,r:number,slot:.5|1,l:Lod){return s.blob(at,[r,r*.78,r],{slot,tip:[0,.16],pat:1.72,ps:1.6/Math.max(.4,r)},{/* the simple one: round from the side before tall in steps */seg:pick(l,22,12),rings:pick(l,7,4),rough:.085,freq:1.05,seed:r*7,low:.85});}
/** Table coral: one or more round plates with a thick soft rim, on a short foot. */
function table(s:Shape,at:V3,r:number,h:number,tiers:number,slot:.5|1,l:Lod,seed=1,/** Plates of the simple model. */few=tiers){
 const d=dice(seed);
 for(let k=0;k<tiers;k++){s.more=!l&&k>=few;const R=r*(k?.72-.08*k:1),y=h*(1-k*.36),ox=k?Math.cos(seed+k*2.2)*r*.62:0,oz=k?Math.sin(seed+k*2.2)*r*.62:0,w=d()*9,e=R*.11,P:[number,number][]=l
   ?[[R*.16,-.1],[R*.16,y*.55],[R*.92,y-e*.5],[R,y+e*.5],[R*.5,y-e*.4],[0,y-e*.7]]
   :[[R*.25,-.1],[R*.15,y*.36],[R*.21,y*.74],[R*.62,y-e*1.0],[R*.955,y-e*.46],[R*1.0,y+e*.10],[R*.93,y+e*.57],[R*.48,y-e*.06],[0,y-e*.36]];
  s.lathe([at[0]+ox,at[1],at[2]+oz],P,l?[6,6,16,16,8,6]:/* the rim: three rings with the same corners one over the other, or every second corner takes other light and a smooth plate looks toothed */k?[6,6,6,14,36,36,36,10,6]:[8,8,8,20,52,52,52,12,8],{slot,tip:[-.35,.42],pat:.42,ps:1.4,ao:[.42,1]},{wob:(a,v)=>1+(.07*Math.sin(a*2+w)+.04*Math.sin(a*4+w*2))*Math.min(1,v*2.2),/* the wave of the rim dies out towards the middle: no star of creases there */lift:(a,v)=>v>.3?.06*R*Math.sin(a*3+w)*Math.min(1,(1-v)*(l?2.6:3.4)):0});}
 s.more=false;return s;}
/** Tube sponges: fat pipes with a rolled lip and a dark throat. */
function tubes(s:Shape,at:V3,h:number,n:number,slot:.5|1,l:Lod,seed:number,few=0){const r=dice(seed),all=s.more;
 for(let i=0;i<n;i++){s.more=all||!l&&few>0&&i>=few;const a=i*2.4+r()*.5,d=i?.15+.055*i:0,H=h*(i?.92-.10*i+r()*.12:1),R=.115+.03*r(),lean:[number,number]=[Math.cos(a)*d*.55/h,Math.sin(a)*d*.55/h];
  const P:[number,number][]=l?[[R*.8,-.05],[R*1.12,H],[R*.62,H*.97],[0,H*.7]]:[[R*.82,-.05],[R*.92,H*.45],[R*1.12,H*.86],[R*1.30,H*.97],[R*1.22,H*1.02],[R*.92,H*1.0],[R*.70,H*.90],[0,H*.62]];
  s.lathe([at[0]+Math.cos(a)*d*.7,at[1],at[2]+Math.sin(a)*d*.7],P,l?6:[6,8,12,12,12,12,8,6],{slot,tip:[-.1,.45],pat:.25,ps:3},{lean});}
 // the throats: darker toward the last point
 s.more=all;return s;}
/** A sea fan: a round lace on a stem, bent a little; ribs run out from the stem, the holes between them are cut by its own shader
 *  (field.ts laceMaterial): aP = (across, out). */
function fan(s:Shape,at:V3,w:number,h:number,slot:.5|1,l:Lod,yaw=0,seed=1){
 const c=Math.cos(yaw),n=Math.sin(yaw);s.tube([[at[0],at[1],at[2]],[at[0],at[1]+h*.18,at[2]]],[.06,.04],pick(l,6,4),{slot,ao:[.5,.8]});
 s.sheet(pick(l,18,10),pick(l,5,4),(u,v)=>{const a=(u-.5)*3.3,q=(.05+.95*v)*(1+(.045*Math.sin(u*13+seed)+(l?0:.03)*Math.sin(u*29+seed*2))*v),x=Math.sin(a)*q*w*.56*(1-.12*Math.cos(a)),y=h*.14+Math.max(-.02,Math.cos(a)*.62+.38*(1-Math.abs(u-.5)*1.1))*q*h*.86,z=(.34*(u-.5)*(u-.5)*4+.06*Math.sin(u*7+seed))*v*h*.6;return[at[0]+x*c+z*n,at[1]+y,at[2]-x*n+z*c];},{slot,tip:[.0,.5],pat:.0,ps:1,sway:[0,.5],ao:[.55,1]},1,1);
 return s;}
/** A ruffled cup, like a big flower of stone: one flowing rim, a smaller cup inside. */
function cup(s:Shape,at:V3,r:number,slot:.5|1,l:Lod,seed=2,inner=true){const w=dice(seed)()*6;
 for(let k=0;k<(inner?2:1);k++){const R=r*(k?.56:1),H=r*(k?.80:.66),f=k?3:5,P:[number,number][]=l?[[R*.18,-.04],[R*.50,H*.40],[R*.94,H*.92],[R*1.08,H*.86]]:[[R*.20,-.05],[R*.28,H*.14],[R*.46,H*.38],[R*.70,H*.68],[R*.90,H*.92],[R*1.02,H*.98],[R*1.10,H*.90]];
  s.lathe(at,P,l?k?9:18:k?[8,8,10,14,20,20,20]:[10,10,14,22,32,32,32],{slot:k?(slot===1?.5:1):slot,tip:[-.7,.46],pat:.22,ps:1.6,ao:[.40,1],sway:[0,.06]},{wob:(a,v)=>1+v*v*(.075*Math.sin(a*f+w)+.05*Math.sin(a*2+w*2)),lift:(a,v)=>v*v*R*(.11*Math.sin(a*f+w+1.2)+.05*Math.sin(a*2+w))});}
 return s;}
/** Anemone: a soft foot and a full head of round-tipped arms. */
function anemone(s:Shape,at:V3,r:number,l:Lod,seed=3){const d=dice(seed),n=pick(l,26,12),few=12;s.lathe(at,[[r*.62,-.05],[r*.50,r*.25],[r*.62,r*.52],[r*.55,r*.62],[0,r*.58]],pick(l,14,8),{slot:.5,ao:[.45,.9],pat:.2,ps:2});
 const b0=s.n;for(let i=0;i<n;i++){s.more=i>=few;const j=i-few,a=(i<few?i:j+.5)*2.4,q=r*.56*Math.sqrt(i<few?(i+.5)/few:(j+.9)/(n-few)),o=.12+.95*q/(r*.56),L=r*(.78+d()*.34),x=at[0]+Math.cos(a)*q,z=at[2]+Math.sin(a)*q,y=at[1]+r*.55;
  s.tube(l?[[x,y,z],[x+Math.cos(a)*o*L*.75,y+L*(1-.35*o),z+Math.sin(a)*o*L*.75]]:[[x,y,z],[x+Math.cos(a)*o*L*.42,y+L*.55,z+Math.sin(a)*o*L*.42],[x+Math.cos(a)*o*L*.82,y+L*(1-.38*o),z+Math.sin(a)*o*L*.82]],l?[r*.085,r*.10]:[r*.072,r*.066,r*.098],pick(l,5,4),{slot:1,tip:[-.1,.9],sway:[.1,1],ao:[.5,1]},{ball:!l});}
 s.more=false;return s.soft(b0,[at[0],at[1]+r*.3,at[2]],.4);}
/** Small round buttons in a cushion. */
function buttons(s:Shape,at:V3,r:number,n:number,l:Lod,seed:number){const d=dice(seed);for(let i=0;i<n;i++){const a=i*2.4,q=r*Math.sqrt(i/n),z=r*(.30+d()*.16);s.blob([at[0]+Math.cos(a)*q,at[1]-.02,at[2]+Math.sin(a)*q],[z,z*(.95+d()*.5),z],{slot:i%4===3?.5:1,tip:[0,.45],pat:.25,ps:2},{seg:pick(l,8,6),rings:pick(l,4,2),low:.5});}return s;}

const MAKE:Record<KindId,(l:Lod)=>Shape>={
 rock:l=>{const s=new Shape();rock(s,[0,-.25,0],[1,.92,.9],3,l,ROCK,26,true);s.more=true;if(!l){rock(s,[.86,-.22,.46],[.46,.46,.42],4,1,ROCK2,26,true);rock(s,[-.68,-.22,.68],[.38,.34,.36],5,1,ROCK,26,true);}return s.ground(.8,.62);},
 // The two heroes of a garden: a mushroom of old reef with one family on its crown and another at its foot.
 heap:l=>{const s=new Shape();rock(s,[0,.02,0],[.60,.70,.56],3,1,FOOT,26,true);rock(s,[.05,.50,0],[.92,.36,.82],7,l,ROCK2,26);brain(s,[.42,.74,.30],.40,1,l);branch(s,[-.34,.80,-.14],.66,pick(l,7,4),.062,9,l,{slot:.5,tip:[0,.8]},1.0,pick(l,1,0),4,0,1);s.more=true;if(!l){tubes(s,[.36,.80,-.44],.44,3,1,l,4);cup(s,[-.52,.80,.44],.30,1,l,4,false);}if(!l){buttons(s,[.86,-.02,.52],.26,4,1,3);buttons(s,[-.80,-.02,.40],.22,3,1,6);}return s.ground(.75,.45);},
 bouquet:l=>{const s=new Shape();rock(s,[0,-.12,0],[1.04,.72,.96],4,l,ROCK2,30,true);cup(s,[-.10,.48,.10],.60,1,l,6);cup(s,[.50,.34,-.34],.36,.5,l,9);branch(s,[-.62,.24,-.44],.62,pick(l,6,3),.056,21,l,{slot:.5,tip:[0,.85]},.9,pick(l,1,0),3,0,1);s.more=true;if(!l)brain(s,[.66,.18,.46],.32,.5,l);if(!l)buttons(s,[-.72,.10,.62],.24,4,1,8);return s.ground(.6,.5);},
 stag:l=>branch(new Shape(),[0,-.05,0],.84,pick(l,10,8),.070,33,l,{slot:1,tip:[0,.8]},1.2,pick(l,2,1),8,1,2).ground(.45,.45),
 table:l=>table(new Shape(),[0,-.03,0],1,.52,pick(l,3,2),1,l,12,2).ground(.4,.55),
 tubes:l=>tubes(new Shape(),[0,-.03,0],1,pick(l,6,5),1,l,17,5).ground(.55,.5),
 fan:l=>{const s=new Shape();fan(s,[0,-.03,0],1.35,1.3,1,l,.1,4);s.more=true;if(!l)fan(s,[.16,-.03,.16],.80,.82,1,1,1.0,7);return s;},
 brain:l=>{const s=new Shape();brain(s,[0,-.12,0],.74,1,l);s.more=true;if(!l)brain(s,[.68,-.08,.34],.36,.5,1);return s.ground(.4,.55);},
 lettuce:l=>cup(new Shape(),[0,-.03,0],.82,1,l,11).ground(.25,.6),
 anemone:l=>anemone(new Shape(),[0,-.03,0],.55,l),
 grass:()=>{const s=new Shape(),d=dice(5);for(let i=0;i<8;i++){const a=i*2.4,q=.04+.20*Math.sqrt(i/8),h=.42+d()*.5,x=Math.cos(a)*q,z=Math.sin(a)*q,b=a+1.57+(d()-.5);const f=s.n;s.sheet(1,3,(u,v)=>{const w=(u-.5)*.075*(1-v*v*.92);return[x+Math.cos(b)*w+Math.cos(a)*v*v*.26,h*(v-.12*v*v)-.03,z+Math.sin(b)*w+Math.sin(a)*v*v*.26];},{slot:1,tip:[0,.4],ao:[.4,1],sway:[0,1]});s.soft(f,[0,-.3,0],.7);}return s;},
 /** A wide tuft of a sea-grass meadow: they stand so close that their blades mix; all of them bend the way the current goes (its yaw). */
 turf:l=>{const s=new Shape(),d=dice(23),few=11;for(let i=0;i<pick(l,12,few);i++){s.more=i>=few;const a=i*2.4+d()*.6,/* from upright in the middle to nearly lying at the edge */k=i<few?i/(few-1):(i-few+.5)/(12-few),q=.05+.26*Math.sqrt(d()),L=.62+.34*d(),out=(.16+.86*k)*L,H=L*(1.02-.42*k),fall=H*(.12+.62*k*k),W=.075+.03*d(),c=Math.cos(a),n=Math.sin(a),f=s.n;
   s.sheet(1,pick(l,4,2),(u,v)=>{const w=(u-.5)*2*W*Math.pow(Math.max(0,1-v*v*v),.8)*(.55+.45*Math.min(1,v*4+.2)),r=q+out*v;return[c*r-n*w+.16*v*v,H*v-fall*v*v-.04,n*r+c*w+.05*v*v];},{slot:1,tip:[0,.50],ao:[.46,1],sway:[0,1]});s.soft(f,[c*q,-.6,n*q],.8);}s.more=false;return s;},
 // One metre tall: the piece stretches it to its height (8 to 14 m) through the scale of its y.
 kelp:l=>{const s=new Shape(),n=pick(l,15,11),few=11,st=pick(l,8,4);for(const [ox,oz,H] of pick(l,[[0,0,1],[.40,.24,.8]],[[0,0,1]]) as V3[]){const d=dice(8+ox*10);
   /* the second stem peels off the first one, leaf by leaf */const own=ox>0,first=(p:V3):V3=>[.16*Math.sin(p[1]*5),p[1],.16*Math.cos(p[1]*4.2)];s.more=own&&first;
   const path=(t:number):V3=>[ox+.16*Math.sin(t*5+ox*9),t*H,oz+.16*Math.cos(t*4.2+oz*7)];s.tube(Array.from({length:st+1},(_,i)=>path(i/st)),Array.from({length:st+1},(_,i)=>.030*(1-.55*i/st)),4,{slot:.5,sway:[0,H],ao:[.5,1]});
   for(let i=0;i<n;i++){const t=.08+.90*(i<few?i/(few-1):(i-few+.5)/(n-few)),q=path(t),a=i*2.4+d()*.6,L=(1.02-.44*t)*(.8+d()*.4),y0=q[1],f=s.n,root=own?first(q):q;s.more=(own||i>=few)&&(()=>root);
    // a long soft leaf: a round shoulder, a slow curl, a wavy edge, hanging to a point
    s.sheet(pick(l,2,1),pick(l,7,5),(u,v)=>{const w=(u-.5)*(l?.21:.17)*Math.pow(Math.max(0,Math.sin(Math.PI*Math.min(1,.07+v*.93))),.8)*(1-.30*v),o=L*(v-.10*v*v),e=Math.abs(u-.5)*2;return[q[0]+Math.cos(a)*o-Math.sin(a)*w,y0+.052*v-.060*v*v*v+(e-.5)*.005*Math.sin(v*9+i),q[2]+Math.sin(a)*o+Math.cos(a)*w];},{slot:1,tip:[.05,.40],ao:[.70,1],sway:[t*H,Math.min(1,t*H+.07)]});
    s.soft(f,[q[0],y0-.6,q[2]],.55);}}
  s.more=false;return s;},
 star:()=>{const s=new Shape();s.lathe([0,.0,0],[[.2,.0],[.13,.045],[.0,.075]],20,{slot:1,tip:[.05,.45],pat:.3,ps:5},{wob:(a,k)=>1-(1-k*.75)*.58*Math.pow(.5-.5*Math.cos(a*5),.8)});return s;},
 glow:l=>{const s=new Shape(),d=dice(14),n=pick(l,6,4);for(let i=0;i<n;i++){s.more=i>=4;const a=i*2.4,h=.55+d()*.7,x=Math.cos(a)*.10,z=Math.sin(a)*.10,bx=Math.cos(a)*h*.36,bz=Math.sin(a)*h*.36;s.tube([[x,-.03,z],[x+bx*.35,h*.6,z+bz*.35],[x+bx,h,z+bz]],[.045,.030,.022],pick(l,4,3),{c:STALK,slot:.5,ao:[.4,1],sway:[0,.5]});
   s.blob([x+bx,h+.06,z+bz],[.11,.13,.11],{slot:1,tip:[1,1],sway:[.5,.5]},{seg:pick(l,8,6),rings:pick(l,5,4)});}s.more=false;return s;},
 buds:()=>buttons(new Shape(),[0,0,0],.34,5,1,4).ground(.14,.6),
 /** What the tide has left: two fans, a turret, a few round stones. */
 shell:()=>{const s=new Shape(),d=dice(41);for(const [x,z,a,R,t] of [[0,0,.4,.19,.5],[.24,.16,2.3,.13,.25]] as const){const c=Math.cos(a),n=Math.sin(a);s.sheet(10,3,(u,v)=>{const w=(u-.5)*2.5,q=(.10+.90*v)*R*(1+.05*Math.cos(u*62)*v),X=Math.sin(w)*q,Z=Math.cos(w)*q,y=.02+t*R*Math.sin(v*2.6)*.62+.012*Math.cos(u*62)*v;return[x+X*c+Z*n,y,z-X*n+Z*c];},{slot:1,tip:[.1,.5],ao:[.8,1]});}
  s.lathe([-.22,.05,.14],[[.085,-.05],[.10,.02],[.07,.05],[.075,.08],[.045,.11],[.05,.135],[0,.20]],9,{slot:.5,tip:[0,.5],pat:-.4});for(let i=0;i<4;i++){const a=i*1.7+.6,q=.16+.22*d(),z=.035+.03*d();s.blob([Math.cos(a)*q,.01,Math.sin(a)*q],[z,z*.7,z],{c:i%2?rgb('#b9b2a4'):ROCK2},{seg:6,rings:3,low:.4});}return s;},
 /** A piece of an old boat: a bent rib, planks half under the sand, a barrel hoop. */
 spar:l=>{const s=new Shape(),P={c:WOOD2,pat:-.6,ps:1,ao:[.6,1] as [number,number]},Q={...P,c:WOOD};s.tube(l?[[-.9,-.1,0],[-.5,.75,.05],[.25,1.15,.05]]:[[-.95,-.15,0],[-.78,.42,.03],[-.35,.88,.05],[.28,1.15,.05]],l?[.12,.10,.06]:[.13,.12,.10,.055],pick(l,7,4),P);
  for(const [x,z,a,L,y,t] of [[.1,.42,.25,1.9,.10,.06],[.35,-.35,-.5,1.5,.07,-.09],[-.35,-.62,.1,1.0,.12,.14]] as const){const c=Math.cos(a),n=Math.sin(a);s.tube([[x-c*L/2,y-t*2,z+n*L/2],[x,y,z],[x+c*L/2,y+t*2,z-n*L/2]],[.10,.12,.09],4,Q);}
  s.more=true;if(!l)s.tube(Array.from({length:13},(_,i)=>{const a=i/12*TAU;return[.75+Math.cos(a)*.34,.20+Math.sin(a)*.30,.55+Math.cos(a)*.12] as V3;}),Array.from({length:13},()=>.030),5,{c:FOOT});return s.ground(.4,.6);},
 crate:l=>{const s=new Shape();s.box([0,.45,0],[.84,.8,.84],{c:WOOD2,ao:[.6,.9]});if(l)for(const y of [.1,.8])s.box([0,y,0],[.91,.2,.91],{c:WOOD,ao:[.8,1],tip:[0,.12]});if(!l){for(const y of [.1,.45,.8]){s.more=y===.45;for(const [x,z,w,d] of [[0,.42,.96,.07],[0,-.42,.96,.07],[.42,0,.07,.9],[-.42,0,.07,.9]])s.box([x,y,z],[w,.2,d],{c:WOOD,ao:[.8,1],tip:[0,.12]});}s.more=true;for(const [x,z] of [[.44,.44],[-.44,.44],[.44,-.44],[-.44,-.44]])s.box([x,.45,z],[.12,.94,.12],{c:BRASS,ao:[.7,1]});}return s.ground(.4,.7);},
};
export function kitShape(id:KindId,lod:Lod){return MAKE[id](lod);}
/** The whole model at once (the duck dive: lib/surf/duckWorld.ts). */
export function kitGeometry(id:KindId,lod:Lod,into?:BufferGeometry){return kitShape(id,lod).geometry(into);}
