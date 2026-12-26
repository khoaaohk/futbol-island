/** Garden eels: a field of thin eels, each in a burrow of its own in the sand, all with their faces to the current, where the food drifts in from. Swim close and they sink into the sand, the nearest first; swim on and they come up again, slowly.
 *  Football idea: everybody keeps the own place and the same distance to the next, and all look where the ball comes from; together they cover the whole field. */
import {ball,build,col,hash,herd,lifeMaterial,tube,type Life,type LifeOptions,type V3,once} from './kit';
/** y, z, half width, half depth, one unit tall: straight up out of the sand, a bent neck, a small blunt head. */
const BODY=[[-.30,0,.048,.048],[.14,0,.048,.048],[.40,-.022,.047,.047],[.60,.004,.045,.045],[.745,.070,.044,.045],[.835,.165,.047,.048],[.855,.250,.044,.043],[.842,.318,.028,.025],[.836,.344,.006,.006]] as const;
export function eelModel(){return build([tube(0,BODY,[0,1,2,3,4,5,6,7,8],6,[0,3,5,8],3),
 // the sand it has pushed out of its hole
 {...ball(1,[0,-.012,0],[.13,.05,.13],3,8),us:[0,.28,.5],to:[0,-.02,0]}]);}
const POSE=/* glsl */`
// iA: seed, how far out (0..1), turn of the head, kind. iB: size of its sway
vec3 pose(vec3 p,vec4 s){if(s.x>.5)return p;
 p.y-=(1.-iA.y)*1.12;float k=clamp(p.y,0.,1.),t=uTime*(.75+.35*iA.x)+iA.x*6.283;
 // the current leans on it, and it answers with slow waves; the head looks about
 p.x+=k*k*(.17*sin(t)+.06*sin(t*2.1+1.)+iA.z*.22)+.045*k*sin(t*1.1-p.y*5.);p.z+=k*k*(-.12+.09*sin(t*.63+2.))+.05*k*sin(t*1.3-p.y*4.5);return p;}`;
const PAINT=/* glsl */`
if(part>.5){a=uSand*(.82+.22*lfN(P.xz*60.));wet=0.;rim=0.;ao=.62+.38*smoothstep(.036,.10,length(P.xz));}
else{wet=.5;rim=.45;vec2 q=vec2(S.z*2.,P.y*9.);
 if(iKind<.5){/* spotted: white with black spots, two large dark marks */a=mix(${col('#f3ead8')},${col('#cdb9a2')},.35*lfN(vec2(S.z*5.,P.y*22.)));float d=lfDot(vec2(S.z*5.+P.y*3.,P.y*24.),.20,.8);a=mix(a,${col('#2a1c22')},d*.9);a=mix(a,${col('#2a1c22')},(smoothstep(.040,.028,abs(P.y-.62))+smoothstep(.034,.024,abs(P.y-.36)))*smoothstep(.95,.45,S.z));}
 else{/* splendid: orange and white rings */float r=fract(P.y*5.2+.15),w=fwidth(P.y*5.2);a=mix(${col('#ff9a44')},${col('#fff7ea')},smoothstep(.50-w,.50+w,r)*(1.-smoothstep(1.-2.*w,1.,r)));a=mix(a,${col('#d8601a')},.25*(1.-S.z)*step(r,.5));}
 /* its eye: large and dark, a pale ring */vec2 e=vec2(P.z-.238,P.y-.872);float l=length(e);a=mix(a,vec3(1.,.96,.86),smoothstep(.0215,.018,l)*step(.006,abs(P.x)));a=mix(a,vec3(.006,.007,.012),smoothstep(.0155,.013,l)*step(.006,abs(P.x)));add=vec3(.8)*smoothstep(.0062,.0044,length(e-vec2(.004,.006)))*step(.006,abs(P.x));
 /* the mouth */a=mix(a,a*.45,smoothstep(.004,.001,abs(P.y-.838+.10*(P.z-.30)))*smoothstep(.275,.295,P.z));
 ao=.55+.45*smoothstep(0.,.22,P.y);}`;
export function createEels(o:LifeOptions&{/** Half the width of the field (m). */range?:number;/** The colour of the sand (linear). */sand?:V3}):Life{
 const tier=o.tier??0,at=o.at??[0,-9,0],R=o.range??3.8,seed=o.seed??1,floor=o.floor??(()=>at[1]),n=o.n??[34,26,16][tier],size=o.scale??1.12,/* orange and white rings more often: they are seen from further away */kind=hash(seed*1.7)<.34?0:1,
  h=herd({name:'eel',firm:true,built:once('eel',eelModel),material:lifeMaterial(o.U,{name:'eel',pose:POSE,paint:PAINT.replaceAll('iKind','vA.w'),head:'uniform vec3 uSand;',step:.004,uniforms:{uSand:{value:o.sand??[.74,.62,.52]}}}),n,U:o.U,tier,r:.6*size,from:7,to:11,see:34});
 // a seed head's order with a little disorder: every one has about the same room round it
 const X=new Float32Array(n),Z=new Float32Array(n),Y=new Float32Array(n),out=new Float32Array(n).fill(1),big=new Float32Array(n),shy=new Float32Array(n),yaw=hash(seed*2.3)*6.283;let still=false;
 for(let i=0;i<n;i++){const a=i*2.39996+seed,q=R*Math.sqrt((i+.5)/n);X[i]=at[0]+Math.cos(a)*q*1.18+(hash(i*3.1+seed)-.5)*.38;Z[i]=at[2]+Math.sin(a)*q*.86+(hash(i*4.7+seed)-.5)*.38;Y[i]=floor(X[i],Z[i]);big[i]=size*(.72+.46*hash(i*5.3+seed));shy[i]=.5*(hash(i*7.7+seed)-.5);}
 return{group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){
  const down=1-Math.exp(-dt*6),up=1-Math.exp(-dt*.55);for(let i=0;i<n;i++){const dx=p.x-X[i],dy=(p.y-Y[i]-.5)*.8,dz=p.z-Z[i],q=Math.max(0,Math.min(1,(Math.sqrt(dx*dx+dy*dy+dz*dz)+shy[i]-1.7)/2.7)),to=q*q*(3-2*q);out[i]+=(to-out[i])*(to<out[i]?down:up);/* gone in, nobody can bump into it */h.who[i]=out[i]>.4?i:-1;if(h.news[i]){h.news[i]=0;out[i]*=.3;}
   const j=i*4;h.iA[j+1]=out[i];h.iA[j+2]=.4*Math.sin(t*.23+i*1.9);if(!still){h.iA[j]=hash(i*1.3+seed);h.iA[j+3]=kind;h.put(i,X[i],Y[i],Z[i],0,yaw+(hash(i*2.9+seed)-.5)*.5,0,big[i]);}}
  still=true;h.show();}};}
