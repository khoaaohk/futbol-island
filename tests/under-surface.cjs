// The sea's surface from below and the colour of the water (lib/under/surface.ts, water.ts): nothing can stick through, it lies flat where the island's water line is drawn, it stays small, the shades of blue go from pale by the beach to dark far out.
// Run: node tests/under-surface.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),loaded=new Map(),at=p=>fs.existsSync(p+'.ts')?p+'.ts':p+'/index.ts';
function load(f){f=path.resolve(base,f);if(loaded.has(f))return loaded.get(f).exports;const m={exports:{}};loaded.set(f,m);vm.runInThisContext('(function(exports,module,require){'+ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText+'\n})',{filename:f})(m.exports,m,id=>id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):require(id));return m.exports;}
let bad=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){bad++;console.log('FAIL '+n+'\n  '+e.message);}};
const T=require('three'),S=load('lib/under/surface.ts'),W=load('lib/under/water.ts'),St=load('lib/under/stream.ts'),P=load('lib/under/seaPieces.ts'),lum=v=>v.x*.2+v.y*.7+v.z*.1;
ok('the swell only rises: never under the water line, crests over a metre, no jump from picture to picture',()=>{let lo=9,hi=0,step=0;for(let t=0;t<90;t+=.5)for(let x=-60;x<60;x+=7)for(let z=-60;z<60;z+=11){const h=S.swellHeight(x,z,t);lo=Math.min(lo,h);hi=Math.max(hi,h);step=Math.max(step,Math.abs(S.swellHeight(x,z,t+1/30)-h));}assert(lo>=0&&lo<.1,'low '+lo);assert(hi>1&&hi<2.4,'high '+hi);assert(step<.05,'step '+step);});
ok('flat while the water line runs over the glass, all there from .8 m on',()=>{for(const d of [-2,0,.1,.3])assert.equal(S.swellAt(d),0);assert.equal(S.swellAt(.8),1);let w=0;for(let d=0;d<2;d+=.01){const k=S.swellAt(d);assert(k>=w);w=k;}});
ok('the water behind the wreck must draw even when its unit sphere is far from the camera',()=>{
 const {essentialDraw}=load('lib/graphics/noBlockPrograms.ts');
 const sea=S.createSurface(W.waterUniforms(),3,true),scene=new T.Scene(),cam=new T.PerspectiveCamera(68,390/844,.12,700);
 scene.add(sea.group);scene.updateMatrixWorld();
 const sky=sea.group.getObjectByName('under-water');
 for(const z of [22.335,400]){
  cam.position.set(0,-.563,z);cam.updateMatrixWorld();
  assert(essentialDraw(sky,cam,scene),'the shader cancels camera translation at z='+z);
  assert(!essentialDraw(sky,cam,null),'no shadow pass exception');
 }
 sea.dispose();
});
ok('the ceiling: one draw, under 4,000 triangles, out to where the water has swallowed everything; not drawn while you look down',()=>{const U=W.waterUniforms(),s=S.createSurface(U,3),a=s.group.getObjectByName('under-ceiling');assert(a.geometry.index.count/3<4000,a.geometry.index.count/3+'');assert(S.NET.far>=W.SIGHT*.97);
 const c=new T.PerspectiveCamera(68,.5,.1,700),see=(y,up)=>{c.position.set(0,y,0);c.lookAt(1,y+up,0);c.updateMatrixWorld();s.frame(c.position,c,.03,true,W.NOON,10);return a.visible;};assert(see(-3,0)&&see(-3,1)&&see(-3,-.5));assert(!see(-3,-4));assert(!see(2,0));s.dispose();});
ok('shades of blue: paler by the beach, bluer over deep water, dark only deep down; the colour towards the shore is the lighter one',()=>{const U=W.waterUniforms();for(const h of W.HOURS){const m={from:h,to:h,k:1},see=(lens,floor)=>{W.setMood(U,lens,m,{shade:W.shadeOf(floor),more:0,x:1,z:0});return U.uAhead.value.clone();},q=[2,6,12,18,22].map(f=>lum(see(1.5,f)));for(let i=1;i<q.length;i++)assert(q[i]<q[i-1],h+' '+q);assert(lum(see(30,38))<q[4]*.6,h+' deep');
  W.setMood(U,1.5,m,{shade:3,more:2,x:1,z:0});assert(lum(U.uOutCol.value)<0,h+' out to sea is darker');W.setMood(U,-1,m,{shade:3,more:2,x:1,z:0});assert.equal(U.uOutCol.value.length(),0);}});
ok('seeing further: entering the sea still fetches few pieces, four at a time',()=>{const w=St.wanted(352,237,0,0,W.SIGHT,P.hasPiece,new Map(),new Set());assert(w.ask.length<=St.STREAM.lanes);let n=0;for(let j=-7;j<=6;j++)for(let i=-8;i<=12;i++)if(P.hasPiece(i,j)&&St.toPiece(i,j,352,237)<W.SIGHT+St.STREAM.round)n++;assert(n<=18,n+'');});
process.exit(bad?1:0);
