#!/usr/bin/env node
// first-draw (Dec 26 2026): lib/graphics/firstDraw.ts and its place in the load warm. The driver makes a pipeline at the FIRST DRAW of a program (20 to 130 ms, and the picture stands still for it); the
// stand-in draw makes it before control. It buys something only when it asks for exactly the pipeline of the real draw, so parts (1) and (2) run three's OWN code (WebGLState, WebGLBindingStates,
// WebGLAttributes, WebGLUniforms of the installed version) on a recording GL and compare what stands at the two draws.
// (1) the same pipeline: vertex layout, blending, masks, primitive, picture format; (2) each pipeline once, nothing left behind, samplers of different kinds apart; (3) turns: the first ones first, the driver is
// not asked while it works (by three's own compileAsync neither), its speed is learned; (4) the load warm: a program is handed over when it is finished, on the title in short turns and only in Safari, all at the tap, never after control, and an answer
// that stood behind our own draws is no slow driver; (5) no pacing for a program whose pipeline is made; (6) switch and wiring.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),url=require('node:url');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
let T;
function tsLoad(file,stubs={}){const code=ts.transpileModule(src(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
let ended=false;process.on('exit',c=>{if(!ended&&!c){console.log('FAIL: ended before the last test');process.exitCode=1;}});
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};

/** A GL that keeps the state a driver sorts its pipelines by and writes it down at every draw. */
function recorder(){
 const C={};let next=1;const S={vao:null,buf:null,prog:null,fb:null,blend:false,bf:'-',be:'-',mask:'1111',a2c:false};
 const attrs=v=>v.a,vaos0={a:{}};S.vao0=vaos0;const cur=()=>S.vao??vaos0;const draws=[],calls=[],bad=[];
 const consts={VERTEX_ARRAY_BINDING:0x85B5,ARRAY_BUFFER_BINDING:0x8894,ARRAY_BUFFER:0x8892,ELEMENT_ARRAY_BUFFER:0x8893,STATIC_DRAW:0x88E4,FLOAT:5126,HALF_FLOAT:5131,INT:5124,UNSIGNED_INT:5125,SHORT:5122,UNSIGNED_SHORT:5123,BYTE:5120,UNSIGNED_BYTE:5121,
  MAX_VERTEX_ATTRIBS:0x8869,BLEND:3042,CULL_FACE:2884,SAMPLE_ALPHA_TO_COVERAGE:32926,ACTIVE_UNIFORMS:0x8B86,VERSION:0x1F02,MAX_TEXTURE_IMAGE_UNITS:0x8872,FRAMEBUFFER:0x8D40,DRAW_FRAMEBUFFER:0x8CA9};
 const real={...consts,refuse:false,lost:false,
  getParameter(p){if(p===consts.VERTEX_ARRAY_BINDING)return S.vao;if(p===consts.ARRAY_BUFFER_BINDING)return S.buf;if(p===consts.MAX_VERTEX_ATTRIBS||p===consts.MAX_TEXTURE_IMAGE_UNITS)return 16;if(p===consts.VERSION)return 'WebGL 2.0';return new Int32Array(4);},
  createVertexArray:()=>({id:next++,a:{}}),bindVertexArray(v){S.vao=v;},deleteVertexArray(v){v.dead=true;if(S.vao===v)S.vao=null;},createBuffer:()=>({id:next++}),bindBuffer(t,b){if(t===consts.ARRAY_BUFFER)S.buf=b;},bufferData(t,d){if(t===consts.ARRAY_BUFFER&&S.buf)S.buf.size=typeof d==='number'?d:d.byteLength;},
  deleteBuffer(b){if(b)b.dead=true;},enableVertexAttribArray(i){(attrs(cur())[i]??={}).on=1;},disableVertexAttribArray(i){(attrs(cur())[i]??={}).on=0;},vertexAttribDivisor(i,d){(attrs(cur())[i]??={}).div=d;},
  vertexAttribPointer(i,n,t,norm,stride,off){Object.assign(attrs(cur())[i]??={},{p:[n,t,!!norm,stride,off,'f'].join(','),buf:S.buf});},vertexAttribIPointer(i,n,t,stride,off){Object.assign(attrs(cur())[i]??={},{p:[n,t,false,stride,off,'i'].join(','),buf:S.buf});},
  enable(c){if(c===consts.BLEND)S.blend=true;if(c===consts.SAMPLE_ALPHA_TO_COVERAGE)S.a2c=true;},disable(c){if(c===consts.BLEND)S.blend=false;if(c===consts.SAMPLE_ALPHA_TO_COVERAGE)S.a2c=false;},
  blendEquation(e){S.be=e+','+e;},blendEquationSeparate(a,b){S.be=a+','+b;},blendFunc(a,b){S.bf=[a,b,a,b].join(',');},blendFuncSeparate(a,b,c,d){S.bf=[a,b,c,d].join(',');},colorMask(r,g,b,a){S.mask=[r,g,b,a].map(Number).join('');},
  useProgram(p){S.prog=p;},uniform1iv(l,v){calls.push(['iv',l.name,[...v]]);(l.p.units??={})[l.name]=[...v];},uniform1i(l,v){(l.p.units??={})[l.name]=[v];},flush(){calls.push(['flush']);},isContextLost:()=>gl.lost===true,
  getProgramParameter:(p,q)=>q===consts.ACTIVE_UNIFORMS?p.uniforms.length:true,getActiveUniform:(p,i)=>p.uniforms[i],getUniformLocation:(p,name)=>({p,name:name.replace('[0]','')}),
  drawArraysInstanced(mode,first,count,inst){if(gl.refuse)throw new Error('refused');record(mode,count*inst,true);},drawElements(mode,count){record(mode,count,false);},drawArrays(mode,first,count){record(mode,count,false);},drawElementsInstanced(mode,count){record(mode,count,false);}};
 const record=(mode,n,stand)=>{const a=attrs(cur());for(const i in a)if(a[i].on&&!a[i].buf)throw new Error('no buffer');
  if(stand)for(const i in a)if(a[i].on){const [c,t,,stride,off]=a[i].p.split(',').map(Number),bytes={5126:4,5131:2,5124:4,5125:4,5122:2,5123:2,5120:1,5121:1}[t];if(!(off+(a[i].div?0:2)*stride+c*bytes<=a[i].buf.size))bad.push('the corners reach past the buffer');}
  draws.push({key:[Object.keys(a).filter(i=>a[i].on).sort((x,y)=>x-y).map(i=>i+':'+a[i].p+'/'+(a[i].div||0)).join(' '),S.blend?S.bf+';'+S.be:'-',S.mask,S.a2c,mode>=4?'tri':mode>=1?'line':'point',S.fb??'canvas'].join(' | '),prog:S.prog,stand,n,units:{...(S.prog?.units??{})}});};
 const gl=new Proxy(real,{get:(o,k)=>k in o?o[k]:typeof k==='string'&&/^[A-Z][A-Z0-9_]*$/.test(k)?(C[k]??=0x10000+Object.keys(C).length):()=>{},set:(o,k,v)=>{o[k]=v;return true;}});
 return {gl,S,draws,calls,bad};
}

(async()=>{
 T=req('three');const src3=n=>import(url.pathToFileURL(path.join(base,'node_modules/three/src/renderers/webgl/'+n+'.js')).href);
 const [{WebGLState},{WebGLBindingStates},{WebGLAttributes},{WebGLUniforms}]=await Promise.all(['WebGLState','WebGLBindingStates','WebGLAttributes','WebGLUniforms'].map(src3));
 let nbDrawn=[];const pxClass=tsLoad('lib/graphics/pxClass.ts'),L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':pxClass});
 const FD=tsLoad('lib/graphics/firstDraw.ts',{'./noBlockPrograms':{noBlockFor:()=>({drawn:p=>nbDrawn.push(p)})},'../lagSwitches':L,'../rootViewState':tsLoad('lib/rootViewState.ts',{react:{}})});

 const LOC={position:0,normal:1,uv:2,color:3,instanceMatrix:4,instanceColor:8,skinIndex:9,skinWeight:10,aDrift:11};
 /** three's own state, attributes and bindings over the recording GL. */
 function stage(){
  const R=recorder(),state=new WebGLState(R.gl,{has:()=>true,get:()=>null}),attributes=new WebGLAttributes(R.gl),bind=new WebGLBindingStates(R.gl,attributes);let clock=0,rt=null,ids=0;
  const renderer={state,getContext:()=>R.gl,getRenderTarget:()=>rt,setRenderTarget(t){rt=t;R.S.fb=t?`${t.width===4||t.shadow?'shadow':'other'} ${t.texture.format} ${t.texture.type} d${+t.depthBuffer} s${+t.stencilBuffer} x${t.samples}`:null;},initRenderTarget(t){(renderer.inits??=[]).push(t);}};
  const program=(names,uniforms=[])=>{const g={uniforms},atts={};let first=true,uni;for(const n of names)atts[n]={type:0,location:LOC[n],locationSize:n==='instanceMatrix'?4:1};
   return {id:ids++,program:g,names,getAttributes:()=>atts,getUniforms(){if(first){first=false;uni=new WebGLUniforms(R.gl,g);}return uni;}};};
  /** WebGLRenderer.renderBufferDirect, the part that a pipeline depends on. */
  const real=(o,m,p,index=o.geometry.index)=>{for(const n in o.geometry.attributes){const a=o.geometry.attributes[n];attributes.update(a,R.gl.ARRAY_BUFFER);}if(o.instanceMatrix)attributes.update(o.instanceMatrix,R.gl.ARRAY_BUFFER);if(o.instanceColor)attributes.update(o.instanceColor,R.gl.ARRAY_BUFFER);
   state.setMaterial(m,false);state.useProgram(p.program);bind.setup(o,m,p,o.geometry,index);const mode=o.isPoints?0:o.isLineSegments||m.wireframe?1:o.isLine?3:4;R.gl.drawElements(mode,6);return R.draws.at(-1).key;};
  const shadowMap=()=>{const t=new T.WebGLRenderTarget(1024,1024,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,format:T.RGBAFormat});t.shadow=true;return t;};/* WebGLShadowMap.render */
  return {...R,renderer,program,real,bind,state,shadowMap,now:()=>clock,tick:ms=>{clock+=ms;},fd:FD.createFirstDraw(renderer,{now:()=>clock,title:true})};
 }
 const box=()=>new T.BoxGeometry(1,1,1),mesh=(m,g=box())=>new T.Mesh(g,m);
 const packed=()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Uint16Array(12),4,true));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(12),4,true));g.setAttribute('uv',new T.Float16BufferAttribute(new Uint16Array(6),2));g.setAttribute('color',new T.BufferAttribute(new Uint8Array(12),4,true));return g;};
 const woven=()=>{const g=new T.BufferGeometry(),d=new T.InterleavedBuffer(new Float32Array(24),8);g.setAttribute('position',new T.InterleavedBufferAttribute(d,3,0));g.setAttribute('normal',new T.InterleavedBufferAttribute(d,3,3));g.setAttribute('uv',new T.InterleavedBufferAttribute(d,2,6));return g;};
 const many=(g,m,colour)=>{const i=new T.InstancedMesh(g,m,2);if(colour)i.setColorAt(0,new T.Color(1,1,1));return i;};
 const drift=()=>{const g=new T.InstancedBufferGeometry();g.copy(box());g.setAttribute('aDrift',new T.InstancedBufferAttribute(new Float32Array(8),4));const d=new T.InstancedInterleavedBuffer(new Float32Array(16),4,2);g.setAttribute('color',new T.InterleavedBufferAttribute(d,3,1));return g;};
 const bones=()=>{const g=box(),n=g.attributes.position.count;g.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(n*4),4));g.setAttribute('skinWeight',new T.BufferAttribute(new Float32Array(n*4),4));return g;};
 const whole=()=>{const g=bones();g.attributes.skinIndex.gpuType=T.IntType;g.setAttribute('skinWeight',new T.BufferAttribute(new Uint32Array(g.attributes.position.count*4),4));return g;};
 const ALL=Object.keys(LOC),B=T.MeshBasicMaterial;
 const kinds={
  'plain':[mesh(new B()),ALL],'packed numbers':[mesh(new B(),packed()),ALL],'interleaved':[mesh(new B(),woven()),ALL],'only what the program reads':[mesh(new B()),['position']],
  'people in rows (instanced, colours)':[many(box(),new B(),true),ALL],'instanced, no colours':[many(box(),new B(),false),ALL],'instanced attributes':[mesh(new B(),drift()),ALL],'bones':[mesh(new B(),bones()),ALL],'whole numbers':[mesh(new B(),whole()),ALL],
  'see-through':[mesh(new B({transparent:true})),ALL],'adding light':[mesh(new B({transparent:true,blending:T.AdditiveBlending})),ALL],'own blending':[mesh(new B({transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcColorFactor,blendEquation:T.MaxEquation})),ALL],
  'premultiplied':[mesh(new B({transparent:true,premultipliedAlpha:true})),ALL],'no colour (occluder)':[mesh(new B({colorWrite:false})),ALL],'alpha to coverage':[mesh(new B({alphaToCoverage:true})),ALL],'both sides':[mesh(new B({side:T.DoubleSide})),ALL],
  'lines':[new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),new T.LineBasicMaterial()),ALL],'line strip':[new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),new T.LineBasicMaterial({transparent:true})),ALL],
  'points':[new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),new T.PointsMaterial({transparent:true,depthWrite:false})),ALL],'wireframe':[mesh(new B({wireframe:true})),ALL]};

 for(const [name,[o,names]] of Object.entries(kinds))ok('(1) the pipeline of the real draw: '+name,()=>{
  const s=stage(),p=s.program(names);assert.equal(s.fd.offer(p,o,o.material,false,true),true);assert.equal(s.fd.step(),1);const stand=s.draws.at(-1);assert.equal(stand.stand,true);assert.equal(stand.prog,p.program);
  assert.equal(stand.key,s.real(o,o.material,p));assert.equal(stand.n,3,'three corners');assert.deepEqual(s.bad,[]);});
 ok('(1) shadows: the pipeline of the real shadow pass (the picture format of the shadow map), and the canvas for everything else',()=>{
  const s=stage(),dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});for(const o of [mesh(dm,packed()),many(box(),dm,true,true)]){const p=s.program(['position','uv','instanceMatrix','instanceColor']);
   s.fd.offer(p,o,dm,true,true);assert.equal(s.fd.step(),1);const k=s.draws.at(-1).key;assert.match(k,/shadow/);s.renderer.setRenderTarget(s.shadowMap());assert.equal(k,s.real(o,dm,p));s.renderer.setRenderTarget(null);}
  assert.equal(s.renderer.inits.length,1,'its target is made when the first one is offered, once');
  const p=s.program(ALL),o=mesh(new B());s.fd.offer(p,o,o.material,false,true);s.fd.step();assert.match(s.draws.at(-1).key,/canvas$/);});
 ok('(2) numbers of an unknown kind (freed after their upload): no stand-in, its first real draw makes it',()=>{const s=stage(),o=mesh(new B());o.geometry.attributes.normal.array=null;assert.equal(s.fd.offer(s.program(ALL),o,o.material,false,true),false);assert.equal(s.fd.left,0);});
 ok('(2) each pipeline once: the same object kind again is nothing new; other corners, blending or program are',()=>{
  const s=stage(),p=s.program(ALL),a=mesh(new B()),b=mesh(new B()),c=mesh(new B(),packed()),d=mesh(new B({transparent:true}));assert.deepEqual([a,b,c,d].map(o=>s.fd.offer(p,o,o.material,false,true)),[true,false,true,true]);
  assert.equal(s.fd.offer(s.program(ALL),a,a.material,false,true),true);assert.equal(s.fd.step(Infinity),4);assert.equal(s.fd.left,0);assert.equal(s.fd.offer(p,a,a.material,false,true),false,'made is made');assert.equal(new Set(s.draws.map(x=>x.key+x.prog.id)).size>=3,true);assert.equal(s.fd.made,4);});
 ok('(2) nothing is left behind: corners, buffer, target, and three goes on with the state it remembers',()=>{
  const s=stage(),a=mesh(new B()),pa=s.program(ALL);const before=s.real(a,a.material,pa),vao=s.S.vao,buf=s.S.buf,t=new T.WebGLRenderTarget(8,8);s.renderer.setRenderTarget(t);
  const o=many(packed(),new B({transparent:true,blending:T.AdditiveBlending,colorWrite:false}),true),p=s.program(ALL);s.fd.offer(p,o,o.material,false,true);const dm=new T.MeshDepthMaterial();s.fd.offer(s.program(['position']),mesh(dm),dm,true,true);
  assert.equal(s.S.vao,vao);assert.equal(s.S.buf,buf);assert.equal(s.fd.step(Infinity),2);assert.equal(s.S.vao,vao);assert.equal(s.S.buf,buf);assert.equal(s.renderer.getRenderTarget(),t);s.renderer.setRenderTarget(null);
  assert.equal(s.real(a,a.material,pa),before,'the next real draw stands as it did');});
 ok('(2) its buffer of zeros is not taken for the next attribute (geometryCopies.ts notes every bufferData until three calls the attribute back)',()=>{
  const s=stage(),o=mesh(new B()),P=T.BufferAttribute.prototype,was=P.onUploadCallback;let open=0;const bd=s.gl.bufferData;s.gl.bufferData=(...a)=>{open++;return bd(...a);};P.onUploadCallback=function(){assert.ok(this.itemSize!==3);open--;};
  try{s.fd.offer(s.program(ALL),o,o.material,false,true);s.fd.offer(s.program(['position']),o,o.material,false,true);assert.equal(open,0);}finally{P.onUploadCallback=was;}});
 ok('(2) samplers of different kinds never share a unit (the draw would be refused); a unit that three has set stays',()=>{
  const u=(name,type,size=1)=>({name:size>1?name+'[0]':name,type,size}),list=[u('map',0x8B5E),u('boneTexture',0x8B5E),u('morphTargetsTexture',0x8DC1),u('sky',0x8B60),u('shadowMap',0x8B5E,2),u('layers',0x8DC1,2),u('opacity',0x1406)];
  const s=stage(),o=mesh(new B()),p=s.program(ALL,list);s.fd.offer(p,o,o.material,false,true);s.fd.step();const units=s.draws.at(-1).units,at=n=>units[n]??[0],kind={map:'2d',boneTexture:'2d',shadowMap:'2d',morphTargetsTexture:'array',layers:'array',sky:'cube'},by={};
  for(const n in kind)for(const x of at(n)){assert.ok((by[x]??=kind[n])===kind[n],`unit ${x}: ${by[x]} and ${kind[n]}`);}assert.deepEqual(units.layers.length,2);
  const q=s.program(ALL,[u('morphTargetsTexture',0x8DC1),u('map',0x8B5E)]);q.getUniforms().map.morphTargetsTexture.setValue(s.gl,{isTexture:true},{allocateTextureUnit:()=>5,setTexture2DArray(){}});s.fd.offer(q,o,o.material,false,true);s.fd.step();assert.deepEqual(q.program.units.morphTargetsTexture,[5]);});
 ok('(2) a refused draw or a lost picture stops nothing; after dispose nothing happens',()=>{
  const s=stage(),o=mesh(new B()),o2=mesh(new B({transparent:true})),p=s.program(ALL);s.fd.offer(p,o,o.material,false,true);s.gl.refuse=true;const vao=s.S.vao,t=s.renderer.getRenderTarget();assert.equal(s.fd.step(),0);assert.equal(s.S.vao,vao);assert.equal(s.renderer.getRenderTarget(),t);s.gl.refuse=false;s.fd.offer(p,o2,o2.material,false,true);s.gl.lost=true;assert.equal(s.fd.step(),0);assert.equal(s.fd.left,1);
  s.gl.lost=false;assert.equal(s.fd.step(),1);s.fd.dispose();assert.equal(s.fd.offer(s.program(ALL),o,o.material,false,true),false);assert.equal(s.fd.step(),0);});

 ok('(3) turns: what is surely drawn first comes first, the others only when the driver has nothing else to do; one that turns out to be sure moves up',()=>{
  const s=stage(),o=mesh(new B()),P=[0,1,2,3].map(()=>s.program(ALL));P.forEach((p,i)=>s.fd.offer(p,o,o.material,false,i>1));const who=()=>P.findIndex(p=>p.program===s.draws.at(-1).prog);
  assert.equal(s.fd.offer(P[1],o,o.material,false,true),false,'it waits already');assert.equal(s.fd.left,4);assert.equal(s.fd.step(),1);assert.equal(who(),2);assert.equal(s.fd.step(Infinity),2);assert.equal(who(),1);assert.equal(s.fd.step(Infinity),0);assert.equal(s.fd.step(1,true),1);assert.equal(who(),0);});
 ok('(3) turns: one at a time in the order they came, or all that wait',()=>{
  const s=stage(),o=mesh(new B()),P=[0,1,2,3].map(()=>s.program(ALL));for(const p of P)s.fd.offer(p,o,o.material,false,true);const who=()=>s.draws.map(d=>P.findIndex(p=>p.program===d.prog));
  assert.equal(s.fd.left,4);assert.equal(s.fd.step(),1);assert.deepEqual(who(),[0]);assert.equal(s.fd.step(Infinity),3);assert.deepEqual(who(),[0,1,2,3]);assert.equal(s.fd.step(Infinity),0);assert.equal(s.fd.left,0);});
 ok('(3) turns: about so many ms of the driver, by the kind of program and the speed of the device, one at least',()=>{
  const s=stage(),std=mesh(new T.MeshStandardMaterial()),basic=mesh(new B()),bean=mesh(new T.MeshStandardMaterial({name:'bean-body'})),shade=mesh(new T.MeshDepthMaterial({name:'bean-depth'})),add=(...l)=>{for(const o of l)s.fd.offer(s.program(ALL),o,o.material,false,true);},C=o=>FD.pipeCost(o.material);
  assert.ok(C(bean)>2*C(std)&&C(std)>2*C(basic)&&C(shade)===C(basic));add(bean,bean);assert.equal(s.fd.step(1),1,'one at least');s.tick(1e4);assert.equal(s.fd.step(0),1);s.tick(1e4);
  add(std,std,std,std);assert.equal(s.fd.step(90),Math.ceil(90/(C(std)*FD.FD_FACTOR)));s.tick(1e4);s.fd.step(Infinity);s.tick(1e4);add(...Array(9).fill(basic));assert.equal(s.fd.step(90),Math.ceil(90/(C(basic)*FD.FD_FACTOR)));});
 ok('(3) the driver is not asked while it works, by nobody, and how fast it is is learned from its first answer after them',()=>{
  const s=stage(),o=mesh(new B()),add=()=>s.fd.offer(s.program(ALL),o,o.material,false,true),c=FD.pipeCost(o.material);assert.equal(s.fd.busy(),false);assert.equal(s.renderer.__busy(),false);add();add();s.fd.step(Infinity);assert.equal(s.calls.at(-1)[0],'flush','handed over at once');assert.equal(s.fd.busy(),true);assert.equal(s.renderer.__busy(),true);
  s.tick(2*c*FD.FD_FACTOR-1);assert.equal(s.fd.busy(),true);add();s.fd.step();s.tick(2);assert.equal(s.fd.busy(),true,'one more came');s.tick(c*FD.FD_FACTOR);assert.equal(s.fd.busy(),false);
  assert.equal(s.fd.answered(s.now(),20),true,'it stood behind them');assert.equal(s.fd.factor,(s.now()+20)/(3*c));s.tick(20);assert.equal(s.fd.answered(s.now(),40),false,'no draw of ours since: that is the driver itself');
  const f=s.fd.factor;add();s.fd.step();s.tick(c*f+1);assert.equal(s.fd.answered(s.now(),1),false);assert.ok(s.fd.factor<f,'no wait: it may be faster');add();s.fd.step();assert.equal(s.fd.answered(s.now(),1e4),true);assert.equal(s.fd.factor,FD.FD_FACTOR_MAX);for(let i=0;i<20;i++){add();s.fd.step();s.fd.answered(s.now(),0);}assert.equal(s.fd.factor,1);
  add();s.fd.step();assert.equal(s.renderer.__busy(),true);s.fd.dispose();assert.ok(!s.renderer.__busy?.(),'the card goes');});
 const compiles=[];
 ok('(3) compileAsync on a Three renderer waits for first draws, keeps the shadow wrapper, and survives disposal',()=>{
  const {installSafeCompileAsync}=tsLoad('lib/graphics/safeCompileAsync.ts'),{installShadowKernel}=tsLoad('lib/graphics/shadowKernel.ts');
  const {gl}=recorder(),canvas={width:16,height:16,addEventListener(){},removeEventListener(){}};
  gl.getContextAttributes=()=>({alpha:false});gl.getExtension=()=>null;gl.getShaderPrecisionFormat=()=>({precision:23});
  const r=new T.WebGLRenderer({canvas,context:gl}),native=r.compileAsync;
  assert.ok(Object.hasOwn(r,'compileAsync'),'r169 installs its own method on the instance');
  installSafeCompileAsync(r);assert.notEqual(r.compileAsync,native);
  assert.ok(installShadowKernel(r,4));const wrapped=r.compileAsync;
  installSafeCompileAsync(r);assert.equal(r.compileAsync,wrapped,'Town reuses the title renderer');
  const real=globalThis.setTimeout,todo=[];globalThis.setTimeout=(fn,ms)=>{assert.equal(ms,10);todo.push(fn);return 0;};
  try{const run=({busy,parallel=true,dispose,empty=false}={})=>{
    const scene=new T.Scene(),camera=new T.Camera(),target=new T.Scene(),m=new B();let asked=0;
    r.__busy=busy;r.extensions.get=()=>parallel?{}:null;
    r.compile=(...args)=>{assert.deepEqual(args,[scene,camera,target]);return new Set(empty?[]:[m]);};
    r.properties.get(m).currentProgram={isReady:()=>++asked>=2};
    compiles.push(r.compileAsync(scene,camera,target).then(result=>assert.equal(result,scene)));
    if(dispose==='material')r.properties.remove(m);
    if(dispose==='renderer')r.properties.dispose();
    const seen=[asked];while(todo.length&&seen.length<500){todo.shift()();seen.push(asked);}
    assert.equal(todo.length,0);return seen;
   };
   assert.deepEqual(run(),[1,2]);assert.deepEqual(run({parallel:false}),[0,1,2]);
   assert.deepEqual(run({busy:()=>true,empty:true}),[0],'no status queries to defer');
   let k=0;assert.deepEqual(run({busy:()=>k++<5}),[0,0,0,0,0,1,2]);
   const never=run({busy:()=>true});assert.equal(never.indexOf(1),100);assert.equal(never.at(-1),2);
   for(const dispose of ['material','renderer'])assert.deepEqual(run({dispose}),[1,1]);
  }finally{globalThis.setTimeout=real;}});
 await Promise.all(compiles);
 ok('(3) both island renderer paths guard compileAsync before the shadow kernel can capture it',()=>{
  assert.match(src('lib/town/islandWarm.ts'),/function configureIslandRenderer\(r:T\.WebGLRenderer\)\{[^}]*installSafeCompileAsync\(r\);[^}]*applyGfxDevSwitches\(r\)/);
  assert.match(src('components/Town.tsx'),/renderer=warm\?\.renderer\?\?new T\.WebGLRenderer\([^]*?installSafeCompileAsync\(renderer\);[^]*?applyGfxDevSwitches\(renderer\)/);
 });
 ok('(5) the no-block gate hears of each one: nothing of it waits for a turn in play',()=>{nbDrawn=[];const s=stage(),o=mesh(new B()),p=s.program(ALL);s.fd.offer(p,o,o.material,false,true);assert.deepEqual(nbDrawn,[]);s.fd.step();assert.deepEqual(nbDrawn,[p]);});

 // ---- (4) the load warm
 /** the no-block gate behind the card, as the load warm asks it */
 let up=false;const card={behind:()=>up};
 const WQ=tsLoad('lib/graphics/warmQueue.ts'),CF=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':{essentialDraw:()=>false,noBlockFor:()=>null,essMode:()=>0,nbObjLabel:()=>'-'}});
 const LW=tsLoad('lib/graphics/loadWarm.ts',{'./primeOrder':{poIssueBlocked:()=>false,poTierAOnly:()=>false},'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),
  './load2':tsLoad('lib/graphics/load2.ts'),'./warmQueue':WQ,'../loadBeacon':{beacon(){}},'../lagSwitches':L,'./noBlockPrograms':{nbMarkReady(){},essentialDraw:()=>false,noBlockFor:()=>card},'./coldFreeze':CF,'./warmTrim':tsLoad('lib/graphics/warmTrim.ts')});
 /** A driver with ONE queue, as Safari's: a program is finished `latency` after it was handed over, a stand-in draw keeps the queue busy for `drawMs`, and every answer waits until the queue is empty. */
 function warm({latency=60,drawMs=0,askMs=0,title=true,slow=0,first=true,trim}={}){
  let clock=0,queue=0;const programs=[],props=new WeakMap(),log=[],beacons=[],idle=[];
  const r={info:{programs},extensions:{has:()=>true},shadowMap:{enabled:true},rt:null,log,beacons,programs,getRenderTarget:()=>r.rt,setRenderTarget:t=>{r.rt=t;},properties:{get(m){let p=props.get(m);if(!p){p={};props.set(m,p);}return p;}},now:()=>clock,tick(ms){clock+=ms;},waited:0,
   compile(target,cam,scene){target.traverse(o=>{for(const m of o.material?[o.material].flat():[]){const key=m.uuid+'|'+(r.rt?'rt':'');let p=programs.find(x=>x.cacheKey===key);
    if(!p){const born=clock;p={name:m.name||m.type,cacheKey:key,isReady(){const w=Math.max(0,queue-clock)+slow;clock+=w;r.waited+=w;return clock-born>=(typeof latency==='function'?latency(p.name):latency);}};programs.push(p);}const mp=r.properties.get(m);(mp.programs??=new Map()).set(key,p);mp.currentProgram=p;}});}};
  r.lw=LW.createLoadWarm(r,{now:r.now,beacon:x=>beacons.push(x),parallel:true,idle:f=>idle.push(f),...(trim?{trim}:{})});
  const T0=[],fd={title,made:0,factor:1,get left(){return T0.length;},offer(p,o,m,shadow,sure){/* the names are a question too */const w=Math.max(0,queue-clock);clock+=w+askMs;r.waited+=w;log.push(['offer',p.name,o.name,shadow,sure,o.geometry,clock]);T0.push(p.name);return true;},busy:(t=clock)=>t<queue,
   step(ms=0,all=false){let k=0;while((!k||k*drawMs<ms)&&T0.length){log.push(['draw',T0.shift(),curMode]);queue=Math.max(queue,clock)+drawMs;k++;fd.made++;}log.push(['step',ms,curMode,all,k]);return k;},answered(at,ms){const b=ms>3&&drawMs>0&&fd.made>fd.told;fd.told=fd.made;return b;},told:0,dispose(){log.push(['dispose']);}};
  let curMode='-';/** something else in the driver's queue: uploads, draws */r.work=ms=>{queue=Math.max(queue,clock)+ms;};r.fd=fd;if(first)r.lw.first(()=>fd);r.go=(mode,n=1,ms=16)=>{for(let i=0;i<n;i++){r.tick(ms);curMode=mode;r.lw.tick(mode,ms);}};r.tap=()=>{curMode='tap';r.lw.tap();};r.drive=()=>{curMode='drive';r.lw.drive();};r.is=k=>log.filter(x=>x[0]===k);return r;}
 const thing=(name,o={})=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({name}));m.name=name;m.castShadow=!!o.cast;m.position.set(0,0,o.z??-10);m.updateMatrixWorld();return m;};
 const world=(...objs)=>{const s=new T.Scene();s.add(new T.HemisphereLight(),new T.DirectionalLight());for(const o of objs)s.add(o);s.updateMatrixWorld();return s;},cam=()=>{const c=new T.PerspectiveCamera(50,1,.1,1000);c.updateMatrixWorld();return c;},lights=()=>[new T.HemisphereLight()];
 ok('(4) a program is offered when it is finished, not before, with the object it will draw, and its shadow twin as a shadow',()=>{
  const r=warm();r.lw.watch(world(),cam(),lights());r.lw.add([thing('hut',{cast:true})],true);r.go('title',3);assert.equal(r.is('offer').length,0,'still being made');r.go('title',8);
  assert.deepEqual(r.is('offer').map(x=>[x[2],x[3]]).sort(),[['hut',false],['lw-depth',true]]);});
 ok('(4) on the title in turns of about 90 ms of the driver and 3 ms of the page, never while the driver works; only where the page and its picture do not share a process (Safari)',()=>{
  const r=warm({drawMs:40});r.lw.watch(world(),cam(),lights());r.lw.add([0,1,2,3,4].map(i=>thing('t'+i)),true);r.go('title',60);assert.equal(r.is('draw').length,5);assert.ok(r.is('step').every(x=>x[1]===90&&x[4]<=3));assert.equal(r.waited,0,'no question stood behind a draw');
  const q=warm({askMs:2,drawMs:40});q.lw.watch(world(),cam(),lights());q.lw.add([0,1,2,3,4].map(i=>thing('t'+i)),true);q.go('title',60);const at=q.is('offer').map(x=>x[6]);assert.equal(at.length,5);assert.ok(at.every((t,i)=>i<2||t-at[i-2]>=16),'two a turn: '+at);assert.equal(q.waited,0,'nor for a name');
  const c=warm({title:false});c.lw.watch(world(),cam(),lights());c.lw.add([0,1,2].map(i=>thing('t'+i)),true);c.go('title',60);assert.equal(c.is('offer').length,3);assert.equal(c.is('draw').length,0,'Chrome: the title keeps its picture');c.tap();c.go('load',30);assert.equal(c.is('draw').length,0,'nor in front of the textures that the card waits for');c.drive();assert.equal(c.is('draw').length,3,'all when the page begins to build the island');assert.ok(c.is('draw').every(x=>x[2]==='drive'));});
 ok('(4) from the tap on nothing, not even a name asked for, until the page builds the island: then all that are finished, seen so or not; in that time it asks nothing; the wait for the first picture asks at once',()=>{
  const r=warm({drawMs:40,latency:500,trim:'3'});r.lw.watch(world(thing('late')),cam(),lights());r.lw.add([0,1,2,3,4].map(i=>thing('t'+i)),true);r.go('title',3);r.tap();r.lw.add([thing('one-more')],true);for(let i=0;i<25;i++){r.go('title');r.go('load');}
  assert.equal(r.lw.stats.complete>=6,true);assert.equal(r.is('offer').length,0);assert.equal(r.is('draw').length,0);const seen=r.lw.stats.complete;r.lw.add([thing('unseen')],true);r.go('load',2);r.tick(440);r.lw.add([thing('unfinished')],true);r.go('load');assert.equal(r.lw.stats.complete,seen);r.tick(60);r.drive();assert.deepEqual(r.is('draw').map(x=>x[1]).sort(),['t0','t1','t2','t3','t4','one-more','unseen'].sort());
  r.go('load',5);assert.equal(r.waited,0);
  const h=warm({drawMs:40,title:false}),s=world(thing('a'));h.lw.watch(s,cam(),lights());h.lw.add([0,1,2,3,4].map(i=>thing('t'+i)),true);h.go('title',30);h.tap();h.drive();s.add(thing('b'));h.lw.hold(s,cam());h.go('load',4);assert.ok(h.waited>0);});
 ok('(4) only what is drawn first: the first picture and what the player meets at once; the rest of the island is made at its first real draw',()=>{
  const r=warm({trim:'3'});r.lw.watch(world(thing('hill',{z:300})),cam(),lights());r.lw.add([thing('near')],true);r.lw.add(['bean-body','train-glass','job-badges','manta-shadows-cay','manhole-rims'].map(n=>thing(n)),false);r.lw.add([thing('sea-swell')],false,true);r.go('title',90);assert.equal(r.lw.stats.complete,8);assert.deepEqual(r.is('offer').map(x=>[x[2],x[4]]).sort(),[['bean-body',true],['job-badges',true],['manhole-rims',false],['manta-shadows-cay',true],['near',true],['sea-swell',true],['train-glass',true]],'manhole-rims by its name in the table of the first minute (warmTrim.ts): likely, not sure');
  assert.ok(r.is('step').every(x=>x[3]===true),'on the title the likely ones too');const c=warm({title:false});c.lw.watch(world(),cam(),lights());c.lw.add([thing('near')],true);c.go('title',30);c.tap();c.drive();assert.deepEqual(c.is('step').map(x=>[x[2],x[3]]),[['drive',false]],'after the tap only the sure ones');});
 ok("(4) the sea creatures' kit: each of its programs is surely made, in whatever list it stands; its shadows on the bed are not",()=>{
  const KIT=['summit-whale-shark','open-sea-whale-north-sea','open-sea-humpback-main-south','swim-sea-core','humpback-blow','manta-shadows-cay','manta-surfacing-main-south','shark-bodies-causeway'];
  const q=warm({trim:'3'});q.lw.watch(world(),cam(),lights());q.lw.add([...KIT,'open-sea-whale-north-sea-seabed-shadow','summit-whale-shark-seabed-shadow'].map(n=>thing(n)),false);q.go('title',120);assert.deepEqual(q.is('offer').filter(x=>x[4]).map(x=>x[2]).sort(),[...KIT].sort());
  for(const [file,re] of [['lib/graphics/whaleShark.ts',/name\?\?'summit-whale-shark'/],['lib/graphics/cayMantas.ts',/name=`manta-(?:shadows|surfacing)-/],['lib/graphics/caySharks.ts',/`shark-bodies-/],['lib/graphics/seaCreaturesKit.ts',/core\.name='swim-sea-core'[^]*mesh\.name='humpback-blow'|mesh\.name='humpback-blow'[^]*core\.name='swim-sea-core'/],['lib/graphics/openSeaLife.ts',/open-sea-/]])assert.match(src(file),re,'the names are these: '+file);});
 ok("(4) the sea creatures' kit: the animals that are away as well (hidden, or far); a card never waits for them; nothing in play",()=>{
  const s=world(thing('a'),thing('hill',{z:300})),away=thing('open-sea-humpback-main-south',{z:400}),shark=thing('shark-bodies-causeway',{z:400});away.visible=shark.visible=false;s.add(away,shark);const wait=o=>{const r=warm({latency:200,trim:'3',...o});r.lw.watch(world(),cam(),lights());r.lw.add(Array.from({length:14},(_,i)=>thing('ground-'+i)),false,true);r.go('title',45);r.tap();let n=0;while(r.lw.hold(s,cam())&&n++<400)r.go('load');return {r,n};};
  const {r,n}=wait({}),plain=wait({first:false});assert.equal(n,plain.n,'no longer');assert.equal(r.lw.quick(),true);r.lw.pause(true);up=true;try{r.go('play',40,60);assert.deepEqual(r.is('draw').map(x=>x[1]).filter(n=>/^(?:open-sea|shark)/.test(n)).sort(),['open-sea-humpback-main-south','shark-bodies-causeway']);const c=wait({title:false}).r;c.lw.pause(true);c.go('play',40,60);assert.equal(c.is('draw').filter(x=>/^(?:open-sea|shark)/.test(x[1])).length,2,'in Chrome too');}finally{up=false;}
  const k=r.log.length;r.lw.pause(false);r.lw.add([thing('manta-shadows-later')],false);r.go('play',80);assert.deepEqual(r.log.slice(k).map(x=>x[0]),['dispose'],'nothing in play');assert.equal(r.beacons.filter(b=>/^fd:made \d+ \d+$/.test(b)).length,1,'told, once');});
 ok('(4) behind the card all that are ready, each turn, and the first picture with its own corners: a second object of a material that the title knew; nothing in play',()=>{
  const r=warm(),a=thing('a',{cast:true}),twin=thing('twin',{cast:true}),close=thing('close',{z:40,cast:true}),far=thing('behind',{z:300,cast:true});twin.material=close.material=far.material=a.material;const s=world(a,twin,close,far);r.lw.watch(s,cam(),lights());r.go('title',30);assert.equal(r.is('offer').length,0,'the title does not know the first picture');
  let n=0;while(r.lw.hold(s,cam())&&n++<200)r.go('load');const got=(o,shadow)=>r.is('offer').some(x=>x[3]===shadow&&x[4]===true&&x[5]===o.geometry);assert.ok(got(a,false)&&got(twin,false),'both, each with its corners');assert.ok(got(a,true)&&got(twin,true),'and their shadows');
  assert.ok(got(close,true)&&!got(close,false),'close behind the player: only its shadow falls into the picture');assert.ok(!got(far,true)&&!got(far,false));assert.equal(r.is('draw').length,r.is('offer').length,'made before control');
  const k=r.log.length;r.lw.add([thing('later')],false);r.go('play',80);assert.deepEqual(r.log.slice(k).map(x=>x[0]),['dispose'],'nothing in play');assert.equal(r.beacons.filter(b=>/^fd:made \d+ \d+$/.test(b)).length,1,'told, once');});
 ok('(4) what is finished between the wait and control is still made behind the card, long pictures or not, and nothing once the card goes',()=>{
  const r=warm({latency:300,trim:'3'}),a=thing('a'),s=world(a);r.lw.watch(s,cam(),lights());r.go('title',12);s.add(thing('bean-body',{z:500}));up=true;try{while(r.lw.hold(s,cam()))r.go('load');const n=r.is('draw').length;assert.ok(!r.is('draw').some(x=>x[1]==='bean-body'),'still being made');r.lw.pause(true);r.go('play',40,60);assert.deepEqual(r.is('draw').slice(n).map(x=>[x[1],x[2]]),[['bean-body','play']]);assert.equal(r.is('dispose').length,0);
   up=false;r.lw.pause(false);assert.equal(r.is('dispose').length,1);const k=r.log.length;r.lw.add([thing('later')],false);r.go('play',80);assert.equal(r.log.length,k);}finally{up=false;}});
 ok('(4) an answer that stood behind our own draws is no slow driver: the list goes on at full speed; a slow driver still counts',()=>{
  const run=o=>{const r=warm(o),s=world(...Array.from({length:30},(_,i)=>thing('m'+i)));r.lw.watch(s,cam(),null);r.lw.hold(s,cam());for(let i=0;i<30;i++){r.go('load');r.lw.hold(s,cam());}return r;};
  const a=run({drawMs:30});assert.ok(a.waited>30,'answers did wait: '+a.waited);assert.equal(a.lw.stats.slowPolls,0);const b=run({slow:6,first:false});assert.ok(b.lw.stats.slowPolls>0);});
 ok('(4) an answer that waited for the queue leaves the driver free: the rest of the round is asked at once (one question a round left finished programs unseen for seconds). Two slow answers end it',()=>{
  const run=(o,act)=>{const r=warm({trim:'3',first:false,...o});r.lw.watch(world(),cam(),null);r.lw.add(Array.from({length:12},(_,i)=>thing('m'+i)),true);r.go('title',4);assert.equal(r.lw.stats.complete,0);act?.(r);const p=r.lw.stats.polls;r.go('title');return {done:r.lw.stats.complete,asked:r.lw.stats.polls-p};};
  assert.deepEqual(run({latency:80},r=>{r.tick(60);r.work(150);}),{done:LW.LW_POLLS,asked:LW.LW_POLLS});assert.deepEqual(run({latency:80,slow:6},r=>r.tick(60)),{done:2,asked:2});assert.deepEqual(run({latency:80,slow:6,trim:undefined},r=>r.tick(60)),{done:1,asked:1},'without calm-start: as before');});
 ok('(4) a quick driver (12 programs, 60 ms each or less) stays one: the time of our own draws is not the time of a program',()=>{
  const run=o=>{const r=warm({trim:'3',...o});r.lw.watch(world(),cam(),null);r.lw.add(Array.from({length:14},(_,i)=>thing('m'+i)),true);r.go('title',1200);assert.equal(r.lw.stats.complete,14);return r;};
  const plain=run({first:false}),ours=run({drawMs:1000});assert.equal(ours.is('draw').length,14);assert.equal(plain.lw.quick(),true);assert.equal(ours.lw.quick(),true);assert.equal(run({latency:2500}).lw.quick(),false);});
 ok('(4) without a helper (switch off) the load warm is the one from before; dispose takes the helper along',()=>{
  const r=warm({first:false});r.lw.first(()=>null);r.lw.watch(world(thing('a')),cam(),null);r.go('load',20);assert.equal(r.log.length,0);assert.equal(r.lw.stats.complete,1);const q=warm();let asked=0;q.lw.first(()=>{asked++;return null;});assert.equal(asked,0,'one helper: the title made it, Town asks in vain');q.lw.dispose();assert.equal(q.is('dispose').length,1);});
 ok('(5) no-block: a program whose pipeline is made is not held back',()=>{const nb=src('lib/graphics/noBlockPrograms.ts');assert.match(nb,/drawn\(p\)\{const S=states\.get\(p as Prog\);if\(S\)\{S\.drawn=true;held\.delete\(S\);\}\}/);});
 ok('(6) not on a page that opens straight in the game: no title to make them on, and the card would wait for them',()=>{
  for(const q of ['?from=resume','?from=arcade','?from=shop&x=1','?panel=shop'])assert.equal(FD.straightIn(q),true,q);for(const q of ['','?x=1','?from=flyer','?party=AB12'])assert.equal(FD.straightIn(q),false,q);});
 ok('(6) switch: on, off with &lag_firstdraw=0, &lag_calm=0 or lag=0; both renderers get it; nothing else asks for a stand-in draw',()=>{
  assert.equal(L.lagOn('firstdraw',''),true);assert.equal(L.lagOn('firstdraw','?lag_firstdraw=0'),false);assert.equal(L.lagOn('firstdraw','?lag=0'),false);assert.match(src('lib/graphics/firstDraw.ts'),/lagOn\('calm'\)&&lagOn\('firstdraw'\)&&!straightIn\(\)\?createFirstDraw\(renderer\):null/);
  assert.match(src('lib/town/islandWarm.ts'),/lw=installLoadWarm\(renderer\);[^\n]*lw\?\.first\(firstDraws\(renderer\)\);/);assert.match(src('components/Town.tsx'),/const lwH=installLoadWarm\(renderer\);[^\n]*lwH\?\.first\(firstDraws\(renderer\)\);/);
  assert.match(src('lib/town/islandWarm.ts'),/phase='taken';bootMark\('warm:taken'\);lw\?\.drive\(\);[^\n]*lw=null;/,'when Town takes the warm island, before it builds its own part');});
})().then(()=>{ended=true;if(failed){console.log(failed+' FAILED');process.exit(1);}console.log('first-draw: all ok');}).catch(e=>{console.error(e);process.exit(1);});
