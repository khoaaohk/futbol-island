// SAND-9: the page of sand-engine-browser.cjs: the REAL building view (lib/sand/sandRoom.ts) on a fake flat island, on a clock the test moves
import * as T from './three.module.js';
import {createSandRoom} from './sandRoom.js';
import {SAND_SPOTS} from './sandSpots.js';import {createPhysicsEngine} from './sandEnginePhysics.js';
const q=new URLSearchParams(location.search),CW=+(q.get('w')||1190),CH=+(q.get('h')||662),DPR=+(q.get('dpr')||1),spot=SAND_SPOTS.find(s=>s.id===(q.get('spot')||'north-west')),live=q.get('real')==='1';
// a clock the harness moves: every frame is exactly 1/60 s, whatever the headless browser does
let clock=1000,cbs=[];const realNow=performance.now.bind(performance);
if(!live){performance.now=()=>clock;window.requestAnimationFrame=f=>{cbs.push(f);return cbs.length;};window.cancelAnimationFrame=()=>{cbs=[];};}
const seed=+(q.get('seed')||162);Math.random=()=>seed/4294967296;
document.body.innerHTML='<div class="town-app" style="position:fixed;inset:0"></div>';const app=document.querySelector('.town-app'),canvas=document.createElement('canvas');canvas.style.cssText=`position:absolute;left:0;top:0;width:${CW}px;height:${CH}px`;app.appendChild(canvas);
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(DPR);renderer.setSize(CW,CH,false);
const isl=new T.Scene();isl.background=new T.Color(.62,.84,.95);const ix=-spot.sx,iz=-spot.sz,ax=iz,az=-ix,g=new T.Group();g.matrixAutoUpdate=false;g.matrix.makeBasis(new T.Vector3(ax,0,az),new T.Vector3(0,1,0),new T.Vector3(ix,0,iz)).setPosition(spot.x-ax*8-ix*9.5,-.43+.2,spot.z-az*8-iz*9.5);isl.add(g);
const flat=(c,x0,z0,w,d)=>{const e=new T.PlaneGeometry(w,d);e.rotateX(-Math.PI/2);e.translate(x0+w/2,-.2,z0+d/2);const m=new T.Mesh(e,new T.ShaderMaterial({uniforms:{c:{value:new T.Vector3(...c)}},depthTest:false,side:2,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'}));m.frustumCulled=false;g.add(m);};
flat([.16,.6,.74],-150,-150,300,153);flat([.93,.85,.66],-150,3,300,150);isl.updateMatrixWorld(true);
const cam=new T.PerspectiveCamera(50,CW/CH,.1,500);cam.position.set(spot.x+ix*14,5,spot.z+iz*14);cam.lookAt(spot.x,0,spot.z);cam.updateMatrixWorld();
const UMB={'north-east':[[-13.8,18.1],[26.7,21.1]],'palm-coast':[[19.7,12.3],[-3.9,13],[-16.4,10.2]],'coral-cay':[[14.5,19.1]]}[spot.id]||[];window.__obst=UMB.map(([x,z])=>({x:spot.x+ax*(x-8)+ix*(z-9.5),z:spot.z+az*(x-8)+iz*(z-9.5),w:1.2,d:1.2,cornerRadius:.6}));
const room=createSandRoom({scene:isl,renderer,camera:cam,spot,engine:q.get('engine')==='1'?undefined:createPhysicsEngine,obstacles:window.__obst||[],onClosed(){window.__closed=true;}}),pad=document.createElement('div');pad.style.cssText=canvas.style.cssText+';touch-action:none';app.appendChild(pad);room.attach(pad);room.open();
const tick=()=>{clock+=1000/60;const c=cbs;cbs=[];for(const f of c)f(clock);};const rest=()=>new Promise(r=>setTimeout(r,4)),run=async s=>{for(let i=0;i<Math.round(s*60);i++){tick();if(i%5===0)await rest();}};
if(!live)while(room.view.phase!=='play')tick();
const pt=(type,id,x,z,kind='touch')=>{const p=room.screenOf(x,z);pad.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:p.x,clientY:p.y+(kind==='touch'?28:0),pointerType:kind,button:0,bubbles:true,cancelable:true}));};
window.__cmd={run,to:async t=>{let i=0;while(room.sim.seaTime<t){tick();if(++i%5===0)await rest();}},wave:k=>{while(!room.sim.bigWave(k))tick();},view:async n=>{while(room.viewIndex!==n){room.nextView();await run(.6);}},
 stroke:async(tool,p,s=1)=>{room.setTool(tool);pt('pointerdown',1,...p[0]);const n=Math.round(s*60);for(let i=1;i<=n;i++){const u=i/n*(p.length-1),k=Math.min(p.length-2,Math.floor(u)),f=u-k;pt('pointermove',1,p[k][0]+(p[k+1][0]-p[k][0])*f,p[k][1]+(p[k+1][1]-p[k][1])*f);tick();if(i%5===0)await rest();}pt('pointerup',1,...p[p.length-1]);tick();},
 shot:()=>canvas.toDataURL('image/jpeg',.9),clip:n=>{const o=[];for(let i=0;i<n;i++){tick();tick();o.push(canvas.toDataURL('image/jpeg',.86));}return o;},
 // real time: the room's own numbers with the browser's real frames; `tool` = a finger digs all the while
 perf:async(ms,tool)=>{await new Promise(r=>{const f=()=>room.view.phase==='play'?r():requestAnimationFrame(f);f();});await new Promise(r=>setTimeout(r,1500));if(tool){room.setTool(tool);pt('pointerdown',1,3,6);}room.resetStats();const t0=realNow();let sx=0;await new Promise(r=>{const f=()=>{const t=realNow()-t0;if(tool){const x=8+5*Math.sin(t/900);pt('pointermove',1,x,6+.8*Math.sin(t/400));}t<ms?requestAnimationFrame(f):r();};f();});const s=room.stats;if(tool)pt('pointerup',1,8,6);return {frames:s.frames,avgWork:s.avgWorkMs,max:+s.workMax.toFixed(1),gapAvg:s.gapAvg,gapP95:s.gapP95,over50:s.over50,calls:s.calls,tris:s.tris,islandDraws:s.islandDraws,grid:s.grid,detail:s.detail&&s.detail.grid};}};
window.__room=room;window.__T=T;window.__pt=pt;window.__pad=pad;window.__tick=tick;window.__clock=()=>clock;window.__ready=true;
// every one of 12 x 20 screen points: is there sand (over the sea's line) and does a tap build there / dig there? `far` = zoomed out and slid about first
const evt=(type,x,y,buttons=0,button=0)=>pad.dispatchEvent(new PointerEvent(type,{pointerId:7,clientX:x,clientY:y,pointerType:'mouse',button,buttons,bubbles:true,cancelable:true}));
window.__tap=async(far)=>{const res={/* the press took the ball, the goal or a flag (SAND-10; sand-grab-browser tests those) */thing:0,/* on a stone or a log: tools leave it alone (a tower lands beside it) */stone:0,stoneDug:0,sand:0,water:0,sky:0,tower:0,dig:0,noTower:[],noDig:[],shift:0,maxShift:0,edge:0};
 if(far){for(let i=0;i<30;i++){pad.dispatchEvent(new WheelEvent('wheel',{deltaY:120,bubbles:true,cancelable:true}));tick();}for(let i=0;i<30;i++)tick();}
 const A=room.engine.area,big=CW>CH,nx=big?20:12,ny=big?12:20;let n=0;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=(i+.5)/nx*CW,y=(j+.5)/ny*CH,p=room.pick(x,y);if(!p){res.sky++;continue;}
  if(p.x<A.x0||p.x>A.x0+A.w||p.z>A.z0+A.d){res.edge++;}
  if(room.engine.ground(p.x,p.z)<-.17/* SAND-14: each beach has its own water line */||p.z<A.z0+2||room.engine.under(p.x,p.z).water>.03){res.water++;continue;}res.sand++;
  for(const tool of ['tower','dig']){room.setTool(tool);const T0=room.sim.towers.length,F0=room.sim.towers.map(t=>t.flag+'/'+t.alive).join(),h0=tool==='dig'?room.engine.frozen():null;evt('pointerdown',x,y,1);if(room.holds){res.thing++;evt('pointerup',x,y);tick();tick();if(room.view.canUndo)room.undo();tick();continue;}tick();tick();if(tool==='dig'){tick();tick();tick();tick();}evt('pointerup',x,y);tick();tick();
   if(tool==='tower'){const t=room.sim.towers[room.sim.towers.length-1],ok=room.sim.towers.length>T0||room.sim.towers.map(t=>t.flag+'/'+t.alive).join()!==F0;if(ok){res.tower++;if(room.sim.towers.length>T0){const s=Math.hypot(t.x-p.x,t.z-p.z);res.shift+=s;res.maxShift=Math.max(res.maxShift,s);}}else res.noTower.push([+p.x.toFixed(1),+p.z.toFixed(1)]);}
   else{let d=0;for(let a=0;a<9;a++){const X=p.x+(a%3-1)*.25,Z=p.z+(Math.floor(a/3)-1)*.25;d=Math.max(d,Math.abs(room.engine.height(X,Z)-h0(X,Z)));}if(room.engine.kind==='physics'&&room.engine.clear(p.x,p.z)<.1){res.stone++;if(d>.004)res.stoneDug++;}else if(d>.004||Math.hypot(p.x-8,p.z-10.2)<1)res.dig++;/* the goal's own ground is kept, on both engines */else res.noDig.push([+p.x.toFixed(1),+p.z.toFixed(1)]);}
   room.undo();tick();}
  if(++n%8===0)await rest();}
 res.shift=+(res.shift/Math.max(1,res.tower)).toFixed(3);res.maxShift=+res.maxShift.toFixed(2);for(const k of ['noTower','noDig'])res[k]=[res[k].length,...res[k].slice(0,8)];res.area=[A.x0,A.z0,A.w,A.d].map(v=>+v.toFixed(1));return JSON.stringify(res);};
// umbrellas SAND-9 measured beside the plots (plot metres), as the island's obstacle list has them
