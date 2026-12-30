/**
 * Everything that grows and lies on the floor, drawn as copies of the kit's models. Once in a while (when the eye has moved or turned a
 * little) `look` picks what is in view and near enough, and which of its two models it gets. Nothing is allocated after a piece arrives.
 */
import * as T from 'three';
import {DYE} from './looks';
import {coralHue,HUES,KINDS,kindOf,type KindId} from './kinds';
import {kitShape,type Lod} from './kit';
import {SCALE_STEP,STRETCH_STEP,THING,type Piece} from './tile';
import {SOFT_TOP_GLSL,FINISH,LIGHT_CORNER,plantCorner,SAND_GLSL,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {FOOT,whole,type Shape} from './shapes';
import {lieDown,MORPH_GLSL,PART_AT} from './morph';
import {ORIGIN} from './stretch';
import {PASS_GLSL,PASSING} from './life/passing';
import {PIECE} from './seaRegions';

/** The one shader of plants, rocks, wood and wrecks. `one` = a single model with a matrix (wrecks), not copies. */
/** The net of light falls down the sun's own way: on what stands upright its lines were drawn out into long streaks. There only its mean is left (and two reads fewer are paid). */
const FLANK=(s:string)=>s.replace('w=smoothstep(8.,36.,distance(p,uCam));','w=max(smoothstep(8.,36.,distance(p,uCam)),1.-smoothstep(.28,.58,nl));').replace('gNet=(vDim.w<.99&&nl>-.25?mix(lightNet(p),.62,vDim.w):.62)*vDim.x;','{float f=max(vDim.w,1.-smoothstep(.28,.58,nl));gNet=(f<.99?mix(lightNet(p),.62,f):.62)*vDim.x;}');
/** The skin of old stone (`old`): bare rock with grain and fine cracks, and on it, in patches, the place's two crusts, one of small polyps and one of lumps twice as large. Laid on from the three sides, the side it faces most wins and the higher lump covers the lower one:
 *  one side chosen by a threshold stretched them to twice their length and left a hard seam (critic, Dec 28 2026). Most of a stone faces one side clearly: one read there, two along its edges. m = the patch it lies in. */
const SKIN=/* glsl */`vec3 a=abs(n);float most=max(a.x,max(a.y,a.z));vec3 w=max(a-.76*most,0.);w/=w.x+w.y+w.z;float kind=smoothstep(.47,.53,m),S=kind>.5?.62:1.15;
  vec4 k=vec4(.5,.5,.5,0.);vec3 lean=vec3(0.);{float best=-9.;if(w.y>0.){k=texture2D(uCarpet,vP.xz*S);best=k.a*.7+w.y;lean=vec3(k.r-.5,0.,k.g-.5);}
   if(w.x>0.){vec4 e=texture2D(uCarpet,vP.zy*S+3.7);float h=e.a*.7+w.x,t=smoothstep(-.10,.10,h-best);k=mix(k,e,t);lean=mix(lean,vec3(0.,e.g-.5,e.r-.5),t);best=max(best,h);}
   if(w.z>0.){vec4 e=texture2D(uCarpet,vP.xy*S+7.1);float h=e.a*.7+w.z,t=smoothstep(-.10,.10,h-best);k=mix(k,e,t);lean=mix(lean,vec3(e.r-.5,e.g-.5,0.),t);}}
  vec2 q=a.y>max(a.x,a.z)?vP.xz:a.x>a.z?vP.zy:vP.xy;vec4 t=texture2D(uTex,q*.31+.13);/* close by one sees that every lump is made of smaller ones */float fine=.5;if(L<7.)fine=mix(texture2D(uCarpet,q*2.7+.4).a,.5,smoothstep(3.,7.,L));
  float cap=smoothstep(.08,.24,n.y*.46+(k.a-.4)*.42+(m-.5)*1.5+(t.g-.5)*.9);vec3 co=mix(cA,cB,kind)*(.42+.80*k.a)*(.86+.28*k.b)*(.78+.44*fine);
  alb=mix(alb*(.72+.55*t.a)*(1.-.26*smoothstep(.34,.80,t.r))*(.88+.24*fine),co,cap);n=normalize(n+lean*(cap*.8*close));`;
export function thingMaterial(U:WaterUniforms,rays:number,o:{one?:boolean;/** A single model of grown stone: it wears the reef's living crust. */crust?:boolean;/** Sea fans: a round lace with holes. Its own shader, so that everything else stays solid (cheap on a phone). */lace?:boolean}={}){
 const lies=!o.one,m=new T.ShaderMaterial({uniforms:o.one?{...U,uA:{value:new T.Color('#fff')},uB:{value:new T.Color('#fff')}}:{...U,uPass:PASSING},side:T.DoubleSide,vertexShader:/* glsl */`
attribute vec3 color,aP;attribute vec4 aM;
${o.one?'uniform vec3 uA,uB;':'attribute vec4 iP,iR,iA,iB;uniform float uReach;'+(lies?'attribute vec4 aQ,aT,aK;attribute vec2 aU;uniform float uFine;':'')}
uniform float uTime,uPush;uniform vec3 uDiver;varying vec3 vP,vN,vC,vT;varying vec4 vS;${o.one?'':PASS_GLSL}
${o.one?LIGHT_CORNER:plantCorner(rays)}void main(){
 vec3 p=position,n=normal;${lies?'vec3 own=color;vec2 pat=aP.xy;vec4 m=aM;':''}
 ${o.one?'vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vec3 cA=uA,cB=uB;':`
 /* nothing is seen to arrive: over the last third of its range (iA.w, in half metres) it grows out of the haze, by its distance in this very picture */vec3 cA=iA.rgb,cB=iB.rgb;vec4 I=iP;{float e=(iA.w>.999?uSight*(1.+.5*smoothstep(.85,1.,uReach)):iA.w*127.5)*uReach;I.w*=1.-smoothstep(e*.70,e,distance(iP.xyz,uCam));}
  ${lies?`/* near you the full model, further off the simple one: where they take turns the full one lies on the simple one (morph.ts), corner by corner */${MORPH_GLSL}`:''}
   float grown=step(50.,iR.x)/* it stands on the reef, not on sand (add) */,turn=iR.x-100.*grown,c=cos(turn),s=sin(turn),st=abs(iR.w);
 // which way the ground falls here (place.ts writes the tilt as turns round x and z): what grows on a slope leans out from it; fall = how steeply
 vec2 off=vec2(-iR.z,iR.y),fall=2.*off/sqrt(max(.10,1.-4.*dot(off,off)));
 // a low plant between the eye and the diver ducks out of the way (iR.w < 0 = it may)
 if(iR.w<0.){vec3 a=(uDiver-uCam)*.72,q=I.xyz+vec3(0.,.4*I.w*st,0.)-uCam;p*=mix(.12,1.,smoothstep(.55,1.2,length(q-a*clamp(dot(q,a)/max(dot(a,a),.01),0.,1.))/(.6+.95*I.w)))*smoothstep(.5,1.3,length(q)/(.5+.8*I.w));}
 if(iR.w>3.)p.xz*=smoothstep(.8,3.4,distance(I.xz,uCam.xz));
 p.y*=st;n.y/=max(st,.2);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
 p*=I.w;/* a stone on a slope: its lower half follows the slope, or its flat underside shows */if(iR.w>0.&&iR.w<=3.){float hang=1.-smoothstep(.10,.80,position.y);p.y-=clamp(dot(fall,p.xz),-1.3*I.w,1.3*I.w)*hang;n.xz+=fall*(hang*max(n.y,.25));}p.xz+=p.y*off;
 // the sea breathes: everything soft leans the same slow way, a little late the higher it is
 float k=aM.w,tall=max(1.,st*.12);float f=k*k*(3.-2.*k);
 vec2 sway=vec2(sin(uTime*.85+I.x*.16+I.z*.11-k*1.4),cos(uTime*.62+I.x*.09-I.z*.17-k*1.2))*vec2(.16,.10)*(1.+tall)+vec2(sin(uTime*2.1+k*7.+I.x),0.)*.03*tall;
 p.xz+=sway*f*I.w;vP=p+I.xyz;
 // whoever passes bends it aside: the whole stalk in one soft bow (it had a sharp knee at your height), and never further than it is tall
 vec3 dv=vP-uDiver;float dh=length(dv.xz),dl=length(vec2(dh,dv.y*(dv.y>0.?.4:.7)));vP.xz+=dv.xz/max(dh,.05)*min((1.-smoothstep(.3*uPush,1.7*uPush,dl))*f*.7*uPush*uPush,.45*max(p.y,0.));
 // a shark, a whale goes by: what is soft leans away and swirls after it (wake.ts)
 if(uPass.w>.05&&k>.01){vec4 a=passing(vP);float e=a.w*a.w*f*(.35+.5*min(uPass.w*.12,1.));vec2 l=a.xz*(.7+.3*sin(uTime*1.7-a.w*4.))+vec2(-a.z,a.x)*.6*sin(uTime*2.3-a.w*5.+I.x);vP.xz+=l*min(e,.45*max(p.y,0.));}
 // leaves move out of the eye's way
 vec3 ev=vP-uCam;float el=length(ev);vP.xz+=ev.xz/max(length(ev.xz),.05)*(1.-smoothstep(.6,2.6,el))*step(.01,k)*1.7;
 vN=n;`}
 float slot=aM.x;vC=slot>.75?cA:slot>.25?cB:${lies?'own':'color'};${o.one?'':'if(slot>.25){float v=fract(sin(dot(I.xz,vec2(12.99,78.23)))*4375.85);vC*=mix(vec3(1.12,.93,.88),vec3(.88,1.02,1.10),v)*(.86+.24*fract(v*7.));}'}
 /* the last: metres over the sand it stands on (stones; the floor leans as the plant does; none on the reef or on a steep wall) */vS=vec4(${lies?'m.y,m.z':'aM.y,aM.z'},aP.z,${o.one?`aM.w>0.?(1.-aM.w)*${FOOT.toFixed(1)}:9.`:'vP.y-I.y-.12*I.w+dot(fall,vP.xz-I.xz)+9.*max(grown,smoothstep(.12,.26,length(off)))'});vT=vec3(${lies?'pat':'aP.xy'}${o.one||o.lace?'':'*vec2(I.w,I.w*abs(iR.w))'},slot);
 ${o.one?'':'/* old reef and stones: their two crusts are the ones of the ground round them (looks.ts); the corals on a heap lend it theirs */if(slot<.25&&aP.z>.28&&aP.z<.32){vC=cA*.62+vec3(.06,.08,.12);vec3 e=cB*.62+vec3(.06,.08,.12);vT.xy=e.rb;vS.z=.285+.03*e.g;}'}
 ${o.one?'corner(vP,0.);':'corner(vP,1.);'}/* what stands close to the lens frames the picture (the duck dive) */gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
fragmentShader:FLANK(WATER_GLSL(rays,o.one?true:'beam'))+/* glsl */`
uniform sampler2D uCarpet;varying vec3 vP,vN,vC,vT;varying vec4 vS;
uniform float uBio;${SAND_GLSL}${SOFT_TOP_GLSL}void main(){
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float L=distance(vP,uCam),close=1.-smoothstep(7.,20.,L);
 ${o.lace?`float rib=1.;if(vT.z>.2){vec2 q=vT.xy;q.x+=(texture2D(uTex,q*.9).g-.5)*.10;float v=q.y,lanes=v<.5?14.:28.;float r=abs(fract(q.x*lanes)-.5)*2.,row=v*15.+step(.5,fract(q.x*lanes*.5))*.5,x=abs(fract(row)-.5)*2.;
  float hole=(1.-smoothstep(.50,.62,r))*(1.-smoothstep(.58,.72,x));rib=1.-hole;if(hole>.5&&v>.10&&v<.965&&L<15.)discard;rib=mix(rib,1.,smoothstep(15.,30.,L));}`:''}
 ${o.one?'float metal=0.;':''}vec3 alb=vC${o.lace?'*(.42+.58*rib)':''};float patch_=.5;
 if(vS.z>1.){/* brain coral: ridges that wind and fork like a maze (a gyroid cut by the surface: even width, no seam, no pole), narrow grooves between them, broad worn patches of tone */vec4 q=texture2D(uTex,vT.xy*.06+.4);float near=1.-smoothstep(5.,13.,L);vec3 h=vP*mix(46.,60.,fract(vS.z*7.))+1.6*sin(vP.yzx*7.3),a=sin(h),b=cos(h);float g=dot(a,b.yzx),m=abs(g);alb*=mix(vec3(1.10,1.,.86),vec3(.84,.90,.98),smoothstep(.36,.62,q.g));alb*=mix(.80,mix(.42,1.10,smoothstep(.06,.55,m)),near);
  /* and the ridges are round: the light runs over them */if(near>.01){vec3 e=(b*b.yzx-a*a.zxy)*sign(g);n=normalize(n-(e-n*dot(e,n))*near*.40*(1.-smoothstep(.15,.9,m)));}}
 else if(vS.z<-.01){float q=vT.y*3.,f=fract(q),w=fwidth(q),e=min(f,1.-f);alb*=1.+vS.z*.55*(1.-smoothstep(.02,.09+w,e))*close+vS.z*.16*(fract(sin(floor(q)*12.99)*437.)-.5);}
 else if(vS.z>.01&&(vS.z<.28||vS.z>.32)){${o.one?`if(vS.z>.9)metal=1.;else{float net=texture2D(uTex,vT.xy*.21).r;alb*=1.-vS.z*.42*smoothstep(.10,.5,net)*(.35+.65*close);}`:`vec4 k=texture2D(uCarpet,(vP.xz+vP.y*vec2(.6,.8))*.93);float e=min(1.,vS.z*2.4);alb*=mix(1.,(.50+.80*k.a)*(.90+.20*k.b),e*(.45+.55*close));n=normalize(n+vec3(k.r-.5,(k.a-.5)*.4,k.g-.5)*(e*.85*close));`}}
${o.crust?` // a post that has stood in the sea for years (trestle.ts, its own number, a third of it the bent's own family of growth): bare weathered wood with its grain, and on it, the more the nearer the sand (vT.x), a soft skin of moss, barnacles or dusty coral, close to the wood's own tone
 if(vS.z<-.335&&vS.z>-.345){bool side=abs(n.x)>abs(n.z);vec2 q=side?vP.zy:vP.xy;vec4 g=texture2D(uTex,q*vec2(.55,.31)+vP.xz*.07);float w=texture2D(uTex,q*vec2(1.35,.085)+.3).a,f=(vS.z+.345)*330.;alb*=.80+.40*w;
  float on=smoothstep(-.05,.62,vT.x*.72-.30+(g.g-.5)*1.30);vec3 co=(f<1.5?${glColor('#6b6f4c')}:f<2.4?${glColor('#9c9380')}:${glColor('#9e725a')})*(.80+.40*g.a);
  if(on>.01&&close>.01){vec4 k=texture2D(uCarpet,q*.62+g.ga*.10);co*=mix(1.,.86+.24*k.a,close);vec2 e=(k.rg-.5)*on*.30*close;n=normalize(n+(side?vec3(0.,e.y,e.x):vec3(e.x,e.y,0.)));}alb=mix(alb,co,on*.70);}
`:''}${o.one&&!o.crust?`{float moss=smoothstep(.50,.66,texture2D(uTex,vP.xz*.045+vP.y*.06).g+.10*n.y);alb=mix(alb,mix(alb,${glColor('#5fa596')},.75),moss*.55);}`:` bool old=vT.z<.2&&vS.z>.28&&vS.z<.32;vec3 cA=vC,cB=vec3(vT.x,(vS.z-.285)*33.333,vT.y);if(old)alb=mix(vec3(.21,.215,.36),cA,.30);/* the stone under the crust */${o.crust?` // grown stone: broad patches of tone, layers that run round it, small hollows; not one flat colour
 if(vT.z<.2&&vS.z>.28&&vS.z<.32){vec4 g=texture2D(uTex,vP.xz*.045+vP.y*vec2(.033,-.027));patch_=g.g;float lay=.5+.5*sin(vP.y*1.9+g.g*7.+g.b*3.);alb*=.70+.62*g.g+.20*lay;alb=mix(alb,alb*vec3(1.20,1.,.90),lay);}`:''} // old reef: a living crust in two or three soft colours, thick on top, open rock below, so it belongs to the garden round it
 if(old){float m=${o.crust?'patch_':'texture2D(uTex,vP.xz*.052+vP.y*.06+.2).g'};${SKIN}
  // sand has drifted against its foot: a torn soft edge instead of a line
  if(vS.w<.75){float f=(1.-smoothstep(.0,.42,vS.w+(k.a-.42)*.16+(m-.5)*.60))*smoothstep(-.35,.05,n.y);if(f>.01){alb=mix(alb,mix(vec3(.64,.57,.51),vec3(.63,.59,.54),smoothstep(3.,11.,-vP.y))*(.90+.20*k.b)*sandTone(-vP.y,smoothstep(.36,1.02,${o.one?'vFade.w':'vSun.g/(uKey.g*exp(vP.y*.027)*(.35+.65*vS.y))'})),f);n=normalize(n+vec3(0.,.7*f,0.));}}}${o.crust?`
 else if(vS.w<.55){vec4 k=texture2D(uTex,(vP.xz+vP.y*.7)*.21);float f=(1.-smoothstep(.0,.20,vS.w+(k.a-.5)*.12+(k.g-.5)*.6))*smoothstep(-.35,.05,n.y);alb=mix(alb,mix(vec3(.64,.57,.51),vec3(.63,.59,.54),smoothstep(3.,11.,-vP.y))*(.90+.20*k.a)*sandTone(-vP.y,smoothstep(.36,1.02,vFade.w)),f);n=normalize(n+vec3(0.,.7*f,0.));}`:''}`}
 float tip=clamp(vS.x,0.,1.);alb=mix(alb,mix(alb,vec3(1.,.95,.88),.55),tip*tip*(3.-2.*tip)*.85);
 ${o.one?`vec3 shine=vec3(0.);if(metal>.5){vec3 r=reflect((vP-uCam)/L,n);float up=smoothstep(-.35,.80,r.y);alb*=mix(vec3(.62,.46,.30),vec3(1.30,1.24,1.10),up);shine=vC*(smoothstep(.45,.95,r.y)*.80*uAbove+uKey*(vFade.w*(1.3*pow(max(0.,dot(r,uSunDir)),12.))));}`:''}vec3 l=softTop(lightUp(alb,n,vP,vS.y),-vP.y)${o.one?'+shine*exp(vP.y*.03)':''};
 // the light that comes through and round thin things
 vec3 v=(uCam-vP)/L;float rim=1.-abs(dot(n,v));rim*=rim*rim;l+=alb*(uUp*(rim*.55*vS.y)+max(0.,-gNl)*.22*${o.one?'exp(vP.y*.06)':'vBeam.y'});
 ${o.one?'':'/* by night corals shine: they turn the blue light into their own colour, their tips the most (real ones do) */if(uBio>.05&&vT.z>.2)l+=vC*uBio*(.07+.34*tip*tip);'}
 ${o.crust?'if(vS.x>.985)l=vec3(2.1,1.8,1.2);/* a lamp that still burns */':''}gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});
 /* the simple models have no place to lie down to: they read this */if(lies)m.defaultAttributeValues={aQ:[0,0,0,1],aT:[0,0,0,0],aK:[0,0,0,0],aU:[0,0]};return m;}
/** The lamps of the deep: the same model, but its first colour shines by itself and breathes slowly. */
export function glowMaterial(U:WaterUniforms){const m=thingMaterial(U,0);m.fragmentShader=m.fragmentShader.replace('gl_FragColor=vec4(inWater(l,vP),1.)','float beat=.72+.28*sin(uTime*1.3+vP.x*.7+vP.z*.5);if(vT.z>.75)l=vC*(1.15+.9*beat)*(1.+uBio*.55)+vec3(.20)*beat*smoothstep(.4,1.,n.y);gl_FragColor=vec4(inWater(l,vP),1.)');return m;}

/** The bodies of the corals: height of the middle, radius (at scale 1). */
const BODY:Partial<Record<string,readonly [number,number]>>={stag:[.42,.72],table:[.30,.82],tubes:[.45,.42],fan:[.62,.50],brain:[.12,.74],lettuce:[.28,.66],anemone:[.30,.42],glow:[.55,.34]};
type Batch={mesh:T.Mesh;geo:T.InstancedBufferGeometry;p:Float32Array;r:Float32Array;a:Uint8Array;b:Uint8Array;max:number;n:number;tris:number;/* how large its largest plant is on the glass (squared) */big:number;/* the same for a full one that differs from its simple model */loud:number};
/** The water is clear (water.ts): small things are drawn this much further than their kind says, and grow slowly over the last third of it, so none is seen to arrive. */
const CLEAR=1.3;
const F=15;/* x y z scale | yaw tx tz stretch | radius kind lod-far see | hueA hueB ducks */
/** Metres before a plant's change-over in which it has its full model already (still lying on the simple one): the plants are dealt every .7 m, not in every picture. */
const EARLY=.9;
/** The least share of the change-over distances, and how much of its triangles a view fills by itself: the rest is room for the glide. */
const LEAST=.44,FILL=.86,CLOSE=.44;
/** The simple models take turns with the full ones at 8 to 19 metres. So that nothing jumps there they are made as wide and as high as those, and as light: a heap of corals was a third darker from afar and lit up at twelve metres, a lettuce coral grew, a crate turned lighter (wider, higher, lighter: worked out over all outlines, tests/under-shape.cjs holds them to it). */
export const FIT:Partial<Record<KindId,readonly [number,number,number]>>={rock:[1.03,1,1.05],heap:[1,1,1.5],bouquet:[1,1.03,1.17],stag:[1.06,1.06,1],table:[1.03,1,1],tubes:[1,1.03,1],fan:[1.03,1,1],brain:[1.06,1,1],lettuce:[1.03,1.09,1],anemone:[1,1.09,1],kelp:[1.06,1,1],crate:[1.15,1,1.25],spar:[1,1,.94]};
/** The corals' shapes, near and far, a step at a time (they are the largest single work of the whole sea). */
export function* fieldShapes():Generator<void,Map<string,T.InstancedBufferGeometry>>{const m=new Map<string,T.InstancedBufferGeometry>();for(const k of KINDS){let simple:Shape|null=null;const f=FIT[k.id]??[1,1,1];
 for(const lod of [1,0] as Lod[]){if(lod===0&&k.near===0)continue;const s=kitShape(k.id,lod),g=new T.InstancedBufferGeometry();if(lod){simple=s;for(let i=0;i<s.pos.length;i++)s.pos[i]*=f[i%3===1?1:0];if(f[2]!==1)for(let i=0;i<s.col.length;i++)s.col[i]=Math.min(1,s.col[i]*f[2]);}yield;yield* s.steps(g);m.set(k.id+lod,g);yield;if(!lod)yield* lieDown(s,g,simple!,m.get(k.id+1)!,f);}}return m;}
export function createField(U:WaterUniforms,rays:number,shapes=whole(fieldShapes())){
 const group=new T.Group(),plain=thingMaterial(U,rays),lace=thingMaterial(U,rays,{lace:true}),glow=glowMaterial(U),kGlow=kindOf('glow'),kFan=kindOf('fan'),batches:(Batch|null)[][]=[];group.name='under-field';
 const hues=HUES.map(h=>{const c=new T.Color(h);return[c.r*255,c.g*255,c.b*255] as const;});
 KINDS.forEach((k,i)=>{const row:(Batch|null)[]=[null,null];for(const lod of [0,1] as const){if(lod===0&&k.near===0)continue;
  const max=lod?(k.id==='kelp'?450/* (340 until its curtains of Dec 25 2026) 230 were not enough in the thick of the Kelp Forest: which ones were left out changed with every turn, 20 m off in the middle of the picture */:k.id==='grass'||k.id==='buds'?230:160):k.id==='kelp'?40:32,geo=shapes.get(k.id+lod)!;
  const p=new Float32Array(max*4),r=new Float32Array(max*4),a=new Uint8Array(max*4),b=new Uint8Array(max*4),at=(n:string,v:Float32Array|Uint8Array,s:number)=>{const q=new T.InstancedBufferAttribute(v,s,v instanceof Uint8Array);q.setUsage(T.DynamicDrawUsage);geo.setAttribute(n,q);};
  at('iP',p,4);at('iR',r,4);at('iA',a,4);at('iB',b,4);geo.instanceCount=0;const mesh=new T.Mesh(geo,i===kGlow?glow:i===kFan?lace:plain);mesh.frustumCulled=false;mesh.visible=false;mesh.name='under-'+k.id+lod;group.add(mesh);
  row[lod]={mesh,geo,p,r,a,b,max,n:0,big:0,loud:0,tris:geo.index!.count/3};}batches.push(row);});
 const back=(v:number,less:number)=>Math.max(1,Math.min(255,Math.round((v-less)/.62)));/* a number over 999 is a colour itself, three bytes in one: a stone's crusts */const SA=[0,0,0],SB=[0,0,0],paintOf=(h:number,o:number[]):readonly number[]=>{if(h<999)return hues[h]??hues[0];o[0]=h>>16;o[1]=h>>8&255;o[2]=h&255;return o;};
 type Block={key:string;x:number;z:number;all:Float32Array;to:number;solids:number[];lights:number[]};const blocks:Block[]=[],extras=new Map<string,number[]>();let count=0,version=0;
 /** Somebody waits for a draw: as soon as there is room it is dealt again, though the lens holds still. */let waiting=false;
 /* kinds drawn in one go because the draws run short: 1 = all in the full model (the far ones lie on the simple one: nobody sees it), 2 = all in the simple one; part = how much of its change-over distance a kind has (it glides to nothing before 2, and back) */const held=new Uint8Array(batches.length),part=new Float32Array(batches.length).fill(1),/* a kind that waits for a draw, and which share of its size it has: it comes back by growing up */waits=new Uint8Array(batches.length),there=new Float32Array(batches.length).fill(1),/* the most the change-over glides in a picture, down and up, as a share of itself: at .045 a coral six metres away took its new shape in five pictures */SOFT=[.03,.012] as const,many=new Uint16Array(batches.length),/* of a kind drawn whole in the full model: how many are so far off that the simple one would do */away=new Uint16Array(batches.length),M=new T.Matrix4(),planes=new Float32Array(20),last={x:1e9,y:0,z:0,fx:0,fy:0,fz:0};let seen=1,shown=1,dealt=1,kept=1,grown=1,upTo=0,dirty=true,tris=0,draws=0,W=new Int32Array(4096),V=new Float32Array(4096);let aim=1e9;const steps=new Float64Array(65),rings=new Float64Array(65);
 /** A new share at once: only when a view would not fit otherwise. */const fine=(k:number)=>{shown=k;U.uFine.value=k;};
 /** Hands the far copies of a kind to its full model (one draw less). */
 const join=(far:Batch,near:Batch)=>{for(let i=0;i<far.n;i++){const k=near.n++;for(let j=0;j<4;j++){near.p[k*4+j]=far.p[i*4+j];near.r[k*4+j]=far.r[i*4+j];}for(let j=0;j<4;j++){near.a[k*4+j]=far.a[i*4+j];near.b[k*4+j]=far.b[i*4+j];}}near.big=Math.max(near.big,far.big);far.loud=near.loud=Math.max(near.loud,far.loud);far.n=0;},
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
    all[q+8]=Math.max(K.r,st*.5)*s;all[q+9]=kind;all[q+10]=K.near*(/* a large one shows its corners from further away, a small one not until later */K.id==='rock'||K.id==='heap'||K.id==='bouquet'?K.id==='rock'?Math.max(1,s*.7):Math.max(.85,Math.min(1.25,.35+.55*s)):K.id==='kelp'||K.id==='fan'?1:Math.max(.80,Math.min(K.id==='brain'||K.id==='table'?1.5:1.1,.45+.50*s)));all[q+11]=K.see;all[q+12]=coralHue(K.id,v.getUint8(o+1),-all[q+1]);all[q+13]=coralHue(K.id,v.getUint8(o+2),-all[q+1]);all[q+14]=st>3||K.id==='rock'||K.id==='heap'||K.id==='bouquet'?1:-1;
    if(K.id==='rock'&&p.dye){/* it wears the crusts of the ground it stands on (the shader takes them times .62 and a little more) */const c=(Math.round(v.getUint16(o+6,true)/65535*p.n)*(p.n+1)+Math.round(v.getUint16(o+4,true)/65535*p.n))*DYE,y=p.dye,one=(k:number)=>(back(y[k],15)<<16)+(back(y[k+1],20)<<8)+back(y[k+2],31);all[q+12]=Math.max(1000,one(c+4));all[q+13]=Math.max(1000,one(c+8));}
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
  look(cam:T.PerspectiveCamera,far:number,maxTris=1e9,maxDraws=99,when:0|1|2=0){if(when!==1){/* a longer reach is not there at once: the plants out there grow up to it in half a second */grown=Math.min(kept,grown+(kept-grown)*.08+.001);U.uReach.value=grown/kept;/* the change-over glides: down in half a second, up in one */if(shown!==seen){const d=seen-shown;fine(Math.abs(d)<.004?seen:shown+Math.max(-SOFT[0]*shown,Math.min(SOFT[1]*shown,d*(d<0?.08:.05))));if(shown>dealt+.03||shown<dealt-.08||shown===seen)dirty=true;}
   for(let i=0;i<part.length;i++){const to=held[i]===2?0:1;if(part[i]!==to){part[i]=to?Math.min(1,part[i]<.36?.36:part[i]*1.02):part[i]<.36?0:part[i]*.92;dirty=true;}if(there[i]<1&&!waits[i]){there[i]=Math.min(1,there[i]+.05);dirty=true;}}}if(tris>maxTris||draws>maxDraws||waiting&&draws<maxDraws-1)dirty=true;
   /* You see further as the pieces come in (just after a dive, and while you hold still): dealt again, and five metres past what you see, so what stands out there comes out of the haze and not out of nothing. */let to=far;if(far>upTo+.01){dirty=true;to=far+5;}
   const e=cam.matrixWorld.elements,x=e[12],y=e[13],z=e[14],fx=-e[8],fy=-e[9],fz=-e[10];
   if(!dirty&&Math.abs(x-last.x)+Math.abs(y-last.y)+Math.abs(z-last.z)<(when===2?1:.7)&&fx*last.fx+fy*last.fy+fz*last.fz>(when===2?.997:.9985))return;
   dirty=false;upTo=to;last.x=x;last.y=y;last.z=z;last.fx=fx;last.fy=fy;last.fz=fz;
   M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const m=M.elements;
   for(let i=0;i<4;i++){const a=i>>1,s=i&1?-1:1;let A=m[3]+s*m[a],B=m[7]+s*m[4+a],C=m[11]+s*m[8+a],D=m[15]+s*m[12+a];const l=1/Math.hypot(A,B,C);planes[i*4]=A*l;planes[i*4+1]=B*l;planes[i*4+2]=C*l;planes[i*4+3]=D*l;}
   /* Who is in view, and at which share of its distance each would have its full model. From that the share that fills the view, exactly, in one round. *//* what the rest of the picture leaves can be less than nothing for a moment */const room=Math.max(1,maxTris);let reach=1,want=seen,n=0,lean=1;for(let go=0;go<14;go++){
   away.fill(0);for(const row of batches)for(const b of row)if(b)b.n=b.big=b.loud=0;
   if(!go){steps.fill(0);rings.fill(0);many.fill(0);n=0;for(let B=0;B<blocks.length;B++){const bl=blocks[B];if(Math.hypot(Math.max(0,Math.abs(bl.x-x)-PIECE/2),Math.max(0,Math.abs(bl.z-z)-PIECE/2))>to)continue;
    const all=bl.all;for(let q=0,end=bl.to*F;q<end;q+=F){const px=all[q],py=all[q+1],pz=all[q+2],R=all[q+8],st=all[q+3]*all[q+7],dx=px-x,dz=pz-z,dy=py-y,d2=dx*dx+dy*dy+dz*dz,see=Math.min(to,all[q+11]*CLEAR);if(d2>(see+R)*(see+R))continue;
     // tall things: test the middle of their height
     const cy=py+st*.45,rr=R+1.1+Math.sqrt(d2)*.05;let out=false;for(let i=0;i<16;i+=4)if(planes[i]*px+planes[i+1]*cy+planes[i+2]*pz+planes[i+3]<-rr){out=true;break;}if(out)continue;
     const K=all[q+9];if(waits[K]){many[K]++;continue;}const row=batches[K],one=held[K]===1,N=all[q+10]*part[K],hx=Math.sqrt(dx*dx+dz*dz+Math.max(0,Math.abs(py+st*.4-y)-st*.4)**2),k=one?0:N>0?Math.max(0,hx-EARLY)/N:9;many[K]++;
     if(n*3+3>V.length){const w=new Int32Array(W.length*2),v=new Float32Array(V.length*2);w.set(W);v.set(V);W=w;V=v;}const f=Math.max(0,Math.sqrt(d2)-R)/see;W[n*3]=B;W[n*3+1]=q;V[n*3]=k;V[n*3+1]=N>0?hx/N:9;V[n*3+2]=f;n++;rings[Math.min(63,Math.floor(f*64))]+=(one?row[0]:row[1])!.tris;if(!one&&k<1)steps[Math.floor(k*64)]+=row[0]!.tris-row[1]!.tris;}}
    {let again=false;for(let i=0;i<many.length;i++)if(held[i]===1&&many[i]>batches[i][0]!.max){held[i]=0;again=true;}if(again){go=-1;continue;}}
    // how far the simple ones may go with the least of full ones, and how far they go at once: shorter a little in every picture, as long as it fits; longer is grown into (uReach)
    let least=0;for(let k=0;k<LEAST*64-1;k++)least+=steps[k];const goes=(most:number)=>{let s=least,k=0;while(k<64&&s+rings[k]<=most)s+=rings[k++];return Math.max(.42,k/64);},soft=goes(room*FILL),hard=goes(room);/* further again only when it is worth it: plants on the very border went to and fro */reach=Math.min(hard,soft>kept&&soft<Math.min(1,kept+.09)?kept:Math.max(soft,kept-.03));if(maxTris<6000)reach=Math.min(reach,soft);lean=soft;}
   const far_=(r:number)=>{let s=0;for(let k=0;k<Math.min(64,Math.round(r*64));k++)s+=rings[k];return s;},sum=far_(reach),fits=(most:number,s=sum)=>{let k=0;while(k<64&&s+steps[k]<=most)s+=steps[k++];return k/64;};{const s=far_(Math.min(reach,lean));want=Math.min(1,fits(room*FILL,s));if(aim<room*FILL)want=Math.min(want,Math.max(CLOSE,fits(aim,s)));}if(want>seen&&want<Math.min(1,seen+.12))want=seen;const top=Math.min(1,fits(room));
   /* what the glide has not taken back yet stays, as long as it fits */if(shown>top)fine(top);if(maxTris<6000&&shown>want)fine(want);dealt=Math.max(shown,Math.min(want,shown+.05));
   for(let i=0;i<n;i++){if(V[i*3+2]>reach)continue;if(waits[blocks[W[i*3]].all[W[i*3+1]+9]])continue;const bl=blocks[W[i*3]],all=bl.all,q=W[i*3+1],row=batches[all[q+9]],px=all[q],py=all[q+1],pz=all[q+2],R=all[q+8],see=Math.min(to,all[q+11]*CLEAR)*reach;let b=V[i*3]<dealt?row[0]:row[1];if(b&&b===row[0]&&b.n>=b.max)b=row[1];if(!b||b.n>=b.max)continue;if(V[i*3+1]>=dealt&&held[all[q+9]]===1)away[all[q+9]]++;
     const grown_=there[all[q+9]],wide=R*R*grown_*grown_/((px-x)**2+(py-y)**2+(pz-z)**2);if(wide>b.big)b.big=wide;if(b===row[0]){const s=Math.max(0,Math.min(1,(PART_AT[1]-V[i*3+1]/shown)/(PART_AT[1]-PART_AT[0]))),l=wide*s*s;if(l>b.loud)b.loud=l;}const k=b.n++,o=k*4,c=o,A=paintOf(all[q+12],SA),H=paintOf(all[q+13],SB);b.p[o]=px;b.p[o+1]=py;b.p[o+2]=pz;
     b.p[o+3]=all[q+3]*grown_;{/* how far it is seen: the shader lets it grow there. By what you see now (`far`), not by the five metres more that are dealt while the view still opens (`to`): the coral tables and fans, seen for 64 m, were small out there while you held still and full as soon as you swam */const s=Math.min(far,all[q+11]*CLEAR)*reach;b.a[c+3]=s>far-4?255:Math.min(254,(s+R)*2);}
      b.r[o]=all[q+4];b.r[o+1]=all[q+5];b.r[o+2]=all[q+6];b.r[o+3]=all[q+7]*all[q+14];b.a[c]=A[0];b.a[c+1]=A[1];b.a[c+2]=A[2];b.b[c]=H[0];b.b[c+1]=H[1];b.b[c+2]=H[2];b.b[c+3]=Math.min(255,all[q+10]*part[all[q+9]]*4);}
    tally();
    /* Too many kinds at once for the draws there are. First the kinds that need fewest triangles for it take the full model as a whole: that cannot be seen. Where there is no room for that, the kind whose full ones differ least from the simple model gives them up, little by little, before the end is reached; at the end itself at once. Only when nothing else is left the kind waits whose plants are the smallest on the glass. */
    const both=(i:number)=>{const [n,f]=batches[i];return n&&f&&n.n&&f.n?[n,f] as const:null;},whole_=(most:number)=>{let best=-1,cost=1e9;for(let i=0;i<batches.length;i++){const p=both(i);if(!p||part[i]<1||p[0].n+p[1].n>p[0].max)continue;const c=p[1].n*(p[0].tris-p[1].tris);if(c<cost){cost=c;best=i;}}if(best<0||tris+cost>most)return false;held[best]=1;join(batches[best][1]!,batches[best][0]!);tally();return true;},
     quiet=()=>{let w=-1,least=1e9;for(let i=0;i<batches.length;i++){const p=both(i);if(p&&held[i]!==2&&p[0].n+p[1].n<=p[1].max){const l=p[0].loud+1e-7*p[0].big;if(l<least){least=l;w=i;}}}return w;};
    while(draws>maxDraws-1&&whole_(Math.min(room*.95,aim)));
    if(draws>maxDraws-1&&!batches.some((_,i)=>held[i]===2&&part[i]>0)){const i=quiet();if(i>=0)held[i]=2;}
    while(draws>maxDraws&&whole_(maxTris));
    while(draws>maxDraws){let w=-1,least=1e9;for(let i=0;i<batches.length;i++){const p=both(i);if(p&&p[0].n+p[1].n<=p[1].max&&p[0].loud<least){least=p[0].loud;w=i;}}if(w>=0){held[w]=2;part[w]=0;join(batches[w][0]!,batches[w][1]!);tally();continue;}
     let s:Batch|null=null,small=1e9,w_=0;/* first of those seen from near only; when animals and landmarks fill the picture by themselves (Lobster Rocks with everybody at home: 38 of 42 draws), of the large ones too, or it went over by two */for(let all=0;all<2&&!s;all++)for(let i=0;i<batches.length;i++)if(all||KINDS[i].see<45)for(const b of batches[i])if(b&&b.n&&b.big<small){small=b.big;s=b;w_=i;}if(!s)break;s.n=0;if(!batches[w_].some(b=>b&&b.n)){waits[w_]=1;there[w_]=0;}tally();}
     /* it waits until two draws are free, not one, and then grows up again: it came and went from one picture to the next. Nothing of it in view: it need not wait */for(let i=0;i<waits.length;i++)if(waits[i]&&(!many[i]||draws<maxDraws-1)){waits[i]=0;if(!many[i])there[i]=1;else{dirty=true;break;}}waiting=false;for(let i=0;i<waits.length;i++)if(waits[i])waiting=true;
    /* none of a kind is near any more: it takes its simple model back, which needs no draw */for(let i=0;i<held.length;i++)if(held[i]===1&&away[i]&&away[i]===batches[i][0]!.n){held[i]=0;dirty=true;}
    /* room again: one kind after the other goes back to two models */if(draws<maxDraws-3){let w=-1,most=-1;for(let i=0;i<held.length;i++)if(held[i]){const c=held[i]===2?1e6:many[i]*batches[i][0]!.tris;if(c>most){most=c;w=i;}}if(w>=0){held[w]=0;dirty=true;}}
    /* dearer than meant: the kind that costs most as a whole goes back too, and another one gives its full ones up */else if(tris>aim){let w=-1,most=0;for(let i=0;i<held.length;i++)if(held[i]===1){const c=away[i]*(batches[i][0]!.tris-batches[i][1]!.tris);if(c>most){most=c;w=i;}}if(w>=0&&draws<maxDraws){held[w]=0;dirty=true;}
     /* no draw to spare: it changes places with a kind that costs clearly less as a whole (it was chosen when the view was another). Neither is seen. */else if(w>=0){let v=-1,least=most*.6;for(let i=0;i<batches.length;i++){const p=both(i);if(!p||part[i]<1||p[0].n+p[1].n>p[0].max)continue;const c=p[1].n*(p[0].tris-p[1].tris);if(c<least){least=c;v=i;}}if(v>=0){held[w]=0;held[v]=1;dirty=true;}}}
    if(tris<=maxTris)break;const f=Math.sqrt(room/tris);if(shown>.02)fine(shown<.2?0:shown*Math.max(.72,Math.min(.95,f)));else if(reach>.2)reach*=Math.max(.8,Math.min(.97,f));else break;want=Math.min(want,shown);dealt=shown;}
   /* a picture with next to no room (first drawings, everything shown at once) says nothing about the place: it is dealt again and what fitted before stays known */if(maxTris>6000){seen=want;kept=reach;if(reach>lean+.004)dirty=true;/* still on its way in */}else dirty=true;if(grown>kept)grown=kept;U.uReach.value=grown/kept;
   for(const row of batches)for(const b of row)if(b){b.mesh.visible=b.n>0;b.geo.instanceCount=b.n;if(b.n)for(const n of ['iP','iR','iA','iB']){const at=b.geo.getAttribute(n) as T.InstancedBufferAttribute;at.clearUpdateRanges();at.addUpdateRange(0,b.n*at.itemSize);at.needsUpdate=true;}}
  },
  /** What the plants are meant to take of a picture: over it their full models begin nearer, down to `CLOSE` of their distance. */aim(n:number){aim=n;},
  /** Another place: what fitted at the last one says nothing here. */fresh(){seen=kept=grown=1;fine(1);held.fill(0);part.fill(1);dirty=true;},
   get count(){return count;},get triangles(){return tris;},get draws(){return draws;},get detail(){return seen;},
  plain,
  dispose(){for(const row of batches)for(const b of row)b?.geo.dispose();plain.dispose();lace.dispose();glow.dispose();},
 };}
export type Field=ReturnType<typeof createField>;
