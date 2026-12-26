/** A honeycomb moray eel in its hole: it breathes with an open mouth, leans out, follows you with its head, and pulls back when you come too close.
 *  Football idea: the goalkeeper on the line: stay in the goal, watch the ball, come out only when you will win it. */
import {ball,both,build,clamp,col,ease,hash,herd,leaf,lifeMaterial,loft,spread,square,wrap,type Life,type LifeOptions,type Patch,type V3,once,len} from './kit';
import {TOSS} from './toss';
const UPPER=[[.935,.003,.003,.003,1,.004],[.925,.026,.028,.010,1,.004],[.893,.043,.050,.012,1,.004],[.845,.055,.068,.018,1,.004],[.785,.064,.082,.030,1,.004],[.700,.075,.100,.055,1,.004],[.560,.084,.112,.088,1,.002],[.350,.088,.112,.102,1,0],[.050,.088,.108,.106,1,0],[-.350,.080,.100,.100,1,0]] as const;
const LOWER=[[.905,.003,.002,.003,1,-.012],[.893,.024,.005,.018,1,-.012],[.855,.038,.007,.030,1,-.012],[.785,.050,.010,.044,1,-.014],[.700,.054,.020,.052,1,-.022],[.620,.050,.020,.050,1,-.030],[.580,.030,.010,.030,1,-.035]] as const;
/** The rocks round the hole: a lumpy ring and three stones beside it. */
const lump=(a:number,b:number,c:number)=>Math.sin(a*3.1+c)*.5+Math.sin(b*4.3+a*2+c*2)*.32+Math.sin(a*7+b*5+c)*.18;
const stone=(at:V3,r:V3,s:number):Patch=>({part:6,S:(u,v)=>{const a=u*Math.PI,b=v*Math.PI*2,k=1+.16*lump(Math.sin(a)*Math.cos(b)*1.6,Math.cos(a)*1.6+Math.sin(a)*Math.sin(b),s);return [at[0]+r[0]*k*Math.sin(a)*Math.cos(b),at[1]+r[1]*k*Math.cos(a),at[2]+r[2]*k*Math.sin(a)*Math.sin(b)];},us:spread(0,1,6),vs:spread(0,1,9),fu:[0,1/3,2/3,1],fv:[0,.25,.5,.75,1],skin:()=>[s,0,0]});
export function morayModel(den=true){
 const ring:Patch={part:6,S:(u,v)=>{const a=u*Math.PI*2,b=v*Math.PI*2,k=1+.24*lump(Math.cos(a)*2,Math.sin(a)*2+Math.cos(b)*.6,1.3),R=.265+.02*Math.sin(a*3),r=(.125+.03*Math.sin(a*2+1))*k;return [Math.cos(a)*(R+Math.cos(b)*r),.26+Math.sin(a)*(R*.92+Math.cos(b)*r),-.10+Math.sin(b)*r*1.25];},us:spread(0,1,18),vs:spread(0,1,9),fu:spread(0,1,7),fv:[0,1/3,2/3,1],skin:()=>[1,0,0]};
 return build([loft(0,UPPER,[0,1,1.6,2.2,3,3.6,4.3,5,5.6,6.3,7,7.6,8.3,9],14,[0,2,4,5.5,7,9],6),loft(1,LOWER,[0,1,2,3,4,5,6],10,[0,2,4,6],4,{flex:z=>clamp((.62-z)/-.35,0,1)}),
  leaf(4,[[0,.100,.66],[0,.110,.42],[0,.106,.10],[0,.098,-.30]],[[0,.122,.62],[0,.182,.40],[0,.186,.10],[0,.170,-.32]],14,2,1,true),
  ...both(s=>square(ball(2,[.051*s,.044,.846],[.010,.0165,.0175],5,8,0,[.03*s,.03,.84]))),...both(s=>ball(3,[.016*s,.026,.928],[.005,.006,.014],3,5,0,[0,0,.91])),
  ...(den?[ring,stone([.44,.10,-.02],[.24,.20,.22],2),stone([-.46,.07,-.06],[.22,.17,.24],5),stone([-.16,.02,.16],[.20,.10,.12],8),ball(5,[0,.26,-.16],[.24,.24,.03],4,10)]:[])]);}
const POSE=/* glsl */`
// iA: seed, how far it is in, head turn, head nod. iB: mouth, size of the sway
vec3 pose(vec3 p,vec4 s){if(s.x>4.5)return p;
 if(s.x>.5&&s.x<1.5){vec3 o=vec3(0.,-.01,.62),d=p-o;float a=iB.x*smoothstep(.58,.70,p.z),c=cos(a),i=sin(a);p=o+vec3(d.x,d.y*c-d.z*i,d.z*c+d.y*i);}
 else if(s.x<3.5&&p.z>.60){float a=iB.x*.32*smoothstep(.60,.80,p.z);p.y+=(p.z-.62)*a;}
 if(s.x>3.5)p.x+=s.w*.018*sin(uTime*2.4+p.z*13.);
 float z=max(p.z-iA.y,-.19),k=max(z,0.),t=uTime*.85+iA.x*6.;p.z=z;p.x+=iB.y*(.075*sin(k*5.2-t)+.03*sin(k*9.-t*1.7))*smoothstep(0.,.5,k)+iA.z*k*k*.62;p.y+=.26+iA.w*k*k*.62+.035*sin(k*3.4-t*.8+1.)*smoothstep(0.,.6,k);p.z-=abs(iA.z)*k*k*.20;return p;}`;
const PAINT=/* glsl */`
if(part>5.5){float g=lfN(P.xy*11.+P.z*7.),f=lfN(P.xz*31.+P.y*23.);a=mix(${col('#5d5a5e')},${col('#9c8f84')},g);a=mix(a,${col('#b0628c')},smoothstep(.58,.72,lfN(P.xy*6.+P.z*9.+4.))*.42);a=mix(a,${col('#6f9a4e')},smoothstep(.60,.75,lfN(P.xz*8.+P.y*5.+9.))*smoothstep(-.1,.6,M.y)*.5);a*=.72+.5*f;n=normalize(n+(vec3(g,f,lfN(P.yz*17.))-.5)*.9);ao=.45+.55*smoothstep(.13,.26,length(P.xy-vec2(0.,.26)));wet=.05;rim=.12;}
else if(part>4.5){a=vec3(.006,.010,.016);wet=0.;rim=0.;ao=.2;}
else{vec3 cream=${col('#f6ead0')},dark=${col('#3a2418')};wet=.8;rim=.35;
 vec2 q=part>3.5?vec2(P.z*15.,(P.y+.1)*13.):vec2(P.z*15.,(part>.5&&part<1.5?S.y+.22:S.y)*15.+7.);float head=smoothstep(.55,.85,P.z);q*=1.+.55*head*step(part,1.5);vec3 c=lfCell(q);float px=fwidth(q.x)+fwidth(q.y);
 float cell=smoothstep(.10,.24+px*.5,c.x);a=mix(cream,mix(dark,dark*1.9,c.z*.8),cell*(1.-smoothstep(1.,2.2,px)*.5));a=mix(a,cream*1.02,.55*smoothstep(-.35,-.85,M.y));
 if(part>.5&&part<1.5&&M.y>.25)a=mix(${col('#d98a86')},${col('#f7d9cf')},smoothstep(.02,.034,abs(P.x)+.35*max(0.,P.z-.84)));// inside the mouth, a row of small teeth along the edge
 if(part<.5&&M.y<-.45&&P.z>.70)a=mix(${col('#c9716f')},${col('#f7d9cf')},smoothstep(.022,.034,abs(P.x)));
 if(part<1.5&&P.z>.76){float e=part<.5?-P.y-.002:P.y+.020;float tooth=smoothstep(.009,.003,abs(e))*step(.45,fract(P.z*62.))*step(abs(M.y),.6);a=mix(a,vec3(.98,.97,.90),tooth*.9);}
 if(part<.5)a=mix(a,vec3(.01),smoothstep(.020,.012,length(vec2(P.z-.52,(P.y+.005))))*.9);// the gill, a round hole
 if(part>1.5&&part<2.5){vec2 d=S.yz/.0175;float l=length(d);a=mix(${col('#f7e6b0')},${col('#c98f2e')},smoothstep(.85,.5,l));a=mix(a,dark,smoothstep(.88,.98,l));a=mix(a,vec3(.004),smoothstep(.52,.44,l));a=mix(a,vec3(1.6),smoothstep(.2,.12,length(d-vec2(.2,.26))));wet=1.;rim=0.;}
 if(part>2.5&&part<3.5)a=${col('#f0c987')};if(part>3.5)a=mix(a,cream,smoothstep(.80,.95,S.z)*.8);}`;
export function createMoray(o:LifeOptions&{yaw?:number;/** false: no rocks of its own (it looks out of yours). */den?:boolean}):Life{
 const tier=o.tier??0,at=o.at??[0,-6,0],size=o.scale??1.15,yaw=o.yaw??0,y=(o.floor??(()=>at[1]))(at[0],at[2]),seed=o.seed??1;
 const h=herd({name:'moray',firm:true,built:once('moray'+(o.den!==false),()=>morayModel(o.den!==false)),material:lifeMaterial(o.U,{name:'moray',pose:POSE,paint:PAINT,step:.005,side:2}),n:1,U:o.U,tier,r:1*size,from:7,to:11,see:36}),/** A ball: in it goes, and with its nose out it comes again (toss.ts). */OUT=TOSS.moray.hold!-.16;let ball=9,back=.3,look=0,nod=0,gape=.12;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){const dx=p.x-at[0],dy=p.y-y-.3*size,dz=p.z-at[2],d=len(dx,dy,dz),b=wrap(Math.atan2(dx,dz)-yaw),see=(1-ease(4,8,d))*(Math.abs(b)<1.9?1:0),k=1-Math.exp(-dt*1.5);
  const hit=h.hit[0];if(h.news[0]===2)ball=0;h.news[0]=0;ball+=dt;const out=ball>OUT&&ball<OUT+1.1,want=out?-.02:hit>0?.62+.30*hit:d<1.5?.62:.16+.14*Math.sin(t*.23+seed)+(d<4?-.12:.12);back+=(want-back)*(1-Math.exp(-dt*(hit>.3||out?16:want>back+.2?7:1)));look+=(clamp(b,-1,1)*see+.45*Math.sin(t*.31+seed)*(1-see)-look)*k;nod+=(clamp(dy/Math.max(d,.5),-.4,.7)*see+.12*Math.sin(t*.27)-nod)*k;
  gape+=((.05+.055*Math.sin(t*1.25)+(d<2.2?.20:0)+.28*ease(.93,1,Math.sin(t*.19+hash(seed)*6)))-gape)*(1-Math.exp(-dt*5));
  h.put(0,at[0],y,at[2],0,yaw,0,size);h.iA[0]=hash(seed);h.iA[1]=back;h.iA[2]=look;h.iA[3]=nod;h.iB[0]=gape;h.iB[1]=1;h.show();}};}
