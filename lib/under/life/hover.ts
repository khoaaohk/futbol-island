/** Three that hang in the water on whirring fins, one program: the saddled puffer that blows itself up when you come close, the lionfish that turns its side to you and opens its fans, and
 *  the little angler of the deep with a lamp of its own on a rod.
 *  Football idea, puffer: the keeper who comes out and makes themself big leaves the least goal to shoot at. Lionfish: jockey; stay side on, look wide, give ground slowly and do not dive in.
 *  Angler: show the ball, let the press come to it, then pass it round them. */
import type {Swims} from './body';
import {apart,aside,ball,both,build,clamp,col,ease,go,hash,herd,leaf,len,lifeMaterial,loft,mover,once,past,sound,spread,TO,tube,wake,wrap,yieldTo,type Life,type LifeOptions,type Patch,type V3} from './kit';
/** z, half width, height over the axis, depth under it, squareness, height of the axis. */
const PUFF=[[.318,.004,.008,.008,1,-.012],[.314,.027,.022,.021,1,-.012],[.300,.036,.032,.031,1,-.012],[.262,.062,.060,.056,1,-.010],[.205,.094,.092,.090,1,-.006],[.120,.120,.114,.120,1,-.002],[.020,.126,.120,.134,1,0],[-.080,.108,.104,.118,1,0],[-.160,.076,.078,.084,1,.002],[-.225,.044,.050,.052,1,.004],[-.272,.026,.037,.035,1,.006],[-.296,.006,.033,.031,1,.006]] as const;
const LION=[[.262,.004,.008,.008,1,-.020],[.256,.022,.020,.020,1,-.020],[.232,.036,.042,.036,1,-.017],[.185,.050,.068,.054,1,-.010],[.120,.060,.090,.072,1,0],[.030,.060,.096,.080,1,0],[-.060,.050,.084,.070,1,.002],[-.135,.034,.060,.050,1,.004],[-.195,.020,.040,.036,1,.006],[-.225,.005,.035,.032,1,.006]] as const;
const LAMP=[[.292,.004,.010,.010,1,-.036],[.284,.078,.050,.052,1,-.036],[.256,.130,.100,.100,1,-.026],[.200,.168,.148,.146,1,-.012],[.110,.188,.180,.176,1,-.002],[.010,.182,.186,.176,1,0],[-.090,.146,.154,.142,1,0],[-.175,.092,.104,.094,1,.002],[-.240,.050,.062,.056,1,.004],[-.290,.028,.044,.040,1,.006],[-.315,.007,.040,.036,1,.006]] as const;
/** Rays from a root line to their tips with the skin cut back between them: a fan, or the spines of a back. a = number of the ray, b = share of its length. */
const rays=(part:number,n:number,root:(r:number)=>V3,tip:(r:number)=>V3,cut:number,nv:number,far:number[]|undefined,bend=0):Patch=>{
 const S=(u:number,v:number):V3=>{const r=u*(n-1),f=r-Math.floor(r),gap=1-Math.abs(2*f-1),k=v*(1-cut*gap),a=root(r),b=tip(r);return [0,1,2].map(q=>a[q]+(b[q]-a[q])*k+(q===2?-bend*k*k:0)) as V3;};
 return {part,S,us:spread(0,1,(n-1)*2),vs:spread(0,1,nv),...(far?{fu:far,fv:[0,1]}:{to:root(0)}),skin:(u,v)=>{const r=u*(n-1),f=r-Math.floor(r);return [r,v*(1-cut*(1-Math.abs(2*f-1))),v];},out:1};};
const C:V3=[0,-.012,.010];
/** A quill of the puffer: b = metres over the skin. Pressed flat it lies under the skin. */
const quill=(a:number,h:number):Patch=>{const r=Math.sqrt(1-h*h),d:V3=[r*Math.cos(a),h,r*Math.sin(a)];let lo=0,hi=.5;
 // out from the middle to the skin of the slack body
 const row=(z:number)=>{let i=0;while(i<PUFF.length-2&&PUFF[i+1][0]>z)i++;const k=clamp((z-PUFF[i][0])/(PUFF[i+1][0]-PUFF[i][0]),0,1);return [1,2,3].map(q=>PUFF[i][q]+(PUFF[i+1][q]-PUFF[i][q])*k);};
 for(let i=0;i<24;i++){const m=(lo+hi)/2,x=d[0]*m,y=C[1]+d[1]*m,z=C[2]+d[2]*m,[w,t,b]=row(z),v=(x/w)**2+(y/(y>0?t:b))**2;if(v<1&&z<PUFF[0][0]&&z>PUFF[PUFF.length-1][0])lo=m;else hi=m;}
 const s=len(d[0],d[2])||1,e:V3=[d[2]/s,0,-d[0]/s],f:V3=[d[1]*e[2],d[2]*e[0]-d[0]*e[2],-d[1]*e[0]],H=.052;
 return {part:8,S:(u,v)=>{const g=v*Math.PI*2,w=.0085*(1-u)+.0004,c=Math.cos(g)*w,q=Math.sin(g)*w,k=lo-.004+H*u;return [0,1,2].map(i=>C[i]+d[i]*k+e[i]*c+f[i]*q) as V3;},us:[0,1],vs:spread(0,1,3),to:[C[0]+d[0]*(lo-.01),C[1]+d[1]*(lo-.01),C[2]+d[2]*(lo-.01)],skin:u=>[a,H*u,u]};};
export function pufferModel(){const n=PUFF.length-1,q:Patch[]=[];for(let i=0;i<54;i++){const h=1-2*(i+.5)/54,a=i*2.39996,z=Math.sqrt(1-h*h)*Math.sin(a);if(z<.80&&z>-.80&&Math.abs(h)<.97)q.push(quill(a,h));}
 return build([loft(0,PUFF,[0,1,2,3,4,4.7,5.4,6.1,7,8,9,10,n],16,[0,2,4,6,8,n],7),...q,
 ...both(s=>ball(2,[.076*s,.046,.186],[.030,.042,.042],6,12,0,[.070*s,.040,.180])),
 {...leaf(3,[[0,.082,-.120],[0,.066,-.165],[0,.050,-.195]],[[0,.160,-.205],[0,.128,-.250],[0,.076,-.250]],4,3,1),fu:[0,1],fv:[0,1]},leaf(3,[[0,-.086,-.130],[0,-.066,-.172],[0,-.050,-.200]],[[0,-.156,-.212],[0,-.126,-.252],[0,-.076,-.252]],4,3,1),
 {...leaf(5,[[0,.034,-.284],[0,.012,-.292],[0,-.012,-.292],[0,-.034,-.284]],[[0,.074,-.420],[0,.030,-.446],[0,-.030,-.446],[0,-.074,-.420]],8,4,1),fu:[0,1],fv:[0,1]},
 ...both((_s,m)=>leaf(4,([[.112,.036,.052],[.117,.004,.060],[.114,-.030,.052]] as V3[]).map(m),([[.190,.070,-.050],[.216,.000,-.066],[.190,-.070,-.050]] as V3[]).map(m),7,4,1,true))]);}
export function lionfishModel(){const n=LION.length-1,D=Math.PI/180;
 // the wide fan on each side: rays from high in front to low behind
 const fan=(m:(p:V3)=>V3)=>rays(7,10,r=>m([.050,.022-.060*r/9,.110-.010*r/9]),r=>{const a=(82-150*r/9)*D,l=.310-.075*Math.abs(r/9-.35);return m([.050+Math.cos(a)*l*.93,.000+Math.sin(a)*l,.080-.085-.080*r/9]);},.40,4,[0,.25,.5,.75,1],.075);
 return build([loft(0,LION,[0,1,2,2.6,3.2,4,4.8,5.6,6.4,7.2,8,n],14,[0,2,4,6,n],6),
 ...both(s=>ball(2,[.042*s,.040,.178],[.018,.0235,.0235],5,10,0,[.040*s,.036,.172])),
 rays(6,12,r=>[(r%2?.004:-.004),.090-.0010*(r-4)*(r-4),.140-.0215*r],r=>[(r%2?.016:-.016),.300-.0021*(r-5)*(r-5),.128-.0315*r],.62,4,[0,.27,.55,.8,1],.020),
 ...both((_s,m)=>fan(m)),
 {...leaf(3,[[0,.060,-.120],[0,.046,-.165],[0,.036,-.195]],[[0,.150,-.195],[0,.140,-.245],[0,.070,-.262]],4,3,1),fu:[0,1],fv:[0,1]},leaf(3,[[0,-.052,-.095],[0,-.044,-.150],[0,-.034,-.190]],[[0,-.150,-.165],[0,-.140,-.230],[0,-.070,-.255]],4,3,1,true),
 {...leaf(5,[[0,.034,-.214],[0,.012,-.222],[0,-.012,-.222],[0,-.034,-.214]],[[0,.098,-.345],[0,.044,-.380],[0,-.044,-.380],[0,-.098,-.345]],8,4,1),fu:[0,1],fv:[0,1]},
 ...both((_s,m)=>leaf(9,([[.022,-.066,.095],[.030,-.070,.055]] as V3[]).map(m),([[.060,-.205,-.030],[.046,-.170,-.070]] as V3[]).map(m),3,4,1,true)),
 ...both((_s,m)=>leaf(10,([[.030,.062,.190],[.036,.062,.176]] as V3[]).map(m),([[.050,.125,.200],[.054,.120,.190]] as V3[]).map(m),1,3,1)),
 ...both((_s,m)=>leaf(10,([[.018,-.028,.246],[.028,-.032,.236]] as V3[]).map(m),([[.034,-.068,.262],[.040,-.066,.250]] as V3[]).map(m),1,2,1))]);}
/** Where the lamp hangs in the angler's own metres (its rod at rest). */
export const LAMP_AT=[0,.235,.440] as const;
export function anglerModel(){const n=LAMP.length-1;return build([loft(0,LAMP,[0,.5,1,1.5,2,2.5,3,3.6,4.3,5,5.8,6.6,7.4,8.2,9,n],20,[0,1,2,3,4,6,8,n],8),
 ...both(s=>ball(2,[.092*s,.084,.206],[.040,.043,.036],7,12,0,[.088*s,.078,.196])),
 tube(11,[[.140,.150,.0125,.0125],[.205,.165,.0085,.0085],[.268,.215,.0068,.0068],[.300,.300,.0058,.0058],[.290,.385,.0050,.0050],[.258,.434,.0044,.0044]],spread(0,5,12),5,[0,2.5,5],3),
 {...ball(12,[0,LAMP_AT[1],LAMP_AT[2]],[.030,.034,.030],7,10),fu:[0,.5,1],fv:spread(0,1,4)},
 {...leaf(3,[[0,.110,-.130],[0,.080,-.185],[0,.060,-.225]],[[0,.200,-.215],[0,.180,-.275],[0,.095,-.290]],5,3,1),fu:[0,1],fv:[0,1]},leaf(3,[[0,-.105,-.130],[0,-.076,-.185],[0,-.056,-.225]],[[0,-.190,-.215],[0,-.170,-.275],[0,-.090,-.290]],5,3,1,true),
 {...leaf(5,[[0,.042,-.300],[0,.015,-.310],[0,-.015,-.310],[0,-.042,-.300]],[[0,.120,-.440],[0,.050,-.480],[0,-.050,-.480],[0,-.120,-.440]],8,4,1),fu:[0,1],fv:[0,1]},
 ...both((_s,m)=>leaf(4,([[.158,.020,-.010],[.160,-.022,.000],[.150,-.062,-.010]] as V3[]).map(m),([[.250,.052,-.120],[.282,-.030,-.130],[.240,-.110,-.110]] as V3[]).map(m),6,4,1,true)),
 // two round baby teeth over the lower lip
 ...both(s=>ball(13,[.050*s,-.052,.279],[.011,.015,.010],4,6))]);}
/** iA: beat, how hard, puffed up 0..1 (lionfish: fans open; angler: the lamp), own number. iB: bend, a second small movement (head up; rod aside). uSkin: 0 puffer, 1 lionfish, 2 angler. */
const HEAD=/* glsl */`uniform float uSkin,uBio;vec2 eyeOn(vec3 p,vec3 c,vec3 ax){vec3 q=p-c,s=normalize(cross(vec3(0.,1.,0.),ax));return vec2(dot(q,s),dot(q,cross(ax,s)));}`;
const POSE=/* glsl */`
vec3 blow(vec3 p,float k){vec3 c=vec3(0.,-.012,.010),q=p-c;float w=k*smoothstep(.322,.225,p.z)*smoothstep(-.292,-.165,p.z);return mix(p,c+q/max(length(q),.001)*vec3(.226,.220,.232),w);}
vec3 pose(vec3 p,vec4 s){float A=iA.y,k=iA.z,ph=iA.w*6.283,sx=sign(p.x),t=max(0.,-.06-p.z);
 if(uSkin<.5){
  if(s.x<.5)p=blow(p,k);
  else if(s.x>7.5){vec3 c=vec3(0.,-.012,.010),d=normalize(p-c);p=blow(p-d*s.z,k)+d*(s.z*k*1.15-.004*(1.-k));}
  else if(s.x<2.5){vec3 e=vec3(sx*.076,.046,.186);p=blow(e,k)+(p-e)*(1.+.20*k);}
  else if(s.x<3.5){vec3 r=vec3(0.,sign(p.y)*.070,-.160);p+=blow(r,k*.8)-r;p.x+=s.w*.055*sin(uTime*11.+ph+sign(p.y));}
  else if(s.x<4.5){vec3 r=vec3(sx*.115,.003,.055);p+=blow(r,k)-r;float f=sin(uTime*(13.+6.*k)+ph+s.y*2.2);p.z+=s.w*.050*f;p.x+=sx*s.w*(.018-.030*f*f);p.y+=s.w*.026*cos(uTime*(13.+6.*k)+ph);}
 }else if(uSkin<1.5){
  if(s.x>6.5&&s.x<7.5){float r=s.y/9.,w=sin(uTime*1.25+ph-r*2.6),d=abs(p.x)-.050,o=mix(.42,1.,k);p.x=sx*(.050+d*o);p.z+=d*(1.-o)*-.75+s.z*s.z*(.040*w-iB.y*.05);p.y+=s.z*s.z*(.026*w)+(p.y*.10)*k*s.z;}
  else if(s.x>5.5&&s.x<6.5){float h=s.z,l=mix(.72,1.,k);p.z-=h*h*(1.-k)*.085;p.y=mix(.085,p.y,mix(1.,l,h));p.x+=h*h*.020*sin(uTime*1.1+s.y*.7+ph);}
  else if(s.x>8.5)p+=vec3(sx*.015,0.,.030)*s.w*sin(uTime*1.4+ph+s.x);
  else if(s.x>2.5&&s.x<3.5)p.x+=s.w*.030*sin(uTime*3.2+ph+p.z*9.);
 }else{
  if(s.x>10.5&&s.x<12.5){float h=s.x>11.5?1.:s.y;h*=h;p.x+=iB.y*h*.16;p.y+=h*.014*sin(uTime*1.1+ph)-abs(iB.y)*h*.03;}
  else if(s.x>2.5&&s.x<3.5)p.x+=s.w*.040*sin(uTime*5.2+ph+p.z*8.);
  else if(s.x>3.5&&s.x<4.5){float f=sin(uTime*6.4+ph+s.y*1.8);p.z+=s.w*.050*f;p.x+=sx*s.w*(.020-.040*f*f);p.y+=s.w*.022*cos(uTime*6.4+ph);}
  else if(s.x<.5||s.x>12.5){float b=.5+.5*sin(uTime*1.3+ph);p*=1.+.012*b*smoothstep(-.1,.1,p.z);}
 }
 float q=iA.x+p.z*8.;p.x+=A*(.55*t*t+.01*t)*sin(q)+iB.x*.9*t*t;if(s.x>4.5&&s.x<5.5)p.x+=A*.040*s.w*sin(q-1.2);
 return p;}`;
/* Puffer: four saddles over the back, narrower towards the belly, with a paler rim; blue lines running out from the eye; the small beak and its smile. Lionfish: stripes, wide, thin, wide, thin. Angler: a row of small lights along the flank. */
const PAINT=/* glsl */`
wet=.6;rim=.4;float k=vA.z,sd=sign(P.x),ink=0.;
if(uSkin<.5){vec3 cream=${col('#fff3e2')},plum=${col('#4a2a4e')},coral=${col('#ff7f5a')},sun=${col('#ffc06a')},teal=${col('#2fc4c9')};
 if(part>1.5&&part<2.5){vec3 ax=normalize(vec3(sd*.80,.10,.60));vec2 d=eyeOn(P,vec3(sd*.076,.046,.186),ax);a=lfEye(d,.0405,mix(${col('#3fb9b4')},${col('#ffd27a')},smoothstep(.55,.95,length(d)/.0405)),cream);wet=1.;rim=0.;}
 else if(part>7.5){a=mix(cream,${col('#ffe3c4')},.5);wet=.3;}
 else if(part<.5){float g=lfN(P.zy*30.),z=P.z,y=P.y;
  float hi=smoothstep(-.035,.075,y+.012*sin(z*40.)),sad=0.;vec4 at=vec4(.182,.072,-.064,-.196),wd=vec4(.030,.040,.038,.028);for(int i=0;i<4;i++){float e=abs(z-at[i]+.10*(y-.05)*(i<2?1.:-1.));sad=max(sad,1.-smoothstep(-.006,.006,e-wd[i]*(.35+.80*hi)));}sad*=smoothstep(-.030,-.012,y+.010*sin(z*55.+vA.w*6.));
  a=mix(cream,${col('#ffd9b0')},smoothstep(-.02,.10,y)*.75);a*=.95+.08*g;
  vec2 q=vec2(z,y+abs(P.x)*.35)*26.;float dots=lfDot(q,.21,.5);a=mix(a,coral*.92,dots*(1.-sad)*smoothstep(-.095,-.045,y)*.90);
  a=mix(a,plum*(.9+.25*g),sad*.96);a=mix(a,teal,lfDot(q*1.35+3.,.13,.4)*sad*.75);
  vec2 e=vec2(z-.186,y-.046);float r=length(e),an=atan(e.y,e.x);a=mix(a,teal,smoothstep(.55,.85,abs(sin(an*5.)))*smoothstep(.044,.050,r)*smoothstep(.088,.070,r)*.70);
  a=mix(a,mix(coral,cream,.45),smoothstep(.050,.0,length(vec2(z-.225,y+.034)))*.55);
  float m=smoothstep(.276,.290,z);a=mix(a,mix(coral,cream,.35),m*.85);float my=-.0135+4.6*P.x*P.x;a=mix(a,plum*.6,lfLine(y,my,.0024)*smoothstep(.268,.282,z));
  a=mix(a,plum*.75,smoothstep(.011,.006,length(vec2(P.z-.078,(P.y-.004)*.38)))*.55);}
 else{float r=abs(fract(S.y*(part>4.5?9.:7.))-.5)*2.;a=mix(coral,sun,smoothstep(.15,.95,S.z));a*=.86+.20*r;a=mix(a,cream,smoothstep(.86,.98,S.z)*.55);a+=a*uKey*.25*S.z;}
}else if(uSkin<1.5){vec3 cream=${col('#ead6c6')},red=${col('#a5262f')},dark=${col('#5a1626')},rose=${col('#ee8a76')};
 if(part>1.5&&part<2.5){vec3 ax=normalize(vec3(sd*.93,.10,.34));a=lfEye(eyeOn(P,vec3(sd*.042,.040,.178),ax),.0228,${col('#ff8f5e')},red);wet=1.;rim=0.;}
 else if(part<.5){float g=lfN(P.zy*26.),z=P.z,y=P.y,w=z+.030*sin(y*26.+1.)+.10*y*y*6.-.012*(g-.5);
  float n0=w*21.,f=fract(n0),b=smoothstep(.06,.13,f)*smoothstep(.62,.55,f),th=smoothstep(.735,.765,f)*smoothstep(.865,.835,f);a=mix(cream,red*(.85+.3*g),b);a=mix(a,red,th*.9);a=mix(a,dark,b*smoothstep(.16,.07,f)*.55);
  a=mix(a,cream,smoothstep(-.045,-.075,y)*.55);a=mix(a,mix(rose,cream,.3),smoothstep(.215,.250,z)*.55);
  float my=-.034+.13*(.255-z)+.012*smoothstep(.040,.068,.255-z);a=mix(a,dark*.55,lfLine(y,my,.0021)*smoothstep(.186,.196,z)*.9);}
 else if(part>5.5&&part<7.5){float r=abs(fract(S.y+.5)-.5)*2.,L=S.z,on=smoothstep(.36,.14,r),bn=smoothstep(.10,.16,abs(fract(L*(part>6.5?5.:4.)+.15*r)-.5)-.10);
  vec3 skin=mix(mix(cream,rose,.45)*.80,red,(1.-bn)*.86);a=mix(skin,mix(cream*.95,dark,bn),on*.85);a=mix(a,cream,smoothstep(.88,.99,L)*on);a+=a*uKey*.14*(1.-on*.6);wet=.12;rim=.2;ao=.62+.38*smoothstep(0.,.35,L);}
 else if(part>9.5)a=mix(red,cream,step(.5,fract(S.z*3.)));
 else{float r=abs(fract(S.y*(part>4.5&&part<5.5?8.:5.))-.5)*2.;a=mix(cream,rose,.25);float dots=smoothstep(.36,.20,abs(fract(S.z*4.5+.5*step(.5,fract(S.y*4.)))-.5))*smoothstep(.45,.75,r);a=mix(a,part>8.5?dark:red,dots*.92);a=mix(a,red,smoothstep(.20,.0,S.z)*.6);a+=a*uKey*.12*S.z;wet=.2;}
}else{vec3 plum=${col('#4b3a86')},deep=${col('#2a2158')},rose=${col('#b98ad0')},mint=${col('#9dffe6')},cream=${col('#fff4e0')},L=vec3(vB.y*.16,.235,.440);float lit=k*(.75+.25*sin(uTime*2.1+vA.w*9.));
 if(part>1.5&&part<2.5){vec3 ax=normalize(vec3(sd*.46,.12,.88));vec2 d=eyeOn(P,vec3(sd*.092,.084,.206),ax);a=lfEye(d,.0400,${col('#6fe0d4')},plum);wet=1.;rim=0.;add+=a*mint*.30*lit;}
 else if(part>11.5&&part<12.5){float c=max(dot(n,V),0.);a=mint*.4;add=mix(vec3(.30,1.,.86),vec3(1.25,1.45,1.3),smoothstep(.25,.95,c))*(.55+.75*lit);wet=0.;rim=0.;}
 else if(part>12.5){a=cream;wet=.8;add+=a*mint*.12*lit;}
 else if(part>10.5){a=mix(plum,mint*.7,smoothstep(.55,1.,S.y)*.7);add+=mint*smoothstep(.7,1.,S.y)*.30*lit;}
 else{float g=lfN(P.zy*17.+P.x*9.),f=lfN(P.zy*60.);
  if(part<.5){a=mix(rose*.9,plum,smoothstep(-.15,.02,P.y+.05*(g-.5)));a=mix(a,deep,smoothstep(.04,.17,P.y)*.75);a*=.88+.20*g+.06*f;
   float mx=abs(P.x),my=-.052+1.9*mx*mx,on=smoothstep(.150,.132,mx)*smoothstep(.150,.185,P.z);a=mix(a,rose*1.05,smoothstep(.026,.008,abs(P.y-my+.014))*on*.65);a=mix(a,deep*.28,lfLine(P.y,my,.0052)*on);
   a=mix(a,mix(rose,${col('#ff9fb0')},.6),smoothstep(.036,.008,length(vec2(mx-.142,P.y+.012)))*step(.1,P.z)*.60);
   float lz=P.z*17.,li=smoothstep(.0080,.0045,length(vec2((fract(lz)-.5)/17.,P.y-.030-.35*P.z*P.z)))*smoothstep(.12,.06,P.z)*smoothstep(-.27,-.22,P.z)*step(.03,mx);a=mix(a,mint,li*.8);add+=mint*li*(.35+.5*uBio);}
  else{float r=abs(fract(S.y*6.)-.5)*2.;a=mix(plum,rose,.25+.55*S.z);a*=.84+.24*r;}
  vec3 to=L-P;float q=dot(to,to);add+=a*mint*lit*(.085/(.028+q))*max(0.,.35+.65*dot(M,normalize(to)))*.55;}
}`;
/** They hang on their fins and go any way, slowly (body.ts). */
const PUFF_SWIMS:Swims={cruise:.5,fast:2,push:2,brake:1.6,turn:1.9,quick:3,climb:.3,nod:1.2,lean:.06,most:.12,hover:1.1,hold:3,bend:.5,bent:.8,beat:14},LION_SWIMS:Swims={cruise:.4,push:3.4,turn:1.5,quick:2.2,climb:.1,nod:.6,lean:.08,most:.12,hover:1,hold:5,bend:.36,bent:.6,beat:9},LAMP_SWIMS:Swims={cruise:.5,push:2.4,turn:1.3,quick:3,climb:0,nod:.8,lean:.03,most:.05,hover:1.7,hold:5,bend:.8,bent:1,beat:9};
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'hover',pose:POSE,paint:PAINT,head:HEAD,uniforms:{uSkin:{value:skin}},step:.005,side:2});
/** The puffer: pokes about in one place; come close and it is a ball, wait and it lets the water out again. */
export function createPuffers(o:LifeOptions):Life{
 const tier=o.tier??0,n=o.n??[2,1,1][tier],at=o.at??[0,-5,0],size=o.scale??1.6,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'puffer',built:once('puffer',pufferModel),material:look(o,0),n,U:o.U,floor:o.floor,tier,r:.42*size,from:8,to:12.5,see:44,swim:{...PUFF_SWIMS,span:.33*size,rocks:o.rocks,wide:.42*size,low:.20*size}}),P=h.P,wide=.42*size,gap=.95*size;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*3.1)*6.283;return {m:wake(mover(at[0]+Math.cos(a)*1.2,at[1],at[2]+Math.sin(a)*1.2,a),floor,.5*size),q:i*2,amp:.5,big:0,want:0,calm:0,dash:0,next:1+hash(seed+i)*3,gx:0,gy:0,gz:0,s:seed+i*4.7};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const c of all){c.want=1;c.calm=1.1;}},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz);
   const hit=h.hit[i];h.news[i]=0;if(d<2.8||hit>0){c.want=1;c.calm=2.4;}else if(d>3.5&&(c.calm-=dt)<0&&c.want){c.want=0;c.dash=.8;}
   if((c.next-=dt)<0){c.next=3+hash(t+c.s)*4;const a=hash(t*1.3+c.s)*6.283,r=.5+hash(t*1.7+c.s)*1.3;c.gx=Math.cos(a)*r;c.gz=Math.sin(a)*r;c.gy=(hash(t*2.1+c.s)-.45)*.7;}
   c.big+=(c.want-c.big)*(1-Math.exp(-dt*(c.want?5.5+14*hit:1.7)));c.dash=Math.max(0,c.dash-dt);sound(m,floor);const low=m.fy+(.24+.16*c.big)*size,ty=Math.min(-.6,Math.max(at[1]+c.gy+c.big*.25,low+.06));
   TO[0]=at[0]+c.gx-dx*c.big*.5;TO[1]=ty;TO[2]=at[2]+c.gz-dz*c.big*.5;TO[3]=c.big>.3?.22:c.dash>0?1.1:.38;TO[4]=c.big>.3?.7:1.7;TO[5]=.3;TO[6]=dt;go(m);yieldTo(m,p,1.45,dt);past(m,o.rocks,wide,dt);if(i)apart(m,all[i-1].m,gap,dt);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*6));if(m.y>-.45)m.y=-.45;
   c.q=(c.q+dt*(3.2+m.speed*7+c.dash*9))%6.28318530718;c.amp+=((c.big>.3?.25:.6+c.dash)-c.amp)*(1-Math.exp(-dt*3));const w=c.big*(1-c.big*.45);
   P[0]=m.x;P[1]=m.y+.02*Math.sin(t*1.5+c.s);P[2]=m.z;P[3]=.10*c.big*Math.sin(t*1.7+c.s);P[4]=m.yaw;P[5]=.22*w*Math.sin(t*2.6+c.s);P[6]=size*(1-.12*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.big*(1+.24*hit);/* rounder still when you knock against it: a ball that rolls away */h.iA[j+3]=hash(c.s);}
  h.show();}};}
const HERE={x:0,y:0,z:0};
/** The lionfish: hangs by its rock. Near you it turns its side to you, opens its fans and gives ground a little at a time. */
export function createLionfish(o:LifeOptions):Life{
 const tier=o.tier??0,n=o.n??[2,1,1][tier],at=o.at??[0,-5,0],size=o.scale??1.55,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'lionfish',built:once('lionfish',lionfishModel),material:look(o,1),n,U:o.U,floor:o.floor,tier,r:.45*size,from:8,to:12.5,see:44,swim:{...LION_SWIMS,span:.28*size,rocks:o.rocks,wide:.42*size,low:.30*size}}),P=h.P,wide=.42*size,gap=1.05*size;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*2.3)*6.283;return {x:Math.cos(a)*.9*i,y:i*.35,z:Math.sin(a)*.9*i,vx:0,vz:0,yaw:a,turn:0,open:.35,q:i*2,side:hash(seed+i)<.5?1:-1,ask:0,low:-1e3,s:seed+i*5.3};});let heard=-9;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],px=at[0]+c.x,pz=at[2]+c.z;let py=at[1]+c.y+.10*Math.sin(t*.55+c.s);const dx=p.x-px,dy=p.y-py,dz=p.z-pz,d=len(dx,dy,dz),near=1-ease(3,5.8,d),hi=clamp(1-(t-heard)/3,0,1),hit=h.hit[i];h.news[i]=0;
   const to=near>.05?Math.atan2(dx,dz)+c.side*(1.25-.45*near):Math.sin(t*.09+c.s)*2.6+c.s,g=wrap(to-c.yaw)*(1-Math.exp(-dt*1.5)),lim=1.5*dt,step=clamp(g,-lim,lim);c.yaw=wrap(c.yaw+step);c.turn+=((dt>0?clamp(step/dt*.6,-1,1):0)-c.turn)*(1-Math.exp(-dt*3));
   // it gives ground slowly, never further than two and a half metres from its rock, and comes back when you leave
   const f=Math.max(0,2.3-d)*.9,l=len(dx,dz)||1,home=len(c.x,c.z),back=home>2.4?1.4:.12;c.vx+=((-dx/l*f-c.x*back*(f>0&&home<2.4?.1:1))-c.vx)*(1-Math.exp(-dt*2));c.vz+=((-dz/l*f-c.z*back*(f>0&&home<2.4?.1:1))-c.vz)*(1-Math.exp(-dt*2));c.x+=c.vx*dt;c.z+=c.vz*dt;HERE.x=at[0]+c.x;HERE.y=py;HERE.z=at[2]+c.z;past(HERE,o.rocks,wide,dt);c.x=HERE.x-at[0];c.z=HERE.z-at[2];if(i)apart(c,all[i-1],gap,dt);
   if(--c.ask<0){c.ask=5;c.low=floor(at[0]+c.x,at[2]+c.z)+.32*size;}const low=c.low;if(py<low)py=low;if(py>-.5)py=-.5;
   c.open+=(Math.max(near,hi,1.25*hit,.30+.20*Math.sin(t*.35+c.s))-c.open)*(1-Math.exp(-dt*(2.2+14*hit)));c.q=(c.q+dt*(1.5+len(c.vx,c.vz)*5))%6.28318530718;
   P[0]=at[0]+c.x;P[1]=py;P[2]=at[2]+c.z;P[3]=.10+.05*Math.sin(t*.4+c.s);P[4]=c.yaw;P[5]=.05*Math.sin(t*.7+c.s);P[6]=size*(1-.14*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=.5;h.iA[j+2]=c.open;h.iA[j+3]=hash(c.s);h.iB[j+1]=near;}
  h.show();}};}
/** The angler: its lamp hangs still in the dark, the fish swings about behind it and looks at you. (The lamp stays at `at`, so the glow round it can stand still, cast.ts.) */
export function createAngler(o:LifeOptions):Life{
 const tier=o.tier??0,n=1,at=o.at??[0,-5,0],size=o.scale??1.8,seed=o.seed??1,floor=o.floor??(()=>-1e3);
 const h=herd({name:'angler',floor:o.floor,built:once('angler',anglerModel),material:look(o,2),n,U:o.U,tier,r:.52*size,from:9,to:13.5,see:52,firm:true,swim:{...LAMP_SWIMS,low:.20*size}}),P=h.P;
 let yaw=hash(seed)*6.283,/** How quickly it turns now (rad/s). */going=0,turn=0,q=0,lamp=.7,swing=0,heard=-9,ask=0,low=-1e3;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  if(h.news[0]){/* its lamp flutters */h.news[0]=0;heard=t;}
  const bx=at[0]-Math.sin(yaw)*LAMP_AT[2]*size,bz=at[2]-Math.cos(yaw)*LAMP_AT[2]*size,dx=p.x-bx,dy=p.y-at[1],dz=p.z-bz,d=len(dx,dy,dz),near=1-ease(3.5,8,d),hi=clamp(1-(t-heard)/2.2,0,1);
  // looks at you from behind its lamp; you come round, it comes round
  const to=near>.05&&d>.9?Math.atan2(p.x-at[0],p.z-at[2]):Math.sin(t*.07+seed)*2.4+seed,want=clamp(wrap(to-yaw)*1.3,-1.1,1.1);/* its lamp hangs still, a heavy body swings behind it: it gathers way and loses it again */going+=(want-going)*(1-Math.exp(-dt*2.6));yaw=wrap(yaw+going*dt);turn+=(clamp(going*.8,-1,1)-turn)*(1-Math.exp(-dt*3));swing+=(clamp(-turn*.7+.35*Math.sin(t*.8+seed),-1,1)-swing)*(1-Math.exp(-dt*2));
  lamp+=((.55+.45*near+(hi>0?.5*Math.sign(Math.sin(hi*22)):0))-lamp)*(1-Math.exp(-dt*(hi>0?14:3)));q=(q+dt*(2.2+Math.abs(turn)*4))%6.28318530718;
  const pitch=clamp(-dy/Math.max(d,1)*.35*near,-.3,.3)+.05*Math.sin(t*.6+seed),s=Math.sin(yaw),c=Math.cos(yaw),lx=swing*.16*size,ly=(LAMP_AT[1]+.014*Math.sin(t*1.1+hash(seed)*6.283)-Math.abs(swing)*.03)*size,lz=LAMP_AT[2]*size,cp=Math.cos(pitch),sp=Math.sin(pitch),Y=ly*cp-lz*sp,Z=ly*sp+lz*cp;
  let y=at[1]-Y;if(--ask<0){ask=5;low=floor(at[0]-s*lz,at[2]-c*lz)+.24*size;}if(y<low)y=low;
  P[0]=at[0]-(lx*c+Z*s);P[1]=y;P[2]=at[2]-(-lx*s+Z*c);P[3]=pitch;P[4]=yaw;P[5]=0;P[6]=size;h.place(0);h.iA[0]=q;h.iA[1]=.35+Math.abs(turn)*.5;h.iA[2]=clamp(lamp,0,1.4);h.iA[3]=hash(seed);h.iB[1]=swing;
  h.show();}};}
