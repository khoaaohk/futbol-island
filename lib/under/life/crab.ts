/** Red rock crabs: they run sideways in short bursts on eight jointed legs, pick at the sand with one claw after the other, and stand tall with both claws up when you come close.
 *  Football idea: the defender's sidestep: hips low, never crossing your feet, eyes on the ball. */
import {abreast,ball,build,clamp,col,ease,hash,herd,lifeMaterial,loft,mirror,spread,through,round,wrap,type Life,type LifeOptions,type Patch,type V3,once,len} from './kit';
const SHELL=[[.088,.030,.006,.006,1,.080],[.082,.085,.022,.024,.9,.080],[.055,.122,.042,.040,.92,.078],[.005,.136,.056,.046,.95,.076],[-.045,.116,.050,.040,1,.074],[-.080,.076,.030,.026,1,.072],[-.096,.004,.003,.003,1,.070]] as const;
/** A jointed limb: points with a half width at each; a = metres along, b = share along, flex = which limb. */
function limb(part:number,pts:V3[],r:number[],nu:number,nv:number,id:number,flat=.75,far=true):Patch{const n=pts.length-1,R=r.map(v=>[v]),L=pts.slice(1).reduce((s,p,i)=>s+Math.hypot(...p.map((v,k)=>v-pts[i][k])),0);
 const at=(s:number)=>{const i=Math.min(n-1,Math.floor(s)),t=s-i,k=t<.5?2*t*t:1-2*(1-t)*(1-t),m=t+(k-t)*0;return pts[i].map((v,j)=>v+(pts[i+1][j]-v)*m) as V3;};
 return {part,S:(u,v)=>{const s=u*n,a=at(Math.max(0,s-.12)),b=at(Math.min(n,s+.12)),d=b.map((q,i)=>q-a[i]),l=Math.hypot(...d)||1,[x,y,z]=d.map(q=>q/l),c=at(s),h=len(x,z)||1,sx=z/h,sz=-x/h,ux=-y*x/h,uy=h,uz=-y*z/h,w=v*Math.PI*2,q=through(R,s)[0],A=Math.cos(w)*q*flat,B=Math.sin(w)*q;return [c[0]+sx*A+ux*B,c[1]+uy*B,c[2]+sz*A+uz*B];},
  us:spread(0,1,nu),vs:spread(0,1,nv),...(far?{fu:spread(0,1,n),fv:[0,1/3,2/3,1]}:{to:pts[0]}),skin:u=>[u*L,u,id]};}
export function crabModel(){const p:Patch[]=[loft(0,SHELL,[0,.6,1,1.5,2,2.6,3.2,4,5,6],18,[0,1,3,5,6],8)];
 for(const s of [1,-1]){const m=s>0?(q:V3)=>q:mirror,o=s>0?0:4;
  [[.046,.55],[.014,.18],[-.020,-.20],[-.052,-.62]].forEach(([z,a],i)=>{const k=1-.06*Math.abs(i-1.2),q=(x:number,y:number,f:number)=>m([.095+(x-.095)*k,y,z+a*f]);p.push({...limb(3,[q(.095,.070,0),q(.205,.128,.085),q(.282,.066,.150),q(.322,.001,.185)],[.017,.018,.012,.0025],6,6,i+o,.62),/* from afar without the last joint: two centimetres, and it pays for the eyes */fu:[0,1/3,1]});});
  p.push(limb(4,([[.080,.066,.066],[.158,.070,.105],[.140,.076,.165]] as V3[]).map(m),[.018,.020,.017],4,6,o,1),
   {...ball(4,m([.118,.080,.212]),[.032,.036,.052],6,8,o,m([.12,.078,.2])),fu:[0,.5,1],fv:[0,.25,.5,.75,1],skin:()=>[.2,.8,o]},
   limb(5,([[.122,.096,.244],[.110,.106,.284],[.088,.086,.318]] as V3[]).map(m),[.016,.013,.002],4,6,o,1,false),limb(4,([[.116,.066,.244],[.106,.056,.280],[.086,.074,.314]] as V3[]).map(m),[.015,.012,.002],4,6,o,1,false),
   limb(6,([[.040,.098,.066],[.046,.148,.074]] as V3[]).map(m),[.007,.008],1,5,0,1),round(ball(2,m([.047,.158,.076]),[.0135,.0155,.0135],5,8,0,m([.04,.1,.07]))));}
 return build(p);}
const POSE=/* glsl */`
// iA: step, which way (-1 .. 1), claws up, seed. iB: pinch, colour. A foot on the floor goes back as fast as the body goes on (17 rad a metre): it holds the ground
vec3 pose(vec3 p,vec4 s){float A=abs(iA.y);
 if(s.x>2.5&&s.x<3.5){float side=s.w<3.5?1.:-1.,i=mod(s.w,4.),ph=iA.x+i*3.1416*.95+(side>0.?0.:1.57),k=smoothstep(.0,1.,s.z);p.y+=max(0.,sin(ph))*.050*k*A;p.x-=cos(ph)*.054*k*iA.y;p.z+=sin(ph*.5+i)*.006*k*A;}
 else{p.y+=.006*sin(iA.x*2.)*A+.004*sin(uTime*1.3+iA.w*6.)+iA.z*.016;
  if(s.x>3.5&&s.x<5.5){float side=s.w<3.5?1.:-1.,k=length(p.xz-vec2(side*.08,.066)),own=(1.-iA.z)*max(0.,sin(uTime*1.5+(side>0.?0.:3.1416)+iA.w*6.))*(1.-A),up=iA.z*(.95+.15*sin(uTime*3.+side));p.y+=k*up*.75-k*own*.24;p.z-=k*up*.16;p.x+=side*k*up*.20-side*k*own*.10;if(s.x>4.5)p.y+=(p.z-.235)*(.18+.45*iB.x);}
  if(s.x<2.5&&s.x>1.5||s.x>5.5){float k=(p.y-.09);p.x+=k*.22*sin(uTime*.9+p.x*20.+iA.w*4.);}}
 return p;}`;
const PAINT=/* glsl */`
vec3 red=vB.y<.5?${col('#d8361c')}:${col('#e8711c')},hot=${col('#ff8a4a')},deep=vB.y<.5?${col('#5c1420')}:${col('#6b2a12')},blue=${col('#3f6fb8')},pale=${col('#ffe3bd')};wet=.8;rim=.35;
if(part>1.5&&part<2.5){a=vec3(.010,.012,.02);float g=smoothstep(.5,.9,dot(n,normalize(V+vec3(0.,.9,0.))));add=vec3(.75)*smoothstep(.86,.96,dot(n,normalize(V+vec3(.25,.75,0.))));a=mix(a,vec3(.10,.07,.12),g);wet=1.;}
else if(part<.5){float nz=lfN(P.xz*26.),f=lfN(P.xz*70.);a=mix(red,deep,smoothstep(.45,.85,nz)*.75);a=mix(a,hot,smoothstep(.55,.9,f)*.45);a=mix(a,pale,lfDot(P.xz*46.,.17,.9)*.8);
 vec2 g=vec2(abs(P.x),P.z);float groove=smoothstep(.007,.002,abs(length(g-vec2(.0,-.075))-.082))*step(-.03,P.z)+smoothstep(.006,.002,abs(g.x-.045-.25*(.03-P.z)))*step(P.z,.02);a=mix(a,deep*.7,groove*.7);
 a=mix(a,blue,smoothstep(.060,.082,P.z)*.65);a=mix(a,mix(pale,blue,.25),smoothstep(.10,-.45,M.y));float t=smoothstep(.110,.128,abs(P.x)+.02*sin(P.z*150.));a=mix(a,hot,t*.5);ao=.75+.25*smoothstep(.04,.09,P.y);}
else{float j=part>2.5&&part<3.5?S.z*3.:S.z*2.,g=fract(j),nz=lfN(vec2(S.y*60.,S.w*5.));a=mix(red,deep,smoothstep(.5,.9,nz)*.6);a=mix(a,pale,smoothstep(.10,.02,min(g,1.-g))*step(.2,j)*.55);a=mix(a,hot,lfDot(vec2(S.y*70.,S.w*3.+P.z*60.),.18,.8)*.6);
 if(part<3.5)a=mix(a,deep*.6,smoothstep(.82,.97,S.z));else if(part<5.5){a=mix(a,mix(red,blue,.55),smoothstep(.16,.24,P.z)*.45);a=mix(a,vec3(1.,.96,.88),smoothstep(.268,.292,P.z));}else a=mix(hot,pale,.4);a=mix(a,pale,smoothstep(-.2,-.8,M.y)*.35);}`;
export function createCrabs(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??(tier>1?1:2),at=o.at??[0,-6,0],R=o.range??2.2,size=o.scale??1.7,floor=o.floor??(()=>at[1]),seed=o.seed??1;
 const h=herd({name:'crab',firm:true,built:once('crab',crabModel),material:lifeMaterial(o.U,{name:'crab',pose:POSE,paint:PAINT,step:.003}),n,U:o.U,tier,r:.33*size,from:4.5,to:7.5,see:24});
 const all=Array.from({length:n},(_,i)=>{const x=at[0]+(hash(seed+i*3)-.5)*R*1.4,z=at[2]+(hash(seed+i*3+1)-.5)*R*1.4;return {x,z,yaw:hash(seed+i*7)*6.28,tx:x,tz:z,wait:1+i,go:0,dir:1,up:0,q:0,pinch:0,look:0,/* the floor it stands on and its slope, and where that was */y:floor(x,z),fx:0,fz:0,ax:1e9,az:0,aw:0};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){for(let i=0;i<all.length;i++){const c=all[i];const dx=c.x-p.x,dz=c.z-p.z,d=len(dx,p.y-c.y-.2,dz),scared=d<2,hit=h.hit[i];
   if(dt>0){if(h.news[i]){/* claws up, and off sideways */h.news[i]=0;const a=Math.atan2(dx,dz)+(hash(t+i)-.5);c.tx=clamp(c.x+Math.sin(a)*1.9,at[0]-R*1.6,at[0]+R*1.6);c.tz=clamp(c.z+Math.cos(a)*1.9,at[2]-R*1.6,at[2]+R*1.6);c.wait=0;}
    const gx=c.tx-c.x,gz=c.tz-c.z,l=len(gx,gz);let want=0;
    if(l>.12&&c.wait<=0){want=scared?1.25+1.1*hit:.62;const w=Math.atan2(gx,gz),a=wrap(w-Math.PI/2-c.yaw),b=wrap(w+Math.PI/2-c.yaw);if(c.go<.05)c.dir=Math.abs(a)<Math.abs(b)?1:-1;const e=c.dir>0?a:b;c.yaw=wrap(c.yaw+e*(1-Math.exp(-dt*5)));if(Math.abs(e)>.8)want*=.15;}
    else{c.wait-=dt;if(d<3.2){const e=wrap(Math.atan2(-dx,-dz)-c.yaw);c.yaw=wrap(c.yaw+clamp(e,-1.4,1.4)*dt*1.6);}
     if(c.wait<=0&&l<=.12||scared&&c.go<.1&&c.wait<.6){const a=scared?Math.atan2(dx,dz)+(hash(t+i)-.5)*1.5:hash(t*1.3+i)*6.28,r=scared?1.3:R*Math.sqrt(hash(t*2.7+i));c.tx=scared?clamp(c.x+Math.sin(a)*r,at[0]-R*1.6,at[0]+R*1.6):at[0]+Math.sin(a)*r;c.tz=scared?clamp(c.z+Math.cos(a)*r,at[2]-R*1.6,at[2]+R*1.6):at[2]+Math.cos(a)*r;c.wait=scared?0:.01;}
     else if(l<=.12&&c.wait<-.02)c.wait=1.5+hash(t*.7+i)*4;}
    c.go+=(want-c.go)*(1-Math.exp(-dt*7));if(l>.12&&c.go>.03){const v=c.go*c.dir*dt;c.x+=Math.cos(c.yaw)*v;c.z-=Math.sin(c.yaw)*v;if(l<.2)c.wait=1.5+hash(t*.7+i)*4;if(l<.2){c.tx=c.x;c.tz=c.z;}}
    for(let k=0;k<i;k++)abreast(c,all[k],.62*size,0,dt,.5,true);c.q=(c.q+dt*c.go*17)%6283.18530718;c.up+=(Math.max(1.15*hit,d<3?1-ease(2,3,d)*.6:0)-c.up)*(1-Math.exp(-dt*(4+16*hit)));c.pinch=.5+.5*Math.sin(hit>.2?t*17:t*2.1+i*2);}
   // it stands still most of the time: the floor is asked for again when it has gone a centimetre or turned
   if(Math.abs(c.x-c.ax)+Math.abs(c.z-c.az)+Math.abs(c.yaw-c.aw)*.25>.01){c.ax=c.x;c.az=c.z;c.aw=c.yaw;const a=Math.cos(c.yaw)*.25,b=Math.sin(c.yaw)*.25;c.y=floor(c.x,c.z);c.fx=(floor(c.x+a,c.z-b)-floor(c.x-a,c.z+b))/.5;c.fz=(floor(c.x+b,c.z+a)-floor(c.x-b,c.z-a))/.5;}
   h.put(i,c.x,c.y,c.z,Math.atan(clamp(c.fz,-1.2,1.2)),c.yaw,Math.atan(clamp(c.fx,-1.2,1.2)),size);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=clamp(c.go*2.2,0,1)*c.dir;h.iA[j+2]=c.up;h.iA[j+3]=hash(i+seed);h.iB[j]=c.pinch;h.iB[j+1]=i%2;}h.show();}};}
