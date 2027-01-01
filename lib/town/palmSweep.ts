/**
 * PALMS THAT SWEEP TO THE SEA (PALMS-2, Dec 30 2026; owner, with a beach of Shadeland: "update them to have coconuts and also have them not all be straight, have them face out towards the ocean and even some curve over the
 * water"). A second builder beside palmArt.ts palmPieces, with the same paint, leaf marks, boughs, near and far crown; a street palm there is a bent pole that starts upright, a shore palm here does what a coconut palm
 * does: it leaves the ground at a slant and turns up towards the light, one long curve from its foot to its crown.
 *
 * The trunk follows a line walked by its own length (never by its height: a trunk over the water hardly rises for metres), in rings square to that line, its belly darker than its back. The crown sits on the tip and leans half
 * as much as the tip does; more of its fronds rise than in a street palm, and the oldest hang down along the trunk. Coconuts hang under it in two bunches, on boughs of their own: they swing with the crown.
 */
import * as T from 'three';
import {PALM_TINT,arch,aged,corner,mix,rnd,shape,type Bough,type Corner,type PalmPart,type Tint} from './palmArt';
/** How a trunk grows. Angles in degrees above level. */
export type Sweep={/** metres of trunk, ground to tip */length:number;/** how steep it leaves the ground, and how steep it ends */foot:number;tip:number;/** 1 = turns up evenly; more = stays low for longer, then turns up */hold?:number;
 /** a bow to the side, radians from foot to tip */bow?:number;/** 1 = as thick as a shore palm of this length is */thick?:number;nuts?:number;/** the share of green ones */green?:number;/** hanging dry fronds */dry?:number;/** 1 = the island's crown */crown?:number;fronds?:number};
export type SweptPalm=Sweep&{seed:number;/** the ground's height round the foot, in the palm's own frame; level without it */ground?:(x:number,z:number)=>number;/** the ready-made island: a stand-in is enough */bare?:boolean;put:(g:T.BufferGeometry,colour:string,x:number,y:number,z:number,o:PalmPart)=>unknown};
const SIDES=7,STEPS=48,RAD=Math.PI/180;
/** On the trunk's #9d805b: bark, its belly, the rings, the coconuts. On the fronds' #7a9e67 by age (young, full, old, dry): at the rib and at a leaflet's tip; the pale rib itself. */
export const SWEEP_TINT={bark:[2.05,2.85,5],belly:[1.08,1.22,2.7],ring:[.66,.64,1.1],brown:[1.85,1.3,.85],green:[1.15,1.6,.6],rib:[[2.2,2.08,.68],[1.55,1.86,.6],[.52,.96,.66],[2.9,1.6,.75]],tip:[[1.4,1.76,.55],[.38,.95,.48],[.13,.42,.54],[1.9,.95,.5]],stalk:[3.7,3.1,1.9]} as const;
type V3=[number,number,number];
/** The trunk's line: place and direction at s 0 (ground) to 1 (tip); below the ground it dives. Leaves towards +x. */
export function sweepLine(o:Sweep){const {length:L,foot,tip,hold=1.25,bow=0}=o,P:V3[]=[[0,0,0]],dir=(s:number):V3=>{const a=mix(foot,tip,Math.pow(s,hold))*RAD,b=bow*(s-.4);return [Math.cos(a)*Math.cos(b),Math.sin(a),Math.cos(a)*Math.sin(b)];};
 for(let i=0;i<STEPS;i++){const d=dir((i+.5)/STEPS),p=P[i];P.push([p[0]+d[0]*L/STEPS,p[1]+d[1]*L/STEPS,p[2]+d[2]*L/STEPS]);}
 const dive=dir(0),steep=Math.max(foot,42)*RAD,h=Math.hypot(dive[0],dive[2])||1,down:V3=[dive[0]/h*Math.cos(steep),Math.sin(steep),dive[2]/h*Math.cos(steep)];
 return {dir:(s:number)=>s<0?down:dir(s),at:(s:number):V3=>{if(s<0)return [down[0]*s*L,down[1]*s*L,down[2]*s*L];const f=Math.min(STEPS-1e-6,s*STEPS),i=Math.floor(f),t=f-i,p=P[i],q=P[i+1];return [mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];}};}
/** The trunk's radius at s 0 (ground) to 1 (tip). */
export function trunkRadius(o:Sweep){const {length:L,thick=1}=o,r1=(.12+.006*L)*thick,r0=(.19+.014*L)*thick;return (s:number)=>r1+(r0-r1)*Math.pow(1-Math.max(0,s),1.15)+r0*.5*Math.exp(-Math.max(0,s)*L*2.6);}
/** One frond's leaflets: as palmArt.ts, but each stands on three steps of the rib, so neighbours overlap: a closed blade with a torn edge for the same triangles. */
function blade(out:Corner[],at:(t:number)=>number[],n:number,t0:number,age:number,length:number,seed:number,dry:boolean){
 let i=30;const R=()=>rnd(seed,i++),rb=dry?SWEEP_TINT.rib[3]:aged(SWEEP_TINT.rib,age),tp=dry?SWEEP_TINT.tip[3]:aged(SWEEP_TINT.tip,age),old=Math.min(1,age*1.5),F:Corner[]=[],Q:number[]=[];
 for(let k=0;k<=n+2;k++){const q=at(Math.min(1,t0+(1-t0)*(k+(k&&k<=n+1?(R()-.5)*.5:0))/(n+2)));Q.push(q[7]);F.push(corner(q[0],q[1],q[2],-q[3]*q[6],q[5],-q[4]*q[6],rb,.82+.36*R(),k%2?1:-1));}
 for(let k=0;k<n;k++)for(const s of [-1,1]){const r=R(),h=R(),gone=R()<.06&&k>1;if(gone)continue;
  const [x,y,z,c,w,C,S,t]=at((Q[k]+Q[k+3])/2),u=Math.max(0,(t-.1)/.9),A=s*(dry?.3:mix(.4,.6,Math.min(1,age*3))-.12*age)*(.85+.3*r)*(1-.5*u*u),B=mix(.95,.42,old)+.6*u*u,G=mix(.05,1.2,old)*(.75+.5*u)*(.65+.8*h);
  let a=-w*A+C*c*B,b=S*B-G,d=c*A+C*w*B;const l=length*mix(.17,.42,Math.min(1,age*1.9))*(.74+.4*r)*Math.pow(Math.sin(Math.PI*Math.min(1,.2+.74*u)),.75)/Math.hypot(a,b,d);a*=l;b*=l;d*=l;
  const tip=corner(x+a,y+b,z+d,-w*s*.8-c*S*.35+c*.5,.35*C+.15,c*s*.8-w*S*.35+w*.5,tp,.62+.76*R(),0);out.push(tip,F[k],F[k+3],tip,F[k+3],F[k]);}
}
/** A palm in its own frame: foot at 0, sweeping towards +x. Returns the crown's hub and the trunk's line. */
export function sweptPalm(o:SweptPalm){
 const {length:L,put,seed,crown=1}=o,ground=o.ground??(()=>0),line=sweepLine(o),n=SIDES,rad=trunkRadius(o),r1=rad(1);
 // square to the line: `side` lies level, `up` is what is left of up. A corner of the trunk at angle a, r out: the belly is darker than the back
 const frame=(s:number)=>{const d=line.dir(s),h=Math.hypot(d[0],d[2])||1;return {d,p:line.at(s),side:[-d[2]/h,0,d[0]/h] as V3,up:[-d[1]*d[0]/h,h,-d[1]*d[2]/h] as V3};};
 const on=(f:ReturnType<typeof frame>,a:number,r:number,along:number,t:Tint|null,k:number,lip=0)=>{const c=Math.cos(a),q=Math.sin(a),N:V3=[f.side[0]*c+f.up[0]*q,f.up[1]*q,f.side[2]*c+f.up[2]*q],e=Math.max(0,Math.min(1,.62+.9*N[1]));
  return corner(f.p[0]+N[0]*r+f.d[0]*along,f.p[1]+N[1]*r+f.d[1]*along,f.p[2]+N[2]*r+f.d[2]*along,N[0]+f.d[0]*lip,N[1]+f.d[1]*lip,N[2]+f.d[2]*lip,t??[0,1,2].map(i=>mix(SWEEP_TINT.belly[i],SWEEP_TINT.bark[i],e)),k);},turn0=(i:number)=>i/n*6.2832+seed;
 const ring=(s:number,r:number,k:number,lip=0)=>{const f=frame(s);return Array.from({length:n},(_,i)=>on(f,turn0(i),r,0,null,k,lip));};
 const t:Corner[]=[],rows=Math.max(7,Math.round(L*.98)),S=[.24/L,...Array.from({length:rows-1},(_,j)=>Math.min(1,(j+1+(rnd(seed,21+j)-.5)*.4)/rows)),1];
 for(let j=0;j+1<S.length;j++){const s1=S[j+1],k=.95+.12*rnd(seed,40+j),a=ring(S[j]-(j?.02/L:0),rad(S[j])*(j?.99:1),.86*k,-.15),b=ring(s1,rad(s1)*(j+2===S.length?1:1.02),1.06*k,.05);for(let i=0;i<n;i++){const q=(i+1)%n;t.push(a[i],b[i],b[q],a[i],b[q],a[q]);}}
 // the foot: a skirt from the lowest ring out into the ground, a long root and a short one by turns, widest behind a trunk that leans away from it; never down a bank
 {const f=frame(S[0]),R=rad(S[0]),top=Array.from({length:n},(_,i)=>on(f,turn0(i),R,0,null,.86)),low=top.map((q,i)=>{const h=Math.hypot(q[3],q[5])||1,x=q[3]/h,z=q[5]/h,y0=ground(q[0],q[2]),up=Math.max(0,q[1]-y0);let far=up*.8+(i%2?.2+.24*rnd(seed,60+i):.05+.07*rnd(seed,60+i))*(q[4]<-.3?.3:1);
   while(far>.08&&ground(q[0]+x*far,q[2]+z*far)<y0-.2)far*=.65;const X=q[0]+x*far,Z=q[2]+z*far;return corner(X,Math.min(ground(X,Z),q[1])-.09,Z,x*.8,.6,z*.8,SWEEP_TINT.belly,.92);});
  for(let i=0;i<n;i++){const q=(i+1)%n;t.push(low[i],top[i],top[q],low[i],top[q],low[q]);}}
 {const {g,tint}=shape(t,'PalmTube');put(g,'#9d805b',0,0,0,{tint});}
 const H=line.at(1),tipDir=line.dir(1);{const g=new T.OctahedronGeometry(r1*1.6,0);put(g,'#7f6547',H[0],H[1],H[2],{tint:new Float32Array(g.getAttribute('position').count*3).fill(.8)});}
 // the crown leans half as much as the trunk's end
 const lean=new T.Vector3(tipDir[0]*.55,1-(1-tipDir[1])*.55,tipDir[2]*.55).normalize(),turnTo=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),lean),v=new T.Vector3();
 const leaned=(f:(t:number)=>number[])=>(u:number)=>{const q=f(u);v.set(q[0],q[1],q[2]).applyQuaternion(turnTo);const x=v.x,y=v.y,z=v.z;v.set(q[3]*q[5],q[6],q[4]*q[5]).applyQuaternion(turnTo);const dx=v.x,dy=v.y,dz=v.z;v.set(q[3],0,q[4]).applyQuaternion(turnTo);const h=Math.hypot(v.x,v.z)||1,c=v.x/h,w=v.z/h,C=dx*c+dz*w,l=Math.hypot(C,dy)||1;return [x,y,z,c,w,C/l,dy/l,q[7]];};
 const plain:Corner[]=[],fine:Corner[]=[],B1:Bough[]=[],B2:Bough[]=[],scars:Corner[]=[],nuts:Corner[]=[],B3:Bough[]=[];
 if(o.bare){const c=corner(0,0,0,0,1,0,PALM_TINT.bark,1);for(const l of [plain,fine,scars,nuts])l.push(c,c,c);}else{
  const N=o.fronds??11,length=Math.min(3.7,1.6+L*.27)*crown,dry=o.dry??0,turn=seed*1.7;
  for(let i=0;i<N;i++){const age=i/(N-1),az=turn+i*2.39996+(rnd(seed,80+i)-.5)*.5,s=seed+i*17.3,d=i>=N-dry,a=plain.length,b=fine.length,
    at=leaned(d?arch(az,-.95,.6,length*.8,.2):arch(az,mix(1.22,-.75,Math.pow(age,1.3))-.4*Math.max(0,age*4-3)+(rnd(s,2)-.5)*.26,(.85+1.15*Math.sin(Math.PI*Math.min(1,.12+age*.78)))*(.88+.24*rnd(s,4)),length*(.74+.26*Math.min(1,age*3))*(.92+.16*rnd(s,1)),(rnd(s,3)-.5)*.9)),[,,,cx,cz]=at(.5),way=Math.atan2(cz,cx);
   blade(plain,at,4,.02,age,length,s,d);B1.push([0,0,0,way,plain.length-a]);
   blade(fine,at,12,.1,age,length,s,d);
   const E:Corner[][]=[];for(let j=0;j<3;j++){const [x,y,z,c,w,C,Y]=at(.09+.4*j),r=.05-.015*j,f=-.05+.012*j;/* on the underside: one looks up at a crown */E.push([-1,1].map(q=>corner(x-w*r*q-c*Y*f,y+C*f,z+c*r*q-w*Y*f,c*Y*.6,.35-C*.5,w*Y*.6,d?SWEEP_TINT.rib[3]:SWEEP_TINT.stalk,1-.07*j-.25*age,q)));}
   for(let j=0;j<2;j++){const [p,q]=E[j],[x,w]=E[j+1];fine.push(p,w,q,p,x,w);}
   {const [,,,c,w,C,Y]=at(0),[x,y,z]=at(.17),l=corner(-w*.13,0,c*.13,-c*Y,C,-w*Y,PALM_TINT.foot,.8),r=corner(w*.13,0,-c*.13,-c*Y,C,-w*Y,PALM_TINT.foot,.8),e=corner(x,y,z,-c*Y,C,-w*Y,SWEEP_TINT.stalk,.8);fine.push(l,r,e,l,e,r);}
   B2.push([0,0,0,way,fine.length-b]);}
  // the rings where fronds have dropped: a thin dark line part of the way round, its ends running out; now and then a dark patch
  for(let j=1;j+1<S.length;j++){const f=frame(S[j]),r=rad(S[j])*1.021+.003,from=Math.floor(rnd(seed,170+j)*n),many=3+Math.floor(rnd(seed,190+j)*1.7),W=.022+.03*rnd(seed,210+j),p=(k:number,a:number)=>on(f,turn0(from+k),r,a,SWEEP_TINT.ring,1);
   scars.push(p(0,0),p(1,W),p(1,-W));for(let k=1;k<many-1;k++)scars.push(p(k,-W),p(k,W),p(k+1,W),p(k,-W),p(k+1,W),p(k+1,-W));scars.push(p(many-1,-W),p(many-1,W),p(many,0));
   if(rnd(seed,230+j)<.25){const a=turn0(from+many+1+Math.floor(rnd(seed,250+j)*2)),w=.36,q=(i:number,u:number)=>on(f,a+i*w,r-.004,-.12-u*.17,SWEEP_TINT.ring,1.15);scars.push(q(0,1),q(0,0),q(1,.1),q(0,1),q(1,.1),q(1,.9));}}
  // coconuts: two bunches under the crown, the bigger one on the side it sweeps to
  const count=o.nuts??5,ico=new T.IcosahedronGeometry(1,0).getAttribute('position');
  for(let m=0,k=0;k<count;m++){const far=m%2,inBunch=Math.min(count-k,far?Math.floor(count/2):Math.ceil(count/2)),A=(far?Math.PI:0)+(rnd(seed,400+m)-.5)*1.5,from=nuts.length;
   for(let j=0;j<inBunch;j++,k++){const R=.16+.03*rnd(seed,410+k),a=A+(j-(inBunch-1)/2)*.95+(rnd(seed,420+k)-.5)*.3,out=r1+R*.82+.1*rnd(seed,430+k),down=-.26-.16*(j%2)-.14*rnd(seed,440+k),tone:Tint=rnd(seed,450+k)<(o.green??.3)?SWEEP_TINT.green:SWEEP_TINT.brown,shade=.88+.24*rnd(seed,460+k);
    v.set(Math.cos(a)*out,down,Math.sin(a)*out).applyQuaternion(turnTo);const c=Math.cos(k*2.1),q=Math.sin(k*2.1);for(let i=0;i<ico.count;i+=3){const f=[0,1,2].map(e=>{const x=ico.getX(i+e),y=ico.getY(i+e);return [x*c-y*q,x*q+y*c,ico.getZ(i+e)];});if(f[0][1]+f[1][1]+f[2][1]>1.9)continue;/* its top, under the leaves */for(const [X,Y,Z] of f)nuts.push(corner(v.x+X*R,v.y+Y*R*1.14,v.z+Z*R,X,Y,Z,tone,shade*(.84+.2*Y)));}}
   B3.push([0,0,0,A,nuts.length-from]);}}
 for(const [f,b,lod] of [[plain,B1,1],[fine,B2,2]] as const){const {g,tint}=shape(f,'PalmFrondPlane');put(g,'#7a9e67',H[0],H[1],H[2],{tint,boughs:b,lod});}
 if(scars.length){const {g,tint}=shape(scars,'PalmTube');put(g,'#9d805b',0,0,0,{tint,lod:2});}
 if(nuts.length){const {g,tint}=shape(nuts,'PalmNuts');put(g,'#9d805b',H[0],H[1],H[2],{tint,boughs:o.bare?undefined:B3,lod:2});}
 return {hub:H,line};
}
