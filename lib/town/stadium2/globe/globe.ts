// THE WORLD GLOBE (plaza-globe, Dec 12 2026; DARK `lag_stadium2`, a lazy chunk the stadium's shop hook loads on the way west):
// a stadium-tall turning globe on the north plaza that shows where Futbol Island is played (aggregate places only: globeData.ts).
// Our own design in the island's comic palette: a dark ocean with bright flat continents, two bold FUTBOL ISLAND wordmark bands and
// three thin ticker bands of gold pills carrying the live totals, sparkling points where players are (count-sized), glowing arcs
// flying between places and a few looping high over the top, a soft rim light; the plinth, pool, hedge ring, stand, meridian arc and
// kiosk bodies are baked with the plaza (landscapeBuild.ts). COST (the owner's budget): 4 draws (sphere, points + arcs, the plinth's
// scrolling rim band, the kiosk screens), 2 new programs (the sphere, the points + arcs; the band / screens reuse a linked island
// material), ONE 1024 x 512 canvas texture (continents / wordmark / tickers in the R / G / B channels of its top half, the rim band
// and the kiosk cards in its bottom half), ~7.3k triangles; programs compiled off the first frame (compileAsync) before it is shown;
// per frame only while within range (a few uniforms + two rotations); beyond FAR nothing is drawn or updated.
import * as T from 'three';
import {globePlace,type GlobeStatId} from './placement';
import {cleanSnapshot,fmtStat,type GlobeSnapshot} from './globeData';
import {LAND,WATER} from './landMask';
import {globePanel} from './globePanelState';
import {linkedTexturedMaterial,type StoreFrontsUpdate} from '../storeFronts';
import {STADIUM_NIGHT} from '../../stadiumNight';
import {COMIC_DUSK} from '../../../graphics/machineNightGlow';

export const GLOBE_FOCUS_KEY='s2globe';
/** draw ranges (m from the camera): everything / the sphere alone (a far stand-in) / nothing */
export const GLOBE_RANGE={near:150,far:520,reach:3.4,turnS:75,rimTurnS:260,/** one stats request per session: refreshed at most this often (ms) */refreshMs:600_000} as const;
export const GLOBE_ATLAS={w:1024,h:512,card:{y:320,h:192,w:204}} as const;
/** sphere bands: [centre v, half height, kind (0 wordmark, 1..3 ticker strip), repeats round, scroll direction] */
/*  polish2-P3 (owner: "a globe almost covered in huge wordmark lettering"): THREE wordmark bands 0.15 tall (were two at 0.10: letters 1.5 x)
    with the three ticker strips between them 0.068 tall (were 0.044): far less plain ocean; the shader's band calls are generated from this */
const BANDS:readonly (readonly [number,number,number,number,number])[]=[[.885,.034,2,1,1],[.755,.075,0,2,-1],[.615,.034,1,3,1],[.5,.075,0,2,1],[.385,.034,3,1,-1],[.245,.075,0,2,-1]];
/** polish2-P3: a built-in spread of 40 football cities (whole degrees; DECORATION, not player data): the sparkle tops up to SPARKLE_MIN
 *  points from it when the live list is short / empty, and the arcs fly between it and the busiest places, spread round the sphere */
const SPREAD:readonly (readonly [number,number])[]=[[51,0],[40,-4],[41,2],[45,9],[48,2],[52,13],[53,-2],[38,-9],[52,5],[41,29],[55,37],[50,14],[60,25],[59,18],
 [-23,-43],[-35,-58],[-34,-71],[-12,-77],[5,-74],[19,-99],[34,-118],[40,-74],[43,-79],[25,-80],[47,-122],[30,31],[6,3],[-26,28],[34,-7],[-1,37],
 [36,140],[37,127],[31,121],[35,51],[25,55],[19,73],[13,101],[-6,107],[-34,151],[-37,175]];
export const SPARKLE_MIN=60;
const C={ocean:'#173a5a',land:'#56dc92',bandBg:'#0c1c2c',cream:'#fff6df',gold:'#ffd451',ink:'#16302a',rim:'#7fe0ff',point:'#ffe9a0',arc:'#9dffc8',loop:'#ffd451',kiosk:'#244d49'} as const;
const SEG={w:56,h:36,arc:32} as const;
/** at most 24 arcs at once (the owner's cost limit): 20 between places + 4 high loops, all in ONE buffer */
export const ARCS={pairs:20,loops:4} as const;

export type GlobeMount=ReturnType<typeof mountGlobe>;
/** when the stats were last asked for (this page): a remount within GLOBE_RANGE.refreshMs reuses them (one request per session) */
let lastFetch=-1e12;
export const globeRequests=()=>lastFetch;
export function mountGlobe(opts:{scene:T.Object3D;renderer:T.WebGLRenderer}){
 const {scene,renderer}=opts,G=globePlace(),A=GLOBE_ATLAS;
 const canvas=document.createElement('canvas');canvas.width=A.w;canvas.height=A.h;const g=canvas.getContext('2d')!;
 let map:T.CanvasTexture|null=null,sphereMat:T.ShaderMaterial|null=null,glowMat:T.ShaderMaterial|null=null,bandMat:T.Material|null=null;
 let group:T.Group|null=null,sphere:T.Mesh|null=null,glow:T.Mesh|null=null,rim:T.Mesh|null=null,screens:T.Mesh|null=null;
 let step=0,raf=0,gone=false,tries=0,timer:ReturnType<typeof setTimeout>|0=0,cam:T.Camera|null=null,shown=false,compiling=false;
 let data:GlobeSnapshot|null=null,painted:GlobeSnapshot|null=null,built:GlobeSnapshot|null=null,goEl:HTMLButtonElement|null=null,near:typeof G.kiosks[number]|null=null;
 let forceHide=false;const stats={draws:0,programs:2,tris:0,shownAt:0,compileMs:0,source:'' as ''|'live'|'saved'};
 const font=(px:number)=>`800 ${px}px ${getComputedStyle(document.body).getPropertyValue('--font-body').trim()||'Arial'}, Arial, sans-serif`;
 const uni={uMap:{value:null as T.Texture|null},uTime:{value:0},uNight:{value:0},uDusk:{value:0},uFade:{value:0},uR:{value:G.r}};
 // ---- data: the live endpoint (CDN cached), else the bundled snapshot; repaint the tickers / cards + rebuild the points when it lands
 const load=async()=>{const have=globePanel.data();if(performance.now()-lastFetch<GLOBE_RANGE.refreshMs){if(have){data=have;stats.source=globePanel.source()??'';}return;}lastFetch=performance.now();/* one ask per 10 min, answered or not */for(const [url,from] of [['/api/globe','live'],['/globe/fallback.json','saved']] as const){try{const r=await fetch(url,{cache:'default'});if(!r.ok)continue;
   const s=cleanSnapshot(await r.json());if(s&&s.totals.days>0){data=s;stats.source=from;globePanel.setData(s,from);return;}}catch{/* next */}}};
 void load();
 // ---- the atlas -----------------------------------------------------------------------------------------------------------------
 const ll=(lon:number,lat:number):[number,number]=>[(lon+180)/360*A.w,(90-lat)/180*256];
 const ring=(r:readonly number[])=>{g.beginPath();for(let i=0;i<r.length;i+=2){const [x,y]=ll(r[i],r[i+1]);if(i)g.lineTo(x,y);else g.moveTo(x,y);}g.closePath();};
 function paintBase(){g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,A.w,256);
  g.globalCompositeOperation='lighter';g.fillStyle='#ff0000';for(const r of LAND){ring(r);g.fill();}
  g.globalCompositeOperation='source-over';/* water back over the land: clear only the red */
  for(const r of WATER){g.save();ring(r);g.clip();g.fillStyle='#000';g.fillRect(0,0,A.w,256);g.restore();}
  // the wordmark (green, rows 0..127): FUTBOL ISLAND + a star, repeated to fill the strip exactly (the shader repeats it round the band)
  g.globalCompositeOperation='lighter';g.fillStyle='#00ff00';g.textBaseline='middle';g.textAlign='left';
  const word='FUTBOL ISLAND',sep='  ★  ';let px=104;g.font=font(px);const unit=()=>g.measureText(word+sep).width;let n=Math.max(1,Math.floor(A.w/unit()));
  while(unit()*n>A.w&&px>40){px-=2;g.font=font(px);}const sx=A.w/n/unit();g.save();g.scale(sx,1);for(let k=0;k<n;k++)g.fillText(word+sep,k*unit(),66);g.restore();
  g.globalCompositeOperation='source-over';}
 function paintTickers(){const t=data?.totals;g.save();g.beginPath();g.rect(0,0,A.w,192);g.clip();
  // clear the blue channel of rows 0..191 only (keep red / green): draw with 'darken' against #ffff00
  g.globalCompositeOperation='darken';g.fillStyle='#ffff00';g.fillRect(0,0,A.w,192);g.globalCompositeOperation='lighter';
  const strips:[string,string][]=[[`PLAYER VISITS ${t?fmtStat(t.players):'…'}`,`COUNTRIES ${t?fmtStat(t.countries):'…'}`],
   [`GAMES PLAYED ${t?fmtStat(t.gamesPlayed):'…'}`,`CARDS COLLECTED ${t?fmtStat(t.cardsCollected):'…'}`],
   [`MINUTES PLAYED ${t?fmtStat(t.minutesPlayed):'…'}`,`FISH CAUGHT ${t?fmtStat(t.fishCaught):'…'}`]];
  strips.forEach((pair,si)=>{const y0=si*64;pair.forEach((s,i)=>{g.font=font(30);const w=Math.min(500,g.measureText(s).width+44),cx=256+i*512;
   g.fillStyle='#000080';g.beginPath();g.roundRect(cx-w/2,y0+8,w,48,24);g.fill();g.fillStyle='#00007f';g.textAlign='center';g.textBaseline='middle';g.fillText(s,cx,y0+33,w-30);});});
  g.restore();g.globalCompositeOperation='source-over';}
 function paintRim(){const y=256;g.fillStyle=C.kiosk;g.fillRect(0,y,A.w,64);g.fillStyle=C.gold;g.fillRect(0,y,A.w,4);g.fillRect(0,y+60,A.w,4);
  g.fillStyle=C.cream;g.font=font(34);g.textAlign='center';g.textBaseline='middle';g.fillText('PLAYERS FROM ALL OVER THE WORLD  ★  FUTBOL ISLAND  ★',A.w/2,y+33,A.w-24);}
 const CARD:Record<GlobeStatId,[string,(s:GlobeSnapshot)=>number]>={players:['PLAYER VISITS',s=>s.totals.players],countries:['COUNTRIES',s=>s.totals.countries],
  games:['GAMES PLAYED',s=>s.totals.gamesPlayed],minutes:['MINUTES PLAYED',s=>s.totals.minutesPlayed],cards:['CARDS COLLECTED',s=>s.totals.cardsCollected]};
 function paintCards(){const K=A.card;G.kiosks.forEach((k,i)=>{const x=i*K.w,y=K.y,[label,get]=CARD[k.stat];
  g.fillStyle=C.kiosk;g.fillRect(x,y,K.w,K.h);g.fillStyle=C.gold;g.fillRect(x+10,y+12,K.w-20,6);
  g.fillStyle=C.cream;g.textAlign='center';g.textBaseline='middle';const v=data?fmtStat(get(data)):'…';let px=64;g.font=font(px);while(g.measureText(v).width>K.w-22&&px>26){px-=2;g.font=font(px);}
  g.fillText(v,x+K.w/2,y+84);g.fillStyle=C.gold;g.font=font(22);g.fillText(label,x+K.w/2,y+140,K.w-16);g.fillStyle='#9fc9b8';g.font=font(16);g.fillText('Tap to see more',x+K.w/2,y+170,K.w-16);});}
 // ---- geometry ----------------------------------------------------------------------------------------------------------------------
 function screensGeo(){const K=A.card,parts:T.BufferGeometry[]=[];G.kiosks.forEach((k,i)=>{const q=new T.PlaneGeometry(1.62,1.52),uv=q.getAttribute('uv') as T.BufferAttribute;
   const u0=(i*K.w+3)/A.w,u1=((i+1)*K.w-3)/A.w,v1=1-(K.y+2)/A.h,v0=1-(K.y+K.h-2)/A.h;for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)?u1:u0,uv.getY(j)?v1:v0);
   q.applyMatrix4(new T.Matrix4().makeRotationY(k.yaw).setPosition(k.x+Math.sin(k.yaw)*.262,G.y+1.86,k.z+Math.cos(k.yaw)*.262));parts.push(q);});
  const m=mergeAll(parts);return m;}
 function rimGeo(){const h=.66,c=new T.CylinderGeometry(G.R+.02,G.R+.02,h,128,1,true),uv=c.getAttribute('uv') as T.BufferAttribute,n=Math.max(1,Math.round(2*Math.PI*G.R/(h*16)));
  for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*n,.375+uv.getY(j)*.125);return c;}
 /** points + arcs: one batch of camera-facing quads / ribbons whose shape and motion live in the shader (glow program) */
 function glowGeo(s:GlobeSnapshot|null){const live=(s?.places??[]).slice(0,300),P:number[]=[],Q:number[]=[],W:number[]=[],idx:number[]=[];let v=0;
  type Pl={lat:number;lon:number;n:number};const liveMax=Math.max(1,...live.map(p=>p.n)),spread:Pl[]=SPREAD.map(([lat,lon],i)=>({lat,lon,n:liveMax*(.3+.25*((i*7)%5)/4)}));
  /* the sparkle never drops under SPARKLE_MIN points: the spread fills the gap (a second, nudged copy when 40 are not enough) */
  const places:Pl[]=[...live];for(let i=0;places.length<Math.min(300,SPARKLE_MIN);i++){const b=spread[i%spread.length],k=Math.floor(i/spread.length);places.push(k?{lat:b.lat+3*k,lon:b.lon+5*k,n:b.n*.6}:b);}
  const rad=Math.PI/180,max=Math.max(1,...places.map(p=>p.n));let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(const p of places){const k=Math.sqrt(p.n/max),sd=rnd();for(const [cx,cy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(p.lon*rad,p.lat*rad,0,0);Q.push(cx,cy,0,sd);W.push(.45+1.05*k,.6+.4*k);}/* polish2-P3: bigger, brighter points (were .32 + .9k / .45 + .55k) */
   idx.push(v,v+1,v+2,v,v+2,v+3);v+=4;}
  /* polish2-P3 (owner: "arcs flying all over"; they clumped in one spot): the pool = the busiest 24 places + the spread, in longitude
     order; arc k leaves from the k-th of 20 evenly spaced pool slots for a place a quarter to half the pool further round */
  const top=[...live.slice(0,24),...spread].sort((a,b)=>a.lon-b.lon);if(top.length>=2){let slot=0;const pick=()=>top[Math.floor((slot++)*top.length/ARCS.pairs)%top.length];
   const arc=(a:typeof top[number],b:typeof top[number],lift:number,kind:number)=>{const sd=rnd();for(let i=0;i<=SEG.arc;i++){const s=i/SEG.arc;for(const side of [-1,1]){P.push(a.lon*rad,a.lat*rad,b.lon*rad,b.lat*rad);Q.push(s,side,kind,sd);W.push(lift,1);}
     if(i<SEG.arc){const b0=v+i*2;idx.push(b0,b0+1,b0+3,b0,b0+3,b0+2);}}v+=(SEG.arc+1)*2;};
   for(let k=0;k<ARCS.pairs;k++){const a=pick(),ia=top.indexOf(a),b=top[(ia+Math.floor(top.length*(.25+.25*rnd())))%top.length];if(a===b)continue;
    const d=Math.acos(Math.max(-1,Math.min(1,Math.sin(a.lat*rad)*Math.sin(b.lat*rad)+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.cos((a.lon-b.lon)*rad))));arc(a,b,.08+.3*d/Math.PI,1);}
   for(let k=0;k<ARCS.loops;k++){const a=top[(k*5)%top.length],b=top[(k*5+Math.floor(top.length/2))%top.length];if(a===b)continue;arc(a,b,.55+.25*rnd(),2);}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(v*3),3));geo.setAttribute('aP',new T.Float32BufferAttribute(P,4));
  geo.setAttribute('aQ',new T.Float32BufferAttribute(Q,4));geo.setAttribute('aW',new T.Float32BufferAttribute(W,2));geo.setIndex(idx);geo.boundingSphere=new T.Sphere(new T.Vector3(),G.r*1.9);return geo;}
 // ---- materials -------------------------------------------------------------------------------------------------------------------
 const col=(h:string)=>new T.Color(h);
 function makeSphereMat(){return new T.ShaderMaterial({name:'s2-globe-sphere',fog:true,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uOcean:{value:col(C.ocean)},uLand:{value:col(C.land)},uBandBg:{value:col(C.bandBg)},
   uCream:{value:col(C.cream)},uGold:{value:col(C.gold)},uInk:{value:col(C.ink)},uRim:{value:col(C.rim)}}]),vertexShader:SPHERE_VS,fragmentShader:SPHERE_FS});}
 function makeGlowMat(){return new T.ShaderMaterial({name:'s2-globe-glow',transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
   uniforms:{uPoint:{value:col(C.point)},uArc:{value:col(C.arc)},uLoop:{value:col(C.loop)}},vertexShader:GLOW_VS,fragmentShader:GLOW_FS});}
 // ---- paced preparation: one step per animation frame (uploads, builds and links spread over calm frames, never at first sight) ----
 const tick=()=>{raf=0;if(gone)return;const t0=performance.now();let wait=false;
  if(step===0)paintBase();
  else if(step===1){painted=data;paintTickers();paintRim();paintCards();map=new T.CanvasTexture(canvas);map.name='s2-globe-atlas';map.wrapS=T.RepeatWrapping;map.wrapT=T.ClampToEdgeWrapping;
   map.anisotropy=1;map.generateMipmaps=false;map.minFilter=T.LinearFilter;/* 1024 x 512 RGBA8 = 2 MB on the GPU, no mip chain (the owner's memory limit) */uni.uMap.value=map;}
  else if(step===2){const src=linkedTexturedMaterial(scene,renderer);
   if(!src&&tries<60){tries++;timer=setTimeout(()=>{timer=0;if(!gone)raf=requestAnimationFrame(tick);},1000);return;}
   if(src){const c=src.clone() as T.MeshStandardMaterial;c.map=map;map!.colorSpace=(src as T.MeshStandardMaterial).map!.colorSpace;c.color.set('#ffffff');if('emissive' in c)c.emissive.set('#000000');bandMat=c;}
   else{map!.colorSpace=T.SRGBColorSpace;bandMat=new T.MeshLambertMaterial({map});stats.programs=3;}
   bandMat.name='s2-globe-band';renderer.initTexture(map!);}
  else if(step===3){group=new T.Group();group.name='s2-globe';group.position.set(G.x,G.y+G.cy,G.z);
   sphereMat=makeSphereMat();Object.assign(sphereMat.uniforms,uni);sphere=new T.Mesh(new T.SphereGeometry(G.r,SEG.w,SEG.h),sphereMat);sphere.name='s2-globe-sphere';
   glowMat=makeGlowMat();Object.assign(glowMat.uniforms,uni);built=data;glow=new T.Mesh(glowGeo(data),glowMat);glow.name='s2-globe-glow';glow.frustumCulled=true;glow.renderOrder=2;
   sphere.add(glow);group.add(sphere);
   rim=new T.Mesh(rimGeo(),bandMat!);rim.name='s2-globe-rim';rim.position.set(G.x,G.y+.67,G.z);
   screens=new T.Mesh(screensGeo(),bandMat!);screens.name='s2-globe-screens';screens.matrixAutoUpdate=false;
   for(const m of [sphere,glow,rim,screens]){m.castShadow=false;m.receiveShadow=false;}}
  else if(step===4){if(!cam){wait=true;}else if(!compiling){compiling=true;const c0=performance.now(),tmp=new T.Group();tmp.add(group!,rim!,screens!);
    const done=()=>{stats.compileMs=+(performance.now()-c0).toFixed(1);if(gone)return;scene.add(group!,rim!,screens!);rim!.updateMatrix();shown=true;stats.shownAt=performance.now();
     stats.tris=[sphere!,glow!,rim!,screens!].reduce((a,m)=>a+(m.geometry.index?m.geometry.index.count:m.geometry.getAttribute('position').count)/3,0);};
    const r=renderer as T.WebGLRenderer&{compileAsync?:(o:T.Object3D,c:T.Camera,s?:T.Object3D|null)=>Promise<unknown>};
    (r.compileAsync?r.compileAsync(tmp,cam,scene as T.Scene):Promise.resolve(r.compile(tmp,cam,scene as T.Scene))).then(done,done);return;}}
  if(wait){raf=requestAnimationFrame(tick);return;}
  step++;if(step<=4)raf=requestAnimationFrame(tick);void t0;};
 raf=requestAnimationFrame(tick);
 const camPos=new T.Vector3(),anchor=new T.Vector3(),toC=new T.Vector3();
 return {
  stats,get ready(){return shown;},/** measurement only (the cost runs: with / without): hide every globe draw */hide(h:boolean){forceHide=h;},get near(){return near?.stat??null;},place:G,
  update(c:StoreFrontsUpdate):{key:string;distance:number}|null{if(gone)return null;cam=c.camera;
   near=null;let best:number=GLOBE_RANGE.reach;if(shown&&c.onFoot&&c.canEnter&&!globePanel.get())for(const k of G.kiosks){const d=Math.hypot(c.x-(k.x+Math.sin(k.yaw)*1.4),c.z-(k.z+Math.cos(k.yaw)*1.4));if(d<best){best=d;near=k;}}
   const el=goEl&&goEl.isConnected?goEl:(goEl=c.ui<HTMLButtonElement>('[data-s2globe-go]')??document.querySelector<HTMLButtonElement>('[data-s2globe-go]'));
   if(el){let hidden=!(near&&c.focusKey===GLOBE_FOCUS_KEY);if(!hidden&&near){anchor.set(near.x,G.y+2.9,near.z).project(c.camera);hidden=anchor.z< -1||anchor.z>1;
     if(!hidden){c.place(el,Math.max(90,Math.min(c.width-90,(anchor.x+1)*c.width/2)),Math.max(90,Math.min(c.height-160,(1-anchor.y)*c.height/2)));if(el.dataset.s2globeGo!==near.stat)el.dataset.s2globeGo=near.stat;}}
    c.hide(el,hidden);}
   if(shown){c.camera.getWorldPosition(camPos);const d=camPos.distanceTo(group!.position),on=d<GLOBE_RANGE.far&&!forceHide;
    group!.visible=on;rim!.visible=screens!.visible=on&&d<GLOBE_RANGE.near;glow!.visible=on&&d<GLOBE_RANGE.near&&uni.uFade.value<.3;/* the follow camera inside / behind the ball: no sparkle quads in its face */
    if(on){const t=performance.now()/1000;uni.uTime.value=t%3600;sphere!.rotation.y=(t%GLOBE_RANGE.turnS)/GLOBE_RANGE.turnS*Math.PI*2;rim!.rotation.y=-(t%GLOBE_RANGE.rimTurnS)/GLOBE_RANGE.rimTurnS*Math.PI*2;rim!.updateMatrix();
     uni.uNight.value=STADIUM_NIGHT.value;uni.uDusk.value=COMIC_DUSK.value>0&&STADIUM_NIGHT.value<.5?1:0;
     // the follow camera inside / right behind the ball: screen-door it (the island's see-through rule for what stands between camera and player)
     toC.copy(camPos).sub(group!.position);const inside=toC.length()<G.r+1.5;let between=false;
     if(!inside){const px=c.x-camPos.x,py=G.y+1-camPos.y,pz=c.z-camPos.z,l2=px*px+py*py+pz*pz,tt=Math.max(0,Math.min(1,-(toC.x*px+toC.y*py+toC.z*pz)/(l2||1)));
      between=Math.hypot(toC.x+px*tt,toC.y+py*tt,toC.z+pz*tt)<G.r*.92&&tt<.97;}
     uni.uFade.value+=((inside?.9:between?.65:0)-uni.uFade.value)*.2;if(uni.uFade.value<.01)uni.uFade.value=0;
     if(data&&painted!==data){painted=data;paintTickers();paintCards();map!.needsUpdate=true;}if(data&&built!==data){built=data;const old=glow!.geometry;glow!.geometry=glowGeo(data);old.dispose();
      stats.tris=[sphere!,glow!,rim!,screens!].reduce((a,m)=>a+(m.geometry.index?m.geometry.index.count:m.geometry.getAttribute('position').count)/3,0);}}
    stats.draws=on?1+(glow!.visible?1:0)+(rim!.visible?2:0):0;}
   return near?{key:GLOBE_FOCUS_KEY,distance:best}:null;},
  dispose(){gone=true;if(raf)cancelAnimationFrame(raf);if(timer)clearTimeout(timer);for(const o of [group,rim,screens])o?.removeFromParent();
   for(const m of [sphere,glow,rim,screens])m?.geometry.dispose();sphereMat?.dispose();glowMat?.dispose();bandMat?.dispose();map?.dispose();
   if(goEl)goEl.hidden=true;globePanel.close();}};}

function mergeAll(parts:T.BufferGeometry[]){let n=0,ni=0;for(const p of parts){n+=p.getAttribute('position').count;ni+=p.index!.count;}
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),idx:number[]=[];let o=0;
 for(const p of parts){const P=p.getAttribute('position'),N=p.getAttribute('normal'),U=p.getAttribute('uv');pos.set(P.array as Float32Array,o*3);nor.set(N.array as Float32Array,o*3);uv.set(U.array as Float32Array,o*2);
  {const ia=p.index!.array;for(let j=0;j<ia.length;j++)idx.push(ia[j]+o);}o+=P.count;p.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);
 g.computeBoundingSphere();void ni;return g;}

// ---- shaders (ours; a toy-globe look in the island's palette) ---------------------------------------------------------------------
const SPHERE_VS=`#include <common>
#include <fog_pars_vertex>
varying vec2 vUv;varying vec3 vN;varying vec3 vV;
void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=cameraPosition-w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`;
// bands: v = latitude (0 south .. 1 north); the atlas's top half: R continents (equirectangular), G the wordmark strip (rows 0..127),
// B three ticker strips (rows 0..63 / 64..127 / 128..191: pill 0.5, letters on a pill 1.0 in sRGB -> ~0.22 / 1.0 linear)
const f1=(n:number)=>Number.isInteger(n)?n.toFixed(1):String(n);
/** the shader's band calls, from BANDS (wordmark bands take a quarter-turn offset each, so the three never line up) */
function bandCalls(){let w=0;return BANDS.map(([c,h,kind,k,dir])=>kind===0?`col=word(col,${f1(c)},${f1(h)},${f1(k)},${f1(dir)},${f1(.25*w++)});`:`col=tick(col,${f1(c)},${f1(h)},${f1(k)},${f1(dir)},${f1(kind-1)});`).join('');}
const SPHERE_FS=`#include <common>
#include <fog_pars_fragment>
uniform sampler2D uMap;uniform float uTime,uNight,uDusk,uFade;uniform vec3 uOcean,uLand,uBandBg,uCream,uGold,uInk,uRim;
varying vec2 vUv;varying vec3 vN;varying vec3 vV;
float bandT(float c,float h){return (vUv.y-(c-h))/(2.*h);}
vec3 word(vec3 base,float c,float h,float k,float dir,float off){float t=bandT(c,h);if(t<0.||t>1.)return base;
 float g=texture2D(uMap,vec2(vUv.x*k+dir*uTime*.006+off,1.-(1.-t)*.25)).g;vec3 bg=mix(base,uBandBg,.62);vec3 col=mix(bg,uCream*(1.+.6*uNight),smoothstep(.25,.6,g));
 return (t<.04||t>.96)?uGold:col;}
vec3 tick(vec3 base,float c,float h,float k,float dir,float row){float t=bandT(c,h);if(t<0.||t>1.)return base;
 float b=texture2D(uMap,vec2(vUv.x*k+dir*uTime*.004,1.-(row+(1.-t))*.125)).b;vec3 col=mix(base,uBandBg,.5);col=mix(col,uGold,smoothstep(.06,.16,b));return mix(col,uInk,smoothstep(.45,.85,b));}
void main(){
 if(uFade>0.){float th=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(th<uFade)discard;}
 float land=smoothstep(.3,.7,texture2D(uMap,vec2(vUv.x,.5+.5*vUv.y)).r);
 vec3 col=mix(uOcean,uLand,land);
 ${bandCalls()}
 vec3 N=normalize(vN),V=normalize(vV);float sun=.74+.26*max(dot(N,normalize(vec3(.35,.8,.45))),0.);
 float light=1.-.22*uDusk-.4*uNight;col*=sun*light;
 float f=pow(1.-max(dot(N,V),0.),3.);col+=uRim*f*(.35*(1.-uDusk)+.9*uNight);
 gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`;
// points (kind 0: a sparkle quad on the surface, aQ.xy its corner) and arcs (kind 1: great circle lifted by aW.x, 2: a high loop):
// ribbons built in view space so they stay ~3 px wide at any distance (polish2-P3: was ~1.5); a head runs along each arc with a fading trail
const GLOW_VS=`uniform float uR,uTime,uNight,uDusk;attribute vec4 aP;attribute vec4 aQ;attribute vec2 aW;
varying vec2 vC;varying float vA;varying float vK;
vec3 dirOf(float lon,float lat){return vec3(cos(lat)*cos(lon),sin(lat),-cos(lat)*sin(lon));}
vec3 arcAt(vec3 a,vec3 b,float s,float lift){float d=acos(clamp(dot(a,b),-1.,1.));vec3 p=d<1e-3?mix(a,b,s):(sin((1.-s)*d)*a+sin(s*d)*b)/sin(d);return normalize(p)*uR*(1.+lift*sin(3.14159265*s));}
void main(){float kind=aQ.z,seed=aQ.w;vK=kind;vec3 a=dirOf(aP.x,aP.y);
 if(kind<.5){float tw=.6+.4*sin(uTime*(2.2+seed*2.)+seed*40.);vec4 mv=modelViewMatrix*vec4(a*uR*1.012,1.);float sz=max(aW.x*(.8+.35*tw),(.006+.004*uNight)*-mv.z);
  mv.xy+=aQ.xy*sz;vC=aQ.xy;vA=aW.y*tw;gl_Position=projectionMatrix*mv;return;}
 vec3 b=dirOf(aP.z,aP.w);float s=aQ.x;vec4 m0=modelViewMatrix*vec4(arcAt(a,b,s,aW.x),1.),m1=modelViewMatrix*vec4(arcAt(a,b,min(s+.02,1.),aW.x),1.),m2=modelViewMatrix*vec4(arcAt(a,b,max(s-.02,0.),aW.x),1.);
 vec2 dir=normalize(m1.xy-m2.xy+1e-5);float w=max(kind>1.5?.16:.12,.0044*-m0.z);m0.xy+=vec2(-dir.y,dir.x)*aQ.y*w;
 float h=fract(uTime*(kind>1.5?.07:.11)*(.7+.6*seed)+seed)*1.45,L=kind>1.5?.45:.32;float tr=(s<=h&&s>=h-L)?pow((s-(h-L))/L,1.6):0.;
 vC=vec2(0.,aQ.y);vA=.1+.9*tr;gl_Position=projectionMatrix*m0;}`;
const GLOW_FS=`uniform vec3 uPoint,uArc,uLoop;uniform float uNight,uDusk;varying vec2 vC;varying float vA;varying float vK;
void main(){float boost=1.+2.2*uNight-.25*uDusk;
 if(vK<.5){float d=dot(vC,vC);if(d>1.)discard;float core=exp(-d*7.),star=max(0.,1.-abs(vC.x)*7.)*max(0.,1.-abs(vC.y))+max(0.,1.-abs(vC.y)*7.)*max(0.,1.-abs(vC.x));
  float a=clamp((core+.55*star)*vA,0.,1.);gl_FragColor=vec4(uPoint*a*boost,a*(.35+.3*uNight));}
 else{float e=1.-abs(vC.y);float a=clamp(vA*(.35+.65*e),0.,1.);vec3 c=vK>1.5?uLoop:uArc;gl_FragColor=vec4(c*a*boost,a*(.55+.25*uNight));}
#include <colorspace_fragment>
}`;
