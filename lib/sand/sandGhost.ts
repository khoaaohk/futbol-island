/**
 * SAND-19 (Dec 22 2026, `lag_sand`): the wall you are drawing, before it stands: a pale see-through wall that grows behind the finger, with the
 * battlements the real one will have, as the Tower tool's ghost shows the tower. It stays while the real wall rises inside it. Plain geometry in
 * one buffer, made again in the frames in which the line changed: one draw, nothing while no wall is drawn.
 */
import * as T from 'three';
import {CREN,CREN_P,WALLS,WALL_SIDE,wallEdge,type WallSize} from './sandSim';

const MOST=640/* sections: about 75 m of wall */,TURNS=[.143,.357,.643,.857]/* where a battlement's outline bends (sandSim.ts crenAt) */,/** metres behind the finger in which it comes up */FRONT=.7;
export function createWallGhost(mat:T.Material,ground:(x:number,z:number)=>number,can:(x:number,z:number)=>boolean){
 const V=6,P=new Float32Array(MOST*V*3),N=new Float32Array(MOST*V*3),I=new Uint16Array(MOST*18),g=new T.BufferGeometry();
 for(let s=0,k=0;s+1<MOST;s++)for(const a of [0,2,4]){const p=s*V+a,q=p+V;I[k++]=p;I[k++]=q;I[k++]=p+1;I[k++]=p+1;I[k++]=q;I[k++]=q+1;}
 const pos=new T.BufferAttribute(P,3),nor=new T.BufferAttribute(N,3);for(const a of [pos,nor])a.setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',pos);g.setAttribute('normal',nor);g.setAttribute('color',new T.BufferAttribute(new Float32Array(MOST*V*3).map((_,i)=>[1,.93,.79][i%3])/* pale sand, not glass */,3));g.setIndex(new T.BufferAttribute(I,1));g.setDrawRange(0,0);
 const mesh=new T.Mesh(g,mat);mesh.visible=false;let was='';
 /** `line` = points a few cm apart; `whole` = the pointer went up: full height to its end, the battlements stretched as the wall's are. */
 function show(line:readonly (readonly [number,number])[],size:WallSize,whole=false){const n=line.length,e=line[n-1],key=n+'|'+e[0].toFixed(3)+'|'+e[1].toFixed(3)+whole;if(key===was)return;was=key;
  let len=0;for(let i=1;i<n;i++)len+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);if(len<.12){hide();return;}
  const h=WALLS[size].h,edge=wallEdge(size),stretch=whole?Math.max(1,Math.round(len/CREN_P))*CREN_P/len:1,end=len*stretch;let i=0,s0=0,L=Math.hypot(line[1][0]-line[0][0],line[1][1]-line[0][1])*stretch,k=0,b=0,c=0,x0=0,z0=0;
  const at=(s:number)=>{while(i<n-2&&s0+L<s){s0+=L;i++;L=Math.hypot(line[i+1][0]-line[i][0],line[i+1][1]-line[i][1])*stretch;}const a=line[i],d=line[i+1],u=L>1e-9?Math.max(0,Math.min(1,(s-s0)/L)):0;x0=a[0]+(d[0]-a[0])*u;z0=a[1]+(d[1]-a[1])*u;};
  for(let s=0;k<MOST;){at(s);const x=x0,z=z0,a=line[Math.max(0,i-1)],d=line[Math.min(n-1,i+2)],D=Math.hypot(d[0]-a[0],d[1]-a[1])||1,nx=-(d[1]-a[1])/D,nz=(d[0]-a[0])/D,u=Math.min(1,(s+.03)/.17,whole?(end-s+.03)/.17:(end-s+.06)/FRONT)/* its ends slope down */,up=can(x,z)?u*u*(3-2*u):0,
    H=(h+CREN*Math.max(-1,Math.min(1,1.6*Math.cos(s*2*Math.PI/CREN_P))))*up,G=ground(x,z)-(up>0?0:.1),E=edge-.02,W=E-H/WALL_SIDE,q=k*V*3;
   const put=(j:number,w:number,y:number,vx:number,vy:number,vz:number)=>{const r=q+j*3;P[r]=x+nx*w;P[r+1]=G+y;P[r+2]=z+nz*w;N[r]=vx;N[r+1]=vy;N[r+2]=vz;};
   put(0,E,0,nx*.95,.32,nz*.95);put(1,W,H,nx*.95,.32,nz*.95);put(2,W,H,0,1,0);put(3,-W,H,0,1,0);put(4,-W,H,-nx*.95,.32,-nz*.95);put(5,-E,0,-nx*.95,.32,-nz*.95);k++;
   if(s>=end)break;do{s=(b+TURNS[c])*CREN_P;if(++c>3){c=0;b++;}}while(s<.02);if(s>end-.02)s=end;}
  g.setDrawRange(0,Math.max(0,k-1)*18);pos.clearUpdateRanges();nor.clearUpdateRanges();pos.addUpdateRange(0,k*V*3);nor.addUpdateRange(0,k*V*3);pos.needsUpdate=nor.needsUpdate=true;mesh.visible=k>1;}
 function hide(){mesh.visible=false;was='';}
 return {mesh,show,hide,dispose(){g.dispose();}};}
