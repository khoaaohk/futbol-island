/**
 * Comic look: the INSIDE of the Summit tunnel (Nov 28 2026; owner, from two shots inside the bore on a train and on a bike: "do we
 * need to fix the tunnel view too": flat brown walls, harsh round light blobs, plain ribs).
 *
 * Geometry for the lit tube's ONE mesh (trainWorld.ts buildLitTube: unlit vertex colours, one draw, no textures): this file only
 * pushes quads into that mesh through the kit below, so the comic bore costs triangles, never a draw call or a material.
 *  - the lining: coursed stone in running bond (1.5 m blocks, every other course offset half a block) in the portal's four stone
 *    tones, each block painted unevenly (a tone, a shade, a lighter leading edge and a darker trailing one: the joint reads without
 *    a joint quad), a soot band along the crown with a ragged edge, damp streaks running down from the haunches;
 *  - ribs: real arches every 12 m, 0.36 m wide and 0.16 m proud of the lining (face + both cheeks), lighter voussoirs;
 *  - refuge niches every 24 m on alternate sides (the wall courses are cut out; a recess 1.3 m wide, 0.45 m deep, a lintel, a plate);
 *  - the floor: ballast and shoulders, a drain channel each side with grates, a kerb stone course, walkway slabs;
 *  - a cable tray with three cables on the left wall, a pipe run with flanges on the right, distance plates every 24 m.
 * Everything is baked at full albedo: the LIGHT (soft warm lamp pools with darkness between, the daylight glow growing toward each
 * mouth, the train's headlight on the walls) is the tube shader's comic branch in trainWorld.ts.
 *
 * `?look=comic&tunnel=0` keeps the lit tube as it was before this pass (the before / after switch the owner asked for).
 */
import * as T from 'three';
import {comicOn} from '../graphics/comicLook';
import {tunnelOn} from '../graphics/skySwitch';

/** The comic bore: the comic look, unless `&tunnel=0`. */
export function comicBoreOn():boolean{return comicOn()&&tunnelOn();}

export const BORE={block:1.5,ribFirst:9,ribStep:12,ribW:.36,ribD:.16,nicheFirst:15,nicheStep:24,nicheHalf:.65,nicheDepth:.45,nicheTop:2.1,plateFirst:3,plateStep:24,trayY:1.5,pipeY:.82} as const;
/** The portal's stone (comicSummit.ts STONE: the cuttings outside both mouths) and its coping. */
export const BORE_STONE=['#aaa395','#9b9488','#b6ae9f','#8d8679'] as const,BORE_COPING='#c4bcab';
/** The comic light (the tube shader's constants; tests pin them): ambient share by day / night, the mouths' daylight reach (m),
 *  a lamp's bloom + pool (gain, r² m²), the headlight's reach ahead of the nose (m), the soft knee over the sum [k, gain]. */
export const BORE_LIGHT={amb:.09,ambNight:.055,mouthReach:11,mouthGain:.6,core:[.5,3],pool:[.9,20],poolGain:2.3,beamReach:16,beamGain:1.4,knee:[.45,1.25]} as const;

type V=number[];
export type BoreKit={sW:number;sE:number;HW:number;SPR:number;
 /** (s along the line, v across: + = the lamps' + side, y over the bed) -> world */at:(s:number,v:number,y:number)=>V;
 quad:(a:V,b:V,c:V,d:V,ca:T.Color,cb?:T.Color,cc?:T.Color,cd?:T.Color)=>void};
export type BoreStats={quads:number;niches:number;ribs:number;streaks:number};

const hash=(a:number,b:number)=>{const h=Math.sin(a*12.9898+b*78.233)*43758.5453;return h-Math.floor(h);};
const sm=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

/** The niches: centre s and side (±1), every nicheStep m on alternate sides. */
export function boreNiches(sW:number,sE:number){const out:{s:number;side:number}[]=[];let j=0;for(let s=sW+BORE.nicheFirst;s<sE-8;s+=BORE.nicheStep,j++)out.push({s,side:j%2?-1:1});return out;}

export function buildComicBore(kit:BoreKit):BoreStats{
 const {sW,sE,HW,SPR,at}=kit,stats={quads:0,niches:0,ribs:0,streaks:0},S0=sW-.3,S1=sE+.3;
 const C=(hex:string,k=1)=>new T.Color(hex).multiplyScalar(k);
 const quad=(a:V,b:V,c:V,d:V,ca:T.Color,cb=ca,cc=cb,cd=ca)=>{kit.quad(a,b,c,d,ca,cb,cc,cd);stats.quads++;};
 // the profile (as buildLitTube): walkway top, three wall courses, the arch in 10 voussoir bands, three courses down the far wall
 const prof:[number,number][]=[[-HW,.3],[-HW,1],[-HW,1.7],[-HW,SPR]];for(let k=1;k<10;k++){const a=Math.PI-Math.PI*k/10;prof.push([Math.cos(a)*HW,SPR+Math.sin(a)*HW]);}
 prof.push([HW,SPR],[HW,1.7],[HW,1],[HW,.3]);
 const NB=prof.length-1,scaled=(k:number,r:number):[number,number]=>{const [v,y]=prof[k],q=r/HW;return [v*q,y<=SPR?y:SPR+(y-SPR)*q];};
 const niches=boreNiches(sW,sE),NH=BORE.nicheHalf;
 /** [a, b] on a wall of `side`, less the niches there. */
 const clip=(a:number,b:number,side:number)=>{let segs:[number,number][]=[[a,b]];for(const n of niches){if(n.side!==side)continue;const lo=n.s-NH,hi=n.s+NH,next:[number,number][]=[];
   for(const [x,y] of segs){if(y<=lo||x>=hi){next.push([x,y]);continue;}if(x<lo)next.push([x,lo]);if(y>hi)next.push([hi,y]);}segs=next;}return segs.filter(([x,y])=>y-x>.02);};
 // the portal's four tones, pulled half way to their mean: courses read as one wall, not a patchwork
 const mean=new T.Color(0,0,0);for(const h of BORE_STONE)mean.add(new T.Color(h).multiplyScalar(.25));const stones=BORE_STONE.map(h=>new T.Color(h).lerp(mean,.55));
 /** Soot along the crown: full over the top bands, a ragged edge on the haunches. `c` = 0 at the springing … 1 at the crown. */
 const soot=(c:number,j:number)=>1-.46*sm(.7,.96,c+(j-.5)*.16);

 // ---- the lining: running bond
 for(let k=0;k<NB;k++){const [v0,y0]=prof[k],[v1,y1]=prof[k+1],wall=k<3?-1:k>=NB-3?1:0,off=(k%2)*BORE.block/2,ang=(k-3+.5)/10*Math.PI,crown=wall?0:Math.sin(ang);
  for(let s=S0-off;s<S1;s+=BORE.block){const a0=Math.max(S0,s),b0=Math.min(S1,s+BORE.block);if(b0-a0<.02)continue;const bi=Math.round((s-sW)/BORE.block*2);
   const tone=stones[Math.floor(hash(bi,k)*4)%4],sh=(.93+.11*hash(bi+11,k+3))*(wall&&(k===0||k===NB-1)?.88:1)*(wall?1:soot(crown,hash(bi+5,k+40)));
   for(const [a,b] of wall?clip(a0,b0,wall):[[a0,b0] as [number,number]]){
    // painted unevenly: a lighter leading edge, a darker trailing one, a touch lighter up the block
    const lo=wall?.94:.98,hi=wall?1.03:1,ca=tone.clone().multiplyScalar(sh*1.03*lo),cb=tone.clone().multiplyScalar(sh*.92*lo),cc=tone.clone().multiplyScalar(sh*.92*hi),cd=tone.clone().multiplyScalar(sh*1.03*hi);
    quad(at(a,v0,y0),at(b,v0,y0),at(b,v1,y1),at(a,v1,y1),ca,cb,cc,cd);}}}
 // ---- damp streaks: from a haunch down to the wall's foot, tapering, 1 cm proud of the lining
 {const R=HW-.012,damp=C('#5d6459');
  for(let cell=0,s=sW+4;s<sE-4;s+=6,cell++){if(hash(cell,91)>.34)continue;const side=hash(cell,17)>.5?1:-1,sc=s+hash(cell,29)*5;
   if(niches.some(n=>n.side===side&&Math.abs(n.s-sc)<NH+.5))continue;if(Math.abs(((sc-sW-BORE.ribFirst)%BORE.ribStep+BORE.ribStep)%BORE.ribStep-0)<.6||Math.abs(((sc-sW-BORE.ribFirst)%BORE.ribStep+BORE.ribStep)%BORE.ribStep-BORE.ribStep)<.6)continue;
   const top=side<0?6:NB-7,n=7,w0=.16+.14*hash(cell,53);stats.streaks++;
   for(let i=0;i<n;i++){const k=side<0?top-i:top+i,[va,ya]=scaled(side<0?k+1:k,R),[vb,yb]=scaled(side<0?k:k+1,R),wa=w0*(1-i/n),wb=w0*(1-(i+1)/n),fa=.8-.22*(i/n),fb=.8-.22*((i+1)/n);
    quad(at(sc-wa,va,ya),at(sc+wa,va,ya),at(sc+wb+.01,vb,yb),at(sc-wb-.01,vb,yb),damp.clone().multiplyScalar(fa),damp.clone().multiplyScalar(fa),damp.clone().multiplyScalar(fb),damp.clone().multiplyScalar(fb));}}}
 // ---- ribs: real arches, a face and two cheeks
 {const R=HW-BORE.ribD,h=BORE.ribW/2,face=new T.Color(BORE_COPING);
  for(let s=sW+BORE.ribFirst;s<sE-2;s+=BORE.ribStep){stats.ribs++;
   for(let k=0;k<NB;k++){const [v0,y0]=prof[k],[v1,y1]=prof[k+1],[u0,z0]=scaled(k,R),[u1,z1]=scaled(k+1,R),arch=k>=3&&k<NB-3,cr=arch?Math.sin((k-3+.5)/10*Math.PI):0;
    const f=(k%2?.9:1)*(k===7||k===8?1.06:1)*(1-.2*sm(.7,.96,cr))*.92,cf=face.clone().multiplyScalar(f);
    quad(at(s-h,u0,z0),at(s+h,u0,z0),at(s+h,u1,z1),at(s-h,u1,z1),cf.clone().multiplyScalar(1.04),cf.clone().multiplyScalar(.94),cf.clone().multiplyScalar(.94),cf.clone().multiplyScalar(1.04));
    quad(at(s-h,v0,y0),at(s-h,u0,z0),at(s-h,u1,z1),at(s-h,v1,y1),cf.clone().multiplyScalar(.6));
    quad(at(s+h,v0,y0),at(s+h,u0,z0),at(s+h,u1,z1),at(s+h,v1,y1),cf.clone().multiplyScalar(.7));}}}
 // ---- refuge niches
 for(const n of niches){const g=n.side,D=BORE.nicheDepth,Tn=BORE.nicheTop,a=n.s-NH,b=n.s+NH,st=stones[3];stats.niches++;
  quad(at(a,g*(HW+D),.3),at(b,g*(HW+D),.3),at(b,g*(HW+D),Tn),at(a,g*(HW+D),Tn),st.clone().multiplyScalar(.6),st.clone().multiplyScalar(.6),st.clone().multiplyScalar(.42),st.clone().multiplyScalar(.42));// back
  quad(at(a,g*HW,.3),at(a,g*(HW+D),.3),at(a,g*(HW+D),Tn),at(a,g*HW,Tn),st.clone().multiplyScalar(.72),st.clone().multiplyScalar(.56),st.clone().multiplyScalar(.5),st.clone().multiplyScalar(.66));// cheeks
  quad(at(b,g*HW,.3),at(b,g*(HW+D),.3),at(b,g*(HW+D),Tn),at(b,g*HW,Tn),st.clone().multiplyScalar(.6),st.clone().multiplyScalar(.5),st.clone().multiplyScalar(.44),st.clone().multiplyScalar(.54));
  quad(at(a,g*HW,Tn),at(b,g*HW,Tn),at(b,g*(HW+D),Tn),at(a,g*(HW+D),Tn),st.clone().multiplyScalar(.38));// soffit
  quad(at(a,g*HW,.3),at(b,g*HW,.3),at(b,g*(HW+D),.3),at(a,g*(HW+D),.3),C('#877e6e',.7),C('#877e6e',.7),C('#877e6e',.5),C('#877e6e',.5));// floor
  quad(at(a,g*HW,Tn),at(b,g*HW,Tn),at(b,g*HW,SPR),at(a,g*HW,SPR),C(BORE_COPING,.9),C(BORE_COPING,.82),C(BORE_COPING,.86),C(BORE_COPING,.94));// lintel
  // a refuge plate on the back wall: cream, a dark band (no texture)
  {const v=g*(HW+D-.012),y=1.62;quad(at(n.s-.2,v,y-.13),at(n.s+.2,v,y-.13),at(n.s+.2,v,y+.13),at(n.s-.2,v,y+.13),C('#e9dfc6',.9));
   quad(at(n.s-.14,v-g*.004,y-.03),at(n.s+.14,v-g*.004,y-.03),at(n.s+.14,v-g*.004,y+.03),at(n.s-.14,v-g*.004,y+.03),C('#2f3a46'));}}
 // ---- the floor: ballast, shoulders, the drain channel with grates, the kerb course, walkway slabs
 {const BAL=C('#7d776d'),GUT=C('#3f3a34'),SLAB=C('#877e6e'),KERB=C(BORE_COPING,.82),GR=C('#6e6b66');
  for(let s0=S0,i=0;s0<S1;s0+=3,i++){const s1=Math.min(S1,s0+3),j=.9+.14*hash(s0,3),m=(c:T.Color,k:number)=>c.clone().multiplyScalar(k);
   quad(at(s0,-1.45,.12),at(s1,-1.45,.12),at(s1,1.45,.12),at(s0,1.45,.12),m(BAL,.85*j));
   for(const sg of [-1,1]){
    quad(at(s0,sg*1.45,.12),at(s1,sg*1.45,.12),at(s1,sg*2.05,-.04),at(s0,sg*2.05,-.04),m(BAL,.7*j),m(BAL,.7*j),m(BAL,.6*j),m(BAL,.6*j));
    quad(at(s0,sg*2.05,-.04),at(s1,sg*2.05,-.04),at(s1,sg*2.45,-.06),at(s0,sg*2.45,-.06),m(GUT,1),m(GUT,1),m(GUT,.8),m(GUT,.8));
    if(i%2===0){const g0=s0+1.1,g1=g0+.6;for(const f of [.15,.5,.85])quad(at(g0+f*.6-.05,sg*2.1,-.03),at(g0+f*.6+.05,sg*2.1,-.03),at(g0+f*.6+.05,sg*2.4,-.045),at(g0+f*.6-.05,sg*2.4,-.045),m(GR,1));void g1;}
    for(const [a,b,kk] of [[s0,(s0+s1)/2,i*2],[(s0+s1)/2,s1,i*2+1]] as const){const ks=.92+.12*hash(kk,sg+7);
     quad(at(a,sg*2.45,-.06),at(b,sg*2.45,-.06),at(b,sg*2.45,.3),at(a,sg*2.45,.3),m(KERB,.7*ks),m(KERB,.62*ks),m(KERB,.74*ks),m(KERB,.84*ks));// the kerb's face
     quad(at(a,sg*2.45,.3),at(b,sg*2.45,.3),at(b,sg*2.64,.3),at(a,sg*2.64,.3),m(KERB,1.02*ks),m(KERB,.9*ks),m(KERB,.9*ks),m(KERB,1.02*ks));}// its top
    {const ks=.9+.12*hash(i,sg+31);quad(at(s0,sg*2.64,.3),at(s1,sg*2.64,.3),at(s1,sg*HW,.3),at(s0,sg*HW,.3),m(SLAB,.96*ks),m(SLAB,.84*ks),m(SLAB,.76*ks),m(SLAB,.86*ks));}}}}
 // ---- left wall: a cable tray on brackets, three cables
 {const v0=-(HW-.015),v1=-(HW-.22),y=BORE.trayY,tray=C('#4a4640'),lip=C('#5f5a51'),cab=[C('#23262b'),C('#8a3d30'),C('#2f5a4c')];
  for(let s=sW+1;s<sE-1;s+=3)for(const [a,b] of clip(s,Math.min(sE-1,s+3),-1)){
   quad(at(a,v0,y),at(b,v0,y),at(b,v1,y),at(a,v1,y),tray);quad(at(a,v1,y-.05),at(b,v1,y-.05),at(b,v1,y+.035),at(a,v1,y+.035),lip,lip.clone().multiplyScalar(.9));
   cab.forEach((c,i)=>{const cv=v0+.045+i*.055;quad(at(a,cv-.018,y+.03),at(b,cv-.018,y+.03),at(b,cv+.018,y+.03),at(a,cv+.018,y+.03),c,c.clone().multiplyScalar(.85));});
   if(b-a>2)quad(at(a+.3,v0,y-.02),at(a+.3,v1,y-.02),at(a+.3,v0,y-.24),at(a+.3,v0,y-.24),tray.clone().multiplyScalar(.8));}}
 // ---- right wall: a pipe run (top + face + underside) with flanges and saddles
 {const y=BORE.pipeY,r=.07,vw=HW-.03,vi=HW-.03-2*r,pipe=C('#8a7a5f'),fl=C('#5e5346');
  for(let s=sW+1,i=0;s<sE-1;s+=3,i++)for(const [a,b] of clip(s,Math.min(sE-1,s+3),1)){
   quad(at(a,vw,y+r),at(b,vw,y+r),at(b,vi,y+r),at(a,vi,y+r),pipe.clone().multiplyScalar(1.05),pipe.clone().multiplyScalar(.95));
   quad(at(a,vi,y+r),at(b,vi,y+r),at(b,vi,y-r),at(a,vi,y-r),pipe.clone().multiplyScalar(.82),pipe.clone().multiplyScalar(.74),pipe.clone().multiplyScalar(.6),pipe.clone().multiplyScalar(.66));
   if(i%2===0&&b-a>2){const f=a+1.5;quad(at(f-.05,vi-.03,y-r-.03),at(f+.05,vi-.03,y-r-.03),at(f+.05,vi-.03,y+r+.03),at(f-.05,vi-.03,y+r+.03),fl);quad(at(f-.05,vw,y+r+.03),at(f+.05,vw,y+r+.03),at(f+.05,vi-.03,y+r+.03),at(f-.05,vi-.03,y+r+.03),fl.clone().multiplyScalar(1.15));}}}
 // ---- distance plates on the right wall: a dark frame, a cream plate, a tick per 24 m (no texture)
 for(let s=sW+BORE.plateFirst,j=1;s<sE-3;s+=BORE.plateStep,j++){const v=HW-.014,y=1.45;
  quad(at(s-.27,v,y-.19),at(s+.27,v,y-.19),at(s+.27,v,y+.19),at(s-.27,v,y+.19),C('#2f3a46'));quad(at(s-.23,v-.005,y-.15),at(s+.23,v-.005,y-.15),at(s+.23,v-.005,y+.15),at(s-.23,v-.005,y+.15),C('#efe9dc',.92));
  const n=Math.min(8,j);for(let t=0;t<n;t++){const x=s-.18+t*(.36/Math.max(1,n-1))*(n>1?1:0);quad(at(x-.012,v-.01,y-.09),at(x+.012,v-.01,y-.09),at(x+.012,v-.01,y+.09),at(x-.012,v-.01,y+.09),C('#2f3a46'));}}
 return stats;
}
