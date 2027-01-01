/**
 * SEA-CREST (Dec 24 2026, with sea_surf only; _recovery-nov20/ISLAND-SURF-WATER.md WATER3): the shore wave with real height. A sheet laid ALONG the wave: every piece of coast near the camera has a column that runs from the
 * beach out to sea, and the sheet's rows are the wave's own outline (back, crest, lip, face, foot) set down where the wave is on that column just now. So the crest is always a line of the mesh, never a zigzag through a grid, and
 * the lip can really hang over. The sea and the strip stay flat and as they are: the sheet's back and foot run out into them.
 *  - One draw call. Instances = 1 m pieces of coast within REACH of the camera, chosen again only after it has moved; each holds the waves now under way (FRONTS).
 *  - Clock, places and sizes are the shore's own (islandSea.ts uSeaA, seaLag): the front that breaks here is the one that then climbs the sand in the strip.
 *  - Nothing to walk or swim on: a picture only.
 */
import * as T from 'three';
import {ROLL} from './islandSea';
import {comicKeepTargetAlpha} from './comicLook';
import {BREAKS,PEAK_GLSL,PEAK_SEED} from './seaPeaks';
import {cove} from '../town/shoreHills/gate';
type U=Record<string,{value:unknown}>;
export type CrestField={distance(x:number,z:number):number;lift(x:number,z:number):number};
export type CrestSource={/** the island's distance field on the CPU */field:CrestField;/** the shore strip's tiles (its height over the sand and `vis`) */tiles:readonly {positions:ArrayLike<number>}[];water:U;sea:U;surf:U;foam:{value:T.Texture}};
/** Distances offshore (m) at which a column is known: the drawn waterline, where most waves break, where they first show. */
const NEAR=0,MID=5,FAR=15,BOX=[-484,-322,882,306] as const,STRIDE=12;
export const FRONTS=4;
/** the froth picture's size on the ground (m) on this sea */
export const LACE_M=3.2;
/** The wave's outline: [x (m, + = towards the beach), y (share of its height)], from the back to the foot. Coming in: a round hill; standing up: hollow in front, the lip thrown over; broken: a rolling bank of froth. */
const HILL=[[-2.7,0],[-1.9,.10],[-1.25,.34],[-.75,.68],[-.35,.93],[-.05,1],[.2,.93],[.42,.72],[.66,.44],[.95,.17],[1.35,0]],
 LIP=[[-2.3,0],[-1.5,.16],[-.95,.42],[-.5,.74],[-.17,.96],[.08,1.03],[.30,.97],[.44,.78],[.30,.46],[.36,.16],[.78,0]],
 BANK=[[-2.5,0],[-1.7,.20],[-1.1,.46],[-.62,.72],[-.25,.90],[.06,.97],[.32,.88],[.54,.66],[.68,.42],[.78,.18],[.90,0]];
export const CREST_ROWS=HILL.length;
/** Points of the outline, and columns traced to the beach and out to sea (up to 80 looks at the shore field each), in one step of crestColumns. */
const WALK=256,TRACE=24;

/** The columns of the whole coast: loops of points MID m offshore, 1 m apart, each traced in to the beach and out to sea. Pure; about 3000 columns. In steps (a generator), so no frame waits for it:
 *  the island is ONE loop of the coast, so the steps go through the loop as well (in one piece it was a picture of 83 ms on a slowed Mac, a third of a second after the way back from the Arcade). */
export function* crestColumns(f:CrestField,strip:(x:number,z:number)=>number):Generator<void,{data:Float32Array;join:Uint8Array;n:number}>{
 const [x0,z0,x1,z1]=BOX,W=Math.ceil((x1-x0)/2),H=Math.ceil((z1-z0)/2),seen=new Uint8Array(W*H),d=f.distance,out:number[]=[],join:number[]=[],g=[0,0];
 const grad=(x:number,z:number)=>{g[0]=(d(x+1.5,z)-d(x-1.5,z))/3;g[1]=(d(x,z+1.5)-d(x,z-1.5))/3;const l=Math.hypot(g[0],g[1]);if(l>1e-4){g[0]/=l;g[1]/=l;}return l;};
 const mark=(x:number,z:number)=>{const i=Math.floor((x-x0)/2),k=Math.floor((z-z0)/2);for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const q=i+a,w=k+b;if(q>=0&&w>=0&&q<W&&w<H)seen[w*W+q]=1;}};
 const settle=(p:number[],to:number)=>{for(let k=0;k<3;k++){const l=grad(p[0],p[1]);if(l<.25)return false;const e=(to-d(p[0],p[1]))/l;if(Math.abs(e)>4)return false;p[0]+=g[0]*e;p[1]+=g[1]*e;}return true;};
 const walk=function*(sx:number,sz:number,dir:number):Generator<void,{line:number[][];ring:boolean}>{const line:number[][]=[],p=[sx,sz];for(let k=0;k<6000;k++){if(k%WALK===WALK-1)yield;line.push([p[0],p[1]]);if(grad(p[0],p[1])<.25)break;p[0]+=-g[1]*dir;p[1]+=g[0]*dir;if(!settle(p,MID))break;if(p[0]<x0+4||p[1]<z0+4||p[0]>x1-4||p[1]>z1-4)break;if(k>8&&Math.hypot(p[0]-sx,p[1]-sz)<.8)return {line,ring:true};}return {line,ring:false};};
 for(let k=2;k<H-2;k++){if(k%12===0)yield;for(let i=2;i<W-2;i++){if(seen[k*W+i])continue;const x=x0+i*2+1,z=z0+k*2+1;if(Math.abs(d(x,z)-MID)>1.2)continue;const p=[x,z];if(!settle(p,MID)||Math.abs(d(p[0],p[1])-MID)>.3||seen[Math.floor((p[1]-z0)/2)*W+Math.floor((p[0]-x0)/2)]){seen[k*W+i]=1;continue;}
  const a=yield* walk(p[0],p[1],1);let L=a.line;if(!a.ring){const b=(yield* walk(p[0],p[1],-1)).line;b.reverse();b.pop();L=b.concat(L);}
  seen[k*W+i]=1;for(const q of L)mark(q[0],q[1]);
  if(L.length<46)continue;/* a ring round a rock or a post: no wave */
  yield;const n=L.length,ring=a.ring,A=L.map(q=>q.slice()),B=L.map(q=>q.slice()),far=new Float32Array(n).fill(1),hard=new Float32Array(n),sand=new Uint8Array(n);
  const trace=(q:number[],to:number,s:number)=>{let left=0;for(let m=0;m<40&&(d(q[0],q[1])-to)*s<0;m++){const l=grad(q[0],q[1]);if(l<.45){left=Math.abs(to-d(q[0],q[1]));break;}const w=Math.min(.6,Math.abs(to-d(q[0],q[1])));q[0]+=g[0]*w*s;q[1]+=g[1]*w*s;}return left;};
  for(let m=0;m<n;m++){if(m%TRACE===TRACE-1)yield;const l=trace(A[m],NEAR,-1),o=trace(B[m],FAR,1);far[m]=Math.max(0,1-Math.max(l,o)/5);grad(A[m][0],A[m][1]);/* a beach has land behind it, a bridge's post has water again: there no wave breaks (Dec 26 2026) */sand[m]=d(A[m][0]-g[0]*4,A[m][1]-g[1]*4)<-1.5?1:0;hard[m]=Math.max(f.lift(A[m][0]-g[0]*1.2,A[m][1]-g[1]*1.2),f.lift(A[m][0],A[m][1]))>.45?1:0;}
  const at=(m:number)=>ring?(m+n)%n:Math.max(0,Math.min(n-1,m)),soft=(P:number[][],times:number)=>{for(let t=0;t<times;t++){const O=P.map(q=>q.slice());for(let m=0;m<n;m++)for(let c=0;c<2;c++)P[m][c]=(O[at(m-2)][c]+2*O[at(m-1)][c]+3*O[m][c]+2*O[at(m+1)][c]+O[at(m+2)][c])/9;}};
  yield;soft(A,3);yield;soft(L,1);soft(B,3);yield;soft(B,3);yield;
  // where the columns run together (a cove's corner) or the far shore is near, the wave dies away
  const q0=new Float32Array(n);for(let m=0;m<n;m++){const i0=at(m-1),i1=at(m+1),tx=L[i1][0]-L[i0][0],tz=L[i1][1]-L[i0][1],tl=Math.hypot(tx,tz)||1,s=(P:number[][])=>((P[i1][0]-P[i0][0])*tx+(P[i1][1]-P[i0][1])*tz)/tl/2;
   q0[m]=Math.min(far[m],Math.max(0,Math.min(1,(Math.min(s(A),s(B))-.12)/.4)))*(1-.55*hard[m]);if(!ring)q0[m]*=Math.min(1,Math.min(m,n-1-m)/8);for(let c=-8;c<=8;c++)if(!sand[at(m+c)])q0[m]=Math.min(q0[m],Math.abs(c)/8);}
  yield;let q=q0;for(let t=0;t<3;t++){const o=q;q=new Float32Array(n);for(let m=0;m<n;m++){let s=0;for(let c=-3;c<=3;c++)s+=o[at(m+c)];q[m]=sand[m]?Math.min(o[m]*.5+s/14,o[m]*1.6+.02):0;}}
  yield;const last=ring?n:n-1;for(let m=0;m<=last;m++){if(m%WALK===WALK-1)yield;const i2=m%n,a2=A[i2],l2=L[i2],b2=B[i2];
   const p2=(D:number)=>{const k0=(D-MID)*(D-FAR)/(MID*FAR),k1=D*(D-FAR)/(MID*(MID-FAR)),k2=D*(D-MID)/(FAR*(FAR-MID));return strip(a2[0]*k0+l2[0]*k1+b2[0]*k2,a2[1]*k0+l2[1]*k1+b2[1]*k2);};
   out.push(a2[0],a2[1],l2[0],l2[1],b2[0],b2[1],q[i2],/* metres along the coast: the painted froth must meet itself where the ring closes */ring?m*Math.round(n/LACE_M)*LACE_M/n:m,p2(-1.2),p2(0),p2(1.5),p2(3));join.push(m<last?1:0);}
 }}
 return {data:Float32Array.from(out),join:Uint8Array.from(join),n:join.length};
}
/** Height of the shore strip's own surface at xz (it lies on the sand), from its tiles' corners. */
export function stripHeight(tiles:CrestSource['tiles']):(x:number,z:number)=>number{
 const [x0,z0,x1,z1]=BOX,W=x1-x0,H=z1-z0,y=new Float32Array(W*H).fill(-.403);
 for(const t of tiles){const p=t.positions;for(let i=0;i<p.length;i+=3){const a=Math.floor(p[i]-x0),b=Math.floor(p[i+2]-z0);if(a>=0&&b>=0&&a<W&&b<H)y[b*W+a]=p[i+1];}}
 return (x,z)=>{const u=Math.max(0,Math.min(W-1.01,x-x0-.5)),v=Math.max(0,Math.min(H-1.01,z-z0-.5)),a=Math.floor(u),b=Math.floor(v),s=u-a,r=v-b,k=b*W+a;return (y[k]*(1-s)+y[k+1]*s)*(1-r)+(y[k+W]*(1-s)+y[k+W+1]*s)*r;};
}
/** The delay (s) with which a wave comes to this place, for the sea of sea_surf: smooth enough that a front never folds over itself (its slope along the way in stays under one). Same reach as islandSea.ts seaLag. */
export const CREST_LAG='float seaLag(vec2 xz,vec2 gb){return 2.7*gb.x+.35*gb.y+1.4+1.4*sin(xz.x*.031+xz.y*.023);}';
const VERT=/* glsl */`
attribute vec3 aRow;attribute vec4 aHill,aLip,aBank,p0,p1,p2,q0,q1,q2;
uniform vec3 uSf[26];uniform vec4 uFront[${FRONTS}],uIsleBox;uniform sampler2D uIsleTex;uniform float uWaterTime,uReach;
varying vec4 vA,vB;varying vec3 vN,vW;varying vec2 vC;
${CREST_LAG}
${PEAK_GLSL}
vec4 a0,a1,a2;
vec2 at(float D){return a0.xy*((D-5.)*(D-15.)/75.)-a0.zw*(D*(D-15.)/50.)+a1.xy*(D*(D-5.)/150.);}
vec4 isle(vec2 xz){return texture2D(uIsleTex,clamp((xz-uIsleBox.xy)/uIsleBox.zw,0.,1.));}
float ground(float D){return D<0.?mix(a2.y,a2.x,min(-D/1.2,1.3)):D<1.5?mix(a2.y,a2.z,D/1.5):mix(a2.z,a2.w,min(D/1.5-1.,1.));}
void main(){a0=mix(p0,q0,aRow.x);a1=mix(p1,q1,aRow.x);a2=mix(p2,q2,aRow.x);vec4 F=uFront[int(aRow.z+.5)];
 gl_Position=vec4(2.,2.,2.,1.);vA=vB=vec4(0.);vN=vec3(0.,1.,0.);vW=vec3(0.);vC=vec2(0.);if(F.y<=0.||a1.z<.02)return;
 float D=6.,s=a1.w,w=F.z;vec4 n=vec4(0.);for(int i=0;i<4;i++){vec2 x=at(clamp(D,-1.,15.));n=isle(x);D=mix(D,${ROLL.toFixed(2)}*(seaLag(x,n.gb)-F.x),i==0?1.:.8);}
 if(D>15.2||D<-1.1)return;n.a=isle(at(1.)).a;/* how open the coast is: further out this channel is the reef (seaFloorPaint.ts) */
 // each wave has its own peaks along the coast: there it is higher and breaks further out, between them it stays a low swell and only spills at the beach
 float pk=.5+.5*sin(s*.16+w*4.1+1.9*sin(s*.061+w*2.3)),pf=.5+.5*sin(s*.47+w*7.3+1.5*sin(s*.23-w)),big=(.45+.6*F.y)*(.42+.62*pk+.20*pf)*(.62+.5*n.a),db=1.2+5.6*pk*min(big,1.15)+1.1*pf,
 br=db-D,lip=smoothstep(-2.4,-.1,br),bank=smoothstep(.35,1.7,br),/* pieces along the coast that rise and fade, never a ring round an island (the owner, Dec 24: "too contrasting, they need to look together") */live=smoothstep(12.,5.5,D-3.*pk)*smoothstep(-1.1,-.5,D)*smoothstep(0.,.35,a1.z)*mix(1.,smoothstep(.12,.62,pk*.8+pf*.2),smoothstep(-.4,2.2,D));
 /* by day (SHORE-1, Dec 29 2026; seaShoreWave.ts): a soft, wide swell from 15 m out that stands up, leans and breaks where wavePeak says, and runs in as a low roller; on the way to the other sea it lies down */
 bool sd=uSf[25].x>.5;if(sd){pk=wavePeak(at(D),F.y*${PEAK_SEED}.);db=${BREAKS};br=db-D;lip=smoothstep(-3.2,-.2,br);bank=smoothstep(.2,2.2,br);big=(.55+.5*F.y)*(.80+.75*pk)*(.62+.5*n.a);live=smoothstep(15.,9.5,D)*smoothstep(-1.1,-.3,D)*smoothstep(0.,.35,a1.z);}
 float hgt=abs(2.*uSf[25].x-1.)*.56*big*mix(1.,a1.z,.6)*mix(sd?.34:.16,1.,smoothstep(12.5,0.,D-db))*mix(1.,.72,bank)*mix(1.,.6,smoothstep(2.5,6.,br))*mix(.22,1.,smoothstep(-.7,2.4,D))*live;
 vec4 o=mix(mix(aHill,aLip,lip),aBank,bank);
 float lump=sin(s*1.9+w*3.+uWaterTime*2.1)*.5+sin(s*3.3-uWaterTime*2.9+w)*.5,wide=mix(1.75,1.,smoothstep(-5.,-.5,br))*mix(.75,1.15,min(hgt*2.2,1.));
 vec2 k=vec2(wide*(o.x>0.?mix(.55+hgt,1.,.4):1.),hgt*(1.+.14*bank*lump*o.y));
 float x=o.x*k.x+bank*.26*lump*smoothstep(-.2,.5,o.x),dv=D-x;vec2 xz=at(dv),f=normalize(at(dv-.6)-at(dv+.6));
 vec2 t=o.zw*k;vec3 N=normalize(vec3(f*-t.y,t.x).xzy);
 vec3 pos=vec3(xz.x,ground(dv)+.012+o.y*k.y,xz.y);vec4 mv=viewMatrix*vec4(pos,1.);/* in depth only: as far forward as the strip is (waterSurface.ts shorePull) and a little more far away, or the two, 1 cm apart, flicker through each other where a phone's depth is coarse (the owner's iPhone, Dec 24) */float far=length(mv.xyz);gl_Position=projectionMatrix*vec4(mv.xyz*(1.-min((.34+.010*far)/max(far,1.),.3)),1.);
 vW=pos;vN=N;vA=vec4(o.y,x,br,hgt);vB=vec4(lip,bank,live*smoothstep(uReach,uReach*.72,distance(cameraPosition,pos)),smoothstep(-.9,1.2,D));vC=vec2(s,-dv);}`;
const FRAG=/* glsl */`
uniform vec3 uSf[26];uniform sampler2D uSeaFoam;uniform float uWaterTime;varying vec4 vA,vB;varying vec3 vN,vW;varying vec2 vC;
void main(){float y=vA.x,x=vA.y,br=vA.z,h=vA.w,lip=vB.x,bank=vB.y;if(vB.z<=.004||h<.004)discard;
 vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float front=smoothstep(-.12,.12,x);
 /* by day the froth on it is the sea's own, laid where it is (seaShoreWave.ts WAVE_LAID): what the wave leaves behind goes on without a seam */bool sd=uSf[25].x>.5;vec4 fo=texture2D(uSeaFoam,(sd?vW.xz+vN.xz*(y*h*1.6)/* up the wave as well, or its steep front is a row of threads */:vC)*${(1/LACE_M).toFixed(5)}),f2=texture2D(uSeaFoam,vec2(vC.y,-vC.x)*.73+.37),st=texture2D(uSeaFoam,vec2(vC.x*.13+vC.y*.06,vC.y*.03+.3));
 N=normalize(N+vec3(st.g-.5,0.,fo.g-.5)*.35);if(dot(N,V)<0.)N=normalize(N-V*dot(N,V)*1.02);
 float fl=1.-max(dot(N,V),0.),sun=max(dot(N,uSf[11]),0.),steep=max(lip,.35*smoothstep(-5.,-1.,br)),up=y+.45*(st.r-.5);
 // clear water: the body's colour, deep only in the hollow of a wave that stands, the light through its thin top; long strokes drawn up the face
 /* at sunset and at night the light on it stays near the water's own colour: pure gold beside the dark hollow stood as an orange bar (Dec 24) */float dk=min(uSf[12].x*2.,1.);vec3 G=mix(uSf[17],uSf[21],.68*dk);
 /* the water it stands in, not the open sea's teal: only the hollow under a lip goes a shade deeper */vec3 c=mix(mix(uSf[21],uSf[2],.55+.25*lip),uSf[1],front*steep*smoothstep(.62,.05,up)*(.50-.28*dk));c=mix(c,mix(G,uSf[2],.55*lip),smoothstep(.35,1.,up)*(.30+.55*front));
 c+=G*front*smoothstep(.55,.72,st.r)*smoothstep(.1,.6,y)*.22;
 c=mix(c,mix(uSf[19],uSf[5],.5*N.y),fl*fl*fl*(.5-.32*dk)*(1.-.75*front));c+=uSf[6]*sun*sun*(.05+.30*smoothstep(.60,.80,st.r))*(1.-.5*front)*(1.-.6*dk);
 // froth: a torn thread on the lip as it goes over, pours down the face in tongues, then the whole bank is closed froth; behind it stays on the water, opens and thins
 float reachd=clamp((br+.55+1.1*(st.g-.5))*.85,0.,1.),pour=smoothstep(1.04-1.3*reachd,1.14-1.3*reachd,y+.30*(fo.g-.5))*lip,old=smoothstep(2.,7.,br),
 back=(1.-front)*bank*exp(min(x,0.)*mix(.45,.8,old)),life=clamp(max(max(front*max(pour,bank*(1.-.30*old)),back*(.98-.25*old))*(.35+.65*vB.w),.86*lip*smoothstep(.84,1.,y)*step(-.7,br)),0.,1.);
 if(sd){float dv=-vC.y,db=br+x+dv,laid=.92*exp(min(x,0.)*${(.30/ROLL).toFixed(4)})*smoothstep(db+1.2,db-.8,dv+1.6*(fo.g-.5));
  life=mix(laid,max(smoothstep(-.2,1.6,br+2.4*(st.g-.5))*(.42+.40*smoothstep(.10,.75,y)+.5*(f2.g-.5)),.62*lip*smoothstep(.80,1.,y+.3*(f2.g-.5))*smoothstep(-1.2,.4,br+2.*(st.g-.5))),front)*(.35+.65*vB.w);}else
 /* heaps and gaps along the coast, never closed froth from end to end: from above it was one hard white stripe (owner, Dec 24 2026) */life=min(life*(.42+.72*smoothstep(.30,.68,.65*st.r+.35*f2.g)),.9);
 float foam=smoothstep(1.-life,1.25-life,fo.r*.80+.20*f2.r)*smoothstep(.02,.2,life);
 // light on the froth: heaps on heaps, the sun's side of the bank, the blue shade under its brow and at its foot
 float heap=.55*fo.b+.45*f2.b+.35*(fo.g-.5),lit=smoothstep(.12,.92,heap*.95+.42*sun+.22*y-.30);vec3 w=mix(uSf[18],uSf[7],lit);
 w=mix(mix(uSf[18],uSf[1],.38),w,smoothstep(-.12,.50,y+.55*(heap-.5)+.5*(1.-front)));
 c=mix(c,w,foam);
 /* seen edge-on the clear sheet goes: its rim ran along the beach as a hard line (owner, Dec 24 2026) */
 float body=(1.-smoothstep(.5,.92,fl))*smoothstep(.0,.55,y)*mix(.20,.66,lip)*mix(1.,.5,(1.-front)*(1.-y)),a=max(body*mix(1.,.8,bank)*mix(1.,.25,old)*vB.w,foam*smoothstep(.02,.10,y+.30*(f2.g-.62)));
 // the froth's own torn outline against what lies behind it, and the shade the bank throws on the water at its foot
 a*=1.-bank*smoothstep(.72,1.06,y+.55*(f2.g-.5))*smoothstep(.62,.35,fo.g)*.9;
 float sh=front*max(lip,bank)*vB.w*smoothstep(.0,.14,y)*smoothstep(.42,.14,y)*.16;a=max(a,sh);c=mix(uSf[1]*.8,c,clamp(max(foam,smoothstep(0.,.3,y)),0.,1.));
 c=mix(c,uSf[13],(1.-exp(-length(cameraPosition-vW)*uSf[12].y))*.5);
 gl_FragColor=vec4(c,a*vB.z);
 #include <colorspace_fragment>
}`;
/** The mesh. `step` runs by itself before it is drawn. */
export function createSeaCrest(src:CrestSource,opt:{most?:number;/** when the next slice may run, with its milliseconds (the island's conductor) */turn?:(go:(ms:number)=>void)=>void}={}){
 const {water,sea}=src/* not `src` itself in what lives on below: it holds the shore's tiles */,lean:CrestSource={...src,tiles:[]},most=opt.most??420,R=CREST_ROWS,geo=new T.InstancedBufferGeometry(),n=2*R*FRONTS,row=new Float32Array(n*3),shape=[new Float32Array(n*4),new Float32Array(n*4),new Float32Array(n*4)],index:number[]=[];
 for(let f=0;f<FRONTS;f++)for(let r=0;r<R;r++)for(let s=0;s<2;s++){const i=(f*R+r)*2+s;row.set([s,r,f],i*3);[HILL,LIP,BANK].forEach((o,k)=>{const a=o[Math.max(0,r-1)],b=o[Math.min(R-1,r+1)];shape[k].set([o[r][0],o[r][1],b[0]-a[0],b[1]-a[1]],i*4);});if(r<R-1&&!s)index.push(i,i+1,i+2,i+2,i+1,i+3);}
 geo.setAttribute('position',new T.BufferAttribute(row,3));geo.setAttribute('aRow',geo.attributes.position);['aHill','aLip','aBank'].forEach((k,i)=>geo.setAttribute(k,new T.BufferAttribute(shape[i],4)));geo.setIndex(index);
 const pack=new T.InstancedInterleavedBuffer(new Float32Array(most*STRIDE*2),STRIDE*2,1);pack.setUsage(T.DynamicDrawUsage);['p0','p1','p2','q0','q1','q2'].forEach((k,i)=>geo.setAttribute(k,new T.InterleavedBufferAttribute(pack,4,i*4)));geo.instanceCount=0;
 const front={value:Array.from({length:FRONTS},()=>new T.Vector4())},reachU={value:95},mat=new T.ShaderMaterial({vertexShader:cove()?.sea?.crest(VERT)??VERT,fragmentShader:FRAG,transparent:true,side:T.DoubleSide,uniforms:{uFront:front,uReach:reachU,uSf:src.surf.uSf,uSeaFoam:src.foam,uIsleTex:src.water.uIsleTex,uIsleBox:src.water.uIsleBox,uWaterTime:src.water.uWaterTime} as Record<string,T.IUniform>});
 comicKeepTargetAlpha(mat);mat.name='sea-crest';const mesh=new T.Mesh(geo,mat);mesh.name='island-sea-crest';mesh.renderOrder=.75;mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.raycast=()=>{};mesh.visible=false;
 let own:{mesh:T.Mesh;/** is a column of today's sheet in this picture? */sees(cam:T.Camera,columns:Float32Array,n:number):boolean;dispose():void}|null=null,laid=0;/* the cove's wave, with ?cove=1 */let cols:{data:Float32Array;join:Uint8Array;n:number}|null=null,gone=false,ready=0,ax=1e9,az=1e9;
 const choose=(x:number,z:number)=>{const C=cols!,D=C.data,a=pack.array as Float32Array,reach=reachU.value,r2=(reach+8)**2;let k=0;ax=x;az=z;
  // the nearest first when there are too many: two rounds, first within 60 % of the reach
  const take=(lo:number,hi:number)=>{for(let i=0;i<C.n&&k<most;i++){if(!C.join[i])continue;const o=i*STRIDE,dx=D[o+2]-x,dz=D[o+3]-z,l=dx*dx+dz*dz;if(l<lo||l>=hi||D[o+6]+D[o+6+STRIDE]<.04)continue;a.set(D.subarray(o,o+STRIDE*2),k*STRIDE*2);k++;}};take(0,r2*.36);take(r2*.36,r2);
  pack.needsUpdate=true;ready=k;};
 mesh.onBeforeRender=(_r,_s,cam)=>{if(!cols)return;if(ready>=0){geo.instanceCount=laid=ready;ready=-1;}if(own)geo.instanceCount=own.sees(cam,pack.array as Float32Array,laid)?laid:0;/* beside the cove little of it is left, often behind the player: no draw for that */
  const e=cam.matrixWorld.elements,detail=water.uWaterDetail.value as number,far=detail>1.5?95:70;if(far!==reachU.value||Math.hypot(e[12]-ax,e[14]-az)>6){reachU.value=far;choose(e[12],e[14]);}
  const A=sea.uSeaA.value as T.Vector4[];let k=0;if(detail>.5&&e[13]<far&&e[13]>-.4)for(const w of A)if(w.y>0&&w.x>-11.5&&w.x<7&&k<FRONTS)front.value[k++].set(w.x,w.y,w.w,0);while(k<FRONTS)front.value[k++].set(0,0,0,0);mat.uniformsNeedUpdate=true;};
 let make:ReturnType<typeof crestColumns>|null=crestColumns(src.field,stripHeight(src.tiles));// let go at the end: it holds the strip's heights (3.4 MB)
 const turn=opt.turn??((go:(ms:number)=>void)=>{setTimeout(go,0,4);}),run=(ms:number)=>{if(gone||!make||ms<0){make=null;return;}const t=performance.now();for(;;){const r=make.next();if(r.done){cols=r.value;make=null;mesh.visible=true;const C=cove()?.sea;if(C&&mesh.parent&&(own=C.wave({T,PEAK_GLSL,CREST_LAG,FRONTS,LACE_M,keep:comicKeepTargetAlpha},lean,cols,STRIDE)))mesh.parent.add(own.mesh);return;}if(performance.now()-t>ms)break;}turn(run);};turn(run);
 return {mesh,get columns(){return cols;},dispose(){gone=true;own?.dispose();mesh.removeFromParent();geo.dispose();mat.dispose();}};
}
