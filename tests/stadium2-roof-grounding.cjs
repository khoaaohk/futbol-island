#!/usr/bin/env node
// ROUND4-Q2 (Dec 13 2026): T5 for the ROOFTOP (ROUND4-SPEC R6; tests/stadium2-grounding.cjs keeps the land's objects). With lag_stadium2 on,
// from the rooftop's own data (stadium2/standsParts.ts s2RoofGarden / s2RimBenches / S2_ROOF_DRESS, the numbers mount.ts draws):
//  - every tree: trunk + lower canopy (its 4 corners) inside ONE lawn run, the trunk >= 0.3 m clear of the lawn's edges, its foot within
//    3 cm under the lawn's top (pierces it, never hangs over it);
//  - every bench: its whole footprint on ONE timber deck, its front + back panels down to the deck's top (no open slot under it);
//  - every parasol: its pole foot on its deck, >= 0.3 m clear of the deck's edges, not above the deck top;
//  - every tactics board: both legs on one surface (not on a lawn, not across a deck's edge: R6 one surface kind);
//  - the layer heights: lawn, deck, roundel ring each >= 15 mm from the deck paint and from each other (R2: seen from the air).
// usage: node tests/stadium2-roof-grounding.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..');
function graph(){const cache=new Map();let LAND=null;
 function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,
   require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});
  return m.exports;}
 LAND=load(path.join(base,'lib/town/stadium2Land'));return f=>load(path.join(base,'lib/town',f));}
const load=graph(),SP=load('stadium2/standsParts'),L=load('stadium2/layout');
const P=L.s2Params(),Dz=SP.S2_ROOF_DRESS,G=Dz.garden,gd=SP.s2RoofGarden(),Ln=SP.s2RoofLines(),R=P.stands.rim,top=P.baseY+P.outer.top;
// convex quads in plan; inside test with a margin (signed distance to each edge)
const inQuad=(q,x,z,m=0)=>{let s=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],cr=(b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x);s+=Math.sign(cr);}const sg=s>=0?1:-1;
 for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],l=Math.hypot(b.x-a.x,b.z-a.z)||1,d=sg*((b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x))/l;if(d<m-1e-6)return false;}return true;};
const lawnQuads=gd.lawns.map(l=>l.pieces.map(p=>[SP.rimAt(Ln.A,p.e,p.s0),SP.rimAt(Ln.A,p.e,p.s1),SP.rimAt(Ln.B,p.e,p.s1),SP.rimAt(Ln.B,p.e,p.s0)]));
const deckIn=R.off+R.depth/2,deckQuad=k=>{const W=(dn,dt)=>({x:k.x+k.nx*dn+k.tx*dt,z:k.z+k.nz*dn+k.tz*dt});return [W(deckIn,-k.w/2),W(deckIn,k.w/2),W(deckIn-G.deck.dep,k.w/2),W(deckIn-G.deck.dep,-k.w/2)];};
const decks=gd.decks.map(deckQuad);
/* a disc of radius m (m < 0: just the point, with -m of slack) inside ONE lawn run = the union of its pieces (a corner tree stands on a mitre seam) */
const ring=(x,z,m)=>m>0?[[x,z],...Array.from({length:16},(_,k)=>[x+Math.cos(k*Math.PI/8)*m,z+Math.sin(k*Math.PI/8)*m])]:[[x,z]];
const onLawn=(x,z,m)=>lawnQuads.findIndex(qs=>ring(x,z,m).every(([a,b])=>qs.some(q=>inQuad(q,a,b,m>0?-1e-4:m))));
let ok=0;const t=(name,fn)=>{fn();ok++;console.log('ok  ',name);};
t('trees: trunk + canopy on one lawn run, trunk >= 0.3 m clear, foot <= 3 cm under the lawn top',()=>{assert.ok(gd.trees.length>=8,'trees '+gd.trees.length);
 assert.ok(G.y<=.03+1e-9&&G.y>0,'lawn over the roof by '+G.y);
 for(const tr of gd.trees){const li=onLawn(tr.x,tr.z,.3+G.tree.trunkR);if(li<0)for(const m of [.4,.2,0,-.2,-.5,-1,-2])if(onLawn(tr.x,tr.z,m)>=0){console.log('tree',tr.id,'clear by >=',m);break;}assert.ok(li>=0,'trunk not clear on a lawn: '+tr.id);
  for(let k=0;k<4;k++){const a=k*Math.PI/2,x=tr.x+Math.cos(a)*G.tree.c1.r,z=tr.z+Math.sin(a)*G.tree.c1.r;assert.ok(lawnQuads[li].some(q=>inQuad(q,x,z,-.05)),'canopy off its lawn: '+tr.id);}}});
t('benches: each on ONE deck, panels down to the deck top',()=>{const B=SP.s2RimBenches(),hw=R.benchW/2,hd=R.depth/2;assert.ok(B.length>0);
 for(const b of B){const pts=[[hd,-hw],[hd,hw],[-hd,hw],[-hd,-hw]].map(([dn,dt])=>({x:b.x+b.nx*dn+b.tx*dt,z:b.z+b.nz*dn+b.tz*dt}));
  const di=decks.findIndex(q=>pts.every(p=>inQuad(q,p.x,p.z,-.02)));assert.ok(di>=0,'bench off a deck: '+b.id);}
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/standsParts.ts'),'utf8');assert.ok(/const foot=S2_ROOF_DRESS\.garden\.deck\.y;/.test(src),'bench panels start at the deck top');});
t('parasols: pole foot on its deck, >= 0.3 m from its edges',()=>{assert.ok(gd.parasols.length>0);for(const p of gd.parasols){const k=gd.decks.findIndex(d=>d.id===p.id);assert.ok(k>=0);
 assert.ok(inQuad(decks[k],p.x,p.z,.3),'parasol pole near/over its deck edge: '+p.id);}});
t('tactics boards: legs on ONE surface (not on a lawn, not across a deck edge)',()=>{assert.equal(gd.boards.length,2);const K=G.board;
 for(const b of gd.boards)for(const u of [-K.w/2+.12,K.w/2-.12]){const x=b.x+b.tx*u,z=b.z+b.tz*u;assert.equal(onLawn(x,z,-.3),-1,'board leg on a lawn: '+b.id);
  assert.ok(!decks.some(q=>inQuad(q,x,z,-.3)&&!inQuad(q,x,z,.3)),'board leg on a deck edge: '+b.id);}});
t('layers: lawn, deck, roundel disc / ring, joints >= 15 mm apart (R2)',()=>{const ys=[['roof',0],['joint',Dz.joint.y],['lawn',G.y],['roundel',Dz.roundel.y],['ring',Dz.roundel.y+.015],['deck',G.deck.y]];/* the mown band (lawn + 15 mm) shares the roundel's height but not its plan: the roundel lies on the route (checked below) */
 for(const r of SP.s2RoofRoundels())assert.equal(onLawn(r.x,r.z,-(Dz.roundel.r+Dz.roundel.ring)),-1,'roundel '+r.id+' on the lawn');
 for(let i=0;i<ys.length;i++)for(let j=i+1;j<ys.length;j++){const d=Math.abs(ys[i][1]-ys[j][1]);assert.ok(d>=.015-1e-9,ys[i][0]+' vs '+ys[j][0]+' '+(d*1000).toFixed(1)+' mm');}});
t('owner: the lawn ring goes all the way round (2 m samples: >= 92 % on lawn, no gap > 6 m except under the two screens)',()=>{
 const R=Ln.R,n=R.edges.length,samples=[];for(let e=0;e<n;e++){const a=Ln.A[e],b=Ln.A[(e+1)%n],l=Math.hypot(b.x-a.x,b.z-a.z),k=Math.max(1,Math.round(l/2));
  for(let i=0;i<k;i++){const f=(i+.5)/k,L2=(L)=>{const u=SP.rimAt(L,e,'v0'),w=SP.rimAt(L,e,'v1');return {x:u.x+(w.x-u.x)*f,z:u.z+(w.z-u.z)*f};},pa=L2(Ln.A),pb=L2(Ln.B),x=pa.x+(pb.x-pa.x)*.5,z=pa.z+(pb.z-pa.z)*.5;samples.push({x,z,len:l/k,on:lawnQuads.some(qs=>qs.some(q=>inQuad(q,x,z,-.01)))});}}
 const C=P.centre,screen=s=>Math.abs(s.x-C.x)<14.6&&Math.abs(s.z-C.z)>60;
 const ns=samples.filter(s=>!screen(s)),on=ns.filter(s=>s.on).length/ns.length;/* the screens' 29 m frames stand across the whole rim: left out of the share */let gaps=[],run=0,start=null;const N=samples.length,first=samples.findIndex(s=>s.on);
 for(let k=0;k<=N;k++){const s=samples[(first+k)%N];if(!s.on){run+=s.len;start=start||s;}else if(run){gaps.push({m:+run.toFixed(1),x:+start.x.toFixed(1),z:+start.z.toFixed(1),screen:screen(start)});run=0;start=null;}}
 console.log('     lawn ring',(on*100).toFixed(1)+'% of',ns.length,'samples off the screens (all:',(samples.filter(s=>s.on).length/N*100).toFixed(1)+'%); gaps',JSON.stringify(gaps));
 assert.ok(on>=.92,'lawn share '+on);for(const g of gaps)assert.ok(g.screen||g.m<=6,'gap '+JSON.stringify(g));
 assert.ok(gaps.filter(g=>g.screen).length<=2);});
console.log(ok,'checks passed',{trees:gd.trees.length,benches:SP.s2RimBenches().length,decks:gd.decks.length,parasols:gd.parasols.length,top:+top.toFixed(2)});
