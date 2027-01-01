// EVERY OTHER PALM OF THE ISLAND IN THE CLIFF PALMS' FAMILY (?shore=1; Khoa, Dec 31 2026: "the new palms should be for all palms and not just that beach"): streets, plaza, beaches, park, Coral Cay, Summit Isle.
// It stands in for ../palmArt.ts palmPieces, asked and answered alike (world.ts palmParts, summitIsleWorld.ts palm, through WEST.palm): same foot, same axis, same hub, so what is solid, climbs, sways, shakes or hangs there stays right.
// What is new is the crown of tropic.ts coco: four habits (CROWNS), slim leaflets on every distance, a gentle bend, dark rings. The palms ride in the 50 m paint batches as before: no draw, material or texture more.
//   from near (lamps' distance, 60 m, 32 on a warm phone): every leaflet, the pale rib, rings, coconuts.   beyond, and in the shadows: every second leaflet, left and right by turns, each in its place and hardly wider. No broad blades at any distance.
// THE SHAPES ARE BAKED: after a change here the shore's bake (FI_SHORE=1) must run.
import * as T from 'three';
import {tiltOut} from '../palmTilt';
import {PALM_TINT,aged,arch,corner,mix,rnd,shape,type Bough,type Corner,type Palm,type Tint} from '../palmArt';
import {CROWNS} from './tropic';
const TAU=Math.PI*2,NUT:Tint=[.82,.54,.38],GREEN_NUT:Tint=[1.18,2.04,.43];
/** A leaflet is slim: its foot at most this share of its own length, nine leaflets of ten (tests/palm-family.cjs; the paddles of the old far crowns had .8 and more). */
export const SLIM=.67;
/** One frond: `n` leaflets a side, each one face drawn from both sides. The plain form (Summit Isle's only one) takes every second one, so no tip moves when the form changes. */
function frond(fine:Corner[],plain:Corner[],at:(t:number)=>number[],n:number,age:number,length:number,seed:number,dry:boolean,tone:Tint){
 let i=30;const R=()=>rnd(seed,i++),old=Math.min(1,age*1.5),hue=(A:readonly Tint[]):Tint=>{const c=dry?A[3]:aged(A,age);return dry?c:[c[0]*tone[0],c[1]*tone[1],c[2]*tone[2]];},rb=hue(PALM_TINT.rib),tp=hue(PALM_TINT.tip),U:number[]=[],K:number[]=[];
 for(let k=0;k<=n;k++){U.push(k?.05+.95*(k+(k<n?(R()-.5)*.36:0))/n:0);K.push(.9+.2*R());}
 const foot=(u:number,shade:number,m:number)=>{const q=at(u);return corner(q[0],q[1],q[2],-q[3]*q[6],q[5],-q[4]*q[6],rb,shade,m);},F=U.map((u,k)=>foot(u,K[k],k%2?1:-1));
 for(let k=0;k<n;k++)for(const s of [-1,1]){const r=R(),g=R(),[x,y,z,c,w,C,S,t]=at((U[k]+U[k+1])/2),u=Math.max(0,(t-.1)/.9),A=s*(dry?.32:.6-.14*age)*(.85+.3*r)*(1-.5*u*u),B=mix(.8,.4,old)+.55*u*u,G=mix(.05,1.15,old)*(.75+.5*u)*(.65+.8*g);
  let a=-w*A+C*c*B,b=S*B-G,d=c*A+C*w*B;const l=length*mix(.27,.4,Math.min(1,age*2.4))*(.74+.4*r)*Math.pow(Math.sin(Math.PI*Math.min(1,.2+.72*u)),.75)/Math.hypot(a,b,d);a*=l;b*=l;d*=l;
  const tip=corner(x+a,y+b,z+d,-w*s*.8-c*S*.35+c*.5,.35*C+.15,c*s*.8-w*S*.35+w*.5,tp,(.80+.40*g)*(dry?1:mix(1.02,.72,old)*(1-.14*(1-u))),0),face=(o:Corner[],p:Corner,q:Corner)=>o.push(tip,p,q,tip,q,p);
  face(fine,F[k],F[k+1]);if((k+(s>0?1:0))%2===0){const e=.14*(U[k+1]-U[k]);face(plain,foot(Math.max(0,U[k]-e),K[k]*.97,1),foot(Math.min(1,U[k+1]+e),K[k+1]*.97,-1));}}}
/** A palm in its own frame: foot at 0, leaning towards +x (palmArt.ts palmPieces, the same question and answer). */
export function familyPieces(o:Palm){
 const {height:h,full,put}=o,seed=rnd(o.x*.37+o.z*.71,3)*997,size=o.size??1,isle=o.lean!==undefined,D=o.lean??h*(.045+.09*rnd(seed,1)),pow=1.7+.6*rnd(seed,2),T1=o.tilt;
 const axis=(y:number)=>{const k=Math.max(0,y/h);if(T1)return h*tiltOut(T1,k);if(!isle)return D*Math.pow(k,pow);const b=Math.max(0,(y-2.5)/(h-2.5));return D*k+.32*h*b*b*(1-b);};
 const n=full?6:5,rad=(y:number)=>.13+.095*Math.pow(1-Math.max(0,y)/h,1.3)+.13*Math.exp(-Math.max(0,y)*4.5);
 const ring=(y:number,r:number,t:Tint,k:number,X=axis(y))=>Array.from({length:n},(_,i)=>{const a=i/n*TAU+seed;return corner(X+Math.cos(a)*r,y,Math.sin(a)*r,Math.cos(a),0,Math.sin(a),t,k);}),band=(L:Corner[],a:Corner[],b:Corner[])=>{for(let i=0;i<n;i++){const k=(i+1)%n;L.push(a[i],b[i],b[k],a[i],b[k],a[k]);}};
 // the trunk: a bent tube, each length darker at its foot; the wide foot goes into the ground
 const t:Corner[]=[],rows=full?[-.35,.3,.24*h,.5*h,.75*h,h]:T1?[-.35,.3,.2*h,.4*h,.66*h,h]:[-.35,.3,.36*h,.7*h,h];let top:Corner[]=[];
 for(let j=0;j+1<rows.length;j++){const u=j===1?.012:0/* the leaning part is a thing of its own, clear of the ground, or settleThings.ts takes it for a boulder and pulls its lower half down (palmArt.ts) */,a=ring(rows[j]-u,rad(rows[j])-u/3,PALM_TINT.bark,j?.86+.07*rnd(seed,30+j):.7);top=ring(rows[j+1],rad(rows[j+1]),PALM_TINT.bark,1.06+.1*rnd(seed,40+j));band(t,a,top);}
 const chord=(f:(y:number)=>number,y:number)=>{const j=Math.max(1,rows.findIndex(q=>q>=y)),a=rows[j-1],b=rows[j];return f(a)+(f(b)-f(a))*(y-a)/(b-a);};/* the dark rings lie on the straight lengths that are drawn */
 if(full)for(let i=0;i<5;i++){const a=seed+(i+.6*rnd(seed,50+i))*TAU/5,c=Math.cos(a),s=Math.sin(a),big=rnd(seed,60+i),far=.33+.3*big*big,up=.1+.24*rnd(seed,70+i),W=.07+.05*big,e=corner(c*far-s*.06,-.05,s*far+c*.06,c,.7,s,PALM_TINT.bark,.78),q=corner(chord(axis,up)+c*.2,up,s*.2,c,.7,s,PALM_TINT.bark,.98);/* its top is in the trunk as it leans: on the far side it stood up beside it */
  for(const w of [-1,1]){const l=corner(c*.22-s*W*w,-.06,s*.22+c*W*w,-s*w+c*.6,.3,c*w+s*.6,PALM_TINT.bark,.74);if(w>0)t.push(q,l,e);else t.push(q,e,l);}}
 const leaning=isle?null:t.splice(6*n,(rows.length-2)*6*n);{const {g,tint}=shape(t,'PalmTube');put(g,'#9d805b',0,0,0,{tint});}if(leaning){const {g,tint}=shape(leaning,'PalmTube');put(g,'#9d805b',0,0,0,{tint,stay:true});}
 const X=axis(h);if(o.knob!==false){const g=new T.OctahedronGeometry(full?.2:.17,0);put(g,'#7f6547',X,h,0,{tint:new Float32Array(g.getAttribute('position').count*3).fill(1)});}
 const plain:Corner[]=[],fine:Corner[]=[],P:Bough[]=[],Q:Bough[]=[],dark:Corner[]=[],nuts:Corner[]=[],M:Bough[]=[];
 if(o.bare){const c=corner(0,0,0,0,1,0,PALM_TINT.bark,1);for(const l of [plain,fine,dark])l.push(c,c,c);}else{
  const V=CROWNS[Math.floor(rnd(seed,6)*4)],N=isle?7:full?Math.min(11,V.n+(rnd(seed,7)<.35?1:0)):7,many=full||isle?12:10,k1=.94+.12*rnd(seed,8),tone:Tint=[V.tone[0]*k1,V.tone[1],V.tone[2]*.8],length=Math.min(3.5,Math.max(1.9,(h-2.1)*1.02))*size*(.9+.1*rnd(seed,9)),dry=full&&rnd(seed,5)<.4,turn=seed*1.7,slope=.3*Math.atan2(axis(h)-axis(h*.85),h*.15);
  for(let i=0;i<=N;i++){const more=i===N/* one more frond from near, inside the crown */;if(more&&isle)break;const age=more?.36:i/(N-1),d=dry&&i===N-1,s=seed+i*17.3,az=turn+i*2.39996+(rnd(seed,80+i)-.5)*.5,up=(d?-.95:mix(V.up,V.low,Math.pow(age,.85))+(rnd(s,2)-.5)*.3)-slope*Math.cos(az),bend=d?.55:(1.05+1.2*Math.sin(Math.PI*Math.min(1,.2+age*.8)))*V.bend*(.88+.24*rnd(s,4)),L=length*(d?.8:.76+.24*Math.min(1,age*2.6))*(.9+.17*rnd(s,1)),at=arch(az,up,bend,L,(rnd(s,3)-.5)*.9),a=plain.length,b=fine.length;
   frond(fine,more?[]:plain,at,many,age,length,s,d,tone);if(!more)P.push([0,0,0,az,plain.length-a]);
   // the pale rib, from near, on the underside: one looks up at a crown
   const E=[0,.36,.74].map((u,j)=>{const [x,y,z,c,w,C,S]=at(u),r=.05-.016*j,f=-.045+.01*j;return [-1,1].map(q=>corner(x-w*r*q-c*S*f,y+C*f,z+c*r*q-w*S*f,c*S*.6,.35-C*.4,w*S*.6,d?PALM_TINT.rib[3]:PALM_TINT.stalk,.95-.07*j-.25*age,q));});
   for(let j=0;j<2;j++){const [p,q]=E[j],[x,w]=E[j+1];fine.push(p,q,w,p,w,x);}
   Q.push([0,0,0,az,fine.length-b]);}
  // from near: the dark rings where fronds have dropped, closer together towards the crown, none quite level
  for(let j=0,m=Math.round(h*(full?1:.7));j<m;j++){const y=h*(.05+.9*Math.pow((j+.3+.5*rnd(seed,100+j))/m,.9)),W=.026+.022*rnd(seed,120+j),r=chord(rad,y)+.012,tilt=(rnd(seed,140+j)-.5)*.1,ends=[-W,W].map(e=>ring(y+e,r,PALM_TINT.scar,1,chord(axis,y+e)).map((c,i)=>{const q=[...c];q[1]+=tilt*Math.cos(i/n*TAU);return q;}));band(dark,ends[0],ends[1]);}
  // from near: a few small coconuts under the crown of a grown palm
  if(full&&rnd(seed,11)<.6){const a0=rnd(seed,12)*TAU,ball=new T.OctahedronGeometry(1,0).getAttribute('position');for(let i=0;i<3;i++){const a=a0+(i-1)*.95,r=.13+.03*rnd(seed,300+i),e=rad(h)+.1,x=Math.cos(a)*e,y=-.2-.13*(i%2),z=Math.sin(a)*e,c:Tint=rnd(seed,320+i)<.3?GREEN_NUT:NUT;
    for(let v=0;v<ball.count;v++){const p=[ball.getX(v),ball.getY(v),ball.getZ(v)];nuts.push(corner(x+p[0]*r,y+p[1]*r*1.15,z+p[2]*r,p[0],p[1],p[2],c,.95+.2*p[1]));}}M.push([0,0,0,a0,nuts.length]);}}
 for(const [f,b,lod] of [[plain,P,1],[fine,Q,2]] as const){const {g,tint}=shape(f,'PalmFrondPlane');put(g,'#7a9e67',X,h,0,{tint,boughs:b,lod});}
 {const {g,tint}=shape(dark,'PalmTube');put(g,'#9d805b',0,0,0,{tint,lod:2});}
 if(nuts.length){const {g,tint}=shape(nuts,'PalmNuts');put(g,'#9d805b',X,h,0,{tint,boughs:M,lod:2});}
 return {top:top.reduce((m,c)=>[m[0]+c[0]/n,m[1]+c[1]/n,m[2]+c[2]/n],[0,0,0]),hub:[X,h,0]};
}
