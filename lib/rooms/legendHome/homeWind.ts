import * as T from 'three';
import {HOME,WELL,roofY} from './homeLayout';
import {CELL,PRINT,rnd,type Cell,type Hour} from './homeArt';
import {SUN_LOCAL} from './homeSun';
import {lightAt,type Lamp,type V3} from './homeKit';
import type {Turned} from './homeSpace';
/**
 * Nando's home: the wind (Khoa, Dec 31 2026: "this needs to feel like a studio ghibli film"; our own means). One slow gust comes in from the open sea
 * (-z), crosses the room and dies; then it is still. Leaves, curtains, banners and the washing line all read the same gust, in the vertex shader: one
 * number a frame. Also here: the water's light on the ceilings, and the kettle's steam. Reduced motion: everything rests.
 */
/** The places the hanging cloths can swing to, for the camera. */
const hung=(own:boolean)=>CLOTHS.filter(f=>own||f.at[2]>-HD-.5);
export const clothBoxes=(own=true):Turned[]=>hung(own).map(f=>{const s=Math.sin(f.ry),q=Math.cos(f.ry),d=f.k+(f.fold??0);return {c:[f.at[0],f.at[1]-f.h/2,f.at[2]],a:[q*f.w/2,0,-s*f.w/2],b:[0,f.h/2,0],d:[s*d,0,q*d]};});
export const GUST='float homeGust(vec3 p,float t){float a=t*.55+p.z*-.32+p.x*.06;float g=.5+.5*sin(a)+.28*sin(a*.37+1.7);return .16+.84*smoothstep(.45,1.2,g);}\n';
type Cloth={cell:Cell;w:number;h:number;at:V3;ry:number;/** how far the foot swings, metres */k:number;tint?:string;/** hangs in folds */fold?:number};
const HD=HOME.hd,U=HOME.floors[1],E=-Math.PI/2;
/** Curtains at the ends of the open sides, the club's faded banners, shirts and socks drying over the walk. */
const CLOTHS:readonly Cloth[]=[
 {cell:'curtain',w:.55,h:2.45,at:[-5.02,2.62,-HD+.16],ry:0,k:.2,fold:.05},{cell:'curtain',w:.5,h:2.45,at:[-3.02,2.62,-HD+.16],ry:0,k:.2,fold:.05},/* clear of the stair: its foot swings in front of the first step, never through it */{cell:'curtain',w:.5,h:2.5,at:[5.28,2.66,-1.05],ry:E,k:.12,fold:.05},
 // the washing line outside: three old shirts, always first in the picture when one comes in
 {cell:'lantern',w:.74,h:.77,at:[-5.08,2.55,-5.7],ry:0,k:.16},{cell:'ferry',w:.7,h:.73,at:[-4.12,2.52,-5.7],ry:0,k:.17,tint:'#fff3e2'},{cell:'towel',w:.42,h:.6,at:[-3.42,2.55,-5.7],ry:0,k:.15},
 // faded banners from the gallery's edge and the high beam
 {cell:'curtain',w:.5,h:.46,at:[-4.1,U+2.24,1.36],ry:0,k:.05,tint:'#f0b48e',fold:.03},{cell:'towel',w:.46,h:.46,at:[2.6,U+2.24,1.36],ry:0,k:.05,tint:'#bfe3da'},{cell:'curtain',w:.46,h:.46,at:[-2.75,U+2.24,1.36],ry:0,k:.05,tint:'#f3dc9a',fold:.03}];
export function createWind(hour:Hour,lamps:readonly Lamp[],print:T.Texture,own=true){
 const uTime={value:0},group=new T.Group(),pos:number[]=[],uv:number[]=[],col:number[]=[],sway:number[]=[],idx:number[]=[],L:V3=[1,1,1],c=new T.Color(),free:{dispose():void}[]=[];group.name='home-wind';
 for(const f of hung(own)){const r=CELL[f.cell],nx=f.fold?15:5,V=f.fold?[0,.16,.33,.5,.67,.84,.955,.96,1]:[0,.17,.33,.5,.67,.83,1],ny=V.length-1,base=pos.length/3,s=Math.sin(f.ry),q=Math.cos(f.ry);c.set(f.tint??'#ffffff');
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=V[j],x=(u-.5)*f.w*(f.fold?.86+.14*v:1),d=(f.fold??0)*(.45+.55*v)*Math.sin(u*14+.7*Math.sin(v*2.4));const P:V3=[f.at[0]+x*q+d*s,f.at[1]-v*f.h,f.at[2]-x*s+d*q];pos.push(...P);lightAt(hour,lamps,...P,L);/* the side of a fold that turns to the sun is lit, the other lies in shade */const k=(f.fold&&j>=ny-1?.8:1)/* the hem */*(1+(f.fold?.15:.07)*Math.cos(u*14)*(SUN_LOCAL.x*q-SUN_LOCAL.z*s));col.push(c.r*L[0]*k,c.g*L[1]*k,c.b*L[2]*k);sway.push(s*f.k*v*v,q*f.k*v*v,Math.abs(q)<.5?u*3:f.at[0]);uv.push((r.x+1.5+u*(r.w-3))/PRINT,1-(r.y+1.5+v*(r.h-3))/PRINT);if(i<nx&&j<ny){const a=base+j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('sway',new T.Float32BufferAttribute(sway,3));g.setIndex(idx);
 const m=new T.MeshBasicMaterial({map:print,vertexColors:true,alphaTest:.5,side:T.DoubleSide,toneMapped:false});m.onBeforeCompile=s=>{s.uniforms.uWind=uTime;s.vertexShader='uniform float uWind;\nattribute vec3 sway;\n'+GUST+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n {float w=homeGust(position,uWind);float b=w*(.75+.35*sin(uWind*2.1+sway.z+position.x*2.))+.12*sin(uWind*.9+sway.z);transformed.x+=sway.x*b;transformed.z+=sway.y*b;transformed.y+=length(sway.xy)*b*b*.3;}');};m.customProgramCacheKey=()=>'home-cloth-1';
 const cloth=new T.Mesh(g,m);cloth.name='home-cloth';cloth.frustumCulled=false;group.add(cloth);free.push(g,m);
 // ---- the water's light on the ceilings: a net of soft lines that drifts, added to the wood
 const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d')!,R=rnd(31);x.fillStyle='#000';x.fillRect(0,0,128,128);x.lineCap='round';
 for(let i=0;i<60;i++){const px=R()*128,py=R()*128,l=8+R()*14,a=R()*6.28,b=R()*12-6;x.strokeStyle=`rgba(255,255,255,${.16+R()*.3})`;x.lineWidth=.8+R()*1.5;for(const ox of [-128,0,128])for(const oy of [-128,0,128]){x.beginPath();x.moveTo(px+ox,py+oy);x.quadraticCurveTo(px+ox+Math.cos(a)*l*.5-Math.sin(a)*b,py+oy+Math.sin(a)*l*.5+Math.cos(a)*b,px+ox+Math.cos(a)*l,py+oy+Math.sin(a)*l);x.stroke();}}
 const wt=new T.CanvasTexture(cv);wt.wrapS=wt.wrapT=T.RepeatWrapping;const wp:number[]=[],wu:number[]=[],wc:number[]=[],wi:number[]=[];
 const K=hour==='day'?.12:hour==='sunset'?.12:.05;c.set(hour==='sunset'?'#ffcf96':hour==='day'?'#eaffff':'#9fb6ff');
 const quad=(a:V3,b:V3,d:V3,e:V3,k:readonly [number,number,number,number])=>{const n=wp.length/3;[a,b,d,e].forEach((p,i)=>{wp.push(...p);wu.push(p[0]/2.1+p[1]*.2,p[2]/2.1+p[1]*.3);wc.push(c.r*k[i]*K,c.g*k[i]*K,c.b*k[i]*K);});wi.push(n,n+1,n+2,n,n+2,n+3);};
 const y=U-.06;quad([-5.4,y,-4.4],[WELL.minX-.1,y,-4.4],[WELL.minX-.1,y,.6],[-5.4,y,.6],[1,1,.12,.12]);quad([WELL.minX,y,WELL.maxZ+.1],[4,y,WELL.maxZ+.1],[4,y,3.4],[WELL.minX,y,3.4],[.7,.7,0,0]);
 for(const s of [-1,1]){const p=(q:number,z:number):V3=>[s*q,roofY(q)-.03,z];quad(p(5.4,-4.4),p(.2,-4.4),p(.2,1.5),p(5.4,1.5),[1,.35,0,.25]);}
 const wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wp,3));wg.setAttribute('uv',new T.Float32BufferAttribute(wu,2));wg.setAttribute('color',new T.Float32BufferAttribute(wc,3));wg.setIndex(wi);const wm=new T.MeshBasicMaterial({map:wt,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false});const glitter=new T.Mesh(wg,wm);glitter.name='home-glitter';glitter.renderOrder=2;group.add(glitter);free.push(wg,wm,wt);
 // ---- the kettle: five soft puffs that rise and thin out
 const sg=new T.CircleGeometry(.07,10),sm=new T.MeshBasicMaterial({color:hour==='night'?'#b9c0e6':'#fffaf0',transparent:true,opacity:.2,depthWrite:false,toneMapped:false}),steam=new T.InstancedMesh(sg,sm,5),o=new T.Object3D();steam.name='home-steam';steam.frustumCulled=false;steam.renderOrder=4;group.add(steam);free.push(sg,sm,steam);
 return {group,cloth,uTime,triangles:idx.length/3+wi.length/3+50,
  update(camera:T.Camera,t:number,animate:boolean){if(animate)uTime.value=t;wt.offset.set(animate?t*.018+.03*Math.sin(t*.5):0,animate?.05*Math.sin(t*.31):0);
   for(let i=0;i<5;i++){const u=((animate?t*.22:.3)+i/5)%1;o.position.set(-4.92+.09*u+.05*Math.sin(t*.9+i*2),1.2+u*.75,4.12+.06*Math.sin(t*.7+i));o.quaternion.copy(camera.quaternion);o.scale.setScalar(Math.sin(u*Math.PI)*(.6+u*1.5));o.updateMatrix();steam.setMatrixAt(i,o.matrix);}steam.instanceMatrix.needsUpdate=true;},
  dispose(){for(const f of free)f.dispose();}};}
