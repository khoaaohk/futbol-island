/**
 * SAND-19 (Dec 22 2026, `lag_sand`): a beach's castle as the island shows it: the sand as it was left in the building view (walls, piles, holes,
 * wear), towers, flags, the goal and the ball. ONE static mesh, one shared material; its own chunk, loaded when the first beach comes near.
 *  - SHAPE: the saved height field itself on a 5 cm lattice, as an adaptive net (right-triangulated: fine where the sand bends, a few big
 *    triangles where it does not, never a gap), its corners lit by the field's own slope. Before, walls were modelled from their drawn lines:
 *    a worn, piled up or overlapping castle was another one, with open ends;
 *  - LIGHT: the beach's own colour in the island's own light and shadows (it throws one while the player is near: sandIsland.ts SHADOW_NEAR);
 *  - WATER: by the waterline a thin apron of sand lies round what was built, so the island's foam line does not run through the castle;
 *  - EDGE: where nobody built, the net dives under the beach: nothing hangs, no patch. A hole cannot cut the island's ground: it is painted on a
 *    sheet 1 cm over it, with the light and shade its slopes have.
 */
import * as T from 'three';
import {BALL_R} from './sandProps';
import {propShapes,type Part} from './sandPropShapes';
import {goalHome,BALL_OUT,TOWER_FOOT,towerSize,flagSize,WALLS,wallAt,wallEdge,wallPhase,crenAt,baseAt} from './sandSim';
import {distanceToLand} from '../town/landmass';
import {spotToWorld,type PreviewField,type SandSpot} from './sandSpots';

type V3=readonly [number,number,number];
const SAND='#f1d6a1'/* fields.ts continuous-sandy-shore */,FLAGS=['#e5484d','#f5b83d','#3d7ef5','#2fa86a','#f08ac0','#f4f1e6'],SINK=-.04/* rims end under the beach */,LOW=SINK+.001/* over this: not sunk (the heights are 32 bit numbers) */,LIFT=.014/* a hole's sheet over it */,/** ... and the apron's: this wide, this far inland of the water's edge */APRON=.55,APRON_IN=2.1,WATER=-.42/* the island's sea (islandShore.ts) */;
export type PreviewSize={/** lattice (m) */cell:number;/** triangles for the sand */most:number;/** a tower's sides, its battlements' cuts */seg:number;cut:number};
export const PREVIEW_WIDE:PreviewSize={cell:.05,most:22000,seg:32,cut:2},PREVIEW_PHONE:PreviewSize={cell:.0625,most:11000,seg:18,cut:1};
const lin=(c:string):V3=>{const k=new T.Color(c);return [k.r,k.g,k.b];},mul=(c:V3,k:number):V3=>[c[0]*k,c[1]*k,c[2]*k],ss=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},mix=(a:number,b:number,k:number)=>a+(b-a)*k;

/** The one material: the island's light and shadows, and the pressed layers of packed sand on steep sides (the building view's: uneven, here and there; sandShaders.ts sandLook), gone before they would shimmer. */
export function previewMaterial():T.MeshLambertMaterial{const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 m.onBeforeCompile=s=>{s.vertexShader='attribute vec3 ribs;varying float vRib;varying float vWhole;varying vec3 vPlot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPlot=position;vRib=ribs.x;vWhole=ribs.z;').replace('#include <project_vertex>',`#include <project_vertex>
{/* the island's shore strip is drawn up to .3 m in front of where it lies (waterSurface.ts SHORE_PULL_GLSL): its foam and wet sand lay over the castle's walls. By the water the castle's depth is drawn forward a little more; nothing moves on the screen */float k=.34*ribs.y;gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-k/max(length(mvPosition.xyz),1.)),1.);}`);
  s.fragmentShader=`varying float vRib;varying float vWhole;varying vec3 vPlot;
float shash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float snoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(shash(i),shash(i+vec2(1,0)),f.x),mix(shash(i+vec2(0,1)),shash(i+vec2(1,1)),f.x),f.y);}
`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
if(vWhole<.99&&vWhole<shash(floor(vPlot.xz*70.)))discard;
{float e=vRib*(1.-smoothstep(.02,.05,length(fwidth(vPlot))));if(e>.01){vec2 p=vPlot.xz,g=vec2(p.x+p.y,vPlot.y);float l=vPlot.y*12.+.5*snoise(p*2.3)+.25*snoise(g*vec2(5.,2.));diffuseColor.rgb*=1.-.16*e*smoothstep(.45,.7,abs(fract(l)*2.-1.))*(.25+.75*snoise(vec2(g.x*3.1,floor(l)*4.7)));}}`);};
 m.customProgramCacheKey=()=>'sand-preview-4';return m;}

/** plot -> island: x along the shore, z inland, y over the beach */
export function previewMatrix(s:SandSpot,m:T.Matrix4):T.Matrix4{const ix=-s.sx,iz=-s.sz,o=spotToWorld(s,0,0);return m.set(iz,0,ix,o.x,0,1,0,s.y,-ix,0,iz,o.z,0,0,0,1);}

/** the bucket that says "you can build here", where no castle stands on it */
const BUCKET=[12.4,10.6] as const;export const hasBucket=(f:PreviewField)=>f.up(...BUCKET)<.1;
/** The net throws no shadow, nor does low sand (its shadow was hard flat patches on the beach): fewer triangles in the shadow pass too. */
export function shadowWithoutNet(m:T.Mesh){m.onBeforeShadow=()=>{const g=m.geometry,u=g.userData as {low:number;solid:number};g.setDrawRange(u.low,u.solid-u.low);};m.onAfterShadow=()=>{m.geometry.setDrawRange(0,Infinity);};}
/** The goal's frame as island obstacles: nobody walks through its posts or its back. */
export function goalObstacles(spot:SandSpot){const h=goalHome(!!spot.bar),g=[h.x,h.z];return ([[-.9,.1],[.9,.1],[-.9,.4],[.9,.4],[-.9,.7],[-.45,.7],[0,.7],[.45,.7],[.9,.7]] as const).map(([u,w])=>{const p=spotToWorld(spot,g[0]+u,g[1]+w);return {x:p.x,z:p.z,w:.2,d:.2,cornerRadius:.1};});}

/** All at once (tests, tools). */
export function previewGeometry(spot:SandSpot,f:PreviewField,sunOffset:V3,size=PREVIEW_WIDE):T.BufferGeometry{const it=build(spot,f,sunOffset,size);for(;;){const r=it.next();if(r.done)return r.value;}}
/** A few milliseconds at a time, once after each picture (one after the other without a picture between them five of them fell into one: 20 ms): no frame is held up. null = `alive` said stop. */
export async function previewSoon(spot:SandSpot,f:PreviewField,sunOffset:V3,size:PreviewSize,alive:()=>boolean,/** when the next piece may run, and for how long (the island's conductor) */turn?:()=>Promise<number>):Promise<T.BufferGeometry|null>{const it=build(spot,f,sunOffset,size);let ms=turn?await turn():4;for(;;){if(!alive())return null;const end=performance.now()+ms;do{const r=it.next();if(r.done)return r.value;}while(performance.now()<end);if(turn){ms=await turn();continue;}await new Promise<void>(r=>{if(typeof requestAnimationFrame!=='function'||document.hidden)setTimeout(r,0);else requestAnimationFrame(()=>setTimeout(r,0));});if(!alive())return null;}}

/** The island's ground at a spot, over the beach the castle stands on: flat inland, falling into the sea past the edge (its skirt); and how far a point lies inland of that edge. */
type Ground={inland(x:number,z:number):number;land(x:number,z:number):number};
export function groundOf(spot:SandSpot,x0:number,z0:number,x1:number,z1:number):Ground{const g=groundWork(spot,x0,z0,x1,z1);for(;;){const r=g.next();if(r.done)return r.value;}}
function* groundWork(spot:SandSpot,x0:number,z0:number,x1:number,z1:number):Generator<undefined,Ground>{const E=.8,n=Math.ceil((x1-x0)/E)+1,m=Math.ceil((z1-z0)/E)+1,D=new Float32Array(n*m),slope=spot.bar?.16:spot.id==='coral-cay'?.12:.27,a=E,b=E*1.4142;
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const w=spotToWorld(spot,x0+i*E,z0+j*E),d=distanceToLand(w.x,w.z);D[j*n+i]=d>0?-d:9;if(i%8===7)yield;}
 const near=(c:number,o:number,s:number)=>{const v=D[o];D[c]=Math.min(D[c],(v<0?Math.max(v,-s):v)+s);};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const c=j*n+i;if(D[c]<0)continue;if(i)near(c,c-1,a);if(j)near(c,c-n,a);if(i&&j)near(c,c-n-1,b);if(j&&i<n-1)near(c,c-n+1,b);}
 for(let j=m-1;j>=0;j--)for(let i=n-1;i>=0;i--){const c=j*n+i;if(D[c]<0)continue;if(i<n-1)near(c,c+1,a);if(j<m-1)near(c,c+n,a);if(i<n-1&&j<m-1)near(c,c+n+1,b);if(j<m-1&&i)near(c,c+n-1,b);}
 const inland=(x:number,z:number)=>{const u=Math.max(0,Math.min(n-1.001,(x-x0)/E)),v=Math.max(0,Math.min(m-1.001,(z-z0)/E)),i=u|0,j=v|0,p=u-i,q=v-j,c=j*n+i;return (D[c]*(1-p)+D[c+1]*p)*(1-q)+(D[c+n]*(1-p)+D[c+n+1]*p)*q;};
 return {inland,land:(x:number,z:number)=>Math.max(-1.2,slope*Math.min(0,inland(x,z)))};}
function* build(spot:SandSpot,f:PreviewField,sunOffset:V3,size:PreviewSize):Generator<undefined,T.BufferGeometry>{
 const home=goalHome(!!spot.bar),goal=[home.x,home.z],ball=[home.x,home.z-BALL_OUT],A=f.area,raw=f.loose??f.up;
 // ---- the sun, in plot axes
 const ix=-spot.sx,iz=-spot.sz,sl=Math.hypot(...sunOffset),wx=sunOffset[0]/sl,wz=sunOffset[2]/sl,sun:V3=[wx*iz-wz*ix,sunOffset[1]/sl,wx*ix+wz*iz],flat=Math.hypot(sun[0],sun[2]),
  /* Dec 22: how squarely a face meets the sun, 0..1. The island's light is even over all that is lit: seen with the sun behind you a tower had no round side and was lost in the sand (the building view's bands) */facing=(x:number,y:number,z:number)=>ss(0,.72,(x*sun[0]+y*sun[1]+z*sun[2])/(Math.hypot(x,y,z)||1));
 // ---- how far the castle reaches
 let x0=99,x1=-99,z0=99,z1=-99;const reach=(x:number,z:number,r:number)=>{x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);z0=Math.min(z0,z-r);z1=Math.max(z1,z+r);};
 for(const t of f.towers)reach(t.x,t.z,.7);if(f.loose)for(const w of f.walls){reach(w[0],w[1],.4);reach(w[2],w[3],.4);}
 {const S=.15;let n=0;for(let z=A.z0;z<A.z0+A.d;z+=S){for(let x=A.x0;x<A.x0+A.w;x+=S)if(Math.abs(raw(x,z))>.025)reach(x,z,.2);if(++n%24===0)yield;}}
 if(x1<x0)reach(8,8,1);x0-=.3;z0-=.3;x1+=.3;z1+=.3;
 const side=Math.max(x1-x0,z1-z0);let n=128;while(n<512&&n*size.cell<side)n*=2;const q=Math.max(size.cell,side/n),N=n+1,H=new Float32Array(N*N),K=new Float32Array(N*N),iq=1/q;x0=(x0+x1-n*q)/2;z0=(z0+z1-n*q)/2;
 // ---- the field: the sand itself, or the coach's lines pressed into it as the engine does
 for(let j=0;j<N;j++){const z=z0+j*q;for(let i=0;i<N;i++){const x=x0+i*q;if(x>=A.x0&&z>=A.z0&&x<=A.x0+A.w&&z<=A.z0+A.d){H[j*N+i]=raw(x,z);K[j*N+i]=f.loose?.25:f.pack(x,z);}}if(j%16===0)yield;}
 const span=(a:number,b:number,r:number,o:number)=>[Math.max(0,Math.ceil((Math.min(a,b)-r-o)*iq)),Math.min(n,Math.floor((Math.max(a,b)+r-o)*iq))] as const;
 if(f.loose){const ph=wallPhase(f.walls);let k=-1;for(const w of f.walls){k++;const e=wallEdge(w[4]),u=w[2]-w[0],v=w[3]-w[1],L=u*u+v*v||1,[i0,i1]=span(w[0],w[2],e+.1,x0),[j0,j1]=span(w[1],w[3],e+.1,z0);
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=x0+i*q-w[0],z=z0+j*q-w[1],s=Math.max(0,Math.min(1,(x*u+z*v)/L)),y=wallAt(Math.hypot(x-u*s,z-v*s),e,WALLS[w[4]].h+crenAt(mix(ph[k][0],ph[k][1],s))),c=j*N+i;if(y>0&&y>=H[c]){H[c]=y;K[c]=1;}}if(k%24===23)yield;}}
 /* single teeth (what waves leave of a wall, read on a coarse net) go: no point stands far over all but two of its neighbours. Then loose sand is drawn a little smoothed, packed sand a quarter as much (sandEnginePhysics.ts VIEW) */
 {const was=H.slice(),v=new Float64Array(8);for(let j=1;j<n;j++){for(let i=1;i<n;i++){const c=j*N+i;if(was[c]<.1)continue;v[0]=was[c-1];v[1]=was[c+1];v[2]=was[c-N];v[3]=was[c+N];v[4]=was[c-N-1];v[5]=was[c-N+1];v[6]=was[c+N-1];v[7]=was[c+N+1];v.sort();H[c]=Math.min(was[c],v[5]+.03);}if(j%32===0)yield;}}
 {const was=H.slice();for(let j=1;j<n;j++){for(let i=1;i<n;i++){const c=j*N+i,l=1-.75*ss(.55,.8,K[c]);if(l>0&&(was[c]!==0||was[c-1]!==0||was[c+1]!==0||was[c-N]!==0||was[c+N]!==0))H[c]=mix(was[c],(was[c]*4+2*(was[c-1]+was[c+1]+was[c-N]+was[c+N])+was[c-N-1]+was[c-N+1]+was[c+N-1]+was[c+N+1])/16,l);}if(j%64===0)yield;}}
 /* where the plot ends the sand runs out softly, it does not break off */
 {const e=.6;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=x0+i*q,z=z0+j*q,d=Math.min(x-A.x0,A.x0+A.w-x,z-A.z0,A.z0+A.d-z);if(d<e)H[j*N+i]*=ss(0,e,d);}}
 const {inland,land}=yield* groundWork(spot,x0-3,z0-3,x0+n*q+3,z0+n*q+3),openAir=WATER-spot.y,G=new Float32Array(N*N),J=new Float32Array(N*N);for(let j=0;j<N;j++){for(let i=0;i<N;i++){G[j*N+i]=land(x0+i*q,z0+j*q);J[j*N+i]=inland(x0+i*q,z0+j*q);}if(j%64===0)yield;}
 const at=(x:number,z:number)=>{const u=Math.max(0,Math.min(n-.001,(x-x0)*iq)),v=Math.max(0,Math.min(n-.001,(z-z0)*iq)),i=u|0,j=v|0,a=u-i,b=v-j,c=j*N+i;return (H[c]*(1-a)+H[c+1]*a)*(1-b)+(H[c+N]*(1-a)+H[c+N+1]*a)*b;};

 // ---- a tower that stands is drawn as a drum over its own sand; of one that fell the sand is what is left
 const towers=f.towers.map(t=>({t,gy:Math.max(0,t.g-baseAt(t.z)),top:0,S:towerSize(t)})).filter(o=>{o.top=o.gy+o.t.h;let a=0;for(let i=0;i<6;i++)a+=at(o.t.x+Math.sin(i*1.0472)*.168*o.S,o.t.z+Math.cos(i*1.0472)*.168*o.S)/6;return f.loose||a>o.top-.3*o.S;}),stands=new Set(towers.map(o=>o.t));
 for(const {t,S} of towers){const [i0,i1]=span(t.x,t.x,TOWER_FOOT.r,x0),[j0,j1]=span(t.z,t.z,TOWER_FOOT.r,z0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const r=Math.hypot(x0+i*q-t.x,z0+j*q-t.z)/S,g=Math.max(0,Math.min(1,(TOWER_FOOT.r-r)/(TOWER_FOOT.r-.42))),c=j*N+i;if(f.loose){const y=TOWER_FOOT.h*S*g*g;if(y>H[c]){H[c]=y;K[c]=1;}}}}

 // ---- what each lattice point shows: its height (under the beach where nobody built) and its tone
 const on=new Uint8Array(N*N),hole=new Float32Array(N*N).fill(9),/** how far a point lies inside the sheet's rim (m) */rim=new Float32Array(N*N);for(let j=1;j<n;j++)for(let i=1;i<n;i++){const c=j*N+i,h=H[c];if(h>.004)on[c]|=1;if(h<-.045)hole[c]=0;}yield;
 /* the painted sheet reaches .3 m past a hole */
 {/* the apron: by the water a thin sheet of sand lies round what stands and over all it encloses (grown 1.4 m, then shrunk): the shore's foam line must not run through a castle */const chamfer=(D:Float32Array)=>{const a=q,b=q*1.4142;for(let j=1;j<n;j++)for(let i=1;i<n;i++){const c=j*N+i;D[c]=Math.min(D[c],D[c-1]+a,D[c-N]+a,D[c-N-1]+b,D[c-N+1]+b);}for(let j=n-1;j>0;j--)for(let i=n-1;i>0;i--){const c=j*N+i;D[c]=Math.min(D[c],D[c+1]+a,D[c+N]+a,D[c+N+1]+b,D[c+N-1]+b);}return D;};
  chamfer(hole);for(let c=0;c<N*N;c++)if(hole[c]<.3){on[c]|=2;rim[c]=.3-hole[c];}yield;
  let any=false;const D=new Float32Array(N*N).fill(9);for(let c=0;c<N*N;c++)if(H[c]>.1){D[c]=0;any||=J[c]<APRON_IN+1;}if(any){chamfer(D);yield;const O=new Float32Array(N*N);for(let c=0;c<N*N;c++)O[c]=D[c]>1.4?0:9;chamfer(O);for(let j=1;j<n;j++)for(let i=1;i<n;i++){const c=j*N+i,k=Math.min(1,APRON_IN-J[c]);if(k>0&&G[c]>openAir+.03){const v=Math.max(O[c]-1.4+APRON*k,APRON*k-D[c]);if(v>0){on[c]|=2;rim[c]=Math.max(rim[c],v);}}}}}yield;
 const Y=new Float32Array(N*N).fill(SINK),tone=new Float32Array(N*N).fill(1),/** how much still water stands over the sand here, 0..1 */wet=new Float32Array(N*N);
 for(let j=1;j<n;j++){for(let i=1;i<n;i++){const c=j*N+i;if(!on[c])continue;const h=H[c];Y[c]=on[c]&2?Math.max(mix(SINK,LIFT,ss(0,.07,rim[c])),h>0?h+SINK*(1-ss(0,.08,h)):SINK)/* its rim dips under the beach in a soft line */:h+SINK*(1-ss(.0,.08,h))/* the edge dips under the beach or the water in a soft line, not from point to point */;
   if(h<0){/* painted: the light on the slope against that on flat sand, and the shade the far side throws */const gx=(H[c+1]-H[c-1])*iq*.5,gz=(H[c+N]-H[c-N])*iq*.5,l=Math.hypot(gx,1,gz),d=Math.max(0,(-gx*sun[0]+sun[1]-gz*sun[2])/l)/sun[1],x=x0+i*q,z=z0+j*q;let shade=1;for(let k=1;k<7;k++){const s=k*.1,over=at(x+sun[0]/flat*s,z+sun[2]/flat*s)-h-s*sun[1]/flat;if(over>0)shade=Math.min(shade,1-ss(0,.09,over));}
    tone[c]=1+((.42+.58*Math.min(1.12,d)*(.25+.75*shade))*(1-.34*Math.min(1,-h/.14))-1)*ss(.015,.06,-h);/* only where it reaches under the island's own sea does water stand in it; else its floor is damp and dark, as in the building view */wet[c]=(1-Math.exp(-7*Math.max(0,openAir-G[c]-h)))*ss(.045,.1,-h)*(1-ss(.1,.8,J[c]));tone[c]=mix(Math.max(.24,tone[c]*(1-.36*(1-shade)*ss(.03,.1,-h))),1,wet[c]*.6);}
   else {/* the shade in a corner (sandShaders.ts contact) */const x=x0+i*q,z=z0+j*q;let a=0;for(const [u,v] of [[1,.3],[-.3,1],[-1,-.3],[.3,-1]])a+=Math.max(0,Math.min(1,(at(x+u*.13,z+v*.13)-h-.03)*2.6))+Math.max(0,Math.min(1,(at(x+u*.3,z+v*.3)-h-.05)*1.3));tone[c]=1-Math.min(1,a*.4)*mix(.5,.16,ss(.03,.14,h))*ss(.004,.03,h);
    /* a steep side a little darker than what looks up: the island's flat light shows both alike, and the battlements read as loose stones on a ridge */const gx=(H[c+1]-H[c-1])*iq*.5,gz=(H[c+N]-H[c-N])*iq*.5;tone[c]*=1-(.13+.1*(1-facing(-gx,1,-gz)))*ss(.5,2,Math.hypot(gx,gz))*ss(.05,.16,h);
    /* by the water low sand is wet, as the beach beside it */tone[c]*=1-.13*(1-ss(.2,1.8,J[c]))*(1-ss(.05,.3,h));/* a hole has a light lip */if(hole[c]<.15)tone[c]*=1+.09*ss(0,.03,hole[c])*(1-ss(.05,.15,hole[c]));}}if(j%24===0)yield;}
 for(const {t,gy,S} of towers){/* the sand of the drum itself ends in a ring of teeth just outside the drawn drum, worst between two towers: there it is no higher than the sand further out */const [i0,i1]=span(t.x,t.x,.55*S,x0),[j0,j1]=span(t.z,t.z,.55*S,z0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const c=j*N+i,u=x0+i*q-t.x,v=z0+j*q-t.z,r=Math.hypot(u,v);if(r<.38*S||r>=.55*S||Y[c]<=gy+.1*S)continue;const x=t.x+u/r*.58*S,z=t.z+v/r*.58*S;Y[c]=Math.min(Y[c],Math.max(gy+.1*S,towers.some(o=>o.t!==t&&Math.hypot(o.t.x-x,o.t.z-z)<.56*o.S)?0:at(x,z)+.03));}}
 for(const {t,S} of towers){/* under a drum the sand is not seen */const [i0,i1]=span(t.x,t.x,.38,x0),[j0,j1]=span(t.z,t.z,.38,z0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(Math.hypot(x0+i*q-t.x,z0+j*q-t.z)<.38*S){Y[j*N+i]=Math.min(Y[j*N+i],TOWER_FOOT.h*S);tone[j*N+i]=1;}}

 // ---- the net: how wrong a triangle is if it is not cut (its height, and the tone of a painted hole), from the smallest up
 const err=new Float32Array(N*N),tris=n*n*2-2,parents=tris-n*n;
 for(let k=tris-1;k>=0;k--){let id=k+2,ax=0,ay=0,bx=0,by=0,cx=0,cy=0;if(id&1)bx=by=cx=n;else ax=ay=cy=n;while((id>>=1)>1){const mx=(ax+bx)>>1,my=(ay+by)>>1;if(id&1){bx=ax;by=ay;ax=cx;ay=cy;}else {ax=bx;ay=by;bx=cx;by=cy;}cx=mx;cy=my;}
  const mx=(ax+bx)>>1,my=(ay+by)>>1,m=my*N+mx,a=ay*N+ax,b=by*N+bx,e=Math.max(Math.abs((Y[a]+G[a]+Y[b]+G[b])/2-Y[m]-G[m])*(Math.max(Y[a],Y[b],Y[m])<=LIFT+.001?.2:1)/* the thin sheet's own rim need not be fine */,Math.max(Math.abs((tone[a]+tone[b])/2-tone[m]),Math.abs((wet[a]+wet[b])/2-wet[m]))*(on[m]&2?.12:.03),/* where sand meets bare beach every triangle is small: a long one would lie over the beach and throw a slab of shadow */Math.abs(ax-bx)+Math.abs(ay-by)>4*Math.max(1,.05*iq)&&Math.max(Y[a],Y[b],Y[cy*N+cx])>LOW&&Math.min(Y[a],Y[b],Y[cy*N+cx])<LOW?1:0);if(e>err[m])err[m]=e;
  if(k<parents){const l=((ay+cy)>>1)*N+((ax+cx)>>1),r=((by+cy)>>1)*N+((bx+cx)>>1),v=Math.max(err[l],err[r]);if(v>err[m])err[m]=v;}if(k%16384===0)yield;}
 let worst=.008,faces:number[]=[];const cut=(ax:number,ay:number,bx:number,by:number,cx:number,cy:number)=>{const mx=(ax+bx)>>1,my=(ay+by)>>1;if(Math.abs(ax-cx)+Math.abs(ay-cy)>1&&err[my*N+mx]>worst)  {cut(cx,cy,ax,ay,mx,my);cut(bx,by,cx,cy,mx,my);}else {const a=ay*N+ax,b=by*N+bx,c=cy*N+cx;if(Y[a]>LOW||Y[b]>LOW||Y[c]>LOW)faces.push(a,b,c);}};
 for(;;){faces=[];cut(0,0,n,n,n,0);cut(n,n,0,0,0,n);if(faces.length/3<=size.most*(f.towers.length>30?.7:1)||worst>.12)break;worst*=1.35;yield;}yield;

 // ---- corners
 const P:number[]=[],Q:number[]=[],C:number[]=[],R:number[]=[],I:number[]=[],base=mul(lin(SAND),.9).map((v,i)=>i===2?v*1.055:v) as unknown as V3/* measured in the game: the beach's own ground tint takes this much */,
  TEAL:V3=[.25,.485,.41]/* the sea's colour on sand in full light */;
 let o:readonly [number,number]|null=null;/* what stands is as high as the ground under its middle */const
  v=(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:V3,rib=0,whole=1)=>{const l=Math.hypot(nx,ny,nz)||1;const g=o?land(o[0],o[1]):land(x,z),Y=y+g;P.push(x,Y,z);Q.push(nx/l,ny/l,nz/l);C.push(c[0],c[1],c[2]);/* the second number: how far the depth is drawn forward (previewMaterial): over the shore's strip, not over the sea itself */R.push(rib,(1-ss(2.6,4.4,inland(x,z)))*ss(-.02,.005,y)*ss(openAir+.02,openAir+.12,Y),/* the third: how closed the sheet is; at its rim it breaks up into grains */whole);return P.length/3-1;};
 let lowest=0;{const id=new Int32Array(N*N).fill(-1),corner=(c:number)=>{if(id[c]>=0)return id[c];const h=H[c],i=c%N,j=(c/N)|0,up=h<=.012||i<1||j<1||i>=n||j>=n,gx=up?0:(H[c+1]-H[c-1])*iq*.5,gz=up?0:(H[c+N]-H[c-N])*iq*.5,l=1/Math.hypot(gx,1,gz),
     /* the light falls on the broad form (over 5 cells), low and loose sand is lit softly: the island's light has steps, each small slope became a hard patch */k=ss(.02,.22,h)*mix(.45,1,ss(.3,.7,K[c])),wide=!up&&i>1&&j>1&&i<n-1&&j<n-1,ux=wide?(H[c+2]-H[c-2]+H[c+N+2]-H[c+N-2]+H[c-N+2]-H[c-N-2])*iq/12:gx,uz=wide?(H[c+2*N]-H[c-2*N]+H[c+2*N+1]-H[c-2*N+1]+H[c+2*N-1]-H[c-2*N-1])*iq/12:gz;
    return id[c]=v(x0+i*q,Y[c],z0+j*q,-ux*k,1,-uz*k,wet[c]>.004?[mix(base[0],TEAL[0],wet[c])*tone[c],mix(base[1],TEAL[1],wet[c])*tone[c],mix(base[2],TEAL[2],wet[c])*tone[c]]:H[c]<-.02?[base[0]*tone[c],base[1]*tone[c]*(1-.07*ss(.02,.09,-H[c])),base[2]*tone[c]*(1-.12*ss(.02,.09,-H[c])+/* the shade is cool, as in the building view */.2*(1-ss(.3,.7,tone[c])))]:mul(base,tone[c]),up?0:ss(.03,.14,h)*K[c]*(1-ss(.45,.8,l)),(on[c]&2)&&h<.03?ss(0,.28,rim[c]):1);};
  let low=0;for(const tall of [false,true]){if(tall)low=I.length;for(let k=0;k<faces.length;k+=3){if(Math.max(Y[faces[k]],Y[faces[k+1]],Y[faces[k+2]])>.24!==tall)continue;const a=corner(faces[k]),b=corner(faces[k+1]),d=corner(faces[k+2]),ux=P[b*3]-P[a*3],uz=P[b*3+2]-P[a*3+2],wX=P[d*3]-P[a*3],wZ=P[d*3+2]-P[a*3+2];if(uz*wX-ux*wZ>0)I.push(a,b,d);else I.push(a,d,b);if(k%6000===0)yield;}}lowest=low;}yield;
 const sand=I.length/3,put=(g:T.BufferGeometry,x:number,y:number,z:number,c?:V3,rot=0,tall=1,rib=0,S=1)=>{const p=g.attributes.position,w=g.attributes.normal,k=g.attributes.color,o=P.length/3,cs=Math.cos(rot),sn=Math.sin(rot);
  for(let i=0;i<p.count;i++){const X=p.getX(i),Z=p.getZ(i),a=w.getX(i),b=w.getZ(i);v(x+(X*cs+Z*sn)*S,y+p.getY(i)*tall,z+(Z*cs-X*sn)*S,a*cs+b*sn,w.getY(i),-a*sn+b*cs,c??[k.getX(i),k.getY(i),k.getZ(i)],rib);}
  if(g.index)for(let i=0;i<g.index.count;i++)I.push(o+g.index.getX(i));else for(let i=0;i<p.count;i++)I.push(o+i);};
 // ---- the drums, their battlements (sandRoom.ts towerGeo: its proportions, from .4 m under the ground up)
 const many=towers.length>30?2:towers.length>14?1:0/* the more towers, the fewer triangles each */,seg=[size.seg,Math.min(size.seg,18),9][many],box=softBox([size.cut,Math.min(1,size.cut),0][many]),prof:readonly (readonly [number,number,number])[]=/* radius, share of the height, how far it looks up */[[.455,.35,.06],[.445,.5,.07],[.43,.7,.08],[.415,.9,.1],[.405,.96,.35],[.385,.99,.75],[.35,1,1]];
 for(const {t,gy,top,S} of towers){o=[t.x,t.z];const foot=gy-.4*S,tall=top-foot,rows:[number,number,number,number][]=[[.47,Math.min(gy,.03)-.08,.05,.8],[.462,gy+.03*S,.05,.82],[.457,gy+.13*S,.05,.98],...prof.filter(p=>foot+p[1]*tall>gy+.18*S).map(([r,k,u])=>[r,foot+k*tall,u,1] as [number,number,number,number])];let was:number[]|null=null;
  for(const [r,y,u,k] of rows){const now:number[]=[];for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,s=Math.sin(a),c=Math.cos(a);now.push(v(t.x+s*r*S,y,t.z+c*r*S,s*(1-u),u,c*(1-u),mul(base,k*(1-(.13+.12*(1-facing(s,.05,c)))*(1-ss(.1,.75,u)))),u<.3?1:0));}if(was)for(let i=0;i<seg;i++){const j=(i+1)%seg;I.push(was[i],was[j],now[j],was[i],now[j],now[i]);}was=now;}
  {const m=v(t.x,top-.005,t.z,0,1,0,mul(base,.95));for(let i=0;i<seg;i++)I.push(was![i],was![(i+1)%seg],m);}
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;put(box,t.x+Math.sin(a)*.31*S,foot+1.06*tall,t.z+Math.cos(a)*.31*S,base,a,tall,0,S);}yield;}
 box.dispose();
 const flag=(x:number,y:number,z:number,colour:number,S=1)=>{o=[x,z];const c=lin(FLAGS[colour%FLAGS.length]),pole=new T.BoxGeometry(.035*S,.8*S,.035*S);put(pole,x,y+.4*S,z,lin('#6b4d33'));pole.dispose();
  // a pennant with a little belly
  const row=[[0,.79,.49,0],[.24,.725,.55,.045],[.52,.645,.645,-.015]].map(([u,a,b,w])=>[v(x+u*S,y+a*S,z+w*S,-.15,.25,1,c),v(x+u*S,y+b*S,z+w*S,-.15,.25,1,mul(c,.86))]);for(const [a,b] of [[row[0],row[1]],[row[1],row[2]]])I.push(a[0],a[1],b[1],a[0],b[1],b[0]);};
 const g=(x:number,z:number)=>Math.max(0,at(x,z)),once=(q:T.BufferGeometry,...a:[number,number,number,V3?])=>{put(q,...a);q.dispose();};
 for(const t of f.towers)if(t.flag>=0)flag(t.x,stands.has(t)?Math.max(0,t.g-baseAt(t.z))+t.h-.05:g(t.x,t.z)-.22,t.z,t.flag,flagSize(t));
 // ---- the goal, the ball, the flags in the sand, the bucket
 let solid=0;
 {const shape=propShapes(merge);o=[ball[0],ball[1]];const gy=Math.min(g(goal[0]-.9,goal[1]+.1),g(goal[0]+.9,goal[1]+.1));shape.shadow.dispose();shape.ring.dispose();once(shape.ball,ball[0],g(ball[0],ball[1])+BALL_R-.01,ball[1]);
  if(hasBucket(f)){o=BUCKET;const red=lin('#d8433f'),y=g(...BUCKET),X=BUCKET[0],Z=BUCKET[1],white=lin('#f4f1e6');once(new T.CylinderGeometry(.22,.165,.34,12,1,true),X,y+.16,Z,red);once(new T.TorusGeometry(.22,.018,5,14).rotateX(Math.PI/2),X,y+.33,Z,white);once(new T.SphereGeometry(.205,10,3,0,Math.PI*2,0,Math.PI/2).scale(1,.45,1),X,y+.3,Z,base);once(new T.TorusGeometry(.215,.011,4,12,Math.PI).rotateX(-1.15),X,y+.33,Z,white);}
  // the goal; its net comes last: it is left out of the shadow (a net's shadow is dots at this size)
  o=[goal[0],goal[1]];const from=I.length;once(shape.goal,goal[0],gy,goal[1]);const net=I.splice(from),thin=(i:number)=>C[i*3]<.9;for(const last of [false,true]){if(last)solid=I.length;for(let i=0;i<net.length;i+=3)if(thin(net[i])===last)I.push(net[i],net[i+1],net[i+2]);}}
 const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(P,3));out.setAttribute('normal',new T.Float32BufferAttribute(Q,3));out.setAttribute('color',new T.Float32BufferAttribute(C,3));out.setAttribute('ribs',new T.Float32BufferAttribute(R,3));out.setIndex(I);out.computeBoundingSphere();out.computeBoundingBox();out.userData={low:lowest,solid,sand,worst,lattice:n};return out;}

/** a battlement with rounded edges (sandRoom.ts softBox: half .095 and .085 wide, .085 of the drum's height) */
function softBox(n:number){const h=[.095,.085,.085],g=new T.BoxGeometry(2,2,2,n+1,n+1,n+1),p=g.attributes.position,q=g.attributes.normal;for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],k=v.reduce((s,w)=>s+Math.abs(w)**7,0)**(-1/7),w=v.map(e=>e*k),m=w.map((e,j)=>Math.sign(e)*Math.abs(e)**6/h[j]),l=Math.hypot(m[0],m[1],m[2]);p.setXYZ(i,w[0]*h[0],w[1]*h[1],w[2]*h[2]);q.setXYZ(i,m[0]/l,m[1]/l,m[2]/l);}return g;}
function merge(parts:Part[]):T.BufferGeometry{const P:number[]=[],N:number[]=[],C:number[]=[],a=new T.Vector3(),nm=new T.Matrix3();
 for(const q of parts){const g=q.g.index?q.g.toNonIndexed():q.g,p=g.attributes.position,n=g.attributes.normal;if(q.m)nm.getNormalMatrix(q.m);for(let i=0;i<p.count;i++){a.fromBufferAttribute(p,i);if(q.m)a.applyMatrix4(q.m);P.push(a.x,a.y,a.z);a.fromBufferAttribute(n,i);if(q.m)a.applyMatrix3(nm).normalize();N.push(a.x,a.y,a.z);C.push(...q.c);}if(g!==q.g)g.dispose();q.g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g;}
