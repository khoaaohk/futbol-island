/**
 * The sailfish you see: a slim racer for one. A pointed nose with a long bill, your own player under a drop of clear glass, a tall sail, the skin of a
 * football along the flanks, a crescent tail that beats. Two draws: everything solid, and everything clear (the dome and the lamp's beam).
 * Made here from shapes.ts, nothing to download; loaded after the dive has opened. Nose = +z. Local metres round the middle of the hull.
 */
import * as T from 'three';
import {Shape,rgb,whole,type Paint,type V3} from './shapes';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {SAIL,type SubState} from './drive';
import type {Pack} from './pack';
import {clamp,leavePack,metal,ring,smooth,snap,withPack} from './sub';
const CREAM=rgb('#fff6e2'),NAVY=rgb('#16314f'),DARK=rgb('#0f2438');
/** How a corner is painted (aP.z). */
const HULL=1,FIN=2,WEB=3,LENS=5,BEAM=6;
/** The rigid parts (aP.x), five rings of the hull first, from the nose to the tail. */
export const BITS={ring:0,bill:5,tail:6,finL:7,finR:8,rim:9,sail:10,dome:11,pack:12,whole:13,n:14} as const;
const mark=(s:Shape,from:number,kind:number,part:number,y?:(i:number)=>number)=>{for(let i=from;i<s.n;i++){s.p[i*3]=part;if(y)s.p[i*3+1]=y(i);s.p[i*3+2]=kind;}};
/** The hull's outline from the tail to the nose: where along, half its width, how high, how deep. */
const LINE:readonly (readonly [number,number,number,number])[]=[[-1.74,.070,.100,.080],[-1.52,.125,.148,.120],[-1.22,.245,.236,.212],[-.82,.385,.340,.318],[-.36,.470,.408,.384],[.10,.484,.424,.400],[.55,.436,.384,.372],[.95,.336,.292,.302],[1.27,.222,.192,.212],[1.50,.126,.108,.124],[1.68,.056,.050,.058]];
/** Between the marks it runs smoothly (a curve through them). */
const line=(z:number,c:1|2|3)=>{let i=0;while(i<LINE.length-2&&z>LINE[i+1][0])i++;const a=LINE[i],b=LINE[i+1],h=b[0]-a[0],k=Math.max(0,Math.min(1,(z-a[0])/h)),m=(j:number)=>{const p=LINE[Math.max(0,j-1)],q=LINE[Math.min(LINE.length-1,j+1)];return(q[c]-p[c])/(q[0]-p[0])*h;},k2=k*k,k3=k2*k;return a[c]*(2*k3-3*k2+1)+m(i)*(k3-2*k2+k)+b[c]*(3*k2-2*k3)+m(i+1)*(k3-k2);};
const FLAT=.88,pow=(v:number)=>Math.sign(v)*Math.abs(v)**FLAT,skin=(z:number,a:number):V3=>{const c=Math.cos(a),s=Math.sin(a);return[line(z,1)*pow(c),line(z,s>0?2:3)*pow(s),z];};
/** How high the skin lies `x` beside the ridge. */
const top=(x:number,z:number)=>{const w=line(z,1),c=Math.min(1,Math.abs(x)/w)**(1/FLAT);return line(z,2)*Math.sqrt(1-c*c)**FLAT;};
/** The opening: its middle (z), half its width, half its length; the glass: its highest point, how far that lies behind the middle: low over your feet, high over your head. */
export const HOLE={z:.10,w:.335,l:.72} as const;const GLASS={top:.915,back:.30};
/** The sail stands on this line of the back (from z0 to z1), y = y0 + slope * (z - z0). */
const MAST={z0:-.72,z1:-1.54,y0:.345,slope:.268,rays:11,flat:1.50,/** The first and the last ray's lean (rad); how much more towards the tip. */a0:.17,a1:.90,bend:.20} as const;
const SAIL_LINE:readonly (readonly [number,number])[]=[[0,.52],[.12,.87],[.30,1.14],[.50,1.13],[.70,.90],[.87,.60],[1,.27]];
const curve=(l:readonly (readonly [number,number])[],x:number)=>{let i=0;while(i<l.length-2&&x>l[i+1][0])i++;const k=(x-l[i][0])/(l[i+1][0]-l[i][0]),e=k*k*(3-2*k)*.35+k*.65;return l[i][1]+(l[i+1][1]-l[i][1])*e;};
/** Eyes (they are its lamps), where the light leaves, where the water does. */
const EYE:V3=[.262,.052,1.115];
export const LAMP_AT:V3=[0,-.10,1.45],TAIL_AT:V3=[0,.02,-1.98];
/** Where you sit: your middle, how far you lean back (rad); your eye when you look out from inside, over the long nose. */
export const SEAT_AT:V3=[0,SAIL.seat,.05],LEAN=.42,EYE_AT:V3=[0,.62,.02];
/** A thin blade: `f(u, v, e)` for u across (0 = its front edge), v along, e = which side. */
const blade=(s:Shape,nu:number,nv:number,f:(u:number,v:number,e:number)=>V3,P:Paint,part:number)=>{const b=s.n;for(const e of [1,-1])s.sheet(nu,nv,(u,v)=>f(e>0?u:1-u,v,e),P);s.weld(b);for(let i=b,e=1;e>=-1;e-=2)for(let j=0;j<=nv;j++)for(let q=0;q<=nu;q++,i++){s.p[i*3]=part;s.p[i*3+1]=e>0?q/nu:1-q/nu;s.p[i*3+2]=FIN;}};
/** Along the ring's number the ball's skin is unrolled: how far round a ball as thick as the hull one has come. */
const turns=(()=>{const n=140,a=LINE[0][0],b=LINE[LINE.length-1][0],o=[0];for(let i=1;i<=n;i++){const z=a+(b-a)*(i-.5)/n;o.push(o[i-1]+(b-a)/n/Math.max(.10,(line(z,1)+(line(z,2)+line(z,3))/2)/2));}return(z:number)=>{const k=clamp((z-a)/(b-a))*n,i=Math.min(n-1,Math.floor(k));return o[i]+(o[i+1]-o[i])*(k-i)-o[Math.round(n*.52)];};})();
/** Where one ring of the hull ends and the next begins, from the nose. */
const CUTS=[1.68,1.20,.56,-.30,-1.00,-1.74] as const;
function solidShape(GOLD:V3){const s=new Shape();
 for(let r=0;r<5;r++){const b=s.n,z1=CUTS[r],z0=CUTS[r+1],rows=[4,4,5,5,5][r];s.sheet(22,rows,(u,v)=>skin(z0+(z1-z0)*v,-Math.PI/2+(u===1?0:u)*Math.PI*2),{c:CREAM});mark(s,b,HULL,r,i=>turns(s.pos[i*3+2]));}
 s.weld(0);let q=s.n;
 // the bill: the upper one long, the lower one short
 s.tube([[0,.004,1.56],[0,.012,1.70],[0,.026,1.98],[0,.036,2.22],[0,.040,2.40]],[.074,.056,.034,.021,.010],8,{c:GOLD,tip:[0,.25]},{flat:.82,ball:true});s.tube([[0,-.026,1.55],[0,-.030,1.70],[0,-.022,1.90]],[.060,.040,.012],7,{c:GOLD,ao:[.75,.85]},{flat:.7,ball:true});mark(s,q,0,BITS.bill);q=s.n;
 // the eyes: dark glass in a gold ring
 for(const e of [-1,1]){const n=new T.Vector3(e*.93,.16,.33).normalize(),t=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),n),v=new T.Vector3(),at=(x:number,y:number,z:number):V3=>{v.set(x,y,z).applyQuaternion(t);return[e*EYE[0]+v.x,EYE[1]+v.y,EYE[2]+v.z];};
  ring(s,a=>at(Math.sin(a)*.088,Math.cos(a)*.088,.006),.021,14,4,{c:GOLD,tip:[.15,.15]},[n.x,n.y,n.z]);const b=s.n;s.sheet(12,3,(u,w)=>{const a=u*Math.PI*2,r=.080*Math.cos(w*Math.PI/2);return at(Math.cos(a)*r,Math.sin(a)*r,.004+.040*Math.sin(w*Math.PI/2));},{c:DARK});s.weld(b);mark(s,q,0,0);mark(s,b,LENS,0,i=>i<0?0:e);q=s.n;}
 // long bent fins at the sides, two short ones under the belly
 for(const e of [-1,1])blade(s,3,7,(u,v,o)=>{const c=.31*(1-v)**.62*(1-.18*v)+.018,z=.60-.30*v-.52*v*v-u*c;return[e*(.38+.84*v),-.150-.19*v-.10*v*v+o*.026*Math.sin(Math.PI*u**.7)*(1-.8*v),z];},{slot:1,tip:[0,.30],ao:[.72,1]},e<0?BITS.finL:BITS.finR);
 for(const e of [-1,1])blade(s,2,3,(u,v,o)=>{const c=.20*(1-v)**.6+.012;return[e*(.13+.15*v)+o*.012*Math.sin(Math.PI*u),-.34-.30*v,.44-.34*v-u*c];},{slot:1,ao:[.7,.9]},2);
 // behind the sail and under the tail: the two small ones
 blade(s,2,3,(u,v,o)=>[o*.012*Math.sin(Math.PI*u),-.225-.27*v,-1.02-.26*v-u*(.27*(1-v)**.7+.012)],{slot:1,ao:[.7,.9]},4);
 // the tail: a crescent
 for(const e of [-1,1])blade(s,3,8,(u,v,o)=>{const c=.235*(1-v)**.55*(1+.25*v)+.012,h=e>0?.84:.76;return[o*.020*Math.sin(Math.PI*u**.8)*(1-.75*v),e*(h*v**.94+.0),-1.66-.10*v-.36*v*v-u*c];},{slot:1,tip:[0,.30],ao:[.8,1]},BITS.tail);
 q=s.n;
 // the rim the dome sits on, the seat, the wheel
 ring(s,a=>{const x=Math.sin(a)*(HOLE.w+.012),z=HOLE.z+Math.cos(a)*(HOLE.l+.014);return[x,top(x,z)+.006,z];},.036,30,5,{c:GOLD,tip:[.1,.1]});
 s.blob([0,.16,-.40],[.29,.42,.085],{c:rgb('#2f6a92'),ao:[.6,1],tip:[.2,0]},{seg:12,rings:6});{const w=new Shape();ring(w,a=>[Math.sin(a)*.165,Math.cos(a)*.085,0],.021,14,4,{c:DARK},[0,0,1]);w.tube([[0,0,0],[0,-.06,.20]],[.026,.036],5,{c:DARK});s.add(w,[0,.375,.46],0,1,-.40);}mark(s,q,0,BITS.rim);q=s.n;
 // the sail: rays that fan out from the back, a skin between them (its edge falls back a little from ray to ray)
 {const n=MAST.rays*3,m=6;s.sheet(n,m,(u,v)=>{const z=MAST.z0+(MAST.z1-MAST.z0)*u,l=curve(SAIL_LINE,u)*(Math.round(u*n)%3?.982:1)*v,a=MAST.a0+(MAST.a1-MAST.a0)*u+MAST.bend*v*v;return[0,MAST.y0+MAST.slope*(z-MAST.z0)+Math.cos(a)*l,z-Math.sin(a)*l];},{slot:1,ao:[.70,1]});
  for(let j=0,i=q;j<=m;j++)for(let k=0;k<=n;k++,i++){s.p[i*3]=BITS.sail;s.p[i*3+1]=MAST.z0+(MAST.z1-MAST.z0)*k/n;s.p[i*3+2]=WEB;s.col[i*3]=k/n;s.col[i*3+1]=j/m;s.col[i*3+2]=0;}}
 return s;}
function clearShape(){const s=new Shape();let n=s.n;
 s.sheet(28,8,(u,v)=>{const a=(u===1?0:u)*Math.PI*2,e=v*Math.PI/2,c=v===1?0:Math.cos(e),h=Math.sin(e),x=Math.sin(a)*HOLE.w,z=Math.cos(a)*HOLE.l,y=top(x,HOLE.z+z);return[x*c*(1+.10*Math.sin(2*e)),y+(GLASS.top-y)*h,HOLE.z+z*c-GLASS.back*h];},{c:CREAM});s.weld(n);mark(s,n,0,BITS.dome);
 n=s.n;const len=11;s.sheet(14,4,(u,v)=>{const k=v*v,a=u*Math.PI*2,r=.10+2.5*k;return[Math.sin(a)*r,LAMP_AT[1]-len*k*.15+Math.cos(a)*r,LAMP_AT[2]+.1+len*k];},{c:CREAM,tip:[0,1]});mark(s,n,BEAM,BITS.whole);return s;}
/** Where the pack ends up: behind the seat, under the glass. */
const PACK_AT=new T.Vector3(0,.30,-.50),PACK_SIZE=.80,SIDE=new T.Vector3(1,0,0),NONE=new T.Quaternion();
const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3(),q0=new T.Quaternion(),q1=new T.Quaternion(),M=new T.Matrix4(),m1=new T.Matrix4(),m2=new T.Matrix4();
/** The fins' roots; how they are held: `sweep` back, `flap` down (rad). */
const ROOT:V3=[.38,-.15,.42];
function fin(e:number,sweep:number,flap:number,o:T.Matrix4){o.makeTranslation(e*ROOT[0],ROOT[1],ROOT[2]).multiply(m1.makeRotationY(e*sweep)).multiply(m1.makeRotationZ(-e*flap)).multiply(m1.makeTranslation(-e*ROOT[0],-ROOT[1],-ROOT[2]));}
/** Every part's place on its way from the pack (k = 0) to the whole racer (k = 1); returns how far the sail is folded (1 = flat). `at`, `turn`, `size`: the pack on your back, in the hull's frame. */
export function unroll(k:number,at:T.Vector3,turn:T.Quaternion,size:number,out:T.Matrix4[],calm=false):number{
 if(k>=1){for(let i=0;i<BITS.n;i++)out[i].identity();out[BITS.pack].compose(PACK_AT,q0.setFromAxisAngle(SIDE,-LEAN),v1.setScalar(PACK_SIZE));return 0;}
 const on=(a:number,b:number)=>{const u=clamp((k-a)/(b-a));return calm?smooth(u):u<=0?0:snap(u);};out[BITS.whole].identity();leavePack(k,at,turn,size,PACK_AT,PACK_SIZE,out[BITS.pack],v2,calm);
 // no longer than the pack it comes out of it, dips under you and rises round you, growing all the while
 const u=smooth((k-.05)/.52),big=k<.03?0:.07+.93*smooth((k-.05)/.40);v0.copy(v2).multiplyScalar(1-u);v0.y-=(calm?.45:.80)*Math.sin(Math.PI*u)*(1-.35*u);M.compose(v0,q0.copy(turn).slerp(NONE,smooth((k-.05)/.30)),v1.setScalar(big));
 // the rings of the hull run out of one another, to the nose and to the tail
 for(let r=0;r<5;r++){const c=(CUTS[r]+CUTS[r+1])/2-.13,f=r===2?1:Math.abs(r-2)===1?on(.24,.50):on(.34,.62);out[r].copy(M).multiply(m1.makeTranslation(0,0,-c*.92*(1-f)));}
 out[BITS.rim].copy(M);{const f=on(.52,.76);out[BITS.bill].copy(out[0]).multiply(m1.makeTranslation(0,0,-.80*(1-f)));}
 {const f=on(.50,.74);out[BITS.tail].copy(out[4]).multiply(m1.compose(v0.set(0,0,.42*(1-f)),NONE,v1.set(1,.10+.90*f,1)));}
 for(const e of [-1,1]){const f=on(e<0?.58:.62,e<0?.84:.88);fin(e,1.25*(1-f),.55*(1-f),m2);out[e<0?BITS.finL:BITS.finR].copy(M).multiply(m2).multiply(m1.compose(v0.set(e*ROOT[0]*(1-f),ROOT[1]*(1-f),ROOT[2]*(1-f)),NONE,v1.setScalar(.02+.98*Math.min(1.04,f))));}
 // the sail fans up, and last the glass swells out of its rim like a bubble
 const s=smooth((k-.62)/.34);if(k<.60)out[BITS.sail].makeScale(0,0,0);else out[BITS.sail].copy(M).multiply(m1.compose(v0.set(0,MAST.y0*(1-smooth((k-.60)/.12)),MAST.z0*(1-smooth((k-.60)/.12))),NONE,v1.setScalar(.02+.98*smooth((k-.60)/.12))));
 {const f=on(.70,.99),w=smooth((k-.70)/.10);if(k<=.70)out[BITS.dome].makeScale(0,0,0);else out[BITS.dome].copy(M).multiply(m1.compose(v0.set(0,.33*(1-f),HOLE.z*(1-w)),NONE,v1.set(w,Math.max(.01,f),w)));}
 return 1-s;}
type Look={colour:string;second:string;pack?:Pack|null};
export const createSailfish=(U:WaterUniforms,o:Look)=>whole(sailfishSteps(U,o));
/** In steps, as everything that is made while you are on the island. */
export function* sailfishSteps(U:WaterUniforms,o:Look){
 const GOLD=metal(o.colour),parts=Array.from({length:BITS.n},()=>new T.Matrix4()),uni={...U,uPart:{value:parts},/** The tail's beat: how far, where in it, how far it hangs out in a turn. */uBeat:{value:new T.Vector3()},/** 1 = the sail lies flat on the back; how it leans in a turn; a ripple. */uFold:{value:new T.Vector3()},uLit:{value:0},/** 1 = you look out from inside. */uIn:{value:0},uClub:{value:new T.Color(o.colour)}};
 /* the ball stands on one of its dark patches: that and the five round it, the other six lie opposite */const V=[[0,1,0],...[0,1,2,3,4].map(i=>{const a=i*Math.PI*.4,c=2/Math.sqrt(5);return[c*Math.cos(a),1/Math.sqrt(5),c*Math.sin(a)];})].map(v=>`vec3(${v.map(x=>x.toFixed(4)).join(',')})`);
 const VERT=/* glsl */`attribute vec3 color,aP;attribute vec4 aM;uniform mat4 uPart[${BITS.n}];uniform vec3 uBeat,uFold;varying vec3 vP,vN,vC,vL;varying vec4 vS;varying float vF;
void main(){vec3 p=position,n=normal;vL=p;vF=aP.y;float k=aP.z;
 if(k>2.5&&k<3.5){vec2 r=vec2(${MAST.y0.toFixed(3)}+${MAST.slope.toFixed(3)}*(aP.y-(${MAST.z0.toFixed(2)})),aP.y);vec2 g=p.yz-r;float l=length(g),a=mix(l<.001?0.:atan(-g.y,g.x),${MAST.flat.toFixed(2)},uFold.x),s=1.-uFold.x;p.yz=r+l*vec2(cos(a),-sin(a));float w=uFold.y*l*l*s,h=.035*l*s*sin(uFold.z-l*4.2-aP.y*5.);p.x+=w+h;n=normalize(vec3(1.,-2.*uFold.y*l*s*cos(a)-.13*s*cos(uFold.z-l*4.2-aP.y*5.),0.));}
 mat4 q=uPart[int(aP.x+.5)];p=(q*vec4(p,1.)).xyz;n=mat3(q)*n;
 // the hull bends towards its tail: a beat that runs back, and round the turn
 if(k<${(BEAM-.5).toFixed(1)}){float t=clamp((.35-p.z)/2.2,0.,1.2),e=t*t,h=uBeat.y+p.z*1.5;p.x+=e*(uBeat.x*sin(h)+uBeat.z);n.z-=n.x*(uBeat.x*(e*1.5*cos(h)-.91*t*sin(h))-.91*t*uBeat.z);}
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=color;vS=vec4(aM.xyz,k);gl_Position=projectionMatrix*viewMatrix*w;}`;
 const solid=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform vec3 uClub;uniform float uLit;varying vec3 vP,vN,vC,vL;varying vec4 vS;varying float vF;
const vec3 GOLD=vec3(${GOLD.map(x=>x.toFixed(4)).join(',')});
void main(){float k=vS.w;bool inside=!gl_FrontFacing;vec3 n=normalize(vN),v=normalize(uCam-vP);if(inside)n=-n;vec3 c=vS.x>.75?uClub:vC;float ao=vS.z,gloss=.55;
 if(k>.5&&k<1.5){vec2 q=(vL.xz-vec2(0.,${HOLE.z.toFixed(3)}))/vec2(${HOLE.w.toFixed(3)},${HOLE.l.toFixed(3)});if(vL.y>.1&&dot(q,q)<1.)discard;
  if(inside){c=${glColor('#1d4763')};ao=.8;gloss=0.;}else{
  // the skin of a football, unrolled along the flank: dark five-corner patches, clean seams between the pale ones
  float h=atan(vL.y,abs(vL.x)+.0001)+.30,g=cos(h);vec3 l=vec3(g*cos(vF),sin(h),g*sin(vF));float a=0.,b=0.,m=0.;${V.map(d=>`{float d=abs(dot(l,${d}));if(d>a){m=b;b=a;a=d;}else if(d>b){m=b;b=d;}else if(d>m)m=d;}`).join('')}
  /* where it lies between the three nearest dark patches: near one it is that patch (five straight sides), and on the line from one to the next runs a seam */vec2 t=vec2(a,m)*3.42705/(a+b+m)-.809017;
  float w=fwidth(t.x)*.8,p=smoothstep(.625-w,.625+w,t.x),e=fwidth(t.y)*.9,seam=1.-smoothstep(.013-e*.5,.013+e+.004,t.y),y=vL.y-(.040+.150*exp(-pow((vL.z-.12)/.86,2.))),f=max(fwidth(y),.0015);ao*=.86+.14*smoothstep(0.,.11,mix(t.y,abs(t.x-.625),p));
  c=mix(mix(c,${glColor('#9fb0b8')},seam*(1.-p)),${glColor('#16314f')},p);
  // over it the dark back (the same skin, tone in tone), along a gold line from the nose to the tail; the edge of the gills, the mouth
  c=mix(c,GOLD,smoothstep(-.013-f,-.013+f,y));c=mix(c,${glColor('#0e6673')}*(1.+.30*smoothstep(.0,.35,y))*mix(1.+.55*seam,.60,p),smoothstep(.013-f,.013+f,y));
  float r=length(vec2(vL.z-1.13,(vL.y+.03)*1.15))-.30,j=max(fwidth(r),.0015),gill=smoothstep(.009+j,.009-j,abs(r))*step(vL.z,1.13)*smoothstep(-.27,-.22,vL.y)*step(y,-.013);c=mix(c,${glColor('#16314f')},gill*.85);
  float o=vL.y+.016-.020*smoothstep(1.5,1.15,vL.z),i=max(fwidth(o),.0015);c=mix(c,${glColor('#16314f')},smoothstep(.007+i,.007-i,abs(o))*smoothstep(1.22,1.28,vL.z)*.9);}}
 else if(k>1.5&&k<2.5){float g=vF*6.,w=fwidth(g);c=mix(GOLD,c*(1.05-.38*vF)*(1.+.30*smoothstep(.14+w,.14-w*.5,abs(fract(g)-.5))*smoothstep(.6,.2,w)),smoothstep(.075,.115,vF));}
 else if(k<3.5&&k>2.5){float u=vC.r*${MAST.rays.toFixed(1)},s=vC.g,i=abs(u-floor(u+.5)),z=mix(.073,.15,s),j=max(fwidth(u)*z,.0015);c=mix(mix(uClub,${glColor('#16314f')},.55),uClub*.92,smoothstep(0.,.62,s));
  /* spots between the rays, as a sailfish has them */float q=1.;for(int d=0;d<3;d++){float t=.30+.21*float(d);q=min(q,length(vec2((fract(u)-.5)*z,(s-t)*1.02))-(.026-.003*float(d)));}c=mix(c,${glColor('#16314f')},smoothstep(j,-j,q)*.80);
  c=mix(c,mix(uClub,vec3(1.,.97,.88),.62),smoothstep(.0075+j,.0075-j,i*z));c=mix(c,GOLD,smoothstep(.955,.970,s));
  /* thin: the light from the other side comes through */if(dot(n,v)<0.)n=-n;n=normalize(n*.62+vec3(0.,.55,0.)+uSunDir*.45);gloss=.25;}
 vec3 o=lightUp(c,n,vP,ao*(.80+.20*n.y));float sun=exp(vP.y*.045);
 // wet paint: the sun and the bright water above lie on it
 o+=gloss*(vec3(1.,.97,.9)*pow(max(0.,dot(n,normalize(v+uSunDir))),52.)*.95*sun+uUp*pow(1.-max(0.,dot(n,v)),3.)*.55*(.5+.5*n.y))+c*.10*uLit;
 if(k>4.5&&k<5.5){vec2 q=vL.zy-vec2(${EYE[2]},${EYE[1]});float e=smoothstep(.020,.014,length(q-vec2(.020,.030)));o=mix(o+uUp*pow(1.-max(0.,dot(n,v)),2.)*.5,vec3(1.5,1.32,.86),uLit)+vec3(.9)*e*(1.-uLit)*sun;}
 gl_FragColor=vec4(inWater(o,vP),1.);${FINISH}}`});
 const clear=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform float uLit,uIn;varying vec3 vP,vN,vC,vL;varying vec4 vS;varying float vF;
void main(){vec3 n=normalize(vN),v=uCam-vP;float L=length(v);v/=L;float s=dot(n,v),f=abs(s),keep=exp(-max(0.,L-3.)*.034);
 if(vS.w>4.){float k=vS.y,a=(1.-k)*(1.-k)*smoothstep(.0,.04,k)*pow(f,1.6)*smoothstep(.6,2.2,L);gl_FragColor=vec4(vec3(1.,.86,.55)*a*uLit*.75*keep,0.);return;}
 if(uIn>.5)discard;
 // the dome mirrors what is round it: the bright, moving water above, the far water, the deep; more and more towards its edge
 bool back=!gl_FrontFacing;if(s<0.)n=-n;vec3 r=reflect(-v,n),sky=waterTint(r);float up=smoothstep(.12,.72,r.y);vec2 q=(vP.xz*.35+r.xz*(1.6/max(.35,r.y+.35)))*.16;
 float w=texture2D(uTex,q+uTime*vec2(.011,.007)).r+texture2D(uTex,q.yx*1.37-uTime*vec2(.008,.012)).r;sky=mix(sky,uUp*(.75+1.5*w*w)+.05,up);sky+=vec3(1.,.95,.82)*(pow(max(0.,dot(r,uSunDir)),90.)*2.2+pow(max(0.,dot(r,uSunDir)),9.)*.22)*exp(vP.y*.035);
 float e=.055+.62*pow(1.-f,2.6)+.13*up*w;if(back)e*=.35;e=min(e,.86);gl_FragColor=vec4(sqrt(max(sky*1.05,0.))*e*1.12*keep,e*.72*keep);}`});
 yield;const hull=solidShape(GOLD);yield;const hullG=yield* hull.steps();yield;const packed=withPack(hullG,o.pack??null,BITS.pack);yield;const glassG=yield* clearShape().steps();yield;
 const root=new T.Group(),a=new T.Mesh(packed,solid),b=new T.Mesh(glassG,clear);root.name='sailfish';root.rotation.order='YXZ';a.name='under-sailfish';b.name='under-sailfish-glass';b.renderOrder=13;
 a.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.2,.1),2.7);b.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,5),9);root.add(a,b);a.visible=b.visible=false;let lit=0,lampOn=false,ph=0,far=0,hang=0,kick=0,tip=0,fold=0,lean=0,rip=0,opened=0,whole_=false,flick=0,flank=0,flag=0;const at=new T.Vector3(),size=new T.Vector3(),turn=new T.Quaternion(),mw=new T.Matrix4();
 return{root,solid:a,clear:b,uniforms:uni,get lit(){return lit;},get lampOn(){return lampOn;},/** 1 = the sail lies flat. */get fold(){return fold;},
  /** It greets while the Current carries it: turned so far (yaw) that the lens sees its flank, the sail so far up (0..1). */
  show(turned:number,up:number){flank=turned;flag=up;},
  /** A leap (leapFx.ts): how hard it was just thrown out (+) or in (-), how far its nose hangs over on the way down (rad). */react(k:number,over:number){kick=k;tip=over;},
  /** `depth` of the eye: under about 11 m the lamps come on by themselves. */
  frame(h:SubState,dt:number,t:number,reduced:boolean,/** Your own choice; null = by itself. */lamp:boolean|null=null,/** The start of a boost, 0..1. */surge=0,/** It dips a fin while you drift (rad). */dip=0){a.visible=b.visible=h.here;if(!h.here){lit=0;return;}const still=1-Math.min(1,h.speed/2.5),calm=reduced?0:h.k,quick=Math.min(1,h.speed/22),e=(r:number)=>1-Math.exp(-dt*r);
   root.position.set(h.x,h.y+calm*still*.05*Math.sin(t*1.25),h.z);root.rotation.set(tip-h.pitch-.05*(h.power-Math.min(1,h.speed/11))+(reduced?0:.02*h.boost+.15*surge)+calm*still*.015*Math.sin(t*.9),h.yaw+flank,h.roll+dip+calm*still*.03*Math.sin(t*1.05+.6));
   /* off it goes: long and slim, and it stays a little so while you push */{const q=reduced?0:Math.min(1.1,surge+.42*h.boost);const z=h.size??1;root.scale.set(z*(1-.06*q),z*(1-.06*q),z*(1+(.15-.30*(1-z))*q));}root.updateMatrixWorld();
   b.visible=h.k>.70;const on=h.k>.9&&(lamp??-h.y>(lit>.5?9.5:11.5))?1:0;lampOn=!!on;lit+=(on-lit)*(1-Math.exp(-dt*(on?4:3)));if(dt===0&&on)lit=1;uni.uLit.value=lit;
   /* the tail: slow and wide from a standstill, quick and small at speed; it hangs out in a turn */far+=((reduced?.018:.030+.085*h.power*(1-.62*quick)+.030*surge)-far)*e(4);ph=(ph+dt*(1.6+3.4*h.power+.62*h.speed+9*h.boost))%6.283185;hang+=((reduced?.5:1)*Math.max(-.34,Math.min(.34,h.yawV*.17))-hang)*e(5);uni.uBeat.value.set(far*h.k,ph,-hang*h.k);
   /* the sail: up while you drift, turn or fly, lower the faster you go, flat on the back in a boost */const want=h.air?0:Math.max(/* between the cave's walls it is half down */(1-(h.size??1))*1.1,.30*quick-.28*Math.min(1,Math.abs(h.yawV)),clamp(h.boost*1.25-.12))*(1-flag);fold+=(Math.max(0,want)-fold)*e(h.air?9:7);lean+=(Math.max(-.16,Math.min(.16,h.yawV*.10))-lean)*e(4);rip=(rip+dt*(1.1+.42*h.speed))%6.283185;{const w=reduced?0:Math.abs(kick);if(w>.01)rip=(rip+dt*26*w)%6.283185;uni.uFold.value.set(Math.min(.985,Math.max(fold,opened)),(reduced?lean*.5:lean)+.09*w*Math.sin(rip*2),rip);}
   /* the fins: out to steer, the inner one down into the turn; flat against the hull in a boost */if(whole_){flick+=(Math.max(-1,Math.min(1,h.yawV*.8))-flick)*e(8);for(const s of [-1,1])fin(s,.10*quick+.92*smooth(h.boost)*(1-.75*Math.max(0,kick))+.35*Math.max(0,-kick),.10*calm*still*Math.sin(t*1.7+s)+.20*flick*s-.10*h.pitch-(reduced?0:.42*Math.max(0,kick)*Math.cos(t*17)),parts[s<0?BITS.finL:BITS.finR]);}},
  /** After the diver has moved: every part on its way out of the pack or back. `worn` = the pack on your back (world). */
  open(h:SubState,worn:T.Matrix4|null,reduced:boolean){if(!h.here||h.k>=1&&whole_)return;if(worn)mw.copy(root.matrixWorld).invert().multiply(worn).decompose(at,turn,size);else{at.set(0,.3,-.4);turn.identity();size.setScalar(1);}opened=unroll(h.k,at,turn,size.x,parts,reduced);uni.uFold.value.x=Math.min(.985,Math.max(fold,opened));whole_=h.k>=1;},
  dispose(){a.geometry.dispose();b.geometry.dispose();solid.dispose();clear.dispose();}};}
export type Sailfish=ReturnType<typeof createSailfish>;
