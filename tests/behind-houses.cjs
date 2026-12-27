// lag_behind (Dec 27 2026, lane PLAY, lib/graphics/behindHouses.ts, DARK): while the camera stands still, what houses hide is not drawn. A stand-in chip with
// a real depth picture (rays against the pieces' boxes) answers the questions, late and in order as WebGL2 does. This test holds:
//  (a) what is hidden has no point in the picture, seen from anywhere in a small town; see-through pieces are always drawn; a piece that shows once stays;
//  (b) every change brings all of them back in the SAME picture: a step of 1 cm, a turn of .01 degrees, the lens, a house that goes or becomes see-through, `busy`;
//  (c) the shadow pass sees every piece; the question itself has no shadow pass, no people, all lights, and leaves the scene as it found it, also when it fails;
//  (d) wired dark, fetched late.
// usage: node tests/behind-houses.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require('module').createRequire(base+'/package.json')('three');
let plain=null;const load=(f,st)=>{const m={exports:{}};new Function('exports','module','require',ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:1,target:9}}).outputText)(m.exports,m,id=>id==='three'?T:st[id]);return m.exports;};
const SL=load('lib/graphics/sceneLights.ts',{}),B=load('lib/graphics/behindHouses.ts',{'./comicLook':{plainRender:()=>plain,comicTarget:()=>null},'./sceneLights':SL});
const W=48,H=80;
/** the pieces' boxes as the camera sees them: the nearest distance at each point */
function rays(camera){const list=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=new T.Vector3((x+.5)/W*2-1,(y+.5)/H*2-1,.5).unproject(camera).sub(camera.position).normalize();list.push(new T.Ray(camera.position.clone(),v));}return list;}
const hits=(m,rs)=>{const b=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld),p=new T.Vector3(),out=new Float64Array(rs.length).fill(Infinity);rs.forEach((r,i)=>{if(r.intersectBox(b,p))out[i]=p.distanceTo(r.origin);});return out;};
function world(LATE=3){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,W/H,1,500),sun=new T.DirectionalLight(),floods=new T.Group(),lamp=new T.SpotLight();floods.name='floods';floods.add(lamp);scene.add(sun,floods);
 let clock=0,pictures=0;const q={open:null,all:[]},log={drawn:[],shadow:[],asked:0,questionScenes:[]};
 const gl={ANY_SAMPLES_PASSED:1,QUERY_RESULT:2,QUERY_RESULT_AVAILABLE:3,createQuery:()=>({}),deleteQuery(){},beginQuery(_,x){assert.equal(q.open,null,'one question at a time');q.open=x;x.any=false;x.at=Infinity;},endQuery(){q.open.at=pictures;q.open=null;},getQueryParameter:(x,w)=>w===3?pictures-x.at>=LATE:(assert.ok(pictures-x.at>=LATE,'read before the chip had it'),x.any)};
 const r={getContext:()=>gl,getRenderTarget:()=>null,setRenderTarget(){},shadowMap:{render(){log.shadow=scene.children.filter(o=>o.visible&&B.isPiece(o)).length;}},depth:null,rs:null,
  renderBufferDirect(c,s,g,a,m){const h=hits(m,r.rs);let any=false;for(let i=0;i<h.length;i++)if(h[i]<=r.depth[i]){r.depth[i]=h[i];if(h[i]<Infinity)any=true;}if(q.open){log.asked++;if(any)q.open.any=true;}}};
 // three's order: the list of what is drawn, then the shadow pass, then the drawing
 const draw=(s,c)=>{s.onBeforeRender(r,s,c);const list=s.children.filter(o=>o.visible&&o.isMesh);const lit=s.children.filter(o=>o.isLight||o.children.some(k=>k.isLight)).length;assert.equal(lit,2,'every light is there');r.shadowMap.render();
  r.rs=rays(c);r.depth=new Float64Array(W*H).fill(Infinity);list.sort((a,b)=>a.renderOrder-b.renderOrder);const names=[];for(const o of list){o.onBeforeRender(r,s,c,o.geometry,o.material,null);r.renderBufferDirect(c,s,o.geometry,o.material,o,null);names.push(o);o.onAfterRender(r,s,c,o.geometry,o.material,null);}s.onAfterRender(r,s,c);return names;};
 plain=(s,c)=>{log.questionScenes.push(draw(s,c).map(o=>o.name));if(world.fail)throw new Error('the chip is gone');};r.render=(s,c)=>{log.drawn=draw(s,c);};
 const add=(name,x,y,z,w,h,d,mat=new T.MeshStandardMaterial())=>{const g=new T.BoxGeometry(w,h,d);g.computeBoundingBox();const m=new T.Mesh(g,mat);m.name=name;m.position.set(x,y,z);m.updateMatrixWorld();scene.add(m);return m;};
 SL.holdSceneLights({compile(){}},scene);const own={busy:false};
 return {scene,camera,r,log,add,own,get clock(){return clock;},start(){const b=B.createBehindHouses({renderer:r,scene,camera,busy:()=>own.busy,now:()=>clock});r.shadowMap.checked=true;return b;},
  /** n pictures, 50 ms apart */go(n=1){for(let i=0;i<n;i++){clock+=50;pictures++;camera.updateMatrixWorld();r.render(scene,camera);}},
  /** points of the last real picture that a hidden piece would have won */wrong(b){const rs=rays(camera),near=new Float64Array(rs.length).fill(Infinity),who=[];for(const m of scene.children)if(B.isPiece(m)&&m.visible&&B.solid(m)){const h=hits(m,rs);for(let i=0;i<h.length;i++)if(h[i]<near[i]){near[i]=h[i];who[i]=m;}}const hid=new Set(b.hidden);return who.filter(m=>hid.has(m)).length;}};
}
const street=w=>{let r=11;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;w.add('island-chunk-ground',0,-.5,0,400,1,400);for(let x=-5;x<=5;x++)for(let z=-5;z<=5;z++){if(x===0)continue;w.add(`island-chunk-${x}:${z}:h`,x*16,5+rnd()*2,z*14,12,10+rnd()*4,11);if(rnd()>.5)w.add(`island-chunk-${x}:${z}:g`,x*16-6.2*Math.sign(x),2,z*14,.2,2,3,new T.MeshStandardMaterial({transparent:true,opacity:.4}));}};
{// (a) from many places, in all directions
 let saved=0,all=0;const w=world();street(w);const person=w.add('friend',0,1,3,1,2,1),b=w.start();
 for(let k=0;k<14;k++){w.camera.position.set((k%3-1)*3,1.6+k%4,-60+k*9);w.camera.rotation.set(-.05,k*1.7,0,'YXZ');person.position.copy(w.camera.position).add(new T.Vector3(0,0,-2).applyEuler(w.camera.rotation));person.updateMatrixWorld();
  w.go(12);assert.equal(b.hidden.length,0,'not before it has stood still for .6 s');w.go(4+6);assert.equal(w.log.drawn.length>=2&&b.hidden.length,0,'one answer is not enough');w.go(20);
  assert.equal(w.wrong(b),0,'place '+k+': a hidden piece has a point in the picture');const pieces=w.scene.children.filter(o=>B.isPiece(o));assert.ok(b.hidden.every(m=>B.solid(m)));assert.equal(w.log.drawn.length,pieces.length+1-b.hidden.length);assert.ok(w.log.drawn.includes(person));assert.equal(w.log.shadow,pieces.length,'the shadow pass sees every piece');saved+=b.hidden.length;all+=b.stats.asked;}
 assert.ok(saved>all*.5,`a street hides a good part of what is in front of the lens: ${saved} of ${all}`);assert.ok(w.log.questionScenes.every(l=>l.every(n=>n.startsWith('island-chunk-'))),'only pieces in the question');assert.ok(!w.log.questionScenes.flat().some(n=>n.endsWith(':g')),'no glass');
 console.log(`PASS 14 places in a street: ${saved} of ${all} pieces in front of the lens are not drawn, none of them has a point in the picture`);}
{// (b) back in the same picture; and once seen, always drawn
 const w=world();street(w);const b=w.start(),settle=()=>{w.go(45);assert.ok(b.hidden.length>5,'hides again');},full=why=>{assert.equal(b.hidden.length,0,why);assert.equal(w.log.drawn.length,w.scene.children.filter(o=>o.isMesh&&o.visible).length,why+': the same picture has all of them');};
 w.camera.position.set(0,1.7,20);w.camera.rotation.set(0,1.1,0);/* at the houses beside the street */settle();w.camera.position.x+=.01;w.go();full('a step');settle();w.camera.rotation.y+=.0002;w.go();full('a turn');settle();w.camera.fov=39;w.camera.updateProjectionMatrix();w.go();full('the lens');settle();
 w.own.busy=true;w.go();full('busy');w.go(30);full('still busy');w.own.busy=false;settle();
 const seen=w.scene.children.filter(o=>B.isPiece(o)&&B.solid(o)&&w.log.drawn.includes(o)&&o.name!=='island-chunk-ground').sort((a,c)=>a.position.distanceTo(w.camera.position)-c.position.distanceTo(w.camera.position));
 seen[0].visible=false;w.go();full('a house in front goes');seen[0].visible=true;w.go();settle();assert.equal(w.wrong(b),0);
 seen[0].material.transparent=true;seen[0].material.opacity=.3;w.go();full('a house in front is seen through');settle();seen[0].material.transparent=false;seen[0].material.opacity=1;w.camera.position.x+=.01;/* it hides others again only after a new question */w.go();settle();
 seen[0].geometry=seen[0].geometry.clone();w.go();full('a piece came again');settle();
 // a leaf sways: a house in front shrinks a little for one question, without anybody saying so: what shows then is drawn from then on
 const n=b.hidden.length,g=seen[0].geometry,box=g.boundingBox.clone();g.boundingBox.set(new T.Vector3(-1,-5,-1),new T.Vector3(1,5,1));w.go(60);assert.ok(b.hidden.length<n,'the next question sees it');const less=b.hidden.length;g.boundingBox.copy(box);w.go(120);assert.equal(b.hidden.length,less,'once seen, always drawn');
 w.camera.position.x+=.01;w.go();settle();assert.equal(b.hidden.length,n);console.log('PASS every change brings all pieces back in the same picture; once seen, always drawn');}
{// A single wall can hide every other piece. It still needs a periodic check.
 const w=world(),front=w.add('island-chunk-front',0,0,-6,5,5,1),back=w.add('island-chunk-back',0,0,-10,2,2,1),b=w.start();
 w.go(45);assert.deepEqual(b.hidden.map(m=>m.name),[back.name]);
 const box=front.geometry.boundingBox.clone();front.geometry.boundingBox.set(new T.Vector3(-.1,-.1,-.5),new T.Vector3(.1,.1,.5));
 w.go(65);assert.equal(b.hidden.length,0,'periodic recheck behind one occluder');
 front.geometry.boundingBox.copy(box);b.forget();w.go(45);assert.ok(b.hidden.includes(back));
 back.geometry=back.geometry.clone();w.go();assert.ok(w.log.drawn.includes(back),'replacement geometry has no previous visibility result');
 w.go(45);assert.ok(b.hidden.includes(back));front.material.depthWrite=false;w.go();assert.ok(w.log.drawn.includes(back),'a wall without depth cannot cover another piece');
 front.material.depthWrite=true;w.go(45);assert.ok(b.hidden.includes(back));w.scene.remove(front);w.go();assert.ok(w.log.drawn.includes(back),'the covering wall left the scene');
 b.dispose();console.log('PASS one occluder, replacement geometry, depth changes and removal');}
{// (c) other cameras, failures, the end
 const w=world();street(w);const b=w.start();w.camera.position.set(0,1.7,20);w.camera.rotation.set(0,1.1,0);w.go(45);assert.ok(b.hidden.length>5);const other=w.camera.clone();other.position.set(40,30,40);other.updateMatrixWorld();w.r.render(w.scene,other);assert.equal(w.log.drawn.length,w.scene.children.filter(o=>o.isMesh).length,'another camera sees everything');assert.ok(b.hidden.length>5);
 const kids=w.scene.children,flags=kids.map(o=>[o.visible,o.renderOrder,o.onAfterRender]);w.go(3);kids.forEach((o,i)=>assert.deepEqual([o.visible,o.renderOrder,o.onAfterRender],flags[i]));
 world.fail=true;const warn=console.warn;console.warn=()=>{};w.go(80);console.warn=warn;world.fail=false;assert.equal(w.scene.children,kids,'the scene has its list again');kids.forEach((o,i)=>assert.deepEqual([o.visible,o.renderOrder,o.onAfterRender],flags[i]));assert.ok(w.scene.matrixWorldAutoUpdate);assert.equal(b.hidden.length,0);assert.equal(w.log.drawn.length,kids.filter(o=>o.isMesh).length,'after a failure everything is drawn, for good');b.dispose();
 const v=world();street(v);const plainRender=v.r.render,sh=v.r.shadowMap.render,c=v.start();v.camera.position.set(0,1.7,20);v.camera.rotation.set(0,1.1,0);v.go(45);assert.ok(c.hidden.length>5);c.dispose();assert.equal(v.r.render,plainRender);assert.equal(v.r.shadowMap.render,sh);v.go();assert.equal(v.log.drawn.length,v.scene.children.filter(o=>o.isMesh).length);
 console.log('PASS other cameras see everything; a failure switches it off and leaves the scene as it was; dispose');}
{// (d)
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.match(town,/if\(lagOn\('behind'\)\)\{const t=window\.setTimeout\(\(\)=>\{void import\('@\/lib\/graphics\/behindHouses'\)/);assert.ok(!/from '@\/lib\/graphics\/behindHouses'/.test(town),'fetched only when it is asked for');
 const L=load('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>false,xsClassPage:()=>false}});assert.ok(L.LAG_DEFAULT_OFF.includes('behind')&&!L.lagOn('behind','')&&L.lagOn('behind','?lag_behind=1')&&!L.lagOn('behind','?lag_behind=1&lag=0'));console.log('PASS dark: &lag_behind=1');}
