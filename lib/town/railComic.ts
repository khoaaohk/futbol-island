/**
 * Comic look: the rail-side kit (rollout, Nov 27 2026 night; owner shots OURS-263 to 269: "that's the level of details we need to
 * have everywhere", "everything feels more custom and different and not generic"). Runs ONLY with ?look=comic, above the lowest
 * heat tier, from buildTrainWorld. Everything here is painted geometry merged into the chunk batches (white paint x `vertexTint`,
 * world.ts batchObject): no material, no light, no per-frame work. Added draws: ONE textured mesh for all the station art (one
 * 1024 px canvas) and one small lit paint for the platform lamps' glass.
 *  - Track: a light shoulder edge and scattered stones on the ballast, a dark foot under each rail and a light running edge on its
 *    head, weeds between the sleepers in patches, and trackside kit placed by position: mileposts (3 kinds), relay cabinets
 *    (3 kinds), a signal either side of every station, warning boards before the crossings, a lidded cable trough near stations,
 *    low post-and-rope edging on some stretches.
 *  - Trestle: sleeper bodies (they were top faces only), outer stringers, guard timbers, a handrail on outriggers on the seaward
 *    side (outside the train's envelope; it is NOT a walkway: no floor, so nothing looks walkable that is not), and at every bent
 *    pile caps, a waterline stain and salt line, raked timber fender piles with a waling and cross-bracing. No collider changes
 *    (every added pile is inside the existing columns' swim reach).
 *  - Stations (North, West Beach, South, Summit; Coral Cay is the café agent's): roof tile ribs, accent fascia and gutter, eave
 *    brackets, ticket-window mullions and counter, a striped valance, a painted name board on the lintel, a poster board and a
 *    timetable board with our own art (invented clubs, a football line on each), platform joints and tactile bars, two lamps
 *    (pools via STATION_LANTERNS), a bin, planters and one-off props.
 *  - Ground beside the line: pebbles, shells, driftwood, grass clumps and flowers, by position.
 * No colliders are added (small kit stands on the pole line or the platform's back edge).
 */
import * as T from 'three';
import type {TrainTools} from './trainWorld';
import {CLOTH_FLAG,COMIC_PAINT as K,rnd,seedAt,edgeClump,sandBits,planter,crate,lifebuoy,surfboard,awning,football,PaintSoup,streetBin,streetLamp,streetBench,noticeBoard as boardKit,hangingShirt,turnstile,fingerpost,bollardBell,luggagePile,coralPot,type LampKind,type BinKind,type BenchKind,type PotKind} from './comicProps';
import {TRACK,TRACK_DS,TrackKind,onSummitTrackS,inSouthBridgeS,TRAIN_STATIONS,TRAIN_CROSSINGS,TUNNEL,STATION_HALF,STATION_PLATFORM_Y,trackAt,leftNormal,wrapS,type TrainStation} from './trainTrack';
import {STAMP_STAND_U,trainLayout,PIER_COLUMN_OFFSET,PIER_COLUMN_HALF,MAIN_COLUMN_HALF} from './trainLayout';
import {summitGround} from './summitIsle';
import {onLand} from './landmass';
import {onWalkPath} from './westParkLayout';

type V=number[];
/** The painted triangle soup (moved to comicProps.ts with the general props, Nov 28). */
const Soup=PaintSoup;type Soup=PaintSoup;

export type RailComicContext={tools:TrainTools;lite:boolean;poles:number[];
 dims:{ballastTop:number;sleeperTop:number;railTop:number;gauge:number};
 lanterns:{x:number;y:number;z:number;floor:number;wx:number;wz:number}[]};
/** Counts for the handoff / a console check (`window.__railComic`). */
export const RAIL_COMIC_STATS={triangles:0,meshes:0,art:0,/** station kit triangles by id (paint + lamp glass, not the art quads) */stations:{} as Record<string,number>,/** review spots: [name, x, z, tx, tz] (trestle rows every 80 m, the stations, the crossings) */spots:[] as (string|number)[][],/** review frames: [id, cx, cz, tx, tz, house-side nx, nz, platform top] */frames:[] as (string|number)[][]};

/** Each station's identity (stations pass, Nov 28 2026: every stop on the line dressed from the kit, none alike): accent paints, its
 *  invented club, name-board style, crest, poster motif, two posters (title, second line, a football line), the lamp pair, bin, bench
 *  and pot mix, and its one-off props (`prop`: pieces that exist at no other station). */
type Identity={accent:string;dark:string;cream:string;club:string;crest:'round'|'shield'|'diamond'|'hex'|'star';motif:'sun'|'stripes'|'waves'|'peaks'|'reef';
 board:'enamel'|'stadium'|'harbour'|'carved'|'mosaic';posters:readonly (readonly [string,string,string])[];prop:'surf'|'balls'|'buoy'|'flags'|'reef';
 lamps:readonly [LampKind,LampKind];bin:BinKind;bench:BenchKind;benchPaint:string;pots:readonly PotKind[];/** the roof's two tile paints (alternate courses) */roof:readonly [string,string]};
const IDENTITY:Record<string,Identity>={
 north:{accent:'#e4505a',dark:'#8f2f3c',cream:'#fbf1dc',club:'North Beach Gulls',crest:'round',motif:'sun',board:'enamel',prop:'surf',lamps:['box','lantern'],bin:'drum',bench:'slatted',benchPaint:'#e0b983',pots:['barrel','terracotta','crate','bucket'],
  roof:['#b8574a','#cc6b57'],
  posters:[['GULLS v TIDE','Saturday 3 pm · beach pitch','Throw-in: both feet on the ground'],['BAREFOOT 7s','Every evening at low tide','7-a-side: no offside, more touches']]},
 west:{accent:'#2f5f8f',dark:'#1d3c5e',cream:'#f4efe2',club:'Drip FC',crest:'shield',motif:'stripes',board:'stadium',prop:'balls',lamps:['globe','globe'],bin:'dome',bench:'scroll',benchPaint:'#2f5f8f',pots:['glazed','tall','glazed','tall'],
  roof:['#3d5878','#4c6a8d'],
  posters:[['MATCH DAY','Drip FC v Summit Goats','Kick-off: the ball must move forward or back'],['STADIUM TOUR','Tunnel · dugout · centre spot','The centre circle keeps rivals 9.15 m away']]},
 south:{accent:'#3f8f8a',dark:'#255f60',cream:'#f6f0df',club:'Harbour Lights',crest:'diamond',motif:'waves',board:'harbour',prop:'buoy',lamps:['swan','swan'],bin:'slatted',bench:'backless',benchPaint:'#3f8f8a',pots:['bucket','barrel','bucket','barrel'],
  roof:['#3f7f78','#4f948a'],
  posters:[['FERRY CUP','Final · Sunday at the pier','A draw? Extra time, then penalties'],['THE BALL','Its story, at the museum','Size 5: 68 to 70 cm round']]},
 summit:{accent:'#ea8a3e',dark:'#a4522f',cream:'#fbf3e0',club:'Summit Goats',crest:'hex',motif:'peaks',board:'carved',prop:'flags',lamps:['lantern','lantern'],bin:'slatted',bench:'log',benchPaint:'#7a5436',pots:['crate','terracotta','crate','terracotta'],
  roof:['#7a5436','#8f6845'],
  posters:[['NIGHT 5s','Under the lights · every Friday','5-a-side: kick-ins, no throw-ins'],['HILL RUNS','Train like a full-back','Full-backs sprint the whole touchline']]},
 cay:{accent:'#d45d9c',dark:'#7e3563',cream:'#fdf0ea',club:'Cay Corals',crest:'star',motif:'reef',board:'mosaic',prop:'reef',lamps:['swan','globe'],bin:'dome',bench:'slatted',benchPaint:'#d45d9c',pots:['glazed','bucket','terracotta','glazed'],
  roof:['#4d8fc0','#62a6d2'],
  posters:[['REEF CUP','Hostel pitch · Sunday sunrise','Back-pass? The keeper may not pick it up'],['HALF-TIME','Fresh oranges from the Cay farm','Half-time lasts up to 15 minutes']]},
};
/** rail-stops (lag_stadium2): halts carry no comic station art (no house): rows only for the dressed stations (+0 texture height). */
const ARTS=TRAIN_STATIONS.filter(st=>!st.halt);
const ART_ROW=256,ART_H=ART_ROW*ARTS.length,NAME={x:0,y:0,w:600,h:100},TIME={x:0,y:104,w:300,h:152},ROUTE={x:304,y:104,w:296,h:152},POSTER=[{x:604,y:0,w:200,h:256},{x:808,y:0,w:200,h:256}] as const;

function drawArt(ids:readonly TrainStation[]):HTMLCanvasElement{
 const cv=document.createElement('canvas');cv.width=1024;cv.height=ART_H;const g=cv.getContext('2d');if(!g)return cv;
 const sans='system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',brush=`"IslandBrush", ${sans}`,ink='#2c2433';
 const ball=(x:number,y:number,r:number,fill='#fff')=>{g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.fillStyle=ink;for(let k=0;k<5;k++){const a=k*Math.PI*2/5-Math.PI/2;g.beginPath();g.arc(x+Math.cos(a)*r*.62,y+Math.sin(a)*r*.62,r*.2,0,Math.PI*2);g.fill();}g.beginPath();g.arc(x,y,r*.24,0,Math.PI*2);g.fill();};
 const crest=(kind:string,x:number,y:number,r:number,a:string,d:string)=>{g.fillStyle=d;g.beginPath();
  if(kind==='round')g.arc(x,y,r,0,Math.PI*2);else if(kind==='shield'){g.moveTo(x-r,y-r);g.lineTo(x+r,y-r);g.lineTo(x+r,y+r*.2);g.quadraticCurveTo(x+r*.9,y+r,x,y+r*1.15);g.quadraticCurveTo(x-r*.9,y+r,x-r,y+r*.2);}
  else if(kind==='star'){for(let k=0;k<10;k++){const t=k*Math.PI/5-Math.PI/2,q=k%2?r*.5:r*1.12;g[k?'lineTo':'moveTo'](x+Math.cos(t)*q,y+Math.sin(t)*q);}}
  else{const m=kind==='diamond'?4:6;for(let k=0;k<m;k++){const t=k*Math.PI*2/m-Math.PI/2;g[k?'lineTo':'moveTo'](x+Math.cos(t)*r*1.08,y+Math.sin(t)*r*1.08);}}
  g.closePath();g.fill();g.strokeStyle='#fff';g.lineWidth=r*.1;g.stroke();g.fillStyle=a;g.fillRect(x-r*.5,y+r*.34,r,r*.13);ball(x,y-r*.08,r*.42);};
 const motif=(kind:string,x:number,y:number,w:number,h:number,a:string,d:string,cream:string)=>{g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle=a;g.fillRect(x,y,w,h);
  if(kind==='sun'){g.fillStyle=cream;g.beginPath();g.arc(x+w*.5,y+h*.62,w*.36,0,Math.PI*2);g.fill();g.fillStyle=d;g.fillRect(x,y+h*.78,w,h);g.fillStyle=cream;for(let k=0;k<3;k++)g.fillRect(x+w*.1,y+h*(.83+k*.06),w*.8-k*w*.2,h*.018);}
  else if(kind==='stripes'){g.fillStyle=d;for(let k=-2;k<8;k++){g.beginPath();g.moveTo(x+k*w*.22,y+h);g.lineTo(x+k*w*.22+w*.11,y+h);g.lineTo(x+k*w*.22+w*.11+h*.5,y);g.lineTo(x+k*w*.22+h*.5,y);g.fill();}}
  else if(kind==='waves'){for(let k=0;k<4;k++){g.fillStyle=k%2?d:cream;g.beginPath();g.moveTo(x,y+h);for(let q=0;q<=12;q++)g.lineTo(x+w*q/12,y+h*(.56+k*.11)+Math.sin(q*1.3+k*2)*h*.03);g.lineTo(x+w,y+h);g.fill();}}
  else if(kind==='reef'){g.fillStyle='#4d9fd0';g.fillRect(x,y,w,h);g.fillStyle='#7cc0e4';for(let k=0;k<5;k++)g.fillRect(x,y+h*(.1+k*.13),w,h*.025);
   g.fillStyle=cream;g.fillRect(x,y+h*.84,w,h*.16);g.strokeStyle=a;g.lineCap='round';
   for(const [bx,bh,lw] of [[.22,.5,9],[.5,.62,11],[.8,.44,8]] as const){g.lineWidth=lw;g.beginPath();g.moveTo(x+w*bx,y+h*.86);g.lineTo(x+w*bx,y+h*(.86-bh*.5));g.lineTo(x+w*(bx-.08),y+h*(.86-bh*.8));g.moveTo(x+w*bx,y+h*(.86-bh*.5));g.lineTo(x+w*(bx+.07),y+h*(.86-bh));g.moveTo(x+w*bx,y+h*(.86-bh*.25));g.lineTo(x+w*(bx+.1),y+h*(.86-bh*.45));g.stroke();}
   g.fillStyle=d;for(const [fx,fy,fs] of [[.35,.3,1],[.66,.2,.8]] as const){g.beginPath();g.ellipse(x+w*fx,y+h*fy,w*.07*fs,h*.05*fs,0,0,Math.PI*2);g.fill();g.beginPath();g.moveTo(x+w*(fx+.06*fs),y+h*fy);g.lineTo(x+w*(fx+.11*fs),y+h*(fy-.04*fs));g.lineTo(x+w*(fx+.11*fs),y+h*(fy+.04*fs));g.fill();}}
  else{g.fillStyle=d;g.beginPath();g.moveTo(x,y+h);g.lineTo(x+w*.28,y+h*.38);g.lineTo(x+w*.5,y+h*.7);g.lineTo(x+w*.74,y+h*.3);g.lineTo(x+w,y+h*.75);g.lineTo(x+w,y+h);g.fill();g.fillStyle=cream;g.beginPath();g.moveTo(x+w*.74,y+h*.3);g.lineTo(x+w*.67,y+h*.42);g.lineTo(x+w*.75,y+h*.39);g.lineTo(x+w*.82,y+h*.43);g.fill();}
  g.restore();};
 const fit=(text:string,font:(px:number)=>string,px:number,w:number)=>{g.font=font(px);while(px>8&&g.measureText(text).width>w){px-=1;g.font=font(px);}};
 for(const st of ids){const r=ARTS.indexOf(st),I=IDENTITY[st.id];if(!I||r<0)continue;const y0=r*ART_ROW,title=(st.id==='north'?'North Beach':st.name).toUpperCase();
  // the name board: a painted plank in the station's accent, its club crest, the name, the stop line
  {const {x,w,h}=NAME,y=y0+NAME.y,navy=I.board!=='enamel'&&I.board!=='mosaic';g.fillStyle=navy?I.dark:I.cream;g.fillRect(x,y,w,h);g.fillStyle=I.accent;
   if(I.board==='mosaic'){const tiles=[I.accent,'#4d9fd0',I.cream,'#f4cc4c'];for(let k=0;k*12<w;k++){g.fillStyle=tiles[k%4];g.fillRect(x+k*12,y,11,8);g.fillStyle=tiles[(k+2)%4];g.fillRect(x+k*12,y+h-8,11,8);}g.fillStyle=I.accent;}
   else{g.fillRect(x,y,w,7);g.fillRect(x,y+h-7,w,7);}
   if(I.board==='stadium'){g.save();g.beginPath();g.rect(x+w-118,y+7,118,h-14);g.clip();for(let k=0;k<5;k++){g.fillStyle=k%2?"#ffffff":I.accent;g.beginPath();g.moveTo(x+w-170+k*36,y+h);g.lineTo(x+w-152+k*36,y+h);g.lineTo(x+w-102+k*36,y);g.lineTo(x+w-120+k*36,y);g.fill();}g.restore();}
   else if(I.board==='harbour'){g.save();g.strokeStyle=I.cream;g.lineWidth=3;g.setLineDash([10,6]);g.strokeRect(x+12,y+12,w-24,h-24);g.restore();}
   else if(I.board==='carved'){g.fillStyle='rgba(0,0,0,.16)';for(let k=1;k<3;k++)g.fillRect(x,y+k*h/3,w,2);g.fillStyle='rgba(255,255,255,.08)';for(let k=0;k<9;k++)g.fillRect(x+40+k*61,y+10+((k*37)%60),34,2);g.fillStyle=I.cream;for(const [nx,ny] of [[10,14],[w-10,14],[10,h-14],[w-10,h-14]])g.fillRect(x+nx-3,y+ny-3,6,6);}
   g.fillStyle=I.accent;g.fillStyle=navy?I.accent:I.dark;g.fillRect(x,y+h-13,w,3);
   crest(I.crest,x+58,y+h/2-2,30,I.accent,navy?ink:I.dark);g.textAlign='left';g.textBaseline='middle';g.fillStyle=navy?'#fff':ink;fit(title,px=>`800 ${px}px ${brush}`,54,w-240);g.fillText(title,x+108,y+42);
   g.fillStyle=navy?I.cream:I.dark;g.font=`700 17px ${sans}`;g.fillText(`Island Line · stop ${st.number} · home of ${st.id==='west'?'the Stadium':I.club}`/* Dec 14 2026 (owner): the stadium stop names no club / sponsor */,x+110,y+77,w-230);
   g.fillStyle=I.accent;g.beginPath();g.arc(x+w-56,y+h/2,30,0,Math.PI*2);g.fill();g.fillStyle='#fff';g.textAlign='center';g.font=`800 38px ${sans}`;g.fillText(String(st.number),x+w-56,y+h/2+2);}
  // the timetable: the next trains, every 2 minutes
  {const {x,w,h}=TIME,y=y0+TIME.y,next=TRAIN_STATIONS[(TRAIN_STATIONS.indexOf(st)+1)%TRAIN_STATIONS.length];g.fillStyle=I.cream;g.fillRect(x,y,w,h);g.fillStyle=I.dark;g.fillRect(x,y,w,34);g.fillStyle='#fff';g.textAlign='left';g.textBaseline='middle';g.font=`800 20px ${sans}`;g.fillText('DEPARTURES',x+10,y+18);
   g.textAlign='right';g.font=`700 14px ${sans}`;g.fillText(`to ${next.name}`,x+w-10,y+18);g.textAlign='center';
   for(let k=0;k<12;k++){const cx=x+38+(k%4)*74,cy=y+56+Math.floor(k/4)*27;if(Math.floor(k/4)%2===0){g.fillStyle='rgba(0,0,0,.06)';if(k%4===0)g.fillRect(x+4,cy-13,w-8,26);}g.fillStyle=ink;g.font=`700 19px ${sans}`;g.fillText(`${15+Math.floor(k/4)}:${String((k%4)*2+st.number*8%10).padStart(2,'0')}`,cx,cy);}
   g.fillStyle=I.accent;g.fillRect(x,y+h-24,w,24);g.fillStyle='#fff';g.font=`800 14px ${sans}`;g.fillText('Every 2 minutes · free ride',x+w/2,y+h-11);}
  // the route: five stops, this one ringed
  {const {x,w,h}=ROUTE,y=y0+ROUTE.y;g.fillStyle='#fffaf0';g.fillRect(x,y,w,h);g.fillStyle=ink;g.textAlign='left';g.textBaseline='middle';g.font=`800 18px ${sans}`;g.fillText('ISLAND LINE',x+10,y+19);
   g.strokeStyle='#2f7d5b';g.lineWidth=7;g.beginPath();g.moveTo(x+30,y+78);g.lineTo(x+w-30,y+78);g.stroke();g.textAlign='center';
   TRAIN_STATIONS.forEach((s2,k)=>{const cx=x+30+(w-60)*k/(TRAIN_STATIONS.length-1),here=s2===st;g.fillStyle=here?I.accent:'#fff';g.strokeStyle=here?ink:'#2f7d5b';g.lineWidth=4;g.beginPath();g.arc(cx,y+78,here?13:9,0,Math.PI*2);g.fill();g.stroke();
    g.fillStyle=here?'#fff':ink;g.font=`800 ${here?15:11}px ${sans}`;g.fillText(String(s2.number),cx,y+79);g.fillStyle=ink;g.font=`${here?800:600} ${here?13:11}px ${sans}`;g.fillText(s2.name.split(' ')[0],cx,y+(k%2?52:106));});
   g.fillStyle=I.dark;g.font=`italic 700 13px ${sans}`;g.fillText(`${st.number} · ${st.shirt}`,x+w/2,y+h-13,w-12);}
  // two posters: our own clubs and fixtures, each with one football line
  I.posters.forEach((po,k)=>{const {x,w,h}=POSTER[k],y=y0,alt=k===1;g.fillStyle=I.cream;g.fillRect(x,y,w,h);motif(alt?(['waves','peaks','sun','stripes','waves'] as const)[r%5]:I.motif,x+8,y+8,w-16,h*.5,alt?I.dark:I.accent,alt?I.accent:I.dark,I.cream);
   if(!alt)crest(I.crest,x+w-42,y+44,22,I.accent,ink);else ball(x+44,y+46,20);
   g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';fit(po[0],px=>`800 ${px}px ${brush}`,34,w-18);g.fillText(po[0],x+w/2,y+h*.5+34);
   g.fillStyle=I.dark;fit(po[1],px=>`700 ${px}px ${sans}`,15,w-16);g.fillText(po[1],x+w/2,y+h*.5+62);
   g.fillStyle=alt?I.accent:I.dark;g.fillRect(x+8,y+h-50,w-16,42);g.fillStyle='#fff';const words=po[2].split(' '),half=Math.ceil(words.length/2),l1=words.slice(0,half).join(' '),l2=words.slice(half).join(' ');
   fit(l1.length>l2.length?l1:l2,px=>`700 ${px}px ${sans}`,14,w-26);g.fillText(l1,x+w/2,y+h-37);g.fillText(l2,x+w/2,y+h-20);});}
 return cv;}

export function buildRailComic(ctx:RailComicContext){
 const {tools,poles,dims}=ctx,{put}=tools,BT=dims.ballastTop,ST=dims.sleeperTop,RT=dims.railTop,GA=dims.gauge;
 const L=trainLayout(),KD=L.profile.kind,BED=L.profile.bed,n=TRACK.n,DS=TRACK_DS;
 const pt=(i:number)=>{const k=((i%n)+n)%n;return {x:TRACK.x[k],z:TRACK.z[k],tx:TRACK.tx[k],tz:TRACK.tz[k],bed:BED[k],kind:KD[k],s:k*DS};};
 type Pt=ReturnType<typeof pt>;
 const off=(p:{x:number;z:number;tx:number;tz:number},v:number,y:number)=>[p.x+p.tz*v,y,p.z-p.tx*v];
 const dist=(s:number,at:number)=>Math.abs(wrapS(s-at+TRACK.length/2)-TRACK.length/2);
 const stationNear=(s:number,pad:number)=>TRAIN_STATIONS.some(st=>dist(s,st.s)<STATION_HALF+pad),xingNear=(s:number,pad:number)=>TRAIN_CROSSINGS.some(c=>dist(s,c.s)<c.width/2+pad);
 const portalNear=(s:number,pad:number)=>s>TUNNEL.west.s-pad&&s<TUNNEL.east.s+pad;
 const ground=(x:number,z:number,s:number)=>onSummitTrackS(s)?Math.max(0,summitGround(x,z)):0;
 const land=(i:number)=>pt(i).kind===TrackKind.Land&&pt(i+1).kind===TrackKind.Land,sea=(i:number)=>pt(i).kind===TrackKind.Sea&&pt(i+1).kind===TrackKind.Sea;
 const emit=(g:Soup,ox:number,oz:number,cast:boolean)=>{if(!g.p.length)return;const pos=new Float32Array(g.p);for(let i=0;i<pos.length;i+=3){pos[i]-=ox;pos[i+2]-=oz;}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(g.n),3));
  const m=put(geo,'#ffffff',ox,0,oz);m.userData.vertexTint=new Float32Array(g.t);{const cl=g.cl.done(g.p.length/3);if(cl)m.userData.cloth=cl;}m.userData.skipRoofObstacle=true;m.userData.train=true;void cast;RAIL_COMIC_STATS.triangles+=g.tris;RAIL_COMIC_STATS.meshes++;};
 RAIL_COMIC_STATS.triangles=0;RAIL_COMIC_STATS.meshes=0;RAIL_COMIC_STATS.spots=[];RAIL_COMIC_STATS.frames=[];
 for(let i=0,k=0;i<n;i+=40){const a=pt(i);RAIL_COMIC_STATS.spots.push([(a.kind===TrackKind.Sea?'sea':a.kind===TrackKind.Land?'land':'other')+(k++),+a.x.toFixed(1),+a.z.toFixed(1),+a.tx.toFixed(3),+a.tz.toFixed(3)]);}
 for(const st of TRAIN_STATIONS){const a=trackAt(st.s-12);RAIL_COMIC_STATS.spots.push([st.id,+a.x.toFixed(1),+a.z.toFixed(1),+a.tx.toFixed(3),+a.tz.toFixed(3)]);}
 TRAIN_CROSSINGS.forEach((c,k)=>{const a=trackAt(c.s-14);RAIL_COMIC_STATS.spots.push(['xing'+k,+a.x.toFixed(1),+a.z.toFixed(1),+a.tx.toFixed(3),+a.tz.toFixed(3)]);});
 const STONE=['#857e76','#aaa296','#a39b8f','#8c8690'] as const,WEED=['#7fa35c','#9dbb70','#5f8a52','#b7c97a'] as const,TIMBER='#6a513b',TIMBER_D='#4f3b2b',TIMBER_L='#8b6d50';

 // ------------------------------------------------------------------------------------------------ trackside kit builders
 const milepost=(g:Soup,p:Pt,v:number,k:number)=>{const [x,,z]=off(p,v,0),y=ground(x,z,p.s),kind=k%3,accent=[K.red,K.navy,K.teal,K.orange][k%4];
  if(kind===0){g.box(x,z,p.tx,p.tz,.07,.07,y-.05,y+.72,'#f3ecdc','#fffaf0');g.ring(x,z,p.tx,p.tz,.075,.075,y+.5,y+.62,accent);g.ring(x,z,p.tx,p.tz,.085,.085,y-.05,y+.12,'#4a4450');}
  else if(kind===1){g.cyl(x,z,.1,.085,y-.05,y+.5,6,'#d8d2c6');g.cyl(x,z,.085,0,y+.5,y+.62,6,'#f3ecdc');g.cyl(x,z,.103,.1,y+.26,y+.36,6,accent);}
  else{g.box(x,z,p.tx,p.tz,.045,.045,y-.05,y+.95,TIMBER,TIMBER_L);const q=off(p,v-Math.sign(v)*.06,0);g.box(q[0],q[2],p.tx,p.tz,.16,.014,y+.6,y+.9,'#f3ecdc');g.ring(q[0],q[2],p.tx,p.tz,.162,.016,y+.6,y+.68,accent);}};
 const cabinet=(g:Soup,p:Pt,v:number,k:number)=>{const [x,,z]=off(p,v,0),y=ground(x,z,p.s),kind=k%3,door=['#5f8f8a','#c8693f','#6f7fa8','#d9b34c'][k%4],inner=off(p,v+Math.sign(-v)*.24,0);
  if(kind===0){for(const du of [-.24,.24]){const q=[x+p.tx*du,z+p.tz*du];g.ring(q[0],q[1],p.tx,p.tz,.03,.18,y-.05,y+.3,'#5a5560');}g.box(x,z,p.tx,p.tz,.34,.22,y+.3,y+1.15,'#b9b4c4','#d5d0dc');
   g.ring(inner[0],inner[2],p.tx,p.tz,.27,.012,y+.38,y+1.07,door);for(const h of [.86,.93,1])g.ring(inner[0],inner[2],p.tx,p.tz,.2,.018,y+h,y+h+.03,'#3f3a46');g.box(x,z,p.tx,p.tz,.38,.26,y+1.15,y+1.19,'#8f8a9a','#a9a4b4');}
  else if(kind===1){g.box(x,z,p.tx,p.tz,.3,.26,y-.05,y+.8,TIMBER_L,TIMBER);const a=off(p,v-.3,y+.8),b=off(p,v+.3,y+.8),r=[x,y+1.02,z];
   for(const e of [-1,1]){const A=[a[0]+p.tx*.36*e,a[1],a[2]+p.tz*.36*e],B=[b[0]+p.tx*.36*e,b[1],b[2]+p.tz*.36*e],R=[r[0]+p.tx*.36*e,r[1],r[2]+p.tz*.36*e];g.tri(A,B,R,TIMBER_D,[x,y,z]);}
   const A0=[a[0]-p.tx*.36,a[1],a[2]-p.tz*.36],A1=[a[0]+p.tx*.36,a[1],a[2]+p.tz*.36],B0=[b[0]-p.tx*.36,b[1],b[2]-p.tz*.36],B1=[b[0]+p.tx*.36,b[1],b[2]+p.tz*.36],R0=[r[0]-p.tx*.36,r[1],r[2]-p.tz*.36],R1=[r[0]+p.tx*.36,r[1],r[2]+p.tz*.36];
   g.quad(A0,A1,R1,R0,'#566270',[x,y,z]);g.quad(B0,B1,R1,R0,'#65717f',[x,y,z]);g.ring(inner[0],inner[2],p.tx,p.tz,.16,.014,y+.08,y+.66,door);}
  else{for(const du of [-.26,.2]){const q=[x+p.tx*du,z+p.tz*du],h=du<0?.95:.7;g.box(q[0],q[1],p.tx,p.tz,.2,.16,y-.05,y+h,du<0?'#cfc8ba':'#b9b4c4','#e4dccb');const d2=[inner[0]+p.tx*du+p.tz*-.07*Math.sign(-v),inner[2]+p.tz*du-p.tx*-.07*Math.sign(-v)];g.ring(d2[0],d2[1],p.tx,p.tz,.15,.012,y+.1,y+h-.1,du<0?door:'#5a5560');}
   g.beam([x+p.tx*.5,y+.2,z+p.tz*.5],[x+p.tx*.5,y+.02,z+p.tz*.5],.03,'#3f3a46');g.beam([x+p.tx*.4,y+.55,z+p.tz*.4],[x+p.tx*.5,y+.2,z+p.tz*.5],.03,'#3f3a46');}};
 /** A colour-light signal on the pole side: a post with a ladder, a black backplate with a hood over each lamp. `dir` +1 faces trains running up the line. */
 const signal=(g:Soup,p:Pt,v:number,dir:number,k:number)=>{const [x,,z]=off(p,v,0),y=ground(x,z,p.s),H=3.5,fx=-p.tx*dir,fz=-p.tz*dir;
  g.cyl(x,z,.075,.055,y-.05,y+H,6,'#5a5560','#3f3a46');g.cyl(x,z,.13,.1,y-.05,y+.25,6,'#cfc8ba');for(const h of [.6,1,1.4,1.8,2.2])g.beam([x+p.tz*.09,y+h,z-p.tx*.09],[x+p.tz*.3,y+h,z-p.tx*.3],.014,'#3f3a46');
  g.beam([x+p.tz*.3,y+.4,z-p.tx*.3],[x+p.tz*.3,y+2.4,z-p.tx*.3],.016,'#3f3a46');
  const bx=x+fx*.09,bz=z+fz*.09;g.box(bx,bz,p.tz,-p.tx,.2,.03,y+H-.95,y+H+.05,'#2c2433','#2c2433');g.ring(bx,bz,p.tz,-p.tx,.23,.012,y+H-.98,y+H+.08,'#f3ecdc');
  [k%2?'#59c98a':'#e4505a','#f4cc4c'].forEach((c,j)=>{const cy=y+H-.25-j*.42,lx=bx+fx*.035,lz=bz+fz*.035;g.box(lx,lz,p.tz,-p.tx,.085,.012,cy-.085,cy+.085,c,c);g.box(lx+fx*.06,lz+fz*.06,p.tz,-p.tx,.11,.07,cy+.09,cy+.105,'#2c2433','#2c2433');});
  g.box(x,z,p.tx,p.tz,.12,.03,y+1.5,y+1.72,'#f3ecdc','#f3ecdc');g.ring(x,z,p.tx,p.tz,.125,.034,y+1.5,y+1.56,[K.red,K.navy,K.teal][k%3]);};
 /** A warning board before a crossing: a yellow diamond with a dark edge and a ball-and-rails mark, on a striped post (two kinds). */
 const warnBoard=(g:Soup,p:Pt,v:number,dir:number,k:number)=>{const [x,,z]=off(p,v,0),y=ground(x,z,p.s),fx=-p.tx*dir,fz=-p.tz*dir,rx=fz,rz=-fx,h=k%2?1.75:1.5;
  for(let j=0;j<5;j++)g.ring(x,z,p.tx,p.tz,.04,.04,y+j*h/5-.02,y+(j+1)*h/5,j%2?'#f3ecdc':k%2?K.red:'#2c2433');
  const c=[x+fx*.05,y+h+.2,z+fz*.05],D=(a:number,b:number,o:number)=>[c[0]+rx*a+fx*o,c[1]+b,c[2]+rz*a+fz*o],face=[x+fx*9,y+h,z+fz*9],back=[x-fx*9,y+h,z-fz*9];
  if(k%2){const r=.3;g.quad(D(-r,0,0),D(0,-r,0),D(r,0,0),D(0,r,0),'#2c2433',back);const q=.24;g.quad(D(-q,0,.012),D(0,-q,.012),D(q,0,.012),D(0,q,.012),'#f4cc4c',back);g.quad(D(-r,0,-.01),D(0,-r,-.01),D(r,0,-.01),D(0,r,-.01),'#8f8a9a',face);
   for(const a of [-.06,.06])g.quad(D(a-.015,-.13,.02),D(a+.015,-.13,.02),D(a+.015,.13,.02),D(a-.015,.13,.02),'#2c2433',back);for(const b of [-.08,0,.08])g.quad(D(-.1,b-.012,.02),D(.1,b-.012,.02),D(.1,b+.012,.02),D(-.1,b+.012,.02),'#2c2433',back);}
  else{const w=.3,hh=.22;g.quad(D(-w,-hh,0),D(w,-hh,0),D(w,hh,0),D(-w,hh,0),'#f3ecdc',back);g.quad(D(-w,-hh,-.01),D(w,-hh,-.01),D(w,hh,-.01),D(-w,hh,-.01),'#8f8a9a',face);
   g.quad(D(-w,hh-.07,.012),D(w,hh-.07,.012),D(w,hh,.012),D(-w,hh,.012),K.red,back);g.quad(D(-w,-hh,.012),D(w,-hh,.012),D(w,-hh+.07,.012),D(-w,-hh+.07,.012),K.red,back);
   for(let j=0;j<6;j++){const a=j*Math.PI/3;g.tri(D(0,0,.014),D(Math.cos(a)*.1,Math.sin(a)*.1,.014),D(Math.cos(a+1.05)*.1,Math.sin(a+1.05)*.1,.014),j%2?'#2c2433':'#f3ecdc',back);}}};
 const tuft=(g:Soup,x:number,y:number,z:number,seed:number,s=1)=>{const nb=3+Math.floor(rnd(seed,1)*3);for(let j=0;j<nb;j++){const a=rnd(seed,10+j)*6.28,h=(.14+rnd(seed,20+j)*.2)*s,w=.035*s,lean=.06+rnd(seed,30+j)*.1,cx=Math.cos(a),sz=Math.sin(a);
   g.blade([x-sz*w,y,z+cx*w],[x+sz*w,y,z-cx*w],[x+cx*lean,y+h,z+sz*lean],WEED[(j+Math.floor(rnd(seed,2)*4))%4]);}
  if(rnd(seed,3)>.72){const c=[K.yellow,'#fffaf0',K.pink,K.violet][Math.floor(rnd(seed,4)*4)],h=.2*s,r=.035*s;g.up([x-r,y+h,z],[x,y+h,z+r],[x+r,y+h,z],[x,y+h,z-r],c);g.blade([x-.008,y,z],[x+.008,y,z],[x,y+h,z],WEED[0]);}};
 const driftwood=(g:Soup,x:number,y:number,z:number,seed:number)=>{const a=rnd(seed,1)*6.28,l=.5+rnd(seed,2)*.5,c=Math.cos(a),s=Math.sin(a),A=[x-c*l,y+.05,z-s*l],B=[x+c*l,y+.09,z+s*l];g.beam(A,B,.06,'#cbb89a');
  g.beam([x+c*l*.2,y+.07,z+s*l*.2],[x+c*l*.2-s*.25,y+.2,z+s*l*.2+c*.25],.03,'#b9a586');if(rnd(seed,3)>.5)g.beam([x-c*l*.4,y+.06,z-s*l*.4],[x-c*l*.4+s*.2,y+.16,z-s*l*.4-c*.2],.025,'#d9c8ac');};

 // ------------------------------------------------------------------------------------------------ the line, chunk by chunk
 const perChunk=Math.round(100/DS);
 for(let c0=0;c0<n;c0+=perChunk){const c1=Math.min(n,c0+perChunk),mid=pt((c0+c1)>>1),ox=Math.round(mid.x),oz=Math.round(mid.z),flat=new Soup(),kit=new Soup();
  for(let i=c0;i<c1;i++){const a=pt(i),b=pt(i+1);if(a.kind===TrackKind.Tunnel||b.kind===TrackKind.Tunnel)continue;
   const h=(k:number)=>rnd(i*1.37+11,k),xing=xingNear(a.s+DS/2,DS/2),isLand=land(i),isSea=sea(i);
   // rails: a dark foot on the sleepers and a light running edge on the head
   for(const side of [-1,1]){const v=side*GA;if(!xing)flat.up(off(a,v-.15,a.bed+ST+.006),off(b,v-.15,b.bed+ST+.006),off(b,v+.15,b.bed+ST+.006),off(a,v+.15,a.bed+ST+.006),'#51473f');
    flat.up(off(a,v-side*.05,a.bed+RT+.004),off(b,v-side*.05,b.bed+RT+.004),off(b,v-side*.012,b.bed+RT+.004),off(a,v-side*.012,a.bed+RT+.004),'#f1ece0');}
   if(isLand&&!xing){const y0=a.bed+BT+.007,y1=b.bed+BT+.007;
    // ballast: a light shoulder edge, scattered stones on the bed and on the slopes
    for(const side of [-1,1])flat.up(off(a,side*1.45,y0),off(b,side*1.45,y1),off(b,side*1.33,y1),off(a,side*1.33,y0),'#aba295');
    for(let k=0;k<5;k++){const u=h(k),v=(h(k+10)-.5)*2.5,r=.035+h(k+20)*.045,t=h(k+30)*6.28,c=[a.x+(b.x-a.x)*u+a.tz*v,a.bed+(b.bed-a.bed)*u+BT+.012,a.z+(b.z-a.z)*u-a.tx*v];
     flat.tri([c[0]+Math.cos(t)*r,c[1],c[2]+Math.sin(t)*r],[c[0]+Math.cos(t+2.1)*r,c[1],c[2]+Math.sin(t+2.1)*r],[c[0]+Math.cos(t+4.2)*r*1.3,c[1],c[2]+Math.sin(t+4.2)*r*1.3],STONE[k%4],[c[0],c[1]-9,c[2]]);}
    {const gy=onSummitTrackS(a.s)?a.bed:0,fa=1.9+(a.bed-gy)*1.4;for(let k=0;k<2;k++){const side=k?1:-1,f=.25+h(40+k)*.5,v=side*(1.45+(fa-1.45)*f),y=a.bed+BT+(gy-.06-a.bed-BT)*f+.02,c=off(a,v,y),r=.07+h(42+k)*.05,u=h(44+k)*DS;c[0]+=a.tx*u;c[2]+=a.tz*u;
      flat.tri([c[0]-a.tx*r,c[1],c[2]-a.tz*r],[c[0]+a.tx*r,c[1],c[2]+a.tz*r],[c[0]+a.tz*side*r,c[1]-.03,c[2]-a.tx*side*r],STONE[(k+i)%4],[a.x,a.bed-9,a.z]);}}
    // weeds between the sleepers and on the shoulder, in patches
    if(rnd(Math.floor(a.s/16)*3.3+5,3)<.42&&!stationNear(a.s,0)){for(let k=0;k<2;k++)if(h(50+k)<.6){const mid2=k===0,v=mid2?(h(52)-.5)*.9:(h(53)>.5?1:-1)*(1.2+h(54)*.2),u=h(55+k),x=a.x+(b.x-a.x)*u+a.tz*v,z=a.z+(b.z-a.z)*u-a.tx*v;tuft(flat,x,a.bed+BT,z,i*7.7+k,mid2?.9:1.2);}}
    // the ground beside the line: pebbles, clumps, flowers, shells, driftwood
    if(!stationNear(a.s,4)&&!xingNear(a.s,5)&&!portalNear(a.s,10)&&a.bed<.2)for(const side of [-1,1]){if(h(60+side)>.4)continue;const v=side*(2.35+h(62+side)*2),u=h(64+side),x=a.x+(b.x-a.x)*u+a.tz*v,z=a.z+(b.z-a.z)*u-a.tx*v;
     if(!onLand(x,z)||!onLand(x+a.tz*side*1.5,z-a.tx*side*1.5)||onWalkPath(x,z,.8))continue;const y=ground(x,z,a.s),seed=seedAt(x,z),r=h(66+side);
     if(r<.34)flat.kit(sandBits(seed,'pebbles'),x,y,z,seed);else if(r<.62)flat.kit(edgeClump(seed,.8+rnd(seed,9)*.5),x,y,z,seed);else if(r<.8){for(let k=0;k<3;k++)tuft(flat,x+(rnd(seed,k)-.5)*.7,y,z+(rnd(seed,k+5)-.5)*.7,seed+k,1.3);}
     else if(r<.92)flat.kit(sandBits(seed,'shells'),x,y+.01,z,seed);else driftwood(flat,x,y,z,seed);}
    // a lidded cable trough along the pole side near the stations
    if(stationNear(a.s,60)&&!stationNear(a.s,-2)&&a.bed<.08&&!onSummitTrackS(a.s)){const m=off(a,-2.08,0);kit.box(m[0]+a.tx*DS/2,m[2]+a.tz*DS/2,a.tx,a.tz,DS/2-.015,.11,-.02,.1,'#a8a094',i%2?'#c9c2b6':'#bdb5a8');}
    // low post-and-rope edging on some stretches (the platform side)
    if(rnd(Math.floor(a.s/40)*1.9+3,7)<.3&&!stationNear(a.s,18)&&!xingNear(a.s,8)&&!portalNear(a.s,16)&&a.bed<.08&&b.bed<.08&&!onSummitTrackS(a.s)){const A=off(a,2.55,0),B=off(b,2.55,0);
     if(onLand(A[0],A[2])&&!onWalkPath(A[0],A[2],.6)){kit.box(A[0],A[2],a.tx,a.tz,.045,.045,-.05,.5,TIMBER,i%3?'#f3ecdc':K.red);const M=[(A[0]+B[0])/2,.3,(A[2]+B[2])/2];kit.beam([A[0],.42,A[2]],M,.016,K.rope);kit.beam(M,[B[0],.42,B[2]],.016,K.rope);}}}
   if(isSea){// ---- the trestle deck
    for(const f of [.25,.75]){const x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,y=a.bed+(b.bed-a.bed)*f+ST;kit.ring(x,z,a.tx,a.tz,.13,1.15,y-.12,y,(i+(f>.5?1:0))%3?TIMBER:TIMBER_D);}
    for(const side of [-1,1]){const v=side*1.02,ins=off(a,0,a.bed);kit.quad(off(a,v,a.bed+ST-.12),off(b,v,b.bed+ST-.12),off(b,v,b.bed-.2),off(a,v,a.bed-.2),TIMBER_D,ins);
     const g0=side*1.06,g1=side*1.18,t=ST+.1;kit.up(off(a,g0,a.bed+t),off(b,g0,b.bed+t),off(b,g1,b.bed+t),off(a,g1,a.bed+t),TIMBER_L);kit.quad(off(a,g1,a.bed+ST-.02),off(b,g1,b.bed+ST-.02),off(b,g1,b.bed+t),off(a,g1,a.bed+t),TIMBER,ins);kit.quad(off(a,g0,a.bed+ST),off(b,g0,b.bed+ST),off(b,g0,b.bed+t),off(a,g0,a.bed+t),TIMBER,off(a,side*2,a.bed));}
    if(!inSouthBridgeS(a.s)&&!inSouthBridgeS(b.s)){const V=2.22,A=off(a,V,a.bed+1.02),B=off(b,V,b.bed+1.02);kit.beam(A,B,.04,'#f3ecdc');kit.beam([A[0],A[1]-.45,A[2]],[B[0],B[1]-.45,B[2]],.022,TIMBER_L);
     if(i%2===0){kit.beam(off(a,.95,a.bed+.04),off(a,V+.08,a.bed+.04),.06,TIMBER);const q=off(a,V,0);kit.box(q[0],q[2],a.tx,a.tz,.045,.045,a.bed+.04,a.bed+1.0,TIMBER,TIMBER_L);kit.beam(off(a,1.55,a.bed+.06),off(a,V,a.bed+.5),.028,TIMBER_D);}}}
  }
  // trackside kit by position
  for(let i=c0;i<c1;i++){const a=pt(i);if(!land(i)||a.bed>.25&&!onSummitTrackS(a.s))continue;const s0=a.s,s1=s0+DS,every=(step:number,at:number)=>Math.floor((s1-at)/step)!==Math.floor((s0-at)/step);
   const clearSpot=(v:number)=>{const q=off(a,v,0);return onLand(q[0],q[2])&&!onWalkPath(q[0],q[2],.5);};
   if(every(100,0)&&!stationNear(s0,3)&&!xingNear(s0,6)&&!portalNear(s0,12)&&clearSpot(2.4))milepost(kit,a,2.4,Math.floor(s1/100));
   if(every(170,60)&&!stationNear(s0,6)&&!xingNear(s0,8)&&!portalNear(s0,14)&&clearSpot(-2.5)&&!poles.some(p=>Math.abs(p-i)<3))cabinet(kit,a,-2.5,Math.floor(s1/170));
   TRAIN_STATIONS.forEach((st,k)=>{for(const dir of [-1,1]){const at=wrapS(st.s-dir*(STATION_HALF+14));if(at>=s0&&at<s1&&!xingNear(s0,6)&&clearSpot(-2.6)&&!poles.some(p=>Math.abs(p-i)<2))signal(kit,a,-2.6,dir,k+(dir>0?1:0));}});
   TRAIN_CROSSINGS.forEach((c,k)=>{for(const dir of [-1,1]){const at=wrapS(c.s-dir*(c.width/2+7));if(at>=s0&&at<s1&&!stationNear(s0,1)&&clearSpot(2.5*dir))warnBoard(kit,a,2.5*dir,dir,k);}});}
  // trestle bents: pile caps, waterline stain, fender piles with a waling and cross-bracing
  for(const p of L.piers){const i=Math.round(p.s/DS);if(i<c0||i>=c1)continue;const half=p.main?MAIN_COLUMN_HALF:PIER_COLUMN_HALF,top=p.bed-.8,col=(v:number,y:number)=>[p.x+p.tz*v,y,p.z-p.tx*v];
   const fender:V[][]=[];
   for(const side of [-1,1]){const c=col(PIER_COLUMN_OFFSET*side,0);kit.ring(c[0],c[2],p.tx,p.tz,half+.014,half+.014,-.35,.3,'#5f6b57');kit.ring(c[0],c[2],p.tx,p.tz,half+.01,half+.01,.3,.38,'#ece5d3');kit.ring(c[0],c[2],p.tx,p.tz,half+.07,half+.07,top-.16,top,'#a79f92');
    if(!p.main){const A=col(side*(PIER_COLUMN_OFFSET+half+.14),p.bed-.42),B=col(side*(PIER_COLUMN_OFFSET+half+.4),-1.7),at=(y:number)=>{const f=(A[1]-y)/(A[1]-B[1]);return [A[0]+(B[0]-A[0])*f,y,A[2]+(B[2]-A[2])*f];};
     kit.beam(A,B,.1,TIMBER);kit.beam(at(.28),at(-.4),.108,'#4c4a3c');kit.beam(at(.36),at(.28),.105,'#ece5d3');fender.push([at(.12),at(Math.max(.3,p.bed-.5)),at(.45)]);}}
   if(fender.length===2&&top<=2.6){kit.beam(fender[0][2],fender[1][2],.05,TIMBER_L);kit.beam(fender[0][0],fender[1][1],.04,TIMBER_D);kit.beam(fender[1][0],fender[0][1],.04,TIMBER_D);}}
  emit(flat,ox,oz,false);emit(kit,ox,oz,true);
 }

 // ------------------------------------------------------------------------------------------------ stations
 const dressed=TRAIN_STATIONS.filter(st=>IDENTITY[st.id]);
 const artPos:number[]=[],artNor:number[]=[],artUv:number[]=[];
 /** A textured quad facing (fx, fz), centred at c: w wide, h tall, showing the canvas rect. */
 const art=(c:V,fx:number,fz:number,w:number,h:number,r:{x:number;y:number;w:number;h:number},row:number)=>{const rx=fz,rz=-fx,u0=r.x/1024,u1=(r.x+r.w)/1024,vt=1-(row*ART_ROW+r.y)/ART_H,vb=1-(row*ART_ROW+r.y+r.h)/ART_H;
  const q=[[-1,-1,u0,vb],[1,-1,u1,vb],[1,1,u1,vt],[-1,1,u0,vt]];for(const k of [0,1,2,0,2,3]){const [a,b,uu,vv]=q[k];artPos.push(c[0]+rx*a*w/2,c[1]+b*h/2,c[2]+rz*a*w/2);artNor.push(fx,0,fz);artUv.push(uu,vv);}};
 /** a free-standing board (noticeBoard: 6 cm thick): the same sheet on its back, for whoever comes from the path side */
 const art2:typeof art=(c,fx,fz,w,h,r,row)=>{art(c,fx,fz,w,h,r,row);art([c[0]-fx*.068,c[1],c[2]-fz*.068],-fx,-fz,w,h,r,row);};
 let glassTris=0;
 for(const st of dressed){const glass=new Soup();const I=IDENTITY[st.id],row=ARTS.indexOf(st),c=trackAt(st.s),i0=Math.round(st.s/DS)%n,bed=BED[i0],south=st.id==='south',top=bed+STATION_PLATFORM_Y,sg=st.side,nrm=leftNormal(c.tx,c.tz);
  const P=(u:number,v:number,y:number)=>[c.x+c.tx*u+nrm.x*sg*v,y,c.z+c.tz*u+nrm.z*sg*v],fx=-nrm.x*sg,fz=-nrm.z*sg,yaw=Math.atan2(fx,fz),ox=Math.round(c.x),oz=Math.round(c.z);
  RAIL_COMIC_STATS.frames.push([st.id,+c.x.toFixed(2),+c.z.toFixed(2),+c.tx.toFixed(4),+c.tz.toFixed(4),+(nrm.x*sg).toFixed(4),+(nrm.z*sg).toFixed(4),+top.toFixed(3),+st.s.toFixed(2)]);
  const v0=1.45,v1=south?8.1:5.45,hd=south?3.8:4.6,hv0=south?v1-hd:v1,hm=hv0+hd/2,H=2.9,y0=top,flat=new Soup(),kit=new Soup(),seed=seedAt(c.x,c.z);
  // platform: slab joints, the coping line, tactile bars on the yellow strip
  for(let u=-STATION_HALF;u<STATION_HALF-.01;u+=2.5){const f=trackAt(st.s+u),f2=trackAt(st.s+u+2.5),fn=leftNormal(f.tx,f.tz),f2n=leftNormal(f2.tx,f2.tz),Q=(v:number,y:number)=>[f.x+fn.x*sg*v,y,f.z+fn.z*sg*v],Q2=(v:number,y:number)=>[f2.x+f2n.x*sg*v,y,f2.z+f2n.z*sg*v],y=top+.006;
   if(u>-STATION_HALF){const A=Q(v0+.52,y),B=Q(south?hv0-.4:v1-.03,y);flat.up([A[0]-f.tx*.016,y,A[2]-f.tz*.016],[A[0]+f.tx*.016,y,A[2]+f.tz*.016],[B[0]+f.tx*.016,y,B[2]+f.tz*.016],[B[0]-f.tx*.016,y,B[2]-f.tz*.016],'#b3aa98');}
   flat.up(Q(v0+.49,y),Q2(v0+.49,y),Q2(v0+.53,y),Q(v0+.53,y),'#f6f0e2');
   for(let k=0;k<10;k++){const g=trackAt(st.s+u+k*.25+.1),gn=leftNormal(g.tx,g.tz),A=[g.x+gn.x*sg*(v0+.15),top+.024,g.z+gn.z*sg*(v0+.15)],B=[g.x+gn.x*sg*(v0+.41),top+.024,g.z+gn.z*sg*(v0+.41)];
    flat.up([A[0]-g.tx*.03,A[1],A[2]-g.tz*.03],[A[0]+g.tx*.03,A[1],A[2]+g.tz*.03],[B[0]+g.tx*.03,B[1],B[2]+g.tz*.03],[B[0]-g.tx*.03,B[1],B[2]-g.tz*.03],'#d9a521');}}
  // roof: tile ribs down both long slopes, an accent fascia with a gutter under it, eave brackets
  {const ew=4.8,ed=hd/2+1.25,rh=1.9,ry=y0+H+.14,ridgeL=ew-ed*.75,R=(u:number,v:number,y:number)=>P(u,hm+v,y);
   for(const t of [-1,1])for(let u=-4.4;u<=4.41;u+=.55){const kk=Math.abs(u)<=ridgeL?1:(ew-Math.abs(u))/(ew-ridgeL),w=.275,lift=.035,col=I.roof[Math.abs(Math.round(u/.55))%2];
    flat.up(R(u-w,t*ed*1.01,ry+lift-.02),R(u+w,t*ed*1.01,ry+lift-.02),R(u+w,t*ed*(1-kk),ry+rh*kk+lift),R(u-w,t*ed*(1-kk),ry+rh*kk+lift),col);}
   for(const e of [-1,1])flat.quad(R(e*(ew+.01),-ed*1.01,ry+.015),R(e*(ew+.01),ed*1.01,ry+.015),R(e*ridgeL,.05,ry+rh+.035),R(e*ridgeL,-.05,ry+rh+.035),I.roof[0],R(0,0,ry));
   for(const t of [-1,1]){const m=R(0,t*(ed+.03),0);kit.box(m[0],m[2],c.tx,c.tz,ew+.04,.035,ry-.1,ry+.02,I.accent,I.accent);const g2=R(0,t*(ed+.1),0);kit.box(g2[0],g2[2],c.tx,c.tz,ew+.1,.06,ry-.2,ry-.1,'#3d4650','#2c2433');}
   for(const e of [-1,1]){const m=R(e*(ew+.03),0,0);kit.box(m[0],m[2],c.tx,c.tz,.035,ed+.04,ry-.1,ry+.02,I.accent,I.accent);}
   for(const u of [-4,-2.4,2.4,4])kit.beam(P(u,hv0-.1,y0+2.2),P(u,hv0-1.0,y0+H+.05),.05,'#5e4630');}
  // ticket window: mullions, a counter, panes' glazing bars; a striped valance; the painted name board on the lintel
  {for(const u of [-.8,0,.8]){const m=P(u,hv0+.57,0);kit.ring(m[0],m[2],c.tx,c.tz,.03,.03,y0+.58,y0+2.05,'#5e4630');}
   {const m=P(0,hv0+.57,0);kit.ring(m[0],m[2],c.tx,c.tz,1.6,.028,y0+1.52,y0+1.58,'#5e4630');const k2=P(0,hv0+.45,0);kit.box(k2[0],k2[2],c.tx,c.tz,1.75,.2,y0+.5,y0+.58,'#8b6d50','#c9995e');const k3=P(0,hv0+.5,0);kit.ring(k3[0],k3[2],c.tx,c.tz,1.7,.13,y0+.1,y0+.5,I.dark);}
   for(const u of [-3.2,3.2]){const m=P(u,hv0-.04,0);kit.ring(m[0],m[2],c.tx,c.tz,.018,.015,y0+1.13,y0+1.97,'#5e4630');kit.ring(m[0],m[2],c.tx,c.tz,.5,.015,y0+1.53,y0+1.57,'#5e4630');const s2=P(u,hv0-.09,0);kit.box(s2[0],s2[2],c.tx,c.tz,.58,.07,y0+1.05,y0+1.11,'#8b6d50','#c9995e');}
   for(const e of [-1,1]){const m=P(e*4.045,hm,0);kit.ring(m[0],m[2],c.tx,c.tz,.015,.018,y0+1.13,y0+1.97,'#5e4630');kit.ring(m[0],m[2],c.tx,c.tz,.015,.8,y0+1.53,y0+1.57,'#5e4630');for(const dv of [-.4,.4]){const q=P(e*4.045,hm+dv,0);kit.ring(q[0],q[2],c.tx,c.tz,.015,.015,y0+1.13,y0+1.97,'#5e4630');}
    const s2=P(e*4.09,hm,0);kit.box(s2[0],s2[2],c.tx,c.tz,.07,.9,y0+1.05,y0+1.11,'#8b6d50','#c9995e');}
   const aw=P(0,hv0-.14,y0+2.22);flat.kit(awning(4.7,.42,.2,9,I.accent,I.cream),aw[0],aw[1],aw[2],yaw);
   const nb=P(0,hv0-.03,y0+2.63);kit.box(nb[0],nb[2],c.tx,c.tz,1.66,.025,y0+2.35,y0+2.91,'#5e4630','#5e4630');art(P(0,hv0-.062,y0+2.63),fx,fz,3.2,.5,NAME,row);}
  // the poster board (two posters under a little roof) and the timetable board (departures and the route)
  const noticeBoard=(u:number,w:number,h:number,yc:number,roof=true)=>{const m=P(u,v1-.22,0),b=boardKit(w,h,yc,{dark:I.dark,accent:I.accent,roof});kit.kit(b.kit,m[0],top,m[2],yaw);return P(u,v1-.22-b.face[2],top+b.face[1]);};
  // Placement rule for the boards on the back edge (stations pass, Nov 28; owner 267: the North poster board was half hidden behind
  // the big name sign). A board keeps its own sight line from the platform: its span plus `pad` either side must clear every upright
  // standing in front of the back edge (the name sign 9.5 ± 1.52, the line board -12.5 ± 1.01, the stamp stand, the house front) and
  // the back-edge pieces already placed (lamps, bin). Same numbers at every station (trainWorld.ts builds them all from one layout),
  // so the rule holds for every layout; the search walks out from the preferred u in 0.25 m steps.
  const taken:[number,number,number][]=[[9.5-1.52,9.5+1.52,.8],[-12.5-1.01,-12.5+1.01,.8],[STAMP_STAND_U-.55,STAMP_STAND_U+.55,.5],[-4.8,4.8,.5],[-13.95,-13.45,.1],[13.75,14.25,.1],[-11,-10.5,.1],/* the station bench (an islander sits there) */[-9.8,-8.2,.6]];
  const freeU=(prefer:number,w:number)=>{for(let d=0;d<15;d+=.25)for(const u of [prefer+d,prefer-d]){const a=u-w/2,b=u+w/2;if(a<-STATION_HALF+.4||b>STATION_HALF-.4)continue;if(taken.some(([t0,t1,pad])=>a-pad<t1&&b+pad>t0))continue;taken.push([a,b,.1]);return u;}return prefer;};
  // the posters take the clear stretch past the name sign; the printed timetable hangs (no roof) under the live departure board
  // (trainRunning.ts: post at u -6.2, board 2.3 m wide from 2.06 m up), where the islander reading the board stands
  {const pu=freeU(12.9,1.36),pc=noticeBoard(pu,1.36,.86,1.45);for(const k of [0,1])art2([pc[0]+c.tx*(k?.345:-.345),pc[1],pc[2]+c.tz*(k?.345:-.345)],fx,fz,.66,.845,POSTER[sg>0?k:1-k],row);}
  {const tc=noticeBoard(-7.4,1.5,.38,1.3,false);for(const k of [0,1])art2([tc[0]+c.tx*(k?.376:-.376),tc[1],tc[2]+c.tz*(k?.376:-.376)],fx,fz,.74,.375,(sg>0?k:1-k)?ROUTE:TIME,row);}
  // two lamps at the platform's ends (the station's pair of kinds), its bin, its bench, its pots
  for(const u of [-13.7,14]){const m=P(u,v1-.3,0),L=streetLamp(I.lamps[u<0?0:1],{accent:I.accent,dark:I.dark}),lens=P(u,v1-.3-L.lens[2],top+L.lens[1]);
   kit.kit(L.body,m[0],top,m[2],yaw);glass.kit(L.glass,m[0],top,m[2],yaw);ctx.lanterns.push({x:lens[0],y:lens[1],z:lens[2],floor:top,wx:-fx,wz:-fz});}
  {const m=P(-10.75,v1-.42,0);kit.kit(streetBin({kind:I.bin,body:I.dark,band:I.cream}),m[0],top,m[2],yaw);}
  {const m=P(9.6,v1-.45,0);kit.kit(streetBench(I.bench,{paint:I.benchPaint,iron:I.bench==='scroll'?I.dark:undefined}),m[0],top,m[2],yaw);}
  [[-4.5,hv0-.4,1.1],[4.55,hv0-.42,.95],[-14.5,v1-.5,1.15],[11.45,v1-.45,1]].forEach(([u,v,s2],k)=>{if(south&&k<2)return;const m=P(u,v,top);
   if(I.prop==='reef'&&k<2)flat.kit(coralPot(seed+k*5.3,k?'#f08fb4':I.accent,k?'#4d9fd0':'#2f5f8f'),m[0],m[1],m[2],seed+k,s2);
   else flat.kit(planter(seed+k*3.1,{pot:I.pots[k%I.pots.length],scale:s2}),m[0],m[1],m[2],seed+k,1);});
  // one-off props: pieces that exist at no other station
  if(I.prop==='surf'){const m=P(-4.22,hm-1.1,top+.1);kit.kit(surfboard(seed),m[0],m[1],m[2],yaw+Math.PI/2*sg,1,-.16);const q=P(-5.0,hm+.6,top);kit.kit(crate(seed,'oranges'),q[0],q[1],q[2],yaw+.3);}
  else if(I.prop==='balls'){const q=P(-4.75,hm+.4,top);kit.kit(crate(seed,'balls',.6,.34,.42),q[0],q[1],q[2],yaw+.2);const q2=P(-5.1,hm-.5,top);kit.kit(crate(seed+1,'none'),q2[0],q2[1],q2[2],yaw-.4);kit.kit(football(.11,I.dark),q2[0]+.1,q2[1]+.41,q2[2]);}
  else if(I.prop==='buoy'){const q=P(-3.2,hv0-.02,y0+.62);kit.kit(lifebuoy(seed,.26),q[0],q[1],q[2],yaw);const q2=P(4.6,hv0+1.2,top);kit.kit(crate(seed,'oranges'),q2[0],q2[1],q2[2],yaw+.5);}
  else if(I.prop==='flags'){for(const e of [-1,1]){const m=P(e*4.6,hv0-1.15,0),hh=3.3;kit.cyl(m[0],m[2],.03,.02,top,top+hh,5,'#f3ecdc');for(let k=0;k<3;k++){const cm=kit.at();const yy=top+hh-.08-k*.2;kit.tri([m[0],yy,m[2]],[m[0],yy-.18,m[2]],[m[0]+c.tx*.42*e,yy-.09,m[2]+c.tz*.42*e],k%2?I.cream:I.accent);kit.tri([m[0],yy,m[2]],[m[0]+c.tx*.42*e,yy-.09,m[2]+c.tz*.42*e],[m[0],yy-.18,m[2]],k%2?I.cream:I.accent);kit.cloth(cm,CLOTH_FLAG,.07,(px,_py,pz)=>{const u=Math.hypot(px-m[0],pz-m[2])/.42;return [u,u];});}}
   const q=P(-4.8,hm,top);kit.kit(crate(seed,'balls'),q[0],q[1],q[2],yaw+.25);}
  {const q=P(-9.3,v1-.5,top);
   if(I.prop==='surf'){// North: the keepers' washing line (No. 1 is the goalkeeper's shirt): two posts, a rope, three keeper shirts
    const A=P(-10.2,v1-.5,0),B=P(-8.4,v1-.5,0),hy=top+1.85;for(const e of [A,B])kit.box(e[0],e[2],c.tx,c.tz,.04,.04,top,hy+.08,'#5e4630','#8b6d50');
    const M=[(A[0]+B[0])/2,hy-.14,(A[2]+B[2])/2];kit.beam([A[0],hy,A[2]],M,.012,K.rope);kit.beam(M,[B[0],hy,B[2]],.012,K.rope);
    [['#59c98a','#2c2433'],['#f4cc4c','#2c2433'],[I.accent,'#fff']].forEach(([b2,t2],k)=>{const f2=.22+k*.28,x=A[0]+(B[0]-A[0])*f2,z=A[2]+(B[2]-A[2])*f2,y=hy-Math.sin(f2*Math.PI)*.14;kit.kit(hangingShirt(b2,t2,.85),x,y,z,yaw+(k-1)*.08);});}
   else if(I.prop==='balls'){// West (the stadium stop): a pair of match-day turnstiles
    for(const du of [-.55,.55]){const t2=P(-9.3+du,v1-.55,top);kit.kit(turnstile(I.dark,'#cfc8ba'),t2[0],t2[1],t2[2],yaw);}}
   else if(I.prop==='buoy'){kit.kit(bollardBell('#2c2433','#f4cc4c'),q[0],q[1],q[2],yaw+.2);}// South (the ferry): a bollard with its rope and the ship's bell
   else if(I.prop==='flags'){kit.kit(fingerpost([I.accent,I.cream,'#2f5f8f']),q[0],q[1],q[2],yaw+.4);}// Summit: the trail fingerpost
   else{kit.kit(luggagePile(seed),q[0],q[1],q[2],yaw-.25);const q2=P(-12.05,v1-.45,top);kit.kit(crate(seed+2,'oranges'),q2[0],q2[1],q2[2],yaw+.3);}}// Coral Cay: the hostel's luggage, the farm's oranges
  RAIL_COMIC_STATS.stations[st.id]=flat.tris+kit.tris+glass.tris;
  emit(flat,ox,oz,false);emit(kit,ox,oz,true);
  if(glass.p.length){const pos=new Float32Array(glass.p);for(let i=0;i<pos.length;i+=3){pos[i]-=ox;pos[i+2]-=oz;}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(glass.n),3));
   const m=put(geo,'#fff1c4',ox,0,oz);m.userData.skipRoofObstacle=true;m.userData.train=true;tools.lit(m,.9,'lantern');glassTris+=glass.tris;}}
 RAIL_COMIC_STATS.triangles+=glassTris;
 if(typeof document!=='undefined'&&artPos.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(artPos,3));g.setAttribute('normal',new T.Float32BufferAttribute(artNor,3));g.setAttribute('uv',new T.Float32BufferAttribute(artUv,2));g.computeBoundingSphere();
  const m=new T.Mesh(g,tools.boardMaterial(()=>drawArt(dressed),'tex:rail-comic:atlas'));m.name='station-comic-art';m.userData.train=true;m.userData.skipRoofObstacle=true;tools.town.add(m);RAIL_COMIC_STATS.art=artPos.length/9;}
 if(typeof window!=='undefined')(window as unknown as {__railComic?:typeof RAIL_COMIC_STATS}).__railComic=RAIL_COMIC_STATS;
}
