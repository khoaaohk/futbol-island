/** SAND-19: the goal, the football and their marks as shapes: the building view (sandGrab.ts) and the castle seen from the island (sandPreview.ts) draw the same ones. */
import * as T from 'three';
import {BALL_R} from './sandProps';

export type Part={g:T.BufferGeometry;c:[number,number,number];m?:T.Matrix4};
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
