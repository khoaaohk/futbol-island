// DRIP FC Stadium: the big screen's BACK face (Nov 13 2026, owner: it was a plain black slab). While a match is live it shows the
// match like a broadcast feed, rendered from a camera high on the west stand that follows the ball; otherwise a static card with
// the stadium's wordmark.
// Nov 13 2026, owner: the first feed was choppy (7 / 4 fps, a camera that jumped to each new ball spot) and not clear (256 × 144,
// wide framing) and had no broadcast graphics. Now (feedSpec): desktop 640 × 360 at 30 fps with 4× MSAA; phones 384 × 216 at
// 12 fps (2× MSAA, cheap on tile GPUs); heat tier 2+: 15 fps desktop / 6 fps phones; the lowest tier (Battery saver): the still
// card. Linear filtering, no mipmaps. The broadcast camera is a critically damped follow (smoothDamp: no snapping, slow enough that
// 6–12 fps still reads smooth) with tighter TV framing (the zoom keeps about FRAME_H m of pitch in the picture height). A TV
// overlay (the score box with team names and colours, the score and the match clock; the DRIP FC wordmark in the top-right corner)
// is ONE small canvas, redrawn and re-uploaded only when the score or the clock's second changes, and mixed over the picture in
// the back face's own fragment shader (after tone mapping: no extra draw, no extra pass, never mirrored: it shares the plane's uv).
// Heat (AGENTS.md "Mobile heat"): the feed is ONE extra low-res render at most feedSpec().fps times a second, and only while ALL of
// these hold: the player is within FEED_RADIUS of the stadium (bowl + plaza), a match is live there (a live venue or the NPC
// exhibition), the back face is inside the camera frustum and faces the camera, and the heat tier is not the lowest. The feed
// render reuses this frame's shadow map (no shadow pass), sees only FEED_FAR m (no far island), and hides the crowd, the stand
// flags, both screen faces (no recursion) and the score bug while it draws. Off, far away or idle: a distance compare per frame.
// The first feed waits for renderer.compileAsync (the render-target variants of the stadium's programs compile in parallel, no
// hitch); until then the card shows.
import {noBlockSoft} from '../graphics/noBlockPrograms';import {STADIUM_BASE} from './westElevation';
import * as T from 'three';import '../graphics/safeCompileAsync';
import {STADIUM,STADIUM2} from './westParkLayout';
import {SCREEN} from './stadiumSeats';
import {LOWEST_TIER} from '../graphics/heatTier';
import {MLS_GO_ART,MLS_GO_ASPECT,MLS_GO_BAND,drawGateSign} from '../stadium/dripfc';
import type {ScreenScore} from './stadiumScreen';
import {broadcastView} from './broadcastView';
import {liveMatchTrim,feedWatch,feedPhoneFps,screenCover,FEED_STILL,FEED_HOLD_S,type FeedWatch} from './liveMatchCost';
import {lagOn} from '../lagSwitches';
import {feedLagWatch,feedLagFps,feedTargetSize,feedPixelHeight,feedMayRun,feedMayStart,feedFooting,feedTargets,FEED_RUN_SPEED,FEED_WARM_AHEAD,FEED_WARM_MS,type FeedTargetSize} from './stadiumLag';

// lag_feed (Dec 2 2026, STADIUM-LAG-DEC2.md "fixes"; default ON since Dec 2 verify, &lag_feed=0 = the Nov 30 feed): (a) the target is flagged like the main pass's own (ink) target (an "XR"
// target, sRGB, plain RGBA8), so three builds the SAME program keys as the main pass (tone mapping + sRGB output): the feed reuses the
// island's programs instead of linking ~209 render-target variants; the picture is stored finished and the back face decodes it
// (no second tone map); a budgeted prewarm (<= 4 ms a frame) links the few remaining programs and uploads the bowl's textures, and the
// FIRST picture waits for it and for the player standing still on foot (never in flight / on a ride / running past: SMOOTH-15-FLIGHT's
// 459-647 ms first-render freeze). (b) &lag_feedfps=1: phones 8 fps still / 6 moving / 6 hot (today 12 / 8 / 6). (c) a picture only while it is large enough to read or the player
// is seated (standing still alone no longer draws a far, small screen); otherwise the last picture holds, then the still card.
// (d) a 256 × 144 target while the picture covers few device pixels (hysteresis). (e) the target, its material and the overlay are
// freed when the player leaves the card radius. Off: exactly the Nov 30 behaviour below.
/** The feed picture is stored tone-mapped and sRGB-encoded in plain RGBA8: decode it to linear for the back face's output. */
const FEED_DECODE=`vec3 feedDecode(vec3 c){return mix(pow((c+vec3(.055))/1.055,vec3(2.4)),c/12.92,vec3(lessThanEqual(c,vec3(.04045))));}`;

/** The still card's canvas (drawn once). */
export const FEED_SIZE={w:256,h:144} as const;
/** The live feed per device: render-target size, refreshes per second (cool / heat tier 2+) and MSAA samples. */
export const FEED_SPECS={
 desktop:{w:640,h:360,fps:30,hotFps:15,samples:4},
 phone:{w:384,h:216,fps:12,hotFps:6,samples:2},
} as const;
export const FEED_FPS={desktop:FEED_SPECS.desktop.fps,phone:FEED_SPECS.phone.fps} as const;
export function feedSpec(phone:boolean,tier:number){const s=phone?FEED_SPECS.phone:FEED_SPECS.desktop;return {w:s.w,h:s.h,samples:s.samples,fps:tier>=2?s.hotFps:s.fps};}
/** The feed renders only within this distance of the stadium centre (m): the bowl and Stadium Plaza (its east end is ~153 m out). */
export const FEED_RADIUS=160;
/** stadpre (DARK): one slice of the feed prewarm's list walk (ms). */
export const FEED_LIST_SLICE_MS=4;
/** The back face (card or feed) is shown within this distance; beyond it the slab's own dark paint shows (as before). */
export const CARD_RADIUS=190;
/** The broadcast camera's far plane (m): the bowl, not the island behind it. */
export const FEED_FAR=130;
/** Broadcast camera: the picture shows about FRAME_H m of pitch top to bottom at the ball (TV framing), the follow's smooth
 *  times (s: the camera's run along the touchline, its aim, its zoom) and the fov limits (degrees). */
export const BROADCAST={frameH:18,smoothPos:1.6,smoothLook:.85,smoothFov:2.2,minFov:11,maxFov:24,camX:-40,camY:16,track:.8} as const;
/** The screen frame (stadiumWorld.ts): SCREEN.w + 1 by SCREEN.h + 1, 0.5 m deep, centred on (STADIUM.x, SCREEN.y, STADIUM.z + SCREEN.z).
 *  The back face looks south (+z), away from the pitch; the picture sits 2 cm proud of it. */
export const SCREEN_FRAME={w:SCREEN.w+1,h:SCREEN.h+1,depth:.5} as const;
export const BACK_FACE={x:STADIUM.x,y:SCREEN.y,z:STADIUM.z+SCREEN.z+SCREEN_FRAME.depth/2+.02,w:SCREEN.w,h:SCREEN.h} as const;
/** night-n4 (lag_stadium2, owner Dec 12: "two screens. one on the north and south end. but the screens should be facing inwards not
 *  outwards ... on the back / outside have the MLS GO logo"): the picture moves to the INWARD faces of the south screen and of its north
 *  twin, .4 m in front of each frame's centre (4 cm in front of the score plane, stadiumScreen.ts, which shows whenever the picture does not);
 *  `nz` = the face's normal (z): the south face looks north (-1), the north face south (+1). Both are one plane + its child (one material,
 *  one render target, one pass). Switch off: the old back face only (as before). */
export const FEED_FACES:readonly {z:number;nz:1|-1}[]=STADIUM2?[{z:STADIUM.z+SCREEN.z-.4,nz:-1},{z:STADIUM.z-SCREEN.z+.4,nz:1}]:[{z:BACK_FACE.z,nz:1}];

export type FeedMode='off'|'card'|'feed';
/** What the back face shows: nothing far away, the card unless a match is live near the stadium (and never at the lowest tier). */
export function feedMode(o:{dc:number;live:boolean;tier:number}):FeedMode{
 if(!(o.dc<CARD_RADIUS))return 'off';
 if(!o.live||!(o.dc<FEED_RADIUS)||o.tier>=LOWEST_TIER)return 'card';
 return 'feed';
}
/** Milliseconds between feed renders. */
export const feedInterval=(phone:boolean,tier:number)=>1000/feedSpec(phone,tier).fps;
/** A new feed frame is due: feed mode, the back face in view, the interval passed since the last render (less a small slack, so
 *  a 30 fps feed on a 60 Hz display renders every second frame, not every third when a frame lands a hair early). */
export const feedDue=(mode:FeedMode,inView:boolean,nowMs:number,lastMs:number,intervalMs:number)=>mode==='feed'&&inView&&nowMs-lastMs>=intervalMs-Math.min(4,intervalMs*.15);
/** The broadcast camera's TARGET for a ball at (bx, bz): high on the west stand at y 16 (above the west roof's front edge, x −44.5,
 *  which stays behind it), tracking along the touchline at 80 % of the ball's run; it looks at the ball. Writes into `pos` / `look`. */
export function broadcastShot(bx:number,bz:number,pos:{x:number;y:number;z:number},look:{x:number;y:number;z:number}){
 const dz=Math.max(-50,Math.min(50,bz-STADIUM.z));
 pos.x=STADIUM.x+BROADCAST.camX;pos.y=STADIUM_BASE+BROADCAST.camY;pos.z=STADIUM.z+dz*BROADCAST.track;
 look.x=Math.max(STADIUM.x-30,Math.min(STADIUM.x+30,bx));look.y=STADIUM_BASE;look.z=STADIUM.z+dz;
}
/** The fov (degrees) that frames BROADCAST.frameH m at distance d. */
export const broadcastFov=(d:number)=>Math.max(BROADCAST.minFov,Math.min(BROADCAST.maxFov,2*Math.atan(BROADCAST.frameH/2/Math.max(1,d))*180/Math.PI));
/** A critically damped follow (Unity's SmoothDamp): moves `s.x` towards `target` over about `time` s with velocity `s.v`; no overshoot
 *  at a still target, no snap when the target jumps. */
export function smoothDamp(s:{x:number;v:number},target:number,time:number,dt:number){
 if(!(dt>0))return s.x;
 const w=2/Math.max(1e-4,time),x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x),c=s.x-target,t=(s.v+w*c)*dt,from=s.x;
 s.v=(s.v-w*t)*e;s.x=target+(c+t)*e;
 if((target-from>0)===(s.x>target)){s.x=target;s.v=0;}// never past the target
 return s.x;
}
/** The overlay's clock: the sim's seconds as m:ss. */
export const feedClock=(seconds:number)=>{const s=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
/** The overlay's change key (a redraw only when this changes: a goal or the clock's second). */
export const overlayKey=(s:ScreenScore)=>`${s.home}|${s.away}|${s.gold}|${s.blue}|${feedClock(s.clock??(s.minute-1)*60)}|${s.exhibition?1:0}`;

type Ctx2D=CanvasRenderingContext2D;
/** Draw the TV overlay on a transparent w × h canvas: the score box top left, the wordmark top right. */
export function drawOverlay(c:Ctx2D,w:number,h:number,s:ScreenScore,colours:{home:string;away:string},logo:(CanvasImageSource&{width:number;height:number})|null){
 c.clearRect(0,0,w,h);
 const k=h/360,pad=Math.round(16*k),bh=Math.round(30*k),y=pad,font=(px:number,wt=800)=>`${wt} ${Math.round(px*k)}px system-ui,-apple-system,"Segoe UI",sans-serif`;
 c.textBaseline='middle';c.textAlign='left';
 const home=s.home.slice(0,3).toUpperCase(),away=s.away.slice(0,3).toUpperCase(),score=`${s.gold}-${s.blue}`,clock=feedClock(s.clock??(s.minute-1)*60);
 c.font=font(17);const tw=Math.max(c.measureText(home).width,c.measureText(away).width),sw=(c.font=font(18,900),c.measureText(score).width);
 c.font=font(15,700);const cw=c.measureText(clock).width;
 const chip=Math.round(6*k),gap=Math.round(9*k),teamW=chip+gap+tw+gap,scoreW=sw+gap*2,clockW=cw+gap*2,x0=pad;
 // Dark box: [chip HOME] [score] [AWAY chip] then the clock in a lighter tab.
 c.fillStyle='rgba(10,20,28,.88)';c.fillRect(x0,y,teamW*2+scoreW,bh);
 c.fillStyle='#19b5a5';c.fillRect(x0+teamW*2+scoreW,y,clockW,bh);
 c.fillStyle=colours.home;c.fillRect(x0,y,chip,bh);c.fillStyle=colours.away;c.fillRect(x0+teamW*2+scoreW-chip,y,chip,bh);
 c.fillStyle='#ffffff';c.font=font(17);c.fillText(home,x0+chip+gap,y+bh/2+k);
 c.textAlign='right';c.fillText(away,x0+teamW*2+scoreW-chip-gap,y+bh/2+k);
 c.textAlign='center';c.font=font(18,900);c.fillStyle='#ffffff';c.fillRect(x0+teamW,y,scoreW,bh);c.fillStyle='#0d1b22';c.fillText(score,x0+teamW+scoreW/2,y+bh/2+k);
 c.font=font(15,700);c.fillStyle='#0d1b22';c.fillText(clock,x0+teamW*2+scoreW+clockW/2,y+bh/2+k);
 if(s.exhibition){c.textAlign='left';c.font=font(11,800);const t='EXHIBITION',ew=c.measureText(t).width+gap*2;c.fillStyle='rgba(10,20,28,.78)';c.fillRect(x0,y+bh,ew,Math.round(18*k));c.fillStyle='#ffd23f';c.fillText(t,x0+gap,y+bh+Math.round(9*k)+k);}
 // The wordmark, top right (white letters with a soft shadow so it reads on grass and on the stands).
 const lh=Math.round(40*k),lw=lh*MLS_GO_ASPECT;// Dec 11 2026: the MLS GO mark (was the Drip FC wordmark)
 if(logo){c.save();c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=4*k;c.drawImage(logo,w-pad-lw,y,lw,lh);c.restore();}
 else{c.textAlign='right';c.font=`italic 900 ${Math.round(20*k)}px system-ui,sans-serif`;c.fillStyle='rgba(255,255,255,.9)';c.fillText('MLS GO',w-pad,y+bh/2);}
}

// Nov 30 2026 (LIVE-MATCH-COST-NOV30.md, owner: "it seems to slow down with the screen to show the live play and replay"):
//  - watching only (feedwatch): a picture renders only while the screen covers FEED_WATCH_COVER of the view or the player stands
//    still / sits in the bowl; passing by, the last picture holds FEED_HOLD_S, then the still card; nothing renders and the matches
//    pose nothing for the feed camera. Phones: 12 fps watching still, 8 moving, 6 at heat tier 2+ (desktop keeps its rates).
//    A due picture waits one frame when this frame refreshes the shadow map (`busy`, islandHeat.shadowDue: every-2nd cadence).
//  - the TV picture only (feedlite): the render hides every unculled mesh (island-wide batches have no bounds, so they were all
//    drawn into the feed) and every bounded mesh outside the bowl, except what is tagged `userData.feedKeep` (the live-match batch).
//    The pitch, ball, players (far body: broadcastView.draw), goals and stands stay. The list is rescanned every LITE_SCAN_MS.
//  - the island look's post passes: the feed renders into its own target, so the look's render hook takes the plain path (no
//    composite, ink or smoother pass, no resize of the look's screen-sized targets); tests/live-match-cost.cjs keeps it that way.
// The goal replay is drawn by the field itself (goalReplay.ts through fieldRuntime), so the replay on the screen gets all of this too.
const BOWL=new T.Box3(new T.Vector3(STADIUM.x-STADIUM.bowlW/2-4,STADIUM_BASE-6,STADIUM.z-STADIUM.bowlL/2-4),new T.Vector3(STADIUM.x+STADIUM.bowlW/2+4,STADIUM_BASE+48,STADIUM.z+STADIUM.bowlL/2+4));
const LITE_SCAN_MS=4000,LITE_ISLAND_R=220;
/** Should the feed hide this renderable (feedlite)? Unculled = no bounds (island-wide batches, effects): hidden unless kept; bounded:
 *  hidden when its world bounds miss the bowl. */
const liteSphere=new T.Sphere();
export function feedLiteHides(o:T.Object3D):boolean{
 const r=o as T.Mesh;if(!(r.isMesh||(o as T.Line).isLine||(o as T.Points).isPoints||(o as T.Sprite).isSprite))return false;
 for(let p:T.Object3D|null=o;p;p=p.parent)if(p.userData.feedKeep)return false;
 if(!o.frustumCulled)return true;
 // instanced / skinned / batched meshes carry their own bounds (three culls with them; null until first culled: keep it)
 const own=(o as T.Object3D&{boundingSphere?:T.Sphere|null}).boundingSphere;
 let local:T.Sphere|null=null;
 if(own!==undefined)local=own;else{const g=r.geometry as T.BufferGeometry|undefined;if(!g)return false;if(!g.boundingSphere)g.computeBoundingSphere();local=g.boundingSphere;}
 if(!local||!Number.isFinite(local.radius))return false;
 liteSphere.copy(local).applyMatrix4(o.matrixWorld);
 // island-wide meshes (ground skirts, interior grass, catenary: bounds far bigger than the bowl) are not part of a TV picture
 if(liteSphere.radius>LITE_ISLAND_R)return true;
 return !liteSphere.intersectsBox(BOWL);
}
export function createStadiumFeed(parent:T.Object3D,o:{phone:boolean;colours?:{home:string;away:string}}){
 const colours=o.colours??{home:'#d6453d',away:'#2f6fb5'};
 let mesh:T.Mesh|null=null,cardMat:T.MeshBasicMaterial|null=null,feedMat:T.MeshBasicMaterial|null=null,cardTex:T.CanvasTexture|null=null;
 let target:T.WebGLRenderTarget|null=null,cam:T.PerspectiveCamera|null=null,warm:'cold'|'warming'|'ready'='cold',last=-Infinity,mode:FeedMode='off',showing:'card'|'feed'|'none'='none';
 let overlay:HTMLCanvasElement|null=null,overlayTex:T.CanvasTexture|null=null,overlayShown='',logo:HTMLImageElement|null=null,logoReady=false,rendered=-Infinity;
 const lag=lagOn('feed'),lagFps=lag&&lagOn('feedfps');/* the 8 / 6 / 6 fps diet: its own switch (a visible change while watching) */let size:FeedTargetSize='full',camSpeed=0;const buf=new T.Vector2();
 // lag_feed prewarm: the programs the feed (and the first sight of the match) will need, compiled a chunk per frame (<= FEED_WARM_MS)
 // into a 1 × 1 target with the main pass's keys, and the bowl's textures uploaded one per frame; the back face's own material too.
 let warm2:'cold'|'list'|'done'='cold',warmList:T.Object3D[]=[],warmAt=0,warmRT:T.WebGLRenderTarget|null=null,warmProxy:T.Mesh|null=null;
 const texSeen=new Set<T.Texture>(),texQueue:T.Texture[]=[],uOverlay={value:null as T.Texture|null},chunk=new T.Object3D();let chunkItems:T.Object3D[]=[];
 chunk.traverse=(cb:(o:T.Object3D)=>void)=>{for(const o of chunkItems)cb(o);};chunk.traverseVisible=()=>{};// one light scan per frame (targetScene), only this chunk's materials
 function makeFeedMat(map:T.Texture){
  const m=new T.MeshBasicMaterial({map,toneMapped:!lag});
  m.onBeforeCompile=sh=>{sh.uniforms.uOverlay=uOverlay;
   if(lag)sh.fragmentShader=FEED_DECODE+'\n'+sh.fragmentShader.replace('#include <map_fragment>','#ifdef USE_MAP\n vec4 sampledDiffuseColor=texture2D(map,vMapUv);sampledDiffuseColor.rgb=feedDecode(sampledDiffuseColor.rgb);diffuseColor*=sampledDiffuseColor;\n#endif');
   sh.fragmentShader='uniform sampler2D uOverlay;\n'+sh.fragmentShader.replace('#include <tonemapping_fragment>',`#include <tonemapping_fragment>
 vec4 feedOv=texture2D(uOverlay,vMapUv);gl_FragColor.rgb=mix(gl_FragColor.rgb,feedOv.rgb,feedOv.a);`);};
  m.customProgramCacheKey=()=>lag?'stadium-feed-overlay-srgb':'stadium-feed-overlay';
  return m;
 }
 /** arrive (Dec 5 2026, DARK `&lag_stadpre=1`): the prewarm's list (every renderable the feed keeps) found by a sliced walk of the scene
  *  (a few ms per call: stadiumSit.pre ahead of need, or prewarm itself) instead of one whole-scene traverse in the first prewarm frame
  *  (79 ms at 4x CPU on the Pixel profile). Same members (order differs: warm order only). true = the list is complete. */
 let preWalk:T.Object3D[]|null=null,listDone=false;
 function listStep(scene:T.Scene,ms:number):boolean{
  if(listDone)return true;if(!preWalk){preWalk=[scene];warmList=[];}const t0=performance.now();
  while(preWalk.length){for(let n=0;n<256&&preWalk.length;n++){const o=preWalk.pop()!;const ch=o.children;for(let i=0;i<ch.length;i++)preWalk.push(ch[i]);
    if(((o as T.Mesh).isMesh||(o as T.Points).isPoints||(o as T.Line).isLine||(o as T.Sprite).isSprite)&&!feedLiteHides(o))warmList.push(o);}
   if(preWalk.length&&performance.now()-t0>=ms)return false;}
  preWalk=null;listDone=true;return true;
 }
 function prewarm(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
  if(warm2==='done')return;
  if(warm2==='cold'){if(preWalk||lagOn('stadpre')){if(!listStep(scene,FEED_LIST_SLICE_MS))return;}else{warmList=[];scene.traverse(o=>{if(((o as T.Mesh).isMesh||(o as T.Points).isPoints||(o as T.Line).isLine||(o as T.Sprite).isSprite)&&!feedLiteHides(o))warmList.push(o);});}warm2='list';warmAt=0;
   warmRT=new T.WebGLRenderTarget(1,1,{depthBuffer:true,colorSpace:T.SRGBColorSpace});warmRT.texture.internalFormat='RGBA8';(warmRT as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;
   if(!feedMat){const ph=new T.Texture();ph.colorSpace=T.SRGBColorSpace;feedMat=makeFeedMat(ph);}
   if(mesh){warmProxy=new T.Mesh(mesh.geometry,feedMat);warmProxy.matrixAutoUpdate=false;warmProxy.matrixWorld.copy(mesh.matrixWorld);warmList.push(warmProxy);}
   stats.warmList=warmList.length;return;}
  const t0=performance.now(),prev=renderer.getRenderTarget();chunkItems=[];
  try{renderer.setRenderTarget(warmRT);
   // small chunks (one light scan each), re-checking the clock after each: a frame stops as soon as it has spent its budget
   while(warmAt<warmList.length&&performance.now()-t0<FEED_WARM_MS*.6){chunkItems=warmList.slice(warmAt,warmAt+6);warmAt+=chunkItems.length;
    for(const o of chunkItems){const ms=(o as T.Mesh).material;for(const m of (Array.isArray(ms)?ms:ms?[ms]:[]) as T.Material[])for(const v of Object.values(m))if(v&&(v as T.Texture).isTexture&&!texSeen.has(v as T.Texture)){texSeen.add(v as T.Texture);texQueue.push(v as T.Texture);}}
    renderer.compile(chunk,camera,scene);stats.warmed+=chunkItems.length;}
   if(texQueue.length&&performance.now()-t0<FEED_WARM_MS){const t=texQueue.shift()!;try{renderer.initTexture(t);stats.warmTex++;}catch{}}
  }catch{warmAt=warmList.length;}finally{renderer.setRenderTarget(prev);chunkItems=[];}
  if(warmAt>=warmList.length&&!texQueue.length){warm2='done';warmRT?.dispose();warmRT=null;warmList=[];warmProxy=null;texSeen.clear();}
 }
 const frustum=new T.Frustum(),feedFrustum=new T.Frustum(),pv=new T.Matrix4(),boxes=FEED_FACES.map(f=>new T.Box3(new T.Vector3(BACK_FACE.x-BACK_FACE.w/2,BACK_FACE.y-BACK_FACE.h/2,f.z-.05),new T.Vector3(BACK_FACE.x+BACK_FACE.w/2,BACK_FACE.y+BACK_FACE.h/2,f.z+.05)));
 const shot={x:0,y:0,z:0},aim={x:0,y:0,z:0},hidden:T.Object3D[]=[];
 // The damped camera state (per axis: value + velocity).
 const P={x:{x:0,v:0},y:{x:0,v:0},z:{x:0,v:0}},A={x:{x:0,v:0},y:{x:0,v:0},z:{x:0,v:0}},Fv={x:20,v:0};
 const stats={renders:0,skippedHidden:0,overlayDraws:0,snaps:0,held:0,waited:0,lite:0,cover:0,watch:'none' as FeedWatch,lag,size:'full' as FeedTargetSize,px:0,freed:0,resized:0,warmList:0,warmed:0,warmTex:0};
 // Watching state: the camera's speed (m/s) and how long it has been still; the lite hide list and when it was scanned.
 const lastCam=new T.Vector3(NaN,NaN,NaN),faceCorners=FEED_FACES.map(f=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>new T.Vector3(BACK_FACE.x+u*BACK_FACE.w/2,BACK_FACE.y+v*BACK_FACE.h/2,f.z)));let stillFor=0,lastMs2=NaN,liteAt=-Infinity,liteKids=-1;const lite:T.Object3D[]=[];
 const faceOn=FEED_FACES.map(()=>false);let twin:T.Mesh|null=null,scoreHide:T.Object3D|null=null;/* night-n4: which faces are in view this frame; the north face (a child of the plane) */
 function scanLite(scene:T.Scene,nowMs:number){
  if(nowMs-liteAt<LITE_SCAN_MS&&scene.children.length===liteKids)return;liteAt=nowMs;liteKids=scene.children.length;lite.length=0;
  scene.traverseVisible(o=>{if(feedLiteHides(o))lite.push(o);});
 }
 /** Debug / measuring: force the still card even while the feed could run (window.__fi2.stadiumSit.broadcast.forceCard). */
 const debug={forceCard:false};
 function build(){
  const canvas=document.createElement('canvas');canvas.width=FEED_SIZE.w;canvas.height=FEED_SIZE.h;
  cardTex=new T.CanvasTexture(canvas);cardTex.colorSpace=T.SRGBColorSpace;cardTex.generateMipmaps=false;cardTex.minFilter=T.LinearFilter;
  const paint=(img:HTMLImageElement|null)=>{const c=canvas.getContext?.('2d');if(!c)return;
   drawGateSign(c,FEED_SIZE.w,FEED_SIZE.h,img,'#0d1b22');
   c.fillStyle='#19b5a5';c.fillRect(0,0,FEED_SIZE.w,5);c.fillRect(0,FEED_SIZE.h-5,FEED_SIZE.w,5);
   cardTex!.needsUpdate=true;};
  paint(null);
  if(typeof Image!=='undefined'){const img=new Image();img.decoding='async';img.onload=()=>{logoReady=true;overlayShown='';};img.src=MLS_GO_ART;logo=img;
   const band=new Image();band.decoding='async';band.onload=()=>{if(cardTex)paint(band);};band.src=MLS_GO_BAND.url;}
  cardMat=new T.MeshBasicMaterial({map:cardTex,toneMapped:false});
  mesh=new T.Mesh(new T.PlaneGeometry(BACK_FACE.w,BACK_FACE.h),cardMat);mesh.name='stadium-screen-back';
  mesh.position.set(BACK_FACE.x,BACK_FACE.y,FEED_FACES[0].z);mesh.visible=false;mesh.castShadow=mesh.receiveShadow=false;mesh.matrixAutoUpdate=false;
  // night-n4: the south face turned to look north at the pitch, its north twin a child turned back (shared geometry + material swap in
  // show(): one picture on both, rotations only: the text reads left to right on both)
  if(STADIUM2){mesh.rotation.y=Math.PI;twin=new T.Mesh(mesh.geometry,cardMat);twin.name='stadium-screen-north';twin.position.set(0,0,FEED_FACES[0].z-FEED_FACES[1].z);twin.rotation.y=Math.PI;twin.castShadow=twin.receiveShadow=false;twin.matrixAutoUpdate=false;twin.updateMatrix();mesh.add(twin);}
  mesh.updateMatrix();
  parent.add(mesh);
 }
 function show(what:'card'|'feed'|'none'){
  if(what===showing)return;showing=what;if(!mesh)return;
  mesh.visible=STADIUM2?what==='feed'/* night-n4: no still card on the inward faces: the score / sponsor shows */:what!=='none';if(what==='feed'&&feedMat)mesh.material=feedMat;else if(cardMat)mesh.material=cardMat;if(twin)twin.material=mesh.material;
 }
 function ensureTarget(renderer:T.WebGLRenderer,scene:T.Scene){
  if(target)return;
  const spec=feedSpec(o.phone,0),dim:{w:number;h:number}=lag?feedTargets(o.phone)[size]:spec;
  target=new T.WebGLRenderTarget(dim.w,dim.h,{depthBuffer:true,stencilBuffer:false,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,samples:spec.samples,...(lag?{colorSpace:T.SRGBColorSpace}:{})});
  if(lag){target.texture.internalFormat='RGBA8';(target as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;}// lag_feed (a): the main pass's program keys
  overlay=document.createElement('canvas');overlay.width=spec.w;overlay.height=spec.h;
  overlayTex=new T.CanvasTexture(overlay);overlayTex.colorSpace=T.SRGBColorSpace;overlayTex.generateMipmaps=false;overlayTex.minFilter=T.LinearFilter;
  // Tone mapping happens when the feed is drawn into the frame (the target holds the linear picture), so it matches the view; the
  // overlay mixes in after it (graphics keep their own colours), on the same uv as the picture.
  if(feedMat)feedMat.map=target.texture;else feedMat=makeFeedMat(target.texture);// lag_feed: the prewarmed material (same program)
  uOverlay.value=overlayTex;
  cam=new T.PerspectiveCamera(20,spec.w/spec.h,1,FEED_FAR);cam.userData.broadcastFeed=true;// sponsor "seen" counts skip it (surfaces.ts)
  warm='warming';
  const r=renderer as T.WebGLRenderer&{compileAsync?:(s:T.Object3D,c:T.Camera)=>Promise<unknown>};
  if(typeof r.compileAsync!=='function'){warm='ready';return;}
  const prev=renderer.getRenderTarget();
  try{renderer.setRenderTarget(target);const p=r.compileAsync(scene,cam);renderer.setRenderTarget(prev);p.then(()=>{warm='ready';},()=>{warm='ready';});}
  catch{renderer.setRenderTarget(prev);warm='ready';}
 }
 function drawOverlayIfChanged(s:ScreenScore|null){
  if(!overlay||!overlayTex||!s)return;const key=overlayKey(s)+(logoReady?'|L':'');if(key===overlayShown)return;overlayShown=key;
  const c=overlay.getContext?.('2d');if(!c)return;drawOverlay(c,overlay.width,overlay.height,s,colours,logoReady?logo:null);overlayTex.needsUpdate=true;stats.overlayDraws++;
 }
 /** Move the broadcast camera towards this ball's shot (damped); snaps only on the first render or after a long gap. */
 function aimCamera(bx:number,bz:number,nowMs:number){
  broadcastShot(bx,bz,shot,aim);
  const gap=(nowMs-rendered)/1000;rendered=nowMs;
  if(!(gap<2)){P.x.x=shot.x;P.y.x=shot.y;P.z.x=shot.z;A.x.x=aim.x;A.y.x=aim.y;A.z.x=aim.z;P.x.v=P.y.v=P.z.v=A.x.v=A.y.v=A.z.v=0;
   Fv.x=broadcastFov(Math.hypot(aim.x-shot.x,aim.y-shot.y,aim.z-shot.z));Fv.v=0;stats.snaps++;}
  else{const dt=Math.min(.5,gap),B=BROADCAST;
   smoothDamp(P.x,shot.x,B.smoothPos,dt);smoothDamp(P.y,shot.y,B.smoothPos,dt);smoothDamp(P.z,shot.z,B.smoothPos,dt);
   smoothDamp(A.x,aim.x,B.smoothLook,dt);smoothDamp(A.y,aim.y,B.smoothLook,dt);smoothDamp(A.z,aim.z,B.smoothLook,dt);
   smoothDamp(Fv,broadcastFov(Math.hypot(A.x.x-P.x.x,A.y.x-P.y.x,A.z.x-P.z.x)),B.smoothFov,dt);}
  cam!.position.set(P.x.x,P.y.x,P.z.x);cam!.lookAt(A.x.x,A.y.x,A.z.x);
  if(Math.abs(cam!.fov-Fv.x)>.01){cam!.fov=Fv.x;cam!.updateProjectionMatrix();}
  cam!.updateMatrixWorld();feedFrustum.setFromProjectionMatrix(pv.multiplyMatrices(cam!.projectionMatrix,cam!.matrixWorldInverse));
 }
 /** lag_feed (d): the target's size for this picture, changed right before a render (no blank frame). */
 function fit(want:FeedTargetSize){if(want===size||!target)return;size=want;stats.size=size;stats.resized++;const t=feedTargets(o.phone)[size];target.setSize(t.w,t.h);}
 /** lag_feed (e): the player left the card radius: free the target (and with it the picture), the feed material and the overlay. */
 function release(){
  if(mesh&&mesh.material===feedMat&&cardMat){mesh.material=cardMat;if(twin)twin.material=cardMat;}
  feedMat?.dispose();overlayTex?.dispose();target?.dispose();feedMat=null;overlayTex=null;overlay=null;target=null;cam=null;warm='cold';
  warmRT?.dispose();warmRT=null;warm2='cold';warmList=[];preWalk=null;listDone=false;warmProxy=null;texSeen.clear();texQueue.length=0;uOverlay.value=null;
  if(showing==='feed')showing='card';last=-Infinity;rendered=-Infinity;overlayShown='';lite.length=0;liteAt=-Infinity;stats.freed++;
 }
 /** One frame of the feed (the body of update(); night-n4 wraps it to keep the score plane under the picture hidden). */
 function step(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,nowMs:number,dc:number,ball:{x:number;z:number}|null,tier:number,hide:readonly (T.Object3D|null|undefined)[],score:ScreenScore|null,seated:boolean,busy:(()=>boolean)|undefined,grounded:boolean){
   // the camera's speed (watching = standing still or seated), measured every frame the feed is near
   camera.updateMatrixWorld();const cx=camera.matrixWorld.elements[12],cy=camera.matrixWorld.elements[13],cz=camera.matrixWorld.elements[14];
   const dts=Number.isFinite(lastMs2)?Math.min(.5,Math.max(0,(nowMs-lastMs2)/1000)):0;lastMs2=nowMs;
   if(dts>0){const sp=Math.hypot(cx-lastCam.x,cy-lastCam.y,cz-lastCam.z)/dts;stillFor=Number.isFinite(sp)&&sp<FEED_STILL.speed?stillFor+dts:0;camSpeed=Number.isFinite(sp)?sp:0;}lastCam.set(cx,cy,cz);
   mode=debug.forceCard&&ball?(dc<CARD_RADIUS?'card':'off'):feedMode({dc,live:!!ball,tier});
   broadcastView.frustum=null;// set again below only while the feed renders (fieldRuntime then draws what the feed camera sees)
   if(mode==='off'){show('none');if(lag&&target)release();return false;}
   if(STADIUM2)scoreHide=hide.find(h=>h?.name==='stadium-score-screen')??null;
   if(!mesh)build();
   const still=stillFor>=FEED_STILL.seconds,footing=feedFooting(grounded,still);// lag_feed: hovering still = on foot
   if(lag&&ball&&footing&&camSpeed<=FEED_RUN_SPEED&&dc<FEED_RADIUS+FEED_WARM_AHEAD&&tier<LOWEST_TIER)prewarm(renderer,scene,camera);/* on foot only: zero cost in flight */// lag_feed: programs + textures a few per frame before the first picture
   if(mode==='card'){show('card');return false;}
   // Feed mode: the back face must face the camera (the camera south of it) and be inside the frustum.
   camera.updateMatrixWorld();
   pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(pv);let inView=false;
   for(let i=0;i<FEED_FACES.length;i++){const f=FEED_FACES[i];faceOn[i]=(camera.position.z-f.z)*f.nz>0&&frustum.intersectsBox(boxes[i]);inView||=faceOn[i];}/* night-n4: either face, in front of it */
   if(!inView){stats.skippedHidden++;stats.watch='none';return false;}
   // Watching (feedwatch): the screen's share of the view, standing still, or seated; otherwise hold the last picture, then the card.
   const watching=liveMatchTrim('feedwatch');
   let cv=0;for(let i=0;i<FEED_FACES.length;i++)if(faceOn[i])cv=Math.max(cv,screenCover(faceCorners[i],pv));stats.cover=Math.round(cv*1000)/1000;
   stats.watch=watching?(lag?feedLagWatch:feedWatch)({cover:stats.cover,still:stillFor>=FEED_STILL.seconds,seated}):'still';
   // lag_feed: no picture while airborne / on a ride / faster than walking (hold, then the card); the FIRST picture also needs the
   // player standing still (or seated) on foot with the prewarm done, so flying or running past never starts the feed (SMOOTH-15-FLIGHT).
   if(lag&&watching&&stats.watch!=='none'&&(!feedMayRun(footing,camSpeed,seated)||!target&&!feedMayStart({grounded:footing,still,seated,warmed:warm2==='done'})))stats.watch='none';
   if(stats.watch==='none'){stats.held++;show(last>-Infinity&&nowMs-last<FEED_HOLD_S*1000?'feed':'card');return false;}
   ensureTarget(renderer,scene);
   if(warm!=='ready'){show('card');return false;}
   if(rendered>-Infinity)broadcastView.frustum=feedFrustum;// next frame's matches pose and draw for the feed camera too
   const every=o.phone&&watching?1000/(lagFps?feedLagFps:feedPhoneFps)(stats.watch,tier):lagFps&&!o.phone?1000/FEED_SPECS.desktop.hotFps/* desktop's diet: 15 fps */:feedInterval(o.phone,tier);
   let want=size;if(lag){renderer.getDrawingBufferSize(buf);stats.px=Math.round(feedPixelHeight(stats.cover,buf.x,buf.y));want=seated?'full':feedTargetSize(size,stats.px,o.phone);}
   if(!feedDue(mode,inView,nowMs,last,every)){show(last>-Infinity?'feed':'card');return false;}
   // never on a shadow-map frame when the map refreshes every 2nd frame (a one-frame wait, unless already half an interval late)
   if(watching&&busy?.()&&nowMs-last<every*1.5){stats.waited++;show(last>-Infinity?'feed':'card');return false;}
   last=nowMs-last<every*1.5?last+every:nowMs;/* keep the cadence (no drift from the early-frame slack) */aimCamera(ball!.x,ball!.z,nowMs);drawOverlayIfChanged(score);
   hidden.length=0;for(const h of hide)if(h&&h.visible){h.visible=false;hidden.push(h);}
   if(liveMatchTrim('feedlite')){scanLite(scene,nowMs);for(const h of lite)if(h.visible){h.visible=false;hidden.push(h);}stats.lite=hidden.length;}
   if(mesh!.visible){mesh!.visible=false;hidden.push(mesh!);}// never inside its own picture
   const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate;
   try{renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;// this frame's shadow map, no shadow pass
    broadcastView.draw?.(true);// the live match: far bodies only, incl. the players only this camera sees
    fit(want);// lag_feed (d): resized right before it is drawn
    renderer.setRenderTarget(target);noBlockSoft(renderer,()=>renderer.render(scene,cam!));/* noblock2: a feed frame skips a pending program (the next one has it) */stats.renders++;}
   finally{broadcastView.draw?.(false);renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=needs;for(const h of hidden)h.visible=true;hidden.length=0;}
   showing='none';show('feed');
   return true;
 }
 return {
  stats,debug,
  get mode(){return mode;},get showing(){return showing;},get mesh(){return mesh;},get target(){return target;},get camera(){return cam;},get overlay(){return overlay;},
  /** Each frame from stadiumSit, right before the main render. dc = the player's distance from the stadium centre; ball = the
   *  live match's ball (null = no match); hide = what must not appear in the feed (the crowd, the flags, the front score screen);
   *  score = the front screen's score (stadiumScreen.ts) for the overlay. */
  /** stadpre (DARK): one slice of the prewarm list walk ahead of need (true = complete). */
  preList(scene:T.Scene){return warm2!=='cold'||listStep(scene,FEED_LIST_SLICE_MS);},
  update(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,nowMs:number,dc:number,ball:{x:number;z:number}|null,tier:number,hide:readonly (T.Object3D|null|undefined)[],score:ScreenScore|null=null,seated=false,busy?:()=>boolean,grounded=true){
   const r=step(renderer,scene,camera,nowMs,dc,ball,tier,hide,score,seated,busy,grounded);
   if(STADIUM2&&scoreHide&&showing==='feed'&&mesh?.visible)scoreHide.visible=false;/* night-n4: the score plane sits under the picture on the same faces: never both */
   return r;},
  dispose(){
   broadcastView.frustum=null;
   if(mesh){mesh.removeFromParent();mesh.geometry.dispose();}
   cardMat?.dispose();feedMat?.dispose();cardTex?.dispose();overlayTex?.dispose();target?.dispose();
   lite.length=0;liteAt=-Infinity;mesh=null;cardMat=feedMat=null;cardTex=overlayTex=null;overlay=null;target=null;cam=null;warm='cold';showing='none';last=-Infinity;rendered=-Infinity;overlayShown='';
  },
 };
}
export type StadiumFeed=ReturnType<typeof createStadiumFeed>;
