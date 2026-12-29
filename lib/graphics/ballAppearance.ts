import * as T from 'three';
import {BALL_COLORS,type CharacterCustomization} from '../town/customization';
import {SPECIAL_BALL_IDS} from '../town/specialBalls';
import {drawSpecialBallSkin} from './specialBallSkins';
type BallStyle=CharacterCustomization['ball'];
/** The ball's six dark pentagon patches (CLASSIC_BALL.patch*), sized for a SphereGeometry(radius,20,16), sit just outside its
 * vertices. X4 (Dec 15 2026): they are no longer six child meshes (7 draws a frame for the walking ball); every island ball, the
 * walking ball (components/Town.tsx 'player-ball'), the shop snapshots (StorePreviews) and the konbini ball, is ONE mesh of
 * createClassicBallGeometry: the sphere then the six pentagons, one draw. */
/** The equipped 'classic' skin: createBallAppearance.setStyle('classic') sets BALL_COLORS.classic (kept equal by tests/friend-ball-look.cjs; a literal so stubbed loaders work), no map, no emissive. */
export const CLASSIC_BALL={color:'#eee4c4',patch:'#344c43',roughness:.7,radius:.19,widthSegments:20,heightSegments:16,patchRadius:.078,patchOffset:.1915} as const;
const PATCH_DIRECTIONS=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const;
function placePatch(o:T.Object3D,direction:readonly number[],k:number){const v=new T.Vector3(direction[0],direction[1],direction[2]);o.position.copy(v).multiplyScalar(CLASSIC_BALL.patchOffset*k);// just outside the low-poly sphere's vertices (radius .19): at .187 the facets poked through each patch as a hollow diamond (Sep 30 2026)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),v);}
/** A pentagon of 5 x 4 triangles, flat, facing +z. createClassicBallGeometry lays every corner on the ball (Dec 29 2026: as one flat
 * plate of 5 triangles its corners stood at .207 on a .19 ball and stuck out of its outline, seen by the owner). */
const PATCH_VERTICES=60;
function pentagon(r:number){const p:number[]=[],at=(i:number,q:number)=>{const a=i*Math.PI*2/5;return [Math.cos(a)*q,Math.sin(a)*q] as const;},mid=(a:readonly [number,number],b:readonly [number,number])=>[(a[0]+b[0])/2,(a[1]+b[1])/2] as const;
 for(let i=0;i<5;i++){const c=[0,0] as const,a=at(i,r),b=at(i+1,r),ca=mid(c,a),cb=mid(c,b),ab=mid(a,b);for(const q of [c,ca,cb,ca,a,ab,ca,ab,cb,cb,ab,b])p.push(q[0],q[1],0);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));return g;}
/** The classic island ball (cream sphere + the six dark pentagons of addBallPatches) as ONE vertex-coloured geometry, so
 * friends' balls (lib/graphics/remoteAvatars.ts) look like the standard island ball at one draw call each. Pair it with
 * createClassicBallMaterial(). The wire carries no ball skin, so every friend shows this classic ball. */
export function createClassicBallGeometry(radius:number=CLASSIC_BALL.radius){
 // uv (X4): the sphere's own, so a skin wraps as before; the pentagons' uv lands in the patch block createBallAppearance adds below
 // each style skin (through the skin's repeat / offset: 1/36 of the canvas from its bottom = -3/32 here), so a patterned ball keeps
 // its dark pentagons as geometry in the same single draw. Friends (no map) ignore it.
 const k=radius/CLASSIC_BALL.radius,sphere=new T.SphereGeometry(radius,CLASSIC_BALL.widthSegments,CLASSIC_BALL.heightSegments).toNonIndexed(),circle=pentagon(CLASSIC_BALL.patchRadius*k);
 const base=new T.Color(CLASSIC_BALL.color),dark=new T.Color(CLASSIC_BALL.patch),dummy=new T.Object3D();
 const sn=sphere.attributes.position.count,cn=circle.attributes.position.count,total=sn+cn*PATCH_DIRECTIONS.length;
 const pos=new Float32Array(total*3),nor=new Float32Array(total*3),col=new Float32Array(total*3);
 pos.set(sphere.attributes.position.array as Float32Array,0);nor.set(sphere.attributes.normal.array as Float32Array,0);const uv=new Float32Array(total*2).fill(-3/32);uv.set(sphere.attributes.uv.array as Float32Array,0);
 for(let i=0;i<sn;i++)base.toArray(col,i*3);
 const v=new T.Vector3(),at=CLASSIC_BALL.patchOffset*k;let o=sn;
 for(const direction of PATCH_DIRECTIONS){placePatch(dummy,direction,k);dummy.updateMatrix();
  for(let i=0;i<cn;i++,o++){v.fromBufferAttribute(circle.attributes.position,i).applyMatrix4(dummy.matrix).normalize().toArray(nor,o*3);v.multiplyScalar(at).toArray(pos,o*3);dark.toArray(col,o*3);}}
 sphere.dispose();circle.dispose();
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.computeBoundingSphere();g.name='classic-ball';return g;
}
/** White base so the vertex colours give the island ball's exact cream + pentagon tones (same roughness as Town's ballMaterial). */
export function createClassicBallMaterial(){const m=new T.MeshStandardMaterial({color:'#ffffff',roughness:CLASSIC_BALL.roughness,vertexColors:true});m.name='classic-ball';return m;}
/** Tiny, locally drawn skins shared by the store and equipped ball. Textures are
 * created only when selected, reused for that renderer, and disposed with it.
 * X4 (Dec 15 2026): it also owns the ball's ONE geometry (createClassicBallGeometry): plain styles = vertex colours (sphere = the
 * style colour, pentagons = CLASSIC_BALL.patch, material white, no map; the program of every vertex-coloured standard material);
 * patterned styles = the skin + a patch block under it (vertexColors off: today's map program); a Kit Shop ball = bare(): the
 * sphere only (drawRange), its own skin. One draw in every case; repainted only on a style change, never per frame. */
export function createBallAppearance(material:T.MeshStandardMaterial,radius:number=CLASSIC_BALL.radius){
 const textures=new Map<BallStyle,T.CanvasTexture>(),geometry=createClassicBallGeometry(radius),colour=geometry.attributes.color as T.BufferAttribute,sn=colour.count-6*PATCH_VERTICES/* the six pentagons */,k=new T.Color();
 material.vertexColors=true;/* its colour stays white: vertex colours or the skin give the tones */
 function texture(style:BallStyle){
  const saved=textures.get(style);if(saved)return saved;
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=72;/* X4: the skin's 64 rows + the patch block */const c=canvas.getContext('2d')!;
  c.fillStyle=BALL_COLORS[style];c.fillRect(0,0,128,64);
  if(drawSpecialBallSkin(c,style)!==null){/* vending special: drawn above */}
  else if(style==='frost'){
   c.strokeStyle='#649fc6';c.lineWidth=2;c.lineJoin='round';
   for(let row=-1;row<4;row++)for(let col=-1;col<5;col++){
    const x=col*32+(row%2)*16,y=row*24;c.beginPath();c.moveTo(x,y+6);c.lineTo(x+16,y);c.lineTo(x+32,y+6);c.lineTo(x+32,y+18);c.lineTo(x+16,y+24);c.lineTo(x,y+18);c.closePath();c.stroke();
    c.strokeStyle='#ecfaff';c.lineWidth=1;c.beginPath();c.moveTo(x+8,y+10);c.lineTo(x+16,y+7);c.lineTo(x+23,y+10);c.stroke();c.strokeStyle='#649fc6';c.lineWidth=2;
   }
  }else if(style==='solar'){
   c.fillStyle='#e18d29';c.fillRect(0,4,128,3);c.fillRect(0,57,128,3);
   for(const x of [24,88]){
    c.strokeStyle='#a9651d';c.lineWidth=2;
    for(let i=0;i<12;i++){const a=i*Math.PI/6;c.beginPath();c.moveTo(x+Math.cos(a)*11,32+Math.sin(a)*11);c.lineTo(x+Math.cos(a)*17,32+Math.sin(a)*17);c.stroke();}
    c.fillStyle='#fff0a8';c.beginPath();c.arc(x,32,9,0,Math.PI*2);c.fill();c.stroke();
   }
  }else if(style==='cosmic'){
   c.fillStyle='#5b3b9b';c.fillRect(0,0,128,64);
   for(let i=0;i<22;i++){
    const x=(i*47+11)%128,y=(i*29+7)%64,r=i%4===0?3:1.4;c.fillStyle=i%3?'#ead9ff':'#bba4ff';c.beginPath();
    for(let n=0;n<8;n++){const a=n*Math.PI/4,rr=n%2?r*.25:r;n?c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr):c.moveTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}c.closePath();c.fill();
   }
   c.strokeStyle='#a889e0';c.lineWidth=1.5;c.beginPath();c.ellipse(64,32,22,8,-.35,0,Math.PI*2);c.stroke();
  }
  // X4: the patch block under the skin (skins draw in the top 8/9 only, the 2x telstar too): H/16 rows repeating the skin's last
  // row (so filtering at the bottom edge reads what clamping read before), then H/16 rows of the patch colour; repeat / offset map
  // the sphere back onto the skin, the pentagons' uv onto the block.
  const W=canvas.width,H=canvas.height*8/9;c.imageSmoothingEnabled=false;c.drawImage(canvas,0,H-1,W,1,0,H,W,H/16);c.fillStyle=CLASSIC_BALL.patch;c.fillRect(0,H*17/16,W,H/16);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.repeat.y=8/9;map.offset.y=1/9;map.name='ball-skin-'+style;textures.set(style,map);return map;
 }
 let current:BallStyle|undefined;
 return{geometry,/** tint: a plain ball of that colour with the style's finish (Town's white team ball). */setStyle(style:BallStyle,tint?:string){
  if(style===current)return;current=style;const special=SPECIAL_BALL_IDS.has(style),patterned=special||style==='frost'||style==='solar'||style==='cosmic';
  material.map=patterned?texture(style):null;material.vertexColors=!patterned;geometry.setDrawRange(0,Infinity);
  if(!patterned){k.set(tint??BALL_COLORS[style]);for(let i=0;i<sn;i++)colour.setXYZ(i,k.r,k.g,k.b);colour.needsUpdate=true;}
  material.emissive.set(special?'#000000':style==='neon'?'#527627':style==='frost'?'#305770':style==='solar'?'#8b5116':style==='cosmic'?'#4b287b':'#000000');
  material.emissiveIntensity=style==='cosmic'?.2:.25;material.roughness=style==='frost'?.4:.7;material.needsUpdate=true;
 },/** Forget the applied style so the next setStyle re-applies it (after the Kit Shop ball skin, lib/graphics/shopBallSkin.ts, took the material). */
 invalidate(){current=undefined;},
 /** A Kit Shop ball (lib/graphics/shopBallSkin.ts) took the material: the sphere alone under its skin (its panels are its own). */
 bare(){material.vertexColors=false;material.needsUpdate=true;geometry.setDrawRange(0,sn);},
 dispose(){for(const map of textures.values())map.dispose();textures.clear();material.map=null;current=undefined;geometry.dispose();}};
}
