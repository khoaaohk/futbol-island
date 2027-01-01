/** The garden's pen: painted triangles with the town's own marks (wallArt.ts: leaves with a vein, round crowns with painted leaves, wind), sorted into what casts a shadow, what does not and what is only drawn from near.
 *  Plain numbers, no three.js objects: safe in tests, and a room (the greenhouse) can use it too. */
export type V=readonly [number,number,number];
export type Col=readonly [number,number,number];
/** 0 may cast a shadow, 1 does not, 2 is a small thing: it goes first as one walks away. */
export type Tier=0|1|2;
/** 0 always, 1 and 3 its full form, 2 and 4 its simple one, 5 what one sees only from a step away. */
export type Form=0|1|2|3|4|5;
const LEAF=-1300,CROWN=-1100,SWAY=-1000,PALE=395;
/** The way to the sun (it never moves). */
export const SUN:V=[-.6687,.5851,.4597];
export const rnd=(s:number,k=0)=>{const v=Math.sin(s*12.9898+k*78.233+1.7)*43758.5453;return v-Math.floor(v);};
const seen=new Map<string,Col>();
/** '#rrggbb' in linear light. */
export function hex(h:string):Col{let c=seen.get(h);if(!c){const n=parseInt(h.slice(1),16),f=(v:number)=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);};c=[f(n>>16&255),f(n>>8&255),f(n&255)];seen.set(h,c);}return c;}
export const mix=(a:Col,b:Col,t:number):Col=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
export const dim=(a:Col,k:number):Col=>[a[0]*k,a[1]*k,a[2]*k];
const add=(a:V,b:V,k=1):V=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=(a:V):V=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
const LS:Col=[.5,.74,.98],LL:Col=[1.02,1.1,1];// the leaf paint's shade and sun (wallArt.ts LOOK.leaf)
export class Pen{
 p:number[]=[];n:number[]=[];c:number[]=[];u:number[]=[];
 /** One stroke of the pen (a leaf, a board, a berry): corners a..b, its tier, its plot, its size in metres (the root of its area). From far the small ones are left out (mount.ts). */
 units:{t:Tier;k:number;a:number;b:number;s:number;/** 0 always, 1 from near, 2 from far (its stand-in) */w:Form;/** the thing it belongs to (whole) */g:number}[]=[];when:Form=0; /** every open flower: x y z, half width (scripts/dev/garden-places.cjs) */blooms:[number,number,number,number][]=[];/** the plot of each */bloomPlot:number[]=[];private deep=0;private from=0;
 private t:Tier=0;private k=0;private lean:[number,number,number]|null=null;
 /** What follows glows warm at night (machineNightGlow.ts). */
 lamp=false;/** how strongly its lamps burn */burn=1;
 /** Every bare stroke (stone, wood, floor: no leaf) near a lamp takes a little of its light at night: metres in, share out. */lit:((x:number,y:number,z:number)=>number)|null=null;
 private thing=0;/** What follows is one thing until the next call: under a budget it is drawn whole or not at all (pick.ts pickThings). */
 whole(worth=1){this.thing++;this.value[this.thing]=worth;return this;}/** what each thing counts for */value:number[]=[1];
 get plot(){return this.k;}
 get corners(){return this.p.length/3;}
 /** A plant from afar (pick.ts NEAR): one low dome of leaves in its two colours, in place of all its single ones. */
 clump(x:number,y:number,z:number,r:number,h:number,low:Col,top:Col,yaw=0){const w=this.when,t=this.t;this.when=2;this.t=0;this.crown(x,y+h*.42,z,r,h*.58,top,low,yaw,5,2,{low:-.7,rough:.2});this.when=w;this.t=t;return this;}
 /** Several strokes that come and go as one (a picture on a sign, a goal). */
 one(draw:()=>void){this.begin();draw();return this.end();}
 /* fruit and flowers are what one sees of a garden from afar: they count for more than their size */private shine=1;/** what follows counts for so much more than its size (pick.ts); in a room (bound) a stroke of few triangles goes before one of many */worth=1;private begin(){if(!this.deep++)this.from=this.corners;}
 private end(){if(--this.deep)return this;const a=this.from,b=this.corners,p=this.p;if(b===a)return this;let q=0;for(let i=a*3;i<b*3;i+=9){const x=p[i+3]-p[i],y=p[i+4]-p[i+1],z=p[i+5]-p[i+2],X=p[i+6]-p[i],Y=p[i+7]-p[i+1],Z=p[i+8]-p[i+2];q+=Math.hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X)/2;}this.units.push({t:this.t,k:this.k,a,b,w:this.when,g:this.thing,s:Math.sqrt(q)*this.shine*this.worth*(this.bound?Math.min(1.7,Math.sqrt(42/(b-a))):1)});if(this.shine>1)this.shine=1;return this;}
 /** What follows: its tier, and the plot whose distance decides (tier 2). */
 as(t:Tier,k=this.k){this.t=t;this.k=k;return this;}
 /** What follows sways: rooted at y, fully at y + h, by amp (1 = 16 cm in a gust). null: stands still. */
 sway(y:number,h=1,amp=.3){this.lean=[y,h,amp];return this;}
 still(){this.lean=null;return this;}
 /** keeps every corner within a room (glass.ts): leaves bend at its panes */bound:((p:V)=>V)|null=null;
 private push(a:V,n:V,c:Col,v:number,mark:number){if(this.bound&&mark<0)a=this.bound(a);this.p.push(a[0],a[1],a[2]);this.n.push(n[0],n[1],n[2]);this.c.push(c[0],c[1],c[2]);
  let w=0,m=mark===LEAF?LEAF+100*v:mark;if(this.lamp){this.u.push(this.burn,this.burn===1?2000:1000);return;}if(this.lit&&mark===0&&!this.lean){const e=this.lit(a[0],a[1],a[2]);if(e>.02){this.u.push(e*(.12+.5*(c[0]+c[1]+c[2])/3),2000);return;}/* the lamps' own warm white, less on what is dark */}if(this.lean&&mark!==PALE){const q=Math.max(0,Math.min(1,(a[1]-this.lean[0])/this.lean[1]));w=q*q*this.lean[2];m=Math.min(m,SWAY);}this.u.push(w,m);}
 private put(a:V,b:V,c:V,na:V,nb:V,nc:V,ca:Col,cb:Col,cc:Col,va=0,vb=0,vc=0,mark=0){this.push(a,na,ca,va,mark);this.push(b,nb,cb,vb,mark);this.push(c,nc,cc,vc,mark);}
 /** A flat painted face; `out`: a point behind it. */
 tri(a:V,b:V,c:V,col:Col,out?:V,pale=false){this.begin();let n=unit(cross(add(b,a,-1),add(c,a,-1)));if(out){const m:V=[(a[0]+b[0]+c[0])/3-out[0],(a[1]+b[1]+c[1])/3-out[1],(a[2]+b[2]+c[2])/3-out[2]];if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]<0){const s=b;b=c;c=s;n=[-n[0],-n[1],-n[2]];}}
  // the island's baked light: tops lit, undersides dark, the sun's side warm, the far side cool
  const s=n[0]*-.824+n[2]*.566,f=n[1]>=0?.93+.14*n[1]:.93+.3*n[1],w=s>0?.12*s:0,k=s<0?-.06*s:0,q:Col=[col[0]*f*(1+w),col[1]*f,col[2]*f*(1-w)*(1+k)];this.put(a,b,c,n,n,n,q,q,q,0,0,0,pale?PALE:0);return this.end();}
 quad(a:V,b:V,c:V,d:V,col:Col,out?:V,pale=false){this.begin();this.tri(a,b,c,col,out,pale);this.tri(a,c,d,col,out,pale);return this.end();}
 /** A box with its middle at (x, y, z), turned by yaw; no underside unless asked. */
 box(x:number,y:number,z:number,w:number,h:number,d:number,col:Col,yaw=0,o:{under?:boolean;top?:Col;pale?:boolean;ends?:boolean}={}){this.begin();const c=Math.cos(yaw),s=Math.sin(yaw),P=(i:number,j:number,k:number):V=>{const a=i*w/2,b=k*d/2;return [x+a*c+b*s,y+j*h/2,z-a*s+b*c];},m:V=[x,y,z],q=o.pale;
  this.quad(P(-1,1,-1),P(1,1,-1),P(1,1,1),P(-1,1,1),o.top??col,m,q);this.quad(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1),col,m,q);this.quad(P(-1,-1,-1),P(1,-1,-1),P(1,1,-1),P(-1,1,-1),col,m,q);
  if(o.ends!==false){this.quad(P(1,-1,-1),P(1,-1,1),P(1,1,1),P(1,1,-1),col,m,q);this.quad(P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1),col,m,q);}if(o.under)this.quad(P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1),col,m,q);return this.end();}
 /** A stick from a to b, `sides` round, thinner at b by `taper`. */
 stick(a:V,b:V,r:number,col:Col,sides=3,taper=1){this.begin();const d=unit(add(b,a,-1)),e=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),f=cross(d,e),m:V=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],P=(o:V,k:number,q:number)=>add(add(o,e,Math.cos(k/sides*6.2832)*q),f,Math.sin(k/sides*6.2832)*q);
  for(let k=0;k<sides;k++)this.quad(P(a,k,r),P(a,k+1,r),P(b,k+1,r*taper),P(b,k,r*taper),col,m);return this.end();}
 /** Turned on a wheel: rings [radius, y, colour?] from below; round = soft light over the edges. `rib`: every other side in by that share. */
 turn(x:number,z:number,rings:readonly (readonly [number,number,Col?])[],sides:number,col:Col,o:{cap?:Col|false;rib?:number;yaw?:number;sx?:number;sz?:number;pale?:boolean}={}){this.begin();
  const P=(i:number,k:number):V=>{const a=(k/sides)*6.2832+(o.yaw??0),r=rings[i][0]*(o.rib&&k%2?1-o.rib:1);return [x+Math.cos(a)*r*(o.sx??1),rings[i][1],z+Math.sin(a)*r*(o.sz??1)];};
  for(let i=0;i+1<rings.length;i++){const c=rings[i][2]??col,m:V=[x,(rings[i][1]+rings[i+1][1])/2,z];for(let k=0;k<sides;k++){if(rings[i][0]>.001)this.tri(P(i,k),P(i,k+1),P(i+1,k+1),c,m,o.pale);if(rings[i+1][0]>.001)this.tri(P(i,k),P(i+1,k+1),P(i+1,k),c,m,o.pale);}}
  const l=rings.length-1;if(o.cap!==false&&rings[l][0]>.001){const m:V=[x,rings[l][1]-9,z];for(let k=0;k<sides;k++)this.tri([x,rings[l][1],z],P(l,k),P(l,k+1),o.cap??col,m,o.pale);}return this.end();}
 /** A soft ball (fruit, a cabbage's heart): one colour, lit from the sun's side, smooth. */
 ball(x:number,y:number,z:number,rx:number,ry:number,col:Col,sides=6,rows=3,o:{rz?:number;yaw?:number;low?:number}={}){this.begin();if(this.deep===1&&rx<.2)this.shine=2.1;const rz=o.rz??rx,lo=o.low??-1,Q=(i:number,k:number):[V,V,Col]=>{const b=(lo+(1-lo)*i/rows)*1.5708,a=k/sides*6.2832+(o.yaw??0)+(i%2?.5:0)*6.2832/sides,n:V=[Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)],s=.5+.5*(n[0]*SUN[0]+n[1]*SUN[1]+n[2]*SUN[2]);return [[x+n[0]*rx,y+n[1]*ry,z+n[2]*rz],n,dim(col,.62+.44*s)];};
  for(let i=0;i<rows;i++)for(let k=0;k<sides;k++){const A=Q(i,k),B=Q(i,k+1),C=Q(i+1,k),D=Q(i+1,k+1),odd=i%2;/* rows turn by half a side */
   if(i>0||lo>-1){if(odd)this.put(A[0],D[0],B[0],A[1],D[1],B[1],A[2],D[2],B[2]);else this.put(A[0],C[0],B[0],A[1],C[1],B[1],A[2],C[2],B[2]);}
   if(i<rows-1){if(odd)this.put(A[0],C[0],D[0],A[1],C[1],D[1],A[2],C[2],D[2]);else this.put(B[0],C[0],D[0],B[1],C[1],D[1],B[2],C[2],D[2]);}}return this.end();}
 /** A leafy crown: closed, round, a little uneven; the paint draws its leaves. top / low: its two greens. */
 crown(x:number,y:number,z:number,rx:number,ry:number,top:Col,low:Col,seed:number,sides=8,rows=4,o:{rz?:number;low?:number;rough?:number}={}){this.begin();const rz=o.rz??rx,lo=o.low??-1,g=o.rough??.12,Q=(i:number,k:number):[V,V,Col]=>{k%=sides;const pole=i===rows||i===0&&lo===-1,b=(lo+(1-lo)*i/rows)*1.5708,a=(k+(i%2?.5:0))/sides*6.2832+seed,q=1+g*(rnd(seed+i*7.1,pole?0:k)*2-1),n:V=[Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)],s=.5+.5*(n[0]*SUN[0]+n[1]*SUN[1]+n[2]*SUN[2]),e=s*s*(3-2*s),c=mix(low,top,.5+.5*n[1]);
   return [[x+n[0]*rx*q,y+n[1]*ry*q,z+n[2]*rz*q],n,[c[0]*(LS[0]+(LL[0]-LS[0])*e),c[1]*(LS[1]+(LL[1]-LS[1])*e),c[2]*(LS[2]+(LL[2]-LS[2])*e)]];};
  for(let i=0;i<rows;i++)for(let k=0;k<sides;k++){const A=Q(i,k),B=Q(i,k+1),C=Q(i+1,k),D=Q(i+1,k+1),odd=i%2;
   if(i>0||lo>-1){if(odd)this.put(A[0],D[0],B[0],A[1],D[1],B[1],A[2],D[2],B[2],0,0,0,CROWN);else this.put(A[0],C[0],B[0],A[1],C[1],B[1],A[2],C[2],B[2],0,0,0,CROWN);}
   if(i<rows-1){if(odd)this.put(A[0],C[0],D[0],A[1],C[1],D[1],A[2],C[2],D[2],0,0,0,CROWN);else this.put(B[0],C[0],D[0],B[1],C[1],D[1],B[2],C[2],D[2],0,0,0,CROWN);}}return this.end();}
 /** One leaf: from its foot at (x, y, z) along yaw, rising by `rise` radians, `len` long and `wide`, its tip hanging by `droop` of its length. The paint draws its vein. back: both sides are seen. */
 leaf(x:number,y:number,z:number,yaw:number,rise:number,len:number,wide:number,col:Col,o:{droop?:number;back?:boolean;at?:number;tip?:Col;cup?:number}={}){this.begin();const cy=Math.cos(yaw),sy=Math.sin(yaw),ch=Math.cos(rise)*len,sh=Math.sin(rise)*len,q=o.at??.45,w=wide/2,up=(o.cup??.18)*w,foot:V=[x,y,z],mx=ch*q,my=sh*q+(o.droop??.2)*len*.12,L:V=[x+cy*mx-sy*w,y+my+up,z+sy*mx+cy*w],R:V=[x+cy*mx+sy*w,y+my+up,z+sy*mx-cy*w],tip:V=[x+cy*ch,y+sh-(o.droop??.2)*len*.6,z+sy*ch];
  let n:V=unit([-cy*Math.sin(rise)*.8+cy*.25,Math.cos(rise)*.7+.45,-sy*Math.sin(rise)*.8+sy*.25]);const s=.5+.5*(n[0]*SUN[0]+n[1]*SUN[1]+n[2]*SUN[2]),e=s*s*(3-2*s),k=(t:number,b:Col):Col=>[b[0]*(LS[0]+(LL[0]-LS[0])*e)*t,b[1]*(LS[1]+(LL[1]-LS[1])*e)*t,b[2]*(LS[2]+(LL[2]-LS[2])*e)*t],c0=k(.72,col),c1=k(1,col),c2=k(1.08,o.tip??col);
  this.put(foot,L,tip,n,n,n,c0,c1,c2,0,-1,0,LEAF);this.put(foot,tip,R,n,n,n,c0,c2,c1,0,0,1,LEAF);
  if(o.back){n=unit([-n[0]*.6,n[1]*.6,-n[2]*.6]);const d=(c:Col)=>dim(c,.8);this.put(foot,tip,L,n,n,n,d(c0),d(c2),d(c1),0,0,-1,LEAF);this.put(foot,R,tip,n,n,n,d(c0),d(c1),d(c2),0,1,0,LEAF);}return this.end();}
 /** A long leaf in n bends (banana, palm, fern): it rises, arches over by `droop` of its length and folds along its rib. Eight faces, or sixteen seen from both sides. */
 frond(x:number,y:number,z:number,yaw:number,rise:number,len:number,wide:number,col:Col,o:{droop?:number;back?:boolean;tip?:Col;n?:number;fold?:number;full?:number;under?:Col}={}){this.begin();const cy=Math.cos(yaw),sy=Math.sin(yaw),ch=Math.cos(rise)*len,sh=Math.sin(rise)*len,n=o.n??3,d=(o.droop??.5)*len,f=o.fold??.25,full=o.full??.42;
  const at=(t:number,e:number):V=>{const q=t<full?Math.sin(t/full*1.5708)**.8:Math.max(0,Math.cos((t-full)/(1-full)*1.5708))**.75,w=e*wide/2*Math.max(0,q),h=ch*t*(1-.12*t*(o.droop??.5));return [x+cy*h-sy*w,y+sh*t-d*t*t+Math.abs(w)*f,z+sy*h+cy*w];};
  for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,m=(a+b)/2,sl=Math.atan2(sh-2*d*m,ch);for(const e of [-1,1]){const N=unit([-cy*Math.sin(sl)*.75-e*-sy*-f*.6,Math.cos(sl)*.75+.4,-sy*Math.sin(sl)*.75+e*-cy*f*.6]),l=.5+.5*(N[0]*SUN[0]+N[1]*SUN[1]+N[2]*SUN[2]),k=l*l*(3-2*l),C=(t:number,q:number):Col=>{const c=mix(col,o.tip??col,t),g=(.74+.34*t)*(q?1:.9);return [c[0]*(LS[0]+(LL[0]-LS[0])*k)*g,c[1]*(LS[1]+(LL[1]-LS[1])*k)*g,c[2]*(LS[2]+(LL[2]-LS[2])*k)*g];};
    const M0=at(a,0),M1=at(b,0),E0=at(a,e),E1=at(b,e),face=(p:V,q:V,r:V,cp:Col,cq:Col,cr:Col,vp:number,vq:number,vr:number)=>{if(e<0)this.put(p,q,r,N,N,N,cp,cq,cr,vp,vq,vr,LEAF);else this.put(p,r,q,N,N,N,cp,cr,cq,vp,vr,vq,LEAF);
      if(o.back){const B=unit([-N[0]*.5,N[1]*.45,-N[2]*.5]),u=(c:Col):Col=>o.under?mix(dim(c,.6),o.under,.75):dim(c,.72);if(e<0)this.put(p,r,q,B,B,B,u(cp),u(cr),u(cq),vp,vr,vq,LEAF);else this.put(p,q,r,B,B,B,u(cp),u(cq),u(cr),vp,vq,vr,LEAF);}};
    if(i<n-1)face(M0,E1,M1,C(a,0),C(b,1),C(b,0),0,e,0);if(i>0||n===1)face(M0,E0,i<n-1?E1:M1,C(a,0),C(a,1),i<n-1?C(b,1):C(b,0),0,e,i<n-1?e:0);}}return this.end();}
 /** A broad leaf cut into fingers (monstera) or whole (`cut` 0: an elephant's ear), hung at its stalk's end; it looks along yaw, tipped by `tilt` from upright. */
 palmate(x:number,y:number,z:number,yaw:number,tilt:number,size:number,col:Col,o:{cut?:number;tip?:Col;back?:boolean}={}){this.begin();const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt),cut=o.cut??.6,P=(a:number,b:number):V=>{const u=a*size,v=b*size,q=Math.abs(v)*.22+u*u*.12/size;return [x+cy*(u*st-q*ct)-sy*v,y-u*ct-q*st,z+sy*(u*st-q*ct)+cy*v];};
  const N=unit([cy*ct*.8,st*.9+.35,sy*ct*.8]),l=.5+.5*(N[0]*SUN[0]+N[1]*SUN[1]+N[2]*SUN[2]),k=l*l*(3-2*l),C=(b:Col,g:number):Col=>[b[0]*(LS[0]+(LL[0]-LS[0])*k)*g,b[1]*(LS[1]+(LL[1]-LS[1])*k)*g,b[2]*(LS[2]+(LL[2]-LS[2])*k)*g],c0=C(col,.74),c1=C(o.tip??col,1.05),R:readonly (readonly [number,number])[]=[[-.2,.2],[-.06,.46],[.22,.54],[.5,.46],[.74,.3],[1,0]],m=[0,.12,.3,.5,.7,1];
  for(const e of [-1,1])for(let i=0;i<5;i++){const a=R[i],b=R[i+1],g=cut&&i>0&&i<5?.5*cut*.3:0,A=P(a[0]+g,a[1]*(1-.1*(g?1:0))*e),B=P(b[0],b[1]*e),M=P(m[i],0),D=P(m[i+1],0),q=(p:V,r:V,t:V,cp:Col,cr:Col,ct2:Col,vr:number,vt:number)=>{if(e>0)this.put(p,r,t,N,N,N,cp,cr,ct2,0,vr,vt,LEAF);else this.put(p,t,r,N,N,N,cp,ct2,cr,0,vt,vr,LEAF);if(o.back){const n:V=unit([-N[0]*.6,N[1]*.5,-N[2]*.6]),d=(c:Col)=>dim(c,.66);if(e>0)this.put(p,t,r,n,n,n,d(cp),d(ct2),d(cr),0,vt,vr,LEAF);else this.put(p,r,t,n,n,n,d(cp),d(cr),d(ct2),0,vr,vt,LEAF);}};
   q(M,A,B,c0,c1,c1,e,i===4?0:e);if(i<4&&!cut)q(M,B,D,c0,c1,c0,e,0);else if(i<4)q(M,B,P(m[i]+(m[i+1]-m[i])*.55,0),c0,c1,c0,e,0);}return this.end();}
 /** A blade of grass: two faces. */
 blade(x:number,y:number,z:number,yaw:number,h:number,out:number,w:number,col:Col,tip:Col=col){this.begin();const c=Math.cos(yaw),s=Math.sin(yaw),a:V=[x-s*w/2,y,z+c*w/2],b:V=[x+s*w/2,y,z-c*w/2],t:V=[x+c*out,y+h,z+s*out],n:V=[0,1,0],d=dim(col,.55),e=dim(tip,.95);this.put(a,t,b,n,n,n,d,e,d,-1,0,1,LEAF);this.put(a,b,t,n,n,n,d,d,e,-1,1,0,LEAF);return this.end();}
 /** Low green one walks on: an uneven patch with the crown's painted leaves, its middle a little higher. ring: how far it reaches each way (metres). */
 carpet(x:number,y:number,z:number,ring:readonly number[],top:Col,low:Col,seed:number,o:{sx?:number;sz?:number;high?:number}={}){this.begin();const n=ring.length,N:V=[0,1,0],P=(k:number,q:number,h:number):V=>{const a=(k%n)/n*6.2832+seed,r=ring[k%n]*q;return [x+Math.cos(a)*r*(o.sx??1),y+h,z+Math.sin(a)*r*(o.sz??1)];},C=(k:number,e:number):Col=>{const m=mix(low,top,Math.min(1,e*(.55+.75*rnd(seed*3+(k%n),7))));return [m[0]*.82,m[1]*.95,m[2]];},h=o.high??.035,M=C(0,1);
  for(let k=0;k<n;k++){const a=P(k,.66,h),b=P(k+1,.66,h),c=P(k,1,0),d=P(k+1,1,0),A=C(k,1),B=C(k+1,1),E=C(k,.25),F=C(k+1,.25);this.put([x,y+h*1.2,z],b,a,N,N,N,M,B,A,0,0,0,0);this.put(a,b,c,N,N,N,A,B,E,0,0,0,0);this.put(b,d,c,N,N,N,B,F,E,0,0,0,0);}return this.end();}
 /** Leaves in a rope: a tube through the points, thick and thin, with the crown's painted leaves (a climber, a garland). */
 garland(way:readonly V[],r:number,top:Col,low:Col,seed:number,sides=6){this.begin();const R=way.map((c,i):[V,V,Col][]=>{const a=way[Math.max(0,i-1)],b=way[Math.min(way.length-1,i+1)],d=unit(add(b,a,-1)),e=unit(cross(d,Math.abs(d[1])>.8?[0,0,1]:[0,1,0])),f=cross(e,d),end=i===0||i===way.length-1;return Array.from({length:sides},(_,k)=>{const t=(k+(i%2?.5:0))/sides*6.2832,n=unit(add([e[0]*Math.cos(t),e[1]*Math.cos(t),e[2]*Math.cos(t)],f,Math.sin(t))),q=r*(end?.35:.72+.6*rnd(seed+i,k)),l=.5+.5*(n[0]*SUN[0]+n[1]*SUN[1]+n[2]*SUN[2]),g=l*l*(3-2*l),m=mix(low,top,.5+.5*n[1]);return [add(c,n,q),n,[m[0]*(LS[0]+(LL[0]-LS[0])*g),m[1]*(LS[1]+(LL[1]-LS[1])*g),m[2]*(LS[2]+(LL[2]-LS[2])*g)]];});});
  for(let i=0;i+1<R.length;i++)for(let k=0;k<sides;k++){const A=R[i][k],B=R[i][(k+1)%sides],C=R[i+1][k],D=R[i+1][(k+1)%sides],t=(a:[V,V,Col],b:[V,V,Col],c:[V,V,Col])=>{const n=cross(add(b[0],a[0],-1),add(c[0],a[0],-1)),q=n[0]*a[1][0]+n[1]*a[1][1]+n[2]*a[1][2]>0;if(!q)[b,c]=[c,b];this.put(a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2],0,0,0,CROWN);};if(i%2){t(A,B,D);t(A,D,C);}else{t(A,B,C);t(B,D,C);}}return this.end();}
 /** A strap or a stalk of grass that bends over: foot, a knee, a tip. Both sides. */
 strap(x:number,y:number,z:number,yaw:number,h:number,out:number,w:number,col:Col,tip:Col=col){this.begin();const c=Math.cos(yaw),s=Math.sin(yaw),px=-s*w/2,pz=c*w/2,a:V=[x+px,y,z+pz],b:V=[x-px,y,z-pz],k1:V=[x+c*out*.4+px,y+h*.8,z+s*out*.4+pz],k2:V=[x+c*out*.4-px,y+h*.8,z+s*out*.4-pz],t:V=[x+c*out,y+h*.86,z+s*out],n:V=unit([-c*.3,.9,-s*.3]),e=.5+.5*(n[0]*SUN[0]+n[1]*SUN[1]+n[2]*SUN[2]),q=(v:Col,f:number):Col=>[v[0]*f*(.6+.45*e),v[1]*f*(.75+.35*e),v[2]*f],d=q(col,.6),m=q(col,1),z2=q(tip,1.1);
  this.put(a,k1,k2,n,n,n,d,m,m,-1,-1,1,LEAF);this.put(a,k2,b,n,n,n,d,m,d,-1,1,1,LEAF);this.put(k1,t,k2,n,n,n,m,z2,m,-1,0,1,LEAF);
  const r:V=unit([c*.5,.6,s*.5]);this.put(a,k2,k1,r,r,r,d,m,m,-1,1,-1,LEAF);this.put(a,b,k2,r,r,r,d,d,m,-1,1,1,LEAF);this.put(k1,k2,t,r,r,r,m,m,z2,-1,1,0,LEAF);return this.end();}
 /** A flower from a few steps away: one patch of colour that looks up and out (`face`). */
 dab(x:number,y:number,z:number,r:number,col:Col,face=0){const e=mix(col,[1,1,1],.16),m:V=[x,y+r*.1,z],t=Math.sin(face)*.35;this.begin();for(let k=0;k<3;k++){const a=face*2.7+k*2.0944,p=(q:number,o:number):V=>[x+Math.cos(a+o)*r*q,y+r*(.16-t*Math.cos(a+o)*q),z+Math.sin(a+o)*r*q],u=p(1.12,-.62),v=p(1.12,.62),N:V=[0,1,0];this.put(m,v,u,N,N,N,mix(col,[.3,.1,.05],.25),e,col);}return this.end();}
 /** A flower open to the sky (or to `yaw`, upright): petals round an eye. */
 bloom(x:number,y:number,z:number,r:number,col:Col,eye:Col,petals=5,face?:number,tilt=.5){{/* the island's sun bleaches bright petals */const h=Math.max(...col),l=Math.min(...col);if(h>.05&&(h-l)/h>.35)col=[col[0]*.86,col[1]*.8,col[2]*.86];}this.begin();if(this.deep===1)this.shine=2.1;const up=face===undefined,n:V=up?[0,1,0]:unit([Math.cos(face),tilt,Math.sin(face)]);this.blooms.push([x+n[0]*.04,y+n[1]*.04,z+n[2]*.04,r]);/* the eye stands 4 cm over the petals' foot: what sits there sits on it, not in the petals */this.bloomPlot.push(this.k);const e=unit(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])),f=cross(n,e),m:V=add([x,y,z],n,-1),P=(a:number,q:number,h=0)=>add(add(add([x,y,z],e,Math.cos(a)*q),f,Math.sin(a)*q),n,h);
  for(let k=0;k<petals;k++){const a=k/petals*6.2832,d=3.1416/petals;this.tri(P(a,0,-.01),P(a-d*.8,r,.02),P(a+d*.8,r*(.92),.02),k%2?col:dim(col,.9),m);}
  for(let k=0;k<2;k++)this.tri(P(k*3.1416,r*.36,.04),P(k*3.1416+1.5708,r*.36,.04),P(k*3.1416+3.1416,r*.36,.04),eye,m);return this.end();}
}
