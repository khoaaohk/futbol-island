// The shore wave's sheet (lib/graphics/seaCrest.ts): see-through and in the shallows' colour, in pieces, and never in the strip's own depth. Run: node tests/sea-crest.cjs
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),s=fs.readFileSync(path.join(__dirname,'../lib/graphics/seaCrest.ts'),'utf8'),w=fs.readFileSync(path.join(__dirname,'../lib/graphics/waterSurface.ts'),'utf8');
const strip=+w.match(/float k=open\*mix\(\.15,(\.\d+),/)[1],m=s.match(/min\(\((\.\d+)\+(\.\d+)\*far\)\/max\(far,1\.\),\.3\)/);assert(m,'the pull');const pull=d=>+m[1]+m[2]*d;
/* a 16-bit depth, near 1 m: one step at d metres is d*d/65536 */for(const d of [4,12,30,50,70])assert(pull(d)-strip-.012>1.5*d*d/65536,'flickers at '+d+' m');
const body=s.match(/smoothstep\(\.0,\.55,y\)\*mix\((\.\d+),(\.\d+),lip\)/);assert(body&&+body[1]<=.25&&+body[2]<=.7,'see-through');assert(/uSf\[21\],uSf\[2\]/.test(s));assert((s.match(/uniform vec3 uSf\[26\]/g)||[]).length===2);assert(/smoothstep\(\.12,\.62,pk/.test(s),'pieces');
// Waves break on a beach, not on the posts of a bridge (Dec 26 2026: a beach wave rolled over whoever swam under the railway bridge, and a row of white lumps ran along it on the open water).
{const {createLoader}=require('./summit-harness.cjs');globalThis.window??={location:{search:'?look=comic',hostname:'localhost'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
 const {crestColumns}=createLoader()('lib/graphics/seaCrest.ts'),waves=f=>{const g=crestColumns(f,()=>-.4);let r;do r=g.next();while(!r.done);const c=r.value;return Array.from({length:c.n},(_,i)=>({x:c.data[i*12+2],z:c.data[i*12+3],q:c.data[i*12+6]}));};
 // a straight beach at z = 0 (sea at +z) and, 60 m out, the two rows of posts of a bridge, 8 m from post to post
 const posts=[];for(let x=60;x<=260;x+=8)posts.push([x,58],[x,62]);const post=(x,z)=>Math.min(...posts.map(p=>Math.hypot(x-p[0],z-p[1])))-.6,d=(x,z)=>Math.min(z+1.5*Math.sin(x*.05),post(x,z)),c=waves({distance:d,lift:(x,z)=>Math.max(-.5,-d(x,z)*.2)});
 const beach=c.filter(q=>q.z<20&&q.x>40&&q.x<300),bridge=c.filter(q=>q.z>45&&q.z<75);assert(beach.length>200&&beach.every(q=>q.q>.6),'the beach keeps its waves: '+beach.length+' '+Math.min(...beach.map(q=>q.q)));assert(bridge.length>100,'the test holds the line round the posts: '+bridge.length);
 assert(bridge.every(q=>q.q===0),'a wave breaks on the posts: '+Math.max(...bridge.map(q=>q.q)).toFixed(2));
 // and where a beach ends in posts the wave runs out over some metres, no wall of water
 const pier=(x,z)=>Math.min(x<150?z:99,...Array.from({length:14},(_,i)=>Math.hypot(x-156-i*7,z)-.6)),e=waves({distance:pier,lift:(x,z)=>Math.max(-.5,-pier(x,z)*.2)}).filter(q=>q.z<9&&q.x>100&&q.x<200&&q.z>0).sort((a,b)=>a.x-b.x);
 for(let i=1;i<e.length;i++)if(e[i].x-e[i-1].x<1.6)assert(Math.abs(e[i].q-e[i-1].q)<.3,'a step in the wave at '+e[i].x.toFixed(0)+': '+e[i-1].q.toFixed(2)+' '+e[i].q.toFixed(2));}
// No picture waits for it: the island is ONE loop of the coast, about 3000 columns, and it was computed in one step (83 ms in a picture on a slowed Mac right after the way back from the Arcade, Dec 26 2026).
{const {createLoader}=require('./summit-harness.cjs'),{crestColumns}=createLoader()('lib/graphics/seaCrest.ts');let looks=0,most=0,steps=0;
 const isle=(x,z)=>{looks++;const a=Math.atan2(z+8,x-200),r=Math.hypot((x-200)*.5,z+8);return r-(230+9*Math.sin(a*7)+4*Math.sin(a*23));},g=crestColumns({distance:isle,lift:()=>0},()=>-.4);let r;do{looks=0;r=g.next();most=Math.max(most,looks);steps++;}while(!r.done);
 assert(r.value.n>2000,'the test holds a coast as long as the island\'s: '+r.value.n);assert(most<=12000,'one step looks at the shore field '+most+' times');assert(steps>100&&steps<2000,'steps: '+steps);}
console.log('sea-crest: all ok');
