// Where the top of the player's head is right now, hair, hat or hood included: a butterfly may settle there. Worked out only while one is a guest. It follows the game's own joints (chest, spine, the head's
// bend as the bean shader has it, beanSkin.ts beanSpine), so it holds on every ride, seated and for every build. No bean (classic look): no answer, then none lands.
import * as T from 'three';
type Dims={faceY:number;attach:{headTop:T.Vector3}};
const chests=new WeakMap<T.Object3D,T.Object3D|null>(),p=new T.Vector3(),turn=new T.Euler();
/** How far what is worn stands over the bare crown, in its middle: hair and hat lie in the torso's space (as on the regular build), a costume's hood in the chest's. Asked once a guest. */
export function worn(root:T.Object3D){let up=0;const c=root.getObjectByName('player-chest'),seen=(m:T.Mesh,top:number,x0:number,z0:number)=>{const g=m.geometry,a=g.getAttribute('position'),ix=g.index,r=g.drawRange,n=Math.min(ix?ix.count:a.count,r.start+r.count);for(let i=r.start;i<n;i++){const j=ix?ix.getX(i):i;if(Math.hypot(a.getX(j)-x0,a.getZ(j)-z0)<.07)up=Math.max(up,a.getY(j)-top);}};
 const d=root.userData.beanBody as Dims|undefined;chests.set(root,c??null);if(!c||!d)return 0;root.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh||!m.visible||!m.layers.isEnabled(0))return;const t=d.attach.headTop;if(m.name==='bean-hair'||m.name==='bean-hat')seen(m,.86,t.x,t.z);else if(m.name==='bean-costume-chest')seen(m,t.y-c.position.y-(c.parent?.position.y??0),t.x,t.z);});return Math.min(.3,up);}
/** The crown's place in the world, `up` metres (of the figure) over the bare head; false: no such head, or it is not shown. */
export function crown(root:T.Object3D,up:number,out:Float32Array){const c=chests.get(root),d=root.userData.beanBody as Dims|undefined,g=c?.getObjectByName('player-head')?.userData.beanGaze as Float32Array|undefined;if(!c||!d||!root.visible)return false;
 const neck=Math.max(d.faceY-.19,.4),t=d.attach.headTop;p.set(t.x,t.y+up-neck,t.z);if(g)p.applyEuler(turn.set(g[0],g[1],0));p.y+=neck-c.position.y-(c.parent?.position.y??0);c.updateWorldMatrix(true,false);p.applyMatrix4(c.matrixWorld);out[0]=p.x;out[1]=p.y;out[2]=p.z;return true;}
