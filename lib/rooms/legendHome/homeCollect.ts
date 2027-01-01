import * as T from 'three';
import {COIN_QUEST,COIN_STORAGE_KEY,sanitizeCoinProgress} from '@/lib/town/coinQuest';
import {homeSupply} from './homeSupply';
import {SLOTS,type CollectKind,type Slot} from './homeCollection';
/**
 * Nando's home: the player's own finds on the loft's shelves. Every empty place is a soft mark in the wood (one instanced mesh: a ring of dust, clean wood inside), one instanced mesh per
 * filled kind; both drawn only while the loft is in view. TO ADD A KIND: a reader below (how many of its slots are filled, from the save the
 * game already keeps; reading only) and a small model in MODELS (one geometry, about 100 triangles, unit size = the slot's box). Nothing else.
 */
const READERS:Partial<Record<CollectKind,(slots:number)=>number>>={
 /** The hidden balls (130 or so on the island) shared out over the shelf: the first find already shows one. */
 ball:n=>{try{const s=sanitizeCoinProgress(JSON.parse(localStorage.getItem(COIN_STORAGE_KEY)??'null')),c=s.collected.length;return c?Math.min(n,Math.max(1,Math.floor(n*c/COIN_QUEST.length))):0;}catch{return 0;}}};
const MODELS:Partial<Record<CollectKind,()=>T.BufferGeometry>>={ball:()=>{const g=new T.IcosahedronGeometry(.5,2),p=g.getAttribute('position'),n=p.count,a=new Float32Array(n*3),q=(1+Math.sqrt(5))/2,V=[[0,1,q],[0,-1,q],[0,1,-q],[0,-1,-q],[1,q,0],[-1,q,0],[1,-q,0],[-1,-q,0],[q,0,1],[-q,0,1],[q,0,-1],[-q,0,-1]].map(v=>new T.Vector3(v[0],v[1],v[2]).normalize()),c=new T.Vector3();
 for(let i=0;i<n;i+=3){c.set(0,0,0);for(let j=0;j<3;j++)c.add(new T.Vector3(p.getX(i+j),p.getY(i+j),p.getZ(i+j)));c.normalize();const dark=V.some(v=>v.dot(c)>.93);for(let j=0;j<3;j++){a[(i+j)*3]=dark?.05:.95;a[(i+j)*3+1]=dark?.05:.94;a[(i+j)*3+2]=dark?.1:.9;}}g.setAttribute('color',new T.BufferAttribute(a,3));g.deleteAttribute('uv');return g;}};
const TINTS=['#ffffff','#ffe08a','#a9e0e0','#ffc2a6','#d3e8a8'];
export function createCollection(dim:number){
 const group=new T.Group();group.name='home-collection';const own:{dispose():void}[]=[],o=new T.Object3D(),shown=SLOTS.filter(s=>s.kind!=='shirt'),filled=new Set<string>(),counts:Partial<Record<CollectKind,number>>={};
 const place=(s:Slot,sx:number,sy:number,sz:number)=>{o.position.set(...s.at);o.rotation.set(0,s.face,0);o.scale.set(sx,sy,sz);o.updateMatrix();return o.matrix;};
 for(const kind of Object.keys(READERS) as CollectKind[]){const slots=shown.filter(s=>s.kind===kind),n=homeSupply.found?.(kind,slots.length)??READERS[kind]!(slots.length),make=MODELS[kind];if(!n||!make)continue;counts[kind]=n;const g=make(),m=new T.MeshLambertMaterial({vertexColors:true}),mesh=new T.InstancedMesh(g,m,n);slots.slice(0,n).forEach((s,i)=>{filled.add(s.id);mesh.setMatrixAt(i,place(s,...s.size));mesh.setColorAt(i,new T.Color(TINTS[i%5]).multiplyScalar(dim));});mesh.name='home-found-'+kind;group.add(mesh);own.push(g,m,mesh);}
 const empty=shown.filter(s=>!filled.has(s.id));if(empty.length){/* the mark of a thing that stood here: the dust round it, clean darker wood in it; it lies on the board */
  const S=64,d=new Uint8Array(S*S*4),soft=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};for(let y=0;y<S;y++)for(let x=0;x<S;x++){const q=Math.hypot(x+.5-S/2,y+.5-S/2)/(S/2),i=(y*S+x)*4,inside=1-soft(.6,.72,q),rim=soft(.6,.74,q)*(1-soft(.78,1,q)),w=rim/(rim+inside+1e-4);d[i]=70+172*w;d[i+1]=42+180*w;d[i+2]=24+160*w;d[i+3]=255*Math.max(inside*(.3+.16*soft(.2,.66,q)),rim*.5);}
  const map=new T.DataTexture(d,S,S);map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);const m=new T.MeshBasicMaterial({map,color:new T.Color(dim,dim,dim),transparent:true,depthWrite:false,toneMapped:false}),mesh=new T.InstancedMesh(g,m,empty.length);empty.forEach((s,i)=>{o.position.set(s.at[0],s.at[1]-s.size[1]/2+.0015,s.at[2]);o.rotation.set(0,s.face,0);o.scale.set(Math.max(.06,s.size[0])*1.25,1,Math.max(.07,s.size[2])*1.25);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});mesh.name='home-empty';mesh.renderOrder=1;group.add(mesh);own.push(g,m,mesh,map);}
 return {group,counts,empty:empty.length,dispose(){for(const d of own)d.dispose();group.clear();}};
}
