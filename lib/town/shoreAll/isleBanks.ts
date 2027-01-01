// The land under the raised road to Coral Cay and the green tops of its two islets (?shore=1). One lattice for both sides of the road: a row at every sample of its centre line (2 m),
// fourteen points across from the pavement to the sea. Sand and wet sand go into the island's own pieces (coralCayWorld.ts calls `sandStrips`, the bake holds them). The grass (one mesh)
// and the rock (in the plants' mesh, northGreen.ts) lie in the same lattice, so nothing overlaps and no crack opens; under both the sand runs on a little lower, for the far stand-ins.
import * as T from 'three';
import {CAUSEWAY,CAUSEWAY_PATH as P,SANDBARS,shoulderWidth,offsetPoint,causewayFrame,type RoadSide} from '../coralCay';
import type {tintGroundMesh as Tint} from '../../graphics/groundTint';
/** groundTint.ts lays its tint down in gate.ts as it loads, whichever of the two comes first; taken up here when the land is built. Imported here it (and westParkLayout.ts with the trails) ran BEFORE the raised town was handed over, and Gate A's trail kept its old line into the terrace's wall. This lazy chunk imports no island module that asks shore() as it loads (tests/shore-order.cjs). */
const tintGroundMesh:typeof Tint=(m,kind)=>{if(!TINT.f)throw new Error('isleBanks: no ground tint');return TINT.f(m,kind);};
import {TINT} from './gate';
import {INTERIOR_GRASS_COLOR} from '../shoreline';
import {bank,roadLift,islesLift,duneLift,wave,cayHill} from './isles';
import type {Coco} from '../shoreWest/tropic';
import type {Spot} from '../shoreWest/tropic';
const RAD=Math.PI/180,dice=(a:number,b:number)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);},soft=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const lift=(x:number,z:number)=>islesLift(x,z);
/** The first row over the sea and the last one of the raised road: beyond it the old strips go on. */
export const FROM=P.findIndex(p=>p.s>=CAUSEWAY.sWater0-3),TO=P.findIndex(p=>p.s>=319);
const DRY=-.09,TUCK=-.05;
type Row={d:number[];/** share of the way down where the grass ends, 0 none */green:number;rocky:boolean;/** the bank's height */high:number};
const G=9,FOOT=11,LAST=13;
const steep=(i:number,side:RoadSide)=>{const p=P[Math.max(0,Math.min(P.length-1,i))],b=bank(p.s,side,p.x),H=roadLift(p.s)+b.up,run=b.foot-b.crown;return run<3.4&&H/run>.55||b.up>.7&&H/run>.8;};
/** Rock in runs: a gap of one or two rows is filled (sand stood in it like splinters), a single row is none. */
const rocks=(i:number,side:RoadSide)=>{const q=[-2,-1,0,1,2].map(k=>steep(i+k,side));return q[2]?q[1]||q[3]:(q[1]&&(q[3]||q[4]))||(q[0]&&q[3]);};
export function row(i:number,side:RoadSide):Row{const p=P[i],w=shoulderWidth(p.s,side),b=bank(p.s,side,p.x),H=roadLift(p.s)+b.up,run=b.foot-b.crown,wet=CAUSEWAY.deckHalf+Math.max(2.4,w+2.4*Math.min(1,w/1.5))/* one line past a sand bank's thin tip: there it jumped in by 2 m for one row, and that row's sheets stood on the rock as pale blades */,dry=Math.max(b.foot+.05,CAUSEWAY.deckHalf+w),rocky=rocks(i,side);
 const green=soft((H-.45)/1.1)*(rocky?.2+.12*wave(p.s*1.7,side+5):.3+.34*wave(p.s*1.3,side+3)),g=b.crown+run*Math.max(.04,green),k=b.crown-b.top,q=g-b.crown;
 return {d:[CAUSEWAY.deckHalf-.06,b.top+k*.25,b.top+k*.5,b.top+k*.75,b.crown,b.crown+q*.14,b.crown+q*.32,b.crown+q*.55,b.crown+q*.79,g,(g+b.foot)/2,b.foot,Math.min(dry,wet-.3),wet],green,rocky,high:H};}
/** Inside a run of rock: there the sand under it lies deeper. At a run's first and last row it is the rock that goes under, so the two cross once, in one line. */
const inRun=(i:number,side:RoadSide)=>rocks(i-1,side)&&rocks(i,side)&&rocks(i+1,side);
const place=(i:number,side:RoadSide,d:number)=>offsetPoint(P[i],side*d);
/** Height of the ground's skin at column k. */
const skin=(r:Row,k:number,x:number,z:number,w:number)=>lift(x,z)+(k===0?TUCK:k<FOOT+1?DRY:k===LAST?w>0?-.47:-.5:w>0?DRY:-.09-.2*Math.min(1,Math.max(0,r.d[k]-r.d[FOOT])));
type Put=(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
/** Sand from the grass to the wet edge, pieces of 12 rows as the road's own. Marked `raised`: raise.ts leaves them where they are. */
export function sandStrips(put:Put,comic:boolean){for(const side of [-1,1] as RoadSide[])for(let a=FROM;a<TO;a+=12){const e=Math.min(TO,a+12),mid=P[(a+e)>>1],rows:Row[]=[];for(let i=a;i<=e;i++)rows.push(row(i,side));
  for(const [cols,color,under] of [[[0,4,G,10,FOOT,12],'#f1d6a1',true],[[12,LAST],'#dfc99e',false]] as const){const pos:number[]=[],ix:number[]=[],n=cols.length;
   rows.forEach((r,j)=>{const i=a+j,w=shoulderWidth(P[i].s,side);for(const k of cols){const q=place(i,side,r.d[k]);pos.push(q.x-mid.x,skin(r,k,q.x,q.z,w)-(under&&(k===0||k===4)?.2:0)-(k>4&&k<=FOOT&&inRun(i,side)?.5+.3*Math.min(2,r.high/Math.max(.4,r.d[FOOT]-r.d[4]))/* the steeper the face, the deeper */:0),q.z-mid.z);}
    if(j)for(let k=0;k<n-1;k++){const o=j*n+k,u=o-n;ix.push(u,u+1,o,o,u+1,o+1);}});
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(side<0)for(let t=0;t<ix.length;t+=3)[ix[t+1],ix[t+2]]=[ix[t+2],ix[t+1]];g.setIndex(ix);g.computeVertexNormals();if(g.getAttribute('normal').getY(n)<0){for(let t=0;t<ix.length;t+=3)[ix[t+1],ix[t+2]]=[ix[t+2],ix[t+1]];g.setIndex(ix);g.computeVertexNormals();}
   const m=put(g,color,mid.x,0,mid.z);m.castShadow=false;m.userData.raised=true;m.userData.skipRoofObstacle=true;if(under||comic)tintGroundMesh(m,'sand');}}}
/** The grass: the banks' upper parts, and a cap on each dune with an uneven rim. One mesh. */
export function greenMesh():T.Mesh{const pos:number[]=[],nor:number[]=[],edge:number[]=[],ix:number[]=[],ground=(x:number,z:number)=>lift(x,z);
 const corner=(x:number,y:number,z:number,e:number,side=0)=>{const q=.45,sx=(ground(x+q,z)-ground(x-q,z))/(2*q),sz=(ground(x,z+q)-ground(x,z-q))/(2*q),k=side?.8:1,l=Math.hypot(sx*k,1,sz*k);pos.push(x,y,z);nor.push(-sx*k/l,1/l,-sz*k/l);edge.push(e,0);return pos.length/3-1;};
 const tri=(a:number,b:number,c:number)=>{const X=(i:number)=>pos[i*3],Z=(i:number)=>pos[i*3+2],n=(Z(b)-Z(a))*(X(c)-X(a))-(X(b)-X(a))*(Z(c)-Z(a));if(Math.abs(n)<1e-7)return;if(n>0)ix.push(a,b,c);else ix.push(a,c,b);};
 for(const side of [-1,1] as RoadSide[]){let last:number[]|null=null;for(let i=FROM;i<=TO;i++){const r=row(i,side);if(r.green<.05){last=null;continue;}const now:number[]=[],w=shoulderWidth(P[i].s,side);for(let k=0;k<=G+1;k++){if(k===6)continue;/* the grass bends little there: a column less pays for the closer floor at the gate */const q=place(i,side,k>G?r.d[G]+(r.rocky?-.05:.35):r.d[k]);now.push(corner(q.x,k>G?ground(q.x,q.z)-(r.rocky?.3:.24)/* over rock it tucks in at once: further out it lay on the face, sand coloured */:skin(r,k,q.x,q.z,w)+(k&&k<G?.075:k===G?.03:0),q.z,r.rocky?k>=G?.72:k===G-1?.2:0:k>=G?1:k===G-1?.35:0,1));}
   if(last)for(let k=0;k<G;k++){tri(last[k],last[k+1],now[k]);tri(now[k],last[k+1],now[k+1]);}last=now;}}
 // the islets' hills: rings round the top. The rim is no line: over the outer half the grass gives way bit by bit, so the lawn's own tile leaves it in tufts on the sand
 for(const b of SANDBARS){const top=summit(b.id),R0=cap(b.id),N=R0.length,R=7,c=corner(top.x,duneLift(b,top.x,top.z)+.01,top.z,0);let ring:number[]=[];
  for(let k=1;k<=R+1;k++){const now=R0.map((r,j)=>{const a=j/N*Math.PI*2,q=k>R?r+.35:r*k/R,x=top.x+Math.cos(a)*q,z=top.z+Math.sin(a)*q;return corner(x,duneLift(b,x,z)+(k>R?-.24:k===R?-.03:.015),z,THIN[Math.min(k,R)]);});for(let j=0;j<N;j++){const q=(j+1)%N;if(k===1)tri(c,now[j],now[q]);else{tri(ring[j],now[j],now[q]);tri(ring[j],now[q],ring[q]);}}ring=now;}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('aEdge',new T.Float32BufferAttribute(edge,2));g.setIndex(ix);g.computeBoundingBox();g.computeBoundingSphere();
 const m=tintGroundMesh(new T.Mesh(g,new T.MeshStandardMaterial({color:INTERIOR_GRASS_COLOR,roughness:.9})),'grass');m.name='road-isles-green';m.receiveShadow=true;m.castShadow=false;m.matrixAutoUpdate=false;m.updateMatrix();return m;}
/** How bare the hill's grass is, ring by ring from the top. */
const THIN=[0,0,0,.1,.26,.44,.68,1],TOPS=new Map<string,{x:number;z:number;h:number}>(),CAPS=new Map<string,number[]>();
function summit(id:string){let t=TOPS.get(id);if(t)return t;const b=SANDBARS.find(s=>s.id===id)!;t={x:b.x,z:b.z,h:0};for(let x=b.x-18;x<=b.x+18;x+=.5)for(let z=b.z-15;z<=b.z+15;z+=.5){const h=duneLift(b,x,z);if(h>t.h)t={x,z,h};}TOPS.set(id,t);return t;}
/** Metres from the top to the last blade, in 26 directions: further down here, less far there. */
function cap(id:string){let c=CAPS.get(id);if(c)return c;const b=SANDBARS.find(s=>s.id===id)!,top=summit(id),N=26,reach:number[]=[];
 for(let j=0;j<N;j++){const a=j/N*Math.PI*2,low=top.h*(.17+.09*Math.sin(a*3+b.x)+.06*Math.sin(a*5+1));let r=.5;while(r<14&&duneLift(b,top.x+Math.cos(a)*r,top.z+Math.sin(a)*r)>Math.max(.28,low))r+=.25;reach.push(r);}
 c=reach.map((r,j)=>(r*2+reach[(j+1)%N]+reach[(j+N-1)%N])/4);CAPS.set(id,c);return c;}
/** Between the pavement and the foot of a rock face: the island's own floor keeps well under it there (raise.ts), its long edges came through the beds. */
export function onRock(x:number,z:number){const f=causewayFrame(x,z);if(f.dist>24)return false;const i=Math.round(f.s/P[P.length-1].s*(P.length-1)),side=f.d<0?-1:1;if(i<=FROM||i>=TO||!inRun(i,side))return false;const r=row(i,side);return f.dist>r.d[0]-.3&&f.dist<r.d[FOOT]+.2;}
/** Where the grass lies (for how deep a foot stands in the ground, groundDrop.ts). */
export function onGreen(x:number,z:number){const f=causewayFrame(x,z);if(f.dist<24){const i=Math.round(f.s/P[P.length-1].s*(P.length-1));if(i<=FROM||i>=TO)return false;const r=row(i,f.d<0?-1:1);return r.green>=.05&&f.dist<r.d[G];}
 for(const b of SANDBARS)if(Math.abs(x-b.x)<20&&Math.abs(z-b.z)<16){const t=summit(b.id),c=cap(b.id),k=(Math.atan2(z-t.z,x-t.x)/(Math.PI*2)+1)*c.length;return Math.hypot(x-t.x,z-t.z)<c[Math.round(k)%c.length]*.94;}return false;}
type Shape={P:number[];N:number[];C:number[];I:number[]};
/** The rock beside the road is the west cliffs' (shoreWest/look.ts): beds of honey, ochre and pale stone, wet at the sea. By strip, from the grass down. */
const lin=(h:string)=>{const c=new T.Color(h);return [c.r,c.g,c.b];},WET=lin('#6b5c4c'),BEDS=['#cda06a','#c08f5a','#d8b47e','#b98550','#cfa26a','#ac7a49','#8a6644'].map(lin);
/** Its section: share of the way down, how far that corner stands out (+) or lies back (-). Three soft steps, a face and a ledge each. */
const STEPS=[[0,0],[.1,1],[.22,-1],[.42,.9],[.54,-.9],[.74,.8],[.88,-.6],[1,0]] as const;
/** Bare rock where the road stands close to the sea: from under the grass down into the water, in pieces of 12 rows. The beds run on along the road and bend softly with it; crisp
 *  is only the edge between two of them. */
export function rockFaces():{x:number;s:Shape;cast:boolean}[]{const out:{x:number;s:Shape;cast:boolean}[]=[],n=STEPS.length-1;type V=[number,number,number];
 for(const side of [-1,1] as RoadSide[]){
  const line=(i:number):V[]|null=>{if(i<FROM||i>TO||!rocks(i,side))return null;const r=row(i,side),p=P[i],g=r.d[G],f=r.d[FOOT],H=lift(place(i,side,g).x,place(i,side,g).z),w=shoulderWidth(p.s,side),/* towards its end the rock's steps lie down into the bank's own slope: where it stops no saw-toothed section shows */edge=(()=>{for(let q=1;q<=4;q++)if(!rocks(i-q,side)||!rocks(i+q,side))return (q-1)/4;return 1;})(),end=inRun(i,side)?0:.15,bold=soft(edge)*.17*Math.min(1,H/2.2)*Math.min(1,H/Math.max(.5,f-g));
   let out=0;return STEPS.map(([u,o],k)=>{const way=u+(k&&k<n?(wave(p.s*.8,k*1.7+side)-.5)*.05:0),d=k===n?r.d[LAST]+.06:k?g+(f-g)*way:g-.12;/* never back under the bed above: a face that hangs over is not drawn */out=Math.max(out+.015,k&&k<n?d+o*Math.min(bold*.7,.03*(f-g)):d);
    const on=place(i,side,Math.min(d,f)),q=place(i,side,out);return [q.x,k===n?(w>0?-.5:-.75):lift(on.x,on.z)-end+(k?DRY+.04+o*bold*(.7+.6*wave(p.s*.6,k+side*2)):-.16),q.z];});};
  const L=new Map<number,V[]|null>();for(let i=FROM-1;i<=TO+1;i++)L.set(i,line(i));
  /** The lie of strip k between rows i and i + 1. */const lie=(i:number,k:number):V=>{const a=L.get(i),b=L.get(i+1);if(!a||!b)return [0,0,0];const u=[b[k+1][0]-a[k][0],b[k+1][1]-a[k][1],b[k+1][2]-a[k][2]],v=[b[k][0]-a[k+1][0],b[k][1]-a[k+1][1],b[k][2]-a[k+1][2]],c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=(Math.hypot(c[0],c[1],c[2])||1)*(c[1]<0?-1:1);return [c[0]/l,c[1]/l,c[2]/l];};
  for(let a=FROM;a<TO;a+=12){const s:Shape={P:[],N:[],C:[],I:[]};let last=-1;
   for(let i=a;i<=Math.min(TO,a+12);i++){const now=L.get(i);if(!now){last=-1;continue;}const first=s.P.length/3;
    for(let k=0;k<n;k++){const own=lie(i-1,k),next=lie(i,k);for(const e of [0,1]){const v=now[k+e],j=k+(e?1:-1),N=[0,1,2].map(q=>own[q]+next[q]);if(j>=0&&j<n){const A=lie(i-1,j),B=lie(i,j);for(let q=0;q<3;q++)N[q]+=(A[q]+B[q])*.4;}
      const l=Math.hypot(N[0],N[1],N[2])||1,dry=soft((v[1]+.05)/.55),t=.86+.26*wave(P[i].s*1.3,k*2.3+side);s.P.push(v[0],v[1],v[2]);s.N.push(N[0]/l,N[1]/l,N[2]/l);for(let q=0;q<3;q++)s.C.push((WET[q]+(BEDS[k][q]-WET[q])*dry)*t);}}
    if(last>=0)for(let k=0;k<n;k++){const A=last+k*2,B=A+1,C=first+k*2,D=C+1,up=(x:number,y:number,z:number)=>{const p=s.P;return (p[y*3+2]-p[x*3+2])*(p[z*3]-p[x*3])-(p[y*3]-p[x*3])*(p[z*3+2]-p[x*3+2])>=0;};for(const [x,y,z] of [[A,B,D],[A,D,C]])s.I.push(...up(x,y,z)?[x,y,z]:[x,z,y]);}
    last=first;}
   if(s.I.length)out.push({x:s.P[0],s,cast:false});}}
 return out;}
/** On the road at `s`, `d` metres off its line. */const at=(s:number,d:number)=>offsetPoint(P[Math.round(s/P[P.length-1].s*(P.length-1))],d);
/** Coconut palms on the two crests, leaning to the sea, and one on Turtle Sandbar's dune. */
export const islePalms=():Coco[]=>([[69,-9.6,8.6,54,84,1],[74.5,-11.9,7.2,46,80,1],[80,-10.2,9.6,63,86,1],[199,-12.6,7.6,50,82,1],[204.5,-10.1,9.8,60,86,1],[211,-13.4,8.4,38,76,1.02],[214.5,-10.6,7.2,54,83,.96]] as const).map(([s,d,length,foot,tip,crown],k)=>{const q=at(s,d),p=P[Math.round(s/P[P.length-1].s*(P.length-1))],e=Math.sign(d);
 return {x:q.x,z:q.z,length,foot,tip,to:Math.atan2(p.tx*e,-p.tz*e)+(dice(k,1)-.5)*1.1,bow:(k%2?.18:-.14),nuts:3+k%3,dry:k%2,crown,hold:1.2} as Coco;}).concat(CAY_PALMS.map(([x,z,length,foot,tip,to],k)=>({x,z,length,foot,tip,to,bow:k%2?.18:-.14,nuts:3+k%2,dry:k%2,crown:1,hold:1.2}) as Coco));
/** On Coral Cay's hill: a loose group on the summit, two down its shoulder. */
const CAY_PALMS=[[586,-211,9.2,66,85,2.4],[582.4,-208.5,7.4,60,82,3.6],[588.6,-207,8,63,83,.9],[602.5,-203,8.4,62,84,.4],[606,-199.5,7,58,80,1.3]] as const;
/** Low growth on the grass, thick at the crests, none on the beach. */
export function isleSpots():Spot[]{const o:Spot[]=[],free=(x:number,z:number)=>!islePalms().some(p=>Math.hypot(p.x-x,p.z-z)<1.3);
 for(const side of [-1,1] as RoadSide[])for(let i=FROM+4;i<TO-6;i++){const r=row(i,side),p=P[i],H=roadLift(p.s)+bank(p.s,side,p.x).up;if(r.green<.12||H<2.1)continue;/* the low parts stay bare */const n=dice(i,side*9);if(n>.5+.1*H)continue;const u=.25+.6*dice(i,side+20),d=r.d[1]+(r.d[G]-r.d[1])*u;if(d<7.9)continue;const kind=n<.12?'r':n<.25?'g':n<.33?'a':n<.43?'f':'w',/* a wide one stands clear of the pavement with all its leaves */q=place(i,side,kind==='w'?d:Math.max(d,9.2));if(!free(q.x,q.z))continue;
  const s=kind==='w'?.5+.4*dice(i,3):kind==='r'?.8+.5*dice(i,4):.75+.4*dice(i,5);o.push([kind,q.x,q.z,s,kind==='r'?(dice(i,6)<.35?1:9):kind==='w'?Math.floor(dice(i,6)*5):0,dice(i,7)*360*RAD]);}
 /* the islets: a few plants round the top, then single tufts further and further apart where the grass thins out */
 for(const b of SANDBARS){const t=summit(b.id),c=cap(b.id);for(let k=0;k<13;k++){const a=k*2.4+b.x,q=k<4?.2+.09*k:.58+.045*(k-4),r=c[Math.floor((a/(Math.PI*2)%1)*c.length)]*q,x=t.x+Math.cos(a)*r,z=t.z+Math.sin(a)*r;if(duneLift(b,x,z)<.32)continue;o.push([k<4?['r','f','g','a'][k]:'w',x,z,k<4?.7+.4*dice(k,b.x):.55+.35*dice(k,b.x),k===0?9:0,a]);}}
 for(let k=0;k<26;k++){const a=k*2.4,r=2+k*.62,x=586+Math.cos(a)*r*1.1,z=-210+Math.sin(a)*r*.8;if(cayHill(x,z)<1.6||!free(x,z))continue;o.push([(['g','r','w','a','w','f','g','r','w'] as const)[k%9],x,z,.8+.5*dice(k,31),k%9===1?9:k%9===7?1:k%5,a]);}
 return o;}
/** Boulders: the low rocky side of each islet, and a few at the foot of the road's banks. */
export const isleRocks=()=>[...[[336.6,-230.2,1.3,1.4,40],[338.8,-232.3,.9,1,110],[334.9,-227.9,.8,.8,10],[464.2,-92.9,1.3,1.5,70],[461.6,-90.2,1.1,1.3,150],[457.6,-89,.9,1,20]].map(([x,z,r,h,a])=>({x,z,r,h,a})),
 ...([[79,8.3,.9,.9],[98,8.4,1,1],[101,-8.4,.8,.8],[226,8.4,1,1.1],[231,8.5,.8,.8],[190,-14,1.1,1],[214,12.2,1,.9],[262,9.6,.9,.8]] as const).map(([s,d,r,h],k)=>{/* the near ones at the foot of the bank, not half way up its face */const q=at(s,Math.abs(d)>10?d:Math.sign(d)*bank(s,d<0?-1:1).foot);return {x:q.x,z:q.z,r,h,a:k*47};}),
 /* the rocky north side of Coral Cay's hill */...CAY_ROCKS.map(([x,z,r,h],k)=>({x,z,r,h,a:k*61}))];
const CAY_ROCKS=[[579,-224.5,2.4,2.6],[583.5,-226,2.9,3.1],[588.5,-224.8,2.2,2.3],[575,-222.5,1.6,1.5],[592.6,-223,1.5,1.4],[585.8,-228.4,1.4,1.1],[580.4,-227.8,1.1,.9]] as const;
