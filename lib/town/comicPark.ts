/**
 * Park kit for the comic look (Nov 28 2026; owner: "custom and different and not generic", reusable everywhere): Stadium Park's
 * Lily Pond first, any lawn, garden or waterside after. Same contract as comicHarbour.ts / comicMatchday.ts: every prop is ONE
 * painted geometry (`Kit`), one `put` into the 50 m chunk's paint batch (0 draw calls, 0 materials), deterministic by seed
 * (`seedAt(x,z)`). A prop returns a `ParkProp`: `body`, and when it has them a lit kit (`glow`, lit at Sunset / Night), `spots`
 * (glow pools), `signs` (lettering quads: regions of the ONE park atlas), `solid` (colliders) and `noLand` (no-landing strips), all
 * in the prop's own frame (origin = foot on the lawn, front = +z). comicParkDress.ts places them by data. Pure three.js (no DOM).
 *
 * Offers. Trees and planting: parkTree (round, blossom, tall, willow; built on shadeTree's leaf masses), shrub (ball, dome, cone,
 * box; some in flower), hedge (clipped, scalloped), flowerBed (tulips, daisies, lavender, sunflowers, mixed, and a round "ball" bed
 * planted as a football), reeds (rushes, bulrushes, irises), lilyPads (notched pads, a water lily). Park furniture: picnicTable (with
 * a spread on it), picnicSet (blanket, basket, sandwiches, frisbee), kite (flying on its string from a peg), drinkFountain,
 * duckHouse (on its raft), ducks (mallards / white, on grass or swimming), birdBox, parkBoard (any atlas board on posts, roofed or
 * not), parkLamp (lantern on a fluted post with a hanging basket: lit, pool), bandstand, pergola (a rose arch over a walk), bugHotel,
 * sundial, steppingStones. Football: jumpers (jumpers for goalposts), reboundWall (painted target and goal), coneCourse (a
 * zig-zag dribbling lane), stumpCircle (the keepy-uppy circle of log seats).
 */
import * as T from 'three';
import {KitBuilder,CLOTH_FLAG,rnd,pick,football,type Kit} from './comicProps';
import {shadeTree,leafMound} from './comicPlants';
import {buntingKit} from './comicStreetBunting';

const PI=Math.PI,kb=()=>new KitBuilder();
/** Park paints: lawn and leaf greens in three tones (lit, body, shade), park-railing green, timber, stone, brick, flower colours. */
export const PARK={top:'#9ccf6a',mid:'#6fae5e',under:'#467f58',deep:'#3b6e4c',bark:'#8a6a4c',barkD:'#6f533b',iron:'#2f5a48',ironD:'#223f34',gold:'#d9ab4c',
 wood:'#b98a5c',woodD:'#8a6240',woodL:'#d8b585',stone:'#cfc6b3',stoneD:'#aea38c',stoneL:'#e6dfcf',brick:'#b8664a',soil:'#6b4a35',soilL:'#8a6448',straw:'#e2c27a',
 cream:'#fbf5e6',white:'#fdfaf0',ink:'#2c2433',lit:'#ffe2a0',glass:'#fff1c4',pink:'#f3a6c4',pinkL:'#fbd3e2',blossom:'#f7bcd2',rose:'#e7609a',red:'#e4505a',
 yellow:'#f4cc4c',orange:'#ea8a3e',violet:'#9d7ad6',lav:'#b59be6',blue:'#6f9fe0',sky:'#bfe1ec',teal:'#3f8f8a',navy:'#2f5f8f',water:'#7fc0d8',
 duck:'#8a6a4c',duckG:'#2f7d5a',willow:'#a9cf6e',willowD:'#7fae58',reed:'#7fa05a',reedD:'#5f8048',rush:'#7a5134'} as const;
const C=PARK;
/** The park signs atlas (1024 x 512, one texture and one material): region = [x, y, w, h] in pixels. */
export const PARK_ATLAS={w:1024,h:1024,name:[0,0,512,96],map:[512,0,256,256],rules:[768,0,256,256],drill:[0,96,256,160],ssg:[256,96,256,160],
 keepy:[0,256,256,160],rebound:[256,256,256,64],bugs:[256,320,256,48],duck:[256,368,256,48],band:[512,256,256,48],water:[512,304,256,48],
 sundial:[512,352,256,64],walk:[768,256,256,64],summit:[0,416,512,96],topo:[768,320,256,192],trail:[512,416,256,96],
 /* coverage pass (Nov 28): the atlas grew to 1024 high for Coral Cay's two places */cay:[0,512,512,96],cayRules:[512,512,256,256],farm:[0,608,512,96],farmRules:[768,512,256,256]} as const;
export type ParkRegion=Exclude<keyof typeof PARK_ATLAS,'w'|'h'>;
export type ParkSign={r:ParkRegion;w:number;h:number;x:number;y:number;z:number;yaw?:number;tilt?:number};
export type ParkGlow={x:number;y:number;z:number;r:number;halo?:number};
export type ParkProp={body:Kit;glow?:Kit;signs?:readonly ParkSign[];spots?:readonly ParkGlow[];
 /** colliders in the prop's frame: [dx, dz, w, d] */
 solid?:readonly (readonly [number,number,number,number])[];
 /** no parachute / jetpack landing: narrow strips [dx, dz, w, d, floor, top] in the prop's frame */
 noLand?:readonly (readonly [number,number,number,number,number,number])[]};
const prop=(b:KitBuilder,o:Omit<ParkProp,'body'>={}):ParkProp=>({body:b.done(),...o});

// ---------------------------------------------------------------------------------------------------------------- helpers
/** A leaf mass coloured in three flat bands by height (lit top, body, shade underside): the shade tree's recipe. */
const mass=(b:KitBuilder,x:number,y:number,z:number,r:number,sy=.6,detail=1,top:string=C.top,mid:string=C.mid,under:string=C.under,ry=0,sx=1)=>
 b.add(new T.IcosahedronGeometry(r,detail).scale(sx,sy,1),(_x,yy)=>yy>r*sy*.28?top:yy<-r*sy*.22?under:mid,x,y,z,0,ry);
const post=(b:KitBuilder,h:number,c:string,x=0,z=0,w=.12)=>b.box(w,h,w,c,x,h/2,z);
/** A small flower head facing up: petals round a centre (chunky: the ink eats anything under ~8 cm). */
function bloom(b:KitBuilder,x:number,y:number,z:number,petal:string,centre:string,r=.07,n=5,tilt=0){
 for(let i=0;i<n;i++){const a=i*2*PI/n;b.add(new T.OctahedronGeometry(1,0).scale(r*.55,.018,r*.32).translate(r*.5,0,0),petal,x,y,z,tilt,a,0);}
 b.add(new T.OctahedronGeometry(r*.34,0),centre,x,y+.012,z);return b;}
const stem=(b:KitBuilder,x:number,z:number,h:number,c:string=C.mid,lean=0,la=0)=>{b.beam([x,0,z],[x+Math.cos(la)*lean,h,z+Math.sin(la)*lean],.022,.022,c);return [x+Math.cos(la)*lean,h,z+Math.sin(la)*lean] as const;};
/** One flower of a kind at (x, z): stem, leaves and a real head shape. */
export type FlowerKind='tulip'|'daisy'|'lavender'|'sunflower'|'rose'|'poppy';
function flower(b:KitBuilder,kind:FlowerKind,x:number,z:number,seed:number,col:string,s=1){const la=rnd(seed,1)*6.28,lean=.04*s;
 if(kind==='tulip'){const [tx,ty,tz]=stem(b,x,z,.32*s,C.mid,lean,la);b.cyl(.06*s,.035*s,.11*s,col,tx,ty+.04*s,tz,5);b.leaf(.2*s,.07*s,C.mid,x,.02,z,1.1,la+2);return;}
 if(kind==='daisy'){const [tx,ty,tz]=stem(b,x,z,.24*s,C.mid,lean,la);bloom(b,tx,ty,tz,col,C.yellow,.08*s,6,-.25);return;}
 if(kind==='poppy'){const [tx,ty,tz]=stem(b,x,z,.36*s,C.mid,lean*1.5,la);bloom(b,tx,ty,tz,col,C.ink,.08*s,4,-.2);return;}
 if(kind==='lavender'){for(let i=0;i<3;i++){const a=la+i*2.1,ex=x+Math.cos(a)*.06*s,ez=z+Math.sin(a)*.06*s,h=(.34+.08*i)*s;b.beam([x,0,z],[ex,h,ez],.02,.02,C.reedD);
  b.add(new T.OctahedronGeometry(1,0).scale(.035*s,.09*s,.035*s),i%2?C.lav:col,ex,h+.06*s,ez);}return;}
 if(kind==='sunflower'){const [tx,ty,tz]=stem(b,x,z,.95*s,C.mid,lean,la);b.leaf(.24*s,.13*s,C.mid,x,.4*s,z,.6,la+1).leaf(.22*s,.12*s,C.under,x,.6*s,z,.6,la+4);
  b.add(new T.CylinderGeometry(.17*s,.17*s,.02,10),C.yellow,tx,ty,tz,1.15,la+1.6).add(new T.CylinderGeometry(.085*s,.085*s,.04,8),C.rush,tx,ty,tz,1.15,la+1.6);return;}
 {const [tx,ty,tz]=stem(b,x,z,.3*s,C.under,lean,la);b.add(new T.IcosahedronGeometry(.075*s,0),col,tx,ty+.03,tz);b.leaf(.12*s,.07*s,C.mid,tx,ty-.06,tz,.4,la);}// rose
}

// ---------------------------------------------------------------------------------------------------------------- trees and planting
export type TreeKind='round'|'blossom'|'tall'|'willow';
/**
 * A park tree. round / blossom: the shared shadeTree (separate leaf masses, dappled shadow), blossom adds a pink cloud of flowers and
 * fallen petals; tall: a columnar poplar (stacked narrow masses); willow: a leaning trunk, a low dome and curtains of hanging
 * strands (lean toward +z: turn it to face the water). h in metres. Give the trunk a collider; carries no-landing strips.
 */
export function parkTree(seed:number,h=5,kind:TreeKind='round'):ParkProp{
 if(kind!=='willow'){const t=shadeTree(seed,h,{species:kind==='round'?(rnd(seed,9)>.7?'fruit':'shade'):kind==='blossom'?'blossom':'tall'});return {body:t,solid:[[0,0,.5,.5]],noLand:t.noLand as unknown as ParkProp['noLand']};}
 const b=kb();
 // willow
 const th=h*.55,fx=0,fz=h*.12;b.beam([0,0,0],[fx*.5,th*.55,fz*.4],h*.08,h*.08,C.bark,6).beam([fx*.5,th*.55,fz*.4],[fx,th,fz],h*.065,h*.065,C.bark,6);
 for(let i=0;i<3;i++){const a=i*2.1+rnd(seed,2)*6;b.beam([fx,th,fz],[fx+Math.cos(a)*h*.22,th+h*.2,fz+Math.sin(a)*h*.22],h*.035,h*.035,C.barkD,5);}
 const cy=th+h*.24,R=h*.36;mass(b,fx,cy+h*.06,fz,h*.3,.5,1,'#bcdc7c',C.willow,C.willowD);
 for(let i=0;i<4;i++){const a=i*1.57+rnd(seed,3);mass(b,fx+Math.cos(a)*R*.8,cy-h*.02,fz+Math.sin(a)*R*.8,h*.19,.55,0,'#bcdc7c',C.willow,C.willowD,a);}
 const ring=(n:number,rad:number,y0:number,l0:number,l1:number,w:number,k0:number)=>{for(let i=0;i<n;i++){const a=i*2*PI/n+rnd(seed,k0+i)*.25,rr=rad*(.92+.16*rnd(seed,k0+40+i)),x=fx+Math.cos(a)*rr,z=fz+Math.sin(a)*rr,y=y0+rnd(seed,k0+80+i)*h*.04,len=h*(l0+(l1-l0)*rnd(seed,k0+120+i));
  const col=i%3===0?C.willowD:i%3===1?C.willow:'#93c062';b.leaf(len,w,col,x,y,z,-1.38,a+PI/2,.05);b.leaf(len*.75,w*.8,i%2?C.willow:'#bcdc7c',x+Math.cos(a)*.12,y+.1,z+Math.sin(a)*.12,-1.3,a+PI/2+.35,.05);}};
 ring(22,h*.46,cy-h*.04,.5,.66,.5,100);ring(12,h*.3,cy-h*.08,.38,.5,.42,300);
 const k=b.done();return {body:k,solid:[[0,0,.6,.6]],noLand:[-.4,0,.4].map(f=>[fx,fz+f*h,1.4*h,.45,h*.45,h*1.15] as const)};}

export type ShrubShape='ball'|'dome'|'cone'|'box';
/** A clipped shrub: ball, dome (three masses), cone (topiary in three tiers) or box; a seeded few are in flower (hydrangea heads). */
export function shrub(seed:number,shape:ShrubShape='ball',s=1):ParkProp{const b=kb(),fl=rnd(seed,1)>.5,fc=pick([C.blue,C.pink,C.cream,C.violet],seed,2);
 if(shape==='ball'){leafMound(b,0,.44*s,0,.54*s,.9,seed);leafMound(b,(rnd(seed,31)-.5)*.5*s,.26*s,.32*s,.32*s,.85,seed+7);}// leafy mounds, not clipped balls (Dec 23 2026)
 else if(shape==='dome'){leafMound(b,0,.4*s,0,.56*s,.8,seed);leafMound(b,.45*s,.3*s,.15*s,.38*s,.8,seed+5);leafMound(b,-.4*s,.28*s,-.2*s,.36*s,.8,seed+9);}
 else if(shape==='cone'){b.cyl(.05,.06,.3*s,C.bark,0,.15*s,0,5);for(let i=0;i<3;i++){const r=(.42-i*.11)*s,y=(.3+i*.42)*s;b.add(new T.CylinderGeometry(r*.35,r,.4*s,8),(_x,yy)=>yy>.05?C.top:C.mid,0,y+.2*s,0);}
  b.add(new T.IcosahedronGeometry(.1*s,0),C.mid,0,1.6*s,0);}
 else{b.add(new T.BoxGeometry(.9*s,.75*s,.9*s),(_x,yy)=>yy>.3*s?C.top:yy<-.25*s?C.under:C.mid,0,.38*s,0);b.add(new T.BoxGeometry(.7*s,.1*s,.7*s),C.top,0,.8*s,0);}
 if(fl&&shape!=='cone')for(let i=0;i<5;i++){const a=i*1.3+rnd(seed,3),r=.42*s,y=(shape==='box'?.6:.55)*s+rnd(seed,4+i)*.1;b.add(new T.IcosahedronGeometry(.11*s,0),i%2?fc:C.white,Math.cos(a)*r,y,Math.sin(a)*r);}
 const w=(shape==='dome'?1.5:shape==='cone'?.8:1)*s;return prop(b,{solid:[[0,0,w,w*.8]]});}

/** A clipped hedge, len m along x: a box with a lit top and shade foot, scalloped by soft lumps on top; a few flowers in it. */
export function hedge(seed:number,len=4,h=.95):ParkProp{const b=kb(),d=.85;
 b.add(new T.BoxGeometry(len,h,d,Math.max(1,Math.round(len)),2,1),(_x,yy)=>yy>h*.3?C.top:yy<-h*.2?C.under:C.mid,0,h/2,0);
 const n=Math.max(2,Math.round(len/1.1));for(let i=0;i<n;i++){const x=-len/2+(i+.5)*len/n;mass(b,x,h-.02,0,.42,.45,0,C.top,C.top,C.mid,i);}
 for(let i=0;i<4;i++){const x=(rnd(seed,i)-.5)*(len-.4),side=i%2?1:-1;b.add(new T.IcosahedronGeometry(.07,0),pick([C.pink,C.cream,C.yellow],seed,10+i),x,h*(.45+.35*rnd(seed,20+i)),side*d/2);}
 return prop(b,{solid:[[0,0,len,d]]});}

export type BedScheme='tulips'|'daisies'|'lavender'|'sunflowers'|'mixed'|'poppies'|'ball';
/** A flower bed w x d (m): timber or stone edging, soil, rows of real flower shapes in a scheme. 'ball': a round bed (w = diameter)
 *  planted as a football: white daisies with dark patches of violet, in the ball's own pattern. */
export function flowerBed(seed:number,w=2.4,d=1.1,scheme:BedScheme='mixed'):ParkProp{const b=kb(),stone=rnd(seed,1)>.5,ed=stone?C.stone:C.woodD;
 if(scheme==='ball'){const r=w/2;for(let i=0;i<14;i++){const a=i*2*PI/14;b.add(new T.BoxGeometry(.34,.16,.2),i%2?C.stone:C.stoneD,Math.cos(a)*r,.08,Math.sin(a)*r,0,-a+PI/2);}
  b.cyl(r-.05,r-.05,.12,C.soil,0,.06,0,14);
  const dark=[[0,0],...[0,1,2,3,4].map(i=>[Math.cos(i*1.2566+PI/2)*r*.66,Math.sin(i*1.2566+PI/2)*r*.66])];
  let k=0;for(let ring=0;ring<4;ring++){const rr=ring*r*.27,n=ring?Math.round(ring*5.6):1;for(let i=0;i<n;i++){const a=i*2*PI/n+ring*.4,x=Math.cos(a)*rr,z=Math.sin(a)*rr,dk=dark.some(([px,pz])=>Math.hypot(x-px,z-pz)<r*.22);
   b.beam([x,0,z],[x,.2,z],.03,.03,C.under).add(new T.IcosahedronGeometry(.13,0).scale(1,.75,1),dk?C.violet:C.white,x,.24,z,0,k);k++;}}// pompoms (chrysanthemums): 32 tris a head
  return prop(b,{solid:[[0,0,w,w]]});}
 for(const s of [-1,1]){b.box(w+.1,.16,.1,ed,0,.08,s*d/2);b.box(.1,.16,d,ed,s*w/2,.08,0);}b.box(w,.1,d,C.soil,0,.05,0);
 const kinds:FlowerKind[]=scheme==='tulips'?['tulip']:scheme==='daisies'?['daisy']:scheme==='lavender'?['lavender']:scheme==='sunflowers'?['sunflower','daisy']:scheme==='poppies'?['poppy','daisy']:['tulip','daisy','rose','lavender'];
 const cols=scheme==='tulips'?[C.red,C.yellow,C.pink,C.orange]:scheme==='daisies'?[C.white,C.cream,C.pinkL]:scheme==='lavender'?[C.violet,C.lav]:scheme==='poppies'?[C.red,C.white]:[C.rose,C.white,C.yellow,C.violet,C.orange];
 const nx=Math.max(2,Math.round(w/(scheme==='sunflowers'?.55:.36))),nz=Math.max(1,Math.round(d/(scheme==='sunflowers'?.55:.34)));let k=0;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=-w/2+(i+.5)*w/nx+(rnd(seed,30+k)-.5)*.08,z=-d/2+(j+.5)*d/nz+(rnd(seed,60+k)-.5)*.08,kind=scheme==='sunflowers'&&j<nz-1?'sunflower':kinds[(i+j)%kinds.length];
  flower(b,kind,x,z,seed+k,scheme==='tulips'?cols[(Math.floor(i/2)+j)%cols.length]:cols[(i*3+j)%cols.length],1);if(kind!=='sunflower'&&k%2)b.leaf(.16,.08,C.mid,x+.06,.1,z,.7,rnd(seed,90+k)*6);k++;}
 return prop(b,{solid:[[0,0,w,d]]});}

/** A clump of rushes at the water's edge: long blades, bulrushes (cattails) and, on a seeded half, yellow flag irises. ~150 tris. */
export function reeds(seed:number,s=1):ParkProp{const b=kb();
 for(let i=0;i<8;i++){const a=i*.8+rnd(seed,i)*.6,len=(.8+.6*rnd(seed,10+i))*s;b.leaf(len,.09*s,i%3?C.reed:C.reedD,Math.cos(a)*.12,0,Math.sin(a)*.12,1.25+rnd(seed,20+i)*.25,a,.02);}
 for(let i=0;i<3;i++){const a=i*2.1+rnd(seed,30),x=Math.cos(a)*.16,z=Math.sin(a)*.16,h=(1+.35*rnd(seed,31+i))*s;b.beam([x,0,z],[x*1.3,h,z*1.3],.025,.025,C.reedD);b.cyl(.045*s,.045*s,.22*s,C.rush,x*1.3,h+.02,z*1.3,6);}
 if(rnd(seed,40)>.5)for(let i=0;i<2;i++){const a=rnd(seed,41+i)*6.28,x=Math.cos(a)*.2,z=Math.sin(a)*.2;b.beam([x,0,z],[x,.65*s,z],.02,.02,C.reed);bloom(b,x,.66*s,z,C.yellow,C.orange,.08*s,3,-.4);}
 return prop(b);}
/** Lily pads on the water (flat, out of the shadow pass): notched pads in two greens, a water lily on a seeded few. */
export function lilyPads(seed:number,n=4):ParkProp{const b=kb();
 for(let i=0;i<n;i++){const a=i*2.4+rnd(seed,i)*.8,r=i?.45+.35*rnd(seed,10+i):0,pr=.26+.16*rnd(seed,20+i);
  b.add(new T.CylinderGeometry(pr,pr,.015,10,1,false,.35,2*PI-.7),i%2?'#5e9a4e':'#78b35a',Math.cos(a)*r,.01,Math.sin(a)*r,0,rnd(seed,30+i)*6.28);
  if(i===0||rnd(seed,40+i)>.75){const x=Math.cos(a)*r,z=Math.sin(a)*r,c=pick([C.pinkL,C.white,C.pink],seed,50+i);for(let j=0;j<7;j++)b.leaf(.13,.07,j%2?c:C.cream,x,.03,z,.55,j*.9);bloom(b,x,.07,z,c,C.yellow,.06,5,-.3);}}
 return prop(b);}

// ---------------------------------------------------------------------------------------------------------------- park furniture
/** A picnic table with its benches (one timber frame) and a spread: a checked runner, a basket, plates, a jug of orange, cups, a ball. */
export function picnicTable(seed:number):ParkProp{const b=kb(),wd=pick([C.wood,C.woodL,'#a7835c'],seed,1),L=1.8,h=.74;
 for(let i=0;i<4;i++)b.box(L,.05,.17,wd,0,h,-.27+i*.18);
 for(const z of [-.62,.62])for(let i=0;i<2;i++)b.box(L,.04,.14,wd,0,.44,z+(i-.5)*.15);
 for(const x of [-.65,.65]){b.beam([x,0,-.55],[x,h-.03,-.12],.07,.07,C.woodD).beam([x,0,.55],[x,h-.03,.12],.07,.07,C.woodD).box(.08,.06,1.5,C.woodD,x,.41,0);}
 const cloth=pick([[C.red,C.white],[C.blue,C.white],[C.teal,C.cream]] as const,seed,2);b.add(new T.PlaneGeometry(.55,.7,4,5).rotateX(-PI/2),(x,_y,z)=>(Math.floor((x+1)/.14)+Math.floor((z+1)/.14))%2?cloth[0]:cloth[1],-.1,h+.03,0);
 // the spread
 b.box(.34,.2,.24,C.straw,-.55,h+.13,-.05).beam([-.7,h+.23,-.05],[-.4,h+.23,-.05],.03,.03,C.woodD);
 for(const [x,z] of [[.3,-.2],[.35,.22]] as const){b.cyl(.12,.1,.02,C.white,x,h+.04,z,10);b.add(new T.CylinderGeometry(.05,.05,.04,3),C.cream,x,h+.07,z,0,rnd(seed,3)*6);}
 b.cyl(.06,.07,.22,C.glass,.65,h+.14,0,8).cyl(.058,.058,.12,C.orange,.65,h+.09,0,8);for(const x of [.05,.55])b.cyl(.04,.035,.09,pick([C.yellow,C.blue,C.red],seed,4),x,h+.07,.28,6);
 b.kit(football(.11),.2,.11,.75,seed);
 return prop(b,{solid:[[0,0,1.9,1.5]]});}
/** A picnic on the grass (flat: out of the shadow pass, no collider): checked blanket, a basket, sandwiches, cups, a frisbee and, on
 *  a seeded half, a ball. */
export function picnicSet(seed:number):ParkProp{const b=kb(),cl=pick([[C.red,C.white],[C.blue,C.cream],[C.yellow,C.teal],[C.pink,C.white]] as const,seed,1);
 b.add(new T.PlaneGeometry(1.9,1.5,6,5).rotateX(-PI/2),(x,_y,z)=>(Math.floor((x+2)/.32)+Math.floor((z+2)/.3))%2?cl[0]:cl[1],0,.015,0);
 b.box(.42,.24,.3,C.straw,-.55,.12,-.4).box(.44,.03,.32,C.woodD,-.55,.25,-.4).beam([-.72,.26,-.4],[-.38,.26,-.4],.03,.03,C.woodD);
 for(let i=0;i<3;i++)b.add(new T.CylinderGeometry(.09,.09,.06,3),i%2?C.cream:C.woodL,.1+i*.2,.05,.2,0,i*.7);
 for(const [x,z] of [[.5,-.3],[.65,-.1]] as const)b.cyl(.045,.035,.1,pick([C.red,C.blue,C.yellow],seed,2),x,.06,z,6);
 b.cyl(.14,.14,.025,pick([C.orange,C.pink,C.yellow,C.blue],seed,3),.4,.03,.55,10);
 if(rnd(seed,4)>.5)b.kit(football(.11),-.2,.11,.9,seed);else b.add(new T.IcosahedronGeometry(.07,0),C.orange,.25,.06,-.45);
 return prop(b);}
/** A kite flying on its string from a peg in the lawn: diamond in two colours, cross spars, a tail of bows; ~8 m up. No collider. */
export function kite(seed:number,up=8):ParkProp{const b=kb(),[c1,c2]=pick([[C.red,C.yellow],[C.blue,C.white],[C.orange,C.teal],[C.pink,C.violet]] as const,seed,1),kx=up*.45,ky=up,kz=0;
 b.box(.05,.25,.05,C.woodD,0,.12,0);const km=b.at();b.rope([0,.2,0],[kx,ky,kz],up*.06,.012,C.ink,6);
 const g=new T.BufferGeometry(),P=[0,.55,0,-.38,0,0,0,-.75,0, 0,.55,0,0,-.75,0,.38,0,0];g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();
 b.add(g,(x)=>x<0?c1:c2,kx,ky,kz,-.5,-PI/2.4);b.add(g.clone(),(x)=>x<0?c1:c2,kx,ky,kz,-.5,-PI/2.4,0,true);
 for(let i=0;i<5;i++){const t=(i+1)*.32;b.add(new T.OctahedronGeometry(1,0).scale(.1,.02,.05),i%2?c1:c2,kx-t*.2,ky-.75-t,kz-t*.12,0,0,.3*(i%2?1:-1));}
 b.rope([kx,ky-.7,kz],[kx-.35,ky-2.3,kz-.2],.1,.008,C.ink,3);
 // cloth wind: the whole kite rides on its line (pinned at the peg), dips in a lull and swings in a gust
 b.cloth(km,CLOTH_FLAG,.6,x=>{const u=Math.max(0,Math.min(1,x/kx));return [Math.pow(u,1.3),u*.35];});
 return prop(b);}
/** A drinking fountain: a stone pedestal, a bowl with a brass spout and push button, a kids' step, a damp patch; the WATER BREAK plaque. */
export function drinkFountain(seed:number):ParkProp{const b=kb(),body=pick([C.iron,C.stone,C.teal],seed,1);
 b.cyl(.17,.22,.85,body,0,.43,0,8).cyl(.3,.24,.12,body,0,.9,0,10).cyl(.25,.25,.02,C.water,0,.96,0,10).cyl(.03,.03,.12,C.gold,0,1.0,0,6).box(.06,.04,.06,C.gold,.18,.97,0);
 b.box(.4,.14,.3,C.stoneD,0,.07,.36);b.cyl(.45,.45,.01,'#5f7f6a',0,.006,.15,10);
 return prop(b,{solid:[[0,0,.55,.55]],signs:[{r:'water',w:.46,h:.09,x:0,y:.6,z:.2,tilt:-.08}]});}
/** A duck house on a floating raft with a ramp down to the water; the roof is shingled and the door dark. Stands in the water. */
export function duckHouse(seed:number):ParkProp{const b=kb(),wall=pick([C.cream,'#d9e8d0',C.sky],seed,1),roof=pick([C.red,C.teal,C.navy],seed,2);
 b.box(1.4,.12,1.1,C.woodD,0,.04,0).box(.8,.5,.6,wall,0,.35,0).box(.22,.26,.02,C.ink,0,.25,.31);
 for(const s of [-1,1])b.box(.5,.04,.74,roof,s*.21,.7,0,0,0,s*-.6);b.box(.06,.06,.76,C.woodD,0,.84,0);
 b.box(.3,.03,.6,C.wood,0,.05,.75,-.25);for(let i=0;i<3;i++)b.box(.3,.02,.03,C.woodD,0,.03+i*.06,.6+i*.15);
 return prop(b,{signs:[{r:'duck',w:.62,h:.12,x:0,y:.56,z:.31}]});}
/** Static ducks (n): a mallard drake and ducks, or white farmyard ducks; swim = sitting on the water. */
export function ducks(seed:number,n=3,swim=false):ParkProp{const b=kb(),white=rnd(seed,1)>.7;
 for(let i=0;i<n;i++){const a=i*2.3+rnd(seed,2)*6,r=i?.5+.4*rnd(seed,3+i):0,x=Math.cos(a)*r,z=Math.sin(a)*r,yaw=rnd(seed,10+i)*6.28,y=swim?.0:.12,drake=!white&&i%2===0;
  const body=white?C.white:drake?'#c8c2b0':C.duck,head=white?C.white:drake?C.duckG:C.duck;
  b.add(new T.IcosahedronGeometry(.16,0).scale(.8,.6,1.25),body,x,y+.1,z,0,yaw);b.add(new T.IcosahedronGeometry(.085,0),head,x+Math.sin(yaw)*.2,y+.27,z+Math.cos(yaw)*.2);
  b.add(new T.BoxGeometry(.05,.025,.09),C.orange,x+Math.sin(yaw)*.29,y+.26,z+Math.cos(yaw)*.29,0,yaw);b.add(new T.ConeGeometry(.06,.12,4),drake?C.ink:body,x-Math.sin(yaw)*.22,y+.17,z-Math.cos(yaw)*.22,-1.2,yaw);
  if(!swim)for(const s of [-1,1])b.beam([x+Math.cos(yaw)*s*.06,0,z-Math.sin(yaw)*s*.06],[x+Math.cos(yaw)*s*.06,y+.04,z-Math.sin(yaw)*s*.06],.025,.025,C.orange);}
 return prop(b);}
/** A bird box on a pole: pitched roof, the round hole, a perch, and on a seeded half a little bird on the roof. */
export function birdBox(seed:number,h=2.4):ParkProp{const b=kb(),c=pick([C.teal,C.wood,C.blue,C.red],seed,1);
 post(b,h,C.woodD,0,0,.09);b.box(.26,.32,.24,c,0,h+.1,0).box(.09,.09,.02,C.ink,0,h+.15,.125).box(.02,.02,.12,C.woodD,0,h+.05,.16);
 for(const s of [-1,1])b.box(.2,.03,.3,C.woodD,s*.08,h+.3,0,0,0,s*-.7);
 if(rnd(seed,2)>.5){b.add(new T.IcosahedronGeometry(.06,0).scale(1,.8,1.4),pick([C.orange,C.blue,C.yellow],seed,3),.02,h+.42,0);b.add(new T.ConeGeometry(.02,.04,3).rotateX(PI/2),C.ink,.02,h+.43,.09);}
 return prop(b,{solid:[[0,0,.2,.2]]});}
/** Any lettered park board on two posts (a region of the park atlas), with a little gabled roof when `roof`; w x h is the face. */
export function parkBoard(seed:number,r:ParkRegion,w=1.2,h=.8,roof=true,paint:string=C.iron,both=true):ParkProp{const b=kb(),y0=.55,yc=y0+h/2;
 for(const s of [-1,1])b.box(.09,y0+h+.1,.09,paint,s*(w/2+.06),(y0+h+.1)/2,0);
 b.box(w+.2,h+.12,.05,paint,0,yc,-.04);b.box(w+.2,.05,.1,C.gold,0,y0-.06,0);
 if(roof){for(const s of [-1,1])b.box(w+.36,.04,.32,paint,0,y0+h+.17,s*.12,s*.45);b.add(new T.IcosahedronGeometry(.06,0),C.gold,0,y0+h+.25,0);}
 return prop(b,{solid:[[0,0,w+.3,.3]],signs:both?[{r,w,h,x:0,y:yc,z:-.01},{r,w,h,x:0,y:yc,z:-.072,yaw:PI}]:[{r,w,h,x:0,y:yc,z:-.01}]});}
/** A park lamp: fluted iron post, scroll arm, caged lantern (lit glass) and a hanging basket of flowers. Lit + a pool. */
export function parkLamp(seed:number,h=3.4):ParkProp{const b=kb(),g=kb(),paint=pick([C.iron,C.ironD,C.navy],seed,1);
 b.cyl(.16,.2,.4,paint,0,.2,0,8).cyl(.06,.09,h-.4,paint,0,.4+(h-.4)/2,0,8).cyl(.1,.1,.08,C.gold,0,h-.3,0,8);
 b.cyl(.14,.1,.1,paint,0,h,0,6).cyl(.2,.03,.16,paint,0,h+.52,0,6).add(new T.IcosahedronGeometry(.05,0),C.gold,0,h+.64,0);
 for(let i=0;i<4;i++){const a=i*PI/2+PI/4;b.beam([Math.cos(a)*.13,h+.05,Math.sin(a)*.13],[Math.cos(a)*.15,h+.44,Math.sin(a)*.15],.025,.025,paint);}
 g.cyl(.13,.1,.38,C.glass,0,h+.24,0,6);
 // the arm and its basket
 const ax=.55;b.beam([0,h-.5,0],[ax,h-.5,0],.04,.04,paint).beam([0,h-.85,0],[ax*.6,h-.5,0],.03,.03,paint).beam([ax,h-.5,0],[ax,h-.75,0],.015,.015,C.ink);
 b.cyl(.22,.14,.16,C.straw,ax,h-.85,0,8);for(let i=0;i<7;i++){const a=i*.9+rnd(seed,2);b.add(new T.IcosahedronGeometry(.075,0),i%3?pick([C.pink,C.red,C.violet,C.yellow],seed,3+i):C.mid,ax+Math.cos(a)*.17,h-.77+rnd(seed,10+i)*.06,Math.sin(a)*.17);}
 for(let i=0;i<4;i++){const a=i*1.6+rnd(seed,20);b.leaf(.3,.08,C.mid,ax+Math.cos(a)*.18,h-.86,Math.sin(a)*.18,-1.1,a+PI/2);}
 return {body:b.done(),glow:g.done(),solid:[[0,0,.4,.4]],spots:[{x:0,y:h+.24,z:0,r:3.6,halo:.4}]};}
/** A bandstand: octagonal brick plinth with steps (front), eight iron posts, a lacy frieze, a striped roof of stacked frusta with a
 *  finial and pennant, music stands and a drum inside. ~1.5k tris. The plinth collides (it is a stage, not a floor). */
export function bandstand(seed:number,r=3):ParkProp{const b=kb(),g=kb(),[rc1,rc2]=pick([[C.red,C.cream],[C.teal,C.cream],[C.navy,C.cream]] as const,seed,1),ph=.6,H=3.1;
 b.add(new T.CylinderGeometry(r,r+.08,ph,8),(_x,yy)=>yy>ph*.3?C.stoneL:C.brick,0,ph/2,0,0,PI/8);b.add(new T.CylinderGeometry(r+.1,r+.1,.08,8),C.stone,0,ph+.04,0,0,PI/8);
 for(let i=0;i<3;i++)b.box(1.6,.2*(i+1),.34,C.stone,0,.1*(i+1),r*.93+.34*(2.6-i));
 for(let i=0;i<8;i++){const a=i*PI/4+PI/8,x=Math.cos(a)*(r-.22),z=Math.sin(a)*(r-.22);b.cyl(.06,.07,H-ph,C.iron,x,ph+(H-ph)/2,z,6);
  const a2=a+PI/4,x2=Math.cos(a2)*(r-.22),z2=Math.sin(a2)*(r-.22);b.beam([x,H-.1,z],[x2,H-.1,z2],.06,.06,C.iron);b.beam([x,H-.45,z],[(x+x2)/2,H-.2,(z+z2)/2],.03,.03,C.cream).beam([(x+x2)/2,H-.2,(z+z2)/2],[x2,H-.45,z2],.03,.03,C.cream);
  if(i!==1&&i!==2)b.beam([x,ph+.55,z],[x2,ph+.55,z2],.04,.04,C.iron);}
 for(let k=0;k<4;k++){const r0=(r+.35)*(1-k/4),r1=(r+.35)*(1-(k+1)/4);b.add(new T.CylinderGeometry(r1,r0,.42,8,1,true),(x,_y,z)=>Math.floor((Math.atan2(z,x)+PI)/(PI/4)+.5)%2?rc1:rc2,0,H+.21+k*.42,0,0,PI/8);}
 b.add(new T.CylinderGeometry(r+.35,r+.35,.08,8),rc1,0,H,0,0,PI/8);b.cyl(.04,.04,.9,C.iron,0,H+2.1,0,5).add(new T.IcosahedronGeometry(.12,0),C.gold,0,H+1.75,0);
 b.add(new T.PlaneGeometry(.6,.3),C.yellow,.32,H+2.4,0).add(new T.PlaneGeometry(.6,.3).rotateY(PI),C.yellow,.32,H+2.4,0);
 for(let i=0;i<3;i++){const a=-PI/2+(i-1)*.7,x=Math.cos(a)*1.2,z=Math.sin(a)*1.2;b.beam([x,ph,z],[x,ph+1.05,z],.025,.025,C.ink).box(.4,.28,.03,C.white,x,ph+1.15,z,-.4,a+PI/2+PI);}
 b.cyl(.32,.32,.36,C.red,0,ph+.3,-.2,10).cyl(.33,.33,.04,C.cream,0,ph+.5,-.2,10);
 g.add(new T.IcosahedronGeometry(.12,0),C.glass,0,H-.2,0);
 const R=r+.35;return {body:b.done(),glow:g.done(),solid:[[0,0,r*1.9,r*1.9]],spots:[{x:0,y:H-.2,z:0,r:3.2}],noLand:[[0,-R*.5,R*2,.6,ph,H+2.5],[0,0,R*2,.6,ph,H+2.5],[0,R*.5,R*2,.6,ph,H+2.5]],
  signs:[{r:'band',w:1.9,h:.36,x:0,y:H-.3,z:r*.93+.02}]};}
/** A rose arch over a walk: span m between the posts (across x), two pairs of posts, beams and slats on top, climbing roses. Only the
 *  posts collide; two no-landing strips across the top. */
export function pergola(seed:number,span=5.4,depth=1.6):ParkProp{const b=kb(),wd=pick([C.wood,C.cream,C.woodL],seed,1),H=2.7,hx=span/2;
 for(const x of [-hx,hx])for(const z of [-depth/2,depth/2]){b.box(.22,H,.22,wd,x,H/2,z).box(.3,.12,.3,wd,x,.06,z);}
 for(const x of [-hx,hx])for(let i=0;i<5;i++)b.box(.05,.05,depth,wd,x,.5+i*.45,0);
 for(const z of [-depth/2,depth/2])b.box(span+.6,.16,.12,wd,0,H+.05,z);
 for(let i=0;i<7;i++){const x=-hx+(i+.5)*span/7;b.box(.08,.1,depth+.5,wd,x,H+.18,0);}
 for(const x of [-hx,hx]){for(let i=0;i<7;i++){const y=.3+i*.36,a=rnd(seed,i+(x>0?20:0))*6.28;mass(b,x+Math.cos(a)*.16,y,Math.sin(a)*.4,.3,.8,0,C.top,C.mid,C.under,a);
   b.add(new T.IcosahedronGeometry(.1,0),pick([C.rose,C.pink,C.red,C.pinkL],seed,40+i),x+Math.cos(a+1)*.25,y+.12,Math.sin(a+1)*.4);}}
 for(let i=0;i<13;i++){const x=-hx+i*span/12,z=(rnd(seed,60+i)-.5)*depth*1.1;mass(b,x,H+.3,z,.4,.55,0,C.top,C.mid,C.under,i);if(i%3!==1)b.add(new T.IcosahedronGeometry(.085,0),pick([C.rose,C.pinkL,C.red],seed,70+i),x+.15,H+.5,z+.2);}
 return prop(b,{solid:[[-hx,0,.3,depth+.2],[hx,0,.3,depth+.2]],noLand:[[0,-.45,span+.6,.4,1.6,4],[0,.45,span+.6,.4,1.6,4]]});}
/** A bug hotel: a timber frame on legs under a little roof, its rooms stuffed with log ends, bamboo tubes, pine cones, straw and a
 *  brick with holes; the BUG HOTEL plank (the Bug squad's guests). */
export function bugHotel(seed:number):ParkProp{const b=kb(),W=1.1,H=1.2,D=.4,y0=.3;
 for(const x of [-W/2,W/2])b.box(.08,y0+H,.08,C.woodD,x,(y0+H)/2,0);for(let i=0;i<4;i++)b.box(W,.05,D,C.woodD,0,y0+i*H/3,0);b.box(W,H,.03,C.woodD,0,y0+H/2,-D/2);
 for(const s of [-1,1])b.box(.75,.05,D+.2,C.red,s*.3,y0+H+.18,0,0,0,s*-.55);
 const cell=(cx:number,cy:number,kind:number)=>{const w=W/2-.06,h=H/3-.06;
  if(kind===0)for(let i=0;i<4;i++)for(let j=0;j<2;j++){const rr=.08+.02*rnd(seed,i+j*5);b.add(new T.CylinderGeometry(rr,rr,D-.06,6,1,true).rotateX(PI/2),C.bark,cx-w/2+.09+i*(w-.18)/3,cy+(j-.5)*h*.5,0).add(new T.CircleGeometry(rr,6),C.woodL,cx-w/2+.09+i*(w-.18)/3,cy+(j-.5)*h*.5,D/2-.03);}
  else if(kind===1)for(let i=0;i<5;i++)for(let j=0;j<3;j++)b.add(new T.CylinderGeometry(.04,.04,D-.06,5,1,true).rotateX(PI/2),C.straw,cx-w/2+.06+i*(w-.12)/4,cy+(j-1)*h*.3,0).add(new T.CircleGeometry(.03,5),C.ink,cx-w/2+.06+i*(w-.12)/4,cy+(j-1)*h*.3,D/2-.02);
  else if(kind===2)for(let i=0;i<6;i++)b.add(new T.OctahedronGeometry(.07,0).scale(1,1.4,1),C.rush,cx-w/2+.07+(i%3)*(w-.14)/2,cy+(i<3?-.08:.08),.05);
  else{b.box(w,h*.9,D-.08,C.brick,cx,cy,0);for(let i=0;i<3;i++)b.box(.06,.06,.02,C.ink,cx-.15+i*.15,cy,D/2-.03);}};
 for(let r=0;r<3;r++)for(let c=0;c<2;c++)cell((c-.5)*W/2,y0+(r+.5)*H/3,(r*2+c+Math.floor(rnd(seed,1)*4))%4);
 return prop(b,{solid:[[0,0,W+.1,D+.1]],signs:[{r:'bugs',w:.9,h:.17,x:0,y:y0+H+.02,z:D/2+.03}]});}
/** A sundial: a stone pedestal, a brass dial with hour ticks and a gnomon, a ring of flagstones; its plaque on the dial's face. */
export function sundial(seed:number):ParkProp{const b=kb(),H=.95;
 b.cyl(.2,.26,H,C.stone,0,H/2,0,8).cyl(.3,.26,.1,C.stoneL,0,H+.05,0,8).cyl(.27,.27,.02,C.gold,0,H+.11,0,12);
 for(let i=0;i<8;i++){const a=i*PI/4;b.box(.025,.012,.07,C.ink,Math.cos(a)*.22,H+.125,Math.sin(a)*.22,0,-a+PI/2);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,-.2,0,0,.15,0,.22,-.2],3));g.computeVertexNormals();b.add(g,C.woodD,0,H+.12,0).add(g.clone(),C.gold,0,H+.12,0,0,0,0,true);
 for(let i=0;i<8;i++){const a=i*PI/4+rnd(seed,1)*.2;b.add(new T.CylinderGeometry(.3,.3,.04,6),i%2?C.stoneD:C.stone,Math.cos(a)*.75,.02,Math.sin(a)*.75,0,a);}
 return prop(b,{solid:[[0,0,.5,.5]],signs:[{r:'sundial',w:.4,h:.1,x:0,y:H-.25,z:.215,tilt:0}]});}
/** Stepping stones laid in the lawn along +z (flat, out of the shadow pass, walk over them). */
export function steppingStones(seed:number,n=6,len=5):ParkProp{const b=kb();
 for(let i=0;i<n;i++){const z=-len/2+i*len/(n-1),x=Math.sin(i*1.3+rnd(seed,1)*6)*.25,r=.28+.08*rnd(seed,i);b.add(new T.CylinderGeometry(r,r*1.05,.05,7).scale(1,1,.8),i%2?C.stone:C.stoneD,x,.025,z,0,rnd(seed,10+i)*6);}
 return prop(b);}

// ---------------------------------------------------------------------------------------------------------------- football
/** Jumpers for goalposts: two piles of clothes `gap` m apart (a goal mouth across x): a folded jumper in a kit colour, a bag or a
 *  water bottle each; the ball on a seeded half. Walk / kick through: no collider. */
export function jumpers(seed:number,gap=3.2):ParkProp{const b=kb(),cols=[C.red,C.blue,C.yellow,C.teal,C.orange,C.navy];
 for(const s of [-1,1]){const x=s*gap/2,c=pick(cols,seed,s>0?1:2),c2=pick(cols,seed,s>0?3:4);
  b.add(new T.BoxGeometry(.5,.12,.38,2,1,1),(xx)=>Math.abs(xx)<.12?C.white:c,x,.06,0,0,rnd(seed,5+s)*.6);b.box(.46,.1,.34,c2,x+.04,.17,.02,0,rnd(seed,6+s)*.8);
  b.beam([x-.25,.05,.15],[x-.5,.03,.32],.1,.06,c);
  if(s<0)b.box(.4,.26,.24,C.ink,x-.5,.13,-.35,0,.4);else b.cyl(.04,.045,.24,C.sky,x+.45,.12,-.2,6);}
 if(rnd(seed,7)>.4)b.kit(football(.11),.6,.11,1.4,seed);
 return prop(b);}
/** A rebound wall: a timber wall on posts with struts behind; its face painted with a goal outline and two target rings, the REBOUND
 *  WALL plank on the top rail; a ball and a worn strip in front. w across x, faces +z. */
export function reboundWall(seed:number,w=3.4):ParkProp{const b=kb(),H=1.5,face=pick([C.teal,C.navy,'#4d8a5a'],seed,1);
 for(let i=0;i<5;i++)b.box(w,H/5-.02,.08,i%2?face:C.woodL,0,.08+(i+.5)*H/5,0);
 for(const x of [-w/2,0,w/2]){b.box(.14,H+.25,.14,C.woodD,x,(H+.25)/2,-.08);b.beam([x,0,-.9],[x,H*.8,-.1],.08,.08,C.woodD);}
 b.box(w+.2,.1,.16,C.woodD,0,H+.2,0);
 const pz=.045;b.box(w*.8,.06,.01,C.white,0,1.25,pz).box(.06,1.15,.01,C.white,-w*.4,.68,pz).box(.06,1.15,.01,C.white,w*.4,.68,pz);
 for(const [x,y] of [[-w*.26,.95],[w*.26,.55]] as const){b.add(new T.RingGeometry(.12,.2,14),C.red,x,y,pz+.005);b.add(new T.CircleGeometry(.07,10),C.yellow,x,y,pz+.006);}
 b.add(new T.PlaneGeometry(w*.8,1.6).rotateX(-PI/2),'#8f9b62',0,.012,1.1);b.kit(football(.11),.6,.11,1.4,seed);
 return prop(b,{solid:[[0,-.1,w+.2,.3],[0,-.55,w+.2,.55]],signs:[{r:'rebound',w:w*.7,h:w*.7/4,x:0,y:H+.24,z:.085},{r:'rebound',w:w*.36,h:w*.09,x:w*.25,y:H*.62,z:-.045,yaw:PI}]});}
/** A cone dribbling lane: n cones in a zig-zag along +z (len m), a start line and a ball at the start, a little flag at the end. */
export function coneCourse(seed:number,n=6,len=7):ParkProp{const b=kb(),cc=pick([C.orange,C.yellow,C.red],seed,1);
 for(let i=0;i<n;i++){const z=-len/2+.8+i*(len-1.6)/(n-1),x=(i%2?.45:-.45);b.cyl(.04,.15,.32,i%2?cc:C.orange,x,.16,z,6).cyl(.16,.16,.025,i%2?cc:C.orange,x,.012,z,6);}
 b.add(new T.PlaneGeometry(1.4,.08).rotateX(-PI/2),C.white,0,.015,-len/2);b.kit(football(.11),0,.11,-len/2-.35,seed);
 b.box(.03,.9,.03,C.white,0,.45,len/2).add(new T.PlaneGeometry(.3,.2),C.yellow,.15,.8,len/2).add(new T.PlaneGeometry(.3,.2).rotateY(PI),C.yellow,.15,.8,len/2);
 return prop(b);}
/** The keepy-uppy circle: n log stumps (seats) round a worn earth patch, a ball resting on one stump. Each stump collides. */
export function stumpCircle(seed:number,n=6,r=2.3):ParkProp{const b=kb(),solid:[number,number,number,number][]=[];
 b.add(new T.CircleGeometry(r*.72,14).rotateX(-PI/2),C.soilL,0,.012,0);
 for(let i=0;i<n;i++){const a=i*2*PI/n+rnd(seed,1)*.3,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.38+.12*rnd(seed,2+i),rr=.24+.05*rnd(seed,10+i);
  b.add(new T.CylinderGeometry(rr,rr*1.1,h,8),(_x,yy)=>yy>h/2-.02?C.woodL:C.bark,x,h/2,z);b.add(new T.RingGeometry(rr*.4,rr*.5,8).rotateX(-PI/2),C.woodD,x,h+.003,z);solid.push([x,z,rr*2,rr*2]);
  if(i===1)b.kit(football(.11),x,h+.11,z,seed);}
 return prop(b,{solid});}

// ---------------------------------------------------------------------------------------------------------------- hilltop (Summit Isle)
/** A toposcope: a stone drum with a brass rim; its dial (atlas 'topo', laid flat on top, north = -z) names what you can see. Place it
 *  with yaw 0 so the arrows point true. */
export function toposcope(seed:number):ParkProp{const b=kb(),H=1.05;
 b.cyl(.42,.5,H,pick([C.stone,C.stoneL],seed,1),0,H/2,0,10).cyl(.52,.46,.1,C.stoneD,0,H+.05,0,10).cyl(.5,.5,.03,C.gold,0,H+.11,0,12);
 for(let i=0;i<10;i++){const a=i*PI/5;b.box(.2,.08,.06,i%2?C.stoneD:C.stone,Math.cos(a)*.47,.25+(i%3)*.22,Math.sin(a)*.47,0,-a);}
 b.cyl(.75,.8,.08,C.stoneD,0,.04,0,10);
 return prop(b,{solid:[[0,0,1,1]],signs:[{r:'topo',w:.84,h:.63,x:0,y:H+.13,z:0,tilt:-PI/2}]});}
/** A walkers' cairn: stacked flat stones, smaller to the top; on a seeded half a tiny pennant. */
export function cairn(seed:number,h=1.3):ParkProp{const b=kb(),n=6;let y=0;
 for(let i=0;i<n;i++){const r=(.5-i*.065)*(h/1.3),t=r*.55;b.add(new T.IcosahedronGeometry(r,0).scale(1,.5,1),i%2?C.stoneD:C.stone,(rnd(seed,i)-.5)*.08,y+t*.5,(rnd(seed,i+9)-.5)*.08,0,rnd(seed,20+i)*6);y+=t*.95;}
 if(rnd(seed,30)>.5){b.beam([0,y-.05,0],[0,y+.6,0],.025,.025,C.woodD);b.add(new T.PlaneGeometry(.3,.18),C.red,.15,y+.5,0).add(new T.PlaneGeometry(.3,.18).rotateY(PI),C.red,.15,y+.5,0);}
 return prop(b,{solid:[[0,0,1,1]]});}
/** Summit pennants (the hillside pass, Nov 28): a string of small flags between two timber poles with gold finials, `span` m long,
 *  running toward `heading` (radians from +x; place the row with yaw 0, like the street bunting, so the cloth wind's frame holds). Each
 *  flag is its own piece of cloth (comicStreetBunting.ts buntingKit: the pennant kind). The poles are solid; no landing on the line. */
export function pennantLine(seed:number,span=10,heading=0):ParkProp{const b=kb(),H=4.3,hx=Math.cos(heading)*span/2,hz=Math.sin(heading)*span/2;
 for(const e of [-1,1]){b.beam([e*hx,-1.6,e*hz],[e*hx,H+.2,e*hz],.12,.12,C.woodD);b.add(new T.OctahedronGeometry(.11,0),C.gold,e*hx,H+.3,e*hz);}
 b.kit(buntingKit({a:[-hx,H,-hz],b:[hx,H,hz],sag:.5,shapes:['tri','long','swallow','tri'],size:.66,gap:.8,paints:[C.red,C.yellow,C.cream,C.teal,C.blue],seed:seed+3}),-hx,H,-hz);
 const alongX=Math.abs(hx)>=Math.abs(hz);
 return prop(b,{solid:[[-hx,-hz,.3,.3],[hx,hz,.3,.3]],noLand:[[0,0,alongX?span:.7,alongX?.7:span,2.6,H+.5]]});}
/** Alpine flowers: low cushion plants round a stone, starred with tiny gentians, campions, saxifrage and buttercups. No collider. */
export function alpineClump(seed:number,s=1):ParkProp{const b=kb(),cols=[C.blue,C.pink,C.white,C.yellow,C.violet];
 b.add(new T.IcosahedronGeometry(.28*s,0).scale(1,.55,.9),C.stoneD,(rnd(seed,1)-.5)*.3,.06,(rnd(seed,2)-.5)*.3,0,rnd(seed,3)*6);
 for(let i=0;i<3;i++){const a=i*2.1+rnd(seed,4)*6,r=.38*s,x=Math.cos(a)*r,z=Math.sin(a)*r,rr=(.22+.08*rnd(seed,5+i))*s;mass(b,x,.04,z,rr,.45,0,C.top,C.mid,C.under,a);
  const c=pick(cols,seed,10+i);for(let j=0;j<4;j++){const q=j*1.6+rnd(seed,20+j);b.add(new T.OctahedronGeometry(.055*s,0),j%3?c:C.white,x+Math.cos(q)*rr*.6,.04+rr*.32,z+Math.sin(q)*rr*.6);}}
 return prop(b);}
