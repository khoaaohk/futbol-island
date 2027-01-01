// The night light of ?shore=1 (lib/graphics/nightLight.ts): nothing without the switch; with it one text in every lit program, the sea left out, and a map that holds each lamp where it stands.
const assert=require('node:assert/strict'),T=require('three'),{createLoader}=require('./summit-harness.cjs');
const sets=()=>['lambert','phong','toon','standard','physical'].map(k=>T.ShaderLib[k].uniforms);
function page(search){for(const u of sets())for(const k of ['uNite','uLampMap','uLampBox'])delete u[k];global.window={location:{search},matchMedia:()=>({matches:true}),devicePixelRatio:2};const load=createLoader();return {look:load('lib/graphics/comicLook.ts'),light:load('lib/graphics/islandLighting.ts'),night:load('lib/graphics/nightLight.ts')};}
const lights=s=>{const h=new T.HemisphereLight(),d=new T.DirectionalLight();s.background=new T.Color();return [h,d,{toneMappingExposure:1}];};
{const {look,light}=page('?look=comic'),c=look.comicChunks(T.ShaderChunk);assert(!Object.values(c).join('').match(/uNite|uLampMap/),'without the switch the programs are today\'s');assert(!('uNite' in T.ShaderLib.lambert.uniforms));
 const s=new T.Scene();light.createIslandLighting(s,...lights(s)).update('night',1,true);assert(!('nite' in s.userData));}
{const {look,light,night}=page('?look=comic&shore=1'),c=look.comicChunks(T.ShaderChunk);
 for(const k of ['common','opaque_fragment'])for(const line of c[k].split('\n'))assert(!/\S\s*#(if|else|endif|define|undef)/.test(line),'a # word begins its line: '+line.slice(0,120));
 assert.match(c.lights_fragment_begin,/cSh=mix\(1\.,cSh,uNite\.y\);/);assert(c.opaque_fragment.indexOf('uNite.x>0.')<c.opaque_fragment.indexOf('gl_FragColor'),'before the pixel is written');
 assert.match(c.opaque_fragment,/!defined\( FI_OPEN_WATER \) && !defined\( FI_SEA \) && !defined\( FI_OWN_NIGHT \)\nif\(uNite\.x>0\.\)/);
 for(const u of sets())assert.equal(T.UniformsUtils.clone(u).uLampMap.value,night.NIGHT_UNIFORMS.uLampMap.value,'one map for all materials');
 // the hours: only the night has any, eased both ways, and other scenes (rooms, the reef) none
 const s=new T.Scene(),L=light.createIslandLighting(s,...lights(s)),U=night.NIGHT_UNIFORMS.uNite.value,at=()=>{look.airOf(s);return {...U};};
 for(const h of ['day','sunset']){L.update(h,1,true);assert.deepEqual(at(),{x:0,y:1,z:0,w:0},h);}
 let was=0;for(let i=0;i<40;i++){L.update('night',1/30);const x=at().x;assert(x>=was&&x<=1);was=x;}assert(was>.9);L.update('night',1,true);assert.deepEqual(at(),{...night.NITE});look.airOf(new T.Scene());assert.deepEqual({...U},{...night.NO_NITE});
 // the map
 const read=(x,z)=>{const t=night.NIGHT_UNIFORMS.uLampMap.value.image,b=night.NIGHT_UNIFORMS.uLampBox.value,i=Math.floor((x-b.x)*b.z*t.width),j=Math.floor((z-b.y)*b.w*t.height),o=(j*t.width+i)*2;return [(t.data[o]/255)**2,t.data[o+1]/255*night.LAMP_Y.span+night.LAMP_Y.from];};
 night.drawLampMap([{x:10,z:20,ground:4,r:11.5,k:.9},{x:-300,z:-50,ground:11,r:11.5,k:.9}]);
 for(const [x,z,g] of [[10,20,4],[-300,-50,11]]){const [l,y]=read(x,z);assert(l>.8,'bright under the lamp '+l);assert(Math.abs(y-g)<.3);const m=read(x+4,z)[0];assert(m>.3&&m<.65,'still light 4 m away '+m);assert.equal(read(x+14,z)[0],0);}
 assert.equal(night.streetSpots([{x:0,z:0,ground:0,flood:true}]).length,0);assert.equal(night.glowLight([{x:0,z:0,floor:0,r:12},{x:0,z:0,floor:0,r:6}]).length,1);
 const w=night.windowSpots([0,1,0, 1,1,0, 0,2,0, 0,7,0, 1,7,0, 0,8,0],[0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1],null,()=>0);assert.equal(w.length,1,'low panes only');assert(w[0].z>1);}
console.log('night-light ok');
