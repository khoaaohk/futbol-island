/**
 * Stadium stores (S2, Dec 10 2026; DARK `&lag_stadium2=1`, lazy chunk): the two entrance stores as SHOP FRONTS with a
 * "Look inside" prompt that opens the item panel (components/stadium2/StorePanel.tsx). Research "Futbol Union Stadium research
 * Dec 10" section 4 option C (weekend: both stores are fronts) and the build rules in 0.9.
 *
 * ANCHOR CONTRACT (S1's facade mounts these; mountStoreFronts takes a list of StoreFrontMount):
 *  - origin (x, y, z): the middle of the shop front's OUTER face at its floor (y = the walkway's world height there; from the one
 *    stadium layout file, never added twice);
 *  - yaw: the LAYOUT-CONTRACT convention (_recovery-nov20/stadium/LAYOUT-CONTRACT.md: yaw 0 looks along -z, yaw -PI/2 along -x):
 *    the shop front faces (sin yaw, 0, -cos yaw); the walk-up spot is origin + 1.8 m along it;
 *  - bay: width x height (default STORE_BAY 7.0 x 4.4 m) is the opening S1 leaves in the facade; the piece fills it and reaches
 *    STORE_BAY.depth (0.6 m) BEHIND the face (a closed box: it reads as a wall from behind) and the awning STORE_BAY.awning (1.1 m)
 *    in front of it, between 2.75 and 3.2 m up. Width 5-9 m and height 3.6-5.5 m are supported (clamped).
 *  - store: a storeCatalog.json store id ('club-shop' | 'matchday-store').
 *  - On the new west land (LAYOUT-CONTRACT v1.3, forecourt x -190..-130, z -103.5..-3.5, y 4.2): Store 1 fills the north band
 *    (z -103.5..-73.5), Store 2 the south band (z -33.5..-3.5), each up to 25 m deep from x -190; the entrance walk between them
 *    (z -73.5..-33.5) leads to the Main Entrance on z -53.5. contractMounts() gives the default anchors: each front on its band's
 *    edge facing the entrance walk, 12.5 m in from x -190 (Store 1 at (-177.5, 4.2, -73.5) yaw PI, facing south; Store 2 at
 *    (-177.5, 4.2, -33.5) yaw 0, facing north). S1 may move them along the band edge; width <= 9 m keeps them inside a band.
 *
 * COST (research section 5 budget lines "store atlas 1", "programs 0", "transparent area 0"): every front of every store is ONE
 * merged mesh, ONE draw, ONE 1024x1024 canvas atlas (4 MB; signs, "Store partner" placards, the window cards and the colour
 * swatches the plain boxes use), opaque (no blending), no shadow casting, and NO new shader program: the material is a clone of an
 * opaque textured material the island has ALREADY linked (renderer.properties currentProgram set; same program cache key), found
 * at mount time; if none is found the fallback is a MeshLambertMaterial and the hand-back says so (counted by the harness).
 * Work is paced one step per animation frame: atlas paint -> geometry -> texture upload (initTexture) -> shown.
 *
 * The prompt follows lib/graphics/cafePrompt.ts (HUD stack kind 'enter', key STORE_FOCUS_KEY): Town's HUD block calls update().
 * Idle cost: one squared distance per front per frame; the button is placed only while one is in reach and the stack gave us
 * the slot. Kid-safe: view-only; no link, price or form anywhere (lib/town/stadium2/storeCatalog.ts).
 */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {STORE_CATALOG,PARTNER_LABEL,storeById,type Store} from './storeCatalog';
import {drawBoot,drawJersey,createBallSpinner} from './itemArt';
import {storePanel,storeArt} from './storePanelState';
Object.assign(storeArt,{createBallSpinner,drawBoot,drawJersey});/* the panel reads the art here (storePanelState storeArt) */

export const STORE_FOCUS_KEY='s2store';
export const STORE_BAY={width:7,height:4.4,depth:.6,awning:1.1} as const;
/** Metres from the walk-up spot (1.8 m out from the face) that count as "at the store". */
export const STORE_REACH=3.2;
export type StoreFrontMount={store:string;x:number;y:number;z:number;yaw:number;width?:number;height?:number};

/** The default anchors on the new west land (LAYOUT-CONTRACT v1.3 store bands; terrace y 4.2). For S1 / the merge, not used yet. */
export function contractMounts():StoreFrontMount[]{
 return [{store:'club-shop',x:-177.5,y:4.2,z:-73.5,yaw:Math.PI},{store:'matchday-store',x:-177.5,y:4.2,z:-33.5,yaw:0}];
}

// --- the atlas -----------------------------------------------------------------------------------------------------------
const A=1024,SW=32;/* swatch cells across the top row */
const INK='#203a33',CREAM='#f7f3ea';
const BASE_SWATCHES=[INK,CREAM,'#2b4a52'/* window field */,'#c9a066'/* sign frame */,'#e8dfcc'/* plinths */,'#7a8f86'/* stone */,'#33474c'/* partner frame */];
type Rect={x:number;y:number;w:number;h:number};
const storeCol=(i:number)=>i*512;
const SIGN=(i:number):Rect=>({x:storeCol(i),y:40,w:512,h:128});
const PARTNER=(i:number):Rect=>({x:storeCol(i),y:176,w:256,h:128});
const CARD=(i:number,k:number):Rect=>({x:storeCol(i)+k*170,y:312,w:168,h:232});

function paintAtlas(stores:readonly Store[]):{canvas:HTMLCanvasElement;swatch:Map<string,number>;jobs:(()=>void)[]}{
 const canvas=document.createElement('canvas');canvas.width=A;canvas.height=A;const g=canvas.getContext('2d')!;
 g.fillStyle=CREAM;g.fillRect(0,0,A,A);
 const swatch=new Map<string,number>(),cols=[...BASE_SWATCHES];for(const s of stores)for(const c of [s.sign.ground,s.sign.ink])if(!cols.includes(c))cols.push(c);
 cols.slice(0,SW).forEach((c,k)=>{g.fillStyle=c;g.fillRect(k*SW,0,SW,SW);swatch.set(c,k);});
 const font=(px:number)=>`800 ${px}px ${getComputedStyle(document.body).getPropertyValue('--font-body').trim()||'Arial'}, Arial, sans-serif`;
 const jobs:(()=>void)[]=[];
 stores.forEach((s,i)=>jobs.push(()=>{
  // the store sign: its own colours, a rounded panel (a different frame shape from the stadium fascia)
  const r=SIGN(i);g.fillStyle=s.sign.ground;g.fillRect(r.x,r.y,r.w,r.h);g.fillStyle=s.sign.ink;g.textAlign='center';g.textBaseline='middle';
  let px=78;g.font=font(px);while(g.measureText(s.name).width>r.w-48&&px>30){px-=4;g.font=font(px);}g.fillText(s.name,r.x+r.w/2,r.y+r.h/2+4);
  // the empty partner placard: an outlined frame, the label, nothing else
  const p=PARTNER(i);g.fillStyle='#e8dfcc';g.fillRect(p.x,p.y,p.w,p.h);g.setLineDash([14,10]);g.lineWidth=6;g.strokeStyle='#33474c';g.strokeRect(p.x+12,p.y+12,p.w-24,p.h-24);g.setLineDash([]);
  g.fillStyle='#33474c';g.font=font(30);g.fillText(PARTNER_LABEL,p.x+p.w/2,p.y+p.h/2+2);
  // the window cards: each item on a cream card with its name
  }));
 stores.forEach((s,i)=>s.window.forEach((id,k)=>jobs.push(()=>{const it=s.items.find(x=>x.id===id)!,c=CARD(i,k);g.fillStyle='#fbf7ee';g.fillRect(c.x,c.y,c.w,c.h);
   const art=document.createElement('canvas');art.width=c.w-16;art.height=c.h-64;const ag=art.getContext('2d')!;
   if(it.kind==='jersey')drawJersey(ag,it.asset,art.width,art.height);
   else if(it.kind==='ball'){const sp=createBallSpinner(it.asset,Math.min(art.width,art.height)-12),b=document.createElement('canvas');b.width=b.height=sp.size;sp.draw(b.getContext('2d')!,.7);ag.drawImage(b,(art.width-sp.size)/2,(art.height-sp.size)/2);b.width=b.height=1;}
   else if(it.kind==='boots')drawBoot(ag,it.asset,4,0,art.width-8,art.height);
   g.drawImage(art,c.x+8,c.y+8);art.width=art.height=1;
   g.fillStyle=INK;g.font=font(19);g.textAlign='center';const words=it.name.split(' ');let line='',y=c.y+c.h-38;const lines:string[]=[];
   for(const w of words){const t=line?line+' '+w:w;if(g.measureText(t).width>c.w-14&&line){lines.push(line);line=w;}else line=t;}lines.push(line);
   lines.slice(-2).forEach((l,n)=>g.fillText(l,c.x+c.w/2,y+(lines.length>1?n*21:10)));
  })));
 return {canvas,swatch,jobs};
}

// --- the geometry --------------------------------------------------------------------------------------------------------
function uvTo(geo:T.BufferGeometry,r:Rect){const uv=geo.attributes.uv as T.BufferAttribute;
 for(let i=0;i<uv.count;i++)uv.setXY(i,(r.x+uv.getX(i)*r.w)/A,1-(r.y+(1-uv.getY(i))*r.h)/A);}
function swatchUv(geo:T.BufferGeometry,k:number){const uv=geo.attributes.uv as T.BufferAttribute,u=(k*SW+SW/2)/A,v=1-(SW/2)/A;for(let i=0;i<uv.count;i++)uv.setXY(i,u,v);}

export function buildFront(/* exported for tests/stadium2-dress.cjs (coplanar sweep) */m:StoreFrontMount,s:Store,i:number,swatch:Map<string,number>):T.BufferGeometry[]{
 const W=Math.min(9,Math.max(5,m.width??STORE_BAY.width)),H=Math.min(5.5,Math.max(3.6,m.height??STORE_BAY.height)),D=STORE_BAY.depth;
 const parts:T.BufferGeometry[]=[];
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,colour:string,rotX=0)=>{const g=new T.BoxGeometry(w,h,d);swatchUv(g,swatch.get(colour)??0);if(rotX)g.rotateX(rotX);g.translate(x,y,z);parts.push(g);};
 const quad=(w:number,h:number,x:number,y:number,z:number,r:Rect)=>{const g=new T.PlaneGeometry(w,h);uvTo(g,r);g.translate(x,y,z);parts.push(g);};
 const winTop=3.0,sill=.6,pil=.35;
 /* stadium-fix5 (REVIEW-DEC11 #2, the flickering blue slab behind the Matchday Store): the back, the riser and the fascia band all ended on
    the same back plane z -D and the same top y H (navy / ink z-fighting the stone from the forecourt camera): the back now stands 3 cm
    proud of both, so it is the only face there (tests/stadium2-dress.cjs coplanar sweep) */
 box(W+.06,H+.03,.15,0,(H+.03)/2,-D+.045,'#7a8f86');// the back of the box (a wall from behind)
 box(pil,H,D,-W/2+pil/2,H/2,-D/2,'#7a8f86');box(pil,H,D,W/2-pil/2,H/2,-D/2,'#7a8f86');// the pilasters
 box(W-2*pil,sill,D,0,sill/2,-D/2,INK);// the stall riser under the window
 box(W-2*pil,H-winTop,D,0,winTop+(H-winTop)/2,-D/2,s.sign.ground);// the fascia band: the store's own colour
 box(W-2*pil-.04,winTop-sill,.06,0,sill+(winTop-sill)/2,-D+.15,'#2b4a52');/* fix5: 2 cm in from the sill's ends (coplanar) */// the window field, painted solid (no glass, no blending)
 box(W-2*pil,.08,D,0,sill+.04,-D/2+.02,CREAM);// the sill
 // the sign: a gold-wood frame, the painted name panel (rounded corners come from the frame boxes)
 const sw=Math.min(4,W*.56),sh=sw/4,sx=-W*.08,sy=winTop+(H-winTop)/2+.02;
 box(sw+.16,sh+.16,.08,sx,sy,.02,'#c9a066');quad(sw,sh,sx,sy,.075,SIGN(i));/* fix5: 15 mm proud of its frame (was 5) */
 // the empty "Store partner" frame on the fascia's right
 const pw=Math.min(1.3,W*.18),ph=pw/2,px=W/2-pil-pw/2-.25;box(pw+.12,ph+.12,.08,px,sy,.02,'#33474c');quad(pw,ph,px,sy,.075,PARTNER(i));
 // the awning: stripes in the store's colour and cream, sloping out and down, with a valance
 const n=7,aw=(W-2*pil)/n,slope=Math.atan2(.45,STORE_BAY.awning),len=Math.hypot(.45,STORE_BAY.awning);
 for(let k=0;k<n;k++){const x=-W/2+pil+aw*(k+.5),c=k%2?CREAM:s.sign.ground;box(aw,.05,len,x,winTop-.02-.225,STORE_BAY.awning/2,c,slope);box(aw,.22,.04,x,winTop-.47-.11,STORE_BAY.awning,c);}
 // the window display: 2-3 plinths with the items' cards standing on them
 const cnt=s.window.length,cw=Math.min(1.05,(W-2*pil-.6)/cnt*.62),ch=cw*232/168;
 for(let k=0;k<cnt;k++){const x=(k-(cnt-1)/2)*(W-2*pil)/(cnt+.4);box(cw+.2,.32,.42,x,sill+.24,-D+.42,'#e8dfcc');quad(cw,ch,x,sill+.4+ch/2,-D+.5,CARD(i,k));}
 // place in the world
 const mat=new T.Matrix4().makeRotationY(Math.PI-m.yaw).setPosition(m.x,m.y,m.z);/* local +z (the front) -> (sin yaw, 0, -cos yaw) */
 for(const p of parts)p.applyMatrix4(mat);
 return parts;
}

/** An opaque textured material the island has ALREADY linked (same program cache key for a clone), or null. */
function linkedTexturedMaterial(scene:T.Object3D,renderer:T.WebGLRenderer):T.Material|null{
 let best:T.Material|null=null;
 const props=(renderer as unknown as {properties:{get(o:object):{currentProgram?:unknown}}}).properties;
 scene.traverse(o=>{if(best)return;const mesh=o as T.Mesh;if(!mesh.isMesh||(mesh as unknown as T.InstancedMesh).isInstancedMesh||(mesh as unknown as T.SkinnedMesh).isSkinnedMesh||Array.isArray(mesh.material)||mesh.morphTargetInfluences)return;
  const m=mesh.material as T.MeshStandardMaterial&T.MeshLambertMaterial;if(!m||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial)||m.type!=='MeshStandardMaterial'&&m.type!=='MeshLambertMaterial')return;
  if(!m.map||m.vertexColors||m.transparent||m.alphaTest>0||m.alphaMap||m.normalMap||m.bumpMap||m.emissiveMap||m.aoMap||m.lightMap||m.envMap||(m as T.MeshStandardMaterial).roughnessMap||(m as T.MeshStandardMaterial).metalnessMap||m.displacementMap||m.side!==T.FrontSide||m.flatShading||m.wireframe)return;
  if(mesh.geometry.attributes.color||mesh.geometry.attributes.uv1||mesh.geometry.morphAttributes.position)return;
  // a plain island material only: no shader patch of its own (the ocean / sponsor / ground patches hide, fade or tint by region)
  if(m.onBeforeCompile!==T.Material.prototype.onBeforeCompile||m.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey||m.defines&&Object.keys(m.defines).some(k=>k!=='STANDARD'))return;/* MeshStandardMaterial's own define is STANDARD */
  if(!props.get(m).currentProgram)return;// not linked yet: a clone would compile
  best=m;});
 return best;
}

export type StoreFrontsUpdate={x:number;z:number;onFoot:boolean;canEnter:boolean;focusKey:string|null;camera:T.Camera;width:number;height:number;
 ui:<E extends HTMLElement>(selector:string)=>E|null|undefined;place:(el:HTMLElement,x:number,y:number)=>void;hide:(el:HTMLElement,hidden:boolean)=>void};

export function mountStoreFronts(opts:{scene:T.Object3D;renderer:T.WebGLRenderer;mounts:readonly StoreFrontMount[];onOpen?:()=>void}){
 const {scene,renderer}=opts,mounts=opts.mounts.filter(m=>storeById(m.store));
 const spots=mounts.map(m=>({m,fx:m.x+Math.sin(m.yaw)*1.8,fz:m.z-Math.cos(m.yaw)*1.8,ax:m.x+Math.sin(m.yaw)*1.2,az:m.z-Math.cos(m.yaw)*1.2,ay:m.y+2.4}));
 let jobs:(()=>void)[]|null=null,atlas:HTMLCanvasElement|null=null,tries=0,timer:ReturnType<typeof setTimeout>|0=0,sourceName='',mesh:T.Mesh|null=null,map:T.CanvasTexture|null=null,material:T.Material|null=null,gone=false,raf=0,step=0,fallback=false;
 let stores:Store[]=[],swatch=new Map<string,number>(),geo:T.BufferGeometry|null=null,near:typeof spots[number]|null=null,goEl:HTMLButtonElement|null=null;
 const timings:Record<string,number>={};
 const anchor=new T.Vector3(),R2=STORE_REACH*STORE_REACH;
 const unsub=storePanel.subscribe(()=>{if(storePanel.get())opts.onOpen?.();});
 // paced preparation: one step per animation frame (research 0.9 rule 2: uploads and first-use draws spread over calm frames)
 const tick=()=>{raf=0;if(gone)return;const t0=performance.now();
  if(step===0){if(!jobs){stores=STORE_CATALOG.stores.filter(s=>mounts.some(m=>m.store===s.id));const a=paintAtlas(stores);swatch=a.swatch;jobs=a.jobs;atlas=a.canvas;}
   const job=jobs.shift();if(job){job();timings['paint'+jobs.length]=+(performance.now()-t0).toFixed(1);raf=requestAnimationFrame(tick);return;}/* one sign / card per frame */
   map=new T.CanvasTexture(atlas!);map.colorSpace=T.SRGBColorSpace;map.anisotropy=1;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.name='s2-store-atlas';}
  else if(step===1){const parts:T.BufferGeometry[]=[];for(const m of mounts){const i=stores.findIndex(s=>s.id===m.store);parts.push(...buildFront(m,stores[i],i,swatch));}
   geo=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());geo.computeBoundingSphere();}
  else if(step===2){const src=linkedTexturedMaterial(scene,renderer);
   // the island links its ground chunks after frame 0: wait for one (1 s apart, <= 60 tries) rather than compile a program of our own
   if(!src&&tries<60){tries++;timer=setTimeout(()=>{timer=0;if(!gone)raf=requestAnimationFrame(tick);},1000);return;}
   if(src){const c=src.clone() as T.MeshStandardMaterial;c.map=map;map!.colorSpace=(src as T.MeshStandardMaterial).map!.colorSpace;sourceName=(src as T.MeshStandardMaterial).map!.name||src.type;c.color.set('#ffffff');
    if('emissive' in c)(c as T.MeshStandardMaterial).emissive.set('#000000');c.name='s2-store-fronts';material=c;}
   else{fallback=true;material=new T.MeshLambertMaterial({map});material.name='s2-store-fronts-fallback';}
   renderer.initTexture(map!);}
  else if(step===3){mesh=new T.Mesh(geo!,material!);mesh.name='s2-store-fronts';mesh.castShadow=false;mesh.receiveShadow=false;mesh.matrixAutoUpdate=false;mesh.updateMatrix();scene.add(mesh);mesh.updateMatrixWorld(true);}
  timings['step'+step]=+(performance.now()-t0).toFixed(1);step++;if(step<=3)raf=requestAnimationFrame(tick);};
 raf=requestAnimationFrame(tick);
 const api={
  get ready(){return !!mesh;},
  get near(){return near?.m.store??null;},
  /** Harness / hand-back numbers: triangles, draws, the atlas, whether the program had to be new. */
  counts(){const tris=geo?(geo.index?geo.index.count:geo.attributes.position.count)/3:0;return {fronts:mounts.length,triangles:tris,draws:mesh?1:0,atlas:map?A+'x'+A:null,fallback,tries,material:material?.type??null,source:sourceName,timings:{...timings}};},
  update(c:StoreFrontsUpdate):{key:string;distance:number}|null{
   if(!mesh){return null;}
   near=null;let best=R2;
   if(c.onFoot&&c.canEnter&&!storePanel.get())for(const s of spots){const d2=(c.x-s.fx)**2+(c.z-s.fz)**2;if(d2<best){best=d2;near=s;}}
   /* stadium-fix2: the button lives in the store HUD's own root on <body> (mount.ts s2Stores), outside the game UI that c.ui searches:
      c.ui never found it, so the prompt never showed. Look it up on the document (kept while connected). */
   const el=goEl&&goEl.isConnected?goEl:(goEl=c.ui<HTMLButtonElement>('[data-s2store-go]')??document.querySelector<HTMLButtonElement>('[data-s2store-go]'));
   if(el){let hidden=!(near&&c.focusKey===STORE_FOCUS_KEY);
    if(!hidden&&near){anchor.set(near.ax,near.ay,near.az).project(c.camera);hidden=anchor.z< -1||anchor.z>1;
     if(!hidden){if(el.dataset.s2storeGo!==near.m.store){el.dataset.s2storeGo=near.m.store;el.setAttribute('aria-label','Look inside the '+storeById(near.m.store)!.name);}
      c.place(el,T.MathUtils.clamp((anchor.x+1)*c.width/2,75,c.width-75),T.MathUtils.clamp((1-anchor.y)*c.height/2,90,c.height-160));}}
    c.hide(el,hidden);}
   return near?{key:STORE_FOCUS_KEY,distance:Math.sqrt(best)}:null;
  },
  dispose(){gone=true;if(raf)cancelAnimationFrame(raf);if(timer)clearTimeout(timer);unsub();storePanel.close();mesh?.removeFromParent();geo?.dispose();map?.dispose();material?.dispose();mesh=null;geo=null;map=null;},
 };
 return api;
}
export type StoreFronts=ReturnType<typeof mountStoreFronts>;
