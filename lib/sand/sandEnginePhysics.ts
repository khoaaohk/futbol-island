/**
 * SAND-9 (Dec 21 2026, `lag_sand` + `&sand_engine=2`, its own lazy chunk): the PHYSICS engine behind the sandcastle view's interface
 * (sandEngine.ts): one GPU simulation of sand and water (sandPhysics.ts) over all the sand on this screen (sandArea.ts).
 *  - tools: the same shapes, spacing, joins and rise as the classic sim; a piece that cannot stand where it was dropped (the goal, a palm,
 *    a hut) lands at the nearest free place, so nothing a child does on sand is refused;
 *  - the sea: today's endless, seeded waves and Wave button (sandSea.ts) say when and how big; each is sent into the simulation as a
 *    real wave, so what it does on the beach is physics. `last` tells the sound when it will really arrive;
 *  - undo: GPU copies, one before each stroke; it also gives back what the sea took since. Reset and saves use the castle as built
 *    (a second field only the tools change);
 *  - two passes a drawn frame make what the view's shaders read: `view` (level, depth, wet, built; the last two states blended) and
 *    `foam` (today's white water, carried by the flow). They stop when nothing moves.
 */
import * as T from 'three';
import {createSandPhysics,pickPhysFormat,PHYS_STEP,type SandPhysics,type SandShot} from './sandPhysics';
import {PHYS_SEA,decodeSave,waveOf,sandGround as openGround,barGround,type SandSave2,type SandWave as PhysWave} from './sandPhysicsCore';
import {GOAL,TOWER,TOWER_EDGE,TOWER_SIDE,TOWER_IN,TOWER_FOOT,TOWER_GAP,towerGoal,towerSize,towerLift,WALLS,WALL_SIDE,WALL_FOOT,WALL_FRONT,CREN,CREN_P,DIG_RING,CRUMBS,wallEdge,wallPhase,layFlags,simplify,towerDrum,towerFoot,digRim,type SandReport,type SandTower,type SandWallSeg,type WallSize,BALL_OUT} from './sandSim';
import {createSea,DRAW_BACK,type SandSea,type SandWave} from './sandSea';
import {digBank,BANK_R,loadWide,keepSeen,saveWide,clearSpot,type SandPreset} from './sandSpots';
import {areaFor,fitPose,obstacleField,viewsAt} from './sandArea';
import type {SandEngine,SandEngineCtx,SandPlay,SandPlanApi} from './sandEngine';
import type {PropsStep} from './sandProps';/* SAND-10 */
import {MEND_FROM,UNDO_MAX} from './sandPlan';

/** Cells per tier: the cell (m) it wants, and the most cells it may run (the cell grows instead). */
export const TIERS={wide:{cell:.04,cap:280000,foam:.0625},phone:{cell:.05,cap:110000,foam:.085},light:{cell:.08,cap:52000,foam:.12}} as const;
export type PhysTier=keyof typeof TIERS;
export const tierCell=(w:number,d:number,t:PhysTier)=>Math.max(TIERS[t].cell,Math.sqrt(w*d/TIERS[t].cap));
const WATER={y:0,depth:0,vx:0,vz:0},DIG_FLOOR=.42,MAX_UP=1.25,DIG_RIM=.3,/** sea edge to the waterline (m), and the mean speed a wave does it at */RUN_IN=5.1,PACE=1.55;
/** integral of the rim's weight and of the spade's over their discs, a metre of radius (sandSim.ts dig works them out cell by cell) */
const RIM_SUM=(()=>{let a=0;for(let q=.005;q<1;q+=.01)a+=digRim(q)*q*.01;return a*2*Math.PI;})(),BITE_SUM=Math.PI/3;

const VS=/* glsl */`in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const HEAD=/* glsl */`precision highp float;precision highp sampler2D;in vec2 vUv;out vec4 o;uniform vec4 uArea;uniform float uMix;uniform sampler2D uPA,uNA,uPB,uNB;
`;
/** level, depth, wet, built: what every other shader reads once instead of blending four textures. Loose sand and water are lightly smoothed (a B-spline
 * over 3 x 3 cells), packed sand stays crisp. */
const VIEW=HEAD+/* glsl */`uniform sampler2D uBase;uniform ivec2 uN;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=mix(texelFetch(uPA,p,0),texelFetch(uNA,p,0),uMix);float pk=texelFetch(uNB,p,0).b,base=texelFetch(uBase,p,0).r;
 vec2 uv=vUv,e=.6/vec2(uN);vec4 s=vec4(0.);for(int i=0;i<4;i++){vec2 q=uv+e*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);s+=.25*mix(texture(uPA,q),texture(uNA,q),uMix);}
 float film=0.,loose=1.-smoothstep(.55,.8,pk);c.r=mix(c.r,s.r,loose);c.g=mix(c.g,s.g,.8);c.b=s.b;film=smoothstep(.93,.99,s.b);/* film = how fresh the wet skin on bare sand is; wet and deep water are smoothed in the simulation's own picture (SHOW_FS) */
 float lv=c.g+${PHYS_SEA},d=lv-base-c.r;/* SAND-6: the high-water mark fades from wet to dry over about half a metre, no outline */if(d<.004){float b=0.;for(int j=0;j<7;j++){float a=float(j)*2.399963;b+=.142857*texture(uNA,vUv+vec2(cos(a),sin(a))*.7*sqrt((float(j)+.5)/7.)/uArea.zw).b;}c.b=mix(min(c.b,smoothstep(.1,.95,b)*max(c.b,b)),c.b,smoothstep(.0005,.004,d));}
  d*=smoothstep(.0008,.007,d);/* a last film is wet sand, not water: no pale flakes */lv=d>0.?base+c.r+d:lv;
  /* SAND-21: water is a broad, heavy mass. What stands out of the level round it (30 cm, wet places only) is held to a few centimetres, so a jet between two towers
   * or sand that falls in lifts no cone and no ridge; the edge of the water (dry on a side) and the simulation itself are as they were */float near=0.;
  if(d>.03){float m=0.,k=0.;for(int j=0;j<8;j++){float a=float(j)*.7853982+.3;vec4 q=texture(uNA,vUv+vec2(cos(a),sin(a))*((j&1)==0?.34:.22)/uArea.zw);near=max(near,q.r);float w=smoothstep(.02,.07,q.g+${PHYS_SEA}-q.r-base);m+=w*q.g;k+=w;}
   if(k>3.){m=m/k+${PHYS_SEA};float x=lv-m,l=.03+.03*smoothstep(.1,.5,d);lv=max(base+c.r+min(d,.02),mix(lv,m+x/(1.+abs(x)/l),smoothstep(3.,6.5,k)));}}
  /* SAND-17: the crest, for the eye only (the simulation's own front is a low step that reads flat from this high camera). A fast deep front stands up in a round
   * hump just behind its edge: ahead = metres of deep water still in front of this place, up to the first drop. The level carries it, so the mesh, its slopes, the
   * foam and the shadow all follow; level - sand - depth gives it back to whoever needs the true depth. */
  if(d>.05){vec2 w=texture(uNB,vUv).rg;if(dot(w,w)>.16)w=mix(texture(uPB,vUv).rg,w,uMix);/* still water: one read, no more */float v=length(w);if(v>.45){vec2 f=w/v/uArea.zw,u=vUv+w*(1.-uMix)*${PHYS_STEP.toFixed(5)}/uArea.zw/* uNA is up to a step ahead of the drawn moment */;
   vec4 q=texture(uNA,u-f*.4);float rise=texture(uBase,vUv+f*1.2).r-base,D=max(d,min(q.g+${PHYS_SEA}-q.r-base+rise*.33,d*1.6)),run=1.,ahead=0.;for(int i=1;i<6;i++){q=texture(uNA,u+f*.24*float(i));near=max(near,q.r);run*=smoothstep(.3,.75,(q.g+${PHYS_SEA}-q.r-base-rise*.2*float(i))/D);ahead+=.24*run;}
   vec2 at=uArea.xy+vUv*uArea.zw;lv+=(1.-smoothstep(.05,.22,near))/* SAND-21: only on open sand: among walls and towers every jet grew a peak of up to half a metre */*min(D,.5)*(1.15+.2*sin(at.x*1.3+at.y*.6)+.13*sin(at.x*3.1-at.y*1.4))/* nowhere quite even */*smoothstep(.45,1.5,v)*smoothstep(.09,.32,D)*smoothstep(.1,.75,d/D)*(1.-smoothstep(.2,1.2,ahead));}}
  o=vec4(lv,d>0.?d:-.001*(1.-film)/* SAND-6: on bare sand: 0 = the water has just left it .. -.001 = its film has sunk in (3-5 s) */,c.b,c.r);}`;
/** SAND-6's white water, from this simulation: born where a front is steep and climbing or runs into something, then carried by the flow. */
const FOAM=HEAD+/* glsl */`uniform sampler2D uP,uV,uBase;uniform float uDt,uE;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec4 s=texture(uV,vUv);vec2 w=mix(texture(uPB,vUv).rg,texture(uNB,vUv).rg,uMix)*smoothstep(.002,.01,s.g);float v=length(w),born=0.;
 if(s.g>.006&&v>.12){vec2 f=w/v*uE/uArea.zw;vec4 a=texture(uV,vUv+f),b=texture(uV,vUv-f);float drop=a.g>.003?s.r-a.r:s.g*.9,climb=b.r-s.r,wall=a.a-s.a,steep=(drop+climb)/(s.g+.05);/* a small wave breaks at a small step */
  float face=(a.g<s.g*.6?min(1.,s.g/.09):0.)*.35+max(clamp((drop+climb-.03)/.12,0.,1.),smoothstep(.35,.95,steep)*smoothstep(.02,.07,s.g)*.8);
  face*=smoothstep(.3,.85,b.g/(s.g+.003));/* SAND-15: water that runs off a mound or a puddle's rim has none behind it: no white ring */
  if(drop>0.)born=face*min(1.,(v-.18)/(.7+.55*smoothstep(.1,.3,s.g)))*min(1.,.35+s.g/.14);
  float st=max(texture(uBase,vUv+f*1.7).b,.6*texture(uBase,vUv-f*1.5).b);if(st>.3)born=max(born,min(1.,(v-.1)*2.2)*smoothstep(.01,.08,s.g)*min(st,1.));/* SAND-15: it froths against a stone, and less in its lee */
  float crest=s.r-texture(uBase,vUv).r-s.a-s.g;born=max(born,smoothstep(.1,.24,crest)*smoothstep(-.035,.03,drop)*smoothstep(.02,.1,s.g));/* SAND-17: the lip of the crest is white and tumbles down its front */
  if(wall>s.g+.03)born=max(born,min(1.,(v-.25)*1.7)*min(1.,s.g/.04));}
 vec2 st=w*uDt;vec4 q=texture(uP,vUv-st/uArea.zw);
  /* SAND-9: its neighbours' travel is mixed in, so the pattern is not pulled into stripes */{vec2 g=.3/uArea.zw,u=vUv-st/uArea.zw;vec2 m=.25*(texture(uP,u+vec2(g.x,0.)).ba+texture(uP,u-vec2(g.x,0.)).ba+texture(uP,u+vec2(0.,g.y)).ba+texture(uP,u-vec2(0.,g.y)).ba);q.ba=mix(q.ba,m,1.-exp(-uDt*7.));}vec2 p=uArea.xy+vUv*uArea.zw;float n=noise((p-.35*q.ba)*2.3),lie=noise((p-.35*q.ba)*vec2(.42,.95)+5.);born*=smoothstep(.04,.5,n*.75+born*.7);born*=mix(smoothstep(.36,.6,.75*noise(p*.55+3.)+.3*n),1.,smoothstep(.14,.34,s.g));/* SAND-15: a small wave whitens here and there, not along its whole edge */
 float r=max(q.r*exp(-uDt/.34),born),g=max(q.g*exp(-uDt/mix(.35+.45*n/* on bare sand it sinks in */,mix(.55+.5*n,.4+5.*n*n*smoothstep(.35,.75,lie)/* SAND-15: out there a few long drifts last, most are gone in a second or two */,smoothstep(.1,.3,s.g)),smoothstep(.01,.05,s.g))),min(1.,r*1.05));/* the front's own thin line of bubbles: it stays on the sand when the water slides back */if(s.g>.003)g=max(g,.42*smoothstep(.12,.4,v)*smoothstep(.07,.02,s.g)*smoothstep(.4,.7,n)*smoothstep(.3,.6,noise(p*.8+7.)));vec2 d=(q.ba+st)*exp(-uDt*(g<.03?5.:.5+4.*smoothstep(.3,1.3,v)));o=vec4(r,g,d);}`;

/** null = this device cannot run it (no WebGL2 targets): the room keeps the classic engine. */
export function createPhysicsEngine(ctx:SandEngineCtx):SandEngine|null{
 const bar=!!ctx.spot.bar,sandGround=bar?barGround:openGround;/* SAND-13: a sandbar has sea on both sides */
 const {renderer,render,spot}=ctx,gl=renderer.getContext() as WebGL2RenderingContext;const q=(k:string)=>{try{return new URLSearchParams(window.location.search).get(k);}catch{return null;}};
 const format=pickPhysFormat(gl,q('sand_gpu'));if(!format)return null;
 /* a tall screen shows the castle and nothing else (owner): the sand covers what stands on the beach, so nothing is in the way and the beach goes on */
 const alone=ctx.aspect<1,area=bar?areaFor(ctx.aspect,0,99,true,spot.id,ctx.coarse):alone?areaFor(ctx.aspect,Math.max(20.5,spot.back),0,false,spot.id):areaFor(ctx.aspect,spot.back,spot.look,false,spot.id,ctx.coarse);let obst=obstacleField(spot,[...(alone?[]:ctx.obstacles??[]),...(ctx.dress??[])],area),X0=area.x0,X1=area.x0+area.w,Z0=area.z0,Z1=area.z0+area.d;
 const force=q('sand_tier');let tier:PhysTier=force==='wide'||force==='phone'||force==='light'?force:ctx.coarse?'phone':'wide';
 // ---- grains that fly where packed sand breaks
 const crumbs=new Float32Array(CRUMBS*3);let crumbCount=0;const onCrumb=(x:number,y:number,z:number)=>{const k=(crumbCount++%CRUMBS)*3;crumbs[k]=x;crumbs[k+1]=y;crumbs[k+2]=z;};
 /** SAND-10: where the goal and the ball stand now (sandProps.ts moves them) */const goal={x:GOAL.x as number,z:GOAL.z as number},ball={x:GOAL.x as number,z:GOAL.z-BALL_OUT};
 const make=(from?:SandPhysics)=>createSandPhysics({renderer,render,area,bar,rocks:ctx.rocks?.filter(r=>r.x>area.x0-r.r&&r.x<area.x0+area.w+r.r),cell:tierCell(area.w,area.d,tier),format,shots:UNDO_MAX+1,plan:true,keep:[goal.x,goal.z,GOAL.r+.2],onCrumb,from});
 let phys=make();

 // ---- the two passes a drawn frame
 const rt=(w:number,h:number)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;scene.add(quad);
 const both=phys.uniforms(),mat=(fragmentShader:string,u:Record<string,T.IUniform>)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader,uniforms:{...both,...u},depthTest:false,depthWrite:false});
 const M={view:mat(VIEW,{uBase:{value:null},uN:{value:[1,1]}}),foam:mat(FOAM,{uP:{value:null},uV:{value:null},uBase:{value:null},uDt:{value:0},uE:{value:.13}})};
 let view!:T.WebGLRenderTarget,fa!:T.WebGLRenderTarget,fb!:T.WebGLRenderTarget;const stats={view:0,foam:0,made:0};
 const uniforms:Record<string,T.IUniform>={uField:{value:null},uFoam:{value:null},uRaw:{value:null},uDetail:{value:null},uPack:both.uNB,/* velocity x, z, packed, carried sand (m) */uFlow:both.uNB,uEdge:{value:new T.Vector2()},uDCell:{value:.05},uCellM:{value:.1},uArea:both.uArea};
 function targets(){view=rt(phys.cols,phys.rows);const f=TIERS[tier].foam;fa=rt(Math.round(area.w/f),Math.round(area.d/f));fb=rt(fa.width,fa.height);for(const t of [view,fa,fb]){renderer.initRenderTarget(t);}
  M.view.uniforms.uBase.value=phys.baseTexture;M.view.uniforms.uN.value=[phys.cols,phys.rows];M.foam.uniforms.uV.value=view.texture;M.foam.uniforms.uBase.value=phys.baseTexture;uniforms.uField.value=uniforms.uRaw.value=uniforms.uDetail.value=view.texture;uniforms.uFoam.value=fa.texture;uniforms.uDCell.value=phys.cell;/* the water's slopes are read over a hand's width */uniforms.uCellM.value=Math.max(.075,phys.cell);foamFor=0;stale=true;}
 function pass(m:T.RawShaderMaterial,to:T.WebGLRenderTarget){quad.material=m;const was=renderer.getRenderTarget(),ac=renderer.autoClear;renderer.autoClear=false;renderer.setRenderTarget(to);render(scene,cam);renderer.setRenderTarget(was);renderer.autoClear=ac;}
 let foamFor=0,stale=true;targets();

 // ---- places
 const inside=(x:number,z:number,m:number)=>x>=X0+m&&x<=X1-m&&z>=Z0+1.9&&z<=Z1-(bar?1.9:m),goalD=(x:number,z:number)=>Math.hypot(x-goal.x,z-goal.z);
 const place=(g:{x:number;z:number},b:{x:number;z:number})=>{ball.x=b.x;ball.z=b.z;if(g.x===goal.x&&g.z===goal.z)return;flush();goal.x=g.x;goal.z=g.z;phys.setKeep(g.x,g.z,GOAL.r+.2);};
 const canAdd=(x:number,z:number)=>inside(x,z,.35)&&goalD(x,z)>=GOAL.r+.3&&obst.at(x,z)>.12;
 const towers:SandTower[]=[],walls:SandWallSeg[]=[];
 /** SAND-21: where the towers of this castle were built: their sand holds longest, also what is left of it when the tower has fallen */const homes:[number,number,number][]=[];let known=new WeakSet<SandTower>(),held=false;
 const holdTowers=()=>{for(const t of towers)if(!known.has(t)){known.add(t);if(t.alive||!t.tip){homes.push([t.x,t.z,towerSize(t)]);held=false;}}if(!held){held=true;phys.hold(homes);}};
 const towerFits=(x:number,z:number,size=1)=>inside(x,z,.5)&&goalD(x,z)>=towerGoal(size)&&obst.at(x,z)>=.5&&!towers.some(t=>t.alive&&Math.hypot(t.x-x,t.z-z)<TOWER_GAP*(size+towerSize(t))/2);
 /** the nearest place that `ok`s, in rings that widen */
 function around(x:number,z:number,reach:number,ok:(x:number,z:number)=>boolean):{x:number;z:number}|null{const cx=Math.max(X0+.5,Math.min(X1-.5,x)),cz=Math.max(Z0+1.9,Math.min(Z1-(bar?1.9:.5),z));if(Math.hypot(cx-x,cz-z)>reach)return null;
  for(let r=0;r<=reach;r+=r<1.2?.06:.15)for(let k=0;k<(r?48:1);k++){const a=k/48*Math.PI*2,px=cx+Math.cos(a)*r,pz=cz+Math.sin(a)*r;if(ok(px,pz))return {x:px,z:pz};}return null;}
 const nearest=(x:number,z:number,reach:number)=>around(x,z,reach,canAdd),towerPlace=(x:number,z:number,reach=7,size=1)=>around(x,z,reach,(a,b)=>towerFits(a,b,size));
 function near(x:number,z:number,reach:number){let best:SandTower|null=null,bd=reach;for(const t of towers){if(!t.alive)continue;const d=Math.hypot(t.x-x,t.z-z);if(d<bd){bd=d;best=t;}}return best;}

 // ---- walls and towers rise
 type Rise={t:number;secs:number;len:number;segs:SandWallSeg[];phase:[number,number][];size:WallSize;tower:SandTower|null};
 const rising:Rise[]=[],drum=(k:number)=>({edge:TOWER_EDGE*k,side:TOWER_SIDE,foot:TOWER_FOOT.r*k,footH:TOWER_FOOT.h*k,footIn:.42*k}),topOf=(t:SandTower)=>t.g+t.h-TOWER_IN*towerSize(t);
 /** SAND-19: the side of a tower that stands on a wall is steeper by as much as it is taller: with the bare sand's slope its rim lay .4 m under the drawn top, and TOWER_VERT took its battlements for washed away */
 const sideOf=(t:SandTower)=>TOWER_SIDE*Math.max(1,(topOf(t)-sandGround(t.x,t.z))/(topOf(t)-t.g));
 function lift(r:Rise,front:number,k:number){if(r.tower){r.tower.up=k;if(k>=1)delete r.tower.up;phys.stampTower(r.tower.x,r.tower.z,{...drum(towerSize(r.tower)),side:sideOf(r.tower),top:topOf(r.tower)},k);}
  else phys.stampWall(r.segs.map(w=>[w[0],w[1],w[2],w[3]] as const),r.phase,{edge:wallEdge(r.size),h:WALLS[r.size].h,run:WALL_FRONT,side:WALL_SIDE,footH:WALL_FOOT,cren:CREN,gap:CREN_P},front);}
 function start(r:Rise){if(r.secs<=0)lift(r,1e3,1);else rising.push(r);}
 function rise(dt:number){if(!rising.length)return false;for(let i=0;i<rising.length;i++){const r=rising[i];r.t+=dt;const u=Math.min(1,r.t/r.secs);if(u>=1){rising.splice(i--,1);lift(r,1e3,1);}else lift(r,u*(r.len+WALL_FRONT),u*u*(3-2*u));}return true;}
 const settle=()=>{for(const r of rising)lift(r,1e3,1);rising.length=0;};
 // ---- the castle as built: the towers and walls that go with the second field
 let planTowers:SandTower[]=[],planWalls:SandWallSeg[]=[];const copyT=(t:readonly SandTower[])=>t.map(v=>({...v}));
 function tower(x:number,z:number,flag=0,_free?:boolean,secs=0,size=1):number|null{const p=towerPlace(x,z,7,size);if(!p)return null;({x,z}=p);const h=TOWER.h*size,g=Math.min(phys.heightAt(x,z),sandGround(x,z)+towerLift(size));
  const old=towers.findIndex(t=>!t.alive&&Math.hypot(t.x-x,t.z-z)<.3);if(old>=0)towers.splice(old,1);const t:SandTower={x,z,g,h,flag,alive:true};if(secs>0)t.up=0;towers.push(t);
  planTowers=planTowers.filter(b=>Math.hypot(b.x-x,b.z-z)>=TOWER.r*1.2*size);planTowers.push({x,z,g,h,flag,alive:true});start({t:0,secs,len:0,segs:[],phase:[],size:'m',tower:t});return Math.PI*TOWER_EDGE*TOWER_EDGE*size*size*h;}
 /** One even wall along a drawn line; points beside the ground a wall can stand on are moved onto it. */
 function wallPath(line:readonly (readonly [number,number])[],size:WallSize,secs=0):number|null{settle();const runs:[number,number][][]=[];let run:[number,number][]|null=null,sum:number|null=null;
  for(const c of line){const p=canAdd(c[0],c[1])?{x:c[0],z:c[1]}:nearest(c[0],c[1],2.5);if(!p){run=null;continue;}if(!run){run=[];runs.push(run);}const e=run[run.length-1];if(!e||Math.hypot(p.x-e[0],p.z-e[1])>.01)run.push([p.x,p.z]);}
  for(const r of runs){if(r.length<2)continue;let tol=.012,p=simplify(r,tol);while(p.length>47){tol*=1.6;p=simplify(r,tol);}
   const w=walls[walls.length-1];if(w&&Math.hypot(p[0][0]-w[2],p[0][1]-w[3])<.05){const L=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]);if(L>.12)p[0]=[p[0][0]+(p[1][0]-p[0][0])/L*.06,p[0][1]+(p[1][1]-p[0][1])/L*.06];}
   const segs=p.slice(1).map((e,i):SandWallSeg=>[p[i][0],p[i][1],e[0],e[1],size]),phase=wallPhase(segs);if(!segs.length)continue;walls.push(...segs);if(walls.length>600)walls.splice(0,walls.length-600);
   let len=0;for(const g of segs)len+=Math.hypot(g[2]-g[0],g[3]-g[1]);sum=(sum??0)+len*WALLS[size].half*2*WALLS[size].h;start({t:0,secs,len:phase[phase.length-1][1],segs,phase,size,tower:null});}
  return sum;}
 // ---- dabs collect for one frame, then go to the GPU together
 let bites:[number,number,number,number,number][]=[],heaps:[number,number,number,number,number][]=[],brushAt:[number,number][]=[],brushSum=0,keep=true,biteR=.46,heapR=.42,brushR=.6,/** SAND-24: the rake's line, and what of it is new */trail:[number,number][]=[],raked=0;
 function flush(){if(bites.length){phys.dabs(bites,{r:biteR,limit:DIG_FLOOR,rim:biteR*DIG_RING.scale,mid:DIG_RING.mid,half:DIG_RING.half,keep},false);bites=[];}
  if(heaps.length){phys.dabs(heaps,{r:heapR,limit:MAX_UP,rim:heapR,mid:DIG_RING.mid,half:DIG_RING.half},true);heaps=[];}
  if(brushAt.length){let L=0;for(let i=1;i<brushAt.length;i++)L+=Math.hypot(brushAt[i][0]-brushAt[i-1][0],brushAt[i][1]-brushAt[i-1][1]);const s=brushSum/Math.max(1,L/(brushR*.5)),n=Math.max(1,Math.min(4,Math.ceil(s*2)));phys.even(brushAt,brushR,Math.min(1,s*2/n),n,keep);brushAt=[];brushSum=0;}
  if(raked&&trail.length>1){phys.rake(trail,tines());let L=0,i=trail.length-1;while(i>0&&L<.5){L+=Math.hypot(trail[i][0]-trail[i-1][0],trail[i][1]-trail[i-1][1]);i--;}trail=trail.slice(i);raked=0;}}
 /** tine to tine at least four cells, or the grid could not hold the grooves: five of them, three on weak phones */
 const tines=()=>{const gap=Math.max(.18,phys.cell*4);return {gap,half:gap*(gap>.25?1.5:2.5),deep:.034};};
 /** SAND-24: the rake: points along its line, `first` = it is put down here */
 function rake(x:number,z:number,first=false):number|null{x=cx(x);z=cz(z);if(!inside(x,z,.1))return null;if(first){flush();trail=[];}trail.push([x,z]);raked++;return 0;}
 /** a brush just past the plot's end works along its end */
 const cx=(x:number)=>Math.max(X0+.3,Math.min(X1-.3,x)),cz=(z:number)=>Math.min(Z1-(bar?2:.3),z);
 function dig(x:number,z:number,r:number,amount:number,tx=0,tz=0,meant=false):number|null{x=cx(x);z=cz(z);keep=!meant;if(r!==biteR&&bites.length)flush();if(!inside(x,z,.1)||goalD(x,z)<GOAL.r+.2||(ctx.dress?.length&&obst.at(x,z)<.1)/* SAND-13: not under a stone */)return null;const left=Math.max(0,Math.min(1,(phys.builtAt(x,z)+DIG_FLOOR)/Math.max(.03,amount)));if(left<=0)return null;
  const still=tx===0&&tz===0,R=r*DIG_RING.scale,each=left*Math.min(amount*.6,DIG_RIM*amount*BITE_SUM*r*r/(RIM_SUM*R*R*(still?1:.5)));biteR=r;bites.push([x,z,amount,still?9:Math.atan2(tz,tx),each]);return -amount*BITE_SUM*r*r;}
 function pile(x:number,z:number,r:number,amount:number):number|null{if(!canAdd(x,z)){const p=nearest(x,z,2.5);if(!p)return null;x=p.x;z=p.z;}if(phys.builtAt(x,z)>MAX_UP-.01)return null;if(r!==heapR&&heaps.length)flush();heapR=r;heaps.push([x,z,amount,9,0]);return amount*BITE_SUM*r*r;}
 function smooth(x:number,z:number,r:number,strength:number,meant=false):number|null{x=cx(x);z=cz(z);keep=!meant;if(!inside(x,z,.1))return null;brushR=r;brushAt.push([x,z]);brushSum+=strength;return 0;}

 // ---- how whole a tower is: the sand that stands there against what the bucket left (seen through the same coarse copy)
 const whole=new WeakMap<SandTower,number>(),RING:[number,number][]=[[0,0]];for(let k=0;k<8;k++)RING.push([Math.cos(k*Math.PI/4)*.22,Math.sin(k*Math.PI/4)*.22]);
 const meanAt=(x:number,z:number,g:number,S:number)=>{let a=0;for(const [u,v] of RING)a+=phys.heightAt(x+u*S,z+v*S)-g;return a/RING.length;};
 function full(t:SandTower){let f=whole.get(t);if(f!==undefined)return f;const S=towerSize(t),step=phys.cell*4,tex=new Map<number,number>(),texel=(i:number,j:number)=>{const k=i*4096+j;let v=tex.get(k);if(v===undefined){v=0;for(let b=0;b<4;b++)for(let a=0;a<4;a++){const x=X0+i*step+(a+.5)*phys.cell,z=Z0+j*step+(b+.5)*phys.cell,r=Math.hypot(x-t.x,z-t.z);v+=Math.max(towerDrum(r,topOf(t)-sandGround(x,z),sideOf(t),S),towerFoot(r,S))/16;}tex.set(k,v);}return v;};
  f=0;for(const [u,v] of RING){const x=t.x+u*S,z=t.z+v*S,a=(x-X0)/step-.5,b=(z-Z0)/step-.5,i=Math.floor(a),j=Math.floor(b),p=a-i,s=b-j;f+=(sandGround(x,z)-t.g+(texel(i,j)*(1-p)+texel(i+1,j)*p)*(1-s)+(texel(i,j+1)*(1-p)+texel(i+1,j+1)*p)*s)/RING.length;}whole.set(t,f);return f;}
 const towerHealth=(t:SandTower)=>{if(t.up!==undefined)return 1;const f=full(t);return f>.05?Math.max(0,Math.min(1,meanAt(t.x,t.z,t.g,towerSize(t))/f)):1;};

 // ---- the sea
 let sea:SandSea|null=null,/** SAND-13: the sandbar's other sea: its own waves in its own time; the Wave button's come from either side in turn */sea2:SandSea|null=null,born2=0,turn:0|1=0,echo:{at:number;k:number;side:0|1}|null=null,seaTime=0,born=0,heard:SandWave|null=null,phase=1;const COLS=64;
 const seaState=new Proxy({} as SandSea,{get:(_t,k)=>k==='last'?heard:sea?(sea as unknown as Record<PropertyKey,unknown>)[k]:undefined});
 /** one of today's waves as a wave of the simulation; it leaves the sea edge as soon as it can. `heard` = when it really arrives. */
 function send(w:SandWave,side:0|1=0){const RUN=bar?6.4:RUN_IN;const sent=w.sent!==undefined,base=waveOf(w.sent??0,0),span=sent?base.length*1.12:Math.max(.55,(w.rise+w.hold+w.fall)*.4),height=sent?base.height*1.12:.1+Math.max(0,w.height-.15)/.45*.27,
   t0=Math.max(seaTime+span*.42,w.t0-RUN/PACE),p:PhysWave={t0:t0+clock,height,length:span,speed:1,angle:Math.max(-.3,Math.min(.3,w.angle*1.4)),phase:phase+=7.31,...(side?{side}:{})};phys.addWave(p);if(side&&!sent)return;/* the sound and the coach follow the near sea and the sent waves */
  const run=RUN/(PACE*(sent?1+.5*(w.sent??0):1));heard={...w,t0:t0+run};}
 /** the simulation's clock less the sea's */let clock=0;
 function startWaves(seed=1,gentle?:number){if(sea)return;sea=createSea(seed,COLS,area.w,gentle);if(bar){sea2=createSea(seed*31+7,COLS,area.w,gentle);sea2.advance(0);born2=sea2.born;echo=null;}seaTime=0;born=0;clock=phys.time;heard=null;watchTo=-1;reports.length=0;}
 function stopWaves(){if(!sea)return;sea=sea2=null;echo=null;heard=null;watchTo=-1;phys.setWaves([]);phys.draw=0;}
 function bigWave(strength=1){if(!sea||!sea.bigWave(seaTime,strength))return false;born=sea.born;send(sea.last!,turn);if(bar){/* the other sea answers a strong one: they meet on the crest */if(strength>.4)echo={at:seaTime+1.1,k:strength*.42,side:turn?0:1};turn=turn?0:1;}if(watchTo>=0)judge();look(sea.last!);return true;}
 function drive(dt:number){if(!sea)return;seaTime+=dt;clock=phys.time-seaTime;sea.advance(seaTime);if(sea.born!==born){born=sea.born;const w=sea.last;if(w){send(w);if(w.big&&watchTo<0)look(w);}}
  if(sea2){sea2.advance(seaTime);if(sea2.born!==born2){born2=sea2.born;if(sea2.last)send(sea2.last,1);}if(echo&&seaTime>=echo.at){const b=waveOf(echo.k,0);phys.addWave({...b,t0:phys.time+b.length*.5,length:b.length,phase:phase+=7.31,side:echo.side});echo=null;}}
  phys.draw=sea.drawn*DRAW_BACK;}
 // ---- what a bigger wave did (the coach, the football goals)
 let watchTo=-1,sent:number|undefined,goalWet=0,wetBall=false,touched=false,moat=false,upBefore=0,copy=-1;const ring=[0,0,0],reports:SandReport[]=[];
 function look(w:SandWave){const a=heard?.t0??w.t0;watchTo=a+(w.sent===undefined?w.rise+w.hold+w.fall+2.5:4+8*w.sent);goalWet=0;wetBall=touched=moat=false;ring.fill(0);sent=w.sent;upBefore=towers.filter(t=>t.alive).length;}
 function judge(){watchTo=-1;const up=towers.filter(t=>t.alive).length;reports.push({sent:sent!==undefined,strength:sent??0,dry:!wetBall,touched,round:ring[1]+ring[2]>ring[0]*1.4,moat,fell:Math.max(0,upBefore-up),towers:up});if(reports.length>4)reports.shift();}
 const wetBy=(x:number,z:number,r:number)=>{for(let k=0;k<6;k++)if(phys.waterAt(x+Math.cos(k*1.047)*r,z+Math.sin(k*1.047)*r)>.025)return true;return false;};
 function watch(dt:number){if(phys.copySerial!==copy){copy=phys.copySerial;for(const t of towers)if(t.alive&&t.up===undefined&&towerHealth(t)<.5)t.alive=false;
   /* a wall the sea took no longer guides new towers and walls (undo and reset bring it back) */if(!rising.length&&walls.length&&copy%8===0)for(let i=walls.length-1;i>=0;i--){const w=walls[i];if(phys.builtAt(w[0]*.7+w[2]*.3,w[1]*.7+w[3]*.3)<.14&&phys.builtAt(w[0]*.3+w[2]*.7,w[1]*.3+w[3]*.7)<.14)walls.splice(i,1);}}
  /* a mound is what stands out from the sand round it: on a wide flat fan the flag lies down */layFlags(towers,(x,z)=>phys.builtAt(x,z)-.25*(phys.builtAt(x+.9,z)+phys.builtAt(x-.9,z)+phys.builtAt(x,z+.9)+phys.builtAt(x,z-.9)),phys.waterAt,dt,(x,z,o)=>{phys.surfaceAt(x,z,WATER);o.vx=WATER.vx;o.vz=WATER.vz;});/* SAND-4 */
  if(watchTo<0)return;if(phys.wetShare(ball.x,ball.z,.36,.03)>.5){goalWet+=dt;if(goalWet>.25)wetBall=true;}else goalWet=Math.max(0,goalWet-dt);
  for(let k=0;k<3;k++){const a=(k===0?0:k===1?-1.25:1.25);ring[k]+=(phys.waterAt(goal.x+Math.sin(a)*1.35,goal.z-Math.cos(a)*1.35)+phys.waterAt(goal.x+Math.sin(a+.3)*1.35,goal.z-Math.cos(a+.3)*1.35))*dt*(k?1:.75);}
  if(!touched)touched=towers.some(t=>t.alive&&wetBy(t.x,t.z,TOWER.r+.2))||walls.some(w=>wetBy((w[0]+w[2])/2,(w[1]+w[3])/2,.45));
  if(!moat){const s=phys.small;for(let i=0;i<s.seen.length;i+=4)if(s.seen[i]<-.1&&s.seen[i+1]>.06){const z=Z0+(Math.floor(i/4/s.cols)+.5)*s.step;if(z>3.5&&(z<goal.z||bar)){moat=true;break;}}}
  if(seaTime>watchTo)judge();}

 // ---- undo, reset, save
 type Entry={/** SAND-10 */props?:PropsStep;wave:boolean;shot:SandShot;towers:SandTower[];walls:SandWallSeg[];planTowers:SandTower[];planWalls:SandWallSeg[];mine:boolean};
 const undo:Entry[]=[];let mine=false,open:Entry|null=null;
 function push(wave=false,whole=wave){settle();flush();const e:Entry={props:plan.props?.take(whole),wave,shot:phys.snapshot(),towers:copyT(towers),walls:walls.slice(),planTowers:copyT(planTowers),planWalls:planWalls.slice(),mine};undo.push(e);if(undo.length>UNDO_MAX)phys.release(undo.shift()!.shot);return e;}
 const put=(t:readonly SandTower[],w:readonly SandWallSeg[])=>{homes.length=0;held=false;known=new WeakSet();towers.length=0;towers.push(...copyT(t));walls.length=0;walls.push(...w);rising.length=0;};
 function preset(p:SandPreset){phys.reset();put([],[]);planTowers=[];planWalls=[];
  for(const [x0,z0,x1,z1,r,depth] of p.digs??[]){const L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(L/(r*.5)));for(let k=0;k<3;k++)for(let i=0;i<=n;i++)dig(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,r,depth/2.2);flush();}
  for(const [x,z,h] of digBank(p.digs))pile(x,z,BANK_R,h);flush();
  for(const w of p.walls)wallPath([[w[0],w[1]],[w[2],w[3]]],w[4]);for(const t of p.towers)tower(t[0],t[1],t[2]);planWalls=walls.slice();mine=false;}
 const plan:SandPlanApi={props:null,get canUndo(){return undo.length>0;},get mine(){return mine;},get castle(){return {towers:planTowers,walls:planWalls};},
  mark(){const k=undo.length;if(k>1&&undo[k-1].wave&&undo[k-2].wave)phys.release(undo.pop()!.shot);push(true);},begin(){open=push();},
  end(did){const e=open;open=null;if(!e)return;if(!did){const k=undo.indexOf(e);if(k>=0)undo.splice(k,1);phys.release(e.shot);return;}mine=true;planWalls=walls.slice();for(const p of planTowers){const t=towers.find(v=>Math.hypot(v.x-p.x,v.z-p.z)<.01);if(t)p.flag=t.flag;}},
  undo(){open=null;settle();flush();const e=undo.pop();if(!e)return false;if(!phys.restore(e.shot))return false;if(e.props)plan.props?.back(e.props);phys.release(e.shot);put(e.towers,e.walls);planTowers=e.planTowers;planWalls=e.planWalls;mine=e.mine;return true;},
  reset(p){settle();flush();open=null;const mend=phys.missing()>MEND_FROM||towers.filter(t=>t.alive).length<planTowers.length;push(false,true);if(mend){plan.props?.mend();phys.mend();put(planTowers.map(t=>({...t,alive:true})),planWalls);return 'mended';}
   const w=phys.waves.slice();plan.props?.home();preset(p);flush();phys.setWaves(w);return 'fresh';}};
 /** Your castle at this beach (a wide save, or one from the 16 x 12 m plot), else the coach's shape. */
 function load(){const s=loadWide(spot);if(!s){preset(spot.preset);return;}const f=decodeSave(s.field);if(!f){preset(spot.preset);return;}phys.reset();phys.setField(f);put([],[]);
  const up=(x:number,z:number)=>{const i=Math.floor((x-f.area.x0)/f.area.w*f.cols),j=Math.floor((z-f.area.z0)/f.area.d*f.rows);return i>=0&&j>=0&&i<f.cols&&j<f.rows?f.built[j*f.cols+i]:0;};
  // walls and towers are stamped again, crisp, where their sand still stands
  for(const w of s.walls){walls.push(w);let k=0;for(let i=0;i<5;i++)if(up(w[0]+(w[2]-w[0])*(i+.5)/5,w[1]+(w[3]-w[1])*(i+.5)/5)>WALLS[w[4]].h*.6)k++;const ph=wallPhase([w]);if(k>=4)lift({t:0,secs:0,len:0,segs:[w],phase:ph,size:w[4],tower:null},1e3,1);}
  for(const t of s.towers){const S=towerSize(t),C=towerLift(S);if(up(t.x,t.z)<t.h*.45||!inside(t.x,t.z,.2))continue;const b={x:t.x,z:t.z,g:Math.min(sandGround(t.x,t.z)+C,Math.max(sandGround(t.x,t.z)-.3,sandGround(t.x,t.z)+(t.g-s.baseAt(t.x,t.z)))),h:TOWER.h*S,flag:t.flag,alive:true};towers.push(b);lift({t:0,secs:0,len:0,segs:[],phase:[],size:'m',tower:b},1e3,1);}
  planTowers=copyT(towers);planWalls=walls.slice();mine=true;}
 // every program once before the view opens: a tool's first use never waits for the graphics card (then the castle is loaded over it)
 try{const x=(X0+X1)/2,z=Z0+6;phys.reset();phys.stampTower(x,z,{...drum(1),top:1},1);phys.stampWall([[x,z,x+1,z]],[[0,1]],{edge:.2,h:.4,run:WALL_FRONT,side:WALL_SIDE,footH:WALL_FOOT,cren:CREN,gap:CREN_P},9);phys.dabs([[x,z+1,.1,9,0]],{r:.4,limit:DIG_FLOOR,rim:.6,mid:DIG_RING.mid,half:DIG_RING.half,keep:true},false);phys.dabs([[x,z+1,.1,9,0]],{r:.4,limit:MAX_UP,rim:.4,mid:DIG_RING.mid,half:DIG_RING.half},true);phys.even([[x,z],[x+.5,z]],.5,1,1);const shot=phys.snapshot();phys.addWave({t0:phys.time+.2,height:.1,length:1,speed:1,angle:0,phase:0});for(let i=0;i<4;i++)phys.advance(1/30);phys.restore(shot);phys.release(shot);phys.setWaves([]);pass(M.view,view);pass(M.foam,fb);}catch(e){console.error('sand warm-up',e);}
 load();
 /** a lost picture context: the simulation brings its field back by itself (sandPhysics.ts); the undo copies are gone, the view is drawn again */
 const back=()=>{setTimeout(()=>{for(const e of undo)phys.release(e.shot);undo.length=0;open=null;foamFor=0;stale=true;},60);};renderer.domElement.addEventListener('webglcontextrestored',back);
 let saving:Promise<void>|null=null,gone=false;
 function save(){settle();flush();if(!mine){clearSpot(spot);return;}const t=copyT(planTowers),w=planWalls.slice();const job:Promise<void>=phys.save('plan',phys.cell).then((f:SandSave2|null)=>{if(f)saveWide(spot,f,t,w);}).catch(()=>{}).then(()=>{if(saving===job)saving=null;});saving=job;}

 /** a dig or smooth stroke that starts here is meant for the wall or tower */
 const onBuilt=(x:number,z:number)=>phys.builtAt(x,z)>.1&&(towers.some(t=>t.alive&&Math.hypot(t.x-x,t.z-z)<.5*towerSize(t))||walls.some(w=>{const a=w[2]-w[0],b=w[3]-w[1],L=a*a+b*b,k=L>1e-9?Math.max(0,Math.min(1,((x-w[0])*a+(z-w[1])*b)/L)):0;return Math.hypot(x-w[0]-a*k,z-w[1]-b*k)<wallEdge(w[4]);}));
 const play:SandPlay={goal,ball,place,onBuilt,towers,walls,crumbs,tower,wallPath,dig,pile,smooth,rake,get rakeR(){return tines().half;},rise,settle,snap:near,flagAt:(x,z)=>near(x,z,TOWER.r*2.2),canAdd,towerFits,towerPlace,nearest,towerHealth,startWaves,stopWaves,bigWave,takeReport:()=>reports.shift()??null,
  get seaState(){return sea?seaState:null;},get rising(){return rising.length;},get asleep(){return calm;},get crumbCount(){return crumbCount;},get sea(){return PHYS_SEA;},get seaTime(){return seaTime;}};
 let calm=false,wasMix=-1;
 return {kind:'physics',area,get cell(){return phys.cell;},play,plan,maxTowers:240,
  ground:sandGround,base:(z,x=8)=>sandGround(x,z),height:(x,z)=>phys.heightAt(x,z),cellHeight:(x,z)=>phys.heightAt(x,z),
  frozen(){const s=phys.small,was=s.seen.slice();return (x,z)=>{const u=Math.max(0,Math.min(s.cols-1.001,(x-X0)/s.step-.5)),v=Math.max(0,Math.min(s.rows-1.001,(z-Z0)/s.step-.5)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=(j*s.cols+i)*4,n=s.cols*4;return sandGround(x,z)+(was[k]*(1-a)+was[k+4]*a)*(1-b)+(was[k+n]*(1-a)+was[k+n+4]*a)*b;};},
  under(x,z){const water=phys.waterAt(x,z);return {wet:water>.004?1:wetness(x,z),water};},clear:(x,z)=>obst.at(x,z),flow(x,z,out){const s=phys.surfaceAt(x,z);out.depth=s.depth;out.vx=s.vx;out.vz=s.vz;},up:(x,z)=>phys.builtAt(x,z),
  defines:{PHYS:'',DETAIL:'',SURFACE:'',...(bar?{BAR:''}:{})},uniforms,sandMesh:tier==='wide'?[Math.round(area.w/.06),Math.round(area.d/.06)]:[Math.round(area.w/.095),Math.round(area.d/.095)],waterMesh:tier==='wide'?[Math.round(area.w/.11),Math.round(area.d/.11)]:[Math.round(area.w/.16),Math.round(area.d/.16)],
  advance(dt,hand,dirty){flush();holdTowers();const s0=phys.stats.steps;drive(Math.min(dt,PHYS_STEP*3));const alive=phys.advance(dt);const moved=phys.stats.steps!==s0;calm=!alive&&(!sea||!sea.active(seaTime));watch(dt);
   phys.bind(both);const mix=both.uMix.value as number;
   if(alive||dirty||stale||mix!==wasMix){pass(M.view,view);stats.view++;wasMix=mix;stale=false;foamFor=6;}
   if(foamFor>0&&dt>0){foamFor-=dt;M.foam.uniforms.uP.value=fa.texture;M.foam.uniforms.uDt.value=Math.min(dt,.1);pass(M.foam,fb);stats.foam++;const t=fa;fa=fb;fb=t;uniforms.uFoam.value=fa.texture;}
   void hand;return moved||dirty;},
  views:a=>viewsAt(a,bar,spot.id,ctx.coarse).map(v=>{const p={...v};fitPose(p,a,area);return p;}),fit:(p,a)=>fitPose(p,a,area),
  save,hurry:()=>phys.hurry(),keep(){settle();flush();const t=copyT(towers).filter(v=>v.alive),w=walls.slice(),p:Promise<void>=keepSeen(spot,(saving??Promise.resolve()).then(()=>phys.save('sand',phys.cell)).then(f=>f?{field:f,towers:t,walls:w,baseAt:sandGround}:null)).then(()=>{if(saving===p)saving=null;});saving=p;},saveAfter:2.5,
  lighter(){const next:PhysTier|null=tier==='wide'?'phone':tier==='phone'?'light':null;if(!next||force||rising.length||open)return false;const old=phys,v=view,a=fa,b=fb;tier=next;
   try{phys=make(old);held=false;}catch(e){console.error('sand: no lighter tier',e);return false;}clock=phys.time-seaTime;targets();/* the white water goes on where it was */quad.material=M.foam;M.foam.uniforms.uP.value=a.texture;M.foam.uniforms.uDt.value=0;phys.bind(both);pass(M.view,view);pass(M.foam,fa);uniforms.uFoam.value=fa.texture;
   old.dispose();v.dispose();a.dispose();b.dispose();stats.made++;copy=-1;return true;},
  get simSteps(){return phys.stats.steps;},stats:()=>({grid:`${phys.cols}x${phys.rows}`,stepMs:0,float:format==='float',detail:null,engine:'physics',tier,cellM:+phys.cell.toFixed(4),area,obstacles:obst.n,mb:+((phys.gpuBytes+view.width*view.height*8+fa.width*fa.height*16)/1048576).toFixed(1),viewPasses:stats.view,foamPasses:stats.foam,viewTexels:view.width*view.height,foamTexels:fa.width*fa.height,drops:stats.made,...phys.stats}),
  clearGround(stands){obst=obstacleField(spot,[...(alone?[]:(ctx.obstacles??[]).filter(o=>stands(o.x,o.z,Math.max(o.w,o.d)/2))),...(ctx.dress??[])],area);},
  probe:()=>null,sim:{get phys(){return phys;},get h(){return phys.small.seen;}},
  dispose(){if(gone)return;gone=true;renderer.domElement.removeEventListener('webglcontextrestored',back);const end=()=>{phys.dispose();for(const t of [view,fa,fb])t.dispose();for(const m of Object.values(M))m.dispose();quad.geometry.dispose();};if(saving)void saving.then(end);else end();}};
 function wetness(x:number,z:number){const s=phys.small,i=Math.max(0,Math.min(s.cols-1,Math.floor((x-X0)/s.step))),j=Math.max(0,Math.min(s.rows-1,Math.floor((z-Z0)/s.step)));return s.seen[(j*s.cols+i)*4+3]>=2?.8:0;}
}
