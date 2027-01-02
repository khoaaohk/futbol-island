/**
 * The drawings of the sea book: the game's own animals. Each is drawn once, alone in clear water, into a small picture of its own, so the book
 * shows exactly the animal you met, nothing is downloaded, and a new animal has its picture as soon as it stands in life/index.ts.
 * One animal in a picture of the screen, while the book is open and the sea rests. What they share with the sea (shapes, programs, the painted
 * light) is used as it is; the light, the lens and the haze are the book's own (`U`), and the drawing surface is left as it was found.
 */
import * as T from 'three';
import {NOON,setMood,waterUniforms} from './water';
import {LIFE} from './life';
import {createShoal,shoalMaterial} from './life/shoal';
import type {GiantKind} from './life/giants';
import type {Life,LifeOptions,V3} from './life/kit';
import {MORE,NEAR,type SeaId} from './seaIds';
/** How an animal is shown. */
type View={/** How far it looks away from you (degrees: 0 = at you, 90 = to the left), how far the lens stands over it. */turn:number;over:number;/** How many, how big, how wide they stand; or each one's place (jellies, seahorses). */n?:number;scale?:number;range?:number;spots?:readonly (readonly number[])[];seed?:number;/** Seconds it lives before it is drawn (its pose). */live?:number;/** Numbers of its own set after that: [which of iA (0-3) or iB (4-7), value]. */set?:readonly (readonly [number,number])[];/** It lives on the floor: what is under the sand is not drawn. */low?:boolean;/** ... but it is up over the sand now, all of it. */up?:boolean;/** From so deep that its own lamps shine (paint.ts lights them with the depth). */deep?:boolean;/** It keeps the slant it has as it swims (else it lies level). */free?:boolean};
const FROM:View={turn:62,over:12},VIEWS:Partial<Record<SeaId,View>>={
 turtle:{turn:48,over:30,free:true},dolphin:{turn:66,over:8},octopus:{turn:18,over:14,low:true},jelly:{turn:0,over:0,spots:[[-.95,-3.2,0,.9,2],[.05,-2.85,.3,1.1,0],[1.1,-3.35,.1,.8,1]]},'eagle-ray':{turn:28,over:54,free:true},stingray:{turn:30,over:52,low:true,up:true,set:[[2,0],[3,.5],[1,.8]]},
 seahorse:{turn:-90,over:4,low:true,spots:[[-.27,0,Math.PI/2,0],[.27,.05,-Math.PI/2,1]]},'garden-eel':{turn:50,over:10,n:6,range:.8,low:true},moray:{turn:40,over:8,low:true},crab:{turn:18,over:26,low:true},angelfish:{turn:76,over:4},parrotfish:{turn:74,over:5},clownfish:{turn:70,over:5},lanternfish:{turn:68,over:5,deep:true},
 snapper:{turn:0,over:6,seed:13},fusilier:{turn:0,over:6,seed:21},'whale-shark':{turn:52,over:16},humpback:{turn:58,over:8},manta:{turn:24,over:50},
 starfish:{turn:10,over:62,low:true},lobster:{turn:40,over:26,low:true},hammerhead:{turn:40,over:26},nautilus:{turn:80,over:4},angler:{turn:58,over:8,deep:true},
 orca:{turn:50,over:16},manatee:{turn:48,over:24},/* no bubbles */'sea-lion':{turn:44,over:24,set:[[6,0]]},/* wings spread, as over the water */'flying-fish':{turn:38,over:46,set:[[2,1]]},'blue-tang':{turn:74,over:4},boxfish:{turn:50,over:12},trumpetfish:{turn:44,over:14},'sea-dragon':{turn:76,over:6},
 'tiger-shark':{turn:50,over:18},sawfish:{turn:56,over:44},/* its arms a little open */'giant-squid':{turn:44,over:24,set:[[5,.5]]},dumbo:{turn:16,over:4},oarfish:{turn:34,over:12},
 'mantis-shrimp':{turn:44,over:18,low:true},'hermit-crab':{turn:24,over:16,low:true},'sea-slug':{turn:52,over:32,low:true},'giant-clam':{turn:20,over:46,low:true},'sea-urchin':{turn:0,over:26,low:true,n:3,range:.62}};
const GIANT:ReadonlySet<string>=new Set<GiantKind>(['whale-shark','humpback','manta']),SHOAL:ReadonlySet<string>=new Set(['snapper','fusilier']);
/** Its name in life/index.ts where that is another one. */
const MAKER:Partial<Record<SeaId,string>>={'garden-eel':'eel'};
const DEG=Math.PI/180,/** The first, tiny drawing: only to see where the animal is in the picture. */LOOK=[96,72] as const;
/** What one animal needs to be drawn: the thing itself, its middle, the way it looks, about how large it is. */
type Sitter={it:T.Object3D;at:T.Vector3;yaw:number;r:number;floor:number|null;done():void};
export type Drawing=HTMLCanvasElement&{/** How much of the picture it fills, round the middle: across, up (0..1). */box?:readonly [number,number]};
/** Written once and then only looked at: kept in plain memory, not one more surface for the graphics chip each. */const plain=(c:HTMLCanvasElement):CanvasRenderingContext2D=>c.getContext('2d',{willReadFrequently:true})!;
export interface Art{/** The animal in colour, `w` points wide (4 to 3), trimmed to it. null = the book was shut meanwhile. */draw(id:SeaId,w:number,h:number):Promise<Drawing|null>;dispose():void}
/** The same shape, all in one colour. */
export function shade(from:Drawing,ink:string,to:Drawing=document.createElement('canvas')):Drawing{to.box=from.box;to.width=from.width;to.height=from.height;const c=plain(to);c.drawImage(from,0,0);c.globalCompositeOperation='source-in';c.fillStyle=ink;c.fillRect(0,0,to.width,to.height);return to;}
/** The colours each is well seen on, the best first, a gap = clearly less good (s = light sea, y = sand, c = coral, d = deep water). */
const ON:Readonly<Record<SeaId,string>>={turtle:'sc y',clownfish:'dsy',angelfish:'csy',parrotfish:'ydc',snapper:'sdc',fusilier:'cyd','reef-shark':'ycd','blue-tang':'cys',boxfish:'dsc',trumpetfish:'dsc','giant-clam':'ycd',
 starfish:'cyd',crab:'ysd',stingray:'sc y',seahorse:'ds c','eagle-ray':'cys','garden-eel':'dsc',puffer:'sdc','hermit-crab':'sdy',manatee:'ysc','sea-dragon':'dcs',sawfish:'sc y',
 lobster:'syd',octopus:'cy s',cuttlefish:'ysd',moray:'ysd',lionfish:'dsy',barracuda:'ycd',grouper:'s cd','sea-lion':'sdc','mantis-shrimp':'dyc','sea-slug':'cys','sea-urchin':'ysc',
 sunfish:'cyd',hammerhead:'cyd',dolphin:'ycs',sailfish:'cys',tuna:'csy','flying-fish':'dyc','tiger-shark':'yc d',orca:'scy',manta:'cys','whale-shark':'dcy',humpback:'yc   d',
 jelly:'d   c',nautilus:'syd',lanternfish:'cys',angler:'d sy',dumbo:'ds y','giant-squid':'dsy',oarfish:'d ys'},COLOUR:Readonly<Record<string,string>>={s:'sea',y:'sand',c:'coral',d:'deep'};
/**
 * What stands behind each of a part, in the order they stand in: a colour it is well seen on, and not the one beside it or above it, in two columns (phones)
 * before four (desktops), with the team photo first or last. So nobody has to look after the colours when a home moves and the order with it.
 */
export function fields(l:readonly SeaId[]):string[]{let best:(readonly [string,number])[]=[['',0]];for(const id of l)best=best.flatMap(([s,c])=>[...ON[id]].flatMap((f,k)=>{const n=s.length;return f===' '?[]:[[s+f,c+k*.3+(f===s[n-1]?6:0)+(f===s[n-2]?8:0)+(f===s[n-3]?.4:0)+(f===s[n-4]?1.2:0)] as const];})).sort((a,b)=>a[1]-b[1]).slice(0,24);return [...best[0][0]].map(f=>COLOUR[f]);}
/**
 * A team photo from the drawings that are there: the large ones stand at the back, the small ones and whoever lives on the floor in front of them, the
 * largest of a row in its middle, nobody cut off at the side. `full` = the whole team has been met: in daylight on the sand.
 */
export function group(c:HTMLCanvasElement,W:number,ids:readonly SeaId[],pic:(id:SeaId)=>{c:Drawing|null;seen:boolean}|undefined,full:boolean){const H=W*.75;if(c.width!==W||c.height!==H){c.width=W;c.height=H;}const g=plain(c);g.fillStyle=full?'#a5d8e2':'#3a7f98';g.fillRect(0,0,W,H);g.fillStyle=full?'#f3da90':'#33738b';g.fillRect(0,H*.56,W,H*.44);
 const l=[...ids].sort((a,b)=>Number(!!VIEWS[a]?.low)-Number(!!VIEWS[b]?.low)||NEAR[b]-NEAR[a]),n=l.length,row=(from:number,to:number,line:number,dark=1)=>{const r=l.slice(from,to).sort((a,b)=>NEAR[b]-NEAR[a]),m=r.length,mid=(m-1)/2,step=W/(m+.1),place=r.map((_,i)=>i).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid));for(let i=m-1;i>=0;i--){const q=pic(r[i]),p=q?.c;if(!p)continue;/* dark shapes: the further back, the paler, so that you can tell one from the other */g.globalAlpha=q.seen?1:dark;const [w,h]=p.box??[1,1],s=Math.min(1.02*step*(NEAR[r[i]]/14)**.25/Math.sqrt(w*h*.75),1.55*step/w,Math.min(.5,line-.03)*H/(h*.75)),half=w*s/2+W*.02,x=Math.max(half,Math.min(W-half,W/2+(place[i]-mid)*step));g.drawImage(p,x-s/2,line*H-(h+1)*s*.375,s,s*.75);}g.globalAlpha=1;};
 if(n>8){const a=Math.ceil(n/3),b=Math.ceil((n-a)/2);row(0,a,.47,.45);row(a,a+b,.73,.7);row(a+b,n,.97);}else{const a=Math.ceil(n/2);row(0,a,.57,.5);row(a,n,.95);}}
export function createArt(o:{renderer:T.WebGLRenderer;/** The sea's own light on things (paint.ts). */tex:T.Texture|null;/** The sea: its lights are counted, or every program would be made a second time. */scene?:T.Scene}):Art{
 const R=o.renderer,U=waterUniforms(),scene=new T.Scene(),cam=new T.PerspectiveCamera(20,4/3,.1,200),clear=new T.Color(),frame=()=>new Promise<void>(ok=>requestAnimationFrame(()=>ok()));let gone=false,busy:Promise<unknown>=Promise.resolve();
 U.uTex.value=o.tex;
 o.scene?.traverse(l=>{const L=l as T.Light;if(L.isLight&&L.visible)scene.add(new (L.constructor as new()=>T.Light)());});if(o.scene?.fog)scene.fog=o.scene.fog;
 /** The sand: not seen itself, it only takes away what is under it. */
 const sand=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),new T.ShaderMaterial({side:T.DoubleSide,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}'}));sand.renderOrder=-1;
 /** A picture whose colours are written as the screen's are (three.js makes the same program for it as for the screen, only for this flag). */
 const sheet=(w:number,h:number,samples:number)=>{const t=new T.WebGLRenderTarget(w,h,{samples,colorSpace:T.SRGBColorSpace,generateMipmaps:false,minFilter:T.LinearFilter});t.texture.internalFormat='RGBA8';(t as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;return t;};
 const small=sheet(LOOK[0],LOOK[1],4),dots=new Uint8Array(LOOK[0]*LOOK[1]*4),sheets=new Map<string,T.WebGLRenderTarget>();
 const shoot=(t:T.WebGLRenderTarget)=>{const was=R.getRenderTarget(),a=R.getClearAlpha();R.getClearColor(clear);R.setClearColor(0,0);R.setRenderTarget(t);try{R.render(scene,cam);}finally{R.setRenderTarget(was);R.setClearColor(clear,a);}};
 /** Clear water at noon, two metres down: no haze, no sheets of sunlight between you and the animal. */
 const water=(y:number)=>{setMood(U,2,NOON);U.uFog.value.setScalar(0);U.uRay.value=0;U.uFloor.value=y-3;U.uSight.value=1e4;};
 async function pose(id:SeaId):Promise<Sitter|null>{const v=VIEWS[id]??FROM,at:V3=[0,v.deep?-16:v.low?-4:-3,0],mid=new T.Vector3(...at),low=v.low?at[1]:null;water(at[1]);U.uTime.value=40;
  if(GIANT.has(id)){/* built a few milliseconds a picture */const {giantSteps}=await import('./life/giants');if(gone)return null;const w=giantSteps(U,id as GiantKind,0);let g=w.next();while(!g.done){const a=performance.now();while(!g.done&&performance.now()-a<6)g=w.next();if(!g.done)await frame();if(gone)return null;}
   const big=g.value,m=big.mesh as T.InstancedMesh,M=new T.Matrix4().makeTranslation(0,at[1],0),q=(m.material as T.ShaderMaterial).uniforms;m.visible=true;if(m.isInstancedMesh){m.count=1;m.setMatrixAt(0,M);m.matrix.identity();}else m.matrix.copy(M);m.matrixWorldNeedsUpdate=true;q.uBeat.value.set(1.1,.85,0,0);q.uCr.value.set(40,0,22,0);
   return{it:m,at:mid,/* built along x, the others along z */yaw:Math.PI/2,r:9,floor:null,done:()=>big.dispose()};}
  if(SHOAL.has(id)){const m=shoalMaterial(U,id as 'snapper'),X=v.seed??13,s=createShoal(m,{kind:id as 'snapper',/* the place throws the dice: here five of them lie well */x:X,y:at[1],z:0,rx:2,rz:1,ry:.06,turn:0,n:5,fill:.11,w:1.15,speed:1,size:.9},1,0);/* so far along its round that it is in front of you, side on */U.uTime.value=(Math.PI/2-.11*Math.PI)*1.5;mid.x=X;s.look({x:X,y:at[1],z:3},1e3);return{it:s.mesh,at:mid,yaw:0,r:2.4,floor:null,done(){s.dispose();m.dispose();}};}
  const make=(LIFE as unknown as Record<string,((o:LifeOptions&{range?:number;spots?:unknown})=>Life)|undefined>)[MAKER[id]??id]??(MORE?.ids.includes(id)?(await import('../cave/caveArt')).ART[id]:undefined);if(!make)return null;
  const floor=low??at[1]-40,life=make({U,tier:0,at,floor:()=>floor,seed:v.seed??3,n:v.n??1,...(v.spots?{spots:v.spots}:{}),...(v.scale?{scale:v.scale}:{}),...(v.range!==undefined?{range:v.range}:{})}),far={x:60,y:at[1],z:60,yaw:0},P=new T.Vector3(...at);
  const bodies=()=>{const l:T.InstancedMesh[]=[];life.group.traverse(c=>{const m=c as T.InstancedMesh;if(m.isInstancedMesh&&m.count>0&&m.visible)l.push(m);});return l;};
  /* the lens stands near enough for the fine shape and not so near that the animal makes way for it */
  for(let i=Math.round((v.live??4)*30);i>=0;i--){U.uTime.value+=1/30;U.uCam.value.set(P.x+4.4,P.y+1.6,P.z+4.4);U.uDiver.value.set(60,0,60);life.update(U.uTime.value,1/30,far);const b=bodies()[0];if(b)P.fromArray(b.instanceMatrix.array as unknown as number[],12);}
  const l=bodies(),m=l[0]?.instanceMatrix.array;if(!m){life.dispose();return null;}
  const yaw=Math.atan2(m[8],m[10]),size=Math.hypot(m[0],m[1],m[2]);let n=0,wide=0;mid.set(0,0,0);for(const b of l){const M=b.instanceMatrix.array;for(let i=0;i<b.count;i++,n++)mid.add(P.fromArray(M as unknown as number[],i*16+12));for(const [k,x] of v.set??[]){const a=b.geometry.getAttribute(k<4?'iA':'iB') as T.BufferAttribute;for(let i=0;i<b.count;i++)a.array[i*4+k%4]=x;a.needsUpdate=true;}
   if(!v.low&&!v.free&&!v.spots)for(let i=0;i<b.count;i++){const M4=new T.Matrix4().fromArray(M as unknown as number[],i*16),q=Math.atan2(M4.elements[8],M4.elements[10]),s=Math.hypot(M4.elements[0],M4.elements[1],M4.elements[2]);P.setFromMatrixPosition(M4);b.setMatrixAt(i,M4.makeRotationY(q).scale(new T.Vector3(s,s,s)).setPosition(P));}}
  mid.divideScalar(n);for(const b of l){const M=b.instanceMatrix.array;for(let i=0;i<b.count;i++)wide=Math.max(wide,mid.distanceTo(P.fromArray(M as unknown as number[],i*16+12)));}return{it:life.group,at:mid,yaw,r:wide+1.4*size,floor:v.up?null:low,done:()=>life.dispose()};}
 async function draw(id:SeaId,w:number,h:number):Promise<Drawing|null>{if(gone)return null;let box:[number,number]=[1,1];const v=VIEWS[id]??FROM,s=await pose(id);if(!s)return null;const t=sheets.get(w+'x'+h)??sheet(w,h,4);sheets.set(w+'x'+h,t);let read:Promise<unknown>;const b=new Uint8Array(w*h*4);
  try{scene.add(s.it);if(s.floor!==null){sand.position.set(s.at.x,s.floor,s.at.z);scene.add(sand);}
   const a=s.yaw+v.turn*DEG,b0=v.over*DEG,[W,H]=LOOK,to=s.at.clone();let d=s.r/Math.sin(cam.fov*DEG/2),x0=0,x1=0,y0=0,y1=0;
   // where is it in the picture, and how large? The lens goes nearer or further until all of it is there and fills a good part
   for(let i=0;i<5;i++){cam.clearViewOffset();cam.position.set(to.x+Math.sin(a)*Math.cos(b0)*d,to.y+Math.sin(b0)*d,to.z+Math.cos(a)*Math.cos(b0)*d);cam.near=Math.max(.05,d*.2);cam.far=d*3;cam.lookAt(to);cam.updateProjectionMatrix();cam.updateMatrixWorld();U.uCam.value.copy(cam.position);
    shoot(small);R.readRenderTargetPixels(small,0,0,W,H,dots);x0=y0=1e9;x1=y1=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(dots[(y*W+x)*4+3]>8){x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,H-1-y);y1=Math.max(y1,H-y);}
    if(x1<0)return null;const k=Math.max((x1-x0)/W,(y1-y0)/H),cut=x0===0||y0===0||x1===W||y1===H;if(!cut&&k>.5)break;
    /* the middle of what was seen into the middle of the picture (many an animal has its own middle at its feet), then as near as it fills three quarters */
    const m=cam.matrixWorld.elements,q=2*d*Math.tan(cam.fov*DEG/2)/H,x=((x0+x1)/2-W/2)*q,y=(H/2-(y0+y1)/2)*q;to.x+=m[0]*x+m[4]*y;to.y+=m[1]*x+m[5]*y;to.z+=m[2]*x+m[6]*y;d*=cut?1.7:Math.max(.2,k/.75);}
   // the lens is trimmed to it, with a little room all round
   {const k=w/h,mx=(x0+x1)/2,my=(y0+y1)/2;let bw=(x1-x0+1.5)*1.06,bh=(y1-y0+1.5)*1.08;if(bw/bh<k)bw=bh*k;else bh=bw/k;box=[(x1-x0)/bw,(y1-y0)/bh];const f=w/bw;cam.setViewOffset(W*f,H*f,(mx-bw/2)*f,(my-bh/2)*f,w,h);}
   shoot(t);read=R.readRenderTargetPixelsAsync(t,0,0,w,h,b);
  }finally{scene.remove(s.it,sand);s.done();}
  await read;if(gone)return null;
  // upside down, and its edges were laid over nothing: their own colour again
  const c:Drawing=document.createElement('canvas');c.width=w;c.height=h;c.box=box;const g=plain(c),q=g.createImageData(w,h),e=q.data;for(let y=0;y<h;y++){let i=(h-1-y)*w*4,j=y*w*4;for(let x=0;x<w;x++,i+=4,j+=4){const A=b[i+3];if(!A)continue;const k=A<255?255/A:1;e[j]=b[i]*k;e[j+1]=b[i+1]*k;e[j+2]=b[i+2]*k;e[j+3]=A;}}g.putImageData(q,0,0);return c;}
 return{draw(id,w,h){const r=busy.then(()=>draw(id,w,h)).catch(e=>{console.warn('sea book',id,e);return null;});busy=r;return r;},dispose(){gone=true;small.dispose();sand.geometry.dispose();(sand.material as T.Material).dispose();for(const t of sheets.values())t.dispose();sheets.clear();}};
}
