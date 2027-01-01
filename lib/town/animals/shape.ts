/**
 * The bodies of the small animals (Dec 30 2026): birds in one joined skin from the tail over the breast and the neck to the beak, with
 * wings that fold and open, and a crab. One program for all of them; every move is in the vertex shader, told by four numbers x 4 an
 * animal (`iA` .. `iD`, see life.ts). A soft shadow (or, on water, a ring) is one more quad of the same draw.
 */
import * as T from 'three';
type V=[number,number,number];
/** Bird spec, metres, feet at y = 0, looking along +z. rings: z, y, half width, half height, tilt, weight of the neck (0 body .. 1 head), paint slot above, paint slot below. */
export type BirdSpec={rings:readonly (readonly number[])[];sides:number;beak:{len:number;w:number;h:number;down:number};eye:V&{r?:number}|V;eyeR:number;
 wing:{at:V;fold:number;drop:number;hug:number;span:number;chord:number;tip:number};tail:{z:number;y:number;len:number;w:number;open:number;down:number};leg:{x:number;z:number;hip:number;foot:number;w:number};
 /** a whole step cycle's way, how high a foot goes, head bob, waddle */step:number;lift:number;bob:number;waddle:number;neck:readonly [number,number];shadow:number};
/** Paint slots: 0 back, 1 belly, 2 neck, 3 head, 4 beak, 5 leg, 6 wing, 7 bar, 8 wing tip, 9 tail, 10 and 11 the two colours the neck shines in. */
export const PIGEON:BirdSpec={sides:8,rings:[[-.165,.158,.014,.010,.15,0,0,1],[-.115,.163,.044,.036,.2,0,0,1],[-.045,.172,.068,.062,.25,0,0,1],[.035,.190,.073,.074,.4,0,0,1],[.088,.215,.059,.062,.7,.14,2,2],[.114,.250,.041,.042,1.05,.42,2,2],[.124,.284,.030,.031,1.2,.75,2,2],[.136,.314,.031,.030,.85,1,3,3],[.158,.327,.030,.029,.3,1,3,3],[.181,.325,.020,.020,0,1,3,3],[.193,.321,.010,.010,-.15,1,3,3]],
 beak:{len:.036,w:.009,h:.008,down:.010},eye:[.0265,.331,.163],eyeR:.0085,wing:{at:[.058,.226,.070],fold:.295,drop:.085,hug:.075,span:.30,chord:.135,tip:.75},tail:{z:-.135,y:.166,len:.135,w:.036,open:.095,down:.030},
 leg:{x:.033,z:.012,hip:.125,foot:.055,w:.007},step:.25,lift:.028,bob:.074,waddle:.05,neck:[.205,.075],shadow:.17};
export const GULL:BirdSpec={sides:8,rings:[[-.190,.170,.012,.010,0,0,9,1],[-.130,.172,.040,.034,.05,0,0,1],[-.045,.176,.064,.058,.08,0,0,1],[.045,.186,.066,.066,.2,0,3,1],[.108,.208,.050,.054,.6,.2,3,3],[.140,.242,.038,.040,.9,.55,3,3],[.156,.272,.034,.035,.8,.85,3,3],[.180,.291,.035,.033,.35,1,3,3],[.207,.293,.029,.027,.1,1,3,3],[.229,.288,.014,.015,-.05,1,3,3]],
 beak:{len:.058,w:.010,h:.013,down:.014},eye:[.031,.299,.196],eyeR:.0075,wing:{at:[.054,.222,.080],fold:.355,drop:.070,hug:.066,span:.47,chord:.135,tip:.70},tail:{z:-.160,y:.172,len:.115,w:.036,open:.085,down:.012},
 leg:{x:.030,z:.006,hip:.130,foot:.050,w:.006},step:.24,lift:.03,bob:.02,waddle:.04,neck:[.200,.085],shadow:.17};
export const DUCK:BirdSpec={sides:8,rings:[[-.215,.178,.018,.014,.45,0,9,9],[-.160,.150,.060,.048,.3,0,0,1],[-.070,.140,.092,.072,.05,0,0,1],[.035,.142,.095,.076,.1,0,0,1],[.110,.160,.068,.066,.6,.12,2,2],[.140,.205,.038,.040,1.15,.45,2,2],[.146,.250,.031,.032,1.3,.8,3,3],[.156,.286,.038,.036,.9,1,3,3],[.182,.302,.038,.035,.35,1,3,3],[.212,.298,.026,.025,-.05,1,3,3],[.228,.290,.016,.012,-.15,1,3,3]],
 beak:{len:.062,w:.019,h:.006,down:.014},eye:[.034,.309,.192],eyeR:.0075,wing:{at:[.076,.196,.080],fold:.285,drop:.075,hug:.098,span:.34,chord:.13,tip:.74},tail:{z:-.185,y:.170,len:.075,w:.040,open:.065,down:-.035},
 leg:{x:.040,z:.0,hip:.085,foot:.062,w:.008},step:.20,lift:.026,bob:.012,waddle:.13,neck:[.175,.085],shadow:.19};
const lower=(s:BirdSpec,d:number):BirdSpec=>({...s,rings:s.rings.map(r=>[r[0],r[1]-d,...r.slice(2)]),eye:[s.eye[0],s.eye[1]-d,s.eye[2]],wing:{...s.wing,at:[s.wing.at[0],s.wing.at[1]-d,s.wing.at[2]]},tail:{...s.tail,y:s.tail.y-d},leg:{...s.leg,hip:s.leg.hip-d},neck:[s.neck[0]-d,s.neck[1]]});
export const SONGBIRD:BirdSpec=lower({sides:7,rings:[[-.075,.083,.008,.006,.35,0,0,1],[-.045,.090,.027,.024,.4,0,0,1],[0,.104,.037,.036,.5,0,0,1],[.030,.124,.036,.036,.75,.2,2,2],[.042,.148,.030,.031,.9,.6,3,2],[.052,.166,.029,.028,.6,1,3,2],[.069,.171,.022,.022,.2,1,3,3],[.080,.169,.010,.010,0,1,3,3]],
 beak:{len:.019,w:.006,h:.006,down:.003},eye:[.0245,.172,.062],eyeR:.0058,wing:{at:[.028,.124,.030],fold:.118,drop:.036,hug:.038,span:.125,chord:.068,tip:.80},tail:{z:-.066,y:.086,len:.075,w:.014,open:.036,down:.004},
 leg:{x:.015,z:.006,hip:.066,foot:.026,w:.0035},step:.12,lift:.012,bob:0,waddle:0,neck:[.128,.028],shadow:.06},.022);

type Buf={p:number[];n:number[];p2:number[];n2:number[];part:number[];paint:number[];ix:number[]};
const buf=():Buf=>({p:[],n:[],p2:[],n2:[],part:[],paint:[],ix:[]}),K=(b:Buf)=>b.p.length/3;
/** part: 0 skin (weight of the neck, 0, 0) | 2 wing (along the span, side, 0) | 4 leg (0 hip .. 1 foot, side, 0) | 6 tail | 7 shadow | 10 crab's shell | 11 its leg (0..1, side, number) | 12 claw (0..1, side, upper jaw) | 13 eye on its stalk
 *  paint: slot, u, v, what the pixel does (0 plain, 1 wing, 2 neck, 3 eye, 4 shadow) */
const vert=(b:Buf,p:readonly number[],n:readonly number[],part:readonly number[],paint:readonly number[],p2=p,n2=n)=>{b.p.push(...p);b.n.push(...n);b.p2.push(...p2);b.n2.push(...n2);b.part.push(...part);b.paint.push(...paint);return K(b)-1;};
const norm=(v:readonly number[]):V=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
const cross=(a:readonly number[],b:readonly number[]):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],less=(a:readonly number[],b:readonly number[]):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
/** A grid's own soft normals; `out` = the side they look to. */
function gridNormals(P:V[],nu:number,nv:number,out:V){const N=P.map(()=>[0,0,0] as V),add=(i:number,f:V)=>{N[i][0]+=f[0];N[i][1]+=f[1];N[i][2]+=f[2];};
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+1,c=a+nv+1,d=c+1;for(const t of [[a,c,b],[b,c,d]]){let f=cross(less(P[t[1]],P[t[0]]),less(P[t[2]],P[t[0]]));if(f[0]*out[0]+f[1]*out[1]+f[2]*out[2]<0)f=[-f[0],-f[1],-f[2]];for(const k of t)add(k,f);}}return N.map(norm);}
function skin(b:Buf,s:BirdSpec){const first=K(b),R=s.rings,n=s.sides;
 R.forEach((r,i)=>{const [z,y,w,h,tilt,neck,up,down]=r,q=R[Math.max(0,i-1)],e=R[Math.min(R.length-1,i+1)],len=Math.hypot(e[0]-q[0],e[1]-q[1]),grow=(e[2]+e[3]-q[2]-q[3])/2/len;
  for(let k=0;k<n;k++){const a=(k+.5)/n*Math.PI*2,c=Math.cos(a),o=Math.sin(a),uy=Math.cos(tilt),uz=-Math.sin(tilt),nn=norm([c/w*Math.min(w,h),o/h*Math.min(w,h)*uy-grow*Math.sin(tilt),o/h*Math.min(w,h)*uz-grow*Math.cos(tilt)]);
   vert(b,[c*w,y+o*h*uy,z+o*h*uz],nn,[0,neck,0,0],[o>-.15?up:down,0,neck,up===2||(up===3&&neck<1)?2:0]);}});
 for(let i=0;i<R.length-1;i++)for(let k=0;k<n;k++){const a=first+i*n+k,c=first+i*n+(k+1)%n;b.ix.push(a,a+n,c,c,a+n,c+n);}
 // the beak: its own four sides, from inside the last ring
 const l=R[R.length-1],B=s.beak,z=l[0]-.004,y=l[1],tip:V=[0,y-B.down,z+B.len],box:V[]=[[B.w,y+B.h,z],[-B.w,y+B.h,z],[-B.w,y-B.h,z],[B.w,y-B.h,z]],wide=B.w>.015;
 for(let k=0;k<4;k++){const p=box[k],q=box[(k+1)%4],t=wide?[p[0]*.8,tip[1]+(p[1]-y)*.4,tip[2]]:tip,u=wide?[q[0]*.8,tip[1]+(q[1]-y)*.4,tip[2]]:tip,f=norm(cross(less(q,p),less(t,p))),m=[p[0]+q[0],p[1]+q[1]-2*y,0],g=f[0]*m[0]+f[1]*m[1]<0?[-f[0],-f[1],-f[2]]:f,i=[p,q,t,u].slice(0,wide?4:3).map(v=>vert(b,v,g,[0,1,0,0],[4,0,0,0]));b.ix.push(i[0],i[1],i[2]);if(wide)b.ix.push(i[2],i[1],i[3]);}
 /* the eyes lie on the head: every corner of the little square as far out as the skin is there (it stood up to 6 mm off: from the other side the far eye was a dot beside the head) */
 const till=b.ix.length,side=(y:number,z:number)=>{let x=0;for(let t=0;t<till;t+=3){const [A,B,C]=[0,1,2].map(k=>b.ix[t+k]*3),P=b.p,D=(P[B+1]-P[A+1])*(P[C+2]-P[A+2])-(P[C+1]-P[A+1])*(P[B+2]-P[A+2]);if(Math.abs(D)<1e-12)continue;const u=((y-P[A+1])*(P[C+2]-P[A+2])-(P[C+1]-P[A+1])*(z-P[A+2]))/D,v=((P[B+1]-P[A+1])*(z-P[A+2])-(y-P[A+1])*(P[B+2]-P[A+2]))/D;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)x=Math.max(x,P[A]+u*(P[B]-P[A])+v*(P[C]-P[A]));}return x;};
 for(const sd of [-1,1]){const [ex,ey,ez]=s.eye,r=s.eyeR*1.25,n=3,f=K(b);for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const u=i*2/n-1,v=j*2/n-1,x=side(ey+v*r,ez+u*r);vert(b,[sd*((x||ex-.004)+.0018),ey+v*r,ez+u*r],norm([sd,.12,.2]),[0,1,0,0],[3,u*1.25,v*1.25,3]);}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=f+j*(n+1)+i;b.ix.push(a,a+1,a+n+2,a,a+n+2,a+n+1);}}}
function wings(b:Buf,s:BirdSpec){const W=s.wing,[sx,sy,sz]=W.at,nu=4,nv=2;
 for(const sd of [-1,1]){const fold:V[]=[],open:V[]=[],meta:number[][]=[];
  for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const u=i/nu,v=j/nv;
   // folded: the front edge lies low along the side, the back edge high on the back, the tips cross over the tail
   const len=u*W.fold,low=sy-(W.drop+.012)*(.30+.70*Math.min(1,u/.3))*(1-Math.pow(u,1.7))*(1-.15*u),high=sy+.018-W.drop*.50*u,belly=Math.sin(Math.PI*(.10+u*.90))/* the front goes into the breast feathers */;
   fold.push([sd*(sx*.42+(W.hug-sx*.42)*(j===0?.96:j===1?1:.34)*(.42+.58*belly)*(1-.42*u)+.004),j===0?low:j===1?(low+high)/2+.006:high,sz+.030-len-(j===2?.006:0)+(j===0?.004:0)]);
   const wrist=u<.4?u/.4:1-(u-.4)/.6,c=W.chord*[1,1.02,.92,.70,.16][i];open.push([sd*(sx+u*W.span),sy+Math.sin(u*Math.PI)*.014-(j===1?-.006:0),sz+.028+wrist*.038-Math.pow(Math.max(0,u-.4)/.6,1.6)*W.chord*.72-v*c]);meta.push([u,v]);}
  const A=gridNormals(fold,nu,nv,[sd,.35,0]),B=gridNormals(open,nu,nv,[0,1,0]),f=K(b);
  fold.forEach((p,i)=>vert(b,p,A[i],[2,meta[i][0],sd,0],[6,meta[i][0],meta[i][1],1],open[i],B[i]));for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=f+i*(nv+1)+j,c=a+nv+1;b.ix.push(a,c,a+1,a+1,c,c+1);}}}
function tail(b:Buf,s:BirdSpec){const t=s.tail,f=K(b),n=4;for(let i=0;i<=n;i++){const q=i/n*2-1;for(const e of [0,1]){const w=e?t.w:t.w*.7,a=q*.62;
   const shut:V=[q*w,t.y-t.down*e-Math.abs(q)*.010,t.z-t.len*e],fan:V=e?[Math.sin(a)*t.len+q*t.open*.35,t.y-t.down*.5-Math.abs(q)*.006,t.z-Math.cos(a)*t.len*1.06]:[q*t.w*.8,t.y-Math.abs(q)*.008,t.z];
   vert(b,shut,norm([q*.35,1,-.1]),[6,e,q,0],[9,e,q,5],fan,norm([q*.2,1,-.1]));}}for(let i=0;i<n;i++){const a=f+i*2;b.ix.push(a,a+1,a+2,a+2,a+1,a+3);}}
function legs(b:Buf,s:BirdSpec,web:boolean){const L=s.leg;for(const sd of [-1,1]){const x=sd*L.x,f=K(b);
  for(const t of [0,1])for(let k=0;k<3;k++){const a=k/3*Math.PI*2+.5,r=L.w*(1.5-.5*t);vert(b,[x+Math.sin(a)*r,L.hip*(1-t)+.014*t,L.z+Math.cos(a)*r],[Math.sin(a),0,Math.cos(a)],[4,t,sd,0],[5,0,0,0]);}
  for(let k=0;k<3;k++){const a=f+k,c=f+(k+1)%3;b.ix.push(a,a+3,c,c,a+3,c+3);}
  const toe=(a:number,l:number)=>{const w=L.w*.95,s2=Math.sin(a),c=Math.cos(a),i=[[-c*w,s2*w],[c*w,-s2*w],[s2*l,c*l]].map(([dx,dz])=>vert(b,[x+dx,.015,L.z+dz],[0,1,0],[4,1,sd,0],[5,0,0,0]));b.ix.push(i[0],i[1],i[2]);};
  if(web){const i=[[-.0,-.008],[-.55,1],[0,1.12],[.55,1]].map(([u,v])=>vert(b,[x+u*L.foot,.015,L.z+v*L.foot],[0,1,0],[4,1,sd,0],[5,0,0,0]));b.ix.push(i[0],i[1],i[2],i[0],i[2],i[3]);}else for(const a of [-.55,0,.55])toe(a,L.foot);toe(Math.PI,L.foot*.6);}}
/** Under everything, so it is drawn first. */
const shadow=(b:Buf)=>{const i=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>vert(b,[u,0,v],[0,1,0],[7,0,0,0],[0,u,v,4]));b.ix.push(i[0],i[2],i[1],i[0],i[3],i[2]);};
function finish(b:Buf){const g=new T.InstancedBufferGeometry(),put=(k:string,a:number[],n:number)=>g.setAttribute(k,new T.BufferAttribute(new Float32Array(a),n));
 put('position',b.p,3);put('normal',b.n,3);put('aPos2',b.p2,3);put('aNor2',b.n2,3);put('aPart',b.part,4);put('aPaint',b.paint,4);g.setIndex(b.ix);return g;}
export function birdShape(s:BirdSpec,web=false){const b=buf();shadow(b);skin(b,s);tail(b,s);legs(b,s,web);wings(b,s);return finish(b);}
/** A crab, looking along +z, going sideways: shell, six legs, two claws with a jaw that shuts, eyes on stalks. Width of the shell .30 m. */
export function crabShape(){const b=buf();shadow(b);const nu=5,nv=10,f=K(b);
 for(let i=0;i<=nu;i++)for(let j=0;j<nv;j++){const a=i/nu*Math.PI,c=j/nv*Math.PI*2,r=Math.sin(a),y=Math.cos(a),front=Math.cos(c);const p:V=[Math.sin(c)*r*.150*(1+.10*front),.085+y*(y>0?.058:.036),front*r*.105];vert(b,p,norm([p[0]/.0225,(p[1]-.085)/.0025,p[2]/.011]),[10,0,0,0],[y<-.25?1:0,0,0,0]);}
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=f+i*nv+j,c=f+i*nv+(j+1)%nv;b.ix.push(a,a+nv,c,c,a+nv,c+nv);}
 const beam=(P:V[],r:number[],part:(t:number)=>number[],slot:number)=>{const f=K(b);P.forEach((p,i)=>{for(let k=0;k<3;k++){const a=k/3*Math.PI*2+Math.PI/2;vert(b,[p[0],p[1]+Math.sin(a)*r[i],p[2]+Math.cos(a)*r[i]],[0,Math.sin(a),Math.cos(a)],part(i/(P.length-1)),[slot,0,0,0]);}});for(let i=0;i<P.length-1;i++)for(let k=0;k<3;k++){const a=f+i*3+k,c=f+i*3+(k+1)%3;b.ix.push(a,a+3,c,c,a+3,c+3);}};
 for(const s of [-1,1]){for(let k=0;k<3;k++){const z=.035-k*.050,out=(k-1)*-.045;beam([[s*.110,.080,z],[s*.205,.135,z+out*.6],[s*.262,.002,z+out*1.25]],[.013,.012,.003],t=>[11,t,s,k],5);}
  beam([[s*.105,.085,.070],[s*.165,.105,.120],[s*.130,.110,.165]],[.014,.015,.018],t=>[12,t*.5,s,0],0);
  for(const up of [0,1]){const f=K(b),o=up?.016:-.016,P:V[]=[[s*.130-.028*s,.112+o*.4,.158],[s*.130+.034*s,.112+o*.4,.160],[s*.130+.004*s,.112+o*2.4,.190],[s*.118,.112+o*.6,.262-(up?0:.014)]];const c:V=[s*.13,.112,.185];
   P.forEach(p=>vert(b,p,norm(less(p,c)),[12,1,s,up],[p[2]>.25?7:0,0,0,0]));b.ix.push(f,f+1,f+2,f+1,f+3,f+2,f+3,f,f+2,f,f+3,f+1);}
  /* the stalk is round the other way than legs and arms (it stands up: their section lies along it, a sheet without width from in front, and the eyes hung free); it starts in the shell */
  {const f=K(b);for(const [x,y,z,r] of [[.036,.112,.076,.0085],[.046,.180,.105,.007]])for(let k=0;k<3;k++){const a=k/3*Math.PI*2+Math.PI/2;vert(b,[s*x+Math.cos(a)*r,y,z+Math.sin(a)*r],[Math.cos(a),.1,Math.sin(a)],[13,0,s,0],[5,0,0,0]);}for(let k=0;k<3;k++){const a=f+k,c=f+(k+1)%3;b.ix.push(a,a+3,c,c,a+3,c+3);}}
  const i=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>vert(b,[s*.046+u*.021,.184+v*.021,.112],[s*.1,.2,1],[13,1,s,0],[3,u*1.25,v*1.25,3]));b.ix.push(i[0],i[1],i[2],i[0],i[2],i[3]);}
 return finish(b);}

export type Look={/** 12 colours a kind, five kinds */paint:readonly (readonly string[])[];/** wing: bars, edge of the back feathers, dark tip from here on */bars:number;tip:number;/** a pale ring on the neck, by kind */ring?:readonly number[];/** iris */eye:string;shadow:number};
export type AnimalUniforms={uNow:{value:number};uFall:{value:T.Vector3}};
const VERT=`attribute vec3 aPos2,aNor2;attribute vec4 aPart,aPaint,iA,iB,iC,iD;uniform float uNow;uniform vec3 uFall;uniform vec3 uPal[60];uniform vec4 uStep;uniform vec4 uBody;uniform vec3 uHip;uniform float uShadow;
varying vec4 vPix;varying vec3 vTint,vSheenA,vSheenB;varying vec2 vMore;
vec2 turnBy(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}`;
/** uStep: way of a cycle, lift, bob, waddle | uBody: neck pivot y, z, shoulder x, y | uHip: leg x, hip height, leg z */
const MOVE=`vec3 bp=position,bn=normal;float part=aPart.x,wide=iB.z,sz=iD.y;int kind=int(iD.x+.1)*12;
vTint=uPal[kind+int(aPaint.x+.5)];vPix=vec4(aPaint.y,aPaint.z,aPaint.w,floor(iD.x+.1));vSheenA=uPal[kind+10];vSheenB=uPal[kind+11];vMore=vec2(0.,wide);
if(part>6.5&&part<7.5){/* shadow; on water a ring. It starts under the feet: at .42 it lay a whole body to the side and the crabs and ducks seemed to hover (Jan 1 2027) */
 float up=abs(iD.z);bool wet=iD.z<0.;float grow=wet?2.1:1.+up*.10;vec3 f=uFall;vec2 along=normalize(f.xz+vec2(1e-4)),q=position.xz*uShadow*sz*grow;float st=wet?1.:1.+min(1.2,length(f.xz))*.40;q=along*dot(q,along)*st+vec2(-along.y,along.x)*dot(q,vec2(-along.y,along.x));
 bp=vec3(iA.x+q.x,iA.y-(wet?0.:up)+(wet?up:.008),iA.z+q.y);if(!wet)bp.xz+=f.xz*(up+uShadow*.15*sz);vMore.x=wet?2.+iB.x:f.y*(1.-smoothstep(0.,7.,up))*(up>50.?0.:1.);bn=vec3(0.,1.,0.);
}else{
 if(part<9.5){/* a bird */
  float w=aPart.y,still=1.-wide;
  if(part>1.5&&part<2.5){bp=mix(position,aPos2,wide);bn=normalize(mix(normal,aNor2,wide));float a=aPart.z*wide*(.16+floor(iB.w)*.01*sin(fract(iB.w)*6.28318-w)*(.42+.62*w));vec2 s=vec2(uBody.z*aPart.z,uBody.w);bp.xy=turnBy(bp.xy-s,a)+s;bn.xy=turnBy(bn.xy,a);}
  if(part>5.5){bp=mix(position,aPos2,max(wide,smoothstep(.5,1.,iC.z*-1.)));}
  if(part>3.5&&part<4.5){/* legs: the foot on the ground stands still, the other one swings */
   float ph=fract(iB.x+(aPart.z>0.?0.:.5)),q=max(0.,ph-.5)*2.,h=uStep.x*.25*(1.-step(.2,fract(iD.x))),turn=iC.w*still*(ph<.5?(ph-.25):.25-q*.5),fz=ph<.5?h*(1.-4.*ph):h*(2.*smoothstep(0.,1.,q)-1.);
   vec2 foot=vec2(bp.x,bp.z-uHip.z);foot=turnBy(foot,turn);
   vec3 walk=vec3(foot.x,bp.y+sin(3.14159*q)*uStep.y*iB.y*step(.5,ph),foot.y+uHip.z+fz);
   vec3 held=vec3(bp.x,bp.y,bp.z);held.zy=turnBy(held.zy-uHip.zy,-1.35)*.8+uHip.zy;
   bp=mix(mix(vec3(bp.x,bp.y,bp.z),walk,w),held,wide*(1.-iD.w));bp.y-=(1.-w)*iD.w*uHip.y*.5;
  }else{
   if(part<.5){float br=sin(uNow*2.4+iD.x*3.+iA.x*7.)*.016;bp.xy*=1.+br*(1.-w);
    float u=fract(iB.x*2.),bob=uStep.z*(u<.6?.5-u/.6:smoothstep(.6,1.,u)-.5)*iB.y*still;
    vec2 n=vec2(uBody.y,uBody.x);float ww=w*w*(3.-2.*w);
    vec2 d=turnBy(bp.zy-n,-iC.x*ww)*(1.+.20*max(0.,iC.x)*w);bp.zy=d+n;bn.zy=turnBy(bn.zy,-iC.x*ww);
    float a=-iC.y*ww;bp.xz=turnBy(bp.xz-vec2(0.,n.x),a)+vec2(0.,n.x);bn.xz=turnBy(bn.xz,a);bp.z+=bob*w;}
   float p=iC.z,wd=uStep.w*sin(iB.x*6.28318)*iB.y*still;/* the body: pitch round the hip, a waddle, low when it rests */
   bp.zy=turnBy(bp.zy-uHip.zy,p)+uHip.zy;bn.zy=turnBy(bn.zy,p);bp.xy=turnBy(bp.xy,wd);bn.xy=turnBy(bn.xy,wd);bp.y-=iD.w*uHip.y*.5;}
  {float r=iC.w*wide;vec2 m=vec2(0.,uBody.x);bp.xy=turnBy(bp.xy-m,r)+m;bn.xy=turnBy(bn.xy,r);}
 }else{/* a crab: iB.x steps, iB.y stepping, iC.x claws up, iC.y jaw, iC.z eyes in, iC.w the way it goes (+1 / -1), iD.w low */
  float t=aPart.y;bp.y-=iD.w*.045*(1.-step(10.5,part)*step(part,11.5)*t);bp.y+=sin(uNow*2.1+iA.x*5.)*.003*(1.-t);
  if(part>10.5&&part<11.5){float ph=fract(iB.x+aPart.w*.5+(aPart.z>0.?0.:.5)),q=max(0.,ph-.5)*2.,h=uStep.x*.25;bp.x+=t*iC.w*(ph<.5?h*(1.-4.*ph):h*(2.*smoothstep(0.,1.,q)-1.));bp.y+=t*sin(3.14159*q)*step(.5,ph)*uStep.y*iB.y;}
  if(part>11.5&&part<12.5){float s=aPart.z,up=iC.x*(.75+.25*sin(uNow*5.+s*1.4))*smoothstep(0.,.5,t);vec2 e=vec2(.10,.09);if(t>.9){vec2 c=vec2(.165,.112);bp.zy=turnBy(bp.zy-c,(aPart.w>.5?1.:-1.)*(.10+.30*iC.y))+c;}bp.zy=turnBy(bp.zy-e,up*1.15)+e;bn.zy=turnBy(bn.zy,up*1.15);}
  if(part>12.5){bp.y-=iC.z*.05;}
 }
 bp*=sz;bp.xz=turnBy(bp.xz,-iA.w);bn.xz=turnBy(bn.xz,-iA.w);bp+=iA.xyz;}
vec3 objectNormal=bn;
#ifdef USE_TANGENT
vec3 objectTangent=vec3(1.,0.,0.);
#endif`;
const PIXEL=`float keep=1.;vec3 own=vTint;
if(vPix.z>3.5&&vPix.z<4.5){float r=length(vPix.xy);if(r>1.)discard;if(vMore.x>=2.){float g=fract(uNow*.45+vMore.x*.37);keep=(smoothstep(.09,.0,abs(r-(.34+g*.6)))*(1.-g)*.55+smoothstep(.5,.2,r)*.22);own=vec3(.86,.96,.98);}else{float s=1.-r;keep=vMore.x*smoothstep(0.,.55,s);own=uDusk;}if(keep<.01)discard;}
else if(vPix.z>2.5&&vPix.z<3.5){float r=length(vPix.xy);if(r>1.)discard;own=r<.62?vec3(.02,.018,.03):uIris;if(length(vPix.xy-vec2(.22,.26))<.2)own=vec3(.9);}
else if(vPix.z>1.5&&vPix.z<2.5){float f=abs(dot(normalize(vNormal),normalize(vViewPosition)));own=mix(own,mix(vSheenA,vSheenB,smoothstep(.45,.95,f+.25*sin(vPix.y*9.))),smoothstep(.04,.22,vPix.y)*(1.-smoothstep(.72,.95,vPix.y))*uGloss);if(uRing[int(vPix.w+.5)]>.5&&abs(vPix.y-.62)<.13)own=vec3(.93,.92,.88);}
else if(vPix.z>.5&&vPix.z<1.5){float s=vPix.x,c=vPix.y;own=mix(own,vBarPaint,uWing.x*(1.-smoothstep(.55,.62,s))*(smoothstep(.055,.035,abs(c-.60))+smoothstep(.055,.035,abs(c-.88))));own=mix(own,vTipPaint,smoothstep(uWing.y-.03,uWing.y+.03,s+.10*(c-.5)));own*=1.-.10*step(.5,fract(s*9.))*step(.35,s)*vMore.y;}
else if(vPix.z>4.5)own=mix(own,vBarPaint,uWing.x*smoothstep(.70,.76,vPix.x));
diffuseColor.rgb=own;diffuseColor.a*=keep;`;
const SUN=new T.Color('#5f5a9c');
export function animalMaterial(u:AnimalUniforms,s:Partial<BirdSpec>&{step:number;lift:number;shadow:number},look:Look){const pal=new Float32Array(180),c=new T.Color();look.paint.forEach((l,k)=>l.forEach((h,i)=>{c.set(h);pal.set([c.r,c.g,c.b],(k*12+i)*3);}));
 const m=new T.MeshLambertMaterial({side:T.DoubleSide,transparent:true,forceSinglePass:true});m.name='animals';
 /* what is drawn over the picture leaves the picture's own alpha alone (comicLook.ts comicKeepTargetAlpha) */m.blending=T.CustomBlending;m.blendEquation=T.AddEquation;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;
 m.onBeforeCompile=p=>{Object.assign(p.uniforms,u,{uPal:{value:pal},uStep:{value:new T.Vector4(s.step,s.lift,s.bob??0,s.waddle??0)},uBody:{value:new T.Vector4(s.neck?.[0]??0,s.neck?.[1]??0,s.wing?.at[0]??0,s.wing?.at[1]??0)},uHip:{value:new T.Vector3(s.leg?.x??0,s.leg?.hip??0,s.leg?.z??0)},uShadow:{value:s.shadow},
   uDusk:{value:SUN},uIris:{value:new T.Color(look.eye)},uGloss:{value:look.ring?.length?1:0},uRing:{value:new Float32Array([0,1,2,3,4].map(i=>look.ring?.[i]??0))},uWing:{value:new T.Vector2(look.bars,look.tip)}});
  p.vertexShader=p.vertexShader.replace('#include <common>','#include <common>\n'+VERT+'\nvarying vec3 vBarPaint,vTipPaint;').replace('#include <beginnormal_vertex>',MOVE+'\nvBarPaint=uPal[kind+7];vTipPaint=uPal[kind+8];').replace('#include <begin_vertex>','vec3 transformed=bp;');
  p.fragmentShader=p.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNow,uGloss;uniform vec3 uDusk,uIris;uniform float uRing[5];uniform vec2 uWing;varying vec4 vPix;varying vec3 vTint,vSheenA,vSheenB,vBarPaint,vTipPaint;varying vec2 vMore;').replace('#include <map_fragment>',PIXEL)
   /* a shadow is not lit */.replace('#include <opaque_fragment>','if(vPix.z>3.5&&vPix.z<4.5)outgoingLight=diffuseColor.rgb*(vMore.x>=2.?min(vec3(1.),reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02))+.25):vec3(1.));\n#include <opaque_fragment>');};
 m.customProgramCacheKey=()=>'animals-1';return m;}
