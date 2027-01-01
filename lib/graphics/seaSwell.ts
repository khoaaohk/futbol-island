/**
 * SEA-WAVE (Dec 24 2026, inside sea_surf, `sea_wave=0` leaves it out; _recovery-nov20/ISLAND-SURF-WATER.md WATER3): the open sea near the camera really rises and falls. A square grid ahead of the camera, moved in whole cells
 * (so it never swims over the waves), drawn with the ocean's own program and lifted by the same painted picture that draws the light on it: shape and paint are one. It only ever stands ABOVE the flat sheet and is drawn before
 * it: the sheet behind it fails the depth test, so a pixel is still paid once, and where the height goes to nothing (its rim, near a shore, round the surf deck) the two are the same surface: no rim to see, no hole to cut.
 *  - What floats: `lift(x, z)` is the picture's height on the CPU (the same sums over a small copy read back once). A swimmer rides it (waterDepth.ts `level`). Boats, buoys and big animals have calm water round them.
 *  - A swimmer's lower half (Dec 26 2026): while someone swims in it, the cells round them are left out of the grid and drawn by a small piece of its own (`piece`), at the same corners and with the same program, which lets the
 *    body through (seaSee.ts says how). Its first layer (local y -1) is the one plain colour behind it, just over the swimmer's bed (swimClear.ts), its second the water. It waits, hidden, until then.
 *  - Heat: phones get a smaller grid, and none from heat tier 2 on (the sun's glitter gate), in Battery saver or with reduced motion; high in the air it sinks away and the painted sea is left.
 */
import {shoreOn} from '../town/shoreHills/shoreGate';
import * as T from 'three';
import {DIVE_BLOB_MAX,DIVE_SPOTS} from '../town/water/diveSpots';
import {BOAT_AFLOATS} from '../town/fishing/deepSeaBoatData';
import {SWIM_CLEAR_UNIFORMS} from './waterSurface';
import {SEE,SEE_WAVE} from './seaSee';
type U=Record<string,{value:unknown}>;
export const SWELL={/** metres at the highest crest */height:1.45,/** a crest starts at this share of the picture's height */from:.24,phone:{cell:1.8,n:60,near:8},desk:{cell:1.5,n:92,near:10},/** metres offshore: nothing, all of it (past the see-through shallows) */shore:[31,56],/** metres from the surf deck: over its clear reef the water lies flat, and the waves grow slowly further out. It was 4 to 22 m: who paddled out had the grid's inner rim right before the lens, two straight lines in the water that cut off the board's wake (owner's picture, Dec 26 2026) */deck:[10,38],
 /** So far round a swimmer (m) the water is a plane with the swimmer's own height and the wave's slope (a level disc of 9 m was a round table with a rim, Dec 26 2026), and never lower than `keep` m
  *  (or than the swimmer): next to the lens the lifted sheet and the see-through flat one do not meet in a line. */you:7,keep:.14,calm:9} as const;
const f1=(v:number)=>v.toFixed(3),CALM=SWELL.calm;
/** Where the waves stand, for what lies under them (seaCreaturesKit.ts: a body behind a crest sinks softly into it). The grid's own numbers from the moment it is made. */
export const SWELL_SEEN={uSwAt:{value:new T.Vector4()},uSwCalm:{value:Array.from({length:CALM},()=>new T.Vector4())},uSwYou:{value:new T.Vector4()},uSwTip:{value:new T.Vector4()}};
/** The light knows the real wave (Dec 24 2026, the owner swimming: "needs better surface reflections to tell which wave, this feels flat"): the sheet rose and fell, but light and mirror came from the picture's
 *  small slopes alone. Slope and height of the lifted sheet, worked out at the corners (three heights each), go to the ocean's own light; only this grid's pixels pay for it (a handful of sums, no read). */
const LIGHT_AT=',sfR=(r1.xy-.5)*rk;',LIGHT='sfW+=vSwS.xy*1.25;sfH+=vSwS.z*.34;';
export const HEAD=(coords:string)=>/* glsl */`uniform sampler2D uSwPic,uSwIsle;uniform vec4 uSwAt,uSwIsleBox,uSwDeck,uSwYou,uSwTip,uSwCalm[${CALM}];
vec2 swellAt(vec2 p){float t=uWaterTime;vec4 A;${coords.replace('vSeaA=','A=')}
 float wp=sin(p.x*.024+1.6*sin(p.y*.019-p.x*.008)+t*.015);vec2 q=p*.11;float n=.5+.5*sin(q.x+1.7*sin(q.y*.8))*sin(q.y*1.2+1.7*sin(q.x*.7));
 vec2 iu=(p-uSwIsleBox.xy)/uSwIsleBox.zw;float inside=smoothstep(0.,.03,min(min(iu.x,iu.y),min(1.-iu.x,1.-iu.y))),d=mix(60.,texture2D(uSwIsle,clamp(iu,0.,1.)).r,inside);
 vec2 c=abs(p-uSwAt.xy);float e=smoothstep(uSwAt.z,uSwAt.z*.62,max(c.x,c.y))*smoothstep(${f1(SWELL.shore[0])},${f1(SWELL.shore[1])},d)*uSwAt.w;
 if(uSwDeck.z>0.)e*=smoothstep(${f1(SWELL.deck[0])},${f1(SWELL.deck[1])},length(max(abs(p-uSwDeck.xy)-uSwDeck.zw,0.)));
 for(int i=0;i<${CALM};i++)if(uSwCalm[i].z>0.)e*=smoothstep(uSwCalm[i].w,uSwCalm[i].z,distance(p,uSwCalm[i].xy));
 float a=textureLod(uSwPic,A.xy+vec2(n*.10+wp*.05,n*.06),2.).b,b=textureLod(uSwPic,A.zw+vec2(.37+wp*.04,n*.09),2.).b;
 float h=max((a-${f1(SWELL.from)})*1.15+(b-.4)*.42,0.)*(.35+.65*(.25+.75*smoothstep(-.75,.75,wp)))*${f1(SWELL.height)}*e;
 if(uSwYou.z>0.){vec2 r=p-uSwYou.xy;h=mix(max(uSwYou.w+dot(r,uSwTip.xy),uSwTip.z),h,smoothstep(uSwYou.z*.25,uSwYou.z,length(r)));}return vec2(h,e);}
`;
const step=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/** The ocean's fragment text as the waves' sheet has it: the real wave in its light; the flat sea's see-through parts out (a clear window ends 26 m offshore, the waves begin at 31), a swimmer's in (seaSee.ts). */
const sheet=(src:string)=>{let o=src.replace(LIGHT_AT,LIGHT_AT+LIGHT);for(const a of ['#ifndef OPAQUE','#ifdef OPAQUE']){const i=o.indexOf(a),j=o.indexOf('#endif',i);if(i<0||j<0)throw new Error('seaSwell: '+a);o=o.slice(0,i)+o.slice(j+6);}
 const i=o.lastIndexOf('}');return 'varying vec4 vSwS;uniform vec4 uSwYou;uniform float uSwSee;uniform vec3 uSwBack;\n'+o.slice(0,i).replace('void main() {','void main() {\nif(vSwS.w>.5){gl_FragColor=vec4(uSwBack,1.);return;}')+SEE_WAVE+'\n}';};
/** The grid and the piece: one program. A material that blends in any way but the usual has three's see-through program (no OPAQUE): the grid is drawn without blending, the piece with it. */
const dress=(m0:T.MeshStandardMaterial,coords:string,near:boolean,uniforms:U)=>{const mat=m0.clone();
 mat.onBeforeCompile=(s,r)=>{m0.onBeforeCompile(s,r);Object.assign(s.uniforms,uniforms);
  s.vertexShader=s.vertexShader.replace('void main() {',()=>HEAD(coords)+'uniform vec4 uSwRound;uniform float uSwBed;varying vec4 vSwS;\nvoid main() {').replace('#include <project_vertex>',()=>/* where there is none: past the far plane at the same place on the screen, so nothing is painted under the flat sheet. At the grid's rims its own light (vSwS) begins from nothing, as its height does: no line where the two sheets meet (Dec 26 2026) */'vec2 swP=(modelMatrix*vec4(transformed,1.)).xz,swH=swellAt(swP);float swL=step(transformed.y,-.5);vSwS=vec4(swH.y<.0005?vec3(0.):vec3((swellAt(swP+vec2(1.2,0.)).x-swH.x)/1.2,(swellAt(swP+vec2(0.,1.2)).x-swH.x)/1.2,swH.x)*smoothstep(0.,.25*uSwAt.w,swH.y),swL);transformed.y+=swL+swH.x+.003;\n#include <project_vertex>\nif(swL>.5){float y=transformed.y-.43;mvPosition.xyz*=1.+min(max(y-uSwBed,.1)/max(cameraPosition.y-y,.02),9./length(mvPosition.xyz));gl_Position=projectionMatrix*mvPosition;}\nif(swH.y<.0005||uSwRound.w>.5&&max(abs(swP.x-uSwRound.x),abs(swP.y-uSwRound.y))<uSwRound.z)gl_Position.z=gl_Position.w*2.;');
  if(s.fragmentShader.includes(LIGHT_AT))s.fragmentShader=sheet(s.fragmentShader);else s.vertexShader=s.vertexShader.replace('varying vec4 vSwS;','vec4 vSwS;');};
 mat.customProgramCacheKey=()=>m0.customProgramCacheKey()+'-swell';mat.name='sea-swell';mat.blending=near?T.CustomBlending:T.NoBlending;mat.blendSrc=T.SrcAlphaFactor;mat.blendDst=T.OneMinusSrcAlphaFactor;mat.blendSrcAlpha=T.ZeroFactor;mat.blendDstAlpha=T.OneFactor;/* the canvas keeps its own alpha */return mat;};
/** short card: the waves' program before there is a picture to make them of, for the load warm's list: the longest of the first picture's, and in a short title it was asked for last, when the card waited for nothing else (0.9 to 1 s in Chrome). */
export const swellProgram=(ocean:T.Mesh,coords:string)=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),dress(ocean.material as T.MeshStandardMaterial,coords,false,{}));m.name='sea-swell-program';return m;};
export type SwellSource={ocean:T.Mesh;water:U;surf:U;/** seaSurfText.ts swellVert(): the two places in the picture */coords:string;/** metres offshore on the CPU */distance(x:number,z:number):number;/** the picture's bytes (512 x 512, RGBA), once */pixels:Uint8Array;phone:boolean};
export function createSeaSwell(src:SwellSource){
 const {ocean}=src,m0=ocean.material as T.MeshStandardMaterial,{cell,n,near:m}=src.phone?SWELL.phone:SWELL.desk,half=n*cell/2,geo=new T.PlaneGeometry(n*cell,n*cell,n,n);geo.rotateX(-Math.PI/2);
 const at=new T.Vector4(0,0,half,0),you=new T.Vector4(),tip=new T.Vector4(),calm=Array.from({length:CALM},()=>new T.Vector4()),W=src.water,S=src.surf;
 /* the piece round a swimmer: its middle and half size, 1 = drawn in this picture; how far it has opened; the colour behind it (as on the screen), and how high that lies */const round=new T.Vector4(),see={value:0},back={value:new T.Vector3(.1,.3,.5)},bed={value:-2};
 const own=(geo:T.BufferGeometry,near:boolean)=>{const mesh=new T.Mesh(geo,dress(m0,src.coords,near,{uSwRound:{value:near?new T.Vector4():round},uSwSee:near?see:{value:0},uSwBack:back,uSwBed:bed,uSwPic:S.uSfSea,uSwIsle:W.uIsleTex,uSwIsleBox:W.uIsleBox,uSwDeck:S.uSfAt,uSwAt:{value:at},uSwCalm:{value:calm},uSwYou:{value:you},uSwTip:{value:tip}}));mesh.name='surrounding-ocean-swell'+(near?'-near':'');mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.receiveShadow=ocean.receiveShadow;mesh.raycast=()=>{};mesh.renderOrder=ocean.renderOrder-(near?.005:.01);return mesh;};
 const mesh=own(geo,false),two=new T.PlaneGeometry(m*cell,m*cell,m,m),piece=own(two,true);two.rotateX(-Math.PI/2);
 {const k=(m+1)*(m+1),ix=Array.from(two.index!.array);for(const [name,a] of Object.entries(two.attributes)){const b=new Float32Array(a.array.length*2);b.set(a.array as Float32Array);b.set(a.array as Float32Array,a.array.length);if(name==='position')for(let i=0;i<k;i++)b[i*3+1]=-1;two.setAttribute(name,new T.BufferAttribute(b,a.itemSize));}two.setIndex(ix.concat(ix.map(i=>i+k)));}
 /* seen once with nothing in it, so that its material is ready when you jump in; then hidden until you swim */let ready=false;two.setDrawRange(0,0);piece.onAfterRender=r=>{ready||=!!(r.properties.get(piece.material) as {currentProgram?:unknown}|undefined)?.currentProgram;};mesh.add(piece);
 // the picture's height at a quarter of its size: what textureLod(.., 2.) reads
 const P=128,H=new Float32Array(P*P);for(let y=0;y<P;y++)for(let x=0;x<P;x++){let s=0;for(let b=0;b<4;b++)for(let a=0;a<4;a++)s+=src.pixels[((y*4+b)*512+x*4+a)*4+2];H[y*P+x]=s/16/255;}
 const pic=(u:number,v:number)=>{const x=(u-Math.floor(u))*P-.5,y=(v-Math.floor(v))*P-.5,i=Math.floor(x),k=Math.floor(y),s=x-i,t=y-k,g=(a:number,b:number)=>H[(b+P)%P*P+(a+P)%P];return (g(i,k)*(1-s)+g(i+1,k)*s)*(1-t)+(g(i,k+1)*(1-s)+g(i+1,k+1)*s)*t;};
 const nums=[...src.coords.matchAll(/mat2\(([^)]*)\)\*p-vec2\(0\.,fract\(t\*([\d.]+)\)\)/g)].map(m=>[...m[1].split(',').map(Number),+m[2]]);
 /** metres offshore as the program reads them: 60 off the island's map, blended in over its edge */
 const off=(x:number,z:number)=>{const B=W.uIsleBox.value as T.Vector4,u=(x-B.x)/B.z,v=(z-B.y)/B.w,k=step(0,.03,Math.min(u,v,1-u,1-v));return k<=0?60:60*(1-k)+src.distance(x,z)*k;};
 SWELL_SEEN.uSwAt.value=at;SWELL_SEEN.uSwCalm.value=calm;SWELL_SEEN.uSwYou.value=you;SWELL_SEEN.uSwTip.value=tip;
 let youX=1e9,youZ=1e9,youAt=-1e9;
 /** The height of the drawn water over the flat sea (m) at xz; 0 where there is no swell. */
 const height=(x:number,z:number)=>{if(at.w<=0)return 0;let e=step(half,half*.62,Math.max(Math.abs(x-at.x),Math.abs(z-at.y)))*step(SWELL.shore[0],SWELL.shore[1],off(x,z))*at.w;if(e<=0)return 0;
  const D=S.uSfAt.value as T.Vector4;if(D.z>0)e*=step(SWELL.deck[0],SWELL.deck[1],Math.hypot(Math.max(Math.abs(x-D.x)-D.z,0),Math.max(Math.abs(z-D.y)-D.w,0)));for(const c of calm)if(c.z>0)e*=step(c.w,c.z,Math.hypot(x-c.x,z-c.y));if(e<=0)return 0;
  const t=W.uWaterTime.value as number,wp=Math.sin(x*.024+1.6*Math.sin(z*.019-x*.008)+t*.015),qx=x*.11,qz=z*.11,k=.5+.5*Math.sin(qx+1.7*Math.sin(qz*.8))*Math.sin(qz*1.2+1.7*Math.sin(qx*.7)),r=t*nums[0][4],q=t*nums[1][4],[A,B]=nums;
  const a=pic(A[0]*x+A[2]*z+k*.10+wp*.05,A[1]*x+A[3]*z-(r-Math.floor(r))+k*.06),b=pic(B[0]*x+B[2]*z+.37+wp*.04,B[1]*x+B[3]*z-(q-Math.floor(q))+k*.09);
  return Math.max((a-SWELL.from)*1.15+(b-.4)*.42,0)*(.35+.65*(.25+.75*step(-.75,.75,wp)))*SWELL.height*e;};
 // calm water round what floats there and does not ride: moored boats and every animal near the surface (Dec 26 2026: the swimming rays, the sharks since body and fins are one, fish and jellies had none: the lifted sheet cut slices out of them) [x, z, swell again from here on, none up to here]; and over a dive spot's whole window: the lifted sheet is
 // closed, the flat one beside it shows the sea floor, so where the two met a hard-edged triangle lay on the water (Dec 26 2026), and six of the seven spots had their floor covered up
 type Still=[number,number,number,number,number?];const still:Still[]=[...BOAT_AFLOATS.map(b=>[(b.x0+b.x1)/2,(b.z0+b.z1)/2,30,10.5] as Still),...DIVE_SPOTS.map(s=>[s.x,s.z,s.radius*DIVE_BLOB_MAX*1.1+24,s.radius*DIVE_BLOB_MAX*1.1] as Still),/* the house on stilts, its walkway and its clear water (lib/town/stilt) */...(shoreOn()?[[-211,-289,50,28,1e3] as Still/* the last number: before all others. The list holds nine, and a crowd of fish nearer the lens took its place: waves over the planks */]:[])];
 let first=0,big:T.Object3D[]|null=null,next=0,found=0,was=performance.now();const v=new T.Vector3(),pick:[number,number,number,number,number][]=[];
 const near=(x:number,z:number,a:number,b:number,r:number,q:number,deep=false,first=0)=>{/* the far ones make no row at all (thirty times a second) */const d=Math.hypot(a-x,b-z)-r;if(d<half*1.9&&(!deep||off(a,b)>SWELL.shore[0]-r))pick.push([a,b,r,q,d-first]);};
 const quiet=(x:number,z:number,now:number)=>{if(!big||found===1&&now>first+2e4){found++;first=first||now;big=[];let top:T.Object3D=ocean;while(top.parent)top=top.parent;top.traverse(o=>{if((o as T.Mesh).isMesh&&/whale|humpback|^open-sea-|manta-s|shark-bod|zone-life|coin-buoy/.test(o.name)&&!/bed-shadow|-blow/.test(o.name))big!.push(o);});}
  pick.length=0;for(const [a,b,r,q,f] of still)near(x,z,a,b,r,q,false,f??0);for(const o of big)if(o.visible){const I=o as T.InstancedMesh;if(I.isInstancedMesh){/* not where no swell can reach it; a line of fish shares: every fifth */const a=I.instanceMatrix.array;for(let i=0,k=/fish/.test(o.name)?5:1;i<I.count&&i<14;i+=k)if(a[i*16+15]&&a[i*16]!==0)near(x,z,a[i*16+12],a[i*16+14],9,3.2,true);continue;}v.setFromMatrixPosition(o.matrixWorld);near(x,z,v.x,v.z,22,7.7);}
  /* by its rim, not its middle: one came in after the grid had reached it */pick.sort((a,b)=>a[4]-b[4]);for(let i=0;i<CALM;i++){const c=pick[i];if(c)calm[i].set(c[0],c[1],c[2],c[3]);else calm[i].set(0,0,0,0);}};
 mesh.onBeforeRender=(_r,_s,cam)=>{const e=cam.matrixWorld.elements,now=performance.now(),l=Math.hypot(e[8],e[10])||1,up=e[13]+.43,x=Math.round((e[12]-e[8]/l*half*.55)/cell)*cell,z=Math.round((e[14]-e[10]/l*half*.55)/cell)*cell;
  const on=(W.uWaterDetail.value as number)>.5&&(W.uSunGlitter?.value as number??1)>0&&up>0?Math.min(1,Math.max(0,1.5-up/30)):0,dt=Math.min((now-was)/1000,.1);was=now;
  at.set(x,z,half,on>at.w?Math.min(on,at.w+dt*.5):Math.max(on,at.w-dt*.8));if(up<=.02)at.w=0;mesh.matrix.makeTranslation(x,-.43,z);mesh.matrixWorld.copy(mesh.matrix);mesh.matrixWorldNeedsUpdate=false;
  if(now-youAt<400){const h=height(youX,youZ),k=Math.min(1,h*5)/3;you.set(youX,youZ,SWELL.you,h);tip.set((height(youX+1.5,youZ)-height(youX-1.5,youZ))*k,(height(youX,youZ+1.5)-height(youX,youZ-1.5))*k,Math.min(h,SWELL.keep),0);}else you.z=0;
  if(now>next){next=now+33;quiet(x,z,now);}geo.setDrawRange(0,at.w>0?Infinity:0);beside(e);};
 /** The piece round a swimmer, on the grid's own corners. `piece.visible` was read for this picture already: what is set here holds for the next one, so the grid leaves it out only when it is really drawn. */
 const srgb=(v:number)=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055,beside=(e:ArrayLike<number>)=>{const drawn=piece.visible&&ready;round.w=drawn?1:0;
  if(drawn){const y=-.43+you.w,a=e[12]-you.x,b=e[14]-you.y,l=Math.hypot(a,b)||1,R=Math.min((SEE.feet+SEE.dive*SWIM_CLEAR_UNIFORMS.uSwimDive.value)*l/Math.max(e[13]-y,.1),SEE.reach)/2,D=off(you.x,you.y),c=S.uSf.value as T.Vector3[],p=step(5,26,D),q=step(30,120,D),r=step(225,320,D);
   round.set(Math.round((you.x+a/l*R)/cell)*cell,Math.round((you.y+b/l*R)/cell)*cell,m*cell/2-.01,1);piece.matrix.makeTranslation(round.x,-.43,round.y);piece.matrixWorld.copy(piece.matrix);
   /* the sea's own colour there (seaSurfText.ts `low`), as it is close by, a shade deeper */const v=back.value.copy(c[21]).lerp(c[2],p).lerp(c[1],q).lerp(c[0],r).lerp(c[1],.42).multiplyScalar(.9);v.set(srgb(v.x),srgb(v.y),srgb(v.z));bedMesh??=mesh.parent?topOf(mesh).getObjectByName('swim-seabed')??null:null;bed.value=(bedMesh?.position.y??y-1.6)+.05;}
  see.value=SWIM_CLEAR_UNIFORMS.uSwimClear.value;two.setDrawRange(0,drawn?Infinity:0);piece.visible=!ready||at.w>0&&see.value>0&&you.z>0&&off(you.x,you.y)>SWELL.shore[0]-10;};
 let bedMesh:T.Object3D|null=null;const topOf=(o:T.Object3D)=>{while(o.parent)o=o.parent;return o;};
 return {mesh,height,/** `seen` = only a look (the camera); else a swimmer asks for the water under them */lift:(x:number,z:number,seen=false)=>{if(!seen){youX=x;youZ=z;youAt=performance.now();}return height(x,z);},dispose(){mesh.removeFromParent();for(const o of [mesh,piece]){o.geometry.dispose();(o.material as T.Material).dispose();}}};
}
