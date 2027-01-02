// THE SEA CAVE'S ROCK BELOW (?shore=1&cave=1; Jan 2 2027): pool, tunnels, caverns and the mouth in the north shore as ONE closed skin, in the big sea's own scene (local metres, y = 0 the water line).
// Made, not loaded: the plan (cavePlan.ts) says where there is water, a little more of it is taken away in beds and blocks (always outward: nothing ever stands where one may swim), and a skin is laid between water and rock on a grid of CELL
// metres ("surface nets"). So every place where ways meet is joined by itself and no gap can be left between two pieces: they are cut out of the same skin and keep its corners and its light.
// At the mouth the sea counts as water too: the skin runs out of the tunnel, round over a lip of worn stone and back behind the cliff's wall (lib/under/westWall.ts), which is cut open there (`cutWall`).
// Light: none of three's lamps. What falls in through the pool and the mouth, and each cavern's own colour, is worked out once at the corners (with the rock in the way) and painted.
import * as T from 'three';
import {LAYERS} from '../town/shoreWest/look';
import {ORIGIN} from '../under/stretch';
import {FINISH,SAND_GLSL,WATER_GLSL,type WaterUniforms} from '../under/water';
import {createLight,DAY} from './caveLight';
import {pastMouth} from './cavePlan';
import {PILLARS,poolToward,poolWiden,widen} from './shape';
import type {Rock} from './caveSea';
import type {CaveNode,CavePlan,NodeId} from './types';
export const CELL=1.25;
/** The phase of the beds in the cliff round the mouth (westWall.data.ts): inside they run on at the same heights. */
export const PHASE=-.1;
const sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const dice=(a:number,b:number,c:number)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s);};
const noise=(x:number,y:number,z:number)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=sm(0,1,x-i),v=sm(0,1,y-j),w=sm(0,1,z-k),m=(a:number,b:number,t:number)=>a+(b-a)*t;return m(m(m(dice(i,j,k),dice(i+1,j,k),u),m(dice(i,j+1,k),dice(i+1,j+1,k),u),v),m(m(dice(i,j,k+1),dice(i+1,j,k+1),u),m(dice(i,j+1,k+1),dice(i+1,j+1,k+1),u),v),w);};
/** How far the stone is worn back behind the plan's wall (m, .2 to 1): beds that stand out and lie back, and blocks. */
const worn=(x:number,y:number,z:number)=>{const q=(y+3.4*noise(x*.13,3+y*.05,z*.13)+.10*x-.07*z)/3.7,f=q-Math.floor(q);return .30+.34*(f<.70?f/.70:(1-f)/.30)+.42*noise(x*.31+7,y*.42,z*.31);};
/** Whole pieces have broken out of the walls and the roofs (m, always outward): niches, ledges under them, roofs that go up on one side only. So no way in is a round hole. */
const broken=(x:number,y:number,z:number)=>{const a=noise(x*.19+3,y*.24+1,z*.19),b=noise(x*.43,y*.37+5,z*.43+9);return 2.3*sm(.50,.74,a+.16*(b-.5))+.55*sm(.55,.80,b);};
/** The seven pieces that come and go: which ways each holds. */
export const PARTS:readonly (readonly string[])[]=[['P-T1','P-K','K-G'],['T1-A','A-T2'],['A-L1','L1-L'],['T2-B','B-T3','B-S'],['T3-C','C-T4'],['T4-D','D-T5'],['T5-G','G-E','E-O']];
type Way={a:CaveNode;b:CaveNode;dx:number;dz:number;n:number;part:number};
export type Skin={p:Float32Array;n:Float32Array;light:Uint8Array;hue:Uint8Array;/** the sun's share of its light; how hollow it lies */day:Uint8Array;h:Float32Array;/** corners of each part's triangles */parts:Uint32Array[]};
export type CaveShape=ReturnType<typeof caveShape>;
/** Pure: where there is water. Island metres. */
export function caveShape(plan:CavePlan,rock:Rock){
 const N=plan.nodes,{P,L,E}=N,ways:Way[]=plan.edges.map(([a,b])=>{const A=N[a],B=N[b],dx=B.x-A.x,dz=B.z-A.z;return{a:A,b:B,dx,dz,n:dx*dx+dz*dz,part:Math.max(0,PARTS.findIndex(p=>p.includes(a+'-'+b)))};}),o=plan.nodes.O,ol=Math.hypot(o.x-E.x,o.z-E.z),sx=(o.x-E.x)/ol,sz=(o.z-E.z)/ol;
 const w2={x:0,z:0},/** metres inside the cliffs' land (below 0 = out at sea; exact to 6 m out) */inland=(x:number,z:number)=>{w2.x=x;w2.z=z;return rock(w2,6)?Math.hypot(w2.x-x,w2.z-z)-6:-6;};
 const c={d:0,top:0,bot:0,part:0};
 /** The column at (x, z), walls worn back by `off`: metres inside the nearest wall (below 0 = in the rock), its roof and its floor. */
 const column=(x:number,z:number,off:number)=>{c.d=-99;c.top=-99;c.bot=99;let best=-99,low=99;const round=poolWiden(x,z,P.half),more=round===0?widen(x,z):round,lift=Math.max(0,more)*.8;for(const e of ways){let t=((x-e.a.x)*e.dx+(z-e.a.z)*e.dz)/e.n;t=t<0?0:t>1?1:t;const s=t*t*(3-2*t),d=Math.hypot(x-e.a.x-e.dx*t,z-e.a.z-e.dz*t),half=e.a.half+(e.b.half-e.a.half)*s+more+off,k=d/half;if(half-d>c.d)c.d=half-d;if(half-d>best){best=half-d;c.part=e.part;}if(k>=1.25)continue;const q=Math.min(k,.9995),f=e.a.floor+(e.b.floor-e.a.floor)*s,r=e.a.roof+(e.b.roof-e.a.roof)*s+lift,b=f+1.2*q*q*q*q,/* however far a wall has broken out, the deeper floor of the next room does not reach in under this one */k1=off>1.1?d/(half-off+1.1):k;c.top=Math.max(c.top,f+(r-f)*Math.pow(1-Math.pow(q,2.5),.42));low=Math.min(low,b);if(k1<1.25)c.bot=Math.min(c.bot,b);}if(c.bot>98)c.bot=low;
  const p=Math.hypot(x-P.x,z-P.z)/(poolToward(x,z)+off);if(p<1)c.top=Math.max(c.top,2.4*Math.pow(1-Math.pow(p,2.5),.42)+.2);if(Math.hypot(x-L.x,z-L.z)<L.half-.3+(z>L.z-1?off+.3:0)&&z>L.z-3.2)c.bot=Math.max(c.bot,plan.floorAt(L.x,Math.min(z,L.z+L.half-.2)));return c;};
 /** What has broken out here: neither at the mouth, nor where a top of water meets the walls. */
 const out_=(x:number,y:number,z:number)=>{const calm=y>-1?0:sm(5.5,8.5,Math.hypot(x-L.x,z-L.z))*sm(11,14,Math.hypot(x-E.x,z-E.z))*sm(-1,-2.2,y);return calm>0?broken(x,y,z)*calm:0;};
 /** Above 0 = water. */
 /** Where a way opens into a cavern a crack has eaten on from it, upward to one side, and a hollow low on the other: each its own. Metres, outward. */
 const CLEFTS=([['T1','A',.9,2.9],['T2','A',2.1,-.3],['T2','B',.7,3.3],['T3','B',2.3,.2],['T3','C',1.1,2.7],['T4','C',2.0,.3],['T4','D',.8,3.0],['T5','D',1.9,-.2],['L1','A',1.2,2.8]] as const).map(([a,b,up,low])=>{const n=N[a],m=N[b],X=m.x-n.x,Z=m.z-n.z,l=Math.hypot(X,Z);return{n,x:X/l,z:Z/l,from:Math.max(0,l-m.half-5.5),to:l-m.half+5,up,low};});
 const cleft=(x:number,y:number,z:number)=>{let m=0;for(const c of CLEFTS){const X=x-c.n.x,Z=z-c.n.z,t=X*c.x+Z*c.z;if(t<c.from-2||t>c.to)continue;const s=X*c.z-Z*c.x;if(s*s>49)continue;const a=Math.atan2(y-(c.n.floor+c.n.roof)/2,s),q=(e:number,w:number)=>{let d=a-e;if(d>Math.PI)d-=6.2832;if(d<-Math.PI)d+=6.2832;return Math.exp(-d*d/w);};m=Math.max(m,(2.5*q(c.up,.07)+1.5*q(c.low,.10))*sm(c.from-2,c.from+1.5,t)*sm(c.to,c.to-3,t));}return m;};
 const space=(x:number,y:number,z:number,mouth:boolean,land:number)=>{const w=worn(x,y,z),big=Math.min(3.4,out_(x,y,z)+cleft(x,y,z));column(x,z,w+big);/* the columns: as wide as the plan says at foot and head, worn thin and uneven between */let post=99;for(const [X,Z,R] of PILLARS){const d=Math.hypot(x-X,z-Z);if(d>6)continue;const t=Math.max(-1,Math.min(1,(y-c.bot)/Math.max(1,c.top-c.bot)*2-1+.25*(noise(x*.5,y*.3,z*.5)-.5)));post=Math.min(post,d-Math.max(1.0,R*(.66+.46*t*t+.16*(w-.5))));}const roofs=.4+.7*noise(x*.27,11,z*.27)+.62*big,s=Math.min(post,c.d,c.top+(c.top<90?roofs:0)-y,y-c.bot+.05+.12*sm(9,6,Math.hypot(x-L.x,z-L.z))+.3*noise(x*.4,5,z*.4));if(!mouth)return s;
  const r=ring(x,y,z),out=(2.1*(1-sm(.5,3.2,r))+.55*(w-.5))*sm(-.5,-1.7,y)-.85*sm(2.1,3.4,r)-1.1*sm(-1.4,-.4,y);return Math.max(s,-(land+out));};
 /** Metres from the mouth's channel, beside or over or under it. */
 const ring=(x:number,y:number,z:number)=>{column(x,z,.3);return Math.max(0,-c.d,y-Math.max(E.roof,Math.min(c.top,0)),Math.min(E.floor,c.bot)-y)+Math.max(0,pastMouth(x,z)-2.2)*.9;};
 /** The floor as it is drawn (a hand under the plan's, which nobody sinks through): for those who stand on it. NaN beside the cave. */
 const bed=(x:number,z:number)=>{const f=plan.floorAt(x,z);if(f!==f)return NaN;return column(x,z,worn(x,f,z)+out_(x,f,z)).bot-.05-.3*noise(x*.4,5,z*.4);};
 return{plan,ways,column,space,bed,ring,inland,worn,sea:{x:sx,z:sz},/** Is this (island x, z; y) open, where the cliff's wall stood? */open(x:number,y:number,z:number){if(Math.hypot(x-E.x,z-E.z)>9)return false;column(x,z,.55);return c.d>0&&y<c.top+.5&&y>c.bot-1.4;}};}
/** The crust that grows on the rock of a cavern: colour, how much of the stone it covers. */
const CRUST:Partial<Record<NodeId,readonly (readonly [number,number,number])[]>>={P:[[.20,.44,.50],[.27,.36,.48]],A:[[.50,.80,.78],[.34,.62,.72]],B:[[.18,.24,.40],[.12,.30,.34]],C:[[.80,.22,.40],[.90,.46,.18],[.46,.24,.74]],D:[[.66,.76,.82],[.44,.58,.70]],S:[[.22,.26,.46]],G:[[.34,.62,.50]]};
/** Makes the skin, a few columns at a time. */
export function* skin(shape:CaveShape,cell=CELL):Generator<void,Skin>{const {plan}=shape,N=plan.nodes,E=N.E,X0=-447.5,Z0=-262,Y0=-19,nx=Math.ceil(113/cell),nz=Math.ceil(124/cell),ny=Math.ceil(26.5/cell),W=nx+1,H=ny+1,F=new Float32Array(W*H*(nz+1)).fill(-1),at=(i:number,j:number,k:number)=>(k*W+i)*H+j;
 const tall=new Uint8Array(W*(nz+1));for(let k=0;k<=nz;k++){for(let i=0;i<=nx;i++){const x=X0+i*cell,z=Z0+k*cell,c=shape.column(x,z,0),mouth=Math.hypot(x-E.x,z-E.z)<10.5;if(c.d<-6&&!mouth)continue;tall[k*W+i]=1;const land=mouth?shape.inland(x,z):0;if(i%(mouth?4:24)===3)yield;for(let j=0;j<=ny;j++)F[at(i,j,k)]=shape.space(x,Y0+j*cell,z,mouth,land);}yield;}
 // one corner in every cell the skin goes through
 const V=new Int32Array(F.length).fill(-1),P:number[]=[],own:number[]=[];for(let k=0;k<nz;k++){for(let i=0;i<nx;i++){if(!(tall[k*W+i]&&tall[k*W+i+1]&&tall[(k+1)*W+i]&&tall[(k+1)*W+i+1]))continue;for(let j=0;j<ny;j++){let n=0,x=0,y=0,z=0;const a=(u:number,v:number,w:number)=>F[at(i+u,j+v,k+w)];for(let u=0;u<2;u++)for(let v=0;v<2;v++){let p=a(0,u,v),q=a(1,u,v);if(p>0!==q>0){x+=p/(p-q);y+=u;z+=v;n++;}p=a(u,0,v);q=a(u,1,v);if(p>0!==q>0){x+=u;y+=p/(p-q);z+=v;n++;}p=a(u,v,0);q=a(u,v,1);if(p>0!==q>0){x+=u;y+=v;z+=p/(p-q);n++;}}
   if(!n)continue;V[at(i,j,k)]=P.length/3;const px=X0+(i+x/n)*cell,pz=Z0+(k+z/n)*cell;P.push(px,Y0+(j+y/n)*cell,pz);own.push(shape.column(px,pz,0).part);}}yield;}
 // and a face across every line of the grid that goes from water into rock, seen from the water
 const tri:number[][]=PARTS.map(()=>[]),face=(a:number,b:number,c:number,d:number,turn:boolean)=>{if(a<0||b<0||c<0||d<0)return;const mx=(P[a*3]+P[c*3])/2,my=(P[a*3+1]+P[c*3+1])/2,mz=(P[a*3+2]+P[c*3+2])/2;const far=Math.hypot(mx-E.x,mz-E.z);if(far<13&&(my>.3||shape.ring(mx,my,mz)>3.9)||far<20&&pastMouth(mx,mz)>1&&shape.inland(mx,mz)<-3.4)return;const t=tri[Math.min(own[a],own[c])];if(turn)t.push(a,b,c,a,c,d);else t.push(a,c,b,a,d,c);};
 for(let k=1;k<nz;k++){for(let i=1;i<nx;i++){if(!tall[k*W+i])continue;if(i%(k<32?5:30)===4)yield;for(let j=1;j<ny;j++){const o=F[at(i,j,k)]>0;if(i<nx&&tall[k*W+i+1]&&F[at(i+1,j,k)]>0!==o)face(V[at(i,j,k)],V[at(i,j-1,k)],V[at(i,j-1,k-1)],V[at(i,j,k-1)],!o);if(F[at(i,j+1,k)]>0!==o)face(V[at(i,j,k)],V[at(i,j,k-1)],V[at(i-1,j,k-1)],V[at(i-1,j,k)],!o);if(tall[(k+1)*W+i]&&F[at(i,j,k+1)]>0!==o)face(V[at(i,j,k)],V[at(i-1,j,k)],V[at(i-1,j-1,k)],V[at(i,j-1,k)],!o);}}yield;}
 const n=P.length/3,nor=new Float32Array(n*3);for(const t of tri)for(let q=0;q<t.length;q+=3){const a=t[q]*3,b=t[q+1]*3,c=t[q+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],X=uy*vz-uz*vy,Y=uz*vx-ux*vz,Z=ux*vy-uy*vx;for(const e of [a,b,c]){nor[e]+=X;nor[e+1]+=Y;nor[e+2]+=Z;}if(q%3000===2997)yield;}yield;
 const light=new Uint8Array(n*4),hue=new Uint8Array(n*4),day=new Uint8Array(n*4),h=new Float32Array(n),shine=createLight(plan,shape.column),rooms=(Object.keys(CRUST) as NodeId[]).map(id=>({n:N[id],c:CRUST[id]!}));yield;
 for(let v=0;v<n;v++){const o=v*3,l=Math.hypot(nor[o],nor[o+1],nor[o+2])||1;nor[o]/=l;nor[o+1]/=l;nor[o+2]/=l;const x=P[o],y=P[o+1],z=P[o+2],ax=nor[o],ay=nor[o+1],az=nor[o+2],q=shine(x+ax*.7,y+ay*.7,z+az*.7,ax,ay,az),up=.5-.5*ay;
  /* in the hollows between the blocks it is darker; a face that looks down takes the shade of the roof */const ao=1.16-.55*sm(.35,.95,shape.worn(x,y,z)),s=(c:number,i:number)=>Math.round(255*Math.sqrt(Math.min(1,(c+(q.low[i]+(q.high[i]-q.low[i])*up)*(.72+.28*ay))*ao/2)));light.set([s(q.r,0),s(q.g,1),s(q.b,2),0],v*4);day[v*4]=Math.round(255*Math.min(1,q.day));day[v*4+1]=Math.round(255*Math.min(1,ao/1.2));
  const u=pastMouth(x,z),mouth=Math.hypot(x-E.x,z-E.z);light[v*4+3]=Math.round(255*(mouth<12?sm(-4.5,1.4,u)*(.35+.65*sm(2.5,-1,shape.inland(x,z))):0));
  let k=0,cr=0,cg=0,cb=0;for(const m of rooms){const w=sm(m.n.half+5,m.n.half-3,Math.hypot(x-m.n.x,z-m.n.z));if(w<=k)continue;k=w;const t=noise(x*.33+3,y*.33,z*.33)*m.c.length*.999,i=Math.floor(t),e=m.c[i];cr=e[0];cg=e[1];cb=e[2];}hue.set([cr*255,cg*255,cb*255,k*255*(.35+.65*noise(x*.5,y*.5+9,z*.5))],v*4);
  const f=shape.column(x,z,1.2).bot;h[v]=y-(f>90?-20:f);if(v%16===15)yield;}
 yield;const p=new Float32Array(P.length);for(let v=0;v<n;v++){p[v*3]=P[v*3]-ORIGIN.x;p[v*3+1]=P[v*3+1];p[v*3+2]=P[v*3+2]-ORIGIN.z;}
 yield;const parts:Uint32Array[]=[];for(const t of tri){const a=new Uint32Array(t.length);for(let q=0;q<a.length;q++)a[q]=t[q];parts.push(a);yield;}
 return{p,n:nor,light,hue,day,h,parts};}
/** All of it at once (tests). */
export const skinNow=(s:CaveShape,cell?:number)=>{const w=skin(s,cell);let r=w.next();while(!r.done)r=w.next();return r.value;};
export {cutWall} from './mouthRim';
/** The stone of the cave, for everything in it that is rock (`n` = its normal, `lie` = how flat it lies, `ra`, `rb` = two looks at the painted clouds and grain, `a` = how much it is still the cliff outside): pale and quiet inside, so that the light can colour it; its beds go under in
 *  broad strokes of the brush; at the mouth it is the cliff's own rock (shoreWest/look.ts LAYERS) and the one runs over into the other. Leaves `c`, `led` (an edge that stands out), `br` (the stroke). */
export const STONE=`float lie=smoothstep(.55,.8,abs(n.y));
vec4 ra=mix(texture2D(uTex,vec2((g.x+g.z)*.075,g.y*.05)),texture2D(uTex,g.xz*.075),lie),rb=mix(texture2D(uTex,vec2((g.x-g.z)*.21,g.y*.13)+.37),texture2D(uTex,g.zx*.17+.37),lie);${''/* clouds and grain only: the picture's third channel is the sand's ripples, and on rock they drew a map of contour lines */}{float cloud=rb.g,grain=rb.a;ra.ba=vec2(.5)+vec2(.65,.8)*(vec2(ra.g,cloud)-.5);rb.ba=vec2(.5)+vec2(.8,.7)*(vec2(grain,cloud)-.5);}vec2 gq=mix(vec2((g.x+g.z)*.61,g.y*.55),g.xz*.58,step(.5,lie));
float br=mix(texture2D(uTex,vec2((g.x*.8+g.z*.6)*.031,g.y*.070+.06*ra.g)+.61).g,texture2D(uTex,g.xz*.045+.61).g,lie)-.5;
${LAYERS('g',PHASE.toFixed(1)).replaceAll('uRock,gq).b','uTex,gq).a').replaceAll('uRock','uTex')}float led=smoothstep(.62,.96,f)-.95*(1.-smoothstep(.02,.24,f))+.5*(smoothstep(.6,1.,f2)-1.+smoothstep(0.,.22,f2))*step(.45,g2)*(1.-smoothstep(.06,.24,abs(n.y)));led*=1.-smoothstep(.14,.46,abs(n.y));
{float lu=mix(dot(c,vec3(.3,.55,.15)),.36,.35+.62*smoothstep(.08,.34,abs(n.y)));vec3 in_=vec3(.43,.43,.46)*(.66+.34*lu/.36)*(1.+.95*br)*(1.+.19*led);c=c*(1.+.22*led)*(1.-.30*(1.-smoothstep(.1,1.5,cr)));c=mix(in_,max(vec3(0.),mix(vec3(dot(c,vec3(.33))),c,1.1))*vec3(1.12,.97,.93),a);}
`;
/** As laid on with a brush: the light in a few steps, their edges soft and uneven (the hall's own way, rockLook.ts). */
export const STROKES=`float lu_=max(dot(l,vec3(.3,.5,.2)),.004),g_=log2(lu_)*1.15+.55*br+.25*(rb.g-.5),q_=floor(g_)+smoothstep(.26,.74,fract(g_));l*=exp2((q_-g_)/1.15*.55);`;
/** One paint for all of it: lit by what its corners were given (the day's share of it goes with the hour: uDay), and out at the lip by the sea's own sun. */
export function rockMaterial(U:WaterUniforms,rays:number){return new T.ShaderMaterial({uniforms:{...U,uDay:DAY},vertexShader:/* glsl */`attribute vec4 aLight,aHue,aDay;attribute float aH;uniform vec3 uDay;varying vec3 vP,vN;varying vec4 vL,vH;varying vec2 vUp;void main(){vP=position;vN=normal;vL=vec4(aLight.rgb*aLight.rgb*2.*mix(vec3(1.),uDay,aDay.x),aLight.a);vH=aHue;vUp=vec2(aH,aDay.x);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:WATER_GLSL(rays)+SAND_GLSL+/* glsl */`varying vec3 vP,vN;varying vec4 vL,vH;varying vec2 vUp;void main(){vec3 g=vP+vec3(${ORIGIN.x}.,0.,${ORIGIN.z}.),n=normalize(vN);float a=vL.a;
${STONE}float grow=vH.a*smoothstep(.34,.60,ra.g+.35*(rb.b-.5));c=mix(c,vH.rgb*(.62+.50*rb.b+.4*br),.80*grow);
float deep=-g.y,sd=vUp.x+.25*(1.-n.y)-.16-.9*(ra.g-.5)-.5*(rb.g-.5),bed=(1.-smoothstep(-.12,.16,sd))*smoothstep(.42,.70,normalize(vN).y);c=mix(c,sandTone(deep,1.)*vec3(.62,.58,.54)*(.86+.14*rb.b+.16*texture2D(uTex,g.xz*.34).b+.5*br)*mix(vec3(1.),vH.rgb/dot(vH.rgb+.001,vec3(.3,.5,.2)),.50*vH.a),bed);
n=normalize(mix(n,normalize(cross(dFdx(vP),dFdy(vP))),.35));n=normalize(n+vec3(rb.b-.5,(ra.b-.5)*.8+1.1*led*(1.-bed),rb.g-.5)*.45);
/* the painted light, as with a brush; where it is the day's the water throws its net into it; and a little that goes with the swimmer: nobody is ever in the black */
vec3 l=vL.rgb*(.84+.36*dot(n,normalize(vN))+.14*n.y);if(vUp.y>.06&&a<.9){vec2 q=g.xz+g.y*vec2(-.52,.36)+.5*n.xz;float t=uTime,w=texture2D(uTex,q*.13+t*vec2(.008,.005)).r*texture2D(uTex,q.yx*.105+.37-t*vec2(.006,.008)).r;l*=1.+vUp.y*(min(w*7.5,2.2)-.55)*(.16+.34*max(n.y,0.)+.5*smoothstep(.5,1.5,dot(vL.rgb,vec3(.34))));}
${STROKES}
vec3 b=vec3(0.);if(a>.02)b=lightUp(c,n,vP,.62+.38*clamp(f*1.6,0.,1.));float e=distance(vP,uDiver);l+=mix(uBelow,uAbove,.5+.5*n.y)*.16+(uAhead*.5+vec3(.10,.15,.17))*exp(-e*e*.045);
vec3 k=c*l;{float y=dot(k,vec3(.3,.55,.15));k=max(vec3(0.),mix(vec3(y),k,1.22));}k=mix(k,b,a*a);gl_FragColor=vec4(inWater(k,vP),1.);${FINISH}}`});}
/** The pieces as meshes; `corners` are shared, each piece has its own list of faces. */
export const rockMeshes=(s:Skin,material:T.Material)=>s.parts.map((_,k)=>rockMesh(s,material,k));
export function rockMesh(s:Skin,material:T.Material,k:number){const t=s.parts[k];/* only the corners this piece uses */const to=new Map<number,number>(),from:number[]=[],I=new Uint16Array(t.length);for(let q=0;q<t.length;q++){let v=to.get(t[q]);if(v===undefined){v=from.length;to.set(t[q],v);from.push(t[q]);}I[q]=v;}
 const pick=<A extends Float32Array|Uint8Array>(a:A,n:number):A=>{const o=new (a.constructor as new(n:number)=>A)(from.length*n);from.forEach((v,i)=>{for(let q=0;q<n;q++)o[i*n+q]=a[v*n+q];});return o;},g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pick(s.p,3),3));g.setAttribute('normal',new T.BufferAttribute(Int8Array.from(pick(s.n,3),v=>Math.round(v*127)),3,true));g.setAttribute('aLight',new T.BufferAttribute(pick(s.light,4),4,true));g.setAttribute('aDay',new T.BufferAttribute(pick(s.day,4),4,true));g.setAttribute('aHue',new T.BufferAttribute(pick(s.hue,4),4,true));g.setAttribute('aH',new T.BufferAttribute(pick(s.h,1),1));g.setIndex(new T.BufferAttribute(I,1));g.computeBoundingSphere();g.computeBoundingBox();
 const m=new T.Mesh(g,material);m.name='under-cave-'+k;m.matrixAutoUpdate=false;m.renderOrder=1;return m;}
/**
 * For the ISLAND's scene (lib/cave/mount.ts puts it there; island metres, y = w - .43): the mouth seen from above the water, a dark soft place with a breath of warm light in it. One draw, 24 triangles.
 */
export function mouthMark(plan:CavePlan){const E=plan.nodes.E,g=new T.CircleGeometry(1,24);g.rotateX(-Math.PI/2);const m=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 vQ;void main(){vQ=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vQ;void main(){float r=length(vQ),a=1.-smoothstep(.25,1.,r);vec3 c=mix(vec3(.010,.060,.085),vec3(.30,.20,.09),.55*(1.-smoothstep(0.,.42,length(vQ-vec2(-.1,.12)))));gl_FragColor=vec4(c,.72*a);\n#include <colorspace_fragment>\n}'}),e=new T.Mesh(g,m);
 e.name='cave-mouth-mark';const o=plan.nodes.O,l=Math.hypot(o.x-E.x,o.z-E.z);e.position.set(E.x+(o.x-E.x)/l*1.6,-2.2-.43,E.z+(o.z-E.z)/l*1.6);e.scale.set(3.2,1,2.3);e.rotation.y=Math.atan2(o.x-E.x,o.z-E.z);e.updateMatrix();e.matrixAutoUpdate=false;return e;}
