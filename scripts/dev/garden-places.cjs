// Writes lib/town/garden/gardenLife.ts from the drawn garden: where butterflies, bees, birds and fireflies may go. node scripts/dev/garden-places.cjs   (dev only; run it again when beds.ts, yard.ts or plan.ts change)
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'../..'),os=require('os');const es=['esbuild','/opt/homebrew/lib/node_modules/vercel/node_modules/esbuild'].map(p=>{try{return require(p);}catch{return null;}}).find(Boolean);
const out=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'garden-')),'g.cjs');es.buildSync({stdin:{contents:"export {growGarden} from './lib/town/garden/garden';export * as plan from './lib/town/garden/plan';",resolveDir:root,loader:'ts'},bundle:true,format:'cjs',platform:'node',outfile:out,logLevel:'error'});const {growGarden,plan}=require(out);
const it=growGarden();let r;do r=it.next();while(!r.done);const g=r.value,f=v=>+v.toFixed(2),way=(x,z)=>plan.WAYS.some(w=>w.p.some((a,i)=>{const b=w.p[i+1];if(!b)return false;const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<w.w+2.6;}));
// a flower = one bloom: its middle and half width; they gather in places of at most 2.6 m
const all=g.blooms.map(b=>[...b]),places=[];for(const b of all){let p=places.find(p=>Math.hypot(p.x-b[0],p.z-b[2])<2.2);if(!p)places.push(p={x:b[0],z:b[2],on:[]});p.on.push(b);p.x+=(b[0]-p.x)/p.on.length;p.z+=(b[2]-p.z)/p.on.length;}
const F=places.filter(p=>p.on.length>=4).map(p=>{const n=p.on.length,on=p.on.filter((_,i)=>i%Math.ceil(n/8)===0).map(b=>b.map(f)),m=k=>on.reduce((s,b)=>s+b[k],0)/on.length;return {x:f(m(0)),y:-.1,z:f(m(2)),r:f(Math.max(...on.map(b=>Math.hypot(b[0]-m(0),b[2]-m(2))))+.3),way:way(m(0),m(2)),on};});
const bed=n=>plan.BEDS.find(b=>b.is===n),G=[...['beans','tomato','cut','herbs','pumpkin','sun'].map(n=>({x:bed(n).x,y:.5,z:bed(n).z,r:2.6,h:1.4})),{x:191,y:.4,z:.9,r:1.8,h:2},...plan.TREES.map(t=>({x:t.x,y:1.4,z:t.z,r:1.6,h:1.6})),{x:232.4,y:.2,z:-25.8,r:1.4,h:1.2}],js=o=>JSON.stringify(o).replace(/"(\w+)":/g,'$1:');
fs.writeFileSync(path.join(root,'lib/town/garden/gardenLife.ts'),`// For whoever brings butterflies, bees, birds and fireflies to the Community Garden (?garden=1). Written by scripts/dev/garden-places.cjs from the drawn plants. World metres. No imports: free to load. Same shapes as shoreWest/tropicLife.ts.
/** A clump of open flowers: its middle on the ground, its radius, whether a way runs close by, and up to eight flowers: x, y (the eye of the flower), z, half width. */
export type FlowerPlace={x:number;y:number;z:number;r:number;way:boolean;on:readonly (readonly [number,number,number,number])[]};
export const FLOWER_PLACES:readonly FlowerPlace[]=[${F.map(js).join(',\n ')}];
/** Leafy, dim corners for fireflies: middle, radius, height above y. */
export const GLOW_PLACES:readonly {x:number;y:number;z:number;r:number;h:number}[]=[${G.map(js).join(',')}];
/** The bee hive (yard.ts hive) between the compost and the lawn's end: \`faces\` = the way its door looks (radians, 0 = +x). */
export const HIVE_PLACE={x:233,y:-.11,z:-20.6,r:.7,faces:Math.PI} as const;
/** The bird bath: \`rim\` = where birds sit (metres above the world's zero), \`water\` = its level. */
export const BIRD_BATH={x:217,z:-22.5,rim:.86,water:.8,r:.44,basin:.36} as const;
/** Shade to rest in: under the vine, under the fruit trees. */
export const SHADE_PLACES:readonly {x:number;z:number;r:number}[]=[{x:191,z:.9,r:1.6},${plan.TREES.map(t=>js({x:t.x,z:t.z,r:1.4})).join(',')}];
`);console.log(F.length,'flower places',all.length,'flowers');fs.rmSync(path.dirname(out),{recursive:true});
