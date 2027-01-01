// THE WORLD GLOBE (plaza-globe, Dec 12 2026; DARK `lag_stadium2`, a lazy chunk the stadium's shop hook loads on the way west):
// a stadium-tall turning globe on the north plaza that shows where Futbol Island is played (aggregate places only: globeData.ts).
// Our own design in the island's comic palette: a dark ocean with bright flat continents, two bold FUTBOL ISLAND wordmark bands and
// three thin ticker bands of gold pills carrying the live totals, sparkling points where players are (count-sized), glowing arcs
// flying between places and a few looping high over the top, a soft rim light; the plinth, pool, hedge ring (polish2-P3: no stand or meridian: the sphere floats) arc and
// kiosk bodies are baked with the plaza (landscapeBuild.ts). COST (the owner's budget): 4 draws (sphere, points + arcs, the plinth's
// scrolling rim band, the kiosk screens), 2 new programs (the sphere, the points + arcs; the band / screens reuse a linked island
// material), ONE 1024 x 512 canvas texture (continents / wordmark / tickers in the R / G / B channels of its top half, the rim band
// and the kiosk cards in its bottom half), ~7.3k triangles; programs compiled off the first frame (compileAsync) before it is shown;
// per frame only while within range (a few uniforms + two rotations); beyond FAR nothing is drawn or updated.
// round4-Q6 (owner Dec 13: "more like a hologram. see through. add a base ... projecting up the globe"; "a lighter blue and more neon
// green for the land so it feels like it's glowing"; "the water below the globe needs to feel like it's water and slightly moving"): the
// sphere is a HOLOGRAM in its own program: one front-face pass, alpha-over (readable on a day sky), a faint light-blue ocean shell, neon
// lime land, the FAR side's continents traced through it analytically (the view ray's exit point: one more texture read, no second pass,
// no back faces: <= 1 layer over the sphere), a faint 15-degree grid, slow upward scan lines, a fresnel rim, a <= 2 % flicker under 1 Hz;
// the band + pills on a darker translucent backing. The projector's light cone and the light on the water are two more parts of the
// points / arcs batch (same draw, same program); the pool's water is the Lily Pond's own material instance (pondWater.ts: +0 programs,
// textures, materials) on a ring round the baked projector (+1 draw: 5 near).
import * as T from 'three';
import {globePlace,GLOBE_PROJECTOR,GLOBE_RULES,type GlobeStatId} from './placement';
import {cleanSnapshot,statParts,GLOBE_SAMPLE,globeSampleAllowed,type GlobeSnapshot} from './globeData';
import {paintGlobeAtlas,atlasCheck,ATLAS_CHECK} from './atlasPaint';
import {globePanel} from './globePanelState';
import {globeFetchDue,globeRefresher,sameGlobeNumbers} from './globeRefresh';
import {globeViewState,globeFadeTarget,globeFadeStep,globeDistFade,globeDistStep,globeFarLink,globeFull,GLOBE_FAR_LOW,type GlobeViewState} from './globeView';
import {linkedTexturedMaterial,STORE_LEVEL,type StoreFrontsUpdate} from '../storeFronts';
import {shopNightColor} from '../nightOutside';
import {boxSpan,createPlaceOutlines,type OutlineTarget,type PlaceOutlines} from '../outline';
import {STADIUM_NIGHT} from '../../stadiumNight';import {nightLightOn} from '../../../graphics/nightLight';
import {COMIC_DUSK} from '../../../graphics/machineNightGlow';

export const GLOBE_FOCUS_KEY='s2globe';
/** round4-Q8: a kiosk's outline target (outline.ts): its body (landscapeBuild.ts: 1.8 x 2.9 x 0.5 on the ground, turned yaw) + the screen proud of it */
export const globeKioskTarget=(k:{x:number;z:number;yaw:number},i:number,y:number):OutlineTarget=>({id:'globe-kiosk#'+i,x:k.x,y,z:k.z,rotY:k.yaw,parts:[boxSpan(-.9,.9,0,2.9,-.25,.3)]});
/** draw ranges (m from the camera): everything / the sphere alone (a far stand-in) / nothing */
export const GLOBE_RANGE={near:150,far:520,reach:3.4,turnS:75,rimTurnS:260,/** GLOBE-1: a remount reuses the last answer for this long (ms; globeRefresh.ts GLOBE_REFRESH.minGapMs) */refreshMs:60_000} as const;
/** polish2-P3: the floating sphere's gentle bob (m up / down, period s) */
export const GLOBE_BOB={m:.25,s:10} as const;
export const GLOBE_ATLAS={w:1024,h:512,card:{y:320,h:192,w:204}} as const;
/** sphere bands: [centre v, half height, kind (0 wordmark, 1..3 ticker strip), repeats round, scroll direction] */
/*  polish2-P3 (owner: "a globe almost covered in huge wordmark lettering"): THREE wordmark bands 0.15 tall (were two at 0.10: letters 1.5 x)
    with the three ticker strips between them 0.068 tall (were 0.044): far less plain ocean; the shader's band calls are generated from this */
/*  ROUND3-R3 (owner Dec 12, close view: "remove the futbol island text on top and bottom. only keep the middle one so we can see more of
    the land for the countries"): ONE wordmark band round the equator (as tall as before), one thin pill row hugging it above and one
    below; the upper / lower wordmark bands and the pole-side pill row are gone, so the continents carry the picture */
export const BANDS:readonly (readonly [number,number,number,number,number])[]=[[.611,.034,1,2,1],[.5,.075,0,2,1],[.389,.034,2,2,-1]];
/** polish2-P3 (owner: "the effects to show where the players are coming from"): every arc flies FROM a players' place TO the island's
 *  marker, a small bright island with a star in open ocean (mid-Atlantic, between the Americas and Europe / Africa, where most arcs are
 *  short and stay on the visible face together); it pulses as arcs land */
export const GLOBE_ISLAND={lat:22,lon:-38} as const;
/* round4-Q6 hologram: ocean = a light-blue shell (was #10304d dark), land = neon lime (the MLS GO green, brighter; was #5ee39a), rim cyan */
const C={ocean:'#8fdcff',land:'#5cff3b',grid:'#c9f6ff',beam:'#a8ffd8',bandBg:'#0c1c2c',cream:'#fff6df',gold:'#ffd451',ink:'#16302a',rim:'#7fe0ff',point:'#ffe9a0',arc:'#9dffc8',loop:'#ffd451',kiosk:'#244d49'} as const;
const SEG={w:56,h:36,arc:32} as const;
/** round4-Q6: the pool's moving water (the Lily Pond's material) sits this far over the baked pool floor (GLOBE_RULES.waterY) */
const WATER_UP=.05;
/** the Lily Pond's water material's cache key (pondWater.ts createPondWaterMaterial): the instance is shared, never copied */
const POND_KEY='park-pond-water-v4-clear';
/** at most 24 arcs at once (the owner's cost limit): 20 between places + 4 high loops, all in ONE buffer */
export const ARCS={pairs:20,loops:2} as const;/* polish2-merge (owner: "effects for players way thinner"): 2 high loops (were 4) */

export type GlobeMount=ReturnType<typeof mountGlobe>;
/** when the stats were last asked for (this page): a remount within GLOBE_RANGE.refreshMs reuses them; GLOBE-1: an open panel asks again
 *  at most once a minute (globeRefresh.ts) */
let lastFetch=-1e12;
export const globeRequests=()=>lastFetch;
export function mountGlobe(opts:{scene:T.Object3D;renderer:T.WebGLRenderer}){
 const {scene,renderer}=opts,G=globePlace(),A=GLOBE_ATLAS;
 const canvas=document.createElement('canvas');canvas.width=A.w;canvas.height=A.h;const g=canvas.getContext('2d')!;
 let map:T.CanvasTexture|null=null,sphereMat:T.ShaderMaterial|null=null,glowMat:T.ShaderMaterial|null=null,bandMat:T.Material|null=null;
 let group:T.Group|null=null,sphere:T.Mesh|null=null,glow:T.Mesh|null=null,rim:T.Mesh|null=null,screens:T.Mesh|null=null,water:T.Mesh|null=null,pond:{m:T.Material;rs:boolean}|null=null,pondTries=0;
 let step=0,fontWait=0,raf=0,gone=false,tries=0,timer:ReturnType<typeof setTimeout>|0=0,cam:T.Camera|null=null,shown=false,compiling=false;
 let data:GlobeSnapshot|null=null,painted:GlobeSnapshot|null=null,built:GlobeSnapshot|null=null,goEl:HTMLButtonElement|null=null,near:typeof G.kiosks[number]|null=null;
 let forceHide=false,bandNight=-1;const stats={draws:0,programs:2,tris:0,shownAt:0,compileMs:0,source:'' as ''|'live'|'saved'|'sample',water:false,uploads:0,mountedAt:performance.now(),firstUpload:0,dataUpload:0,shownMs:0,atlas:null as null|{land:number;word:number;rim:number;ok:boolean;retries?:number}};
 const font=(px:number)=>`800 ${px}px ${getComputedStyle(document.body).getPropertyValue('--font-body').trim()||'Arial'}, Arial, sans-serif`;
 const uni={uMap:{value:null as T.Texture|null},uTime:{value:0},uNight:{value:0},uDusk:{value:0},uFade:{value:0},uR:{value:G.r}};
 // ---- data: the live endpoint (CDN cached), else the bundled snapshot; repaint the tickers / cards + rebuild the points when it lands
 const load=async()=>{const have=globePanel.data();if(!globeFetchDue(performance.now(),lastFetch)){if(have){data=have;stats.source=globePanel.source()??'';}return;}lastFetch=performance.now();/* GLOBE-1: one ask per mount (a remount within a minute reuses it), answered or not; the browser keeps nothing (the CDN does, ~30 s) */for(const [url,from] of [['/api/globe','live'],['/globe/fallback.json','saved']] as const){try{const r=await fetch(url,{cache:'no-store'});if(!r.ok)continue;
   const s=cleanSnapshot(await r.json());if(s&&s.totals.days>0){data=s;stats.source=from;globePanel.setData(s,from);return;}}catch{/* next */}}
   /* polish2-P3: nothing real (a local build: the endpoint answers 503, the fallback is empty): the SAMPLE set, on a local host ONLY (the
      live site never shows it: there no data = no points and "…" in the pills) */
   if(globeSampleAllowed(location.hostname)){data=GLOBE_SAMPLE;stats.source='sample';globePanel.setData(GLOBE_SAMPLE,'sample');}};
 void load();
 /* GLOBE-1: while a kiosk's numbers panel is open, ask the live endpoint again at most once a minute (globeRefresh.ts); a failed ask keeps
    what is shown; unchanged numbers never repaint the atlas (only the panel's "Updated" line moves) */
 const refresh=async()=>{lastFetch=performance.now();try{const r=await fetch('/api/globe',{cache:'no-store'});if(!r.ok||gone)return;const s=cleanSnapshot(await r.json());if(!s||!s.totals.days||gone)return;
   if(!sameGlobeNumbers(s,data))data=s;stats.source='live';globePanel.setData(s,'live');}catch{/* keep what is shown */}};
 const refresher=globeRefresher({ask:()=>{if(document.visibilityState!=='hidden')void refresh();/* a hidden tab asks nothing */},now:()=>performance.now(),last:()=>lastFetch,set:(f,ms)=>setTimeout(f,ms),clear:h=>clearTimeout(h as ReturnType<typeof setTimeout>)});
 const unPanel=globePanel.subscribe(()=>{if(gone)return;if(globePanel.get())refresher.open();else refresher.close();});
 // ---- the atlas -----------------------------------------------------------------------------------------------------------------
 /* globe-ios (Dec 14, the owner's iPhone: a solid green ball + a blank band on first sight): WebKit drops this detached canvas's pixels
    seconds after a paint, so the atlas is ALWAYS painted whole (atlasPaint.ts) right before an upload (renderer.initTexture: the upload
    happens in the same task), checked first (atlasCheck on a 128 x 64 copy: one retry + one console line 'globe:atlas retry'), and
    re-painted + re-uploaded after a lost / restored WebGL context and when the page comes back from the background */
 const CARD:Record<GlobeStatId,[string,(s:GlobeSnapshot)=>number]>={players:['PLAYER VISITS',s=>s.totals.players],countries:['COUNTRIES',s=>s.totals.countries],
  games:['GAMES PLAYED',s=>s.totals.gamesPlayed],minutes:['MINUTES PLAYED',s=>s.totals.minutesPlayed],cards:['CARDS COLLECTED',s=>s.totals.cardsCollected]};
 function paintAll(){const t=data?.totals,st=(l:string,n:number|undefined)=>statParts(l,n).text;
  paintGlobeAtlas(g,{...A,font,island:GLOBE_ISLAND,colors:C,
   /* ROUND3-R3: two strips (the rows above / below the one wordmark band): the five totals the owner named, spread round the sphere */
   strips:[[st('COUNTRIES',t?.countries),st('PLAYER VISITS',t?.players),st('GAMES PLAYED',t?.gamesPlayed)],[st('MINUTES PLAYED',t?.minutesPlayed),st('CARDS COLLECTED',t?.cardsCollected)]],
   cards:G.kiosks.map(k=>{const [label,get]=CARD[k.stat],sp=statParts(label,data?get(data):null);return {label:sp.label,num:sp.num};})});}
 let probe:CanvasRenderingContext2D|null=null,retried=0;
 function checkAtlas(){if(!probe){const c=document.createElement('canvas');c.width=ATLAS_CHECK.sw;c.height=ATLAS_CHECK.sh;probe=c.getContext('2d',{willReadFrequently:true});}
  if(!probe)return {land:-1,word:-1,rim:-1,ok:true};probe.clearRect(0,0,ATLAS_CHECK.sw,ATLAS_CHECK.sh);probe.drawImage(canvas,0,0,A.w,A.h,0,0,ATLAS_CHECK.sw,ATLAS_CHECK.sh);
  return atlasCheck(probe.getImageData(0,0,ATLAS_CHECK.sw,ATLAS_CHECK.sh).data);}
 /** paint the whole atlas, check it (one retry), then (once the texture's colour space is set: step 2) upload it in this same task */
 function repaint(){painted=data;paintedFont=fontReady();paintAll();let r=checkAtlas();
  if(!r.ok){retried++;paintAll();const r2=checkAtlas();console.info('globe:atlas retry',JSON.stringify({first:r,then:r2}));r=r2;}
  stats.atlas=r;stats.atlas.retries=retried;stats.uploads++;if(!stats.firstUpload)stats.firstUpload=+(performance.now()-stats.mountedAt).toFixed(0);if(data&&!stats.dataUpload)stats.dataUpload=+(performance.now()-stats.mountedAt).toFixed(0);if(map){map.needsUpdate=true;if(bandMat)renderer.initTexture(map);}}
 /* perf-dec23: 'loadingdone' comes for ANY font of the page (a HUD weight, a room's face): only a paint made WITHOUT its own font is done
    again (each whole paint is a 130 ms+ stop on a slow phone, right at the stadium) */
 let paintedFont=true;const fontReady=()=>{try{const f=(document as Document&{fonts?:FontFaceSet}).fonts;return !f?.check||f.check(font(104),'FUTBOL ISLAND PLAYERS 0123456789');}catch{return false;}},fontOk=()=>paintedFont;
 let dirty=false,fontRedraws=0;const onRestore=()=>{dirty=true;},onFont=()=>{if(!fontOk()&&fontRedraws<2){fontRedraws++;dirty=true;}}/* a late web font: at most 2 redraws */,onVisible=()=>{if(document.visibilityState==='visible')dirty=true;};
 renderer.domElement.addEventListener('webglcontextrestored',onRestore);document.addEventListener('visibilitychange',onVisible);(document as Document&{fonts?:FontFaceSet}).fonts?.addEventListener?.('loadingdone',onFont);
 // ---- geometry ----------------------------------------------------------------------------------------------------------------------
 function screensGeo(){const K=A.card,parts:T.BufferGeometry[]=[];G.kiosks.forEach((k,i)=>{const q=new T.PlaneGeometry(1.62,1.52),uv=q.getAttribute('uv') as T.BufferAttribute;
   const u0=(i*K.w+3)/A.w,u1=((i+1)*K.w-3)/A.w,v1=1-(K.y+2)/A.h,v0=1-(K.y+K.h-2)/A.h;for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)?u1:u0,uv.getY(j)?v1:v0);
   q.applyMatrix4(new T.Matrix4().makeRotationY(k.yaw).setPosition(k.x+Math.sin(k.yaw)*.262,G.y+1.86,k.z+Math.cos(k.yaw)*.262));parts.push(q);});
  const m=mergeAll(parts);return m;}
 function rimGeo(){const h=.66,c=new T.CylinderGeometry(G.R+.02,G.R+.02,h,128,1,true),uv=c.getAttribute('uv') as T.BufferAttribute,n=Math.max(1,Math.round(2*Math.PI*G.R/(h*16)));
  for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*n,.375+uv.getY(j)*.125);return c;}
 /** round4-Q6: the pool's water: a ring from the projector's foot to the coping's lip (40 x 2 segments, 160 triangles) with the Lily Pond
  *  material's attributes: aEdge 1 (open water: no foam ring) easing to .7 at the lip; aSea (the sea's colour ramp by shore distance)
  *  pale lagoon by the projector, deep teal at the rim (darker at the rim, lighter in the middle); uv unused (the ripples are world xz) */
 function waterGeo(){const r0=GLOBE_PROJECTOR.r-.05,r1=G.R-1.5+.02,g=new T.RingGeometry(r0,r1,40,2);g.rotateX(-Math.PI/2);const pos=g.getAttribute('position'),n=pos.count,e=new Float32Array(n),sea=new Float32Array(n);
  for(let i=0;i<n;i++){const t=(Math.hypot(pos.getX(i),pos.getZ(i))-r0)/(r1-r0);e[i]=1-.3*Math.max(0,(t-.8)/.2);sea[i]=2+28*Math.min(1,Math.max(0,(t-.25)/.75))**1.3;}
  g.setAttribute('aEdge',new T.BufferAttribute(e,1));g.setAttribute('aSea',new T.BufferAttribute(sea,1));g.computeBoundingSphere();return g;}
 /** the Lily Pond's water material, as the island built it (shared: +0 programs / textures / materials). The scene is searched in slices
  *  of <= `ms` per frame (a walk of the whole island in one frame would be a hitch); true = the walk is over (found or not) */
 let pondStack:T.Object3D[]|null=null;
 function seekPond(ms:number){if(!pondStack)pondStack=[scene];const t0=performance.now();let k=0;
  while(pondStack.length){const o=pondStack.pop()!,m=(o as T.Mesh).material as T.Material|T.Material[]|undefined;
   if(m&&!Array.isArray(m)&&m.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey&&m.customProgramCacheKey()===POND_KEY){pond={m,rs:o.receiveShadow};pondStack.length=0;return true;}
   for(const c of o.children)pondStack.push(c);if(++k%64===0&&performance.now()-t0>ms)return false;}
  return true;}
 /** points + arcs: one batch of camera-facing quads / ribbons whose shape and motion live in the shader (glow program) */
 function glowGeo(s:GlobeSnapshot|null){const places=(s?.places??[]).slice(0,300),P:number[]=[],Q:number[]=[],W:number[]=[],idx:number[]=[];let v=0;
  places.length=Math.min(places.length,299);/* + the island's marker: <= 300 points */
  const rad=Math.PI/180,max=Math.max(1,...places.map(p=>p.n));let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const quad=(lon:number,lat:number,kind:number,sd:number,size:number,gain:number)=>{for(const [cx,cy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(lon*rad,lat*rad,0,0);Q.push(cx,cy,kind,sd);W.push(size,gain);}idx.push(v,v+1,v+2,v,v+2,v+3);v+=4;};
  /* the places: size + brightness by player count (aW), a twinkle and now and then a PING ripple (the shader picks which, by time and the
     count: GLOW_VS); polish2-P3: bigger, brighter (were .32 + .9k / .45 + .55k) */
  for(const p of places){const k=Math.sqrt(p.n/max);quad(p.lon,p.lat,0,rnd(),.22+.5*k,.6+.4*k);/* polish2-merge: core half the size (was .45 + 1.05k) */}
  if(places.length)quad(GLOBE_ISLAND.lon,GLOBE_ISLAND.lat,3,.5,.7,1);/* polish2-merge: a small marker (was 1.5) */
  /* the arcs: players coming TO the island. Origins spread round the sphere and weighted by count: the busiest place in each of 20
     longitude buckets of 18 degrees first, then the next busiest places anywhere; 4 high loops from the very busiest */
  if(places.length){const from:typeof places=[],used=new Set<number>();
   for(let b=0;b<ARCS.pairs;b++){let bi=-1;places.forEach((p,i)=>{if(used.has(i))return;const k=Math.floor((p.lon+180)/360*ARCS.pairs)%ARCS.pairs;if(k===b&&(bi<0||p.n>places[bi].n))bi=i;});if(bi>=0){used.add(bi);from.push(places[bi]);}}
   for(let i=0;i<places.length&&from.length<ARCS.pairs;i++)if(!used.has(i)){used.add(i);from.push(places[i]);}
   const I=GLOBE_ISLAND,arc=(a:{lat:number;lon:number},lift:number,kind:number)=>{const sd=rnd();for(let i=0;i<=SEG.arc;i++){const s=i/SEG.arc;for(const side of [-1,1]){P.push(a.lon*rad,a.lat*rad,I.lon*rad,I.lat*rad);Q.push(s,side,kind,sd);W.push(lift,1);}
     if(i<SEG.arc){const b0=v+i*2;idx.push(b0,b0+1,b0+3,b0,b0+3,b0+2);}}v+=(SEG.arc+1)*2;};
   for(const a of from){const d=Math.acos(Math.max(-1,Math.min(1,Math.sin(a.lat*rad)*Math.sin(I.lat*rad)+Math.cos(a.lat*rad)*Math.cos(I.lat*rad)*Math.cos((a.lon-I.lon)*rad))));if(d<.02)continue;arc(a,.08+.3*d/Math.PI,1);}
   for(let k=0;k<ARCS.loops&&k<places.length;k++)arc(places[k],.55+.25*rnd(),2);}
  /* round4-Q6: the projector's light, drawn with the points (same draw, same program), with or without data. Kind 4: the cone, 8 rows
     (16 triangles) from the lens (GLOBE_PROJECTOR) to 0.84 r under the centre (inside the sphere's silhouette: the sphere's depth trims
     it where it meets the globe); kind 5: the light on the water, from the projector's foot to the coping, 2 x 32 segments (128) */
  {const J=GLOBE_PROJECTOR,yb=J.top+J.collar-G.cy,yt=-G.r*.84,rb=J.lens*.92,rt=G.r*Math.sqrt(1-.84*.84);
   for(let i=0;i<=8;i++){for(const side of [-1,1]){P.push(yb,yt,rb,rt);Q.push(i/8,side,4,0);W.push(0,1);}if(i<8){const b0=v+i*2;idx.push(b0,b0+1,b0+3,b0,b0+3,b0+2);}}v+=18;
   const yw=GLOBE_RULES.waterY+WATER_UP+.035-G.cy,r0=J.r+.02,r1=G.R-1.5,n=32;
   for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;for(const k of [0,.4,1]){P.push(a,r0+(r1-r0)*k,yw,0);Q.push(k,0,5,0);W.push(0,1);}
    if(i<n){const b0=v+i*3;idx.push(b0,b0+3,b0+1,b0+1,b0+3,b0+4,b0+1,b0+4,b0+2,b0+2,b0+4,b0+5);}}v+=(n+1)*3;}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(v*3),3));geo.setAttribute('aP',new T.Float32BufferAttribute(P,4));
  geo.setAttribute('aQ',new T.Float32BufferAttribute(Q,4));geo.setAttribute('aW',new T.Float32BufferAttribute(W,2));geo.setIndex(idx);geo.boundingSphere=new T.Sphere(new T.Vector3(),G.r*1.9);return geo;}
 // ---- materials -------------------------------------------------------------------------------------------------------------------
 const col=(h:string)=>new T.Color(h);
 function makeSphereMat(){return new T.ShaderMaterial({name:'s2-globe-sphere',fog:true,transparent:true,depthWrite:true,toneMapped:false/* round4-Q6: the hologram: alpha-over, one front pass (writes depth: nothing behind piles up); its own light, not tone-mapped (the neon stays neon) */,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uOcean:{value:col(C.ocean)},uLand:{value:col(C.land)},uBandBg:{value:col(C.bandBg)},
   uCream:{value:col(C.cream)},uGold:{value:col(C.gold)},uInk:{value:col(C.ink)},uRim:{value:col(C.rim)},uGrid:{value:col(C.grid)}}]),vertexShader:SPHERE_VS,fragmentShader:calm(SPHERE_FS)});}
 function makeGlowMat(){return new T.ShaderMaterial({name:'s2-globe-glow',transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
   uniforms:{uPoint:{value:col(C.point)},uArc:{value:col(C.arc)},uLoop:{value:col(C.loop)},uBeam:{value:col(C.beam)},uLandC:{value:col(C.land)},uSea:{value:col(C.ocean)}},vertexShader:GLOW_VS,fragmentShader:calm(GLOW_FS)});}
 /* perf-dec23b: the paint itself stays whole (above), but its letters are met one size a frame before it: the face's first use at each size was
    most of the 142 ms stop at the stadium. Drawn on the map half, which the paint fills black first */
 const LETTERS:readonly (readonly [number,string])[]=[[104,'FUTBOL ISLAND'],[34,'PLAYERS FROM ALL OVER THE WORLD ★ FUTBOL ISLAND'],[30,'COUNTRIES PLAYER VISITS GAMES PLAYED MINUTES CARDS COLLECTED: 0123456789,…'],[64,'0123456789,…'],[22,'COUNTRIES PLAYER VISITS GAMES PLAYED MINUTES CARDS COLLECTED:'],[16,'Tap to see more']];let letters=0;
 // ---- paced preparation: one step per animation frame (uploads, builds and links spread over calm frames, never at first sight) ----
 const tick=()=>{raf=0;if(gone)return;const t0=performance.now();let wait=false;
  if(step===0){/* globe-ios: the atlas's font ready first (fillText with a font still loading draws a fallback / nothing on iOS); <= 300 ms, then the UI sans; a font that lands later redraws (fonts 'loadingdone') */
   if(fontWait===0){fontWait=1;const fs=(document as Document&{fonts?:FontFaceSet}).fonts;const go=()=>{fontWait=2;};if(!fs)go();else{Promise.race([fs.load(font(104),'FUTBOL ISLAND').then(()=>fs.ready),new Promise(r=>setTimeout(r,300))]).then(go,go);}}
   if(fontWait<2){raf=requestAnimationFrame(tick);return;}
   if(letters<LETTERS.length){const [px,s]=LETTERS[letters++];g.font=font(px);g.fillStyle='#000';g.textBaseline='middle';g.textAlign='left';g.fillText(s,0,66);raf=requestAnimationFrame(tick);return;}}
  else if(step===1){map=new T.CanvasTexture(canvas);map.name='s2-globe-atlas';map.wrapS=T.RepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;
   map.anisotropy=1;map.generateMipmaps=false;map.minFilter=T.LinearFilter;/* 1024 x 512 RGBA8 = 2 MB on the GPU, no mip chain (the owner's memory limit) */uni.uMap.value=map;}
  else if(step===2){if(!pond&&pondTries<10&&!seekPond(2)){raf=requestAnimationFrame(tick);return;}/* round4-Q6: the pond's material, a slice a frame */
   const src=linkedTexturedMaterial(scene,renderer);
   if(!src&&tries<60||src&&!pond&&pondTries<10){tries++;if(src){pondTries++;pondStack=null;}timer=setTimeout(()=>{timer=0;if(!gone)raf=requestAnimationFrame(tick);},1000);return;}
   if(src){const c=src.clone() as T.MeshStandardMaterial;c.map=map;map!.colorSpace=(src as T.MeshStandardMaterial).map!.colorSpace;c.color.set('#ffffff');if('emissive' in c)c.emissive.set('#000000');bandMat=c;}
   else{map!.colorSpace=T.SRGBColorSpace;bandMat=new T.MeshLambertMaterial({map});stats.programs=3;}
   bandMat.name='s2-globe-band';repaint();/* globe-ios: painted whole + checked + uploaded in this task (was: painted frames / seconds earlier) */}
  else if(step===3){group=new T.Group();group.name='s2-globe';group.position.set(G.x,G.y+G.cy,G.z);
   sphereMat=makeSphereMat();Object.assign(sphereMat.uniforms,uni);sphere=new T.Mesh(new T.SphereGeometry(G.r,SEG.w,SEG.h),sphereMat);sphere.name='s2-globe-sphere';
   glowMat=makeGlowMat();Object.assign(glowMat.uniforms,uni);built=data;glow=new T.Mesh(glowGeo(data),glowMat);glow.name='s2-globe-glow';glow.frustumCulled=true;glow.renderOrder=2;
   sphere.add(glow);group.add(sphere);
   sphere.renderOrder=1;/* round4-Q6: a see-through sphere draws after the pool's water, before its points / cone */
   if(pond){water=new T.Mesh(waterGeo(),pond.m);water.name='s2-globe-water';water.position.set(G.x,G.y+GLOBE_RULES.waterY+WATER_UP,G.z);water.receiveShadow=pond.rs;water.matrixAutoUpdate=false;water.updateMatrix();stats.water=true;}
   rim=new T.Mesh(rimGeo(),bandMat!);rim.name='s2-globe-rim';rim.position.set(G.x,G.y+.67,G.z);
   screens=new T.Mesh(screensGeo(),bandMat!);screens.name='s2-globe-screens';screens.matrixAutoUpdate=false;
   for(const m of [sphere,glow,rim,screens]){m.castShadow=false;m.receiveShadow=false;}if(water)water.castShadow=false;}
  else if(step===4){if(!cam){wait=true;}else if(!compiling){compiling=true;const c0=performance.now(),tmp=new T.Group();tmp.add(group!,rim!,screens!);if(water)tmp.add(water);
    const done=()=>{stats.compileMs=+(performance.now()-c0).toFixed(1);if(gone)return;scene.add(group!,rim!,screens!);if(water){scene.add(water);water.updateMatrixWorld(true);}rim!.updateMatrix();shown=true;stats.shownAt=performance.now();stats.shownMs=+(stats.shownAt-stats.mountedAt).toFixed(0);
     stats.tris=[sphere!,glow!,rim!,screens!,...(water?[water]:[])].reduce((a,m)=>a+(m.geometry.index?m.geometry.index.count:m.geometry.getAttribute('position').count)/3,0);};
    const r=renderer as T.WebGLRenderer&{compileAsync?:(o:T.Object3D,c:T.Camera,s?:T.Object3D|null)=>Promise<unknown>};
    (r.compileAsync?r.compileAsync(tmp,cam,scene as T.Scene):Promise.resolve(r.compile(tmp,cam,scene as T.Scene))).then(done,done);return;}}
  if(wait){raf=requestAnimationFrame(tick);return;}
  step++;if(step<=4)raf=requestAnimationFrame(tick);void t0;};
 raf=requestAnimationFrame(tick);
 const camPos=new T.Vector3(),anchor=new T.Vector3();let vS:GlobeViewState=0,vT=0,vX=0,vY=0,vZ=0,vF=0,dF=1;/* Y7: vF the see-through fade, dF the distance fade (the far view's cross-fade: starts hidden, eases in) *//* week-W1: the see-through rule's state, clock, last camera */
 const kioskTargets=G.kiosks.map((k,i)=>globeKioskTarget(k,i,G.y));let outlines:PlaceOutlines|null=null;/* round4-Q8: nothing built until a kiosk is first shown */
 return {
  stats,get ready(){return shown;},/** measurement only (the cost runs: with / without): hide every globe draw */hide(h:boolean){forceHide=h;},get near(){return near?.stat??null;},place:G,
  update(c:StoreFrontsUpdate):{key:string;distance:number}|null{if(gone)return null;cam=c.camera;
   near=null;let best:number=GLOBE_RANGE.reach;if(shown&&c.onFoot&&c.canEnter&&!globePanel.get()&&!(Math.abs((c.y??G.y)-G.y)>STORE_LEVEL)/* x1 (B3): the plaza's own level only */)for(const k of G.kiosks){const d=Math.hypot(c.x-(k.x+Math.sin(k.yaw)*1.4),c.z-(k.z+Math.cos(k.yaw)*1.4));if(d<best){best=d;near=k;}}
   const el=goEl&&goEl.isConnected?goEl:(goEl=c.ui<HTMLButtonElement>('[data-s2globe-go]')??document.querySelector<HTMLButtonElement>('[data-s2globe-go]'));
   if(el){let hidden=!(near&&c.focusKey===GLOBE_FOCUS_KEY);if(!hidden&&near){anchor.set(near.x,G.y+2.9,near.z).project(c.camera);hidden=anchor.z< -1||anchor.z>1;
     if(!hidden){c.place(el,Math.max(90,Math.min(c.width-90,(anchor.x+1)*c.width/2)),Math.max(90,Math.min(c.height-160,(1-anchor.y)*c.height/2)));if(el.dataset.s2globeGo!==near.stat)el.dataset.s2globeGo=near.stat;}}
    c.hide(el,hidden);}
   if(shown){c.camera.getWorldPosition(camPos);const full=globeFull()/* REL-10: the strong tier: full globe at any distance */,d=camPos.distanceTo(group!.position),on=(full||d<GLOBE_RANGE.far)&&!forceHide;
    /* week-W1 (audit F1: the follow camera inside the sphere = a screen of green dots): the see-through rule (globeView.ts), one analytic
       sphere test a frame: the camera in / within 2 m of the sphere = the sphere + its points / arcs gone; the sphere between the camera and
       the walker = see-through; eased over ~0.3 s by the clock (a camera jump > 8 m, e.g. a teleport, sets it at once) */
    {const now=performance.now(),dt=vT?(now-vT)/1000:0,jump=Math.hypot(camPos.x-vX,camPos.y-vY,camPos.z-vZ)>8;vT=now;vX=camPos.x;vY=camPos.y;vZ=camPos.z;
     vS=on?globeViewState(camPos.x,camPos.y,camPos.z,group!.position.x,group!.position.y,group!.position.z,G.r,c.x,G.y,c.z,vS):0;const tg=globeFadeTarget(vS);
     vF=jump?tg:globeFadeStep(vF,tg,dt);
     /* Y7 (owner: "from far away, i should see a faint hologram of the globe"): the far view (globeFar.ts) stands in beyond GLOBE_FAR.band;
        this sphere fades in across the band by distance with the same dither + clock, and tells the far view its fade (never both at
        full, never neither); beyond the band it is not drawn at all (was: drawn to GLOBE_RANGE.far once mounted) */
     const dt2=on?(full?0:globeDistFade(d)):1;dF=jump&&dt>0?dt2:globeDistStep(dF,dt2,dt);/* the first frame shown eases in (no pop); a teleport sets it */uni.uFade.value=Math.max(vF,dF);globeFarLink.near=on?dF:-1;}
    const faded=uni.uFade.value>=.999;sphere!.visible=!faded;/* fully faded: neither the sphere nor its points / arcs are drawn (-2 draws) */
    group!.visible=on;rim!.visible=screens!.visible=on&&(full||d<GLOBE_RANGE.near);if(water)water.visible=rim!.visible;glow!.visible=on&&(full||d<GLOBE_RANGE.near);/* week-W1: the points / arcs / projector light fade with the sphere (GLOW_FS x (1 - uFade)) */
    if(on){const t=performance.now()/1000;uni.uTime.value=t%3600;sphere!.rotation.y=(t%GLOBE_RANGE.turnS)/GLOBE_RANGE.turnS*Math.PI*2;group!.position.y=G.y+G.cy+GLOBE_BOB.m*Math.sin((t%GLOBE_BOB.s)/GLOBE_BOB.s*Math.PI*2);/* polish2-P3: a slow float (the rotation's own update) */rim!.rotation.y=-(t%GLOBE_RANGE.rimTurnS)/GLOBE_RANGE.rimTurnS*Math.PI*2;rim!.updateMatrix();
     /* REL-10: the full globe past the camera's own far plane (Original / Close: 500 m; the low views' far sea): drawn PULLED IN along the
        line of sight and scaled by the same factor (the same picture, never cut by the far plane: globeFar.ts's rule); its small base
        pieces (rim / screens / water) are not drawn while pulled */
     {const pf=GLOBE_FAR_LOW.pull*(c.camera as T.PerspectiveCamera).far,k=full&&d>pf?pf/d:1;group!.scale.setScalar(k);if(k<1){const gy=group!.position.y;group!.position.set(camPos.x+(G.x-camPos.x)*k,camPos.y+(gy-camPos.y)*k,camPos.z+(G.z-camPos.z)*k);rim!.visible=screens!.visible=false;if(water)water.visible=false;}else{group!.position.x=G.x;group!.position.z=G.z;}}
     uni.uNight.value=STADIUM_NIGHT.value;uni.uDusk.value=COMIC_DUSK.value>0&&STADIUM_NIGHT.value<.5?1:0;
     /* night-n3: the kiosk screens + the rim band (one cloned island material) lit at night like the shop fronts (one uniform, set on change) */
     if(bandNight!==STADIUM_NIGHT.value){bandNight=STADIUM_NIGHT.value;const col=(bandMat as T.MeshStandardMaterial|null)?.color;if(col){const [r,gg,b]=shopNightColor(bandNight);col.setRGB(r,gg,b);}}
     if(data&&painted!==data||dirty){dirty=false;repaint();}/* globe-ios: new stats, a restored context or back from the background: the WHOLE atlas again */if(data&&built!==data){built=data;const old=glow!.geometry;glow!.geometry=glowGeo(data);old.dispose();
      stats.tris=[sphere!,glow!,rim!,screens!,...(water?[water]:[])].reduce((a,m)=>a+(m.geometry.index?m.geometry.index.count:m.geometry.getAttribute('position').count)/3,0);}}
    stats.draws=on?(sphere!.visible?1+(glow!.visible?1:0):0)+(rim!.visible?(water?3:2):0):0;}
   /* round4-Q8: the island's outline on the kiosk in reach (gold) / pointed at on desktop (white) */
   {const live=shown&&c.onFoot&&c.canEnter&&!globePanel.get();if(!outlines&&live)outlines=createPlaceOutlines(scene,renderer.domElement,kioskTargets);
    outlines?.update({near:near?kioskTargets[G.kiosks.indexOf(near)].id:null,x:c.x,z:c.z,camera:c.camera,canHover:live,kind:()=>'kiosk'});}
   return near?{key:GLOBE_FOCUS_KEY,distance:best}:null;},
  dispose(){gone=true;globeFarLink.near=-1;/* Y7: the far view stands in again */renderer.domElement.removeEventListener('webglcontextrestored',onRestore);document.removeEventListener('visibilitychange',onVisible);(document as Document&{fonts?:FontFaceSet}).fonts?.removeEventListener?.('loadingdone',onFont);probe=null;outlines?.dispose();outlines=null;if(raf)cancelAnimationFrame(raf);if(timer)clearTimeout(timer);for(const o of [group,rim,screens,water])o?.removeFromParent();
   for(const m of [sphere,glow,rim,screens,water])m?.geometry.dispose();/* the pond's material is the island's: never disposed here */sphereMat?.dispose();glowMat?.dispose();bandMat?.dispose();map?.dispose();
   if(goEl)goEl.hidden=true;unPanel();refresher.close();/* GLOBE-1: no refresh timer outlives the globe */globePanel.close();}};}

function mergeAll(parts:T.BufferGeometry[]){let n=0,ni=0;for(const p of parts){n+=p.getAttribute('position').count;ni+=p.index!.count;}
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),idx:number[]=[];let o=0;
 for(const p of parts){const P=p.getAttribute('position'),N=p.getAttribute('normal'),U=p.getAttribute('uv');pos.set(P.array as Float32Array,o*3);nor.set(N.array as Float32Array,o*3);uv.set(U.array as Float32Array,o*2);
  {const ia=p.index!.array;for(let j=0;j<ia.length;j++)idx.push(ia[j]+o);}o+=P.count;p.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);
 g.computeBoundingSphere();void ni;return g;}

// ---- shaders (ours; a toy-globe look in the island's palette) ---------------------------------------------------------------------
const SPHERE_VS=`#include <common>
#include <fog_pars_vertex>
varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vO;varying vec3 vCo;
void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;
 vO=position;vCo=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);/* round4-Q6: the camera in the sphere's own frame (a turn + a move: no scale) */
 vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
// bands: v = latitude (0 south .. 1 north); the atlas's top half: R continents (equirectangular), G the wordmark strip (rows 0..127),
// B three ticker strips (rows 0..63 / 64..127 / 128..191: pill 0.5, letters on a pill 1.0 in sRGB -> ~0.22 / 1.0 linear)
const f1=(n:number)=>Number.isInteger(n)?n.toFixed(1):String(n);
/** the shader's band calls, from BANDS (wordmark bands take a quarter-turn offset each, so the three never line up) */
function bandCalls(){let w=0;return BANDS.map(([c,h,kind,k,dir])=>kind===0?`col=word(col,${f1(c)},${f1(h)},${f1(k)},${f1(dir)},${f1(.25*w++)});`:`col=tick(col,${f1(c)},${f1(h)},${f1(k)},${f1(dir)},${f1(kind-1)});`).join('');}
/** ?shore=1 (Dec 31 2026): at night the globe stands beside the stadium, not over it: about half its light (x1.5 before, the letters stay readable). Day and sunset: unchanged. */
export const GLOBE_CALM=.55;
const calm=(s:string)=>nightLightOn()?s.replace(/1\.\+\.5\*uNight/g,'1.-'+f1(1-GLOBE_CALM)+'*uNight').replace(/min\(boost,1\.5\)/g,'min(boost,1.5)*(1.-'+f1(.5)+'*uNight)'):s;
const SPHERE_FS=`#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;uniform float uTime,uNight,uDusk,uFade,uR;uniform vec3 uOcean,uLand,uBandBg,uCream,uGold,uInk,uRim,uGrid;
varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vO;varying vec3 vCo;
float bandT(float c,float h){return (vUv.y-(c-h))/(2.*h);}
float LAND;/* polish2-P3: the continents stay legible under the bands (the band's ground thins over land) */
float AL;/* round4-Q6: the hologram's alpha (alpha-over: readable on a bright day sky) */
/* a line of width w (in x's units) every 1.0 of x, faded out (not aliased) once it is thinner than a pixel */
float aaLine(float x,float w){float d=abs(fract(x+.5)-.5),fw=max(fwidth(x),1e-5),ww=max(w,fw);return (1.-smoothstep(.5*ww-.5*fw,.5*ww+.5*fw,d))*min(1.,w/fw);}
/* round4-Q6: the band = light letters on a DARKER translucent backing (day readability), thin cyan edges */
vec3 word(vec3 base,float c,float h,float k,float dir,float off){float t=bandT(c,h);if(t<0.||t>1.)return base;
 float g=texture2D(uMap,vec2(vUv.x*k+dir*uTime*.006+off,1.-(1.-t)*.25)).g;vec3 bg=mix(base,uBandBg,mix(.84,.62,LAND));AL=max(AL,mix(.74,.6,uNight));
 float tx=smoothstep(.25,.6,g);AL=mix(AL,1.,tx);if(t<.04||t>.96){AL=.9;return uRim;}return mix(bg,uCream,tx);}
/* the pill rows: mint pills (translucent ground between them), ink letters */
vec3 tick(vec3 base,float c,float h,float k,float dir,float row){float t=bandT(c,h);if(t<0.||t>1.)return base;
 float b=texture2D(uMap,vec2(vUv.x*k+dir*uTime*.004,1.-(row+(1.-t))*.125)).b,pill=smoothstep(.06,.16,b),ink=smoothstep(.45,.85,b);
 vec3 col=mix(base,uBandBg,mix(.5,.3,LAND));AL=max(AL,.4);col=mix(col,mix(uCream,uLand,.3),pill);AL=mix(AL,.92,pill);col=mix(col,uInk,ink);AL=mix(AL,1.,ink);return col;}
/* the atlas's continents at a direction from the centre (SphereGeometry's own u / v) */
float landAt(vec3 n){return smoothstep(.3,.7,texture2D(uMap,vec2(fract(atan(n.z,-n.x)/6.2831853),.5+.5*(1.-acos(clamp(n.y,-1.,1.))/3.14159265))).r);}
void main(){
 if(uFade>0.){float th=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(th<uFade)discard;}
 float land=smoothstep(.3,.7,texture2D(uMap,vec2(vUv.x,.5+.5*vUv.y)).r);LAND=land;
 vec3 N=normalize(vN),V=normalize(vV);float fr=pow(1.-abs(dot(N,V)),2.5);
 /* the FAR side's continents through the near side: the view ray's exit point (one front pass, no back faces) */
 vec3 rd=normalize(vO-vCo);float far=landAt((vO-2.*dot(vO,rd)*rd)/uR)*(1.-land);
 vec3 col=mix(uOcean,uLand,land);AL=mix(.14,.8,land);
 col=mix(col,uLand*.85,far*.65);AL=max(AL,far*.34);
 /* a faint 15-degree grid, thin scan lines drifting slowly up (object height: ~1.1 m apart, 0.24 m/s) */
 float grid=max(aaLine(vUv.x*24.,.03),aaLine(vUv.y*12.,.03));col=mix(col,uGrid,grid*.45*(1.-.6*land));AL=max(AL,grid*.3);
 float scan=aaLine(vO.y*.9-uTime*.22,.07);col+=uGrid*scan*.2;AL=min(1.,AL+scan*.07);
 ${bandCalls()}
 col+=uRim*fr*(.5+.4*uNight);AL=min(1.,AL+fr*.5);
 /* night: its own glow, capped x1.5 (Sunset = Day: the island's lights rule); a flicker <= 2 %, slower than 1 Hz */
 col*=(1.+.5*uNight)*(1.+.012*sin(uTime*5.3)+.008*sin(uTime*2.1+1.3));
 gl_FragColor=vec4(col,AL);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`;
// points (kind 0: a sparkle quad on the surface, aQ.xy its corner) and arcs (kind 1: great circle lifted by aW.x, 2: a high loop):
// ribbons built in view space: 4 cm, held to ~1.5-2.6 px on screen (polish2-merge, owner: thinner; P3 had ~7 px); a head runs along each arc with a fading trail
const GLOW_VS=`uniform float uR,uTime,uNight,uDusk;attribute vec4 aP;attribute vec4 aQ;attribute vec2 aW;
varying vec2 vC;varying float vA;varying float vK;varying float vP;varying float vG;
vec3 dirOf(float lon,float lat){return vec3(cos(lat)*cos(lon),sin(lat),-cos(lat)*sin(lon));}
vec3 arcAt(vec3 a,vec3 b,float s,float lift){float d=acos(clamp(dot(a,b),-1.,1.));vec3 p=d<1e-3?mix(a,b,s):(sin((1.-s)*d)*a+sin(s*d)*b)/sin(d);return normalize(p)*uR*(1.+lift*sin(3.14159265*s));}
void main(){float kind=aQ.z,seed=aQ.w;vK=kind;
 /* round4-Q6: the projector's light. Heights are over the sphere's centre at bob 0: the parts on the water take the bob back off (the
    same sine as the JS bob, from the same clock). 4: the cone, a camera-facing ribbon round the turning axis (width = the cone's radius
    there: one layer, never its back), from the lens (s 0) to the sphere's underside (s 1); 5: the light on the water (aP: angle, radius, y) */
 if(kind>3.5){float bob=${f1(GLOBE_BOB.m)}*sin(uTime*${(2*Math.PI/GLOBE_BOB.s).toFixed(6)});vP=-1.;vG=1.;vA=1.;
  if(kind<4.5){float s=aQ.x,y=mix(aP.x-bob,aP.y,s),r=mix(aP.z,aP.w,s);vec4 m0=modelViewMatrix*vec4(0.,y,0.,1.),m1=modelViewMatrix*vec4(0.,y+1.,0.,1.);
   vec2 dir=normalize(m1.xy-m0.xy+1e-5);m0.xy+=vec2(-dir.y,dir.x)*aQ.y*r;vC=vec2(aQ.y,s);gl_Position=projectionMatrix*m0;return;}
  vC=vec2(aQ.x,aP.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(aP.x)*aP.y,aP.z-bob,-sin(aP.x)*aP.y,1.);return;}
 vec3 a=dirOf(aP.x,aP.y);
 if(kind<.5||kind>2.5){float mk=step(2.5,kind),tw=.6+.4*sin(uTime*(2.2+seed*2.)+seed*40.);
  /* polish2-P3: a PING now and then (a ring that grows and fades): each place rolls once per ~4.5 s cycle, more often the more players
     (aW.y); the island's marker (kind 3) pulses all the time */
  float cyc=uTime*.15+seed*17.,on=(1.-mk)*step(fract(sin(floor(cyc)*12.9898+seed*78.233)*43758.5453),.002+.008*aW.y),grow=1.+mix(2.,1.2,mk)*max(on,mk);
  vec4 mv=modelViewMatrix*vec4(a*uR*1.012,1.);float sz=max(aW.x*(.8+.35*tw),(.003+.002*uNight)*-mv.z)*grow;
  mv.xy+=aQ.xy*sz;vC=aQ.xy*grow;vG=grow;vP=mk>.5?fract(uTime*.6):on>.5?fract(cyc):-1.;vA=aW.y*mix(tw,1.,mk);gl_Position=projectionMatrix*mv;return;}
 vec3 b=dirOf(aP.z,aP.w);float s=aQ.x;vec4 m0=modelViewMatrix*vec4(arcAt(a,b,s,aW.x),1.),m1=modelViewMatrix*vec4(arcAt(a,b,min(s+.02,1.),aW.x),1.),m2=modelViewMatrix*vec4(arcAt(a,b,max(s-.02,0.),aW.x),1.);
 vec2 dir=normalize(m1.xy-m2.xy+1e-5);float zv=-m0.z,w=clamp(.02,.0009*zv,.0016*zv);/* polish2-merge: hair-thin: 4 cm full width, held to ~1.5-2.6 px on screen (was max(.12 / .16 loop, .0044 z) half-width: 24-32 cm, ~7 px) */m0.xy+=vec2(-dir.y,dir.x)*aQ.y*w;
 float h=fract(uTime*(kind>1.5?.07:.11)*(.7+.6*seed)+seed)*(kind>1.5?1.8:2.8)/* polish2-P3: staggered: ~8 of the 20 in the air at once */,L=kind>1.5?.45:.32;float tr=(s<=h&&s>=h-L)?pow((s-(h-L))/L,2.4):0.;
 vC=vec2(0.,aQ.y);vA=.03+.97*tr;vP=-1.;vG=1.;gl_Position=projectionMatrix*m0;}`;
const GLOW_FS=`uniform vec3 uPoint,uArc,uLoop,uBeam,uLandC,uSea;uniform float uNight,uDusk,uTime,uFade;varying vec2 vC;varying float vA;varying float vK;varying float vP;varying float vG;
void main(){float boost=1.+2.2*uNight-.25*uDusk;float keep=1.-uFade;/* week-W1: fades with the sphere (premultiplied: rgb and alpha x keep) */
 /* round4-Q6: the cone (brightest at the lens, fading to the globe, a hollow cone: brighter edges, a slow upward scan, faint rays) and the
    light on the water (a soft blue / lime pool round the projector, rippling, gone by the coping: no hard edge). Night x1.5 at most. */
 if(vK>3.5){float nk=1.+.5*uNight;
  if(vK<4.5){float x=abs(vC.x),s=vC.y,edge=.45+.55*pow(x,3.),fall=.12+.88*pow(1.-s,1.5),scan=.72+.28*smoothstep(.8,1.,fract(s*7.-uTime*.35)),rays=.78+.22*sin(vC.x*13.+uTime*.3);
   float I=edge*fall*scan*rays*(1.-smoothstep(.88,1.,x))*smoothstep(0.,.06,s)*mix(.42,.6,uNight);gl_FragColor=vec4(mix(uBeam,uSea,s*.6)*I*nk,I*.4)*keep;}
  else{float k=vC.x,I=pow(1.-k,1.7)*(.72+.28*sin(k*16.-uTime*1.2+sin(vC.y*5.)*.9))*mix(.12,.6,uNight);
   gl_FragColor=vec4(mix(uLandC,uSea,.5+.5*sin(vC.y*2.+.7))*I*nk,I*.25)*keep;}
  #include <colorspace_fragment>
  return;}
 if(vK<.5||vK>2.5){float r=length(vC);if(r>vG)discard;float d=r*r,core=exp(-d*9.)+.1*exp(-d*4.)/* polish2-merge: bright core + a faint small halo (was .35 exp(-1.6 d)) */,star=max(0.,1.-abs(vC.x)*7.)*max(0.,1.-abs(vC.y))+max(0.,1.-abs(vC.y)*7.)*max(0.,1.-abs(vC.x));
  float ring=vP<0.?0.:exp(-pow((r-.9-vP*(vG-1.2))*16.,2.))*(1.-vP)*.7;/* polish2-merge: a thin outline (was *5.) */
  float a=clamp((core+.3*star)*vA+ring,0.,1.);/* round4-Q6: a white-hot core (reads on the neon land) */vec3 pc=mix(vK>2.5?uLoop:uPoint,vec3(1.),smoothstep(.45,.95,exp(-d*9.)));
  gl_FragColor=vec4(pc*a*min(boost,1.5),a*(.55+.25*uNight))*keep;}
 else{float e=1.-abs(vC.y);float a=clamp(vA*(.35+.65*e),0.,1.)*.75;vec3 c=vK>1.5?uLoop:uArc;gl_FragColor=vec4(c*a*min(boost,1.5),a*.45)*keep;}/* polish2-merge: lower opacity (was .55 + .25 night), night additive capped (boost <= 1.5, was up to 3.2) */
#include <colorspace_fragment>
}`;
