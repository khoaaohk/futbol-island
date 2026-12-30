/**
 * The Island Line's trestles go on under the water (owner, Dec 29 2026: "the underwater scene doesn't show the tracks", "make sure to audit all tracks that are in the water"). Every bent of
 * lib/town/trainLayout.ts, at its own place and as wide as on the island: from the cap under the deck, through the water line, down to a broad foot in the sand; tied and braced where it is
 * tall, grown over where the light is. Local metres (the water line is 0). Each stretch is one or two models (one draw each); of a model only the bents within sight are drawn, the near ones
 * in full, the others plain (`bentPicker`). How deep the floor lies under each post is known beforehand (trestleFeet.ts, tests/under-rail.cjs), so a stretch never waits for a piece of the floor.
 */
import * as T from 'three';
import {HEAD_BACK,HEAD_FRONT,HEAD_HW,MAIN_COLUMN_HALF,PIER_COLUMN_HALF,PIER_COLUMN_OFFSET,trainLayout,type TrainPier} from '../town/trainLayout';
import {trackAt} from '../town/trainTrack';
import {RAIL_END,stretches} from './railLine';
import {dice,FOOT,Shape,rgb,whole,type Paint,type V3} from './shapes';
import {bone,none,rough,ROCK,ROCK2,settle,stone,type Bent,type Floor,type Steps} from './stones';
import {boxSolid,frame} from './wrecks';
import {SEA_LEVEL} from './seaRegions';
import {ORIGIN} from './stretch';
import {KINDS} from './kinds';
import {SCALE_STEP,THING,type Piece} from './tile';
import {PIECE} from './seaRegions';
import {FEET} from './trestleFeet';
/** Metres: full model up to here; bents in a model at most; the raked piles before the posts: their half width, how far out they start and how far they lean over the height the island shows. */
export const TRESTLE={near:19,most:14,pile:.10,out:.14,rake:.26,/** Room between two ties. */panel:3.9} as const;
const WOOD=rgb('#8a6b4e'),OLIVE=rgb('#66705a'),CRUST=rgb('#c3bfa2'),SLIME=rgb('#7f8765'),WET=rgb('#7d6754'),DEEP=rgb('#6d5a50'),BEAM=rgb('#7a5f49'),FOOT_=rgb('#75635a'),CAP=rgb('#a79f92'),
 BARNACLE=rgb('#ece4cc'),WEED=[rgb('#64863f'),rgb('#7f9a48')],CORAL=[rgb('#ee8c86'),rgb('#f2a65e'),rgb('#b48be0'),rgb('#ef7fa6')];
export type Post={x:number;z:number;/** The floor: metres under the water line, and how it falls along the track and across it. */d:number;du:number;dv:number;/** Metres across from the middle of the track. */v:number};
export type Standing={k:number;p:TrainPier;/** Underside of the cap, metres over the water line. */top:number;/** Half width of its two posts. */half:number;posts:[Post,Post]};
/** Every bent of the line, as the sea needs it. */
export function bents():Standing[]{const L=trainLayout();return L.piers.map((p,k)=>({k,p,top:p.bed-.8-SEA_LEVEL,half:p.main?MAIN_COLUMN_HALF:PIER_COLUMN_HALF,posts:[0,1].map(j=>({x:L.columns[k*4+j*2]-ORIGIN.x,z:L.columns[k*4+j*2+1]-ORIGIN.z,d:FEET[k*6+j*3]??0,du:FEET[k*6+j*3+1]??0,dv:FEET[k*6+j*3+2]??0,v:PIER_COLUMN_OFFSET*(j?-1:1)})) as [Post,Post]}));}
/** The pile before a post: how far out from the post's middle it stands at a height, and where it meets the sand. */
export const pileAt=(b:Standing,y:number)=>b.half+TRESTLE.out+TRESTLE.rake*Math.max(0,(b.top+.38-y)/(b.top+1.65));
export function pileFoot(b:Standing,q:Post){let y=-q.d;for(let i=0;i<4;i++)y=-(q.d+q.dv*Math.sign(q.v)*pileAt(b,y));return y;}
/** A squared timber that stands: rows from the top down, each with its middle, half width, colour and shade; the grain runs along it. */
function pole(o:Shape,rows:readonly {x:number;y:number;z:number;h:number;c:V3;ao:number}[],tx:number,tz:number,pat:number){
 for(let f=0;f<4;f++){const a=f*Math.PI/2,n0=Math.round(Math.cos(a)),n1=Math.round(Math.sin(a)),s0=-n1,s1=n0,b=o.n;/* the way it faces (along, across), and the way along that face */
  for(const r of rows)for(const e of [-1,1]){const u=(n0+s0*e)*r.h,v=(n1+s1*e)*r.h;o.v(r.x+tx*u+tz*v,r.y,r.z+tz*u-tx*v,1,{c:r.c,ao:[r.ao,r.ao],pat},0,(e+1)/2*Math.min(3,Math.round(r.h*8+1)));}
  for(let i=0;i+1<rows.length;i++){const q=b+i*2;o.idx.push(q,q+3,q+1,q,q+2,q+3);}}}
/** A timber between two points: four sides, or from afar one flat face; `s` = the way it is wide. */
function beam(o:Shape,a:V3,b:V3,w:number,h:number,s:V3,c:V3,flat=false){const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),S=new T.Vector3(...s),U=new T.Vector3().crossVectors(d,S).normalize(),P:Paint={c,ao:[.86,.86],pat:-.3};
 for(const [n,e,q,r] of (flat?[[S,U,0,h]]:[[S,U,w,h],[S,U,-w,h],[U,S,h,w],[U,S,-h,w]]) as [T.Vector3,T.Vector3,number,number][]){const at=(p:V3,k:number)=>o.v(p[0]+n.x*q+e.x*r*k,p[1]+n.y*q+e.y*r*k,p[2]+n.z*q+e.z*r*k,1,P,0,(k+1)/2),i=at(a,-1),j=at(a,1),l=at(b,1),m=at(b,-1);if(q<0!==(n===U))o.quad(m,l,j,i);else o.quad(i,j,l,m);}}
/** What grows on a post, thick near the light and thinner down to eleven metres: barnacles along the water line, tufts of weed, crusts round its corners in the reef's own two colours, now and then a hand of soft coral. `face` 0..3 round it. */
function growth(o:Shape,b:Standing,q:Post,seed:number){const r=dice(seed),{tx,tz}=b.p,h=b.half,low=-q.d+.75,big=b.p.main?1.34:1;
 const on=(f:number,s:number,y:number,out:number):V3=>{const a=f*Math.PI/2,n0=Math.round(Math.cos(a)),n1=Math.round(Math.sin(a)),u=n0*(h+out)-n1*s,v=n1*(h+out)+n0*s;return[q.x+tx*u+tz*v,y,q.z+tz*u-tx*v];};
 for(let i=0;i<4*big;i++){const y=-.10-1.5*r()*r()-i*.06,f=Math.floor(r()*4),s=(r()-.5)*h*1.5,e=.04+.04*r();if(y<low)continue;const m=o.v(...on(f,s,y,e*.8),1,{c:BARNACLE,tip:[.3,.3]}),k=[0,1,2,3].map(j=>{const a=j*Math.PI/2+.4;return o.v(...on(f,s+Math.cos(a)*e*1.2,y+Math.sin(a)*e*1.2,-.005),0,{c:BARNACLE,ao:[.6,.6]});});for(let j=0;j<4;j++)o.idx.push(m,k[j],k[(j+1)%4]);}
 /* weed floats up from where it holds on: a few narrow blades, each its own way */for(let i=0;i<2*big;i++){const y=-.75-1.1*r(),f=Math.floor(r()*4),s=(r()-.5)*h*1.1,c=WEED[i%2];if(y<low)continue;for(let n=0;n<3;n++){const L=.34+.34*r(),x=(n-1)*.11+(r()-.5)*.08,w=.028,a=o.v(...on(f,s+x*.3-w,y,-.01),0,{c,ao:[.55,.55]}),d=o.v(...on(f,s+x*.3+w,y,-.01),0,{c,ao:[.55,.55]}),e=o.v(...on(f,s+x*.8-w,y+L*.55,.15),0,{c,ao:[.9,.9]}),g=o.v(...on(f,s+x*.8+w,y+L*.55,.15),0,{c,ao:[.9,.9]}),t=o.v(...on(f,s+x*1.5,y+L,.11),0,{c,tip:[.25,.25]});o.idx.push(a,d,g,a,g,e,e,g,t);}}
 /* a crust that has closed round a corner, thick in its middle and thin at its edge; it takes the two colours of the reef it stands in (dress) */for(let i=0;i<3*big;i++){const f=Math.floor(r()*4),y=-.9-(i?7.5*r()*r():.5*r())-i*.4,H=.24+.34*r(),W=h*(.7+.9*r()),V=h*(.7+.9*r()),e=.05+.05*r(),n=o.n;if(y-H<low)continue;
  const P:Paint={c:ROCK,pat:.30,ps:.5,ao:[.9,.9]};for(const [k,w,t] of [[1,.30,.02],[.42,1,.75],[-.38,.88,1],[-1,.26,.02]] as const){const Y=y+H*k,j=(r()-.5)*.1;o.v(...on(f,h-Math.min(W*w,h*1.9),Y+j,-.012),0,P);const c=on(f,h+e*t,Y,e*t);o.v(c[0],c[1],c[2],.5,P);o.v(...on((f+1)%4,-h+Math.min(V*w,h*1.9),Y-j,-.012),1,P);}
  for(let k=0;k<3;k++)for(let j=0;j<2;j++){const a=n+k*3+j;o.idx.push(a,a+3,a+4,a,a+4,a+1);}}
 /* a hand of soft coral: blunt fingers, out and up */for(let i=0;i<big;i++){const y=-1.5-5*r()*(i?1:.6),f=Math.floor(r()*4),s=(r()-.5)*h*.8,z=.17+.10*r(),c=CORAL[(b.k+i*2+(q.v>0?1:0))%4];if(y<low)continue;
  for(let n=0;n<4;n++){const x=(n-1.5)*.46+(r()-.5)*.2,up=.75+.35*r()-Math.abs(n-1.5)*.18,out=.75+.3*r(),R=z*.17,at=(k:number,w:number)=>[0,1,2].map(j=>{const a=j*2.094+n;return o.v(...on(f,s+x*z*k+Math.cos(a)*R*w,y+up*z*1.5*k+Math.sin(a)*R*w,out*z*k-.01),k,{c,ao:[.5,1],tip:[0,.3]});}),A=at(0,.9),B=at(.82,1.15),t=o.v(...on(f,s+x*z,y+up*z*1.5,out*z),1,{c,tip:[.45,.45]});for(let j=0;j<3;j++){const e=(j+1)%3;o.idx.push(A[j],A[e],B[e],A[j],B[e],B[j],B[j],B[e],t);}}}}
/** The deck between two bents seen from below: two girders and the boards over them. `far` = one flat underside. */
function span(o:Shape,a:{x:number;z:number;tx:number;tz:number;bed:number},b:typeof a,far:boolean){const row=(far?[[-1.3,.03],[1.3,.03]]:[[-1.3,.52],[-.88,.50],[-.88,.03],[-.48,.03],[-.48,.50],[.48,.50],[.48,.03],[.88,.03],[.88,.50],[1.3,.52]]) as [number,number][];
 for(let i=0;i+1<row.length;i++){const side=Math.abs(row[i][0]-row[i+1][0])<.01,c=!side&&row[i][1]<.1?BEAM:WOOD,at=(q:typeof a,[v,y]:[number,number],w:number)=>o.v(q.x-ORIGIN.x+q.tz*v,q.bed+y,q.z-ORIGIN.z-q.tx*v,1,{c,ao:side?[.7,.7]:[.8,.8],pat:-.3},0,w);o.quad(at(a,row[i],0),at(a,row[i+1],1),at(b,row[i+1],1),at(b,row[i],0));}}
/** One bent, in full or plain. */
function bent(o:Shape,b:Standing,far:boolean){const {p,top,half}=b,{tx,tz}=p,at=(u:number,v:number,y:number):V3=>[p.x-ORIGIN.x+tx*u+tz*v,y,p.z-ORIGIN.z+tz*u-tx*v];
 for(const q of b.posts){const g=-q.d,row=(y:number,c:V3,ao=1,h=half)=>({x:q.x,y,z:q.z,h,c,ao}),R=[row(top,far?OLIVE:WOOD,.75)];if(!far&&top>1.2)R.push(row(.30,OLIVE));
  /* the salt line, the crust of barnacles, slime, bare wet wood, dark towards the floor */for(const [y,c,ao] of (far?[[-.40,CRUST,1],[-3,SLIME,1]]:[[-.30,CRUST,1],[-1.5,SLIME,1],[-3.8,WET,1]]) as [number,V3,number][])if(y>g+1.9)R.push(row(y,c,ao));
  if(!far&&g<-1.2&&g+1.5<top-.3)R.push(row(g+1.5,g>-3.4?SLIME:DEEP,.9));R.push(row(g-.6-half*Math.hypot(q.du,q.dv),DEEP,.55));pole(o,R,tx,tz,-.34);
  if(!far){const w=half*2.1+.10,n=o.n;/* a broad foot, deep in the sand all round even where it falls away: its corners take the height of the floor they stand on */for(const [h,y,ao] of [[w*1.06,-.45,.6],[w*.92,.22,.95],[half,.40,.7]] as const)for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,u=Math.cos(a)*h*1.414,v=Math.sin(a)*h*1.414;o.v(q.x+tx*u+tz*v,g-q.du*u-q.dv*v+y,q.z+tz*u-tx*v,1,{c:FOOT_,ao:[ao,ao],pat:-.2},i,i*.5);}
   for(let j=0;j<2;j++)for(let i=0;i<4;i++){const e=(i+1)%4;o.idx.push(n+j*4+i,n+j*4+4+e,n+j*4+4+i,n+j*4+i,n+j*4+e,n+j*4+4+e);}
   growth(o,b,q,b.k*977+(q.v>0?13:0));}
  if(!p.main){const s=Math.sign(q.v),f=pileFoot(b,q),r=(y:number,c:V3,ao=1)=>{const v=pileAt(b,y)*s,c0=[q.x+tz*v,q.z-tx*v];return{x:c0[0],y,z:c0[1],h:TRESTLE.pile,c,ao};},l=[r(top+.38,WOOD)];if(!far&&f<-1.6)l.push(r(-.9,SLIME));l.push(r(f-.5,DEEP,.7));if(far)beam(o,[l[0].x,l[0].y,l[0].z],[l[1].x,l[1].y,l[1].z],.1,.1,[tx,0,tz],WET,true);else pole(o,l,tx,tz,-.3);}}
 /* the cap the deck lies on */{const w=p.main?1.75:1.55,l=p.main?.6:.35;if(far)beam(o,at(0,-w,top+.2),at(0,w,top+.2),l,.2,[tx,0,tz],CAP,true);else beam(o,at(0,-w,top+.2),at(0,w,top+.2),l,.2,[tx,0,tz],CAP);}
 for(const [y0,y1] of panels(b)){const e=PIER_COLUMN_OFFSET+half+.16,c=y0>-3?SLIME:BEAM;beam(o,at(half+.05,-e,y0),at(half+.05,e,y0),.07,.10,[tx,0,tz],c,far);if(y1<y0){for(const s of [-1,1])beam(o,at(s*(half+.03),-PIER_COLUMN_OFFSET*s,y0-.1),at(s*(half+.03),PIER_COLUMN_OFFSET*s,y1+.1),.05,.085,[tx,0,tz],c,far);}}}
/** Ties and the braces between them: [height of a tie, of the next one under it (the same: the last)]. Only where a bent is tall. */
export function panels(b:Standing):[number,number][]{const g=-Math.min(b.posts[0].d,b.posts[1].d),y0=-.8,y1=g+1.0,H=y0-y1;if(H<1.9)return[];const n=Math.max(1,Math.round(H/TRESTLE.panel)),o:[number,number][]=[];for(let i=0;i<=n;i++)o.push([y0-H*i/n,i<n?y0-H*(i+1)/n:y0-H*i/n]);return o;}
/** What keeps you out of a bent: its posts, its piles, and the braced wall between the posts. */
export function bentSolid(b:Standing){const {p}=b,M=frame(p.x-ORIGIN.x,0,p.z-ORIGIN.z,Math.atan2(p.tx,p.tz),0,0),w=panels(b),posts:[number,number,number,number,number,number,number][]=[];
 if(!p.main)for(const q of b.posts){const s=Math.sign(q.v),f=pileFoot(b,q);posts.push([q.v+s*pileAt(b,f),f-.3,0,q.v+s*pileAt(b,b.top),b.top,0,.13]);}
 /* the posts last: in the narrow place between a pile and its post it is the post that has the last word (wreckPush goes through them in order) */for(const q of b.posts)posts.push([q.v,-q.d-.6,0,q.v,b.top,0,b.half*1.12]);
 return boxSolid(M,w.length?[[0,(w[0][0]+w[w.length-1][0])/2,0,PIER_COLUMN_OFFSET,(w[0][0]-w[w.length-1][0])/2,b.half+.06]]:[],{posts,reach:[PIER_COLUMN_OFFSET+b.half+TRESTLE.out+1.9,b.half+1.6]});}
/** One model of the line: its bents one after the other, a step each. */
function* part(l:readonly Standing[],first:boolean,last:boolean):Steps{const o=none(),s=o.shape,list:Bent[]=[];
 for(let i=0;i<l.length;i++){const b=l[i],r:[number,number][]=[];for(const far of [false,true]){const from=s.idx.length,n=s.n;bent(s,b,far);
   /* the deck to the next bent, and at the end of a stretch on to the shore */const next=l[i+1]?.p??trackAt(b.p.s+RAIL_END),q=(t:{x:number;z:number;tx:number;tz:number},bed:number)=>({x:t.x,z:t.z,tx:t.tx,tz:t.tz,bed});if(l[i+1]||last)span(s,b.p,q(next,l[i+1]?.p.bed??b.p.bed),far);if(!i&&first)span(s,q(trackAt(b.p.s-RAIL_END),b.p.bed),b.p,far);
   for(let c=n;c<s.n;c++){const x=s.pos[c*3],z=s.pos[c*3+2],e=b.posts[Math.hypot(x-b.posts[0].x,z-b.posts[0].z)<Math.hypot(x-b.posts[1].x,z-b.posts[1].z)?0:1],dx=x-e.x,dz=z-e.z,h=s.pos[c*3+1]+e.d+e.du*(dx*b.p.tx+dz*b.p.tz)+e.dv*(dx*b.p.tz-dz*b.p.tx);s.m[c*4+3]=h<FOOT-.02?Math.max(.004,Math.min(1,1-h/FOOT)):0;}
   r.push([from,s.idx.length]);yield;}
  list.push({x:b.p.x-ORIGIN.x,z:b.p.z-ORIGIN.z,near:r[0],far:r[1]});o.solids.push(bentSolid(b));}
 o.bents=list;return o;}
/** The line cut into models: a new one where it comes ashore, and halfway along a long stretch. */
export function parts():Standing[][]{const all=bents();return stretches().map(e=>all.slice(e.a,e.b+1)).flatMap(q=>{const n=Math.ceil(q.length/TRESTLE.most),m=Math.ceil(q.length/n);return Array.from({length:n},(_,i)=>q.slice(i*m,(i+1)*m));});}
export const RAILS=(()=>{const all=parts();return all.map((l,i)=>{let x=0,z=0;for(const b of l){x+=b.p.x/l.length;z+=b.p.z/l.length;}x-=ORIGIN.x;z-=ORIGIN.z;let r=0;for(const b of l)r=Math.max(r,Math.hypot(b.p.x-ORIGIN.x-x,b.p.z-ORIGIN.z-z));const first=stretches().some(e=>e.a===l[0].k),last=stretches().some(e=>e.b===l[l.length-1].k);
  return{id:'rail-'+(i+1),x,z,r:r+4,sure:true as const,bents:l,steps:()=>part(l,first,last),build:()=>whole(part(l,first,last))};});})();
/** Summit Isle's landing lies a little way out in the water (the island calls it land, the sea there is up to seven metres deep: seventeen metres of line stood on nothing). Below it a bank of stone carries the line,
 *  and the bridge's head, dressed stone, goes down to the sand at its end. */
/** Broad and round: it needs no more rings than the copy for afar has. */const coarse=(f:()=>void)=>{const c=Shape.cut;Shape.cut=Math.min(c,.75);try{f();}finally{Shape.cut=c;}};
function* bank(floor:Floor):Steps{const b=none(),[s0,s1]=stretches().find(e=>e.bank)!.bank!,M=new T.Matrix4(),t={x:0,z:0,tx:1,tz:0},P:V3[]=[],R:number[]=[],at=(s:number,v:number,y:number):V3=>{trackAt(s,t);return[t.x-ORIGIN.x+t.tz*v,y,t.z-ORIGIN.z-t.tx*v];};
 for(let i=0;i<=6;i++){const s=s0+(s1-1.2-s0)*i/6,q=at(s,0,0),g=-floor(q[0],q[2]),r=Math.max(2.5,Math.min(3.9,1.2+g*.46))+.22*Math.sin(i*2.1);P.push(at(s,.35*Math.sin(i*1.7),.5-r));R.push(r);}coarse(()=>bone(b,M,floor,P,R,15,ROCK2,.42));yield;
 for(const e of [-1,1]){const l=[.35,.65,.95].map(k=>{const s=s0+(s1-2-s0)*k,q=at(s,e*3.2,0),g=floor(q[0],q[2]);return[q[0],g*.72-.2,q[2]] as V3;});coarse(()=>bone(b,M,floor,l,[1.2,1.8,2.2],12,e>0?ROCK:ROCK2,.42));yield;}
 {const s=s1-HEAD_FRONT,o=b.shape,q=at(s,0,0),{tx,tz}=t,n=o.n,g=floor(q[0],q[2]),c=rgb('#a9a194');for(const y of [.55,g+1.5,g-1.4])for(let f=0;f<4;f++)for(const e of [0,1]){const i=(f+e)%4,u=i===0||i===3?HEAD_FRONT:HEAD_BACK,v=(i<2?1:-1)*HEAD_HW,x=q[0]+tx*u+tz*v,z=q[2]+tz*u-tx*v,h=y-floor(x,z);o.v(x,y,z,1,{c,ao:[y>0?1:h>1?.9:.6,1],pat:-.55,ps:.62},e*2,y);}
  for(let j=0;j<2;j++)for(let f=0;f<4;f++){const k=n+j*8+f*2;o.quad(k,k+1,k+9,k+8);}
  b.solids.push(boxSolid(frame(q[0],0,q[2],Math.atan2(tx,tz),0,0),[[0,(g-.8)/2,(HEAD_FRONT+HEAD_BACK)/2,HEAD_HW,(.6-g+.8)/2,(HEAD_FRONT-HEAD_BACK)/2]],{reach:[HEAD_HW+2,3.4]}));}yield;
 const d=dice(2108);for(let i=0;i<7;i++){const q=at(s1+.7+d()*1.6-(i>4?5+d()*5:0),(i%2?1:-1)*(i>4?4.6:.5+i*.75)+(d()-.5)*.6,0),r=.55+d()*.55,g=floor(q[0],q[2]),n=b.shape.n;b.shape.blob([q[0],g+r*.25,q[2]],[r*1.2,r*.8,r],{...stone,c:i%3?ROCK:ROCK2},{seg:11,rings:5,rough:.2,freq:1.3,seed:i*3,low:.7});rough(b.shape,n,.16);settle(b.shape,n,b.shape.n,floor,q[0],q[2],r);b.round.push(q[0],g+r*.2,q[2],r*.95,0);}return b;}
export const BANKS=stretches().filter(e=>e.bank).map(e=>{const t=trackAt((e.bank![0]+e.bank![1])/2);return{id:'rail-bank',x:t.x-ORIGIN.x,z:t.z-ORIGIN.z,r:12,steps:(f:Floor)=>bank(f),build:(f:Floor)=>whole(bank(f))};});
/** Which bents of a model are drawn, and how finely: worked out where you are, and only written anew when one of them changes. Gives back how many corners are drawn. `fx`, `fz` = the way the lens looks (its level part, not made longer: straight up it is nothing): what stands well behind it is left out, half the line most of the time. */
export function bentPicker(g:T.BufferGeometry,list:readonly Bent[]){const all=(g.index!.array as Uint16Array).slice(),index=new T.BufferAttribute(new Uint16Array(all.length),1),was=new Uint8Array(list.length).fill(9);index.setUsage(T.DynamicDrawUsage);g.setIndex(index);let n=0;
 return(x:number,z:number,sight:number,fx=0,fz=0)=>{let other=false;for(let i=0;i<list.length;i++){const dx=list[i].x-x,dz=list[i].z-z,d=Math.hypot(dx,dz),k=d>sight+(was[i]===0?0:3)+4||dx*fx+dz*fz<(was[i]===0?-12:-14)?0:d<TRESTLE.near+(was[i]===2?2:0)?2:1;if(k!==was[i]){was[i]=k;other=true;}}if(!other)return n;
  n=0;const o=index.array as Uint16Array;for(let i=0;i<list.length;i++){if(!was[i])continue;const [a,b]=was[i]===2?list[i].near:list[i].far;o.set(all.subarray(a,b),n);n+=b-a;}index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true;g.setDrawRange(0,n);return n;};}
/** Where the line meets the floor: x, z, radius (local metres). */
let met:number[]|null=null;const footAt=()=>{if(met)return met;met=[];const t={x:0,z:0,tx:1,tz:0};for(const b of bents())for(const q of b.posts){met.push(q.x,q.z,b.half+.40);if(!b.p.main){const v=pileAt(b,pileFoot(b,q))*Math.sign(q.v);met.push(q.x+b.p.tz*v,q.z-b.p.tx*v,.25);}}
 for(const e of stretches())if(e.bank)for(let s=e.bank[0];s<=e.bank[1]+1;s+=1.5){trackAt(s,t);met.push(t.x-ORIGIN.x,t.z-ORIGIN.z,3);}return met;};
/** A piece of the floor has come in: nothing grows where a post of the railway stands, and round its foot the sand lies in a soft shade. (58 corals, grasses and stones in the whole sea; tests/under-rail.cjs.) */
export function footings(p:Piece){const ox=p.x0-ORIGIN.x,oz=p.z0-ORIGIN.z,all=footAt(),l:number[]=[];for(let i=0;i<all.length;i+=3)if(all[i]>ox-5&&all[i]<ox+PIECE+5&&all[i+1]>oz-5&&all[i+1]<oz+PIECE+5)l.push(all[i]-ox,all[i+1]-oz,all[i+2]);if(!l.length)return 0;
 const v=p.things,n=p.count;let k=0;for(let i=0;i<n;i++){const o=i*THING,x=v.getUint16(o+4,true)/65535*PIECE,z=v.getUint16(o+6,true)/65535*PIECE,r=(KINDS[v.getUint8(o)]?.r??0)*v.getUint8(o+12)*SCALE_STEP*.8;let free=true;for(let q=0;q<l.length&&free;q+=3)free=Math.hypot(l[q]-x,l[q+1]-z)>=l[q+2]+r;if(!free)continue;if(k<i)for(let b=0;b<THING;b++)v.setUint8(k*THING+b,v.getUint8(o+b));k++;}p.count=k;
 const w=p.n+1,st=p.step;for(let q=0;q<l.length;q+=3){const R=l[q+2]*1.7+st*.6,h=l[q+2]>.3?.5:.22;for(let b=Math.max(0,Math.ceil((l[q+1]-R)/st));b<=Math.min(p.n,Math.floor((l[q+1]+R)/st));b++)for(let a=Math.max(0,Math.ceil((l[q]-R)/st));a<=Math.min(p.n,Math.floor((l[q]+R)/st));a++){const e=Math.hypot(a*st-l[q],b*st-l[q+1])/R,c=(b*w+a)*3+2;if(e<1)p.ground[c]=Math.min(204,p.ground[c]+255*h*(1-e*e));}}return n-k;}
/** The deck over the lens, for the ceiling's shader (surface.ts): [its nearest point x, z and the way it runs], [how it bends, how that changes along it, how high its underside hangs there, how it climbs], [where it begins and ends
 *  from there, where its sleepers lie, how much of it is to be seen]. A curve of the third order: right to a hand's width as far as one sees. */
export function createDeck(out:readonly [T.Vector4,T.Vector4,T.Vector4],posts?:{at:T.Vector4[];thick:T.Vector3;much:T.Vector3}){const all=bents(),by=[-1,-1,-1],off=[0,0,0],ends=stretches().map(e=>[e.from,e.to] as const),t={x:0,z:0,tx:1,tz:0},turn=(s:number,vx:number,vz:number)=>{trackAt(s+6,t);const a=t.tx*vx+t.tz*vz;trackAt(s-6,t);return(a-t.tx*vx-t.tz*vz)/12;};
 return(x:number,z:number,sight:number)=>{let m=1e9,k=0;by[0]=by[1]=by[2]=-1;off[0]=off[1]=off[2]=1e9;for(let i=0;i<all.length;i++){const d=Math.hypot(all[i].p.x-ORIGIN.x-x,all[i].p.z-ORIGIN.z-z);if(d<m){m=d;k=i;}if(d<20&&d<off[2]){let j=2;while(j&&off[j-1]>d){off[j]=off[j-1];by[j]=by[j-1];j--;}off[j]=d;by[j]=i;}}
  /* the three bents next to the lens, the nearest first; they come in between twenty and twelve metres, so none of them ever jumps */if(posts)for(let j=0;j<3;j++){const b=all[by[j]],u=b?Math.max(0,Math.min(1,(20-off[j])/8)):0;posts.much.setComponent(j,u*u*(3-2*u));if(b){posts.at[j].set(b.posts[0].x,b.posts[0].z,b.posts[1].x,b.posts[1].z);posts.thick.setComponent(j,b.half);}}
  const [A,B,C]=out;if(m>sight+8){C.w=0;return 0;}const e=ends.find(q=>all[k].p.s>=q[0]&&all[k].p.s<=q[1])!;let s=all[k].p.s;for(let i=0;i<4;i++){trackAt(s,t);s=Math.max(e[0],Math.min(e[1],s+(x+ORIGIN.x-t.x)*t.tx+(z+ORIGIN.z-t.z)*t.tz));}
  trackAt(s,t);const d=Math.hypot(t.x-ORIGIN.x-x,t.z-ORIGIN.z-z),on=1-Math.max(0,Math.min(1,(d-sight+16)/16)),{tx,tz}=t;A.set(t.x-ORIGIN.x,t.z-ORIGIN.z,tx,tz);if(on<=0){C.w=0;return 0;}
  const c=turn(s,tz,-tx),w=(turn(s+9,tz,-tx)-turn(s-9,tz,-tx))/18;/* the bents before and behind: the deck lies straight between them */let i=k;if(all[k].p.s>s&&k&&all[k-1].p.s>=e[0])i=k-1;const a=all[i],b=all[i+1]&&all[i+1].p.s<=e[1]?all[i+1]:all[i-1]??a,g=a===b||a.p.s===b.p.s?0:(b.p.bed-a.p.bed)/(b.p.s-a.p.s);
  B.set(c,w,a.p.bed+g*(s-a.p.s)+.03,g);C.set(e[0]-s,e[1]-s,s-Math.floor(s),on);return on;};}
