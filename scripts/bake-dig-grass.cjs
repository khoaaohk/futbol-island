#!/usr/bin/env node
// Measures where the shovel may dig in the grass and where marks can lie (Jan 1 2027; rules: lib/town/digging/digGrass.ts) on the built, raised
// island, and writes lib/town/digging/grass.data.ts. usage: node scripts/bake-dig-grass.cjs [--dry]   (about a minute)
const fs=require('fs'),path=require('path'),{loadDigWorld,mountedPoints}=require('./dig-grass-world.cjs');
const base=path.resolve(__dirname,'..'),OUT=path.join(base,'lib/town/digging/grass.data.ts'),CELL=3,MAX=130;
(async()=>{const W=await loadDigWorld(base),{L,world,obstacles,plumb,standing}=W;
 const D=L('lib/town/digging/digGrass.ts'),TH=L('lib/town/digging/digThings.ts'),BW=L('lib/graphics/beachFinds.ts').beachWorld(obstacles,[...world.surfaceAreas,...world.roads]),S=L('lib/town/summitIsle.ts'),{FISH_SPOTS}=L('lib/town/fishing/fishSpots.ts'),{cove}=L('lib/town/shoreHills/gate.ts'),{hashString}=L('lib/town/beachcombing.ts');
 const {points,missing}=mountedPoints(L);if(missing.length)throw new Error('tables moved: '+missing.join('; '));const things=TH.digThings(world.assets);
 const LAWN=(()=>{/* the chunk that IS the lawn on the two isles: the one most plumb lines meet first */const of=(ring)=>{const c=new Map(),xs=ring.map(p=>p.x),zs=ring.map(p=>p.z);for(let x=Math.min(...xs);x<Math.max(...xs);x+=9)for(let z=Math.min(...zs);z<Math.max(...zs);z+=9)if(S.insidePolygon(ring,x,z)){const h=plumb(x,z)[0];if(h){const f=family(h[1]);c.set(f,(c.get(f)??0)+1);}}return [...c].sort((a,b)=>b[1]-a[1])[0][0];};
  return new Set(['interior-island-grass',of(L('lib/town/coralCay.ts').CAY_LAWN),of(S.SUMMIT_LAWN)]);})();
 const sheet=n=>LAWN.has(family(n));console.log('lawn sheets',[...LAWN].join(' '));
 const top=(x,z)=>{const h=plumb(x,z);for(const q of h)if(sheet(q[1]))return q;return null;};
 const drawn=(x,z)=>{const t=top(x,z);return t?t[0]:NaN;};
 // ---- where the feet can come: a 1 m flood from where people arrive
 const walk=new Set(),K=(i,j)=>i*8192+j,solid=(x,z)=>{const y=D.grassHeight(x,z);return BW.blocked(x,z,.35)||!!cove()?.solidAt(x,z,y+.1,true);},land=L('lib/town/landmass.ts').onLand;
 {const q=[];for(const [x,z] of [[588,-153],[-80,-53],[14,-161],[615,20]]){const i=Math.round(x)+1000,j=Math.round(z)+1000;q.push(i,j);walk.add(K(i,j));}
  for(let n=0;n<q.length;n+=2){const i=q[n],j=q[n+1],y=D.grassHeight(i-1000,j-1000);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=K(i+a,j+b),x=i+a-1000,z=j+b-1000;if(walk.has(k)||x>-96&&x<104&&z>-150&&!(z<-145||Math.abs(z+53)<14&&x<-60))continue;if(!land(x,z)||solid(x,z)||Math.abs(D.grassHeight(x,z)-y)>.75)continue;walk.add(k);q.push(i+a,j+b);}}}
 console.log('walkable m2',walk.size);
 const why={};const no=(zone,w)=>{(why[zone]??={})[w]=((why[zone]??={})[w]??0)+1;return null;};
 /** The lie of a place, or null. `loose`: for an empty scoop, which draws only a small hole: nearer to paths and on waves in the ground. */
 function judge(zone,x,z,loose){const R=loose?.6:1.3;if(D.offGrass(x,z,loose?.2:1))return no(zone,'path, pitch, rails');if(BW.paved(x,z,loose?.8:1.95))return no(zone,'paved');if(BW.blocked(x,z,loose?.7:1.3))return no(zone,'collider');
  if(!walk.has(K(Math.round(x)+1000,Math.round(z)+1000)))return no(zone,'no way there');
  if(!loose&&things.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+1)||points.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+1.6)||FISH_SPOTS.some(p=>Math.hypot(p.x-x,p.z-z)<6))return no(zone,'people, stalls, balls');
  const t0=plumb(x,z)[0];if(!t0)return no(zone,'no ground');const y=drawn(x,z),gx=(drawn(x+.6,z)-drawn(x-.6,z))/1.2,gz=(drawn(x,z+.6)-drawn(x,z-.6))/1.2;if(!(y===y&&gx===gx&&gz===gz))return no(zone,'no lawn');if(Math.hypot(gx,gz)>=.26||D.grassSlope(x,z)>=D.GRASS_STEEP-.01)return no(zone,'steep');
  const plane=(X,Z)=>y+(X-x)*gx+(Z-z)*gz;let bend=0;for(const r of loose?[.5]:[.35,.7,1.1])for(let a=0;a<12;a++){const X=x+Math.cos(a*.5236)*r,Z=z+Math.sin(a*.5236)*r,h=plumb(X,Z).filter(q=>q[0]<plane(X,Z)+.5)[0];if(!h||!sheet(h[1]))return no(zone,'something laid on it');if(D.grassZone(X,Z)!==zone)return no(zone,'edge');const e=Math.abs(h[0]-plane(X,Z));if(r<.8)bend=Math.max(bend,e);}
  if(bend>(loose?.12:.03))return no(zone,'uneven');const st=standing(x,z,R,loose?.25:.06,2.6,(X,Z)=>plane(X,Z),sheet);if(st.length)return no(zone,'something stands there');
  if(Math.abs(y-D.grassHeight(x,z))>(zone==='summit-grass'?.6:.1))/* on the summit Town lays the walk on the drawn hill */return no(zone,'walked height is another');
  for(let a=0;a<16;a++)for(const r of loose?[1.2]:[1.5,3]){const X=x+Math.cos(a*.3927)*r,Z=z+Math.sin(a*.3927)*r;if(!land(X,Z)||Math.abs(D.grassHeight(X,Z)-D.grassHeight(x,z))>r*(loose?.6:.42)||cove()?.solidAt(X,Z,y+.2,true))return no(zone,'an edge near');}
  return {y,gx,gz};}
 const masks={},spots={};
 for(const {id} of D.GRASS_ZONES){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;const B=id==='cay-grass'?[500,712,-256,-64]:id==='summit-grass'?[480,800,12,246]:id==='west-grass'?[-440,-96,-232,160]:[-96,104,-232,-168];
  why[id]={};const good=[];for(let x=B[0]+CELL/2;x<B[1];x+=CELL)for(let z=B[2]+CELL/2;z<B[3];z+=CELL){if(D.grassZone(x,z)!==id)continue;const l=judge(id,x,z,true);if(l){good.push({x,z});x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}}
  const nx=Math.round((x1-x0)/CELL)+1,nz=Math.round((z1-z0)/CELL)+1,b=new Uint8Array(Math.ceil(nx*nz/8));for(const g of good){const k=Math.round((g.z-z0)/CELL)*nx+Math.round((g.x-x0)/CELL);b[k>>3]|=1<<(k&7);}
  masks[id]={x0:x0-CELL/2,z0:z0-CELL/2,nx,bits:Buffer.from(b).toString('base64')};
  // the marks' places: a shuffled pick, as far apart as MAX of them allow
  const fine=[],step=id==='north-grass'?1.5:CELL;for(let x=B[0]+CELL/2;x<B[1];x+=step)for(let z=B[2]+CELL/2;z<B[3];z+=step){if(D.grassZone(x,z)!==id||!b[0]&&!good.length)continue;const q=Math.floor((z-z0+CELL/2)/CELL)*nx+Math.floor((x-x0+CELL/2)/CELL);if(x<x0-CELL/2||z<z0-CELL/2||x>=x1+CELL/2||!(b[q>>3]&1<<(q&7)))continue;const l=judge(id,x,z,false);if(l)fine.push({x,z,...l});}
  const list=fine.map(g=>[hashString(id+g.x+','+g.z),g]).sort((a,c)=>a[0]-c[0]).map(a=>a[1]);let pick=[];for(let far=24;far>=6;far-=2){pick=[];for(const g of list)if(pick.length<MAX&&pick.every(p=>Math.hypot(p.x-g.x,p.z-g.z)>=far))pick.push(g);if(pick.length>=MAX)break;}
  spots[id]=pick.flatMap(g=>[Math.round(g.x*10),Math.round(g.z*10),Math.round(g.y*100),Math.round(g.gx*1000),Math.round(g.gz*1000)]);
  console.log(id,'open cells',good.length,'=',good.length*CELL*CELL,'m2, fit for marks',fine.length,'places',pick.length,'| turned down:',JSON.stringify(why[id]));}
 // the sand places a shell may lie on and a mark may not: pebbles over the crack, or the drawn sand more than 8 cm off
 const B=L('lib/town/beachcombing.ts'),R=L('lib/town/digging/digRules.ts'),stony=[];let all=0;for(const z of B.BEACH_ZONES)if(R.DIG_PER_DAY[z.id])for(const c of R.validSpots(z,BW)){all++;let ok=true;for(const q of [0,.3,.6])for(let a=0;a<(q?8:1)&&ok;a++){const X=c.x+Math.cos(a*.785)*q,Z=c.z+Math.sin(a*.785)*q,y=R.sandHeight(X,Z),h=plumb(X,Z).find(e=>e[0]<y+2.1);if(!h||Math.abs(h[0]-y)>.07)ok=false;}if(!ok)stony.push(c.key);}
 console.log('sand places',all,'left out',stony.length);
 const text=`// Written by scripts/bake-dig-grass.cjs: do not edit. The open grass where the shovel may dig (one bit a ${CELL} m cell, rows west to east) and the places
// for marks (x and z in 10 cm, the drawn height in cm, its lean along x and z in mm per m).
export const GRASS_CELL=${CELL};
export const GRASS_MASKS:Readonly<Record<string,{x0:number;z0:number;nx:number;bits:string}>>=${JSON.stringify(masks)};
export const GRASS_SPOTS:Readonly<Record<string,readonly number[]>>=${JSON.stringify(spots)};
/** Beach places (beachcombing.ts keys) where pebbles or a step in the sand would hide a mark. */
export const STONY:readonly string[]=${JSON.stringify(stony)};
`;if(!process.argv.includes('--dry'))fs.writeFileSync(OUT,text);console.log('bytes',text.length);
})().catch(e=>{console.error(e);process.exit(1);});
const family=n=>n.replace(/^island-chunk-.*?:.*?:/,'chunk:').replace(/^chunk:-?\d+:/,'chunk:');
