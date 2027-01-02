/**
 * The low-poly things of a dig: the shovel, the eleven finds, the hole, the heap, the sand crumbs. All vertex-coloured and drawn with the marks'
 * one material (./digMarks.ts digMaterial), so a dig compiles nothing. Built when first needed. The shovel's own space: the tip of the blade
 * at 0, the handle along +y, the hollow side of the blade toward +z (lib/town/digging/digPose.ts keys that line).
 */
import * as T from 'three';
import {SHOVEL} from '../town/digging/digPose';
import type {DigShape} from '../town/digging/digFinds';
type Part={g:T.BufferGeometry;c:string};
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3();
function add(o:Part[],g:T.BufferGeometry,c:string,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){M.compose(P.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),S.set(sx,sy,sz));const n=g.index?g.toNonIndexed():g;if(n!==g)g.dispose();n.applyMatrix4(M);o.push({g:n,c});}
function merge(parts:Part[]):T.BufferGeometry{let n=0;for(const p of parts)n+=p.g.getAttribute('position').count;const pos=new Float32Array(n*3),col=new Float32Array(n*3),c=new T.Color();let at=0;
 for(const p of parts){const a=p.g.getAttribute('position');c.set(p.c);for(let i=0;i<a.count;i++,at++){pos[at*3]=a.getX(i);pos[at*3+1]=a.getY(i);pos[at*3+2]=a.getZ(i);col[at*3]=c.r;col[at*3+1]=c.g;col[at*3+2]=c.b;}p.g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.computeVertexNormals();g.computeBoundingSphere();return g;}
const SAND='#e3c995',SAND_LIGHT='#f0dcae',SAND_DEEP='#a9814f';
/** The same things in the grass: earth, in the colours of the marks there (./digMarks.ts). */
const EARTH:Record<string,string>={[SAND]:'#68442a',[SAND_LIGHT]:'#7d5635',[SAND_DEEP]:'#55351d'};const tone=(c:string,earth:boolean)=>earth?EARTH[c]??c:c;
export function shovelGeometry(){const o:Part[]=[],W=SHOVEL.width,B=SHOVEL.blade,L=SHOVEL.length,steel='#8fa3ad',edge='#c9d6db',wood='#c08a4e',red='#d9503f';
 // the blade: five flat pieces bent to a shallow bowl, pointed at the tip, with a lip to step on
 const q=(a:number[],b:number[],c:number[],d:number[],hex:string)=>{for(const k of [1,-1]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(k>0?[...a,...b,...c,...a,...c,...d]:[...a,...c,...b,...a,...d,...c],3));o.push({g,c:k>0?hex:steel});}};
 const w=W/2,t=.045;q([-w,B*.4,t],[0,B*.36,0],[0,B,0],[-w,B,t],steel);q([0,B*.36,0],[w,B*.4,t],[w,B,t],[0,B,0],steel);q([-w,B*.4,t],[0,0,.01],[0,B*.36,0],[0,B*.36,0],edge);q([0,0,.01],[w,B*.4,t],[0,B*.36,0],[0,B*.36,0],edge);
 add(o,new T.BoxGeometry(W*1.04,.022,.06),steel,0,B,.02);add(o,new T.CylinderGeometry(.024,.032,.16,6),steel,0,B+.07,0);
 add(o,new T.CylinderGeometry(.021,.021,L-B-.2,6),wood,0,(L+B)/2,0);
 // the handle: a red D
 add(o,new T.BoxGeometry(.03,.1,.03),red,-.055,L-.05,0,0,0,.35);add(o,new T.BoxGeometry(.03,.1,.03),red,.055,L-.05,0,0,0,-.35);add(o,new T.CylinderGeometry(.021,.021,.16,6),red,0,L,0,0,0,Math.PI/2);
 return merge(o);}
/** Feet at y 0, about .3 m tall; drawn FIND_SCALE times as big, over the head they must read from the play camera. */
export const FIND_SCALE=1.55;
/** Where two mittens hold each thing: the height on it and its two sides there (tests/digging.cjs measures them on the mesh). Low, so it shows over the hands. */
export const FIND_GRIP:Record<DigShape,readonly [y:number,x0:number,x1:number]>={bottle:[.07,-.078,.078],key:[.06,-.011,.011],spade:[.08,-.075,.075],stud:[.08,-.087,.087],whistle:[.11,-.143,.043],badge:[.1,-.062,.062],silver:[.08,-.13,.13],gold:[.08,-.13,.13],medal:[.08,-.098,.098],compass:[.08,-.12,.12],trophy:[.05,-.093,.093]};
export function findGeometry(shape:DigShape){const o:Part[]=[],cyl=(a:number,b:number,h:number,n=8)=>new T.CylinderGeometry(a,b,h,n),box=(x:number,y:number,z:number)=>new T.BoxGeometry(x,y,z),H=Math.PI/2;
 const coin=(c:string,l:string)=>{add(o,cyl(.15,.15,.035,12),c,0,.15,0,H);add(o,cyl(.115,.115,.045,10),l,0,.15,0,H);add(o,box(.03,.12,.055),c,0,.15,0);};
 switch(shape){
  case 'bottle':add(o,cyl(.075,.08,.2),'#5f9f86',0,.1,0);add(o,cyl(.03,.075,.07),'#6fb097',0,.235,0);add(o,cyl(.028,.03,.08),'#5f9f86',0,.3,0);add(o,cyl(.034,.03,.045,6),'#b98a55',0,.355,0);add(o,box(.085,.08,.02),'#eadfbd',0,.11,.075);break;
  case 'key':add(o,new T.TorusGeometry(.065,.022,5,9),'#a8603a',0,.27,0);add(o,box(.035,.2,.03),'#9a5533',0,.11,0);add(o,box(.075,.03,.03),'#a8603a',.045,.03,0);add(o,box(.055,.03,.03),'#b97146',.04,.085,0);break;
  case 'spade':add(o,box(.15,.14,.03),'#e2574a',0,.08,0);add(o,cyl(.075,.02,.06,4),'#c9463b',0,.01,0,0,.78,0,1,1,.3);add(o,cyl(.018,.018,.16,6),'#f6d257',0,.22,0);add(o,box(.1,.032,.032),'#f6d257',0,.31,0);break;
  case 'stud':add(o,cyl(.06,.09,.14,8),'#b9c1c5',0,.13,0);add(o,cyl(.11,.11,.035,8),'#8f979c',0,.05,0);add(o,cyl(.03,.03,.08,6),'#6f777c',0,0,0);break;
  case 'whistle':add(o,cyl(.095,.095,.1,10),'#d9a441',-.05,.13,0,H);add(o,box(.17,.065,.1),'#e6b855',.08,.19,0);add(o,box(.04,.03,.104),'#5b4318',.03,.222,0);add(o,new T.TorusGeometry(.03,.01,4,7),'#a9782c',-.15,.17,0);break;
  case 'badge':add(o,cyl(.14,.05,.24,6),'#2f6fb0',0,.16,0,0,0,0,1,1,.22);add(o,box(.17,.04,.07),'#f6e7bd',0,.2,0);add(o,box(.04,.13,.07),'#f6e7bd',0,.16,0);break;
  case 'silver':coin('#aebac0','#e2e9ec');break;
  case 'gold':coin('#d79a22','#ffd95e');break;
  case 'medal':add(o,box(.05,.17,.02),'#c0453c',-.035,.3,0,0,0,.25);add(o,box(.05,.17,.02),'#f3ecd6',.035,.3,0,0,0,-.25);add(o,cyl(.11,.11,.035,12),'#c98f4a',0,.13,0,H);add(o,cyl(.075,.075,.045,5),'#e6b46c',0,.13,0,H);break;
  case 'compass':add(o,cyl(.14,.14,.05,12),'#b98f38',0,.15,0,H);add(o,cyl(.112,.112,.056,12),'#f7efd6',0,.15,0,H);add(o,cyl(.001,.02,.095,4),'#d2443a',.03,.18,.033,0,0,-.7);add(o,cyl(.001,.02,.095,4),'#3c5a74',-.03,.12,.033,0,0,2.44);add(o,new T.TorusGeometry(.03,.011,4,7),'#b98f38',0,.315,0);break;
  case 'trophy':add(o,cyl(.085,.1,.06,8),'#2f6b50',0,.03,0);add(o,cyl(.03,.06,.07,7),'#d79a22',0,.095,0);add(o,cyl(.11,.035,.14,9),'#f5c542',0,.2,0);add(o,cyl(.12,.115,.025,9),'#ffe07a',0,.28,0);for(const d of [-1,1])add(o,new T.TorusGeometry(.05,.014,4,7),'#e0ab2e',d*.115,.21,0);break;
 }
 return merge(o);}
/** The hole: the mark grown wide, in its colours (./digMarks.ts IN_SAND / IN_GRASS): a low rim, one wall, lit on one side and in shade on the other, a dark
 *  floor. Drawn on the ground, not cut in it. Unit size: 1 = HOLE_R metres wide to the side. */
export const HOLE_R=.36,HEAP_R=.4;
export function holeGeometry(earth=false){const o:Part[]=[],n=10,R=HOLE_R,C=earth?{crest:'#8a7a42',lit:'#68442a',shade:'#55351d',deep:'#3c2412'}:{crest:'#d9b183',lit:'#99683f',shade:'#835433',deep:'#67401f'};
 const ring=(r0:number,y0:number,r1:number,y1:number,c:string,from=0,to=n)=>{const p:number[]=[],at=(k:number,r:number,y:number)=>{const a=k/n*6.2832,j=1+.07*Math.sin(a*3+1);return [Math.cos(a)*R*r*j,y,Math.sin(a)*R*r*j];};
  for(let k=from;k<to;k++){const A=at(k,r0,y0),B=at(k+1,r0,y0),D=at(k+1,r1,y1),E_=at(k,r1,y1);p.push(...A,...E_,...D);if(r1)p.push(...A,...D,...B);else p.splice(-9,9,...A,...E_,...B);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));o.push({g,c});};
 ring(1.28,-.01,1.06,.035,C.crest);/* the light of the marks comes from +x +z: the wall there looks away from it */ring(1.06,.035,.7,.018,C.shade,-1,4);ring(1.06,.035,.7,.018,C.lit,4,n-1);ring(.7,.018,0,.016,C.deep);return merge(o);}
/** The heap: one simple lumpy mound in two tones (27 triangles), its foot a little under the ground. */
export function heapGeometry(earth=false){const o:Part[]=[],n=9,foot:number[]=[],top:number[]=[],at=(r:number,y:number,k:number)=>{const a=k/n*6.2832,lump=HEAP_R*r*(1+.09*Math.sin(a*2+.6)+.05*Math.sin(a*3+1));return [Math.cos(a)*lump,y+(y>0?.02*Math.sin(a*2+2):0),Math.sin(a)*lump];};
 for(let k=0;k<n;k++){const A=at(1.04,-.03,k),B=at(1.04,-.03,k+1),C=at(.58,.17,k+1),D=at(.58,.17,k);foot.push(...A,...D,...C,...A,...C,...B);top.push(...D,.02,.28,-.02,...C);}
 for(const [p,c] of [[foot,SAND],[top,SAND_LIGHT]] as const){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));o.push({g,c:tone(c,earth)});}return merge(o);}
export const CRUMBS=20;
/** The flying sand: CRUMBS small lumps in one mesh; `place` moves one (size 0 hides it). Flat shading needs no normals of its own. */
export function createCrumbs(mat:T.Material){const unit=new T.TetrahedronGeometry(1),u=unit.getAttribute('position'),n=u.count,pos=new Float32Array(CRUMBS*n*3),col=new Float32Array(CRUMBS*n*3),c=new T.Color();
 const paint=(earth:boolean)=>{for(let k=0;k<CRUMBS;k++){c.set(tone([SAND,SAND_LIGHT,SAND_DEEP][k%3],earth));for(let i=0;i<n;i++){const a=(k*n+i)*3;col[a]=c.r;col[a+1]=c.g;col[a+2]=c.b;}}};paint(false);let isEarth=false;
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(pos,3);p.setUsage(T.DynamicDrawUsage);g.setAttribute('position',p);g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(pos.length).fill(.577),3));
 const mesh=new T.Mesh(g,mat);mesh.name='dig-crumbs';mesh.frustumCulled=false;mesh.visible=false;
 return {mesh,/** sand or earth; painted over only when it changes */ground(earth:boolean){if(earth===isEarth)return;isEarth=earth;paint(earth);g.getAttribute('color').needsUpdate=true;},place(k:number,x:number,y:number,z:number,size:number,spin:number){const s=Math.sin(spin),d=Math.cos(spin);for(let i=0;i<n;i++){const a=(k*n+i)*3,X=u.getX(i),Y=u.getY(i),Z=u.getZ(i);pos[a]=x+(X*d-Z*s)*size;pos[a+1]=y+Y*size;pos[a+2]=z+(X*s+Z*d)*size;}},
  commit(){p.needsUpdate=true;},dispose(){g.dispose();unit.dispose();}};}
