/**
 * The two balance boards beside each other on the surf deck and how a body stands on one (lib/surf/deckPeople.ts). A plank on a roller: the plank is a small mesh in the deck's
 * own paint, its roller lies still in the deck's one mesh (islandLook.ts).
 */
import * as T from 'three';
import {Parts} from './islandLook';
import {POINT} from './islandArea';
import {BOARD_ROLLER,BOARD_SPOT} from './deckSpots';
import type {TrickPose} from '../graphics/trickPose';
/** m: half the plank's length, how thick, its top when level over the deck. */
export const PLANK={half:.56,thick:.05,deep:.34,top:BOARD_ROLLER*2+.05} as const;
export const BOARD={/** rad at tilt 1: the end touches the planks */angle:Math.asin((BOARD_ROLLER*2-.005)/PLANK.half),/** how the free board lies */rest:.93,/** m from the middle to each foot */feet:.27} as const;
/** A pill-shaped plank with a rail of rubber at both ends and a stripe where the feet go; the same shape, two paints. */
export function plankGeometry(kind:number){const p=new Parts(),L=PLANK.half,R=PLANK.deep/2,shape=new T.Shape();shape.absarc(L-R,0,R,-Math.PI/2,Math.PI/2,false);shape.absarc(-L+R,0,R,Math.PI/2,Math.PI*1.5,false);
 const g=new T.ExtrudeGeometry(shape,{depth:PLANK.thick,bevelEnabled:false,curveSegments:7}),[top,edge,band]=kind?['#f0c04e','#294f43','#fff2cd']:['#2f9fc4','#294f43','#fff2cd'];
 p.add(g,0,-PLANK.thick/2,0,(i,v)=>Math.abs(v.z-PLANK.thick)<1e-4?top:edge,{x:-Math.PI/2});for(const s of [-1,1])p.box(s*BOARD.feet,PLANK.thick/2+.004,0,.15,.012,PLANK.deep*.86,band);return p.done();}
/** Lays a plank on its roller: tilt -1..1, + = the +x end down in the rider's own frame. */
export function placePlank(m:T.Object3D,s:{x:number;z:number;yaw:number},tilt:number){m.rotation.set(0,s.yaw,0);m.rotateZ(-tilt*BOARD.angle);m.position.set(POINT.x+s.x,POINT.y+PLANK.top-PLANK.thick/2,POINT.z+s.z);m.updateMatrix();m.updateMatrixWorld(true);}
/** The rider: knees soft, hips over the roller, the chest leans to the high side, the arms out. `lift` = m the soles stand over the root's ground, `size` = 1 / the body's own scale, `joy` 0..1 = both arms up. */
export function boardPose(p:TrickPose,tilt:number,lift:number,size:number,joy=0){const a=tilt*BOARD.angle,s=Math.sin(a),low=Math.abs(tilt);p.w=1;p.pelvisY=lift+.755-.07*low+joy*.05;p.pelvisZ=-.05;p.pelvisPitch=.12*(1-joy);p.pelvisYaw=0;p.pelvisRoll=tilt*.1;p.torsoPitch=.2*(1-joy);p.torsoRoll=tilt*.2;p.torsoYaw=tilt*.08;p.headPitch=-.14;
 for(let i=0;i<2;i++){const q=i?1:-1,l=p.legs[i],r=p.arms[i];l.x=q*BOARD.feet*size;l.y=.075+lift-q*s*BOARD.feet*size;l.z=0;l.toe=0;l.w=1;r.sx=-.12-joy*.1;r.sz=1.22+q*tilt*.62+joy*1.35;r.el=-.3-joy*.1;r.w=1;}return p;}
/** Where the drill's camera stands: before you and a little to the east, so that Vasco balances over your shoulder and not cut in half at the edge of a phone.
 *  `side`: m you have stepped beside the board (a fall): on a narrow screen it goes along, or your arm is cut off.
 *  The distances are for a lens of 40 degrees; the island's views have wider ones (`fov`): then it stands nearer, and you are as large as before. */
export function drillView(aspect:number,fov:number,out:{p:T.Vector3;look:T.Vector3},side=0){const tall=aspect<1,s=Math.tan(Math.PI/9)/Math.tan(fov*Math.PI/360),d=(tall?8:5.7)*s,yaw=.92,left=tall?.32-side*.62:.75,x=POINT.x+BOARD_SPOT.x-Math.cos(yaw)*left,z=POINT.z+BOARD_SPOT.z+Math.sin(yaw)*left,y=POINT.y+(tall?aspect>.52?1.52:1.3:1.42);
 out.p.set(x+Math.sin(yaw)*d,y+(tall?1.2:.68)*s,z+Math.cos(yaw)*d);out.look.set(x,y,z);return out;}
