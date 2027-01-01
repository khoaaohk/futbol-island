// What a footpath on grass is made of (?shore=1; Khoa, Dec 31 2026: "this path needs some texture"). It was one flat colour with a knife-cut rim. In the trails' own program:
// pressed earth and fine gravel with broad lighter and darker patches, a few set stones and pebbles, a paler trodden middle, earthy shoulders, and the lawn creeping in over
// some 20 to 40 cm. Two more reads of ONE small picture (256 px, made here once, shared by every path; its details fade out by its mips), only on a path's own pixels.
// aVerge (westPark.ts, sandTrails.ts): x metres off the middle, y half the width, z how much the lawn takes the edge; z < 0 = a course of stone slabs (threshold: where a
// path meets a platform or the boards of a crossing).
import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,RGBAFormat} from 'three';
export const GRAVEL={size:256,/** metres the picture covers: read once as it is, once turned and wide for the patches */near:3.4,wide:12.7,/** the lawn's line (m inside the mesh's edge) and how far it wanders */line:.34,wander:[.36,.38,.32],/** colours, times the paving's own brightness: the trodden middle, the shoulders, the stone of a threshold */earth:[1,.87,.65],shoulder:[.78,.63,.43],stone:[1.08,1,.88]} as const;
const f=(v:number)=>{const s=v.toFixed(4).replace(/0+$/,'');return s.endsWith('.')?s+'0':s;};
function rng(seed:number){let s=seed|0;return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
/** Seamless value noise, `cell` texels a step. */
function noise(n:number,cell:number,seed:number){const g=n/cell,r=rng(seed),l=Array.from({length:g*g},r),o=new Float32Array(n*n),e=(t:number)=>t*t*(3-2*t);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=x/cell|0,j=y/cell|0,a=e(x/cell-i),b=e(y/cell-j),p=(i+1)%g,q=(j+1)%g;o[y*n+x]=(l[j*g+i]*(1-a)+l[j*g+p]*a)*(1-b)+(l[q*g+i]*(1-a)+l[q*g+p]*a)*b;}return o;}
/** R stones (over .5 their lit top, under it their shade), G grain, B a few flat stones (the same way), A blotches. Every channel's mean is .5: far away nothing is left of it. */
export function gravelData(n:number=GRAVEL.size){const R=new Float32Array(n*n).fill(.5),G=new Float32Array(n*n),B=new Float32Array(n*n).fill(.5),A=new Float32Array(n*n),r=rng(2612),w=(v:number)=>(v%n+n)%n;
 const g1=noise(n,2,5),g2=noise(n,4,9),a1=noise(n,32,17),a2=noise(n,16,23),a3=noise(n,8,31);
 for(let i=0;i<n*n;i++){G[i]=g1[i]*.55+g2[i]*.45;A[i]=.5+(a1[i]*.5+a2[i]*.32+a3[i]*.18-.5)*1.9;}
 /* pebbles, most of them small, in loose groups: a shade below, then the stone */for(let k=0;k<70;k++){const cx=r()*n,cy=r()*n,m=3+r()*6|0;for(let j=0;j<m;j++){const x0=cx+(r()-.5)*44,y0=cy+(r()-.5)*44,s=1.2+r()*r()*3.4,q=.6+r()*.35,an=r()*3.14,c=Math.cos(an),d=Math.sin(an),tone=.72+r()*.28;
  for(const [o,v] of [[s*.42,.1],[0,tone]] as const)for(let y=Math.floor(y0-s-2);y<=y0+s+3;y++)for(let x=Math.floor(x0-s-2);x<=x0+s+3;x++){const dx=x-x0-o*.7,dy=y-y0-o,u=(dx*c+dy*d)/s,t=(dy*c-dx*d)/(s*q),h=Math.min(1,Math.max(0,(1-Math.hypot(u,t))*s*q+.5)),i=w(y)*n+w(x);if(h>0)R[i]+=(v-R[i])*h;}}}
 /* flat stones trodden into the earth, 10 to 28 cm, no two alike, a thin shade on one side */const at:number[][]=[];for(let k=0;k<400&&at.length<15;k++){const x0=r()*n,y0=r()*n,s=3.6+r()*r()*7,far=(a:number,b:number)=>{const d=Math.abs(a-b);return Math.min(d,n-d);};if(at.some(q=>Math.hypot(far(q[0],x0),far(q[1],y0))<q[2]+s+6))continue;at.push([x0,y0,s]);const q=.62+r()*.3,an=r()*3.14,c=Math.cos(an),d=Math.sin(an),tone=.72+r()*.28,p1=r()*6,p2=r()*6;
  for(const [o,v] of [[1.3,.05],[0,tone]] as const)for(let y=Math.floor(y0-s-3);y<=y0+s+4;y++)for(let x=Math.floor(x0-s-3);x<=x0+s+4;x++){const dx=x-x0-o*.6,dy=y-y0-o,u=(dx*c+dy*d)/s,t=(dy*c-dx*d)/(s*q),w0=Math.atan2(t,u),e=1+.09*Math.sin(w0*3+p1)+.06*Math.sin(w0*5+p2),h=Math.min(1,Math.max(0,(e-Math.hypot(u,t))*s*q*.8+.5)),i=w(y)*n+w(x);if(h>0)B[i]+=(v-B[i])*h;}}
 const out=new Uint8Array(n*n*4);[R,G,B,A].forEach((c,k)=>{let s=0;for(let p=0;p<5;p++){let m=0;for(const v of c)m+=Math.min(1,Math.max(0,v+s));s+=.5-m/c.length;}c.forEach((v,i)=>{out[i*4+k]=Math.round(Math.min(1,Math.max(0,v+s))*255);});});return out;}
const TILE:{value:DataTexture|null}={value:null};
export function gravelTile(aniso=1){if(!TILE.value){const n=GRAVEL.size,t=new DataTexture(gravelData(),n,n,RGBAFormat);t.name='path-gravel';t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.needsUpdate=true;TILE.value=t;}return TILE;}
/** The words that take the place of the trail's own (groundTint.ts, the comic verge): needs n, gt, gs, cg of the lawn's picture. `lawn` = the lawn's colour with its tone of the hour. */
export function gravelGlsl(lawn:string,lip:number,/** the paving's tone of the hour (groundTint.ts PAVE_TONE), already in the colour: the stones keep it */pave=''){const G=GRAVEL,W=G.wander,v=(a:readonly number[])=>`vec3(${a.map(f).join(',')})`;
 return `{float ed=vVerge.y>.01?vVerge.y-abs(vVerge.x):vVerge.y<-.01?-vVerge.y-vVerge.x:1.2;
 vec4 ga=vec4(.5),gb=vec4(.5);if(uGroundDetail>0.){ga=texture2D(uPathGravel,vGT.xz*${f(1/G.near)}+n*.06);gb=texture2D(uPathGravel,mat2(.8,.6,-.6,.8)*vGT.xz*${f(1/G.wide)});}
 ga-=.5;float broad=(gb.a-.5)*1.3+n*.35,lum=dot(diffuseColor.rgb${pave?`/${pave}`:''},vec3(.25,.65,.1));
 if(vVerge.z<-.01)diffuseColor.rgb=lum*${v(G.stone)}*(1.+.24*ga.a+.12*ga.g)*(1.-.4*clamp(1.7-60.*abs(fract(vVerge.x*1.18+.5)-.5),0.,1.));
 else{float side=1.-clamp((ed-.25+ga.a*.9+broad*.6)*1.3,0.,1.);
  diffuseColor.rgb=mix(${v(G.earth)},${v(G.shoulder)},side*.8)*(lum*(1.+.22*broad)*(1.+.09*clamp(ed-.7+broad*.5,0.,1.))*(1.+.8*ga.r*(.5+.6*side+max(broad,0.)))*(1.+dot(ga.gb,vec2(.16,.5))));}
 ${pave?`diffuseColor.rgb*=mix(vec3(dot(${pave},vec3(.25,.65,.1))),${pave},.4);/* earth is warm already: the whole tone made it orange on the blue sand */\n `:''}if(vVerge.y>.01&&vVerge.z>0.){float er=(ed-${f(G.line)}+((gt.a-.5)*${f(W[0])}+gs*${f(W[1])}+ga.a*${f(W[2])})*clamp(ed*3.,0.,1.))*7.;
  diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.1*clamp(1.-abs(er-1.4)*.7,0.,1.)),${lawn}*(1.-${f(lip)}*clamp(er+1.5,0.,1.)),(1.-clamp(er,0.,1.))*vVerge.z);}}`;}
