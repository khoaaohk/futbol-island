/**
 * Roof life (Dec 28 2026, the owner's town list: "empty roofs"). Players fly, so a roof is looked at all the time, and most of them
 * were one blank sheet of clay. Comic look only. Every roof here gets one clear idea, most of them a football one:
 *   - painted ground: small courts, passing squares with their numbers, rondo rings, a pass-and-move board on the school, landing
 *     rings to come down in, a pressure dial on the ball workshop (check the ball before you play);
 *   - things that belong on a roof: ball cages, benches, goals, planters, tables, air units, vents, hatches, skylights, washing lines;
 *   - one mural, on the blank side of the Rooftop Knockout stairs: look up before the pass.
 * How it is drawn: one mesh a roof (plus its bushes, plus a near-only one for thin things), painted by vertex tint, so all of it joins
 * the chunk's shared paint batch: no material, no texture, no lettering atlas, no light, no draw call of its own.
 * Paint lies 3 / 5 / 7 cm over the deck (no two faces in one plane). Whatever stands up is a solid in the roof list (`rails`: the list the
 * museum's parapet blade uses) with the size that is drawn: walkers and balls stop at it, a landing from the sky is moved beside it.
 * Kept free: the school's stair landings and the lane along them, the roof ramps' run (paint only), the zipline deck, the machines and
 * the middle of the roofs where a hidden ball lies.
 */
import type * as T from 'three';
import {ACCENTS,Fac,FACADE,step} from './comicFacades';
import {COMIC_PAINT as K,KitBuilder,football,rnd} from './comicProps';
import {leafMound} from './comicPlants';

type V=[number,number,number];
type P2=readonly [number,number];
export type RoofRail={x:number;z:number;w:number;d:number;floor:number;top:number;noLanding?:boolean};
export type RoofLifeTools={put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;rails:RoofRail[]};
const PI=Math.PI,Y1=.03,Y2=.05,Y3=.07;
/** The fittings' paints: pale metal, its dark step, the frames of cages and nets (a warm grey, never black against the pale town). */
const M={metal:'#c4cbcf',metalD:'#98a3aa',fan:'#6f7d86',frame:'#5f6f7a',glass:'#8fb4c2',glassL:'#b6d3da',line:K.white,wood:K.wood,woodD:K.woodD};

/** One roof: a pen in its own frame (origin = the middle of the set, y 0 = the deck, `turn`: a quarter turn, its x runs along the world's z). */
class RoofPen{
 readonly f=new Fac();private b=new KitBuilder();private bushes=0;private far:[number,number]=[1,0];
 constructor(readonly x:number,readonly y:number,readonly z:number,private readonly rails:RoofRail[],readonly turn=false){if(turn)this.far=[0,1];this.f.at(0,0,0,...this.far);}
 private W(x:number,z:number):P2{const [u,v]=this.far;return [x*u-z*v,x*v+z*u];}
 /** What stands here is solid: the box that is drawn. */
 solid(x:number,z:number,w:number,d:number,h:number){const [X,Z]=this.W(x,z);this.rails.push({x:+(this.x+X).toFixed(3),z:+(this.z+Z).toFixed(3),w:this.turn?d:w,d:this.turn?w:d,floor:this.y,top:+(this.y+h).toFixed(3),noLanding:true});return this;}
 // ---- paint on the deck (all faces up)
 flat(x0:number,x1:number,z0:number,z1:number,c:string,y=Y1){this.f.q([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],c);return this;}
 line(ax:number,az:number,bx:number,bz:number,w:number,c:string,y=Y2){const l=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/l*w/2,nz=(bx-ax)/l*w/2;this.f.q([ax+nx,y,az+nz],[bx+nx,y,bz+nz],[bx-nx,y,bz-nz],[ax-nx,y,az-nz],c);return this;}
 frame(x0:number,x1:number,z0:number,z1:number,w:number,c:string,y=Y2){return this.flat(x0,x1,z0,z0+w,c,y).flat(x0,x1,z1-w,z1,c,y).flat(x0,x0+w,z0+w,z1-w,c,y).flat(x1-w,x1,z0+w,z1-w,c,y);}
 disc(x:number,z:number,r:number,c:string,y=Y2,n=16){this.poly(Array.from({length:n},(_,i)=>[x+Math.cos(i/n*2*PI)*r,z+Math.sin(i/n*2*PI)*r] as P2),c,y);return this;}
 ring(x:number,z:number,r0:number,r1:number,c:string,y=Y2,n=24,a0=0,a1=2*PI){for(let i=0;i<n;i++){const p=a0+(a1-a0)*i/n,q=a0+(a1-a0)*(i+1)/n;this.f.q([x+Math.cos(q)*r1,y,z+Math.sin(q)*r1],[x+Math.cos(p)*r1,y,z+Math.sin(p)*r1],[x+Math.cos(p)*r0,y,z+Math.sin(p)*r0],[x+Math.cos(q)*r0,y,z+Math.sin(q)*r0],c);}return this;}
 /** A convex shape, its corners in either order. */
 poly(p:readonly P2[],c:string,y=Y2){let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}
  for(let i=1;i<p.length-1;i++){const s=a<0?[p[i],p[i+1]]:[p[i+1],p[i]];this.f.t3([p[0][0],y,p[0][1]],[s[0][0],y,s[0][1]],[s[1][0],y,s[1][1]],c);}return this;}
 /** A painted arrow through the points; `dash`: a run without the ball (dashes), else a pass. */
 arrow(p:readonly P2[],w:number,c:string,dash=false,y=Y2){const n=p.length-1,h=w*2.6,[ex,ez]=p[n],[sx,sz]=p[n-1],L=Math.hypot(ex-sx,ez-sz),ux=(ex-sx)/L,uz=(ez-sz)/L;
  for(let i=0;i<n;i++){const a=p[i],e=i===n-1?[ex-ux*h*.9,ez-uz*h*.9] as P2:p[i+1],l=Math.hypot(e[0]-a[0],e[1]-a[1]);if(!dash){this.line(a[0],a[1],e[0],e[1],w,c,y);if(i<n-1)this.disc(e[0],e[1],w/2,c,y,8);continue;}
   const k=Math.max(1,Math.round(l/(w*3.4)));for(let j=0;j<k;j++){const u=j/k,v=(j+.6)/k;this.line(a[0]+(e[0]-a[0])*u,a[1]+(e[1]-a[1])*u,a[0]+(e[0]-a[0])*v,a[1]+(e[1]-a[1])*v,w,c,y);}}
  return this.poly([[ex,ez],[ex-ux*h-uz*w*1.25,ez-uz*h+ux*w*1.25],[ex-ux*h+uz*w*1.25,ez-uz*h-ux*w*1.25]],c,y);}
 /** A block number `s` tall, read from the south (or, on a turned roof, from the east). */
 num(t:string,x:number,z:number,s:number,c:string,y=Y3){const u=s/5,w=(t.length*4-1)*u;[...t].forEach((ch,i)=>{for(const [x0,y0,x1,y1] of DIGIT[ch]??[])this.flat(x-w/2+(i*4+x0)*u,x-w/2+(i*4+x1)*u,z+(2.5-y1)*u,z+(2.5-y0)*u,c,y);});return this;}
 // ---- things
 box(x:number,z:number,w:number,d:number,y0:number,y1:number,c:string,top=c){this.f.bx(x-w/2,x+w/2,y0,y1,z-d/2,z+d/2,c,{nb:true,back:true,top});return this;}
 bush(x:number,z:number,r:number,h:number,y:number,seed:number){const [X,Z]=this.W(x,z);leafMound(this.b,X,y+h*.25,Z,r,h/r*.8,seed,y);this.bushes++;return this;}
 /** A bench: two seat boards on two feet, along x. */
 bench(x:number,z:number,len=2,c:string=M.wood){for(const s of [-1,1])this.box(x,z+s*.13,len,.22,.4,.46,c).box(x+s*(len/2-.25),z,.1,.42,0,.4,M.frame);return this.solid(x,z,len,.5,.46);}
 /** A bench along z. */
 benchZ(x:number,z:number,len=2,c:string=M.wood){for(const s of [-1,1])this.box(x+s*.13,z,.22,len,.4,.46,c).box(x,z+s*(len/2-.25),.42,.1,0,.4,M.frame);return this.solid(x,z,.5,len,.46);}
 /** A planter box: bushes, and low cushions of flowers between them. */
 planter(x:number,z:number,w:number,d:number,c:string,seed:number,h=.46){this.box(x,z,w,d,0,h,c,K.soil);const long=w>=d,l=long?w:d,s=long?d:w,n=Math.max(1,Math.round(l/.95)),bloom=[K.coral,K.yellow,K.white,K.pink];
  for(let i=0;i<n;i++){const u=-l/2+(i+.5)*l/n,px=long?x+u:x,pz=long?z:z+u;if(rnd(seed,i)<.34&&n>1)this.f.cyl(px,pz,s*.36,s*.22,h-.02,h+.2,6,bloom[Math.floor(rnd(seed,i+9)*4)],bloom[Math.floor(rnd(seed,i+9)*4)]);else this.bush(px,pz,s*(.46+.12*rnd(seed,i+4)),.55+.3*rnd(seed,i+6),h-.02,seed+i*3.7);}
  return this.solid(x,z,w,d,h+.3);}
 /** A ball cage: a slatted box of footballs. */
 cage(x:number,z:number,c:string,seed:number,w=1.5,d=.95){const h=.62;this.box(x,z,w,d,0,.1,M.frame,FACADE.glass);for(const s of [-1,1])for(const y of [.2,.46])this.box(x,z+s*(d/2-.03),w,.06,y,y+.16,c).box(x+s*(w/2-.03),z,.06,d-.12,y,y+.16,c);
  for(const sx of [-1,1])for(const sz of [-1,1])this.box(x+sx*(w/2-.05),z+sz*(d/2-.05),.1,.1,0,h+.24,M.frame);
  for(let i=0;i<8;i++){const top=i>5;this.ball(x+(top?(i-6.5)*.46:((i%3)-1)*.42)+(rnd(seed,i)-.5)*.08,(top?h+.2:h-.02),z+(top?0:(i<3?-.2:.2)),.19,seed+i);}
  return this.solid(x,z,w,d,h+.24);}
 /** A loose football on the deck (80 triangles: people walk up to it). */
 play(x:number,z:number,seed:number){const [X,Z]=this.W(x,z);this.b.kit(football(.17),X,.2,Z,rnd(seed,1)*6);this.bushes++;return this;}
 /** A football in a cage: white with a few dark faces (20 triangles). */
 ball(x:number,y:number,z:number,r:number,seed:number){const g=(1+Math.sqrt(5))/2,k=r/Math.hypot(1,g),a=rnd(seed,1)*PI,ca=Math.cos(a),sa=Math.sin(a),e=(n:number)=>Math.sign(n)*(Math.abs(n)>1?g:1)*k,v=ICO_V.map(([i,j,l])=>{const X=e(i),Y=e(j),Z=e(l);return [x+X*ca-Z*sa,y+Y,z+X*sa+Z*ca] as V;});
  ICO_F.forEach(([p,q,s],i)=>this.f.to(v[p],v[q],v[s],i%4===1?FACADE.glass:K.white,[x,y,z]));return this;}
 /** A small goal on the line z = `z`, its mouth toward `s` (+1: +z). Posts, bar, back frame; the net's cords near only; you can walk in. */
 goal(x:number,z:number,s:1|-1,w=2.2,h=1.1,d=.75){const b=z-s*d,f=this.f;f.L('mid');for(const e of [-1,1]){f.beam([x+e*w/2,0,z],[x+e*w/2,h,z],.06,K.white).beam([x+e*w/2,h,z],[x+e*w/2,.05,b],.035,M.metal);this.solid(x+e*w/2,(z+b)/2,.14,d,h);}
  f.beam([x-w/2-.05,h,z],[x+w/2+.05,h,z],.06,K.white).beam([x-w/2,.05,b],[x+w/2,.05,b],.035,M.metal);
  f.L('fine');for(let i=1;i<6;i++){const X=x-w/2+w*i/6;f.beam([X,h,z],[X,.06,b],.012,K.white);}for(let i=1;i<4;i++){const u=i/4;f.beam([x-w/2,h*(1-u)+.05*u,z-s*d*u],[x+w/2,h*(1-u)+.05*u,z-s*d*u],.012,K.white);}f.L('mid');return this.solid(x,b,w,.14,.7);}
 /** An air unit: a pale box, its fan on top, a grille on the front. */
 air(x:number,z:number,w=1.25,d=.85,h=.85){this.box(x,z,w-.16,d-.12,0,.12,M.metalD).box(x,z,w,d,.12,h,M.metal);this.disc(x,z,Math.min(w,d)*.36,M.fan,h+.012,10).disc(x,z,.09,M.metal,h+.024,6);this.f.pl(x-w*.38,x+w*.38,.26,h-.14,z+d/2+.012,M.metalD);return this.solid(x,z,w,d,h);}
 vent(x:number,z:number,h=.55){this.f.cyl(x,z,.15,.15,0,h-.16,6,M.metal).cyl(x,z,.28,.04,h-.16,h,6,M.metalD);return this;}
 hatch(x:number,z:number,c:string){this.box(x,z,1.15,1.15,0,.24,M.metalD).box(x,z,1.25,1.25,.24,.32,c,step(c,.18)).box(x+.35,z,.08,.4,.32,.38,M.frame);return this.solid(x,z,1.25,1.25,.38);}
 /** A roof light: a low curb and two panes (they carry the sky, no lamp). */
 light(x:number,z:number,w=1.6,d=1.1){const y0=.16,y1=.46,a=w/2,b=d/2;this.box(x,z,w+.16,d+.16,0,y0,TRIM);const f=this.f;f.q([x-a,y0,z+b],[x+a,y0,z+b],[x+a,y1,z],[x-a,y1,z],M.glassL).q([x+a,y0,z-b],[x-a,y0,z-b],[x-a,y1,z],[x+a,y1,z],M.glass).t3([x+a,y0,z+b],[x+a,y0,z-b],[x+a,y1,z],TRIM).t3([x-a,y0,z-b],[x-a,y0,z+b],[x-a,y1,z],TRIM);return this.solid(x,z,w+.16,d+.16,y1);}
 /** A table with stools and a sun umbrella in two colours. */
 table(x:number,z:number,c:string,seed:number,shade=true){const f=this.f;f.cyl(x,z,.09,.07,0,.68,6,M.frame).cyl(x,z,.5,.5,.68,.74,10,K.woodL,K.cream);for(let i=0;i<3;i++){const a=rnd(seed,1)*6+i*2.1;f.cyl(x+Math.cos(a)*.86,z+Math.sin(a)*.86,.17,.2,0,.44,6,i%2?K.woodD:c,K.woodL);}
  if(shade){const n=8,r=1.35,y=1.95,t=2.5;f.beam([x,.7,z],[x,t+.12,z],.035,K.woodL);for(let i=0;i<n;i++){const p=(i+.5)/n*2*PI,q=(i+1.5)/n*2*PI,A:V=[x+Math.cos(p)*r,y,z+Math.sin(p)*r],B:V=[x+Math.cos(q)*r,y,z+Math.sin(q)*r],k=i%2?K.white:c;f.t3([x,t,z],B,A,k).t3([x,t-.05,z],A,B,step(k,-.22)).q2(B,A,[A[0],y-.16,A[2]],[B[0],y-.16,B[2]],k);}}
  return this.solid(x,z,.9,.9,shade?2.4:.74);}
 /** Shirts on a line between two posts, along x. */
 wash(x:number,z:number,len:number,cols:readonly string[],seed:number){const f=this.f,h=1.95;for(const s of [-1,1]){f.beam([x+s*len/2,0,z],[x+s*len/2,h,z],.05,M.woodD);this.solid(x+s*len/2,z,.2,.2,h);}f.beam([x-len/2,h-.06,z],[x+len/2,h-.06,z],.018,K.rope);const n=Math.max(3,Math.floor(len/.8));
  for(let i=0;i<n;i++){const X=x-len/2+(i+.5)*len/n,t=h-.08,c=cols[i%cols.length],o=(rnd(seed,i)-.5)*.1;f.q2([X-.24,t-.78,z+o],[X+.24,t-.78,z+o],[X+.24,t,z],[X-.24,t,z],c).t2([X-.24,t,z],[X-.45,t-.27,z+o*.3],[X-.24,t-.34,z+o*.4],c).t2([X+.24,t,z],[X+.24,t-.34,z+o*.4],[X+.45,t-.27,z+o*.3],c);}return this;}
 /** Timber boards laid on the deck. */
 boards(x0:number,x1:number,z0:number,z1:number){const n=Math.max(2,Math.round((z1-z0)/.7));for(let i=0;i<n;i++)this.flat(x0,x1,z0+(z1-z0)*i/n,z0+(z1-z0)*(i+1)/n,i%2?'#c49a6a':'#d1aa7c');return this;}
 // ---- painted ground
 /** A small court, its length along z: two tones, border, halfway line, circle, goal areas. */
 court(x:number,z:number,w:number,l:number,c:string,lw=.13){const a=w/2,b=l/2,g=Math.min(w*.3,2.1),k=Math.min(l*.14,1.7),r=Math.min(w*.2,1.5),t=step(c,.16);this.flat(x-a-.35,x+a+.35,z-b-.35,z+b+.35,step(c,-.14),Y1-.012).flat(x-a,x+a,z-b,z+b,c);
  for(const s of [-1,1])this.flat(x-g,x+g,Math.min(z+s*b,z+s*(b-k)),Math.max(z+s*b,z+s*(b-k)),t,Y1+.01).line(x-g,z+s*(b-k),x+g,z+s*(b-k),lw,M.line).line(x-g,z+s*b,x-g,z+s*(b-k),lw,M.line).line(x+g,z+s*b,x+g,z+s*(b-k),lw,M.line);
  this.frame(x-a,x+a,z-b,z+b,lw,M.line).line(x-a,z,x+a,z,lw,M.line).ring(x,z,r-lw,r,M.line,Y2+.008,16);return this.disc(x,z,lw*1.1,M.line,Y2+.008,6);}
 done(t:RoofLifeTools){const put=(k:{geometry:T.BufferGeometry;tint:Float32Array}|null,near=false)=>{if(!k)return;const m=t.put(k.geometry,'#ffffff',this.x,this.y,this.z);m.userData.vertexTint=k.tint;m.userData.skipRoofObstacle=true;if(near)m.userData.lampNear=[this.x,this.y+.5,this.z];};
  const tris=this.f.mid.tris+this.f.fine.tris;put(this.f.mid.done());put(this.f.fine.done(),true);if(!this.bushes)return tris;const k=this.b.done();put(k);return tris+k.triangles;}
}
const TRIM='#e9e2d2';
const DIGIT:Record<string,readonly (readonly [number,number,number,number])[]>={0:[[0,0,1,5],[2,0,3,5],[1,4,2,5],[1,0,2,1]],1:[[1,0,2,5],[.3,3.5,1,4.5]],2:[[0,4,3,5],[2,3,3,4],[0,2,3,3],[0,1,1,2],[0,0,3,1]],3:[[0,4,3,5],[2,3,3,4],[.6,2,3,3],[2,1,3,2],[0,0,3,1]],
 4:[[0,2,1,5],[2,0,3,5],[1,2,2,3]],7:[[0,4,3,5],[2,0,3,4]],9:[[0,2,1,5],[2,0,3,5],[1,4,2,5],[1,2,2,3]]};
/** An icosahedron: corners as (0, ±1, ±g) and its turns, 1 = one unit, 2 = the long side. */
const ICO_V:readonly (readonly [number,number,number])[]=[[-1,2,0],[1,2,0],[-1,-2,0],[1,-2,0],[0,-1,2],[0,1,2],[0,-1,-2],[0,1,-2],[2,0,-1],[2,0,1],[-2,0,-1],[-2,0,1]];
const ICO_F:readonly (readonly [number,number,number])[]=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];

// ------------------------------------------------------------------------------------------------------------ sets for the street roofs
/** What a street roof can hold, drawn to fit a free stretch w x d (its length along z; the table below turns it where the roof runs along x). */
const SETS={
 pitch(p:RoofPen,w:number,d:number,c:string,s:number){const a=Math.min(w-1.3,6.4),l=Math.min(d-1.9,11.5);p.court(0,0,a,l,c).goal(0,-l/2,1,Math.min(2.2,a*.42)).goal(0,l/2,-1,Math.min(2.2,a*.42));p.play(rnd(s,2)*1.2-.6,rnd(s,3)*1.6-.8,s);},
 futnet(p:RoofPen,w:number,d:number,c:string,s:number){const a=Math.min(w-.9,4.6),l=Math.min(d-1.2,8.8);p.flat(-a/2-.3,a/2+.3,-l/2-.3,l/2+.3,step(c,-.14),Y1-.012).flat(-a/2,a/2,-l/2,l/2,c).frame(-a/2,a/2,-l/2,l/2,.12,M.line);for(const e of [-1,1]){p.line(-a/2,e*l*.26,a/2,e*l*.26,.12,M.line);p.f.beam([e*(a/2+.12),0,0],[e*(a/2+.12),1.1,0],.05,M.frame);}
  p.f.q2([-a/2-.12,.96,0],[a/2+.12,.96,0],[a/2+.12,1.08,0],[-a/2-.12,1.08,0],K.white);p.f.L('fine');for(let i=1;i<10;i++){const X=-a/2-.12+(a+.24)*i/10;p.f.beam([X,.3,0],[X,.96,0],.01,K.cream);}for(const y of [.3,.52,.74])p.f.beam([-a/2-.12,y,0],[a/2+.12,y,0],.01,K.cream);p.f.L('mid');p.solid(0,0,a+.34,.16,1.08).play(a*.2,l*.2,s);if(w>a+1.7)p.benchZ(w/2-.4,0);},
 rondo(p:RoofPen,w:number,d:number,c:string,s:number){const r=Math.min(w,d)/2-.7;p.disc(0,0,r,c,Y1,24).ring(0,0,r-.16,r,M.line).disc(0,0,r*.34,step(c,.18),Y2,14);for(let i=0;i<5;i++){const a=i/5*2*PI+.3;p.disc(Math.cos(a)*(r-.08),Math.sin(a)*(r-.08),.34,K.yellow,Y3,8);}p.disc(-r*.16,r*.1,.26,K.coral,Y3,8).play(r*.12,-r*.08,s);},
 /** Passing squares: four numbered boxes, the pass goes 1, 2, 3, 4. */
 squares(p:RoofPen,w:number,d:number,c:string){const a=Math.min(w-.8,d-.8,6.4)/2;for(let i=0;i<4;i++){const x=i===1||i===2?0:-a,z=i>1?-a:0;p.flat(x,x+a,z,z+a,i%2?step(c,.2):c).num(String([4,1,2,3][(i+1)%4]),x+a/2,z+a/2,a*.42,M.line);}p.frame(-a,a,-a,a,.12,M.line).line(-a,0,a,0,.12,M.line).line(0,-a,0,a,.12,M.line);},
 /** Feet: an agility ladder and a slalom of painted spots beside it. */
 ladder(p:RoofPen,w:number,d:number,c:string,s:number){const l=Math.min(d-1.6,7.2),n=Math.round(l/.62),x=w>3.3?-w*.2:0;p.flat(x-.62,x+.62,-l/2-.2,l/2+.2,c);for(const e of [-1,1])p.line(x+e*.42,-l/2,x+e*.42,l/2,.09,M.line);for(let i=0;i<=n;i++)p.line(x-.42,-l/2+l*i/n,x+.42,-l/2+l*i/n,.09,M.line);
  if(w>3.3){for(let i=0;i<6;i++)p.disc(w*.2+(i%2?.42:-.42),-l/2+.4+i*(l-.8)/5,.24,i%2?K.yellow:K.coral,Y2,8);p.play(w*.2,l/2,s);}},
 /** Rings to come down in from the sky, or to drop a long pass into. */
 rings(p:RoofPen,w:number,d:number,c:string){const r=Math.min(w,d)/2-.5;p.disc(0,0,r,c,Y1,26).ring(0,0,r-.16,r,M.line).disc(0,0,r*.66,K.cream,Y2,22).disc(0,0,r*.36,K.coral,Y3,16).disc(0,0,r*.1,K.white,Y3+.02,8);},
 /** Where to aim: a goal seen from the front, its four corners marked, the ball on its way to one. */
 aim(p:RoofPen,w:number,d:number,c:string){const a=Math.min(w-1.6,9.6)/2,h=a*.72,z=-Math.min(d/2-.9,h+.9),t=step(c,.3);p.flat(-a,a,z,z+h,c);for(let i=1;i<9;i++)p.line(-a+a*i/4.5,z,-a+a*i/4.5,z+h,.06,t);for(let i=1;i<4;i++)p.line(-a,z+h*i/4,a,z+h*i/4,.06,t,Y2+.004);
  for(const e of [-1,1])for(const [y,k] of [[z+.75,K.yellow],[z+h-.7,K.coral]] as const)p.disc(e*(a-.75),y,.52,k,Y3,12);p.flat(-a-.24,a+.24,z-.24,z,M.line,Y3+.02);for(const e of [-1,1])p.flat(Math.min(e*a,e*(a+.24)),Math.max(e*a,e*(a+.24)),z,z+h,M.line,Y3+.02);
  const bz=Math.min(d/2-1.1,z+h+3.6);p.arrow([[-.35,bz-.7],[a-1.35,z+1.35]],.2,M.line,true,Y3+.03);roundel(p,-.6,bz,.62,FACADE.glass);},
 ball(p:RoofPen,w:number,d:number,c:string){roundel(p,0,0,Math.min(w,d)/2-1,c);},
 terrace(p:RoofPen,w:number,d:number,c:string,s:number){const a=w/2-.25,b=d/2-.25;p.boards(-a,a,-b,b);p.planter(0,-b+.35,Math.min(2*a-.4,5.4),.62,K.woodD,s);p.table(-a+1.15,b-1.25,c,s);if(d>7)p.table(a-1.2,b-(w<4.6?4.6:2.6),c,s+5,d>9);else if(w>5)p.bench(a-1.3,b-.45,1.8);if(d>6&&w>4.6)p.planter(a-.35,-.2,.6,Math.min(2.6,b),K.woodD,s+3);},
 garden(p:RoofPen,w:number,d:number,c:string,s:number){const a=w/2-.35,b=d/2-.35,n=d>9?4:d>6?3:2;p.flat(-a,a,-b,b,'#d9cbb0');for(let i=0;i<n;i++){const z=-b+.55+i*(2*b-1.1)/(n-1),e=i%2?1:-1;p.planter(e*(a-(w>4.4?1.35:.95)),z,w>4.4?2.6:1.8,.85,[K.woodD,c][i%2],s+i*7);}p.benchZ(-a+.35,d>9?-b+2.3:0,1.7);},
 plant(p:RoofPen,w:number,d:number,c:string,s:number){const l=d/2-.7;p.air(0,-l+.2).vent(.5,-l+1.55).hatch(w>3.6?-w/4:0,-l+3.1,c);p.box(-w*.2,-l+1.4,.3,1.7,.08,.36,M.metal).solid(-w*.2,-l+1.4,.3,1.7,.36);if(d>9)p.light(0,l-.6,Math.min(1.6,w-1.4),1.1);void s;},
 store(p:RoofPen,w:number,d:number,c:string,s:number){const l=d/2-.7;p.boards(-w/2+.4,w/2-.4,-l-.2,-l+3.4).cage(-.3,-l+.35,c,s).cage(.2,-l+1.7,K.wood,s+4);p.air(0,l-.1);for(let i=0;i<4;i++)p.f.cyl(w*.22,-l+3+i*.02,.17,.05,i*.09,.3+i*.09,6,i%2?K.white:K.orange,K.orange);},
 drying(p:RoofPen,w:number,d:number,c:string,s:number){for(let i=0;i<Math.max(1,Math.floor(d/4.6));i++)p.wash(0,-d/2+1.6+i*2.3,w-1.1,i%2?[K.cream,c,K.cream]:[c,K.white,c],s+i);p.hatch(0,d/2-1.1,c);},
 lights(p:RoofPen,w:number,d:number){const n=Math.max(1,Math.floor(d/3.4));for(let i=0;i<n;i++)p.light(0,(i-(n-1)/2)*3,Math.min(1.7,w-1.3),1.2);},
 /** A corner kick: a goal line with its flag at each end, the ball on the arc, its curve in to the far post. */
 corner(p:RoofPen,w:number,d:number,c:string,s:number){const a=w/2-.35,b=Math.min(d/2-.6,4.6),x=-a+.62,g='#5f9d5c',h=1.15,m=1.05,f=p.f;p.flat(-a-.12,a+.12,-b-.42,b+.42,step(c,-.08),Y1-.012).flat(-a,a,-b-.3,b+.3,g);for(let i=1;i<8;i+=2)p.flat(-a,a,-b-.3+i*(2*b+.6)/8,-b-.3+(i+1)*(2*b+.6)/8,step(g,.14),Y1+.008);
  p.line(x,-b-.05,x,b+.05,.1,M.line).line(x,-1.9,x+1.05,-1.9,.09,M.line).line(x,1.9,x+1.05,1.9,.09,M.line).line(x+1.05,-1.95,x+1.05,1.95,.09,M.line);
  for(const e of [-1,1]){p.line(x,e*b,a,e*b,.1,M.line).ring(x,e*b,.82,.92,M.line,Y2+.006,8,e>0?-PI/2:0,e>0?0:PI/2);// the flag: chequered, both ways
   f.beam([x,0,e*b],[x,1.62,e*b],.032,K.white);for(let i=0;i<4;i++){const u=x+.03+(i%2)*.3,v=1.58-(i>>1)*.22;f.q2([u,v-.22,e*b],[u+.3,v-.22,e*b],[u+.3,v,e*b],[u,v,e*b],i===0||i===3?K.yellow:K.coral);}p.solid(x,e*b,.2,.2,1.62);
   f.beam([x,0,e*m],[x,h,e*m],.055,K.white).beam([x,h,e*m],[x-.55,.05,e*m],.032,M.metal);p.solid(x-.28,e*m,.56,.14,h);}
  f.beam([x,h,-m-.05],[x,h,m+.05],.055,K.white).beam([x-.55,.05,-m],[x-.55,.05,m],.032,M.metal);p.solid(x-.55,0,.14,2*m,.6);f.L('fine');for(let i=1;i<6;i++){const z=-m+2*m*i/6;f.beam([x,h,z],[x-.55,.06,z],.011,K.white);}for(let i=1;i<4;i++){const u=i/4;f.beam([x-.55*u,h*(1-u)+.05*u,-m],[x-.55*u,h*(1-u)+.05*u,m],.011,K.white);}f.L('mid');
  p.play(x+.6,b-.62,s).arrow([[x+.86,b-1],[x+1.62,b*.52],[x+1.7,b*.2],[x+1.2,-.3],[x+.3,-m+.12]],.13,K.yellow,true,Y3);},
 /** The run between two roof ramps: chevrons along the lane (paint only: riders come through here at full speed). */
 lane(p:RoofPen,w:number,d:number,c:string){for(let i=0;i<4;i++){const z=d/2-1.4-i*(d-3)/3.4;for(const e of [-1,1])p.poly([[0,z-.9],[0,z-.35],[e*w*.36,z+.55],[e*w*.36,z]],c);}},
} as const;
type Row=readonly [keyof typeof SETS,/** middle */number,number,/** deck */number,/** free stretch: along x, along z */number,number,keyof typeof ACCENTS];
/** The street roofs: a free stretch each, clear of the extra storeys, their roof furniture and the parapets (measured on the built island). */
export const ROOF_ROWS:readonly Row[]=[
 // the west side of Bakery Row and the west street
 ['ball',-30,-26.1,12.91,7.2,7.2,'teal'],['terrace',-27.9,-6,11.23,5,6.6,'navy'],['plant',-30.9,-11.5,13.61,7.4,2.4,'navy'],['futnet',-33,12.9,9.73,4,10.6,'teal'],['plant',-27.9,12.9,12.11,4,9,'teal'],
 ['terrace',-27.7,55.5,10.73,7.8,3.4,'brick'],['rondo',-27.7,50.4,13.11,7,4.9,'teal'],['pitch',62,4.8,12.41,8.6,8.4,'navy'],['lane',-3.2,-20.4,9.73,10,4,'mustard'],['lane',13.6,-20.4,11.23,10,4,'mustard'],['lights',29.7,-26.9,12.61,4.6,2.4,'olive'],
 // Stadium Road
 ['garden',-26.5,-112.3,10.23,3.4,7,'olive'],['squares',-31.1,-106.3,10.23,4.6,4.2,'brick'],['plant',-31,-112.5,12.61,3.8,6,'olive'],['ladder',-26.5,-73.1,9.23,3.4,11,'navy'],['corner',-31,-73.3,11.61,3.8,10.2,'mustard']/* The Corner Flag café */,
 ['lights',-29,-92.2,14.91,3,5.6,'rose'],['rings',-1,-134.5,17.41,9.6,7.7,'olive'],['plant',15,-138.8,12.61,10,1.8,'brick'],['pitch',30.3,-132.2,13.23,6.4,7.9,'teal'],['plant',33,-138.4,15.61,11,2.4,'teal'],['drying',38.9,-132.6,15.61,3.2,7,'teal'],
 ['garden',-64.1,-91.1,11.23,5.6,5.1,'teal'],['plant',-64,-95.4,13.61,9,1.8,'teal'],['futnet',-64.1,-69.4,9.23,12.4,4.3,'olive'],['lights',-64,-109.3,15.41,3.8,3.2,'rose'],
 // the garden blocks
 ['squares',105.6,-99.4,6.23,4.6,4.4,'teal'],['rondo',111.6,-99.4,6.23,4.6,4.4,'olive'],['pitch',213.3,-136.2,7.73,6.8,7.9,'olive'],['plant',210,-142.4,10.11,9,2.4,'olive'],['garden',214.4,-95.1,8.23,4.7,11.4,'olive'],['futnet',208.3,-95.3,10.61,5.4,10.2,'slate'],
 ['lights',211,-74.2,8.91,5,3.6,'brick'],['rondo',137,-177.5,12.41,9.6,7.6,'navy'],['store',74.6,-122.5,6.23,6,3.6,'mustard'],['lights',161,-43.2,10.12,13,3.6,'navy'],
 // the school quarter
 ['futnet',67.6,83.3,13.23,11.8,4.8,'navy'],['ladder',76.3,75.8,13.23,3.8,7.6,'teal'],['rondo',70.6,76.2,15.61,6,7,'teal'],['pitch',70,104.8,12.91,10.6,14.2,'olive'],['aim',200,49.5,17.41,12,11.4,'navy'],['terrace',200,79.4,10.23,9.2,8.6,'olive'],['plant',198,69.3,12.61,12,1.9,'olive'],['pitch',200,104.9,13.23,6.6,16.4,'teal'],
 // the coast road and Coral Cay
 ['terrace',-63.9,43.4,8.73,5.3,7.6,'teal'],['plant',-65,37.9,11.11,10,1.9,'teal'],['drying',-49.1,85.7,5.23,9.6,3.2,'teal'],['lights',118,180.9,7.92,5.2,2.4,'teal'],['terrace',561.9,-173,8.18,12,3.4,'teal'],['lights',580,-181.2,14.51,5,3.6,'navy'],
];
/** A street roof from its row: the set's length runs along the longer side. */
function street(t:RoofLifeTools,[kind,x,z,y,w,d,c]:Row,i:number){const turn=w>d,p=new RoofPen(x,y,z,t.rails,turn);(SETS[kind] as (p:RoofPen,w:number,d:number,c:string,s:number)=>unknown)(p,turn?d:w,turn?w:d,ACCENTS[c],i*17.3+5);return p.done(t);}

// ----------------------------------------------------------------------------------------------------------------- the landmarks' roofs
/** Alternate sheets of roof felt, a shade lighter: a wide roof reads as made of something. */
const sheets=(p:RoofPen,w:number,d:number,c:string,n:number)=>{for(let i=0;i<n;i+=2)p.flat(-w/2+w*i/n,-w/2+w*(i+1)/n,-d/2,d/2,c,.015);};
/** The History Museum: how the ball changed, painted along the front; roof lights; steps to sit on that look over the park's pitch. */
function museum(t:RoofLifeTools){const p=new RoofPen(168,5.23,181,t.rails);sheets(p,28,7.6,'#e2a57d',7);
 p.line(-12.4,2,12.4,2,.2,M.line,Y1);const at=[-11.6,-5.8,0,5.8,11.6];
 at.forEach((x,i)=>{const z=2,r=1.62,k=i===0?'#8a5836':i===4?'#ea8a3e':K.white,ink=i===0?'#5d3a22':'#33566b';p.disc(x,z,r+.16,ink,Y2,20).disc(x,z,r,k,Y3,20);const y=Y3+.02;
  if(i===0){for(const e of [-.45,0,.45])p.line(x+e*r,z-r*Math.sqrt(1-e*e)*.96,x+e*r,z+r*Math.sqrt(1-e*e)*.96,.09,ink,y);p.line(x-.4,z,x+.4,z,.3,k,y+.01);for(let j=0;j<4;j++)p.line(x-.27+j*.18,z-.17,x-.27+j*.18,z+.17,.07,K.cream,y+.02);}// a stitched leather ball with its lace
  else if(i===1){for(const e of [-.38,.38])p.line(x+e*r,z-r*.88,x+e*r,z+r*.88,.09,ink,y);for(const e of [-.38,.38])p.line(x-.36*r,z+e*r,x+.36*r,z+e*r,.09,ink,y);for(const e of [-1,1])p.line(x+e*.4*r,z,x+e*.96*r,z,.09,ink,y);}// long panels
  else if(i===2||i===4){for(let j=0;j<6;j++){const a=j*2*PI/5-PI/2,c=j===5?[0,0,.36]:[Math.cos(a)*r*.8,Math.sin(a)*r*.8,.27];p.poly(Array.from({length:5},(_,m)=>[x+c[0]+Math.cos(a+PI*(j===5?.5:1)+m*2*PI/5)*c[2],z+c[1]+Math.sin(a+PI*(j===5?.5:1)+m*2*PI/5)*c[2]] as P2),ink,y);if(j<5)p.line(x+Math.cos(a)*.34,z+Math.sin(a)*.34,x+Math.cos(a)*r*.62,z+Math.sin(a)*r*.62,.07,ink,y);}}// five- and six-sided panels, and the orange ball for snow
  else for(let j=0;j<3;j++){const a=j*2*PI/3-.5;for(const e of [0,1]){const b=a+e*.62;p.line(x+Math.cos(b)*.2,z+Math.sin(b)*.2,x+Math.cos(b+.5)*r*.94,z+Math.sin(b+.5)*r*.94,.1,e?'#4d9fd0':ink,y);}}});// few wide panels
 for(const x of [4.8,7.9,11])p.light(x,-2.1,2.1,2.3);
 for(const [z,h] of [[-2.9,.42],[-2.1,.84]] as const){p.box(-8.4,z,6.4,.8,0,h,TRIM,K.woodL);for(let i=0;i<8;i++)p.flat(-11.35+i*.79,-10.75+i*.79,z-.3,z+.18,i%2?'#2a5bd7':K.white,h+.03);p.solid(-8.4,z,6.4,.8,h);}
 return p.done(t);}
function museumWest(t:RoofLifeTools){const p=new RoofPen(146,5.23,186,t.rails);p.court(0,1.4,9.6,17.4,K.teal,.15).goal(0,-7.3,1,2.8,1.35,.9).goal(0,10.1,-1,2.8,1.35,.9);
 p.benchZ(-5.9,-1.4,2.6,'#2a5bd7').benchZ(-5.9,3.2,2.6,K.woodL).cage(-4.4,-9.9,'#2a5bd7',3).cage(-2.6,-9.9,K.wood,8).planter(3.6,-11.6,5,.8,'#f6f4ef',12).air(-5.2,-11.7).air(-3.7,-11.7).planter(5.85,8.8,.7,3.4,'#f6f4ef',21).play(1.6,2.6,4).play(-1.2,-2.2,9);return p.done(t);}
/** The high school's roof: a pass-and-move board big enough to read from the air. 1 pass, 2 run past the defender, 3 the ball comes back. */
function school(t:RoofLifeTools){const p=new RoofPen(135,17.23,13,t.rails),c=K.tealD;p.flat(-10.6,10.6,-1.9,9.3,K.wood,.02).flat(-10.2,10.2,-1.5,8.9,c).frame(-9.8,9.8,-1.1,8.5,.16,M.line);
 p.flat(6.6,9.6,1,6.4,step(c,.14),Y2-.008).line(6.6,1,9.8,1,.16,M.line).line(6.6,6.4,9.8,6.4,.16,M.line).line(6.6,1,6.6,6.4,.16,M.line).line(9.9,2.5,9.9,4.9,.42,K.white,Y3).line(-9.8,3.7,-9.8,3.7,.1,M.line).ring(-9.6,3.7,2.1,2.26,M.line,Y2,10,-PI/2,PI/2);
 const A:P2=[-6.6,6],B:P2=[-1,.6],D:P2=[-1.7,4.6],E:P2=[4.5,4.7];p.arrow([[A[0]+.8,A[1]-.8],[B[0]-.75,B[1]+.75]],.26,K.white).arrow([[A[0]+1.1,A[1]+.35],[-2,7.2],[1.6,7],[E[0]-.9,E[1]+.75]],.26,K.yellow,true).arrow([[B[0]+1,B[1]+.35],[E[0]-.8,E[1]-.65]],.26,K.white).arrow([[E[0]+.95,E[1]-.1],[9.3,3.9]],.26,K.coral);
 for(const [q,k] of [[A,K.yellow],[B,K.yellow],[E,K.yellow],[D,K.coral]] as const)p.disc(q[0],q[1],.86,k===K.coral?step(k,-.25):'#c2933a',Y2+.01,18).disc(q[0],q[1],.7,k,Y3,18);p.line(D[0]-.32,D[1]-.32,D[0]+.32,D[1]+.32,.18,K.white,Y3+.02).line(D[0]-.32,D[1]+.32,D[0]+.32,D[1]-.32,.18,K.white,Y3+.02);
 p.num('1',-5.2,2.4,1.15,K.white).num('2',-3.6,7.9,1.15,K.yellow).num('3',2.7,1.5,1.15,K.white).air(9.8,-8.5).air(9.8,-7.2).vent(8.4,-8.7);return p.done(t);}
/** The four lower school roofs: paint across the stairs' way, furniture only along the south edge. */
function schoolWings(t:RoofLifeTools){let n=0;const roof=(x:number,y:number,go:(p:RoofPen)=>unknown)=>{const p=new RoofPen(x,y,13,t.rails);go(p);n+=p.done(t);};
 roof(117,13.23,p=>{const x=-1.75,z=3;p.disc(x,z,3.5,'#4f8a8f',Y1,30).ring(x,z,3.33,3.5,M.line).disc(x,z,1.15,step('#4f8a8f',.2),Y2,16);for(let i=0;i<6;i++){const a=i/6*2*PI+.2;p.disc(x+Math.cos(a)*3.3,z+Math.sin(a)*3.3,.42,K.yellow,Y3,10);}for(const e of [-1,1])p.disc(x+e*.7,z+e*.3,.32,K.coral,Y3,10);p.play(x+1.1,z-1.4,3).bench(-4.2,8.8,2.2).cage(-1.4,8.7,K.teal,6);});
 roof(153,13.23,p=>{const x=1.55,z=3;p.disc(x,z,3.5,ACCENTS.navy,Y1,30).ring(x,z,3.33,3.5,M.line).disc(x,z,2.35,K.cream,Y2,24).disc(x,z,1.3,K.coral,Y3,18).disc(x,z,.38,K.white,Y3+.02,10).bench(3.8,8.8,2.2).planter(.2,8.8,3,.7,K.woodD,8);});
 roof(105,9.23,p=>{const c='#5d7d58';p.flat(-4.6,-2.9,-1.6,7.4,c);for(const e of [-4.35,-3.15])p.line(e,-1.4,e,7.2,.1,M.line);for(let i=0;i<=10;i++)p.line(-4.35,-1.4+i*.86,-3.15,-1.4+i*.86,.1,M.line);for(let i=0;i<7;i++)p.disc(-.4+(i%2?.8:-.8),-1+i*1.25,.32,i%2?K.yellow:K.coral,Y2,10);p.arrow([[1.45,7.2],[1.45,-1.4]],.24,K.white).bench(-3.6,8.8,2.2).cage(-.6,8.7,K.wood,14);});
 roof(165,9.23,p=>{const c='#5c7288',a=3.4,x=1.5,z=3.4;[[0,0,'1'],[-1,0,'4'],[-1,-1,'3'],[0,-1,'2']].forEach(([i,j,s],k)=>p.flat(x+(i as number)*a,x+((i as number)+1)*a,z+(j as number)*a,z+((j as number)+1)*a,k%2?step(c,.22):c).num(s as string,x+((i as number)+.5)*a,z+((j as number)+.5)*a,1.5,M.line));p.frame(x-a,x+a,z-a,z+a,.16,M.line).line(x-a,z,x+a,z,.16,M.line).line(x,z-a,x,z+a,.16,M.line).bench(3.8,8.8,2.2).planter(.2,8.8,3,.7,K.woodD,31);});
 return n;}
/** A painted football: dark five-sided panels on white. */
function roundel(p:RoofPen,x:number,z:number,r:number,c:string){p.disc(x,z,r+.34,c,Y1,28).disc(x,z,r,K.white,Y2,26);const five=(cx:number,cz:number,s:number,a:number)=>p.poly(Array.from({length:5},(_,m)=>[cx+Math.cos(a+m*2*PI/5)*s,cz+Math.sin(a+m*2*PI/5)*s] as P2),c,Y3);five(x,z,r*.3,-PI/2);
 for(let j=0;j<5;j++){const a=j*2*PI/5-PI/2;five(x+Math.cos(a)*r*.79,z+Math.sin(a)*r*.79,r*.2,a+PI);p.line(x+Math.cos(a)*r*.29,z+Math.sin(a)*r*.29,x+Math.cos(a)*r*.6,z+Math.sin(a)*r*.6,r*.055,c,Y3);const b=a+PI/5;p.line(x+Math.cos(a)*r*.68+Math.cos(b)*r*.02,z+Math.sin(a)*r*.68+Math.sin(b)*r*.02,x+Math.cos(b)*r*.6,z+Math.sin(b)*r*.6,r*.05,c,Y3).line(x+Math.cos(b)*r*.6,z+Math.sin(b)*r*.6,x+Math.cos(a+2*PI/5)*r*.68,z+Math.sin(a+2*PI/5)*r*.68,r*.05,c,Y3).line(x+Math.cos(b)*r*.6,z+Math.sin(b)*r*.6,x+Math.cos(b)*r*.97,z+Math.sin(b)*r*.97,r*.05,c,Y3);}return p;}
function konbinis(t:RoofLifeTools){const p=new RoofPen(71,4.72,-58,t.rails);roundel(p,-1,.4,2.3,ACCENTS.teal).air(-3.6,-3.9).air(-2.1,-3.9).box(-.2,-3.9,2.4,.32,.1,.4,M.metal).solid(-.2,-3.9,2.4,.32,.4).cage(-3.4,3.9,ACCENTS.teal,5).benchZ(4,2.6,2.4).vent(1.6,-4.1);
 const q=new RoofPen(524,4.52,-182.5,t.rails);roundel(q,-1.6,.6,2.1,ACCENTS.navy).air(-3.6,-3.4).air(-2.1,-3.4).vent(-.7,-3.6).bench(2.6,2.9,2).cage(3,.4,ACCENTS.navy,9);return p.done(t)+q.done(t);}
/** The arcade's flat top: a table-football table, seen from above. */
function arcade(t:RoofLifeTools){const p=new RoofPen(103,9.12,-59.2,t.rails),g='#5f9d5c';p.flat(-5.1,5.1,-3.2,3.2,K.wood,.02).flat(-4.7,4.7,-2.8,2.8,g).frame(-4.5,4.5,-2.6,2.6,.1,M.line).line(0,-2.6,0,2.6,.1,M.line).ring(0,0,.75,.86,M.line,Y2+.006,16);for(const e of [-1,1])p.line(e*4.9,-.8,e*4.9,.8,.3,FACADE.glass,Y2);
 [[-3.9,1,0],[-2.8,2,0],[-1.7,3,1],[-.6,4,0],[.6,4,1],[1.7,3,0],[2.8,2,1],[3.9,1,1]].forEach(([x,n,s])=>{p.line(x,-3.75,x,3.75,.1,M.metal,Y3);p.line(x,s?3.75:-3.75,x,s?4.15:-4.15,.24,K.woodD,Y3);for(let i=0;i<n;i++)p.flat(x-.2,x+.2,(i-(n-1)/2)*1.15-.32,(i-(n-1)/2)*1.15+.32,s?K.coral:ACCENTS.navy,Y3+.02);});p.play(.9,.6,2);return p.done(t);}
/** The Kit Shop: three shirts laid out, two metres of number each. */
function kitShop(t:RoofLifeTools){const p=new RoofPen(170,8.23,-177,t.rails);const shirt=(x:number,c:string,c2:string,n:string)=>{const z=-.4,w=1.75,h=3.1,e=.16;for(const [g,k,y] of [[e,step(c,-.3),Y1],[0,c,Y2]] as const){p.poly([[x-w-g,z+h+g],[x+w+g,z+h+g],[x+w+g,z-h-g],[x-w-g,z-h-g]],k,y);for(const s of [-1,1])p.poly([[x+s*(w-.02),z-h-g],[x+s*(w+1.75+g),z-h+1.55],[x+s*(w+.95),z-h+2.75+g*1.6],[x+s*(w-.02),z-h+1.75]],k,y);}
  p.poly([[x-.62,z-h-.18],[x+.62,z-h-.18],[x,z-h+.75]],c2,Y3).flat(x-w,x+w,z+h-.42,z+h-.16,c2,Y3);for(const s of [-1,1])p.line(x+s*(w+1.55),z-h+1.75,x+s*(w+.85),z-h+2.62,.24,c2,Y3);p.num(n,x,z+.35,2.5,c2);};
 shirt(-5,'#ea8a3e',K.white,'10');shirt(2.8,ACCENTS.navy,K.white,'9');shirt(10.6,K.white,ACCENTS.navy,'7');p.light(-15.9,-3.6,2.2,1.4).air(-16.6,3.2).air(-15.1,3.2).planter(4,-5.1,9,.7,'#ea8a3e',19).light(15.4,-3.4,1.6,2.2);return p.done(t);}
/** The Ball Pump: a pressure dial (the needle in the green), ball cages beside it. */
function ballPump(t:RoofLifeTools){const p=new RoofPen(-64,7.23,22,t.rails),x=-2.2,z=.4,r=3.6;p.disc(x,z,r+.3,ACCENTS.brick,Y1,32).disc(x,z,r,K.cream,Y2,30);const a=(u:number)=>PI*.8+u*PI*1.4;for(const [u,v,c] of [[0,.36,K.sea],[.36,.7,K.leaf],[.7,1,K.coral]] as const)p.ring(x,z,r-.95,r-.3,c,Y3,8,a(u),a(v));
 for(let i=0;i<=8;i++){const q=a(i/8);p.line(x+Math.cos(q)*(r-1.35),z+Math.sin(q)*(r-1.35),x+Math.cos(q)*(r-1.05),z+Math.sin(q)*(r-1.05),.11,FACADE.glass,Y3);}{const q=a(.53),c=Math.cos(q),s=Math.sin(q);p.poly([[x+c*(r-1.1),z+s*(r-1.1)],[x-s*.2-c*.6,z+c*.2-s*.6],[x+s*.2-c*.6,z-c*.2-s*.6]],'#33566b',Y3+.02);}p.disc(x,z,.42,'#33566b',Y3+.03,12);
 p.cage(4.9,2,ACCENTS.brick,2).cage(4.9,3.5,K.wood,7).cage(4.9,.5,K.teal,11).benchZ(3.2,4.2,1.8);return p.done(t);}
function cafes(t:RoofLifeTools){const p=new RoofPen(200,6.73,-45,t.rails);p.boards(-6,3.6,-4.6,4.8);p.table(-4.2,-2.6,ACCENTS.olive,2).table(-.2,-2.2,K.coral,5).table(-3.4,2.2,K.coral,9).table(1,2.4,ACCENTS.olive,12).planter(-1.4,5.25,8.6,.65,K.woodD,4).planter(-6.35,0,.65,6.4,K.woodD,15).air(5.6,2.4).vent(5.4,.8);
 const q=new RoofPen(-70,4.73,82,t.rails);q.boards(-5.3,1.4,-3.9,4.2).table(-3.6,-2,ACCENTS.navy,3).table(-.6,2.2,ACCENTS.navy,8).bench(-3.6,3.5,2.2).cage(4.6,3.6,ACCENTS.navy,6);for(const s of [-1,1]){q.f.beam([2.6+s*1.5,0,.4],[2.6+s*1.5,1.7,.4],.05,M.woodD);q.solid(2.6+s*1.5,.4,.2,.2,1.7);}// a goal net hung up to dry
 q.f.beam([1.1,1.66,.4],[4.1,1.66,.4],.045,M.woodD);q.f.L('fine');for(let i=0;i<=8;i++)q.f.beam([1.2+i*.35,1.62,.4],[1.24+i*.34,.5+(i%3)*.08,.46],.012,K.white);for(let i=1;i<5;i++)q.f.beam([1.2,1.62-i*.24,.42],[4,1.62-i*.24,.42],.012,K.white);q.f.L('mid');return p.done(t)+q.done(t);}

// ------------------------------------------------------------------------------------------------------------------------- the mural
/** Letters as brush strokes in a 0.6 x 1 cell (enough of them for the mural's words). */
const STROKES:Record<string,readonly (readonly number[])[]>={A:[[0,0,.3,1,.6,0],[.12,.36,.48,.36]],E:[[.55,0,0,0,0,1,.55,1],[0,.52,.46,.52]],H:[[0,0,0,1],[.6,0,.6,1],[0,.5,.6,.5]],K:[[0,0,0,1],[.6,1,.04,.45],[.2,.6,.6,0]],L:[[0,1,0,0,.55,0]],N:[[0,0,0,1,.6,0,.6,1]],
 O:[[.16,0,0,.2,0,.8,.16,1,.44,1,.6,.8,.6,.2,.44,0,.16,0]],P:[[0,0,0,1,.44,1,.6,.86,.6,.6,.44,.46,0,.46]],S:[[.6,.84,.44,1,.16,1,0,.84,0,.66,.6,.34,.6,.16,.44,0,.16,0,0,.16]],T:[[0,1,.6,1],[.3,1,.3,0]],U:[[0,1,0,.2,.16,0,.44,0,.6,.2,.6,1]]};
export const MURAL_WORDS='LOOK UP, THEN PASS';
/** Look up before the pass: one of our players lifts the head, sees the free team-mate, and the ball goes there. On the south face of the
 *  Rooftop Knockout stairs (a blank wall, 10 m high at the west end, down to the ground at the east). Flat paint 2 to 9 cm off the wall. */
export function lookUpMural(t:RoofLifeTools){const f=new Fac(),x0=53.35,roof=(x:number)=>10.23*(40-(x-57)/.4)/41-.42,X=(x:number)=>x-63,Z=.03;f.at(0,0,0,1,0);
 const poly=(p:readonly P2[],c:string,z=Z)=>{for(let i=1;i<p.length-1;i++)f.to([X(p[0][0]),p[0][1],z],[X(p[i][0]),p[i][1],z],[X(p[i+1][0]),p[i+1][1],z],c,[X(p[0][0]),p[0][1],-9]);},disc=(x:number,y:number,r:number,c:string,z:number,n=18,ry=r)=>f.fan(X(x),y,z,r,n,c,0,PI*2,ry);
 const bar=(ax:number,ay:number,bx:number,by:number,w:number,c:string,z:number,cap=0)=>{const l=Math.hypot(bx-ax,by-ay)||1,ux=(bx-ax)/l,uy=(by-ay)/l,nx=-uy*w/2,ny=ux*w/2;ax-=ux*cap;ay-=uy*cap;bx+=ux*cap;by+=uy*cap;poly([[ax+nx,ay+ny],[ax-nx,ay-ny],[bx-nx,by-ny],[bx+nx,by+ny]],c,z);};
 // sky, the striped grass, the low sun behind the player's head: everything stays under the line of the steps
 const top=(x:number)=>x<57?Math.min(9.55,roof(57)):roof(x),xe=71.3,y=2.35,end=57+(40-(y+.42)*41/10.23)*.4;poly([[x0,.45],[xe,.45],[xe,top(xe)],[57,top(57)],[x0,top(57)]],K.glass);
 poly([[x0,.45],[xe,.45],[xe,Math.max(.46,top(xe))],[end,y],[x0,y]],K.leaf,Z+.01);for(let i=0;i<14;i+=2){const a=x0+(end-x0)*i/14,b=x0+(end-x0)*(i+1)/14;poly([[a,.45],[b,.45],[b,y],[a,y]],'#7fb567',Z+.018);}
 disc(57,7,2.05,K.yellow,Z+.012,26);
 // what the player sees: a pale beam from the eyes to the free team-mate
 poly([[56.5,5.68],[56.5,5.42],[67.75,1.62],[67.75,2.04]],'#fbf3d8',Z+.026);
 const bean=(x:number,y:number,s:number,c:string,shorts:string,look:number,z:number)=>{// legs, boots, pill body, band, eyes that look along the beam, arms
  bar(x-.22*s,y+.95*s,x-.34*s,y+.18*s,.26*s,shorts,z);bar(x+.2*s,y+.95*s,x+.62*s,y+.36*s,.26*s,shorts,z);bar(x-.46*s,y+.1*s,x-.14*s,y+.1*s,.2*s,'#33566b',z+.006);bar(x+.56*s,y+.26*s,x+.86*s,y+.34*s,.2*s,'#33566b',z+.006);
  bar(x-.5*s,y+1.75*s,x-1.02*s,y+1.2*s,.2*s,c,z);bar(x+.5*s,y+1.62*s,x+1.06*s,y+1.72*s,.2*s,c,z);
  disc(x,y+1.45*s,.66*s,c,z+.006,18);disc(x,y+2.2*s,.62*s,c,z+.006,18);bar(x-.645*s,y+1.8*s,x+.645*s,y+1.8*s,.8*s,c,z+.006);bar(x-.6*s,y+2.42*s,x+.6*s,y+2.42*s,.17*s,K.white,z+.012);bar(x-.62*s,y+1.16*s,x+.62*s,y+1.16*s,.34*s,shorts,z+.012);
  for(const e of [-.16,.24]){disc(x+(e+.1*look)*s,y+2.08*s,.15*s,K.white,z+.018,12,.19*s);disc(x+(e+.17*look)*s,y+2.05*s,.075*s,'#2f3d4a',z+.024,8,.1*s);}};
 bean(55.6,1.3,2.05,K.coral,K.navy,1,Z+.034);bean(68.2,.72,.5,K.coral,K.navy,-1,Z+.034);
 // the ball at the foot, its way along the grass
 for(let i=0;i<9;i++){const u=i/9,v=(i+.55)/9;bar(58.9+u*7.9,1.72-u*.3,58.9+v*7.9,1.72-v*.3,.17,K.white,Z+.034);}poly([[67.5,1.4],[66.8,1.68],[66.8,1.14]],K.white,Z+.034);
 {const bx=57.95,by=1.62,q=.52;disc(bx,by,q,'#33566b',Z+.05,18);disc(bx,by,q*.9,K.white,Z+.056,18);for(let j=0;j<6;j++){const a=j*2*PI/5+PI/2,d=j===5?0:q*.7;disc(bx+Math.cos(a)*d,by+Math.sin(a)*d,j===5?q*.27:q*.19,'#33566b',Z+.062,5);}}
 // the words: the look runs down the steps above the beam, the pass lies on the grass under the ball's way
 const word=(s:string,x:number,y:number,h:number,c:string,a=0)=>{const ca=Math.cos(a),sa=Math.sin(a),at=(u:number,v:number):P2=>[x+u*ca-v*sa,y+u*sa+v*ca];let u=0;const stroke=(p:P2,q:P2,w:number,cap:number)=>bar(p[0],p[1],q[0],q[1],w,c,Z+.045,cap);
  for(const ch of s){if(ch===' '){u+=h*.5;continue;}if(ch===','){stroke(at(u+.04*h,.05*h),at(u-.06*h,-.2*h),.17*h,0);u+=h*.3;continue;}for(const st of STROKES[ch]??[])for(let i=0;i+3<st.length;i+=2)stroke(at(u+st[i]*h,st[i+1]*h),at(u+st[i+2]*h,st[i+3]*h),.17*h,.075*h);u+=h*.86;}};
 const [look,pass]=MURAL_WORDS.split(', ');word(look+',',58.5,7.07,1,ACCENTS.navy,-Math.atan(10.23/41/.4));word(pass,59.6,.68,.6,K.white);
 const k=f.mid.done()!,m=t.put(k.geometry,'#ffffff',63,0,181);m.userData.vertexTint=k.tint;m.userData.skipRoofObstacle=true;m.userData.comicFlush=true;return k.triangles;}

/** Everything (world.ts, comic look only). Returns the triangles by part (tests, the cost table). */
export function buildRoofLife(t:RoofLifeTools){return {museum:museum(t)+museumWest(t),school:school(t)+schoolWings(t),shops:konbinis(t)+arcade(t)+kitShop(t)+ballPump(t)+cafes(t),streets:ROOF_ROWS.reduce((s,r,i)=>s+street(t,r,i),0),mural:lookUpMural(t)};}
