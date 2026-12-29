// X4 (Dec 15 2026): the walking ball is ONE draw. It was a sphere + six child pentagon meshes (7 draws a frame everywhere on the
// island, WEEK-AUDIT-2 N1). Now one mesh of createClassicBallGeometry (sphere + the same six pentagons), one material:
//  - plain styles: vertex colours (sphere = the old material colour, pentagons = CLASSIC_BALL.patch), no map;
//  - patterned styles: the same skin canvas with a patch block under it (rows 64-71 of 72), the sphere mapped back onto rows 0-63
//    by the texture's repeat / offset, the pentagons' uv inside the block; vertexColors off (today's map program);
//  - a Kit Shop ball: bare() = the sphere only (drawRange), the shop skin as before.
// Node only: a small software 2D canvas (fillRect / drawImage / image data; path ops are recorded, not rasterised).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),T=require('three');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let n=0;const t=(name,fn)=>{try{fn();n++;}catch(e){console.error('FAIL',name);throw e;}};
// ---- software canvas
function hex(s){const m=/^#([0-9a-f]{6})$/i.exec(String(s));if(!m)return null;const v=parseInt(m[1],16);return [v>>16&255,v>>8&255,v&255,255];}
function makeCanvas(){
 let w=0,h=0,px=new Uint8ClampedArray(0);const cv={ops:[]};
 const resize=()=>{px=new Uint8ClampedArray(w*h*4);};
 Object.defineProperty(cv,'width',{get:()=>w,set:v=>{w=v;resize();}});Object.defineProperty(cv,'height',{get:()=>h,set:v=>{h=v;resize();}});
 cv.pixel=(x,y)=>Array.from(px.slice((y*w+x)*4,(y*w+x)*4+4));
 const state={fillStyle:'#000000'};
 const ctx=new Proxy(state,{get(o,k){
  if(k==='canvas')return cv;
  if(k==='fillRect')return (x,y,rw,rh)=>{cv.ops.push(['fillRect',x,y,rw,rh,o.fillStyle]);const c=hex(o.fillStyle);if(!c)return;for(let yy=Math.max(0,Math.floor(y));yy<Math.min(h,Math.ceil(y+rh));yy++)for(let xx=Math.max(0,Math.floor(x));xx<Math.min(w,Math.ceil(x+rw));xx++)px.set(c,(yy*w+xx)*4);};
  if(k==='getImageData')return (x,y,rw,rh)=>{const d=new Uint8ClampedArray(rw*rh*4);for(let yy=0;yy<rh;yy++)for(let xx=0;xx<rw;xx++)d.set(px.slice(((y+yy)*w+x+xx)*4,((y+yy)*w+x+xx)*4+4),(yy*rw+xx)*4);return {data:d,width:rw,height:rh};};
  if(k==='createImageData')return (rw,rh)=>({data:new Uint8ClampedArray(rw*rh*4),width:rw,height:rh});
  if(k==='putImageData')return (img,x,y)=>{cv.ops.push(['putImageData',x,y,img.width,img.height]);for(let yy=0;yy<img.height;yy++)for(let xx=0;xx<img.width;xx++)if(y+yy<h&&x+xx<w)px.set(img.data.slice((yy*img.width+xx)*4,(yy*img.width+xx)*4+4),((y+yy)*w+x+xx)*4);};
  if(k==='drawImage')return (src,sx,sy,sw,sh,dx,dy,dw,dh)=>{cv.ops.push(['drawImage',sx,sy,sw,sh,dx,dy,dw,dh,o.imageSmoothingEnabled]);assert.equal(src,cv,'only self copies');assert.equal(o.imageSmoothingEnabled,false,'nearest copy');
   const copy=px.slice();for(let yy=0;yy<dh;yy++)for(let xx=0;xx<dw;xx++){const fx=sx+Math.floor((xx+.5)*sw/dw),fy=sy+Math.floor((yy+.5)*sh/dh);px.set(copy.slice((fy*w+fx)*4,(fy*w+fx)*4+4),((dy+yy)*w+dx+xx)*4);}};
  if(k in o)return o[k];
  return (...a)=>{cv.ops.push([String(k),...a]);};
 },set(o,k,v){o[k]=v;cv.ops.push(['set',k,v]);return true;}});
 cv.getContext=()=>ctx;return cv;
}
const made=[];const document={createElement:()=>{const c=makeCanvas();made.push(c);return c;}};
// ---- loader (TS -> CJS in a VM, three real)
function loader(over={}){
 const cache=new Map();
 return function load(file){
  if(cache.has(file))return cache.get(file).exports;
  const m={exports:{}},full=path.join(root,file);cache.set(file,m);
  const out=ts.transpileModule(over[file]??read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{module:m,exports:m.exports,process:{env:{}},document,ImageData:class{},Math,Number,Set,Map,Float32Array,Uint8ClampedArray,Array,Object,Error,console,String,parseInt,
   require:id=>{if(id==='three')return T;if(id.startsWith('.')){const rel=path.resolve(path.dirname(full),id);for(const ext of ['.ts','/index.ts'])if(fs.existsSync(rel+ext))return load(path.relative(root,rel+ext));}return require(id);}});
  return m.exports;
 };
}
const load=loader(),B=load('lib/graphics/ballAppearance.ts'),{CLASSIC_BALL}=B,{BALL_COLORS}=load('lib/town/customization.ts'),{SPECIAL_BALL_IDS}=load('lib/town/specialBalls.ts');
const close=(a,b,eps=1e-5)=>Math.abs(a-b)<eps;
const PLAIN=['classic','sunset','neon'],PATTERNED=['frost','solar','cosmic',...SPECIAL_BALL_IDS];
// The pre-X4 look, restated from fe235090c (addBallPatches + setStyle) as the reference.
const OLD={emissive:s=>SPECIAL_BALL_IDS.has(s)?'#000000':s==='neon'?'#527627':s==='frost'?'#305770':s==='solar'?'#8b5116':s==='cosmic'?'#4b287b':'#000000',
 roughness:s=>s==='frost'?.4:.7,emissiveIntensity:s=>s==='cosmic'?.2:.25};
function oldPatchMatrices(radius){const k=radius/CLASSIC_BALL.radius,out=[];
 for(const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const o=new T.Object3D(),v=new T.Vector3(...d);o.position.copy(v).multiplyScalar(CLASSIC_BALL.patchOffset*k);o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),v);o.updateMatrix();out.push(o.matrix);}return out;}

t('one mesh, one material, no children: 1 draw (was 7); the shadow caster is the same one mesh',()=>{
 const mat=new T.MeshStandardMaterial(),look=B.createBallAppearance(mat),ball=new T.Mesh(look.geometry,mat);
 for(const s of [...PLAIN,...PATTERNED]){look.setStyle(s);assert.equal(ball.children.length,0);assert.ok(!Array.isArray(ball.material));assert.equal(look.geometry.groups.length,0,'no groups = one draw');}
 const town=read('components/Town.tsx');
 assert.match(town,/const ball=new T\.Mesh\(ballAppearance\.geometry,ballMaterial\);ball\.castShadow=true;ball\.name='player-ball';/);
 assert.doesNotMatch(town,/addBallPatches|ballPatches/);
 for(const f of ['components/StorePreviews.tsx','lib/konbini/konbiniScene.ts','lib/graphics/ballAppearance.ts'])assert.doesNotMatch(read(f),/addBallPatches\(/,f+': no child patches left');
 look.dispose();
});
const PATCH=60*6;// six pentagons of 5 x 4 triangles (Dec 29 2026: laid on the ball; as flat plates their corners stood 9 % out of its outline)
t('geometry = the old sphere + six pentagons that lie on it: nothing sticks out, nothing pokes through (island .19, shop snapshot .58)',()=>{
 for(const r of [.19,.58]){const look=B.createBallAppearance(new T.MeshStandardMaterial(),r),g=look.geometry,pos=g.attributes.position,uv=g.attributes.uv,nor=g.attributes.normal;
  const sphere=new T.SphereGeometry(r,CLASSIC_BALL.widthSegments,CLASSIC_BALL.heightSegments).toNonIndexed(),sn=sphere.attributes.position.count;
  assert.equal(pos.count,sn+PATCH);
  for(let i=0;i<sn;i++){assert.ok(close(pos.getX(i),sphere.attributes.position.getX(i))&&close(pos.getY(i),sphere.attributes.position.getY(i))&&close(pos.getZ(i),sphere.attributes.position.getZ(i)));
   assert.ok(close(uv.getX(i),sphere.attributes.uv.getX(i))&&close(uv.getY(i),sphere.attributes.uv.getY(i)),'the sphere keeps its own uv (the Kit Shop skin wraps as before)');}
  const v=new T.Vector3(),n=new T.Vector3(),spread=Math.cos(Math.atan(CLASSIC_BALL.patchRadius/CLASSIC_BALL.patchOffset));let o=sn,edge=1;
  for(const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const u=new T.Vector3(...d);for(let i=0;i<PATCH/6;i++,o++){v.fromBufferAttribute(pos,o);assert.ok(v.length()<r*1.009,'a corner outside the ball: '+v.length()/r);n.fromBufferAttribute(nor,o);v.normalize();assert.ok(n.dot(v)>.9999,'faces outwards');edge=Math.min(edge,v.dot(u));assert.ok(v.dot(u)>spread-1e-4,'no wider than the old pentagon');}}
  assert.ok(Math.abs(edge-spread)<1e-4,'as wide as the old pentagon');
  const ball=new T.Mesh(sphere),patch=new T.BufferGeometry();patch.setAttribute('position',new T.BufferAttribute(pos.array.slice(sn*3),3));const dark=new T.Mesh(patch),ray=new T.Raycaster();let seen=0;
  for(let i=0;i<PATCH;i+=3)for(const w of [[.34,.33,.33],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.48,.48,.04],[.04,.48,.48],[.48,.04,.48]]){v.set(0,0,0);w.forEach((q,k)=>v.addScaledVector(n.fromBufferAttribute(patch.attributes.position,i+k),q));v.normalize();v.x+=3.1e-4;v.y+=1.7e-4;v.z-=2.3e-4;v.normalize();/* off the seams: a ray exactly on an edge hits neither triangle */ray.set(v.clone().multiplyScalar(r*3),v.clone().negate());const a=ray.intersectObject(dark)[0],b=ray.intersectObject(ball)[0];assert.ok(a&&b,'both are hit from outside');assert.ok(a.distance<b.distance,'the ball pokes through its patch');seen++;}
  assert.equal(seen,PATCH/3*7);look.dispose();}
});
t('plain styles: vertex colours = the old material colour on the sphere, the old patch colour on the pentagons; finish unchanged',()=>{
 const mat=new T.MeshStandardMaterial(),look=B.createBallAppearance(mat),col=look.geometry.attributes.color,sn=col.count-PATCH;
 for(const s of PLAIN){look.setStyle(s);const want=new T.Color(BALL_COLORS[s]),dark=new T.Color(CLASSIC_BALL.patch);
  assert.equal(mat.map,null);assert.equal(mat.vertexColors,true);assert.equal(mat.color.getHex(),0xffffff);assert.equal(look.geometry.drawRange.count,Infinity);
  for(let i=0;i<sn;i++)assert.ok(close(col.getX(i),want.r)&&close(col.getY(i),want.g)&&close(col.getZ(i),want.b));
  for(let i=sn;i<col.count;i++)assert.ok(close(col.getX(i),dark.r)&&close(col.getY(i),dark.g)&&close(col.getZ(i),dark.b));
  assert.equal(mat.emissive.getHex(),new T.Color(OLD.emissive(s)).getHex());assert.equal(mat.roughness,OLD.roughness(s));assert.equal(mat.emissiveIntensity,OLD.emissiveIntensity(s));}
 look.invalidate();look.setStyle('classic','#ffffff');const w=new T.Color('#ffffff');assert.ok(close(col.getX(0),w.r)&&close(col.getY(5),w.g),'the white team ball (Town setBallStyle) = white sphere, dark pentagons');
 assert.match(read('components/Town.tsx'),/ballAppearance\.invalidate\(\);ballAppearance\.setStyle\('classic','#ffffff'\);ballAppearance\.invalidate\(\);/);
 look.dispose();
});
t('patterned styles: skin rows untouched, patch block under it, sphere maps onto rows 0..H, pentagons onto the block',()=>{
 const mat=new T.MeshStandardMaterial(),look=B.createBallAppearance(mat),g=look.geometry,uv=g.attributes.uv,sn=uv.count-PATCH;
 for(const s of PATTERNED){made.length=0;look.setStyle(s);const map=mat.map,cv=map.image,W=cv.width,H=cv.height*8/9;
  assert.equal(mat.vertexColors,false,'map program as before');assert.equal(mat.color.getHex(),0xffffff);assert.equal(map.name,'ball-skin-'+s);
  assert.equal(H,s==='telstar'?128:64,'skin height as before');assert.equal(W,s==='telstar'?256:128);
  assert.equal(mat.emissive.getHex(),new T.Color(OLD.emissive(s)).getHex());assert.equal(mat.roughness,OLD.roughness(s));
  for(let y=H;y<H*17/16;y++)for(let x=0;x<W;x+=7)assert.deepEqual(cv.pixel(x,y),cv.pixel(x,H-1),'gutter repeats the skin\'s last row');
  const dark=hex(CLASSIC_BALL.patch);for(let y=H*17/16;y<H*9/8;y++)for(let x=0;x<W;x+=7)assert.deepEqual(cv.pixel(x,y),dark,'patch block');
  // every op after the skin touches only rows >= H
  const i=cv.ops.findIndex(o=>o[0]==='set'&&o[1]==='imageSmoothingEnabled');assert.ok(i>0);
  for(const o of cv.ops.slice(i+1)){if(o[0]==='drawImage')assert.ok(o[6]>=H);if(o[0]==='fillRect')assert.ok(o[2]>=H);}
  map.updateMatrix();const m=map.matrix,p=new T.Vector3();
  for(let k=0;k<sn;k+=3){p.set(uv.getX(k),uv.getY(k),1).applyMatrix3(m);// flipY: texel row = (1 - v') * height
   assert.ok(close((1-p.y)*cv.height,(1-uv.getY(k))*H,1e-4),'sphere texel row = the old row (0..H)');}
  for(let k=sn;k<uv.count;k++){p.set(uv.getX(k),uv.getY(k),1).applyMatrix3(m);const row=(1-p.y)*cv.height;assert.ok(row-.5>=H*17/16&&row+.5<=H*9/8,'pentagon samples (bilinear) only the block: row '+row);}
 }
 look.dispose();
});
t('telstar (2x skin) pixels identical to before X4',()=>{
 const src=read('lib/graphics/specialBallSkins.ts');
 const before=src.replace('c.canvas.width=256;c.canvas.height=144;','c.canvas.width=256;c.canvas.height=128;').replace('const W=256,H=128,','const W=c.canvas.width,H=c.canvas.height,');
 assert.notEqual(before,src);
 const S1=loader()('lib/graphics/specialBallSkins.ts'),S0=loader({'lib/graphics/specialBallSkins.ts':before})('lib/graphics/specialBallSkins.ts');
 const a=makeCanvas(),b=makeCanvas();a.width=128;a.height=64;b.width=128;b.height=72;S0.drawSpecialBallSkin(a.getContext(),'telstar');S1.drawSpecialBallSkin(b.getContext(),'telstar');
 assert.equal(a.height,128);assert.equal(b.height,144);for(let y=0;y<128;y++)for(let x=0;x<256;x++)assert.deepEqual(a.pixel(x,y),b.pixel(x,y));
});
t('other skins: the same canvas ops as before X4 (the canvas is only taller)',()=>{
 const S=loader()('lib/graphics/specialBallSkins.ts');
 for(const s of [...SPECIAL_BALL_IDS].filter(x=>x!=='telstar')){const a=makeCanvas(),b=makeCanvas();a.width=128;a.height=64;b.width=128;b.height=72;S.drawSpecialBallSkin(a.getContext(),s);S.drawSpecialBallSkin(b.getContext(),s);
  assert.deepEqual(a.ops,b.ops,s);for(let y=0;y<64;y++)for(let x=0;x<128;x+=3)assert.deepEqual(a.pixel(x,y),b.pixel(x,y),s);}
 assert.doesNotMatch(read('lib/graphics/specialBallSkins.ts').replace(/c\.canvas\.width=256;c\.canvas\.height=144;/,''),/c\.canvas|canvas\.height/,'no other skin reads the canvas size');
});
t('Kit Shop ball: bare() = sphere only under the shop skin; leaving it restores the style',()=>{
 const mat=new T.MeshStandardMaterial(),look=B.createBallAppearance(mat),sn=look.geometry.attributes.position.count-PATCH;
 look.setStyle('classic');look.bare();assert.equal(look.geometry.drawRange.count,sn);assert.equal(mat.vertexColors,false);
 look.invalidate();look.setStyle('classic');assert.equal(look.geometry.drawRange.count,Infinity);assert.equal(mat.vertexColors,true);
 look.bare();look.invalidate();look.setStyle('frost');assert.equal(look.geometry.drawRange.count,Infinity);assert.equal(mat.vertexColors,false);assert.ok(mat.map);
 const town=read('components/Town.tsx');
 assert.match(town,/if\(!shopBall\)ballAppearance\.setStyle\(customizationRef\.current\.ball\);else ballAppearance\.bare\(\);/);
 assert.match(town,/if\(shopBall!==shopBallOn\)\{shopBallOn=shopBall;if\(shopBall\)ballAppearance\.bare\(\);\}/);
 assert.match(town,/if\(!shopBall&&shopBallOn\)ballAppearance\.invalidate\(\);if\(!shopBall\)ballAppearance\.setStyle/,'off the shop ball: invalidate + setStyle restore the range');
 look.dispose();
});
t('multiplayer: friends still draw createClassicBallGeometry (cream + pentagons, now also a uv) or their kit ball (friendBallMaterial); kit.ts untouched',()=>{
 const src=read('lib/graphics/remoteAvatars.ts');assert.match(src,/createClassicBallGeometry\(BALL_RADIUS\),ballMat=createClassicBallMaterial\(\)/);assert.match(src,/friendBallMaterial\(d,key\)/);
 const g=B.createClassicBallGeometry(.19),c=g.attributes.color,base=new T.Color(CLASSIC_BALL.color);assert.ok(close(c.getX(0),base.r));assert.ok(g.attributes.uv);
});
console.log(`x4-ball-one-draw: ${n} ok`);
