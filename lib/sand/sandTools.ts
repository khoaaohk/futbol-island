/**
 * Dec 22 2026 (owner: "for the smooth and rake. have a tool for it. an actual rake"): the rake and the smoothing board as things you hold. The one in
 * hand stands on the sand where the finger works, its teeth in the grooves they draw, its handle towards you. Each is one mesh and one shadow, drawn
 * only while it is in use (or a mouse hovers with it); nothing is made until the first time.
 */
import * as T from 'three';
import type {Part} from './sandPropShapes';

type RGB=[number,number,number];
const WOOD:RGB=[.8,.58,.36],WOOD_DARK:RGB=[.62,.42,.26],RED:RGB=[.86,.33,.24],CREAM:RGB=[.97,.92,.8],STEEL:RGB=[.72,.76,.78];
const at=(x:number,y:number,z:number,rx=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,0,rz)),new T.Vector3(1,1,1));
/** A rod from a to b, in pieces so that its shadow can follow the sand. */
function rod(a:RGB,b:RGB,r:number,c:RGB,sides=8,cuts=1,r2=r):Part{const A=new T.Vector3(...a),d=new T.Vector3(...b).sub(A),L=d.length();
 return {g:new T.CylinderGeometry(r2,r,L,sides,cuts),c,m:new T.Matrix4().compose(A.clone().addScaledVector(d,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))};}
/** x = along the head, +z = towards the hand, y = 0 the sand. `half`, `gap` = the grooves this engine draws (teeth stand in them). */
export function rakeParts(half:number,gap:number):Part[]{const o:Part[]=[],n=Math.floor(half/gap+1e-6),w=Math.max(n*gap,half*.8)+.07;
 o.push({g:new T.BoxGeometry(w*2,.085,.1,8,1,1),c:RED,m:at(0,.2,0)});for(const e of [-w,w])o.push({g:new T.CylinderGeometry(.05,.05,.085,10),c:RED,m:at(e,.2,0)});
 for(let k=-n;k<=n;k++)o.push(rod([k*gap,.19,0],[k*gap,-.055,-.03],.032,RED,7,1,.022));
 o.push(rod([0,.2,.02],[0,.36,.17],.05,STEEL,9),rod([0,.32,.135],[0,.84,1.27],.036,WOOD,9,9),rod([0,.75,1.08],[0,.9,1.4],.047,WOOD_DARK,9,2));return o;}
/** A plasterer's float: a flat board with a turned-up front and a grip over it. */
export function boardParts(half:number):Part[]{const w=half*.92;
 return [{g:new T.BoxGeometry(w*2,.05,.4,10,1,4),c:CREAM,m:at(0,.035,0)},{g:new T.BoxGeometry(w*2,.045,.12,10,1,1),c:CREAM,m:at(0,.055,-.235,.42)},{g:new T.BoxGeometry(w*1.5,.045,.13,6,1,1),c:WOOD_DARK,m:at(0,.08,.03)},
  rod([-w*.5,.08,.03],[-w*.5,.27,.03],.034,WOOD_DARK,8),rod([w*.5,.08,.03],[w*.5,.27,.03],.034,WOOD_DARK,8),rod([-w*.66,.285,.03],[w*.66,.285,.03],.052,RED,10,6)];}

/** Its way round: the head across the stroke, the handle on your side. A back-and-forth scrub keeps the handle still (only the head's line matters). */
export function toolTurn(now:number,tx:number,tz:number,camYaw:number):number{if(!tx&&!tz)return now;const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
 const along=Math.atan2(tx,tz);let to=now+wrap(along-now);if(Math.abs(wrap(to-now))>Math.PI/2)to=now+wrap(to+Math.PI-now);
 return Math.abs(wrap(to-camYaw))>1.75?to+Math.PI*(wrap(to-camYaw)>0?-1:1):to;}

/** Its shadow's outline: strips lying where the head and the handle are, their edges soft (`edge` 0 = the rim). */
export function toolShade(kind:'rake'|'board',half:number):T.BufferGeometry{const P:number[]=[],E:number[]=[],strip=(a:RGB,b:RGB,w:number,n:number)=>{const A=new T.Vector3(...a),d=new T.Vector3(...b).sub(A),s=new T.Vector3(d.z,0,-d.x).normalize().multiplyScalar(w);
  const v=(i:number,j:number)=>{const q=A.clone().addScaledVector(d,i/n).addScaledVector(s,j);P.push(q.x,q.y,q.z);E.push(j||i===0||i===n?0:1);};for(let i=0;i<n;i++)for(const j of [-1,0]){v(i,j);v(i+1,j);v(i,j+1);v(i,j+1);v(i+1,j);v(i+1,j+1);}};
 if(kind==='rake'){strip([-half*1.12,.12,0],[half*1.12,.12,0],.14,12);strip([0,.2,.12],[0,.9,1.4],.075,12);}else strip([-half*1.02,.03,-.03],[half*1.02,.03,-.03],.34,12);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('edge',new T.Float32BufferAttribute(E,1));return g;}
/** ... laid on the sand along the sun, in the colour the beach's own shadows have. `head` = the props' vertex shader up to its light: the sand's height. */
export const TOOL_SHADE_VERT=(head:string)=>head+/* glsl */`uniform vec3 uSun;uniform vec3 uFoot;uniform mat4 uTool;attribute float edge;varying float vE;
void main(){vec3 q=(uTool*vec4(position,1.)).xyz;q.xz-=uSun.xz/max(uSun.y,.25)*max(0.,q.y-uFoot.y);q.y=sandH(q.xz)+.012;vE=edge*(1.-smoothstep(.02,.08,fieldAt(q.xz).g));vPos=q;vec4 w=modelMatrix*vec4(q,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const TOOL_SHADE_FRAG='uniform vec3 uShadeK;varying float vE;void main(){gl_FragColor=vec4(mix(vec3(1.),uShadeK,smoothstep(0.,.75,vE)),1.);}';

export type HeldTool={kind:'rake'|'board';x:number;z:number;/** the stroke's direction, 0 0 = none yet */tx:number;tz:number;/** working, or held over the sand */down:boolean};
export function createHeldTools(o:{merge:(p:Part[])=>T.BufferGeometry;mat:T.Material;/** its uFoot = where the tool stands */shadow:T.ShaderMaterial;add:(m:T.Mesh,order:number)=>void;height:(x:number,z:number)=>number;grooves:()=>{half:number;gap:number};board:number}){
 const made:Partial<Record<HeldTool['kind'],{mesh:T.Mesh;dark:T.Mesh}>>={},q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(1,1,1),e=new T.Euler();let turn=NaN,lift=.3,y=0,shown:HeldTool['kind']|null=null;
 const get=(k:HeldTool['kind'])=>{const old=made[k];if(old)return old;const G=o.grooves(),g=o.merge(k==='rake'?rakeParts(G.half,G.gap):boardParts(o.board)),mesh=new T.Mesh(g,o.mat),dark=new T.Mesh(toolShade(k,k==='rake'?G.half:o.board*.92),o.shadow);o.add(dark,1);o.add(mesh,2);return made[k]={mesh,dark};};
 function hide(){shown=null;turn=NaN;lift=.3;for(const m of Object.values(made))m.mesh.visible=m.dark.visible=false;}
 return {hide,get shown(){return shown;},get turn(){return turn;},
  /** once a drawn frame */
  show(t:HeldTool,dt:number,camYaw:number){const m=get(t.kind);if(shown!==t.kind){hide();shown=t.kind;}const first=turn!==turn;if(first)turn=camYaw+.6/* a little across: seen along its handle it was only a head */;
   const to=toolTurn(turn,t.tx,t.tz,camYaw),k=first?1:1-Math.exp(-dt*13);turn+=(to-turn)*k;lift+=((t.down?0:.16)-lift)*(1-Math.exp(-dt*(t.down?26:12)));
   // it lies on what is under its head, not on one point: the mean of three places, never in a wall
   const c=Math.cos(turn),n=Math.sin(turn),w=o.grooves().half*.7,h=[-w,0,w].map(u=>o.height(t.x+c*u,t.z-n*u)),want=Math.max((h[0]+h[1]+h[2])/3,Math.max(...h)-.1);y=first||Math.abs(want-y)>1.2?want:y+(want-y)*(1-Math.exp(-dt*22));
   e.set(t.down?0:-.1,turn,0,'YXZ');q.setFromEuler(e);p.set(t.x,y+lift,t.z);(o.shadow.uniforms.uFoot.value as T.Vector3).set(t.x,y,t.z);(o.shadow.uniforms.uTool.value as T.Matrix4).compose(p,q,s);
   m.mesh.visible=m.dark.visible=true;m.mesh.matrix.compose(p,q,s);m.mesh.matrixWorldNeedsUpdate=true;},
  dispose(){for(const m of Object.values(made)){m.mesh.geometry.dispose();m.dark.geometry.dispose();}}};}
