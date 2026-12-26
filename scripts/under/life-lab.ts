/** A small page to look at the detailed animals of the underwater world (dev only, no Next build): the real programs in the real water (water.ts, surface.ts) over a plain sand floor. node scripts/under/life-lab.cjs */
import * as T from 'three';
import {NOON,waterUniforms,setMood,setBeams,WATER_GLSL,FINISH,type Hour,type HourMix} from '../../lib/under/water';
import {paintSea} from '../../lib/under/paint';
import {createSurface} from '../../lib/under/surface';
import {LIFE} from '../../lib/under/life';
import type {Life,Tier} from '../../lib/under/life/kit';
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.debug.onShaderError=(gl,p,v,f)=>{const bad=(s:WebGLShader)=>{const log=gl.getShaderInfoLog(s)||'',src=(gl.getShaderSource(s)||'').split('\n'),n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,400);};console.error('SHADER',bad(v),bad(f));};
R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);document.body.style.margin='0';
const U=waterUniforms(),paint=paintSea(R);U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,innerWidth/innerHeight,.05,400),surface=createSurface(U,2);scene.add(surface.group);
const sand=new T.Mesh(new T.PlaneGeometry(300,300).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:WATER_GLSL(2)+`varying vec3 vP;void main(){vec4 t=texture2D(uTex,vP.xz*.09),g=texture2D(uTex,vP.xz*.7);vec3 a=mix(vec3(.40,.31,.20),vec3(.56,.47,.33),t.b)*(.88+.2*g.a);vec3 n=normalize(vec3((t.b-.5)*.3,1.,(g.a-.5)*.2));gl_FragColor=vec4(inWater(lightUp(a,n,vP,1.),vP),1.);${FINISH}}`}));scene.add(sand);
let cur:Life|null=null,t=40;const who={x:60,y:-4,z:60,yaw:0};
const M=new T.Matrix4();let mix:HourMix=NOON;const lab={T,R,U,scene,cam,who,get cur(){return cur;},/** 'day' | 'sunset' | 'night' */hour(h:Hour){mix={from:h,to:h,k:1};},
 make(kind:string,o:{at?:number[];floor?:number;tier?:Tier;n?:number;seed?:number}={}){if(cur){scene.remove(cur.group);cur.dispose();}const fl=o.floor??-7;sand.position.y=fl;const at=(o.at??[0,-4,0]) as [number,number,number];Object.assign(who,{x:60,y:at[1],z:60});const one=(k:string,p:number[],n?:number)=>(LIFE as Record<string,(o:unknown)=>Life>)[k]({U,tier:o.tier??0,at:p,floor:()=>fl,n,seed:o.seed});
  // several at once: 'turtle@1,-4,2+crab@0,-7,0'
  if(kind.includes('@')){const all=kind.split('+').map(q=>{const [k,p]=q.split('@');return one(k,p.split(',').map(Number));}),group=new T.Group();for(const l of all)group.add(l.group);cur={group,update:(t,dt,w)=>{for(const l of all)l.update(t,dt,w);},dispose:()=>all.forEach(l=>l.dispose()),cost:{near:all.reduce((s,l)=>s+l.cost.near,0),far:0,draws:all.length,kB:all.reduce((s,l)=>s+l.cost.kB,0)}};}
  else cur=one(kind,at,o.n);scene.add(cur.group);return cur.cost;},
 step(s:number){for(let i=0;i<Math.round(s*30);i++){t+=1/30;U.uTime.value=t;U.uDiver.value.set(who.x,who.y,who.z);cur!.update(t,1/30,who);}},
 /** Eye and target in animal 0's own frame (metres; its yaw only) or, with `world`, in the sea's. */
 look(eye:number[],to:number[],fov=40,world=false){const g=cur!.group as T.InstancedMesh,im=g.isInstancedMesh?g:(g.children.find(c=>(c as T.InstancedMesh).isInstancedMesh&&(c as T.InstancedMesh).count>0&&c.name!=='life-jelly-far')??g.children.find(c=>(c as T.InstancedMesh).count>0)) as T.InstancedMesh;if(!world&&im)im.getMatrixAt(0,M);else M.identity();
  const p=new T.Vector3().setFromMatrixPosition(M),f=new T.Vector3(0,0,1).transformDirection(M),q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.abs(f.y)>.95?0:Math.atan2(f.x,f.z)),W=(v:number[])=>new T.Vector3(...(v as [number,number,number])).applyQuaternion(q).add(p);
  cam.fov=fov;cam.updateProjectionMatrix();cam.position.copy(W(eye));cam.position.y=Math.max(cam.position.y,sand.position.y+.12);cam.lookAt(W(to));cam.updateMatrixWorld();U.uCam.value.copy(cam.position);setMood(U,-cam.position.y,mix);const d=new T.Vector3();cam.getWorldDirection(d);setBeams(U,d);U.uTime.value=t;cur!.update(t,0,who);surface.frame(cam.position,cam,0,false,mix);
  R.info.autoReset=false;R.info.reset();R.render(scene,cam);const all={tris:R.info.render.triangles,draws:R.info.render.calls};cur!.group.visible=false;R.info.reset();R.render(scene,cam);const out={tris:all.tris-R.info.render.triangles,draws:all.draws-R.info.render.calls};cur!.group.visible=true;R.info.reset();R.render(scene,cam);return out;}};
(window as unknown as {lab:unknown}).lab=lab;
