/** Schools of real reef fish: emperor angelfish, parrotfish, clownfish round their anemone, and the lantern fish of the deep. Every fish keeps its own place in the school and its own
 *  momentum: they part round a swimmer and close again behind. A few sums per fish, no lists made while running; a school that is out of sight costs nothing.
 *  Football idea: keep your distances; when one moves, all shift. */
import type {Swims} from './body';
import {build,clamp,col,ease,hash,herd,leaf,lifeMaterial,loft,wrap,type Life,type LifeOptions,type Patch,type V3,once,len,room,ROOM} from './kit';
export type FishKind='angel'|'parrot'|'clown'|'lantern';
/** The kinds of the big shoals (shoal.ts). */
export type ShoalKind=FishKind|'snapper'|'fusilier';
type Rows=readonly (readonly number[])[];
const SHAPE:Record<ShoalKind,{rows:Rows;tail:[V3[],V3[]];fins:[V3[],V3[]][];chest:[V3[],V3[]];us:number[];wave:number;flap:number}>={
 angel:{rows:[[.50,.004,.004,.004,1,-.012],[.485,.020,.026,.024,1,-.012],[.42,.042,.085,.075,1,-.004],[.28,.070,.210,.165,1,0],[.08,.084,.292,.250,1,0],[-.12,.074,.290,.262,1,0],[-.30,.044,.185,.175,1,0],[-.41,.022,.080,.078,1,0],[-.47,.012,.066,.066,1,0]],us:[0,1,2,2.6,3.2,4,5,5.8,6.5,7.2,8],tail:[[[0,.066,-.455],[0,0,-.47],[0,-.066,-.455]],[[0,.135,-.655],[0,0,-.690],[0,-.135,-.655]]],
  fins:[[[[0,.235,.20],[0,.285,-.05],[0,.225,-.24],[0,.095,-.385]],[[0,.265,.16],[0,.375,-.12],[0,.350,-.37],[0,.120,-.42]]],[[[0,-.215,.02],[0,-.250,-.12],[0,-.185,-.28],[0,-.085,-.395]],[[0,-.250,-.01],[0,-.335,-.17],[0,-.315,-.37],[0,-.110,-.42]]]],chest:[[[.072,.005,.17],[.078,-.030,.165],[.072,-.065,.16]],[[.150,.035,-.02],[.185,-.045,-.03],[.140,-.105,.02]]],wave:.6,flap:.9},
 parrot:{rows:[[.50,.006,.010,.008,1,-.006],[.492,.028,.034,.030,.95,-.006],[.44,.058,.080,.072,.95,0],[.33,.088,.128,.112,.97,0],[.14,.106,.160,.148,1,0],[-.08,.100,.154,.146,1,0],[-.28,.066,.110,.104,1,0],[-.41,.034,.066,.064,1,0],[-.48,.016,.062,.062,1,0]],us:[0,1,2,3,3.6,4.3,5,5.8,6.5,7.2,8],tail:[[[0,.062,-.465],[0,0,-.475],[0,-.062,-.465]],[[0,.150,-.690],[0,0,-.610],[0,-.150,-.690]]],
  fins:[[[[0,.140,.25],[0,.155,0],[0,.115,-.24],[0,.072,-.38]],[[0,.165,.21],[0,.225,-.02],[0,.185,-.28],[0,.100,-.42]]],[[[0,-.145,-.02],[0,-.125,-.18],[0,-.066,-.38]],[[0,-.185,-.06],[0,-.178,-.23],[0,-.095,-.42]]]],chest:[[[.098,.045,.24],[.104,.010,.23],[.098,-.022,.225]],[[.185,.115,.05],[.255,.010,.02],[.165,-.050,.10]]],wave:.32,flap:1.6},
 clown:{rows:[[.48,.004,.006,.006,1,-.004],[.462,.040,.056,.050,1,-.004],[.40,.066,.108,.096,1,0],[.26,.086,.158,.134,1,0],[.06,.096,.184,.166,1,0],[-.14,.082,.158,.148,1,0],[-.30,.050,.104,.100,1,0],[-.40,.024,.078,.076,1,0]],us:[0,1,2,2.6,3.2,4,5,6,7],tail:[[[0,.076,-.385],[0,0,-.40],[0,-.076,-.385]],[[0,.135,-.560],[0,0,-.625],[0,-.135,-.560]]],
  fins:[[[[0,.150,.24],[0,.176,.04],[0,.140,-.16],[0,.090,-.33]],[[0,.195,.20],[0,.265,.02],[0,.265,-.24],[0,.115,-.38]]],[[[0,-.150,-.02],[0,-.130,-.18],[0,-.088,-.32]],[[0,-.215,-.08],[0,-.225,-.24],[0,-.110,-.37]]]],chest:[[[.086,.020,.20],[.090,-.020,.19],[.084,-.055,.185]],[[.180,.055,.03],[.225,-.030,.0],[.160,-.100,.05]]],wave:1.25,flap:1.5},
 snapper:{rows:[[.50,.006,.010,.010,1,-.02],[.485,.022,.030,.028,1,-.018],[.42,.052,.082,.066,1,-.008],[.30,.080,.142,.108,1,0],[.12,.092,.172,.132,1,0],[-.08,.084,.158,.126,1,0],[-.26,.054,.104,.092,1,0],[-.38,.028,.056,.054,1,0],[-.44,.014,.052,.052,1,0]],us:[0,1,2,3,4,5,6,7,8],tail:[[[0,.052,-.425],[0,0,-.435],[0,-.052,-.425]],[[0,.165,-.665],[0,0,-.555],[0,-.165,-.665]]],
  fins:[[[[0,.150,.20],[0,.162,.02],[0,.118,-.20],[0,.070,-.33]],[[0,.200,.17],[0,.262,.03],[0,.195,-.16],[0,.120,-.37]]],[[[0,-.116,-.10],[0,-.088,-.24],[0,-.054,-.34]],[[0,-.190,-.15],[0,-.140,-.29],[0,-.074,-.38]]]],chest:[[[.086,.010,.22],[.090,-.022,.21],[.084,-.050,.205]],[[.170,-.015,.02],[.185,-.070,.0],[.130,-.105,.06]]],wave:.9,flap:1},
 fusilier:{rows:[[.50,.006,.010,.010,1,0],[.485,.026,.034,.030,1,0],[.41,.052,.074,.066,1,0],[.26,.072,.104,.092,1,0],[.05,.074,.110,.098,1,0],[-.16,.056,.084,.076,1,0],[-.34,.028,.044,.042,1,0],[-.44,.012,.034,.034,1,0]],us:[0,1,2,3,4,5,6,7],tail:[[[0,.036,-.425],[0,0,-.44],[0,-.036,-.425]],[[0,.175,-.700],[0,0,-.525],[0,-.175,-.700]]],
  fins:[[[[0,.100,.16],[0,.104,-.02],[0,.066,-.24]],[[0,.150,.12],[0,.142,-.06],[0,.090,-.29]]],[[[0,-.086,-.06],[0,-.052,-.27]],[[0,-.132,-.12],[0,-.074,-.32]]]],chest:[[[.068,.005,.22],[.068,-.030,.215]],[[.130,-.020,.04],[.110,-.070,.08]]],wave:1,flap:1},
 lantern:{rows:[[.50,.006,.010,.010,1,0],[.480,.034,.046,.040,1,0],[.40,.058,.082,.074,1,0],[.24,.066,.098,.090,1,0],[.02,.056,.086,.078,1,0],[-.20,.036,.056,.050,1,0],[-.40,.014,.028,.026,1,0]],us:[0,1,2,3,4,5,6],tail:[[[0,.026,-.385],[0,0,-.395],[0,-.026,-.385]],[[0,.130,-.600],[0,0,-.480],[0,-.130,-.600]]],
  fins:[[[[0,.088,.10],[0,.074,-.06]],[[0,.190,.0],[0,.090,-.12]]],[[[0,-.074,-.04],[0,-.046,-.22]],[[0,-.150,-.12],[0,-.058,-.27]]]],chest:[[[.060,-.010,.22],[.060,-.040,.22]],[[.120,-.030,.08],[.095,-.075,.10]]],wave:1,flap:.8}};
/** For shoals: a lean shape for a few metres off, the coarse one far away. */
export function shoalModel(kind:ShoalKind){const s=SHAPE[kind],n=s.rows.length-1,m=(q:V3[])=>q.map(p=>[-p[0],p[1],p[2]] as V3),p:Patch[]=[loft(0,s.rows,[0,1,n*.34,n*.55,n*.8,n],6,[0,Math.ceil(n*.4),Math.ceil(n*.72),n],4),leaf(3,s.tail[0],s.tail[1],2,1,1,true)];
 for(const [a,b] of s.fins)p.push(leaf(4,a,b,3,1,1,true));p.push(leaf(5,s.chest[0],s.chest[1],1,1,1),leaf(5,m(s.chest[0]),m(s.chest[1]),1,1,1));return build(p);}
export function fishModel(kind:FishKind){const s=SHAPE[kind],n=s.rows.length-1,m=(q:V3[])=>q.map(p=>[-p[0],p[1],p[2]] as V3),p:Patch[]=[loft(0,s.rows,s.us,10,[0,Math.ceil(n*.4),Math.ceil(n*.72),n],4),leaf(3,s.tail[0],s.tail[1],6,2,1,true)];
 for(const [a,b] of s.fins)p.push(leaf(4,a,b,8,1,1,true));p.push(leaf(5,s.chest[0],s.chest[1],3,1,1),leaf(5,m(s.chest[0]),m(s.chest[1]),3,1,1));return build(p);}
export const POSE=(k:ShoalKind)=>/* glsl */`
// iA: beat, how hard, -, seed. iB: bend in a turn
vec3 pose(vec3 p,vec4 s){float A=iA.y,t=.40-p.z,q=iA.x+p.z*4.6;
 if(s.x>4.5){float x=sign(p.x),f=${SHAPE[k].flap.toFixed(2)}*sin(uTime*${k==='parrot'?'6.5':'9.'}+iA.w*20.);p.x+=x*s.w*(.02-.05*max(0.,f));p.y+=s.w*.075*f;p.z+=s.w*.04*f;}
 else if(s.x>3.5)p.x+=s.w*.016*sin(uTime*7.+p.z*22.+iA.w*9.);else if(s.x>2.5)p.x-=s.w*.07*A*cos(q-.9)*${SHAPE[k].wave.toFixed(2)};
 p.x+=${(.17*SHAPE[k].wave).toFixed(4)}*A*t*t*sin(q)-${(.02*SHAPE[k].wave).toFixed(4)}*A*sin(iA.x+1.)+iB.x*.16*(p.z-.1)*(p.z-.1);return p;}`;
const EYE=(z:number,y:number,r:number,iris:string)=>`{vec2 d=vec2(P.z-${z.toFixed(3)},P.y-${y.toFixed(3)});if(part<.5&&length(d)<${(r*1.15).toFixed(4)}){a=lfEye(d,${r.toFixed(3)},${col(iris)},a);wet=1.;}}`;
const RAYS=`float fr=abs(fract(S.y*13.)-.5)*2.;`;
export const PAINT:Record<ShoalKind,string>={
 // bluestripe snapper: orange, four cream lines edged dark, white belly (the shoal of the surf's duck dive)
 snapper:/* glsl */`vec3 gold=${col('#ff9d24')},deep=${col('#f2601c')},blue=${col('#fff4d6')},edge=${col('#b8401a')};wet=.6;rim=.3;${RAYS}
 a=mix(gold,deep,smoothstep(.03,.17,P.y)*.7);a=mix(a,vec3(.98,.95,.88),smoothstep(-.030,-.085,P.y));
 float px=fwidth(P.y),st=0.,eg=0.;for(int i=0;i<4;i++){float y=.098-.036*float(i)-.10*P.z*P.z+.02*P.z,d=abs(P.y-y),r=.0052;st=max(st,smoothstep(r+px,r-px*.3,d));eg=max(eg,smoothstep(r*2.1+px,r*1.4,d));}float on=smoothstep(-.42,-.36,P.z)*smoothstep(.46,.41,P.z)*step(part,.5);
 a=mix(a,edge,eg*on*.55);a=mix(a,blue,st*on);vec2 sc=vec2(P.z*30.,P.y*30.);sc.x+=step(.5,fract(sc.y*.5))*.5;a*=1.-.13*smoothstep(.32,.5,length(fract(sc)-.5))*step(part,.5)*(1.-smoothstep(.5,1.4,fwidth(sc.x)));
 if(part>4.5)a=mix(gold,vec3(1.,.96,.8),.4);else if(part>2.5)a=mix(gold,deep,fr*.45+.2*S.z);a*=1.-.35*smoothstep(.007,.003,abs(P.z-.245+.9*P.y*P.y))*step(part,.5)*smoothstep(.13,.09,abs(P.y));
 a=mix(a,vec3(.25,.08,.03),smoothstep(.005,.002,abs(P.y+.028-.12*(P.z-.44)))*smoothstep(.40,.43,P.z)*step(part,.5)*.7);
 ${EYE(.360,.034,.031,'#ffe08a')}`,
 // yellowtail fusilier: deep blue, a yellow back that runs into the tail, silver under
 fusilier:/* glsl */`vec3 bl=${col('#1f62d6')},sky=${col('#59b4f2')},yel=${col('#ffd23a')},si=${col('#e4f4fb')};wet=.8;rim=.45;${RAYS}
 a=mix(bl,sky,smoothstep(.05,-.03,P.y));a=mix(a,si,smoothstep(-.025,-.075,P.y));float run=P.y-.035-.26*(P.z+.05);a=mix(a,yel,smoothstep(-.012,.012,run+.10*smoothstep(-.1,-.4,P.z)));
 a=mix(a,vec3(.75,.93,1.),smoothstep(.007,.003,abs(P.y-.004-.04*P.z))*.7*step(part,.5));vec2 sc=vec2(P.z*34.,P.y*34.);sc.x+=step(.5,fract(sc.y*.5))*.5;a*=1.-.12*smoothstep(.32,.5,length(fract(sc)-.5))*step(part,.5)*(1.-smoothstep(.5,1.4,fwidth(sc.x)));
 if(part>4.5)a=mix(sky,si,.5);else if(part>3.5)a=mix(sky,yel,step(0.,P.y)*.8);else if(part>2.5)a=yel*(.85+.2*fr);
 a*=1.-.30*smoothstep(.007,.003,abs(P.z-.250+1.2*P.y*P.y))*step(part,.5)*smoothstep(.10,.07,abs(P.y));
 ${EYE(.375,.022,.028,'#bfe8ff')}`,
 angel:/* glsl */`vec3 blue=${col('#123c9c')},gold=${col('#ffc21f')},ice=${col('#9fd4f2')},ink=${col('#0a1232')};wet=.5;rim=.3;${RAYS}
 float u=P.y+.20*P.z-.22*P.z*P.z,st=sin(u*88.),px=fwidth(u)*88.;vec3 body=mix(blue,gold,mix(smoothstep(-.15,.35,st),.5,smoothstep(1.5,4.,px)));
 float face=smoothstep(.235,.250,P.z+.25*P.y*P.y);a=mix(body,mix(ice,vec3(1.),.35),face);a=mix(a,mix(ice,gold,.0),smoothstep(.44,.47,P.z)*.5);
 float mz=.345-.55*max(P.y,0.)*max(P.y,0.)*4.+.10*P.y,mask=smoothstep(.040,.034,abs(P.z-mz));a=mix(a,${col('#3f8fe8')},smoothstep(.052,.046,abs(P.z-mz)));a=mix(a,ink,mask*smoothstep(-.075,-.055,P.y));
 float pat=smoothstep(.052,.046,abs(P.z-.205+.3*P.y))*smoothstep(.085,.075,P.y);a=mix(a,${col('#3f8fe8')},smoothstep(.064,.058,abs(P.z-.205+.3*P.y))*smoothstep(.10,.09,P.y)*step(part,.5));a=mix(a,ink,pat*step(part,.5));
 if(part>2.5&&part<3.5)a=mix(${col('#ff9d12')},gold,fr*.6);else if(part>4.5)a=mix(ink,${col('#3f8fe8')},S.z*.5);else if(part>3.5){a=mix(body,blue,.15);if(P.y<0.)a=mix(blue*.8,${col('#3f8fe8')},step(.5,fract(S.z*4.))*.6);a=mix(a,P.y>0.?gold:${col('#3f8fe8')},smoothstep(.86,.94,S.z));}
 ${EYE(.335,.045,.026,'#e8a020')}`,
 parrot:/* glsl */`vec3 sea=${col('#12a08e')},sky=${col('#2f86d8')},pink=${col('#ff7f9d')},lime=${col('#b7e24a')};wet=.55;rim=.35;${RAYS}
 vec2 q=vec2(P.z*17.,(S.y+.3)*15.);q.y+=step(.5,fract(q.x*.5))*.5;vec2 f=vec2(fract(q.x),fract(q.y))-vec2(.15,.5);float px=fwidth(q.x)+fwidth(q.y),arc=length(f*vec2(.92,1.22)),edge=smoothstep(.50,.62,arc)*(1.-smoothstep(.8,2.,px));
 a=mix(sea,sky,smoothstep(-.05,.12,P.y));a=mix(a,lime,smoothstep(.05,-.11,P.y)*.65);a=mix(a,mix(a*1.5,sea,.3),smoothstep(.45,.1,arc)*.5);float head=smoothstep(.235,.255,P.z);a=mix(a,pink,edge*.72*(1.-head));
 vec3 hd=mix(sky,sea,smoothstep(.10,-.05,P.y));float r=length(vec2(P.z-.350,P.y-.050));hd=mix(hd,pink,smoothstep(.013,.007,abs(P.y-.050+.25*(P.z-.350)-.012*sin(P.z*40.)))*step(.036,r)*.95);hd=mix(hd,pink,smoothstep(.012,.007,abs(P.y+.030-.45*(P.z-.44)))*step(.30,P.z)*.9);hd=mix(hd,pink,smoothstep(.012,.006,abs(P.z-.262-.03*sin(P.y*22.)))*.9);a=mix(a,hd,head);
 float beak=smoothstep(.462,.470,P.z);a=mix(a,mix(vec3(.93,.95,.85),vec3(.35,.75,.72),smoothstep(.02,.05,abs(P.y+.006))*.4),beak);a=mix(a,vec3(.02,.05,.06),smoothstep(.0045,.002,abs(P.y+.006))*smoothstep(.435,.450,P.z));
 if(part>2.5&&part<3.5){a=mix(sky,pink,smoothstep(.30,.42,S.z)*smoothstep(.80,.70,S.z));a=mix(a,lime,smoothstep(.75,.95,abs(S.y-.5)*2.));a*=.88+.2*fr;}else if(part>4.5)a=mix(sky,pink,smoothstep(.2,.5,S.z)*.8);else if(part>3.5){a=mix(pink,${col('#ffb25c')},fr*.4);a=mix(a,sky,smoothstep(.70,.80,S.z));a=mix(a,sky,smoothstep(.22,.14,S.z));}
 ${EYE(.350,.050,.024,'#f2a23a')}`,
 clown:/* glsl */`vec3 o=${col('#ff6a10')},hi=${col('#ff9a2e')},w=vec3(.98,.98,.96),k=vec3(.012,.010,.014);wet=.6;rim=.25;${RAYS}
 a=mix(o,hi,smoothstep(.0,-.14,P.y));a=mix(a,o*.72,smoothstep(.05,.18,P.y)*.6);
 float b1=abs(P.z-.215+.35*P.y*P.y*4.)-.030,b2=abs(P.z+.045+.30*(.16-abs(P.y))*step(abs(P.y),.16)*-.55)-.042,b3=abs(P.z+.325)-.018,b=min(b1,min(b2,b3));if(part>2.5&&part<4.5&&part<3.5)b=1.;a=mix(a,k,smoothstep(.020,.013,b));a=mix(a,w,smoothstep(.004,-.003,b));
 if(part>2.5){float e=part>4.5?smoothstep(.68,.78,S.z):smoothstep(.70,.80,S.z);if(part>4.5)a=o;a=mix(a,a*(.82+.3*fr),.8);a=mix(a,k,e);a=mix(a,w,smoothstep(.955,.985,S.z)*step(part,4.5)*.7);}
 a=mix(a,k,smoothstep(.0045,.002,abs(P.y+.020-.10*(P.z-.44)))*smoothstep(.425,.44,P.z)*.8);
 ${EYE(.345,.045,.031,'#ff8a1e')}`,
 lantern:/* glsl */`vec3 dk=${col('#1a2738')},si=${col('#7f98aa')};wet=1.;rim=.6;${RAYS}
 a=mix(dk,si,smoothstep(.035,-.03,P.y));a=mix(a,si*1.3,smoothstep(.006,.002,abs(P.y-.012))*.6);if(part>2.5)a=mix(dk,si,.35*fr);a*=.9+.2*step(.5,fract(P.z*22.+step(.5,fract(P.y*24.))*.5));
 // the lights: a row of blue-green lamps along the belly, a few up the side, one on the tail; they answer each other through the school
 if(part<.5){float g=0.;vec2 e=vec2(fract(P.z*15.)-.5,(P.y+.048-.05*P.z*P.z)*15.);float on=step(-.33,P.z)*step(P.z,.40);g=smoothstep(.34,.16,length(e))*on;float halo=exp(-dot(e,e)*5.)*on;for(int i=0;i<3;i++){vec2 c=vec2(P.z-(.22-float(i)*.16),P.y+.008-.012*float(i))*15.;g=max(g,smoothstep(.32,.15,length(c)));halo+=exp(-dot(c,c)*5.);}
  float wink=.55+.45*sin(uTime*1.7+vA.w*6.283+P.z*3.);add+=(vec3(.75,1.,.95)*g*1.25+vec3(.05,.55,.60)*halo*.7)*wink*(.35+.65*smoothstep(-3.,-14.,vP.y));}
 add+=vec3(.03,.34,.38)*smoothstep(3.,11.,far)*smoothstep(.03,-.04,P.y)*step(part,.5)*smoothstep(-3.,-14.,vP.y);// far off the lamps run together into one glow
 ${EYE(.385,.018,.044,'#6fd8d0')}`};
const MANNER:Record<FishKind,{n:[number,number,number];size:number;speed:number;r:V3;from:number;see:number;flee:number}>={
 angel:{n:[7,5,3],size:.62,speed:.75,r:[2.2,.9,1.6],from:6,see:34,flee:2.2},parrot:{n:[9,7,4],size:.80,speed:1.0,r:[2.8,.8,2.0],from:7,see:38,flee:2.4},
 clown:{n:[5,4,3],size:.30,speed:.5,r:[.55,.28,.55],from:3.5,see:18,flee:1.1},lantern:{n:[32,22,12],size:.26,speed:.8,r:[2.3,.9,1.6],from:3.5,see:34,flee:2.6}};
/** How they swim (body.ts): the small ones dart, a parrotfish rows along, a clownfish is anywhere in its anemone at once. */
const SWIMS:Record<FishKind,Swims>={angel:{cruise:.75,push:5,brake:3,turn:2.8,quick:4.2,climb:.6,nod:1.9,lean:.1,most:.25,slip:.2,hold:3.2,bend:.45,bent:1.5,beat:13},parrot:{cruise:1,push:5,brake:3,turn:2.4,quick:3.8,climb:.7,nod:1.7,lean:.15,most:.3,slip:.2,hold:3,bend:.45,bent:1.5,beat:13},
 clown:{cruise:.4,push:6,brake:5,turn:4.5,quick:5.5,climb:.8,nod:3,lean:.06,most:.2,slip:.18,hold:4,bend:.4,bent:1.5,beat:16},lantern:{cruise:.8,push:7,brake:5,turn:3.3,quick:5,climb:.7,nod:2.5,lean:.1,most:.2,slip:.18,hold:4,bend:.45,bent:1.5,beat:18}};
export function createSchool(o:LifeOptions&{kind:FishKind;/** How far round `at` the school goes (m); clownfish stay at home. */range?:number}):Life{
 const k=o.kind,W=MANNER[k],tier=o.tier??0,n=o.n??W.n[tier],at=o.at??[0,-5,0],R=o.range??(k==='clown'?.25:9),size=o.scale??W.size,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'fish-'+k,built:once('fish-'+k,()=>fishModel(k)),material:lifeMaterial(o.U,{name:'fish-'+k,pose:POSE(k),paint:PAINT[k],step:.01,side:2}),n,U:o.U,floor:o.floor,tier,r:size*.6,from:W.from,to:W.from*1.5,see:W.see,swim:{...SWIMS[k],rocks:k==='clown'?undefined:o.rocks,wide:size*.35,low:size*.3}});
 // per fish: place x y z, speed x y z, yaw, turn, beat, own place in the school x y z, pitch, where it last asked for the floor (x z) and what it heard
 const N=16,F=new Float32Array(n*N),fit=Math.cbrt(n/W.n[0]);for(let i=0;i<n;i++){const j=i*N,a=i*2.39996+seed,y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),c=Math.cbrt(.25+.75*hash(i*1.3+seed));F[j+9]=Math.cos(a)*r*W.r[0]*c*fit;F[j+10]=y*W.r[1]*c*fit;F[j+11]=Math.sin(a)*r*W.r[2]*c*fit;F[j]=at[0]+F[j+9]+R;F[j+1]=at[1]+F[j+10];F[j+2]=at[2]+F[j+11];F[j+8]=hash(i)*6.28;F[j+13]=1e9;}
 const roomy=k==='angel'?.62*size:k==='parrot'?.88*size:0;const c0=o.U.uCam;/** One of them was bumped into: they all burst apart, and come together again. */let fright=0;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){
  const w=W.speed/Math.max(R,1),a=t*w+seed,cx=at[0]+Math.cos(a)*R,cz=at[2]+Math.sin(a)*R*.75,cy=at[1]+Math.sin(a*1.7)*.5,hx=-Math.sin(a),hz=Math.cos(a)*.75,hl=len(hx,hz)||1,fx=hx/hl,fz=hz/hl;
  // out of sight: the school stands still and nothing is worked out
  const c=c0.value,away=len(cx-c.x,cy-c.y,cz-c.z)-R*.1>W.see+W.r[0]*2;if(away){h.mesh.visible=false;return;}
  /* they keep out of the line from the lens to you, too: a big fish there hid the player */const lx=c.x-p.x,ly=c.y-p.y,lz=c.z-p.z,l2=lx*lx+ly*ly+lz*lz,lens=l2>.01&&l2<81;
  const home=k==='clown';for(let i=0;i<n;i++)if(h.news[i]){h.news[i]=0;fright=1;}if(dt>0)fright*=Math.exp(-dt*1.3);for(let i=0;i<n;i++){const j=i*N,s=hash(i*5.1+seed);let ox=F[j+9],oy=F[j+10],oz=F[j+11];
   if(home){const b=t*(.35+.4*s)+i*2.1;ox=Math.cos(b)*W.r[0]*(.5+.6*s);oz=Math.sin(b*1.13)*W.r[0]*(.5+.6*s);oy=(.12+W.r[1]*(.5+.5*Math.sin(b*1.7+i)))*(1-1.15*Math.min(1,fright*1.6));/* down between the arms of their anemone */}
   const wob=.25*W.r[1];let tx=cx+(home?ox:fx*oz+fz*ox)+wob*Math.sin(t*.6+i*1.9),ty=cy+oy+wob*.7*Math.sin(t*.5+i*2.7),tz=cz+(home?oz:fz*oz-fx*ox)+wob*Math.cos(t*.55+i*1.3);
   // a parrotfish goes down now and then to bite the coral
   if(k==='parrot'){const nib=ease(.80,.95,Math.sin(t*.35+i*2.2));if(nib>0){const low=floor(tx,tz);if(low>-900)ty+=(low+.28-ty)*nib*(ty-low<6?1:0);}}
   if(dt>0){let vx=(tx-F[j])*1.1+(home?0:fx*W.speed),vy=home?(ty-F[j+1])*1.1:/* up and down no steeper than it can swim */clamp((ty-F[j+1])*1.1,-W.speed*.65,W.speed*.65),vz=(tz-F[j+2])*1.1+(home?0:fz*W.speed);const u=lens?clamp(((F[j]-p.x)*lx+(F[j+1]-p.y)*ly+(F[j+2]-p.z)*lz)/l2,0,1):0,dx=F[j]-p.x-lx*u,dy=F[j+1]-p.y-ly*u,dz=F[j+2]-p.z-lz*u,d=len(dx,dy,dz)||1,flee=W.flee*(1+(home?0:1.2*fright)),fear=1-ease(flee*.35,flee,d);
    if(fear>0){const q=fear*(home?1.6:5)/d;vx+=dx*q;vy+=dy*q*.7;vz+=dz*q;}
    const lim=W.speed*(home?1.6+3*fright:2)+fear*(3.4+2*fright),v=len(vx,vy,vz);if(v>lim){const q=lim/v;vx*=q;vy*=q;vz*=q;}
    const e=1-Math.exp(-dt*(2.2+fear*6+7*fright));F[j+3]+=(vx-F[j+3])*e;F[j+4]+=(vy-F[j+4])*e;F[j+5]+=(vz-F[j+5])*e;F[j]+=F[j+3]*dt;F[j+1]=Math.min(-.35,F[j+1]+F[j+4]*dt);F[j+2]+=F[j+5]*dt;if(roomy>0){ROOM[0]=roomy;ROOM[1]=dt;room(F,N,n,i);}/* the floor under it: asked again every 15 cm (sooner where it is close), not in every picture */const ax=F[j]-F[j+13],az=F[j+2]-F[j+14];if(ax*ax+az*az>(F[j+1]-F[j+15]<.8?.0025:.0225)){F[j+13]=F[j];F[j+14]=F[j+2];F[j+15]=floor(F[j],F[j+2]);}const low=F[j+15]+size*.32;if(F[j+1]<low)F[j+1]=low;
    const flat=len(F[j+3],F[j+5]),sp=len(flat,F[j+4]);if(flat>.06){const g=wrap(Math.atan2(F[j+3],F[j+5])-F[j+6])*(1-Math.exp(-dt*(4+fear*6)));F[j+6]=wrap(F[j+6]+g);F[j+7]+=(clamp(g/dt*.45,-1.6,1.6)-F[j+7])*(1-Math.exp(-dt*6));}else F[j+7]*=Math.exp(-dt*4);
    F[j+12]+=(clamp(Math.atan2(F[j+4],Math.max(flat,.35)),-.8,.7)-F[j+12])*(1-Math.exp(-dt*3));F[j+8]=(F[j+8]+dt*(3.5+sp*5.5/Math.sqrt(size)))%6.28318530718;}
   h.put(i,F[j],F[j+1],F[j+2],0,F[j+6],0,size*(.82+.36*s));const sp=len(F[j+3],F[j+5]);h.iA[i*4]=F[j+8];h.iA[i*4+1]=clamp(.45+sp*.5,.4,1.5);h.iA[i*4+3]=s;}
  h.show();}};}
