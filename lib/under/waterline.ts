/**
 * The glass of the lens while it goes through the water (Dec 27 2026; owner: "seamless from swimming to diving", "a waterline camera ... water draining
 * off the lens"). Three things over the finished picture, each only for as long as it is there:
 *   the line     one edge that slaps along the glass: over it the island's picture, under it the sea's, never a mixture of the two. Close by the lens the
 *                top of the water is clear, along it and further off it is not, as water is
 *   the bubbles  what the lens takes down with it: thick under the line, risen and gone within a second
 *   the drops    coming up, the water runs off the glass: a film that lets go from the top down, then beads that hang and a few that run. They turn the
 *                picture behind them over, leave the middle free (you steer there) and are gone in about a second
 * Less motion: no line runs, one picture fades into the other, and a few drops at the rim fade away without running.
 */
import * as T from 'three';
import {DIP} from './isleSeam';
/** s: the last bubble is gone, the last drop is gone. */
export const LASTS={bubbles:1.05,drops:1.15,/** the film */film:.45} as const;
const VERT='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
/* `y`: the height of the middle of the glass over the water, how it goes up to the right and to the top (m); the last = metres across.
   `w`: the lens over the water (m), how clear its top is, how far off the glass is, how high the waves on the line.
   `m`: 0 the line (`k` > 0: what stands under it is a wave's own water, that thick), 1 one picture faded over the other (`k`), 2 the film that runs off (`k` = s since the glass came out; `w.y` = how many streaks),
   3 the line, but what lies under it is on the canvas and what lies over it is the kept picture. */
const FULL=/* glsl */`uniform sampler2D s;uniform vec4 y,w;uniform float t,m,k;uniform vec3 c,d;varying vec2 v;
vec3 at(vec2 p){return texture2D(s,clamp(p,.002,.998)).rgb;}
/* how far it may bend: at the lower edge there is nothing further down to show (it smeared its last row into stripes) */
float foot(){return smoothstep(0.,.11,v.y);}
float wave(float x){float i=floor(x),f=x-i;return mix(fract(sin(i*91.7)*43.31),fract(sin((i+1.)*91.7)*43.31),f*f*(3.-2.*f))*2.-1.;}
void main(){if(m>.5&&m<1.5){gl_FragColor=vec4(at(v),k);return;}
 vec2 q=v*2.-1.,up=normalize(vec2(y.y/y.w*2.,y.z)+1e-5);bool z=m>2.5;float x=q.x*y.w*up.y-q.y*.94*up.x/* along the line, however it lies */,g=y.x+y.y*q.x+y.z*q.y,A1=x*3.4+t*4.1,A2=x*8.1-t*6.3,h=g+w.w*(.030*sin(A1)+.017*sin(A2)+.006*sin(x*21.+t*10.));
 if(m>1.5&&!z){/* the film: a sheet that lets go from the top down, its edge in tongues, and the streaks it leaves for a moment; each bends the picture sideways, as a round rod of water does. Up and down it hardly moves it: a wavy horizon looks like a fault, not like water. Least in the middle */
  float a=v.x*w.y,n=.55*wave(a*6.+k*2.)+.45*wave(a*15.+5.-k*3.),p=v.y-(1.20-k*3.4+.085*n),e=smoothstep(.012,-.030,p),l=exp(-(p+.016)*(p+.016)*2600.)*(.35+.65*smoothstep(.2,-.6,n))/* its light sits in the tongues that hang down */,j=a*8.,i=floor(j),r0=fract(sin(i*91.7)*43.31),r1=fract(sin(i*37.3+2.)*71.7),
   x0=(j-i-.5-.24*(r0-.5)-.05*sin(v.y*8.+i*3.+k*4.))/mix(.10,.24,r1),b=(1.-smoothstep(.62,1.,abs(x0)))*step(.3,r0)*smoothstep(-.02,.06,p)*smoothstep(mix(.25,1.,r1),.02,p),f=smoothstep(-.01,.05,h)*(1.-smoothstep(.30,.44,k))*mix(.40,1.,smoothstep(.1,.9,length(q*vec2(.9,.7)))),A=max(max(e*.85,l),b)*f;if(A<.01)discard;
  vec3 r=at(v+f*(vec2(-.030*x0*b,.008*b)+e*vec2(.007*wave(a*8.+v.y*5.),.009+.005*wave(a*4.+v.y*3.+3.))+l*vec2(0.,.014)));gl_FragColor=vec4(r*(1.-.10*b*smoothstep(.2,1.,x0)-.05*e*f)+c*f*(.045*e+.09*l+.14*b*smoothstep(-.35,-.75,x0)),1.)/* whole, never half: half a picture beside itself is a ghost */;return;}
 /* the edge is thick where the water climbs the glass and thin where it falls: an even band looked drawn */float E=.009+.021*smoothstep(-.9,1.2,.62*cos(A2)-cos(A1));
 if(h>E){if(z){gl_FragColor=vec4(at(v),1.);return;}/* over the line: the island. What is under the water shows through its top where one looks down into it, not where one looks along it */float a=(w.x-g)/w.z,e=a>0.?w.x/a:1e3,u=w.x>0.&&a>0.?w.y*smoothstep(.12,.55,a)*(1.-smoothstep(3.,10.,e)):0.;if(u<.004)discard;
  vec2 p=vec2(q.x*y.w*e/w.z*.5,e);gl_FragColor=vec4(at(v+min(.9/e,.45)*.018*vec2(sin(p.y*7.3+t*2.3+sin(p.x*5.1)),sin(p.x*6.7-t*1.9+p.y*3.))),u);return;}
 if(h>0.){/* the edge: water climbs the glass a little, and the light comes through it */float l=h/E,j=smoothstep(.78,1.,l);vec3 o=mix(at(v-up*(.020+.030*(1.-l))*foot()),c,.80*smoothstep(.05,.80,l));gl_FragColor=z?vec4(mix(o,at(v),j),1.):vec4(o,1.-j);return;}
 /* under it the sea, pressed together towards the edge, and a dark seam */float b=-h,j=.62*exp(-b*30.)*smoothstep(-.004,.016,b);if(z){gl_FragColor=vec4(d,j);return;}vec3 o=mix(at(v-up*.050*exp(-b*11.)*foot()),d,j);
 if(k>0.){/* a wave over the lens: light where its top is near, deeper below, and the light comes through it in soft shafts */float n=sin(x*5.+b*3.-t*5.)*.5+sin(x*11.-b*2.+t*7.)*.3,e=smoothstep(0.,.80,b);o=mix(o,mix(c,d*1.35,e)*(1.+.13*n*(1.-.5*e)),k*smoothstep(.01,.30,b));}
 gl_FragColor=vec4(o,1.);}`;
/* Bubbles (`k.y` 0), drops (1) and drops that do not run (2), one square each, from one row of dice. `k.x` = s since the line came onto the glass, `k.z` = the picture's width over its height, `k.w` = how many of them count (0..1). */
const BEADS=/* glsl */`attribute vec4 a;uniform vec4 y,k;varying vec2 u,o;varying vec4 e;
void main(){u=position.xy;float g=k.x,n=0.,X,Y,S;vec2 z=vec2(1.);e=vec4(0.);
 if(k.y<.5){float b=.36*a.x,q=g-b,l=.24+.50*a.w,f=q/l;S=mix(.010,.066,a.z*a.z*a.z);X=fract(a.y*7.13+a.w*3.7)*2.2-1.1;Y=-1.08+b*6.3-.42*a.y*a.y+1.35*(1.-exp(-3.8*max(q,0.)))+(.35+4.*S)*q;X+=.02*sin(q*13.+a.y*40.);
  float h=y.x+y.y*X+y.z*Y;n=q>0.&&f<1.?smoothstep(0.,.10,f)*(1.-f*f)*smoothstep(-.012,-.05,h):0.;S*=.75+.35*f;e=vec4(n,a.z*a.z*a.z,0.,0.);}
 else{float r=a.w>.60&&k.y<1.5?1.:0.,q=g-.10-.22*a.x,l=.45+.40*a.y,f=q/l,c=a.x*6.2832,j=.66+.46*a.y;X=cos(c)*j*1.02;Y=sin(c)*j;/* what runs down keeps to the sides: you and where you steer are in the middle */X=mix(X,(X<0.?-1.:1.)*(.44+.54*abs(X)),r);S=mix(.020,.062,a.z*a.z);float p=max(q,0.),d=r*(1.2*p*p+.05*sin(p*17.+c)*p)*(.6+a.z);Y-=d;X+=r*.02*sin(p*9.+c);
  float h=y.x+y.y*X+y.z*Y;n=q>0.&&f<1.?smoothstep(0.,.12,f)*(1.-smoothstep(.55,1.,f))*smoothstep(.0,.05,h):0.;S*=1.-.35*max(f,0.);z=vec2(1.,1.12+r*1.6*min(1.,p*3.));e=vec4(n,1.,r*min(1.,p*3.),z.y);o=vec2(X,Y)*.5+.5;}
 u.y*=z.y;gl_Position=n<=.003||a.w*.999>k.w?vec4(2.,2.,2.,1.):vec4(X+position.x*S/k.z,Y+(position.y*z.y+(z.y-1.)*step(.5,k.y)*.55)*S,0.,1.);}`;
const BEAD=/* glsl */`uniform sampler2D s;uniform vec4 k;uniform vec3 c;varying vec2 u,o;varying vec4 e;
void main(){if(k.y<.5){float r=length(u);if(r>1.)discard;float i=smoothstep(.50,.90,r)*smoothstep(1.,.90,r),h=smoothstep(.36,.10,length(u-vec2(-.34,.40)));/* the small ones are froth, the large ones skins with light on them */gl_FragColor=vec4(min(c*(.95+.35*h),1.),e.x*mix(.78*smoothstep(1.,.55,r),.12+.72*i*(.62+.38*u.y)+.85*h,smoothstep(.02,.16,e.y)));return;}
 /* a drop: round below, drawn out above where it runs */float t=max(0.,u.y+(e.w-1.)*.55)/max(.4,e.w*1.35);vec2 p=vec2(u.x/(1.-.62*t*e.z),u.y+(e.w-1.)*.55);if(p.y>0.)p.y/=1.+e.z*1.5;float r=length(p);if(r>1.)discard;
 vec3 q=texture2D(s,clamp(o-p*vec2(.16/k.z*.6,.17)*(.35+.65*r*r),.002,.998)).rgb;float i=smoothstep(.55,1.,r);gl_FragColor=vec4(q*(1.-.20*i*(.5+.5*p.y))+c*(.34*i*max(0.,-p.y)+.75*smoothstep(.30,.08,length(p-vec2(-.34,.42)))),e.x*smoothstep(1.,.80,r)*.96);}`;
const MOST=120;
/** How the glass stands to the water: the lens's height, and the y parts of ahead, right and up; half the picture's width and height at 1 m. */
export type Pane={y:number;f:number;r:number;u:number;tx:number;ty:number};
export function createWaterline(renderer:T.WebGLRenderer,plain:(s:T.Object3D,c:T.Camera)=>void,calm:boolean){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),u={s:{value:null as T.Texture|null},y:{value:new T.Vector4()},w:{value:new T.Vector4()},t:{value:0},m:{value:0},k:{value:0},c:{value:new T.Color()},d:{value:new T.Color()}},b={s:u.s,y:u.y,c:u.c,k:{value:new T.Vector4()}};
 const flat={depthTest:false,depthWrite:false,transparent:true,toneMapped:false} as const,pane=new T.ShaderMaterial({...flat,uniforms:u,vertexShader:VERT,fragmentShader:FULL}),skin=new T.ShaderMaterial({...flat,uniforms:b,vertexShader:BEADS,fragmentShader:BEAD});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),pane),many=new T.InstancedBufferGeometry();{const p=quad.geometry;many.setIndex(p.getIndex());many.setAttribute('position',p.getAttribute('position'));/* no two neighbours alike, and the same every time */const a=new Float32Array(MOST*4);for(let i=0;i<MOST*4;i++)a[i]=(((i%4)+1)*.7548776662+Math.floor(i/4)*[.6180339887,.7548776662,.5698402910,.8191725134][i%4])%1;many.setAttribute('a',new T.InstancedBufferAttribute(a,4));}
 const beads=new T.Mesh(many,skin);for(const o of [quad,beads]){o.frustumCulled=false;scene.add(o);}beads.renderOrder=1;
 let shot:T.FramebufferTexture|null=null,left=0;const zero=new T.Vector2();
 const draw=()=>{const tone=renderer.toneMapping,auto=renderer.autoClear;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=false;renderer.setRenderTarget(null);try{plain(scene,camera);}finally{renderer.toneMapping=tone;renderer.autoClear=auto;}};
 const stand=(g:Pane)=>{const d=DIP.glass;u.y.value.set(g.y+g.f*d,g.r*g.tx*d,g.u*g.ty*d,g.tx*d*2);};
 const row=(kind:0|1|2,age:number,g:Pane,n:number)=>{many.instanceCount=kind?34:MOST;b.k.value.set(age,kind,g.tx/g.ty,n);beads.visible=true;};
 return{scene,camera,/** The light in white water at this hour (linear). */froth:new T.Color('#f4ffff'),
  /** What is on the canvas now, kept to lay over or to look through. */
  copy(){left=0;/* somebody else's picture lies there now */const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;if(!shot||shot.image.width!==W||shot.image.height!==H){shot?.dispose();shot=new T.FramebufferTexture(W,H);shot.minFilter=shot.magFilter=T.LinearFilter;}u.s.value=shot;renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(shot,zero);},
  /** The colour of the light just under the top of the water, and of the water itself. */
  tint(light:{x:number;y:number;z:number},deep:{x:number;y:number;z:number}){const w=.36*Math.min(1,.26+2.4*(.21*light.x+.72*light.y+.07*light.z))/* froth is only as white as its hour: at night it glared */;u.c.value.setRGB(light.x*.55+w,light.y*.55+w,light.z*.55+w);this.froth.copy(u.c.value);u.c.value.convertLinearToSRGB();u.d.value.setRGB(deep.x*.55,deep.y*.55,deep.z*.55).convertLinearToSRGB();},
  /** The kept picture of the sea over the island's, below the line; `clear` = how far one sees through the top, `fade` >= 0: less motion, one picture over the other. `age` = s since the line came: its bubbles (< 0: none). */
  line(g:Pane,clear:number,time:number,rough:number,fade=-1,age=-1){stand(g);u.w.value.set(g.y,clear,DIP.glass,rough);u.t.value=time;u.m.value=fade>=0?1:0;u.k.value=fade;quad.visible=true;if(age>=0&&age<LASTS.bubbles)row(0,age,g,1);else beads.visible=false;draw();},
  /** A wave runs up the glass and off it again (home from the surf, lib/surf/islandRoom.ts): under its edge stands its own water, `thick` 0..1, not the picture of another place. `age` = s since it came: its bubbles. */
  wash(g:Pane,thick:number,time:number,age:number){this.copy();stand(g);u.w.value.set(g.y,0,DIP.glass,1.5);u.t.value=time;u.m.value=0;u.k.value=Math.max(.001,thick);quad.visible=true;if(age>=0&&age<LASTS.bubbles)row(0,age,g,1);else beads.visible=false;draw();},
  /** The line led over the glass by hand (the duck dive, lib/surf/duckGlass.ts): the lens has changed sides in one step, on the canvas is what it sees now from under the water, and over the line stands the picture kept from before. (Coming up it is the other way round: that is `line`.) */
  cross(g:Pane,time:number,age:number){stand(g);u.w.value.set(g.y,0,DIP.glass,1);u.t.value=time;u.m.value=3;u.k.value=-1;quad.visible=true;if(age>=0&&age<LASTS.bubbles)row(0,age,g,1);else beads.visible=false;draw();},
  /** Under water: the bubbles you took down. */
  bubbles(g:Pane,age:number){stand(g);quad.visible=false;row(0,age,g,1);draw();},
  /** Out of the water: the film and the drops, over the picture just drawn. The film needs that very picture; in the drops one is good for three (they show it small and upside down). */
  drain(g:Pane,age:number,time:number){if(age<LASTS.film||!shot||--left<=0){this.copy();left=3;}stand(g);u.w.value.set(g.y,.45+g.tx/g.ty*1.2,DIP.glass,1);u.t.value=time;u.m.value=2;u.k.value=age;quad.visible=!calm&&age<LASTS.film;row(calm?2:1,age,g,calm?.6:1);draw();},
  /** Nothing of it is needed for now. */
  rest(){shot?.dispose();shot=null;u.s.value=null;},
  /** Both programs, used once for two points of a picture; `s` = something to look through. */
  practise(s:T.Texture){u.s.value=s;quad.visible=beads.visible=true;many.instanceCount=1;draw();u.s.value=shot;},
  materials:[pane,skin] as const,
  dispose(){shot?.dispose();pane.dispose();skin.dispose();quad.geometry.dispose();many.dispose();}};}
export type Waterline=ReturnType<typeof createWaterline>;
/** One pair of programs for a renderer: a guest that draws with it takes them from here (the surf's room leaves them for the ride). */
export const GLASS=new WeakMap<object,Waterline>();
