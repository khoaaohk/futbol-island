// THE OLD DRAWINGS on the Dressing Room's wall (lane C): four pictures in ochre, from left to right: the ball goes round three players, a fourth runs into the gap, and gets the pass. Strokes of colour laid on the stone; rockLook.ts rubs them off where the grain stands out.
// It is island fiction and the card says so (cavePages.ts FINDS). Football: who is free? Look for the one without the ball.
import {hash,KIND,type Sheet} from './sheet';
type P2=readonly [number,number];
/** Strokes on the wall: s = metres along it from the middle (to the right as one looks), h = metres over the sand. */
export function strokes(){const out:{line:P2[];w:number;tone:number}[]=[],add=(line:P2[],w:number,tone=.35)=>out.push({line,w,tone}),dot=(x:number,y:number,r:number,tone:number)=>add([[x-r,y],[x-r*.4,y+.02*r],[x+r*.4,y],[x+r,y]],-r,tone);
 /** One player: feet at (x, y), k tall, leaning `lean`, legs apart `run`, arms: angle up. */
 const man=(x:number,y:number,k:number,lean:number,run:number,arm:number,tone:number)=>{const hip:P2=[x+lean*.25*k,y+.46*k],neck:P2=[x+lean*.62*k,y+.80*k];add([hip,[(hip[0]+neck[0])/2,(hip[1]+neck[1])/2],neck],.060*k,tone);for(const s of [-1,1]){const knee:P2=[hip[0]+(s*run*.55+lean*.22)*k*.5,y+.25*k],foot:P2=[x+s*run*k*.5-(s<0?lean*.2*k:0),y+(s<0?run*.12*k:0)];add([hip,knee,foot,[foot[0]+.07*k*(lean<0?-1:1),foot[1]]],.036*k,tone);const el:P2=[neck[0]+s*.17*k,neck[1]-.10*k+arm*.10*k],ha:P2=[neck[0]+s*(.27-.06*arm)*k,neck[1]-.20*k+arm*.38*k];add([[neck[0],neck[1]-.03*k],el,ha],.026*k,tone);}dot(neck[0]+lean*.10*k,neck[1]+.13*k,.075*k,tone);};
 const ball=(x:number,y:number)=>dot(x,y,.045,1),path=(a:P2,b:P2,up:number)=>{for(let i=1;i<6;i++){const t=i/6,t2=t+.07;const q=(t:number):P2=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+up*4*t*(1-t)];add([q(t),q(t2)],.014,1);}};
 const X=[-2.55,-.95,.75,2.45],T:readonly (readonly [number,number,number])[]=[[-.48,.25,.50],[.02,.62,.44],[.46,.22,.50]];
 X.forEach((x,i)=>{T.forEach(([dx,y,k],j)=>{const has=i===j&&i<3;man(x+dx,y+.55,k,has?.18:0,has?.5:.26,has?.2:0,.25);});
  /* the fourth: only a small one far off, then running, then there with both arms up */if(i<2)man(x-.10+.3*i,1.52-.05*i,.26,0,.2,0,.8);else if(i===2)man(x+.05,1.34,.40,.45,.85,.4,.8);else man(x+.02,1.30,.52,0,.45,1.25,.95);
  const a:P2=i<3?[x+T[i][0]+.20,T[i][1]+.60]:[x+.33,1.34];ball(...a);if(i>0&&i<3)path([x+T[i-1][0]+.1,T[i-1][1]+.62],a,.10);if(i===3)path([x+T[2][0],T[2][1]+.75],a,.03);if(i<3)add([[x+.80,.55],[x+.80+.03*(hash(i)-.5),1.1],[x+.81,1.75]],.012,.1);});
 /* the ground they stand on, and three hands: who was here */add(Array.from({length:15},(_,i):P2=>[-3.3+i*.47,.47+.03*Math.sin(i*1.9)]),.020,.1);
 for(const [x,y,t] of [[-3.45,1.35,.5],[-3.25,1.72,.9],[3.38,1.72,.3]] as const){dot(x,y,.062,t);for(let f=0;f<5;f++){const a=.35+f*.60+(f===0?-.35:0);add([[x+Math.cos(a)*.05,y+Math.sin(a)*.05],[x+Math.cos(a)*.14,y+Math.sin(a)*(.15)]],.016,t);}}
 return out;}
/** Where one stands to look at them, and how near (island metres). */
export const BEFORE={x:-416,z:-175.2,r:2.2} as const;
export function drawings(o:Sheet,wall:(a:number,w:number)=>readonly [number,number,number]){const c0=o.P.length/3,f=o.I.length,at=(s:number,h:number,tone:number,e:number)=>{s*=1.22;const w=.62+h*1.42;/* to the right as one looks south = toward -x */const p=wall(Math.PI/2+s/5,w);return o.at(p[0],p[1],p[2],KIND.paint,e,tone,1);};
 for(const [n,{line,w,tone}] of strokes().entries()){if(w<0){/* a round spot */const r=-w,cx=(line[0][0]+line[3][0])/2,cy=line[0][1],m=at(cx,cy,tone,1),R=Array.from({length:8},(_,i)=>{const a=i/8*6.283,k=r*(.88+.24*hash(n*9+i));return at(cx+Math.cos(a)*k,cy+Math.sin(a)*k,tone,.2);});for(let i=0;i<8;i++)o.tri(m,R[i],R[(i+1)%8]);continue;}
  const L:[number,number][]=line.map((p,i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,k=w*(.8+.4*hash(n*5+i))*(i===line.length-1?.55:1);return [-dy/l*k,dx/l*k];});let a=-1,b=-1;line.forEach((p,i)=>{const A=at(p[0]+L[i][0],p[1]+L[i][1],tone,.5),B=at(p[0]-L[i][0],p[1]-L[i][1],tone,.5);if(i)o.I.push(a,b,B,a,B,A);a=A;b=B;});}
 o.face(f,-416,WATER_EYE,-178);o.bend(c0);}
const WATER_EYE=1.3;
