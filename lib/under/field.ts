/**
 * Everything that grows and lies on the floor, drawn as copies of the kit's models. Once in a while (when the eye has moved or turned a
 * little) `look` picks what is in view and near enough, and which of its two models it gets. Nothing is allocated after a piece arrives.
 */
import * as T from 'three';
import {coralHue,HUES,KINDS,kindOf,type KindId} from './kinds';
import {kitShape,type Lod} from './kit';
import {SCALE_STEP,STRETCH_STEP,THING,type Piece} from './tile';
import {SOFT_TOP_GLSL,FINISH,LIGHT_CORNER,plantCorner,SAND_GLSL,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {FOOT,whole} from './shapes';
import {ORIGIN} from './stretch';
import {PIECE} from './seaRegions';

/** The one shader of plants, rocks, wood and wrecks. `one` = a single model with a matrix (wrecks), not copies. */
export function thingMaterial(U:WaterUniforms,rays:number,o:{one?:boolean;/** A single model of grown stone: it wears the reef's living crust. */crust?:boolean;/** The surf's little reef: no sand drifted against a stone, the last value stays what the model says (how much it sways, 0..1), and the light is the text that `tinted` swaps for the surf's own: its light reads that value. */bare?:boolean;/** Sea fans: a round lace with holes. Its own shader, so that everything else stays solid (cheap on a phone). */lace?:boolean}={}){
 const m=new T.ShaderMaterial({uniforms:o.one?{...U,uA:{value:new T.Color('#fff')},uB:{value:new T.Color('#fff')}}:U,side:T.DoubleSide,vertexShader:/* glsl */`
attribute vec3 color,aP;attribute vec4 aM;
${o.one?'uniform vec3 uA,uB;':'attribute vec4 iP,iR,iA,iB;uniform float uReach;'}
uniform float uTime,uPush;uniform vec3 uDiver;varying vec3 vP,vN,vC,vT;varying vec4 vS;
${o.bare?'uniform vec3 uCam;':o.one?LIGHT_CORNER:plantCorner(rays)}void main(){
 vec3 p=position,n=normal;
 ${o.one?'vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vec3 cA=uA,cB=uB;':`
 /* nothing is seen to arrive: over the last third of its range (iA.w, in half metres) it grows out of the haze, by its distance in this very picture */vec3 cA=iA.rgb,cB=iB.rgb;vec4 I=iP;{float e=iA.w*127.5*uReach;I.w*=1.-smoothstep(e*.70,e,distance(iP.xyz,uCam));}
  /* what only the full model has comes out of its body as you swim up to it (iB.w = where the simple one takes over, in quarter metres): nothing stands there from one picture to the next */if(abs(fract(aM.x*2.+.5)-.5)>.1){float r=iB.w*63.75,h=.4*iP.w*abs(iR.w);vec3 d=iP.xyz-uCam;d.y=max(0.,abs(d.y+h)-h);p=mix(vec3(0.,.3,0.),p,1.-smoothstep(r*.78,r*.97,length(d)));}
   float grown=step(50.,iR.x)/* it stands on the reef, not on sand (add) */,turn=iR.x-100.*grown,c=cos(turn),s=sin(turn),st=abs(iR.w);
 // which way the ground falls here (place.ts writes the tilt as turns round x and z): what grows on a slope leans out from it; fall = how steeply
 vec2 off=vec2(-iR.z,iR.y),fall=2.*off/sqrt(max(.10,1.-4.*dot(off,off)));
 // a low plant between the eye and the diver ducks out of the way (iR.w < 0 = it may)
 if(iR.w<0.){vec3 a=(uDiver-uCam)*.72,q=I.xyz+vec3(0.,.4*I.w*st,0.)-uCam;p*=mix(.12,1.,smoothstep(.55,1.2,length(q-a*clamp(dot(q,a)/max(dot(a,a),.01),0.,1.))/(.6+.95*I.w)))*smoothstep(.5,1.3,length(q)/(.5+.8*I.w));}
 if(iR.w>3.)p.xz*=smoothstep(.8,3.4,distance(I.xz,uCam.xz));
 p.y*=st;n.y/=max(st,.2);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
 p*=I.w;/* a stone on a slope: its lower half follows the slope, or its flat underside shows */if(iR.w>0.&&iR.w<=3.)p.y-=clamp(dot(fall,p.xz),-2.*I.w,2.*I.w)*(1.-smoothstep(.10,.80,position.y));p.xz+=p.y*off;
 // the sea breathes: everything soft leans the same slow way, a little late the higher it is
 float k=aM.w,tall=max(1.,st*.12);float f=k*k*(3.-2.*k);
 vec2 sway=vec2(sin(uTime*.85+I.x*.16+I.z*.11-k*1.4),cos(uTime*.62+I.x*.09-I.z*.17-k*1.2))*vec2(.16,.10)*(1.+tall)+vec2(sin(uTime*2.1+k*7.+I.x),0.)*.03*tall;
 p.xz+=sway*f*I.w;vP=p+I.xyz;
 vec3 dv=vP-uDiver;float dl=length(dv);vP.xz+=dv.xz/max(dl,.05)*(1.-smoothstep(.3*uPush,1.7*uPush,dl))*f*.7*uPush*uPush;
 // leaves move out of the eye's way
 vec3 ev=vP-uCam;float el=length(ev);vP.xz+=ev.xz/max(length(ev.xz),.05)*(1.-smoothstep(.6,2.6,el))*step(.01,k)*1.7;
 vN=n;`}
 float slot=aM.x;vC=slot>.75?cA:slot>.25?cB:color;${o.one?'':'if(slot>.25){float v=fract(sin(dot(I.xz,vec2(12.99,78.23)))*4375.85);vC*=mix(vec3(1.12,.93,.88),vec3(.88,1.02,1.10),v)*(.86+.24*fract(v*7.));}'}
 /* the last: metres over the sand it stands on (stones; the floor leans as the plant does; none on the reef or on a steep wall) */vS=vec4(aM.y,aM.z,aP.z,${o.bare?'aM.w':o.one?`aM.w>0.?(1.-aM.w)*${FOOT.toFixed(1)}:9.`:'vP.y-I.y-.12*I.w+dot(fall,vP.xz-I.xz)+9.*max(grown,smoothstep(.12,.26,length(off)))'});vT=vec3(aP.xy${o.one||o.lace?'':'*vec2(I.w,I.w*abs(iR.w))'},slot);
 ${o.bare?'':o.one?'corner(vP,0.);':'corner(vP,1.);'}/* what stands close to the lens frames the picture (the duck dive) */gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
fragmentShader:WATER_GLSL(rays,o.bare?false:o.one?true:'beam')+/* glsl */`
uniform sampler2D uCarpet;varying vec3 vP,vN,vC,vT;varying vec4 vS;
${o.bare?'':'uniform float uBio;'+SAND_GLSL}${SOFT_TOP_GLSL}void main(){
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float L=distance(vP,uCam),close=1.-smoothstep(7.,20.,L);
 ${o.lace?`float rib=1.;if(vT.z>.2){vec2 q=vT.xy;q.x+=(texture2D(uTex,q*.9).g-.5)*.10;float v=q.y,lanes=v<.5?14.:28.;float r=abs(fract(q.x*lanes)-.5)*2.,row=v*15.+step(.5,fract(q.x*lanes*.5))*.5,x=abs(fract(row)-.5)*2.;
  float hole=(1.-smoothstep(.50,.62,r))*(1.-smoothstep(.58,.72,x));rib=1.-hole;if(hole>.5&&v>.10&&v<.965&&L<15.)discard;rib=mix(rib,1.,smoothstep(15.,30.,L));}`:''}
 vec3 alb=vC${o.lace?'*(.42+.58*rib)':''};float patch_=.5;
 if(vS.z>1.){/* brain coral: ridges that wind and fork like a maze (a gyroid cut by the surface: even width, no seam, no pole), narrow grooves between them, broad worn patches of tone */vec4 q=texture2D(uTex,vT.xy*.06+.4);float near=1.-smoothstep(5.,13.,L);vec3 h=vP*mix(46.,60.,fract(vS.z*7.))+1.6*sin(vP.yzx*7.3),a=sin(h),b=cos(h);float g=dot(a,b.yzx),m=abs(g);alb*=mix(vec3(1.10,1.,.86),vec3(.84,.90,.98),smoothstep(.36,.62,q.g));alb*=mix(.80,mix(.42,1.10,smoothstep(.06,.55,m)),near);
  /* and the ridges are round: the light runs over them */if(near>.01){vec3 e=(b*b.yzx-a*a.zxy)*sign(g);n=normalize(n-(e-n*dot(e,n))*near*.40*(1.-smoothstep(.15,.9,m)));}}
 else if(vS.z<-.01){float q=vT.y*3.,f=fract(q),w=fwidth(q),e=min(f,1.-f);alb*=1.+vS.z*.55*(1.-smoothstep(.02,.09+w,e))*close+vS.z*.16*(fract(sin(floor(q)*12.99)*437.)-.5);}
 else if(vS.z>.01){float net=texture2D(uTex,vT.xy*.21).r;alb*=1.-vS.z*.42*smoothstep(.10,.5,net)*(.35+.65*close);}
${o.one&&!o.crust?`{float moss=smoothstep(.50,.66,texture2D(uTex,vP.xz*.045+vP.y*.06).g+.10*n.y);alb=mix(alb,mix(alb,${glColor('#5fa596')},.75),moss*.55);}`:`${o.crust?` // grown stone: broad patches of tone, layers that run round it, small hollows; not one flat colour
 if(vT.z<.2&&vS.z>.28&&vS.z<.32){vec3 a=abs(n);vec2 u=a.y>.62?vP.xz:a.x>a.z?vP.zy+3.7:vP.xy+7.1;vec4 g=texture2D(uTex,u*.045);patch_=g.g;float lay=.5+.5*sin(vP.y*1.9+g.g*7.+g.b*3.);alb*=.70+.62*g.g+.20*lay;alb=mix(alb,alb*vec3(1.20,1.,.90),lay);}`:''} // old reef: a living crust in two or three soft colours, thick on top, open rock below, so it belongs to the garden round it
 if(vT.z<.2&&vS.z>.28&&vS.z<.32){vec3 a=abs(n);vec2 u=a.y>.62?vP.xz:a.x>a.z?vP.zy+3.7:vP.xy+7.1;vec4 k=texture2D(uCarpet,u*.52);float m=${o.crust?'patch_':'texture2D(uTex,vP.xz*.052+vP.y*.06+.2).g'},cap=smoothstep(.10,.38,n.y*.50+k.a*.30+(m-.5)*1.5);
  vec3 co=mix(vec3(.62,.19,.36),vec3(.74,.33,.20),smoothstep(.42,.47,m+(k.b-.5)*.12));co=mix(co,vec3(.36,.25,.64),smoothstep(.53,.58,m+(k.b-.5)*.12));co=mix(co,vec3(.74,.45,.27),smoothstep(.66,.71,m+(k.b-.5)*.12));/* amber, not teal: no coral down here is the colour of the water */co*=.40+.80*k.a;alb=mix(alb*${o.crust?'(.79+.55*k.a)':'(.62+.85*k.a)'},co,cap);n=normalize(n+vec3(k.r-.5,(k.g-.5)*.5,k.g-.5)*${o.crust?'(.35+.65*cap)':'cap'}*.8*close);
  // sand has drifted against its foot: a torn soft edge instead of a line
  ${o.bare?'':`if(vS.w<.75){float f=(1.-smoothstep(.0,.42,vS.w+(k.a-.42)*.16+(m-.5)*.60))*smoothstep(-.35,.05,n.y);if(f>.01){alb=mix(alb,mix(vec3(.62,.51,.45),vec3(.62,.57,.53),smoothstep(3.,11.,-vP.y))*(.90+.20*k.b)*sandTone(-vP.y,smoothstep(.36,1.02,${o.one?'vFade.w':'vSun.g/(uKey.g*exp(vP.y*.027)*(.35+.65*vS.y))'})),f);n=normalize(n+vec3(0.,.7*f,0.));}}`}}${o.crust?`
 else if(vS.w<.55){vec4 k=texture2D(uTex,(vP.xz+vP.y*.7)*.21);float f=(1.-smoothstep(.0,.20,vS.w+(k.a-.5)*.12+(k.g-.5)*.6))*smoothstep(-.35,.05,n.y);alb=mix(alb,mix(vec3(.62,.51,.45),vec3(.62,.57,.53),smoothstep(3.,11.,-vP.y))*(.90+.20*k.a)*sandTone(-vP.y,smoothstep(.36,1.02,vFade.w)),f);n=normalize(n+vec3(0.,.7*f,0.));}`:''}`}
 float tip=clamp(vS.x,0.,1.);alb=mix(alb,mix(alb,vec3(1.,.95,.88),.55),tip*tip*(3.-2.*tip)*.85);
 vec3 l=softTop(lightUp(alb,n,vP,vS.y),-vP.y);
 // the light that comes through and round thin things
 vec3 v=(uCam-vP)/L;float rim=1.-abs(dot(n,v));rim*=rim*rim;${o.bare?'l+=alb*uUp*rim*.55*vS.y+alb*(max(0.,-dot(n,uSunDir))*.22)*exp(vP.y*.06);':`l+=alb*(uUp*(rim*.55*vS.y)+max(0.,-gNl)*.22*${o.one?'exp(vP.y*.06)':'vBeam.y'});`}
 ${o.bare||o.one?'':'/* by night corals shine: they turn the blue light into their own colour, their tips the most (real ones do) */if(uBio>.05&&vT.z>.2)l+=vC*uBio*(.07+.34*tip*tip);'}
 ${o.crust?'if(vS.x>.985)l=vec3(2.1,1.8,1.2);/* a lamp that still burns */':''}gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});
 return m;}
/** The lamps of the deep: the same model, but its first colour shines by itself and breathes slowly. */
export function glowMaterial(U:WaterUniforms){const m=thingMaterial(U,0);m.fragmentShader=m.fragmentShader.replace('gl_FragColor=vec4(inWater(l,vP),1.)','float beat=.72+.28*sin(uTime*1.3+vP.x*.7+vP.z*.5);if(vT.z>.75)l=vC*(1.15+.9*beat)*(1.+uBio*.55)+vec3(.20)*beat*smoothstep(.4,1.,n.y);gl_FragColor=vec4(inWater(l,vP),1.)');return m;}

/** The bodies of the corals: height of the middle, radius (at scale 1). */
const BODY:Partial<Record<string,readonly [number,number]>>={stag:[.42,.72],table:[.30,.82],tubes:[.45,.42],fan:[.62,.50],brain:[.12,.74],lettuce:[.28,.66],anemone:[.30,.42],glow:[.55,.34]};
type Batch={mesh:T.Mesh;geo:T.InstancedBufferGeometry;p:Float32Array;r:Float32Array;a:Uint8Array;b:Uint8Array;max:number;n:number;tris:number;/* how large its largest plant is on the glass (squared) */big:number};
/** The water is clear (water.ts): small things are drawn this much further than their kind says, and grow slowly over the last third of it, so none is seen to arrive. */
const CLEAR=1.3;
const F=16;/* x y z scale | yaw tx tz stretch | radius kind lod-far see | hueA hueB ducks full-model-now */
/** The simple models take turns with the full ones at 8 to 19 metres. So that nothing jumps there they are made as wide and as high as those, and as light: a heap of corals was a third darker from afar and lit up at twelve metres, a lettuce coral grew, a crate turned lighter (wider, higher, lighter: worked out over all outlines, tests/under-shape.cjs holds them to it). */
export const FIT:Partial<Record<KindId,readonly [number,number,number]>>={rock:[1.03,1,1.05],heap:[1,1,1.5],bouquet:[1,1.03,1.17],stag:[1.06,1.06,1],table:[1.03,1,1],tubes:[1,1.03,1],fan:[1.03,1,1],brain:[1.06,1,1],lettuce:[1.03,1.09,1],anemone:[1,1.09,1],kelp:[1.12,1.06,1],crate:[1.15,1,1.25],spar:[1,1,.94]};
/** The corals' shapes, near and far, a step at a time (they are the largest single work of the whole sea). */
export function* fieldShapes():Generator<void,Map<string,T.InstancedBufferGeometry>>{const m=new Map<string,T.InstancedBufferGeometry>();for(const k of KINDS)for(const lod of [0,1] as Lod[]){if(lod===0&&k.near===0)continue;const s=kitShape(k.id,lod),g=new T.InstancedBufferGeometry(),f=lod?FIT[k.id]:undefined;if(f){for(let i=0;i<s.pos.length;i++)s.pos[i]*=f[i%3===1?1:0];if(f[2]!==1)for(let i=0;i<s.col.length;i++)s.col[i]=Math.min(1,s.col[i]*f[2]);}yield;yield* s.steps(g);m.set(k.id+lod,g);yield;}return m;}
export function createField(U:WaterUniforms,rays:number,shapes=whole(fieldShapes())){
 const group=new T.Group(),plain=thingMaterial(U,rays),lace=thingMaterial(U,rays,{lace:true}),glow=glowMaterial(U),kGlow=kindOf('glow'),kFan=kindOf('fan'),batches:(Batch|null)[][]=[];group.name='under-field';
 const hues=HUES.map(h=>{const c=new T.Color(h);return[c.r*255,c.g*255,c.b*255] as const;});
 KINDS.forEach((k,i)=>{const row:(Batch|null)[]=[null,null];for(const lod of [0,1] as const){if(lod===0&&k.near===0)continue;
  const max=lod?(k.id==='kelp'?340/* 230 were not enough in the thick of the Kelp Forest: which ones were left out changed with every turn, 20 m off in the middle of the picture */:k.id==='grass'||k.id==='buds'?230:160):k.id==='kelp'?26:32,geo=shapes.get(k.id+lod)!;
  const p=new Float32Array(max*4),r=new Float32Array(max*4),a=new Uint8Array(max*4),b=new Uint8Array(max*4),at=(n:string,v:Float32Array|Uint8Array,s:number)=>{const q=new T.InstancedBufferAttribute(v,s,v instanceof Uint8Array);q.setUsage(T.DynamicDrawUsage);geo.setAttribute(n,q);};
  at('iP',p,4);at('iR',r,4);at('iA',a,4);at('iB',b,4);geo.instanceCount=0;const mesh=new T.Mesh(geo,i===kGlow?glow:i===kFan?lace:plain);mesh.frustumCulled=false;mesh.visible=false;mesh.name='under-'+k.id+lod;group.add(mesh);
  row[lod]={mesh,geo,p,r,a,b,max,n:0,big:0,tris:geo.index!.count/3};}batches.push(row);});
 type Block={key:string;x:number;z:number;all:Float32Array;to:number;solids:number[];lights:number[]};const blocks:Block[]=[],extras=new Map<string,number[]>();let count=0,version=0;
 const held=new Uint8Array(batches.length),M=new T.Matrix4(),planes=new Float32Array(20),last={x:1e9,y:0,z:0,fx:0,fy:0,fz:0};let seen=1,kept=1,grown=1,upTo=0,dirty=true,tris=0,draws=0;
 /** Hands the far copies of a kind to its full model (one draw less). */
 const join=(far:Batch,near:Batch)=>{for(let i=0;i<far.n;i++){const k=near.n++;for(let j=0;j<4;j++){near.p[k*4+j]=far.p[i*4+j];near.r[k*4+j]=far.r[i*4+j];}for(let j=0;j<4;j++){near.a[k*4+j]=far.a[i*4+j];near.b[k*4+j]=far.b[i*4+j];}}near.big=Math.max(near.big,far.big);far.n=0;},
 /** The end of what `count` counted: triangles and draws of the copies as they stand. */
 tally=()=>{tris=draws=0;for(const row of batches)for(const b of row)if(b&&b.n){tris+=b.n*b.tris;draws++;}};
 /** Round things you bump into: x, y, z, radius, 1 = soft (it leans you away, you never stop dead at it). */
 const solids:number[]=[];const lights:number[]=[],again=()=>{solids.length=lights.length=0;count=0;for(const b of blocks){for(const v of b.solids)solids.push(v);for(const v of b.lights)lights.push(v);count+=b.to;}for(const e of extras.values())for(const v of e)solids.push(v);version++;dirty=true;};
 return{group,solids,lights,
  /** Changes whenever `solids` or `lights` do. */get version(){return version;},
  /** Round solid things that are not plants (landmarks, finds); null takes them away. */
  extra(key:string,l:number[]|null){if(l)extras.set(key,l);else extras.delete(key);again();},
  remove(key:string){const i=blocks.findIndex(b=>b.key===key);if(i>=0){blocks.splice(i,1);again();}},
  add(p:Piece){const all=new Float32Array(p.count*F),solids:number[]=[],lights:number[]=[],ox=p.x0-ORIGIN.x,oz=p.z0-ORIGIN.z,v=p.things;
   for(let k=0;k<p.count;k++){const o=k*THING,q=k*F,kind=v.getUint8(o),K=KINDS[kind],s=v.getUint8(o+12)*SCALE_STEP,st=v.getUint8(o+13)*STRETCH_STEP;
    all[q]=ox+v.getUint16(o+4,true)/65535*PIECE;all[q+1]=v.getInt16(o+8,true)/100;all[q+2]=oz+v.getUint16(o+6,true)/65535*PIECE;all[q+3]=s;{const a=Math.round(v.getUint16(o+4,true)/65535*p.n),b=Math.round(v.getUint16(o+6,true)/65535*p.n),g=(b*(p.n+1)+a)*3;all[q+4]=v.getUint8(o+3)/256*6.283185+(Math.max(p.ground[g],p.ground[g+1])>70?100:0);}all[q+5]=v.getInt8(o+10)/90;all[q+6]=v.getInt8(o+11)/90;all[q+7]=st;
    all[q+8]=Math.max(K.r,st*.5)*s;all[q+9]=kind;all[q+10]=K.near*(K.id==='rock'?Math.max(1,s*.7):1);all[q+11]=K.see;all[q+12]=coralHue(K.id,v.getUint8(o+1),-all[q+1]);all[q+13]=coralHue(K.id,v.getUint8(o+2),-all[q+1]);all[q+14]=st>3||K.id==='rock'||K.id==='heap'||K.id==='bouquet'?1:-1;
    /* a stone on a wall sits in it, not on it */if((K.id==='rock'||K.id==='heap'||K.id==='bouquet')&&st<1.1){const nx=-2*all[q+6],nz=2*all[q+5],h=Math.min(.98,Math.hypot(nx,nz)),k=s*.42*Math.max(0,Math.min(1,(h-.5)/.35));all[q]-=nx*k;all[q+1]-=Math.sqrt(1-h*h)*k;all[q+2]-=nz*k;}
    const Y=all[q+1],B=(up:number,r:number,soft=0)=>solids.push(all[q],Y+up*s,all[q+2],r*s,soft);
    if(K.id==='rock'){if(s>.5)B(.05,.90);if(st>1.3)solids.push(all[q],Y+.45*s*st,all[q+2],s*.62,0);}else if(K.id==='heap'){B(.15,.82);B(.62,.92);}else if(K.id==='bouquet'){B(.05,1.0);B(.55,.72);}else if(K.id==='crate')B(.42,.62);
    else if(BODY[K.id])B(BODY[K.id]![0],BODY[K.id]![1],1);
    if(kind===kGlow)lights.push(all[q],all[q+1]+.8*s,all[q+2],v.getUint8(o+1));}
   blocks.push({key:p.i+'_'+p.j,x:ox+PIECE/2,z:oz+PIECE/2,all,to:p.count,solids,lights});again();},
  /** The nearest plant or stone of a kind within some metres of a point (an anemone for a clownfish). */
  nearest(kind:number,x:number,z:number,within:number){let d=within,o:{x:number;y:number;z:number;s:number}|null=null;for(const b of blocks){if(Math.abs(b.x-x)>PIECE/2+within||Math.abs(b.z-z)>PIECE/2+within)continue;for(let q=0,e=b.to*F;q<e;q+=F){if(b.all[q+9]!==kind)continue;const l=Math.hypot(b.all[q]-x,b.all[q+2]-z);if(l<d&&b.all[q+3]>.4){d=l;o={x:b.all[q],y:b.all[q+1],z:b.all[q+2],s:b.all[q+3]};}}}return o;},
  /** Never more than `maxTris` triangles in `maxDraws` draws: a heavy view gives up full models from the far end, then the furthest plants.
   *  `when`: 1 = in the beat before a picture, for where the lens will be then; 2 = that picture itself, which so has nothing to deal (only when the lens went somewhere else). */
  look(cam:T.PerspectiveCamera,far:number,maxTris=1e9,maxDraws=99,when:0|1|2=0){if(when!==1){/* a longer reach is not there at once: the plants out there grow up to it in half a second */grown=Math.min(kept,grown+(kept-grown)*.08+.001);U.uReach.value=grown/kept;}if(tris>maxTris||draws>maxDraws)dirty=true;
   /* You see further as the pieces come in (just after a dive, and while you hold still): dealt again, and five metres past what you see, so what stands out there comes out of the haze and not out of nothing. */let to=far;if(far>upTo+.01){dirty=true;to=far+5;}
   const e=cam.matrixWorld.elements,x=e[12],y=e[13],z=e[14],fx=-e[8],fy=-e[9],fz=-e[10];
   if(!dirty&&Math.abs(x-last.x)+Math.abs(y-last.y)+Math.abs(z-last.z)<(when===2?1:.7)&&fx*last.fx+fy*last.fy+fz*last.fz>(when===2?.997:.9985))return;
   dirty=false;upTo=to;last.x=x;last.y=y;last.z=z;last.fx=fx;last.fy=fy;last.fz=fz;
   M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const m=M.elements;
   for(let i=0;i<4;i++){const a=i>>1,s=i&1?-1:1;let A=m[3]+s*m[a],B=m[7]+s*m[4+a],C=m[11]+s*m[8+a],D=m[15]+s*m[12+a];const l=1/Math.hypot(A,B,C);planes[i*4]=A*l;planes[i*4+1]=B*l;planes[i*4+2]=C*l;planes[i*4+3]=D*l;}
   /* What fitted last time fits again; when there was room, a little more: first further, then finer. So one round through the plants, not up to seven, and nothing changes its size or its model to and fro. */let detail=seen,reach=kept;/* what the rest of the picture leaves can be less than nothing for a moment */const room=Math.max(1,maxTris);if(tris<room*.9){const f=Math.min(1.25,Math.sqrt(room*.95/Math.max(1,tris)));if(reach<1)reach=Math.min(1,reach*f);else detail=Math.min(1,detail*Math.min(1.12,f));}for(let go=0;go<14;go++){
   for(const row of batches)for(const b of row)if(b)b.n=b.big=0;
   for(const bl of blocks){if(Math.hypot(Math.max(0,Math.abs(bl.x-x)-PIECE/2),Math.max(0,Math.abs(bl.z-z)-PIECE/2))>to)continue;
    const all=bl.all;for(let q=0,end=bl.to*F;q<end;q+=F){const px=all[q],py=all[q+1],pz=all[q+2],R=all[q+8],st=all[q+3]*all[q+7],dx=px-x,dz=pz-z,dy=py-y,d2=dx*dx+dy*dy+dz*dz,see=Math.min(to,all[q+11]*CLEAR)*reach;if(d2>(see+R)*(see+R))continue;
     // tall things: test the middle of their height
     const cy=py+st*.45,rr=R+1.1+Math.sqrt(d2)*.05;let out=false;for(let i=0;i<16;i+=4)if(planes[i]*px+planes[i+1]*cy+planes[i+2]*pz+planes[i+3]<-rr){out=true;break;}if(out)continue;
     const row=batches[all[q+9]],N=all[q+10]*detail,nr=N*(all[q+15]?1.3:1)/* it stays what it is a little longer */,hx=Math.sqrt(dx*dx+dz*dz+Math.max(0,Math.abs(py+st*.4-y)-st*.4)**2);let b=nr>0&&hx<nr?row[0]:row[1];if(b&&b===row[0]&&b.n>=b.max)b=row[1];if(!b||b.n>=b.max)continue;all[q+15]=b===row[0]?1:0;
     const wide=R*R/d2;if(wide>b.big)b.big=wide;const k=b.n++,o=k*4,c=o,A=hues[all[q+12]]??hues[0],B=hues[all[q+13]]??hues[0];b.p[o]=px;b.p[o+1]=py;b.p[o+2]=pz;
     b.p[o+3]=all[q+3];b.a[c+3]=see>to-4?255:Math.min(254,(see+R)*2);/* how far it is seen: the shader lets it grow there */
      b.r[o]=all[q+4];b.r[o+1]=all[q+5];b.r[o+2]=all[q+6];b.r[o+3]=all[q+7]*all[q+14];b.a[c]=A[0];b.a[c+1]=A[1];b.a[c+2]=A[2];b.b[c]=B[0];b.b[c+1]=B[1];b.b[c+2]=B[2];b.b[c+3]=Math.min(255,N*4);}}
    tally();
    /* Too many kinds at once for the draws there are. What was put together last time is put together again while it is still tight: with every turn of the head whole kinds went from one model to the other and back. */
    if(draws<=maxDraws-2)held.fill(0);else for(let i=0;i<batches.length;i++)if(held[i]){const [n,f]=batches[i];if(!n||!f)continue;if(held[i]===1){if(n.n&&f.n&&n.n+f.n<=n.max)join(f,n);}else if(n.n&&f.n&&n.n+f.n<=f.max)join(n,f);}
    tally();
    while(draws>maxDraws){let best=-1,cost=1e9;for(let i=0;i<batches.length;i++){const [n,f]=batches[i];if(!n||!f||!n.n||!f.n||n.n+f.n>n.max)continue;const c=f.n*(n.tris-f.tris);if(c<cost){cost=c;best=i;}}if(best<0||tris+cost>maxTris)break;held[best]=1;join(batches[best][1]!,batches[best][0]!);tally();}
    // Still too many: the least of what one would see. Either the few fine ones of a kind take the simple model as well (they look alike: it counts a third of their size), or the kind whose plants are smallest on the glass waits (it was the rarest: a tube sponge seven metres off went and came).
    while(draws>maxDraws){let w:Batch|null=null,by=-1,least=1e9;for(let i=0;i<batches.length;i++){const [n,f]=batches[i];if(n&&f&&n.n&&f.n&&n.n+f.n<=f.max&&n.big*.1<least){least=n.big*.1;w=n;by=i;}if(KINDS[i].see<45)for(const b of batches[i])if(b&&b.n&&b.big<least){least=b.big;w=b;by=-1;}}if(!w)break;if(by>=0){held[by]=2;join(w,batches[by][1]!);}else w.n=0;tally();}
    if(tris<=maxTris)break;const f=Math.sqrt(room/tris);if(detail>.45)detail*=Math.max(.72,Math.min(.95,f));else if(reach>.42)reach*=Math.max(.8,Math.min(.97,f));else break;}
   /* a picture with next to no room (first drawings, everything shown at once) says nothing about the place: it is dealt again and what fitted before stays known */if(maxTris>6000){seen=detail;kept=reach;}else dirty=true;if(grown>kept)grown=kept;U.uReach.value=grown/kept;
   for(const row of batches)for(const b of row)if(b){b.mesh.visible=b.n>0;b.geo.instanceCount=b.n;if(b.n)for(const n of ['iP','iR','iA','iB']){const at=b.geo.getAttribute(n) as T.InstancedBufferAttribute;at.clearUpdateRanges();at.addUpdateRange(0,b.n*at.itemSize);at.needsUpdate=true;}}
  },
  /** Another place: what fitted at the last one says nothing here. */fresh(){seen=kept=grown=1;dirty=true;},
   get count(){return count;},get triangles(){return tris;},get draws(){return draws;},get detail(){return seen;},
  plain,
  dispose(){for(const row of batches)for(const b of row)b?.geo.dispose();plain.dispose();lace.dispose();glow.dispose();},
 };}
export type Field=ReturnType<typeof createField>;
