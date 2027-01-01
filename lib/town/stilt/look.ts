/** How the house on stilts looks: one Lambert material for the whole house and its stand-in far off (wood grain, straw, moving cloth, boats that ride, warm windows and what the lanterns light, all in it), one thin sheet on the water (the house's shade, foam round
 *  the posts, halos of the lanterns), one draw of fish. No picture file, no light, no shadow picture. */
import * as T from 'three';
import {WATER_UNIFORMS} from '../../graphics/waterSurface';
import {ISLAND_WIND} from '../../graphics/islandWind';
import {comicKeepTargetAlpha} from '../../graphics/comicLook';
import {reefFishModel} from '../../graphics/diveFish';
import {BOATS,HOUSE,POSTS,WATER,ridgeLift,roofLine} from './plan';
import {STILT_LEVELS as L} from './door';
import {COUNT,FISH,type Shoal} from './fish';
import {depthAt,drawn} from './bed';
import {DITHER} from './fade';
import {GLOW,LEAVES,PIPE,skyAt,sunAt,type Kit,type V3} from './kit';
/** 0 by day, .7 at sunset, 1 at night. */
const DUSK='clamp((1.-uWaterNight.y)/.225,0.,1.)';
/** How far the lamps are on: nothing by day and through the whole sunset, softly on as it turns to night (Khoa, Dec 31 2026); the same curve as stiltLamps() in door.ts. */const LAMP='(1.-smoothstep(.783,.828,uWaterNight.y))';
export const dusk=()=>Math.min(1,Math.max(0,(1-(WATER_UNIFORMS.uWaterNight.value as T.Vector3).y)/.225));
const f=(n:number)=>n.toFixed(3);
const MOVE=/* glsl */`
{float w=aM.x*.001,q=aM.y*.001,m=aM.w*.001,t=uWindT,g=clamp(uWindAmp/.16,0.,1.);/* one wind for all of it: a gust comes in from the sea, passes over the house and lets go */g*=.32+.95*smoothstep(-.35,1.05,.75*sin(t*.33-position.x*.11+position.z*.07)+.45*sin(t*.19+.6));int k=int(aM.z+.5);
 if(k==1){float s=sin(t*1.7+q+position.y*1.9)*.6+sin(t*2.9+q*1.7+position.x*1.3+position.z*1.3)*.4;transformed+=vec3(sin(m),0.,cos(m))*w*g*(s*.8+.45);transformed.y+=w*g*.18*abs(s);}
 else if(k==2)transformed+=vec3(sin(t*1.3+q),.5*sin(t*2.1+q*1.3),cos(t*1.1+q))*w*g;
 else if(k==3){int b=int(m+.5);vec3 c=b==0?${BOATS.map(b=>`vec3(${f(b.u)},${f(WATER)},${f(b.v)})`).slice(0,2).join(':b==1?')}:vec3(${f(BOATS[2].u)},${f(WATER)},${f(BOATS[2].v)});vec3 d=transformed-c;float h=float(b)*2.1,rx=.035*sin(t*.9+h),rz=(b==2?.07:.04)*sin(t*1.15+h*1.7);
  d.y+=d.z*rx+d.x*rz;d.xz-=vec2(rz,rx)*d.y;d.y+=.07*sin(t*.8+h)*mix(.3,1.,g);transformed=c+d;}
 else if(k==4)transformed+=vec3(.5*sin(t*1.9+q),.7*sin(t*2.3+q),.6*sin(t*1.7+q*1.3))*w*g;
 else if(k==5)transformed+=vec3(sin(t*1.2+q),0.,cos(t*1.0+q*1.4))*w*g*clamp(1.,0.,1.);
 else if(k==6){float p=fract(t*.055+q);vec3 c=vec3(${PIPE.map(f).join(',')}),d=transformed-c;transformed=c+d*(.35+1.9*p)*(1.-smoothstep(.62,1.,p))+vec3(1.5*p*p*(.4+g)+.16*sin(t*.7+q*9.),3.1*p,-.7*p*p*(.4+g));}
 else if(k==7){/* the flag: folds run from the pole to the free end and grow on the way; the same wind, half as much at night; in still air it hangs */float y=aM.y*.001,nk=clamp((.9-uWaterNight.y)/.12,0.,1.),a=g*(1.-.45*nk),f=w*7.2-t*(3.2+1.6*g)+y*.9,l=(.03+.17*w)*smoothstep(0.,.22,w)*a;transformed.xz+=vec2(-.56,.83)*(l*sin(f)+.35*l*sin(f*1.7+1.3));transformed.xz-=vec2(.83,.56)*w*w*(.10*a+.42*(1.-min(1.,g*1.6)));transformed.y-=w*w*(.05+.5*(1.-min(1.,g*1.6)))-.03*w*a*sin(f*.6+y*3.);vColor.rgb*=1.+.30*min(1.,w*3.)*a*cos(f);}}
vT=aT*vec4(.002,.002,1.,.001);`;
const GRAIN=/* glsl */`
{float soft=max(fwidth(vT.y),1e-4);int k=int(vT.z+.5);
 if(k==1){float n=sin(vT.y*88.+2.6*sin(vT.x*1.3+vT.y*7.)+1.7*sin(vT.x*3.1)),n2=sin(vT.y*37.+1.9*sin(vT.x*.8));diffuseColor.rgb*=1.-.15*smoothstep(.030,.006,soft)*smoothstep(.35,1.,n)-.10*smoothstep(.07,.015,soft)*smoothstep(.2,1.,n2)+.05*sin(vT.x*2.3+vT.y*5.);}
 else if(k==2){float n=sin(vT.y*70.+1.5*sin(vT.x*5.)),n2=sin(vT.y*29.+vT.x*3.+2.*sin(vT.y*4.));diffuseColor.rgb*=1.-.20*smoothstep(.040,.009,soft)*smoothstep(.1,1.,n)-.13*smoothstep(.09,.02,soft)*smoothstep(0.,1.,n2)+.07*sin(vT.y*6.1+vT.x);}
 else if(k==6){float v=abs(vT.y);diffuseColor.rgb*=1.+.10*step(0.,vT.y)-.05;diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.25,1.2,1.05),diffuseColor.rgb,smoothstep(.04,.04+soft*1.5+.05,v));}
 else if(k==7){/* leaves drawn on a crown: small lit scales, gone from afar */vec2 p=vT.xy*4.6;p.x+=.5*floor(p.y);vec2 c=fract(p)-.5;float l=smoothstep(.52,.12,length(c*vec2(1.,1.25)+vec2(0.,.12)))*smoothstep(.35,.08,soft*4.6);diffuseColor.rgb*=1.+.16*(l-.45)*smoothstep(.35,.08,soft*4.6);}
 else if(k==8){/* the rocks beside the house: beds of stone as on the cliffs, moss with a torn edge on what lies flat, a dark wet foot */vec2 p=vT.xy;float w=.5*sin(p.x*3.1+2.*sin(p.y*5.))+.3*sin(p.x*7.3+p.y*9.+1.5*sin(p.x*2.3))+.2*sin(p.x*15.-p.y*17.),gone=smoothstep(.16,.03,soft);vec3 c=diffuseColor.rgb;float q=(c.g-c.r)/(c.g+c.r+1e-4),m=smoothstep(-.03,.03,q+.10*w);
  float h=p.y*3.6+.45*sin(p.x*1.7)+.16*sin(p.x*4.7+1.),bi=floor(h),bf=h-bi,one=fract(sin(bi*12.99)*437.5);vec3 stone=dot(c,vec3(.45))*mix(vec3(1.10,.74,.45),vec3(1.16,.92,.66),.25+.6*one+.15*w);stone*=1.+gone*(.10*w-.34*(1.-smoothstep(.0,.16,bf))+.12*smoothstep(.72,.95,bf));
  vec3 moss=dot(c,vec3(.55))*mix(vec3(.50,.95,.22),vec3(.78,1.10,.30),.5+.5*w);moss*=1.-.25*gone*smoothstep(.06,.0,q+.10*w);c=mix(stone,moss,m);diffuseColor.rgb=c*mix(vec3(.40,.42,.45),vec3(1.),smoothstep(0.,.10,p.y-(WATERLINE)-.10-.05*w));}}`.replace('WATERLINE',WATER.toFixed(2));
/** `show`: the dithering twin for the change between near and far (fade.ts). */
export function houseMaterial(show?:{value:T.Vector2}){const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 m.onBeforeCompile=s=>{s.uniforms.uWaterNight=WATER_UNIFORMS.uWaterNight;s.uniforms.uWindT=ISLAND_WIND.uWindT;s.uniforms.uWindAmp=ISLAND_WIND.uWindAmp;if(show)s.uniforms.uShow=show;
  s.vertexShader='attribute vec4 aT,aM;uniform vec3 uWaterNight;uniform float uWindT,uWindAmp;varying vec4 vT;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvColor*=vColor;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+MOVE);
  /* it has its own night and its own lamps: the island's night would cool the lamp light to white */s.fragmentShader='#define FI_OWN_NIGHT\nuniform vec3 uWaterNight;varying vec4 vT;\n'+(show?'uniform vec2 uShow;\n':'')+s.fragmentShader.replace('#include <clipping_planes_fragment>',(show?DITHER:'')+'\n#include <clipping_planes_fragment>').replace('#include <color_fragment>','#include <color_fragment>\n'+GRAIN).replace('#include <opaque_fragment>',`{float nk=${DUSK},lk=${LAMP};int k=int(vT.z+.5);
  if(k==3)outgoingLight=mix(diffuseColor.rgb*(.55+.35*vT.w)+outgoingLight*.25,diffuseColor.rgb*(vT.w>.3&&vT.w<.8?.75:1.25),lk);
  else{if(k>=4&&k<8)outgoingLight+=diffuseColor.rgb*.16*(1.-nk);outgoingLight*=mix(vec3(1.),vec3(.66,.70,.92),max(0.,nk-.7)*3.3);/* leaves carry their light below nought: by night they are dark blue-green, warm only right beside a lamp */float gl=vT.w,lf=step(gl,-.005);gl=abs(gl)-.02*lf;outgoingLight*=mix(vec3(1.),vec3(.36,.56,.80),lf*max(0.,nk-.7)*3.3);outgoingLight+=diffuseColor.rgb*vec3(1.,.60,.27)*gl*lk;}}\n#include <opaque_fragment>`);};
 m.customProgramCacheKey=()=>show?'stilt-house-4d':'stilt-house-4';m.name=show?'stilt-house-change':'stilt-house';return m;}
/** What the lanterns and the windows light, once per corner (T.w): no loop over lamps in the picture. In turns. At night the room is the heart of the picture: it glows, and its light falls through the open sides on the terrace, the walk and the straw over them.
 *  Leaves take little of it and carry it below nought (the shader knows them by that). */
export function* lampLight(K:Kit,lamps:readonly V3[]){const n=K.n,[U0,U1,V0,V1]=HOUSE,ramp=(x:number,a:number,b:number)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k);};for(let i=0;i<n;i++){const kind=K.T[i*4+2];if(kind===GLOW)continue;const x=K.pos[i*3],y=K.pos[i*3+1],z=K.pos[i*3+2],nx=K.nor[i*3],ny=K.nor[i*3+1],nz=K.nor[i*3+2],leaf=K.M[i*4+2]===LEAVES||kind===6||kind===7;
  const /* the straw's upper side is out in the night */top=ny>.3&&y>6&&y>roofLine(z)+ridgeLift(x)-.3,inside=!top&&x>U0+.01&&x<U1-.01&&z>V0+.01&&z<V1-.01&&y>L.deck-.02;let s=inside?.74*(1-.05*Math.max(0,y-L.deck-3)):0;
  if(!inside&&!top&&y>-.2&&y<8.4){const face=(a:number)=>ny<-.5?y>6?.9:.05:Math.max(.12,.45*Math.max(0,ny)+.9*Math.max(0,a)),low=y<1?.75:1;/* out of the sunset side, out of the side to the open sea */const a=U0-x,b=V0-z;if(a>-.05&&a<7)s+=.85*Math.exp(-a/2.6)*(1-ramp(Math.abs(z),4.6,7.4))*face(nx)*low;if(b>-.05&&b<7)s+=.7*Math.exp(-b/2.4)*(1-ramp(Math.abs(x+2.2),2.2,4.6))*face(nz)*low;}
  for(const l of lamps){const a=l[0]-x,b=l[1]-y,c=l[2]-z,q=a*a+b*b+c*c;if(q>26)continue;const d=Math.sqrt(q)||1,k=(a*nx+b*ny+c*nz)/d;s+=Math.max(.16,.35+.65*k)*(inside?2.5:1.5)/(1+(leaf?3.2:.75)*q)*(1-q/26);}K.T[i*4+3]=leaf?-Math.min(1.1,s*(inside?1:.55))-.02:Math.min(1.9,s);if(i%6000===5999)yield 'lamps';}}
/** One of the two halves with only its own corners: the house itself, or (`around`) what stands round it. They share nothing. */
export function half(K:Kit,around:boolean):Pick<Kit,'pos'|'nor'|'col'|'T'|'M'|'main'|'fine'|'n'>{const m=around?K.main2:K.main,f=around?K.fine2:K.fine;if(!K.main2.length)return K;const to=new Int32Array(K.n).fill(-1),o={pos:[] as number[],nor:[] as number[],col:[] as number[],T:[] as number[],M:[] as number[],main:[] as number[],fine:[] as number[],n:0};
 /* numbered in the order they were drawn in, not in the order the triangles name them: lod.ts tells by it what is one thing (a sign keeps all its pieces) */for(const l of [m,f])for(const i of l)to[i]=0;
 for(let i=0;i<K.n;i++){if(to[i]<0)continue;to[i]=o.n++;for(let k=0;k<3;k++){o.pos.push(K.pos[i*3+k]);o.nor.push(K.nor[i*3+k]);o.col.push(K.col[i*3+k]);}for(let k=0;k<4;k++){o.T.push(K.T[i*4+k]);o.M.push(K.M[i*4+k]);}}
 const put=(l:number[],q:number[])=>{for(const i of l)q.push(to[i]);};put(m,o.main);put(f,o.fine);return o;}
/** The lists as one geometry, packed (36 bytes a corner). main first, then fine: the draw range leaves the small things out. */
export function pack(K:ReturnType<typeof half>,index?:number[]){const n=K.n,g=new T.BufferGeometry(),i8=(v:number)=>Math.round(Math.max(-1,Math.min(1,v))*127),N=new Int8Array(n*4),C=new Uint8Array(n*4),A=new Int16Array(n*4),M=new Int16Array(n*4);
 for(let i=0;i<n;i++){for(let k=0;k<3;k++){N[i*4+k]=i8(K.nor[i*3+k]);C[i*4+k]=Math.round(Math.sqrt(Math.max(0,Math.min(1,K.col[i*3+k])))*255);}C[i*4+3]=255;
  A[i*4]=(K.T[i*4]%64)*500;A[i*4+1]=(K.T[i*4+1]%64)*500;A[i*4+2]=K.T[i*4+2];A[i*4+3]=K.T[i*4+3]*1000;M[i*4]=K.M[i*4]*1000;M[i*4+1]=(K.M[i*4+1]%31.4159)*1000;M[i*4+2]=K.M[i*4+2];M[i*4+3]=K.M[i*4+3]*1000;}
 g.setAttribute('position',new T.Float32BufferAttribute(K.pos,3));const nn=new T.InterleavedBuffer(N,4);g.setAttribute('normal',new T.InterleavedBufferAttribute(nn,3,0,true));const cc=new T.InterleavedBuffer(C,4);g.setAttribute('color',new T.InterleavedBufferAttribute(cc,3,0,true));
 g.setAttribute('aT',new T.BufferAttribute(A,4));g.setAttribute('aM',new T.BufferAttribute(M,4));const ix=index??K.main.concat(K.fine);g.setIndex(new T.BufferAttribute(n>65535?new Uint32Array(ix):new Uint16Array(ix),1));g.boundingSphere=new T.Sphere(new T.Vector3(.5,4,1),25);return g;}

/** The sheet on the water. aQ = the corner in its tile, size, kind: 0 the halo of a light, 1 the house's shade (aC.x how dark), 3 foam round a post. */
export function waterSheet(lamps:readonly V3[]){const P:number[]=[],Q:number[]=[],C:number[]=[],I:number[]=[];const quad=(p:V3,r:number,kind:number,c:V3)=>{const i=P.length/3;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(...p);Q.push(x,y,r,kind);C.push(...c);}I.push(i,i+2,i+1,i,i+3,i+2);};
 /* the shade and the froth round the posts: ground.ts, seen from every distance */for(const l of lamps){quad(l,/* the room's own are larger: where its light comes from */l[0]>HOUSE[0]&&l[0]<HOUSE[1]&&l[2]>HOUSE[2]&&l[2]<HOUSE[3]?1.25:.8,0,[1,.46,.12]);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aQ',new T.Float32BufferAttribute(Q,4));g.setAttribute('aC',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.boundingSphere=new T.Sphere(new T.Vector3(1,2,0),32);
 const m=comicKeepTargetAlpha(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight,uWaterTime:WATER_UNIFORMS.uWaterTime,/* 0..1, once, when it is first there */uIn:{value:0}},
  vertexShader:/* glsl */`attribute vec4 aQ;attribute vec3 aC;uniform vec3 uWaterNight;varying vec2 vQ;varying vec3 vC;varying vec3 vS;varying float vN;
void main(){/* a halo: the lamps; shade and froth: the evening */vN=aQ.w<.5?${LAMP}:${DUSK};vQ=aQ.xy;vC=aC;vec4 w=modelMatrix*vec4(position,1.);float d=max(distance(cameraPosition,w.xyz),.01);vS=vec3(w.xz,aQ.w);bool off=false;
 if(aQ.w<.5){vec4 mv=viewMatrix*w;mv.xy+=aQ.xy*max(aQ.z,d*.006);mv.xyz*=1.-.35/max(d,1.);gl_Position=projectionMatrix*mv;off=vN<.02;}
 else{if(aQ.w>2.5)w.xz+=aQ.xy*aQ.z;
  vec4 mv=viewMatrix*w;mv.xyz*=1.-min(.06,.12/max(d,1.));gl_Position=projectionMatrix*mv;}if(off)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader:/* glsl */`uniform float uWaterTime,uIn;varying vec2 vQ;varying vec3 vC;varying vec3 vS;varying float vN;
void main(){float a=0.;vec3 c=vec3(1.);float t=uWaterTime;
 if(vS.z<.5){float r=length(vQ);if(r>=1.)discard;float s=1.-r,core=pow(s,6.);a=min(1.,.42*s*s*s+1.5*core)*vN;c=mix(vC,vec3(1.,.86,.58),min(1.,core*1.6));}
 else if(vS.z<1.5){float w=.13*sin(vS.x*2.7+t*1.2+sin(vS.y*1.9))+.10*sin(vS.y*3.9-t*1.5+vS.x);a=smoothstep(.10,.62,vC.x+w*step(.01,vC.x))*mix(.36,.26,vN);c=vec3(.004,.10,.17);}
 else{float r=length(vQ),q=atan(vQ.y,vQ.x),e=.62+.10*sin(q*3.+t*1.7+vC.x)+.08*sin(q*5.-t*1.3+vC.x);a=smoothstep(e+.16,e,r)*(.55+.25*sin(t*1.9+vC.x))*(1.-.45*vN);c=vec3(.93,1.,1.);}
 a*=uIn;if(a<.004)discard;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`}));m.blendSrc=T.OneFactor;m.name='stilt-water';return {g,m};}

/** The fish of fish.ts in one draw: one body, each fish with its own height, colours and place. */
const COATS:readonly (readonly [string,string,string,number])[]=[['#e0623a','#f49a62','#ee5f78',1],['#e2b51c','#ffd84a','#f0a912',1.75],['#24459a','#3f7be0','#f3cf2c',1.75],['#b84a40','#f0907c','#ffd9c4',1.05],['#e2662c','#fff3e2','#f58a40',1.1],['#2f9fb0','#bff0ea','#ffb84a',1.2]];
export function fishMesh(shoal:Shoal){const src=reefFishModel('anthias').geometry,g=new T.InstancedBufferGeometry(),p=src.getAttribute('position'),c=src.getAttribute('color'),fin=new T.Color('#e86a7a'),top=new T.Color('#e0623a'),belly=new T.Color('#f6b48c'),R:number[]=[];
 for(let i=0;i<p.count;i++){const d=(q:T.Color)=>Math.abs(c.getX(i)-q.r)+Math.abs(c.getY(i)-q.g)+Math.abs(c.getZ(i)-q.b);R.push(c.getX(i)<.1?4:d(fin)<.02?2:d(top)<.02?0:d(belly)<.02?3:1);}g.setAttribute('position',p.clone());g.setAttribute('aPart',new T.Float32BufferAttribute(R,1));src.dispose();
 const at=new T.InstancedBufferAttribute(new Float32Array(COUNT*4),4),how=new T.InstancedBufferAttribute(new Float32Array(COUNT*3),3),cols=[0,1,2].map(()=>new Float32Array(COUNT*3)),col=new T.Color();at.setUsage(T.DynamicDrawUsage);how.setUsage(T.DynamicDrawUsage);
 for(let i=0;i<COUNT;i++){const k=shoal.kind(i),coat=COATS[k===0?i%6===5?3:0:k===1?[1,2,4,5,1,2,4,5,2][i-FISH.school]:[2,1,5,4][i%4]];for(let j=0;j<3;j++){col.set(coat[j] as string);cols[j].set([col.r,col.g,col.b],i*3);}how.setXYZ(i,shoal.size[i],coat[3],0);}
 g.setAttribute('iAt',at);g.setAttribute('iHow',how);['iTop','iSide','iFin'].forEach((n,j)=>g.setAttribute(n,new T.InstancedBufferAttribute(cols[j],3)));g.instanceCount=COUNT;g.boundingSphere=new T.Sphere(new T.Vector3(0,-1.5,0),24);
 const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight},vertexShader:/* glsl */`attribute float aPart;attribute vec4 iAt;attribute vec3 iHow,iTop,iSide,iFin;varying vec3 vC;varying float vL;
void main(){vec3 q=position*iHow.x;q.y*=iHow.y;float b=smoothstep(-.1,.5,position.x);q.z+=.11*iHow.x*sin(iHow.z-position.x*4.5)*b;float c=cos(iAt.w),s=sin(iAt.w);vec3 w=iAt.xyz+vec3(-c*q.x-s*q.z,q.y,-s*q.x+c*q.z);vC=aPart<.5?iTop:aPart<1.5?iSide:aPart<2.5?iFin:aPart<3.5?mix(iSide,vec3(1.),.45):vec3(.02,.03,.05);vL=.80+.46*smoothstep(-.12,.14,position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);}`,
  fragmentShader:/* glsl */`uniform vec3 uWaterNight;varying vec3 vC;varying float vL;void main(){float n=${DUSK};vec3 c=vC*vL*mix(vec3(1.05,1.12,1.15),vec3(.34,.40,.58),n);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`});m.name='stilt-fish';
 return {g,m,place(){for(let i=0;i<COUNT;i++){at.setXYZW(i,shoal.x[i],shoal.y[i],shoal.z[i],shoal.yaw[i]);how.setZ(i,shoal.beat[i]);}at.needsUpdate=how.needsUpdate=true;}};}

/** The light that falls through the gaps between the boards, on the sand: the shade of the floors with bright lines in it. In the opaque pass, before the sea is drawn over it. Lies on the bed (bed.ts) and sinks with it. */
export function stripes(){const P:number[]=[],S:number[]=[],A:number[]=[],I:number[]=[],nx=26,nz=20,u0=-17,v0=-13,q=1.5;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const u=u0+i*q,v=v0+j*q,d=depthAt(u,v),h=drawn(d);let s=0;for(const [a,c] of [[0,0],[.45,.45],[-.45,.45],[.45,-.45],[-.45,-.45]])s+=sunAt([u+a,WATER-h+.1,v+c],.2)?0:.2;P.push(u,WATER-h+.07,v);S.push(d-h);A.push(i===0||j===0||i===nx||j===nz?0:s);}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;if(A[a]+A[a+1]+A[a+nx+1]+A[a+nx+2]>.05)I.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aSink',new T.Float32BufferAttribute(S,1));g.setAttribute('aShade',new T.Float32BufferAttribute(A,1));g.setIndex(I);g.computeBoundingSphere();
 const m=comicKeepTargetAlpha(new T.ShaderMaterial({depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight,uWaterTime:WATER_UNIFORMS.uWaterTime},vertexShader:/* glsl */`attribute float aSink,aShade;varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);w.y-=aSink*(1.-smoothstep(1.4,8.,cameraPosition.y-(${f(WATER)})));vP=vec3(w.xz,aShade);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:/* glsl */`uniform vec3 uWaterNight;uniform float uWaterTime;varying vec3 vP;void main(){float n=${DUSK},t=uWaterTime,x=vP.x+.09*sin(vP.y*2.1+t*.9)+.05*sin(vP.y*4.7-t*1.4),w=fwidth(x)*3.,l=abs(fract(x/.62)-.5)*2.,line=smoothstep(.80-w,.93+w,l)*smoothstep(.5,.1,w)*(.65+.35*sin(vP.y*1.7+floor(x/.62)*2.3+t*.4)),k=smoothstep(.15,.75,vP.z);
  float shade=k*.40*(1.-line)*(1.-.5*n),lit=k*line*.50*(1.-.72*n);vec3 c=(vec3(.01,.12,.20)*shade+mix(vec3(1.,.98,.80),vec3(1.,.66,.30),n)*lit)/max(shade+lit,.001);float a=shade+lit;if(a<.004)discard;gl_FragColor=vec4(c,a);
#include <colorspace_fragment>
}`}));m.name='stilt-stripes';return {g,m};}

