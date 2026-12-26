/** Seahorses holding on to a blade of sea grass: bony rings, a small crown, a tail that curls, a back fin that beats too fast to see. They sway with the water and turn their heads after you.
 *  Football idea: hold your position; stay anchored and let the game move round you. */
import {ball,both,build,clamp,col,ease,hash,herd,leaf,lifeMaterial,loft,square,tube,wrap,type Life,type LifeOptions,type V3,once,len,ROW} from './kit';
/** y, z, half width, half depth: neck, chest, belly, and the tail curled forward round the grass. One unit tall. */
const BODY=[[.905,-.050,.040,.040],[.84,-.075,.050,.055],[.76,-.080,.060,.070],[.66,-.050,.084,.102],[.55,-.005,.102,.132],[.45,.012,.094,.122],[.355,-.006,.066,.080],[.265,-.034,.046,.052],[.175,-.040,.036,.040],[.095,-.012,.030,.031],[.050,.040,.025,.025],[.056,.100,.021,.021],[.108,.128,.017,.017],[.150,.098,.013,.013],[.138,.058,.010,.010],[.108,.060,.004,.004]] as const;
const HEAD=[[-.125,.010,.012,.012,1,.905],[-.10,.036,.045,.050,1,.905],[-.045,.054,.062,.064,1,.908],[.015,.056,.060,.058,1,.904],[.070,.042,.040,.044,1,.893],[.115,.025,.023,.028,1,.880],[.175,.019,.018,.020,1,.868],[.245,.019,.019,.020,1,.857],[.285,.026,.025,.024,1,.852],[.302,.019,.017,.017,1,.851],[.304,.002,.002,.002,1,.851]] as const;
export function seahorseModel(){
 const grass=(x:number,z:number,h:number,k:number)=>leaf(6,[[x-.016,0,z],[x-.018+k*.05,h*.5,z+.01],[x+k*.22,h,z+.03]],[[x+.016,0,z+.008],[x+.018+k*.05,h*.5,z+.018],[x+k*.22+.003,h,z+.032]],6,1,0,true);
 return build([tube(0,BODY,[0,.6,1.2,1.8,2.4,3,3.5,4,4.5,5,5.6,6.2,7,8,9,9.6,10.2,10.8,11.4,12,12.6,13.2,14,15],10,[0,2,4,6,9,11,13,15],4),
  loft(1,HEAD,[0,1,1.6,2.2,3,3.6,4.2,5,6,7,8,9,10],10,[0,2,4,7,10],4),
  tube(3,[[.955,-.050,.026,.026],[.985,-.056,.014,.014],[1.015,-.060,.026,.026],[1.030,-.062,.034,.034],[1.022,-.061,.004,.004]],[0,1,2,3,4],10,undefined,0,{to:[0,.95,-.05],wob:(u,a)=>1+(u>1.5?.30:0)*Math.cos(a*5)}),
  leaf(4,[[0,.600,-.145],[0,.520,-.125],[0,.440,-.100]],[[0,.660,-.255],[0,.540,-.275],[0,.415,-.220]],8,2,1),
  ...both((_s,m)=>leaf(5,([[.045,.895,-.075],[.048,.870,-.082],[.046,.845,-.080]] as V3[]).map(m),([[.085,.915,-.135],[.098,.868,-.150],[.082,.822,-.135]] as V3[]).map(m),4,1,1)),
  ...both(s=>ball(1,[.043*s,.918,.010],[.024,.027,.027],4,8,1,[.04*s,.91,.01])),...both(s=>square(ball(2,[.053*s,.919,.013],[.018,.021,.021],5,9,0,[.04*s,.91,.01]))),
  grass(0,.088,1.15,.5),grass(-.03,.115,.82,-1),grass(.035,.120,.66,1.2)]);}
const POSE=/* glsl */`
// iA: seed, head turn, head nod, how far up the blade. iB: colour, curled up (bumped into), leaned aside x, z
vec3 sway(vec3 p,float y){float t=uTime*.75+iA.x*6.;p.xz+=min(y*y,1.3)*iB.zw;p.y-=.35*min(y*y,1.3)*dot(iB.zw,iB.zw);p.x+=y*y*(.10*sin(t)+.04*sin(t*2.3+1.));p.z+=y*y*(.07*sin(t*.8+2.)+.05);return p;}
vec3 pose(vec3 p,vec4 s){
 if(s.x>5.5)return sway(p,p.y*.9);
 if(s.x>3.5&&s.x<4.5){p.x+=s.w*.030*sin(uTime*21.-s.y*8.+iA.x*9.);}
 if(s.x>4.5&&s.x<5.5){p.z+=s.w*.022*sin(uTime*24.+s.y*5.);}
 float k=smoothstep(.72,.90,p.y);if(k>0.){vec3 o=vec3(0.,.85,-.06),d=p-o;float a=iA.y*k,c=cos(a),i=sin(a);d=vec3(d.x*c+d.z*i,d.y,d.z*c-d.x*i);a=iA.z*k;c=cos(a);i=sin(a);d=vec3(d.x,d.y*c+d.z*i,d.z*c-d.y*i);p=o+d;}
 float b=1.+.02*sin(uTime*1.3+iA.x*5.);if(p.y>.3&&p.y<.75)p.x*=b;
 if(iB.y>0.){float a=iB.y*1.15*smoothstep(.26,.95,p.y),c=cos(a),i=sin(a);vec3 d=p-vec3(0.,.28,0.);p=vec3(0.,.28,0.)+vec3(d.x,d.y*c-d.z*i,d.z*c+d.y*i);}
 p.y+=iA.w-.16*iB.y;vec3 q=sway(p,p.y*.9);float lean=smoothstep(.12,.6,p.y);q.z-=lean*.04*sin(uTime*.6+iA.x*3.);return q;}`;
const PAINT=/* glsl */`
float kind=vB.x;vec3 c1=kind<.5?${col('#f2a51f')}:kind<1.5?${col('#d8486a')}:kind<2.5?${col('#8a5fd0')}:${col('#3aa68c')},c2=kind<.5?${col('#ffe08a')}:kind<1.5?${col('#ffb3a6')}:kind<2.5?${col('#e3b8ff')}:${col('#c9f5c0')},c3=kind<.5?${col('#a8480f')}:kind<1.5?${col('#7a1b46')}:kind<2.5?${col('#3a2478')}:${col('#14524f')};
wet=.45;rim=.4;
if(part>5.5){a=mix(${col('#2f6b34')},${col('#a8c95a')},S.y);a*=.85+.3*smoothstep(.3,.7,abs(S.z-.5));wet=.1;ao=.55+.45*S.y;}
else if(part>1.5&&part<2.5){vec2 d=S.yz/.021;float l=length(d);a=mix(c2,c1,.4);a=mix(a,c3,.8*smoothstep(.4,.9,abs(sin(atan(d.y,d.x)*5.)))*smoothstep(.5,.65,l));a=mix(a,vec3(.004),smoothstep(.56,.48,l));a=mix(a,vec3(1.6),smoothstep(.22,.14,length(d-vec2(.20,.24))));wet=1.;rim=0.;}
else if(part>3.5){float f=abs(fract(S.y*9.)-.5)*2.;a=mix(c2,c1,smoothstep(.3,.8,f)*.6);a=mix(a,c3,smoothstep(.72,.80,S.z)*smoothstep(.98,.90,S.z)*.7);wet=.1;}
else{float nz=lfN(vec2(atan(P.x,P.z+.02)*3.,P.y*16.));a=mix(c1,c2,smoothstep(.45,.85,nz)*.35);
 if(part<.5){// the bony rings: a lit edge over a dark groove, a knob where each crosses a ridge
  float fr=S.y*15.,dens=fr<7.?2.6:3.4,g=fract(fr*dens),px=fwidth(fr)*dens,ridge=abs(fract(S.z*3.5+.25)-.5)*2.,on=1.-smoothstep(.35,.9,px);
  a=mix(a,c3,smoothstep(.30,.05,abs(g-.12))*.55*on);a=mix(a,c2,smoothstep(.22,.05,abs(g-.55))*(.30+.55*smoothstep(.45,.12,ridge))*on);n=normalize(n+vec3(0.,(g-.5)*.9*on,0.));
  a=mix(a,mix(a,c2,.65),smoothstep(.55,.95,S.z)*step(S.y,.5));a=mix(a,c3,smoothstep(.55,1.,S.y)*.30*step(.5,fract(S.y*9.)));
  a=mix(a,c3,smoothstep(.35,.0,S.z)*.35);
 }else{a=mix(a,c2,smoothstep(.02,-.6,M.y)*.55);if(part<1.5&&P.z>.09)a=mix(a,mix(c3,c2,step(.5,fract(P.z*17.))),.55*smoothstep(.09,.12,P.z));if(part<1.5){float gil=smoothstep(.05,.03,abs(length(vec2(P.z+.055,P.y-.885))-.045))*step(P.z,-.03);a=mix(a,c3,gil*.35);a=mix(a,c2,lfDot(vec2(P.z,P.y)*34.,.18,.6)*.6*step(S.w,.5));}if(part>2.5)a=mix(c1,c2,smoothstep(.975,1.02,P.y));}
 a*=.90+.2*nz;}`;
export type HorseSpot=[x:number,z:number,yaw:number,kind:0|1|2|3];
export function createSeahorses(o:LifeOptions&{spots?:readonly HorseSpot[]}):Life{
 const tier=o.tier??0,at=o.at??[0,-6,0],size=o.scale??.52,floor=o.floor??(()=>at[1]),seed=o.seed??1,spots=o.spots??Array.from({length:o.n??3},(_,i):HorseSpot=>[at[0]+Math.sin(i*2.4)*.55*(i?1:0),at[2]+Math.cos(i*2.4)*.55*(i?1:0),hash(seed+i)*1.4-.7,(i%4) as 0|1|2|3]),n=spots.length;
 const h=herd({name:'seahorse',firm:true,floor:o.floor,built:once('seahorse',seahorseModel),material:lifeMaterial(o.U,{name:'seahorse',pose:POSE,paint:PAINT,step:.004,side:2}),n,U:o.U,tier,r:.6*size,from:4.5,to:7,see:22}),look=new Float32Array(n*2);
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){for(let i=0;i<n;i++){const [x,z,yaw,kind]=spots[i],y=floor(x,z)-.02,dx=p.x-x,dy=p.y-y-.85*size,dz=p.z-z,d=len(dx,dy,dz),see=1-ease(2.5,6,d),b=wrap(Math.atan2(dx,dz)-yaw),k=1-Math.exp(-dt*1.6),own=.35*Math.sin(t*.37+i*2);
  look[i*2]+=((Math.abs(b)<2?clamp(b,-.8,.8):0)*see+own*(1-see)-look[i*2])*k;look[i*2+1]+=(clamp(dy/Math.max(d,.3),-.35,.4)*see-.05-look[i*2+1])*k;
  h.put(i,x,y,z,0,yaw,0,size*(.88+.24*hash(i+seed)));const j=i*4;h.iA[j]=hash(i*3+seed);h.iA[j+1]=look[i*2];h.iA[j+2]=look[i*2+1];h.iA[j+3]=.07+.06*Math.sin(t*.29+i*1.7);h.iB[j]=kind;const l=i*ROW,X=h.blow[l],Z=h.blow[l+2],c=Math.cos(yaw),s=Math.sin(yaw);h.news[i]=0;h.iB[j+1]=h.hit[i];h.iB[j+2]=clamp((X*c-Z*s)/size,-.9,.9);h.iB[j+3]=clamp((X*s+Z*c)/size,-.9,.9);}h.show();}};}
