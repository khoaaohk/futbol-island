/** A small page to look at the Current (dev only, no Next build): the real tunnel, mouths and fish of lib/under in the real water, over the real sea floor without its plants, and the real rider, lens and ride. node scripts/under/stream-lab.cjs */
import './stream-land';
import * as T from 'three';
import {waterUniforms,setMood,setBeams,WATER_GLSL,FINISH,type Hour,type HourMix} from '../../lib/under/water';
import {paintSea} from '../../lib/under/paint';
import {createSurface} from '../../lib/under/surface';
import {createSwim,edgeAt} from '../../lib/under/swim';
import {createSubmarine} from '../../lib/under/drive';
import {createTravel} from '../../lib/under/travel';
import {createEye} from '../../lib/under/eye';
import {createDiver} from '../../lib/under/diver';
import {createSailfish} from '../../lib/under/sailfish';
import {createSub} from '../../lib/under/sub';
import {createManta} from '../../lib/under/manta';
import {createOwnBall} from '../../lib/under/ballPlay';
import {currentSteps} from '../../lib/under/current';
import {CURRENT,POOLS} from '../../lib/under/currentLine';
import {seaDepthAt} from '../../lib/under/seaFloor';
import {ORIGIN,SEA_LIMIT} from '../../lib/under/stretch';
import {portraitK} from '../../lib/under/isleViews';
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.debug.onShaderError=(gl,p,v,f)=>{const bad=(s:WebGLShader)=>{const log=gl.getShaderInfoLog(s)||'',src=(gl.getShaderSource(s)||'').split('\n'),n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,400);};console.error('SHADER',bad(v),bad(f));};
R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);document.body.style.margin='0';
const depth=new Map<number,number>(),cell=(i:number,j:number)=>{const k=i*8192+j;let d=depth.get(k);if(d===undefined)depth.set(k,d=seaDepthAt(i/2,j/2));return d;},floor=(x:number,z:number)=>{const a=(x+ORIGIN.x)*2,b=(z+ORIGIN.z)*2,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;return-((cell(i,j)*(1-u)+cell(i+1,j)*u)*(1-v)+(cell(i,j+1)*(1-u)+cell(i+1,j+1)*u)*v);};
type Way='swim'|'manta'|'sub'|'sailfish';
type Opt={way?:Way;/** in = through the side, pool = at a pool, out = at the end, side = out at the side. */ride?:'in'|'pool'|'out'|'side';/** Where on the ring (m). */s?:number;hour?:Hour;view?:'behind'|'close'|'classic'|'eye';from?:number;every?:number;n?:number;cols?:number;tier?:0|1|2;/** What each picture takes, layer by layer. */cost?:boolean;boost?:boolean};
const OWN:Record<Way,number>={swim:4.3,manta:8,sub:12,sailfish:16},hull=(w:Way)=>w==='sub'||w==='sailfish';
/** The sea round the Current, as underWorld.ts steps it (tests/under-flow.cjs does the same without a picture). */
function world(o:Opt){const way=o.way??'swim',dt=1/60,h=o.hour??'day',mix:HourMix={from:h,to:h,k:1},U=waterUniforms(),paint=paintSea(R),scene=new T.Scene(),cam=new T.PerspectiveCamera(60,innerWidth/innerHeight,.05,400);U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;U.uSight.value=66;U.uTime.value=20;
 const surface=createSurface(U,2),hemi=new T.HemisphereLight('#ffffff','#7fb6c4',2.2),sun=new T.DirectionalLight('#fff3d8',1.7);sun.position.copy(U.uSunDir.value).multiplyScalar(10);scene.add(surface.group,hemi,sun);
 const push=()=>{},heard:string[]=[],swim=createSwim({floor,push,vents:[],limit:SEA_LIMIT},{x:0,z:0,yaw:0},()=>{}),S=swim.state,craft=createSubmarine({floor,push,limit:SEA_LIMIT},S,()=>{},false),H=craft.state,travel=createTravel(craft,S,()=>{},false),eyes=createEye(cam,S,{floor,push,sight:()=>1,sealed:()=>true});
 let own:ReturnType<typeof createOwnBall>;const steps=currentSteps({renderer:R,scene,camera:cam,U,tier:o.tier??1,reduced:false,S,H,floor,push,edge:(x:number,z:number,e:{q:number;nx:number;nz:number})=>edgeAt(SEA_LIMIT,x,z,e),on:(e:string)=>heard.push(e),with:()=>[diver.root,craftRoot],ball:()=>own.ready} as never);
 const diver=createDiver(),pack={...diver.colours,pack:diver.pack},sub=way==='sub'?createSub(U,pack):way==='sailfish'?createSailfish(U,pack):null,racer=way==='manta'?createManta(U,diver.colours):null,craftRoot=sub?.root??racer?.root;let q=steps.next();while(!q.done)q=steps.next();const flow=q.value;scene.add(flow.group);own=createOwnBall({floor,push},S);diver.idles(flow.idle.pose,flow.friend);scene.add(diver.root);if(craftRoot)scene.add(craftRoot);
 eyes.view=o.view??'behind';const input={x:0,y:0,hold:false,rise:0,aim:0,tilt:0,boost:false};let lag=0,t=0;S.wing=way==='manta'?1:0;
 const w={U,S,H,cam,scene,flow,heard,surface,sand:null as T.Mesh|null,mix,
  put(s:number,u:number,v:number,turn:number){travel.cut(way);if(hull(way))craft.cut?.(way as 'sub');const f=flow.ride.at(s),g=OWN[way];S.x=f.x+f.sx*u+f.ux*v;S.y=f.y+f.uy*v;S.z=f.z+f.sz*u+f.uz*v;S.yaw=Math.atan2(f.tx,f.tz)+turn;S.pitch=0;S.speed=g;S.atTop=false;S.under=1;S.effort=1;if(hull(way)){H.here=true;H.mode='sub';H.k=1;H.x=S.x;H.y=S.y;H.z=S.z;H.yaw=S.yaw;H.pitch=H.roll=H.yawV=0;H.speed=g;H.power=1;H.body.seat=H.body.up=H.body.on=1;}eyes.cut();for(let i=0;i<3;i++)eyes.frame(dt,{hold:false,changing:false,craft:hull(way)?1:0,reduced:false,seat:null});},
  board(s:number){w.step({});flow.board(s,0,0);eyes.cut();heard.length=0;},
  step(th:{x?:number;y?:number;hold?:boolean;rise?:number;boost?:boolean}){t+=dt;U.uTime.value+=dt;input.x=th.x??0;input.y=th.y??0;input.hold=!!th.hold;input.rise=th.rise??0;input.boost=!!th.boost&&(way!=='swim'||flow.mode===1);input.aim=eyes.turned;input.tilt=eyes.tilted;travel.step(dt);const was=craft.busy;if(flow.step(dt,input,travel.goal)){swim.still();craft.still?.();S.boost=flow.boost;}else{craft.step(dt,input);if(!was&&!craft.busy)swim.step(dt,input);else{swim.still();S.boost=H.boost;}}
   lag+=(S.boost-lag)*(1-Math.exp(-dt*2.4));S.surge=Math.max(0,Math.min(1,(S.boost-lag)*1.9));own.step(dt,way==='swim',1.12+(flow.ahead??(flow.mode===1?1.5+S.speed/9:0)));own.carry(diver.onMe,flow.idle.pose.ball);
   eyes.frame(dt,{hold:input.hold,changing:craft.busy&&H.mode!=='sub',craft:hull(way)?1:0,reduced:false,seat:null});flow.lens(dt,eyes.view,eyes.turned,eyes.tilted,portraitK(cam.aspect));cam.updateMatrixWorld();U.uCam.value.copy(cam.position);U.uDiver.value.set(S.x,S.y,S.z);U.uFloor.value=floor(cam.position.x,cam.position.z);setMood(U,-cam.position.y,mix);const d=new T.Vector3();cam.getWorldDirection(d);setBeams(U,d);surface.frame(cam.position,cam,dt,true,mix);flow.look_(dt,U.uTime.value,mix);
   {const F=U.uFill.value,K=U.uKey.value,dim=.42+.58*(F.x+F.y+F.z)/3,k=Math.exp(S.y*.045);hemi.intensity=(1.25+1.05*k)*dim;sun.color.setRGB(K.x/1.83,K.y/1.59,K.z/1.29);sun.intensity=.35+1.55*k;}
   if(sub){sub.frame(H,dt,U.uTime.value,false,null,S.surge);sub.root.updateMatrixWorld(true);const p=new T.Vector3(0,.8,.10).applyMatrix4(sub.root.matrixWorld);diver.root.visible=way!=='sailfish'/* its own seat and lean: look at the real build */;diver.frame({...S,x:p.x,y:p.y,z:p.z,under:1,atTop:false,effort:0},dt,false,1,{k:1,up:1,seat:1,turn:sub.root.quaternion,wheel:0});}else{diver.frame(way==='manta'?{...S,effort:0}:S,dt,false,1,null,S.wing);racer?.frame(S,diver.root,dt,false);}},
  /** The bed round a place, without what grows on it. */
  bed(x:number,z:number){const g=new T.PlaneGeometry(220,220,88,88).rotateX(-Math.PI/2),a=g.getAttribute('position') as T.BufferAttribute;for(let i=0;i<a.count;i++){const X=a.getX(i)+x,Z=a.getZ(i)+z;a.setXYZ(i,X,floor(X,Z),Z);}g.computeVertexNormals();const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:WATER_GLSL(2)+`varying vec3 vP,vN;void main(){vec4 t=texture2D(uTex,vP.xz*.09),g=texture2D(uTex,vP.xz*.7);vec3 a=mix(vec3(.40,.31,.20),vec3(.56,.47,.33),t.b)*(.88+.2*g.a);vec3 n=normalize(vN+vec3((t.b-.5)*.3,0.,(g.a-.5)*.2));gl_FragColor=vec4(inWater(lightUp(a,n,vP,1.),vP),1.);${FINISH}}`}));m.frustumCulled=false;scene.add(m);w.sand=m;},
  dispose(){flow.dispose();for(const c of [...scene.children])scene.remove(c);w.sand?.geometry.dispose();(w.sand?.material as T.Material|undefined)?.dispose();}};
 return w;}
/** The ride up to its join and on: gives the step of the join. `each` sees every step. */
function run(o:Opt,w:ReturnType<typeof world>,steps:number,each:(i:number)=>void){const way=o.way??'swim',ride=o.ride??'in',boost=o.boost,ahead={x:0,y:1,hold:true,boost};let i=0,j=-1;const word={in:'stream-in',pool:'stream-in',out:'stream-pool',side:'stream-out'}[ride];
 if(ride==='in')w.put(o.s??820,9+OWN[way]*1.6,.3,Math.PI/2);else if(ride==='pool')w.put((o.s??POOLS[0])+CURRENT.pool-24,1.2,.4,0);else{const s=o.s??(ride==='out'?POOLS[0]-CURRENT.pool-51:900);w.put(s,0,0,0);w.board(s);}
 for(;i<steps&&(j<0||i<j+60*5);i++){const a=j<0?0:(i-j)/60;w.step(ride==='in'||ride==='pool'?j<0||a<.5?ahead:{boost}:ride==='out'?{}:j<0?i<96?{boost}:{x:1,y:0,hold:true,boost}:a<.6?{}:ahead);if(j<0&&w.heard.includes(word))j=i;each(i);}return j;}
/** What one picture takes (ms), all of it and without each layer of the stream: the same picture many times over, then one read that waits for the last. */
const cost=(scene:T.Scene,cam:T.Camera)=>{const g=R.getContext(),px=new Uint8Array(4),took=()=>{let best=1e9;for(let k=0;k<5;k++){const t=performance.now();for(let i=0;i<40;i++)R.render(scene,cam);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);best=Math.min(best,(performance.now()-t)/40);}return best;};
 took();const all=took(),out:Record<string,number>={all:+all.toFixed(2)};for(const n of ['far','skin','wall']){const m=scene.getObjectByName('current-'+n);if(!m?.visible)continue;m.visible=false;const none=took();out[n]=+(all-none).toFixed(2);m.visible=true;
  /* where it goes: with nothing to paint, and with nothing on the screen */const M=(m as T.Mesh).material as T.ShaderMaterial,F=M.fragmentShader,V=M.vertexShader;M.fragmentShader='void main(){gl_FragColor=vec4(0.);}';M.needsUpdate=true;R.render(scene,cam);out[n+'_unpainted']=+(took()-none).toFixed(2);M.vertexShader=V.replace(/gl_Position=[^;]*;(?=[^;]*$)/,'gl_Position=vec4(3.,3.,3.,1.);');M.needsUpdate=true;R.render(scene,cam);out[n+'_folded']=+(took()-none).toFixed(2);M.fragmentShader=F;M.vertexShader=V;M.needsUpdate=true;R.render(scene,cam);}return out;};
const film=(o:Opt)=>{const a=world(o),n=o.n??8,from=o.from??-.6,every=o.every??.35,cols=o.cols??n,W=innerWidth,Hh=innerHeight;let x=0,z=0;const j=run(o,a,1500,()=>{x=a.S.x;z=a.S.z;});a.dispose();if(j<0)return{info:{err:'no join'},jpg:''};
 const w=world(o),want=Array.from({length:n},(_,k)=>j+Math.round((from+every*k)*60)),sheet=document.createElement('canvas'),c=sheet.getContext('2d')!;sheet.width=cols*W;sheet.height=Math.ceil(n/cols)*Hh;w.bed(x,z);let k=0,draws=0,tris=0;const costs:Record<string,number>[]=[];
 run(o,w,want[n-1]+1,i=>{while(k<n&&want[k]===i){R.render(w.scene,w.cam);if(o.cost)costs.push(cost(w.scene,w.cam));draws=Math.max(draws,R.info.render.calls);tris=Math.max(tris,R.info.render.triangles);const X=k%cols*W,Y=Math.floor(k/cols)*Hh;c.drawImage(R.domElement,X,Y,W,Hh);c.font='15px sans-serif';c.lineWidth=3;c.strokeStyle='#000';c.fillStyle='#fff';const s=(k?'':`${o.way??'swim'} ${o.ride??'in'} ${o.hour??'day'} `)+((i-j)/60).toFixed(2)+' s';c.strokeText(s,X+8,Y+20);c.fillText(s,X+8,Y+20);k++;}});w.dispose();
 return{info:{way:o.way??'swim',ride:o.ride??'in',hour:o.hour??'day',pictures:k,draws,tris,...(costs.length?{costs}:{})},jpg:sheet.toDataURL('image/jpeg',.88)};};
(window as unknown as {lab:unknown}).lab={film,world,run,R,T};
