/**
 * WHAT GROWS ON A WARM SHORE (PLANTS-COVE, Dec 30 2026; owner, with a bay of Shadeland: "the grass, bushes and how the vegetation moves"; of ours: "very flat, a lot of sharp angles and no depth"). Shapes only, in our own drawing;
 * covePlants.ts says where they stand.
 *   bush      three or four round leaf masses grown into one another, light on top, blue-green at the foot, some with red flowers        leaf   a rosette of broad folded leaves on stalks
 *   tuft      strap leaves, the young ones up, the old ones lying over, violet stars between them                                      creeper  runners with round leaves that leave the grass and lie out on the sand
 *   tree      low and wide: treeArt.ts' own tree with flat, broad masses
 * The leaf masses are treeArt.ts mass() (TREES-1), with the light its leafLight puts on. Every plant has two forms, as the palms: `far`, drawn beyond its reach and always in the shadows, and `near`. Its corners are in the world's own place,
 * its feet follow the ground. Marks and boughs for the wind as in palmArt.ts: a mass turns about its foot, a leaf about its root.
 */
import * as T from 'three';
import {mass,tonesOf,treePieces,type Tones} from './treeArt';
import {spotHash} from './broadleafTrees';
import type {Bough} from './palmArt';
type V=readonly number[];
/** place, normal, linear colour, mark (uv.y) */
export type Leaf=number[];
/** Corners, three a face; the first ones in runs that move as one, the rest by their height. */
export type Run={c:Leaf[];b:Bough[]};
export type Ground=(x:number,z:number)=>number;
export type Green={far:Run;near:Run;/** drawn from everywhere */wood?:Run;/** its top over its foot; how far out it touches a leg */top:number;reach:number;/** what it gives to the wind (islandWind.ts WIND_SWAY_KINDS) */sway:number;/** a tree's crown: its middle and its width */crown?:readonly [number,number,number,number]};
/** wallArt.ts CROWN_UV and LEAF_UV, islandWind.ts SWAY_FLAG (tests/cove-plants.cjs holds them together): that file is not in this one's download. */
export const MARK={plain:-1000,crown:-1100,leaf:-1300} as const;
const PI2=Math.PI*2,mix=(a:number,b:number,t:number)=>a+(b-a)*t,cl=(v:number)=>v<0?0:v>1?1:v,GOLD=2.39996;
/** Light, middle and shade of the leaves: nothing dry, nothing olive; the shade is blue-green. */
export const TONES=[tonesOf({top:'#c2e268',mid:'#74b84e',under:'#2a7d5c'}),tonesOf({top:'#97d062',mid:'#479d54',under:'#1c6a5c'}),tonesOf({top:'#63b56c',mid:'#2b8560',under:'#16555a'}),tonesOf({top:'#8bd3a2',mid:'#3f9f86',under:'#1b6470'})] as const;
const lin=(h:string):V=>{const c=new T.Color(h);return [c.r,c.g,c.b];};
export const FLOWERS={red:lin('#ff6f7d'),violet:lin('#a884ee'),white:lin('#fff4ea'),gold:lin('#ffcf4a')} as const;export type Flower=keyof typeof FLOWERS;
const EYE=lin('#ffe07a'),SUN=[.6687,-.5851,-.4597]/* the way it shines */;
/** wallArt.ts leafLight (TREES-1), one corner: lit from above, warm and green towards the sun whatever the tone, cool away from it. */
function sunlit(c:Leaf):Leaf{const s=.5-.5*(c[3]*SUN[0]+c[4]*SUN[1]+c[5]*SUN[2]),e=Math.round(s*s*(3-2*s)*16)/16,ny=c[4],f=1+(ny>0?.2:.16)*ny,r=c[6]*f,g=c[7]*f,b=c[8]*f;
 if(c[6]>c[7]){c[6]=r*mix(.86,1.04,e);c[7]=g*mix(.72,1.08,e);c[8]=b*mix(.86,1,e);}else{c[6]=mix(r*.82,1.22*Math.min(Math.max(r,g*.46),g*.58),e);c[7]=mix(g*1.11,1.22*g,e);c[8]=mix(b*1.45,1.22*Math.min(b,g*.22),e);}return c;}
/** 0 = the deepest tone, 1 = the light one. */
const tone=(t:Tones,v:number):V=>{const f=cl(v)*3,i=Math.min(2,Math.floor(f));return [0,1,2].map(q=>mix(t[3-i][q],t[2-i][q],f-i));};
const corner=(p:V,n:V,c:V,mark:number,k=1):Leaf=>{const l=Math.hypot(n[0],n[1],n[2])||1;return sunlit([p[0],p[1],p[2],n[0]/l,n[1]/l,n[2]/l,c[0]*k,c[1]*k,c[2]*k,mark]);};
/** The paint shows one side: a leaf has a face for each. */
const both=(r:Run,a:Leaf,b:Leaf,c:Leaf)=>{r.c.push(a,b,c,a,c,b);};
const run=():Run=>({c:[],b:[]}),dice=(seed:number)=>(k:number)=>spotHash(seed*1.31+k*.73,seed*.47+2.9,k);
/** treeArt's corners (some carry their place in the mass behind the nine numbers) get their mark and their light, once each. */
const leafy=(r:Run,from=0)=>{for(let i=from;i<r.c.length;i++){const c=r.c[i];if(c.length===10)continue;c.length=9;c.push(MARK.crown);sunlit(c);}};
/** The lowest ground round a place: a mass' sides run down to it, so none stands open on a slope. */
const lowest=(g:Ground,x:number,z:number,r:number)=>{let y=g(x,z);for(let i=0;i<8;i++)y=Math.min(y,g(x+Math.cos(i*.785)*r,z+Math.sin(i*.785)*r));return y;};
/** Lets a mass (the corners from `from` on) of radius `R` down until its foot is closed all round, whichever way the ground slopes. The ground is looked up twelve times round it and taken as straight in between. */
function settle(lists:readonly (readonly [Leaf[],number])[],x:number,z:number,R:number,ground:Ground,deep=.05){const g0=ground(x,z),q=R*.9,G=Array.from({length:12},(_,i)=>ground(x+Math.cos((i+.5)/12*PI2)*q,z+Math.sin((i+.5)/12*PI2)*q)-g0),side=(X:number,Z:number)=>Math.floor((Math.atan2(Z-z,X-x)/PI2+1)*12)%12,under=(X:number,Z:number,s:number)=>g0+G[s]*Math.hypot(X-x,Z-z)/q;let gap=-1;
 for(const [c,from] of lists){const A=new Array(12).fill(9);
  for(let i=from;i<c.length;i+=3){const f=[c[i],c[i+1],c[i+2]];if(Math.min(f[0][1],f[1][1],f[2][1])>g0+Math.max(...G)+.5)continue;
   for(let u=0;u<=4;u++)for(let w=0;u+w<=4;w++){const p=(k:number)=>f[0][k]+(f[1][k]-f[0][k])*u/4+(f[2][k]-f[0][k])*w/4,X=p(0),Z=p(2),s=side(X,Z);A[s]=Math.min(A[s],p(1)-under(X,Z,s));}}
  for(const v of A)if(v<9)gap=Math.max(gap,v);}
 const by=Math.max(0,Math.min(.45,gap+deep));for(const p of new Set(lists.flatMap(([c,from])=>c.slice(from))/* treeArt's faces share their corners */))p[1]=Math.max(p[1]-by,under(p[0],p[2],side(p[0],p[2]))-.8);return by;}
/** A flower: five petals round a light eye. */
function star(r:Run,p:V,n:V,s:number,c:V,spin:number,two=false,petals=5){const l=Math.hypot(n[0],n[1],n[2])||1,N=[n[0]/l,n[1]/l,n[2]/l],h=Math.hypot(N[0],N[2]),u=h>.05?[-N[2]/h,0,N[0]/h]:[1,0,0],w=[N[1]*u[2]-N[2]*u[1],N[2]*u[0]-N[0]*u[2],N[0]*u[1]-N[1]*u[0]],W=PI2/petals*.33,
 at=(a:number,d:number,up:number)=>[0,1,2].map(q=>p[q]+(u[q]*Math.cos(a)+w[q]*Math.sin(a))*s*d+N[q]*s*up),eye=corner(at(0,0,.05),N,c.map((v,i)=>mix(v,EYE[i],.55)),MARK.plain);
 for(let i=0;i<petals;i++){const a=spin+i/petals*PI2,A=corner(at(a-W,1,.5),at(a+W,.6,1).map((v,q)=>v-p[q]),c,MARK.plain,.86),B=corner(at(a+W,1,.5),at(a-W,.6,1).map((v,q)=>v-p[q]),c,MARK.plain,1.07);if(two)both(r,eye,A,B);else r.c.push(eye,A,B);}}
/** From far: a grain, a little bigger. */
function dot(r:Run,p:V,s:number,c:V){const f=(x:number,y:number,z:number)=>corner([p[0]+x*s,p[1]+y*s,p[2]+z*s],[x,1,z],c,MARK.plain);const a=f(-.9,-.2,-.6),b=f(.9,-.2,-.6),d=f(0,-.2,1),t=f(0,.9,0);r.c.push(t,b,a,t,d,b,t,a,d);}

/** Where a mass' own faces lie, seen from its middle `o` along `d`. */
function skin(c:readonly Leaf[],from:number,o:V,d:V):number{let far=0;for(let i=from;i<c.length;i+=3){const a=c[i],b=c[i+1],e=c[i+2],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[e[0]-a[0],e[1]-a[1],e[2]-a[2]],h=[d[1]*v[2]-d[2]*v[1],d[2]*v[0]-d[0]*v[2],d[0]*v[1]-d[1]*v[0]],det=u[0]*h[0]+u[1]*h[1]+u[2]*h[2];if(Math.abs(det)<1e-9)continue;
  const s=[o[0]-a[0],o[1]-a[1],o[2]-a[2]],p=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])/det;if(p<0||p>1)continue;const q=[s[1]*u[2]-s[2]*u[1],s[2]*u[0]-s[0]*u[2],s[0]*u[1]-s[1]*u[0]],w=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/det;if(w<0||p+w>1)continue;far=Math.max(far,(v[0]*q[0]+v[1]*q[1]+v[2]*q[2])/det);}return far;}
/** From far, one round mass: rings instead of a peak, no two corners equally far out, and `tips` leaves that stand off its outline. Radii `R`, height `ry` over its middle `Y`; its foot is below the ground. */
function mound(r:Run,X:number,Y:number,Z:number,R:number,ry:number,t:Tones,seed:number,n:number,rings:readonly (readonly [number,number,number])[],tips:number,up:number){const h=dice(seed),a0=h(1)*PI2,lx=(h(2)-.5)*.22,lz=(h(3)-.5)*.22,from=r.c.length,
 at=(y:number,w:number,a:number,k:number,v:number):Leaf=>{const u=w*(.93+.16*h(k)),x=Math.cos(a)*u,z=Math.sin(a)*u,p=[X+(x+lx*y)*R,Y+y*ry,Z+(z+lz*y)*R],m=[x,(y+.12)*1.1*R/ry,z],l=Math.hypot(m[0],m[1],m[2])||1;return [...p,m[0]/l,m[1]/l,m[2]/l,...tone(t,v+up+.16*(h(k+40)-.5))];},
 ring=rings.map(([y,w,v],j)=>Array.from({length:n},(_,i)=>at(y+(j?.07*(h(60+j*9+i)-.5):0),w,a0+(i+(j%2)*.5+.3*(h(80+j*9+i)-.5))/n*PI2,20+j*11+i,v)));
 for(let j=1;j<ring.length;j++){const A=ring[j-1],B=ring[j],s=j%2;for(let i=0;i<n;i++){const k=(i+1)%n;if(s)r.c.push(A[i],B[i],A[k],A[k],B[i],B[k]);else r.c.push(A[i],B[i],B[k],A[i],B[k],A[k]);}}
 const T0=ring[ring.length-1];if(T0.length>5)for(let i=1;i+1<n;i++)r.c.push(T0[0],T0[i+1],T0[i]);else{const top=at(1,0,0,7,.86);for(let i=0;i<n;i++)r.c.push(top,T0[(i+1)%n],T0[i]);}
 for(let i=0;i<tips;i++){const a=a0+i*GOLD,y=.25+.62*((i*.618)%1),w=Math.sqrt(1-y*y)*.98,c=Math.cos(a),s=Math.sin(a),o=[X+(c*w+lx*y)*R,Y+y*ry,Z+(s*w+lz*y)*R],L=(.20+.10*h(120+i))*Math.min(1.15,.7+.35*R),q=.62*L,g=[c*w,y*.55+.12,s*w],mz=Math.hypot(w*.6,.8),m=[c*w*.6/mz,.8/mz,s*w*.6/mz],v=.35+.55*y,e=(d:number,k:number,u:number):Leaf=>[o[0]+g[0]*d*L-s*k*q,o[1]+g[1]*d*L-.03,o[2]+g[2]*d*L+c*k*q,m[0],m[1],m[2],...tone(t,u)],A=e(-.25,-.5,v-.1),B=e(-.25,.5,v-.05),C=e(1,.15*(h(140+i)-.5),v+.18);
  r.c.push(A,B,C,[...A],[...C],[...B]);}
 leafy(r,from);}
/** Round masses grown into one another round the biggest; `r` = its radius. Each is a ball sunk in the ground: it curves in to a dark foot, on a slope too. */
export function bush(x:number,z:number,r:number,t:Tones,t2:Tones,ground:Ground,seed:number,flower?:Flower):Green{
 const h=dice(seed),far=run(),near=run(),y0=ground(x,z),n=r>1.3?3:2,a0=h(1)*PI2,M=[[0,0,1,.80+.12*h(2)]];let top=0;
 for(let j=0;j<n;j++){const a=a0+j*PI2/n+(h(5+j)-.5)*.8,d=r*(.82+.26*h(9+j));M.push([Math.cos(a)*d,Math.sin(a)*d,.52+.22*h(13+j),.84+.18*h(17+j)]);}
 M.forEach(([dx,dz,k,tall],j)=>{const R=r*k,X=x+dx,Z=z+dz,y=ground(X,Z),ry=R*tall,Y=Math.min(y+ry*.30,lowest(ground,X,Z,R*.8)+ry*.46),tt=j%2?t2:t,az=h(24+j)*PI2,s=seed*2.3+j*11.9,leaf=Math.min(.50,.17+.28*R),up=j?.02:.05,
   m=new T.Matrix4().compose(new T.Vector3(X,Y,Z),new T.Quaternion().setFromEuler(new T.Euler((h(20+j)-.5)*.24,az,(h(28+j)-.5)*.24)),new T.Vector3(R,ry,R*(.88+.2*h(32+j)))),n1=near.c.length,f1=far.c.length,body=[0,2,4,5][Math.floor(h(36+j)*4)];
  mass(near.c,m,tt,s,{n:j?4:5,far:true,fill:.90,clumps:Math.round(j?2+5*R:3+6.5*R),leaf,body,up});leafy(near,n1);mound(far,X,Y,Z,R*1.02,ry,tt,s,j?5:6,j?[[-.55,.90,.05],[.28,.99,.42]]:[[-.55,.92,.04],[.22,1,.36],[.80,.60,.74]],j?2:5,up);const down=settle([[near.c,n1],[far.c,f1]],X,Z,R,ground,.05+.13*ry);top=Math.max(top,Y+ry-y0-down);
  if(flower){const many=Math.round(2+4*R),n2=near.c.length,o=[X,Y-down,Z],F=near.c.slice(n1,n2),c=FLOWERS[flower];for(let i=0;i<many;i++){const a=i*GOLD+h(40+j*9+i)*.8,e=.25+1.0*h(70+j*9+i),q=Math.cos(e),d=[Math.cos(a)*q,Math.sin(e),Math.sin(a)*q],l=skin(F,0,o,d)+.03,p=[X+d[0]*l,o[1]+d[1]*l,Z+d[2]*l],size=.085+.045*h(100+j*9+i);star(near,p,[d[0],d[1]+.25,d[2]],size,c,a);if(i%3===0)dot(far,p,size*1.25,c);}}
  near.b.push([X,y,Z,az,near.c.length-n1]);far.b.push([X,y,Z,az,far.c.length-f1]);});
 return {far,near,top,reach:r*1.35,sway:.35};}

/** A strap or a leaf's rib: leaves `o` at a slope `up`, bends over by `bend`; a place on it at u 0..1. */
const arc=(o:V,az:number,up:number,bend:number,len:number)=>{const c=Math.cos(az),s=Math.sin(az),K=8,X=[0],Y=[0];for(let i=0;i<K;i++){const e=up-bend*Math.pow((i+.5)/K,1.25);X.push(X[i]+Math.cos(e)*len/K);Y.push(Y[i]+Math.sin(e)*len/K);}
 return (u:number,side=0,rise=0)=>{const f=Math.min(K-1e-6,u*K),i=Math.floor(f),x=mix(X[i],X[i+1],f-i),y=mix(Y[i],Y[i+1],f-i);return [o[0]+c*x-s*side,o[1]+y+rise,o[2]+s*x+c*side];};};
/** Strap leaves from one root, flowers on stalks between them. `s` = the length of a grown leaf. */
export function tuft(x:number,z:number,s:number,t:Tones,ground:Ground,seed:number,flower?:Flower):Green{
 const h=dice(seed),far=run(),near=run(),y0=ground(x,z)-.13,N=17,turn=h(1)*PI2;let top=0;
 const strap=(r:Run,i:number,n:number,wide:number,parts:number)=>{const age=(i+.4*h(10+i))/n,az=turn+i*GOLD+(h(30+i)-.5)*.5,up=mix(1.42,.72,age),bend=mix(.55,1.75,age)*(.85+.3*h(50+i)),len=s*mix(.86,1.08,Math.sin(Math.PI*age))*(.86+.28*h(70+i)),w=wide*s*(.85+.3*h(90+i)),c=Math.cos(az),q=Math.sin(az),o=[x+c*.07*s,y0,z+q*.07*s],P=arc(o,az,up,bend,len),light=.18*(h(110+i)-.5)+.12*(1-age),n0=r.c.length;
  const e=(u:number,side:number,k:number,v:number)=>corner(P(u,side*w*k),[c*.55-q*side*.3,.8,q*.55+c*side*.3],tone(t,v+light),MARK.leaf+100*side),tip=e(1,0,0,.95);
  if(parts>1){const a=e(0,-1,.6,.10),b=e(0,1,.6,.14),d=e(.48,-1,1,.52),g=e(.48,1,1,.62);both(r,a,b,g);both(r,a,g,d);both(r,d,g,tip);top=Math.max(top,P(.6)[1]-y0,P(1)[1]-y0);}else{const a=e(0,0,0,.12),d=e(.46,-1,1,.5),g=e(.46,1,1,.6);both(r,a,g,d);both(r,d,g,tip);}
  r.b.push([o[0],o[1],o[2],az,r.c.length-n0]);};
 for(let i=0;i<N;i++)strap(near,i,N,.054,2);for(let i=0;i<8;i++)strap(far,i,8,.115,1);
 if(flower){const c=FLOWERS[flower];for(let i=0;i<4;i++){const az=turn+1+i*GOLD*1.3,a=h(130+i),P=arc([x,y0,z],az,1.32-.35*a,.5,s*(.82+.22*h(140+i))),n0=near.c.length,p=P(1),q=Math.sin(az),k=Math.cos(az),g=tone(t,.7),w=.014;
   both(near,corner(P(.2,-w),[k,.6,q],g,MARK.plain),corner(P(.2,w),[k,.6,q],g,MARK.plain),corner(p,[k,.6,q],g,MARK.plain));star(near,p,[k*.7,.9,q*.7],.10+.03*a,c,i,true);near.b.push([x,y0,z,az,near.c.length-n0]);top=Math.max(top,p[1]-y0);if(i<3){const f0=far.c.length;dot(far,p,.12,c);far.b.push([x,y0,z,az,far.c.length-f0]);}}}
 return {far,near,top,reach:s*.62,sway:.6};}

/** A rosette of broad leaves: a stalk, a folded blade with a light rib that bends over. `s` = stalk and blade of a grown one. */
export function broad(x:number,z:number,s:number,t:Tones,ground:Ground,seed:number):Green{
 const h=dice(seed),far=run(),near=run(),y0=ground(x,z)-.07-.12*s/* the stalks stand in the sand, the blades rise from it */,turn=h(1)*PI2;let top=0;
 const leaf=(r:Run,i:number,n:number,fine:boolean)=>{const age=(i+.3*h(10+i))/n,az=turn+i*GOLD+(h(30+i)-.5)*.5,up=mix(1.38,.92,age),bend=mix(.85,1.42,age)*(.9+.2*h(50+i)),len=s*mix(.78,1.05,Math.sin(Math.PI*(.2+.7*age)))*(.88+.24*h(70+i)),w=len*(fine?.27:.29)*(.9+.25*h(90+i)),c=Math.cos(az),q=Math.sin(az),o=[x+c*.05*s,y0,z+q*.05*s],P=arc(o,az,up,bend,len),light=.22*(h(110+i)-.5)+.10*(1-age)-.10,n0=r.c.length,b0=fine?.13:.03;
  const e=(u:number,side:number,k:number,v:number,rise=0)=>corner(P(u,side*w*k,rise*w),[c*.4-q*side*.45,.85,q*.4+c*side*.45],tone(t,v+light),MARK.leaf+100*side),m0=e(b0,0,0,.45),tip=e(1,0,0,.92),m1=e(.66,0,0,.80);
  if(fine){const a=e(0,-1,.17,.05),b=e(0,1,.17,.08);both(r,a,b,m0);for(const d of [-1,1]){const E1=e(.38,d,.96,.46,.34),E2=e(.72,d,.78,.66,.16);both(r,m0,E1,m1);both(r,E1,E2,m1);both(r,m1,E2,tip);}top=Math.max(top,P(.6)[1]-y0);}
  else for(const d of [-1,1]){const E=e(.52,d,1,.56,.25);both(r,m0,E,tip);}
  r.b.push([o[0],o[1],o[2],az,r.c.length-n0]);};
 for(let i=0;i<9;i++)leaf(near,i,9,true);for(let i=0;i<7;i++)leaf(far,i,7,false);
 return {far,near,top,reach:s*.7,sway:.35};}

/** Runners from the edge of the grass out over the sand (towards `to`, radians), round leaves on both sides, a violet trumpet here and there, a small mound where they start. `s` = the longest. */
export function creeper(x:number,z:number,s:number,to:number,t:Tones,ground:Ground,seed:number,flower:Flower='violet'):Green{
 const h=dice(seed),far=run(),near=run(),y=ground(x,z),K=5,R=.36+.05*s;
 for(const [r,fine] of [[near,true],[far,false]] as const){const m=new T.Matrix4().compose(new T.Vector3(x,y-.03,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),h(1)*PI2),new T.Vector3(R*1.25,R*.46,R*1.1));mass(r.c,m,t,seed*2.1,{n:4,far:true,fill:.98,clumps:fine?4:0,leaf:.24,foot:Math.min(-.2,(lowest(ground,x,z,R*1.2)-.06-y+.03)/(R*.46)),up:.1});leafy(r);r.b.push([x,y,z,h(2)*PI2,r.c.length]);}
 // a round leaf that lies on the ground, its rib along `a`, five corners
 const FAN=[[-.8,0],[-.12,-.86],[.78,-.56],[.96,.40],[.10,.88]] as const,flat=(r:Run,px:number,pz:number,a:number,size:number,v:number,k:number)=>{const c=Math.cos(a),q=Math.sin(a),tilt=(h(k)-.5)*.5,roll=(h(k+1)-.5)*.6,lift=.035+.05*h(k+2),P=FAN.map(([f,w])=>{const X=px+(c*f-q*w)*size,Z=pz+(q*f+c*w)*size;return corner([X,ground(X,Z)+lift+size*(f*tilt+Math.abs(w)*.22),Z],[c*tilt*-1+q*roll,1,q*tilt*-1-c*roll],tone(t,v-(f<-.5?.22:0)),MARK.leaf+100*w);});for(let i=1;i<4;i++)r.c.push(P[0],P[i+1],P[i]);};
 for(let j=0;j<K;j++){const a0=to+(j-(K-1)/2)*.56+(h(10+j)-.5)*.5,L=s*(.55+.45*h(20+j))*(j===0||j===K-1?.7:1),step=.23,n=Math.round(L/step),ph=h(30+j)*PI2,line:number[][]=[[x,z,a0]];
  for(let i=1;i<=n;i++){const a=a0+.62*Math.sin(i*.42+ph)-.62*Math.sin(ph),q=line[i-1];line.push([q[0]+Math.cos(a)*step,q[1]+Math.sin(a)*step,a]);}
  for(let i=1;i<=n;i++){const [px,pz,a]=line[i],d=i%2?1:-1,k=200+j*40+i*3,size=mix(.165,.095,i/n)*(.85+.4*h(k+3)),v=.42+.42*h(k+4)+.1*(i/n);flat(near,px-Math.sin(a)*d*.12,pz+Math.cos(a)*d*.12,a+d*.9,size,v,k);
   if(i%3===0)flat(far,px,pz,a+d*.5,mix(.34,.20,i/n),v-.04,k);if(h(k+5)>.86&&i>3){const p=[px+Math.sin(a)*d*.1,ground(px,pz)+.13,pz-Math.cos(a)*d*.1];star(near,p,[.25*Math.cos(k),1,.25*Math.sin(k)],.085,FLOWERS[flower],k);dot(far,p,.075,FLOWERS[flower]);}}
  // the runner itself, from near
  for(let i=1;i+2<=n;i+=2){const c=tone(t,.30),e=(m:number,d:number)=>{const [px,pz,a]=line[m],X=px-Math.sin(a)*d*.014,Z=pz+Math.cos(a)*d*.014;return corner([X,ground(X,Z)+.03,Z],[0,1,0],[c[0]*1.7,c[1]*.8,c[2]*.7],MARK.plain);},a=e(i,-1),b=e(i,1),g=e(i+2,1),d=e(i+2,-1);near.c.push(a,b,g,a,g,d);}}
 return {far,near,top:R*.5,reach:R*1.3,sway:.12};}

/** Low and wide, its trunk bent over, its crown in flat steps: `s` = half its width. `lean` = the way it bends (radians). */
export function lowTree(x:number,z:number,s:number,high:number,lean:number,t:readonly {top:string;mid:string;under:string}[],ground:Ground,seed:number):Green{
 const h=dice(seed),y=ground(x,z),c=Math.cos(lean),q=Math.sin(lean),out=(d:number,side:number,up:number):V=>[x+c*d-q*side,y+up,z+q*d+c*side],fork=out(s*.24,.05*s,high*.42),lobes:T.Matrix4[]=[],pals=[] as {top:string;mid:string;under:string}[];
 const put=(d:number,side:number,up:number,rx:number,ry:number,k:number)=>{const p=out(d,side,up);lobes.push(new T.Matrix4().compose(new T.Vector3(p[0],p[1],p[2]),new T.Quaternion().setFromEuler(new T.Euler((h(40+k)-.5)*.16,h(50+k)*PI2,(h(60+k)-.5)*.16)),new T.Vector3(rx,ry,rx*(.9+.16*h(70+k)))));pals.push(t[k%t.length]);};
 put(s*.30,0,high*.74,s*.60,high*.30,0);for(let i=0;i<4;i++){const a=i*PI2/4+.5+(h(10+i)-.5)*.5,d=s*(.46+.10*h(20+i));put(s*.27+Math.cos(a)*d,Math.sin(a)*d,high*(.50+.11*h(30+i)),s*(.47+.09*h(80+i)),high*(.235+.03*h(90+i)),i+1);}
 const S=treePieces({lobes,pals,sp:'shade',stem:[[x,y-.12,z],out(s*.05,-.05*s,high*.22),fork],foot:.24,top:.14,seed:seed*.01+3}),far:Run={c:S.plain.c,b:S.plain.b},near:Run={c:S.fine.c,b:S.fine.b},wood=run(),bark=lin('#a58763');leafy(far);leafy(near);
 for(const e of new Set(S.bark)){const s1=.5-.5*(e[3]*SUN[0]+e[4]*SUN[1]+e[5]*SUN[2]),k=mix(.62,1.12,s1);e[6]*=bark[0]*k*mix(.86,1.05,s1);e[7]*=bark[1]*k;e[8]*=bark[2]*k*mix(1.12,.94,s1);e.length=9;e.push(MARK.plain);}wood.c=S.bark;
 let top=0;for(const e of near.c)top=Math.max(top,e[1]-y);const m=out(s*.34,0,high*.74);return {far,near,wood,top,reach:.5,sway:.6,crown:[m[0],m[1],m[2],s*1.7]};}

/** A low mangrove (?cove=1, Coral Cay's south shore): the bush above, standing on arched roots that go down into the shallows. (x, z) is its middle, in ankle-deep water; its roots end under the sand there. */
export function mangrove(x:number,z:number,r:number,t:Tones,t2:Tones,seed:number):Green{const h=dice(seed+31),base=.44+.24*r,g=bush(x,z,r,t,t2,()=>base,seed),wood=run(),n=6+Math.round(h(1)*2),bark=lin('#9a7352');
 for(let i=0;i<n;i++){const a=i*PI2/n+(h(4+i)-.5)*.5,R=r*(.95+.45*h(14+i)),w=.065+.03*h(24+i),up=base+.30*r,P=[[.12*r,up],[.55*R,up*.86],[.90*R,up*.30],[R*1.04,-.75]],c=Math.cos(a),q=Math.sin(a),ring=P.map(([d,y],k)=>[0,1,2].map(e=>{const b=e*PI2/3+.5,o=w*(1-.13*k);return [x+c*(d+Math.cos(b)*o*.6)-q*Math.sin(b)*o,y+Math.cos(b)*o,z+q*(d+Math.cos(b)*o*.6)+c*Math.sin(b)*o] as V;}));
  for(let k=0;k<3;k++)for(let e=0;e<3;e++){const f=(e+1)%3,m=(j:number,v:number)=>{const p=ring[j][v],o=ring[j].reduce((s,u)=>[s[0]+u[0]/3,s[1]+u[1]/3,s[2]+u[2]/3],[0,0,0]),d=[p[0]-o[0],p[1]-o[1],p[2]-o[2]],l=Math.hypot(d[0],d[1],d[2])||1,N=[d[0]/l,d[1]/l,d[2]/l],s1=.5-.5*(N[0]*SUN[0]+N[1]*SUN[1]+N[2]*SUN[2]),lit=mix(.55,1.15,s1)*(p[1]<.12?.62:1);return [p[0],p[1],p[2],N[0],N[1],N[2],bark[0]*lit,bark[1]*lit,bark[2]*lit*mix(1.1,.94,s1),MARK.plain] as Leaf;};
   const A=m(k,e),B=m(k+1,e),C=m(k+1,f),D=m(k,f);wood.c.push(A,B,C,A,C,D);}}
 return {...g,wood,top:g.top+base,reach:r};}
