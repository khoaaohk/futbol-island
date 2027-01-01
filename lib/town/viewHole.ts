// VIEW HOLE (Dec 31 2026; owner, West Beach: "in this view the umbrella covers and is missing at the bottom"). The camera's arm (camViews/oneArm.ts) gets shorter for walls and goes under the roofs it has boxes for;
// what it knows nothing of (a comic parasol, an awning, a sail, a crown) stood between the lens and the player, and the near plane cut it open. This is the picture's own answer, for everything in the island's
// shared paint at once: what stands on the way from the lens to the player is left out in a round hole with a soft grained rim, and a thing that is no wall is gone before it comes as near as the near plane.
//  - by the place alone: no list of things, no draw, no program more (the umbrellas a ball can pop: one); nothing switches, so nothing jumps or flickers; a shadow is drawn with another material and stays.
//  - nothing lower than LOW over the player's feet is left out (floors, kerbs, benches, the hill under the lens), nor what stands beside or behind the player.
//  - a trunk is never cut (Dec 31, third look): a hole in a thing thinner than itself saws it through, and a palm's upper half hung in the air. It turns half see-through there instead (Jan 1 2027: the leaning palms
//    of the beaches stood before the player like a post), grain by grain, with the hole's own soft rim. Leaves, straw, walls and roofs give way.
//  - a parasol is small and thin: a hole in it left ribs and half a pole in the air (Dec 31, second look). It gives way as ONE thing, evenly, and the hole leaves it alone: SHADE below.
// The same hole as Nando's house has of its own (stilt/camera.ts cutAway). Text and numbers only: no import, in the lazy chunks of wallArt.ts and camViews/.
export const HOLE={/** radius at the lens, at the player (m) */lens:.8,body:1.25,chest:1.15,/** it ends this far before the player */end:.18,rim:.12,low:.92,/** how much of a trunk is still drawn in the hole */trunk:.42,/** gone / whole, m from the lens (near plane .5, its corners .7) */near:[.75,1.5]} as const;
/** dir: from the lens to the player's chest, in the lens's own frame (unit) and how far (m). open: how far of that way the hole is open (0 to 1). Set by aimHole; 0 in the Original view. */
export const VIEW_HOLE={dir:{value:{x:0,y:0,z:-1,w:0}},open:{value:0}};
type V3={x:number;y:number;z:number};
/** c, q: the lens's place and turn; p: the player's feet. */
export function aimHole(c:V3,q:V3&{w:number},p:V3,open:number){const H=VIEW_HOLE.dir.value,x=p.x-c.x,y=p.y+HOLE.chest-c.y,z=p.z-c.z,L=Math.hypot(x,y,z)||1,a=-q.x,b=-q.y,d=-q.z,w=q.w,tx=2*(b*z-d*y),ty=2*(d*x-a*z),tz=2*(a*y-b*x);
 H.x=(x+w*tx+b*tz-d*ty)/L;H.y=(y+w*ty+d*tx-a*tz)/L;H.z=(z+w*tz+a*ty-b*tx)/L;H.w=L;VIEW_HOLE.open.value=open;}
const step=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** How much of a place is drawn (0 to 1), lens e, feet p: the picture's own sum, for the tests. wall: the paint's marked walls stay whole beside the lens. */
export function holeDrawn(e:ArrayLike<number>,p:ArrayLike<number>,x:number,y:number,z:number,wall=false){const H=HOLE,ax=p[0]-e[0],ay=p[1]+H.chest-e[1],az=p[2]-e[2],L=Math.hypot(ax,ay,az)||1,qx=x-e[0],qy=y-e[1],qz=z-e[2],t=(qx*ax+qy*ay+qz*az)/L,d=Math.sqrt(Math.max(0,qx*qx+qy*qy+qz*qz-t*t)),r=H.lens+(H.body-H.lens)*Math.max(0,Math.min(1,t/L));
 const k=Math.max(step(r*.74,r,d),step(L-H.end-H.rim,L-H.end,t));return Math.max(wall?k:Math.min(k,step(H.near[0],H.near[1],Math.hypot(qx,qy,qz))),1-step(H.low,H.low+.14,y-p[1]));}
const f=(n:number)=>n.toFixed(3);
/** The first lines of a material's pixel program. `soft`: the GLSL test for what is no wall. All in the lens's frame, from vViewPosition: a corner sends nothing more, and what lies farther off than the player costs one product. */
export const holeText=(soft='true',whole='false')=>{const H=HOLE,S=SHADE;return `float hT=-dot(vViewPosition,uHole.xyz),hE=uHole.w*uHoleK;if(hT<hE+uShadeR){float D=dot(vViewPosition,vViewPosition),k=1.,own=2.;
if(uShadeR>0.)for(int i=0;i<${S.slots};i++){vec4 B=uShadeB[i];if(B.w<1.5){vec3 q=-vViewPosition-uShadeA[i].xyz;float t=dot(q,B.xyz),R=uShadeA[i].w;if(t>.008&&t<1.12&&dot(q,q)-t*t/dot(B.xyz,B.xyz)<(t>${f(S.low)}?R*R:t<.07&&R>0.?.16:.02))own=B.w;}}
if(own<1.5)k=min(own,smoothstep(${f(H.near[0])},${f(H.near[1])},sqrt(D)));else if(hT<hE){float h=${f(H.chest)}-dot(vViewPosition+uHole.xyz*uHole.w,viewMatrix[1].xyz);if(h>${f(H.low)}){float r=mix(${f(H.lens)},${f(H.body)},hT/uHole.w);k=max(smoothstep(r*.74,r,sqrt(max(0.,D-hT*hT))),smoothstep(hE-${f(H.end+H.rim)},hE-${f(H.end)},hT));
if(${soft})k=min(k,smoothstep(${f(H.near[0])},${f(H.near[1])},sqrt(D)));
if(${whole})k=max(k,${f(H.trunk)});k=max(k,1.-smoothstep(${f(H.low)},${f(H.low+.14)},h));}}
if(k<fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*.98+.01)discard;}`;};
/** PARASOLS, each one thing: canopy, ribs, pole, foot and what hangs under it. The kit's (comicProps.ts parasolCanopy): x, z, foot, foot with ?shore=1, height, radius, how far the top leans in x and z. tests/view-hole-parasols.cjs reads them back
 *  from the built island in both layouts. The umbrellas a ball can pop are found in the scene (camViews/index.ts) and added with addShade. */
export const KIT_PARASOLS:readonly (readonly number[])[]=[[706.8,-90.8,0.7,0.7,2.87,1.5,0,0],[716,-99.2,0.7,0.7,2.87,1.3,0,0],[709.4,-84.3,-0.11,-0.11,2.98,1.35,0,0],[690.6,-81.9,0,0,2.61,1.5,0.1,0.24],
 [37.5,-223.6,0,0,2.61,1.7,0.07,0.22],[44.3,-225.2,0,0,2.61,1.55,-0.17,-0.07],[-24.5,-227.2,-0.09,-0.09,2.7,1.6,-0.19,-0.09],[51,-223.9,0,0,2.6,1.7,0.25,-0.18],
 [86,-228.6,0,0,2.61,1.6,0.08,0.19],[116,-226.2,-0.09,-0.09,2.7,1.6,-0.18,-0.05],[149.5,-222.6,0,0,2.61,1.6,0.23,-0.13],[-76,-218.6,-0.09,-0.09,2.71,1.5,-0.12,-0.1],
 [67.7,-39.3,0.06,3.56,2.82,1.35,0,0],[71.3,-41.1,0.06,3.56,2.82,1.35,0,0],[119,208.7,0,2.45,2.82,1.35,0,0],[-409.7,-4,0,0,2.61,1.6,0.06,0.2],
 [-410.1,-63,0,0,2.61,1.6,-0.18,-0.03]];
type Shade={x:number;z:number;y:readonly number[];h:number;r:number;lx:number;lz:number;/** the kit's round foot goes too */foot:boolean};
export const SHADES:Shade[]=KIT_PARASOLS.map(([x,z,y,y2,h,r,lx,lz])=>({x,z,y:[y,y2],h,r,lx,lz,foot:true}));
/** A kick-about umbrella: the middle of its cone (r, t high) stands this far over its pole's foot (the five sorts of world.ts and coralCayWorld.ts). */
export const umbrellaUp=(r:number,t:number)=>t<.62?3.1:r<2.05?2.6:r<2.15?2.8:2.9;
export const addShade=(x:number,y:number,z:number,r:number,t:number)=>{const up=umbrellaUp(r,t);SHADES.push({x,z,y:[y-up],h:up+t/2,r,lx:0,lz:0,foot:false});};
/** A station's live departure board on its one post (trainRunning.ts): the hole left a stub of the post standing. Foot of the post, top of the board, half the board's width. */
export const addBoard=(x:number,y:number,z:number,h:number,r:number)=>{SHADES.push({x,z,y:[y],h,r,lx:0,lz:0,foot:false});};
/** slots at once; low: from this part of its height up everything within its radius is the parasol's (tables, beds and seats stay); hold / off / on: how near the way to the player it is its own thing, fades, comes back (m); time: s of a fade */
export const SHADE={slots:3,low:.46,wide:.28,hold:1.45,off:.5,on:.8,lens:1.7,near:13,time:.28} as const;
/** a: the foot in the lens's frame, radius (negative: no round foot). b: the way up over the height squared; how much is drawn, 2 = empty. reach: how far past the hole's end the pixels look for one (m), 0 = none. */
export const VIEW_SHADE={a:{value:new Float32Array(12)},b:{value:new Float32Array(12).fill(2)},reach:{value:0}};/* flat: what three takes for an array of vec4 */
type Slot={s:Shade;k:number;gone:boolean;y:number};const held:Slot[]=[];
/** how far a place is from a parasol's canopy (m, 0 = in it) */
const offCanopy=(s:Shade,y0:number,x:number,y:number,z:number)=>{const t=Math.max(0,Math.min(1,(y-y0)/s.h)),lo=y0+s.h*.7,hi=y0+s.h;return Math.hypot(Math.max(0,Math.hypot(x-s.x-s.lx*t,z-s.z-s.lz*t)-s.r),Math.max(0,lo-y,y-hi));};
/** The nearest the canopy comes to the three lines from the lens to the player's shins, chest and head; `lens`: to the lens. */
export function shadeWay(s:Shade,y0:number,c:V3,p:V3){let way=99;for(const up of [.3,1.15,1.6])for(let i=0;i<=12;i++){const t=i/12;way=Math.min(way,offCanopy(s,y0,c.x+(p.x-c.x)*t,c.y+(p.y+up-c.y)*t,c.z+(p.z-c.z)*t));}return {way,lens:offCanopy(s,y0,c.x,c.y,c.z)};}
/** One step a frame, after aimHole: which parasols stand in the way, how much of each is drawn. */
export function stepShades(c:V3,q:V3&{w:number},p:V3,dt:number,on:boolean){
 for(const s of on?SHADES:[]){if(Math.abs(s.x-p.x)>SHADE.near||Math.abs(s.z-p.z)>SHADE.near||held.length>=SHADE.slots||held.some(h=>h.s===s))continue;let y=s.y[0];for(const v of s.y)if(Math.abs(v-p.y)<Math.abs(y-p.y))y=v;if(Math.abs(y-p.y)>6)continue;const w=shadeWay(s,y,c,p);if(Math.min(w.way,w.lens-.4)<SHADE.hold)held.push({s,k:1,gone:false,y});}
 for(let i=held.length-1;i>=0;i--){const h=held[i],w=shadeWay(h.s,h.y,c,p);h.gone=on&&(Math.min(w.way,w.lens-SHADE.lens+SHADE.off)<(h.gone?SHADE.on:SHADE.off));h.k=Math.max(0,Math.min(1,h.k+(h.gone?-dt:dt)/SHADE.time));if(h.k>=1&&!h.gone&&(!on||Math.min(w.way,w.lens-.4)>SHADE.hold+.3))held.splice(i,1);}
 const a=-q.x,b=-q.y,d=-q.z,w=q.w,turn=(o:Float32Array,i:number,x:number,y:number,z:number)=>{const tx=2*(b*z-d*y),ty=2*(d*x-a*z),tz=2*(a*y-b*x);o[i]=x+w*tx+b*tz-d*ty;o[i+1]=y+w*ty+d*tx-a*tz;o[i+2]=z+w*tz+a*ty-b*tx;};
 for(let i=0;i<SHADE.slots;i++){const h=held[i],j=i*4,A=VIEW_SHADE.a.value,B=VIEW_SHADE.b.value;if(!h){B[j+3]=2;continue;}const s=h.s,l2=s.lx*s.lx+s.lz*s.lz+s.h*s.h;turn(A,j,s.x-c.x,h.y-c.y,s.z-c.z);A[j+3]=s.foot?s.r+SHADE.wide:-s.r-SHADE.wide;turn(B,j,s.lx/l2,s.h/l2,s.lz/l2);B[j+3]=h.k*h.k*(3-2*h.k);}
 VIEW_SHADE.reach.value=held.length?5:0;}
/** for the tests: what is held now */
export const shadesHeld=()=>held;
/** for the tests: how much of a place is drawn as a parasol's, -1 = it is none's */
export const shadeDrawn=(x:number,y:number,z:number)=>{let k=-1;for(const h of held)if(shadeHas(h.s,h.y,x,y,z))k=h.k*h.k*(3-2*h.k);return k;};
/** The pixel's own sum: is this place one of a parasol's (foot f, way up over height squared u)? */
export function shadeHas(s:Shade,y0:number,x:number,y:number,z:number){const l2=s.lx*s.lx+s.lz*s.lz+s.h*s.h,qx=x-s.x,qy=y-y0,qz=z-s.z,t=(qx*s.lx+qy*s.h+qz*s.lz)/l2,d=qx*qx+qy*qy+qz*qz-t*t*l2,R=s.r+SHADE.wide;return t>.008&&t<1.12&&d<(t>SHADE.low?R*R:t<.07&&s.foot?.16:.02);}
type Sh={uniforms:Record<string,{value:unknown}>;fragmentShader:string};
/** whole: the GLSL test for what the round hole only thins (a trunk). only: the test for what it is meant for at all. */
export function cutHole(s:Sh,soft?:string,whole?:string,only?:string){const t=s.fragmentShader.replace('#include <clipping_planes_fragment>',()=>'#include <clipping_planes_fragment>\n'+(only?`if(${only}){${holeText(soft,whole)}}`:holeText(soft,whole)));if(t===s.fragmentShader)return;s.uniforms.uHole=VIEW_HOLE.dir;s.uniforms.uHoleK=VIEW_HOLE.open;s.uniforms.uShadeA=VIEW_SHADE.a;s.uniforms.uShadeB=VIEW_SHADE.b;s.uniforms.uShadeR=VIEW_SHADE.reach;s.fragmentShader='uniform vec4 uHole,uShadeA['+SHADE.slots+'],uShadeB['+SHADE.slots+'];uniform float uHoleK,uShadeR;\n'+t;}
type Mat={userData:Record<string,unknown>;needsUpdate:boolean;onBeforeCompile:(s:never,r:never)=>void;customProgramCacheKey:()=>string};
/** The kick-about umbrellas are meshes of their own, in plain paint: the same hole. */
export function holeMaterial(m:Mat){if(m.userData.hole)return;m.userData.hole=1;const old=m.onBeforeCompile,key=m.customProgramCacheKey();m.onBeforeCompile=function(s,r){old.call(m,s,r);cutHole(s as Sh);};m.customProgramCacheKey=()=>key+'|hole';m.needsUpdate=true;}
