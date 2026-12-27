/**
 * What you see while you duck dive: a scene of its own, drawn INSTEAD of the surf scene as long as the lens is under water (never both, no second pass,
 * nothing copied from the screen). The surfer and the board move over into it and back.
 *
 * It is a small piece of the big sea (lib/under; owner, Dec 26 2026: the two have to match): its water, light and hours (duckLight.ts), its floor, its corals and
 * sea grass in its paints, its turtle, one of its shoals. The reef is the one you saw from above: the painted reef (surfPaint.ts reefTop) is read once, small, and
 * the corals stand where its heads are, in their colours; painted ones are seen only further off, where nothing stands any more.
 *
 * Built only when somebody first waits for a wave, one piece a picture (`prepare`), its shaders beside the page; until `ready` a dive is seen from above.
 * Coordinates: metres over the sea bed, origin where this dive began; the wave runs through it.
 */
import * as T from 'three';
import type {SurfWorld} from './surfWorld';
import type {SurfUniforms} from './surfLight';
import type {RideSim} from './rideSim';
import {finTip,FINS} from './boardFins';
import {floorOf} from './duckSim';
import {createBelly,createClouds,createDeep,createFizz,createVeil,duckUniforms,setDuckMood,type DuckUniforms} from './duckWater';
import {SHOT_MOOD,hourOf,sunny} from './duckLight';
import {REEF_TILE} from './surfPaint';
import {peelZ} from './waveShape';
import {createDeepSkin} from '../under/deepLight';
import {thingMaterial} from '../under/field';
import {groundMaterial} from '../under/ground';
import {H,HUES} from '../under/kinds';
import {kitGeometry,kitShape} from '../under/kit';
import {createShoal,shoalMaterial} from '../under/life/shoal';
import {createTurtle,turtleModel} from '../under/life/turtle';
import {shoalModel} from '../under/life/fish';
import {ahead as shape} from '../under/life/kit';
import {seaPainter,type SeaPaint} from '../under/paint';
import {Shape,dice} from '../under/shapes';
import {LIGHT} from '../under/water';
type State=RideSim['state'];
/** The big sea's paints for its corals: a painted head's standing twin wears the nearest of them. `FEW` = for those nobody painted. */
const RGB=(i:number)=>{const c=new T.Color(HUES[i]);return[c.r,c.g,c.b] as [number,number,number];},CORAL=[H.red,H.orange,H.gold,H.pink,H.lilac,H.violet,H.rose,H.peach].map(RGB),FEW=[H.red,H.orange,H.violet,H.gold,H.pink].map(RGB),GRASS=[RGB(H.lime),RGB(H.kelp)] as const;
const nearest=(c:readonly number[])=>{const m=Math.max(c[0],c[1],c[2],.01);let o=CORAL[0],d=9;for(const h of CORAL){const n=Math.max(h[0],h[1],h[2]),q=Math.hypot(h[0]/n-c[0]/m,h[1]/n-c[1]/m,h[2]/n-c[2]/m);if(q<d){d=q;o=h;}}return o;};
/** The floor's two crusts here, as the big sea wears them under the surf deck (looks.ts dye; tests/surf-duck.cjs holds them to it). */
export const CRUSTS=[[156,73,91],[114,51,128]] as const;
/** Its sand: there 159, 159, 159. This floor lies two metres higher than the sea's shelves, in stronger and warmer light: a shade darker and cooler it looks the same (rosy in the evening, not peach) and does not burn out. */
const SAND=[96,101,130] as const;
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

/** Where the living crust lies: on the ridges, and where the reef falls away to the open sea. 0..1 */
const reefAt=(x:number,z:number)=>{const y=hill(x,z);return Math.max(soft(.24,.60,y),soft(-.7,-1.5,y));};

/** The ground is the big sea's own floor (lib/under/ground.ts): its sand, its living crust on the ridges. The net is fine where you are, wide and coarse to where the water has swallowed it. */
export function floorShape(){const g=new T.PlaneGeometry(2,2,36,30);g.rotateX(-Math.PI/2);g.deleteAttribute('uv');const p=g.getAttribute('position'),n=p.count,byte=(name:string)=>{const a=new Uint8Array(n*4);g.setAttribute(name,new T.BufferAttribute(a,4,true));return a;},G=byte('aG'),L=byte('aL'),A=byte('aC'),B=byte('aD'),bend=(k:number,far:number)=>k*10+Math.sign(k)*(far-10)*Math.pow(Math.abs(k),2.5);
 for(let i=0;i<n;i++){const x=-4+bend(p.getX(i),p.getX(i)<0?46:18),z=bend(p.getZ(i),46),y=hill(x,z);p.setXYZ(i,x,y,z);G[i*4+1]=255*reefAt(x,z);G[i*4+2]=70*soft(.02,.3,y)*(1-soft(.3,.7,y));L.set([...SAND,0],i*4);A.set([...CRUSTS[0],0],i*4);B.set([...CRUSTS[1],85],i*4);}g.computeVertexNormals();return g;}
/** Its two things of its own: soft shade where a coral meets the sand, and the surfer's, thrown down along the light (vNetQ.xy = the place where the light over it comes in at the surface; uUnder: that place for the surfer, and which way the board lies);
 *  and the reef you saw from above, painted on it, but only from eight metres on: before that the corals stand. */
export const floorPaint=(U:DuckUniforms)=>groundMaterial(U,0,'near',{head:`uniform sampler2D uShadeMap;uniform vec2 uShadeAt;uniform vec3 uReefAt;uniform vec4 uUnder;float shaded(vec3 p){vec2 w=vNetQ.xy-uUnder.xy,e=vec2(dot(w,uUnder.zw),dot(w,vec2(-uUnder.w,uUnder.z))*2.27);return(1.-texture2D(uShadeMap,(p.xz-uShadeAt)/${SHADE}.+.5).r)*(1.-.62*exp(-dot(e,e)));}`,
 shade:'shaded(vP)',top:'texture2D(uReefTop,(q+uReefAt.xy)*uReefAt.z)',show:'smoothstep(8.,17.,distance(vP,uCam))'});

export function createDuckWorld(world:SurfWorld,surfer:T.Object3D,o:{tier?:0|1|2}={}){
 const scene=new T.Scene(),renderer=world.renderer,tier=o.tier??world.tier;scene.name='duck';
 let surf:SurfUniforms|undefined;world.scene.traverse(m=>{const k=(m as T.Mesh).material as T.ShaderMaterial|undefined;if(k?.uniforms?.uWaveTab&&k.uniforms.uFlow)surf=k.uniforms as unknown as SurfUniforms;});
 if(!surf)throw new Error('duck: no wave');const SU=surf,U=duckUniforms(SU);
 const hemi=new T.HemisphereLight('#c9f6ff','#1f7f92',1.9),key=new T.DirectionalLight('#eafff6',1.7),fog=new T.Fog('#1590b8',2.5,34),box=new T.Group();scene.fog=fog;scene.add(hemi,key,key.target,box);
 const gone:{dispose():void}[]=[],field=new T.Group();scene.add(field);
 let paint:SeaPaint|null=null,painter:ReturnType<typeof seaPainter>|null=null,heads:Head[]|null=null,ready=false,busy=false,dead=false,step=0,sky='',ax=0,az=0,clock=0,puff=0,floor=-4,turtle:ReturnType<typeof createTurtle>|null=null,/* when this dive began, which way the wave breaks, how deep you are; the last picture's moment */began=0,side_=1,sunk=1,drawn=0,dives=0;
 let belly:ReturnType<typeof createBelly>|null=null,fizz:ReturnType<typeof createFizz>|null=null,veil:ReturnType<typeof createVeil>|null=null,overVeil:T.Mesh|null=null,ground:T.Mesh|null=null;
 const dark=new Uint8Array(TEXELS*TEXELS),shade=new T.DataTexture(dark,TEXELS,TEXELS,T.RedFormat);shade.minFilter=shade.magFilter=T.LinearFilter;U.uShadeMap.value=shade;gone.push(shade);const shadeAt=U.uShadeAt.value;
 const plants:Record<string,Batch>={},shoals:{e:ReturnType<typeof createShoal>;m:ReturnType<typeof shoalMaterial>}[]=[];let plain:T.ShaderMaterial|null=null,lace:T.ShaderMaterial|null=null;
 const batch=(name:string,max:number,geo:T.InstancedBufferGeometry,m:T.Material)=>{for(const [n,s,b] of [['iP',4,0],['iR',4,0],['iA',4,1],['iB',4,1]] as const)geo.setAttribute(n,b?new T.InstancedBufferAttribute(new Uint8Array(max*s),s,true):new T.InstancedBufferAttribute(new Float32Array(max*s),s));geo.instanceCount=1;const mesh=new T.Mesh(geo,m);mesh.frustumCulled=false;mesh.name='duck-'+name;field.add(mesh);plants[name]={mesh,geo,max,n:0};gone.push(geo);};
 const kit=(id:'table'|'stag'|'brain'|'lettuce'|'fan'|'bouquet'|'grass',max:number)=>{const g=new T.InstancedBufferGeometry();kitGeometry(id,0,g);batch(id,max,g,id==='fan'?lace!:plain!);};
 /** The heads of the painted reef, from a small copy of it. */
 const readReef=async()=>{const src=SU.uReefTop.value;if(!src)return null;
  const to=new T.WebGLRenderTarget(MAP,MAP,{depthBuffer:false}),s=new T.Scene(),m=new T.ShaderMaterial({uniforms:{t:{value:src}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=textureLod(t,u,4.4);}'}),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const q=new T.Mesh(g,m);q.frustumCulled=false;s.add(q);
  await renderer.compileAsync(s,world.camera);if(dead){to.dispose();m.dispose();g.dispose();return null;}
  const was=renderer.getRenderTarget();renderer.setRenderTarget(to);renderer.render(s,world.camera);renderer.setRenderTarget(was);const px=new Uint8Array(MAP*MAP*4);
  try{await renderer.readRenderTargetPixelsAsync(to,0,0,MAP,MAP,px);}catch{return null;}finally{to.dispose();m.dispose();g.dispose();}
  const at=(i:number,j:number)=>(((j%MAP)+MAP)%MAP*MAP+((i%MAP)+MAP)%MAP)*4,A=(i:number,j:number)=>px[at(i,j)+3]/255,even=new Float64Array(MAP*MAP),soft=(i:number,j:number)=>even[at(i,j)/4],out:Head[]=[];for(let j=0;j<MAP;j++)for(let i=0;i<MAP;i++){let v=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)v+=A(i+a,j+b);even[j*MAP+i]=v/9;}
  for(let j=0;j<MAP;j++)for(let i=0;i<MAP;i++){const v=soft(i,j);if(v<.30||A(i,j)<.42)continue;let top=true;for(let b=-1;b<=1&&top;b++)for(let a=-1;a<=1;a++)if((a||b)&&soft(i+a,j+b)>v+(a+b*2>0?0:1e-6)){top=false;break;}if(!top)continue;const k=at(i,j),l=(n:number)=>Math.min(1,Math.pow(px[k+n]/255,2)*1.25);out.push({x:(i+.5)/MAP,z:(j+.5)/MAP,r:.35+.75*v,c:[l(0),l(1),l(2)]});}
  return out.length>12?out:null;};
 const madeUp=()=>{const r=dice(31),out:Head[]=[];for(let i=0;i<90;i++)out.push({x:r(),z:r(),r:.4+.6*r(),c:FEW[Math.floor(r()*5)]});return out;};

 /** One bite each, in this order; each at most a few milliseconds on a phone: it is built while you look at the sea. */
 /** A piece that takes several turns: a little of it each time. */let walk:Generator<void,void>|null=null;
 const STEPS:(()=>void|Promise<void>|Generator<void,void>)[]=[
  ()=>{belly=createBelly(U);belly.size(world.spec.H);scene.add(belly.mesh,belly.skin);gone.push(belly);},
  ()=>{const c=createClouds(U,tier===2?54:96,tier===2?8:14);scene.add(c.mesh);gone.push(c);},()=>{const d=createDeep(U);scene.add(d.mesh);gone.push(d);},
  ()=>{fizz=createFizz(U,tier===2?170:360,tier===2?60:120);veil=createVeil(U);overVeil=new T.Mesh(veil.mesh.geometry,veil.mesh.material);overVeil.frustumCulled=false;overVeil.renderOrder=99;overVeil.visible=false;overVeil.name='duck-veil-over';const copy=()=>veil!.copy(renderer);veil.mesh.onAfterRender=overVeil.onAfterRender=copy;scene.add(fizz.points,veil.mesh);world.scene.add(overVeil);gone.push(fizz,veil);},
  ()=>{const g=floorShape(),m=floorPaint(U);ground=new T.Mesh(g,m);ground.frustumCulled=false;ground.name='duck-ground';ground.renderOrder=3;scene.add(ground);gone.push(g,m);},
  ()=>{plain=thingMaterial(U,0);lace=thingMaterial(U,0,{lace:true});gone.push(plain,lace);},()=>{kit('table',5);},()=>{kit('brain',14);},
  ()=>{kit('stag',5);},()=>{kit('lettuce',tier===2?6:5);},()=>{kit('fan',6);},()=>{kit('bouquet',2);},()=>{kit('grass',20);},
  ()=>{// further off: a small garden in one piece
   const s=new Shape();s.add(kitShape('brain',1),[.45,0,-.25],1,.9).add(kitShape('lettuce',1),[-.35,0,.3],0,.8);const g=new T.InstancedBufferGeometry();s.geometry(g);batch('garden',26,g,plain!);},
  // the sea's gold snappers and its blue fusiliers, each kind one ribbon laid by the graphics chip (life/shoal.ts)
  function*(){/* the shapes of the animals, a patch at a time (a turtle at once holds up a phone); already there if you have been in the big sea */for(const k of ['snapper','fusilier'] as const)yield* shape('shoal-'+k,()=>shoalModel(k));yield* shape('turtle',turtleModel);},
  ...([['snapper',34,-7.5,-2.0,-.6,5.2,2.6,.5,.40,1.5,.40],['fusilier',30,-12,-2.6,3,7,4,-.4,.45,1.4,.36]] as const).map(([kind,n,x,y,z,rx,rz,turn,fill,speed,size])=>()=>{const m=shoalMaterial(U,kind),e=createShoal(m,{kind,x,y,z,rx,rz,ry:.3,turn,n,fill,w:.9,speed,size},[1,.8,.6][tier],tier);scene.add(e.mesh);shoals.push({e,m});gone.push(e,m);}),
  ()=>{const l=turtle=createTurtle({U,tier,n:1,at:[-7,-1.6,0],scale:.95,floor:()=>floor+.4,carry:(_i,_t,_dt,m)=>{/* it crosses ahead of you, away and over to the other side, from the moment you go under */const t=clock-began,d=side_;m.x=outward?5.2-.35*t:-6.4-.34*t;m.z=d*(outward?2.4-.3*t:2.5-.46*t);m.y=outward?-1.0:Math.max(floor+1.25,-sunk-.25)+.12*Math.sin(t*.7);m.yaw=Math.atan2(outward?-.35:-.34,-d*.46);m.pitch=-.05;m.roll=.10*d;return 1;}});scene.add(l.group);gone.push(l);},/* only the turtle: the big swimmers of the deep sea are never here */
  // last, for they wait for the graphics chip: its two small pictures, and the reef read back
  async()=>{painter=seaPainter(renderer,tier===2?256:512,true);paint=painter.paint;await painter.ready();},()=>{painter!.next();},()=>{painter!.next();},
  ()=>{painter!.next();if(!paint)return;U.uTex.value=paint.sea;U.uCarpet.value=paint.carpet;U.uSwell.value=paint.swell;},
  async()=>{heads=await readReef()??madeUp();},
 ];
 const want=()=>{// sky and wave of this moment
  const now=world.sky as string+(outward?'/shot':'');if(now!==sky){sky=now;const h=hourOf(world.sky as string);setDuckMood(U,SU,h,outward);const v=U.uAhead.value,k=LIGHT[h].all;fog.color.setRGB(v.x,v.y,v.z);const l=outward?new T.Color(SHOT_MOOD[h].light):new T.Color(k[0]/1.22,k[1]/1.22,k[2]/1.22);hemi.color.setRGB(.62,.92,1).multiply(l);if(outward)hemi.groundColor.setRGB(.95,1.12,1.02).multiply(l);else hemi.groundColor.setRGB(.42,.66,.66)/* light the pale sand throws back up: the underside of the board */.multiply(l);key.color.setRGB(.95,1,.93).multiply(l);key.position.copy(outward?U.uShaft.value:U.uSunDir.value).multiplyScalar(9);}};
 /** One coral's soft shade on the sand: a round that leans away from the light. */
 const shadow=(x:number,z:number,r:number)=>{const k=TEXELS/SHADE,s=U.uSlant.value,X=(x-shadeAt.x-s.x*r*.30)*k+TEXELS/2,Z=(z-shadeAt.y-s.y*r*.30)*k+TEXELS/2,R=r*1.55*k;for(let j=Math.max(1,Math.floor(Z-R));j<=Math.min(TEXELS-2,Z+R);j++)for(let i=Math.max(1,Math.floor(X-R));i<=Math.min(TEXELS-2,X+R);i++){const d=Math.hypot(i-X,j-Z)/R;if(d>=1)continue;const q=d<.5?1:1-(d-.5)/.5,v=205*q*q*(3-2*q),n=j*TEXELS+i;dark[n]=Math.max(dark[n],v);}};
 const put=(b:Batch,x:number,y:number,z:number,s:number,yaw:number,st:number,a:readonly number[],c:readonly number[],/** It may duck out of the way between the eye and the surfer. */low=false)=>{if(b.n>=b.max)return false;const i=b.n++,g=b.geo.attributes,e=.3,u=(hill(x+e,z)-hill(x-e,z))/e/2,v=(hill(x,z+e)-hill(x,z-e))/e/2,k=.55/Math.max(1,Math.hypot(u,v)/.6);/* what grows on a slope leans out from it; field.ts says how the numbers lie */
  (g.iP.array as Float32Array).set([x,y,z,s],i*4);(g.iR.array as Float32Array).set([yaw+100/* no sand drifted against it (field.ts): these are small */,-v*k,u*k,low?-st:st],i*4);(g.iA.array as Uint8Array).set([...a.map(v=>v*255),255],i*4);(g.iB.array as Uint8Array).set([...c.map(v=>v*255),255],i*4);if(b!==plants.grass)shadow(x,z,s*(b===plants.fan?.25:b===plants.garden?.95:.80));return true;};
 /** Sets the corals round the place of this dive. */
 const plantReef=(H:number,dir:number,reach=5)=>{for(const k in plants)plants[k].n=0;dark.fill(0);shadeAt.set(reach>5?-1:-9,0);const tile=SU.uBig.value.z>1.5?REEF_TILE/.75:REEF_TILE/* the scale the sea over it is drawn with */,r=dice(5),near:(Head&{d:number})[]=[];const X0=ax+SU.uFloorAt.value.x,Z0=az+SU.uFloorAt.value.y;/* where the ride's own floor lies (surfWorld.ts layReef) */U.uReefAt.value.set(X0,Z0,1/tile);
  for(let gx=-2;gx<=2;gx++)for(let gz=-2;gz<=2;gz++)for(const h of heads!){const x=(Math.floor(X0/tile)+gx+h.x)*tile-X0,z=(Math.floor(Z0/tile)+gz+h.z)*tile-Z0;if(x>reach||x<-40||Math.abs(z)>19)continue;near.push({...h,c:nearest(h.c),x,z,d:Math.hypot(x+2,z*1.15)});}
  // they stand in groups, a big one with small ones at its feet, mostly on the ridges; between the groups the sand is bare
  for(let i=near.length-1;i>=0;i--){const h=near[i],m=Math.sin(h.x*.62+1)*Math.sin(h.z*.8+.5)+.5*Math.sin(h.x*.27-h.z*.33);if(m<-.05&&hill(h.x,h.z)<.45)near.splice(i,1);else{h.r*=.62+.75*Math.max(0,m)+.35*r();}}
  for(let c=0;c<11;c++){const X=2.5-1.55*c-1.2*r(),side=c%2?1:-1,Z=side*(2.5+(c%3)*1.35+1.1*r()),big=1.0+.65*r(),q=FEW[Math.floor(r()*5)];near.push({x:X,z:Z,r:big,c:q,d:Math.hypot(X+2,Z*1.15)-1.5});
   for(let i=0;i<5;i++){const a=r()*6.283,l=big*(.75+.55*r())+.15;near.push({x:X+Math.cos(a)*l,z:Z+Math.sin(a)*l,r:.24+.34*r(),c:r()<.4?q:FEW[Math.floor(r()*5)],d:Math.hypot(X+2,Z*1.15)-.6});}}
  // and a few small ones close by on the open sand
  for(let i=0;i<7;i++)near.push({x:1.2-1.1*i+.6*r(),z:(i%2?1:-1)*(.55+1.5*r()),r:.20+.22*r(),c:FEW[Math.floor(r()*5)],d:0});
  near.sort((a,b)=>a.d-b.d);const kept:Head[]=[];let i=0;
  // two big old heads frame the way, left and right, where the painted reef is thick
  for(const side of [1,-1]){let best:Head|null=null,score=9;for(const h of near){const s=Math.abs(h.x+5.5+side)*.35+Math.abs(h.z-side*dir*2.9);if(s<score){score=s;best=h;}}if(best&&score<3){put(plants.bouquet,best.x,floor+hill(best.x,best.z)-.05,best.z,side>0?1.5:1.05,r()*6.3,1,best.c,FEW[(i+=2)%5]);kept.push({...best,r:1.6});}}
  for(const h of near){if(kept.some(k=>Math.hypot(k.x-h.x,k.z-h.z)<.46*(k.r+h.r)+.08))continue;const y=floor+hill(h.x,h.z)-.09,q=r(),yaw=r()*6.283,b=FEW[Math.floor(r()*5)],close=h.x>-2.6&&Math.abs(h.z)<4.2,lane=Math.abs(h.z)<1.3&&h.x>-7||close,tall=lane?1:h.r>.8?1.25+.65*r():.85+.5*r();let ok=false;
   if(h.d<13){const s=(close?Math.min(.62,h.r):h.r)*(.85+.5*r());// under the surfer's own way only low ones
    const order=lane?['brain','lettuce','brain']:q<.24?['table','brain','lettuce']:q<.44?['stag','table','brain']:q<.60?['fan','lettuce','stag']:q<.80?['lettuce','brain','table']:['brain','stag','lettuce'];for(const k of order)if(put(plants[k],h.x,y,h.z,s*(k==='brain'?1.15:k==='stag'?1.15:1),k==='fan'?yaw*.12:yaw,k==='brain'||k==='lettuce'?Math.min(1.15,tall):Math.min(tall,(k==='fan'?1.35:1.9)/s)/* never up to the surface */,h.c,b)){ok=true;break;}}
   if(!ok&&h.d>7)ok=put(plants.garden,h.x,y,h.z,h.r*(1.0+.7*r()),yaw,1,h.c,b);if(ok)kept.push(h);}
  // sea grass in small groups on the sand, where the ridges begin
  for(let k=0;k<7;k++){const X=1.6-2.6*k-1.2*r(),e=k%2?1:-1,Z=e*(1.35+1.5*r());for(let j=0;j<3;j++){const x=X+.55*(r()-.5)+.3*j,z=Z+.7*(r()-.5);if(reefAt(x,z)<.4)put(plants.grass,x,floor+hill(x,z)-.03,z,.62+.4*r(),r()*6.283,1,GRASS[r()<.6?1:0],GRASS[1],true);}}
  shade.needsUpdate=true;for(const k in plants){const b=plants[k];b.geo.instanceCount=b.n;b.mesh.visible=b.n>0;for(const n of ['iP','iR','iA','iB'])b.geo.attributes[n].needsUpdate=true;}};
 let home:T.Object3D|null=null,outward=false;const drops=surfer.getObjectByName('surf-spray');
 const mount=surfer.getObjectByName('surfer-mount'),tip=new T.Vector3();
 let nextFin=0;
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
  make(){if(dead)return false;if(walk){const till=performance.now()+.7;do if(walk.next().done)walk=null;while(walk&&performance.now()<till);return true;}
   if(step>=STEPS.length)return false;if(busy)return true;
   const r=STEPS[step++]();if(r&&'next' in r)walk=r;else if(r){busy=true;void r.catch(e=>{console.warn('duck: a piece is missing',e);dead=true;}).then(()=>{busy=false;});}return true;},
  /**
   * Call once a picture while somebody waits for a wave: does the next piece, or up to three where they are quick (all of it has to be there when the first wave comes, about four seconds in). A piece: make a thing | ask for ONE shader (built beside the page) | draw ONE thing for
   * the first time (there a phone finishes its shader). Nothing at all while a wave is about to reach you.
   */
  prepare(S:State){if(!S.letGo&&S.eta<1.6&&S.eta>-.4)return;const from=performance.now();for(let k=0;k<3&&!ready&&!busy&&!dead;k++){this.piece(S);if(performance.now()-from>1.2)return;}},
  piece(S:State){
   const one=fresh();if(one){ask(one,scene);return;}
   if(this.make())return;
   if(step===STEPS.length){step++;want();this.dive(S);return;}
   if(step===STEPS.length+1){step++;skin=createDeepSkin(surfer,{...U,uKey:U.uSkinKey});gone.push(skin);return;}
   if(step===STEPS.length+2){enter();const m=fresh();if(m)ask(m,scene);leave();if(!m){step++;ask(overVeil!,world.scene);}return;}
   if(!built)built=(renderer.info.programs as unknown as {isReady():boolean}[]).every(p=>p.isReady());if(!built)return;
   if(warm()){step++;ready=true;this.through(false);}},
  /** A dive begins here. */
  dive(S:State,out=false){const H=S.spec.H;ax=(out?S.pos.x+4/* the flight looks out towards the beach: the garden lies there */:S.x)+S.seaX;az=out?S.pos.z+S.spec.dir*3:S.z;outward=out;sky='';/* the wave may break the other way now: the sun is asked again */U.uSight.value=out?15.5:44;/* the ground ends at 18 m on the beach side */if(out)U.uShaft.value.set(.62,.86,-.10*S.spec.dir).normalize();floor=-floorOf(H);U.uFloor.value=floor;if(ground)ground.position.y=floor;belly?.size(H);if(heads)plantReef(H,S.spec.dir,out?15:5);puff=0;nextFin=0;want();clock=began=drawn=sunny(U.uSlant.value,floor,17*(dives++%19));fizz?.clear();side_=S.spec.dir;sunk=S.duck.deep;for(const q of shoals)q.m.uniforms.uShift.value=clock-1.2;},
  /** Bubbles leave the surfer: call while under. */
  bubbles(S:State,dt:number){if(!fizz)return;puff+=dt*(S.duck.t<1||S.duck.rolled>.1?46:S.duck.rise>=0?30:11);while(puff>1){puff--;const r=Math.random,k=r();
   // Reuse the current emission rate and bubble pool. A wipeout keeps its
   // separate burst around the rider as the board comes loose.
   if(mount&&S.phase==='duck'&&k>=.6){
    finTip(tip,mount,nextFin);nextFin=(nextFin+1)%FINS.length;
    fizz.drop(tip.x+S.seaX-ax,tip.y,tip.z-az,clock);continue;
   }
   const back=k<.45?.35:k<.8?-.15:-.95;fizz.drop(S.pos.x+S.seaX-ax+S.nose.x*back+(r()-.5)*.35,S.pos.y+S.nose.y*back+(k<.45?.12:.34)+(r()-.5)*.14,S.pos.z-az+(r()-.5)*.5,clock);}},
  /** Bubbles round the lens, while it flies through the wall (rideShot.ts). */
  fizzAt(S:State,dt:number){if(!fizz)return;puff+=dt*34;const C=world.camera,r=Math.random;while(puff>1){puff--;C.getWorldDirection(ahead);const far=.9+1.6*r(),q=(r()-.5)*1.5;fizz.drop(C.position.x+S.seaX-ax+ahead.x*far-ahead.z*q,C.position.y+ahead.y*far-.75+.9*r(),C.position.z-az+ahead.z*far+ahead.x*q,clock);}},
  /** The water line over the glass, in whichever scene is drawn: duckWater.ts createVeil. */
  wash(k:number,way:number,sx:number,sy:number,under:boolean,last:boolean){if(!veil||!overVeil)return;veil.set(k,way,sx,sy,world.camera.aspect,last);const on=k<1||last;overVeil.visible=!under&&on;veil.mesh.visible=under&&on;},
  /** The wave's skin lets you see the surfer on its other side (rideShot.ts). */
  through(on:boolean){if(!belly)return;U.uThru.value=on?1:0;belly.mesh.visible=!on;belly.skin.visible=on;},
  tick(dt:number){clock+=dt;U.uTime.value=clock;},
  /** Draws the under-water picture instead of the surf's. */
  draw(S:State){
   const C=world.camera;enter();if(drops)drops.visible=false;place(S);want();cam.copy(C,false);cam.position.set(C.position.x+S.seaX-ax,C.position.y,C.position.z-az);cam.updateMatrixWorld();
   U.uCam.value.copy(cam.position);{const x=S.pos.x+S.seaX-ax,z=S.pos.z-az,n=S.normal,o=S.nose;U.uDiver.value.set(x,S.pos.y,z);
   if(outward&&mount){
    U.uNose.value.set(0,0,1).applyQuaternion(mount.quaternion);
    U.uOut.value.set(0,1,0).applyQuaternion(mount.quaternion);
    U.uTail.value.set(mount.position.x+S.seaX-ax,mount.position.y,mount.position.z-az);
   }else{U.uTail.value.set(x,S.pos.y,z);U.uNose.value.set(o.x,o.y,o.z);U.uOut.value.set(n.x,n.y,n.z);}
   const s=U.uSlant.value,l=1.25*Math.max(.05,Math.hypot(o.x,o.z));U.uUnder.value.set(x-s.x*S.pos.y,z-s.y*S.pos.y,o.x/l,o.z/l);}(SU.uRun.value as T.Vector4).z=((peelZ(S.waveTime,S.spec)%96)+96)%96;(SU.uRun.value as T.Vector4).y=((S.seaX%96)+96)%96;(SU.uRun.value as T.Vector4).x=S.time%3600;
   key.intensity=1.75+.45*Math.sin(clock*3.1)*Math.sin(clock*1.9+S.pos.x);fizz!.px(renderer.domElement.height,cam.fov);
   {const dt=Math.min(.1,Math.max(0,clock-drawn));drawn=clock;sunk+=(S.duck.deep-sunk)*(1-Math.exp(-dt*1.2));const D=U.uDiver.value;turtle?.update(clock,dt,{x:D.x,y:D.y,z:D.z,yaw:0});for(const q of shoals)q.e.look(U.uCam.value,40);}
   renderer.render(scene,cam);const i=renderer.info.render;world.stats.draws=i.calls;world.stats.triangles=i.triangles;},
  /** Back over the water. */
  leave,
  dispose(){dead=true;leave();overVeil?.removeFromParent();for(const g of gone)g.dispose();paint?.dispose();scene.clear();},
 };
}
export type DuckWorld=ReturnType<typeof createDuckWorld>;
