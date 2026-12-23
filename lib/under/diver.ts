/** Our bean as a diver: the island's own rig and swim poses, plus mask, snorkel and fins made here. Loaded as its own part: on the island the
 *  rig is already there. */
import * as T from 'three';
import {createPlayer} from '../graphics/player';
import {beanBodyDims} from '../graphics/beanSkin';
import {BEAN_PRESETS,DEFAULT_CUSTOMIZATION,beanLookFor,playerOutfit,sanitizeCustomization,type CharacterCustomization} from '../town/customization';
import type {SwimRigPose} from '../graphics/swimPose';
import type {SwimState} from './swim';
/** The look chosen on the island, read only. */
function ownLook():CharacterCustomization{try{const raw=localStorage.getItem('futbol-island-customization-v1');if(raw)return{...sanitizeCustomization(JSON.parse(raw)),costume:'none'} as CharacterCustomization;}catch{/* private browsing */}return{...DEFAULT_CUSTOMIZATION,...BEAN_PRESETS.male} as CharacterCustomization;}
function merged(parts:{g:T.BufferGeometry;c:string}[]){const pos:number[]=[],nor:number[]=[],col:number[]=[],ix:number[]=[];for(const {g,c} of parts){const b=pos.length/3,k=new T.Color(c),p=g.getAttribute('position'),n=g.getAttribute('normal');for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(k.r,k.g,k.b);}for(const i of Array.from(g.index!.array))ix.push(i+b);g.dispose();}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setAttribute('normal',new T.Float32BufferAttribute(nor,3));o.setAttribute('color',new T.Float32BufferAttribute(col,3));o.setIndex(ix);return o;}
export function createDiver(){
 const rig=createPlayer('diver','home'),look=ownLook(),root=new T.Group();rig.setAppearance(look);rig.setBeanLook(beanLookFor(look),{...playerOutfit(look),number:10});
 rig.root.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;}});root.add(rig.root);root.name='diver';
 const joint=(n:string)=>{const o=rig.root.getObjectByName(n);if(!o)throw new Error('diver: no joint '+n);return o;};
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),glass=new T.MeshLambertMaterial({color:'#a8f0ff',transparent:true,opacity:.30,depthWrite:false,emissive:'#2a9ec0',emissiveIntensity:.35}),gone:{dispose():void}[]=[mat,glass];
 // The mask follows the bean's own face: a rounded frame round both eyes, the glass, a strap round the back, the snorkel at the side.
 {const d=beanBodyDims((look as {build?:'regular'}).build??'regular'),chest=joint('player-chest'),yc=d.attach.headTop.y-d.attach.chest.headTop.y,span=d.H-d.y0,v=new T.Vector3();
  const on=(a:number,y:number,out:number)=>{const u=Math.max(.05,Math.min(.98,(y-d.y0)/span));d.point(u,a,v);const l=Math.hypot(v.x,v.z)||1;return new T.Vector3(v.x*(1+out/l),v.y-yc,v.z*(1+out/l));};
  const yF=d.faceY+d.faceRY*.10,ha=.92,hh=Math.max(.085,d.faceRY*.62),oval=(t:number,k:number,out:number)=>{const c=Math.cos(t),s=Math.sin(t),q=2/3.4;return on(Math.sign(c)*Math.abs(c)**q*ha*k,yF+Math.sign(s)*Math.abs(s)**q*hh*k,out);};
  const ring:T.Vector3[]=[];for(let i=0;i<28;i++)ring.push(oval(i/28*Math.PI*2,1,.035));
  const strap:T.Vector3[]=[];for(let i=0;i<=16;i++)strap.push(on(ha+(Math.PI*2-2*ha)*i/16,yF+.012,.012));
  const sn=[on(1.18,yF-.10,.05),on(1.22,yF+.02,.07),on(1.25,yF+.16,.07),on(1.28,yF+.30,.09)],top=sn[3].clone();top.y+=.12;sn.push(top);
  const frame=merged([{g:new T.TubeGeometry(new T.CatmullRomCurve3(ring,true),40,.022,6,true),c:'#ffc531'},{g:new T.TubeGeometry(new T.CatmullRomCurve3(strap),24,.017,5),c:'#1f3a5f'},{g:new T.TubeGeometry(new T.CatmullRomCurve3(sn),14,.027,7),c:'#ff6b4a'},{g:new T.TubeGeometry(new T.LineCurve3(top.clone().setY(top.y-.07),top.clone().setY(top.y+.005)),1,.033,7),c:'#fff4d8'}]);
  chest.add(new T.Mesh(frame,mat));gone.push(frame);
  const p:number[]=[],ix:number[]=[];const mid=on(0,yF,.045);p.push(mid.x,mid.y,mid.z);for(const k of [.55,.97])for(let i=0;i<=28;i++){const q=oval(i/28*Math.PI*2,k,.036);p.push(q.x,q.y,q.z);}for(let i=0;i<28;i++){ix.push(0,1+i,2+i,1+i,30+i,31+i,1+i,31+i,2+i);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const pane=new T.Mesh(g,glass);pane.renderOrder=12;chest.add(pane);gone.push(g);}
 // Fins: long soft blades with ribs, one on each foot.
 {const p:number[]=[],c:number[]=[],ix:number[]=[],A=new T.Color('#ffc531'),B=new T.Color('#ff8a2a');const nu=6,nv=6;for(const up of [1,-1]){const b=p.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const v=j/nv,u=i/nu*2-1,w=.065+.085*Math.sin(Math.min(1,v*1.05)*1.75)-.02*v*v,rib=(i===0||i===3||i===nu)?.014:0;p.push(u*w,-.035+up*(.010+rib+.022*(1-v))-.03*v*v,-.06+.60*v-.045*u*u*v+.02*Math.cos(u*6)*v);const k=rib?A:B;c.push(k.r,k.g,k.b);}
   for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=b+j*(nu+1)+i;if(up>0)ix.push(q,q+nu+1,q+nu+2,q,q+nu+2,q+1);else ix.push(q,q+nu+2,q+nu+1,q,q+1,q+nu+2);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();gone.push(g);for(const n of ['left-ankle','right-ankle'])joint(n).add(new T.Mesh(g,mat));}
 const pose:SwimRigPose={w:1,kind:'tread',phase:0,effort:0,fast:0,entry:'clean',shake:0,under:0,tilt:0,glide:0,bank:0,bob:0},motion={facing:0,swim:pose,turnSmoothing:5};
 const hips=['left-hip','right-hip'].map(joint),knees=['left-knee','right-knee'].map(joint),ankles=['left-ankle','right-ankle'].map(joint),head=joint('player-chest');let phase=0,joy=0;
 return{root,rig,
  /** A found football: a happy turn. */
  cheer(){joy=1.1;rig.setExpression('happy');},
  frame(s:SwimState,dt:number,reduced:boolean){
   const top=s.atTop;joy=Math.max(0,joy-dt);if(joy===0&&dt>0)rig.setExpression('neutral');
   pose.kind=s.under>.12||s.speed>1.2?'crawl':'tread';pose.under=Math.min(1,s.under*1.6);
   // Under water: long kicks from the hip with the fins, the arms resting back along the body; a few arm strokes when setting off.
   pose.effort=top?Math.min(1,s.speed/3):.12+.22*s.effort*Math.max(0,1-s.speed/3.6);phase+=dt*(top?4.4:2.6+3.2*s.effort);pose.phase=phase;pose.bob=top?.05*Math.sin(s.time*1.6):0;
   root.position.set(s.x,s.y,s.z);root.rotation.set(-s.pitch*Math.min(1,s.under*1.4),s.yaw,-s.roll-(joy>0&&!reduced?Math.sin((1.1-joy)/1.1*Math.PI)**2*0:0),'YXZ');rig.root.position.y=-1;
   rig.update(0,0,dt,s.time,reduced,motion);rig.root.position.set(0,-1,0);
   if(s.under>.2&&!reduced){const k=s.under*(.25+.75*s.effort);for(let i=0;i<2;i++){const w=Math.sin(phase*1.35+i*Math.PI);hips[i].rotation.x+=.05*w*k-.10*s.under;knees[i].rotation.x+=.18*Math.max(0,-Math.sin(phase*1.35+i*Math.PI-.8))*k;ankles[i].rotation.x=1.0+.5*s.effort+.3*Math.sin(phase*1.35+i*Math.PI-1.3)*k;}head.rotation.x-=.10*s.under;}
  },
  dispose(){rig.dispose();gone.forEach(g=>g.dispose());}};}
export type Diver=ReturnType<typeof createDiver>;
