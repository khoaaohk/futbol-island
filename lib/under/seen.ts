/**
 * When an animal counts as seen: it is in your picture, near enough to know it (or you are right beside it), no land between you and it, for half a second. page.ts asks a few
 * times a second (never in a frame of its own); only the animals that are awake anyway are looked at (cast.ts), and nothing is made for it.
 * The lens decides, so it is the same swimming, in the submarine, on the manta, in the sailfish and inside the Current.
 */
import * as T from 'three';
import {overFloor} from './eye';
import {BOOK,idOf,NEAR,type SeaId} from './seaIds';
import type {CastEntry} from './castList';
import type {Life} from './life/kit';
import type {Shoal} from './life/shoal';
/** What it reads of the world (underWorld.ts has all of it). */
export interface Sight{camera:T.PerspectiveCamera;/** You, or what you ride. */state:{x:number;y:number;z:number};scene:T.Object3D;floor(x:number,z:number):number;uniforms:{uTime:{value:number}};flow:{sealed:boolean;inside:number}|null;cast:{live:ReadonlyMap<string,{e:Pick<CastEntry,'kind'>;a:Pick<Life,'group'>}>;shoals:readonly {s:Shoal;mesh:T.Mesh}[];giants:ReadonlyMap<string,{kind:string;on:boolean;mesh:T.Mesh}>};/** The sea cave's animals (lib/cave/caveLife.ts). */caveLife?:readonly {id:string;awake:boolean;home:readonly number[];life:Pick<Life,'group'>}[]|null}
/** So long it must be there (s), and the part of the picture that counts: what only touches the edge is not seen yet. */
export const HOLD=.5,WIDE=.88,HIGH=.8,/** You have swum up to it (m): then it counts, too, however far behind you the lens hangs (5 m behind a swimmer, more behind the submarine). */CLOSE=4;
/** So much of the way to it must be over the ground (eye.ts overFloor: 1 = all of it). */
const FREE=.8;
export function createSeen(has:(id:SeaId)=>boolean,found:(id:SeaId)=>void){
 const at=new Map<string,number>(BOOK.map((id,i)=>[id,i])),held=new Float32Array(BOOK.length),here=new Uint8Array(BOOK.length),VP=new T.Matrix4(),E=VP.elements,P=new T.Vector3();
 let w:Sight,c:T.Vector3,now=-1,near=0,lift=0,mates:T.Object3D|null=null;
 const there=(x:number,y:number,z:number)=>{const dx=x-c.x,dy=y-c.y,dz=z-c.z;if(dx*dx+dy*dy+dz*dz>near*near){const s=w.state,a=x-s.x,b=y-s.y,e=z-s.z;if(a*a+b*b+e*e>CLOSE*CLOSE)return false;}const q=E[3]*x+E[7]*y+E[11]*z+E[15];/* behind you q is below nothing: then both are true */if(Math.abs(E[0]*x+E[4]*y+E[8]*z+E[12])>WIDE*q||Math.abs(E[1]*x+E[5]*y+E[9]*z+E[13])>HIGH*q)return false;return overFloor(c,P.set(x,y,z),0,w.floor)>=FREE;};
 /** From here on the question is about this animal; false = it is in the book, or was found in this look already. */
 const about=(kind:string)=>{const id=idOf(kind),i=id===null?undefined:at.get(id);if(id===null||i===undefined||here[i]||has(id))return false;now=i;near=NEAR[id];return true;};
 const each=(o:T.Object3D)=>{const m=o as T.InstancedMesh;if(!m.visible||here[now])return;if(!m.isInstancedMesh){for(let i=0;i<m.children.length;i++)each(m.children[i]);return;}
  const a=m.instanceMatrix.array,k=m.geometry.getAttribute('iA')?.array;for(let i=0;i<m.count;i++){const j=i*16;if(Math.abs(a[j])+Math.abs(a[j+1])+Math.abs(a[j+2])<.05)continue;
   /* a stingray under the sand and an eel down its hole are not seen (rays.ts: 1 = dug in; eel.ts: 1 = all out) */if(k&&(BOOK[now]==='stingray'?k[i*4+2]>.6:BOOK[now]==='garden-eel'&&k[i*4+1]<.5))continue;
   if(there(a[j+12],a[j+13]+lift,a[j+14])){here[now]=1;return;}}};
 const life=(v:{e:Pick<CastEntry,'kind'>;a:Pick<Life,'group'>})=>{if(about(v.e.kind))each(v.a.group);};
 /** The band a shoal swims in, as its program lays it (life/shoal.ts). */
 const shoal=(s:Shoal,mesh:T.Mesh)=>{if(!mesh.visible||!about(s.kind))return;const u=(mesh.material as T.ShaderMaterial).uniforms,t=(w.uniforms.uTime.value-(u?.uShift?.value??0))*s.speed/((s.rx+s.rz)/2),C=Math.cos(s.turn),S=Math.sin(s.turn);
  for(let i=0;i<13;i++){const a=i/12*6.283*s.fill+t,k=1+.12*Math.sin(a*3+s.turn*5),x=Math.cos(a)*s.rx*k,z=Math.sin(a)*s.rz*k;if(there(x*C+z*S+s.x,Math.sin(a*2+s.turn*3)*s.ry+s.y,z*C-x*S+s.z)){here[now]=1;return;}}};
 /** A great one is ten metres long: its middle must be in the picture, not only its nose at the edge. */
 const giant=(g:{kind:string;on:boolean;mesh:T.Mesh})=>{if(!g.on||!g.mesh.visible||!about(g.kind))return;if((g.mesh as T.InstancedMesh).isInstancedMesh){each(g.mesh);return;}const m=g.mesh.matrix.elements;if(there(m[12],m[13],m[14]))here[now]=1;};
 /** In the cave: the same rule; a shoal (no list of its bodies) is seen where it is at home. Rock between is land between: the floor beside a way stands as high as the sand over it. */
 const cave=(v:NonNullable<Sight['caveLife']>[number])=>{if(!v.awake||!about(v.id))return;if((v.life.group as T.InstancedMesh).isInstancedMesh){/* those who lie on the floor lie a hand under the floor one swims over */lift=.5;each(v.life.group);lift=0;return;}for(let k=0;k<v.home.length;k+=3)if(there(v.home[k],v.home[k+1],v.home[k+2])){here[now]=1;return;}};
 return{
  /** `dt` = seconds since the last look. */
  look(world:Sight,dt:number){w=world;c=world.camera.position;let left=false;for(let i=0;i<BOOK.length;i++){here[i]=0;if(!has(BOOK[i]))left=true;}if(!left)return;
   if(c.y<-.05){VP.multiplyMatrices(w.camera.projectionMatrix,w.camera.matrixWorldInverse);
    /* inside the Current: the two turtles that travel along; and through its clear wall you see who lives outside (sealed: a wall you do not see through, nobody out there is drawn) */if(w.flow&&w.flow.inside>0&&about('turtle')){mates??=w.scene.getObjectByName('current-mates')??null;if(mates)each(mates);}
    if(!w.flow?.sealed){w.cast.live.forEach(life);for(let i=0;i<w.cast.shoals.length;i++)shoal(w.cast.shoals[i].s,w.cast.shoals[i].mesh);w.cast.giants.forEach(giant);if(w.caveLife)for(let i=0;i<w.caveLife.length;i++)cave(w.caveLife[i]);}}
   for(let i=0;i<BOOK.length;i++){held[i]=here[i]?held[i]+dt:Math.max(0,held[i]-dt*2);if(held[i]>=HOLD&&!has(BOOK[i])){held[i]=0;found(BOOK[i]);}}}};
}
