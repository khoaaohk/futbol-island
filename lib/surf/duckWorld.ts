/**
 * What you see while you duck dive: a scene of its own, drawn INSTEAD of the surf scene as long as the lens is under water (never both, no second pass,
 * nothing copied from the screen). The surfer and the board move over into it and back.
 *
 * The reef is the one you saw from above: the surf page's painted reef (surfPaint.ts reefTop) is read once, small, and real corals from lib/under/kit.ts
 * are set where its heads are, in their colours; its sand picture lies on the ground between them.
 *
 * Built only when somebody first waits for a wave, one piece a picture (`prepare`), its shaders beside the page; until `ready` a dive is seen from above.
 * Coordinates: metres over the sea bed, origin where this dive began; the wave runs through it.
 */
import * as T from 'three';
import type {SurfWorld} from './surfWorld';
import type {SurfUniforms} from './surfLight';
import type {RideSim} from './rideSim';
import {floorOf} from './duckSim';
import {createBelly,createClouds,createDeep,createFizz,createVeil,duckUniforms,setDuckMood} from './duckWater';
import {DEEP_GLSL,MOOD,SHOT_MOOD,createDeepSkin,tinted} from './duckLight';
import {REEF_TILE} from './surfPaint';
import {peelZ} from './waveShape';
import {seaPainter,type SeaPaint} from '../under/paint';
import {FINISH} from '../under/water';
import {thingMaterial} from '../under/field';
import {kitGeometry,kitShape} from '../under/kit';
import {createFish} from '../under/fish';
import {creatureMaterial,turtleShape} from '../under/creatures';
import {Shape,dice} from '../under/shapes';
type State=RideSim['state'];
/** The colours of the painted heads (surfPaint.ts pal), for phones that have no coral picture. */
const PAL=[[.92,.19,.31],[.98,.38,.09],[.38,.22,.74],[.96,.71,.23],[.18,.49,.31]] as const;
/** Metres a side of the picture of soft shade under the corals. */
const SHADE=34,TEXELS=136;
const MAP=48;// texels a side of the small copy: half a metre each
type Head={x:number;z:number;r:number;c:[number,number,number]};
type Batch={mesh:T.Mesh;geo:T.InstancedBufferGeometry;max:number;n:number};
const soft=(a:number,b:number,v:number)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);};
/** The ground, metres over the floor: a sandy channel under the surfer's way (the lens stays free there), reef ridges with gaps on both sides of it, and out
 *  at sea an edge where it drops into the blue. */
export const hill=(x:number,z:number)=>{const w=z+.9*Math.sin(x*.21+.6),a=Math.abs(w),side=w>0?0:2.1;
 return .13*Math.sin(x*.41+1.1)*Math.sin(z*.37+.4)+.05*Math.sin(x*.9+z*.7)+soft(2.3,5.2,a)*(.55+.75*Math.sin(x*.47+side)+.30*Math.sin(x*1.05+z*.6+side*2))*(1-.35*soft(8,14,a))-3.4*soft(-13,-24,x+2.2*Math.sin(z*.27));};

export function createDuckWorld(world:SurfWorld,surfer:T.Object3D,o:{tier?:0|1|2}={}){
 const scene=new T.Scene(),renderer=world.renderer,tier=o.tier??world.tier;scene.name='duck';
 let surf:SurfUniforms|undefined;world.scene.traverse(m=>{const k=(m as T.Mesh).material as T.ShaderMaterial|undefined;if(k?.uniforms?.uWaveTab&&k.uniforms.uFlow)surf=k.uniforms as unknown as SurfUniforms;});
 if(!surf)throw new Error('duck: no wave');const SU=surf,U=duckUniforms(SU);
 const hemi=new T.HemisphereLight('#c9f6ff','#1f7f92',1.9),key=new T.DirectionalLight('#eafff6',1.7),fog=new T.Fog('#1590b8',2.5,34),box=new T.Group();scene.fog=fog;scene.add(hemi,key,key.target,box);
 const gone:{dispose():void}[]=[],field=new T.Group();scene.add(field);
 let paint:SeaPaint|null=null,painter:ReturnType<typeof seaPainter>|null=null,heads:Head[]|null=null,ready=false,busy=false,dead=false,step=0,sky='',ax=0,az=0,clock=0,puff=0,floor=-4,turtle:T.Object3D|null=null,meet:((t:number)=>void)|null=null;
 let belly:ReturnType<typeof createBelly>|null=null,fizz:ReturnType<typeof createFizz>|null=null,veil:ReturnType<typeof createVeil>|null=null,overVeil:T.Mesh|null=null,ground:T.Mesh|null=null,small:T.Object3D|null=null;
 const dark=new Uint8Array(TEXELS*TEXELS),shade=new T.DataTexture(dark,TEXELS,TEXELS,T.RedFormat);shade.minFilter=shade.magFilter=T.LinearFilter;U.uShadeMap.value=shade;gone.push(shade);const shadeAt=new T.Vector2();(U as Record<string,unknown>).uShadeAt={value:shadeAt};
 const plants:Record<string,Batch>={};let plain:T.ShaderMaterial|null=null,lace:T.ShaderMaterial|null=null;
 const batch=(name:string,max:number,geo:T.InstancedBufferGeometry,m:T.Material)=>{for(const [n,s,b] of [['iP',4,0],['iR',4,0],['iA',3,1],['iB',3,1]] as const)geo.setAttribute(n,b?new T.InstancedBufferAttribute(new Uint8Array(max*s),s,true):new T.InstancedBufferAttribute(new Float32Array(max*s),s));geo.instanceCount=1;const mesh=new T.Mesh(geo,m);mesh.frustumCulled=false;mesh.name='duck-'+name;field.add(mesh);plants[name]={mesh,geo,max,n:0};gone.push(geo);};
 const kit=(id:'table'|'stag'|'brain'|'lettuce'|'fan'|'bouquet',max:number)=>{const g=new T.InstancedBufferGeometry();kitGeometry(id,0,g);batch(id,max,g,id==='fan'?lace!:plain!);};
 /** The heads of the painted reef, from a small copy of it. */
 const readReef=async()=>{const src=SU.uReefTop.value;if(!src)return null;
  const to=new T.WebGLRenderTarget(MAP,MAP,{depthBuffer:false}),s=new T.Scene(),m=new T.ShaderMaterial({uniforms:{t:{value:src}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=textureLod(t,u,4.4);}'}),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const q=new T.Mesh(g,m);q.frustumCulled=false;s.add(q);
  await renderer.compileAsync(s,world.camera);if(dead){to.dispose();m.dispose();g.dispose();return null;}
  const was=renderer.getRenderTarget();renderer.setRenderTarget(to);renderer.render(s,world.camera);renderer.setRenderTarget(was);const px=new Uint8Array(MAP*MAP*4);
  try{await renderer.readRenderTargetPixelsAsync(to,0,0,MAP,MAP,px);}catch{return null;}finally{to.dispose();m.dispose();g.dispose();}
  const at=(i:number,j:number)=>(((j%MAP)+MAP)%MAP*MAP+((i%MAP)+MAP)%MAP)*4,A=(i:number,j:number)=>px[at(i,j)+3]/255,even=new Float64Array(MAP*MAP),soft=(i:number,j:number)=>even[at(i,j)/4],out:Head[]=[];for(let j=0;j<MAP;j++)for(let i=0;i<MAP;i++){let v=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)v+=A(i+a,j+b);even[j*MAP+i]=v/9;}
  for(let j=0;j<MAP;j++)for(let i=0;i<MAP;i++){const v=soft(i,j);if(v<.30||A(i,j)<.42)continue;let top=true;for(let b=-1;b<=1&&top;b++)for(let a=-1;a<=1;a++)if((a||b)&&soft(i+a,j+b)>v+(a+b*2>0?0:1e-6)){top=false;break;}if(!top)continue;const k=at(i,j),l=(n:number)=>Math.min(1,Math.pow(px[k+n]/255,2)*1.25);out.push({x:(i+.5)/MAP,z:(j+.5)/MAP,r:.35+.75*v,c:[l(0),l(1),l(2)]});}
  return out.length>12?out:null;};
 const madeUp=()=>{const r=dice(31),out:Head[]=[];for(let i=0;i<90;i++)out.push({x:r(),z:r(),r:.4+.6*r(),c:[...PAL[Math.floor(r()*5)]] as [number,number,number]});return out;};

 /** One bite each, in this order; each at most a few milliseconds on a phone: it is built while you look at the sea. */
 const STEPS:(()=>void|Promise<void>)[]=[
  ()=>{belly=createBelly(U);belly.size(world.spec.H);scene.add(belly.mesh,belly.skin);gone.push(belly);},
  ()=>{const c=createClouds(U,tier===2?54:96,tier===2?12:16);scene.add(c.mesh);gone.push(c);},()=>{const d=createDeep(U);scene.add(d.mesh);gone.push(d);},
  ()=>{fizz=createFizz(U,tier===2?170:360,tier===2?60:120);veil=createVeil(U);overVeil=new T.Mesh(veil.mesh.geometry,veil.mesh.material);overVeil.frustumCulled=false;overVeil.renderOrder=99;overVeil.visible=false;overVeil.name='duck-veil-over';const copy=()=>veil!.copy(renderer);veil.mesh.onAfterRender=overVeil.onAfterRender=copy;scene.add(fizz.points,veil.mesh);world.scene.add(overVeil);gone.push(fizz,veil);},
  ()=>{// the ground: the sand and the small growth of the painted reef, with the light of the deep on it
   const g=new T.PlaneGeometry(62,48,31,24);g.rotateX(-Math.PI/2);const p=g.getAttribute('position');/* finer where you are */const bend=(v:number,a:number,b:number)=>{const k=Math.abs(v);return Math.sign(v)*(v<0?a:b)*(.42*k+.58*Math.pow(k,2.2));};for(let i=0;i<p.count;i++){p.setX(i,-4+bend(p.getX(i)/31,44,18));p.setZ(i,bend(p.getZ(i)/24,24,24));p.setY(i,hill(p.getX(i),p.getZ(i)));}g.computeVertexNormals();
   const m=new T.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vP,vN;varying float vH;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vH=position.y;vN=normal;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`${DEEP_GLSL}varying vec3 vP,vN;varying float vH;uniform sampler2D uReefBed,uReefTop,uCarpet;uniform sampler2D uShadeMap;uniform vec2 uShadeAt;uniform vec3 uReefAt,uNose;
void main(){vec2 u=(vP.xz+uReefAt.xy)*uReefAt.z;vec3 g=texture2D(uReefBed,u).rgb;g*=g;vec4 a=texture2D(uTex,vP.xz*.13),b=texture2D(uTex,vP.xz*.41+.2);
 ${tier===2?'g=mix(vec3(.60,.50,.35)*(.9+.2*a.a),g,.14+.86*smoothstep(.16,.42,g.r));/* the painted reef is not grown here: no shade of corals that do not stand there */':'vec4 t=texture2D(uReefTop,u);float on=smoothstep(.35,.75,t.a+(b.g-.5)*.5);g=mix(g,t.rgb*t.rgb*(.62+.5*texture2D(uCarpet,vP.xz*1.1).a),on*.88);'}
 float sand=smoothstep(.30,.55,g.r)*smoothstep(.9,1.25,g.r/max(g.b,.05)),rip=texture2D(uTex,vP.zx*.21).b;g*=mix(1.,.90+.14*rip,sand)*(.90+.20*b.a);
 // the ridges are old reef: a crust in quiet colours, deep between its lumps; the hollows at their feet lie in the shade
 float rock=min(smoothstep(.22,.62,vH+(a.g-.5)*1.3+(b.r-.2)*.25)+smoothstep(-.9,-1.6,vH)*.8,1.);if(rock>.01){vec4 k=textureLod(uCarpet,vP.xz*.62,log2(1.+.5*distance(vP,uCam)));g=mix(g,mix(vec3(.23,.17,.30),vec3(.12,.30,.29),smoothstep(.40,.58,b.g))*(.45+1.1*k.a)*(.8+.5*k.b),rock);}
 // soft shade where a coral meets the sand, and the surfer's own, thrown down along the light
 vec2 q=(vP.xz-uShadeAt)/${SHADE}.+.5,w=vP.xz-uSlant*(vP.y-uDiver.y)-uDiver.xz,o=normalize(uNose.xz+1e-4),e=vec2(dot(w,o)/1.25,dot(w,vec2(-o.y,o.x))/.55);float ao=(1.-texture2D(uShadeMap,q).r)*mix(.62,1.,smoothstep(-.22,.12,vH+rock)),me=exp(-dot(e,e));
 vec3 n=normalize(vN+vec3((a.b-.5)*.16,0.,(rip-.5)*.20)*sand);gl_FragColor=vec4(inWater(lightUp(g*.68,n,vP,ao)*vec3(1.10,1.,.94)*(1.-.42*me)*near(vP),vP),1.);${FINISH}}`});ground=new T.Mesh(g,m);ground.frustumCulled=false;ground.name='duck-ground';ground.renderOrder=3;scene.add(ground);gone.push(g,m);},
  ()=>{plain=thingMaterial(U,0);lace=thingMaterial(U,0,{lace:true});for(const m of [plain,lace]){m.fragmentShader=tinted(m.fragmentShader).replace('vT.xy*.10','vT.xy*.19')/* finer grooves: here they stand close */.replace('vec4(inWater(l,vP),1.)','vec4(inWater(l*near(vP),vP),1.)').replace('(max(0.,-dot(n,uSunDir))*.22)*exp(vP.y*.06)','uKey*(max(0.,-dot(n,uSunDir))*(.10+.75*vS.w)+rim*.20)*vS.y');/* thin plates and fans let the light through */m.vertexShader=m.vertexShader.replace('vS=vec4(aM.y,aM.z,','vS=vec4(aM.y,aM.z*mix(.34,1.,smoothstep(-.02,.40,position.y)),');/* darker where they come out of the sand */gone.push(m);}},()=>{kit('table',5);},()=>{kit('brain',14);},
  ()=>{kit('stag',5);},()=>{kit('lettuce',tier===2?6:5);},()=>{kit('fan',6);},()=>{kit('bouquet',2);},
  ()=>{// further off: a small garden in one piece
   const s=new Shape();s.add(kitShape('brain',1),[.45,0,-.25],1,.9).add(kitShape('lettuce',1),[-.35,0,.3],0,.8);const g=new T.InstancedBufferGeometry();s.geometry(g);batch('garden',26,g,plain!);},
  ()=>{const f=createFish(U,[{x:-7.5,y:-2.0,z:-.6,rx:5.2,rz:2.6,ry:.3,turn:.5,n:46,fill:.40,w:.85,speed:1.5,size:.30,tall:1.05,colours:['#ffb43c','#ffe9a8','#ff7a3c'],mark:1,near:true},{x:-12,y:-2.7,z:3,rx:7,rz:4,ry:.35,turn:-.4,n:54,fill:.5,w:1.1,speed:1.2,size:.24,tall:.9,colours:['#4f8fe8','#bfe6ff','#2b4fb0'],mark:0}],tier===2?.6:1);f.group.traverse(m=>{const k=(m as T.Mesh).material as T.ShaderMaterial|undefined;if(k?.fragmentShader&&!k.fragmentShader.includes('uLightC')){k.uniforms.uLightC=U.uLightC;k.uniforms.uThru=U.uThru;k.fragmentShader=tinted(k.fragmentShader);}});scene.add(f.group);gone.push(f);small=f.group.children.find(m=>m.name==='under-fish-far')??null;meet=t=>f.meet(t);},
  ()=>{const g=turtleShape().geometry(),k=creatureMaterial(U,1.35,.42,0,{shell:true}),m=new T.Mesh(g,k);m.name='under-turtle';g.computeBoundingSphere();g.boundingSphere!.radius*=1.3;k.fragmentShader=tinted(k.fragmentShader);turtle=m;scene.add(m);gone.push(g,k);},/* only the turtle: the big swimmers of the deep sea are never here */
  // last, for they wait for the graphics chip: its two small pictures, and the reef read back
  async()=>{painter=seaPainter(renderer,tier===2?256:512);paint=painter.paint;await painter.ready();},()=>{painter!.next();},()=>{painter!.next();},
  ()=>{painter!.next();if(!paint)return;U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;},
  async()=>{heads=await readReef()??madeUp();},
 ];
 const want=()=>{// sky and wave of this moment
  const now=world.sky as string+(outward?'/shot':'');if(now!==sky){sky=now;const time=world.sky as string;setDuckMood(U,SU,time,outward);const m=outward?SHOT_MOOD[time]??SHOT_MOOD.day:MOOD[time]??MOOD.day,v=U.uAhead.value;fog.color.setRGB(v.x,v.y,v.z);const l=new T.Color(m.light);hemi.color.setRGB(.62,.92,1).multiply(l);if(outward)hemi.groundColor.setRGB(.95,1.12,1.02).multiply(l);else hemi.groundColor.setRGB(.42,.66,.66)/* light the pale sand throws back up: the underside of the board */.multiply(l);key.color.setRGB(.95,1,.93).multiply(l);key.position.copy(outward?U.uShaft.value:U.uSunDir.value).multiplyScalar(9);}};
 /** One coral's soft shade on the sand: a round that leans away from the light. */
 const shadow=(x:number,z:number,r:number)=>{const k=TEXELS/SHADE,s=U.uSlant.value,X=(x-shadeAt.x-s.x*r*.30)*k+TEXELS/2,Z=(z-shadeAt.y-s.y*r*.30)*k+TEXELS/2,R=r*1.55*k;for(let j=Math.max(1,Math.floor(Z-R));j<=Math.min(TEXELS-2,Z+R);j++)for(let i=Math.max(1,Math.floor(X-R));i<=Math.min(TEXELS-2,X+R);i++){const d=Math.hypot(i-X,j-Z)/R;if(d>=1)continue;const q=d<.5?1:1-(d-.5)/.5,v=205*q*q*(3-2*q),n=j*TEXELS+i;dark[n]=Math.max(dark[n],v);}};
 const put=(b:Batch,x:number,y:number,z:number,s:number,yaw:number,st:number,a:readonly number[],c:readonly number[])=>{if(b.n>=b.max)return false;const i=b.n++,g=b.geo.attributes;(g.iP.array as Float32Array).set([x,y,z,s],i*4);(g.iR.array as Float32Array).set([yaw,0,0,st],i*4);(g.iA.array as Uint8Array).set(a.map(v=>v*255),i*3);(g.iB.array as Uint8Array).set(c.map(v=>v*255),i*3);shadow(x,z,s*(b===plants.fan?.25:b===plants.garden?.95:.80));return true;};
 /** Sets the corals round the place of this dive. */
 const plantReef=(H:number,dir:number,reach=5)=>{for(const k in plants)plants[k].n=0;dark.fill(0);shadeAt.set(reach>5?-1:-9,0);const tile=SU.uBig.value.z>1.5?REEF_TILE/.75:REEF_TILE/* the scale the sea over it is drawn with */,r=dice(5),near:(Head&{d:number})[]=[];U.uReefAt.value.set(ax,az,1/tile);
  for(let gx=-2;gx<=2;gx++)for(let gz=-2;gz<=2;gz++)for(const h of heads!){const x=(Math.floor(ax/tile)+gx+h.x)*tile-ax,z=(Math.floor(az/tile)+gz+h.z)*tile-az;if(x>reach||x<-40||Math.abs(z)>19)continue;near.push({...h,x,z,d:Math.hypot(x+2,z*1.15)});}
  // they stand in groups, a big one with small ones at its feet, mostly on the ridges; between the groups the sand is bare
  for(let i=near.length-1;i>=0;i--){const h=near[i],m=Math.sin(h.x*.62+1)*Math.sin(h.z*.8+.5)+.5*Math.sin(h.x*.27-h.z*.33);if(m<-.05&&hill(h.x,h.z)<.45)near.splice(i,1);else{h.r*=.62+.75*Math.max(0,m)+.35*r();}}
  for(let c=0;c<11;c++){const X=2.5-1.55*c-1.2*r(),side=c%2?1:-1,Z=side*(2.5+(c%3)*1.35+1.1*r()),big=1.0+.65*r(),q=[...PAL[Math.floor(r()*5)]] as [number,number,number];near.push({x:X,z:Z,r:big,c:q,d:Math.hypot(X+2,Z*1.15)-1.5});
   for(let i=0;i<5;i++){const a=r()*6.283,l=big*(.75+.55*r())+.15;near.push({x:X+Math.cos(a)*l,z:Z+Math.sin(a)*l,r:.24+.34*r(),c:r()<.4?q:[...PAL[Math.floor(r()*5)]] as [number,number,number],d:Math.hypot(X+2,Z*1.15)-.6});}}
  // and a few small ones close by on the open sand
  for(let i=0;i<7;i++)near.push({x:1.2-1.1*i+.6*r(),z:(i%2?1:-1)*(.55+1.5*r()),r:.20+.22*r(),c:[...PAL[Math.floor(r()*5)]] as [number,number,number],d:0});
  near.sort((a,b)=>a.d-b.d);const kept:Head[]=[];let i=0;
  // two big old heads frame the way, left and right, where the painted reef is thick
  for(const side of [1,-1]){let best:Head|null=null,score=9;for(const h of near){const s=Math.abs(h.x+5.5+side)*.35+Math.abs(h.z-side*dir*2.9);if(s<score){score=s;best=h;}}if(best&&score<3){put(plants.bouquet,best.x,floor+hill(best.x,best.z)-.05,best.z,side>0?1.5:1.05,r()*6.3,1,best.c,PAL[(i+=2)%5]);kept.push({...best,r:1.6});}}
  for(const h of near){if(kept.some(k=>Math.hypot(k.x-h.x,k.z-h.z)<.46*(k.r+h.r)+.08))continue;const y=floor+hill(h.x,h.z)-.09,q=r(),yaw=r()*6.283,b=PAL[Math.floor(r()*5)],close=h.x>-2.6&&Math.abs(h.z)<4.2,lane=Math.abs(h.z)<1.3&&h.x>-7||close,tall=lane?1:h.r>.8?1.25+.65*r():.85+.5*r();let ok=false;
   if(h.d<13){const s=(close?Math.min(.62,h.r):h.r)*(.85+.5*r());// under the surfer's own way only low ones
    const order=lane?['brain','lettuce','brain']:q<.24?['table','brain','lettuce']:q<.44?['stag','table','brain']:q<.60?['fan','lettuce','stag']:q<.80?['lettuce','brain','table']:['brain','stag','lettuce'];for(const k of order)if(put(plants[k],h.x,y,h.z,s*(k==='brain'?1.15:k==='stag'?1.15:1),k==='fan'?yaw*.12:yaw,k==='brain'||k==='lettuce'?Math.min(1.15,tall):Math.min(tall,(k==='fan'?1.35:1.9)/s)/* never up to the surface */,h.c,b)){ok=true;break;}}
   if(!ok&&h.d>7)ok=put(plants.garden,h.x,y,h.z,h.r*(1.0+.7*r()),yaw,1,h.c,b);if(ok)kept.push(h);}
  shade.needsUpdate=true;for(const k in plants){const b=plants[k];b.geo.instanceCount=b.n;b.mesh.visible=b.n>0;for(const n of ['iP','iR','iA','iB'])b.geo.attributes[n].needsUpdate=true;}};
 let home:T.Object3D|null=null,outward=false;const drops=surfer.getObjectByName('surf-spray');
 let skin:ReturnType<typeof createDeepSkin>|null=null;const enter=()=>{if(home)return;home=surfer.parent;box.add(surfer);skin?.put();if(drops)drops.visible=false;},leave=()=>{if(!home)return;skin?.off();home.add(surfer);home=null;if(drops)drops.visible=true;};
 const place=(S:State)=>{box.position.set(S.seaX-ax,0,-az);U.uOff.value.set(ax-S.seaX,0,peelZ(S.waveTime,S.spec)-az);};
 /** What belongs to this scene, also what is hidden now; of the surfer only what is seen down here (drops, leash and landing mark asked for in this light would be new ones up there). */
 const inHere=(f:(o:T.Object3D)=>void)=>{for(const c of scene.children)if(c===box){c.traverseVisible(f);c.traverse(o=>{if(!o.visible&&((o as T.Mesh).material as T.MeshStandardMaterial|undefined)?.isMeshStandardMaterial)f(o);});/* leash and seaweed of a fall: they have a skin of their own for down here */}else c.traverse(f);};
 /** Everything is on the graphics chip before it is needed: one piece a picture, drawn into one corner point of the canvas before the real picture goes over it. */
 let queue:T.Mesh[]|null=null;const warm=()=>{enter();veil!.mesh.visible=true;
  if(!queue){queue=[];const skins=new Set<unknown>();inHere(m=>{const k=(m as T.Mesh).material;if(box.getObjectById(m.id)){if(skins.has(k))return;skins.add(k);}/* of the surfer one piece for each skin: the shapes are on the chip since the first picture */if((m as T.Mesh).isMesh||(m as unknown as T.Points).isPoints)queue!.push(m as T.Mesh);});}
  const one=queue.pop();if(!one)veil!.copy(renderer,true);/* its picture has its place before it is needed */if(one){
   // layers, not visibility: a hidden body would hide its own arms
   one.layers.set(9);const cull=one.frustumCulled,seen=one.visible;one.frustumCulled=false;one.visible=true;const c=world.camera.layers.mask;world.camera.layers.set(9);hemi.layers.enable(9);key.layers.enable(9);renderer.setScissor(0,0,2,2);renderer.setScissorTest(true);
   try{renderer.render(scene,world.camera);}finally{renderer.setScissorTest(false);world.camera.layers.mask=c;one.layers.set(0);one.frustumCulled=cull;one.visible=seen;}}
  veil!.mesh.visible=false;leave();return !queue.length;};
 /** Things whose shader nobody has asked for yet: one at a time, all at once they stopped the picture. */
 const asked=new Set<T.Material>(),alone=new T.Object3D();let built=false,only:T.Object3D|null=null;alone.traverse=f=>{if(only)f(only);};alone.traverseVisible=()=>{};
 const fresh=()=>{let m:T.Mesh|null=null;inHere(o=>{const k=(o as T.Mesh).material as T.Material|undefined;if(!m&&k&&!asked.has(k))m=o as T.Mesh;});return m as T.Mesh|null;},ask=(m:T.Mesh,into:T.Scene)=>{asked.add(m.material as T.Material);only=m;try{renderer.compile(alone,world.camera,into);}finally{only=null;}};
 const cam=new T.PerspectiveCamera(),ahead=new T.Vector3();
 return{scene,uniforms:U,get ready(){return ready;},get floor(){return floor;},get building(){return step;},
  /** Makes the next thing (no shader yet). False = all of them are there. Also used before the first picture, while its shaders are built. */
  make(){if(step>=STEPS.length||dead)return false;if(busy)return true;
   const r=STEPS[step++]();if(r){busy=true;void r.catch(e=>{console.warn('duck: a piece is missing',e);dead=true;}).then(()=>{busy=false;});}return true;},
  /**
   * Call once a picture while somebody waits for a wave: does the next piece, or up to three where they are quick (all of it has to be there when the first wave comes, about four seconds in). A piece: make a thing | ask for ONE shader (built beside the page) | draw ONE thing for
   * the first time (there a phone finishes its shader). Nothing at all while a wave is about to reach you.
   */
  prepare(S:State){if(!S.letGo&&S.eta<1.6&&S.eta>-.4)return;const from=performance.now();for(let k=0;k<3&&!ready&&!busy&&!dead;k++){this.piece(S);if(performance.now()-from>1.2)return;}},
  piece(S:State){
   const one=fresh();if(one){ask(one,scene);return;}
   if(this.make())return;
   if(step===STEPS.length){step++;want();this.dive(S);return;}
   if(step===STEPS.length+1){step++;skin=createDeepSkin(surfer,U);gone.push(skin);return;}
   if(step===STEPS.length+2){enter();const m=fresh();if(m)ask(m,scene);leave();if(!m){step++;ask(overVeil!,world.scene);}return;}
   if(!built)built=(renderer.info.programs as unknown as {isReady():boolean}[]).every(p=>p.isReady());if(!built)return;
   if(warm()){step++;ready=true;this.through(false);}},
  /** A dive begins here. */
  dive(S:State,out=false){const H=S.spec.H;ax=(out?S.pos.x+4/* the flight looks out towards the beach: the garden lies there */:S.x)+S.seaX;az=out?S.pos.z+S.spec.dir*3:S.z;outward=out;sky='';/* the wave may break the other way now: the sun is asked again */U.uSight.value=out?15.5:44;/* the ground ends at 18 m on the beach side */if(out)U.uShaft.value.set(.62,.86,-.10*S.spec.dir).normalize();floor=-floorOf(H);U.uFloor.value=floor;if(ground)ground.position.y=floor;belly?.size(H);if(heads)plantReef(H,S.spec.dir,out?15:5);puff=0;want();meet?.(clock-1.2);},
  /** Bubbles leave the surfer: call while under. */
  bubbles(S:State,dt:number){if(!fizz)return;puff+=dt*(S.duck.t<1||S.duck.rolled>.1?46:S.duck.rise>=0?30:11);while(puff>1){puff--;const r=Math.random,k=r();const back=k<.45?.35:k<.8?-.15:-.95;fizz.drop(S.pos.x+S.seaX-ax+S.nose.x*back+(r()-.5)*.35,S.pos.y+S.nose.y*back+(k<.45?.12:.34)+(r()-.5)*.14,S.pos.z-az+(r()-.5)*.5,clock);}},
  /** Bubbles round the lens, while it flies through the wall (rideShot.ts). */
  fizzAt(S:State,dt:number){if(!fizz)return;puff+=dt*34;const C=world.camera,r=Math.random;while(puff>1){puff--;C.getWorldDirection(ahead);const far=.9+1.6*r(),q=(r()-.5)*1.5;fizz.drop(C.position.x+S.seaX-ax+ahead.x*far-ahead.z*q,C.position.y+ahead.y*far-.75+.9*r(),C.position.z-az+ahead.z*far+ahead.x*q,clock);}},
  /** The water line over the glass, in whichever scene is drawn: duckWater.ts createVeil. */
  wash(k:number,way:number,sx:number,sy:number,under:boolean,last:boolean){if(!veil||!overVeil)return;veil.set(k,way,sx,sy,world.camera.aspect,last);const on=k<1||last;overVeil.visible=!under&&on;veil.mesh.visible=under&&on;if(small)small.visible=!on;/* one draw for another: nobody sees the small far fish behind the water line */},
  /** The wave's skin lets you see the surfer on its other side (rideShot.ts). */
  through(on:boolean){if(!belly)return;U.uThru.value=on?1:0;belly.mesh.visible=!on;belly.skin.visible=on;},
  tick(dt:number){clock+=dt;U.uTime.value=clock;},
  /** Draws the under-water picture instead of the surf's. */
  draw(S:State){
   const C=world.camera;enter();if(drops)drops.visible=false;place(S);want();cam.copy(C,false);cam.position.set(C.position.x+S.seaX-ax,C.position.y,C.position.z-az);cam.updateMatrixWorld();
   U.uCam.value.copy(cam.position);{const x=S.pos.x+S.seaX-ax,z=S.pos.z-az,n=S.normal,o=S.nose;U.uDiver.value.set(x,S.pos.y,z);U.uTail.value.set(x-o.x*.8,S.pos.y-o.y*.8,z-o.z*.8);U.uNose.value.set(o.x,o.y,o.z);U.uOut.value.set(n.x,n.y,n.z);}(SU.uRun.value as T.Vector4).z=((peelZ(S.waveTime,S.spec)%96)+96)%96;(SU.uRun.value as T.Vector4).y=((S.seaX%96)+96)%96;(SU.uRun.value as T.Vector4).x=S.time%3600;
   key.intensity=1.75+.45*Math.sin(clock*3.1)*Math.sin(clock*1.9+S.pos.x);fizz!.px(renderer.domElement.height,cam.fov);
   if(turtle){const t=clock*.55,x=-7.4-1.2*Math.sin(t*.4),z=S.spec.dir*(1.5+.7*Math.sin(t*.31));turtle.position.set(x-1.2*S.duck.t*.35,Math.max(floor+1.15,-S.duck.deep-.35)+.15*Math.sin(t*1.7),z);turtle.rotation.set(-.10-.08*Math.cos(t*1.7),-Math.PI/2+.75*S.spec.dir,.16);turtle.scale.setScalar(.62);if(outward){turtle.position.set(4-.4*t,-1.0+.12*Math.sin(t*1.7),S.spec.dir*(2.2-.25*t));turtle.rotation.set(-.1,-Math.PI/2+.4*S.spec.dir,.16);}}
   renderer.render(scene,cam);const i=renderer.info.render;world.stats.draws=i.calls;world.stats.triangles=i.triangles;},
  /** Back over the water. */
  leave,
  dispose(){dead=true;leave();overVeil?.removeFromParent();for(const g of gone)g.dispose();paint?.dispose();scene.clear();},
 };
}
export type DuckWorld=ReturnType<typeof createDuckWorld>;
