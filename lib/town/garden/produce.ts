/** What the game hangs in the garden (GARDEN, Dec 30 2026): the same spots, sizes and ripeness as before (jobScene.ts paintGarden), but each good in its own shape, hung on its plant: a strawberry, a tomato with its star,
 *  the shoulder of a carrot with its tops, an orange with a leaf, two cherries. One mesh, one draw, a third of the balls' triangles. Fetched with ?garden=1 only. */
import * as T from 'three';
import {Pen,hex,mix,dim,type Col} from './kit';
import {GREEN,FRUIT} from './plants';
import {TREES} from './plan';
/** The top of a stalk: up, and into the crown it hangs from. */
const hang=(x:number,y:number,z:number):[number,number,number]=>{const t=TREES.find(t=>Math.hypot(t.x-x,t.z-z)<2.5),d=t?Math.hypot(t.x-x,t.z-z):1;return t?[x+(t.x-x)/d*.24,y+.26,z+(t.z-z)/d*.24]:[x,y+.3,z];};
type Spot={x:number;y:number;z:number;good:string};
const UNRIPE=hex('#93b944');
function draw(g:Pen,s:Spot,ripe:boolean,k:number,q:number){const {x,y,z}=s;g.as(0);const c=(a:Col):Col=>ripe?a:mix(UNRIPE,a,.12);
 if(s.good==='strawberry'){g.turn(x,z,[[.015,y-.19*q],[.09*q,y-.07*q],[.125*q,y+.05*q],[.06*q,y+.1*q]],7,c(FRUIT.berry),{yaw:k});for(let i=0;i<5;i++)g.leaf(x,y+.1*q,z,k+i*1.2566,.1,.13*q,.07*q,GREEN.leaf,{droop:.7});g.stick([x,y+.09*q,z],[x,y+.2,z],.012,GREEN.stem,3);}
 else if(s.good==='tomato'){g.ball(x,y,z,.165*q,.145*q,c(FRUIT.tomato),8,4,{yaw:k});for(let i=0;i<5;i++)g.leaf(x,y+.135*q,z,k+i*1.2566,.15,.13*q,.06*q,GREEN.leaf,{droop:.5});g.stick([x,y+.13*q,z],[x,y+.2,z],.014,GREEN.stem,3);}
 else if(s.good==='carrot'){g.turn(x,z,[[.05*q,y-.2],[.095*q,y-.05],[.1*q,y+.04*q],[.045*q,y+.1*q]],7,c(FRUIT.carrot),{yaw:k});for(let i=0;i<6;i++)g.leaf(x,y+.08*q,z,k+i*1.05,1.1,(ripe?.42:.26),.12,i%2?GREEN.light:GREEN.leaf,{droop:.6,back:i%2===0});}
 else if(s.good==='cherry'){for(const e of [-1,1]){const a=k+(e>0?0:3.1),cx=x+Math.cos(a)*.1*q,cz=z+Math.sin(a)*.1*q;g.ball(cx,y-.03*e*q,cz,.1*q,.095*q,c(FRUIT.cherry),7,4);g.stick([cx,y+.06*q-.03*e*q,cz],hang(x,y,z),.01,GREEN.stem,3);}{const h=hang(x,y,z);g.leaf(h[0],h[1],h[2],k,.1,.22,.12,GREEN.leaf,{droop:.5});}}
 else{g.ball(x,y,z,.165*q,.16*q,c(FRUIT.orange),8,4,{yaw:k});g.stick([x,y+.15*q,z],hang(x,y,z),.014,GREEN.stem,3);g.leaf(x,y+.17*q,z,k,.2,.2,.11,GREEN.leaf,{droop:.5});g.turn(x,z,[[.02,y+.155*q],[.012,y+.175*q]],5,dim(GREEN.deep,.8));}}
/** states: 2 ripe, 1 growing, 0 just picked. */
export function createProduce(spots:readonly Spot[]){const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,emissive:'#3a2a10',emissiveIntensity:.25}),mesh=new T.Mesh(new T.BufferGeometry(),mat);mesh.name='garden-produce-shapes';mesh.frustumCulled=false;mesh.visible=false;let was='';
 return {mesh,paint(states:readonly number[]){const key=states.join('');if(key===was)return;was=key;const g=new Pen();spots.forEach((s,i)=>draw(g,s,states[i]===2,i*1.7,states[i]===2?1:states[i]===1?.72:.45));mesh.geometry.dispose();const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(g.p,3));o.setAttribute('normal',new T.Float32BufferAttribute(g.n,3));o.setAttribute('color',new T.Float32BufferAttribute(g.c.map(v=>Math.min(1,v)),3));mesh.geometry=o;},dispose(){mesh.geometry.dispose();mat.dispose();}};}
