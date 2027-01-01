import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {lightAt,type Lamp,type V3} from './homeKit';
import type {Hour} from './homeArt';
/** Nando's home: small visitors, one at a time and rarely (HOME-FEELING.md, point 6): a gull that lands on a post of the walk, looks about and leaves; a crab that crosses the boards. Between visits nothing is drawn. */
const piece=(g:T.BufferGeometry,hex:string,x=0,y=0,z=0)=>{const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.translate(x,y,z);n.deleteAttribute('uv');const p=n.getAttribute('position'),q=n.getAttribute('normal'),c=new T.Color(hex),a=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const s=.84+.2*q.getY(i);a[i*3]=c.r*s;a[i*3+1]=c.g*s;a[i*3+2]=c.b*s;}n.deleteAttribute('normal');n.setAttribute('color',new T.BufferAttribute(a,3));return n;};
const ball=(r:number,sx:number,sy:number,sz:number)=>{const g=new T.SphereGeometry(r,10,7);g.scale(sx,sy,sz);return g;};
const join=(list:T.BufferGeometry[])=>{const g=mergeGeometries(list)!;list.forEach(x=>x.dispose());return g;};
/** Where the gull lands: posts of the walk and of the hammock. */
const POSTS:readonly V3[]=[[.0,.9,-6.52],[1.65,.9,-6.52],[3.82,1.62,-4.5],[-3.3,.9,-6.52]];
export function createLife(hour:Hour,lamps:readonly Lamp[],own=true){const perch=own?POSTS:POSTS.filter(p=>p[2]>-4.6);
 const L:V3=[1,1,1];lightAt(hour,lamps,1,1,-5,L);const m=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide,color:new T.Color(L[0],L[1],L[2])}),group=new T.Group();group.name='home-life';
 const beak=new T.ConeGeometry(.018,.08,5);beak.rotateX(Math.PI/2);const tail=ball(.06,.8,.25,1.5);const body=join([piece(ball(.1,.8,.85,1.65),'#fbfaf4',0,.13,0),piece(ball(.062,.95,1,1.05),'#fbfaf4',0,.25,.12),piece(beak,'#eda33a',0,.245,.21),piece(tail,'#8d9aa8',0,.13,-.17),piece(ball(.009,1,1,1),'#22303c',.05,.262,.15),piece(ball(.009,1,1,1),'#22303c',-.05,.262,.15),piece(new T.CylinderGeometry(.006,.006,.07,4),'#eda33a',.03,.035,0),piece(new T.CylinderGeometry(.006,.006,.07,4),'#eda33a',-.03,.035,0)]);
 const w=new T.BufferGeometry();w.setAttribute('position',new T.Float32BufferAttribute([0,0,.07,.3,.02,.05,0,0,-.08,.3,.02,.05,.27,.02,-.08,0,0,-.08,.3,.02,.05,.56,0,-.08,.27,.02,-.08],3));{const a=new Float32Array(27);[['#9aa6b2',6],['#4c5764',3]].forEach(([h,n],k)=>{const c=new T.Color(h as string);for(let i=0;i<(n as number);i++){const j=(k?6:0)+i;a[j*3]=c.r;a[j*3+1]=c.g;a[j*3+2]=c.b;}});w.setAttribute('color',new T.BufferAttribute(a,3));}
 const gull=new T.Group(),wings=[new T.Mesh(w,m),new T.Mesh(w,m)];gull.add(new T.Mesh(body,m),...wings);wings.forEach((x,i)=>{x.position.set(i?-.05:.05,.17,.03);x.scale.x=i?-1:1;});gull.visible=false;gull.scale.setScalar(1.15);group.add(gull);
 const legs:T.BufferGeometry[]=[];for(const s of [-1,1])for(let i=0;i<3;i++){const g=new T.BoxGeometry(.07,.01,.012);g.rotateZ(-s*.6);g.rotateY(s*(i-1)*.45);legs.push(piece(g,'#c9503c',s*.075,.022,(i-1)*.03));}
 const cg=join([piece(ball(.06,1.25,.55,.9),'#e2674a',0,.045,0),...legs,piece(ball(.024,1,.8,1.2),'#e2674a',.075,.05,.06),piece(ball(.024,1,.8,1.2),'#e2674a',-.075,.05,.06),piece(ball(.011,1,1,1),'#22303c',.025,.085,.035),piece(ball(.011,1,1,1),'#22303c',-.025,.085,.035)]);
 const crab=new T.Mesh(cg,m);crab.visible=false;group.add(crab);
 // one visitor every 40 s or so; day and sunset the gull and the crab in turn, at night only the crab
 let n=0,t0=9,busy=false;const p=new T.Vector3(),ease=(u:number)=>u*u*(3-2*u);
 return {group,get visiting(){return gull.visible?'gull':crab.visible?'crab':'';},
  /** Test hook: the next visitor now. */call(){t0=0;},
  update(time:number,dt:number){
   if(!busy){t0-=dt;if(t0>0)return;busy=true;n++;t0=0;const g=hour!=='night'&&n%2===1;gull.visible=g;crab.visible=!g;}
   t0+=dt;const k=n>>1;
   if(gull.visible){const [x,y,z]=perch[k%perch.length],s=k%2?1:-1,A=3.4,B=15,C=18.6;let flap=0,fold=0;
    if(t0<A){const u=ease(t0/A),v=1-u;p.set(x+s*v*13,y+v*v*4.2+.25*Math.sin(u*Math.PI),z-v*9);gull.position.copy(p);gull.rotation.set(-.35*Math.max(0,u-.7)*3,Math.atan2(-s*13,9),0);flap=u<.55?.18:.75*Math.sin(t0*17);}
    else if(t0<B){fold=Math.min(1,(t0-A)*2.5);const q=Math.floor((t0-A)*.55);gull.position.set(x,y+.012*Math.max(0,Math.sin((t0-A)*2.1)),z);const want=[.4,-1.1,.2,2.4,.9,-.4][q%6];gull.rotation.x*=.9;gull.rotation.y+=Math.atan2(Math.sin(want-gull.rotation.y),Math.cos(want-gull.rotation.y))*Math.min(1,dt*6);}
    else{const u=(t0-B)/(C-B);p.set(x-s*u*u*17,y+u*3.4,z-u*12);gull.position.copy(p);gull.rotation.set(-.25*(1-u),Math.atan2(-s*17,-12),0);flap=.7*Math.sin(t0*15);if(u>=1){gull.visible=false;busy=false;t0=34;}}
    wings.forEach((w0,i)=>{const e=i?1:-1;w0.rotation.set(0,fold*1.25*-e,fold?e*fold*.22:e*flap);w0.scale.set((i?-1:1)*(1-.45*fold),1,1);});}
   else{const u=t0/17,walk=Math.min(1,u)*7.2,stop=Math.sin(t0*.9)>.55;crab.position.set(-5.6+walk,.004+(stop?0:.004*Math.abs(Math.sin(t0*16))),-3.72+.12*Math.sin(t0*.7));crab.rotation.y=.12*Math.sin(t0*1.3);if(u>=1){crab.visible=false;busy=false;t0=40;}}
   void time;},
  dispose(){body.dispose();w.dispose();cg.dispose();m.dispose();}};}
