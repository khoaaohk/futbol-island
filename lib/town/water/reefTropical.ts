/**
 * REEF-TROPICAL (Dec 23 2026, part of sea_surf, on since Dec 24; _recovery-nov20/REEF-TROPICAL.md). Owner: "the coral area of the ocean doesn't look great yet, need to be more tropical". A lazy piece, handed
 * over through reefSwitch.ts before the island is built; clearWindow.ts (the see-through window over the shallows) then draws this reef in place of its even scatter.
 *  - Bodies: the reef is a set of patches on a world grid (seeded: the same reef at the same place every time): small gardens and sea grass meadows near the beach, spurs that run out to sea with sand channels
 *    between them, a broken wall of big heads outside; stretches of coast that are thick with it and stretches of clean sand. `patchAt` is the one place that decides.
 *  - Map: the patches are painted into ONE small picture round the window (256 x 256, 1 m a texel, redrawn when the window steps on): the living turf, each patch in its leading colour. The bed reads it, so a reef
 *    keeps its shape as far as one sees, also past the last modelled coral.
 *  - Corals: five clusters (heads with tubes, staghorn with a fan, tables, whole far patches, grass), one instanced draw each, two colours a piece; nearest patches first until the triangle budget is spent (REEF.budget, not above the old scatter's).
 *  - Light: own small programs in the surf water's colours (uSf, seaSurfText.ts): no lamps, no tone mapping, 2 to 4 picture reads for the bed and 1 for a coral (the old ones: 5 and 3, and the whole lamp block).
 */
import * as T from 'three';
import {SEA_SURF} from '../../graphics/seaSurf';
import {FOAM_M} from '../../graphics/islandSea';
import {CLEAR_WIN_GLSL,CLEAR_WIN_UNIFORMS,WATER_UNIFORMS,clearWinNoise} from '../../graphics/waterSurface';
import {UW_SURFACE,uwDepthAt} from '../fishing/underwater';
import {distanceToLandableDeck} from '../landableDecks';
import {cove} from '../shoreHills/gate';
import {Shape,dice,rgb,type Paint,type V3} from '../../under/shapes';

export const REEF={cell:9.2,map:256,floor:4.2,/** triangles of coral and grass: [desktop tier 0, phones and tier 1] */budget:[21700,7560] as const,/** west of the new stadium coast */west:908,/** see scatter: less coral west of x (phones); under `few` patches `each` triangles a patch and no fish */sparse:{x:-360,less:850,few:8,each:142},maxPieces:260,/** from here on a patch is one piece (m from a point a little before the eye) */off:[62,34] as const,/** the eye's way (m) after which the pieces are dealt anew */step:7,top:.42} as const;
/** The middle-sized bays of the lagoon's edge (JS and GLSL the same). */
const bay=(x:number,z:number)=>.5+.5*Math.sin(x*.24+1.7*Math.sin(z*.2))*Math.sin(z*.29+1.7*Math.sin(x*.17));
/** The uneven outer edge of the lagoon: bays, tongues, broken pieces (JS and GLSL the same). Never under .85: seeRect.ts counts on it. */
export const reefK=(x:number,z:number)=>.85+.15*clearWinNoise(x,z)+.34*bay(x,z);
const WIN_D='float n=clearWinW(xz,.07,.045,31.);return d>0.?d*(.85+.35*n):d;',WIN_D_TO='float n=clearWinW(xz,.07,.045,31.),m=.5+.5*sin(xz.x*.24+1.7*sin(xz.y*.2))*sin(xz.y*.29+1.7*sin(xz.x*.17));return d>0.?d*(.85+.15*n+.34*m):d;';
export const REEF_WIN_GLSL=CLEAR_WIN_GLSL.replace(WIN_D,WIN_D_TO);
/** Where a swimmer is: the ocean's own uniforms (an import would add bytes to the first download). */
let swimmer:Record<string,T.IUniform>|null=null;const NOBODY=new T.Vector2();
/** The ocean's finished source: the uneven edge, and how much of the surface stands over the bed: .13 near the sand, .26 further out (at .03 to .12 no ripple could show on it and the sea looked flat: owner, Dec 24 2026). */
export const reefOcean=(s:{fragmentShader:string;uniforms?:Record<string,T.IUniform>})=>{if(s.uniforms?.uSwimXZ)swimmer=s.uniforms;s.fragmentShader=s.fragmentShader.replace(WIN_D,WIN_D_TO).replace('mix(0.08,0.26,','mix(0.13,0.26,').replace('max(max(fo,sfA),uSeaBlue.w)','max(max(fo,sfA),uSeaBlue.w*.32)');};

const lin=(h:string)=>new T.Color(h);
/** Colour families: [lead, second, accent, the living rock under them]. The rock is rosy, never brown: the water takes the red out of a brown and leaves olive (Dec 24). */
export const FAMILIES=[['#ff6a9e','#ffa43c','#a874f2','#f27a92'],['#ff7a30','#ffa566','#ee4a80','#ff8470'],['#9060ee','#ff74b8','#b48cf0','#cf86d8'],['#ff9850','#ff6a4c','#8068ee','#ff8c7e'],['#f0906c','#ffa876','#ff6a9a','#f58aa8'],['#f04068','#ff9050','#ffb890','#ff7874']].map(f=>f.map(lin));
/** The grooved round heads: earthy colours, the plates and branches beside them carry the loud ones. */
/* peach where there was gold: under turquoise water gold reads olive (owner, Dec 24 2026) */
const HEADS=[['#f78fa0','#f3a070'],['#f59c36','#f08a62'],['#e08cc0','#f4a884'],['#f79a58','#ff8088'],['#f39ab4','#f5a27a'],['#f58578','#f09c72']].map(f=>f.map(lin));
const GRASS=['#5fbf6a','#8ccf4e','#3fae7c'].map(lin),MEADOW=lin('#5fb494');
const hash=(i:number,j:number,k:number)=>{let h=Math.imul(i|0,73856093)^Math.imul(j|0,19349663)^Math.imul(k,83492791);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const sm=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};

// ---- the bodies -------------------------------------------------------------------------------------------------------------------
type Field={distance(x:number,z:number):number;lift(x:number,z:number):number};
/** One patch: middle, half sizes, turn (its long side), colour family, sort (0 garden, 1 spur, 2 wall, 3 meadow), shore distance, seed cell. */
export type Patch={x:number;z:number;a:number;b:number;c:number;s:number;fam:number;sort:0|1|2|3;d:number;i:number;j:number;far:number;/** pieces tried so far */done:number};
/** How thick the reef is on this stretch of coast (0 clean sand .. 1). */
export const reefRegion=(x:number,z:number)=>sm(.10,.38,clearWinNoise(x,z,.052,.083,57));
export function patchAt(f:Field,i:number,j:number,out:Patch):boolean{
 const C=REEF.cell,x=(i+.18+.64*hash(i,j,1))*C,z=(j+.18+.64*hash(i,j,2))*C,d=f.distance(x,z);if(!(d>3.4)||d*reefK(x,z)>20)return false;
 const g=reefRegion(x,z),h=hash(i,j,3),q=hash(i,j,4),inner=d<8,wall=d>13;
 if(h>(inner?.08+.50*g:wall?.14+.86*g:.05+.75*g))return false;
 // which way the sea lies: spurs run out to it, the wall runs along the coast
 const gx=f.distance(x+3,z)-f.distance(x-3,z),gz=f.distance(x,z+3)-f.distance(x,z-3),l=Math.hypot(gx,gz)||1,turn=(hash(i,j,5)-.5)*1.1,ct=Math.cos(turn),st=Math.sin(turn);let c=gx/l*ct-gz/l*st,s=gx/l*st+gz/l*ct;
 out.sort=inner?(q<.30?3:0):wall?2:q<.08?3:1;const r=hash(i,j,6);
 if(out.sort===0){out.a=1.7+r*1.3;out.b=1.4+r*.8;}else if(out.sort===3){out.a=3+r*2.4;out.b=1.8+r*1.2;[c,s]=[-s,c];}else if(out.sort===1){out.a=4.2+r*2.8;out.b=2.2+r*1.2;}else{out.a=4.8+r*3.6;out.b=2.7+r*1.5;[c,s]=[-s,c];}
 out.x=x;out.z=z;out.c=c;out.s=s;out.d=d;out.i=i;out.j=j;
 // neighbours share a colour more often than not: a garden, not confetti
 const n=clearWinNoise(x,z,.031,.058,91);out.fam=Math.floor((n*.999*FAMILIES.length*1.6+(hash(i,j,7)<.3?1+hash(i,j,8)*3:0)))%FAMILIES.length;out.far=out.done=0;return true;}

// ---- the clusters -----------------------------------------------------------------------------------------------------------------
export type ReefKind='head'|'stag'|'table'|'mass'|'grass';
export const REEF_KINDS:ReefKind[]=['head','stag','table','mass','grass'];
const ROCK=rgb('#8a6a66'),TAU=Math.PI*2;
/** Paints corners from `b` on by place: k(x, y, z) = [light tip, shade]. */
const paint=(s:Shape,b:number,k:(x:number,y:number,z:number,i:number)=>[number,number])=>{for(let i=b;i<s.n;i++){const q=k(s.pos[i*3],s.pos[i*3+1],s.pos[i*3+2],i-b);s.m[i*4+1]=q[0];s.m[i*4+2]=q[1];}};
/** The skin's place on the model (metres), so that it has no seam and no star at the top. */
const skin=(s:Shape,b:number,k:(x:number,y:number,z:number)=>[number,number])=>{for(let i=b;i<s.n;i++){const q=k(s.pos[i*3],s.pos[i*3+1],s.pos[i*3+2]);s.p[i*3]=q[0];s.p[i*3+1]=q[1];}};
/** A round grooved head: lit crown, dark foot; the skin is rolled out from the crown. */
function dome(s:Shape,at:V3,r:number,P:Paint,seg:number,rings:number,flat=.84){const b=s.n;s.blob(at,[r,r*flat,r],{pat:2,...P},{seg,rings,rough:.13,freq:1.5,seed:r*9+at[0]*3,low:.76});
 paint(s,b,(x,y)=>{const k=Math.max(0,Math.min(1,(y-at[1])/(r*flat)*.75+.25));return[.34*k*k*k,.34+.66*Math.sqrt(k)];});skin(s,b,(x,y,z)=>{const u=x-at[0],w=z-at[2],l=Math.hypot(u,w)||1,t=Math.atan2(l,(y-at[1])/flat)*r;return[u/l*t+at[0]*3,w/l*t+at[2]*3];});}
/** A table: lobed, drooping rim that catches the light, dark middle and underside. `neck` = its own stalk. */
function plate(s:Shape,at:V3,r:number,h:number,P:Paint,seg:number,w:number,neck=false){const b=s.n,W=seg+1,many=seg>15?1:.4;
 if(neck)s.tube([[at[0],at[1]-.1,at[2]],[at[0],at[1]+h-.2,at[2]]],[r*.15,r*.24],4,P);const c=s.n,lobe=(a:number)=>.13*Math.sin(a*2+w)+.10*many*Math.sin(a*3+w*2.3)+.05*many*Math.sin(a*5+w*4);
 s.lathe(at,[[r*.18,neck?h-.26:-.1],[r,h-.05],[r*.87,h+.02*r],[0,h-.05*r]],seg,{pat:.6,...P},{wob:(a,k)=>1+lobe(a)*(k>.1?1:0),lift:(a,k)=>k>.1&&k<1?(.07*Math.sin(a*2+w*3)+.04*Math.sin(a*3+w))*r*(k>.5?.6:1):0});
 paint(s,b,(x,y,z,i)=>{const j=i<c-b?0:Math.floor((i-c+b)/W);return j<=0?[0,.24]:j===1?[1,1]:j===2?[.10,.96]:[0,.52];});s.soft(c,[at[0],at[1]+h-1.1*r,at[2]],.55);skin(s,b,(x,y,z)=>[x-at[0],z-at[2]]);}
/** A tube sponge: soft swollen lip, dark mouth. */
function pipe(s:Shape,at:V3,r:number,h:number,seg:number,P:Paint,lean:[number,number]){const b=s.n,W=seg+1;s.lathe(at,[[r*.72,0],[r*1.08,h*.92],[r*.88,h],[r*.60,h*.90],[0,h*.4]],seg,{pat:.5,...P},{lean,wob:a=>1+.06*Math.sin(a*2+h*9)});
 paint(s,b,(x,y,z,i)=>{const j=Math.floor(i/W);return[[0,.6,.9,0,0][j],[.45,1,1,.16,.03][j]];});skin(s,b,(x,y,z)=>[Math.atan2(z-at[2],x-at[0])*r,y]);}
function finger(s:Shape,at:V3,a:number,out:number,h:number,r:number,P:Paint){const x=Math.cos(a),z=Math.sin(a),m:V3=[at[0]+x*out*.62,at[1]+h*.5,at[2]+z*out*.62],b=s.n;s.tube([at,m,[at[0]+x*out,at[1]+h,at[2]+z*out]],[r*1.3,r,r*.62],4,{sway:[0,.10],...P});
 const c=s.n,d=a+(Math.sin(a*7)>0?.95:-.95),q=.32*h+out*.16;s.tube([m,[m[0]+Math.cos(d)*q*.8,m[1]+q,m[2]+Math.sin(d)*q*.8]],[r*.85,r*.5],3,{sway:[.05,.12],...P});paint(s,b,(X,Y,Z,i)=>{const e=i<c-b?i/12:.4+(i-c+b)/7;return[e>.85?.95:.05,.45+.55*Math.min(1,e*1.4)];});}
/** A sea fan: a lobed sheet with a net of veins that bends with the swell. */
function fan(s:Shape,at:V3,r:number,turn:number,P:Paint){const b=s.n,c=Math.cos(turn),n=Math.sin(turn);s.sheet(6,2,(u,v)=>{const a=(u-.5)*2.5,R=r*(.10+.90*v)*(1+(.13*Math.sin(u*19)-.10*Math.cos(u*TAU))*v),w=Math.sin(a)*R,y=Math.cos(a)*R*1.15,o=.16*r*Math.sin(u*5+1)*v;return[at[0]+w*c-o*n,at[1]+y,at[2]+w*n+o*c];},{pat:2,sway:[0,.75],tip:[0,.5],ao:[.5,1],...P});s.soft(b,[at[0],at[1]-r,at[2]],.7);skin(s,b,(x,y,z)=>[(x-at[0])*c+(z-at[2])*n,y]);}
const MAKE:Record<ReefKind,()=>Shape>={
 // an old round head on its rock, two younger ones leaning on it, tube sponges behind
 head:()=>{const s=new Shape();s.blob([.04,-.34,.06],[.96,.60,.90],{c:ROCK,ao:[.85,.7],pat:.6},{seg:7,rings:2,rough:.09,seed:3,low:.95});skin(s,0,(x,y,z)=>[x+y,z]);dome(s,[-.10,.14,0],.70,{slot:1},14,4);dome(s,[.60,-.02,.38],.40,{slot:1},10,3);dome(s,[-.54,-.04,.58],.27,{slot:1},6,2,.95);
  pipe(s,[.44,-.05,-.60],.16,.80,8,{slot:.5},[.10,-.16]);pipe(s,[.72,-.05,-.42],.12,.52,6,{slot:.5},[.24,-.02]);return s.ground(.40,.45);},
 // a thicket of thin fingers with pale tips, a fan behind it
 stag:()=>{const s=new Shape(),d=dice(11);for(let i=0;i<6;i++){const a=i*2.4+d()*.5,o=i?.30+.40*d():.06,q=i?.10+.24*d():0;finger(s,[Math.cos(a)*q,-.05,Math.sin(a)*q],a,o,(1.02-.45*o)*(.75+.4*d()),.078,{slot:1});}s.soft(0,[0,-.3,0],.45);fan(s,[-.42,-.05,-.50],.62,.5,{slot:.5});return s.ground(.40,.45);},
 // two tables, the upper one over the lower, a small one at the foot
 table:()=>{const s=new Shape();plate(s,[0,-.03,0],1,.70,{slot:1},20,1,true);plate(s,[.70,-.03,.50],.62,.36,{slot:1},12,4);plate(s,[-.66,-.03,.60],.40,.22,{slot:.5},8,2);return s.ground(.4,.5);},
 // a whole patch in one piece, for the ones further off: crowded lumps and plates in two colours (stretched to the patch's own half sizes)
 mass:()=>{const s=new Shape(),d=dice(23);for(let i=0;i<9;i++){const a=i*2.4,q=i?.30+.60*Math.sqrt(i/9):.05,r=(i?.30:.40)*(.85+.4*d()),slot=i%3?1:.5;if(i%4===3)plate(s,[Math.cos(a)*q,-.03,Math.sin(a)*q],r*1.1,.34+.2*d(),{slot},8,i);else dome(s,[Math.cos(a)*q,-.10,Math.sin(a)*q],r,{slot},7,2,1.25-.5*q);}return s.ground(.4,.45);},
 grass:()=>{const s=new Shape(),d=dice(5);for(let i=0;i<9;i++){const g=Math.floor(i/3)*2.1,a=i*2.4+d(),q=.30,h=(.42+d()*.42)*(i%3?1:1.25),x=Math.cos(g)*q+Math.cos(a)*.10,z=Math.sin(g)*q+Math.sin(a)*.10,b=a+1.57+(d()-.5),f=s.n;s.sheet(1,2,(u,v)=>{const w=(u-.5)*.13*(1-v*v*.85);return[x+Math.cos(b)*w+Math.cos(a)*v*v*.34,h*(v-.18*v*v)-.03,z+Math.sin(b)*w+Math.sin(a)*v*v*.34];},{slot:1,tip:[0,.42],ao:[.5,1],sway:[0,1]});s.soft(f,[0,-.6,0],.85);}return s;},
};
/** What piece k of a patch is (`first` = the landmark in its middle). */
const pick=(p:Patch,k:number,first:boolean)=>{let r=hash(p.i,p.j,k+3)*(first?p.sort===2?.68:.5:1);const G=GROW[p.sort as 0|1|2];for(const c of G)if((r-=c[1])<0)return c;return G[2];};
/** Its two colours. */
const tone=(p:Patch,kind:ReefKind,k:number)=>{const F=FAMILIES[p.fam],r=hash(p.i,p.j,k+6),q=hash(p.i,p.j,k+7);return kind==='head'?[HEADS[p.fam][r<.52?0:1],F[q<.5?0:2]]:r<.62?[F[0],q<.6?F[1]:F[2]]:[r<.88?F[1]:F[2],F[0]];};
/** How many pieces a patch grows at most. */
const size=(p:Patch)=>Math.max(3,Math.round(p.a*p.b*(p.sort===0?1.6:p.sort===3?.6:.8)));
/** Where piece n of a patch stands and what it is: 0 = the big one in the middle, then outward on a sunflower. The one rule for the reef seen through the water (below) and the one you swim in (scripts/bake-under.cjs reef). */
export function reefPiece(p:Patch,n:number,west=false){const total=size(p),i=p.i,j=p.j,k=20+n*9,a=n*2.4+hash(i,j,9)*6.28,q=n?Math.sqrt(n/total)*.92:0,u=Math.cos(a)*q*p.a,v=Math.sin(a)*q*p.b,x=p.x+u*p.c-v*p.s+(hash(i,j,k)-.5)*.7,z=p.z+u*p.s+v*p.c+(hash(i,j,k+1)-.5)*.7;
 let kind:ReefKind='grass',s=.95+hash(i,j,k+2)*.7;if(p.sort!==3){const e=west?GROW[p.sort].find(c=>c[0]==='head')!:pick(p,k,!n);kind=e[0];s=n?e[2]*(1-.25*q)+(e[3]-e[2])*hash(i,j,k+2)*(1-q)*1.15:e[3]*(1+.12*hash(i,j,k+2));}
 return{x,z,kind,s,total,k,turn:hash(i,j,k+5)*6.283,tones:kind==='grass'?[GRASS[Math.floor(hash(i,j,k+6)*3)],GRASS[0]]:tone(p,kind,k)};}
/** Which clusters a sort of patch grows, and how big: [kind, share, smallest, biggest]. */
const GROW:Record<0|1|2,readonly (readonly [ReefKind,number,number,number])[]>={
 0:[['stag',.34,.75,1.15],['head',.24,.6,1.0],['table',.42,.6,1.0]],
 1:[['head',.30,1.0,1.7],['stag',.30,1.1,1.7],['table',.40,.9,1.6]],
 2:[['head',.40,1.5,2.5],['table',.32,1.3,2.3],['stag',.28,1.5,2.2]]};

// ---- the skin ----
/** One small picture for everything that lives here (128 x 128, repeats, drawn once): R winding grooves (brain corals, veins of a fan), G little cups (polyps), B and A soft clouds, broad and fine. */
export function reefSkin(N=128){
 const n=N*N,m=N-1,d=dice(41),px=new Uint8Array(n*4);let g=Float32Array.from({length:n},()=>d()-.5);
 // the grooves: what is near helps, what is a little further off hinders (box sums, twice each way)
 const box=(src:Float32Array,R:number)=>{let a=src;for(let pass=0;pass<4;pass++){const o=new Float32Array(n),sx=pass&1?N:1,sy=pass&1?1:N;for(let j=0;j<N;j++){let t=0;for(let i=-R;i<=R;i++)t+=a[j*sy+(i&m)*sx];for(let i=0;i<N;i++){o[j*sy+i*sx]=t/(2*R+1);t+=a[j*sy+((i+R+1)&m)*sx]-a[j*sy+((i-R)&m)*sx];}}a=o;}return a;};
 for(let k=0;k<9;k++){const a=box(g,1),b=box(g,3);g=a.map((v,i)=>Math.max(-1,Math.min(1,(v-b[i])*7)));}g=box(g,1);
 const cloud=(o0:number)=>{const o=new Float32Array(n);let amp=.5;for(let c=o0;c<=o0*8;c*=2,amp*=.55){const l=Array.from({length:c*c},()=>d()-.5),s=N/c;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/s,y=j/s,X=Math.floor(x),Y=Math.floor(y),u=(x-X)**2*(3-2*(x-X)),v=(y-Y)**2*(3-2*(y-Y)),at=(p:number,q:number)=>l[(q%c)*c+p%c];o[j*N+i]+=amp*((at(X,Y)*(1-u)+at(X+1,Y)*u)*(1-v)+(at(X,Y+1)*(1-u)+at(X+1,Y+1)*u)*v);}}return o;},B=cloud(4),A=cloud(8);
 const C=14,s=N/C,dots=Array.from({length:C*C},()=>[.2+.6*d(),.2+.6*d()]);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/s,y=j/s,X=Math.floor(x),Y=Math.floor(y);let r=9;for(let q=-1;q<=1;q++)for(let p=-1;p<=1;p++){const e=dots[((Y+q+C)%C)*C+(X+p+C)%C];r=Math.min(r,Math.hypot(X+p+e[0]-x,Y+q+e[1]-y));}
  const o=(j*N+i)*4,cup=sm(.62,.34,r)*(1-.65*sm(.26,.05,r));px[o]=(.5+.5*Math.max(-1,Math.min(1,g[j*N+i]*1.5)))*255;px[o+1]=cup*255;px[o+2]=Math.max(0,Math.min(1,.5+B[j*N+i]*1.5))*255;px[o+3]=Math.max(0,Math.min(1,.5+A[j*N+i]*1.5))*255;}
 const t=new T.DataTexture(px,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}

// ---- the light --------------------------------------------------------------------------------------------------------------------
const flat=new T.DataTexture(new Uint8Array([128,128,128,30]),1,1);flat.needsUpdate=true;
/** The froth picture of the surf sea (its A = the light net). seaSurfText.ts keeps it to itself: its strip patch hands it over in the uniforms. */
function froth():T.IUniform{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:'',fragmentShader:''};try{SEA_SURF.m?.surfStrip(s as never);}catch{/* only its uniforms are wanted */}return s.uniforms.uWaterNoise??{value:flat};}
const LIGHT=/* glsl */`
uniform vec3 uSf[28];uniform float uWaterTime,uWaterDetail;uniform sampler2D uFroth;
const float RY=${UW_SURFACE.toFixed(3)};
/** 1 at sunset (uSf[12].x = calm: 0 day, .5 sunset, .75 night). */
float dusk(){float c=uSf[12].x;return c*2.*(1.-smoothstep(.54,.68,c));} float DK;/* set once at the top of main */
/** The light net the waves throw on the bed, as the surf has it (owner, Dec 24 2026: "needs to look like the surf"): one net of thin bent lines, pushed about by a slow second read. Two nets laid over each other left only blobs. */
float net(vec2 p){if(uWaterDetail<.5)return .12;float t=uWaterTime;vec2 q=p*uSf[27].x;float g=texture2D(uFroth,vec2(q.y,-q.x)*.43+t*vec2(-.010,.012)).g;vec4 a=texture2D(uFroth,q+(g-.5)*vec2(.16,-.12)+t*vec2(.012,.008));return smoothstep(.36,uSf[27].y,mix(a.a,a.r,uSf[25].y))*(.55+.7*g);}
/** What h metres of clear water leave of a colour, and the sea's own light in it. */
vec3 under(vec3 c,vec3 p,float h){vec3 v=normalize(cameraPosition-p);float L=h*(1.+.5*(1.-clamp(v.y*1.4,0.,1.)));vec3 k=exp(-mix(vec3(.26,.050,.030),vec3(.15,.062,.040),DK)*L);return c*k+mix(uSf[2],uSf[1],smoothstep(1.5,6.,h))*(1.-k)*mix(vec3(.75,.95,1.25),vec3(1.,.95,1.1),DK);}
vec3 sandAt(float h){return mix(uSf[20],uSf[26],.7*smoothstep(.2,2.,h));}
/** The bare floor goes over into the sea's own colour (seaSurfText.ts SURF_BASE, the same ramp): d, k = metres offshore, even and uneven, y = by day, from the air. */
vec3 seaOver(vec3 col,float c,float on,float h,float d,float k,float y){return mix(col,mix(uSf[21],uSf[2],min(d*.04,1.)),max(max(smoothstep(5.,24.,k)*.92,y-on),(.66-.45*c)*min(uSf[12].x*2.,1.)*(1.-on)*min(h*1.3,1.)));}
vec3 lamp(vec3 alb,vec3 n,float n2,float ao){float s=dot(n,normalize(uSf[11]+vec3(0.,.75,0.))),b=smoothstep(-.35,.95,s);
 vec3 amb=mix(uSf[1]*.32+.05,uSf[10]*.50,n.y*.5+.5);float w=DK;return alb*(amb*ao*mix(vec3(1.),vec3(1.55,1.12,1.12),w)+uSf[6]*uSf[10]*(b*(.50+n2*1.1))*mix(ao,1.,.4)*mix(vec3(1.),vec3(1.60,1.44,1.95),w));}
`;
const ISLE='uniform sampler2D uIsleTex;uniform vec4 uIsleBox;uniform float uIsle;uniform vec3 uSf[28];varying vec3 vP;/** by day, from the air: the light net goes, the sea\'s own colour comes */varying vec2 vD;\nvec4 isle(vec2 xz){vec2 uv=(xz-uIsleBox.xy)/uIsleBox.zw;vec4 s=texture2D(uIsleTex,clamp(uv,0.,1.));return mix(vec4(40.,.5,.5,1.),s,uIsle*smoothstep(0.,.03,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))));}\n',VEIL=`{float far=distance(cameraPosition,p),day=1.-min(uSf[12].x*2.,1.);vD=vec2(1.-.9*day*smoothstep(9.+7.*uSf[25].y,26.+18.*uSf[25].y,far),day*mix(.22+.40*smoothstep(8.,40.,far),.04+.50*smoothstep(12.,46.,far),uSf[25].y)*clamp((RYV-p.y)*1.2,0.,1.));}`.replace(/RYV/g,`(${UW_SURFACE.toFixed(3)})`),DEEP=(floor:number)=>`(.05+${floor.toFixed(2)}*(1.-exp(-max(f.r,0.)/3.4)))`;
const BED_V=(floor:number)=>ISLE+/* glsl */`void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;if(position.y>-.01){vec4 f=isle(p.xz);p.y-=${DEEP(floor)};}vP=p;${VEIL}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const BED_F=(floor:number)=>LIGHT+REEF_WIN_GLSL+/* glsl */`
uniform sampler2D uIsleTex,uReefMap,uSkin;uniform vec4 uIsleBox;uniform vec2 uReefAt;uniform float uIsle;varying vec3 vP;varying vec2 vD;
void main(){DK=dusk();
 vec2 q=vP.xz,uv=(q-uIsleBox.xy)/uIsleBox.zw;vec4 f=mix(vec4(40.,.5,.5,0.),texture2D(uIsleTex,clamp(uv,0.,1.)),uIsle*smoothstep(0.,.03,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))));
 float d=f.r,h=min(RY-vP.y,.05+${floor.toFixed(2)}*(1.-exp(-max(d,0.)/3.4))),c=net(q)*smoothstep(.1,1.,h)*vD.x;/* from the air the net shrank to rows of white ticks (owner's pictures, Dec 25 2026) */
 vec3 sand=sandAt(h)*(.81+.16*f.g+.12*f.b);
 vec4 m=texture2D(uReefMap,(q-uReefAt)*${(1/REEF.map).toFixed(8)});vec2 gx=dFdx(q),gy=dFdy(q);vec3 alb=sand;float on=0.;
 // the living rock of a patch (two reads, only there): crusts in two colours, small cups, an edge that breaks up into crumbs on the sand
 if(m.a>.02){vec4 w=textureGrad(uSkin,q*.13,gx*.13,gy*.13),w2=textureGrad(uSkin,q.yx*.36+.3,gx.yx*.36,gy.yx*.36);float a=m.a+(w.b-.5)*.62+(w2.a-.5)*.42;on=smoothstep(.32,.74,a);
  vec3 turf=m.rgb/m.a*(.55+.95*w.a);turf=mix(turf,turf.gbr*.42+turf*vec3(1.05,.90,1.10),smoothstep(.40,.72,w2.b));turf*=.90+.42*w2.g*w2.a+.36*w.b;alb=mix(sand,turf,on*.94)*(1.-.42*min(m.a*2.,1.));/* the shade a garden stands in: without it the corals floated */}
 alb=mix(alb,uSf[2],uSf[27].z*(1.-on)*smoothstep(2.4,.4,h));
 vec3 col=lamp(alb,vec3(0.,1.,0.),c*(1.-.45*on-.5*DK),1.);
 col=under(col,vP,h*uSf[25].z)+DK*c*.05*uSf[7]*vec3(.82,1.,1.);/* the low sun's gold turned yellow green under turquoise: there the net is pale (owner's pictures, Dec 24 2026) */
 // out to sea the floor goes over into the sea's own colour (seaSurfText.ts SURF_BASE, the same ramp): no rim where the window ends
 /* no shade for a patch further out: it lay on the sand like a grey stain (Dec 24) */
 // at sunset the bare sand lay as a brown bar (at night a grey one) behind the waves: there it takes the sea's own pale colour too, the light net and the corals stay (Dec 24)
 /* by day the sand under it came through as milky green: vD.y */col=seaOver(col,c,on,h,d,clearWinD(q,d),vD.y);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
/** Seen from above, the moving surface bends what lies under it (owner, Dec 25 2026, picture 203: "some type of ripple refraction"): where the line of
 *  sight crosses the surface, two ripples lean it to and fro; what is deep swings further. Under water nothing is bent. No second picture of the scene:
 *  a few sines a corner, nothing new a pixel (the heat limit of tests/reef-tropical.cjs). The times fit the water clock's wrap. */
export const BEND={/** m of swing for each m of water */swing:.085,/** a thing looks nearer than it is */lift:.84,/** how far a ripple hides it */veil:.5} as const;
const SIGHT=`vec2 sight(vec3 p){vec3 c=cameraPosition;float a=c.y-RYV,b=max(RYV-p.y,0.);return mix(c.xz,p.xz,a/max(a+b,.001));}`;
const CORAL_V=/* glsl */`
attribute vec4 aM,aB;attribute vec3 aP;uniform float uGrow,uWaterTime,uWaterDetail,uShore,uSwimClear;uniform vec2 uSwimXZ;uniform vec4 uShoreBox,uClearWin;varying vec3 vP,vN,vC;varying vec4 vS;varying vec2 vT;varying vec2 vR;
${SIGHT}
void main(){
 vec3 q=position;vec2 at=instanceMatrix[3].xz,s=(at-uShoreBox.xy)/uShoreBox.zw;
 q*=(1.-uShore*smoothstep(0.,.14,min(min(s.x,s.y),min(1.-s.x,1.-s.y))))*(1.-smoothstep(.85,1.,distance(at,uClearWin.xy)/max(uClearWin.w,1.)));
 {float g=clamp((uGrow-aB.w)*1.1,0.,1.);q*=g*(2.-g);}
 vec3 p=(instanceMatrix*vec4(q,1.)).xyz;if(uWaterDetail>.5){float t=uWaterTime,h=min(max(RYV-p.y,0.),2.5);p.xz+=aM.w*vec2(sin(t*1.256637+at.x*.7+p.x*.6),cos(t*1.570796+at.y*.6+p.z*.5))*.17;p.xz+=vec2(sin(p.x*1.7+p.z*.9+t*1.256637),cos(p.z*1.9-p.x*.7+t*1.570796))*h*.022;}
 // what stands right under a swimmer keeps below the feet
 p.y=min(p.y,RYV-1.2*uSwimClear*smoothstep(1.7,.7,distance(p.xz,uSwimXZ)));
 float bend=0.,rip=0.;if(cameraPosition.y>RYV&&uWaterDetail>.5){float t=uWaterTime,h=max(RYV-p.y,0.);vec2 c=sight(p);c+=.35*vec2(sin(c.y*1.1+t*.942478),cos(c.x*1.3-t*1.256637));
  p.xz+=min(h,1.8)*${BEND.swing}*vec2(sin(c.x*2.6+c.y*4.4+t*2.513274)+.7*sin(c.y*7.3-c.x*3.1-t*3.141593)+.45*sin(c.x*11.+c.y*5.+t*3.769911),cos(c.y*2.9-c.x*4.1+t*2.513274)+.7*sin(c.x*6.7+c.y*4.3+t*3.141593)+.45*cos(c.y*12.-c.x*4.-t*4.39823));p.y=RYV-h*${BEND.lift};
  bend=min(h*1.4,1.);rip=sin(c.x*3.1+c.y*5.3+t*2.513274+1.3*sin(c.y*2.1-t*1.256637))+.7*sin(c.y*8.3-c.x*3.7-t*3.141593);}
 vR=vec2(min(.7,.22*smoothstep(14.,44.,distance(cameraPosition,p))+bend*${BEND.veil}*smoothstep(-.2,1.6,rip))/* a ripple hides it for a moment; more water the further off */,bend*.5/* the outline melts into the water */);
 vP=p;vN=normalize(mat3(instanceMatrix)*normal);vC=aM.x<.25?color:aM.x<.75?aB.rgb:instanceColor;vT=aM.yz;vS=vec4(aP.xy*length(instanceMatrix[0].xyz)*.62+bend*rip*vec2(.012,.009),aP.z>1.?.62:0.,aP.z>.3&&aP.z<1.?.40:0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`.replace(/RYV/g,`(${UW_SURFACE.toFixed(3)})`);
const CORAL_F=LIGHT+/* glsl */`
uniform sampler2D uSkin;varying vec3 vP,vN,vC;varying vec4 vS;varying vec2 vT;varying vec2 vR;
void main(){DK=dusk();vec3 n=normalize(vN);float h=max(RY-vP.y,0.);
 // the skin (one read, calm far off by its own small sizes): winding grooves on heads and fans, cups on plates and tubes, clouds of a second tone on all
 vec4 k=texture2D(uSkin,vS.xy,.4);float g=1.-vS.z*(1.-smoothstep(.22,.62,k.r))-vS.w*(.9-.9*k.g+.5*sin(length(vS.xy)*21.+k.b*5.));
 vec3 alb=vC*mix(vec3(.94,.80,1.02),vec3(1.10,1.14,.96),k.b);alb*=uSf[14];/* the corals' own tone of the hour, seaSurfText.ts */alb=mix(alb,vec3(1.,.90,.76),vT.x*.55);alb*=mix(vec3(.50,.36,.40),vec3(1.24),g);
 // the light net the waves throw, on what looks up
 float t=uWaterTime,c=1.-abs(sin(vP.x*1.9+1.7*sin(vP.z*1.3+t*1.256637))*sin(vP.z*2.1+1.6*sin(vP.x*1.1-t*.942478)));c*=c;
 vec3 v=normalize(cameraPosition-vP);float f=1.-max(dot(n,v),0.);
 vec3 col=lamp(alb,n,uWaterDetail<.5?.12:c*c*max(n.y,0.)*.66,vT.y);col+=alb*uSf[2]*f*f*.35*vT.y;
 col+=alb*alb*(vT.x+vS.z*.5)*max(uSf[12].x-.55,0.);// at night the tips and the ridges keep a little light of their own
 // the water lies over the corals too, and more of it the further off they stand (they looked dry and pasted on, Dec 24)
 col=under(col,vP,h*.30);gl_FragColor=vec4(mix(col,uSf[1],vR.x+vR.y*f*f),1.);
 #include <colorspace_fragment>
}`;
/** The floor of the seven dive spots seen from above (divePreview.ts paints it on the corners: sand, reef, pitch lines, wreck). It still had the old
 *  material, grey with a net of cracks beside the turquoise sea (Dec 24): now the same sand, sun, light net and water as the bed round it. */
/** Where the shelf lies on the sea bed it is the bed: the same sand, light and veil (w = 1 at the crossing, 0 from a metre above it). It had a dark painted rim that ended in a hard edge, a stain on the
 *  floor beside every spot one swims to (Dec 26 2026). vK: metres offshore even and uneven, the sand's patchy tone, w. */
/** `aSink` (seaShoal.ts): how much deeper a corner truly lies than it is drawn from the air. As the lens comes down to the water the floor and all that stands on it goes there, before the sea's own picture comes in over it: the same things in the same places. */
const SHOAL_V=(floor:number)=>REEF_WIN_GLSL+ISLE+/* glsl */`attribute float aSink;varying vec3 vC,vN;varying vec4 vK;
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;vC=color;vN=normal;vec4 f=isle(p.xz);vK=vec4(f.r,clearWinD(p.xz,f.r),.81+.16*f.g+.12*f.b,1.-smoothstep(.1,1.1,${DEEP(floor)}-RYV+p.y));p.y-=aSink*(1.-smoothstep(1.4,8.,cameraPosition.y-RYV));vP=p;${VEIL}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`.replace(/RYV/g,`(${UW_SURFACE.toFixed(3)})`);
const SHOAL_F=(floor:number)=>LIGHT+/* glsl */`
varying vec3 vP,vC,vN;varying vec4 vK;varying vec2 vD;
void main(){DK=dusk();vec3 r=vC/vec3(.79,.75,.59),col=vec3(0.);float h=max(RY-vP.y,0.),g=net(vP.xz)*smoothstep(.1,1.,h),on=smoothstep(.18,.40,length(r-vec3(dot(r,vec3(.3333))))),w=vK.w*(1.-on);
 if(w<1.){float c=mix(.16*smoothstep(.1,1.,h),g*.72,smoothstep(75.,28.,distance(cameraPosition,vP)))/* from far off the net repeated like fish scales */;vec3 sand=sandAt(h)*.90;
  // what is painted keeps its own colour, a little rosier (a yellow or a green under water reads olive), and a stone its lit and its dark side
  vec3 n=normalize(vN+vec3(0.,.001,0.));/* round, as below: every facet had its own light, and a coral was a cut stone */vec3 e=cross(dFdx(vP),dFdy(vP));/* the back of a sheet, by the facet itself: by the round normal the far edge of every stone went dark; leaves and lace (y=1) keep the light from above */if(vN.y<.99&&dot(n,e)*dot(e,cameraPosition-vP)<0.)n=-n;vec3 own=vC*vec3(1.12,.92,1.08);
  col=under(lamp(mix(sand*min(r,vec3(1.25)),own,on),normalize(mix(vec3(0.,1.,0.),n,on*.8)),c*(1.-.45*on),1.),vP,h);
  col=mix(col,uSf[2],(.84-.34*c)*min(uSf[12].x*2.,1.)*(1.-.45*on)*min(h,1.));}
 if(w>0.){float c=g*vD.x;vec4 f=vK;h=min(h,${DEEP(floor)});
  vec3 a=under(lamp(mix(sandAt(h)*vK.z,uSf[2],uSf[27].z*smoothstep(2.4,.4,h)),vec3(0.,1.,0.),c*(1.-.5*DK),1.),vP,h*uSf[25].z)+DK*c*.05*uSf[7]*vec3(.82,1.,1.);
  col=mix(col,seaOver(a,c,0.,h,vK.x,vK.y,vD.y),w);}
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
/** The small animals keep their loops (clearWindow.ts LIFE_GLSL); their light is this file's: clear two-tone bodies, no veil. */
export function reefLife(s:{uniforms:Record<string,unknown>;fragmentShader:string}){
 s.uniforms.uSf=SEA_SURF.m!.SEA_SURF_UNIFORMS.uSf;let f=s.fragmentShader;const cut=(a:string,b:string,to:string)=>{const i=f.indexOf(a),j=f.indexOf(b,i+1);if(i<0||j<0)throw new Error('reefLife: '+a);f=f.slice(0,i)+to+'\n'+f.slice(j);};
 cut('#include <specularmap_fragment>','#include <opaque_fragment>','vec3 fN=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz);float fH=max(UW_Y-vCwPos.y,0.);vec3 outgoingLight=diffuseColor.rgb*(uSf[10]*(.62+.18*fN.y)+uSf[6]*uSf[10]*.55*smoothstep(-.3,.9,dot(fN,normalize(uSf[11]+vec3(0.,.75,0.)))));{vec3 k=exp(-vec3(.20,.035,.022)*fH);outgoingLight=outgoingLight*k+uSf[1]*(1.-k)*.5;}outgoingLight.b=max(outgoingLight.b,mix(outgoingLight.b,min(outgoingLight.r,outgoingLight.g),.6*smoothstep(.2,.5,uSf[12].x)));outgoingLight=mix(outgoingLight,dot(outgoingLight,vec3(.3,.55,.15))*vec3(.5,1.,2.6),.7*smoothstep(.5,.75,uSf[12].x));'/* gold in evening water is olive, and so is grey in the deep blue of the night: moonlight on them (Dec 27 2026) */);
 cut('#include <tonemapping_fragment>','#include <colorspace_fragment>','');s.fragmentShader='uniform vec3 uSf[20];\n'+f;}

// ---- what clearWindow.ts holds ----------------------------------------------------------------------------------------------------
export type ReefHost={group:T.Group;boostAt(x:number,z:number):{b:number;clear:boolean;lane:boolean};west:number|null};
export function createTropicalReef(H:ReefHost){
 const S=SEA_SURF.m!.SEA_SURF_UNIFORMS,W=WATER_UNIFORMS,N=REEF.map,px=new Uint8Array(N*N*4),map=new T.DataTexture(px,N,N);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const share={uSf:S.uSf,uFroth:froth(),uWaterTime:W.uWaterTime,uWaterDetail:W.uWaterDetail,uClearWin:CLEAR_WIN_UNIFORMS.uClearWin,uShore:W.uShore,uShoreBox:W.uShoreBox},uReefAt={value:new T.Vector2()},uSkin={value:reefSkin()};
 const bed=new T.ShaderMaterial({uniforms:{...share,uIsleTex:W.uIsleTex,uIsleBox:W.uIsleBox,uIsle:W.uIsle,uReefMap:{value:map},uReefAt,uSkin},vertexShader:BED_V(REEF.floor),fragmentShader:BED_F(REEF.floor)});bed.name='reef-bed';cove()?.sea?.bed(bed);
 const grown={value:0},coral=new T.ShaderMaterial({uniforms:{...share,uGrow:grown,uSkin,uSwimXZ:{get value(){return swimmer?.uSwimXZ.value??NOBODY;}},uSwimClear:{get value(){return swimmer?.uSwimClear?.value??0;}}},vertexShader:CORAL_V,fragmentShader:CORAL_F,vertexColors:true,side:T.DoubleSide});coral.name='reef-coral';
 const shoal=new T.ShaderMaterial({uniforms:{...share,uIsleTex:W.uIsleTex,uIsleBox:W.uIsleBox,uIsle:W.uIsle},vertexShader:SHOAL_V(REEF.floor),fragmentShader:SHOAL_F(REEF.floor),vertexColors:true,side:T.DoubleSide/* a sea fan, a sail, a hull are sheets */});shoal.name='reef-shoal';
 const meshes={} as Record<ReefKind,T.InstancedMesh>,tris={} as Record<ReefKind,number>,tall={} as Record<ReefKind,number>;
 for(const k of REEF_KINDS){const g=MAKE[k]().geometry(),m=new T.InstancedMesh(g,coral,REEF.maxPieces);g.computeBoundingBox();tall[k]=g.boundingBox!.max.y;tris[k]=g.index!.count/3;g.setAttribute('aB',new T.InstancedBufferAttribute(new Float32Array(REEF.maxPieces*4),4));
  m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(REEF.maxPieces*3),3);m.name='clear-window-reef-'+k;m.count=0;m.castShadow=m.receiveShadow=false;m.raycast=()=>{};m.matrixAutoUpdate=false;meshes[k]=m;H.group.add(m);}
 const pool:Patch[]=[],list:Patch[]=[],M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),V=new T.Vector3(),UP=new T.Vector3(0,1,0),C=new T.Color();let used=0,westUsed=0,pieces=0,fresh=true;
 /** A piece that was not there before the window stepped on grows up in a second (key: its patch and number), one that takes the place of the patch's other form starts at two thirds; the first set of all stands at once. */
 let had=new Map<number,number>(),has=new Map<number,number>();const born=(p:Patch,n:number)=>{const all=((p.i+512)*1024+p.j+512)*32,key=all+Math.min(n,31),t=had.get(key)??(fresh?-9:grown.value-(had.has(all+(n>30?0:31))?.45:0));has.set(key,t);return t;};
 const get=()=>pool[list.length]??=({} as Patch);
 function splat(p:Patch,x0:number,z0:number){const R=Math.ceil(Math.max(p.a,p.b)*1.5),i0=Math.round(p.x-x0),j0=Math.round(p.z-z0),h=p.i*1.7+p.j*2.9,t=p.sort===3?MEADOW:FAMILIES[p.fam][3];
  for(let j=Math.max(0,j0-R);j<=Math.min(N-1,j0+R);j++)for(let i=Math.max(0,i0-R);i<=Math.min(N-1,i0+R);i++){const dx=i+.5+x0-p.x,dz=j+.5+z0-p.z,u=(dx*p.c+dz*p.s)/p.a,v=(-dx*p.s+dz*p.c)/p.b,r=Math.hypot(u,v),g=Math.atan2(v,u),q=r*(1+.20*Math.sin(g*3+h)+.13*Math.sin(g*5+h*1.7));if(q>1.25)continue;
   const a=(1-sm(.45,1.25,q))*(p.sort===3?.8:1),o=(j*N+i)*4,was=px[o+3]/255,all=a+was*(1-a);if(all<=0)continue;
   px[o]=(t.r*a+px[o]/255*(1-a))*255;px[o+1]=(t.g*a+px[o+1]/255*(1-a))*255;px[o+2]=(t.b*a+px[o+2]/255*(1-a))*255;px[o+3]=all*255;}}
 /** On the new stadium's coast (kept bare: REEF.west) a patch is one round head, near and far: one draw, nothing to swap. */
 const wild=(p:Patch)=>H.west!==null&&p.x<H.west;
 /** Piece n of a patch (reefPiece). Returns false when nothing may stand there. */
 function grow(f:Field,p:Patch,n:number,budget:number):boolean{
  const west=wild(p),e=reefPiece(p,n,west),{x,z,kind,k}=e,i=p.i,j=p.j;let s=e.s;if(west&&westUsed+tris.head>REEF.west)return false;const b=H.boostAt(x,z);if(b.clear||b.lane)return false;
  const d=f.distance(x,z);if(d<2||d*reefK(x,z)>19.5||f.lift(x,z)>-.45||distanceToLandableDeck(x,z)<2.5)return false;const depth=uwDepthAt(d,REEF.floor);if(depth<(p.sort===3?.6:.9))return false;
  const m=meshes[kind];if(used+tris[kind]>budget||m.count>=REEF.maxPieces)return false;const sy=Math.min(s*(n?.8+.3*hash(i,j,k+4):1.3),(depth-REEF.top)/tall[kind]);if(sy<.32)return false;if(sy<s*.5)s=sy*2;
  P.set(x,UW_SURFACE-depth-.05,z);Q.setFromAxisAngle(UP,e.turn);V.set(s,sy,s);m.setMatrixAt(m.count,M.compose(P,Q,V));
  const [A,B]=e.tones,l=.90+.2*hash(i,j,k+8);
  m.setColorAt(m.count,C.copy(A).multiplyScalar(l));(m.geometry.getAttribute('aB') as T.InstancedBufferAttribute).setXYZW(m.count,B.r,B.g,B.b,born(p,n));m.count++;used+=tris[kind];if(west)westUsed+=tris[kind];pieces++;return true;}
 /** A patch further off: one piece for all of it. */
 function lump(f:Field,p:Patch,budget:number):void{
  const d=f.distance(p.x,p.z);if(d<2||f.lift(p.x,p.z)>-.45||distanceToLandableDeck(p.x,p.z)<4)return;const b=H.boostAt(p.x,p.z);if(b.clear||b.lane)return;
  const m=meshes.mass;if(used+tris.mass>budget||m.count>=REEF.maxPieces)return;const near=Math.min(d,f.distance(p.x-p.c*p.a*.7,p.z-p.s*p.a*.7),f.distance(p.x+p.s*p.b,p.z-p.c*p.b),f.distance(p.x-p.s*p.b,p.z+p.c*p.b)),depth=uwDepthAt(near,REEF.floor),y=Math.min(1.1+p.b*.42,(depth-REEF.top)/tall.mass);if(y<.4)return;
  P.set(p.x,UW_SURFACE-uwDepthAt(d,REEF.floor)-.05,p.z);Q.setFromAxisAngle(UP,Math.atan2(-p.s,p.c));V.set(p.a*.86,y,p.b*.9);m.setMatrixAt(m.count,M.compose(P,Q,V));const F=FAMILIES[p.fam],B=tone(p,pick(p,20,true)[0],20)[0]/* the landmark's own: nothing changes its colour on the way */;m.setColorAt(m.count,C.copy(B===F[0]?F[1]:F[0]));(m.geometry.getAttribute('aB') as T.InstancedBufferAttribute).setXYZW(m.count,B.r,B.g,B.b,born(p,31));m.count++;used+=tris.mass;pieces++;}
 /** Where the detail goes: a little before the eye (the camera that drew the bed last), at most 12 m towards the place it looks at. */
 const eye=new T.Vector3(),AT=new T.Vector2(),E=new T.Vector2(),ahead=()=>{const L=CLEAR_WIN_UNIFORMS.uClearWin.value;AT.set(L.x-eye.x,L.y-eye.z).clampLength(0,12);AT.x+=eye.x;AT.y+=eye.z;};let F0:Field|null=null,row0=0,mid=0,paid=0,dealt=0;
 bed.onBeforeRender=(_r,_s,camera)=>{eye.setFromMatrixPosition(camera.matrixWorld);eye.y=1;};
 /** Gives the triangles to the window's patches, nearest first. */
 function deal(){
  used=westUsed=pieces=0;has.clear();for(const k of REEF_KINDS)meshes[k].count=0;dealt=grown.value;
  for(const p of list){p.far=Math.hypot(p.x-E.x,p.z-E.y);p.done=0;}list.sort((a,b)=>a.far-b.far);
  // the open west coast had less than the others, and a window with a few patches at its rim nearly nothing: not more now
  const budget=Math.min(REEF.budget[row0<1?0:1]-(row0>0&&mid<REEF.sparse.x?REEF.sparse.less:0)-paid,list.length<REEF.sparse.few?list.length*REEF.sparse.each:1e9);
  // near the player whole gardens (their hearts first), then one piece for each patch further off, then what is left fills up
  const off=row0<1?REEF.off[0]:REEF.off[1],one=(p:Patch)=>p.sort>0&&p.sort<3&&p.far>off,near=list.filter(p=>!wild(p)&&!one(p));
  const fill=(p:Patch,to:number,cap:number)=>{while(p.done<to&&used+300<=cap)grow(F0!,p,p.done++,budget);};
  for(const p of near)fill(p,2,budget*.5);
  for(const p of near)fill(p,size(p),budget*.72);
  for(const p of list)if(wild(p)){if(p.sort!==3)while(p.done<3&&!grow(F0!,p,p.done++,budget));}else if(one(p))lump(F0!,p,budget);
  for(const p of near)fill(p,size(p),budget);
  for(const k of REEF_KINDS){const m=meshes[k];m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true;m.geometry.getAttribute('aB').needsUpdate=true;m.visible=m.count>(k==='grass'?2:0);/* no draw for two tufts */if(m.count)m.computeBoundingSphere();}
  const t=had;had=has;has=t;fresh=false;}
 return {bed,shoal,meshes,tris,patches:list,get pieces(){return pieces;},get used(){return used;},/** Every frame: the clock of what grows; after some metres of travel the detail follows the eye. */tick(dt:number){grown.value+=dt;if(F0&&eye.y>0&&grown.value-dealt>.4&&(ahead(),Math.hypot(AT.x-E.x,AT.y-E.y)>REEF.step)){E.copy(AT);deal();}},/** The window is shut: the next set stands at once. */rest(){fresh=true;F0=null;eye.y=0;had.clear();},
  /** (cx, cz) = the window's middle; (ex, ez) = where the detail goes first: a little ahead of the player; spent = triangles others (turtles) already took. */
  scatter(f:Field,cx:number,cz:number,radius:number,row:number,ex=cx,ez=cz,spent=0){
   const c=REEF.cell,n=Math.ceil(radius/c)+1,ci=Math.round(cx/c),cj=Math.round(cz/c);list.length=0;px.fill(0);
   const C=cove();
   for(let j=cj-n;j<=cj+n;j++)for(let i=ci-n;i<=ci+n;i++){const p=get();if(!patchAt(f,i,j,p)||C?.sea?.onShelf(p.x,p.z,p.d))continue;if(Math.hypot(p.x-cx,p.z-cz)>radius+6)continue;p.far=Math.hypot(p.x-ex,p.z-ez);list.push(p);}
   {const m=C?.sea?.more;/* ?cove=1, ?shore=1: patches where something grows below and the rule has none (shoreHills/moreReef.data.ts) */if(m)for(let q=0;q<m.length;q+=7){const x=m[q]/10,z=m[q+1]/10;if(Math.hypot(x-cx,z-cz)>radius+6)continue;const p=get(),t=m[q+4]/100;Object.assign(p,{x,z,a:m[q+2]/10,b:m[q+3]/10,c:Math.cos(t),s:Math.sin(t),fam:m[q+5],sort:m[q+6],d:f.distance(x,z),i:200+q/7,j:300,far:Math.hypot(x-ex,z-ez),done:0});list.push(p);}}
   list.sort((a,b)=>a.far-b.far);const x0=cx-N/2,z0=cz-N/2;for(const p of list)splat(p,x0,z0);uReefAt.value.set(x0,z0);map.needsUpdate=true;
   F0=f;row0=row;mid=cx;paid=spent;if(eye.y>0){ahead();E.copy(AT);}else E.set(ex,ez);deal();
  },
  /** Schools over the patches: one colour a school, tight loops round the corals (the loop itself runs in clearWindow.ts LIFE_GLSL). */
  schools(f:Field,L:{mesh:T.InstancedMesh;a:T.InstancedBufferAttribute;b:T.InstancedBufferAttribute;want:number;found:number},per:number,colours:readonly T.Color[]){
   if(list.length<REEF.sparse.few)return;
   for(const p of list){if(L.found+per>L.want)break;if(H.west!==null&&p.x<H.west||p.sort===3||p.d<7||hash(p.i,p.j,61)>.6)continue;if(uwDepthAt(p.d,REEF.floor)<2.6||f.lift(p.x,p.z)>-.45||!(f.distance(p.x+4,p.z)>5&&f.distance(p.x-4,p.z)>5&&f.distance(p.x,p.z+4)>5&&f.distance(p.x,p.z-4)>5))continue;
    const h=hash(p.i,p.j,62),R=Math.min(5.5,p.a*.85),dir=h<.5?-1:1,T0=[50,70][h*17%2|0],rot=Math.atan2(p.s,p.c),ph=hash(p.i,p.j,63)*6.283,col=colours[Math.floor(hash(p.i,p.j,64)*colours.length)];M.makeTranslation(p.x,UW_SURFACE,p.z);
    for(let m=0;m<per;m++){const q=L.found+m,a=hash(p.i,p.j,70+m*3),b=hash(p.i,p.j,71+m*3);L.mesh.setMatrixAt(q,M);L.a.setXYZW(q,ph+(a-.5)*1.1,dir*6.2832/T0,.62+b*.3,R*(.86+a*.28));L.b.setXYZW(q,.55+hash(p.i,p.j,72+m*3)*.7,.7,rot,.12+b*.3);L.mesh.setColorAt(q,col);}
    L.found+=per;}},
  dispose(){shoal.dispose();map.dispose();uSkin.value.dispose();bed.dispose();coral.dispose();for(const k of REEF_KINDS){meshes[k].geometry.dispose();meshes[k].dispose();}}};
}
export type TropicalReef=ReturnType<typeof createTropicalReef>;
/** The seven dive spots from above, out of the sea's own plan: they come with this module (divePreview.ts, diveWreckTop.ts ask for them). */
export {buildSeaShoal,seaShoalTop,seaShoalTone} from '../../graphics/seaShoal';
