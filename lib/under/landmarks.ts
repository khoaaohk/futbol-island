/**
 * The big things that stand in the sea: stone bridges, the caves, the sunken ground, ships, a ring of columns, the finds of the reefs. Each is
 * built when you come near (one model, one draw; nets are a second one) and taken away behind you. Local metres.
 */
import * as T from 'three';
import {Shape,rgb,type V3} from './shapes';
import {boxSolid,frame,goalShape,shipShape,shipSolid,type Solid} from './wrecks';
import {CAVES,MARKS,PITCH,wayAt,type Mark} from './seaPlaces';
import {REEFS,type ReefSpot} from './seaFinds';
import {chestAndClam} from './finds';
import {ORIGIN} from './stretch';
type Floor=(x:number,z:number)=>number;
export type Built={shape:Shape;solids:Solid[];/** Round solid things: x, y, z, r, 0. */round:number[];/** Lamps: x, y, z, colour. */lights:[number,number,number,string][];/** Goals with a net. */nets:T.Matrix4[]};
export type Landmark={id:string;x:number;z:number;r:number;build(floor:Floor):Built};
const ROCK=rgb('#7b7fa8'),ROCK2=rgb('#8f8bb0'),STONE=rgb('#d8cdb4'),SEAT=[rgb('#e8604c'),rgb('#f4e6c4'),rgb('#2f86a8')],STEEL=rgb('#5b7f92'),WHITE=rgb('#fffaf0'),GOLD=rgb('#f0b64a'),DARK=rgb('#1d2f45'),RED=rgb('#d4543c'),WOOD=rgb('#b57a45');
const wave=(x:number,y:number,z:number)=>Math.sin(x*.9+z*.4)*.45+Math.sin(y*1.1+x*.5+1.3)*.35+Math.sin(z*1.3-y*.7+2.1)*.35+Math.sin(x*2.7+y*2.1-z*1.9)*.16;
/** Uneven like grown stone: every corner moves by where it stands, so seams stay shut. */
const rough=(s:Shape,from:number,a:number)=>{for(let i=from*3;i<s.pos.length;i+=3){const x=s.pos[i],y=s.pos[i+1],z=s.pos[i+2];s.pos[i]+=a*wave(x,y,z);s.pos[i+1]+=a*.6*wave(z+5,x,y);s.pos[i+2]+=a*wave(y+9,z,x);}};
const none=():Built=>({shape:new Shape(),solids:[],round:[],lights:[],nets:[]});
const stone={c:ROCK,tip:[0,.10] as [number,number],pat:.30,ps:.5,ao:[.85,1] as [number,number]};
/** A tube of rock in the world, and the round things that keep you out of it. */
function bone(b:Built,M:T.Matrix4,pts:V3[],r:number[],seg=16,c=ROCK){const s=new Shape();s.tube(pts,r,seg,{...stone,c},{ball:true});rough(s,0,.55);const v=new T.Vector3();for(let i=0;i<s.pos.length;i+=3){v.set(s.pos[i],s.pos[i+1],s.pos[i+2]).applyMatrix4(M);s.pos[i]=v.x;s.pos[i+1]=v.y;s.pos[i+2]=v.z;}b.shape.add(s);
 for(let i=0;i<pts.length-1;i++){const L=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1],pts[i+1][2]-pts[i][2]),n=Math.max(1,Math.ceil(L/1.6));for(let k=0;k<n;k++){const t=k/n;v.set(pts[i][0]+(pts[i+1][0]-pts[i][0])*t,pts[i][1]+(pts[i+1][1]-pts[i][1])*t,pts[i][2]+(pts[i+1][2]-pts[i][2])*t).applyMatrix4(M);b.round.push(v.x,v.y,v.z,r[i]+(r[i+1]-r[i])*t+.15,0);}}}
const standing=(m:Mark,floor:Floor)=>{const x=m.x-ORIGIN.x,z=m.z-ORIGIN.z;return frame(x,floor(x,z)+(m.up??0),z,m.yaw,m.pitch??0,m.roll??0);};
function arch(m:Mark,floor:Floor){const b=none(),s=m.s,M=standing(m,floor),P:V3[]=[],R:number[]=[];for(let i=0;i<=14;i++){const t=i/14*Math.PI;P.push([-15.5*s*Math.cos(t),(-3.5+13.5*Math.sin(t)+.9*Math.sin(t*3+m.x))*s,1.6*s*Math.sin(t*2+m.z)]);R.push((3.5-1.5*Math.sin(t)+.35*Math.sin(t*5))*Math.max(.55,s));}
 bone(b,M,P,R,18,ROCK2);bone(b,M,[[-12*s,-2,3*s],[-9.5*s,4*s,2.2*s],[-6*s,8.6*s,1*s]],[2.2*s,1.7*s,1.1*s],10);bone(b,M,[[13*s,-2,-3*s],[11*s,3.4*s,-2.2*s],[8.4*s,7*s,-1*s]],[2.0*s,1.5*s,.9*s],10);return b;}
function gate(m:Mark,floor:Floor){const b=none(),s=m.s,M=standing(m,floor);for(const e of [-1,1])bone(b,M,[[e*9.5*s,-3,e*.6],[e*8.4*s,2*s,0],[e*7.4*s,6.5*s,e*.5],[e*7.0*s,10.5*s,0]],[3.3*s,2.6*s,2.2*s,2.3*s],14,e>0?ROCK:ROCK2);
 bone(b,M,[[-10.5*s,10.6*s,.3],[-5*s,11.5*s,0],[0,11.2*s,-.3],[5*s,11.6*s,.2],[10.6*s,10.4*s,0]],[1.3*s,1.9*s,1.6*s,1.95*s,1.2*s],14);return b;}
/** A cave: one shell over the sand, open at both ends, with holes in its roof; a thick lip round every opening. */
function cave(m:Mark,floor:Floor){const b=none(),C=CAVES[m.n??0],D=CAVES[1-(m.n??0)],s=b.shape,NU=46,NV=16,other=Array.from({length:41},(_,i)=>wayAt(D,i/40)),from=s.n;
 const at=(u:number,a:number,out=0):V3=>{const p=wayAt(C,u),q=wayAt(C,Math.min(1,u+.01)),o=wayAt(C,Math.max(0,u-.01)),dx=q.x-o.x,dz=q.z-o.z,l=Math.hypot(dx,dz)||1,W=p.w+out,H=p.h+out,X=p.x-ORIGIN.x,Z=p.z-ORIGIN.z,flat=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.8),y=Math.sin(a);return[X+dz/l*flat*W,floor(X,Z)+(y>0?Math.pow(y,.85):y)*H,Z-dx/l*flat*W];};
 const open=(p:V3)=>{const x=p[0]+ORIGIN.x,z=p[2]+ORIGIN.z;for(const [t,,r] of C.holes){const c=wayAt(C,t),X=c.x-ORIGIN.x,Z=c.z-ORIGIN.z;if(p[1]>floor(X,Z)+c.h*.55&&Math.hypot(x-c.x,z-c.z)<r*(1+.14*Math.sin(Math.atan2(z-c.z,x-c.x)*5+t*20)))return true;}
  for(const o of other)if(Math.hypot(x-o.x,z-o.z)<o.w*.9&&p[1]<floor(o.x-ORIGIN.x,o.z-ORIGIN.z)+o.h*.88)return true;return false;};
 s.sheet(NU,NV,(u,v)=>at(u,-.42+v*(Math.PI+.84)),{...stone,ao:[.8,.8]},60,14);
 const keep:number[]=[];for(let i=0;i<s.idx.length;i+=3){let x=0,y=0,z=0;for(let k=0;k<3;k++){const q=s.idx[i+k]*3;x+=s.pos[q]/3;y+=s.pos[q+1]/3;z+=s.pos[q+2]/3;}if(!open([x,y,z]))keep.push(s.idx[i],s.idx[i+1],s.idx[i+2]);}s.idx.length=0;for(const i of keep)s.idx.push(i);rough(s,from,.7);
 const lip=(pts:V3[],r:number,seg:number)=>{const n=s.n;s.tube(pts,pts.map((_,i)=>r*(1+.28*Math.sin(i*2.3))),seg,{...stone,c:ROCK2});rough(s,n,.45);};
 for(const u of [0,1])lip(Array.from({length:13},(_,i)=>at(u,-.35+i/12*(Math.PI+.7),.25)),1.0,9);
 for(const [t,,r] of C.holes){const c=wayAt(C,t),X=c.x-ORIGIN.x,Z=c.z-ORIGIN.z,y=floor(X,Z)+c.h;lip(Array.from({length:19},(_,i)=>{const a=i/18*Math.PI*2,R=r*(1.04+.14*Math.sin(a*5+t*20)),q=Math.min(.97,R/c.w);return[X+Math.cos(a)*R,y-c.h*(1-Math.pow(1-Math.pow(q,2.5),.42))-.1,Z+Math.sin(a)*R] as V3;}),.62,8);}
 let len=0;for(let i=1;i<C.way.length;i++)len+=Math.hypot(C.way[i][0]-C.way[i-1][0],C.way[i][1]-C.way[i-1][1]);const n=Math.ceil(len/2);for(let i=0;i<=n;i++)for(let k=0;k<=10;k++){const a=-.1+k/10*(Math.PI+.2),p=at(i/n,a);if(open(p))continue;const q=at(i/n,a,1.25);b.round.push(q[0],q[1],q[2],1.5,0);}
 return b;}
const DIGIT:Record<number,string>={2:'abged',1:'bc'};
/** The sunken ground: worn lines on the sand, goals, a stand with its seats and half a roof, dugouts, leaning floodlights that still glow. */
function ground(m:Mark,floor:Floor){const b=none(),part=m.n??0,s=b.shape,L=PITCH.l,W=PITCH.w,M=standing(m,floor),cx=m.x-ORIGIN.x,cz=m.z-ORIGIN.z,y0=floor(cx,cz),c=Math.cos(m.yaw),n=Math.sin(m.yaw),Y=(x:number,z:number)=>floor(cx+x*c+z*n,cz-x*n+z*c)-y0;const o=new Shape();
 // x = across the pitch, z = along it
 const worn=(x:number,z:number)=>Math.sin(x*1.7+z*.9)+Math.sin(z*2.3-x*1.1)>1.35,strip=(x0:number,z0:number,x1:number,z1:number,w=.17)=>{const l=Math.hypot(x1-x0,z1-z0),k=Math.max(1,Math.round(l/.9)),nx=-(z1-z0)/l*w,nz=(x1-x0)/l*w;for(let i=0;i<k;i++){const a=i/k,e=(i+1)/k,ax=x0+(x1-x0)*a,az=z0+(z1-z0)*a,ex=x0+(x1-x0)*e,ez=z0+(z1-z0)*e;if(worn(ax,az))continue;const P={c:WHITE},q=[[ax-nx,az-nz],[ax+nx,az+nz],[ex+nx,ez+nz],[ex-nx,ez-nz]].map(([x,z])=>o.v(x,Y(x,z)+.05,z,1,P));o.quad(q[0],q[1],q[2],q[3]);}};
 if(part===0){strip(-W,-L,W,-L);strip(-W,L,W,L);strip(-W,-L,-W,L);strip(W,-L,W,L);strip(-W,0,W,0);for(let i=0;i<32;i++){const a=i/32*6.2832,e=(i+1)/32*6.2832;strip(Math.cos(a)*4.6,Math.sin(a)*4.6,Math.cos(e)*4.6,Math.sin(e)*4.6);}
 for(const e of [-1,1]){strip(-8,e*L,-8,e*(L-7.5));strip(8,e*L,8,e*(L-7.5));strip(-8,e*(L-7.5),8,e*(L-7.5));strip(-4,e*L,-4,e*(L-3));strip(4,e*L,4,e*(L-3));strip(-4,e*(L-3),4,e*(L-3));
  const g=new T.Matrix4().compose(new T.Vector3(0,Y(0,e*L)-.05,e*L),new T.Quaternion().setFromEuler(new T.Euler(0,e>0?Math.PI:0,e*.05,'YXZ')),new T.Vector3(1.3,1.3,1.3));o.add(goalShape(),[0,Y(0,e*L)-.05,e*L],e>0?Math.PI:0,1.3,0,e*.05);b.nets.push(M.clone().multiply(g));}
 // corner flags
 for(const x of [-W,W])for(const z of [-L,L]){const y=Y(x,z);o.tube([[x,y-.2,z],[x+.1,y+1.9,z]],[.05,.04],6,{c:WHITE});o.sheet(5,2,(u,v)=>[x+.1+u*.75,y+1.85-v*.5*(1-u*.6),z+.10*Math.sin(u*5)],{c:RED,tip:[0,.2]});}}
 // the stand: three blocks of rows, the last one sunk and tilted
 [[-17.5,0,0],[-1,0,0],[15.5,-.7,.05]].forEach(([z,dy,tilt],q)=>{if(part!==q+1)return;const t=new Shape(),y=Y(W+7,z)+dy;for(let i=0;i<7;i++){t.box([W+4.4+i*1.15,.28+i*.62,0],[1.25,.75+(i?.5:0),15],{c:STONE,ao:[.6,1],pat:.2,ps:.6});for(let k=0;k<16;k++){const miss=Math.sin(k*12.9+i*78.2+q*37.7)*43758.5;if(miss-Math.floor(miss)<.20)continue;const zz=-6.9+k*.92,c1=SEAT[(Math.floor((k+i)/3)+q)%3];t.box([W+4.5+i*1.15,.85+i*.62,zz],[.52,.10,.66],{c:c1,ao:[.8,1]});t.box([W+4.80+i*1.15,1.12+i*.62,zz],[.10,.52,.66],{c:c1,tip:[0,.15]},0,0);}}
  t.box([W+12.7,2.6,0],[.5,5.8,15.2],{c:STONE,ao:[.55,1],pat:.2,ps:.6});if(q<2){for(const zz of [-6.5,0,6.5])t.tube([[W+12.6,4.6,zz],[W+12.2,8.0,zz],[W+8.2,8.7,zz],[W+4.8,8.2,zz]],[.16,.15,.12,.08],6,{c:STEEL});t.sheet(14,8,(u,v)=>[W+12.9-u*8.6,8.25+.75*Math.sin(u*2.6)+.10*Math.cos(u*40),(v-.5)*14.6*(q?1-.35*u*v:1)],{c:q?rgb('#4f93a6'):rgb('#e07a52'),ao:[.8,1],pat:-.5},8,14);}
  const at=t.n;void at;o.add(t,[0,y-.25,z],0,1,0,tilt);const F=M.clone().multiply(new T.Matrix4().makeTranslation(W+8,y-.25,z));b.solids.push(boxSolid(F,[[-2.4,.9,0,2.0,1.1,7.6],[1.2,2.2,0,2.2,2.3,7.6],[4.4,2.9,0,.7,3.2,7.6],...(q<2?[[0,8.6,0,4.4,.35,7.4] as const]:[])],{reach:[10,16]}));});
 if(part===4){
 // two dugouts across the way, a bench in each
 for(const z of [-6.5,6.5]){const x=-W-3.4,y=Y(x,z),t=new Shape();t.sheet(6,8,(u,v)=>{const a=v*2.0;return[-1.0+Math.cos(a+.2)*-.2-Math.sin(a*.75)*.0+(1.25*(1-Math.cos(a))),1.9*Math.sin(Math.min(1.571,a)) ,(u-.5)*5.4];},{c:rgb('#7fc4cf'),ao:[.8,1]});t.box([-.35,.5,0],[.55,.12,4.8],{c:WOOD,pat:-.6});for(const q of [-2,0,2])t.box([-.35,.22,q],[.4,.5,.12],{c:DARK});o.add(t,[x,y,z],0,1,0,z>0?.10:-.06);b.solids.push(boxSolid(M.clone().multiply(new T.Matrix4().makeTranslation(x-.3,y,z)),[[0,1,0,.9,1,2.8]]));}
 // floodlights: they lean, and tiny glowing sea life has moved into the lamps
 for(const [x,z,lx,lz] of [[-W-4,-L-3,.10,.05],[-W-4,L+3,.16,-.12],[W+3,-L-5,-.05,.10],[W+3,L+5,-.22,-.05]] as const){const y=Y(x,z),H=12.2,tx=x+lx*H,tz=z+lz*H,to=Math.atan2(-tx,-tz);o.tube([[x,y-.6,z],[x+lx*H*.5,y+H*.5,z+lz*H*.5],[tx,y+H,tz]],[.34,.26,.18],10,{c:STEEL,ao:[.7,1]});const t=new Shape();t.box([0,0,0],[3.4,2.1,.28],{c:DARK});for(let i=0;i<8;i++)t.blob([-1.2+(i%4)*.8,(i<4?.48:-.48),.16],[.33,.33,.16],{c:rgb(i%3?'#d9fff2':'#8ff3e6'),tip:[.6,.9]},{seg:10,rings:5});o.add(t,[tx,y+H+.7,tz],to,1,.32);const p=new T.Vector3(tx-Math.sin(-to)*0,y+H+.7,tz).applyMatrix4(M);b.lights.push([p.x,p.y,p.z,'#9ff5e4'],[p.x,p.y-.8,p.z,'#5fdcd0']);b.solids.push(boxSolid(M.clone(),[],{reach:[60,60],posts:[[x,y-.6,z,tx,y+H,tz,.42],[tx-1.3,y+H+.7,tz,tx+1.3,y+H+.7,tz,1.0]]}));}
 // the scoreboard behind the far goal: two all
 {const z=-L-7,y=Y(0,z),t=new Shape();for(const x of [-2.6,2.6])t.tube([[x,-.5,0],[x,3.4,0]],[.17,.15],8,{c:STEEL});t.pad([0,4.6,0],[7.2,3.0,.5],{c:DARK},12,7);t.pad([0,4.6,-.06],[7.6,3.4,.4],{c:GOLD},12,7);const seg=(x:number,k:string)=>{const S:Record<string,[number,number,number,number]>={a:[0,.95,1.0,.2],g:[0,0,1.0,.2],d:[0,-.95,1.0,.2],b:[.5,.48,.2,.85],c:[.5,-.48,.2,.85],e:[-.5,-.48,.2,.85],f:[-.5,.48,.2,.85]};for(const q of k){const [a,h,w,l]=S[q];t.box([x+a,4.6+h,.29],[w,l,.1],{c:GOLD,tip:[.4,.4]});}};seg(-1.7,DIGIT[2]);seg(1.7,DIGIT[2]);for(const h of [.4,-.4])t.box([0,4.6+h,.29],[.24,.24,.1],{c:WHITE});o.add(t,[0,y,z],0,1,-.10,.05);b.solids.push(boxSolid(M.clone().multiply(new T.Matrix4().makeTranslation(0,y,z)),[[0,4.6,0,3.8,1.7,.4],[-2.6,1.6,0,.2,2,.2],[2.6,1.6,0,.2,2,.2]]));}}
 s.add(o,[cx,y0,cz],m.yaw);if(part===0)for(const e of [-1,1])b.solids.push(boxSolid(M.clone().multiply(new T.Matrix4().makeTranslation(0,Y(0,e*L),e*L)),[[-2.73,1.3,0,.13,1.3,.13],[2.73,1.3,0,.13,1.3,.13],[0,2.6,0,2.73,.13,.13]]));return b;}
function ship(m:Mark,floor:Floor){const b=none(),x=m.x-ORIGIN.x,z=m.z-ORIGIN.z,y=floor(x,z)-.55+(m.up??0),M=frame(x,y,z,m.yaw,m.pitch??0,m.roll??0);b.shape.add(shipShape(m.n),[x,y,z],m.yaw,1,m.pitch??0,m.roll??0);b.solids.push(shipSolid(M));if(m.n===1){const p=new T.Vector3(0,9.05,3.85).applyMatrix4(M);b.lights.push([p.x,p.y,p.z,'#ffc860']);const q=new T.Vector3(0,5.9,-2.3).applyMatrix4(M);b.lights.push([q.x,q.y,q.z,'#5fffe0']);}return b;}
/** A ring of old columns in the clearing: eleven, like a team round its captain; some have fallen. */
function columns(m:Mark,floor:Floor){const b=none(),X=m.x-ORIGIN.x,Z=m.z-ORIGIN.z;for(let i=0;i<11;i++){const a=i/11*6.2832+m.yaw,x=X+Math.sin(a)*8.6,z=Z+Math.cos(a)*8.6,y=floor(x,z),h=[6.4,2.2,5.6,6.4,3.4,6.0,1.4,6.4,4.6,6.2,2.8][i],s=new Shape();s.lathe([0,0,0],[[.95,-.4],[.95,.25],[.70,.42],[.62,.6],[.54,h],...(h>5.5?[[.62,h+.05],[.86,h+.35],[.86,h+.62],[0,h+.66]] as [number,number][]:[[0,h+.12]] as [number,number][])],20,{c:STONE,ao:[.7,1],pat:.30,ps:.5,tip:[0,.12]},{wob:(q,k)=>k>.2&&k<.8?1+.05*Math.cos(q*10):1});b.shape.add(s,[x,y,z],a,1,(i%3-1)*.05,(i%4-1.5)*.04);for(let q=.4;q<h;q+=1)b.round.push(x,y+q,z,.75,0);if(h<2.5){const f=new Shape();f.tube([[-1.7,0,0],[1.7,.1,0]],[.52,.56],14,{c:STONE,pat:.30,ps:.5});b.shape.add(f,[x+Math.sin(a+.7)*2.2,floor(x+Math.sin(a+.7)*2.2,z+Math.cos(a+.7)*2.2)+.4,z+Math.cos(a+.7)*2.2],a+1);}}
 {const s=new Shape(),y=floor(X,Z);s.lathe([0,0,0],[[1.7,-.4],[1.7,.18],[1.3,.2],[1.25,.5],[0,.52]],24,{c:STONE,ao:[.7,1],pat:.30,ps:.5});b.shape.add(s,[X,y,Z]);b.round.push(X,y-.6,Z,1.3,0);}return b;}
/** The find of each reef, on a flat stone. */
function relic(id:string){const s=new Shape();s.lathe([0,0,0],[[.75,-.3],[.72,.16],[.6,.22],[0,.22]],16,{c:STONE,ao:[.7,1],pat:.30,ps:.5});
 if(id==='captains-cup'){s.lathe([0,.22,0],[[.30,0],[.28,.10],[.10,.18],[.08,.42],[.24,.55],[.36,.95],[.38,1.05],[.33,1.05],[.2,.62],[0,.58]],20,{c:GOLD,tip:[0,.4]});for(const e of [-1,1])s.tube([[e*.34,1.16,0],[e*.58,1.10,0],[e*.55,.86,0],[e*.27,.80,0]],[.035,.045,.045,.035],8,{c:GOLD});}
 else if(id==='pauls-grotto')s.add(goalShape(),[0,.2,-.2],0,.62);
 else if(id==='kelp-trawler'){s.pad([0,.55,0],[1.3,.62,.62],{c:RED,tip:[0,.2]},18,3.4);for(const e of [-.38,.38])s.pad([e,.55,0],[.10,.66,.66],{c:WHITE},10,4);s.tube([[-.35,.82,0],[-.2,1.15,0],[.2,1.15,0],[.35,.82,0]],[.04,.04,.04,.04],7,{c:WHITE});}
 else if(id==='ray-meadow'){s.lathe([0,.62,0],[[0,-.24],[.36,-.24],[.40,-.18],[.40,.18],[.36,.24],[0,.24]],22,{c:GOLD,tip:[0,.4]});s.pad([.55,.76,0],[.62,.20,.36],{c:GOLD,tip:[.1,.4]},12,5);s.tube([[-.4,.62,0],[-.62,.75,.1],[-.8,.5,.3],[-.6,.28,.5]],[.03,.03,.03,.03],6,{c:RED});}
 else if(id==='moon-arch'){s.pad([.1,.42,0],[1.05,.30,.40],{c:rgb('#6a3f2a'),tip:[0,.25]},16,3);s.pad([-.28,.75,0],[.40,.72,.40],{c:rgb('#6a3f2a'),tip:[0,.25]},14,3.4);for(const x of [-.3,0,.3,.5])s.pad([x,.25,0],[.10,.14,.34],{c:DARK},8,4);for(const x of [0,.14,.28])s.tube([[x,.60,-.14],[x+.02,.64,.14]],[.02,.02],5,{c:WHITE});}
 else{s.lathe([0,.55,0],[[.42,-.22],[.45,-.18],[.45,.18],[.42,.22],[.38,.18],[.38,-.18],[.42,-.22]],24,{c:rgb('#f2b844'),tip:[0,.2]});s.pad([0,.55,.44],[.20,.26,.06],{c:DARK},10,5);}
 return s;}
function reef(r:ReefSpot,floor:Floor){const b=none();chestAndClam(b.shape,floor,r.clam,r.chest,true);b.shape.add(relic(r.id),[r.relic.x,floor(r.relic.x,r.relic.z),r.relic.z],.5,1.15);b.round.push(r.clam.x,floor(r.clam.x,r.clam.z)+.45,r.clam.z,1,0,r.chest.x,floor(r.chest.x,r.chest.z)+.35,r.chest.z,.72,0,r.relic.x,floor(r.relic.x,r.relic.z)+.4,r.relic.z,.72,0);b.lights.push([r.relic.x,floor(r.relic.x,r.relic.z)+.9,r.relic.z,'#ffd070']);return b;}
const KIND={arch,gate,cave,ground,ship,columns};
export const LANDMARKS:readonly Landmark[]=[...MARKS.map(m=>({id:m.id,x:m.x-ORIGIN.x,z:m.z-ORIGIN.z,r:m.r,build:(f:Floor)=>KIND[m.kind](m,f)})),...REEFS.map(r=>({id:'reef-'+r.id,x:r.x,z:r.z,r:22,build:(f:Floor)=>reef(r,f)}))];
