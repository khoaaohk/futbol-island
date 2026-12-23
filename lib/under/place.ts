/**
 * Where everything on the sea floor stands. Runs only when the pieces are baked (scripts/bake-under.cjs), never in the game.
 * Deterministic. The seven reefs follow today's layout (diveLayout.ts: coral heads, rocks, sand lanes), so the reef seen from above and
 * the reef you swim in stay the same place; the rest is written here.
 */
import {DIVE_SPOTS,diveBlobR,diveWreckIslandScale} from '../town/water/diveSpots';
import {diveLayout,laneDist} from '../town/water/diveLayout';
import {onLand} from '../town/landmass';
import {floorNormalAt,hills,seaDepthAt,placeMask} from './seaFloor';
import {PIECE,PIECE_X0,PIECE_Z0,SEA_PLACES,SURF_Z} from './seaRegions';
import {H,kindOf,KINDS,type KindId} from './kinds';
import {encodePiece,type Thing} from './tile';
import {Vector3} from 'three';
import {dice} from './shapes';
import {wreckFrames} from './wrecks';
import {BOW,GLOW,GOAL,LOST,ORIGIN,START,STERN,VENTS} from './stretch';

const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const WARM=[H.red,H.orange,H.pink,H.rose,H.gold,H.peach],COOL=[H.lilac,H.violet,H.teal,H.sky,H.pink],DEEP=[H.pink,H.lilac,H.rose,H.orange,H.teal,H.gold];
type P2={x:number;z:number;r:number};
/** Free of the paths, the wrecks, the goal: `gap` metres round a thing. Local metres. */
function clear(lx:number,lz:number,gap:number){
 const box=(o:{x:number;z:number;yaw:number},hu:number,hv:number)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=lx-o.x,dz=lz-o.z;return Math.abs(dx*s+dz*c)<hu+gap&&Math.abs(dx*c-dz*s)<hv+gap;};
 if(box(BOW,6.2,1.9)||box(STERN,9.6,3.6)||box(GOAL,2.4,3))return false;
 if(Math.hypot(lx-START.x,lz-START.z)<1.6+gap)return false;
 for(const b of LOST)if(Math.hypot(lx-b.x,lz-b.z)<.7+gap)return false;for(const v of VENTS)if(Math.hypot(lx-v.x,lz-v.z)<.6+gap)return false;
 return true;}

/** Everything in the piece (i, j), in piece metres. */
export function placeThings(i:number,j:number):Thing[]{
 const x0=PIECE_X0+i*PIECE,z0=PIECE_Z0+j*PIECE,r=dice(((i+50)*7919+(j+50)*104729)>>>0),out:Thing[]=[],big:P2[]=[],nor:[number,number,number]=[0,1,0];
 const inside=(x:number,z:number)=>x>=x0&&x<x0+PIECE&&z>=z0&&z<z0+PIECE;
 const put=(id:KindId,x:number,z:number,s:number,a:number,b=a,o:{st?:number;sink?:number;y?:number;lean?:number;yaw?:number}={})=>{
  if(!inside(x,z)||onLand(x,z))return false;const d=seaDepthAt(x,z);if(d<1)return false;floorNormalAt(x,z,nor);const L=o.lean??.5,k=KINDS[kindOf(id)];
  // Nothing reaches the water line (the crowns stay half a metre under it).
  if(id!=='kelp'){const tall=(id==='rock'?.75:id==='heap'||id==='bouquet'?1.3:id==='star'||id==='buds'?.1:1.15)*(o.st??1);s=Math.min(s,(d-.55)/tall);if(s<.18)return false;}
  out.push({kind:kindOf(id),a,b,x:x-x0,z:z-z0,y:(o.y??-d)-(o.sink??.02)*s,yaw:o.yaw??r()*6.283,tx:nor[2]*L,tz:-nor[0]*L,s,st:o.st??1});if(id==='rock'||id==='heap'||id==='bouquet')big.push({x,z,r:k.r*s*.8});return true;};
 const free=(x:number,z:number,gap:number)=>!big.some(b=>Math.hypot(b.x-x,b.z-z)<b.r+gap)&&clear(x-ORIGIN.x,z-ORIGIN.z,gap);
 const of=(l:readonly number[])=>l[Math.floor(r()*l.length)];

 // 1. The reefs: today's coral heads as rich heaps, today's rocks, then colonies: every few metres one kind and one colour takes over.
 for(const s of DIVE_SPOTS){if(s.x+34<x0||s.x-34>x0+PIECE||s.z+34<z0||s.z-34>z0+PIECE)continue;
  const L=diveLayout(s),k=diveWreckIslandScale(s),X=(q:{x:number})=>s.x+q.x*k,Z=(q:{z:number})=>s.z+q.z*k;
  L.clusters.forEach((c,n)=>{const x=X(c),z=Z(c);if(!clear(x-ORIGIN.x,z-ORIGIN.z,.8))return;put(n%2?'heap':'bouquet',x,z,Math.min(2,c.r*k*.82),of(WARM),of(COOL),{lean:.6});
   for(let q=0;q<8;q++){const a=r()*6.283,d=c.r*k*(.75+r()*.75),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(free(px,pz,.05))put((['lettuce','stag','brain','anemone','tubes','fan','table','buds'] as const)[Math.floor(r()*8)],px,pz,.55+r()*.5,of(r()<.6?WARM:COOL),of(COOL));}});
  for(const q of L.rocks){const x=X(q),z=Z(q);if(free(x,z,.3))put('rock',x,z,q.s*k*1.1,H.teal,H.pink,{sink:.1});}
  for(const g of L.grass)for(let q=0;q<22;q++){const a=r()*6.283,d=g.r*k*Math.sqrt(r());const x=X(g)+Math.cos(a)*d,z=Z(g)+Math.sin(a)*d;if(free(x,z,0))put('grass',x,z,.8+r()*.6,r()<.5?H.lime:H.kelp,H.kelp);}
  for(const q of L.crates){const x=X(q),z=Z(q);if(clear(x-ORIGIN.x,z-ORIGIN.z,.2))put('crate',x,z,.75+r()*.25,0,0,{yaw:q.yaw,sink:.12,lean:.9});}
  const lane=(x:number,z:number)=>{let b=99;for(const l of L.lanes)b=Math.min(b,laneDist(l.pts,(x-s.x)/k,(z-s.z)/k)*k-l.w*k*.42);return b;};
  for(let gz=-32;gz<32;gz+=1.05)for(let gx=-32;gx<32;gx+=1.05){const x=s.x+gx+r()*.95,z=s.z+gz+r()*.95,q=Math.hypot(x-s.x,z-s.z)/diveBlobR(s,Math.atan2(z-s.z,x-s.x)),dice1=r(),dice2=r(),dice3=r();if(!inside(x,z)||q>1.3)continue;
   const patch=hills(x,z,7,s.blob),pn=hills(x,z,4.6,s.blob+40),dens=(.86-.50*sm(.8,1.3,q))*sm(-.75,.05,patch);
   if(lane(x,z)<.35){if(dice1<.03)put('star',x,z,.7+dice2*.7,of([H.orange,H.rose,H.gold]),0);continue;}
   if(dice1>dens||!free(x,z,.12)){if(dice1<dens+.05&&free(x,z,0))put(dice2<.5?'buds':'grass',x,z,.8+dice3*.7,dice2<.5?of(COOL):H.lime,of(WARM));continue;}
   const f=(pn*.5+.5)*6.99,id=(['stag','lettuce','anemone','table','fan','tubes','brain'] as const)[Math.floor(f)],hue=Math.floor((hills(x,z,5.5,s.blob+80)*.5+.5)*9.99),pal=[H.red,H.lilac,H.gold,H.pink,H.teal,H.orange,H.violet,H.rose,H.sky,H.peach];
   put(dice2<.22?'buds':id,x,z,(id==='table'?.8:.66)+dice3*dice3*.95,pal[hue],pal[(hue+3)%10]);}
 }

 // 2. The slopes and the open floor: rocks in families, plants thinning out with depth, stars on bare sand.
 const cell=2.4;for(let gz=0;gz<PIECE;gz+=cell)for(let gx=0;gx<PIECE;gx+=cell){const x=x0+gx+r()*cell*.9,z=z0+gz+r()*cell*.9,a=r(),b=r(),c=r();if(z<SURF_Z+16)continue;const d=seaDepthAt(x,z);if(d<2.2)continue;
  const lx=x-ORIGIN.x,lz=z-ORIGIN.z;let q=9;for(const s of DIVE_SPOTS)q=Math.min(q,Math.hypot(x-s.x,z-s.z)/diveBlobR(s,Math.atan2(z-s.z,x-s.x)));if(q<1.24)continue;
  floorNormalAt(x,z,nor);const steep=1-nor[1],pt=hills(x,z,12,5),kelp=placeMask(SEA_PLACES[2],x,z)+sm(24,12,Math.hypot(lx-44,(lz-9)*.8)),glow=sm(19,9,Math.hypot(lx-GLOW.x,lz-GLOW.z)),near=sm(2.3,1.2,q);
  if(kelp>.25&&a<.62*Math.min(1,kelp)&&free(x,z,.5)){const h=Math.min(d-.9,8.5+c*5.5);put('kelp',x,z,1.25+b*.5,b<.6?H.kelp:H.olive,H.olive,{st:h/(1.25+b*.5),lean:0});continue;}
  if(glow>.2){if(a<.60*glow&&free(x,z,.15)){put(b<.62?'glow':b<.8?'lettuce':'fan',x,z,.9+c*.95,b<.62?(c<.55?H.glow:H.glowViolet):of([H.pink,H.lilac,H.sky,H.teal]),H.lilac);}continue;}
  const dens=.10+.30*near+.55*sm(.04,.16,steep)+.22*sm(.1,.8,pt);if(a>dens*.62||!free(x,z,.5))continue;
  if(b<.24)put('rock',x,z,.7+c*c*2.1,H.teal,H.violet,{sink:.12});
  else if(b<.40)put(c<.5?'heap':'bouquet',x,z,.9+c*.7,of(d>13?DEEP:WARM),of(d>13?DEEP:COOL),{lean:.8});
  else if(b<.62)put('fan',x,z,.95+c*.75,of(d>13?DEEP:WARM),0,{lean:.7});
  else if(b<.74)put('tubes',x,z,.9+c*.6,of(d>13?DEEP:WARM));else if(b<.86)put('lettuce',x,z,.8+c*.6,of(DEEP));else if(d<9)put('grass',x,z,1.1,H.lime);else put('buds',x,z,1.4,of(DEEP),of(WARM));
 }
 // 3. The Glow Corner's walls: tall rocks round the hollow, open to the bay (east), a stone bridge over the way in.
 for(let n=0;n<15;n++){const a=.62+n/14*5.0,q=14.2+1.8*r(),x=ORIGIN.x+GLOW.x+Math.cos(a)*q,z=ORIGIN.z+GLOW.z+Math.sin(a)*q;put('rock',x,z,3.1+r()*2.1,H.teal,H.violet,{sink:.16,st:1.15+r()*.75,lean:.1});
  for(let m=0;m<4;m++){const b=a+Math.PI+(r()-.5)*1.3,px=x+Math.cos(b)*(3.2+r()*1.4),pz=z+Math.sin(b)*(3.2+r()*1.4);put(r()<.7?'glow':'fan',px,pz,1+r()*.7,r()<.5?H.glow:H.glowViolet,H.lilac);}}
 // 4. A few landmarks along the way down, so there is always a next thing to swim to.
 for(const [x,z,s,st] of [[-15,30,2.3,1.5],[-19,33,1.5,1.2],[11,27,1.7,1.1],[-38,40,2.8,1.7],[-34,44,1.8,1],[6,57,2.6,1.5],[10,61,1.7,1],[-5,78,2.7,1.8],[-36,80,3.2,1.6],[25,2,2,1.4],[29,-6,1.6,1],[31,24,2.4,1.5],[58,14,2.6,1.7],[-24,-8,2,1.4],[-28,4,1.6,1]] as const){
  const x1=ORIGIN.x+x,z1=ORIGIN.z+z;put('rock',x1,z1,s,H.teal,H.pink,{sink:.14,st,lean:.2});
  for(let m=0;m<5;m++){const a=r()*6.283,q=s*(.95+r()*.4);put((['fan','tubes','lettuce','stag','heap'] as const)[m],x1+Math.cos(a)*q,z1+Math.sin(a)*q,.8+r()*.5,of(WARM),of(COOL));}}
 // 5. What the sea has planted on the wreck in the bay (in the ship's own frame: across, height, along).
 {const c=Math.cos(STERN.yaw),n=Math.sin(STERN.yaw),f=wreckFrames((x,z)=>-seaDepthAt(ORIGIN.x+x,ORIGIN.z+z)).stern,at=new Vector3();for(const [u,v,y,id,s] of [[-3.1,2.3,4.2,'fan',.9],[-2,-2.2,4.2,'tubes',.8],[1.8,2.4,4.2,'fan',1],[4.2,-2.4,4.2,'lettuce',.7],[.4,-2.4,4.2,'stag',.8],[3.6,2.3,4.2,'anemone',.9],[-6.4,1.2,6.6,'lettuce',.7],[-4.8,-1.4,6.6,'fan',.7]] as const){at.set(v,y,u).applyMatrix4(f);
  put(id,ORIGIN.x+at.x,ORIGIN.z+at.z,s,of(WARM),of(COOL),{y:at.y,lean:0});}
  for(const [u,v,s] of [[10.5,1.5,.9],[11.8,-1.2,.8],[12.6,.6,1],[9.4,-4.4,.8],[-3,-5.2,.9],[13.8,2.6,.7]] as const)put('crate',ORIGIN.x+STERN.x+n*u+c*v,ORIGIN.z+STERN.z+c*u-n*v,s,0,0,{sink:.14,lean:1.1});}
 return out;}

export type Baked={bytes:ArrayBuffer;things:number};
/** `n` = steps along a side (64 near a reef, 32 on the open floor). */
export function bakePiece(i:number,j:number,n:number):Baked{
 const x0=PIECE_X0+i*PIECE,z0=PIECE_Z0+j*PIECE,st=PIECE/n,h=new Uint16Array((n+3)*(n+3)),g=new Uint8Array((n+1)*(n+1)*3),T0=placeThings(i,j),nor:[number,number,number]=[0,1,0];
 for(let b=-1;b<=n+1;b++)for(let a=-1;a<=n+1;a++)h[(b+1)*(n+3)+a+1]=Math.round(Math.min(31.9,seaDepthAt(x0+a*st,z0+b*st))*2048);
 const shade=new Float32Array((n+1)*(n+1));for(const t of T0){const k=KINDS[t.kind],R=k.r*t.s*1.15+st*.35,w=k.id==='rock'||k.id==='heap'||k.id==='bouquet'?.62:k.id==='star'||k.id==='grass'?.10:.34;
  for(let b=Math.max(0,Math.floor((t.z-R)/st));b<=Math.min(n,Math.ceil((t.z+R)/st));b++)for(let a=Math.max(0,Math.floor((t.x-R)/st));a<=Math.min(n,Math.ceil((t.x+R)/st));a++){const q=Math.hypot(a*st-t.x,b*st-t.z)/R;if(q<1)shade[b*(n+1)+a]=Math.min(.8,shade[b*(n+1)+a]+w*(1-q*q));}}
 for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){const x=x0+a*st,z=z0+b*st,k=b*(n+1)+a;floorNormalAt(x,z,nor);let q=9;for(const s of DIVE_SPOTS)q=Math.min(q,Math.hypot(x-s.x,z-s.z)/diveBlobR(s,Math.atan2(z-s.z,x-s.x)));
  const steep=1-nor[1],rock=Math.max(sm(.07,.24,steep+.05*hills(x,z,5,8)),sm(.25,.7,shade[k])*.8),grow=Math.min(1,sm(1.35,.7,q)*(.45+.4*hills(x,z,6,77))+shade[k]*.6+.25*sm(.2,.7,hills(x,z,14,4)));
  g[k*3]=rock*255;g[k*3+1]=Math.max(0,grow)*255;g[k*3+2]=shade[k]*255;}
 return{bytes:encodePiece(n,h,g,T0),things:T0.length};}
