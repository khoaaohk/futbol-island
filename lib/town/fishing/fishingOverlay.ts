import * as T from 'three';
import {hotspotAt,type Hotspot} from './fishingAim';
import {comicOverlayMaterial} from '../../graphics/comicFishing';

/**
 * Reading the water + aiming (Oct 14 2026, user: "update the fishing to be able to cast in certain spots to try and catch bigger
 * fish. not cast in the same spot"). Draws, only while fishing:
 * - each HOTSPOT (fishingAim.ts) as a subtle sign in the water: a dark drop-off patch, a ring of ripples, the boil of a bait
 *   ball, a lighter reef edge, a shadow passing under the surface, a dark upwelling, and a few birds circling and diving over it;
 * - the AIM PREVIEW: a dotted arc from the rod to where the float will land, and a ring on the water there.
 *
 * Heat (AGENTS.md): ONE InstancedMesh of quads with one small shader (one draw), created with the fishing visuals and hidden
 * unless a session is on. Per frame while fishing it rewrites at most ~60 instance matrices (the hotspots drift slowly, the birds
 * circle); nothing at rest. Patterns are drawn in the fragment shader (no textures).
 *
 * Oct 14 2026 polish ("subtle animations … improve water"): the same draw also carries
 * - the SPLASH RINGS (cast landing, nibbles, bite, hook, the catch leaving the water): soft double rings spreading and fading
 *   (they were 5 ring meshes with a material each = up to 5 draws);
 * - the SPLASH DROPS and the drip from the held catch (were one more instanced sphere draw): a small pool with simple ballistics;
 * - BUBBLES rising now and then from the reef (depth-tinted, they wobble and pop at the surface).
 * So the polish removes up to 6 draws while adding the bubbles. Drops and bubbles follow fishingLife (tiers 0-1 only).
 *
 * Oct 15 2026 (docs/fishing-research.md A1, A2, B6), still in the same draw: the bold "!" over the float on the bite (a shape,
 * not only a colour), a shark's dorsal FIN breaking the surface, and a V-shaped WAKE behind a shark on its approach or a fish
 * making a run. These are per-frame MARKS the visuals push while fishing (at most MARKS a frame); nothing at rest.
 */
const KIND={dropoff:0,ripples:1,boil:2,edge:3,shadow:4,upwelling:5,bird:6,dot:7,target:8,ring:9,drop:10,bubble:11,bang:12,fin:13,wake:14,glow:15,flash:16,foam:17,fishy:18,jumper:19} as const;
/** Nov 14 2026 look-and-feel pass (fishingSpectacle.ts): FX = per-frame marks of the bite "now!" flash, foam trails, rare-shadow
 *  sparkles and the life on the water (fish under the surface, jumping fish). Their own preallocated pool, same one draw. */
export type OverlayFx='flash'|'foam'|'fishy'|'jumper'|'glow';
/** Nov 7 2026 delight pass: EXTRAS = per-frame cosmetic marks (sparkles round a rare catch, fireflies, the idle gull, the far
 *  whale, the golden glint), a fixed pool of preallocated slots (no allocation per frame), still in this one draw. */
const SURF=-.385,DOTS=16,BIRDS=3,RINGS=7,DROPS=18,BUBBLES=8,MARKS=4,EXTRAS=16,FX=24,CAP=3*(1+BIRDS)+DOTS+1+RINGS+DROPS+BUBBLES+MARKS+EXTRAS+FX;
export type OverlayMark='bang'|'fin'|'wake';
export type OverlayExtra='glow'|'gull'|'shadow';
const VERT=/* glsl */`
attribute float iKind,iSeed,iAlpha;uniform float uTime;varying vec2 vUv;varying float vKind,vSeed,vAlpha;
void main(){
 vUv=uv;vKind=iKind;vSeed=iSeed;vAlpha=iAlpha;
 vec3 c=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
 vec3 p;
 if(iKind>5.5&&iKind<7.5||iKind>9.5&&iKind<13.5||iKind>14.5&&iKind<16.5||iKind>18.5){// Billboards (birds, aim dots, drops, bubbles, the bite's "!", a fin, sparkles, the bite flash, a jumping fish): face the camera, size from the instance scale.
  float s=length(instanceMatrix[0].xyz);vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  p=c+(right*position.x+up*position.z*-1.)*s;}
 else p=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const FRAG=/* glsl */`
uniform float uTime;uniform vec3 uUwShallow,uUwDeep;varying vec2 vUv;varying float vKind,vSeed,vAlpha;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec2 d=vUv*2.-1.;float r=length(d),t=uTime,a=0.;vec3 col=vec3(1.);
 if(vKind<.5){a=(1.-smoothstep(.45,1.,r))*.34*(.85+.15*sin(t*.6+vSeed));col=vec3(.01,.06,.16);}
 else if(vKind<1.5){float w=fract(r*2.6-t*.35+vSeed);a=smoothstep(.0,.08,w)*smoothstep(.22,.1,w)*(1.-smoothstep(.6,1.,r))*.38;col=vec3(.92,.98,1.);}
 else if(vKind<2.5){vec2 g=vUv*9.;vec2 id=floor(g);float h=hash(id+floor(t*2.2+vSeed));float dot=1.-smoothstep(.08,.22,length(fract(g)-.5));
  a=dot*step(.78,h)*(1.-smoothstep(.55,1.,r))*.75+(1.-smoothstep(.3,1.,r))*.08;col=vec3(.9,.97,1.);}
 else if(vKind<3.5){float band=1.-smoothstep(.0,.12,abs(r-.72));a=band*smoothstep(-.2,.6,d.y)*.32*(.8+.2*sin(t*.5+vSeed));col=vec3(.45,.95,.85);}
 else if(vKind<4.5){float e=length(vec2(d.x/.42,d.y));a=(1.-smoothstep(.55,1.,e))*.32;col=vec3(0.,.04,.08);}
 else if(vKind<5.5){float sw=sin(atan(d.y,d.x)*3.+r*8.-t*.4+vSeed)*.5+.5;a=(1.-smoothstep(.4,1.,r))*(.26+.1*sw);col=mix(vec3(0.,.07,.11),vec3(.1,.3,.32),sw*.4);}
 else if(vKind<6.5){// A gull: two wings in a flapping V.
  float flap=sin(t*7.+vSeed*3.)*.35;vec2 q=vec2(abs(d.x),d.y);float wing=abs(q.y-(q.x*(.55+flap)-.1));a=(1.-smoothstep(.05,.12,wing))*step(q.x,.95)*.95;col=mix(vec3(.15,.17,.2),vec3(.95),step(.35,q.x));}
 else if(vKind<7.5){a=(1.-smoothstep(.55,1.,r))*.9;col=vec3(1.,.97,.86);}
 else if(vKind<8.5){float ring=1.-smoothstep(.0,.1,abs(r-.8));a=ring*(.65+.35*sin(t*5.));col=vec3(1.,.95,.75);}
 else if(vKind<9.5){// Splash ring: a soft bright crest with a fainter trailing ring inside (vSeed = age 0..1).
  float k=vSeed,w=.035+.05*k;a=(exp(-pow((r-.94)/w,2.))*.9+exp(-pow((r-.72)/(w*1.4),2.))*.35)*(1.-k)*(1.-k*.4);col=vec3(.96,1.,.98);}
 else if(vKind<10.5){// A water drop: a bright round bead with a darker rim.
  a=(1.-smoothstep(.55,1.,r))*.95;col=mix(vec3(.93,1.,.98),vec3(.55,.85,.9),smoothstep(.2,.9,r));}
 else if(vKind<11.5){// A bubble: a thin bright rim and a highlight, tinted by the water it is in (vSeed = depth in m).
  float rim=smoothstep(.62,.86,r)*(1.-smoothstep(.86,1.,r)),hi=1.-smoothstep(.0,.22,length(d-vec2(-.3,.3)));
  a=(rim*.7+hi*.9+.06)*(1.-smoothstep(.98,1.,r));col=mix(vec3(.92,1.,1.),mix(uUwShallow,uUwDeep,clamp(vSeed/3.,0.,1.))*2.2,clamp(vSeed/3.5,0.,.6));}
 else if(vKind<12.5){// The bite's "!": a gold badge with a dark outline and a bold bar + dot (reads by shape, not only colour).
  float disc=1.-smoothstep(.9,.96,r),edge=smoothstep(.78,.86,r)*disc;
  float bar=step(abs(d.x),.13)*step(-.08,d.y)*step(d.y,.62)*(1.-smoothstep(.1,.13,abs(d.x)));float dotm=1.-smoothstep(.12,.16,length(d-vec2(0.,-.36)));
  float mark=max(bar,dotm);a=disc;col=mix(vec3(1.,.83,.26),vec3(.15,.2,.18),max(mark,edge));}
 else if(vKind<13.5){// A dorsal fin (seen side-on from any angle): a swept triangle, dark slate with a lighter leading edge.
  float y=d.y*.5+.5,x=d.x*.5+.5,lead=.18+y*.42,trail=.92-y*.18*(1.+y);float inside=step(.0,y)*step(y,.96)*step(lead,x)*step(x,trail);
  a=inside*.95;col=mix(vec3(.2,.26,.3),vec3(.55,.62,.66),smoothstep(.06,.0,x-lead));}
 else if(vKind>18.5){// A jumping fish seen side-on (billboard): silver body, pale belly, forked tail, vSeed = its pitch along the arc.
  float c=cos(vSeed),s=sin(vSeed);vec2 q=vec2(c*d.x+s*d.y,-s*d.x+c*d.y);float body=length(vec2((q.x-.12)/.62,q.y/.2));
  float tail=step(q.x,-.48)*step(-.92,q.x)*step(abs(q.y),(-.48-q.x)*.9);a=max(1.-smoothstep(.88,1.,body),tail)*.95;col=mix(vec3(.42,.55,.66),vec3(.93,.96,.97),smoothstep(.0,-.14,q.y));}
 else if(vKind>17.5){// A fish just under the calm surface (flat, head at -Z): a dark soft body and a wagging tail.
  float w=sin(t*7.+vSeed*5.)*.12*(-d.y);vec2 q=vec2(d.x-w*step(d.y,.0),d.y);float body=length(vec2(q.x/.24,(q.y-.18)/.58));
  float tail=step(q.y,-.42)*step(-.95,q.y)*step(abs(q.x),(-.42-q.y)*.7);a=max(1.-smoothstep(.7,1.,body),tail*.8)*.42;col=mix(uUwDeep,vec3(.0,.05,.09),.6);}
 else if(vKind>16.5){// Foam on the surface (a trail behind a fleeing / running fish): a soft broken white blob, vSeed = its seed.
  vec2 g=vUv*5.+vSeed;float n=hash(floor(g))*.5+hash(floor(g*2.1))*.5;a=(1.-smoothstep(.25,1.,r))*(.45+.55*n)*.75;col=vec3(.97,1.,.99);}
 else if(vKind>15.5){// The bite's "now!" flash (billboard round the float): a thick gold-white ring bursting out with eight rays, vSeed = age 0..1.
  float k=vSeed,rr=.32+.6*sqrt(k),ring=exp(-pow((r-rr)/(.07+.05*(1.-k)),2.)),ang=atan(d.y,d.x),rays=pow(abs(cos(ang*4.)),24.)*smoothstep(rr*.55,rr,r)*(1.-smoothstep(rr,1.,r));
  a=clamp(ring+rays*.8*(1.-k)+exp(-r*r*14.)*(1.-k)*.6,0.,1.)*(1.-k*k);col=mix(vec3(1.),vec3(1.,.8,.2),smoothstep(.0,.3,abs(r-rr)));}
 else if(vKind>14.5){// Delight sparkle (Nov 7 2026): a soft round glow with a four-point twinkle, vSeed <1 gold (catch / glint), >=1 firefly green-gold.
  float core=exp(-r*r*9.),star=exp(-abs(d.x)*14.)*exp(-abs(d.y)*3.)+exp(-abs(d.y)*14.)*exp(-abs(d.x)*3.);
  a=clamp(core+star*.55,0.,1.)*(1.-smoothstep(.85,1.,r));col=vSeed<1.?vec3(1.,.86,.36):vec3(.86,1.,.5);}
 else{// A V-wake on the surface behind a moving fin / a running fish (the apex at -Z, vSeed = 0..1 strength).
  vec2 q=vec2(abs(d.x),.5-d.y*.5);/* q.y 0 at the front (-Z, the fish), 1 behind */float arm=abs(q.x-q.y*.62);float crest=(1.-smoothstep(.02,.07,arm))*smoothstep(.0,.15,q.y)*(1.-smoothstep(.55,1.,q.y));
  float trail=exp(-pow(d.x/.08,2.))*smoothstep(.1,.5,q.y)*(1.-smoothstep(.5,1.,q.y))*.35;float ripple=.75+.25*sin(q.y*26.-t*9.);
  a=(crest*ripple+trail)*.7*vSeed;col=vec3(.95,1.,.98);}
 gl_FragColor=vec4(col,a*vAlpha);
 #include <colorspace_fragment>
}`;
export type AimPreview={from:{x:number;y:number;z:number};to:{x:number;z:number}}|null;

type Ring={x:number;z:number;y:number;size:number;life:number;age:number};
type Drop={x:number;y:number;z:number;vx:number;vy:number;vz:number;age:number;life:number;size:number;floor:number};
type Bubble={x:number;y:number;z:number;top:number;age:number;size:number;seed:number};
export function createFishingOverlay(scene:T.Scene,uw?:{uUwShallow:{value:T.Vector3};uUwDeep:{value:T.Vector3}}){
 const quad=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const kindA=new T.InstancedBufferAttribute(new Float32Array(CAP),1),seedA=new T.InstancedBufferAttribute(new Float32Array(CAP),1),alphaA=new T.InstancedBufferAttribute(new Float32Array(CAP),1);
 alphaA.setUsage(T.DynamicDrawUsage);quad.setAttribute('iKind',kindA);quad.setAttribute('iSeed',seedA);quad.setAttribute('iAlpha',alphaA);
 const uniforms={uTime:{value:0},uUwShallow:uw?.uUwShallow??{value:new T.Vector3(0,.42,.62)},uUwDeep:uw?.uUwDeep??{value:new T.Vector3(0,.16,.32)}};
 // Comic look (lib/graphics/comicFishing.ts): the same marks drawn (hard edges, ink, cut not fade) in this same one draw.
 const material=comicOverlayMaterial(uniforms,VERT)??new T.ShaderMaterial({uniforms,vertexShader:VERT,fragmentShader:FRAG,transparent:true,depthWrite:false,side:T.DoubleSide});
 const mesh=new T.InstancedMesh(quad,material,CAP);mesh.name='fishing-water-signs';mesh.renderOrder=1.4;mesh.frustumCulled=false;mesh.visible=false;mesh.raycast=()=>{};mesh.count=0;scene.add(mesh);
 const dummy=new T.Object3D();
 let hotspots:readonly Hotspot[]=[],aim:AimPreview=null,fade=0,target=0,clock=0;
 const extras=Array.from({length:EXTRAS},()=>({kind:0,x:0,y:0,z:0,sx:0,sz:0,yaw:0,alpha:0,seed:0}));let extraN=0;
 const fxs=Array.from({length:FX},()=>({kind:0,x:0,y:0,z:0,sx:0,sz:0,yaw:0,alpha:0,seed:0}));let fxN=0;
 // Birds over a hotspot splash where they hit the water (once per dive; cool tiers only, like the drops).
 const diveHit=new Float32Array(9);
 const rings:Ring[]=[],drops:Drop[]=[],bubbles:Bubble[]=[],marks:{kind:number;x:number;y:number;z:number;size:number;yaw:number;alpha:number;seed:number}[]=[];let bubbleSources:{x:number;y:number;z:number}[]=[],bubbleWait=2,lifeOn=true;
 /** Fx alive (rings, drops, bubbles): the overlay stays awake for them a moment after a session ends. */
 const fxBusy=()=>rings.length>0||drops.length>0||bubbles.length>0;
 const put=(i:number,kind:number,seed:number,alpha:number,x:number,y:number,z:number,sx:number,sz=sx,yaw=0)=>{
  dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(sx,1,sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  kindA.setX(i,kind);seedA.setX(i,seed);alphaA.setX(i,alpha);};
 const PATCH:Record<string,number>={dropoff:KIND.dropoff,ripples:KIND.ripples,birds:KIND.ripples,'reef-edge':KIND.edge,shadow:KIND.shadow,baitball:KIND.boil,upwelling:KIND.upwelling};
 return {mesh,
  get busy(){return mesh.visible;},
  /** A splash ring on the water at (x, z): `size` its final radius (m), `life` seconds. Oldest replaced when the pool is full. */
  ring(x:number,z:number,size:number,life:number,y=SURF+.004){if(rings.length>=RINGS)rings.shift();rings.push({x,z,y,size,life,age:0});mesh.visible=true;},
  /** A burst of `n` drops thrown up from (x, y, z) (splashes, the catch leaving the water); `power` scales the throw. */
  burst(x:number,y:number,z:number,n:number,power:number){if(!lifeOn)return;for(let i=0;i<n;i++){if(drops.length>=DROPS)drops.shift();const a=Math.random()*Math.PI*2,h=(.35+Math.random()*.65)*power;
   drops.push({x:x+Math.cos(a)*.06,y,z:z+Math.sin(a)*.06,vx:Math.cos(a)*h*.9,vy:(1.6+Math.random()*1.4)*power,vz:Math.sin(a)*h*.9,age:0,life:1.4,size:.035+Math.random()*.03,floor:SURF});}mesh.visible=true;},
  /** One drop falling from (x, y, z) (the wet catch dripping); it lands in the water below (floor) or on the sand. */
  drip(x:number,y:number,z:number,floor=SURF){if(!lifeOn)return;if(drops.length>=DROPS)drops.shift();drops.push({x,y,z,vx:(Math.random()-.5)*.15,vy:-.2,vz:(Math.random()-.5)*.15,age:0,life:1.6,size:.028+Math.random()*.014,floor});},
  /** A one-frame mark (A1/A2/B6): the bite's "!" (billboard, centre at y), a dorsal fin (billboard, base at y), a V-wake on the
   *  surface pointing along `yaw` (the fish heads toward -Z after the yaw). Pushed every frame while it should show; at most MARKS. */
  mark(kind:OverlayMark,x:number,y:number,z:number,size:number,yaw=0,alpha=1,seed=1){if(marks.length>=MARKS)return;marks.push({kind:KIND[kind],x,y,z,size,yaw,alpha,seed});mesh.visible=true;},
  /** A one-frame cosmetic extra (delight pass): a glow sparkle (billboard; seed <1 gold, >=1 firefly), a gull (billboard), or a
   *  dark shadow on the water (sx by sz metres, yaw; the far whale / manta). Pooled: at most EXTRAS a frame, extra ones are dropped. */
  extra(kind:OverlayExtra,x:number,y:number,z:number,sx:number,alpha=1,seed=0,sz=sx,yaw=0){if(extraN>=EXTRAS)return;const e=extras[extraN++];
   e.kind=kind==='glow'?KIND.glow:kind==='gull'?KIND.bird:KIND.shadow;e.x=x;e.y=y;e.z=z;e.sx=sx;e.sz=sz;e.yaw=yaw;e.alpha=alpha;e.seed=seed;mesh.visible=true;},
  /** A one-frame look-and-feel mark (fishingSpectacle.ts): the bite flash, foam, a fish under the surface, a jumping fish or a
   *  sparkle. Its own pool of FX slots a frame; extra ones are dropped. */
  fx(kind:OverlayFx,x:number,y:number,z:number,sx:number,alpha=1,seed=0,sz=sx,yaw=0){if(fxN>=FX)return;const e=fxs[fxN++];
   e.kind=KIND[kind];e.x=x;e.y=y;e.z=z;e.sx=sx;e.sz=sz;e.yaw=yaw;e.alpha=alpha;e.seed=seed;mesh.visible=true;},
  /** Where bubbles may rise from (reef pieces in view: base x, seabed y, z). */
  setBubbleSources(list:{x:number;y:number;z:number}[]){bubbleSources=list;},
  /** fishingLife: drops and bubbles only on the cool tiers (gameplay rings always). */
  setLife(on:boolean){lifeOn=on;if(!on){drops.length=0;bubbles.length=0;}},
  /** The session's hotspots (shown while fishing), or none. */
  setHotspots(list:readonly Hotspot[]){hotspots=list;},
  /** The aim preview (null hides it). */
  setAim(a:AimPreview){aim=a;},
  begin(){target=1;mesh.visible=true;},
  end(){target=0;aim=null;bubbles.length=0;marks.length=0;extraN=0;fxN=0;},
  /** `time`: the session clock for the hotspot drift (seconds); dt for the fades and animation. */
  frame(dt:number,reduced:boolean,time:number){
   if(!mesh.visible)return;
   fade=reduced?target:T.MathUtils.clamp(fade+Math.sign(target-fade)*Math.min(Math.abs(target-fade),dt/.7),0,1);
   if(fade<=0&&target===0&&!fxBusy()&&!marks.length&&!extraN&&!fxN){mesh.visible=false;mesh.count=0;return;}
   if(!reduced)clock=(clock+Math.min(dt,.1))%3600;uniforms.uTime.value=clock;
   let n=0;
   hotspots.forEach((h,hi)=>{const c=hotspotAt(h,reduced?0:time),seed=hi*7.3+1;
    if(h.kind==='shadow'){// A big shadow cruising slowly round the patch, under the surface.
     const a=clock*.35+seed,x=c.x+Math.cos(a)*h.r*.45,z=c.z+Math.sin(a)*h.r*.45;put(n++,KIND.shadow,seed,fade,x,SURF-.5,z,h.r*.45,h.r*1.05,Math.atan2(-Math.sin(a),Math.cos(a)));}
    else put(n++,PATCH[h.kind]??KIND.ripples,seed,fade,c.x,SURF,c.z,h.r*2);
    if(h.kind==='birds'||h.kind==='baitball')for(let b=0;b<(h.kind==='birds'?BIRDS:2);b++){
     // Gulls circle 3.5-5 m up; every few seconds one folds and dives to the surface.
     const ph=clock*(.55+b*.12)+b*2.1+seed,cyc=(clock*.16+b*.33+seed*.1)%1,dive=cyc>.82?Math.sin((cyc-.82)/.18*Math.PI):0;
     const rr=h.r*(.6+b*.18)*(1-dive*.6),bx=c.x+Math.cos(ph)*rr,bz=c.z+Math.sin(ph)*rr;put(n++,KIND.bird,seed+b,fade,bx,SURF+3.6+b*.5-dive*(3.4+b*.5),bz,.55);
     // Nov 14 2026: the dive ends in a little splash on the water (the bottom of the dive is cyc ≈ .91).
     const slot=(hi*3+b)%9,hit=Math.floor(clock*.16+b*.33+seed*.1);if(cyc>.9&&diveHit[slot]!==hit+1&&lifeOn&&!reduced&&fade>.5){diveHit[slot]=hit+1;if(rings.length<RINGS)rings.push({x:bx,z:bz,y:SURF+.004,size:.45,life:.8,age:0});for(let k=0;k<4&&drops.length<DROPS;k++){const a=k*1.57+seed;drops.push({x:bx,y:SURF+.02,z:bz,vx:Math.cos(a)*.35,vy:1.4+k*.2,vz:Math.sin(a)*.35,age:0,life:1,size:.03,floor:SURF});}}}
   });
   if(aim){const {from,to}=aim;for(let i=1;i<=DOTS;i++){const t=i/(DOTS+1),x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t,y=from.y+(SURF+.05-from.y)*t+Math.sin(t*Math.PI)*1.6;put(n++,KIND.dot,i,fade*(.35+.65*(1-t*.5)),x,y,z,.085);}
    put(n++,KIND.target,0,fade,to.x,SURF+.01,to.z,1.5);}
   // ---- Splash rings, drops, bubbles (Oct 14 2026 polish). Frozen (no ageing) with reduced motion except the rings' fade.
   const step=Math.min(dt,.05);
   for(let i=rings.length-1;i>=0;i--){const g=rings[i];g.age+=step||dt;const k=g.age/g.life;if(k>=1){rings.splice(i,1);continue;}
    const e=1-(1-k)*(1-k);put(n++,KIND.ring,k,1,g.x,g.y,g.z,g.size*(.3+e*.9)*2);}
   for(let i=drops.length-1;i>=0;i--){const p=drops[i];if(!reduced){p.age+=step;p.vy-=9.8*step;p.x+=p.vx*step;p.y+=p.vy*step;p.z+=p.vz*step;}
    if(reduced||p.age>=p.life||p.y<p.floor){drops.splice(i,1);continue;}put(n++,KIND.drop,0,Math.min(1,(p.life-p.age)*3),p.x,p.y,p.z,p.size);}
   if(lifeOn&&!reduced&&target>0&&bubbleSources.length){bubbleWait-=step;if(bubbleWait<=0){bubbleWait=1.6+Math.random()*3.2;
    // Now and then a little train of 2-4 bubbles from one reef piece.
    const s=bubbleSources[Math.floor(Math.random()*bubbleSources.length)],k=2+Math.floor(Math.random()*3);
    for(let j=0;j<k&&bubbles.length<BUBBLES;j++)bubbles.push({x:s.x+(Math.random()-.5)*.1,y:s.y+.08-j*.22,z:s.z+(Math.random()-.5)*.1,top:SURF-.02,age:0,size:.035+Math.random()*.035,seed:Math.random()*6.28});}}
   for(let i=bubbles.length-1;i>=0;i--){const b=bubbles[i];if(!reduced){b.age+=step;b.y+=(.32+b.size*4)*step;}
    if(b.y>=b.top||!lifeOn){if(b.y>=b.top&&rings.length<RINGS)rings.push({x:b.x,z:b.z,y:SURF+.004,size:.12,life:.6,age:0});bubbles.splice(i,1);continue;}
    const w=Math.sin(b.age*7+b.seed)*.025;put(n++,KIND.bubble,Math.max(0,SURF-b.y),Math.min(1,b.age*3)*fade,b.x+w,b.y,b.z+w*.6,b.size);}
   for(const m of marks)put(n++,m.kind,m.seed,m.alpha,m.x,m.y,m.z,m.size,m.kind===KIND.wake?m.size*1.8:m.size,m.yaw);marks.length=0;
   for(let i=0;i<extraN;i++){const e=extras[i];put(n++,e.kind,e.seed,e.alpha,e.x,e.y,e.z,e.sx,e.sz,e.yaw);}extraN=0;
   for(let i=0;i<fxN;i++){const e=fxs[i];put(n++,e.kind,e.seed,e.alpha,e.x,e.y,e.z,e.sx,e.sz,e.yaw);}fxN=0;
   mesh.count=n;mesh.instanceMatrix.needsUpdate=true;kindA.needsUpdate=true;seedA.needsUpdate=true;alphaA.needsUpdate=true;
  },
  dispose(){mesh.removeFromParent();mesh.dispose();quad.dispose();material.dispose();},
 };
}
