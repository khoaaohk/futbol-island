// Shadow flicker fix (Nov 28 2026, owner shot OURS-296: "when viewing from the top, shadows flicker", on the train, moving AND standing
// still). Cause: Town fitted the sun's shadow box (islandShadowFit.update) BEFORE trainRide.applyCamera placed the ride's camera, so on
// the train the box was fitted to the follow camera the ride then replaced. Part of the drawn view lay outside the box (no shadows),
// and every refit as that hidden camera drifted moved / resized the box: whole shadows blinked and every edge was re-cut, at rest too.
// Measured (tablet, South station, From above, train stopped): before, a refit moved the box ~8 m with the drawn camera still and
// changed 30-48k px (whole roof / lamp shadows); after, the shadow matrix is identical frame to frame (audit/SHADOW-FLICKER.md).
// This pins: 1. the fit runs after every camera writer, right before the one island render; 2. the old early call is gone;
// 3. a still camera gives a bit-identical shadow matrix across frames, and the box only moves in whole texels when the camera moves.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('three');
const root=path.join(__dirname,'..'),town=fs.readFileSync(path.join(root,'components/Town.tsx'),'utf8');
const fit=town.indexOf('if(!(learning&&venueById(learning)))islandShadowFit.update(camera);');
const render=town.indexOf('renderer.render(scene,camera);');
assert(fit>0,'Town fits the shadow box to the drawn view');
// TESTS-TRIAGE Dec 9 2026: warm hooks (lag_warmtrim 75d18ced8, lag_warmpace) and comments now sit between the fit and the render (~1500 chars): bound widened, and the span must hold no camera writer.
assert(render>fit&&render-fit<2400,'the fit sits right before the island render');
assert(!/applyCamera\(|zipline\.update\(|camera\.position\.(?:set|copy|lerp)\(|camera\.lookAt\(/.test(town.slice(fit,render)),'no camera writer between the fit and the render');
assert.equal(town.split('islandShadowFit.update(').length-1,1,'one fit per frame (the early one, before the ride camera, is gone)');
for(const writer of ['trainRide.applyCamera(','zipline.update(']){const at=town.indexOf(writer);if(at>0)assert(at<fit,`${writer} runs before the shadow fit`);}
const {createLoader,browser}=require('./summit-harness.cjs');browser();
const S=createLoader()('lib/graphics/islandShadows.ts');
const sun=new T.DirectionalLight();sun.shadow.mapSize.set(1024,1024);const f=S.createIslandShadowFit(sun,()=>0);
const cam=new T.PerspectiveCamera(40,1.29,1,2000);cam.position.set(149.5,44.1,223.2);cam.lookAt(140,1.5,215);
const snap=()=>{f.update(cam);sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun);return sun.shadow.matrix.elements.join(',');};
f.hold(true);const a=snap();for(let i=0;i<10;i++)assert.equal(snap(),a,'still camera: identical shadow matrix every frame');
const basis=S.sunBasis(),texel=2*f.half.x/1024;
const x0=sun.target.position.dot(basis.right);cam.position.x+=.37;cam.updateMatrixWorld();snap();
const k=(sun.target.position.dot(basis.right)-x0)/texel;assert(Math.abs(k-Math.round(k))<1e-4,'a moved camera moves the box in whole texels');
console.log('shadow-view-fit: ok');
