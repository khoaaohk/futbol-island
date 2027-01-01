/**
 * PALMS (PALMS-1, Dec 29 2026; owner: palms like Shadeland's, in our own drawing). One builder for every palm on the island: world.ts palmParts (also West Beach's many) and summitIsleWorld.ts palm.
 *
 * A palm = a bent trunk in rings with roots at its foot, and a spiral of fronds, the youngest upright in the middle, the oldest hanging along the trunk. A frond is a rib that rises, bends over and hangs, with one row of
 * slim leaflets down each side. A leaflet is ONE triangle drawn from both sides, and neighbours share their corners on the rib: a corner is written once (`once`, world.ts), so many slim leaflets take less memory than the few
 * loose ones before. Light and shade come from the corners' normals (up at the rib, outward at a leaflet's tip), the painted vein from the leaf marks (wallArt.ts LEAF_UV), the movement from the boughs (one a frond, below).
 *
 * Two crowns on the same ribs: `lod` 1 = the plain one, drawn beyond LAMP_LOD.near and always in the shadow pass; `lod` 2 = the fine one with its pale ribs and the trunk's scars, drawn from near only, never in the shadow
 * pass. Same chunk, same paint, same batch: no draw call, material or texture of its own.
 * Loaded with the walls' light (wallArt.ts), not in the game chunk. Without that file (a failed download, the classic look) the palms are the plain strips of world.ts.
 */
import * as T from 'three';
import {tiltOut} from './palmTilt';
/** A bough in its piece's own frame: its hub, the way it points (radians from +x towards +z), and how many corners in a row are on it (wallArt.ts windBoughs turns it into marks for the wind). */
export type Bough=readonly [x:number,y:number,z:number,azimuth:number,corners:number];
export type PalmPart={/** the leaning length of a trunk: settleThings.ts leaves it alone (it took it for a boulder on a slope and pulled its lower half down, off its rings and roots) */stay?:true;tint:Float32Array;boughs?:Bough[];lod?:1|2};
export type Palm={x:number;z:number;/** ground to the trunk's tip */height:number;full:boolean;/** 1 = the island's crown */size?:number;/** Summit Isle: how far the tip stands off, on a trunk that stays straight up to 2.5 m (the foraging grip) */lean?:number;knob?:boolean;/** degrees off the plumb line, foot to crown: a trunk that starts at a slant and turns up (palmTilt.ts); its crown hangs level */tilt?:number;
 /** the ready-made island: its packs bring the crowns, a stand-in is enough */bare?:boolean;put:(g:T.BufferGeometry,colour:string,x:number,y:number,z:number,o:PalmPart)=>unknown};
/** A corner: place, normal, tint, leaf mark (-1 and 1 at a leaflet's foot, 0 at its tip). */
export type Corner=number[];export type Tint=readonly number[];
/** Tints on the base paint #7a9e67 by age (young, full, old, dry): a leaflet at the rib and at its tip; the bare stalk and its brown foot. On the trunk's #9d805b: bark, scar. */
export const PALM_TINT={rib:[[2,1.75,.42],[1.62,1.62,.44],[1,1.24,.62],[2.3,1.3,.6]],tip:[[1.36,1.5,.36],[.66,1.12,.42],[.36,.76,.62],[1.75,.95,.45]],stalk:[2.1,1.7,.62],foot:[1.9,.5,.42],bark:[.84,.92,1.5],scar:[.46,.44,.76]} as const;
export const rnd=(s:number,k:number)=>{const v=Math.sin(s*12.9898+k*78.233)*43758.5453;return v-Math.floor(v);},mix=(a:number,b:number,t:number)=>a+(b-a)*t;const K=10;
export const corner=(x:number,y:number,z:number,a:number,b:number,c:number,t:Tint,k:number,mark=1):Corner=>{const l=Math.hypot(a,b,c)||1;return [x,y,z,a/l,b/l,c/l,t[0]*k,t[1]*k,t[2]*k,mark];};
/** By age: young to full to old. */
export const aged=(A:readonly Tint[],age:number):Tint=>{const i=age<.4?0:1,t=i?(age-.4)/.6:age/.4;return [0,1,2].map(q=>mix(A[i][q],A[i+1][q],t));};
export function shape(f:Corner[],type:string){const n=f.length,p=new Float32Array(n*3),q=new Float32Array(n*3),tint=new Float32Array(n*3),u=new Float32Array(n*2);f.forEach((c,i)=>{for(let k=0;k<3;k++){p[i*3+k]=c[k];q[i*3+k]=c[k+3];tint[i*3+k]=c[k+6];}u[i*2+1]=c[9];});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(q,3));g.setAttribute('uv',new T.BufferAttribute(u,2));(g as unknown as {type:string}).type=type;return {g,tint};}
/** A frond's rib at t 0..1: place, the way it points round the trunk (cos, sin) and up or down (cos, sin). `age` 0 = the youngest, upright; 1 = the oldest, down along the trunk. */
export function rib(az:number,age:number,length:number,seed:number){
 return arch(az,mix(1.24,-.45,Math.pow(age,.8))+(rnd(seed,2)-.5)*.3,(1.05+1.2*Math.sin(Math.PI*Math.min(1,.2+age*.8)))*(.88+.24*rnd(seed,4)),length*(.76+.24*Math.min(1,age*2.6))*(.9+.18*rnd(seed,1)),(rnd(seed,3)-.5)*.9);}
/** The same line by its own numbers: how steep it starts, how far it bends over (radians), its length, its twist round the trunk. */
export function arch(az:number,up:number,bend:number,L:number,twist:number){
 const E=(t:number)=>Math.max(-1.46,up-bend*Math.pow(t,1.45)),r=[0],y=[0];
 for(let k=0;k<K;k++){const e=E((k+.5)/K);r.push(r[k]+Math.cos(e)*L/K);y.push(y[k]+Math.sin(e)*L/K);}
 return (t:number)=>{const f=Math.min(K-1e-3,t*K),k=Math.floor(f),a=az+twist*t*t,e=E(t),q=mix(r[k],r[k+1],f-k),c=Math.cos(a),s=Math.sin(a);return [q*c,mix(y[k],y[k+1],f-k),q*s,c,s,Math.cos(e),Math.sin(e),t];};
}
/** The leaflets of one frond, n a side from t0 on: they share their feet on the rib, point out and along, and hang the more the older the frond and the nearer its end. */
function leaflets(out:Corner[],at:(t:number)=>number[],n:number,t0:number,age:number,length:number,seed:number,dry:boolean){
 let i=30;const R=()=>rnd(seed,i++),rb=dry?PALM_TINT.rib[3]:aged(PALM_TINT.rib,age),tp=dry?PALM_TINT.tip[3]:aged(PALM_TINT.tip,age),old=Math.min(1,age*1.5),F:Corner[]=[],Q:number[]=[];
 for(let k=0;k<=n;k++){const q=at(t0+(1-t0)*(k+(k&&k<n?(R()-.5)*.55:0))/n);Q.push(q[7]);F.push(corner(q[0],q[1],q[2],-q[3]*q[6],q[5],-q[4]*q[6],rb,.9+.2*R(),k%2?1:-1));}
 for(let k=0;k<n;k++)for(const s of [-1,1]){const r=R(),h=R(),gone=R()<.07&&k>1;if(gone)continue;
  const [x,y,z,c,w,C,S,t]=at((Q[k]+Q[k+1])/2),u=Math.max(0,(t-.1)/.9),A=s*(.6-.14*age)*(.85+.3*r)*(1-.5*u*u),B=mix(.8,.4,old)+.55*u*u,G=mix(.05,1.15,old)*(.75+.5*u)*(.65+.8*h);
  let a=-w*A+C*c*B,b=S*B-G,d=c*A+C*w*B;const l=length*mix(.27,.4,Math.min(1,age*2.4))*(.74+.4*r)*Math.pow(Math.sin(Math.PI*Math.min(1,.2+.72*u)),.75)/Math.hypot(a,b,d);a*=l;b*=l;d*=l;
  const tip=corner(x+a,y+b,z+d,-w*s*.8-c*S*.35+c*.5,.35*C+.15,c*s*.8-w*S*.35+w*.5,tp,.84+.32*h,0);out.push(tip,F[k],F[k+1],tip,F[k+1],F[k]);}
}
/** A palm in its own frame: foot at 0, leaning towards +x. Returns the middle of the trunk's top ring and the crown's hub (the same place: palmCrown.ts). */
export function palmPieces(o:Palm){
 const {height:h,full,put}=o,seed=rnd(o.x*.37+o.z*.71,3)*997,size=o.size??1,D=o.lean??h*(.045+.09*rnd(seed,1)),pow=1.7+.6*rnd(seed,2);
 const T1=o.tilt,axis=(y:number)=>{const k=Math.max(0,y/h);if(T1)return h*tiltOut(T1,k);if(o.lean===undefined)return D*Math.pow(k,pow);const b=Math.max(0,(y-2.5)/(h-2.5));return D*k+.32*h*b*b*(1-b);};
 const n=full?7:6,rad=(y:number)=>.14+.1*Math.pow(1-Math.max(0,y)/h,1.3)+.13*Math.exp(-Math.max(0,y)*4.5);
 const ring=(y:number,r:number,t:Tint,k:number)=>Array.from({length:n},(_,i)=>{const a=i/n*6.2832+seed;return corner(axis(y)+Math.cos(a)*r,y,Math.sin(a)*r,Math.cos(a),0,Math.sin(a),t,k);});
 // the trunk: a bent tube in steps, each darker at its foot; wide where it goes into the ground, with a few roots
 const t:Corner[]=[],rows=full?[-.35,T1?.3:.16,.24*h,.5*h,.75*h,h]:T1?[-.35,.3,.2*h,.4*h,.66*h,h]:[-.35,o.lean===undefined?.18:.3,.36*h,.7*h,h];let top:Corner[]=[];
 for(let j=0;j+1<rows.length;j++){const u=j===1&&(o.lean!==undefined||T1)?.012:0/* Summit Isle settles its sectors thing by thing (settleThings.ts): the leaning part must be a thing of its own that does not touch the ground, or it passes for a boulder and its lower half is pulled down */,a=ring(rows[j]-u,rad(rows[j])-u/3,PALM_TINT.bark,j?.88+.07*rnd(seed,30+j):.72),b=top=ring(rows[j+1],rad(rows[j+1]),PALM_TINT.bark,1.06+.1*rnd(seed,40+j));for(let i=0;i<n;i++){const k=(i+1)%n;t.push(a[i],b[i],b[k],a[i],b[k],a[k]);}}
 /* on a leaning trunk the scars lie on the straight lengths that are drawn */const chord=(f:(y:number)=>number,y:number)=>{const j=Math.max(1,rows.findIndex(q=>q>=y)),a=rows[j-1],b=rows[j];return f(a)+(f(b)-f(a))*(y-a)/(b-a);};
 const roots=full?8:5;for(let i=0;i<roots;i++){const a=seed+(i+.6*rnd(seed,50+i))*6.2832/roots,c=Math.cos(a),s=Math.sin(a),big=rnd(seed,60+i),far=.33+.3*big*big,up=.1+.24*rnd(seed,70+i),W=.07+.05*big,e=corner(c*far-s*.06,-.05,s*far+c*.06,c,.7,s,PALM_TINT.bark,.78),q=corner(c*.215,up,s*.215,c,.7,s,PALM_TINT.bark,.98);
  for(const w of [-1,1]){const l=corner(c*.23-s*W*w,-.06,s*.23+c*W*w,-s*w+c*.6,.3,c*w+s*.6,PALM_TINT.bark,.74);if(w>0)t.push(q,l,e);else t.push(q,e,l);}}
 const leaning=T1?t.splice(6*n,(rows.length-2)*6*n):null;{const {g,tint}=shape(t,'PalmTube');put(g,'#9d805b',0,0,0,{tint});}if(leaning){const {g,tint}=shape(leaning,'PalmTube');put(g,'#9d805b',0,0,0,{tint,stay:true});}
 const X=axis(h);if(o.knob!==false){const g=new T.OctahedronGeometry(full?.21:.17,0);put(g,'#7f6547',X,h,0,{tint:new Float32Array(g.getAttribute('position').count*3).fill(1)});}
 const plain:Corner[]=[],fine:Corner[]=[],P:Bough[]=[],Q:Bough[]=[],scars:Corner[]=[];
 if(o.bare){const c=corner(0,0,0,0,1,0,PALM_TINT.bark,1);for(const l of [plain,fine,scars])l.push(c,c,c);}else{
  const N=full?12:8,length=Math.min(3.55,Math.max(1.9,(h-2.1)*1.02))*size,dry=full&&rnd(seed,5)<.4,turn=seed*1.7;
  for(let i=0;i<=N;i++){const more=i===N/* one more frond from near, inside the crown */,age=more?.36:i/(N-1),az=turn+i*2.39996+(rnd(seed,80+i)-.5)*.5,s=seed+i*17.3,at=rib(az,age,length,s),d=dry&&i===N-1,a=plain.length,b=fine.length;
   if(!more){leaflets(plain,at,full?5:4,.02,age,length,s,d);P.push([0,0,0,az,plain.length-a]);}
   leaflets(fine,at,full?13:9,.11,age,length,s,d);
   // from near: the bare stalk with its brown foot, the pale rib
   const E:Corner[][]=[];for(let j=0;j<4;j++){const [x,y,z,c,w,C,S]=at(.1+.26*j),r=.038-.009*j,f=.014;E.push([-1,1].map(q=>corner(x-w*r*q-c*S*f,y+C*f,z+c*r*q-w*S*f,-c*S,C,-w*S,d?PALM_TINT.rib[3]:PALM_TINT.stalk,1-.07*j,q)));}
   for(let j=0;j<3;j++){const [p,q]=E[j],[v,w]=E[j+1];fine.push(p,q,w,p,w,v);}
   {const [,,,c,w,C,S]=at(0),[x,y,z]=at(.17),l=corner(-w*.13,0,c*.13,-c*S,C,-w*S,PALM_TINT.foot,1),r=corner(w*.13,0,-c*.13,-c*S,C,-w*S,PALM_TINT.foot,1),e=corner(x,y,z,-c*S,C,-w*S,PALM_TINT.stalk,.8);fine.push(l,r,e,l,e,r);}
   Q.push([0,0,0,az,fine.length-b]);}
  // from near: the scars of the fronds it has dropped, dark and uneven round the trunk
  for(let j=0,m=full?8:6;j<m;j++){const y=h*(.07+.9*(j+.8*rnd(seed,100+j))/m),tilt=(rnd(seed,120+j)-.5)*.14,at=(k:number,down:number)=>{const a=k/n*6.2832+seed,b=y+tilt*Math.cos(a)-down,r=(T1?chord(rad,b):rad(b))+.01;return corner((T1?chord(axis,b):axis(b))+Math.cos(a)*r,b,Math.sin(a)*r,Math.cos(a),0,Math.sin(a),PALM_TINT.scar,1+down);};
   for(let i=0;i<n;i++)if(rnd(seed,170+j*7+i)>.3)scars.push(at(i,0),at(i+1,0),at(i+.25+.5*rnd(seed,240+j*7+i),.03+.07*rnd(seed,310+j*7+i)));}}
 for(const [f,b,lod] of [[plain,P,1],[fine,Q,2]] as const){const {g,tint}=shape(f,'PalmFrondPlane');put(g,'#7a9e67',X,h,0,{tint,boughs:b,lod});}
 {const {g,tint}=shape(scars,'PalmTube');put(g,'#9d805b',0,0,0,{tint,lod:2});}
 return {top:top.reduce((m,c)=>[m[0]+c[0]/n,m[1]+c[1]/n,m[2]+c[2]/n],[0,0,0]),hub:[X,h,0]};
}
