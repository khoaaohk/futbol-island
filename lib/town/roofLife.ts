/**
 * Roof life (Dec 28 2026, the owner's town list: "empty roofs"). Players fly, so a roof is looked at all the time, and most of them
 * were one blank sheet of clay. Comic look only. Every roof here gets one clear, calm use.
 * OWNER, Dec 29 2026: NO painted courts, pitches, drills, rings, squares, tactics boards or other football paint on any roof. Do not add any.
 * No mural either (the one by the Rooftop Knockout stairs was taken out the same day).
 *   - things that belong on a roof: benches, planters, tables, air units, vents, hatches, skylights, washing lines; ball cages at the
 *     ball workshop and one store;
 * How it is drawn: one mesh a roof (plus its bushes, plus a near-only one for thin things), painted by vertex tint, so all of it joins
 * the chunk's shared paint batch: no material, no texture, no lettering atlas, no light, no draw call of its own.
 * Paint lies 3 / 5 / 7 cm over the deck (no two faces in one plane). Whatever stands up is a solid in the roof list (`rails`: the list the
 * museum's parapet blade uses) with the size that is drawn: walkers and balls stop at it, a landing from the sky is moved beside it.
 * Kept free: the school's stair landings and the lane along them, the roof ramps' run, the zipline deck, the machines and
 * the middle of the roofs where a hidden ball lies.
 */
import type * as T from 'three';
import {ACCENTS,Fac,FACADE,step} from './comicFacades';
import {COMIC_PAINT as K,KitBuilder,rnd} from './comicProps';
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
 disc(x:number,z:number,r:number,c:string,y=Y2,n=16){this.poly(Array.from({length:n},(_,i)=>[x+Math.cos(i/n*2*PI)*r,z+Math.sin(i/n*2*PI)*r] as P2),c,y);return this;}
 /** A convex shape, its corners in either order. */
 poly(p:readonly P2[],c:string,y=Y2){let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}
  for(let i=1;i<p.length-1;i++){const s=a<0?[p[i],p[i+1]]:[p[i+1],p[i]];this.f.t3([p[0][0],y,p[0][1]],[s[0][0],y,s[0][1]],[s[1][0],y,s[1][1]],c);}return this;}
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
 /** A football in a cage: white with a few dark faces (20 triangles). */
 ball(x:number,y:number,z:number,r:number,seed:number){const g=(1+Math.sqrt(5))/2,k=r/Math.hypot(1,g),a=rnd(seed,1)*PI,ca=Math.cos(a),sa=Math.sin(a),e=(n:number)=>Math.sign(n)*(Math.abs(n)>1?g:1)*k,v=ICO_V.map(([i,j,l])=>{const X=e(i),Y=e(j),Z=e(l);return [x+X*ca-Z*sa,y+Y,z+X*sa+Z*ca] as V;});
  ICO_F.forEach(([p,q,s],i)=>this.f.to(v[p],v[q],v[s],i%4===1?FACADE.glass:K.white,[x,y,z]));return this;}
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
 done(t:RoofLifeTools){const put=(k:{geometry:T.BufferGeometry;tint:Float32Array}|null,near=false)=>{if(!k)return;const m=t.put(k.geometry,'#ffffff',this.x,this.y,this.z);m.userData.vertexTint=k.tint;m.userData.skipRoofObstacle=true;if(near)m.userData.lampNear=[this.x,this.y+.5,this.z];};
  const tris=this.f.mid.tris+this.f.fine.tris;put(this.f.mid.done());put(this.f.fine.done(),true);if(!this.bushes)return tris;const k=this.b.done();put(k);return tris+k.triangles;}
}
const TRIM='#e9e2d2';
/** An icosahedron: corners as (0, ±1, ±g) and its turns, 1 = one unit, 2 = the long side. */
const ICO_V:readonly (readonly [number,number,number])[]=[[-1,2,0],[1,2,0],[-1,-2,0],[1,-2,0],[0,-1,2],[0,1,2],[0,-1,-2],[0,1,-2],[2,0,-1],[2,0,1],[-2,0,-1],[-2,0,1]];
const ICO_F:readonly (readonly [number,number,number])[]=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];

// ------------------------------------------------------------------------------------------------------------ sets for the street roofs
/** What a street roof can hold, drawn to fit a free stretch w x d (its length along z; the table below turns it where the roof runs along x). */
const SETS={
 terrace(p:RoofPen,w:number,d:number,c:string,s:number){const a=w/2-.25,b=d/2-.25;p.boards(-a,a,-b,b);p.planter(0,-b+.35,Math.min(2*a-.4,5.4),.62,K.woodD,s);p.table(-a+1.15,b-1.25,c,s);if(d>7)p.table(a-1.2,b-(w<4.6?4.6:2.6),c,s+5,d>9);else if(w>5)p.bench(a-1.3,b-.45,1.8);if(d>6&&w>4.6)p.planter(a-.35,-.2,.6,Math.min(2.6,b),K.woodD,s+3);},
 garden(p:RoofPen,w:number,d:number,c:string,s:number){const a=w/2-.35,b=d/2-.35,n=d>9?4:d>6?3:2;p.flat(-a,a,-b,b,'#d9cbb0');for(let i=0;i<n;i++){const z=-b+.55+i*(2*b-1.1)/(n-1),e=i%2?1:-1;p.planter(e*(a-(w>4.4?1.35:.95)),z,w>4.4?2.6:1.8,.85,[K.woodD,c][i%2],s+i*7);}p.benchZ(-a+.35,d>9?-b+2.3:0,1.7);},
 plant(p:RoofPen,w:number,d:number,c:string,s:number){const l=d/2-.7;p.air(0,-l+.2).vent(.5,-l+1.55).hatch(w>3.6?-w/4:0,-l+3.1,c);p.box(-w*.2,-l+1.4,.3,1.7,.08,.36,M.metal).solid(-w*.2,-l+1.4,.3,1.7,.36);if(d>9)p.light(0,l-.6,Math.min(1.6,w-1.4),1.1);void s;},
 store(p:RoofPen,w:number,d:number,c:string,s:number){const l=d/2-.7;p.boards(-w/2+.4,w/2-.4,-l-.2,-l+3.4).cage(-.3,-l+.35,c,s).cage(.2,-l+1.7,K.wood,s+4);p.air(0,l-.1);for(let i=0;i<4;i++)p.f.cyl(w*.22,-l+3+i*.02,.17,.05,i*.09,.3+i*.09,6,i%2?K.white:K.orange,K.orange);},
 drying(p:RoofPen,w:number,d:number,c:string,s:number){for(let i=0;i<Math.max(1,Math.floor(d/4.6));i++)p.wash(0,-d/2+1.6+i*2.3,w-1.1,i%2?[K.cream,c,K.cream]:[c,K.white,c],s+i);p.hatch(0,d/2-1.1,c);},
 lights(p:RoofPen,w:number,d:number){const n=Math.max(1,Math.floor(d/3.4));for(let i=0;i<n;i++)p.light(0,(i-(n-1)/2)*3,Math.min(1.7,w-1.3),1.2);},
} as const;
type Row=readonly [keyof typeof SETS,/** middle */number,number,/** deck */number,/** free stretch: along x, along z */number,number,keyof typeof ACCENTS];
/** The street roofs: a free stretch each, clear of the extra storeys, their roof furniture and the parapets (measured on the built island). */
export const ROOF_ROWS:readonly Row[]=[
 // the west side of Bakery Row and the west street
 ['lights',-30,-26.1,12.91,7.2,7.2,'teal'],['terrace',-27.9,-6,11.23,5,6.6,'navy'],['plant',-30.9,-11.5,13.61,7.4,2.4,'navy'],['garden',-33,12.9,9.73,4,10.6,'teal'],['plant',-27.9,12.9,12.11,4,9,'teal'],
 ['terrace',-27.7,55.5,10.73,7.8,3.4,'brick'],['lights',-27.7,50.4,13.11,7,4.9,'teal'],['garden',62,4.8,12.41,8.6,8.4,'navy'],['lights',29.7,-26.9,12.61,4.6,2.4,'olive'],
 // Stadium Road
 ['garden',-26.5,-112.3,10.23,3.4,7,'olive'],['plant',-31,-112.5,12.61,3.8,6,'olive'],['lights',-26.5,-76.4,9.23,3.4,4,'navy'],['drying',-31,-73.3,11.61,3.8,10.2,'navy'],
 ['lights',-29,-92.2,14.91,3,5.6,'rose'],['terrace',-1,-134.5,17.41,9.6,7.7,'olive'],['plant',15,-138.8,12.61,10,1.8,'brick'],['garden',30.3,-132.2,13.23,6.4,7.9,'teal'],['plant',33,-138.4,15.61,11,2.4,'teal'],['drying',38.9,-132.6,15.61,3.2,7,'teal'],
 ['garden',-64.1,-91.1,11.23,5.6,5.1,'teal'],['plant',-64,-95.4,13.61,9,1.8,'teal'],['terrace',-64.1,-69.4,9.23,12.4,4.3,'olive'],['lights',-64,-109.3,15.41,3.8,3.2,'rose'],
 // the garden blocks
 ['terrace',105.6,-99.4,6.23,4.6,4.4,'teal'],['garden',111.6,-99.4,6.23,4.6,4.4,'olive'],['terrace',213.3,-136.2,7.73,6.8,7.9,'olive'],['plant',210,-142.4,10.11,9,2.4,'olive'],['garden',214.4,-95.1,8.23,4.7,11.4,'olive'],['terrace',208.3,-95.3,10.61,5.4,10.2,'slate'],
 ['lights',211,-74.2,8.91,5,3.6,'brick'],['garden',137,-177.5,12.41,9.6,7.6,'navy'],['store',74.6,-122.5,6.23,6,3.6,'mustard'],['lights',161,-43.2,10.12,13,3.6,'navy'],
 // the school quarter
 ['garden',67.6,83.3,13.23,11.8,4.8,'navy'],['lights',76.3,75.8,13.23,3.8,7.6,'teal'],['plant',70.6,76.2,15.61,6,7,'teal'],['terrace',70,104.8,12.91,10.6,14.2,'olive'],['garden',200,49.5,17.41,12,11.4,'navy'],['terrace',200,79.4,10.23,9.2,8.6,'olive'],['plant',198,69.3,12.61,12,1.9,'olive'],['garden',200,104.9,13.23,6.6,16.4,'teal'],
 // the coast road and Coral Cay
 ['terrace',-63.9,43.4,8.73,5.3,7.6,'teal'],['plant',-65,37.9,11.11,10,1.9,'teal'],['drying',-49.1,85.7,5.23,9.6,3.2,'teal'],['lights',118,180.9,7.92,5.2,2.4,'teal'],['terrace',561.9,-173,8.18,12,3.4,'teal'],['lights',580,-181.2,14.51,5,3.6,'navy'],
];
/** A street roof from its row: the set's length runs along the longer side. */
function street(t:RoofLifeTools,[kind,x,z,y,w,d,c]:Row,i:number){const turn=w>d,p=new RoofPen(x,y,z,t.rails,turn);(SETS[kind] as (p:RoofPen,w:number,d:number,c:string,s:number)=>unknown)(p,turn?d:w,turn?w:d,ACCENTS[c],i*17.3+5);return p.done(t);}

// ----------------------------------------------------------------------------------------------------------------- the landmarks' roofs
/** Alternate sheets of roof felt, a shade lighter: a wide roof reads as made of something. */
const sheets=(p:RoofPen,w:number,d:number,c:string,n:number)=>{for(let i=0;i<n;i+=2)p.flat(-w/2+w*i/n,-w/2+w*(i+1)/n,-d/2,d/2,c,.015);};
/** The History Museum: roof lights, and steps to sit on that look over the park's pitch. */
function museum(t:RoofLifeTools){const p=new RoofPen(168,5.23,181,t.rails);sheets(p,28,7.6,'#e2a57d',7);for(const x of [4.8,7.9,11])p.light(x,-2.1,2.1,2.3);
 for(const [z,h] of [[-2.9,.42],[-2.1,.84]] as const){p.box(-8.4,z,6.4,.8,0,h,TRIM,K.woodL);for(let i=0;i<8;i++)p.flat(-11.35+i*.79,-10.75+i*.79,z-.3,z+.18,i%2?'#2a5bd7':K.white,h+.03);p.solid(-8.4,z,6.4,.8,h);}
 return p.done(t);}
function museumWest(t:RoofLifeTools){const p=new RoofPen(146,5.23,186,t.rails);sheets(p,12,25,'#e2a57d',4);p.light(0,-6.4,2.3,2.1).light(0,-1.2,2.3,2.1).light(0,4,2.3,2.1);
 p.benchZ(-5.6,-1.4,2.6,'#2a5bd7').benchZ(-5.6,3.2,2.6,K.woodL).planter(3.6,-11.6,5,.8,'#f6f4ef',12).air(-5.2,-11.7).air(-3.7,-11.7).planter(5.6,8.8,.7,3.4,'#f6f4ef',21).planter(-5.6,9,.7,3.4,'#f6f4ef',27);return p.done(t);}
/** The high school's roof: two rows of roof lights, planters and benches along the south edge, air units at the back. */
function school(t:RoofLifeTools){const p=new RoofPen(135,17.23,13,t.rails);for(const x of [-6.6,-2.2,2.2,6.6])p.light(x,1.6,2.3,1.6);
 p.planter(-6.4,8.7,5.4,.75,K.woodD,41).planter(6.4,8.7,5.4,.75,K.woodD,47).bench(-1.7,8.7,2.2).bench(1.7,8.7,2.2).air(9.8,-8.5).air(9.8,-7.2).vent(8.4,-8.7);return p.done(t);}
/** The four lower school roofs: furniture only along the south edge, the stairs' way stays free. */
function schoolWings(t:RoofLifeTools){let n=0;const roof=(x:number,y:number,go:(p:RoofPen)=>unknown)=>{const p=new RoofPen(x,y,13,t.rails);go(p);n+=p.done(t);};
 roof(117,13.23,p=>p.bench(-4.2,8.8,2.2).planter(-.9,8.8,3,.7,K.woodD,6));roof(153,13.23,p=>p.bench(3.8,8.8,2.2).planter(.2,8.8,3,.7,K.woodD,8));
 roof(105,9.23,p=>p.bench(-3.6,8.8,2.2).planter(-.4,8.8,3,.7,K.woodD,14));roof(165,9.23,p=>p.bench(3.8,8.8,2.2).planter(.2,8.8,3,.7,K.woodD,31));return n;}
function konbinis(t:RoofLifeTools){const p=new RoofPen(71,4.72,-58,t.rails);p.light(-2.4,.2,2.1,1.5).air(-3.6,-3.9).air(-2.1,-3.9).box(-.2,-3.9,2.4,.32,.1,.4,M.metal).solid(-.2,-3.9,2.4,.32,.4).planter(-2.6,4,3.4,.7,K.woodD,5).benchZ(4,2.6,2.4).vent(1.6,-4.1);
 const q=new RoofPen(524,4.52,-182.5,t.rails);q.light(-2.4,.2,2.1,1.5).air(-3.6,-3.4).air(-2.1,-3.4).vent(-.7,-3.6).bench(2.6,2.9,2).planter(-2.2,3.1,3,.7,K.woodD,9);return p.done(t)+q.done(t);}
/** The arcade's flat top: roof lights and planters. */
function arcade(t:RoofLifeTools){const p=new RoofPen(103,9.12,-59.2,t.rails);p.light(-2.9,-.4,2.3,1.6).light(2.9,-.4,2.3,1.6).planter(-2.4,2.9,4,.7,K.woodD,51).bench(2.2,2.9,2.2).air(-4.4,-2.9).air(-2.9,-2.9).vent(4.2,-2.9);return p.done(t);}
function kitShop(t:RoofLifeTools){const p=new RoofPen(170,8.23,-177,t.rails);p.light(-15.9,-3.6,2.2,1.4).air(-16.6,3.2).air(-15.1,3.2).planter(4,-5.1,9,.7,'#ea8a3e',19).light(15.4,-3.4,1.6,2.2).light(-6,.2,2.6,1.8).light(8,.2,2.6,1.8);return p.done(t);}
/** The Ball Pump: ball cages waiting for air, a roof light, a bench. */
function ballPump(t:RoofLifeTools){const p=new RoofPen(-64,7.23,22,t.rails);p.light(-2.6,-.6,2.6,1.8).planter(-2.6,4,4.4,.7,K.woodD,23).cage(4.9,2,ACCENTS.brick,2).cage(4.9,3.5,K.wood,7).cage(4.9,.5,K.teal,11).benchZ(3.2,3.9,1.8);return p.done(t);}
function cafes(t:RoofLifeTools){const p=new RoofPen(200,6.73,-45,t.rails);p.boards(-6,3.6,-4.6,4.8);p.table(-4.2,-2.6,ACCENTS.olive,2).table(-.2,-2.2,K.coral,5).table(-3.4,2.2,K.coral,9).table(1,2.4,ACCENTS.olive,12).planter(-1.4,5.25,8.6,.65,K.woodD,4).planter(-6.35,0,.65,6.4,K.woodD,15).air(5.6,2.4).vent(5.4,.8);
 const q=new RoofPen(-70,4.73,82,t.rails);q.boards(-5.3,1.4,-3.9,4.2).table(-3.6,-2,ACCENTS.navy,3).table(-.6,2.2,ACCENTS.navy,8).bench(-3.6,3.5,2.2).planter(4,3.5,2.6,.7,K.woodD,6);return p.done(t)+q.done(t);}

/** Everything (world.ts, comic look only). Returns the triangles by part (tests, the cost table). */
export function buildRoofLife(t:RoofLifeTools){return {museum:museum(t)+museumWest(t),school:school(t)+schoolWings(t),shops:konbinis(t)+arcade(t)+kitShop(t)+ballPump(t)+cafes(t),streets:ROOF_ROWS.reduce((s,r,i)=>s+street(t,r,i),0)};}
