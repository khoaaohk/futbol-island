// What the cave's dry rock is built from (lane C): sheets of corners and the shape of the worn stone. Pure sums, no three.js, so the tests read it too. Island metres; y = island height (w - .43).
import {archU,archV,THROAT} from './cavePlan';
import {HALL,hallDome,hallHigh,lobe,throatMid,throatTop,throatU,throatWide} from './shape';
export const WATER=-.43;
export type V3=[number,number,number];
export const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
export const soft=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const hash=(i:number)=>{const s=Math.sin(i*12.9898+4.1414)*43758.5453;return s-Math.floor(s);};
/** What a corner is: bare stone, the floor, a leaf, painted stone, the plate that shuts the arch from afar, a stone that stands alone (it gets the island's ink line). */
export const KIND={rock:0,floor:1,leaf:2,paint:3,plate:4,stone:5,/** a made thing, in its own colour (tint); its fourth number lets it sway */thing:6,/** ... that lies on the water */afloat:7,/** ... that shines */glow:8,/** the sky at the chimney's end */sky:9} as const;
export type Tint=readonly [number,number,number,number];const BARE:Tint=[0,0,0,0];
/** kind, open to the light 0..1, one number of its own, in the Dressing Room 0 / 1 */
export class Sheet{P:number[]=[];K:number[]=[];I:number[]=[];N:number[]=[];/** colour (linear) and sway */C:number[]=[];
 at(x:number,y:number,z:number,kind:number,ao=1,own=0,room=0,c:Tint=BARE){this.P.push(x,y,z);this.K.push(kind,ao,own,room);this.C.push(c[0],c[1],c[2],c[3]);return this.P.length/3-1;}
 tri(a:number,b:number,c:number){this.I.push(a,b,c);}
 rows(r:number[][]){for(let j=1;j<r.length;j++)for(let i=1;i<r[j].length;i++){const a=r[j-1][i-1],b=r[j-1][i],c=r[j][i],d=r[j][i-1];this.I.push(a,b,c,a,c,d);}}
 get faces(){return this.I.length/3;}
 /** Turns the triangles from `from` on so that they look at a point (or, `away`, off it). */
 face(from:number,x:number,y:number,z:number,away=false){const P=this.P,I=this.I;for(let t=from;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],d=(uy*vz-uz*vy)*(x-P[a])+(uz*vx-ux*vz)*(y-P[a+1])+(ux*vy-uy*vx)*(z-P[a+2]);if(away?d>0:d<0){const k=I[t+1];I[t+1]=I[t+2];I[t+2]=k;}}}
 /** Soft normals out of the faces; corners at one place share theirs (the seam of a ring is none). `from`: of the corners from here on. */
 bend(from=0,share=true){const P=this.P,I=this.I,n=P.length/3,N=this.N;while(N.length<P.length)N.push(0);const key=new Map<string,number>(),same=new Int32Array(n);for(let i=from;i<n;i++){N[i*3]=N[i*3+1]=N[i*3+2]=0;const k=share?Math.round(P[i*3]*200)+','+Math.round(P[i*3+1]*200)+','+Math.round(P[i*3+2]*200)+','+this.K[i*4]:String(i),o=key.get(k);if(o===undefined)key.set(k,i);same[i]=o??i;}
  for(let t=0;t<I.length;t+=3){if(I[t]<from)continue;const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const q of [I[t],I[t+1],I[t+2]]){const o=same[q]*3;N[o]+=x;N[o+1]+=y;N[o+2]+=z;}}
  for(let i=from;i<n;i++){const o=same[i]*3;if(same[i]!==i){N[i*3]=N[o];N[i*3+1]=N[o+1];N[i*3+2]=N[o+2];continue;}const l=Math.sqrt(N[o]*N[o]+N[o+1]*N[o+1]+N[o+2]*N[o+2])||1;N[o]/=l;N[o+1]/=l;N[o+2]/=l;}}}
/** Broken stone has edges: corners are taken apart where two faces meet at more than `deg`. Gives the new corners (place, which one it was, normal) and faces. */
export function crease(P:readonly number[],I:readonly number[],deg:number){const F=I.length/3,N=new Float32Array(F*3),area=new Float32Array(F),at=new Map<string,number[]>(),key=(i:number)=>Math.round(P[i*3]*200)+','+Math.round(P[i*3+1]*200)+','+Math.round(P[i*3+2]*200),names:string[]=[];for(let i=0;i<P.length/3;i++)names.push(key(i));
 for(let f=0;f<F;f++){const a=I[f*3]*3,b=I[f*3+1]*3,c=I[f*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.sqrt(x*x+y*y+z*z)||1e-9;N[f*3]=x/l;N[f*3+1]=y/l;N[f*3+2]=z/l;area[f]=l;for(let k=0;k<3;k++){const q=names[I[f*3+k]],o=at.get(q);if(o)o.push(f);else at.set(q,[f]);}}
 const min=Math.cos(deg*Math.PI/180),own=new Map<string,number>(),from:number[]=[],nor:number[]=[],index:number[]=[];for(let f=0;f<F;f++)for(let k=0;k<3;k++){const i=I[f*3+k];let x=0,y=0,z=0;for(const g of at.get(names[i])!)if(N[f*3]*N[g*3]+N[f*3+1]*N[g*3+1]+N[f*3+2]*N[g*3+2]>=min){x+=N[g*3]*area[g];y+=N[g*3+1]*area[g];z+=N[g*3+2]*area[g];}const l=Math.sqrt(x*x+y*y+z*z)||1;x/=l;y/=l;z/=l;const q=i+'_'+Math.round(x*30)+'_'+Math.round(y*30)+'_'+Math.round(z*30);let v=own.get(q);if(v===undefined){v=from.length;own.set(q,v);from.push(i);nor.push(x,y,z);}index.push(v);}
 return{from,nor,index};}
/** A slow noise, 0..1. */
export const wave=(x:number,y:number,z:number)=>.5+.5*Math.sin(x*.83+1.7*Math.sin(z*.47+y*.31))*Math.sin(z*.71+y*.9+1.3*Math.sin(x*.39));
/** The beds of the stone here: the same sum as LAYERS (town/shoreWest/look.ts) at phase `ph`, without its pictures: which bed, how far up in it 0..1. */
export function bedAt(x:number,y:number,z:number,ph:number){const s=Math.floor(ph*10+.5)*.1,a=(x*.8+z*.6+2.2*Math.sin(z*.11+s)+.16*y)/15,b=(z*.8-x*.6+2.2*Math.sin(x*.13+s*2)-.11*y)/12,i=Math.floor(a),j=Math.floor(b),fr=(v:number)=>v-Math.floor(v),k=fr(Math.sin(i*12.9898+j*78.233+s*3.1)*437.585),hb=y+.105+(k-.5)*4.4+(fr(k*57.31)-.5)*5.1*(a-i-.5)+(fr(k*131.17)-.5)*4.08*(b-j-.5)+.05*x-.04*z+s*3,q=hb/3.6+.17*Math.sin(hb*.93+1)+.045*Math.sin(hb*2.1+2),n=Math.floor(q);
 return {n,f:q-n,edge:Math.min((.5-Math.abs(a-i-.5))*15,(.5-Math.abs(b-j-.5))*12)};}
/** The stone's phase in the headland's north part, read off the cliff's own corners by the arch (hall.ts checks it). */
export const PHASE=-.1;
/** How far the worn wall stands into the room, 0..1: pillars, and ledges where one bed ends over the next. */
export function worn(x:number,y:number,z:number){const b=bedAt(x,y,z,PHASE),ledge=b.f<.78?.25+.75*Math.pow(b.f/.78,1.6):1-(b.f-.78)/.22*.9,gully=Math.exp(-b.edge*b.edge/.9),n=wave(x*1.3,y*.5,z*1.3);return clamp(.52*ledge+.34*n+.20*wave(x*3.1+4,y*2.3,z*3.1)-.45*gully,0,1);}
/** So deep may the stone stand into the hall at height w under a roof `high` (metres): one walks to q .9 and the lens stays in q .92, .7 m under the roof. */
export const reach=(w:number,high:number)=>w<3.3?clamp((Math.pow(Math.max(0,1-(w/high)**2),1/2.6)-HALL.walk)*HALL.rz*.9-.35,.1,.85):w<7?.55-.25*soft(3.3,6.6,w):.30+.7*soft(7,10,w);
/** Metres to the edge of the throat's opening in the hall's wall, 0 in it. */
export function fromThroat(x:number,w:number,z:number){const v=archV(x,z);if(v>THROAT.to+4)return 9;const u=throatU(archU(x,z),v),t=throatTop(throatMid(v)+clamp(u,-5.2,5.2)*throatWide(v),v);return Math.hypot(Math.max(0,Math.abs(u)-5.25),Math.max(0,w-t));}
/** Large shapes the wall lies back in, out of anyone's way: hollows under broad ledges, metres. */
const hollow=(a:number,w:number)=>1.5*soft(.45,.95,.5+.5*Math.sin(a*3.1+w*.35+1.1*Math.sin(a*1.7)))*soft(1.2,3,w)*soft(8.5,5,w+1.4*Math.sin(a*2.3))+.9*soft(.5,1,.5+.5*Math.sin(a*5.3+2))*soft(6,7.5,w)*soft(11,9,w);
/** A place on the hall's wall: a = round it, k = 0 at the top .. 1 on the ground; `deep` = how much of the worn shape. */
export function wallPoint(a:number,k:number,deep=1):V3{const f=k*Math.PI/2,q=Math.pow(Math.sin(f),1/1.3)*lobe(a),c=Math.cos(a),s=Math.sin(a),x=HALL.x+c*HALL.rx*q,z=HALL.z+s*HALL.rz*q,high=hallHigh(x,z),w=high*Math.cos(f),off=fromThroat(x,w,z),d=(deep*reach(w,high)*worn(x,w+WATER,z)-hollow(a,w)*soft(1.5,4,off))*soft(.3,2.6,off);
 /* in along the wall's own slope */const nx=c/HALL.rx*Math.pow(q,1.6),nz=s/HALL.rz*Math.pow(q,1.6),ny=w/(high*high)*.77,l=Math.hypot(nx,ny,nz)||1;return [x-nx/l*d,Math.max(w-ny/l*d,0)+WATER,z-nz/l*d];}
/** One loose stone or spike: rings of [height, radius], leaning; n sides. */
export function spike(o:Sheet,x:number,y:number,z:number,rings:readonly (readonly [number,number])[],n:number,seed:number,lean=0,ao=1,room=0,flat=1){const f=o.I.length,c=o.P.length/3,R=rings.map(([h,r],j)=>Array.from({length:n+1},(_,i)=>{const a=(i%n)/n*Math.PI*2+hash(seed)*6,k=r*(.8+.4*hash(seed*7+(i%n)+j*.37));return o.at(x+Math.cos(a)*k+lean*h*Math.cos(seed),y+h,z+Math.sin(a)*k*flat+lean*h*Math.sin(seed),KIND.stone,ao,hash(seed*3),room);}));o.rows(R);const [h0]=rings[0],h1=rings[rings.length-1][0];o.face(f,x,y+(h0+h1)/2,z,true);return c;}
/** A fern: fronds that rise and hang over, their edges cut into leaflets by the corners. own = how far out (it sways). */
export function fern(o:Sheet,x:number,y:number,z:number,size:number,n:number,seed:number,dir:number,spread=Math.PI*2){for(let i=0;i<n;i++){const a=dir+(i/Math.max(1,n-(spread>6?0:1))-.5)*spread+(hash(seed+i)-.5)*.5,l=size*(.7+.5*hash(seed+i*3)),c=Math.cos(a),s=Math.sin(a),up=.75+.5*hash(seed*2+i),S=size<1?4:6;let p=o.at(x,y,z,KIND.leaf,.55,0),q=p;for(let j=1;j<=S;j++){const t=j/S,r=l*(t*.9),h=l*(up*t*1.5-1.35*t*t),w=j===S?0:l*.13*Math.sin(Math.PI*Math.pow(t,.7))*(j%2?1.25:.7),X=x+c*r,Z=z+s*r,A=o.at(X-s*w,y+h,Z+c*w,KIND.leaf,.6+.4*t,t),B=j===S?A:o.at(X+s*w,y+h,Z-c*w,KIND.leaf,.6+.4*t,t);if(j===1)o.tri(p,A,B);else if(j===S)o.tri(p,A,q);else o.I.push(p,A,B,p,B,q);p=A;q=B;}}}
/** Where a line along the throat (at u of the arch, height w) comes into the hall. */
export function meet(u:number,w:number){let a=2,b:number=THROAT.to+2;const inn=(v:number)=>{const [x,z]=throatAt(throatMid(v)+u*throatWide(v),v);return hallDome(x,z)>w;};if(!inn(b))return b;for(let i=0;i<24;i++){const m=(a+b)/2;if(inn(m))b=m;else a=m;}return b;}
export const throatAt=(u:number,v:number)=>[-437.5+u*AX+v*AZ,-202.7+u*AZ-v*AX] as const;const AL=Math.hypot(.93,.366),AX=.93/AL,AZ=.366/AL;
