'use strict';
// Hair covers the head (Dec 29 2026). The rows of the hair shells stood evenly in height: at the crown, where the head is roundest, the last row was a flat cone and the head
// stood up to 13 mm through it, a spot of body colour on top of every style on every build. Here, on the game's own meshes: a look from outside at any point of the head above
// the hairline (straight on, from above, tilted to every side, not from well below) meets the hair first; upright, on the surfboard, swimming and with the head turned as far as player.ts lets it.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript'),T=require('three');
const loaded=new Map();function load(file){file=path.resolve(__dirname,'..',file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 vm.runInNewContext(js,{console,process,performance,setTimeout,clearTimeout,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,URL,module:m,exports:m.exports,Math,
  require:id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?'.ts':'.tsx'))):require(id)});loaded.set(file,m.exports);return m.exports;}
const B=load('lib/graphics/beanSkin.ts'),SP=load('lib/graphics/spineSurface.ts'),v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{hair,body}=B.beanGeometries(),far=B.beanFarGeometry(body),an=hair.getAttribute('beanAnchor'),lo=hair.getAttribute('beanLocal'),ix=hair.index;
// the pages' own copy of the skin wears the same hair
{const other=load('lib/graphics/libraryBeanSkin.ts').beanGeometries().hair;assert.deepEqual(Array.from(other.index.array),Array.from(ix.array));for(const k of ['beanAnchor','beanLocal','beanLocalN'])assert.deepEqual(Array.from(other.getAttribute(k).array),Array.from(hair.getAttribute(k).array),k);}
// the head shader's bend (beanSpine), on the processor
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);},turn=e=>new T.Matrix4().makeRotationFromEuler(new T.Euler(...e));
function bender(shape,{spine,gaze}){const Rl=turn(spine),Rh=turn([gaze[0],gaze[1],0]),faceY=-.13+.775*(shape.H+.13),k0=Math.max(faceY-B.BEAN_NECK.from,B.BEAN_NECK.floor),t=v(),mix=(p,M,w)=>p.lerp(t.copy(p).applyMatrix4(M),w);
 return p=>{const y=p.y;p.y-=k0;mix(p,Rh,B.beanNeckWeight(shape,y));p.y+=k0-SP.CHEST_HEIGHT;mix(p,Rl,ease((y-.2)/.18));p.y+=SP.CHEST_HEIGHT-SP.LUMBAR_HEIGHT;mix(p,Rl,ease((y-.025)/.22));p.y+=SP.LUMBAR_HEIGHT;return p;};}
const POSES={upright:{spine:[0,0,0],gaze:[0,0]},'on the board':{spine:[.2,.3,0],gaze:[0,0]},swimming:{spine:[-.05,0,.1],gaze:[-.4,0]},'looking up aside':{spine:[0,0,0],gaze:[-.3,.3]},'looking down aside':{spine:[.05,0,0],gaze:[.45,-.5]}};
const line=(front,back)=>a=>back+(front-back)*Math.pow((1+Math.cos(a))/2,1.3),HAIRLINE={crop:line(.9,.62),tuft:line(.93,.72),puffs:line(.92,.64),bun:line(.9,.6),ponytail:line(.9,.58),curls:line(.9,.6),long:line(.9,.55)};
const P=(s,u,a)=>B.beanPoint(s,u,a,v()),out=[],tris={};let looks=0,least=1,clear=1;
function normalAt(s,u,a){const pu=P(s,Math.min(u+.012,1),a).sub(P(s,Math.max(u-.012,0),a)),S=P(s,u,a+.03).sub(P(s,u,a-.03)),N=v().crossVectors(S,pu);return {S,N:N.lengthSq()>1e-14?N.normalize():N.set(0,1,0)};}
const facet=(p,q,r)=>{const m=v().add(p).add(q).add(r).divideScalar(3);return {p,q,r,m,far:Math.max(p.distanceTo(m),q.distanceTo(m),r.distanceTo(m))};};
const ray=new T.Ray(),hit=v();function first(list,from,dir){let near=Infinity;ray.origin.copy(from);ray.direction.copy(dir);// the nearest front face met on the way to the viewer
 for(const f of list){hit.subVectors(f.m,from);const along=hit.dot(dir);if(along<-f.far||hit.lengthSq()-along*along>f.far*f.far)continue;if(ray.intersectTriangle(f.r,f.q,f.p,true,hit))near=Math.min(near,hit.distanceTo(from));}return near;}
for(const [build,shape] of Object.entries(B.BEAN_SHAPES)){const R=B.beanHeadFrame(shape).R,rest=[];
 for(let i=0;i<an.count;i++){if(an.getZ(i)<.5){rest.push(null);continue;}const u=an.getX(i),a=an.getY(i),{S,N}=normalAt(shape,u,a);S.addScaledVector(N,-S.dot(N));if(S.lengthSq()>1e-10)S.normalize();else S.set(0,1,0).cross(N).add(v(1e-4,0,0)).normalize();
  rest.push(P(shape,u,a).addScaledVector(S,lo.getX(i)*R).addScaledVector(v().crossVectors(N,S),lo.getY(i)*R).addScaledVector(N,lo.getZ(i)*R));}
 for(const [pose,bend] of Object.entries(POSES))for(const skin of pose==='upright'?[body,far]:[body]){const at=bender(shape,bend),placed=rest.map(p=>p&&at(p.clone())),ua=skin.getAttribute('beanUA'),b=skin.index,pts=Array.from({length:ua.count},(_,i)=>at(P(shape,ua.getX(i),ua.getY(i)))),head=[],spots=[];
  for(let i=0;i<b.count;i+=3){const [x,y,z]=[b.getX(i),b.getX(i+1),b.getX(i+2)],f=facet(pts[x],pts[y],pts[z]),n=v().subVectors(pts[y],pts[x]).cross(v().subVectors(pts[z],pts[x]));if(n.lengthSq()<1e-14)continue;head.push(f);
   n.normalize();const U=i=>ua.getX(i),A=i=>ua.getY(i),spot=(at,...of)=>{const u=of.reduce((t,i)=>t+U(i),0)/of.length;if(u>.55)spots.push({at,n,u,a:of.reduce((t,i)=>t+A(i),0)/of.length});};
   spot(f.m,x,y,z);spot(pts[x],x);spot(v().addVectors(pts[y],pts[z]).multiplyScalar(.5),y,z);}// the middle, a corner and an edge of every triangle: corners stand out the most
  for(const [style,id] of Object.entries(B.HAIR_IDS)){if(!id)continue;const shell=[];let all=0;// only what hugs the head counts: tufts, buns and tails must not be needed to hide it
   for(let i=0;i<ix.count;i+=3)if(Math.round(an.getW(ix.getX(i)))===id){all++;const t=[0,1,2].map(k=>placed[ix.getX(i+k)]);if(t.every(Boolean))shell.push(facet(...t));}tris[style]=all;
   for(const s of spots){if(s.u<HAIRLINE[style](s.a)+.03)continue;const side=v(0,1,0).cross(s.n).normalize(),up=v().crossVectors(s.n,side);
    for(const d of [s.n,v(0,1,0),v().addVectors(s.n,side).normalize(),v().subVectors(s.n,side).normalize(),v().addVectors(s.n,up).normalize()]){if(d.dot(s.n)<.2||d.y<-.3)continue;/* from well below the head one looks into the crease of the nape: not a look at the hair */looks++;const near=first(shell,s.at,d);
     if(near<.25){if(d===s.n){least=Math.min(least,near);if(pose==='upright')clear=Math.min(clear,near);}continue;}if(first(head,s.at.clone().addScaledVector(d,.0005),d)<9)continue;// hidden in the fold of the neck
     out.push(`${build}, ${style}, ${pose}: height ${s.u.toFixed(2)}, ${Math.round(s.a*57.3)} degrees round`);}}}}}
assert.deepEqual(out.slice(0,6),[],`the head shows through the hair (${out.length} of ${looks} looks)`);
assert(clear>.003,`upright the hair stands clear of the head: ${(clear*1000).toFixed(1)} mm`);
// phone heat: one more row of 40 small triangles a head than before the fix, no more
assert.deepEqual(tris,{crop:280,tuft:322,puffs:864,bun:554,ponytail:596,curls:700,long:640});
console.log(`bean-hair-cover: ${looks} looks at the head, the hair comes first every time (${(clear*1000).toFixed(1)} mm clear at the least upright, ${(least*1000).toFixed(1)} mm in the furthest bends)`);
