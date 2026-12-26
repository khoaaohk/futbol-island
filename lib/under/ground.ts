/** The sea floor you see: one mesh a piece, made from the piece's ready heights. Sand, rock and living crust are painted by the shader.
 *  Pale sand (owner, Dec 25 2026: it was orange with thin sharp veins and, right beside a beach, a tall brown wall): close to the lens only rock and reef go dark (`at`), and the net of light is gone where one looks
 *  along the ground (far off it became fine stripes; and its two looks into the picture are saved) and on slopes that lie away from the sun (`thin`: how far the light is drawn out there; the net was stretched over them). */
import * as T from 'three';
import {alongSide,cornerX,cornerZ,depthOf,dyeOf,halfway,sideDepth,type Piece} from './tile';
import {DYE} from './looks';
import {SOFT_TOP_GLSL,FINISH,LIGHT_CORNER,SAND_GLSL,WATER_GLSL,type WaterUniforms} from './water';
import {ORIGIN} from './stretch';

/** One paint, three programs (underWorld.ts `weigh` says which piece wears which). 'all' = everything, for where a lamp is lit; 'near' = without lamps; 'far' = for a piece that begins 30 m off and more: no lamps, no grain, no pebbles, no ripples,
 *  no net, nothing for what lies right beside the lens. The two others let all that go between 18 and 31 m (`off`), so nothing is seen when a piece changes. */
export function groundMaterial(U:WaterUniforms,rays:number,kind:'all'|'near'|'far'='all'){const far=kind==='far',lamps=kind==='all',near=(s:string,other='')=>far?other:s;return new T.ShaderMaterial({uniforms:U,vertexShader:'uniform float uTime;'+LIGHT_CORNER+/* glsl */`
attribute vec4 aG,aL,aC,aD;varying vec3 vP,vN,vG;varying vec4 vL,vC,vD;
void at(vec3 p){corner(p,mix(.35,1.,max(aG.x,aG.y)));vec3 e=uCam-p;vDim.w=max(vDim.w,1.-smoothstep(.045,.17,abs(dot(normal,e))/max(length(e),.01)));/* the moon's net is fainter */vDim.w=1.-(1.-vDim.w)*(1.-clamp(uKey.b/uKey.r-.85,0.,.36));/* in the evening the far sand is a pale rose under the teal water: peach and teal together were khaki */vKeep*=1.+(1.-vKeep.g)*clamp(2.4-4.*uKey.b/uKey.r,0.,1.)*vec3(.02,-.08,.30);}
void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;/* halfway between two corners of a coarser neighbour: the light of its two corners, halved, as it is drawn over there. Worked out here it gave a straight cut in the light along the side */vec3 D=vec3(0.);if(aG.w>0.){float m=floor(aG.w*255.+.5)-1.,y=floor(m/8.),r=m-y*8.,o=floor(r*.5),z=r-2.*o,h=o<.5?1.42857:o<1.5?1.17647:o<2.5?1.:.90909;D=vec3(h-h*z,y*.15-2.25,h*z);}at(vP-D);if(aG.w>0.){vec4 a=vFade,b=vNetQ,c=vDim,d=vRay;vec3 e=vKeep,f=vBlue;at(vP+D);vFade=(vFade+a)*.5;vNetQ=(vNetQ+b)*.5;vDim=(vDim+c)*.5;vRay=(vRay+d)*.5;vKeep=(vKeep+e)*.5;vBlue=(vBlue+f)*.5;}vN=normal;vG=aG.xyz;vL=aL;vC=aC;vD=aD;gl_Position=projectionMatrix*viewMatrix*p;}`,
fragmentShader:(far?'float gStill=1.;'+WATER_GLSL(rays,true,false).split('(vDim.w<.99&&nl>-.25?mix(lightNet(p),.62,vDim.w):.62)').join('.62'):'float gStill=0.;'+WATER_GLSL(rays,true,lamps).split('vDim.w').join('max(vDim.w,gStill)'))+/* glsl */`
varying vec3 vP,vN,vG;/* the look of the place (looks.ts dye): sand and lawn; the two crusts, how alive the first is; the ripples */varying vec4 vL,vC,vD;
uniform sampler2D uCarpet;uniform vec4 uShade;uniform float uBio;
uniform sampler2D uReefTop;
${SAND_GLSL}${SOFT_TOP_GLSL}void main(){
 vec2 q=vP.xz;vec4 a=texture2D(uTex,q*.043),b=texture2D(uTex,mat2(.8,.6,-.6,.8)*q*.13),c=vec4(.5);${near(`vec3 way=uCam-vP;float off=clamp((dot(way,way)-340.)*.0015,0.,1.);/* the grain of the sand and of its torn edges: not in the middle of a reef or a rock, where nothing of it shows */if(off<.98&&max(vG.r,vG.g)<.86)c=mix(texture2D(uTex,q*.37),c,off);`)}
 float grain=c.a,rip=b.b*.45+c.b*.55,cloud=a.g,deep=-vP.y;vec3 n=normalize(vN);
 // the duck dive's floor (lib/surf/duckWorld.ts): pale warm sand in soft ridges, the painted reef lying on it in patches with soft edges, open lanes of sand between them
 float thin=1.-smoothstep(.45,.88,dot(n,uSunDir)/uSunDir.y),calm=smoothstep(.36,.58,cloud)*(1.-smoothstep(.1,.4,max(vG.r,vG.g)))*(1.-smoothstep(.12,.34,1.-n.y))*vD.a*3.${near('*(1.-off)','*0.')};
 float pale=smoothstep(3.,11.,deep);vec3 g=mix(mix(vec3(.95,.82,.73),vec3(.92,.84,.76),pale),mix(vec3(1.,.90,.82),vec3(1.,.94,.88),pale),smoothstep(.2,.8,cloud*.6+rip*.25+grain*.25))*(.92+.14*grain)*mix(1.,.895+.16*rip,calm)*(vL.rgb*1.6);
 vec3 sh=vP-uShade.xyz;float ao=1.-uShade.w*exp(-dot(sh,sh)*.42);n.xz+=(rip-.5)*calm*vec2(-.12,.22);
 float bare=1.;vec3 tone=vec3(1.10,1.,.94),alive=vec3(0.);
 float lawn=vL.a>.02?smoothstep(.36,.62,vL.a+(b.g-.5)*.62+(c.a-.5)*.20):0.;
 // open sand is done here (three looks into a picture); all that follows is for reef, rock and lawn, and each part reads only what it shows. The same three sums decide who comes in here: whoever passes sees something
 // (it was asked of the plan alone, and half of those who came in were sand: 5 % of the drawing time)
 float sr=vG.r+(b.g-.5)*.46+(c.g-.5)*.16,sf=vG.g+(b.g-.5)*.42+(c.g-.5)*.16,st=vG.b*1.25+(b.g-.5)*.55;
 if(max(max(sr-.40,sf-.34),max(st-.46,lawn-.01))>0.){
  float rock=smoothstep(.40,.62,sr),low=1.-n.y;
  // the reef (the plan's own shape, a byte a corner): a torn edge on the sand; on its tops the painted reef one sees from the air, in between living crust; its walls in layers
  float reef=smoothstep(.34,.64,sf),wall=smoothstep(.10,.30,low)*reef,/* the crust is laid on from above, on what is really steep from the side: at half height the side view shears it into arrows */ax=abs(n.x),az=abs(n.z),steep=smoothstep(.34,.50,low)*max(reef,rock)*smoothstep(0.,.14,abs(ax-az)/(ax+az+.001));/* bare rock too: read from above it was drawn out to twice its length and more */
  /* stone right beside the lens, seen along itself: pebbles, patches and the net of light were drawn out into long streaks. A steep wall there takes the middle of the crusts' colours, a breath of its layers and an even light (edge; no look into a picture more; where it is full, the net's two are saved); a gentler slope, and a little further off, keeps its pebbles and loses only the patches of colour and the net (plain: pink and orange streaks over a ridge of the Lantern Caves). On flat ground, which one always looks along, that is so only right over the ground */${near('float edge=0.,plain=0.;vec3 e=uCam-vP;float L2=dot(e,e);if(L2<132.){plain=clamp(mix(1.32,1.92,min(low*7.,1.))-4.*abs(dot(n,e))*inversesqrt(L2),0.,1.)*min(2.06-.0156*L2,1.);edge=plain*clamp(low*5.-1.25,0.,1.)*clamp(1.78-.022*L2,0.,1.);}','const float edge=0.,plain=0.;')}
  /* The crust lies on the nearest of five planes: flat, or leaning at 50 degrees to one of four sides; where two of them meet they run into each other. So no pebble is longer than wide by more than a quarter. (From above and straight from the side both were drawn out by half or more on a slope of 50 degrees, and laid over each other: long blurred pebbles beside the lens, and a hard line where the four ways met.) */
  /* a lawn is the same carpet combed out along the current: blades, not pebbles; they bend where the big patches lie */lawn*=1.-smoothstep(.46,.74,low);float comb=step(.5,lawn);vec2 up=comb>.5?vec2(q.x*.83+q.y*.56,q.y*.83-q.x*.56)*vec2(2.7,.46)+(a.rg-.5)*.55+(b.rg-.5)*.20:q*.70,sx=vec2(vP.z,vP.x*.643-sign(n.x)*vP.y*.766)*.66,sz=vec2(vP.x,vP.z*.643-sign(n.z)*vP.y*.766)*.66,side=ax>az?sx:sz;if(comb>.5){sx*=vec2(3.6,.70);sz*=vec2(3.6,.70);}float lean=smoothstep(.055,.125,low)*max(max(reef,rock),lawn),turn=smoothstep(.42,.58,az/(ax+az+.001));vec4 k=vec4(.5,.5,.5,.55);${near('float gone=max(edge,off);if(gone<.98){vec4 s=vec4(0.);if(lean<.98)s=texture2D(uCarpet,up)*(1.-lean);if(lean>.02){vec4 r=vec4(0.);if(turn<.98)r=texture2D(uCarpet,sx)*(1.-turn);if(turn>.02)r+=texture2D(uCarpet,sz)*turn;s+=r*lean;}k=mix(s,k,gone);}')}if(steep>.02&&plain<.98){/* and the patches of colour: from above they hung down it like curtains (a wall has no painted top to look up: never more looks into a picture than a reef's top takes) */b=mix(b,texture2D(uTex,side*.21),steep);}
  float flat_=reef*(1.-smoothstep(.015,.075,low))*(1.-rock),on=0.;vec4 t=vec4(0.);if(flat_>.01){t=texture2D(uReefTop,q*.0417);on=smoothstep(.35,.75,t.a+(b.g-.5)*.5)*flat_;}
  float turf=max(reef,smoothstep(.46,.72,st)*.62)*(1.-on),fam=a.g*.75+b.g*.25;
  /* far off, where the pebbles are gone, the patches of colour run into each other: with a sharp rim they were a soldier's coat */${near('float so=.05+.11*off;','const float so=.16;')}vec3 co=mix(vC.rgb,vD.rgb,smoothstep(.51-so,.51+so,fam));
  float lay=.5+.5*sin(vP.y*2.7+b.g*5.+a.g*6.);co=mix(co,vC.rgb*.75+vec3(.03,.02,.06),wall*.45)*mix(1.,.62+.52*lay,wall);if(lawn>.01){co=mix(co,mix(vec3(.016,.092,.072),vec3(.058,.205,.085),clamp(vD.a*1.45-.18+(b.g-.5)*.7,0.,1.))*(.55+1.05*k.a)*mix(.82,1.75,smoothstep(4.,17.,deep)),lawn);turf=max(turf,lawn);rock*=1.-lawn;}
  g=mix(g,co*(.42+.85*k.a)*(.8+.5*k.b),turf);
  /* what is lime or olive in the painting turns peach and rose: nothing down here is olive */
  if(on>.01){float ol=clamp((min(t.r,t.g)-t.b)*3.2,0.,1.)*smoothstep(.72,.95,t.g/max(t.r,.05));vec3 top=mix(t.rgb,t.g*mix(vec3(1.22,.66,.52),vec3(1.12,.52,.74),smoothstep(.42,.56,fam)),ol);/* and all of it leans to the place's own colours */top=mix(top,sqrt(co)*(.25+1.15*dot(top,vec3(.45,.35,.20))),.55);g=mix(g,top*top*(.62+.5*k.a),on*.90);}
  /* bare rock wears the reef's crusts too, in patches (a canyon's wall was one blue grey, coordinator, Dec 25 2026) */
  if(rock>.004)g=mix(g,mix(mix(mix(vec3(.38,.24,.37),vec3(.25,.28,.45),smoothstep(.36,.50,b.g)),vC.rgb,.35),co*1.35,.78*smoothstep(.54-so,.52+so,b.g+.07*lay))*(.55+1.*k.a)*(.8+.5*k.b),rock);
  if(plain>0.){float on_=max(turf,rock);gStill=min(1.,plain*1.12)*on_;/* the sand between keeps its net */g=mix(g,((vC.rgb+vD.rgb)*.36+vec3(.04,.03,.05))*(.90+.20*lay)*mix((.50+.84*k.a)*(.79+.5*k.b),1.,edge),plain*on_);}
  ao*=1.-.34*smoothstep(.04,.30,t.a)*(1.-smoothstep(.45,.8,t.a))*flat_;
  n.xz+=(k.rg-.5)*max(max(on,turf)*.6,rock*.6);n.y+=(k.b-.5)*lean*.4;bare=1.-max(max(on,turf),rock);
  /* at night the crust lives: its tips glow rose and violet in patches that breathe slowly (a reef by night was one flat dark violet) */float al=max(uBio,vC.a*2.);if(al>.05){vec3 q2=mix(vC.rgb,vD.rgb,smoothstep(.44,.60,fam));alive=q2*q2*2.6*pow(smoothstep(.50,1.,k.a),2.)*smoothstep(.42,.74,b.g+.06*sin(uTime*.5+q.x*.23+q.y*.17))*max(turf-lawn,rock*.6)*al*.30;}}
 // where the sun comes through, and on the backs of the ripples, the sand is warm; in the shade between it wears the water's blue (ripples in fields, smooth sand between them: everywhere alike they were a zebra's stripes)
 float back=mix(.5,smoothstep(.22,.78,rip*.62+a.b*.38),(1.-smoothstep(.03,.20,1.-n.y))*(.26+.60*smoothstep(.42,.64,cloud))),lit=clamp(smoothstep(.36,1.02,vFade.w)+(back-.5)*.40*smoothstep(5.,14.,deep),0.,1.);
 ${lamps?`if(uPoolCol.g>.004){/* a lamp's light has not come down through the water: in it the sand is its own rosy cream again (it was lime) */vec3 e=vP-uPool.xyz;lit=mix(lit,1.,.88*exp(-dot(e,e)*uPool.w*.8));}`:''}
 n=normalize(n);gStill=max(gStill,thin);
 float roof=smoothstep(.82,1.,vG.b);/* sand in the shade of its own slope catches light from all round: lit nearly as level sand is, or the way up to a beach is a brown wall */vec3 l=lightUp(g*.68,normalize(mix(n,vec3(0.,1.,0.),.74*thin*bare)),vP,(1.-vG.b*.55)*ao);l=l*mix(tone,sandTone(deep,lit)*(1.+.06*thin),bare)*(1.-.52*roof)+alive;l=softTop(l,deep);
 gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});}

const grids=new Map<number,T.BufferAttribute>();
/** The corners of a far piece's triangles: every second row and column, but along its four sides all of them (its neighbours meet it there): a third of the triangles, and only a third of the corners is worked out at all. `n` is even. */
function sparse(n:number){const w=n+1,o:number[]=[],/* k = which side, t = along it, d = how many rows in */at=(k:number,t:number,d:number)=>k===0?d*w+t:k===1?(n-d)*w+t:k===2?t*w+d:t*w+n-d,face=(k:number,a:number,b:number,c:number)=>k===0||k===3?o.push(a,b,c):o.push(a,c,b);
 for(let j=2;j<n-2;j+=2)for(let i=2;i<n-2;i+=2){const q=j*w+i;o.push(q,q+2*w+2,q+2,q,q+2*w,q+2*w+2);}
 for(let k=0;k<4;k++){for(let t=2;t<n-2;t+=2){face(k,at(k,t,0),at(k,t,2),at(k,t+1,0));face(k,at(k,t+1,0),at(k,t,2),at(k,t+2,2));face(k,at(k,t+1,0),at(k,t+2,2),at(k,t+2,0));}
  /* the two half corners of this side */face(k,at(k,0,0),at(k,2,2),at(k,1,0));face(k,at(k,1,0),at(k,2,2),at(k,2,0));face(k,at(k,n-2,0),at(k,n-2,2),at(k,n-1,0));face(k,at(k,n-1,0),at(k,n-2,2),at(k,n,0));}
 return new Uint16Array(o);}
export function gridIndex(n:number,far=false){const id=far?-n:n;let g=grids.get(id);if(!g){const w=n+1,a=far?sparse(n):new Uint16Array(n*n*6);let k=0;if(!far)for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=j*w+i;a[k++]=q;a[k++]=q+w+1;a[k++]=q+1;a[k++]=q;a[k++]=q+w;a[k++]=q+w+1;}
 // the hem: each side goes 3 m down, so two pieces of different fineness never show a gap
 const hem=new Uint16Array(n*4*6);let h=0;const base=w*w;for(let s=0;s<4;s++)for(let i=0;i<n;i++){const top=(t:number)=>s===0?t:s===1?n*w+t:s===2?t*w:t*w+n,a0=top(i),a1=top(i+1),b0=base+s*w+i;/* it looks outward on all four sides: two of them were wound the other way round, never drawn, and there the gap showed as a thin dark line */for(const v of s===1||s===2?[a0,b0,a1,a1,b0,b0+1]:[a0,a1,b0,a1,b0+1,b0])hem[h++]=v;}
 const all=new Uint16Array(a.length+hem.length);all.set(a);all.set(hem,a.length);g=new T.BufferAttribute(all,1);grids.set(id,g);}return g;}
/** `into` = a piece that was taken away: its buffers are used again, so nothing new is made while you travel. */
/** The steps a side a coarser neighbour can have (place.ts stepsOf); the shader knows how long they are. */
export const COARSE:readonly number[]=[28,34,40,44];
export function groundGeometry(p:Piece,into?:T.BufferGeometry){
 const n=p.n,w=n+1,m=w*w+w*4,A=(k:string)=>into?.getAttribute(k).array,pos=(A('position') as Float32Array)??new Float32Array(m*3),nor=(A('normal') as Int8Array)??new Int8Array(m*4),gr=(A('aG') as Uint8Array)??new Uint8Array(m*4),look=(['aL','aC','aD'] as const).map(k=>(A(k) as Uint8Array)??new Uint8Array(m*4)),paints=p.dye??dyeOf(p),e=p.step*2;
 const write=(k:number,i:number,j:number,drop:number)=>{const y=-depthOf(p,i,j);pos[k*3]=p.x0-ORIGIN.x+cornerX(p,i,j)*p.step;pos[k*3+1]=y-drop;pos[k*3+2]=p.z0-ORIGIN.z+cornerZ(p,i,j)*p.step;
  /* along a side with a coarser neighbour the corners stand on that one's line and take its light; the row before it looks at that line too */const S=p.slid,we=S&&j>0&&j<n?i===0&&S[0]?0:i===n&&S[1]?1:-1:-1,ns=S&&i>0&&i<n?j===0&&S[2]?2:j===n&&S[3]?3:-1:-1,edge=S&&we<0&&ns<0;
  const a=ns>=0?alongSide(p,ns,i):edge&&(i===1||i===n-1)?(i===n-1?sideDepth(p,1,j):depthOf(p,i+1,j))-(i===1?sideDepth(p,0,j):depthOf(p,i-1,j)):depthOf(p,i+1,j)-depthOf(p,i-1,j),
   b=we>=0?alongSide(p,we,j):edge&&(j===1||j===n-1)?(j===n-1?sideDepth(p,3,i):depthOf(p,i,j+1))-(j===1?sideDepth(p,2,i):depthOf(p,i,j-1)):depthOf(p,i,j+1)-depthOf(p,i,j-1),l=Math.hypot(a,e,b);nor[k*4]=a/l*127;nor[k*4+1]=e/l*127;nor[k*4+2]=b/l*127;const g=(j*w+i)*3;gr[k*4]=p.ground[g];gr[k*4+1]=p.ground[g+1];gr[k*4+2]=p.ground[g+2];for(let c=0;c<DYE;c++)look[c>>2][k*4+(c&3)]=paints[(j*w+i)*DYE+c];/* halfway between two of the neighbour's corners: which way they lie, how far (its steps) and how much higher the second is (15 cm) */const side:number=ns>=0?ns:we,rise=ns>=0?depthOf(p,i-1,j)-depthOf(p,i+1,j):depthOf(p,i,j-1)-depthOf(p,i,j+1);gr[k*4+3]=side>=0&&halfway(p,side,ns>=0?i:j)?1+(side<2?1:0)+2*Math.max(0,COARSE.indexOf(p.near[side]))+8*Math.max(0,Math.min(30,Math.round(rise/.30)+15)):0;};
 for(let j=0;j<w;j++)for(let i=0;i<w;i++)write(j*w+i,i,j,0);
 /* halfway between two of the coarser neighbour's corners the light is half of the one's and half of the other's, as it is drawn over there: on steep ground the slope worked out here lit it up to 9 degrees otherwise */
 if(p.slid)for(let k=0;k<4;k++)if(p.near[k])for(let t=1;t<n;t++)if(halfway(p,k,t)){const at=(q:number)=>(k===0?q*w:k===1?q*w+n:k===2?q:n*w+q)*4,o=at(t);for(let c=0;c<3;c++)nor[o+c]=(nor[at(t-1)+c]+nor[at(t+1)+c])/2;}
 for(let i=0;i<w;i++){write(w*w+i,i,0,3);write(w*w+w+i,i,n,3);write(w*w+w*2+i,0,i,3);write(w*w+w*3+i,n,i,3);}
 if(into){for(const k of ['position','normal','aG','aL','aC','aD'])into.getAttribute(k).needsUpdate=true;into.computeBoundingSphere();return into;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,4,true));g.setAttribute('aG',new T.BufferAttribute(gr,4,true));look.forEach((l,c)=>g.setAttribute(['aL','aC','aD'][c],new T.BufferAttribute(l,4,true)));g.setIndex(gridIndex(n));g.computeBoundingSphere();return g;}
