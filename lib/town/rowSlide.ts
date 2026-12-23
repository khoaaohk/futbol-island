// WALK-STOPS (Dec 9 2026): the walker's row slide, split from simulation.ts so first-load JS does not grow (bundle-budget). Town installs
// it after load (installRowSlide); tests call installRowSlide() / setRowSlide(null) to compare.
import {insideObstacle,setRowSlide,SLIDE_KEEP,type Obstacle} from './simulation';
import {notch} from './notchWalk';import {kerbHold,besideDeck} from './railKerb';import {movingCover} from './movingCover';import {tagCover} from '../graphics/npcTagFocus';
import {lagOn} from '../lagSwitches';
import type {boot as CamViewsBoot} from './camViews/index';
/** WALK-STOPS (Dec 9 2026): a ROW is three or more equal boxes in a line that is not along an axis: the posts of a diagonal post fence
 *  (0.24 m posts 0.53 m apart by the ride ramp, (235, 200-210)) or the cells a turned bench / planter is baked into (0.5 m cells by the café,
 *  (70.6-71.4, -46.2..-47.4)). The boxes' outline is a saw-tooth, and the axis response stopped a walker on every tooth (and every
 *  "wall" a townsperson made with it: the Amaka stop). A walker blocked by a row's boxes only (and the pocket bridges between them) slides
 *  along the row's own line instead: the capsule through the end boxes' centres with the radius of one box's half-diagonal, which holds
 *  every box of the row (so it never lets the walker through anything that blocked it). Its ends are round: met dead-on there, the walker
 *  goes round at SLIDE_KEEP like a round collider; dead-on into the middle it stops, as at any wall. The colliders themselves are not
 *  changed (blocked() is the same); only the response to a blocked step is. Rows are found from the colliders handed in (a local query). */
const ROW_NEAR=.15,ROW_GAP=.7,ROW_DEV=.06,ROW_AXIS=Math.sin(8*Math.PI/180),ROW_MAX=1.5,ROW_EASE=.03,ROW_SHORT=2,ROW_NOTCH=.45;
type Row={ax:number;az:number;ex:number;ez:number;e2:number;rho:number;pad:number;members:Set<Obstacle>};
const rowBox=(o:Obstacle)=>!o.cornerRadius&&!o.pocket&&!o.stepAccess&&!o.dynamic&&o.w>0&&o.d>0&&Math.max(o.w,o.d)<=ROW_MAX;
export function rowOf(o:Obstacle,obstacles:Obstacle[]):Row|null{
  if(!rowBox(o))return null;const reach=Math.max(o.w,o.d)+ROW_GAP,same=obstacles.filter(q=>q!==o&&rowBox(q)&&Math.abs(q.w-o.w)<.02&&Math.abs(q.d-o.d)<.02&&Math.hypot(q.x-o.x,q.z-o.z)<=reach);
  for(const a of same){const dl=Math.hypot(a.x-o.x,a.z-o.z);if(dl<1e-3)continue;const ux=(a.x-o.x)/dl,uz=(a.z-o.z)/dl;
    if(Math.min(Math.abs(ux),Math.abs(uz))<ROW_AXIS)continue;// along an axis: the boxes' faces line up already
    const on=(q:Obstacle)=>Math.abs((q.x-o.x)*uz-(q.z-o.z)*ux)<ROW_DEV;
    if(same.filter(on).length<2)continue;
    // The whole chain on this line within the colliders handed in (each link no further apart than `reach`).
    const line=obstacles.filter(q=>(q===o||rowBox(q)&&Math.abs(q.w-o.w)<.02&&Math.abs(q.d-o.d)<.02)&&on(q)).map(q=>({q,t:(q.x-o.x)*ux+(q.z-o.z)*uz})).sort((p,q)=>p.t-q.t);
    let i0=line.findIndex(e=>e.q===o),i1=i0;while(i0>0&&line[i0].t-line[i0-1].t<=reach)i0--;while(i1<line.length-1&&line[i1+1].t-line[i1].t<=reach)i1++;
    if(i1-i0<2)continue;const A=line[i0].q,B=line[i1].q,ex=B.x-A.x,ez=B.z-A.z;
    // rho: how far the row's boxes reach across the line A-B (the farthest member centre off it + one box's half-extent along the line's
    // normal: the outermost corner of every box); pad: the walker's own reach across it (blocked() pads a box by the radius on each axis,
    // a square, so a walker of radius r reaches r(|nx|+|nz|) across a turned line).
    const el=Math.sqrt(ex*ex+ez*ez),lx=-ez/el,lz=ex/el,members=line.slice(i0,i1+1).map(e=>e.q);let off=0;for(const m of members)off=Math.max(off,Math.abs((m.x-A.x)*lx+(m.z-A.z)*lz));
    return {ax:A.x,az:A.z,ex,ez,e2:ex*ex+ez*ez,rho:off+o.w/2*Math.abs(lx)+o.d/2*Math.abs(lz),pad:Math.abs(lx)+Math.abs(lz),members:new Set(members)};}
  return null;
}
/** A clear walker step whose x-only or z-only half grazes nothing but one row's boxes (a tooth of the saw-tooth): taken whole, as a round
 *  collider's graze is (the axis response crept along the teeth at a few cm/s). */
export function rowGraze(probes:number[],obstacles:Obstacle[],radius:number){
  let row:Row|null=null;
  for(const o of obstacles){let touch=false;for(let i=0;i<probes.length&&!touch;i+=2)touch=insideObstacle(probes[i],probes[i+1],o,radius);if(!touch)continue;
    if(o.pocket)continue;if(row){if(!row.members.has(o))return false;}else{row=rowOf(o,obstacles);if(!row)return false;}}
  return !!row;
}
/** The walker step into (tx, tz) taken along the row it is against instead: when the step is blocked by one row's boxes only (and the pocket
 *  bridges inside its envelope), or is free but would dip into the row's envelope (the notches between its boxes: in and out of them every
 *  tick it rocked). The walker keeps to the envelope: R from the line A-B. false (nothing moved): anything else in reach, moving away from
 *  the row, or the middle of the row met dead-on (a wall: the old response). */
export function rowSlide(position:{x:number;z:number},velocity:{x:number;z:number},tx:number,tz:number,h:number,obstacles:Obstacle[],radius:number,top:number,was:number,ix:number,iz:number,hit:(x:number,z:number)=>boolean){
  const vx=velocity.x,vz=velocity.z,sp=Math.hypot(vx,vz);if(sp<1e-6)return false;
  let row:Row|null=null;const touched:Obstacle[]=[];
  for(const o of obstacles)if(insideObstacle(tx,tz,o,radius+ROW_NEAR))touched.push(o);
  for(const o of touched)if(!o.pocket){if(row){if(!row.members.has(o))return false;}else{row=rowOf(o,obstacles);if(!row)return false;}}
  // TESTS-TRIAGE (Dec 9 2026): in a notch between two posts the step touches no box within ROW_NEAR, so the row was not found and the plain
  // step dipped into the notch; the next tick slid out again: a 2-3 cm rock once per post (0.75 m posts at (222-226,-198..-205)). With
  // nothing touched, the row's boxes a little further out (ROW_NOTCH) are looked at too, and only when every non-pocket box there is one
  // row's: the free-step-into-the-envelope case below then keeps the walker on the envelope. A blocked step never gets here (it touches).
  if(!row&&!touched.length){for(const o of obstacles)if(!o.pocket&&insideObstacle(tx,tz,o,radius+ROW_NOTCH)){if(row){if(!row.members.has(o))return false;}else{row=rowOf(o,obstacles);if(!row)return false;}}}
  if(!row)return false;
  const segD=(x:number,z:number)=>{const t=Math.max(0,Math.min(1,((x-row!.ax)*row!.ex+(z-row!.az)*row!.ez)/row!.e2));return [row!.ax+row!.ex*t,row!.az+row!.ez*t,t] as const;};
  {const el=Math.sqrt(row.e2),lx=-row.ez/el,lz=row.ex/el;// the line's normal: a bridge's reach across the line (centre off it + its half-extent along the normal)
  for(const o of touched)if(o.pocket){const [cx,cz]=segD(o.x,o.z);if(Math.abs((o.x-cx)*lx+(o.z-cz)*lz)+o.w/2*Math.abs(lx)+o.d/2*Math.abs(lz)>row.rho+.03)return false;}}
  const R=row.rho+radius*row.pad+.005,dist=(x:number,z:number)=>{const [cx,cz]=segD(x,z);return Math.hypot(x-cx,z-cz);};
  const free=!hit(tx,tz);if(free&&dist(tx,tz)>=R)return false;// a free step outside the envelope: the plain step
  const [cx,cz,t]=segD(position.x,position.z);let nx=position.x-cx,nz=position.z-cz;const dl=Math.hypot(nx,nz);if(dl<1e-6)return false;nx/=dl;nz/=dl;
  const into=vx*nx+vz*nz;if(into>=0)return false;
  let sx=vx-into*nx,sz=vz-into*nz,ts=Math.hypot(sx,sz);const cap=t<=0||t>=1;
  const round=row.e2<=ROW_SHORT*ROW_SHORT&&ix*ix+iz*iz>.25&&(()=>{for(let k=0;k<=3;k+=.1)if(dist(position.x+ix*k,position.z+iz*k)<R)return true;return false;})();
  if(round){
   // RC-34 (Dec 9 2026): a SHORT row (a turned bench, <= ROW_SHORT end to end) the stick points through is a small thing in the way, not
   // a wall: the walker goes round it like a round collider (PLAY-SNAGS2): the tangent of the circle round its middle, at least
   // SLIDE_KEEP, the side the stick leans (else the nearer end). Seen: the café bench's touch-stick route stopped at (71.58,-46.23).
   const mx=row.ax+row.ex/2,mz=row.az+row.ez/2;let rx=position.x-mx,rz=position.z-mz;const rl=Math.hypot(rx,rz);if(rl<1e-6)return false;rx/=rl;rz/=rl;
   const qx=-rz,qz=rx,along=qx*ix+qz*iz,least=Math.min(Math.max(sp,was),SLIDE_KEEP.walk*top),k=Math.max(least,Math.abs(along)*sp);
   const sd=Math.abs(along)>.02?Math.sign(along):(t<.5?-1:1)*Math.sign(qx*row.ex+qz*row.ez||1);sx=qx*sd*k;sz=qz*sd*k;ts=k;}
  else if(cap){// round end: dead-on too, at SLIDE_KEEP of the stick's pace, round the side the stick leans (else the way already going, else the open side)
    const least=Math.min(Math.max(sp,was),SLIDE_KEEP.walk*top);
    if(ts<least){const along=-nz*ix+nx*iz;let sd=Math.abs(along)>.15?Math.sign(along):ts>1e-3*sp?Math.sign(sx*-nz+sz*nx):0;
      if(!sd)sd=hit(position.x-nz*.8,position.z+nx*.8)&&!hit(position.x+nz*.8,position.z-nx*.8)?-1:1;sx=-nz*sd*least;sz=nx*sd*least;ts=least;}}
  else if(ts<.08*sp)return false;// dead-on into the middle of a long row: a wall
  // The step along the line, kept at the envelope (a walker inside it, in a notch, eased out by <= ROW_EASE a step).
  let px=position.x+sx*h,pz=position.z+sz*h;
  {const [qx,qz]=segD(px,pz),ux=px-qx,uz=pz-qz,ul=Math.hypot(ux,uz);if(ul>1e-6&&ul<R){const k=Math.min(R-ul,Math.max(0,dl+ROW_EASE-ul));px+=ux/ul*k;pz+=uz/ul*k;}}
  if(hit(px,pz))return false;
  position.x=px;position.z=pz;velocity.x=sx;velocity.z=sz;return true;
}
/** LIVE-1 Dec 18: now ON for everyone (rule below). Was CAM-P0l (owner Dec 17, the dark publish): the camera views were ONLY for a tab whose URL asked
 *  (?lag_camviews=1; never with ?lag=0 or ?lag_camviews=0). Nothing is kept in localStorage; the TAB remembers it (sessionStorage) only so
 *  the game's own returns (/play?from=resume|arcade|konbini|museum|shop: a room's leave, Back) keep a test going; a plain /play (or any
 *  other URL) clears it. The remembered view (fi-cam-view) is read only after this says yes. Pure for tests/camviews-hud.cjs. */
export const CV_TAB_KEY='fi-cv-tab';
export function camViewsWanted(q:string,tab:{get():string|null;set(v:string|null):void}):boolean{
 let p:URLSearchParams;try{p=new URLSearchParams(q);}catch{return false;}const v=p.get('lag_camviews');
 /* LIVE-1 (owner Dec 18: views ON for everyone): ON unless asked off; the tab remembers an OFF (support / rollback aid) only across the
  game's own returns (?from=...); a plain /play (any URL without from) forgets it, so nothing switches the views off by accident */
 if(p.get('lag')==='0'||v==='0'){tab.set('0');return false;}if(v==='1'){tab.set(null);return true;}
 if(p.has('from')&&tab.get()==='0')return false;tab.set(null);return true;}
const tabStore={get:()=>{try{return sessionStorage.getItem(CV_TAB_KEY);}catch{return null;}},set:(v:string|null)=>{try{if(v===null)sessionStorage.removeItem(CV_TAB_KEY);else sessionStorage.setItem(CV_TAB_KEY,v);}catch{/* private mode: URL only */}}};
/** CAM-P0c / CAM-P0l: Town passes its camera-views hook object (CX); the views' code is its own chunk, fetched ONLY when this tab wants it
 *  (a visitor without the switch never downloads it). */
/** SMART-S12 (Dec 17 2026): the lag_boxcull / lag_freeze slices (camViews/smart.ts) ride in the camera views' chunk. REL-8 (Dec 19):
 *  boxcull is ON by default, so the chunk is fetched for everyone unless ?lag_boxcull=0 (and no ?lag_freeze=1) or ?lag=0. Pure for tests/smart-s12.cjs. */
export function smartWanted(q:string){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&(p.get('lag_boxcull')!=='0'||p.get('lag_freeze')==='1');}catch{return false;}}
export function installRowSlide(cx?:Parameters<typeof CamViewsBoot>[0]){setRowSlide({slide:rowSlide,graze:rowGraze,notch:lagOn('notch')?notch:undefined,kerb:kerbHold,beside:besideDeck});tagCover.f=movingCover;
 if(cx&&typeof location!=='undefined'){const cv=camViewsWanted(location.search,tabStore),sm=smartWanted(location.search);
  if(cv||sm)void import('./camViews/index').then(m=>{if(cv)m.boot(cx);if(sm)m.bootSmart();},()=>{/* no chunk: today's camera */});}}
