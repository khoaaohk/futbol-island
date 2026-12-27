// lag_rootrest (Dec 27 2026, lib/graphics/hiddenTransformGate.ts): the scene's root no longer says in every picture that it moved. Two equal scenes, one walked as three does it, one with the resting root: after each of 240 pictures
// of random changes (things that move by themselves, places written by hand that say so, groups hidden and shown, children taken off, added, hung under another thing) every visible thing stands in the same place, to the last bit;
// far fewer places are worked out; a place written by hand that does NOT say so is right again within EVERY pictures; dispose gives the scene back.
const fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),T=require('three'),assert=require('node:assert/strict'),ROOT=path.resolve(__dirname,'..');
const load=(file,map={},extra={})=>{const x={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(ROOT,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:x,exports:x.exports,require:id=>map[id]||require(id),URLSearchParams,...extra});return x.exports;};
const gateOf=q=>load('lib/graphics/hiddenTransformGate.ts',{'../lagSwitches':{lagOn:n=>new RegExp('[?&]lag_'+n+'=1').test(q)},'./staticTransforms':load('lib/graphics/staticTransforms.ts')});
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
/** One scene as the island is made: many still pieces straight under the scene, moving things with parts, things placed by hand, sleeping groups. */
function build(){const S=new T.Scene(),all=[],g=new T.BufferGeometry(),m=new T.MeshBasicMaterial(),mesh=()=>new T.Mesh(g,m);
 for(let i=0;i<300;i++){const o=mesh();o.position.set(i,1,-i);o.rotation.y=i*.1;o.matrixAutoUpdate=false;o.updateMatrix();S.add(o);all.push(o);}
 for(let i=0;i<40;i++){const o=new T.Group();o.position.set(i*3,0,5);S.add(o);all.push(o);let p=o;for(let k=0;k<4;k++){const c=k%2?mesh():new T.Group();c.position.y=.5+k*.1;if(k===3){c.matrixAutoUpdate=false;c.updateMatrix();}p.add(c);p=c;all.push(c);}}
 for(let i=0;i<20;i++){const o=mesh();o.matrixAutoUpdate=false;const k=mesh();k.position.x=2;o.add(k);S.add(o);all.push(o,k);}
 return{S,all};}
const A=build(),B=build(),plain=gateOf('?'),rested=gateOf('?lag_rootrest=1');
const ga=plain.createHiddenTransformGate(A.S),gb=rested.createHiddenTransformGate(B.S);
assert.equal(A.S.matrixAutoUpdate,true,'without the switch nothing changes');assert.equal(B.S.matrixAutoUpdate,false,'with it the root rests');
let n=0;const mul=T.Matrix4.prototype.multiplyMatrices;T.Matrix4.prototype.multiplyMatrices=function(a,b){n++;return mul.call(this,a,b);};
const M=new T.Matrix4();let na=0,nb=0;
const both=f=>{f(A);f(B);};
const same=(at)=>{for(let i=0;i<A.all.length;i++){const a=A.all[i],b=B.all[i];let shown=true;for(let q=a;q;q=q.parent)if(!q.visible)shown=false;if(!shown)continue;const x=a.matrixWorld.elements,y=b.matrixWorld.elements;for(let k=0;k<16;k++)assert.equal(y[k],x[k],`picture ${at}: thing ${i} stands elsewhere`);}};
for(let pic=0;pic<240;pic++){
 for(let k=0;k<6;k++){const i=300+Math.floor(rnd()*200),x=rnd()*50;both(W=>{const o=W.all[i];if(o.matrixAutoUpdate)o.position.x=x;});}
 {const i=500+2*Math.floor(rnd()*20),x=rnd()*9;both(W=>{const o=W.all[i];o.matrix.makeTranslation(x,1,2);o.matrixWorldNeedsUpdate=true;});}
 if(pic%5===0){const i=300+5*Math.floor(rnd()*40);both(W=>{W.all[i].visible=!W.all[i].visible;});}
 if(pic%7===0){const i=Math.floor(rnd()*300),x=rnd()*70;both(W=>{const o=W.all[i];o.position.x=x;o.updateMatrix();});}
 if(pic%11===0){const i=300+5*Math.floor(rnd()*40),j=300+5*Math.floor(rnd()*40);if(i!==j)both(W=>{const o=W.all[i],p=W.all[j];if(o.parent===W.S&&p.parent===W.S)p.add(o);else if(o.parent!==W.S)W.S.add(o);});}
 if(pic%13===0){const i=Math.floor(rnd()*300);both(W=>{const o=W.all[i];if(o.parent)o.removeFromParent();else W.S.add(o);});}
 n=0;A.S.updateMatrixWorld();na+=n;n=0;B.S.updateMatrixWorld();nb+=n;same(pic);}
assert.ok(nb<na*.62,`far fewer places are worked out (${nb} against ${na})`);
// someone writes a place by hand and does not say so: today right at once, now after at most EVERY pictures
{const i=510;both(W=>{W.all[i].matrix.makeTranslation(33,3,3);});A.S.updateMatrixWorld();assert.equal(A.all[i].matrixWorld.elements[12],33);let late=0;while(B.all[i].matrixWorld.elements[12]!==33&&late<=rested.EVERY){B.S.updateMatrixWorld();late++;}
 assert.ok(late<=rested.EVERY,'healed by the whole walk');same('after the net');}
// asked for by hand, everything is placed as ever
{const i=5;B.all[i].position.x=77;B.all[i].updateMatrix();B.S.updateMatrixWorld(true);assert.equal(B.all[i].parent?B.all[i].matrixWorld.elements[12]:77,77);}
gb.dispose();ga.dispose();assert.equal(B.S.matrixAutoUpdate,true,'dispose gives the root back');T.Matrix4.prototype.multiplyMatrices=mul;
console.log(`root-rest: ok (${Math.round(na/240)} places worked out a picture before, ${Math.round(nb/240)} now, in the toy scene; 240 pictures equal to the last bit)`);
