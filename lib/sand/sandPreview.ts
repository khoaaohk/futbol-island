/**
 * SAND-19 (Dec 22 2026, `lag_sand`): a beach's castle as the island shows it: the player's own saved castle where there is one, else the
 * coach's. Round towers with battlements, walls with the building view's own merlons, piles, a shaded moat, flags, the goal with its net
 * and the ball: ONE static mesh, one shared material (its own chunk, loaded when the first beach comes near).
 *  - walls come from their drawn lines (sandSim.ts: the same edge, slope and battlement metres), so they are smooth from any side; before,
 *    they were cut out of a 25 cm grid with flat facets;
 *  - sand is the beach's own colour in the island's own light; the castle takes the island's real shadows, and throws one while the player is
 *    near (sandIsland.ts SHADOW_NEAR); the foot of everything runs out flat into the beach;
 *  - a moat cannot cut the island's ground: a thin sheet over it carries the light and shade its slopes would have.
 */
import * as T from 'three';
import {BALL_HOME,BALL_R,loadProps} from './sandProps';
import {propShapes,type Part} from './sandPropShapes';
import {GOAL,CREN,CREN_P,TOWER_FOOT,WALLS,WALL_SIDE,wallEdge,wallRuns,wallPhase,baseAt,type SandWallSeg} from './sandSim';
import {spotToWorld,type PreviewField,type SandSpot} from './sandSpots';

type V3=readonly [number,number,number];
const SAND='#f1d6a1'/* fields.ts continuous-sandy-shore */,FLAGS=['#e5484d','#f5b83d','#3d7ef5','#2fa86a','#f08ac0','#f4f1e6'],SINK=-.03/* rims end just under the beach */,
 /** from this many towers / metres of wall on, each is drawn with fewer triangles */BIG={towers:14,wall:45} as const,/** ... and fewer still */HUGE={towers:30,wall:120} as const;
const lin=(c:string):V3=>{const k=new T.Color(c);return [k.r,k.g,k.b];},mul=(c:V3,k:number):V3=>[c[0]*k,c[1]*k,c[2]*k];

/** The one material: the island's light and shadows, and the pressed layers of packed sand on steep sides (the building view's), gone where they would shimmer. */
export function previewMaterial():T.MeshLambertMaterial{const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 m.onBeforeCompile=s=>{s.vertexShader='attribute float ribs;varying vec2 vRib;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRib=vec2(position.y,ribs);');
  s.fragmentShader='varying vec2 vRib;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{float r=vRib.x*17.;diffuseColor.rgb*=1.+vRib.y*(.075*sin(r*6.2832)+.03*sin(r*2.3))*(1.-smoothstep(.2,.55,fwidth(r)));}');};
 m.customProgramCacheKey=()=>'sand-preview';return m;}

/** plot -> island: x along the shore, z inland, y over the beach */
export function previewMatrix(s:SandSpot,m:T.Matrix4):T.Matrix4{const ix=-s.sx,iz=-s.sz,o=spotToWorld(s,0,0);return m.set(iz,0,ix,o.x,0,1,0,s.y,-ix,0,iz,o.z,0,0,0,1);}

/** the bucket that says "you can build here", where no castle stands on it */
const BUCKET=[12.4,10.6] as const;export const hasBucket=(f:PreviewField)=>f.up(...BUCKET)<.1;
/** The net throws no shadow: fewer triangles in the shadow pass too. */
export function shadowWithoutNet(m:T.Mesh){m.onBeforeShadow=()=>{m.geometry.setDrawRange(0,m.geometry.userData.solid as number);};m.onAfterShadow=()=>{m.geometry.setDrawRange(0,Infinity);};}
/** The goal's frame as island obstacles: nobody walks through its posts or its back. */
export function goalObstacles(spot:SandSpot){const g=loadProps(spot.id)?.g??[GOAL.x,GOAL.z];return ([[-.9,.1],[.9,.1],[-.9,.4],[.9,.4],[-.9,.7],[-.45,.7],[0,.7],[.45,.7],[.9,.7]] as const).map(([u,w])=>{const p=spotToWorld(spot,g[0]+u,g[1]+w);return {x:p.x,z:p.z,w:.2,d:.2,cornerRadius:.1};});}

export function previewGeometry(spot:SandSpot,f:PreviewField,sunOffset:readonly [number,number,number]):T.BufferGeometry{
 const P:number[]=[],N:number[]=[],C:number[]=[],R:number[]=[],I:number[]=[],base=mul(lin(SAND),.9)/* measured in the game: the beach's own ground tint takes this much */,
  v=(x:number,y:number,z:number,nx:number,ny:number,nz:number,c:V3,rib=0)=>{const l=Math.hypot(nx,ny,nz)||1;P.push(x,y,z);N.push(nx/l,ny/l,nz/l);C.push(c[0],c[1],c[2]);R.push(rib);return P.length/3-1;};
 /** a triangle turned so that it faces the way its first corner's normal does */
 const tri=(a:number,b:number,c:number)=>{const p=(i:number,k:number)=>P[i*3+k],ux=p(b,0)-p(a,0),uy=p(b,1)-p(a,1),uz=p(b,2)-p(a,2),wx=p(c,0)-p(a,0),wy=p(c,1)-p(a,1),wz=p(c,2)-p(a,2),nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;let d=0;for(const i of [a,b,c])d+=nx*N[i*3]+ny*N[i*3+1]+nz*N[i*3+2];
  if(nx*nx+ny*ny+nz*nz<1e-14)return;if(d<0)I.push(a,c,b);else I.push(a,b,c);};
 const quad=(a:number,b:number,c:number,d:number)=>{tri(a,b,c);tri(a,c,d);};
 const put=(g:T.BufferGeometry,x:number,y:number,z:number,c?:V3,rot=0)=>{const p=g.attributes.position,n=g.attributes.normal,k=g.attributes.color,at=P.length/3,cs=Math.cos(rot),sn=Math.sin(rot);
  for(let i=0;i<p.count;i++){const X=p.getX(i),Z=p.getZ(i),A=n.getX(i),B=n.getZ(i);v(x+X*cs+Z*sn,y+p.getY(i),z-X*sn+Z*cs,A*cs+B*sn,n.getY(i),-A*sn+B*cs,c??[k.getX(i),k.getY(i),k.getZ(i)]);}
  if(g.index)for(let i=0;i<g.index.count;i++)I.push(at+g.index.getX(i));else for(let i=0;i<p.count;i++)I.push(at+i);g.dispose();};
 // ---- the sun, in plot axes
 const ix=-spot.sx,iz=-spot.sz,sl=Math.hypot(...sunOffset),wx=sunOffset[0]/sl,wz=sunOffset[2]/sl,sun:V3=[wx*iz-wz*ix,sunOffset[1]/sl,wx*ix+wz*iz];

 // ---- walls
 const walls=f.walls.filter(w=>f.up((w[0]+w[2])/2,(w[1]+w[3])/2)>WALLS[w[4]].h*.42),runs=wallRuns(walls),phase=wallPhase(walls),metres=runs.reduce((a,r)=>a+r.len,0),lite=metres>BIG.wall||f.towers.length>BIG.towers,least=metres>HUGE.wall||f.towers.length>HUGE.towers;
 for(const r of runs){const size=walls[r.at][4],h=WALLS[size].h,e=wallEdge(size),line:{x:number;z:number;s:number}[]=[];
  line.push({x:walls[r.at][0],z:walls[r.at][1],s:phase[r.at][0]});for(let q=r.at;q<r.at+r.n;q++)line.push({x:walls[q][2],z:walls[q][3],s:phase[q][1]});
  const end=line[line.length-1].s;if(r.len<.06)continue;const closed=r.n>2&&Math.hypot(line[0].x-line[line.length-1].x,line[0].z-line[line.length-1].z)<.05;
  // where the battlements bend (crenAt: a clamped cosine), so four sections a merlon carry its exact shape
  const at:number[]=[0];for(let m=0;m<=end/CREN_P+1;m++)for(const u of least?[0,.5]:[.143,.357,.643,.857]){const s=(m+u)*CREN_P;if(s>.02&&s<end-.02)at.push(s);}at.push(end);
  const top=(s:number)=>h+CREN*Math.max(-1,Math.min(1,1.6*Math.cos(s*2*Math.PI/CREN_P)));
  const pos=(s:number)=>{let i=0;while(i<line.length-2&&line[i+1].s<s)i++;const a=line[i],b=line[i+1],k=b.s>a.s?Math.max(0,Math.min(1,(s-a.s)/(b.s-a.s))):0;return [a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k] as const;};
  const dir=(s:number)=>{const a=pos(Math.max(0,s-.09)),b=pos(Math.min(end,s+.09));let x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z);if(l<.02){const q=pos(Math.min(end,s+.11)),p=pos(Math.max(0,s-.11));x=q[0]-p[0];z=q[1]-p[1];l=Math.hypot(x,z)||1;}return [x/l,z/l] as const;};
  /** one section on one side: rim, foot, body top (sharp), and the walk on top */
  type Row={foot:number;low:number;hip:number;rim:number;lip:number;mid:number;s:number};
  const row=(cx:number,cz:number,ox:number,oz:number,H:number,s:number):Row=>{const E=e-H/WALL_SIDE,at=(d:number,y:number,u:number,k:number,rib=0)=>v(cx+ox*d,y,cz+oz*d,ox*(1-u),u+.32*(1-u),oz*(1-u),mul(base,k),rib);
   return {foot:at(e+.17,SINK,.93,.99),low:at(e+.03,.045,.55,.9),hip:at(e-.07,.21,0,.96,1),rim:at(E+.012,H-.03,.1,1,1),lip:at(E-.035,H,.9,1.03),mid:v(cx,H+.012,cz,0,1,0,mul(base,1.03)),s};};
  const join=(a:Row,b:Row)=>{if(lite){quad(a.foot,b.foot,b.low,a.low);quad(a.low,b.low,b.rim,a.rim);quad(a.rim,b.rim,b.mid,a.mid);return;}quad(a.foot,b.foot,b.low,a.low);quad(a.low,b.low,b.hip,a.hip);quad(a.hip,b.hip,b.rim,a.rim);quad(a.rim,b.rim,b.lip,a.lip);quad(a.lip,b.lip,b.mid,a.mid);};
  let pl:Row|null=null,pr:Row|null=null,fl:Row|null=null,fr:Row|null=null;
  for(const s of at){const [x,z]=pos(s),[dx,dz]=dir(s),H=top(s),l=row(x,z,-dz,dx,H,s),q=row(x,z,dz,-dx,H,s);if(pl&&pr){join(pl,l);join(pr,q);}else {fl=l;fr=q;}pl=l;pr=q;}
  if(closed&&pl&&pr&&fl&&fr){join(pl,fl);join(pr,fr);}
  else for(const [s,g] of [[0,-1],[end,1]] as const){const [x,z]=pos(s),[dx,dz]=dir(s);if(f.towers.some(t=>Math.hypot(t.x-x,t.z-z)<.3))continue;/* the end is in a tower */
   const a0=Math.atan2(dx*g,-dz*g),H=top(s);let p:Row|null=null;const n=least?2:lite?4:6;for(let i=0;i<=n;i++){const a=a0+(i/n)*Math.PI,ca=Math.cos(a),sa=Math.sin(a),q=row(x,z,ca,sa,H,s);if(p)join(p,q);p=q;}}}

 // ---- towers and flags
 const seg=least?8:lite?10:18,merlon=softBox(lite?1:2),rings:readonly (readonly [number,number,number,number])[]=/* radius, height (< .3: metres, else a share), how far the normal looks up, tone */[[TOWER_FOOT.r,SINK,.95,.99],[.57,.04,.75,.94],[.49,.13,.35,.88],[.463,.26,0,.95],[.445,.5,0,1],[.425,.8,0,1],[.412,.93,.25,1.02],[.385,.985,.7,1.04],[.34,1,1,1.02],[.2,.985,1,.95]],prof=lite?rings.filter((_,i)=>i!==1&&i!==4&&i!==5&&i!==7&&i!==9):rings;
 for(const t of f.towers){const gy=Math.max(0,t.g-baseAt(t.z)),H=gy+t.h,turn=t.x*1.7+t.z;let was:number[]|null=null;
  for(const [r,y,up,k] of prof){const Y=y<.3?y:H*y,now:number[]=[];for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,c=Math.cos(a),s=Math.sin(a);now.push(v(t.x+c*r,Y,t.z+s*r,c*(1-up),up+.07,s*(1-up),mul(base,k),up<.3?1:0));}
   if(was)for(let i=0;i<seg;i++){const j=(i+1)%seg;quad(was[i],was[j],now[j],now[i]);}was=now;}
  {const m=v(t.x,H*.98,t.z,0,1,0,mul(base,.93));for(let i=0;i<seg;i++)tri(was![i],was![(i+1)%seg],m);}
  for(let i=0;i<6;i++){const a=turn+i/6*Math.PI*2;put(merlon.clone(),t.x+Math.sin(a)*.315,H+.055,t.z+Math.cos(a)*.315,mul(base,1.03),a);}
  if(t.flag>=0)flag(t.x,H-.04,t.z,t.flag);}
 function flag(x:number,y:number,z:number,colour:number){const c=lin(FLAGS[colour%FLAGS.length]);put(new T.CylinderGeometry(.018,.022,.8,5,1,true),x,y+.4,z,lin('#6b4d33'));
  // a pennant with a little belly
  const row=[[0,.79,.55,0],[.16,.745,.6,.035],[.36,.675,.675,-.01]].map(([u,a,b,w])=>[v(x+u,y+a,z+w,-.15,.25,1,c),v(x+u,y+b,z+w,-.15,.25,1,mul(c,.86))]);quad(row[0][0],row[1][0],row[1][1],row[0][1]);quad(row[1][0],row[2][0],row[2][1],row[1][1]);}
 merlon.dispose();

 // ---- piles and moats: what the walls and towers do not explain, on a 12.5 cm sheet
 const sheet=(S:number):boolean=>{const A=f.area,nx=Math.floor(A.w/S)+1,nz=Math.floor(A.d/S)+1,near=new Uint8Array(nx*nz),h=new Float32Array(nx*nz),on=new Uint8Array(nx*nz);
  const mark=(x0:number,z0:number,x1:number,z1:number,r:number)=>{const i0=Math.max(0,Math.floor((Math.min(x0,x1)-r-A.x0)/S)),i1=Math.min(nx-1,Math.ceil((Math.max(x0,x1)+r-A.x0)/S)),j0=Math.max(0,Math.floor((Math.min(z0,z1)-r-A.z0)/S)),j1=Math.min(nz-1,Math.ceil((Math.max(z0,z1)+r-A.z0)/S)),u=x1-x0,w=z1-z0,L=u*u+w*w||1;
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=A.x0+i*S-x0,z=A.z0+j*S-z0,k=Math.max(0,Math.min(1,(x*u+z*w)/L));if(Math.hypot(x-u*k,z-w*k)<r)near[j*nx+i]=1;}};
  for(const w of walls)mark(w[0],w[1],w[2],w[3],wallEdge(w[4])+.22);for(const t of f.towers)mark(t.x,t.z,t.x,t.z,.74);
  let any=0;for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k++){h[k]=f.up(A.x0+i*S,A.z0+j*S);if(i>0&&j>0&&i<nx-1&&j<nz-1&&!near[k]&&Math.abs(h[k])>.035){on[k]=2;any++;}}
  if(any>3200&&S<.2)return false;/* much was moved here: wider cells */
  if(any){for(const [from,to] of [[2,3],[3,4]])for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;if(on[k]===from)for(const d of [1,-1,nx,-nx])if(!on[k+d])on[k+d]=to;}
   const id=new Int32Array(nx*nz).fill(-1),H=(i:number,j:number)=>h[Math.max(0,Math.min(nz-1,j))*nx+Math.max(0,Math.min(nx-1,i))];
   const vert=(i:number,j:number)=>{const k=j*nx+i;if(id[k]>=0)return id[k];const y=h[k],gx=(H(i+1,j)-H(i-1,j))/(2*S),gz=(H(i,j+1)-H(i,j-1))/(2*S),l=Math.hypot(gx,1,gz),flat=on[k]===2?1:on[k]===3?.55:0;let c=1,n:V3=[-gx/l,1/l,-gz/l];
    if(y<0){/* baked: the light on the slope against that on flat sand, and the shade the far side throws */const d=Math.max(0,(-gx*sun[0]+sun[1]-gz*sun[2])/l)/sun[1];let shade=1;for(let q=1;q<6;q++){const st=q*S*.8,X=(i*S+sun[0]*st)/S,Z=(j*S+sun[2]*st)/S,rise=st*sun[1]/Math.hypot(sun[0],sun[2]),over=H(Math.round(X),Math.round(Z))-y-rise;shade=Math.min(shade,1-Math.max(0,Math.min(1,over/.07)));}
     c=(.42+.58*Math.min(1.12,d)*(.25+.75*shade))*(1-.32*Math.min(1,-y/.4));c=1+(c-1)*Math.min(1,-y/.05);n=[0,1,0];}
    return id[k]=v(A.x0+i*S,flat?(Math.max(0,y)*(on[k]===2?1:.8)+.014)*flat:SINK,A.z0+j*S,n[0],n[1],n[2],mul(base,c));};
   for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=on[j*nx+i],b=on[j*nx+i+1],c=on[(j+1)*nx+i],d=on[(j+1)*nx+i+1];if(!a||!b||!c||!d||a+b+c+d>15)continue;const p=vert(i,j),q=vert(i+1,j),r=vert(i,j+1),s=vert(i+1,j+1);if((i+j)&1){tri(p,q,s);tri(p,s,r);}else {tri(p,q,r);tri(q,s,r);}}}return true;};
 {const S=Math.max(.125,Math.sqrt(f.area.w*f.area.d/26000));if(!sheet(S))sheet(Math.max(.21,S*1.7));}

 // ---- the goal, the ball, the flags in the sand, the bucket
 let solid=0;
 {const s=loadProps(spot.id),goal=s?s.g:[GOAL.x,GOAL.z],ball=s?s.b:[BALL_HOME.x,BALL_HOME.z],shape=propShapes(merge),Y=(x:number,z:number)=>Math.max(0,f.up(x,z)),gy=Math.min(Y(goal[0]-.9,goal[1]+.1),Y(goal[0]+.9,goal[1]+.1));
  shape.shadow.dispose();shape.ring.dispose();put(shape.ball,ball[0],Y(ball[0],ball[1])+BALL_R-.01,ball[1]);for(const q of s?.f??[])flag(q[0],Y(q[0],q[1])-.03,q[1],q[2]);
  if(hasBucket(f)){const red=lin('#d8433f'),y=Y(...BUCKET);put(new T.CylinderGeometry(.22,.165,.34,12,1,true),BUCKET[0],y+.16,BUCKET[1],red);put(new T.TorusGeometry(.22,.018,5,14).rotateX(Math.PI/2),BUCKET[0],y+.33,BUCKET[1],lin('#f4f1e6'));put(new T.SphereGeometry(.205,10,3,0,Math.PI*2,0,Math.PI/2).scale(1,.45,1),BUCKET[0],y+.3,BUCKET[1],base);put(new T.TorusGeometry(.215,.011,4,12,Math.PI).rotateX(-1.15),BUCKET[0],y+.33,BUCKET[1],lin('#f4f1e6'));}
  // the goal; its net comes last: it is left out of the shadow (a net's shadow is dots at this size)
  const at=I.length;put(shape.goal,goal[0],gy,goal[1]);const net=I.splice(at),thin=(i:number)=>C[i*3]<.9;for(const q of [false,true]){if(q)solid=I.length;for(let i=0;i<net.length;i+=3)if(thin(net[i])===q)I.push(net[i],net[i+1],net[i+2]);}}

 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('ribs',new T.Float32BufferAttribute(R,1));g.setIndex(I);g.computeBoundingSphere();g.computeBoundingBox();g.userData.solid=solid;return g;}

/** a battlement with rounded edges (sandRoom.ts softBox) */
function softBox(n:number){const h=[.095,.09,.085],g=new T.BoxGeometry(2,2,2,n,n,n),p=g.attributes.position,q=g.attributes.normal,N=n>1?8:12;for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],k=n>1?v.reduce((s,w)=>s+Math.abs(w)**N,0)**(-1/N):v[1]>0?.9:1,w=v.map(e=>e*k),m=w.map((e,j)=>Math.sign(e)*Math.abs(e)**(N-1)/h[j]),l=Math.hypot(m[0],m[1],m[2]);p.setXYZ(i,w[0]*h[0],w[1]*h[1],w[2]*h[2]);if(n>1)q.setXYZ(i,m[0]/l,m[1]/l,m[2]/l);}return g;}
function merge(parts:Part[]):T.BufferGeometry{const P:number[]=[],N:number[]=[],C:number[]=[],a=new T.Vector3(),nm=new T.Matrix3();
 for(const q of parts){const g=q.g.index?q.g.toNonIndexed():q.g,p=g.attributes.position,n=g.attributes.normal;if(q.m)nm.getNormalMatrix(q.m);for(let i=0;i<p.count;i++){a.fromBufferAttribute(p,i);if(q.m)a.applyMatrix4(q.m);P.push(a.x,a.y,a.z);a.fromBufferAttribute(n,i);if(q.m)a.applyMatrix3(nm).normalize();N.push(a.x,a.y,a.z);C.push(...q.c);}if(g!==q.g)g.dispose();q.g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g;}
