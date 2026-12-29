/**
 * The water round the board: what makes it lie IN the sea. One mesh, one draw, no allocation.
 *
 * A small net of points is laid on the real surface under and round the board (waveAt, so it follows the curve of the wall at nose, middle
 * and tail). Beside the rails the net is lifted to the board's own underside: there is never a gap to look through. On it: a soft contact
 * shade, laced foam along both rails that thickens towards the tail and boils behind the fins, a small bow wave, rings when you sit still.
 * Two thin sheets of spray stand on the same mesh, one on each rail, as high as you are fast and leaning; a third peels off the hand that
 * drags in the wall of the tunnel, with the white line it cuts.
 */
import * as T from 'three';
import type {HandTouch} from './rideHand';
import {BOARD,DECK} from './ridePose';
import type {RideSim} from './rideSim';
import {waterSpeedAt,waveAt,wavePoint,type WaveSpec} from './waveShape';

const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
/** Metres forward of the middle, nose to far behind the tail; and out from the rail (negative = under the board). */
const ROWS=[1.5,1.2,1.02,.86,.66,.42,.16,-.1,-.36,-.62,-.84,-1.02,-1.24,-1.55,-1.95,-2.45,-3.1],OUT=[-.2,-.05,.05,.17,.4,.85],COLS=OUT.length*2;
const RAIL=[.62,.44,.24,.02,-.2,-.42,-.64,-.84,-1.02,-1.2],UP=4,LINE=9;
const FLOOR=ROWS.length*COLS,SHEET=RAIL.length*UP,HAND=FLOOR+2*SHEET,SHADES=3,RINGS=6,BLOBS=SHADES+RINGS+1,FLAT=HAND+LINE*5,COUNT=FLAT+BLOBS*4;
const L=BOARD.length,outline=(a:number)=>{const u=clamp(a/L+.5,.02,1);return Math.pow(clamp(Math.sin(Math.PI*Math.pow(u*.93+.07,.86)),0,1),.52)*BOARD.width/2;};
const rocker=(a:number)=>{const u=a/L+.5;return .17*Math.pow(clamp((u-.55)/.45,0,1),2.2)+.05*Math.pow(clamp((.25-u)/.25,0,1),2);};

const VERT=`attribute vec3 k;attribute float up;varying vec3 q;varying float u;void main(){q=k;u=up;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;/* the wake lies on the true surface, the drawn water is a coarser net: behind the tail its depth comes a little nearer, or the net cuts holes into it */if(abs(up)<.001&&k.x<-.9){v.z+=min(.45*smoothstep(-.9,-1.3,k.x),-v.z*.15);vec4 n=projectionMatrix*v;gl_Position.z=n.z/n.w*gl_Position.w;}}`;
const FRAG=`varying vec3 q;varying float u;uniform vec3 foam,shade,sun,deep;uniform sampler2D tex;uniform float narrow,run,time,speed,carve,still,side,stall,show,hand,afloat,bank;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 h2(vec2 p){return vec2(h(p),h(p+17.3));}
/** Froth: round holes of three sizes, from the foam's own picture (cells worked out here had straight sides: paving stones close by). The thicker, the fewer holes. */
float lace(vec2 p,float thick){vec2 u=p/5.;vec4 A=texture2D(tex,u+time*.006),B=texture2D(tex,vec2(u.x*1.7-u.y*1.9,u.x*1.9+u.y*1.7)+.4-time*.009);float hole=A.b*.55+B.b*.45,T_=.40+.85*thick;return 1.-smoothstep(T_-.16,T_+.14,hole);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
/** Torn streaks along the flow: water that was cut, no cells to recognise. */
float streak(vec2 p){return smoothstep(.34,.80,vn(p)*.6+vn(p*vec2(2.1,2.7)+9.)*.4);}
void main(){float a=q.x,out_=q.y,sd=abs(q.y)-abs(q.z),s=sign(out_),white=0.,dark=0.,on=u<-.5?1.:show;vec3 c;
 if(u<-.5){// lying by itself on the water: the soft shadow on the reef (u -1; x, y across it, z strength), a small ring round a leg (u -2; z strength + whole seconds of its age)
  float r=length(q.xy);c=foam;if(u>-1.5)dark=.46*q.z*(1.-smoothstep(.1,1.,r+.10*sin(q.x*7.+time*1.4)*sin(q.y*6.-time*1.1)));
  else if(u<-2.5){// foam where somebody fell in: torn, opening, thin at its edge
   vec4 A=texture2D(tex,q.xy*.21+time*.004),B=texture2D(tex,vec2(q.x*.52-q.y*.22,q.y*.52+q.x*.22)+(A.xy-.5)*.10-time*.007),C=texture2D(tex,vec2(q.y*1.3,-q.x*1.3)+(B.xy-.5)*.12);
   float hh=A.b*.42+B.b*.36+C.b*.22,web=A.a*.30+B.a*.42+C.a*.28,d=(1.-r*r)*.80*(.35+.65*q.z)+(hh-.5)*1.5+(web-.45)*.95-.50;white=smoothstep(-.02,.12,d)*min(1.,q.z*2.)*(1.-smoothstep(.75,1.,r));
   c=mix(mix(shade,foam,.25),foam,smoothstep(.30,.62,hh+(B.y-.5)*.5+.12*d));on=1.;}
  else{float age=fract(q.z),k=floor(q.z)*.01,w=.07+.07*age,a0=atan(q.y,q.x),e=r+.03*sin(a0*3.+time)+.02*sin(a0*5.-time*1.7);white=k*(.75*(1.-smoothstep(0.,w,abs(e-.26)))+.6*(1.-age)*smoothstep(0.,.2,age)*(1.-smoothstep(0.,w,abs(e-.3-.6*age))));}
 }else if(u>1.5){// the hand: a white line cut in the wall (q.y across), and the thin sheet that peels off it (u = 3 .. 4)
  float back=q.x,sheet=step(2.5,u),y_=sheet>.5?u-3.:abs(q.y);vec4 A=texture2D(tex,vec2(back*.34-run*.5,(sheet>.5?.4+.30*y_:.12*q.y))+.31),B=texture2D(tex,vec2(back*.9-run*1.3,(sheet>.5?.7+.6*y_-time*.3:.3*q.y))+(A.xy-.5)*.1);on=hand;
  /* torn spray at the wall where the hand cuts it, gone an arm's length behind: as a long thin line it hung in the air past the head (owner, Dec 29 2026) */
  float d=(1.-back*1.1)*.95+(A.b-.5)*.9+(B.b-.5)*.8+(B.a-.45)*.4-y_*(sheet>.5?1.05:.85)-.22;white=smoothstep(-.02,.30,d)*(1.-smoothstep(.55,.95,back))*(1.-smoothstep(.70,1.,y_))*smoothstep(0.,.06,back+.03)*.92;c=mix(mix(shade,foam,.5),foam,smoothstep(.35,.7,A.b*.5+B.b*.5));}
 else if(u<.001){// lying on the water: the wake. Nothing at the nose; it begins where the rail goes in, thickens towards the tail, boils behind the fins and runs out in threads and islands. The rail that bites throws most of it
  float b=max(0.,-.90-a),k=clamp((.50-a)/1.40,0.,1.),go=smoothstep(.04,.3,speed),load=clamp(.42+.58*s*side*max(carve,0.)+.40*s*bank,0.,1.);vec2 p=vec2(a+run,out_);/* it stays on the water it was made of */
  vec4 A=texture2D(tex,p*vec2(.62,.95)+.13),B=texture2D(tex,vec2(p.x*1.55-p.y*1.35,p.x*1.35+p.y*1.75)+(A.xy-.5)*.14);float hh=A.b*.55+B.b*.45,web=A.a*.5+B.a*.5;
  float wide=(.015+.20*k*k*(.45+.55*speed))*mix(.35,1.35,load)*(.55+.9*A.b),rail=(1.-smoothstep(wide*.25,wide+.02,abs(sd)))*smoothstep(.02,.30,k)*mix(.55,1.05,k)*smoothstep(-1.15,-.95,a);
  float o=abs(out_),half_=(.17+.24*sqrt(b)+.10*stall)*narrow,tail=smoothstep(-.74,-1.0,a)*(1.-smoothstep(half_*.45,half_*1.25,o))*mix(1.05,.10,smoothstep(.15,2.1,b)),arm=smoothstep(-.80,-1.05,a)*(1.-smoothstep(.02,.10+.05*b,abs(o-.20-.20*b*narrow)))*mix(.85,.0,smoothstep(.2,2.0,b))*mix(.5,1.,load);
  float dens=max(rail,max(tail,arm))*go,d=dens*1.22+(hh-.5)*mix(1.05,.70,dens)+(web-.45)*.42-.56,film=.30*smoothstep(-.34,.10,d)*smoothstep(.02,.25,dens);white=max(film,smoothstep(-.02,.15+.12*min(b,1.),d)*smoothstep(.02,.12,dens));
  // sitting: quiet rings
  float ring=smoothstep(.75,1.,sin(max(0.,sd)*24.-time*3.2))*exp(-max(0.,sd)*3.4)*still*.3*smoothstep(-1.2,-.7,a)*smoothstep(1.2,.6,a);white=clamp(max(white*.96,ring),0.,1.);
  dark=mix(.30,.5,afloat)*exp(-length(vec2(max(0.,sd),max(0.,-.96-a)*.8+max(0.,a-.9)))*mix(15.,5.5,afloat))*smoothstep(1.1,.45,a)*smoothstep(-1.75,-1.1,a);/* round behind the tail too: a strip as wide as the tail had two straight sides */{/* waiting and paddling the deck is dry: nothing is drawn where the board lies */float in_=1.-afloat*(1.-smoothstep(-.03,.015,sd))*smoothstep(-1.10,-1.02,a)*smoothstep(1.10,1.02,a);dark*=in_;white*=in_;}
  float l=.10+1.05*hh+.55*((A.x-.5)-(A.y-.5))+.35*((B.x-.5)-(B.y-.5))+.10*smoothstep(0.,.5,d);c=mix(mix(shade,deep,.22),mix(shade,foam,.52),smoothstep(.26,.52,l));c=mix(c,foam,smoothstep(.46,.78,l));
 }else{// a sheet of water standing on the rail, torn at its top
  float t=u;vec4 A=texture2D(tex,vec2(a*.42+run*.12,t*.16-time*.05)),B=texture2D(tex,vec2(a*1.15+run*.33,t*.42-time*.12)+(A.xy-.5)*.1);float hh=A.b*.5+B.b*.5,web=A.a*.45+B.a*.55;
  // whole at the rail, torn into fingers above it, and gone before the tail: there the sheet would end in one flat corner
  float end_=smoothstep(-1.0,-.30,a+.30*(hh-.5))*smoothstep(.60,.05,a+.30*(web-.5));white=smoothstep(-.04,.38,(hh-.5)*1.3+(web-.45)*.7+.52*end_-.62*t+.06)*end_*end_*(1.-smoothstep(.45,.95,t+.25*(hh-.5)))*smoothstep(-.02,.10,t)*.90;float glass=(1.-smoothstep(.08,.60,t+.35*(hh-.5)))*(1.-.65*max(0.,s*side)*carve);white*=mix(1.,.50,glass);c=mix(mix(foam,mix(shade,sun,.55),.20+.35*t),mix(shade,sun,.30),.7*glass);}
 white*=on;dark*=on;float A=white+dark*(1.-white);if(A<.01)discard;gl_FragColor=vec4((c*white+deep*dark*(1.-white))/A,A);
 #include <colorspace_fragment>
}`;

type Water={foam:T.Color;shade:T.Color;sun:T.Color};
export function createWash(water:Water,tex:T.Texture/** the foam's picture */){
 const pos=new Float32Array(COUNT*3),k=new Float32Array(COUNT*3),up=new Float32Array(COUNT),index:number[]=[];
 const colOut=(r:number,c:number)=>{const right=c>=OUT.length,i=right?c-OUT.length:OUT.length-1-c,hw=outline(clamp(ROWS[r],-L/2,L/2-.02)),o=Math.max(.01,hw+OUT[i]*(OUT[i]<0?hw/.28:1));return right?o:-o;};
 for(let r=0;r<ROWS.length;r++)for(let c=0;c<COLS;c++){const i=(r*COLS+c)*3;k[i]=ROWS[r];k[i+1]=colOut(r,c);k[i+2]=outline(clamp(ROWS[r],-L/2,L/2-.02));if(r&&c){const a=r*COLS+c;index.push(a-COLS-1,a-1,a-COLS,a-COLS,a-1,a);}}
 for(let s=0;s<2;s++)for(let r=0;r<RAIL.length;r++)for(let h=0;h<UP;h++){const v=FLOOR+s*SHEET+r*UP+h,i=v*3;k[i]=RAIL[r];k[i+1]=(s?1:-1)*outline(Math.max(RAIL[r],-L/2+.02));k[i+2]=k[i+1];up[v]=.002+.998*h/(UP-1);if(r&&h)index.push(v-UP-1,v-1,v-UP,v-UP,v-1,v);}
 for(let r=0;r<LINE;r++)for(let h=0;h<5;h++){const v=HAND+r*5+h,i=v*3;k[i]=r/(LINE-1);k[i+1]=h<3?h-1:h-3;up[v]=h<3?2:h;if(r&&h&&h!==3)index.push(v-6,v-1,v-5,v-5,v-1,v);}
 for(let b=0;b<BLOBS;b++){const v=FLAT+b*4;for(let c=0;c<4;c++){const i=(v+c)*3;k[i]=c===1||c===2?1:-1;k[i+1]=c>1?1:-1;up[v+c]=b<SHADES?-1:b<SHADES+RINGS?-2:-3;}index.push(v,v+1,v+2,v,v+2,v+3);}
 const g=new T.BufferGeometry(),at=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);g.setAttribute('position',at);const kA=new T.BufferAttribute(k,3).setUsage(T.DynamicDrawUsage);g.setAttribute('k',kA);g.setAttribute('up',new T.BufferAttribute(up,1));g.setIndex(index);
 const n=(value:number)=>({value}),uniforms={tex:{value:tex},foam:{value:water.foam.clone()},shade:{value:water.shade.clone()},sun:{value:water.sun.clone()},deep:{value:new T.Color('#0b3a4c')},run:n(0),time:n(0),speed:n(0),carve:n(0),still:n(0),side:n(0),stall:n(0),show:n(0),hand:n(0),afloat:n(0),narrow:n(1),/** which rail lies in the wall (+ right, - left), 0 on flat water */bank:n(0)};
 const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader:VERT,fragmentShader:FRAG,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));mesh.name='surf-wash';mesh.frustumCulled=false;mesh.renderOrder=16;mesh.visible=false;
 const o=wavePoint(),p=wavePoint(),f=new T.Vector3(),r=new T.Vector3(),n0=new T.Vector3(),b=new T.Vector3(),q=new T.Vector3(),d=new T.Vector3(),eT=new T.Vector3(),eD=new T.Vector3();
 let flow=0,boardX=0,boardZ=0,spread=0,show=0,calm=0,turn=0,lean=0,wasFlat=false,born=1;/** On open water it comes up by and by. */const fresh=(flat:boolean,dt:number)=>{if(flat&&!wasFlat)born=0;wasFlat=flat;born=Math.min(1,born+dt/.9);return flat?born*born*(3-2*born):1;};
 /** A flat piece on the water: middle, half length along (fx, fz), half width, what the shader gets as z. */
 const flat_=(b:number,x:number,y:number,z:number,fx:number,fz:number,long:number,wide:number,v:number,n:{x:number;y:number;z:number})=>{/* one flat piece on water that bends: where the slope changes the drawn water stood over its corners and cut it off along its triangles (dark ones with hard edges) *//* only away from the board: near it the raised piece would lie over the deck */const up_=.10*T.MathUtils.smoothstep(Math.hypot(n.x,n.z)/n.y,.006,.045)*Math.min(1,long);for(let c=0;c<4;c++){const j=(FLAT+b*4+c)*3,s=v>0?1:0,a=k[j+1]*long*s,o=k[j]*wide*s;const dx=fx*a+fz*o,dz=fz*a-fx*o;pos[j]=x+dx;pos[j+1]=y+.012+up_*T.MathUtils.smoothstep(Math.hypot(x+dx-boardX,z+dz-boardZ),1.5,2.3)-(n.x*dx+n.z*dz)/n.y;pos[j+2]=z+dz;k[j+2]=v;}};
 return{mesh,
  /** Somebody's shadow on the reef, at the place of the surface where it is seen. */
  shade(i:number,x:number,y:number,z:number,fx:number,fz:number,on:number,n={x:0,y:1,z:0}/** the slope of the water there */){const l=Math.hypot(fx,fz)||1;flat_(i,x,y,z,fx/l,fz/l,1.45,.72,on,n);},
  patch(x:number,y:number,z:number,wide:number,on:number,n={x:0,y:1,z:0}){spread=on;flat_(BLOBS-1,x,y+.02,z,1,0,wide,wide,on,n.y>.5?n:{x:0,y:1,z:0});},
  /** A ring round a leg; `age` in seconds. */
  ring(i:number,x:number,y:number,z:number,on:number,age:number,n={x:0,y:1,z:0}){flat_(SHADES+i,x,y,z,1,0,.34,.34,on>0?Math.round(on*100)+(age*.55)%1*.99:0,n);},
  flush(){kA.clearUpdateRanges();kA.addUpdateRange(FLAT*3,BLOBS*12);kA.needsUpdate=true;},
  /** `mount` = the board as it is drawn (its underside is what the water comes up to). */
  update(s:RideSim['state'],dt:number,mount:T.Object3D,hand:HandTouch){
   boardX=s.pos.x;boardZ=s.pos.z;const wet=s.phase!=='air'&&s.phase!=='fall'&&s.phase!=='back',U=uniforms;show=clamp(show+(wet?dt*7:-dt*14),0,1);mesh.visible=show>0||spread>0;at.needsUpdate=true;U.show.value=show;U.time.value=(U.time.value+dt)%600;if(!(show>0))return;
   const quiet=s.phase==='sit'||s.phase==='kickout'&&s.pt>.6,afloat=quiet||s.phase==='paddle',v=quiet?0:s.phase==='paddle'?.3*s.paddling:s.phase==='lift'?.5:clamp(.3+.7*(s.v-3)/8,.3,1);
   /* seen flat over the water, a large offset would draw the shade on the deck */mesh.material.polygonOffsetFactor=mesh.material.polygonOffsetUnits=afloat?-.4:-2;calm+=((quiet?1:s.phase==='paddle'?.5:0)-calm)*(1-Math.exp(-dt*3));turn+=(clamp(s.carve*1.25,0,1)-turn)*(1-Math.exp(-dt*10));
   U.run.value=(U.run.value+dt*(quiet?.15:s.phase==='paddle'?1.6*s.paddling+.2:s.v*.62))%600;U.speed.value+=(v-U.speed.value)*(1-Math.exp(-dt*6));U.carve.value=turn;U.still.value=calm;U.stall.value+=(s.stall-U.stall.value)*(1-Math.exp(-dt*8));U.show.value=show*fresh(s.t<0,dt);U.afloat.value=afloat?1:0;U.hand.value=hand.on*show;U.narrow.value=1-.45*s.tube;
   f.set(s.nose.x,s.nose.y,s.nose.z);n0.set(s.normal.x,s.normal.y,s.normal.z);r.crossVectors(n0,f).normalize();// r = +x of the board
   lean+=(clamp(s.thRate*1.2,-1,1)*-s.spec.dir-lean)*(1-Math.exp(-dt*9));U.side.value=lean;
   const spec:WaveSpec=s.spec,flat=s.t<0,H=spec.H,W=s.waveTime;
   // the two ways to go on the surface, per t and per D: any step in metres is solved in them
   let a11=0,a12=0,a22=0,det=1;if(!flat){waveAt(s.D,s.t,W,spec,o);const h=s.t>.97?-.012:.012;waveAt(s.D,s.t+h,W,spec,p);eT.set(p.pos.x-o.pos.x,p.pos.y-o.pos.y,p.pos.z-o.pos.z).multiplyScalar(1/h);waveAt(s.D+.03,s.t,W,spec,p);eD.set(p.pos.x-o.pos.x,p.pos.y-o.pos.y,p.pos.z-o.pos.z).multiplyScalar(1/.03);a11=eT.dot(eT);a12=eT.dot(eD);a22=eD.dot(eD);det=a11*a22-a12*a12||1;}
   mount.updateWorldMatrix(true,false);const big=Math.sqrt(H/2.8);
   /* what the board leaves goes with the water: behind it and up the face, as the long track does outside the tunnel */{let to=0;if(!flat&&!quiet){const l=eT.length()||1,w=-waterSpeedAt(s.pos.y,H)/l,vz=-s.spec.dir*spec.peelSpeed*s.rush;d.set(eT.x*w,eT.y*w,eT.z*w+vz);const back=-d.dot(f);to=back>.5?clamp(d.dot(r)/back,-.5,.5):0;}flow+=(to-flow)*(1-Math.exp(-dt*6));U.bank.value+=((flat?0:-s.spec.dir*clamp((1-n0.y)*1.6,0,1))-U.bank.value)*(1-Math.exp(-dt*6));}
   for(let i=0;i<FLOOR;i++){const j=i*3,a=k[j],c=k[j+1],sd=Math.abs(c)-k[j+2],away=Math.max(0,-.95-a);q.set(0,0,0).addScaledVector(f,a).addScaledVector(r,c+flow*away*away/(away+.5));
    if(flat){b.set(s.pos.x+q.x,s.pos.y,s.pos.z+q.z);q.set(0,1,0);}
    else{const x=q.dot(eT),y=q.dot(eD),t=clamp(s.t+(x*a22-y*a12)/det,0,1),D=s.D+(y*a11-x*a12)/det;waveAt(D,t,W,spec,p);b.set(p.pos.x,p.pos.y,p.pos.z);q.set(p.normal.x,p.normal.y,p.normal.z);}
    // up to the board where it hangs over a hollow; a swelling beside it where it presses
    let lift=afloat?.01:.008;if(a<1.06&&a>-1.2){d.set(clamp(c,-k[j+2],k[j+2])*.96,DECK-BOARD.thick*.62+rocker(clamp(a,-L/2,L/2)),clamp(a,-L/2,L/2)).applyMatrix4(mount.matrixWorld);const gap=(d.x-b.x)*q.x+(d.y-b.y)*q.y+(d.z-b.z)*q.z;
     /* never up to the raised nose: there it stood between water and board as a dark plate (owner, Dec 23) */const low=clamp((.72-a)/.34,0,1);if(sd<=-.06)lift+=clamp(gap-(afloat?.09:.03),0,.3)*low;else if(a<.8)lift+=clamp(gap+(afloat?-.02:.012),0,.34)*low*(sd<=.06?1:Math.exp(-(sd-.05)*6))+.035*U.speed.value*big*Math.exp(-Math.abs(sd-.14)*11);}
    pos[j]=b.x+q.x*lift;pos[j+1]=b.y+q.y*lift;pos[j+2]=b.z+q.z*lift;}
   for(let e=0;e<2;e++){const sg=e?1:-1,wall=sg===-s.spec.dir?1:0,on=Math.max(0,sg*lean)*turn,tall=quiet?0:(.05+.13*wall)*U.speed.value+.62*on*big+.2*U.stall.value;
    for(let i=0;i<RAIL.length;i++){const a=RAIL[i],along=clamp((.7-a)/1.1,0,1),h=tall*(.12+along)*(a<-.95?.7+.9*U.stall.value:1);d.set(sg*outline(Math.max(a,-L/2+.02))*.98,DECK-.05+rocker(clamp(a,-L/2,L/2)),Math.max(a,-L/2)).applyMatrix4(mount.matrixWorld);
     for(let m=0;m<UP;m++){const u=m/(UP-1),j=(FLOOR+e*SHEET+i*UP+m)*3,out=sg*h*(.95*u+.25*u*u),y=h*(1.15*u-.42*u*u)*.95-.02,back=-h*1.1*u;pos[j]=d.x+r.x*out+n0.x*y+f.x*back;pos[j+1]=d.y+r.y*out+n0.y*y+f.y*back;pos[j+2]=d.z+r.z*out+n0.z*y+f.z*back;}}}
   // the hand's spray runs back along the wall and up with its water, an arm's length and no more; the sheet stands on it
   const up_=hand.t<s.t?-1:1;for(let i=0;i<LINE;i++){const m=i/(LINE-1),D=hand.D-m*(.60+.14*U.stall.value)/H;for(let h=0;h<5;h++){const j=(HAND+i*5+h)*3;if(hand.on<=0){pos[j]=pos[j+1]=pos[j+2]=0;continue;}
     const sheet=h>2,w=(.018+.062*m)*(1+.2*U.stall.value)/H;waveAt(D,clamp(hand.t+(up_*m*.010+(sheet?0:(h-1)*w*.3)),0,1),W,spec,p);const y=sheet&&h===4?(.07+.13*U.stall.value)*big*Math.sin(Math.PI*Math.min(1,.22+m*.78)):.012;pos[j]=p.pos.x+p.normal.x*y;pos[j+1]=p.pos.y+p.normal.y*y-(h===4?.1*m:0);pos[j+2]=p.pos.z+p.normal.z*y;}}
   at.needsUpdate=true;},
  relight(w:Water,deep:string){uniforms.foam.value.copy(w.foam);uniforms.shade.value.copy(w.shade);uniforms.sun.value.copy(w.sun);uniforms.deep.value.set(deep);},
  dispose(){mesh.removeFromParent();g.dispose();mesh.material.dispose();},
 };
}
