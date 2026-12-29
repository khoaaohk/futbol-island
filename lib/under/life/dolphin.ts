/** Bottlenose dolphins, 2.6 m, in twos: the tail beats up and down, they come over to look at you, go round you on their side with one eye on you, dash off, and rise for a breath.
 *  Football idea: partners who always know where the other one is; look up before you move. */
import {abreast,aside,ball,both,build,clamp,col,ease,fin,hash,herd,lifeMaterial,loft,mover,steer,wrap,type Life,type LifeOptions,type V3,once,len} from './kit';
import {SEA} from './act';
import type {Swims} from './body';
const BODY=[[1.230,.004,.003,.003,1,-.056],[1.212,.036,.021,.024,.95,-.054],[1.155,.054,.033,.040,.92,-.048],[1.075,.066,.043,.052,.93,-.038],[1.005,.090,.070,.072,.96,-.022],[.935,.134,.134,.102,.98,-.004],[.80,.182,.184,.162,.98,0],[.55,.232,.222,.228,1,0],[.20,.258,.242,.254,1,0],[-.18,.234,.220,.222,1,0],[-.56,.160,.166,.160,1,.004],[-.86,.082,.108,.100,1,.010],[-1.08,.044,.062,.056,1,.012],[-1.24,.008,.012,.012,1,.010]] as const;
export function dolphinModel(){
 const D=(m:(p:V3)=>V3)=>[([[.150,-.125,.56],[.265,-.225,.44],[.375,-.315,.21]] as V3[]).map(m),([[.140,-.135,.33],[.232,-.222,.255],[.365,-.318,.185]] as V3[]).map(m)] as const;
 return build([loft(0,BODY,[0,1,2,3,3.6,4.2,4.8,5.4,6,6.7,7.4,8.2,9,10,11,12,13],18,[0,2,4,5.4,7,9,11,13],7),
  fin(1,[[0,.195,.13],[0,.330,-.01],[0,.440,-.16],[0,.478,-.285]],[[0,.170,-.255],[0,.275,-.225],[0,.385,-.245],[0,.476,-.292]],[.034,.024,.014,.005],[1,0,0],8,8,{far:1}),
  ...both((s,m)=>{const [f,b]=D(m);return fin(3,f,b,[.030,.020,.007],[.62*s,.78,0],6,8,{far:1});}),
  ...both((_s,m)=>fin(4,([[0,.012,-1.00],[.150,.014,-1.10],[.290,.018,-1.235],[.385,.022,-1.385]] as V3[]).map(m),([[0,.012,-1.215],[.125,.014,-1.262],[.255,.018,-1.315],[.378,.022,-1.392]] as V3[]).map(m),[.034,.022,.013,.005],[0,1,0],8,8,{far:2})),
  ...both(s=>ball(2,[.160*s,.012,.842],[.020,.027,.029],5,8))]);}
const POSE=/* glsl */`
// iA: beat, how hard, head turn, head nod. iB: turn
vec3 pose(vec3 p,vec4 s){
 float x=sign(p.x);if(s.x>2.5&&s.x<3.5){float k=s.w;p.y+=k*(.07*sin(iA.x*.5+1.)+abs(iB.x)*.05);p.z-=k*k*.05*iA.y;p.y-=k*iB.x*x*.07;}
 float t=max(0.,.55-p.z)/1.8,h=max(0.,p.z-.55),q=iA.x+p.z*1.75,A=iA.y*(.004+.300*t*t),o=A*sin(q)-iA.y*.030*h*sin(iA.x+.8),sl=A*1.75*cos(q)-iA.y*.3333*t*sin(q);
 if(s.x>3.5)o+=iA.y*.10*(-1.06-p.z)*cos(q-.5)*2.2;// the flukes give a little behind the beat
 p.z-=(p.y)*sl;p.y+=o;p.x+=iB.x*.13*(p.z-.15)*(p.z-.15);
 float k=smoothstep(.55,1.,p.z);vec3 d=p-vec3(0.,0.,.62);float a=iA.z*k,c=cos(a),i=sin(a);d=vec3(d.x*c+d.z*i,d.y,d.z*c-d.x*i);a=iA.w*k;c=cos(a);i=sin(a);d=vec3(d.x,d.y*c+d.z*i,d.z*c-d.y*i);return d+vec3(0.,0.,.62);}`;
const PAINT=/* glsl */`
vec3 cape=${col('#33475f')},flank=${col('#7f98ae')},belly=${col('#f6e6df')};wet=.8;rim=.45;
if(part<.5){float r=S.y/max(S.y+S.z,.001),z=P.z,w=.025*sin(z*9.+1.)+.03*sin(z*4.3);
 float c1=.27+.17*exp(-(z+.05)*(z+.05)*7.)+.18*smoothstep(-.45,-1.1,z)+w,c2=.64+.10*sin(z*2.6+1.6)+.24*smoothstep(-.35,-1.,z)+w*.5;
 float blaze=smoothstep(.09,.0,abs(r-(c1+.13+.10*smoothstep(.3,-.5,z))))*smoothstep(.75,.25,z)*smoothstep(-.8,-.2,z);
 if(z>.92){float up=smoothstep(-.004,.004,P.y-(-.055+.10*(1.2-z)*.12));c2=mix(c2,.52,smoothstep(.92,1.02,z));c1=mix(c1,.36,smoothstep(.92,1.02,z));r=mix(r,mix(max(r,.60),min(r,.50),up),smoothstep(1.,1.06,z));}
 a=mix(cape,flank,smoothstep(c1-.05,c1+.06,r));a=mix(a,flank*1.28,blaze*.6);a=mix(a,belly,smoothstep(c2-.035,c2+.045,r));
 // the smile: from the tip of the beak back to under the eye, its corner turned up; a dark bridle from the eye to the beak
 float my=-.055+.012*smoothstep(1.21,1.,z)+.028*smoothstep(1.02,.90,z);a=mix(a,cape*.35,lfLine(P.y,my,.0042)*smoothstep(.895,.915,z)*step(z,1.218)*.95);
 vec2 e=vec2(z-.842,P.y-.012);float br=smoothstep(.034,.012,abs(P.y-.012-.10*(z-.842)))*smoothstep(.845,.87,z)*smoothstep(1.06,.96,z);a=mix(a,cape*.8,max(br*.7,smoothstep(.052,.030,length(e*vec2(.8,1.)))*.85)*step(.05,abs(P.x)));
 a=mix(a,vec3(.01),smoothstep(.020,.012,length(vec2(P.x,(z-.80)*1.5)))*step(.1,P.y)*.9);// the blowhole
 a*=.94+.12*lfN(vec2(z*5.,r*9.));
}else if(part>1.5&&part<2.5){a=lfEye(S.yz,.026,${col('#3a2a20')},${col('#2c3d52')});wet=1.;rim=0.;}
else{a=mix(cape*1.12,cape*.8,S.z);if(part>3.5&&M.y<0.)a=mix(a,flank,.55*smoothstep(0.,.3,S.y));if(part>2.5&&part<3.5)a=mix(a,mix(flank,belly,.35),smoothstep(.1,-.4,M.y)*.6);}`;
/** What the body of a dolphin can do (body.ts): 2.6 m, quick for its size, leans well into its turns. */
const SWIMS:Swims={cruise:2.3,push:5,brake:2.6,turn:1.3,quick:2.8,climb:.7,nod:.95,lean:.42,most:.8,slip:.07,hold:2,bend:.9,bent:1.3,bow:0,beat:15};
export function createDolphins(o:LifeOptions&{/** How far round its home it roams (m). */range?:number}):Life{
 const tier=o.tier??0,n=o.n??(tier>1?1:2),at=o.at??[0,-4,0],R=o.range??16,size=o.scale??1,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'dolphin',built:once('dolphin',dolphinModel),material:lifeMaterial(o.U,{name:'dolphin',pose:POSE,paint:PAINT,step:.008}),n,U:o.U,floor:o.floor,tier,r:1.4*size,from:12,to:18,swim:{...SWIMS,span:.46*size}});
 // one plan for the pair: roam, visit (go round the swimmer), dash away; each breathes by itself, the second a moment after the first
 let mood:'roam'|'visit'|'dash'='roam',left=3,a=hash(seed)*6.283,way=1;const all=Array.from({length:n},(_,i)=>{/* on its round already, the second behind the first, and under way */const b=a-i*.16,X=R*(1-i*.09),Z=R*(.8-i*.07),m=mover(at[0]+Math.cos(b)*X,at[1]-i*.4,at[2]+Math.sin(b)*Z,Math.atan2(-Math.sin(b)*X,Math.cos(b)*Z));m.speed=2.2;return {m,q:i*1.9,amp:.6,look:0,nod:0,s:i,/** Strokes, then a glide: seconds left of what it does now. */glide:false,beat:1+i,/** Seconds to its next breath; 0 no, 1 up to it, 2 over and down again. */air:25+i*1.1,up:0,/** 0..1: it leaves the water round you to the one that plays. */wait:0};});
 let stay=-9;/* called by the sonar they do not dash off in the middle of the visit */
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){stay=t+22;if(mood==='dash')mood='roam';/* it comes to go round you, level with you, not to go on with its own round up and down beside you */left=mood==='roam'?0:Math.max(left,16);},update(t,dt,p){
  if(dt>0){const d0=len(p.x-all[0].m.x,p.y-all[0].m.y,p.z-all[0].m.z);left-=dt;
   if(mood==='roam'&&left<0&&d0<24&&len(p.x-at[0],p.z-at[2])<R*2.2){mood='visit';left=16;around(all[0].m,p);}
   else if(mood==='visit'&&(left<0&&t>stay||d0>34)){mood='dash';left=3.2;}else if(mood==='dash'&&left<0){mood='roam';left=14+hash(t+3)*10;a=Math.atan2(all[0].m.z-at[2],all[0].m.x-at[0]);}
   if(mood!=='visit')a+=dt*2.3/R;}
  for(let i=0;i<all.length;i++){const c=all[i];const m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz);let tx,ty,tz,sp:number;const hit=h.hit[i];if(h.news[i]){/* bumped into: right round it goes (kit.ts), and it stays to play */h.news[i]=0;if(mood!=='visit'){mood='visit';around(m,p);}left=Math.max(left,9);}
   if(mood==='visit'){/* round you: from far off it aims past you, near you it keeps its circle (steered by where it is now: a point that ran round you by the clock it caught up with, and then it had to turn about for it) *//* while the other one plays with you (act.ts) it waits its turn outside of that one's rings: on its own small circle it swam right into them, nose to nose */let busy=false;for(let k=0;k<all.length;k++)if(k!==i&&h.busy(k))busy=true;c.wait+=((busy&&!h.busy(i)?1:0)-c.wait)*(1-Math.exp(-dt*2.4));const l=len(dx,dz)||1,r=(3.1+i)*(1-c.wait)+7.2*c.wait+.5*Math.sin(t*.29+i*2.3),k=clamp((l-r)*.42,-1.1,1.32),ox=-dx/l,oz=-dz/l,c_=Math.cos(k),s_=Math.sin(k);tx=m.x+(oz*way*c_-ox*s_)*4;tz=m.z+(-ox*way*c_-oz*s_)*4;/* level with you, hardly up and down */ty=p.y+.07*Math.sin(t*.5+i*2);sp=d>8.4?4:1.85+1.5*c.wait*clamp(r-l,0,1);
    /* the second keeps to the other side of you */if(i>0&&d<=8){const f=all[0].m,q=wrap(Math.atan2(-dx,-dz)-Math.atan2(f.x-p.x,f.z-p.z)-2.5)*way;sp*=1-clamp(q,-1,1)*.16;}}
   else if(mood==='dash'){tx=m.x+Math.sin(m.yaw)*9-dx*.8;tz=m.z+Math.cos(m.yaw)*9-dz*.8;ty=at[1]+.6;sp=5.4;}
   else{const b=a+.7-i*.16;tx=at[0]+Math.cos(b)*R*(1-i*.09);tz=at[2]+Math.sin(b)*R*(.8-i*.07);ty=at[1]+Math.sin(t*.22+i*.5)*1.4-i*.35;sp=2.4+.4*Math.sin(t*.31+i);}
   /* strokes, then a glide: quicker with the one, slower with the other */if(dt>0&&(c.beat-=dt)<0){c.glide=!c.glide;c.beat=c.glide?1.1+hash(t+i)*1.1:2.6+hash(t*1.7+i)*2.6;}const glide=c.glide&&hit<.05&&m.speed>sp*.8&&c.up===0;sp*=glide?.84:1.07;
   /* a breath: up at a slant, its back over the bright line, and down again, all in one bow */if(dt>0){if(mood!=='visit')c.air-=dt;if(c.up===0&&c.air<0&&mood!=='visit')c.up=1;else if(c.up===1&&(m.y>-.52||mood==='visit'||c.air<-22)){c.up=2;c.air=34+hash(t+i)*12;if(m.y>-.9)SEA.bubbles?.(m.x+Math.sin(m.yaw)*.9*size,m.y+.2,m.z+Math.cos(m.yaw)*.9*size,4);}else if(c.up===2&&m.y<-1.5)c.up=0;}
   if(c.up){tx=m.x+Math.sin(m.yaw)*4;tz=m.z+Math.cos(m.yaw)*4;ty=c.up===1?m.y+Math.min(2.4,(-.05-m.y)*1.6):m.y-2.2;sp=2.9;}const near=1-ease(1.3,2.4,d);if(near>0){tx-=dx*near*6;tz-=dz*near*6;}
   const low=floor(m.x,m.z)+.6;ty=Math.min(-.12,Math.max(ty,low+.3));steer(m,tx,ty,tz,sp,mood==='dash'||mood==='visit'?1.3:1.15,.62,dt);aside(m,dx,dy,dz,d,1.35,dt);/* room between them: to the side only, nobody bobs up and down */for(let k=0;k<i;k++){const o=all[k].m,y=(m.y-o.y)/size,room=1.1-y*y;if(room>.01&&!h.busy(i)&&!h.busy(k))abreast(m,o,Math.sqrt(room)*size,.95*size,dt,.5,true);}if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*3));m.y=Math.min(m.y,-.16);
   c.q=(c.q+dt*(1.8+m.speed*1.65)*(glide?.6:1)+dt*7*hit)%6.28318530718;c.amp+=((glide?.10:clamp(.46+m.speed*.13+.7*hit,.4,1.15))-c.amp)*(1-Math.exp(-dt*(2.4+8*hit)));
   const see=1-ease(5,11,d),b=wrap(Math.atan2(dx,dz)-m.yaw),k=1-Math.exp(-dt*3),/* what is behind it, it does not twist its neck for */front=clamp((2.5-Math.abs(b))*1.1,0,1);c.look+=(clamp(b,-.55,.55)*see*front-c.look)*k;c.nod+=(clamp(dy/Math.max(d,.5),-1,1)*.5*see*front-c.nod)*k;
   const side=mood==='visit'?-see*.26*Math.sin(b):0;// its back over to you, further than its turn asks: one eye on you
   h.put(i,m.x,m.y,m.z,0,m.yaw,side,size);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.look;h.iA[j+3]=c.nod;}
  h.show();}};
 /** Which way round you: the way it swims already. */
 function around(m:{x:number;z:number;yaw:number},p:{x:number;z:number}){way=(p.x-m.x)*Math.cos(m.yaw)-(p.z-m.z)*Math.sin(m.yaw)>0?-1:1;}
}
