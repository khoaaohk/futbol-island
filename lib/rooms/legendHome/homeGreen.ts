import * as T from 'three';
import {HOME,WELL} from './homeLayout';
import {rnd,type Hour} from './homeArt';
import {lightAt,type Kit,type Lamp,type V3} from './homeKit';
import {TONE as C} from './homeHouse';
import {GUST} from './homeWind';
import type {Turned} from './homeSpace';
/**
 * Nando's home: everything green (Khoa, Dec 31 2026: "make sure nandos home has plants and trees ... with butterflies and fireflies at night").
 * Pots, stems and blossoms go into the still house; every LEAF is one instance of one small folded leaf, swaying in the vertex shader (no
 * work per frame but one number). The two crowns outside are the trees of lib/town/stilt/house.ts CROWNS, seen from this side, same greens.
 */
export type Leaf={at:V3;dir:V3;/** length, width */l:number;w:number;hex:string;/** how much it sways */k:number};
const U=HOME.floors[1],LO=HOME.floors[2],TOP='#f0d94a',MID='#a9c441',LOW='#3f8a58',DEEP='#3d7d49',FRESH='#7fb552',GREY='#8fae7a';
const mix=(a:string,b:string,t:number)=>'#'+new T.Color(a).lerp(new T.Color(b),t).getHexString();
export function* buildGreen(k:Kit,out:Leaf[],own=true):Generator<void,void,void>{
 const R=rnd(90210),j=(a:number)=>(R()-.5)*2*a,leaf=(at:V3,dir:V3,l:number,w:number,hex:string,sway=.1)=>{out.push({at,dir,l,w,hex:mix(hex,R()<.5?DEEP:TOP,R()*.16),k:sway});};
 const pot=(x:number,y:number,z:number,r:number,h:number,hex:string)=>k.lathe([[0,0],[r*.72,0],[r,h*.82],[r*1.1,h*.82],[r*1.1,h],[r*.88,h],[r*.8,h*.86],[0,h*.86]],r<.12?8:10,hex,{x,y,z});
 const bunch=(x:number,y:number,z:number,n:number,h:number,l:number,w:number,hex:string,up=1)=>{for(let i=0;i<n;i++){const a=i*2.4+j(.3),t=(i+.5)/n,s=Math.sqrt(t);leaf([x+Math.cos(a)*s*h*.28,y+h*(1-t*.75)*.8,z+Math.sin(a)*s*h*.28],[Math.cos(a)*(.35+s),up*(1.1-s*.7),Math.sin(a)*(.35+s)],l*(.75+R()*.5),w,hex,.08);}};
 /** A hanging stem with leaves in pairs. */
 const trail=(p:V3,len:number,ox:number,oz:number,hex:string,l=.085)=>{const q=(t:number):V3=>[p[0]+ox*Math.sin(t*1.5)+.03*Math.sin(t*7+p[2]),p[1]-len*t*t*.35-len*t*.65+.05*Math.sin(t*3.1),p[2]+oz*Math.sin(t*1.5)+.03*Math.cos(t*6+p[0])];k.tube([q(0),q(.35),q(.7),q(1)],.006,DEEP,{band:'plain',n:5,k:3});const n=Math.max(4,Math.round(len/.075));for(let i=1;i<=n;i++){const a=i*2.6+j(.4);leaf(q(i/n),[Math.cos(a),-.55+j(.25),Math.sin(a)],l*(1.1-.4*i/n)*(.8+R()*.4),l*.62,hex,.14);}};
 const basket=(x:number,top:number,z:number,drop:number,hex:string,potHex:string,n=6)=>{const y=top-drop;for(let i=0;i<3;i++){const a=i*2.094;k.tube([[x,top,z],[x+Math.cos(a)*.1,y+.3,z+Math.sin(a)*.1],[x+Math.cos(a)*.14,y+.12,z+Math.sin(a)*.14]],.006,C.rope,{n:3,k:3});}pot(x,y-.02,z,.14,.17,potHex);bunch(x,y+.1,z,16,.24,.14,.09,hex);for(let i=0;i<n;i++){const a=i*6.283/n+j(.3);trail([x+Math.cos(a)*.12,y+.15,z+Math.sin(a)*.12],.3+R()*.4,Math.cos(a)*.1,Math.sin(a)*.1,hex);}};
 // ---- ground: herbs on the kitchen sill, the big leafy one by the board, seedlings in tins, two baskets from the beams
 k.in('s');([['#c4683f',FRESH,-3.62],[C.teal,GREY,-3.2],[C.gold,DEEP,-2.8]] as const).forEach(([p,g,x],i)=>{pot(x,1.12,4.3,.085,.13,p);bunch(x,1.23,4.3,i===1?22:17,.2,i===1?.075:.1,i===1?.022:.06,g);});
 k.in('g0');yield;
 {const x=3.25,z=4.0;k.shadow(x,0,z,1.15,.95,.75);pot(x,0,z,.23,.4,C.teal);for(let i=0;i<15;i++){const a=i*2.4,h=.5+(i%5)*.24+R()*.12,r=.16+R()*.24,tx=x+Math.cos(a)*r,tz=Math.min(HOME.hd-.16,z+Math.sin(a)*r);k.tube([[x,.34,z],[x+(tx-x)*.25,.34+h*.6,z+(tz-z)*.25],[tx,.34+h,tz]],.011,DEEP,{band:'plain',n:4,k:4});for(let q=0;q<3;q++)leaf([tx,.34+h,tz],[Math.cos(a+(q-1)*.95),.35-Math.abs(q-1)*.4,Math.sin(a+(q-1)*.95)-.15],.36+R()*.12,.2,i%3?DEEP:FRESH,.05);}}
 ['#a9b4b8','#d8614a','#e9b93e','#a9b4b8'].forEach((c,i)=>{const x=-5.3,z=-3.86+i*.2;k.cyl(.05,.05,.11,10,c,{x,y:.915,z});k.cyl(.046,.046,.01,10,'#4a3526',{x,y:.967,z});for(let q=0;q<3+i%2;q++)leaf([x+j(.02),.98+.03*q,z+j(.02)],[j(.8),1.1,j(.8)],.075+.02*i,.035,FRESH,.06);});
 basket(-4.95,2.8,-4.05,.55,DEEP,'#c4683f');basket(3.95,2.8,1.62,.5,FRESH,C.gold);yield;
 // ---- the climber: up the post of the open sea side and in along the lintel, with small flowers
 k.in('n');{const P:V3[]=[[-2.78,0,-4.38],[-2.66,.8,-4.34],[-2.78,1.7,-4.36],[-2.68,2.7,-4.33],[-2.76,3.7,-4.34],[-2.6,4.75,-4.32],[-1.9,5.1,-4.3],[-.9,5.04,-4.27],[.2,5.12,-4.28],[1.2,5.03,-4.27]],c=new T.CatmullRomCurve3(P.map(p=>new T.Vector3(...p))),v=new T.Vector3();k.tube(P,.02,'#7a6242',{band:'wood3',n:28,k:4});k.tube(P.map((p,i):V3=>[p[0]+.05*Math.sin(i*2.1),p[1]+.03,p[2]+.05*Math.cos(i*1.7)]),.012,'#6f7a42',{band:'wood3',n:20,k:4});
  for(let i=0;i<200;i++){const t=(i+.5)/200;c.getPointAt(t,v);const a=i*2.4,up=t>.55;leaf([v.x+j(.07),v.y+j(.06),v.z+.04+j(.05)],[Math.cos(a)*.9,up?-.75+j(.4):j(.6),.45+Math.sin(a)*.5],.1+R()*.07,.085,i%4?MID:LOW,.12);}
  for(const [t,l] of [[.62,.45],[.7,.6],[.8,.4],[.9,.55],[.99,.35]] as const){c.getPointAt(t,v);trail([v.x,v.y,v.z+.03],l,.05,.06,MID,.1);}
  for(let i=0;i<15;i++){c.getPointAt((i+.6)/15.5,v);const x=v.x+j(.1),y=v.y+j(.08),z=v.z+.11;for(let q=0;q<5;q++)k.ball(.026,i%3?C.coral:'#f6d9e0',{x:x+Math.cos(q*1.257)*.03,y:y+Math.sin(q*1.257)*.03,z,sz:.4},{w:4,h:2});k.ball(.016,C.gold,{x,y,z:z+.012},{w:5,h:3});}}
 yield;
 // ---- gallery: boxes hung on the rail, their stems falling into the well; a basket in the sea window
 k.in('g1');for(const [x,z,w,d] of [[WELL.minX+.09,-1.25,.16,.62],[WELL.minX+.09,.45,.16,.62],[2.75,WELL.maxZ-.09,.7,.16]] as const){k.board(w,.17,d,C.plank,{x,y:U+.42,z});const n=9;for(let i=0;i<n;i++){const t=(i+.5)/n-.5,px=x+(w>d?t*w:0),pz=z+(w>d?0:t*d);bunch(px,U+.48,pz,4,.16,.1,.06,i%2?FRESH:DEEP);if(i%2)trail([px+(w>d?0:.07),U+.5,pz-(w>d?.07:0)],.55+R()*.75,w>d?0:.07,w>d?-.07:0,i%4===1?MID:FRESH,.09);}}
 basket(4.6,5.15,-3.6,.45,GREY,C.coral,5);
 // ---- loft: a small one on a bracket at the round window
 k.in('g2');k.board(.2,.025,.16,C.bamboo,{x:-.44,y:LO+1,z:4.4});pot(-.44,LO+1.012,4.38,.06,.1,C.coral);bunch(-.44,LO+1.09,4.38,12,.15,.09,.05,FRESH);yield;
 if(!own)return;
 // ---- outside: the two old trees beyond the sea wall, a potted palm by the front walk
 const crown=(x:number,y:number,z:number,r:number)=>{k.in('e');k.tube([[x-.2,-2,z+.3],[x-.1,1.6,z+.25],[x,y-1,z+.1],[x,y,z]],.17,'#8c6b52',{band:'wood1',n:7,k:7});for(const [a,b,c,q] of [[0,0,0,.72],[.62,-.3,.25,.5],[-.62,-.2,.1,.52],[.15,.55,-.1,.5],[-.1,-.42,-.5,.48],[.3,-.5,.42,.42]] as const){const bx=x+a*r,by=y+b*r,bz=z+c*r,s=q*r;k.ball(s*.84,'#a4c552',{x:bx,y:by,z:bz,sy:.84},{w:9,h:7,low:'#4f9a58'});const n=Math.round(s*s*66);for(let i=0;i<n;i++){const h=-.8+1.7*(i+.5)/n,g=i*2.4+j(.3),w=Math.sqrt(Math.max(0,1-h*h)),d:V3=[Math.cos(g)*w,h,Math.sin(g)*w],lit=Math.max(0,d[1]*.65-d[2]*.6);leaf([bx+d[0]*s*.86,by+d[1]*s*.76,bz+d[2]*s*.86],[-d[2]*.7+d[0]*.95,-.35+d[1]*.5,d[0]*.7+d[2]*.95],.3+R()*.2,.16,lit>.45?mix(MID,TOP,Math.min(1,(lit-.45)*1.7)):mix(LOW,MID,Math.min(1,lit*2.1)),.12);}}};
 crown(7.6,4.7,2.5,1.75);yield;crown(-7.6,3.9,-6.9,1.7);
 k.in('w');for(const [z,n] of [[1.35,9],[-1.75,8]] as const){pot(-6.35,-.07,z,.24,.36,z>0?C.coral:C.teal);for(let i=0;i<n;i++){const a=i*2.4,l=.55+R()*.3;for(let q=0;q<4;q++)leaf([-6.35+Math.cos(a)*l*q*.22,.35+l*(.9-.12*q*q*.5)*(q*.33+.35),z+Math.sin(a)*l*q*.22],[Math.cos(a),1-.5*q,Math.sin(a)],.34,.1,i%2?FRESH:DEEP,.1);}}
}
/** All leaves in one draw, light of their place baked in; `time` moves them (nothing with reduced motion). */
export function createLeaves(list:readonly Leaf[],hour:Hour,lamps:readonly Lamp[]){
 const g=new T.BufferGeometry();// a folded leaf along +y, tip at 1, its face to +z
 const V=[[0,0,0],[.5,.42,.13],[0,.5,0],[-.5,.42,.13],[0,1,-.1]],I=[0,1,2,0,2,3,1,4,2,2,4,3],shade=[.74,1.06,.86,.94,1.1];g.setAttribute('position',new T.Float32BufferAttribute(V.flat(),3));g.setAttribute('color',new T.Float32BufferAttribute(shade.flatMap(s=>[s,s,s]),3));g.setIndex(I);
 const uTime={value:0},m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});m.onBeforeCompile=s=>{s.uniforms.uLeafTime=uTime;s.vertexShader='uniform float uLeafTime;\nattribute float sway;\n'+GUST+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=position.y*position.y*sway*(.35+1.5*homeGust(instanceMatrix[3].xyz,uLeafTime))*(sin(uLeafTime*1.25+instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3)+.5*sin(uLeafTime*2.9+instanceMatrix[3].y*5.+instanceMatrix[3].x*9.));');};m.customProgramCacheKey=()=>'home-leaf-2';
 const mesh=new T.InstancedMesh(g,m,list.length),y=new T.Vector3(),z=new T.Vector3(),x=new T.Vector3(),up=new T.Vector3(0,1,0),M=new T.Matrix4(),col=new T.Color(),L:V3=[1,1,1];
 list.forEach((l,i)=>{y.set(...l.dir).normalize();z.copy(up).addScaledVector(y,-up.dot(y));if(z.lengthSq()<.02)z.set(0,0,1);z.normalize();x.crossVectors(y,z);M.makeBasis(x.multiplyScalar(l.w),y.multiplyScalar(l.l),z.multiplyScalar(l.l)).setPosition(...l.at);mesh.setMatrixAt(i,M);lightAt(hour,lamps,...l.at,L);mesh.setColorAt(i,col.set(l.hex).multiply(new T.Color(L[0],L[1],L[2])));});
 g.setAttribute('sway',new T.InstancedBufferAttribute(Float32Array.from(list,l=>l.k),1));mesh.name='home-leaves';mesh.frustumCulled=false;
 return {mesh,triangles:list.length*4,update(t:number){uTime.value=t;},dispose(){g.dispose();m.dispose();mesh.dispose();}};}
/** Butterflies by day at the open side; fireflies after dark, most outside, two that wander in under the thatch. One tiny instanced draw. */
export function createFlutter(hour:Hour){
 const night=hour==='night',R=rnd(31),o=new T.Object3D(),q=new T.Quaternion(),c=new T.Color(),g=new T.BufferGeometry();const N=night?18:6;let m:T.MeshBasicMaterial;
 if(night){const p:number[]=[0,0,0],k:number[]=[1,1,.75],ix:number[]=[],n=12;for(let r=0;r<2;r++)for(let i=0;i<n;i++){const a=i/n*Math.PI*2,s=r?1:.2;p.push(Math.cos(a)*s,Math.sin(a)*s,0);k.push(...(r?[0,0,0]:[.55,.5,.12]));}for(let i=0;i<n;i++){const e=(i+1)%n;ix.push(0,1+i,1+e,1+i,1+n+i,1+n+e,1+i,1+n+e,1+e);}g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(k,3));g.setIndex(ix);m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});}
 else{// one wing, its hinge on x = 0: a big upper and a small lower lobe, dark rim
  const F=[[0,.02,.3],[.45,.1,1],[1,.62,.25],[.72,1,.25],[.2,.62,.8],[0,0,.3],[.62,-.28,.35],[.5,-.7,.25],[.12,-.5,.8]],ix=[0,1,4,1,2,3,1,3,4,5,6,1,5,8,6,8,7,6];g.setAttribute('position',new T.Float32BufferAttribute(F.flatMap(a=>[a[0],0,a[1]]),3));g.setAttribute('color',new T.Float32BufferAttribute(F.flatMap(a=>[a[2],a[2],a[2]]),3));g.setIndex(ix);m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});}
 const mesh=new T.InstancedMesh(g,m,N);mesh.name=night?'home-fireflies':'home-butterflies';mesh.frustumCulled=false;mesh.renderOrder=4;
 const F=Array.from({length:N},(_,i)=>({x:i<2?-1+i*2:-3+R()*8,y:i<2?6.2+i*.5:.3+R()*3.6,z:i<2?-.6+i*1.4:-5.2-R()*2.6,a:R()*6.3,s:.35+R()*.4,r:.35+R()*.8,b:R()*6.3}));
 if(night)for(let i=0;i<N;i++)mesh.setColorAt(i,c.set(i%4?'#ffe680':'#d8ff8a'));else ['#ff9d3c','#f6e27a','#69c3e6'].forEach((h,i)=>{for(const s of [0,1])mesh.setColorAt(i*2+s,c.set(h));});
 const place=(i:number,t:number,v:T.Vector3)=>{const f=F[i];return v.set(f.x+Math.sin(t*f.s+f.a)*f.r+Math.sin(t*f.s*2.3+f.b)*.18,f.y+Math.sin(t*f.s*1.4+f.b)*.35,f.z+Math.cos(t*f.s*.9+f.a)*f.r*.7);};
 /** A butterfly: loops along the open side, now and then sits on the climber. */
 const REST=[[-2.6,1.5,-4.2],[.2,.82,-3.95],[-2.62,2.4,-4.18]],fly=(i:number,t:number,v:T.Vector3)=>{const u=t*.42+i*2.3,sit=Math.min(1,Math.max(0,(Math.sin(t*.21+i*2.1)-.45)*5)),r=REST[i];v.set(.6+Math.sin(u)*2.1+Math.sin(u*2.7+i)*.4,1.5+Math.sin(u*1.7+i)*.45+Math.sin(t*3.1+i)*.07,-4.15+Math.sin(u*1.3+i*2)*.55);v.x+=(r[0]-v.x)*sit;v.y+=(r[1]-v.y)*sit;v.z+=(r[2]-v.z)*sit;return sit;};
 const a=new T.Vector3(),b=new T.Vector3(),roll=new T.Quaternion(),Z=new T.Vector3(0,0,1);
 return {mesh,triangles:N*(night?36:6),update(camera:T.Camera,time:number,animate:boolean){const t=animate?time:7.6;
   if(night)for(let i=0;i<N;i++){place(i,t,o.position);o.quaternion.copy(camera.quaternion);const blink=.35+.65*Math.pow(Math.max(0,Math.sin(t*(.9+F[i].s)+F[i].b)),.6);o.scale.setScalar((i<2?.085:.1)*(animate?blink:.8));o.updateMatrix();mesh.setMatrixAt(i,o.matrix);}
   else for(let i=0;i<3;i++){const sit=fly(i,t,a);fly(i,t+.06,b);const yaw=sit>.98?i*1.7:Math.atan2(b.x-a.x,b.z-a.z),flap=sit>.98?.55+.5*Math.sin(t*1.6+i):.35+.95*Math.abs(Math.sin(t*11+i));for(const s of [0,1]){o.position.copy(a);o.quaternion.setFromAxisAngle(up,yaw);q.setFromAxisAngle(Z,(s?-1:1)*flap);o.quaternion.multiply(q);o.scale.set(s?-.085:.085,.085,.085);o.updateMatrix();mesh.setMatrixAt(i*2+s,o.matrix);}}
   mesh.instanceMatrix.needsUpdate=true;void roll;},dispose(){g.dispose();m.dispose();mesh.dispose();}};}
const up=new T.Vector3(0,1,0);
/** The place a leaf takes, for the camera. */
export const leafBox=(l:Leaf):Turned=>{const n=Math.hypot(...l.dir)||1,d=l.dir.map(v=>v/n*l.l/2);return {c:[l.at[0]+d[0],l.at[1]+d[1],l.at[2]+d[2]],a:[Math.abs(d[0])+l.w/2,0,0],b:[0,Math.abs(d[1])+l.w/2,0],d:[0,0,Math.abs(d[2])+l.w/2]};};
