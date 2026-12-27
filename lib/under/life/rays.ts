/** Two rays. The spotted eagle ray, 2 m from tip to tip, flies: long slow wing beats, white rings on midnight blue, a duck's snout, a whip three times its length.
 *  The stingray lies under the sand with only its eyes out, lifts off when you come near, the wave running round its edge, and digs itself in again.
 *  Football idea: hide in the space between the lines, and arrive when the ball does. */
import type {Swims} from './body';
import {aside,ball,both,build,clamp,col,ease,fin,hash,herd,lifeMaterial,loft,mover,spread,square,steer,through,wrap,type Life,type LifeOptions,type Patch,type V3,once,len,ROW} from './kit';
import {escape} from './act';
/** x out, front edge, back edge (z), height over and under the middle. */
type Rows=readonly (readonly number[])[];
const EAGLE:Rows=[[0,.34,-.52,.125,.085],[.13,.345,-.51,.120,.080],[.25,.300,-.45,.092,.055],[.44,.215,-.335,.055,.030],[.66,.075,-.255,.034,.018],[.86,-.105,-.270,.018,.010],[1,-.300,-.325,.003,.003]];
const STING:Rows=[[0,.470,-.440,.105,.030],[.11,.448,-.435,.100,.030],[.24,.365,-.420,.074,.024],[.40,.205,-.375,.044,.016],[.54,.030,-.290,.022,.010],[.64,-.095,-.195,.008,.005],[.665,-.145,-.150,.002,.002]];
function disc(R:Rows,us:number[],nv:number,fu:number[],round:number):Patch{const X=R.map(r=>r[0]),span=X[X.length-1],row=(x:number)=>{let i=0;while(i<X.length-2&&X[i+1]<x)i++;return through(R,i+(x-X[i])/(X[i+1]-X[i]));},side=[...us].reverse().map(v=>-v);
 return {part:0,S:(u,v)=>{const x=Math.min(span,Math.abs(u)),r=row(x),w=v*Math.PI*2,c=.5-.5*Math.cos(w),up=Math.sin(w)>=0,h=2.1*c**round*(1-c)**.85;return [u,up?h*r[3]:-h*r[4],r[1]+(r[2]-r[1])*c];},us:[...side,0,...us],vs:spread(0,1,nv),fu:[...[...fu].reverse().map(v=>-v),0,...fu],fv:spread(0,1,4),skin:(u,_v,p)=>[p[2],Math.abs(u),Math.abs(u)/span]};}
const whip=(z:number,y:number,l:number,r:number,nu:number):Patch=>({part:4,S:(u,v)=>{const a=v*Math.PI*2,q=r*(1-u*.93);return [Math.cos(a)*q,y+Math.sin(a)*q,z-l*u];},us:spread(0,1,nu),vs:spread(0,1,6),fu:[0,.5,1],fv:[0,1/3,2/3,1],skin:u=>[u*l,.5,u]});
export function eagleRayModel(){return build([disc(EAGLE,[.07,.14,.22,.31,.41,.52,.63,.74,.84,.92,.97,1],14,[.25,.62,1],.5),
 loft(1,[[.06,.150,.108,.080,1,0],[.22,.158,.116,.086,1,.004],[.34,.150,.112,.088,1,.006],[.44,.126,.078,.076,1,-.002],[.53,.102,.040,.052,1,-.018],[.60,.082,.018,.026,1,-.032],[.645,.052,.010,.012,1,-.040],[.660,.003,.002,.002,1,-.042]],[0,1,1.7,2.4,3,3.6,4.2,5,6,7],14,[0,2,4,7],6),
 ...both((_s,m)=>fin(3,([[.075,-.01,-.44],[.125,-.012,-.55],[.110,-.014,-.655]] as V3[]).map(m),([[.012,-.01,-.52],[.035,-.012,-.62],[.090,-.014,-.665]] as V3[]).map(m),[.018,.012,.004],[0,1,0],3,8,{far:false})),
 fin(3,[[0,.025,-.52],[0,.075,-.60],[0,.092,-.665]],[[0,.012,-.66],[0,.045,-.675],[0,.088,-.685]],[.012,.008,.003],[1,0,0],3,6,{far:false}),
 whip(-.48,.008,2.3,.021,18),...both(s=>square(ball(2,[.146*s,.030,.385],[.020,.029,.030],5,8)))]);}
export function stingrayModel(){return build([disc(STING,[.055,.11,.17,.24,.31,.39,.47,.54,.60,.64,.665],14,[.24,.47,.665],.62),
 ...both(s=>ball(1,[.088*s,.080,.205],[.036,.036,.055],5,8,0,[.08*s,.07,.2])),...both(s=>ball(2,[.106*s,.094,.222],[.021,.022,.029],5,8,0,[.08*s,.07,.2])),
 ...both((_s,m)=>fin(3,([[.09,-.01,-.38],[.150,-.012,-.46],[.140,-.014,-.55]] as V3[]).map(m),([[.015,-.01,-.43],[.050,-.012,-.52],[.115,-.014,-.565]] as V3[]).map(m),[.018,.012,.004],[0,1,0],3,8,{far:false})),
 whip(-.41,.022,1.15,.026,12),fin(3,[[0,.045,-.72],[0,.075,-.82],[0,.070,-.90]],[[0,.036,-.76],[0,.055,-.86],[0,.066,-.905]],[.008,.006,.002],[1,0,0],2,6,{far:false})]);}
const FLY=/* glsl */`
// iA: beat, how hard, head turn, head nod. iB: turn
vec3 pose(vec3 p,vec4 s){float x=abs(p.x),w=smoothstep(.10,1.,x),q=iA.x-x*1.15+p.z*.55,A=iA.y;
 if(s.x<3.5){float a=.44*A*w*(.35+.65*x),y=a*sin(q)+.055*w;p.y+=y-.030*A*sin(iA.x-.5);p.x*=1.-.12*w*A*abs(sin(q));p.z-=w*w*.07*A*cos(q);}
 else{float k=s.w*2.3;p.x+=.10*k*sin(uTime*.9-k*1.3)*min(1.,k)+iB.x*k*k*.12;p.y+=-.030*A*sin(iA.x-.5)+.06*k*sin(uTime*.7-k*1.7+1.)-.03*k*k;}
 if(p.z>.15&&x<.2){float k=smoothstep(.2,.6,p.z);p.x+=iA.z*k*(p.z-.15);p.y+=iA.w*k*(p.z-.15);}
 return p;}`;
const SLIDE=/* glsl */`
// iA: beat, how hard, dug in 0..1, lift. iB: turn
vec3 pose(vec3 p,vec4 s){float x=abs(p.x),w=smoothstep(.10,.62,length(vec2(p.x,(p.z+.02)*.9))),A=iA.y;
 if(s.x<3.5){float q=iA.x+p.z*6.2+x*1.5;p.y+=w*A*.105*sin(q)*(1.-.35*smoothstep(.2,.5,p.z))-iA.z*.035*w*w;if(p.x*iB.x>0.)p.y-=abs(iB.x)*x*.05;}
 else{float k=s.w*1.15;p.x+=(.06*sin(uTime*1.1-k*2.)*(1.-.8*iA.z))*k+iB.x*k*k*.18;p.y+=.03*A*k*sin(iA.x-k*3.)-iA.z*.02*k;}
 return p;}`;
const EAGLE_PAINT=/* glsl */`
vec3 top=${col('#16233f')},edge=${col('#34527a')},bel=${col('#f7f5ee')},spot=${col('#f1f6f4')};wet=.65;rim=.5;
if(part>1.5&&part<2.5){a=lfEye(S.yz,.029,${col('#2f3a3a')},${col('#1c2b49')});wet=1.;rim=0.;}
else if(part>3.5){a=mix(top,edge,.3);a=mix(a,spot,lfLine(fract(S.y*3.2),.5,.06)*step(S.y,1.2)*.5);}
else{vec2 q=P.xz*8.6;float px=fwidth(q.x)+fwidth(q.y);vec3 c=lfCell(q);float r=.19+.12*c.y,ring=smoothstep(.055+px*.5,.02,abs(c.z-r)),fill=smoothstep(r,r-.06-px*.5,c.z)*step(.45,c.y),core=smoothstep(.09,.05,c.z)*step(c.y,.45);
 float m=max(max(ring,fill),core)*(1.-smoothstep(.7,1.7,px))+.22*smoothstep(.7,1.7,px);
 vec3 t=mix(top,edge,smoothstep(.45,1.,abs(P.x))*.7);t=mix(t,t*1.35,lfN(P.xz*5.)*.5);float quiet=part>.5&&part<1.5?smoothstep(.36,.46,P.z):0.;t=mix(t,spot,m*(1.-quiet)*.92);
 vec3 b=mix(bel,edge,smoothstep(.72,1.,abs(P.x))*.55);b=mix(b,edge,smoothstep(-.20,-.34,P.z+abs(P.x)*.1)*smoothstep(.35,.8,abs(P.x))*.4);
 for(int i=0;i<5;i++){float at=.235-float(i)*.055;b=mix(b,top,lfLine(P.z+.3*(abs(P.x)-.10),at,.006)*smoothstep(.055,.07,abs(P.x))*smoothstep(.155-.008*float(i),.140-.008*float(i),abs(P.x))*.8);}
 b=mix(b,top,lfLine(P.z,.455-1.5*P.x*P.x,.007)*smoothstep(.085,.07,abs(P.x))*.9);
 a=mix(b,t,smoothstep(-.14,.10,M.y));if(part>.5&&part<1.5){a=mix(a,vec3(.01),smoothstep(.030,.018,length(vec2(P.z-.315,(P.y-.052)*1.5)))*step(.12,abs(P.x))*.85);}}`;
const STING_PAINT=/* glsl */`
vec3 top=${col('#7a6a48')},dk=${col('#4b4130')},lt=${col('#b7a477')},bel=${col('#f4efe2')};wet=.35;rim=.35;
if(part>1.5&&part<2.5){vec2 d=S.yz/.026;a=mix(${col('#d9b04e')},${col('#6b4c1a')},smoothstep(.3,.9,length(d)));a=mix(a,vec3(.005),smoothstep(.42,.34,length(d*vec2(1.,1.25))));a=mix(a,vec3(1.5),smoothstep(.2,.12,length(d-vec2(.25,.36))));a=mix(a,dk,smoothstep(.85,.98,length(d)));wet=1.;rim=0.;}
else{float nz=lfN(P.xz*7.),f=lfN(P.xz*26.);vec3 t=mix(top,lt,smoothstep(.45,.85,nz)*.55);t=mix(t,dk,smoothstep(.5,.15,nz)*.5);t*=.84+.32*f;
 if(part<.5){t=mix(t,dk*.8,lfDot(P.xz*11.,.17,.9)*.55);t=mix(t,lt*1.2,lfDot(P.xz*17.+3.,.12,.9)*.5);t=mix(t,lt*1.15,lfLine(P.x,0.,.006)*step(P.z,.05)*.6);t=mix(t,lt,smoothstep(.93,1.,S.w)*.6);
  t=mix(t,vec3(.02,.015,.01),smoothstep(.030,.016,length((vec2(abs(P.x),P.z)-vec2(.098,.125))*vec2(1.2,.8))));}// the breathing hole behind each eye
 vec3 b=mix(bel,lt,smoothstep(.82,1.,S.w)*.7);if(part<.5){for(int i=0;i<5;i++)b=mix(b,dk,lfLine(P.z+.35*(abs(P.x)-.12),.16-float(i)*.05,.005)*smoothstep(.07,.085,abs(P.x))*smoothstep(.165,.15,abs(P.x))*.7);b=mix(b,dk,lfLine(P.z,.26-2.*P.x*P.x,.007)*smoothstep(.09,.075,abs(P.x))*.8);}
 a=part>3.5?mix(t,dk,S.w*.6):part>.5&&part<1.5?t:mix(b,t,smoothstep(-.14,.10,M.y));
 // sand over its back: thick at the edge, none on the eyes, slides off in patches as it lifts
 float cov=vA.z*1.35-.45+.55*smoothstep(.25,.95,S.w)*step(part,.5)+(nz-.5)*.7+(f-.5)*.35-(part>.5&&part<1.5?.8:0.)-.6*smoothstep(.13,.05,length(vec2(abs(P.x)-.09,P.z-.19)));float sand=smoothstep(.0,.10,cov)*smoothstep(.0,.25,vA.z)*smoothstep(-.1,.3,M.y);a=mix(a,uSand*(.70+.26*lfN(P.xz*60.)),sand);wet*=1.-sand;rim*=1.-sand;}`;
/** How they swim (body.ts): the eagle ray like a bird, leaning far into its bows, its whip follows its way; the stingray low over the sand. */
const EAGLE_SWIMS:Swims={cruise:1.45,push:2,brake:1.2,turn:.8,quick:1.9,climb:.5,nod:.6,lean:.8,most:.65,slip:.07,hold:1.7,bend:1.6,bent:1.3,beat:9},STING_SWIMS:Swims={cruise:1.05,push:3.2,brake:2.2,turn:1.7,quick:2.8,climb:.4,nod:1.2,lean:.22,most:.35,slip:.12,hold:3,bend:.9,bent:1.4,beat:16};
export function createEagleRays(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??(tier>1?1:2),at=o.at??[0,-4,0],R=o.range??15,size=o.scale??1.15,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'eagle-ray',built:once('eagle-ray',eagleRayModel),material:lifeMaterial(o.U,{name:'eagle-ray',pose:FLY,paint:EAGLE_PAINT,step:.008}),n,U:o.U,floor:o.floor,tier,r:1.6*size,from:11,to:17,swim:{...EAGLE_SWIMS,rocks:o.rocks,wide:1.1*size,low:.55}});
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed)*6.28-i*.22;return {m:mover(at[0]+Math.cos(a)*R,at[1]-i*.7,at[2]+Math.sin(a)*R*.8,-a),a,q:i*2.3,amp:.8,s:seed+i,look:0,nod:0};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){for(let i=0;i<all.length;i++){const c=all[i];const m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz);c.a+=dt*1.5/R;
   let tx=at[0]+Math.cos(c.a+.5)*(R-i*1.6),tz=at[2]+Math.sin(c.a+.5)*(R-i*1.6)*.8,ty=at[1]+1.2*Math.sin(t*.13+i)-i*.6;const mid=1-ease(6,14,d);tx+=dx*mid*.6;tz+=dz*mid*.6;const hit=h.hit[i],near=Math.max(hit,1-ease(1.6,3.2,d));tx-=dx*near*5;tz-=dz*near*5;ty+=near*1.4;if(hit>0)m.y+=dt*1.1*hit;/* bumped into: up it goes with big strokes */
   const low=floor(m.x,m.z)+.6;ty=Math.min(-.7,Math.max(ty,low+.2));steer(m,tx,ty,tz,1.45+near*.9,.55,1.0,dt);aside(m,dx,dy,dz,d,1.4,dt);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*3));
   const glide=ease(.35,.75,.5+.5*Math.sin(t*.31+c.s*2));c.amp+=((1-.72*glide*(1-hit)+near*.4+.25*hit)-c.amp)*(1-Math.exp(-dt*(1.4+9*hit)));c.q=(c.q+dt*(1.7+near*1.4+5.5*hit))%6.28318530718;const see=1-ease(3,8,d),k=1-Math.exp(-dt*2);c.look+=(clamp(wrap(Math.atan2(dx,dz)-m.yaw),-.6,.6)*see-c.look)*k;c.nod+=(clamp(dy/Math.max(d,.5),-.6,.6)*see-c.nod)*k;
   h.put(i,m.x,m.y,m.z,0,m.yaw,0,size);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.look;h.iA[j+3]=c.nod;}h.show();}};}
export function createStingray(o:LifeOptions&{range?:number;/** The colour of the sand it lies in (linear). */sand?:V3}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-6,0],R=o.range??6,size=o.scale??1.25,floor=o.floor??(()=>at[1]),seed=o.seed??1,sand=o.sand??[.50,.42,.29];
 const h=herd({name:'stingray',firm:true,floor:o.floor,built:once('stingray',stingrayModel),material:lifeMaterial(o.U,{name:'stingray',pose:SLIDE,paint:STING_PAINT,head:'uniform vec3 uSand;',uniforms:{uSand:{value:sand}},step:.006}),n,U:o.U,tier,r:1*size,from:8,to:13,see:44,swim:{...STING_SWIMS,low:-.05*size}});
 const all=Array.from({length:n},(_,i)=>{const x=at[0]+(hash(seed+i*3)-.5)*R,z=at[2]+(hash(seed+i*3+1)-.5)*R;return {m:mover(x,floor(x,z),z,hash(seed+i)*6.28),q:0,amp:0,dug:1,up:0,go:-1,tx:x,tz:z,wait:14+i*5,shake:0};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){for(let i=0;i<all.length;i++){const c=all[i];const m=c.m,dx=p.x-m.x,dz=p.z-m.z,d=len(dx,p.y-m.y,dz),low=floor(m.x,m.z),hit=h.hit[i];
   if(dt>0){if(h.news[i]){/* off out of the sand, away from you, in a cloud of it (bump.ts); after a ball only a little way */const far=h.news[i]===2?.5:1;h.news[i]=0;const l=len(dx,0,dz)||1,a=escape(h.mesh.knock,i,m.x,m.y+.4,m.z,size,-dx/l,-dz/l),r=R*(.8+.35*h.blow[i*ROW+7])*far;c.go=0;c.shake=0;c.tx=m.x+Math.sin(a)*r;c.tz=m.z+Math.cos(a)*r;c.wait=0;}
    if(c.go<0){c.wait-=dt;if((d<2.4&&c.wait<16)||c.wait<0){c.go=0;const a=d<4?Math.atan2(-dx,-dz)+(hash(t)-.5)*.9:hash(t)*6.28,r=R*(.6+.5*hash(t*2+i));c.tx=clamp(m.x+Math.sin(a)*r,at[0]-R,at[0]+R);c.tz=clamp(m.z+Math.cos(a)*r,at[2]-R,at[2]+R);}
     c.up*=Math.exp(-dt*2.2);c.shake=Math.max(0,c.shake-dt);c.dug+=((c.shake>0?.9:1)-c.dug)*(1-Math.exp(-dt*(c.shake>0?.9:.5)));c.amp+=((c.shake>0?.9:.05)-c.amp)*(1-Math.exp(-dt*4));c.q=(c.q+dt*(c.shake>0?15:1.6))%6.28318530718;m.speed*=Math.exp(-dt*3);m.turn*=Math.exp(-dt*3);m.pitch*=Math.exp(-dt*3);m.roll*=Math.exp(-dt*3);}
    else{c.go+=dt;const l=len(c.tx-m.x,c.tz-m.z),land=l<1.1||c.go>14;c.dug+=(0-c.dug)*(1-Math.exp(-dt*(2.4+12*hit)));/* bumped into it shoots off low over the sand, not up into you */c.up+=((land&&hit<=0?.02:.55+.15*Math.sin(t*.8)-.22*hit)-c.up)*(1-Math.exp(-dt*(land?1.6:1.1+2.5*hit)));c.amp+=((d<3?1.05:.8)+.35*hit-c.amp)*(1-Math.exp(-dt*(3+8*hit)));c.q=(c.q+dt*((d<3?8.5:6)+6*hit))%6.28318530718;
     const y=m.y;steer(m,c.tx,y,c.tz,land?.25:d<3?1.7:1.05,1.1,.45,dt);m.y=y;m.pitch=0;if(land&&c.up<.10){c.go=-1;c.wait=16+hash(t)*16;c.shake=1.6;}}
    m.y+=(low-m.y)*(1-Math.exp(-dt*5));}
   h.put(i,m.x,m.y+(.012+c.up*.9)*size-.030*size*c.dug,m.z,0,m.yaw,0,size);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.dug;h.iA[j+3]=c.up;}h.show();}};}
