/**
 * SAND-10 (Dec 21 2026, `lag_sand`): pick up the ball, the goal or a flag, with any tool in the hand. The owner: "make it so we can grab the
 * goal and ball and move it", "should be able to grab and move the flags. also delete them". Where things may stand, undo and the save are
 * lib/sand/sandProps.ts (pure); this file draws them and follows the finger.
 *
 *  - a press that starts ON one lifts it at once; a press on sand never reaches this file (sandRoom.ts begin asks first);
 *  - pointer events only keep the newest position; frame() works it out just before the picture is drawn, with that picture's camera;
 *  - the ring lies where it will land: the nearest place it fits, so letting go always works;
 *  - a tap on a flag changes its colour; a flag over the bin (SandHud.tsx) or the Delete key goes away. Undo brings everything back.
 * Cost: 4 draws (goal, ball, its shadow, loose flags; the goal and the ball were 1 before) + the ring while something is held. No work a
 * frame beyond a few height reads and one water reading while nothing is held.
 */
import * as T from 'three';
import {BALL_R,MAX_FREE,isTower,type FlagRef,type PropKind,type SandProps,type Spot} from './sandProps';
import {createSandBall,type Water} from './sandBall';
import {type SandTower,type SandWallSeg} from './sandSim';

type Part={g:T.BufferGeometry;c:[number,number,number];m?:T.Matrix4};
/** The goal and the football, both round their own point on the ground. */
export function propShapes(merge:(p:Part[])=>T.BufferGeometry){
 const WH:[number,number,number]=[.98,.98,.96];
 // SAND-16 (review: "it reads as a white bench"): thick round posts and bar, thin stays behind, and a net of cords: a mouth you see into from the
 // sea, a net you see through from the land. Still one mesh; the outline on the ground is the old one (frameDist).
 const NET:[number,number,number]=[.8,.86,.88],rod=(a:number[],b:number[],r:number,c=WH,n=8):Part=>{const A=new T.Vector3(...a),d=new T.Vector3(...b).sub(A),L=d.length();return {g:new T.CylinderGeometry(r,r,L+(n>4?r:0),n,1,n<5),c,m:new T.Matrix4().compose(A.addScaledVector(d,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))};};
 const H=.96,X=.9,F0=.1,TOP=.34,FOOT=.7,parts:Part[]=[rod([-X,-.05,F0],[-X,H,F0],.062),rod([X,-.05,F0],[X,H,F0],.062),rod([-X-.03,H,F0],[X+.03,H,F0],.062)];
 for(const e of [-X,X]){parts.push(rod([e,H,F0],[e,H-.02,TOP],.026),rod([e,H-.02,TOP],[e,.02,FOOT],.026),rod([e,.02,F0],[e,.02,FOOT],.026));for(let i=1;i<5;i++){const y=H*i/5,z=FOOT+(TOP-FOOT)*(y-.02)/(H-.04);parts.push(rod([e,y,F0],[e,y,z],.009,NET,3));}for(const u of [.25,.42])parts.push(rod([e,.02,u],[e,u<TOP?H-.01:H*(FOOT-u)/(FOOT-TOP),u],.009,NET,3));}
 parts.push(rod([-X,.02,FOOT],[X,.02,FOOT],.026));for(let i=1;i<12;i++){const x=-X+2*X*i/12;parts.push(rod([x,H,F0],[x,H-.02,TOP],.009,NET,3),rod([x,H-.02,TOP],[x,.02,FOOT],.009,NET,3));}for(let i=0;i<6;i++){const k=i/6;parts.push(rod([-X,H-.02-(H-.04)*k,TOP+(FOOT-TOP)*k],[X,H-.02-(H-.04)*k,TOP+(FOOT-TOP)*k],.009,NET,3));}
 const goal=merge(parts);
 // SAND-2: a football's 12 dark patches (round the icosahedron's 12 corners); a contact shadow so it sits on the sand
 const ball=merge([{g:new T.IcosahedronGeometry(BALL_R,2),c:WH}]),c=ball.getAttribute('color') as T.BufferAttribute,p=ball.getAttribute('position'),F=(1+Math.sqrt(5))/2,q=new T.Vector3(),v=new T.Vector3();
 const corners=[[0,1,F],[0,1,-F],[0,-1,F],[0,-1,-F],[1,F,0],[1,-F,0],[-1,F,0],[-1,-F,0],[F,0,1],[F,0,-1],[-F,0,1],[-F,0,-1]].map(a=>new T.Vector3(...a).normalize());
 for(let f=0;f<c.count;f+=3){q.set(0,0,0);for(let k=0;k<3;k++)q.add(v.fromBufferAttribute(p,f+k));q.normalize();if(corners.some(a=>a.dot(q)>.955))for(let k=0;k<3;k++)c.setXYZ(f+k,.16,.2,.3);}
 const shadow=merge([{g:new T.CircleGeometry(.21,18).rotateX(-Math.PI/2),c:[.56,.48,.36]}]),ring=merge([{g:new T.RingGeometry(.8,1,36).rotateX(-Math.PI/2),c:[1,1,1]}]);
 return {goal,ball,shadow,ring};}

/** A tower's flag as it is drawn now (sandRoom.ts syncTowers). */
export type DrawnFlag={t:SandTower;x:number;y:number;z:number};
export type SandGrabPorts={props:SandProps;towers:readonly SandTower[];colours:readonly string[];
 add<M extends T.Object3D>(m:M,order?:number):M;merge:(p:Part[])=>T.BufferGeometry;flagGeo:T.BufferGeometry;solid:T.Material;/** see-through, over everything */soft:T.Material;
 height(x:number,z:number):number;/** the water at a point */flow(x:number,z:number,out:Water):void;/** ... over the untouched beach, the sea at rest */rest(x:number,z:number):number;/** the way back into the picture for a ball that floated out of it */home(x:number,z:number):Spot|null;drawn:readonly DrawnFlag[];
 /** client pixels -> the untouched beach under them */ground(cx:number,cy:number):Spot|null;/** plot metres -> client pixels */screen(x:number,y:number,z:number,out:{x:number;y:number}):void;/** sand stands in front of this point */hidden(x:number,y:number,z:number):boolean;
 /** the tower flags are to be drawn again */sync():void;/** the bin: null = away */bin(v:{hot:boolean;colour:string}|null):void;binAt():{x:number;y:number;r:number}|null};
export type GrabEnd={kind:PropKind;/** the beach changed: an undo step */did:boolean;/** it landed (a pop) */landed:boolean};
type Held={kind:PropKind;flag:FlagRef|null;id:number;touch:boolean;/** the thing's foot on the screen, from the finger */dx:number;dy:number;/** pressed at, now at */sx:number;sy:number;px:number;py:number;moved:boolean;t:number;x:number;y:number;z:number;at:Spot|null;tower:SandTower|null;walls:readonly SandWallSeg[];sureX:number;sureZ:number;hot:boolean;shown:boolean};
const LIFT=.26,DROP_S=.24,/** px: less than this is a tap */SLOP={mouse:5,touch:10} as const;

export function createSandGrab(o:SandGrabPorts){
 const {props}=o,goalAt={x:o.props.goal.x,z:o.props.goal.z},shape=propShapes(o.merge),goalMesh=o.add(new T.Mesh(shape.goal,o.solid)),ballMesh=o.add(new T.Mesh(shape.ball,o.solid)),shadow=o.add(new T.InstancedMesh(shape.shadow,o.solid,MAX_FREE+2)),
  ring=o.add(new T.Mesh(shape.ring,o.soft),3),loose=o.add(new T.InstancedMesh(o.flagGeo,o.solid,MAX_FREE+2));ring.visible=false;loose.count=0;
 const M=new T.Matrix4(),V=new T.Vector3(),V2=new T.Vector3(),S=new T.Vector3(),Q=new T.Quaternion(),C=new T.Color(),a={x:0,y:0},b={x:0,y:0};
 let held:Held|null=null,hover:FlagRef|null=null,fall:{kind:PropKind;flag:FlagRef|null;x:number;y:number;z:number;t:number}|null=null,wasFlags='',wasDark='';const spin=new T.Quaternion(),turn=new T.Quaternion();
 /** the walls that stand, looked up twice a second while the ball rolls */let walls:readonly SandWallSeg[]=[],wallsAt=1e9;const roll=createSandBall({water:o.flow,rest:o.rest,free:(x,z)=>props.rolls(x,z,walls),home:o.home}),rolling={x:0,z:0};
 // ---- where things stand
 const floor=(x:number,z:number)=>o.height(x,z),goalFloor=(g:Spot)=>(floor(g.x-.9,g.z+.1)+floor(g.x+.9,g.z+.1)+floor(g.x-.9,g.z+.7)+floor(g.x+.9,g.z+.7))/4;
 const footOf=(kind:PropKind,flag:FlagRef|null):{x:number;y:number;z:number}=>{if(kind==='goal')return {x:props.goal.x,y:goalFloor(props.goal),z:props.goal.z};if(kind==='ball')return {x:props.ball.x,y:floor(props.ball.x,props.ball.z)+roll.lift,z:props.ball.z};
  const d=flag&&isTower(flag)?o.drawn.find(q=>q.t===flag):null,x=flag!.x,z=flag!.z;return d?{x:d.x,y:d.y,z:d.z}:{x,y:flag&&isTower(flag)?Math.max(floor(x,z),flag.g+flag.h)-.05:floor(x,z)-.03,z};};
 const set=(m:T.Object3D,x:number,y:number,z:number,s=1,q=Q.identity())=>{m.matrix.compose(V.set(x,y,z),q,S.set(s,s,s));m.matrixWorldNeedsUpdate=true;};

 // ---- what is under the finger. Ball before goal, flag before tower; a finger gets at least 44 px
 const segPx=(px:number,py:number)=>{const ux=b.x-a.x,uy=b.y-a.y,L=ux*ux+uy*uy,k=L>0?Math.max(0,Math.min(1,((px-a.x)*ux+(py-a.y)*uy)/L)):0;return Math.hypot(px-a.x-ux*k,py-a.y-uy*k);};
 function flagUnder(cx:number,cy:number,reach:number):{flag:FlagRef;far:number}|null{let best:FlagRef|null=null,far=reach,at={x:0,y:0,z:0};
  const look=(f:FlagRef,x:number,y:number,z:number)=>{o.screen(x,y+.1,z,a);o.screen(x,y+.76,z,b);let d=segPx(cx,cy);o.screen(x,y+.67,z,a);o.screen(x+.34,y+.67,z,b);d=Math.min(d,segPx(cx,cy)-3);if(d<far){far=d;best=f;at={x,y:y+.55,z};}};
  for(const d of o.drawn)look(d.t,d.x,d.y,d.z);for(const f of props.flags)look(f,f.x,floor(f.x,f.z),f.z);return best&&!o.hidden(at.x,at.y,at.z)?{flag:best,far}:null;}
 function ballUnder(cx:number,cy:number,least:number){const {x,z}=props.ball,y=floor(x,z)+roll.lift+BALL_R;o.screen(x,y,z,a);const d=Math.hypot(cx-a.x,cy-a.y);if(d>120)return null;o.screen(x,y+BALL_R,z,b);const r=Math.hypot(b.x-a.x,b.y-a.y)*1.15;return d<=Math.max(least,r+4)&&!o.hidden(x,y,z)?{far:d,r}:null;}
 function goalUnder(cx:number,cy:number,least:number){const {x,z}=props.goal,y=goalFloor(props.goal),pts:[number,number][]=[];for(const u of [-.94,.94])for(const [h,v] of [[0,.06],[.9,.06],[0,.72],[.48,.72]]){o.screen(x+u,y+h,z+v,a);pts.push([a.x,a.y]);}
  // the outline of its eight corners, `pad` px wider
  pts.sort((p,q)=>p[0]-q[0]||p[1]-q[1]);const turn=(p:number[],q:number[],r:number[])=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]),half=(l:[number,number][])=>{const h:[number,number][]=[];for(const p of l){while(h.length>1&&turn(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p);}h.pop();return h;};
  const hull=[...half(pts),...half(pts.slice().reverse())],wide=pts[pts.length-1][0]-pts[0][0],pad=Math.max(3,least-wide/2);return hull.every((p,i)=>{const q=hull[(i+1)%hull.length];return turn(p,q,[cx,cy])>-pad*Math.hypot(q[0]-p[0],q[1]-p[1]);})&&!o.hidden(x,y+.6,z+.1);}
 function under(cx:number,cy:number,touch:boolean):{kind:PropKind;flag:FlagRef|null}|null{const least=touch?24:12,ball=ballUnder(cx,cy,touch?24:14),flag=flagUnder(cx,cy,touch?15:8)/* close: a flag stands in front of the sand behind its tower, and building there comes first */;
  if(ball&&(ball.far<=ball.r||!flag||ball.far-ball.r<flag.far))return {kind:'ball',flag:null};if(flag)return {kind:'flag',flag:flag.flag};return goalUnder(cx,cy,touch?24:12)?{kind:'goal',flag:null}:null;}

 // ---- the hand
 function press(id:number,cx:number,cy:number,touch:boolean):boolean{if(held)return false;const u=under(cx,cy,touch);if(!u)return false;const p=footOf(u.kind,u.flag);o.screen(p.x,p.y,p.z,a);
  held={...u,id,touch,dx:a.x-cx,dy:a.y-cy-(touch&&u.kind==='ball'?22:0)/* a fingertip would cover the ball */,sx:cx,sy:cy,px:cx,py:cy,moved:false,t:0,...p,at:null,tower:null,walls:props.standing(),sureX:1e9,sureZ:0,hot:false,shown:false};
  hover=null;fall=null;o.sync();return true;}
 function move(cx:number,cy:number){const h=held;if(!h)return;h.px=cx;h.py=cy;if(!h.moved&&Math.hypot(cx-h.sx,cy-h.sy)>(h.touch?SLOP.touch:SLOP.mouse))h.moved=true;}
 /** Where it would land from here. */
 function aim(h:Held){const g=o.ground(h.px+h.dx,h.py+h.dy);if(!g)return;h.x=g.x;h.z=g.z;h.tower=null;
  if(h.kind==='flag'){const s=h.px+h.dx,t=h.py+h.dy;let far=h.touch?34:26;for(const w of o.towers)if(w.alive&&(w.flag<0||w===h.flag)){o.screen(w.x,w.g+w.h,w.z,a);const d=Math.hypot(a.x-s,a.y-t);if(d<far){far=d;h.tower=w;}}
   if(!h.tower)h.tower=props.bare(g.x,g.z,.5)??(h.flag&&isTower(h.flag)&&h.flag.alive&&Math.hypot(h.flag.x-g.x,h.flag.z-g.z)<.5?h.flag:null);if(h.tower){h.at={x:h.tower.x,z:h.tower.z};return;}}
  if(Math.hypot(g.x-h.sureX,g.z-h.sureZ)<.02&&h.at)return;h.sureX=g.x;h.sureZ=g.z;h.at=props.nearest(h.kind,g.x,g.z,h.walls,h.flag)??h.at;}
 /** Let go. `cancel` = back to where it was. The room wraps this in one undo step. */
 function release(cancel=false,away=false):GrabEnd|null{const h=held;if(!h)return null;if(h.moved&&!cancel)aim(h);held=null;ring.visible=false;if(h.shown)o.bin(null);const end:GrabEnd={kind:h.kind,did:false,landed:true};let flag=h.flag;
  const gone=h.kind==='flag'&&(away||h.hot&&!cancel);
  if(gone){props.moveFlag(h.flag!,null);end.did=true;o.sync();return end;}
  if(!cancel&&h.moved&&h.at){const p=h.at;
   if(h.kind==='goal'){if(Math.hypot(p.x-props.goal.x,p.z-props.goal.z)>.02){props.moveGoal(p);end.did=true;}}
   else if(h.kind==='ball'){if(Math.hypot(p.x-props.ball.x,p.z-props.ball.z)>.02){props.moveBall(p);end.did=true;}}
   else if(h.tower!==h.flag){flag=props.moveFlag(h.flag!,h.tower??p);end.did=true;}}
  else if(!cancel&&h.kind==='flag'){flag=props.paint(h.flag!,o.colours.length);end.did=true;}
  fall={kind:h.kind,flag,x:h.x,y:h.y,z:h.z,t:0};o.sync();return end;}
 const over=(h:Held)=>{const q=h.kind==='flag'&&h.moved?o.binAt():null;return !!q&&Math.hypot(h.px-q.x,h.py-q.y)<q.r;};
 /** Just before the picture is drawn. True = something moves. */
 function frame(dt:number):boolean{const h=held;
  if(h){h.t+=dt;if(h.moved)aim(h);const hot=over(h);if(h.kind==='flag'&&(h.moved||h.t>.25)&&(!h.shown||hot!==h.hot)){h.shown=true;h.hot=hot;o.bin({hot,colour:o.colours[(h.flag?.flag??0)%o.colours.length]});}
   const under=h.kind==='goal'?goalFloor(h):h.kind==='flag'&&!h.moved?footOf('flag',h.flag).y:floor(h.x,h.z);h.y+=(under+LIFT-h.y)*(1-Math.exp(-Math.max(dt,.016)*26));
   ring.visible=!!h.at&&h.moved&&!h.hot;if(ring.visible){const p=h.at!,y=h.tower?h.tower.g+h.tower.h+.14:h.kind==='goal'?goalFloor(p)+.05:floor(p.x,p.z)+.03;ring.matrix.compose(V.set(p.x,y,p.z+(h.kind==='goal'?.4:0)),Q.identity(),h.kind==='goal'?S.set(1.2,1,.62):S.setScalar(h.kind==='ball'?.3:h.tower?.46:.26));ring.matrixWorldNeedsUpdate=true;}}
  if(fall&&(fall.t+=dt/DROP_S)>=1)fall=null;
  // the sea and the ball
  if(h?.kind==='ball'||fall?.kind==='ball')roll.stop();else{wallsAt+=dt;if(wallsAt>.5&&(roll.speed>0||roll.lift>0||wallsAt>2)){wallsAt=0;walls=props.standing();}
   const x=rolling.x=props.ball.x,z=rolling.z=props.ball.z,far=roll.step(dt,rolling);if(far>0){props.drift(rolling.x,rolling.z);const u=rolling.x-x,v=rolling.z-z,L=Math.hypot(u,v)||1;spin.premultiply(turn.setFromAxisAngle(V.set(v/L,0,-u/L),far/BALL_R)).normalize();}}
  /** a thing's place now: in the hand, on its way down, or at rest */
  const place=(kind:PropKind,flag:FlagRef|null)=>{if(h&&h.kind===kind&&h.flag===flag)return h;const p=footOf(kind,flag);if(fall&&fall.kind===kind&&fall.flag===flag){const u=fall.t,k=1-(1-u)*(1-u),d=Math.min(1,u*1.55);p.x+=(fall.x-p.x)*(1-k);p.z+=(fall.z-p.z)*(1-k);p.y+=(fall.y-p.y)*(1-d*d)+(u>.645?.05*Math.sin((u-.645)/.355*Math.PI):0);}return p;};
  const g=place('goal',null);set(goalMesh,g.x,g.y,g.z);goalAt.x=g.x;goalAt.z=g.z;const c=place('ball',null);set(ballMesh,c.x,c.y+BALL_R,c.z,1,spin);const sand=floor(c.x,c.z),up=Math.max(0,c.y-sand);let shades=0;const shade=(x:number,z:number,y:number,s:number)=>{M.compose(V.set(x+.03,y+.008,z+.03),Q.identity(),S.set(s,1,s));shadow.setMatrixAt(shades++,M);};if(roll.lift<.01||c===h)shade(c.x,c.z,sand,1/(1+up*1.5));
  // loose flags, and the one in the hand or on its way down
  let n=0,key='';const put=(f:FlagRef)=>{const p=place('flag',f);if(h?.flag===f&&h.hot)return;if(!isTower(f)||h?.flag===f){const y=floor(p.x,p.z);shade(p.x,p.z,y,.5/(1+Math.max(0,p.y-y)*1.5));}const tip=isTower(f)?0:f.tip??0,gone=isTower(f)?0:f.away??0;M.compose(V.set(p.x,p.y,p.z),tip?Q.setFromAxisAngle(V2.set(Math.cos(f.flag*2.1),0,Math.sin(f.flag*2.1)),1.45*tip*tip):Q.identity(),S.setScalar(1-gone*.6));/* SAND-4: a wave takes it */loose.setMatrixAt(n,M);loose.setColorAt(n++,C.set(o.colours[Math.max(0,f.flag)%o.colours.length]));key+=`${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)},${f.flag},${tip.toFixed(2)};`;};
  for(const f of props.flags)put(f);const t=h?.flag??fall?.flag;if(t&&isTower(t)&&t.flag>=0)put(t);
  /* SAND-10: the ball's and the loose flags' contact shadows */const dark=`${c.x.toFixed(3)},${c.z.toFixed(3)},${c.y.toFixed(3)},${sand.toFixed(3)},${shades};`+key;if(dark!==wasDark){wasDark=dark;shadow.count=shades;shadow.instanceMatrix.needsUpdate=true;}
  if(key!==wasFlags){wasFlags=key;loose.count=n;loose.instanceMatrix.needsUpdate=true;if(loose.instanceColor)loose.instanceColor.needsUpdate=true;}
  return !!h||!!fall;}
 let wasFall=false;
 return {press,move,release,ballMesh,/** once a drawn frame; the tower a flag landed on takes over its drawing again */frame(dt:number){const on=frame(dt);if(wasFall&&!fall)o.sync();wasFall=!!fall;return on;},
  get held(){return held;},/** where the goal is drawn now, in the hand too */goalAt,/** something is in the hand or on its way down */get busy(){return held!==null||fall!==null;},
  /** this tower's flag is drawn here, not on the tower */hides:(t:SandTower)=>held?.flag===t||fall?.flag===t,
  /** The mouse is here with no button down: is something to grab under it? */hoverAt(cx:number,cy:number):boolean{const u=under(cx,cy,false);hover=u?.flag??null;return u!==null;},leave(){hover=null;},
  /** the flag the Delete key means (in the hand, else under the mouse) */get marked():FlagRef|null{return held?held.flag:hover&&(isTower(hover)?hover.flag>=0&&o.towers.includes(hover):props.flags.includes(hover))?hover:null;},
  dispose(){for(const g of Object.values(shape))g.dispose();loose.dispose();shadow.dispose();}};
}
export type SandGrab=ReturnType<typeof createSandGrab>;
