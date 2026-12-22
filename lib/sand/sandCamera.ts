/**
 * SAND-6 (Dec 21 2026, `lag_sand`, DARK): the sandcastle view's four cameras, in plot metres. PURE. One place for the framing, used by the
 * room (lib/sand/sandRoom.ts) and by the picture harness. Owner's reference: beach left, open water right, about half and half, the
 * shoreline running diagonally between them, the castle whole and the sea reaching it.
 */
export type SandPose={yaw:number;pitch:number;zoom:number;tx:number;tz:number};
const V=(yaw:number,pitch:number,zoom:number,tx:number,tz:number):SandPose=>({yaw,pitch,zoom,tx,tz});
/** 1 the reference angle, 2 its mirror, 3 from above (drawing shapes), 4 low and close from the land side. `wide` and `tall` screens. */
export const SAND_VIEWS:Record<'wide'|'tall',readonly SandPose[]>={
 wide:[V(2.15,.72,1.32,8.6,5.9),V(-2.15,.72,1.32,7.4,5.9),V(Math.PI,1.15,1.45,8,6.6),V(.4,.55,1.4,8,8.2)],
 /* owner, Dec 21: on a phone only the castle: closer and steeper */tall:[V(2.35,1,1.08,9,6.5),V(-2.35,1,1.08,7,6.5),V(Math.PI,1.2,1,8,6.4),V(.35,.72,1.05,7.6,6.4)]};
export const viewsFor=(aspect:number)=>SAND_VIEWS[aspect<1?'tall':'wide'];
/** Camera position and aim in plot metres (`out` = px, py, pz, ax, ay, az); returns the field of view. */
export function sandCamera(p:SandPose,aspect:number,out:number[]):number{const tall=aspect<1,fov=38/* SAND-23: the same lens on both: 50 upright showed 5 m more of the beach's far end, and less sea */,half=Math.tan(fov*Math.PI/360),
  dist=Math.max(4.1/(half*aspect),6.2/half)*p.zoom*(tall?1:.62),c=Math.cos(p.pitch)*dist;
 out[0]=p.tx+Math.sin(p.yaw)*c;out[1]=.25+Math.sin(p.pitch)*dist;out[2]=p.tz+Math.cos(p.yaw)*c;out[3]=p.tx;out[4]=.25;out[5]=p.tz;return fov;}
