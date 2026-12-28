// Exercise the actual client loader. Some shader comments serve as runtime splice points.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), T = require('three');
const {createLoader} = require('./summit-harness.cjs');
const strip = require('../scripts/shader-comments.cjs');
const graphics = path.resolve(__dirname, '../lib/graphics');
const targets = ['waterSurface', 'beanSkin', 'beanCostumes'].map(f => path.join(graphics, f+'.ts'));
const instructions = src => src.replace(/^[ \t]*\/\/[^\r\n]*$/gm, '');

function programs(trim) {
  let mode, island, liveLength;
  const load = createLoader();
  const read = fs.readFileSync;
  // Feed the same loader the client sources, including imports through the shore and reef.
  if (trim) fs.readFileSync = (file, ...args) => {
    const src = read(file, ...args);
    return targets.includes(file) ? strip(src) : src;
  };
  try {
    load('lib/graphics/comicLook.ts').comicSeaMode = () => mode;
    load('lib/graphics/islandSea.ts').islandSeaOn = () => island;
    const water = load(targets[0]), skin = load(targets[1]), costumes = load(targets[2]);
    const sea = load('lib/graphics/seaSurf.ts').SEA_SURF;
    const reef = load('lib/town/water/reefSwitch.ts').REEF_ON;
    const shore = load('lib/graphics/islandShore.ts');
    const out = {};
    function run(name, material, lib, costume) {
      const {vertexShader, fragmentShader} = T.ShaderLib[lib];
      const shader = {uniforms:{}, vertexShader, fragmentShader};
      material.onBeforeCompile(shader, null);
      if (costume) assert(costumes.patchCostumeShader(costume, shader), costume+' hook');
      out[name] = [instructions(shader.vertexShader), instructions(shader.fragmentShader), material.customProgramCacheKey()];
      material.dispose();
      return shader.fragmentShader;
    }
    for (const kind of ['body', 'limbs']) run(kind, new skin.BeanMaterial(kind, new T.DataTexture()), 'standard', kind);
    for (const [name, version, surface] of [['live','live',0], ['same','same',0], ['draft','draft',0],
      ['comic2','comic2',0], ['island','same',1], ['surf','same',2], ['reef','same',3]]) {
      mode = version;
      island = surface > 0;
      if (surface === 2) sea.m = load('lib/graphics/seaSurfText.ts');
      if (surface === 3) reef.m = load('lib/town/water/reefTropical.ts');
      const m = new T.MeshStandardMaterial({map:new T.Texture()});
      water.patchOceanMaterial(m);
      const fragment = run(name, m, 'physical');
      if (name === 'live') liveLength = fragment.length;
      if (surface) run(name+' shore', shore.shoreWaterMaterial(null), 'lambert');
    }
    return {out, liveLength};
  } finally {
    fs.readFileSync = read;
  }
}
const original = programs(false), client = programs(true);
assert(client.liveLength < original.liveLength - 3000, 'ocean notes removed');
for (const name of Object.keys(original.out)) assert.deepEqual(client.out[name], original.out[name], name);
console.log('ok   compiled shader instructions, line counts and keys match for '+Object.keys(client.out).join(', '));
