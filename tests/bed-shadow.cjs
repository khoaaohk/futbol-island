// Beach beds (Dec 31 2026, owner: "the shadows make the chairs feel like they are floating"): on the sand the shadow starts AT the frame's foot.
// The sun's shadow lookup is moved along the ground's vertex normal by normalBias (islandShadows.ts, 2 texels: 0.146 m at 1536, 0.215 at 1024). The
// sand ribbon's normals point DOWN, so the lookup lies UNDER the sand: a frame or a pole that ends above it lets the light through and its shadow lies beside it.
// Run: node tests/bed-shadow.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('three');const load=require('./summit-harness.cjs').createLoader();
const G=load('lib/town/loungerGeo.ts'),B=load('lib/town/beachLoungers.ts'),C=load('lib/town/grounding.ts');
const SAND=-.105,ray=new T.Raycaster();
const shaded=(m,x,y,z,sunY)=>{ray.set(new T.Vector3(x,y,z),new T.Vector3(-288,sunY,198).normalize());return ray.intersectObject(m).length>0;};
const piece=(g,y)=>{const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.FrontSide/* three draws a front-sided thing's faces that look AWAY from the sun into the shadow map: the ones a ray toward the sun meets from outside */}));m.position.y=y;m.updateMatrixWorld();return m;};
for(const [name,w,S] of [['set',.8,B.SET_LOUNGER],['palm coast',.85,B.PALM_LOUNGER]]){
 const L=G.loungerPad(w,S.padH,S.padLen,S.padY),frame=piece(L.base.g,L.base.y);
 for(const sunY of [150,210])for(const nb of [.02,.146,.215,.3])for(const d of [.01,.05,.12])
  assert(shaded(frame,w/2+.02+d,SAND-nb,0,sunY),`${name}: light under the frame ${d} m from its side (sun ${sunY}, offset ${nb})`);
 const b=new T.Box3().setFromObject(frame);assert(Math.abs(b.max.y-(S.padY-S.padH/2+.065))<1e-3,'the frame shows what it showed');
 assert.equal(L.base.g.index.count/3<=108,true,'no more triangles than a soft box');}
for(const f of ['lib/town/world.ts','lib/town/coralCayWorld.ts']){const s=fs.readFileSync(f,'utf8');assert(!/cylinder\(\.055,2\.7,/.test(s)&&/cylinder\(\.055,2\.7\+FOOT_DEEP,'#9d805b',x,1\.35-FOOT_DEEP\/2,z\)/.test(s),f+': the umbrella pole goes as deep as the beds');}
// the soft shade round each frame: at most 30 triangles, all of them facing up, darkest at the wood and gone at its rim
const feet=B.bedFeet([{x:105,z:-227}]);assert.equal(feet.length,B.PALM_COAST_UMBRELLAS.length+2);assert(feet.some(f=>Math.abs(f.x-106.1)<1e-6&&Math.abs(f.z+228.2)<1e-6),'north beds lie toward the sea');
const src=fs.readFileSync('lib/town/grounding.ts','utf8');assert(/for\(const b of I\.beds\?\?\[\]\)push\(\{kind:'prop'/.test(src));
const f=feet[0],p=C.bedRing(f),d=C.contactDecal([{kind:'prop',x:f.x,z:f.z,hw:f.hw,hd:f.hd,path:p}],{y:()=>SAND,sun:[-.824,.566]});
assert(d.triangles<=30&&d.indices.length===d.triangles*3,`${d.triangles} triangles a bed`);
const V=i=>new T.Vector3().fromArray(d.positions,i*3);for(let i=0;i<d.indices.length;i+=3){const [a,b,c]=[0,1,2].map(k=>V(d.indices[i+k])),n=b.sub(a).cross(c.sub(a));assert(n.y>1e-6,'a flat, upward triangle');}
assert(d.colors[0]<.9&&d.colors[d.colors.length-3]===1);
console.log('bed-shadow ok',d.triangles,'triangles a bed');
