// THE COVE'S SKIN (HILLS-3, Dec 30 2026): one ground over the headland, the bay's corner and the bank between them and the rails. The first
// shape (headland.ts, loft.ts) still gives the outline, the rock faces and the height of the hill; what one sees and walks on between them is
// this: evenly laid triangles over one height, so
//  - the beach lies as flat at the water as the town's (the waves run up on it) and the sand climbs into the hill without a wall;
//  - the hill runs out to nothing at both ends (it stood there with a cut face 0.8 m high: nobody could walk on);
//  - spurs with hollows between them come down to the bay; a foot trail goes up from the beach and along the back;
//  - on the south side, closed rock before, a gully with sand in its mouth lets a swimmer ashore.
// The SHORE LINE is not made here and does not move: bay.ts takes it from the first shape.
import {ISLAND_SHORE,TRACK,insidePolygon,ringDistance,smooth} from './deps';
import {headland,ENDS,GAP,LOOKOUT,rocky} from './headland';
export {rockPair} from './headland';
import {coveShore,newLand,onNewLand} from './bay';
import {coveLift,crestHeight,seaSide,COVE,COVE_BOX} from './cove';
import {heightField,type Field} from './field';
import {liftGrid} from './drape';
import {jit,mix,sm,softFaces,PAINT,mixc,type Loft,type P2,type Shell} from './loft';
/** The drawn sand lies this far under the height one walks at (fields.ts; groundDrop.ts puts the feet down by the same). */
export const DROP=.105;
type Line=readonly (readonly [number,number])[];
/** Nearest place on an open line: metres, how far along (0..1), side (+ = left of the way), beyond an end. */
export function near(l:Line,x:number,z:number){let best=1e9,at=0,side=1,end=false,sum=0;for(let i=1;i<l.length;i++){const [ax,az]=l[i-1],dx=l[i][0]-ax,dz=l[i][1]-az,q=dx*dx+dz*dz||1,L=Math.sqrt(q),u=((x-ax)*dx+(z-az)*dz)/q,t=Math.max(0,Math.min(1,u)),d=(x-ax-t*dx)**2+(z-az-t*dz)**2;if(d<best){best=d;at=sum+t*L;side=dx*(z-az)-dz*(x-ax)>=0?1:-1;end=i===1&&u<0||i===l.length-1&&u>1;}sum+=L;}return {d:Math.sqrt(best),t:at/(sum||1),side,end,length:sum};}
/** Foot trails: from the beach round the bay's corner up to the lookout, and from the back. The sand line people walked. */
export const TRAILS:readonly {line:Line;half:number}[]=[
 {line:[[20.2,186.5],[18.9,193],[17.2,199.5],[14.4,205.4],[10.6,210.4],[6.2,214.4],[1,217.2],[-4.8,219],[-10.8,220.3],[-17,220.9],[-23,220.4]],half:.62},
 {line:[[42.4,231.2],[38,231.3],[33.4,230.2],[28,228],[20.6,225.2],[12.4,223],[5,221],[-1,219.2],[-4.8,219]],half:.56}];
/** Spurs (+) and hollows (-) on the side of the bay: line down the slope, metres up, how wide. */
const FOLDS:readonly {line:Line;up:number;w:number}[]=[
 {line:[[17,215],[14.6,207],[12.2,201]],up:.55,w:2.9},{line:[[12,216.5],[9.4,209],[7.2,203.6]],up:-.62,w:2.6},{line:[[6.4,218.6],[3.8,211],[2.6,205.6]],up:.95,w:3},
 {line:[[.6,217],[-1.8,211],[-2.8,206.6]],up:-.85,w:2.7},{line:[[-5.4,218.6],[-7.6,212.4],[-8,207.4]],up:.85,w:2.8},{line:[[-11.8,217.6],[-13.2,212],[-13.4,207.6]],up:-.65,w:2.5},
 {line:[[24,221],[21,213],[19.6,206]],up:-.4,w:3},{line:[[-2,226],[-3,229]],up:-.35,w:2.6},{line:[[14.5,225.6],[13.5,229]],up:.35,w:2.4}];
/** The gully on the south side: from the water up to the trail; its bottom's half width and how high it comes. */
export const GULLY:{line:Line;half:number;top:number}={line:[[4,232.6],[4.4,230.2],[6.2,227.6],[9.4,225.2],[12.4,223.2]],half:1.2,top:4.8};

let old:Field|null=null,shore:Line|null=null,flat:{at(x:number,z:number):number}|null=null,ringPts:readonly P2[]|null=null,sign=0,hull:Border[]|null=null;
const first=()=>old??=heightField({pos:softFaces(headland())},{step:.5,standable:0,climb:99}),ringOf=()=>ringPts??=newLand();
/** The water's edge as one line: what lies inside the other land is left out. */
const coast=()=>shore??=(()=>{const mine=new Set<P2>(ringOf());return coveShore().filter(p=>mine.has(p)?!insidePolygon(ISLAND_SHORE,p.x,p.z):!onNewLand(p.x,p.z)).map(p=>[p.x,p.z] as const);})();
const INSIDE=()=>sign||=near(coast(),4,222).side;
/** The bank behind the sand and the knolls (old land), 0 elsewhere. */
export const bankAt=(x:number,z:number)=>x<COVE_BOX.minX||x>COVE_BOX.maxX||z<COVE_BOX.minZ||z>COVE_BOX.maxZ?0:(flat??=liftGrid(coveLift,{...COVE_BOX},1)).at(x,z);
/** Metres inland of the water's edge, below 0 outside. */
export function inland(x:number,z:number){const n=near(coast(),x,z);return n.side*INSIDE()*n.d;}
/** The first shape's height with its facets smoothed out; beside a brink the missing side is taken from the other one. */
function hill(x:number,z:number){const f=first(),c=f.at(x,z);if(c!==c)return c;let s=c,w=1;for(const r of [1,2.1])for(let k=0;k<3;k++){const a=k*Math.PI/3+r,u=r*Math.cos(a),v=r*Math.sin(a),p=f.at(x+u,z+v),q=f.at(x-u,z-v),e=1/(1+r*r*.6);if(p===p&&q===q){s+=(p+q)*e;w+=2*e;}else{s+=2*c*e;w+=2*e;}}return s/w;}
/** 0 on the hill's two ends, 1 where it stands whole. */
const run=(x:number,z:number)=>smooth((Math.hypot(x-18.6,z-181.4)-3.4)/14.5)*smooth((Math.hypot(x-39,z-233)-1.6)/13);
/** 1 behind a beach, 0 behind a rock face. */
function sandy(x:number,z:number){const c=headland().cols,r=ringOf();let best=1e9,v=1;for(let i=0;i<r.length;i++){const j=(i+1)%r.length;if(c[i].land||c[j].land)continue;const dx=r[j].x-r[i].x,dz=r[j].z-r[i].z,t=Math.max(0,Math.min(1,((x-r[i].x)*dx+(z-r[i].z)*dz)/(dx*dx+dz*dz||1))),d=(x-r[i].x-t*dx)**2+(z-r[i].z-t*dz)**2;if(d<best){best=d;v=1-sm(.3,1.6,mix(c[i].rock,c[j].rock,t));}}return v;}
const union=(a:number,b:number)=>{const k=Math.max(0,Math.min(1.3,2.2*Math.min(a,b)));return Math.max(a,b)+(k>0?Math.max(0,k-Math.abs(a-b))**2/(4*k):0);};
/** Where the rock runs out at the back of the hill (28, 231.5) the ground comes down to the water within a few metres. It ended in a brink a metre
 *  high there, and a bike that cut the corner fell off it. */
const backFoot=(x:number,z:number)=>.1+.26*Math.max(0,inland(x,z))+.34*Math.max(0,28.4-x);
/** The gully's surface at a place (walk height): its bottom, banks beside it that begin gently; without end where it is not. */
function gully(x:number,z:number){if(x>21&&z>226)return backFoot(x,z);const g=near(GULLY.line,x,z);if(g.d>7.5||x<-5)return 1e3;const a=g.t*g.length-2.6,u=Math.max(0,Math.min(1,a/(g.length-2.6))),w=Math.max(0,g.d-GULLY.half);return .02+GULLY.top*(.62*u+.38*smooth(u))+w*.55+.1*w*w;}
/** The back of the hill: its sand goes on under the water for this many metres, so that no edge of it shows in the shallows at any stage of the wash. */
const APRON=2.7;
/** Its water's edge winds a little (metres): it ran from corner to corner of the outline. */
const winds=(x:number,z:number,d:number)=>z>226&&x>-1&&x<39?(.40*Math.sin(x*1.02+.9)+.20*Math.sin(x*2.3-z*.6))*sm(4.5,1.2,Math.abs(d+.6))*sm(39,35.5,x):0;
/** The height before anything is worn into it. */
function rough(x:number,z:number,d0:number){const b=bankAt(x,z),d=d0+winds(x,z,d0);
 // the beach as the town's: under the water, the rounded edge, four flat metres
 const sand=(d<0?-.125+d*.268:d<.5?-.125+d*.04:-.105+.05*sm(.5,4.6,d))+DROP;if(d<-.2)return sand;
 let h=hill(x,z);h=h===h?Math.max(0,h+DROP):0;const s=sandy(x,z),r=run(x,z);h*=r*mix(1,smooth((d-3.7)/9),s);
 // folds, only on the open slope: none at the beach, the rock's edge, the lookout
 const open=sm(5,9.5,d)*sm(3.5,8,Math.hypot(x-LOOKOUT.x,z-LOOKOUT.z))*r;if(open>0){let f=0;for(const q of FOLDS){const n=near(q.line,x,z);if(n.d<q.w*2.4)f+=q.up*Math.exp(-n.d*n.d/(q.w*q.w))*(n.end?.6:1)*sm(0,.3,n.t+.12)*sm(1.12,.72,n.t);}h+=f*open;}
 h=Math.max(sand,union(Math.max(0,h),b));
 const g=gully(x,z);if(g<h+1)h=Math.max(sand,Math.min(g,h)-Math.max(0,1-Math.abs(g-h))**2/4);return h;}
/** The back of the hill is gentle enough to ride (Dec 30 2026): the gully's sides stood at more than 45 degrees and met the rock in an upright edge. Earth slides from the steep places down to the gentle ones until none is steeper than
 *  SLOPE. Only there (z > EASED): the bay's side, the trail and the lookout keep their shape to the centimetre, the owner likes it ("Cove looks good"). Worked out once on a grid of EASE m, read as what it adds to `rough`. */
const SLOPE=.52,EASED=[223,226] as const,EASE=1.5,EB={x:-13,z:219,w:42,h:11};
let slid:Float32Array|null=null;
function ease(x:number,z:number){const {w,h}=EB,S=slid??=(()=>{const n=w*h,v=new Float32Array(n),free=new Float32Array(n);for(let k=0;k<n;k++){const X=EB.x+k%w*EASE,Z=EB.z+Math.floor(k/w)*EASE,d=inland(X,Z);if(d<-.2||sandy(X,Z)<.6&&hill(X,Z)!==hill(X,Z)&&gully(X,Z)>2.5){v[k]=NaN;/* the sea, a rock face: nothing slides there */continue;}v[k]=rough(X,Z,d);
   free[k]=sm(EASED[0],EASED[1],Z)*sm(-12,-7,X)*mix(sm(.3,1.5,d),sm(3.2,4.6,d),sandy(X,Z))*sm(5.2,7.5,seaSide(X,Z))*sm(2.6,4,Math.hypot(X-LOOKOUT.x,Z-LOOKOUT.z))*Math.max(sm(1.6,3.4,near(GULLY.line,X,Z).d),sm(3,5.5,d));/* the gully's mouth stays a beach */}
  const o=v.slice(),pairs=[[1,EASE],[w,EASE],[w+1,EASE*Math.SQRT2],[w-1,EASE*Math.SQRT2]];for(let t=0;t<60;t++)for(const [s,l] of pairs)for(let k=0;k<n-s;k++){const e=Math.abs(v[k+s]-v[k])-SLOPE*l;if(!(e>0)||s!==w&&Math.abs((k+s)%w-k%w)>1)continue;const up=v[k+s]>v[k]?k+s:k,to=up===k?k+s:k;v[up]-=e*.3*free[up];v[to]+=e*.3*free[to];}
  for(let k=0;k<n;k++){const q=v[k]-o[k];v[k]=q===q?q:0;}return v;})();
 const u=(x-EB.x)/EASE,q=(z-EB.z)/EASE,i=Math.floor(u),j=Math.floor(q);if(i<0||j<0||i>=w-1||j>=h-1)return 0;const a=u-i,b=q-j,k=j*w+i;return (S[k]*(1-a)+S[k+1]*a)*(1-b)+(S[k+w]*(1-a)+S[k+w+1]*a)*b;}
/** The height one walks at. */
export function skin(x:number,z:number){const d=inland(x,z);let h=rough(x,z,d);if(d<-.2)return h;h+=ease(x,z);
 // the trail is worn in, the lookout trodden level
 for(const t of TRAILS){const n=near(t.line,x,z);if(!n.end&&n.d<1.5)h-=.07*smooth(1-n.d/1.5)*Math.min(1,h);}
 const L=Math.hypot(x-LOOKOUT.x,z-LOOKOUT.z);if(L<4.6)h=mix(LOOKOUT.y+DROP,h,smooth((L-2.5)/2.1));return h;}
const wob=(x:number,z:number)=>.62*Math.sin(x*.47+1.9*Math.sin(z*.19))+.5*Math.sin(z*.61-x*.23+.8)+.3*Math.sin((x+z)*1.07);
/** The bank's own grass: metres into the belt along its crest, which narrows to nothing where the bank is low. */
export function crestGrass(x:number,z:number){const H=crestHeight(x,z);if(H<.4)return -9;const t=seaSide(x,z),w=wob(x,z),thin=2.6*sm(.95,.5,H),reach=COVE.clear+H*1.5/COVE.bank;return Math.max(-9,Math.min(t-(COVE.clear+1.5)-.35*w-thin*.35,reach+1.2+.9*w-t-thin*.65));}
/** The skin's edges on the old sand, in the south-east and at the bay's corner: the hill's grass runs out before them in tongues, only the
 *  bank's belt goes on (it was cut off there along a ruler's line). */
const LAST:Line=[[42.6,233.4],[46,231.8],[45.3,227.6]],NORTH:Line=[[27,186.6],[24,184.2],[21,181.8],[18.8,179.6]];
const seam=(x:number,z:number,w:number)=>Math.min(near(LAST,x,z).d,near(NORTH,x,z).d)*.72-1.7-.45*w;
/** On the skin: metres into the grass (below 0 = on the sand), without the trails. */
export function grass(x:number,z:number,h:number){const d=inland(x,z),w=wob(x,z),crest=Math.min(crestGrass(x,z),d-4.6-.4*w);
 // the hill: behind the beach, where it has begun to rise; never closer to the rails than the bank's belt
 const g=near(GULLY.line,x,z),mouth=g.d<6&&x>-5?mix(g.d-GULLY.half-.7-.35*w,9,smooth((g.t-.36)/.3)):9;
 return Math.max(-9,Math.min(9,Math.max(crest,Math.min(mix(Math.max(0,d)+.9,d-5.6-.75*w,sandy(x,z)),seaSide(x,z)-(COVE.clear+1.6)-.35*w,(h-.42-.1*w)*3.4,seam(x,z,w))),mouth));}

// ------------------------------------------------------------------------------------------------ the border, and the rock's ends
type Border={x:number;z:number;y:number;kind:0|1|2};
const foot=(i:number):[number,number,number]=>{const e=headland().cols[i].pts[0],p=ringOf()[i],l=Math.hypot(e[0]-p.x,e[2]-p.z)||1;if(i>=GAP[0]){const z=p.z+APRON;return [p.x,skin(p.x,z)-DROP,z];}return [p.x+(e[0]-p.x)/l*1.6,-.554,p.z+(e[2]-p.z)/l*1.6];};
/** The south side's water's edge (z) at x, on the outline. */
const edgeZ=(x:number)=>{const r=ringOf();for(let i=GAP[0];i<47;i++)if(r[i].x<=x&&r[i+1].x>x)return mix(r[i].z,r[i+1].z,(x-r[i].x)/(r[i+1].x-r[i].x));return r[47].z;};
/** Rock and sand meet along an uneven line: a corner between the foot (0) and the top (1) steps aside by so much (metres along the shore). */
const RAGGED:readonly (readonly number[])[]=[[0,0,0,0,0,0,0],[0,.35,-.15,.5,.1,.45,0],[0,-.4,.1,-.55,-.05,-.4,0],[0,.45,.05,.6,.2,.5,0]];
let faces:Loft|null=null;
/** The rock as it is drawn: the first shape's columns, at its ends the line down to the beach. */
export const rockLoft=():Loft=>faces??=(()=>{const L=headland(),k=L.skirt;return {...L,cols:L.cols.map((c,i)=>{const t=c.pts[k];if(!ENDS.includes(i)){if(!rocky(i))return c;const g=gully(t[0],t[2])-DROP,low=c.pts[0][1],e=Math.min(0,ease(t[0],t[2]));if(g>=t[1]+1&&e>-.02)return c;const s=((g>=t[1]+1?t[1]:Math.min(g,t[1])-Math.max(0,1-Math.abs(g-t[1]))**2/4)+e-low)/(t[1]-low);return {...c,pts:c.pts.map(p=>[p[0],low+(p[1]-low)*s,p[2]] as [number,number,number])};}const f=foot(i),y=skin(t[0],t[2])-DROP;return {...c,pts:c.pts.map((p,j)=>{if(j>k)return p;const u=j/k,x=mix(f[0],t[0],u)+RAGGED[ENDS.indexOf(i)][j],z=mix(f[2],t[2],u);return [x,j===k?y:j?skin(x,z)-DROP:f[1],z] as [number,number,number];})};})};})();
/** Rails' side of the skin, metres from the rail. */
const SIDE=4.7;
/** The skin's border, counted once: 0 the foot under the water, 1 the tops of the rock faces, 2 the old sand (it dips under that). */
export function border():Border[]{const L=rockLoft(),c=L.cols,n=c.length,k=L.skirt,out:Border[]=[],put=(p:readonly number[],kind:0|1|2)=>out.push({x:p[0],y:p[1],z:p[2],kind}),last=c.findIndex(q=>q.land);
 for(const i of [n-1,...Array.from({length:last},(_,i)=>i)]){if(c[i].land)continue;if(!rocky(i)){if(i>45||i===GAP[1])continue;put(foot(i),0);continue;}
  const e=ENDS.indexOf(i),line=c[i].pts.slice(0,k+1);if(e<0)put(c[i].pts[k],1);else if(e===0)for(const j of [0,2,4,k])put(line[j],j?1:0);else if(e===2)for(let j=0;j<=k;j++)put(line[j],j?1:0);else for(let j=k;j>=0;j--)put(line[j],j?1:0);
  // the sand's foot under the water, from rock to rock and from the last rock to the old beach
  if(e===1||e===3){const a=line[0][0],b=e===1?L.cols[GAP[2]].pts[0][0]:36.9,m=Math.round((b-a)/1.25);for(let q=1;q<(e===1?m:m+1);q++){const x=mix(a,b,q/m),z=edgeZ(x)+APRON+.45*Math.sin(Math.PI*q/m)+.2*Math.sin(x*2.1);put([x,skin(x,z)-DROP,z],0);}}}
 const low=(x:number,z:number)=>put([x,bankAt(x,z)-DROP-.08,z],2);put([39.6,-.2,234.9],2);low(42.6,233.4);low(46,231.8);
 // along the rails, the sea's side
 const rail:P2[]=[];let far=9;for(let i=0;i<TRACK.n;i++){const x=TRACK.x[i],z=TRACK.z[i];if(!(x>28&&x<58&&z>184&&z<228))continue;if(i)far+=Math.hypot(x-TRACK.x[i-1],z-TRACK.z[i-1]);if(far<2.6)continue;const nx=-TRACK.tz[i],nz=TRACK.tx[i],q=seaSide(x+nx,z+nz)>seaSide(x-nx,z-nz)?1:-1,p={x:x+nx*q*SIDE,z:z+nz*q*SIDE};if(p.x>45.4||p.z<188.6)continue;far=0;rail.push(p);}
 if(rail.length&&rail[0].z<rail[rail.length-1].z)rail.reverse();for(const p of rail)low(p.x,p.z);
 for(const [x,z] of [[27,186.6],[24,184.2],[21,181.8],[18.8,179.6]])low(x,z);put([15.3,-.56,179.2],2);return out;}
const insideHull=(x:number,z:number)=>{const h=hull??=border();let c=false;for(let i=0,j=h.length-1;i<h.length;j=i++){const a=h[i],b=h[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)c=!c;}return c;};
export const onSkin=(x:number,z:number)=>x>-36&&x<48&&z>178&&z<237&&insideHull(x,z);
/** The new ground stands this much over the old one, so that neither shows through the other; nothing at its rims, where it goes down into the old sand. */
const over=(x:number,z:number)=>Math.min(1,bankAt(x,z)/1.2),rise=(x:number,z:number)=>{const b=over(x,z);return (.13+.17*b)*smooth(ringDistance(hull!,x,z)/(1.5+.7*b))*sm(2,6,inland(x,z));};

// ------------------------------------------------------------------------------------------------ triangles
/** Delaunay (Bourke): points sorted by x, triangles that can no longer change are put aside. Answer: corner numbers. */
export function delaunay(P:readonly P2[]):number[]{const n=P.length,o=[...P.keys()].sort((a,b)=>P[a].x-P[b].x),big=[{x:-4e3,z:-3e3},{x:4e3,z:-3e3},{x:0,z:6e3}],at=(i:number)=>i<n?P[i]:big[i-n],done:number[][]=[];
 const make=(a:number,b:number,c:number)=>{const A=at(a),B=at(b),C=at(c),bx=B.x-A.x,bz=B.z-A.z,cx=C.x-A.x,cz=C.z-A.z,D=2*(bx*cz-bz*cx),q=bx*bx+bz*bz,w=cx*cx+cz*cz,ux=(cz*q-bz*w)/D,uz=(bx*w-cx*q)/D;return [a,b,c,A.x+ux,A.z+uz,ux*ux+uz*uz];};
 let open=[make(n,n+1,n+2)];for(const i of o){const {x,z}=P[i],edge=new Map<number,[number,number]|null>(),keep:number[][]=[];
  for(const t of open){const dx=x-t[3];if(dx>0&&dx*dx>t[5]){done.push(t);continue;}if(dx*dx+(z-t[4])**2>=t[5]){keep.push(t);continue;}for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){const k=a<b?a*8192+b:b*8192+a;edge.set(k,edge.has(k)?null:[a,b]);}}
  open=keep;for(const e of edge.values())if(e)open.push(make(e[0],e[1],i));}
 return [...done,...open].filter(t=>t[0]<n&&t[1]<n&&t[2]<n).flatMap(t=>[t[0],t[1],t[2]]);}
const LIGHT=[-288,252,198].map(v=>v/Math.hypot(288,252,198));
/** One corner of the ground. `n`: the way it faces, `bulge`: metres over its neighbours (spurs are painted lighter, hollows darker: their form shows in the shade too). */
export function corner(out:Shell,x:number,y:number,z:number,n:readonly number[],g:number,d:number,bulge=0){const [a,w]=trailAt(x,z),f=n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2],k=1+.22*sm(.6,.95,f)-.16*sm(.62,.2,f)+Math.max(-.24,Math.min(.24,bulge*1.5)),c=mixc(PAINT.sand,PAINT.lawn.map(v=>v*k),g>0&&a>w?1:0);
 out.pos.push(x,y,z);out.nor.push(n[0],n[1],n[2]);out.col.push(c[0],c[1],c[2]);out.mix.push(g,a,w,k);out.shore.push(Math.max(-3,Math.min(30,d)));}
/** Where the trails run at (x, z): metres from the middle, half width (0 away from them). Corners of the skin lie on the middle lines, so the width holds between them. */
export function trailAt(x:number,z:number):[number,number]{let best=9,o:[number,number]=[9,0];for(const t of TRAILS){const n=near(t.line,x,z);if(n.d>=best||n.end&&n.t<.5)continue;best=n.d;o=[n.d,n.d>3?0:t.half*(.86+.2*Math.sin(n.t*41))*sm(-.4,3.4,n.t*n.length)];}
 const L=Math.hypot(x-LOOKOUT.x,z-LOOKOUT.z);if(L<5&&L-1.9<o[0]-o[1])o=[L,L<4?1.9:0];return o;}
export const bankNormal=(x:number,z:number)=>{const e=.5,gx=bankAt(x+e,z)-bankAt(x-e,z),gz=bankAt(x,z+e)-bankAt(x,z-e),q=Math.hypot(gx,1,gz);return [-gx/q,1/q,-gz/q];};
/** Where the skin meets the bank's sheet (bankSheet.ts) the light goes over to the sheet's within RIM m, or the seam shows as a line. */
const RIM=2.2;
function rimNormal(x:number,z:number,n:readonly number[],d:number){const k=1-smooth(d/RIM);if(k<=0)return n;const b=bankNormal(x,z),o=n.map((v,i)=>mix(v,b[i],k)),l=Math.hypot(o[0],o[1],o[2]);return o.map(v=>v/l);}
/** The skin's triangles. */
export function laySkin(out:Shell):Shell{const B=hull??=border(),P:{x:number;z:number;y:number|null}[]=B.map(p=>({x:p.x,z:p.z,y:p.y}));
 // corners: the border, lines along the beach and up the gully, then an even spread
 const cell=2.4,box=new Map<number,number[]>(),key=(x:number,z:number)=>Math.floor((x+60)/cell)*512+Math.floor((z-150)/cell),file=(i:number)=>{const k=key(P[i].x,P[i].z),l=box.get(k);if(l)l.push(i);else box.set(k,[i]);};P.forEach((_,i)=>file(i));
 const free=(x:number,z:number,r:number)=>{const i=Math.floor((x+60)/cell),j=Math.floor((z-150)/cell);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const q of box.get((i+a)*512+j+b)??[])if((P[q].x-x)**2+(P[q].z-z)**2<r*r)return false;return true;},
  add=(x:number,z:number,r:number)=>{if(insideHull(x,z)&&free(x,z,r)){P.push({x,z,y:null});file(P.length-1);}};
 add(LOOKOUT.x,LOOKOUT.z,.5);for(let k=0;k<7;k++)add(LOOKOUT.x+2*Math.cos(k*.898),LOOKOUT.z+2*Math.sin(k*.898),1);
 const off=(x:number,z:number)=>TRAILS.every(t=>near(t.line,x,z).d>1.3);for(const {line:q} of TRAILS){let left=0;for(let i=1;i<q.length;i++){const dx=q[i][0]-q[i-1][0],dz=q[i][1]-q[i-1][1],l=Math.hypot(dx,dz);for(;left<l;left+=2.35)add(q[i-1][0]+dx*left/l,q[i-1][1]+dz*left/l,1.2);left-=l;}}
 const c=coast(),I=INSIDE();for(const [from,gap,r] of [[0,2.2,.9],[3.9,2.3,1.4],[7,2.4,1.6]])for(let i=1;i<c.length;i++){const [ax,az]=c[i-1],dx=c[i][0]-ax,dz=c[i][1]-az,l=Math.hypot(dx,dz)||1,m=Math.max(1,Math.round(l/gap));for(let k=0;k<m;k++){const x=ax+dx*k/m-dz/l*I*from,z=az+dz*k/m+dx/l*I*from;if(insideHull(x,z)&&sandy(x,z)>.35&&Math.abs(inland(x,z)-from)<.5&&off(x,z))add(x,z,r);}}
 for(const s of [-1.7,-1.05,-.45,.25,1.1])for(let x=1.6;x<37;x+=1.1){if(x>6.9&&x<27.8)continue;const u=x+(s*10%2)*.35;add(u,edgeZ(u)-s,.72);}
 for(let i=1,q=GULLY.line;i<q.length;i++)for(let k=0;k<3;k++)for(const s of [0,1,-1]){const dx=q[i][0]-q[i-1][0],dz=q[i][1]-q[i-1][1],l=Math.hypot(dx,dz)||1;add(q[i-1][0]+dx*k/3-dz/l*s*1.5,q[i-1][1]+dz*k/3+dx/l*s*1.5,1.05);}
 for(let i=0;i<TRACK.n;i++){const x=TRACK.x[i],z=TRACK.z[i];if(x<28||x>58||z<184||z>228)continue;const nx=-TRACK.tz[i],nz=TRACK.tx[i],k=seaSide(x+nx,z+nz)>seaSide(x-nx,z-nz)?1:-1;for(const d of [5.7,6.8,8,9.5])add(x+nx*k*d,z+nz*k*d,.95);}
 for(let row=0,z=179;z<237;z+=2.02,row++)for(let x=-36+(row%2)*1.17;x<48;x+=2.34){const u=x+(jit(row*61+x,1)-.5)*.7,v=z+(jit(row*61+x,2)-.5)*.7;if(off(u,v))add(u,v,1.78);}
 // the heights: `pos` as drawn, `bare` without the rise over the old ground and the dip at the rims, for the light
 const n=P.length,T=delaunay(P),pos=new Float32Array(n*3),bare=new Float32Array(n),nor=new Float32Array(n*3),sum=new Float32Array(n*2),keep:number[]=[];P.forEach((p,i)=>{const h=p.y!==null&&B[i].kind<2?p.y:skin(p.x,p.z)-DROP;bare[i]=h;pos.set([p.x,p.y??h+rise(p.x,p.z),p.z],i*3);});
 for(let t=0;t<T.length;t+=3){const a=T[t];let b=T[t+1],d=T[t+2];const A=P[a],C=P[b],D=P[d],area=(C.z-A.z)*(D.x-A.x)-(C.x-A.x)*(D.z-A.z);if(Math.abs(area)<.05||!insideHull((A.x+C.x+D.x)/3,(A.z+C.z+D.z)/3))continue;if(area<0)[b,d]=[d,b];keep.push(a,b,d);
  const p=P[a],q=P[b],r=P[d],ux=q.x-p.x,uy=bare[b]-bare[a],uz=q.z-p.z,vx=r.x-p.x,vy=bare[d]-bare[a],vz=r.z-p.z,m=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];for(const [i,j,k] of [[a,b,d],[b,d,a],[d,a,b]]){for(let s=0;s<3;s++)nor[i*3+s]+=m[s];sum[i*2]+=bare[j]+bare[k];sum[i*2+1]+=2;}}
 const base=out.pos.length/3,rim:Line=B.filter(p=>p.kind===2).map(p=>[p.x,p.z] as const);for(let i=0;i<n;i++){const o=i*3,x=pos[o],y=pos[o+1],z=pos[o+2],l=Math.hypot(nor[o],nor[o+1],nor[o+2])||1,g=grass(x,z,y+DROP);corner(out,x,y,z,rimNormal(x,z,[nor[o]/l,nor[o+1]/l,nor[o+2]/l],near(rim,x,z).d),g,inland(x,z),i<B.length||!sum[i*2+1]?0:bare[i]-sum[i*2]/sum[i*2+1]);}
 for(const i of keep)out.index.push(base+i);return out;}
/** Further than 1.7 m inside the skin's border: the bank's sheet runs under it that far. */
export const deepOnSkin=(x:number,z:number)=>onSkin(x,z)&&ringDistance(hull??=border(),x,z)>1.7;
