// node tests/town-wall-depth.cjs
// Run the patched facade fragment in linear light. Supply a neutral plaster tile, a pixel width
// and the world-space reflected ray in place of the graphics chip's texture, derivatives and camera.
const assert = require('node:assert/strict');
const T = require('three');
const {load} = require('./lib/ts-load.cjs');
const {run} = require('./glsl-eval.cjs');
const art = load('lib/town/wallArt.ts');
const light = load('lib/graphics/islandLighting.ts');
const {lightModeFor} = load('lib/graphics/sunsetLights.ts');
const sun = p => new T.Color(p.sun).multiplyScalar(p.direct).toArray();
const day = sun(light.ISLAND_DAY), sunset = sun(light.ISLAND_SUNSET), night = sun(light.ISLAND_NIGHT);

function facade(kind, material) {
  const s = {...T.ShaderLib[kind], uniforms:{}};
  art.patchWalls(material).onBeforeCompile(s);
  assert.deepEqual(Object.keys(s.uniforms).sort(), ['uHole','uHoleK','uShadeA','uShadeB','uShadeR','uWallGrain','uWallTile'],'the wall words, the see-through hole (holeShare) and the shade rules, nothing else');
  const body = s.fragmentShader.split('}else if(vWall.y>-5.){')[1].split('\n}\n#endif')[0];
  assert.doesNotMatch(body, /totalEmissiveRadiance\s*[-+*/]?=/, 'glass cannot turn on the lamps');
  assert.equal(body.match(/texture2D\(/g).length, 1, 'only the plaster reads the grain tile');
  return body;
}
const code = facade('standard', new T.MeshStandardMaterial());
assert.equal(facade('lambert', new T.MeshLambertMaterial()), code);
const fragment = code.replaceAll('reflectedLight.', '')
  .replaceAll('cameraPosition-vViewPosition*mat3(viewMatrix)', 'point')
  .replace('viewMatrix[1].xyz', 'vec3(0.,1.,0.)')
  .replace('reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix)', 'ray');
const {paint} = run(`
  vec3 paint(vec3 comicSun,vec2 vWall,vec3 directDiffuse,vec3 indirectDiffuse,
             vec3 point,vec3 ray,vec3 totalEmissiveRadiance) {
    vec2 wPop=vec2(1.);
    ${fragment}
    return directDiffuse+indirectDiffuse+totalEmissiveRadiance;
  }`, {uWallGrain:0, comicLit:1, geometryNormal:[0,0,1], vViewPosition:[0,0,12],
    fwidth:()=>.012, saturate:v=>Math.max(0,Math.min(v,1))}, {single:true});
const black=[0,0,0], white=[1,1,1];
const wall=(hour,height,e=9,sun=black,fill=white)=>paint(hour,[e,height],sun,fill,black,black,black);
const low=wall(sunset,1), high=wall(sunset,7);
assert(low[0] > high[0]*1.12 && low[2] < high[2], 'warm bounce low on the plaster');
assert.deepEqual(high,wall(night,7), 'no added warmth above the first two floors');
assert(wall(sunset,2)[0] > wall(night,2)[0]*1.08);
assert(wall(sunset,2)[0] < wall(night,2)[0]*1.14, 'bounded bounce');
const trim=art.PAINT_UV-art.WALL_UV;
assert(wall(sunset,trim,0,white,black)[0] > 1.05, 'sun-facing trim');
assert.deepEqual(wall(sunset,trim),white,'trim in shade');
for(const hour of [day,sunset,night]) {
  const ledge=wall(hour,3,0), open=wall(hour,3);
  assert(ledge[0] < open[0]*.56 && ledge[2] > open[2]*.6, 'cool contact below a ledge');
  assert.deepEqual(wall(hour,3,0,white),ledge,'ledge cuts direct sun only once');
  assert(wall(hour,0)[0]<wall(hour,2)[0],'the wall is still grounded');
}

for(const mode of ['day','sunset']) assert.equal(lightModeFor(mode,false),'day');
const west = new T.Vector3(-288,0,198).normalize().toArray(), east=west.map(c=>-c);
const glass=(hour,x,ray=west,t=.4,lamp=black)=>paint(hour,[0,art.GLASS_UV-art.WALL_UV+t],black,black,[x,4-t,0],ray,lamp);
const row=Array.from({length:16},(_,i)=>glass(sunset,i*2)[0]);
assert(Math.max(...row)-Math.min(...row)>.32, 'a row of windows has distinct reflections');
assert(row.every((red,i)=>red>glass(sunset,i*2,east)[0]), 'more orange toward the sunset');
assert(glass(day,0)[2]>glass(day,0)[0] && glass(sunset,0)[2]<glass(sunset,0)[0]);
assert(glass(sunset,0,west,1.4)[0]<row[0]*.6,'dark room at the sill');
const lamp=[1,.82,.58];
assert(glass(night,0,west,.4,lamp).every((v,i)=>v>=lamp[i] && v<lamp[i]+.1), 'night lamps dominate their reflections');

// The stadium apron and its notch fills share a sand colour with plaster. The high terrace
// should never turn that paving white at the seam. Keep the paint on vertical planes.
for (const flat of [true,false]) {
  const geometry=new T.PlaneGeometry(1.8,4);
  if(flat) geometry.rotateX(-Math.PI/2);
  geometry.translate(-205,flat?4.15:6.15,-145.92);
  const material=new T.MeshStandardMaterial({color:'#eddfbb'});
  const mesh=new T.Mesh(geometry,material);
  mesh.userData.paintNoShadow=true;
  const colors=new Float32Array(geometry.attributes.position.count*3);
  for(let j=0;j<geometry.attributes.position.count;j++) {
    // Vertical walls undo the legacy 68% foot tint. A raised flat is already above that ramp.
    const foot=!flat&&geometry.attributes.position.getY(j)<6;
    material.color.clone().multiplyScalar(foot ? .68 : 1).toArray(colors,3*j);
  }
  art.finishWall(geometry,colors,mesh);
  for(let i=0;i<colors.length;i+=3)
    assert.equal(new T.Color().fromArray(colors,i).getHexString(),flat?'eddfbb':'f6eee2');
}
console.log('town-wall-depth passed for day, sunset, night and elevated paving');
