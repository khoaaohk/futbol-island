// node tests/town-street-fronts.cjs
// The affected street shells (x, z, width, depth, height below the walkable deck, corner radius).
// Use the production paint kit and position seeds without loading the whole island or requiring a bake.
const assert = require('node:assert/strict');
const {L} = require('./lib/tsLoad.cjs');
const F = L('lib/town/comicFacades.ts');
const D = L('lib/town/comicFacadesDress.ts');
const {seedAt} = L('lib/town/comicProps.ts');
const {AWNING_ROWS} = L('lib/town/camViews/awnings.ts');
const streets = [
  ['FISH MARKET',32,-23,12,12,10,0], ['CAFÉ MARÉ',-30,-26,11,11,10,1.5],
  ['PALM HOUSE',-30,-8,11,12,11,1.5], ['COAST ROOMS',-30,34,11,12,10.5,1.5],
  ['CASA DO SOL',-64,-91,14,13,11,1.5], ['THE GROCER',-64,2,14,12,9,0],
  ['COAST APARTMENTS',-64,42,14,12,8.5,0], ['CASA ROSA',-29,-92,10,13,12,0],
  ['THE CORNER',-29,-73,10,13,9,0], ['PARK CAFÉ',-29,-55,10,13,7,0],
  ['MERCADO',16,-134,15,13,10,0], ['PARK LIBRARY',78,-146,14,12,7,1.5],
  ['BEACH KITCHEN',-70,82,12,10,4.5,1.5], ['SURF & REPAIR',-49,83,12,10,5,0],
  ['PIER BAKERY',99,181,12,9,5,1.5], ['COAST CAFÉ',118,181,12,9,5,1.5],
  ['GARDEN HOUSE',109,-138,13,13,7,0], ['CLUB COTTAGES',109,-117,13,13,8,0],
  ['THE NURSERY',109,-103,13,13,6,0], ['CEDAR HOUSE',211,-138,13,13,7.5,0],
  ['LOCAL LIBRARY',211,-117,13,13,6.5,0], ['GREEN TERRACE',211,-95,13,13,8,0],
  ['JUNIOR CLUB',137,-177,15,13,7,0], ['THE GARDEN CAFÉ',200,-45,14,12,6.5,0],
  ['DINING HALL',70,105,18,18,10,0], ['COCONUT CAFÉ',543,-176,14,11,5.5,0],
  ['CAY GUESTHOUSE',580,-181,13,12,11.6,0],
];

function protectedFaces(build,h) {
  const faces=[];
  for (const k of [build.mid,build.fine,build.lit,build.pane,build.paneN]) {
    if (!k) continue;
    const p=k.geometry.attributes.position.array;
    for (let i=0;i<p.length;i+=9) {
      if (Math.min(p[i+1],p[i+4],p[i+7])<2.7 || Math.max(p[i+1],p[i+4],p[i+7])>=h-.34)
        faces.push(...p.subarray(i,i+9));
    }
  }
  return new Float32Array(faces);
}

const counts={stand:0,porch:0,garden:0};
let awnings=0;
for (const [label,x,z,w,d,h,radius] of streets) {
  const {def,slot}=D.COMIC_FACADES.get(label);
  // world.ts paints each house before shifting its district. Awning boxes below use the final coordinates.
  const seed=D.OLD_TOWN_LANE.includes(def)||D.MARKET_STREET.includes(def)?seedAt(x+24,z-155):
    D.CLUB_GROUNDS.includes(def)?seedAt(x+140,z-125):
    D.ELEVEN_PARK.includes(def)?seedAt(x+230,z-80):seedAt(x,z);
  const options={slot,w,d,h,radius,seed};
  const a=F.comicFacade(def,options);
  const check=F.comicFacade(def,{...options,seed:7}); // Same budget fixture as comic-facades.cjs
  assert(check.tris.far<=4200 && check.tris.near<=11000,label+' triangle budget');
  const H=a.rows[0].h, R=w/2-Math.max(.12,radius), shop=def.shop;
  if (shop.kind!=='none' && shop.awn!=='none' && !shop.arcade) {
    const f=new F.Fac();
    f.face('front',x,z,w,d,0,F.SKIN);
    F.awning(f,-R+.05,R-.05,H-.84,1.28,.52,shop.stripes,...a.paint.awn,shop.awn);
    const g=f.mid.done().geometry;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    const box=[(min.x+max.x)/2,(min.z+max.z)/2,max.x-min.x+.1,max.z-min.z+.1,min.y-.05,max.y+.05];
    assert(AWNING_ROWS.some((_,i)=>i%6===0&&box.every((v,j)=>Math.abs(v-AWNING_ROWS[i+j])<.02)),label+' camera box');
    awnings++;
  }
  if (!def.front) continue;
  counts[def.front]++;
  assert(!def.entry && (!def.lane || def.front==='garden') && a.rows.length>1,label+' landmark and ramp exclusions');
  const old=F.comicFacade({...def,front:undefined},options);
  const repeat=F.comicFacade(def,options);
  for (const layer of ['mid','fine']) {
    const positions=a[layer].geometry.attributes.position.array;
    assert.deepEqual(positions,repeat[layer].geometry.attributes.position.array,label+' deterministic '+layer);
  }
  assert.deepEqual(protectedFaces(a,h),protectedFaces(old,h),label+' door, street and roof clearance');
  assert.deepEqual(a.masses.map(({kit,...m})=>m),old.masses.map(({kit,...m})=>m),label+' roof obstacles');
  assert.deepEqual(a.signs,old.signs,label+' nameplates');
  assert.deepEqual(a.spots,old.spots,label+' lamp positions');
  assert(a.tris.near<=old.tris.near+400 && a.tris.far<=old.tris.far+60,label+' incremental cost');
  if (def.front==='garden') assert(a.tris.fine>old.tris.fine,label+' planted window boxes');
  if (def.front==='porch') {
    const p=a.mid.geometry.attributes.position.array;
    const plate=a.signs.find(s=>s.yaw===0);
    let gables=0;
    for (let i=0;i<p.length;i+=3) {
      if (Math.abs(p[i]-plate.x)<.001 && Math.abs(p[i+1]-H-.43)<.001 && Math.abs(p[i+2]-d/2-.69)<.001)
        gables++;
    }
    assert(gables>0,label+' gable directly over house name');
    assert(H-.2>plate.y+plate.h/2,label+' exposed lettering');
    assert(H+.49<H+(a.rows[1].h-1.5)/2-.36,label+' roof below planter boxes');
  }
  if (def.front==='stand') {
    const p=a.mid.geometry.attributes.position.array;
    let flags=0;
    for (let i=0;i<p.length;i+=9) {
      if (Math.abs(p[i+2]-d/2-.75)<.001 && Math.abs(p[i+1]-H-1.11)<.001 &&
          Math.abs(p[i+4]-H-.37)<.001 && Math.abs(p[i+7]-H-1.11)<.001) flags++;
    }
    assert.equal(flags,4,label+' four pennants on the far balcony');
  }
}
assert.deepEqual(counts,{stand:6,porch:5,garden:10});
console.log(streets.length+' street fronts, '+awnings+' awning boxes',counts);
