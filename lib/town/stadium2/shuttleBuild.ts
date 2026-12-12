// The STADIUM SHUTTLE's static scenery, stage 1 (Dec 11 2026; RAIL-STUDY-DEC11.md; data: ./shuttleLine.ts). Lazy chunk (./mount.ts's
// s2Begin cut calls it after the land round the bowl, only with lag_stadium2): built inside the world build BEFORE the batch pass, so
// everything is baked into the switch-on island (FI_BAKE_S2) and joins the park cells' existing chunk batches on the shared vertex paint:
// 0 new materials, textures or programs, +0 batches (Node A/B: _recovery-nov20/stadium/shuttle/ab.cjs); static, no per-frame updater. NO tram in stage 1 (stage 2: shuttleSchedule / running).
//  - track: rails, sleepers (one a metre) and a ballast bed in the Island Line's own colours and section (trainWorld.ts: ballast top
//    0.12, sleeper top 0.2, rail top 0.34, half gauge 0.68); through the plaza the rails lie FLUSH in a dark inlay (no ballast) and the
//    16 m level crossing on the plaza axis is a flush deck with stop lines;
//  - two buffer stops; three platforms (west side, 16 x 3 m, y 0.55, ramps at both ends = step-free) each with a shelter, a bench,
//    a park lamp and a name board (the station boards' green and cream; the letters are geometry: no texture);
//  - the crossing's gates and warning lights as STATIC scenery in the open position (stage 2's tram closes them);
//  - a low hedge between the track and the footpath along the park stretches (gaps at the plaza, the ends and mid-way).
// Walkers: as on the Island Line, the track is NOT fenced off where there is no hedge and its bed is a low step anyone can walk over
// (walk surfaces at the sleeper top); the platforms are walk surfaces (one step up, ramps at the ends). Batches: every piece is keyed to
// the 50 m cell column x -150..-100 (`-3:<cz>`), so the line rides in the west tiles' packs (t-2_*), never in a town tile (t-1_*).
import * as T from 'three';
import {SHUTTLE,shuttleSAtZ,SHUTTLE_STOPS,SHUTTLE_XING,SHUTTLE_PLAZA_S,SHUTTLE_PLATFORM,SHUTTLE_NAME,shuttleAt} from './shuttleLine';
import {groundLift,unlifted} from '../elevation';
import {lampPost} from '../lampPost';
import type {Obstacle} from '../simulation';
import type {PropTagger} from '../../graphics/propReactions';

type Put=(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
type Surface=Obstacle&{height:number};
export type ShuttleTools={town:T.Object3D;put:Put;prop:PropTagger;obstacles:Obstacle[];walkSurfaces:Surface[];surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[]};
export type ShuttleStats={triangles:number;meshes:number;colliders:number;surfaces:number;boxes:{x:number;z:number;w:number;d:number;kind:string}[];tris:Record<string,number>};
/** The Island Line's paints (trainWorld.ts C) + the station boards' green / cream and the park hedge. */
const C={rail:'#5d6166',railTop:'#a7abae',sleeper:'#6f5843',ballast:'#9a948a',platform:'#d3cbbb',platformSide:'#a8a091',edge:'#f2c230',timber:'#5e4630',
 roof:'#566270',pane:'#a9c9d2',bench:'#b48a5e',crossDeck:'#55524d',board:'#244d49',ink:'#fff0cf',white:'#f4f1e6',red:'#d6453d',cap:'#2c2a28',hedge:'#5d8a4f',green:'#2f9a5a'} as const;
const RAIL_HALF_GAUGE=.68,BALLAST_TOP=.12,SLEEPER_TOP=.2,RAIL_TOP=.34,INLAY=-.03;/* the plaza's paving top is ground -0.0375 (world.ts path(): a 3.5 cm slab at -0.055): the inlay sits 7.5 mm over it */
/** One 50 m batch cell column for the whole line (x -150..-100): see the header. */
export const shuttleCell=(z:number)=>'-3:'+Math.floor(z/50);

// A 5 x 7 pixel font for the boards (only the letters the names use); each glyph is drawn as merged rectangles (~6 quads a letter).
const GLYPHS:Record<string,string>={A:'.###.#...##...######...##...##...#',B:'####.#...##...#####.#...##...#####.',C:'.#####....#....#....#....#.....####',D:'####.#...##...##...##...##...#####.',
 E:'######....#....####.#....#....#####',H:'#...##...##...#######...##...##...#',I:'#####..#....#....#....#....#..#####',K:'#...##..#.#.#..##...#.#..#..#.#...#',
 L:'#....#....#....#....#....#....#####',M:'#...###.###.#.##.#.##...##...##...#',N:'#...###..##.#.##..###...##...##...#',O:'.###.#...##...##...##...##...#.###.',
 P:'####.#...##...#####.#....#....#....',S:'.#####....#.....###.....#....#####.',T:'#####..#....#....#....#....#....#..',U:'#...##...##...##...##...##...#.###.',
 Y:'#...##...#.#.#...#....#....#....#..','-':'...............###...............'};
/** The rectangles of a glyph (col, row, w, h in pixels; row 0 = top): runs per row, merged down while the run repeats. */
function glyphRects(g:string):[number,number,number,number][]{const out:[number,number,number,number][]=[],used=new Set<string>();
 const on=(c:number,r:number)=>g[r*5+c]==='#';
 for(let r=0;r<7;r++)for(let c=0;c<5;c++){if(!on(c,r)||used.has(c+','+r))continue;let w=1;while(c+w<5&&on(c+w,r)&&!used.has((c+w)+','+r))w++;
  let h=1;outer:while(r+h<7){for(let k=0;k<w;k++)if(!on(c+k,r+h)||used.has((c+k)+','+(r+h)))break outer;if((c>0&&on(c-1,r+h)&&!used.has((c-1)+','+(r+h)))&&!on(c-1,r))break;h++;}
  for(let i=0;i<w;i++)for(let j=0;j<h;j++)used.add((c+i)+','+(r+j));out.push([c,r,w,h]);}
 return out;}

/** Triangle soup in world coordinates, made into a geometry centred on (cx, cz). */
class Soup{p:number[]=[];
 tri(a:number[],b:number[],c:number[]){this.p.push(...a,...b,...c);}
 /** a quad a b c d (any winding); `out` = a point the face must turn AWAY from (its normal points from `out` toward the quad) */
 quad(a:number[],b:number[],c:number[],d:number[],out?:number[]){
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  let flip=false;if(out){const cx=(a[0]+c[0])/2-out[0],cy=(a[1]+c[1])/2-out[1],cz=(a[2]+c[2])/2-out[2];flip=nx*cx+ny*cy+nz*cz<0;}else flip=ny<0;
  if(flip){this.tri(a,c,b);this.tri(a,d,c);}else{this.tri(a,b,c);this.tri(a,c,d);}}
 /** an oriented box: centre, half sizes along the line's tangent (u), its normal (v) and up; tangent (tx, tz); faces: all but the bottom */
 box(x:number,y:number,z:number,tx:number,tz:number,hu:number,hv:number,hh:number,bottom=false){const nx=tz,nz=-tx,P=(a:number,b:number,c:number)=>[x+tx*a+nx*b,y+c,z+tz*a+nz*b];
  const k=[P(-hu,-hv,-hh),P(hu,-hv,-hh),P(hu,hv,-hh),P(-hu,hv,-hh),P(-hu,-hv,hh),P(hu,-hv,hh),P(hu,hv,hh),P(-hu,hv,hh)],o=[x,y,z];
  this.quad(k[4],k[5],k[6],k[7],o);this.quad(k[0],k[1],k[5],k[4],o);this.quad(k[1],k[2],k[6],k[5],o);this.quad(k[2],k[3],k[7],k[6],o);this.quad(k[3],k[0],k[4],k[7],o);if(bottom)this.quad(k[0],k[1],k[2],k[3],o);}
 /** top + the two long sides only (a hedge run: its ends are hidden by the next piece / never seen) */
 sides(x:number,y:number,z:number,tx:number,tz:number,hu:number,hv:number,hh:number){const nx=tz,nz=-tx,P=(a:number,b:number,c:number)=>[x+tx*a+nx*b,y+c,z+tz*a+nz*b],o=[x,y,z];
  this.quad(P(-hu,-hv,hh),P(hu,-hv,hh),P(hu,hv,hh),P(-hu,hv,hh),o);this.quad(P(-hu,-hv,-hh),P(hu,-hv,-hh),P(hu,-hv,hh),P(-hu,-hv,hh),o);this.quad(P(-hu,hv,-hh),P(hu,hv,-hh),P(hu,hv,hh),P(-hu,hv,hh),o);}
 geometry(cx:number,cz:number):T.BufferGeometry|null{if(!this.p.length)return null;const a=new Float32Array(this.p);for(let i=0;i<a.length;i+=3){a[i]-=cx;a[i+2]-=cz;}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3));g.computeVertexNormals();return g;}}

/** Builds the line. Runs inside the world build (before the batch pass), synchronously, with its own heights (unlifted). */
export function buildShuttle(t:ShuttleTools):ShuttleStats{return unlifted(()=>build(t));}
function build(t:ShuttleTools):ShuttleStats{
 const {town,put,prop,obstacles,walkSurfaces}=t,n0=town.children.length,S=SHUTTLE,st:ShuttleStats={triangles:0,meshes:0,colliders:0,surfaces:0,boxes:[],tris:{}};
 const soups=new Map<string,Soup>();/* key = paint|cell */const soup=(c:string,z:number)=>{const k=c+'|'+shuttleCell(z);let s=soups.get(k);if(!s)soups.set(k,s=new Soup());return s;};
 const g=(x:number,z:number)=>groundLift(x,z);
 const collide=(o:Obstacle,kind:string)=>{obstacles.push(o);st.colliders++;st.boxes.push({x:o.x,z:o.z,w:o.w,d:o.d,kind});};
 /** an axis-aligned collider round an oriented footprint (half sizes along the tangent / normal) */
 const collideO=(x:number,z:number,tx:number,tz:number,hu:number,hv:number,kind:string)=>collide({x,z,w:2*(Math.abs(tx)*hu+Math.abs(tz)*hv),d:2*(Math.abs(tz)*hu+Math.abs(tx)*hv)},kind);
 const surface=(x:number,z:number,w:number,d:number,height:number)=>{walkSurfaces.push({x,z,w,d,height});st.surfaces++;};
 const off=(s:number,v:number,y:number)=>{const p=shuttleAt(s);const x=p.x+p.tz*v,z=p.z-p.tx*v;return [x,g(x,z)+y,z];};
 const inPlaza=(s:number)=>s>SHUTTLE_PLAZA_S.s0&&s<SHUTTLE_PLAZA_S.s1,inXing=(s:number)=>s>=SHUTTLE_XING.s0&&s<=SHUTTLE_XING.s1;
 const ROW=4,rows=Math.ceil(S.length/ROW);
 // ---- the track: 4 m rows (the line's tightest radius is ~600 m: a 4 m chord is 3 mm off the curve) ----
 for(let r=0;r<rows;r++){const s0=r*ROW,s1=Math.min(S.length,s0+ROW),sm=(s0+s1)/2,z=shuttleAt(sm).z,under=[shuttleAt(sm).x,g(shuttleAt(sm).x,z)-1,z];
  const plaza=inPlaza(sm);
  for(const side of [-1,1]){const v=side*RAIL_HALF_GAUGE,w=.055,top=plaza?INLAY+.012:RAIL_TOP,foot=plaza?INLAY:SLEEPER_TOP;
   soup(C.railTop,z).quad(off(s0,v-w,top),off(s1,v-w,top),off(s1,v+w,top),off(s0,v+w,top),under);
   if(!plaza){/* the rail's OUTER web only (the inner one is hidden between the heads from every walking view: -228 tris on the 4k budget) */const mid=off(sm,v,foot+.07),vo=v+side*w;soup(C.rail,z).quad(off(s0,vo,foot),off(s1,vo,foot),off(s1,vo,top),off(s0,vo,top),mid);}}
  if(plaza){// flush inlay (the crossing deck's own paint and width across the crossing)
   const x0=inXing(sm),h=x0?2:1.45;soup(C.crossDeck,z).quad(off(s0,-h,INLAY),off(s1,-h,INLAY),off(s1,h,INLAY),off(s0,h,INLAY),under);continue;}
  // ballast: top + two sloping sides (to 1.9 m, just under the ground)
  soup(C.ballast,z).quad(off(s0,-1.45,BALLAST_TOP),off(s1,-1.45,BALLAST_TOP),off(s1,1.45,BALLAST_TOP),off(s0,1.45,BALLAST_TOP),under);
  soup(C.ballast,z).quad(off(s0,-1.9,-.06),off(s1,-1.9,-.06),off(s1,-1.45,BALLAST_TOP),off(s0,-1.45,BALLAST_TOP),under);
  soup(C.ballast,z).quad(off(s0,1.45,BALLAST_TOP),off(s1,1.45,BALLAST_TOP),off(s1,1.9,-.06),off(s0,1.9,-.06),under);
  // sleepers: top face only (the Island Line's own rule)
  for(let s=s0+.6;s<s1;s+=1.25){/* (1.25 m: the 4k triangle budget; the Island Line lays one a metre) */const p=shuttleAt(s),hw=.125,a=off(s-hw,-1.15,SLEEPER_TOP),b=off(s+hw,-1.15,SLEEPER_TOP),c=off(s+hw,1.15,SLEEPER_TOP),d=off(s-hw,1.15,SLEEPER_TOP);soup(C.sleeper,p.z).quad(a,b,c,d,under);}
 }
 // walk surfaces on the bed (feet on the sleepers, as on the Island Line: trainLayout.trainWalkHeight), 6 m pieces, outside the plaza
 for(let s=0;s<S.length;s+=6){const sm=Math.min(S.length,s+3),e=Math.min(S.length,s+6);if(inPlaza(sm))continue;const p=shuttleAt(sm),q=shuttleAt(s),r2=shuttleAt(e);
  const w=Math.abs(r2.x-q.x)+2.6,d=Math.abs(r2.z-q.z)+2.6*Math.abs(p.tx)+.01;surface(p.x,p.z,w,Math.max(d,e-s),g(p.x,p.z)+SLEEPER_TOP);}
 // ---- buffer stops: two posts, a beam, a red board, sleepers stacked behind ----
 for(const [s,dir] of [[.6,-1],[S.length-.6,1]] as const){const p=shuttleAt(s),y=g(p.x,p.z),tx=p.tx*dir,tz=p.tz*dir,o=soup(C.timber,p.z);
  for(const v of [-.75,.75]){const q=off(s,v,0);o.box(q[0],y+.55,q[2],tx,tz,.12,.12,.45);}
  const b=off(s,0,0);o.box(b[0],y+.95,b[2],tx,tz,.14,.95,.1);soup(C.red,p.z).box(b[0]-tx*.15,y+.95,b[2]-tz*.15,tx,tz,.02,.8,.08);
  collideO(b[0],b[2],tx,tz,.3,1.05,'buffer');}
 // ---- the three stops ----
 const P=SHUTTLE_PLATFORM;
 for(const stp of SHUTTLE_STOPS){const sm=stp.sMid,p=shuttleAt(sm),vC=-(P.v0+P.depth/2),c=off(sm,vC,0),y0=g(c[0],c[2]),top=y0+P.y,tx=p.tx,tz=p.tz,z=p.z;
  // the platform: a box (top + sides), the yellow edge strip on the track side, a ramp at each end (step-free)
  soup(C.platformSide,z).box(c[0],y0+P.y/2-.04,c[2],tx,tz,P.len/2,P.depth/2,P.y/2+.04);
  {const a=off(stp.s0,-P.v0-.02,P.y+.004),b=off(stp.s1,-P.v0-.02,P.y+.004),cc=off(stp.s1,-P.v0-.42,P.y+.004),d=off(stp.s0,-P.v0-.42,P.y+.004);soup(C.edge,z).quad(a,b,cc,d,[c[0],y0-1,c[2]]);
   const e=off(stp.s0,-P.v0-.42,P.y+.002),f=off(stp.s1,-P.v0-.42,P.y+.002),h=off(stp.s1,-P.v0-P.depth,P.y+.002),i=off(stp.s0,-P.v0-P.depth,P.y+.002);soup(C.platform,z).quad(e,f,h,i,[c[0],y0-1,c[2]]);}
  for(const [se,dir] of [[stp.s0,-1],[stp.s1,1]] as const){const RL=3.2,a=off(se,-P.v0,P.y),b=off(se,-P.v0-P.depth,P.y),cc=off(se+dir*RL,-P.v0-P.depth,0),d=off(se+dir*RL,-P.v0,0);
   soup(C.platform,z).quad(a,b,cc,d,[c[0],y0-2,c[2]]);soup(C.platformSide,z).quad(off(se,-P.v0-P.depth,P.y),off(se,-P.v0-P.depth,0),cc,cc,[c[0],y0,c[2]]);
   // the ramp as two half-height walk steps (walk surfaces are flat boxes)
   for(const [k,h] of [[.25,P.y*.66],[.6,P.y*.33]] as const){const q=off(se+dir*RL*k,vC,0);surface(q[0],q[2],P.depth+Math.abs(tx)*RL*.35,Math.abs(tz)*RL*.35+.6,g(q[0],q[2])+h);}}
  // walk surface: the whole deck (axis-aligned: the line is within 3 deg of north along every platform)
  surface(c[0],c[2],P.depth+Math.abs(tx)*P.len,P.len*Math.abs(tz)+P.depth*Math.abs(tx),top);
  // shelter at the back (west) edge, 4.4 m long, middle of the platform: 2 posts, a back pane, a roof
  {const u0=-1.6,back=-P.v0-P.depth+.25,o=soup(C.timber,z);for(const du of [-2.1,2.1]){const q=off(sm+u0+du,back,0);o.box(q[0],top+1.2,q[2],tx,tz,.07,.07,1.2);collideO(q[0],q[2],tx,tz,.12,.12,'shelter-post');}
   const r=off(sm+u0,back+.7,0);soup(C.roof,z).box(r[0],top+2.45,r[2],tx,tz,2.4,.95,.05);const pn=off(sm+u0,back,0);soup(C.pane,z).box(pn[0],top+1.25,pn[2],tx,tz,2.05,.03,.85);
   // bench under it, facing the track (east): seat, back, two legs
   const bs=off(sm+u0,back+.45,0),bk=off(sm+u0,back+.2,0),bb=soup(C.bench,z);bb.box(bs[0],top+.45,bs[2],tx,tz,.8,.2,.035);bb.box(bk[0],top+.72,bk[2],tx,tz,.8,.03,.16);
   {const q=off(sm+u0,back+.4,0);soup(C.cap,z).box(q[0],top+.21,q[2],tx,tz,.6,.04,.21);}/* one iron frame under the seat */collideO(bs[0],bs[2],tx,tz,.85,.3,'bench');}
  // park lamp at the north end of the platform's back edge
  {const q=off(stp.s0+1.2,-P.v0-P.depth+.35,0);prop('lamp',()=>{lampPost(put,q[0],q[2],top,'park');});collide({x:q[0],z:q[2],w:.42,d:.42},'lamp');}
  // name board on two legs at the platform's south part, facing EAST (the track, the footpath, the tram's windows)
  {const u=4.3,bw=3.5,bh=.82,yb=top+2.05,q=off(sm+u,-P.v0-P.depth+.3,0),o=soup(C.board,z);o.box(q[0],yb,q[2],tx,tz,bw/2,.04,bh/2);
   for(const du of [-1.45,1.45]){const l=off(sm+u+du,-P.v0-P.depth+.3,0);soup(C.cap,z).box(l[0],top+(yb-bh/2-top)/2,l[2],tx,tz,.04,.04,(yb-bh/2-top)/2);collideO(l[0],l[2],tx,tz,.08,.08,'board-leg');}
   // the face (looking EAST): the name big, a green band with "STADIUM SHUTTLE" small. Seen from the east a viewer's right hand is
   // north, so the letters run from south to north (along -tangent).
   const out=[q[0]-tz*5,yb,q[2]+tx*5];
   const letters=(txt:string,px:number,yc:number,v:number)=>{const W=txt.length*6-1,o2=soup(C.ink,z),f=off(sm+u,v,0);
    for(let i=0;i<txt.length;i++){const gl=GLYPHS[txt[i]];if(!gl)continue;for(const [cx,ry,w,h] of glyphRects(gl)){const a0=-(i*6+cx-W/2)*px,a1=a0-w*px,y1=yc+(3.5-ry)*px,y0=y1-h*px;
     o2.quad([f[0]+tx*a0,y0,f[2]+tz*a0],[f[0]+tx*a1,y0,f[2]+tz*a1],[f[0]+tx*a1,y1,f[2]+tz*a1],[f[0]+tx*a0,y1,f[2]+tz*a0],out);}}};
   const vb=-P.v0-P.depth+.3;letters(stp.name.toUpperCase(),Math.min(.036,(bw-.3)/(stp.name.length*6)),yb+.12,vb+.045);
   const band=off(sm+u,vb+.043,0);soup(C.green,z).quad([band[0]-tx*bw*.46,yb-.36,band[2]-tz*bw*.46],[band[0]+tx*bw*.46,yb-.36,band[2]+tz*bw*.46],[band[0]+tx*bw*.46,yb-.1,band[2]+tz*bw*.46],[band[0]-tx*bw*.46,yb-.1,band[2]-tz*bw*.46],out);
   letters(SHUTTLE_NAME.toUpperCase(),.024,yb-.23,vb+.047);}
 }
 // ---- the level crossing (plaza axis): stop lines across the road 3.5 m either side of the track; gates + lights, OPEN (static) ----
 {const sa=SHUTTLE_XING.s0,sb=SHUTTLE_XING.s1,p=shuttleAt((sa+sb)/2),z=p.z,tx=p.tx,tz=p.tz,o=soup(C.white,z),under=[p.x,g(p.x,z)-1,z];
  for(const v of [-3.6,3.6]){o.quad(off(sa,v-.15,INLAY+.004),off(sb,v-.15,INLAY+.004),off(sb,v+.15,INLAY+.004),off(sa,v+.15,INLAY+.004),under);}
  // two half-barriers on opposite corners (each closes the road's right half for traffic toward the track): post, light head, raised arm
  for(const [s,v] of [[sb+.7,-2.9],[sa-.7,2.9]] as const)/* west post at the crossing's south end (the Stadium platform's ramp comes down at its north end), east post at the north end */{const q=off(s,v,0),y=q[1],pc=soup(C.white,z);pc.box(q[0],y+.8,q[2],tx,tz,.09,.09,.8);
   soup(C.cap,z).box(q[0],y+1.75,q[2],tx,tz,.06,.42,.16);for(const dv of [-.28,.28]){const l=off(s,v+dv,0);soup(C.red,z).box(l[0]-p.tz*.08*Math.sign(v),y+1.75,l[2]+p.tx*.08*Math.sign(v),tx,tz,.07,.07,.07);}
   const arm=off(s,v+(v<0?.25:-.25),0);soup(C.red,z).box(arm[0],y+1.0+1.6,arm[2],tx,tz,.045,.045,1.6);soup(C.white,z).box(arm[0],y+1.0+2.2,arm[2],tx,tz,.05,.05,.32);
   collideO(q[0],q[2],tx,tz,.2,.2,'gate-post');}
  t.surfaceAreas.push({kind:'path',x:p.x,z:p.z,w:4,d:SHUTTLE_XING.width});}
 // ---- hedges between the track and the footpath (park stretches; 6 m pieces, gaps mid-way) ----
 const HEDGE=[[-165,-130],[-120,-82],[-26,18]] as const;/* none by the pond (the walk round the buffer stays open) */
 for(const [za,zb] of HEDGE)for(let zz=za;zz+6<=zb+1e-6;zz+=6.5){const s=(shuttleSAtZ(zz)+shuttleSAtZ(zz+6))/2,p=shuttleAt(s),q=off(s,3.5,0);soup(C.hedge,p.z).sides(q[0],q[1]+.38,q[2],p.tx,p.tz,3,.28,.4);collideO(q[0],q[2],p.tx,p.tz,3,.3,'hedge');}
 // ---- the soups -> meshes (painted, keyed to the line's cell column) ----
 soups.forEach((sp,k)=>{const [paint,cell]=[k.slice(0,k.indexOf('|')),k.slice(k.indexOf('|')+1)];const cz=(+cell.split(':')[1]+.5)*50,cx=-103,geo=sp.geometry(cx,cz);if(!geo)return;
  const m=put(geo,paint,cx,0,cz);m.userData.shuttle=true;void m;});
 for(let i=n0;i<town.children.length;i++){const top=town.children[i];top.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;/* put()'s own shadow flag, as the Island Line's pieces: they join the park cells' existing batches (+0 draws; a no-shadow piece made a batch of its own in 5 cells: Node A/B +6) */m.userData.batchCell=shuttleCell(top.position.z);st.meshes++;
  const gm=m.geometry,tr=(gm.index?gm.index.count:gm.getAttribute('position').count)/3;st.triangles+=tr;const key=m.userData.shuttle?'line':'lamps';st.tris[key]=(st.tris[key]??0)+tr;});}
 (town.userData as {shuttle?:ShuttleStats}).shuttle=st;
 return st;
}
