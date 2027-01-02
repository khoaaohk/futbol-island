/** The caverns with everybody in them (dev only, no Next build): lane C's animals in lane B's rock and water. WHERE the rock comes from: scripts/cave/wet-lab.cjs b=DIR (a worktree that has lib/cave/caveRock.ts). */
import * as T from 'three';
import {NOON,waterUniforms,setMood,setBeams} from '../../lib/under/water';
import {paintSea} from '../../lib/under/paint';
import {createSurface} from '../../lib/under/surface';
import {ORIGIN} from '../../lib/under/stretch';
import {PLAN} from '../../lib/cave/cavePlan';
import {makeCaveLife,type CaveLife} from '../../lib/cave/caveLife';
import {clearRock} from '../../lib/town/shoreWest';
// @ts-ignore: lane B's worktree, put in by wet-lab.cjs
import {caveShape,skinNow,rockMaterial,rockMeshes} from 'LANE_B/lib/cave/caveRock';
// @ts-ignore: lane B's worktree, put in by wet-lab.cjs
import {createCaveSea} from 'LANE_B/lib/cave/caveSea';
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.debug.onShaderError=(gl,_p,v,f)=>{const bad=(s:WebGLShader)=>{const log=gl.getShaderInfoLog(s)||'',src=(gl.getShaderSource(s)||'').split('\n'),n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,400);};console.error('SHADER',bad(v),bad(f));};
R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);document.body.style.margin='0';
const U=waterUniforms(),paint=paintSea(R);U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,innerWidth/innerHeight,.05,400),surface=createSurface(U,2);scene.add(surface.group);
let life:CaveLife,t=40;const me={x:0,y:-4,z:0},CV=createCaveSea(PLAN as never,clearRock as never),parts:T.Mesh[]=[];
const lab={T,U,me,get life(){return life;},make(o:{tier?:0|1|2}={}){const s=skinNow(caveShape(PLAN as never,clearRock as never)),m=rockMaterial(U as never,1);/* stone without the sand's ripples (channel .b of uTex), as lane C asks of lane B */m.fragmentShader=m.fragmentShader.replace('ra.ba=mix(vec2(.5),ra.gb,.65);rb.a=mix(.5,rb.b,.7);','ra.ba=mix(vec2(.5),ra.ga,.65);rb.a=mix(.5,rb.g,.7);rb.b=rb.g;').replace('texture2D(uTex,gq).b','texture2D(uTex,gq).a');for(const k of rockMeshes(s,m as never)){parts.push(k as never);scene.add(k as never);}const g=makeCaveLife(U,PLAN,o.tier??0);let worst=0,r;do{const a=performance.now();r=g.next();worst=Math.max(worst,performance.now()-a);}while(!r.done);life=r.value as CaveLife;scene.add(life.group);return {worst,homes:life.all.map(a=>[a.id,...a.home.slice(0,3).map(v=>+v.toFixed(1))])};},
 /** Player at p (local, or 'id': beside that animal by dx,dy,dz), seconds on. */
 at(id:string,d:number[]){const h=life.all.find(a=>a.id===id)!.home;me.x=h[0]+d[0];me.y=h[1]+d[1];me.z=h[2]+d[2];},
 step(s:number,eye?:T.Vector3){for(let i=0;i<Math.round(s*30);i++){t+=1/30;U.uTime.value=t;U.uDiver.value.set(me.x,me.y,me.z);life.frame(t,1/30,me,eye??cam.position);}},
 /** Eye: metres from the animal's home toward the middle of its cavern (out), aside, up; target the same way. */
 look(id:string,eye:number[],to:number[],fov:number,node:string,k=0){const h=life.all.find(a=>a.id===id)!.home.slice(k*3,k*3+3),n=(PLAN.nodes as unknown as Record<string,{x:number;z:number}>)[node],a=node?Math.atan2(n.x-ORIGIN.x-h[0],n.z-ORIGIN.z-h[2]):0,s=Math.sin(a),c=Math.cos(a),W=(v:number[])=>new T.Vector3(h[0]+s*v[0]+c*v[1],h[1]+v[2],h[2]+c*v[0]-s*v[1]);
  cam.fov=fov;cam.updateProjectionMatrix();cam.position.copy(W(eye));cam.lookAt(W(to));cam.updateMatrixWorld();U.uCam.value.copy(cam.position);setMood(U,-cam.position.y,NOON);CV.look(cam.position,0);CV.water(U as never,cam.position,0);const d=new T.Vector3();cam.getWorldDirection(d);setBeams(U,d);U.uTime.value=t;life.frame(t,0,me,cam.position);surface.frame(cam.position,cam,0,false,NOON);return W;},
 draw(){R.info.autoReset=false;R.info.reset();R.render(scene,cam);const all={tris:R.info.render.triangles,draws:R.info.render.calls};const a=life.all.filter(q=>q.awake).map(q=>q.id);return {...all,awake:a};},
 shot(id:string,eye:number[],to:number[],fov:number,node:string,sec:number,you:number[]|null,k=0){const W=this.look(id,eye,to,fov,node,k);if(you){if(you[3])life.call();const p=W(you);me.x=p.x;me.y=p.y;me.z=p.z;}else{me.x=cam.position.x;me.y=cam.position.y;me.z=cam.position.z;}if(sec)this.step(sec);this.look(id,eye,to,fov,node,k);return this.draw();}};
(window as unknown as {lab:unknown}).lab=lab;
