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
import {BALL_HOME,BALL_R,loadProps} from './sandProps';
import {propShapes,type Part} from './sandPropShapes';
import {GOAL,TOWER_FOOT,WALLS,wallAt,wallEdge,wallPhase,crenAt,baseAt} from './sandSim';
import {spotToWorld,type PreviewField,type SandSpot} from './sandSpots';

type V3=readonly [number,number,number];
const SAND='#f1d6a1'/* fields.ts continuous-sandy-shore */,FLAGS=['#e5484d','#f5b83d','#3d7ef5','#2fa86a','#f08ac0','#f4f1e6'],SINK=-.04/* rims end under the beach */,LOW=SINK+.001/* over this: not sunk (the heights are 32 bit numbers) */,LIFT=.014/* a hole's sheet over it */,/** ... and the apron's: this wide, down to the waterline from this z on */APRON=.5,APRON_TO=7.5;
export type PreviewSize={/** lattice (m) */cell:number;/** triangles for the sand */most:number;/** a tower's sides, its battlements' cuts */seg:number;cut:number};
export const PREVIEW_WIDE:PreviewSize={cell:.05,most:22000,seg:32,cut:2},PREVIEW_PHONE:PreviewSize={cell:.0625,most:11000,seg:18,cut:1};
const lin=(c:string):V3=>{const k=new T.Color(c);return [k.r,k.g,k.b];},mul=(c:V3,k:number):V3=>[c[0]*k,c[1]*k,c[2]*k],ss=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},mix=(a:number,b:number,k:number)=>a+(b-a)*k;

/** The one material: the island's light and shadows, and the pressed layers of packed sand on steep sides (the building view's: uneven, here and there; sandShaders.ts sandLook), gone before they would shimmer. */
export function previewMaterial():T.MeshLambertMaterial{const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 m.onBeforeCompile=s=>{s.vertexShader='attribute float ribs;varying float vRib;varying vec3 vPlot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPlot=position;vRib=ribs;').replace('#include <project_vertex>',`#include <project_vertex>
{/* the island's shore strip is drawn up to .3 m in front of where it lies (waterSurface.ts SHORE_PULL_GLSL): its foam and wet sand lay over the castle's walls. By the water the castle's depth is drawn forward a little more; nothing moves on the screen */float k=.34*(1.-smoothstep(6.,9.,position.z))*max(smoothstep(.03,.2,position.y),smoothstep(3.4,4.2,position.z)*smoothstep(-.02,.005,position.y))/* in the water low sand lies under the strip: wet sand and water run over its edge */;gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-k/max(length(mvPosition.xyz),1.)),1.);}`);
  s.fragmentShader=`varying float vRib;varying vec3 vPlot;
float shash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float snoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(shash(i),shash(i+vec2(1,0)),f.x),mix(shash(i+vec2(0,1)),shash(i+vec2(1,1)),f.x),f.y);}
`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
{float e=vRib*(1.-smoothstep(.02,.05,length(fwidth(vPlot))));if(e>.01){vec2 p=vPlot.xz,g=vec2(p.x+p.y,vPlot.y);float l=vPlot.y*12.+.5*snoise(p*2.3)+.25*snoise(g*vec2(5.,2.));diffuseColor.rgb*=1.-.16*e*smoothstep(.45,.7,abs(fract(l)*2.-1.))*(.25+.75*snoise(vec2(g.x*3.1,floor(l)*4.7)));}}`);};
 m.customProgramCacheKey=()=>'sand-preview-2';return m;}

/** plot -> island: x along the shore, z inland, y over the beach */
export function previewMatrix(s:SandSpot,m:T.Matrix4):T.Matrix4{const ix=-s.sx,iz=-s.sz,o=spotToWorld(s,0,0);return m.set(iz,0,ix,o.x,0,1,0,s.y,-ix,0,iz,o.z,0,0,0,1);}

/** the bucket that says "you can build here", where no castle stands on it */
const BUCKET=[12.4,10.6] as const;export const hasBucket=(f:PreviewField)=>f.up(...BUCKET)<.1;
/** The net throws no shadow, nor does low sand (its shadow was hard flat patches on the beach): fewer triangles in the shadow pass too. */
export function shadowWithoutNet(m:T.Mesh){m.onBeforeShadow=()=>{const g=m.geometry,u=g.userData as {low:number;solid:number};g.setDrawRange(u.low,u.solid-u.low);};m.onAfterShadow=()=>{m.geometry.setDrawRange(0,Infinity);};}
/** The goal's frame as island obstacles: nobody walks through its posts or its back. */
export function goalObstacles(spot:SandSpot){const g=loadProps(spot.id)?.g??[GOAL.x,GOAL.z];return ([[-.9,.1],[.9,.1],[-.9,.4],[.9,.4],[-.9,.7],[-.45,.7],[0,.7],[.45,.7],[.9,.7]] as const).map(([u,w])=>{const p=spotToWorld(spot,g[0]+u,g[1]+w);return {x:p.x,z:p.z,w:.2,d:.2,cornerRadius:.1};});}

/** All at once (tests, tools). */
export function previewGeometry(spot:SandSpot,f:PreviewField,sunOffset:V3,size=PREVIEW_WIDE):T.BufferGeometry{const it=build(spot,f,sunOffset,size);for(;;){const r=it.next();if(r.done)return r.value;}}
/** A few milliseconds at a time: no frame is held up. null = `alive` said stop. */
export async function previewSoon(spot:SandSpot,f:PreviewField,sunOffset:V3,size:PreviewSize,alive:()=>boolean):Promise<T.BufferGeometry|null>{const it=build(spot,f,sunOffset,size);for(;;){const end=performance.now()+4;do{const r=it.next();if(r.done)return r.value;}while(performance.now()<end);await new Promise<void>(r=>setTimeout(r,0));if(!alive())return null;}}

function* build(spot:SandSpot,f:PreviewField,sunOffset:V3,size:PreviewSize):Generator<undefined,T.BufferGeometry>{
 const props=loadProps(spot.id),goal=props?props.g:[GOAL.x,GOAL.z],ball=props?props.b:[BALL_HOME.x,BALL_HOME.z],A=f.area,raw=f.loose??f.up;
 // ---- the sun, in plot axes
 const ix=-spot.sx,iz=-spot.sz,sl=Math.hypot(...sunOffset),wx=sunOffset[0]/sl,wz=sunOffset[2]/sl,sun:V3=[wx*iz-wz*ix,sunOffset[1]/sl,wx*ix+wz*iz],flat=Math.hypot(sun[0],sun[2]);
 // ---- how far the castle reaches
 let x0=99,x1=-99,z0=99,z1=-99;const reach=(x:number,z:number,r:number)=>{x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);z0=Math.min(z0,z-r);z1=Math.max(z1,z+r);};
 for(const t of f.towers)reach(t.x,t.z,.7);if(f.loose)for(const w of f.walls){reach(w[0],w[1],.4);reach(w[2],w[3],.4);}
 {const S=.15;let n=0;for(let z=A.z0;z<A.z0+A.d;z+=S){for(let x=A.x0;x<A.x0+A.w;x+=S)if(Math.abs(raw(x,z))>.025)reach(x,z,.2);if(++n%24===0)yield;}}
 if(x1<x0)reach(8,8,1);x0-=.3;z0-=.3;x1+=.3;z1+=.3;
 const side=Math.max(x1-x0,z1-z0);let n=128;while(n<512&&n*size.cell<side)n*=2;const q=Math.max(size.cell,side/n),N=n+1,H=new Float32Array(N*N),K=new Float32Array(N*N),iq=1/q;x0=(x0+x1-n*q)/2;z0=(z0+z1-n*q)/2;
 // ---- the field: the save itself, or the coach's lines pressed into it as the engine does
 for(let j=0;j<N;j++){const z=z0+j*q;for(let i=0;i<N;i++){const x=x0+i*q;if(x>=A.x0&&z>=A.z0&&x<=A.x0+A.w&&z<=A.z0+A.d){H[j*N+i]=raw(x,z);K[j*N+i]=f.loose?.25:f.pack(x,z);}}if(j%16===0)yield;}
 const span=(a:number,b:number,r:number,o:number)=>[Math.max(0,Math.ceil((Math.min(a,b)-r-o)*iq)),Math.min(n,Math.floor((Math.max(a,b)+r-o)*iq))] as const;
 if(f.loose){const ph=wallPhase(f.walls);let k=-1;for(const w of f.walls){k++;const e=wallEdge(w[4]),u=w[2]-w[0],v=w[3]-w[1],L=u*u+v*v||1,[i0,i1]=span(w[0],w[2],e+.1,x0),[j0,j1]=span(w[1],w[3],e+.1,z0);
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=x0+i*q-w[0],z=z0+j*q-w[1],s=Math.max(0,Math.min(1,(x*u+z*v)/L)),y=wallAt(Math.hypot(x-u*s,z-v*s),e,WALLS[w[4]].h+crenAt(mix(ph[k][0],ph[k][1],s))),c=j*N+i;if(y>0&&y>=H[c]){H[c]=y;K[c]=1;}}if(k%24===23)yield;}}
 /* single teeth (what waves leave of a wall, read on a coarse net) go: no point stands far over all but two of its neighbours. Then loose sand is drawn a little smoothed, packed sand half as much (sandEnginePhysics.ts VIEW) */
 {const was=H.slice(),v=new Float64Array(8);for(let j=1;j<n;j++){for(let i=1;i<n;i++){const c=j*N+i;if(was[c]<.1)continue;v[0]=was[c-1];v[1]=was[c+1];v[2]=was[c-N];v[3]=was[c+N];v[4]=was[c-N-1];v[5]=was[c-N+1];v[6]=was[c+N-1];v[7]=was[c+N+1];v.sort();H[c]=Math.min(was[c],v[5]+.03);}if(j%32===0)yield;}}
 {const was=H.slice();for(let j=1;j<n;j++){for(let i=1;i<n;i++){const c=j*N+i,l=1-.5*ss(.55,.8,K[c]);if(l>0&&(was[c]!==0||was[c-1]!==0||was[c+1]!==0||was[c-N]!==0||was[c+N]!==0))H[c]=mix(was[c],(was[c]*4+2*(was[c-1]+was[c+1]+was[c-N]+was[c+N])+was[c-N-1]+was[c-N+1]+was[c+N-1]+was[c+N+1])/16,l);}if(j%64===0)yield;}}
 const at=(x:number,z:number)=>{const u=Math.max(0,Math.min(n-.001,(x-x0)*iq)),v=Math.max(0,Math.min(n-.001,(z-z0)*iq)),i=u|0,j=v|0,a=u-i,b=v-j,c=j*N+i;return (H[c]*(1-a)+H[c+1]*a)*(1-b)+(H[c+N]*(1-a)+H[c+N+1]*a)*b;};

 // ---- a tower that stands is drawn as a drum over its own sand; of one that fell the sand is what is left
 const towers=f.towers.map(t=>({t,gy:Math.max(0,t.g-baseAt(t.z)),top:0})).filter(o=>{o.top=o.gy+o.t.h;let a=0;for(let i=0;i<6;i++)a+=at(o.t.x+Math.sin(i*1.0472)*.168,o.t.z+Math.cos(i*1.0472)*.168)/6;return f.loose||a>o.top-.3;}),stands=new Set(towers.map(o=>o.t));
 for(const {t} of towers){const [i0,i1]=span(t.x,t.x,TOWER_FOOT.r,x0),[j0,j1]=span(t.z,t.z,TOWER_FOOT.r,z0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const r=Math.hypot(x0+i*q-t.x,z0+j*q-t.z),g=Math.max(0,Math.min(1,(TOWER_FOOT.r-r)/(TOWER_FOOT.r-.42))),c=j*N+i;if(f.loose){const y=TOWER_FOOT.h*g*g;if(y>H[c]){H[c]=y;K[c]=1;}}}}

 // ---- what each lattice point shows: its height (under the beach where nobody built) and its tone
 const on=new Uint8Array(N*N);for(let j=1;j<n;j++)for(let i=1;i<n;i++){const c=j*N+i,h=H[c];if(h>.004)on[c]|=1;if(h<-.045)for(let b=-2;b<3;b++)for(let a=-2;a<3;a++){const d=c+b*N+a;if(d>=0&&d<on.length)on[d]|=2;}}yield;
 {/* the apron: .5 m round what stands by the water (a chamfer distance) */const D=new Float32Array(N*N).fill(9),a=q,b=q*1.4142,far=Math.min(n-1,Math.ceil((APRON_TO-z0)*iq));if(far>1){for(let c=0;c<(far+1)*N;c++)if(H[c]>.1)D[c]=0;for(let j=1;j<=far;j++)for(let i=1;i<n;i++){const c=j*N+i;D[c]=Math.min(D[c],D[c-1]+a,D[c-N]+a,D[c-N-1]+b,D[c-N+1]+b);}for(let j=far;j>0;j--)for(let i=n-1;i>0;i--){const c=j*N+i;D[c]=Math.min(D[c],D[c+1]+a,D[c+N]+a,D[c+N+1]+b,D[c+N-1]+b);if(z0+j*q>3.4&&D[c]<APRON*Math.min(1,(APRON_TO-z0-j*q)/1.5))on[c]|=2;}}}yield;
 const Y=new Float32Array(N*N).fill(SINK),tone=new Float32Array(N*N).fill(1);
 for(let j=1;j<n;j++){for(let i=1;i<n;i++){const c=j*N+i;if(!on[c])continue;const h=H[c];Y[c]=on[c]&2?Math.max(LIFT,h):h+SINK*(1-ss(.0,.08,h))/* the edge dips under the beach or the water in a soft line, not from point to point */;
   if(h<0){/* painted: the light on the slope against that on flat sand, and the shade the far side throws */const gx=(H[c+1]-H[c-1])*iq*.5,gz=(H[c+N]-H[c-N])*iq*.5,l=Math.hypot(gx,1,gz),d=Math.max(0,(-gx*sun[0]+sun[1]-gz*sun[2])/l)/sun[1],x=x0+i*q,z=z0+j*q;let shade=1;for(let k=1;k<7;k++){const s=k*.1,over=at(x+sun[0]/flat*s,z+sun[2]/flat*s)-h-s*sun[1]/flat;if(over>0)shade=Math.min(shade,1-ss(0,.09,over));}
    tone[c]=1+((.42+.58*Math.min(1.12,d)*(.25+.75*shade))*(1-.3*Math.min(1,-h/.4))-1)*ss(.02,.08,-h);}
   else {/* the shade in a corner (sandShaders.ts contact) */const x=x0+i*q,z=z0+j*q;let a=0;for(const [u,v] of [[1,.3],[-.3,1],[-1,-.3],[.3,-1]])a+=Math.max(0,Math.min(1,(at(x+u*.13,z+v*.13)-h-.03)*2.6))+Math.max(0,Math.min(1,(at(x+u*.3,z+v*.3)-h-.05)*1.3));tone[c]=1-Math.min(1,a*.4)*mix(.3,.1,ss(.03,.14,h))*ss(.012,.05,h);
    /* a steep side a little darker than what looks up: the island's flat light shows both alike, and the battlements read as loose stones on a ridge */const gx=(H[c+1]-H[c-1])*iq*.5,gz=(H[c+N]-H[c-N])*iq*.5;tone[c]*=1-.13*ss(.5,2,Math.hypot(gx,gz))*ss(.05,.16,h);
    /* by the water low sand is wet, as the beach beside it */tone[c]*=1-.13*(1-ss(3.6,5.6,z))*(1-ss(.05,.3,h));}}if(j%24===0)yield;}
 for(const {t,gy} of towers){/* the sand of the drum itself ends in a ring of teeth just outside the drawn drum, worst between two towers: there it is no higher than the sand further out */const [i0,i1]=span(t.x,t.x,.55,x0),[j0,j1]=span(t.z,t.z,.55,z0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const c=j*N+i,u=x0+i*q-t.x,v=z0+j*q-t.z,r=Math.hypot(u,v);if(r<.38||r>=.55||Y[c]<=gy+.1)continue;const x=t.x+u/r*.58,z=t.z+v/r*.58;Y[c]=Math.min(Y[c],Math.max(gy+.1,towers.some(o=>o.t!==t&&Math.hypot(o.t.x-x,o.t.z-z)<.56)?0:at(x,z)+.03));}}
 for(const {t} of towers){/* under a drum the sand is not seen */const [i0,i1]=span(t.x,t.x,.38,x0),[j0,j1]=span(t.z,t.z,.38,z0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(Math.hypot(x0+i*q-t.x,z0+j*q-t.z)<.38){Y[j*N+i]=Math.min(Y[j*N+i],TOWER_FOOT.h);tone[j*N+i]=1;}}

 // ---- the net: how wrong a triangle is if it is not cut (its height, and the tone of a painted hole), from the smallest up
 const err=new Float32Array(N*N),tris=n*n*2-2,parents=tris-n*n;
 for(let k=tris-1;k>=0;k--){let id=k+2,ax=0,ay=0,bx=0,by=0,cx=0,cy=0;if(id&1)bx=by=cx=n;else ax=ay=cy=n;while((id>>=1)>1){const mx=(ax+bx)>>1,my=(ay+by)>>1;if(id&1){bx=ax;by=ay;ax=cx;ay=cy;}else {ax=bx;ay=by;bx=cx;by=cy;}cx=mx;cy=my;}
  const mx=(ax+bx)>>1,my=(ay+by)>>1,m=my*N+mx,a=ay*N+ax,b=by*N+bx,e=Math.max(Math.abs((Y[a]+Y[b])/2-Y[m]),Math.abs((tone[a]+tone[b])/2-tone[m])*(on[m]&2?.12:.03),/* where sand meets bare beach every triangle is small: a long one would lie over the beach and throw a slab of shadow */Math.abs(ax-bx)+Math.abs(ay-by)>4&&Math.max(Y[a],Y[b],Y[cy*N+cx])>LOW&&Math.min(Y[a],Y[b],Y[cy*N+cx])<LOW?1:0);if(e>err[m])err[m]=e;
  if(k<parents){const l=((ay+cy)>>1)*N+((ax+cx)>>1),r=((by+cy)>>1)*N+((bx+cx)>>1),v=Math.max(err[l],err[r]);if(v>err[m])err[m]=v;}if(k%16384===0)yield;}
 let worst=.007,faces:number[]=[];const cut=(ax:number,ay:number,bx:number,by:number,cx:number,cy:number)=>{const mx=(ax+bx)>>1,my=(ay+by)>>1;if(Math.abs(ax-cx)+Math.abs(ay-cy)>1&&err[my*N+mx]>worst)  {cut(cx,cy,ax,ay,mx,my);cut(bx,by,cx,cy,mx,my);}else {const a=ay*N+ax,b=by*N+bx,c=cy*N+cx;if(Y[a]>LOW||Y[b]>LOW||Y[c]>LOW)faces.push(a,b,c);}};
 for(;;){faces=[];cut(0,0,n,n,n,0);cut(n,n,0,0,0,n);if(faces.length/3<=size.most*(f.towers.length>30?.7:1)||worst>.12)break;worst*=1.35;yield;}yield;

 // ---- corners
 const P:number[]=[],Q:number[]=[],C:number[]=[],R:number[]=[],I:number[]=[],base=mul(lin(SAND),.9)/* measured in the game: the beach's own ground tint takes this much */,
  v=(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:V3,rib=0)=>{const l=Math.hypot(nx,ny,nz)||1;P.push(x,y,z);Q.push(nx/l,ny/l,nz/l);C.push(c[0],c[1],c[2]);R.push(rib);return P.length/3-1;};
 let lowest=0;{const id=new Int32Array(N*N).fill(-1),corner=(c:number)=>{if(id[c]>=0)return id[c];const h=H[c],i=c%N,j=(c/N)|0,up=h<=.012||i<1||j<1||i>=n||j>=n,gx=up?0:(H[c+1]-H[c-1])*iq*.5,gz=up?0:(H[c+N]-H[c-N])*iq*.5,l=1/Math.hypot(gx,1,gz),
     /* the light falls on the broad form (over 5 cells), low and loose sand is lit softly: the island's light has steps, each small slope became a hard patch */k=ss(.02,.22,h)*mix(.45,1,ss(.3,.7,K[c])),wide=!up&&i>1&&j>1&&i<n-1&&j<n-1,ux=wide?(H[c+2]-H[c-2]+H[c+N+2]-H[c+N-2]+H[c-N+2]-H[c-N-2])*iq/12:gx,uz=wide?(H[c+2*N]-H[c-2*N]+H[c+2*N+1]-H[c-2*N+1]+H[c+2*N-1]-H[c-2*N-1])*iq/12:gz;
    return id[c]=v(x0+i*q,Y[c],z0+j*q,-ux*k,1,-uz*k,mul(base,tone[c]),up?0:ss(.03,.14,h)*K[c]*(1-ss(.45,.8,l)));};
  let low=0;for(const tall of [false,true]){if(tall)low=I.length;for(let k=0;k<faces.length;k+=3){if(Math.max(Y[faces[k]],Y[faces[k+1]],Y[faces[k+2]])>.24!==tall)continue;const a=corner(faces[k]),b=corner(faces[k+1]),d=corner(faces[k+2]),ux=P[b*3]-P[a*3],uz=P[b*3+2]-P[a*3+2],wX=P[d*3]-P[a*3],wZ=P[d*3+2]-P[a*3+2];if(uz*wX-ux*wZ>0)I.push(a,b,d);else I.push(a,d,b);if(k%6000===0)yield;}}lowest=low;}yield;
 const sand=I.length/3,put=(g:T.BufferGeometry,x:number,y:number,z:number,c?:V3,rot=0,tall=1,rib=0)=>{const p=g.attributes.position,w=g.attributes.normal,k=g.attributes.color,o=P.length/3,cs=Math.cos(rot),sn=Math.sin(rot);
  for(let i=0;i<p.count;i++){const X=p.getX(i),Z=p.getZ(i),a=w.getX(i),b=w.getZ(i);v(x+X*cs+Z*sn,y+p.getY(i)*tall,z-X*sn+Z*cs,a*cs+b*sn,w.getY(i),-a*sn+b*cs,c??[k.getX(i),k.getY(i),k.getZ(i)],rib);}
  if(g.index)for(let i=0;i<g.index.count;i++)I.push(o+g.index.getX(i));else for(let i=0;i<p.count;i++)I.push(o+i);};
 // ---- the drums, their battlements (sandRoom.ts towerGeo: its proportions, from .4 m under the ground up)
 const many=towers.length>30?2:towers.length>14?1:0/* the more towers, the fewer triangles each */,seg=[size.seg,Math.min(size.seg,18),9][many],box=softBox([size.cut,Math.min(1,size.cut),0][many]),prof:readonly (readonly [number,number,number])[]=/* radius, share of the height, how far it looks up */[[.455,.35,.06],[.445,.5,.07],[.43,.7,.08],[.415,.9,.1],[.405,.96,.35],[.385,.99,.75],[.35,1,1]];
 for(const {t,gy,top} of towers){const foot=gy-.4,tall=top-foot,rows:[number,number,number,number][]=[[.47,Math.min(gy,.03)-.08,.05,.86],[.462,gy+.03,.05,.88],[.457,gy+.13,.05,1],...prof.filter(p=>foot+p[1]*tall>gy+.18).map(([r,k,u])=>[r,foot+k*tall,u,1] as [number,number,number,number])];let was:number[]|null=null;
  for(const [r,y,u,k] of rows){const now:number[]=[];for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,s=Math.sin(a),c=Math.cos(a);now.push(v(t.x+s*r,y,t.z+c*r,s*(1-u),u,c*(1-u),mul(base,k),u<.3?1:0));}if(was)for(let i=0;i<seg;i++){const j=(i+1)%seg;I.push(was[i],was[j],now[j],was[i],now[j],now[i]);}was=now;}
  {const m=v(t.x,top-.005,t.z,0,1,0,mul(base,.95));for(let i=0;i<seg;i++)I.push(was![i],was![(i+1)%seg],m);}
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;put(box,t.x+Math.sin(a)*.31,foot+1.06*tall,t.z+Math.cos(a)*.31,base,a,tall);}yield;}
 box.dispose();
 const flag=(x:number,y:number,z:number,colour:number)=>{const c=lin(FLAGS[colour%FLAGS.length]),pole=new T.BoxGeometry(.035,.8,.035);put(pole,x,y+.4,z,lin('#6b4d33'));pole.dispose();
  // a pennant with a little belly
  const row=[[0,.79,.55,0],[.16,.745,.6,.035],[.36,.675,.675,-.01]].map(([u,a,b,w])=>[v(x+u,y+a,z+w,-.15,.25,1,c),v(x+u,y+b,z+w,-.15,.25,1,mul(c,.86))]);for(const [a,b] of [[row[0],row[1]],[row[1],row[2]]])I.push(a[0],a[1],b[1],a[0],b[1],b[0]);};
 const g=(x:number,z:number)=>Math.max(0,at(x,z)),once=(q:T.BufferGeometry,...a:[number,number,number,V3?])=>{put(q,...a);q.dispose();};
 for(const t of f.towers)if(t.flag>=0)flag(t.x,stands.has(t)?Math.max(0,t.g-baseAt(t.z))+t.h-.05:g(t.x,t.z)-.22,t.z,t.flag);
 // ---- the goal, the ball, the flags in the sand, the bucket
 let solid=0;
 {const shape=propShapes(merge),gy=Math.min(g(goal[0]-.9,goal[1]+.1),g(goal[0]+.9,goal[1]+.1));shape.shadow.dispose();shape.ring.dispose();once(shape.ball,ball[0],g(ball[0],ball[1])+BALL_R-.01,ball[1]);for(const o of props?.f??[])flag(o[0],g(o[0],o[1])-.03,o[1],o[2]);
  if(hasBucket(f)){const red=lin('#d8433f'),y=g(...BUCKET),X=BUCKET[0],Z=BUCKET[1],white=lin('#f4f1e6');once(new T.CylinderGeometry(.22,.165,.34,12,1,true),X,y+.16,Z,red);once(new T.TorusGeometry(.22,.018,5,14).rotateX(Math.PI/2),X,y+.33,Z,white);once(new T.SphereGeometry(.205,10,3,0,Math.PI*2,0,Math.PI/2).scale(1,.45,1),X,y+.3,Z,base);once(new T.TorusGeometry(.215,.011,4,12,Math.PI).rotateX(-1.15),X,y+.33,Z,white);}
  // the goal; its net comes last: it is left out of the shadow (a net's shadow is dots at this size)
  const from=I.length;once(shape.goal,goal[0],gy,goal[1]);const net=I.splice(from),thin=(i:number)=>C[i*3]<.9;for(const last of [false,true]){if(last)solid=I.length;for(let i=0;i<net.length;i+=3)if(thin(net[i])===last)I.push(net[i],net[i+1],net[i+2]);}}
 const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(P,3));out.setAttribute('normal',new T.Float32BufferAttribute(Q,3));out.setAttribute('color',new T.Float32BufferAttribute(C,3));out.setAttribute('ribs',new T.Float32BufferAttribute(R,1));out.setIndex(I);out.computeBoundingSphere();out.computeBoundingBox();out.userData={low:lowest,solid,sand,worst,lattice:n};return out;}

/** a battlement with rounded edges (sandRoom.ts softBox: half .095 and .085 wide, .085 of the drum's height) */
function softBox(n:number){const h=[.095,.085,.085],g=new T.BoxGeometry(2,2,2,n+1,n+1,n+1),p=g.attributes.position,q=g.attributes.normal;for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],k=v.reduce((s,w)=>s+Math.abs(w)**7,0)**(-1/7),w=v.map(e=>e*k),m=w.map((e,j)=>Math.sign(e)*Math.abs(e)**6/h[j]),l=Math.hypot(m[0],m[1],m[2]);p.setXYZ(i,w[0]*h[0],w[1]*h[1],w[2]*h[2]);q.setXYZ(i,m[0]/l,m[1]/l,m[2]/l);}return g;}
function merge(parts:Part[]):T.BufferGeometry{const P:number[]=[],N:number[]=[],C:number[]=[],a=new T.Vector3(),nm=new T.Matrix3();
 for(const q of parts){const g=q.g.index?q.g.toNonIndexed():q.g,p=g.attributes.position,n=g.attributes.normal;if(q.m)nm.getNormalMatrix(q.m);for(let i=0;i<p.count;i++){a.fromBufferAttribute(p,i);if(q.m)a.applyMatrix4(q.m);P.push(a.x,a.y,a.z);a.fromBufferAttribute(n,i);if(q.m)a.applyMatrix3(nm).normalize();N.push(a.x,a.y,a.z);C.push(...q.c);}if(g!==q.g)g.dispose();q.g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g;}
