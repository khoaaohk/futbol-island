/** Friends below, close up (dev only, no Next build): the real layer (pals.ts) on a real connection to a real relay room, all inside one page and on one made-up clock, in the real water over plain sand.
 *  Nothing goes out to a network. node scripts/under/friends-lab.cjs */
import * as T from 'three';
import {RoomCore} from '../../multiplayer/relay/src/roomCore';
import {Mode,PoseFlag,Zone,type Look,type PoseBody} from '../../multiplayer/protocol';
import {createPartyConnection,type PartyConnection} from '../../lib/multiplayer/connection';
import {partyConnection,partyLook} from '../../lib/multiplayer/roomParty';
import {createDeepSkin} from '../../lib/under/deepLight';
import {createDiver} from '../../lib/under/diver';
import {createMotes} from '../../lib/under/motes';
import {paintSea} from '../../lib/under/paint';
import {createPals} from '../../lib/under/pals';
import {ORIGIN} from '../../lib/under/stretch';
import {wireToLook} from '../../lib/multiplayer/look';
import type {CharacterCustomization} from '../../lib/town/customization';
import {createSurface} from '../../lib/under/surface';
import {createSwim} from '../../lib/under/swim';
import {NOON,waterUniforms,setMood,setBeams,WATER_GLSL,FINISH,type Hour,type HourMix} from '../../lib/under/water';
type Clock={ms:number;tick(ms:number):void;real():number;rest():Promise<void>};const clock=(window as unknown as {__clock:Clock}).__clock;
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.debug.onShaderError=(gl,p,v,f)=>{const bad=(s:WebGLShader)=>{const log=gl.getShaderInfoLog(s)||'',src=(gl.getShaderSource(s)||'').split('\n'),n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,400);};console.error('SHADER',bad(v),bad(f));};
R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);document.body.style.margin='0';
const phone=innerWidth<innerHeight,U=waterUniforms(),paint=paintSea(R);U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;
const FLOOR=-14,scene=new T.Scene(),cam=new T.PerspectiveCamera(50,innerWidth/innerHeight,.05,400),surface=createSurface(U,2);scene.add(surface.group);
/* a program is built for the lights and the fog there are (underWorld.ts) */const hemi=new T.HemisphereLight('#ffffff','#7fb6c4',2.2),sun=new T.DirectionalLight('#fff3d8',1.7);scene.add(hemi,sun);scene.fog=new T.Fog('#139fc6',4,60);
const sand=new T.Mesh(new T.PlaneGeometry(300,300).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:WATER_GLSL(2)+`varying vec3 vP;void main(){vec4 t=texture2D(uTex,vP.xz*.09),g=texture2D(uTex,vP.xz*.7);vec3 a=mix(vec3(.40,.31,.20),vec3(.56,.47,.33),t.b)*(.88+.2*g.a);vec3 n=normalize(vec3((t.b-.5)*.3,1.,(g.a-.5)*.2));gl_FragColor=vec4(inWater(lightUp(a,n,vP,1.),vP),1.);${FINISH}}`}));sand.position.y=FLOOR;scene.add(sand);
const motes=createMotes(U,[],[],110,0);scene.add(motes.points);let mix:HourMix=NOON,t=40,tier=0,sealed=false;
const place={floor:()=>FLOOR,push(){},vents:[],limit:{x:0,z:0,rx:3000,rz:3000}} as unknown as Parameters<typeof createSwim>[0];
// ---- the room and the people in it
type Wire={send(s:string):void;close():void};type Room={connect(e:Wire):void;message(e:Wire,s:string):void;tick():void;halfTick():void};
const room=new RoomCore({code:'K7MQ4R',createdAt:Date.now(),clock:{now:()=>Date.now()},random:(n:number)=>crypto.getRandomValues(new Uint8Array(n)),kind:'party'}) as unknown as Room;
class Sock{readyState=0;onopen:(()=>void)|null=null;onmessage:((e:{data:string})=>void)|null=null;onclose:(()=>void)|null=null;onerror=null;e:Wire={send:d=>this.onmessage?.({data:d}),close:()=>{this.readyState=3;this.onclose?.();}};
 constructor(){void Promise.resolve().then(()=>{this.readyState=1;room.connect(this.e);this.onopen?.();});}send(d:string){room.message(this.e,d);}close(){this.readyState=3;}}
(window as unknown as {WebSocket:unknown}).WebSocket=Sock;
type One={conn:PartyConnection;swim:ReturnType<typeof createSwim>;thumb:{x:number;y:number;hold:boolean;rise:number};flags:number;due:number;/** Carried (m/s along their heading). */ride:number;land:boolean;/** The relay knows where they are: the first report says so itself, as the island's does. */known?:boolean};
const one=(conn:PartyConnection,at:{x:number;y:number;z:number;yaw?:number}):One=>{const swim=createSwim(place,{x:at.x,z:at.z,yaw:at.yaw??0} as Parameters<typeof createSwim>[1],()=>{});Object.assign(swim.state,{y:at.y,atTop:at.y>-.3,under:at.y>-.3?0:1});return{conn,swim,thumb:{x:0,y:0,hold:false,rise:0},flags:0,due:0,ride:0,land:false};};
const all=new Map<string,One>(),me=one(partyConnection(),{x:0,y:-6,z:0});
const send=(o:One)=>{const s=o.swim.state,v=o.ride||Math.hypot(s.vx,s.vy,s.vz);o.conn.sendPose([Math.round((s.x+ORIGIN.x)*10),Math.round((-1.43+Math.min(0,s.y))*10),Math.round((s.z+ORIGIN.z)*10),Math.round(s.yaw/Math.PI*128)&255,Math.min(120,Math.round(v*4)),o.land?Mode.Walk:s.y<-.5?Mode.Dive:Mode.Swim,o.land?Zone.Main:Zone.Sea,o.flags|(o.known?0:PoseFlag.Warp)] as unknown as PoseBody,clock.ms);o.known||=o.conn.status==='live';};
let own=createDiver(),skin=createDeepSkin(own.root,{...U,uKey:U.uSkinKey});skin.put();scene.add(own.root);own.gear(1);
const run=<Q,>(w:Generator<void,Q>):Q=>{let r=w.next();while(!r.done)r=w.next();return r.value;};
let pals:ReturnType<typeof createPals>|null=null,beat=0,spent=0,frames=0;
const lab={T,R,U,scene,cam,me,all,get own(){return own;},get pals(){return pals;},hour(h:Hour){mix={from:h,to:h,k:1};},tier(n:number){tier=n;},sealed(b:boolean){sealed=b;},/** Your own diver, to compare with; not drawn unless asked for. */mine(on:boolean){own.root.visible=on;},
 async start(){own.root.visible=false;partyConnection().join('K7MQ4R',{look:partyLook(),nick:'Ada'});await clock.rest();pals=createPals({scene,U,camera:cam,S:me.swim.state,motes,phone,reduced:false,tier:()=>tier,sealed:()=>sealed,room:()=>.95,floor:()=>FLOOR,push(){},steps:run,added(){}});return partyConnection().status;},
 /** Your own diver in a friend's clothes, drawn the way yours is: what the friend's one drawing has to look like. */
 twin(name:string){const e=pals!.list.find(e=>e.name.startsWith(name))!,look={...wireToLook(e.look),costume:'none'} as CharacterCustomization,on=own.root.visible;own.root.removeFromParent();skin.dispose();own.dispose();/* saved as yours, so that it is made as yours: with mask and fins of its own */localStorage.setItem('futbol-island-customization-v1',JSON.stringify(look));own=createDiver();skin=createDeepSkin(own.root,{...U,uKey:U.uSkinKey});skin.put();scene.add(own.root);own.gear(1);own.root.visible=on;},
 /** Somebody joins; `look` = 'mine' or twelve numbers (multiplayer/protocol Look). */
 async friend(name:string,at:{x:number;y:number;z:number;yaw?:number},look:'mine'|number[]='mine'){const conn=createPartyConnection({WebSocketImpl:Sock as unknown as typeof WebSocket,storage:null,locks:null,tabStorage:null,pageExit:null,beacon:null,fetch:null});conn.join('K7MQ4R',{look:look==='mine'?partyLook():look as unknown as Look,nick:name});await clock.rest();all.set(name,one(conn,at));return conn.status;},
 camera(eye:number[],to:number[],fov=50){cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(...(eye as [number,number,number]));cam.lookAt(...(to as [number,number,number]));cam.updateMatrixWorld();},
 /** Eye and target in somebody's own frame ('me' or a friend as they are drawn): to their left, up, ahead (m; their yaw only). */
 view(name:string,eye:number[],to:number[],fov=50){const s=name==='me'?me.swim.state:pals!.list.find(e=>e.name.startsWith(name))?.o.s??all.get(name)!.swim.state,c=Math.cos(s.yaw),d=Math.sin(s.yaw),W=(v:number[])=>[s.x+v[0]*c+v[2]*d,s.y+v[1],s.z-v[0]*d+v[2]*c];this.camera(W(eye),W(to),fov);},
 async step(sec:number){const dt=1/60;for(let i=0;i<Math.round(sec*60);i++){clock.tick(1000/60);t+=dt;for(const o of [me,...all.values()]){const s=o.swim.state;if(o.ride){s.vx=Math.sin(s.yaw)*o.ride;s.vz=Math.cos(s.yaw)*o.ride;s.vy=0;s.x+=s.vx*dt;s.z+=s.vz*dt;}else o.swim.step(dt,o.thumb as Parameters<typeof o.swim.step>[1]);o.due-=dt;if(o.due<=0){o.due=.25;send(o);}}
   if(++beat%6===0){if(beat%12)room.halfTick();else room.tick();}await null;await null;if(i%600===599)await clock.rest();
   U.uTime.value=t;own.frame(me.swim.state,dt,false,1);const a=clock.real();pals?.frame(dt,t);spent+=clock.real()-a;frames++;await null;}},
 /** One picture; what the friends in it cost. */
 draw(){const s=me.swim.state,d=new T.Vector3();U.uCam.value.copy(cam.position);U.uDiver.value.set(s.x,s.y,s.z);setMood(U,-cam.position.y,mix);cam.getWorldDirection(d);setBeams(U,d);surface.frame(cam.position,cam,0,false,mix);R.info.autoReset=false;
  const count=(on:boolean)=>{pals!.root.visible=on;R.info.reset();R.render(scene,cam);return{draws:R.info.render.calls,tris:R.info.render.triangles};},none=count(false),full=count(true),ms=frames?spent/frames:0;spent=frames=0;
  return{draws:full.draws-none.draws,tris:full.tris-none.tris,bodies:pals!.drawn,tags:pals!.tags,ms:+ms.toFixed(3)};}};
(window as unknown as {lab:unknown}).lab=lab;
