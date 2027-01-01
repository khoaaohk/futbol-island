/**
 * The rock of the south cove below the water line (?cove=1): the headland's cliff goes on down into the sea where its own outline crosses the water (shoreHills/bay.ts newLand), and the stones that stand
 * in the water up there stand on the sand down here, same place, same size. Two models, one draw each, built when you come near (landmarks.ts). They take the draws the mangrove wood had here.
 */
import {cove,type Cove} from '../town/shoreHills/gate';
import {dice,rgb,type Shape,type V3} from './shapes';
import {none,wave,type Floor,type Steps} from './stones';
import type {Mark} from './seaPlaces';
import {ORIGIN} from './stretch';
/** The stone's tones over the water (town/coveStone.ts STONE.tones): the wet foot at the tide line, then warm brown and its cooler sisters; a little lighter, by what the water takes. */
const WET=rgb('#59594f'),SAND_ROCK=rgb('#cd9f78'),GREY_ROCK=rgb('#a38a78'),PALE=rgb('#e8cba8');
/** Out from the outline (m) and down (part of the way to the sand): beds that bulge and step back, then steeply into the sand. The last row lies deep under it, so the sand cuts the rock in one calm line. */
const FALL=[[-.25,-.02],[.42,.05],[.46,.19],[.22,.25],[.98,.32],[1.08,.50],[.78,.56],[1.55,.65],[1.70,.86],[1.80,1],[1.92,1.3]] as const;
const step=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Rock in beds, as over the water: pale at a bed's worn edge, dark in the joint under it, broad patches cooler, and dark and wet up at the tide line. */
const beds=(s:Shape,from:number)=>{for(let i=from;i<s.n;i++){const x=s.pos[i*3],y=s.pos[i*3+1],z=s.pos[i*3+2],w=step(.45,.95,wave(x*.45,y*1.2,z*.45)*.5+.5),t=y*.58+.22*wave(x*.5,0,z*.5),f=t-Math.floor(t),wet=step(-.62,-.22,y),k=.58+.50*step(0,.42,f);for(let e=0;e<3;e++){let c=s.col[i*3+e];c+=(GREY_ROCK[e]-c)*w*.55;c+=(PALE[e]-c)*step(.62,.95,f)*.45;c*=k;s.col[i*3+e]=c+(WET[e]-c)*wet*.85;}}};
/**
 * A stone as it is made over the water (shoreHills/loft.ts boulder: the same twenty faces, by the same dice), here cut `cut` times along an edge so that the beds can be painted; the edges of the faces stay sharp.
 * Local metres; what lies under the sand or over the water is left out.
 */
function rock(s:Shape,C:Cove,x:number,y:number,z:number,r:number,seed:number,squash:number,floor:Floor,cut:number,/** its neighbour in a pile: what is well inside it is left out */by?:readonly number[]){const b=C.newShell();C.boulder(b,x+ORIGIN.x,y,z+ORIGIN.z,r,seed,squash,-99);const P=b.pos,at=s.n;
 for(let f=0;f<P.length;f+=9){const p=(k:number):V3=>[P[f+k*3]-ORIGIN.x,P[f+k*3+1],P[f+k*3+2]-ORIGIN.z],A=p(0),B=p(1),D=p(2);if(Math.min(A[1],B[1],D[1])>.2||[A,B,D].every(q=>q[1]<floor(q[0],q[2])-.12)||by&&[A,B,D].every(q=>Math.hypot(q[0]-by[0],(q[1]-by[1])/by[4],q[2]-by[2])<by[3]*.70))continue;
  const id:number[][]=[],tone=((f/9*7+seed*3)%5)/4;for(let i=0;i<=cut;i++){id[i]=[];for(let j=0;j<=cut-i;j++){const u=i/cut,v=j/cut,w=1-u-v,q=[0,1,2].map(e=>A[e]*w+B[e]*u+D[e]*v) as V3,c=SAND_ROCK.map((c,e)=>(c+(GREY_ROCK[e]-c)*tone*.45)*(1.06-.16*tone)) as V3;
    id[i][j]=s.v(q[0],q[1],q[2],.5,{c,tip:[0,.06],pat:.10,ps:.5,ao:[.55+.45*Math.min(1,(q[1]-y)/(r*squash)*.7+.75),1]},q[0]*.7+q[2]*.7,q[1]);}}
  for(let i=0;i<cut;i++)for(let j=0;j<cut-i;j++){s.idx.push(id[i][j],id[i+1][j],id[i][j+1]);if(j<cut-i-1)s.idx.push(id[i+1][j],id[i+1][j+1],id[i][j+1]);}}
 for(let i=at;i<s.n;i++){const h=s.pos[i*3+1]-floor(s.pos[i*3],s.pos[i*3+2]);/* its own shade at the foot, and the sand that has drifted against it */s.m[i*4+2]*=.72+.28*Math.max(0,Math.min(1,h/.8));s.m[i*4+3]=Math.max(.001,Math.min(1,1-h/Math.min(.8,r*.6)));}
 beds(s,at);}
/** What stands in the water up there stands on its like down here: broader and broader stones under it, the lowest half in the sand. */
function pile(s:Shape,C:Cove,x:number,y:number,z:number,r:number,seed:number,squash:number,floor:Floor):number{const d=dice(seed*97+5),cut=(r:number)=>r>1.15?2:1,l:number[][]=[[x,y,z,r,squash,seed]];
 for(let n=0;n<4;n++){const low=y-r*squash*.62,g=floor(x,z),H=low-g;if(H<.1)break;const last=H<r*1.5,wide=last?Math.max(r*1.18,H/.72):r*1.22,q=last?.86:.80,a=d()*6.283;x+=Math.cos(a)*r*.18;z+=Math.sin(a)*r*.18;y=last?floor(x,z)-wide*q*.06:low-wide*q*.30;if(y+wide*q*.9>-.4)y=-.4-wide*q*.9;r=wide;squash=q;l.push([x,y,z,r,q,seed+40+n]);if(last)break;}
 l.forEach((q,i)=>{rock(s,C,q[0],q[1],q[2],q[3],q[5],q[4],floor,cut(q[3]),l[i+1]??l[i-1]);});return r;}
export function* bluff(m:Mark,floor:Floor):Steps{const b=none(),C=cove();if(!C)return b;const south=(m.n??0)===1,mine=(x:number,z:number)=>(x>-17&&z>222)===south;
 const ring=C.newLand(),n=ring.length,area=ring.reduce((a,p,i)=>{const q=ring[(i+1)%n];return a+p.x*q.z-q.x*p.z;},0),out=area>0?1:-1;
 type Foot={x:number;z:number;nx:number;nz:number};const foot=(i:number):Foot=>{const p=ring[i%n],a=ring[(i+n-1)%n],c=ring[(i+1)%n],tx=c.x-a.x,tz=c.z-a.z,l=Math.hypot(tx,tz)||1;return{x:p.x-ORIGIN.x,z:p.z-ORIGIN.z,nx:tz/l*out,nz:-tx/l*out};},runs:Foot[][]=[];
 let open=false;/* the pieces of the outline the rock is drawn along (headland.ts rockPair) */for(let i=0;i<n;i++){const p=ring[i],q=ring[(i+1)%n],x=(p.x+q.x)/2,z=(p.z+q.z)/2;if(!C.atRock(x,z)||!mine(x,z)){open=false;continue;}if(!open){runs.push([foot(i)]);open=true;}runs[runs.length-1].push(foot(i+1));}
 for(const l of runs){const from=b.shape.n,nu=Math.round((l.length-1)*1.6),nv=FALL.length-1;
  b.shape.sheet(nu,nv,(u,v):V3=>{const t=u*(l.length-1),i=Math.min(l.length-2,Math.floor(t)),f=t-i,p=l[i],q=l[i+1],j=Math.round(v*nv),[o,d]=FALL[j],end=Math.min(1,Math.min(t,l.length-1-t)*1.2+.15),x0=p.x+(q.x-p.x)*f,z0=p.z+(q.z-p.z)*f,k=(o+(j&&j<nv-1?.30*wave(x0*1.1,j*1.1,z0*1.1):0))*end,x=x0+(p.nx+(q.nx-p.nx)*f)*k,z=z0+(p.nz+(q.nz-p.nz)*f)*k,g=floor(x,z);
   return[x,d>=1?g-(d>1?1.6:.35):Math.min(.12,Math.max(-4.3*d,g*d)),z];},{c:SAND_ROCK,tip:[.06,0],pat:.10,ps:.5,ao:[1,.80]},l.length,2);
  beds(b.shape,from);/* the joints where a bed steps back */for(let i=from;i<b.shape.n;i++){const j=Math.floor((i-from)/(nu+1));if(j===3||j===6)for(let e=0;e<3;e++)b.shape.col[i*3+e]*=.55;}
  for(const p of l)b.round.push(p.x+p.nx*.2,-1.2,p.z+p.nz*.2,1.0,0,p.x+p.nx*.6,-2.8,p.z+p.nz*.6,1.1,0);yield;}
 /* stones that broke off lie in the sand at its foot, in twos and threes */const fallen=(x:number,z:number,out:number,seed:number,most:number,n=3)=>{const d=dice(seed);for(let q=0;q<n;q++){const a=d()*6.283,e=out+d()*.9,r=most*(q?.34+.32*d():.70+.30*d()),u=x+Math.cos(a)*e,v=z+Math.sin(a)*e,g=Math.min(floor(u,v),floor(u+r*.7,v),floor(u-r*.7,v),floor(u,v+r*.7),floor(u,v-r*.7));if(g>-1.1||C.onNewLand(u+ORIGIN.x,v+ORIGIN.z))continue;rock(b.shape,C,u,g+r*.20,v,r,seed+q,.72,floor,1);}};
 for(const l of runs)for(let i=1;i<l.length-1;i+=2){const p=l[i];fallen(p.x+p.nx*2.4,p.z+p.nz*2.4,.0,900+i*13+(south?500:0),.8,2);}yield;
 for(const [X,Z,Y,r,seed,squash] of C.HEADLAND_STONES){if(!mine(X,Z))continue;const x=X-ORIGIN.x,z=Z-ORIGIN.z,D=Math.max(.5,-floor(x,z));const wide=pile(b.shape,C,x,Y,z,r,seed,squash,floor);b.round.push(x,-.35*D,z,r*1.1,0,x,-.8*D,z,r*1.2,0);if(r>.9)fallen(x,z,wide*1.02,seed*31+7,Math.min(.95,r*.5));yield;}
 return b;}
