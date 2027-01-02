/** WHO LIVES IN THE SEA CAVE (lane C): the twelve kinds of caveFish.ts and caveFloor.ts, each at its place in the plan, and the ledges of the cliff's own rock that some of them sit on.
 *  Only the nearest four kinds are awake (moved and drawn), and none of them past what one can see round the bends. Local metres (as the underwater world: island minus ORIGIN; y = metres over the water line), for `frame` too. */
import * as T from 'three';
import {ORIGIN} from '../under/stretch';
import {FINISH,WATER_GLSL,type WaterUniforms} from '../under/water';
import {LAYERS} from '../town/shoreWest/look';
import {ahead,type Built,type Life,type Who} from '../under/life/kit';
import {FISH_MODELS,createCardinals,createCombJellies,createComets,createPineapples,createSoldiers,createSweepers,type CaveOptions} from './caveFish';
import {FLOOR_MODELS,createBanded,createBaskets,createClams,createCleaners,createEpaulettes,createSwells} from './caveFloor';
import type {CaveId} from './caveIds';
import {createLight,DAY,GOAL} from './caveLight';
import {wave} from './sheet';
import type {CavePlan,CaveWet,NodeId} from './types';
type Spot=[number,number,number,number];
/** A ledge: x, z (island), y of its top, half width, how far it stands out, yaw (the way out of the wall), how thick. */
type Shelf=readonly [number,number,number,number,number,number,number];
export type CaveAnimal={id:CaveId;name:string;life:Life;/** Where it is at home: x, z (local) in threes with y. */home:number[];awake:boolean;/** Times it was near enough to be seen well (the sea book asks). */near:number};
export type CaveLife=CaveWet&{all:CaveAnimal[];/** Somebody called up in the hall: the sweepers dart on. */call():void;/** Lane B's own floor, if it knows better (local x, z -> y). */floor(f:(x:number,z:number)=>number):void;shelves:readonly Shelf[]};
/** From the middle of a cavern along `a` at height y: the last place inside (island). */
function wall(plan:CavePlan,id:NodeId,a:number,y:number){const n=plan.nodes[id],s=Math.sin(a),c=Math.cos(a);let r=0;for(let d=.3;d<n.half+3;d+=.15){const x=n.x+s*d,z=n.z+c*d;if(!(plan.q(x,z)<.97)||y<plan.floorAt(x,z)+.1||y>plan.roofAt(x,z)-.1)break;r=d;}return {x:n.x+s*r,z:n.z+c*r,r};}
/** Directions of a cavern's walls where no way leads on, the widest gap first. */
function gaps(plan:CavePlan,id:NodeId){const n=plan.nodes[id],w=plan.edges.filter(e=>e.includes(id)).map(e=>plan.nodes[e[0]===id?e[1]:e[0]]).map(o=>Math.atan2(o.x-n.x,o.z-n.z)).sort((a,b)=>a-b);return w.map((a,i)=>{const b=i+1<w.length?w[i+1]:w[0]+Math.PI*2;return {at:(a+b)/2,wide:b-a};}).sort((a,b)=>b.wide-a.wide);}
/** How far out its edge stands there (C ahead, Q aside). */
const edge=(x:number,z:number,C:number,Q:number,h:number)=>.86+.30*wave(x+C*2.1,h*3,z+Q*2.1);
/** The ledges, one mesh: flat on top, worn round, their backs deep in the wall. */
function* shelfMesh(U:WaterUniforms,plan:CavePlan,S:readonly Shelf[],holes:readonly Spot[]):Generator<void,T.Mesh>{const P:number[]=[],I:number[]=[],M=13,R=[[.0,0],[.62,0],[.90,-.03],[1.,-.16],[.90,-.55],[.50,-1]];for(const [x,z,y,w,out,yaw,th] of S){const c0=P.length/3,s=Math.sin(yaw),c=Math.cos(yaw);R.forEach(([r,h],j)=>{for(let i=0;i<=M;i++){const a=i/M*Math.PI*2,C=Math.cos(a),Q=Math.sin(a),sq=1/Math.pow(Math.pow(Math.abs(C),3.2)+Math.pow(Math.abs(Q),3.2),1/3.2),n=edge(x,z,C,Q,h),L=Q*sq*r*w*n,F=C*sq*r*(C>0?out:1.5)*(C>0?n:1),H=y+h*th*(1.3-.3*C)+(r>.8?.05*wave(x+Q*5,1,z+C*5):.015*wave(x+Q*3,2,z+C*3));P.push(x+F*s+L*c-ORIGIN.x,H,z+F*c-L*s-ORIGIN.z);if(i<M&&j>0){const k=c0+j*(M+1)+i,u=k-M-1;I.push(u,k,k+1);if(j>1)I.push(u,k+1,u+1);}}});}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();g.computeBoundingSphere();yield;
 /* lit like the rock behind it (caveLight.ts) */{const o={d:0,top:0,bot:0},shine=createLight(plan,(x,z)=>{const q=plan.q(x,z);o.d=q<1?(1-q)*3+.1:-1;o.top=plan.roofAt(x,z);o.bot=plan.floorAt(x,z);return o;}),N=g.attributes.normal,L=new Uint8Array(P.length/3*4);yield;for(let i=0;i<P.length/3;i++){if(i%16===15)yield;const a=N.getX(i),b=N.getY(i),c=N.getZ(i),l=shine(P[i*3]+ORIGIN.x+a*.5,P[i*3+1]+b*.5,P[i*3+2]+ORIGIN.z+c*.5,a,b,c),up=.5-.5*b,s=(v:number,k:number)=>255*Math.sqrt(Math.min(1,(v+l.low[k]+(l.high[k]-l.low[k])*up)*.5));L.set([s(l.r,0),s(l.g,1),s(l.b,2),255*Math.min(1,l.day)],i*4);}g.setAttribute('aL',new T.BufferAttribute(L,4,true));}
 const m=new T.ShaderMaterial({uniforms:{...U,uDay:DAY},vertexShader:'attribute vec4 aL;uniform vec3 uDay;varying vec3 vP,vN,vL;void main(){vP=position;vN=normal;vL=aL.rgb*aL.rgb*2.*mix(vec3(1.),uDay,aL.a);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:WATER_GLSL(0)+/* glsl */`varying vec3 vP,vN,vL;void main(){vec3 g=vP+vec3(${ORIGIN.x}.,0.,${ORIGIN.z}.),n=normalize(vN);if(!gl_FrontFacing)n=-n;float lie=smoothstep(.55,.8,abs(n.y));
vec4 ra=mix(texture2D(uTex,vec2((g.x+g.z)*.075,g.y*.05)),texture2D(uTex,g.xz*.075),lie),rb=mix(texture2D(uTex,vec2((g.x-g.z)*.21,g.y*.13)+.37),texture2D(uTex,g.zx*.17+.37),lie);/* (.b of this picture is the sand's ripples: never on stone) */ra.ba=mix(vec2(.5),ra.ga,.65);rb.a=mix(.5,rb.g,.7);rb.b=rb.g;vec2 gq=mix(vec2((g.x+g.z)*.61,g.y*.55),g.xz*.58,step(.5,lie));
${LAYERS('g','-.1').replaceAll('uRock','uTex').replace('texture2D(uTex,gq).b','texture2D(uTex,gq).a')}c*=(1.+.18*smoothstep(.62,.96,f)*(1.-lie))*(1.-.3*(1.-smoothstep(.1,1.5,cr)));c=vec3(.36,.35,.38)*(.5+.5*dot(c,vec3(.3,.55,.15))/.36)*(1.+.9*(ra.g-.5));
n=normalize(mix(n,normalize(cross(dFdx(vP),dFdy(vP))),.4)+vec3(rb.g-.5,0.,ra.g-.5)*.5);float e=distance(vP,uDiver);vec3 l=vL*(.85+.3*n.y)+mix(uBelow,uAbove,.5+.5*n.y)*.16+(uAhead*.5+vec3(.10,.15,.17))*exp(-e*e*.045);${holes.map(h=>`{vec3 d=vP-vec3(${h[0].toFixed(3)},${h[1].toFixed(3)},${h[2].toFixed(3)});float r=length(d*vec3(1.,1.15,1.))+.10*(rb.g-.5);c*=mix(.03,1.,smoothstep(.20,.34,r));c*=1.+.35*smoothstep(.30,.36,r)*smoothstep(.46,.38,r);}`).join('')}gl_FragColor=vec4(inWater(c*l,vP),1.);${FINISH}}`});
 const mesh=new T.Mesh(g,m);mesh.name='cave-ledges';mesh.matrixAutoUpdate=false;return mesh;}
/** The shapes, made ahead a strip at a time (kit.ts ahead): `once` finds them ready. */
const MODELS:readonly (readonly [string,()=>Built])[]=[...FISH_MODELS,...FLOOR_MODELS];
/** How near one must come to have met it (the book's rule: seen well). */
const SEEN=7,SIGHT=24;
export function* makeCaveLife(U:WaterUniforms,plan:CavePlan,tier:0|1|2):Generator<void,CaveLife>{
 const N=plan.nodes,lx=(x:number)=>x-ORIGIN.x,lz=(z:number)=>z-ORIGIN.z,shelves:Shelf[]=[],holes:Spot[]=[],group=new T.Group(),all:CaveAnimal[]=[],Q={x:0,y:0,z:0};group.name='cave-life';
 let below=(x:number,z:number)=>plan.floorAt(x+ORIGIN.x,z+ORIGIN.z);const floor=(x:number,z:number)=>below(x,z);
 const hold=(p:{x:number;y:number;z:number},r:number)=>{Q.x=p.x+ORIGIN.x;Q.y=p.y;Q.z=p.z+ORIGIN.z;if(plan.keepIn(Q,r+.35)){p.x=Q.x-ORIGIN.x;p.y=Q.y;p.z=Q.z-ORIGIN.z;}};
 /** A ledge on the wall of a cavern and the places on it, in a row across (side, out). */
 const ledge=(id:NodeId,a:number,y:number,w:number,out:number,th:number,at:readonly (readonly [number,number])[]):Spot[]=>{const q=wall(plan,id,a,y),yaw=a+Math.PI,s=Math.sin(yaw),c=Math.cos(yaw);shelves.push([q.x,q.z,y,w,out,yaw,th]);return at.map(([u,v],i)=>[lx(q.x+v*s+u*c),y+.01,lz(q.z+v*c-u*s),yaw+.18*Math.sin(i*2.3)]);};
 /** A stone on a cavern's floor: r from the middle along a. */
 const stone=(id:NodeId,a:number,r:number,w:number,h:number):Spot=>{const n=N[id],x=n.x+Math.sin(a)*r,z=n.z+Math.cos(a)*r,y=plan.floorAt(x,z)+h;shelves.push([x,z,y,w,w,a+Math.PI,h+.9]);return [lx(x),y+.01,lz(z),a+Math.PI];};
 const add=(id:CaveId,name:string,life:Life,home:number[])=>{group.add(life.group);life.group.visible=false;all.push({id,name,life,home,awake:false,near:0});};
 const o=(more:Partial<CaveOptions>&Record<string,unknown>):CaveOptions=>({U,tier,floor,hold,...more}),mid=(id:NodeId,y:number)=>[lx(N[id].x),y,lz(N[id].z)] as [number,number,number],of=(s:Spot[]):number[]=>[s.reduce((v,q)=>v+q[0],0)/s.length,s.reduce((v,q)=>v+q[1],0)/s.length,s.reduce((v,q)=>v+q[2],0)/s.length],flat=(s:Spot[])=>s.flatMap(q=>q.slice(0,3));
 for(const [name,make] of MODELS)yield* ahead(name,make);
 // the Glass Hall: the sweepers' ring, the cleaners' ledge
 const sweep=createSweepers(o({at:mid('A',-7.4),rx:5.2,rz:4.4}));add('sweeper','Golden sweepers',sweep,mid('A',-7.4));yield;
 {const s=ledge('A',gaps(plan,'A')[0].at,-7.2,1.7,1.5,1.2,[[-1,.75],[-.5,1],[0,.7],[.5,1.02],[1,.72]]);add('cleaner-shrimp','Cleaner shrimps',createCleaners(o({spots:s})),of(s));}yield;
 // the Night Pitch: lamps by the wall, comb jellies over the middle
 {const g=gaps(plan,'B'),s:Spot[]=[];for(let i=0;i<6;i++){const w=wall(plan,'B',g[0].at+(i-2.5)*.17,-10.5),k=(w.r-1.9-.5*(i%2))/w.r;s.push([lx(N.B.x+(w.x-N.B.x)*k),-10.6+.9*Math.sin(i*2.4),lz(N.B.z+(w.z-N.B.z)*k),0]);}add('pineapplefish','Pineapplefish',createPineapples(o({spots:s})),of(s));yield;
  const j:Spot[]=[];for(let i=0;i<8;i++){const a=i*2.4,r=1.6+4.6*Math.sqrt((i+.5)/8);j.push([lx(N.B.x+Math.cos(a)*r),-9.4+1.9*Math.sin(i*1.7),lz(N.B.z+Math.sin(a)*r),0]);}add('comb-jelly','Comb jellies',createCombJellies(o({spots:j})),mid('B',-9.4));}yield;
 // the Garden of Arms: clams on a ledge, two pairs of shrimps, basket stars on their stones
 {const g=gaps(plan,'C'),a=g[0].at,c=ledge('C',a-.45,-8.6,2.1,1.3,1.1,[[-1.5,.55],[-1,.85],[-.5,.5],[0,.9],[.5,.5],[1,.85],[1.5,.55]]);add('disco-clam','Disco clams',createClams(o({spots:c})),of(c));yield;
  const b=[...ledge('C',a+.35,-9.4,1,1.1,1,[[-.3,.6],[.3,.6]]),...ledge('C',a+.80,-8.2,1,1.1,1,[[-.3,.6],[.3,.6]])];add('banded-shrimp','Banded shrimps',createBanded(o({spots:b})),[...of(b.slice(0,2)),...of(b.slice(2))]);yield;
  const s=[stone('C',a,3.9,.75,1.1),stone('C',a+2.0,4.2,.7,.8),stone('C',a-2.1,4.4,.8,1.3)];add('basket-star','Basket stars',createBaskets(o({spots:s})),flat(s));}yield;
 // the Silver Gate: the line under the roof, the comets' holes, cardinalfish here and in the way to it
 {const g=gaps(plan,'D'),a=g[0].at;const wallAt:[number,number,number]=[lx(GOAL.x-GOAL.ox*6.8),-7.5,lz(GOAL.z-GOAL.oz*6.8)];add('soldierfish','Soldierfish',createSoldiers(o({at:wallAt,spots:[[0,0,0,Math.atan2(GOAL.ox,-GOAL.oz)]]})),wallAt);yield;
  const k:Spot[]=[.5,-.55].map((u,i)=>{/* the hole is in its front, half a metre under the top */const s=ledge('D',a+u,-8.7-i*.5,1.1,1.15,1.5,[[0,0]])[0],S=shelves[shelves.length-1],f=1.15*.955*(.55*edge(S[0],S[1],1,0,-.16)+.45*edge(S[0],S[1],1,0,-.55));return [s[0]+Math.sin(s[3])*f,s[1]-.50,s[2]+Math.cos(s[3])*f,s[3]];});holes.push(...k);add('comet','Comets',createComets(o({spots:k})),flat(k));yield;
  const w=wall(plan,'D',a-1.25,-8.4),q=(w.r-2.1)/w.r,c:Spot[]=[[lx(N.D.x+(w.x-N.D.x)*q),-8.4,lz(N.D.z+(w.z-N.D.z)*q),0],[lx(N.T5.x),-7.2,lz(N.T5.z),0]];add('cardinalfish','Cardinalfish',createCardinals(o({spots:c})),[...c[0].slice(0,3),...c[1].slice(0,3)]);}yield;
 // the sleepers' chamber, and the walkers in the shallows of the Dressing Room
 {const a=gaps(plan,'S')[0].at,s:Spot[]=[[a-.5,3.5,a+1.9],[a+.6,3.5,a-1.3]].map(([b,r,y])=>{const x=N.S.x+Math.sin(b)*r,z=N.S.z+Math.cos(b)*r;return [lx(x),plan.floorAt(x,z),lz(z),y] as Spot;});add('swell-shark','Swell sharks',createSwells(o({spots:s})),of(s));}yield;
 {const at=(id:NodeId,dx:number,dz:number):Spot=>{const x=N[id].x+dx,z=N[id].z+dz;return [lx(x),plan.floorAt(x,z),lz(z),.6];},s=[at('L',-1.6,-4.4),at('L',1,-4.4)],walk=(x:number,z:number)=>{const X=x+ORIGIN.x,Z=z+ORIGIN.z,f=plan.floorAt(X,Z);return plan.q(X,Z)<.74&&f<-.5&&f>-5.9&&Z<N.L.z-3.7&&Z>N.L.z-5.3;};add('epaulette-shark','Epaulette sharks',createEpaulettes(o({spots:s,range:[2.2,2.4],walk})),flat(s));}yield;
 const ledges=yield* shelfMesh(U,plan,shelves,holes);group.add(ledges);yield;
 const who:Who={x:0,y:0,z:0,yaw:0},far=new Float64Array(all.length),answer={alone:false};
 return {group,all,shelves,call(){sweep.hear!(0);},floor(f){below=f;},
  frame(t,dt,me,eye){who.x=me.x;who.y=me.y;who.z=me.z;/* the nearest four; who is awake keeps its place a little longer */let most=0;for(let i=0;i<all.length;i++){const h=all[i].home;let d=1e9;for(let k=0;k<h.length;k+=3){const x=h[k]-eye.x,y=h[k+1]-eye.y,z=h[k+2]-eye.z,q=Math.sqrt(x*x+y*y+z*z);if(q<d)d=q;}far[i]=d-(all[i].awake?1.5:0);if(d<SIGHT+20)most++;}
   ledges.visible=most>0;for(let i=0;i<all.length;i++){const a=all[i];let before=0;for(let k=0;k<all.length;k++)if(far[k]<far[i]||far[k]===far[i]&&k<i)before++;const on=far[i]<SIGHT&&before<4;if(!on){if(a.awake){a.awake=false;a.life.group.visible=false;}continue;}a.awake=true;a.life.group.visible=true;a.life.update(t,dt,who);if(far[i]<SEEN)a.near+=dt;}
   return answer;},
  dispose(){for(const a of all)a.life.dispose();ledges.geometry.dispose();(ledges.material as T.Material).dispose();group.clear();}};}
