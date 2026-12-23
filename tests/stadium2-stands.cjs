// stadium-stands (Dec 11 2026; owner: "user should also be able to land on these stands and move around them. be able to sit and watch
// anywhere in the stadium", "space to sit and watch the game too" (rooftop), "also make sure to have access to the top of the stadium.
// add stairs"). The walkable stands (stadium2/standsWalk.ts), the seat table (standsSeats.ts) and their pieces (standsParts.ts), on the
// game's own height-aware walker (rooftopTravel.ts with S2RT.walk installed) against the JOINED world's walk data (as stadium2-walk.cjs):
//  1. the field follows the layout: every sampled stand point's floor = its row's height (+ the aisle step), and again with a changed
//     corner (spans + vomitory) after s2Configure (the corner rows move with it; the seat table too)
//  2. the full climb on every side and every corner, both ways: pitch side -> a lower aisle -> mid concourse -> (ring) -> a vomitory ->
//     upper cross aisle -> (ring) -> that side's / corner's upper aisle -> the ROOFTOP; never falls, never stuck, the right floor at each
//     waypoint; rides stop at the aisles
//  3. a 3-D flood (0.3 m, the walker's rules + the stands' 0.41 m step rule) from the two passages: every seat's row is reached (no dead
//     ends), nothing falls, the stands are entered only on an aisle step, the rooftop only by a stair head (the aisles' + the two rim stairs)
//  4. the seat table: counts, every seat stands on its own row (a stand-up spot), faces the pitch (< 60 deg), the prompt's hysteresis
//  5. landing: s2SurfaceAt on 500 random stand points = the row; a landing asked there lands on a row middle the walker accepts
//  6. budgets: the stands' pieces (steps + heads + chevrons <= 2,200 tris; benches <= 500), +0 draws (same mesh groups), the bowl's caps;
//     the rooftop zones carry every stair head as a keep-out; benches within 2.5 m of the parapet, >= 4 m clear walk beside them
//  7. the walk step's cost on a row with / without the stands (us)
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))},{filename:file});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const m=f=>load(path.join(base,f));
const L=m('lib/town/stadium2/layout.ts'),PT=m('lib/town/stadium2/parts.ts'),W=m('lib/town/stadium2/standsWalk.ts'),SS=m('lib/town/stadium2/standsSeats.ts'),SP=m('lib/town/stadium2/standsParts.ts'),S=m('lib/town/simulation.ts');
let n=0;const ok=(name,fn)=>{const t=Date.now();fn();n++;console.log('ok  ',name,'('+(Date.now()-t)+' ms)');};
const P=L.s2Params(),B=P.baseY,e=L.sideById('east'),uf=L.sideDepths(e).upperFront-e.inner,ab=uf+P.decks.aisle.depth,ST=P.stands,lead0=ab-ST.upper.lead.n*ST.upper.lead.tread,aisleH=L.upperRowTop(0),top=P.outer.top,mid=P.concourse.top;
const wp=(s,u,a)=>{const p=L.s2World(s,s.inner+u,a);return {x:p.x,z:p.z};};
const cp=(q,u,off)=>{const [dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,L.cornerCutT(q,dE,dN,off),dE,dN);return {x:p.x,z:p.z};};
/** the expected floor (local) of a stand point by the layout alone (no field code): lower / upper row + the aisle step */
function expect(u,aisle,layer){if(layer==='lower'){if(u<0)return aisle&&u>=-ST.lower.foot?ST.lower.half:0;const i=Math.floor(u),f=u-i;return L.lowerRowTop(i)+(aisle&&f>=.5?ST.lower.half:0);}
 if(u<ab)return aisle?aisleH+(Math.floor((u-lead0)/ST.upper.lead.tread)+1)*ST.upper.half:0;const j=Math.floor(u-uf),f=u-uf-j,t=L.upperRowTop(j);return aisle?j<P.upper.rows-1?t+(f>=.5?ST.upper.half:0):t+Math.floor(f*3)*(top-t)/3:t;}

// 1. the field follows the layout
function fieldSweep(label){let k=0,rnd=1;const R=()=>(rnd=(rnd*16807)%2147483647)/2147483647;
 for(const s of L.s2Params().sides)for(let i=0;i<120;i++){const u=R()*13.9+.05,a=(R()*2-1)*(s.span-1),p=wp(s,u,a),H=W.standAt(p.x,p.z,1);if(!H||H.kind==='hole'||H.kind==='wall')continue;/* merge-b: a wing wall's thickness is solid */
  const aisle=L.standAisles(s).lower.some(([a0,a1])=>a>a0&&a<a1);assert.ok(Math.abs(H.h-expect(u,aisle,'lower'))<1e-6,label+' lower '+s.id+' u '+u.toFixed(2)+' a '+a.toFixed(2)+': '+H.h+' vs '+expect(u,aisle,'lower'));k++;
  const u2=ab+R()*12.9+.05,p2=wp(s,u2,a),H2=W.standAt(p2.x,p2.z,20);if(H2&&H2.kind!=='hole'&&H2.kind!=='wall'){const ai=L.standAisles(s).upper.some(([a0,a1])=>a>a0&&a<a1);assert.ok(Math.abs(H2.h-expect(u2,ai,'upper'))<1e-6,label+' upper '+s.id);k++;}}
 for(const q of L.s2Corners())for(let i=0;i<120;i++){const t=R(),u=R()*13.9+.05,[dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,t,dE,dN),H=W.standAt(p.x,p.z,1);
  if(H&&H.kind!=='hole'&&H.kind!=='wall'){assert.equal(H.q.id,q.id);assert.ok(Math.abs(H.u-u)<.06,label+' corner ring u '+H.u+' vs '+u);/* layout cornerRing: ~2-5 cm near a facet joint */if(Math.abs(u-Math.round(u))>.07)assert.ok(Math.abs(H.h-expect(u,false,'lower'))<1e-6,label+' corner lower '+q.id+' u '+u.toFixed(2));k++;}
  const u2=ab+R()*12.9+.05,[e2,n2]=L.cornerDU(q,u2),p2=L.cornerXZ(q,t,e2,n2),H2=W.standAt(p2.x,p2.z,20);if(H2&&Math.abs(u2-uf-Math.round(u2-uf))>.07&&Math.abs(u2-ab)>.07&&Math.abs((u2-uf)%.5)>.07&&Math.abs((u2-uf)%.5-.5)>.07){assert.ok(Math.abs(H2.h-expect(u2,L.inCornerAisle(q,p2.x,p2.z),'upper'))<1e-6,label+' corner upper '+q.id+' u '+u2.toFixed(2));k++;}}
 return k;}
ok('the field = the layout (rows, steps, corners; 1,900+ points) and it follows a changed corner (spans + vomitory) after s2Configure',()=>{
 const k=fieldSweep('base');assert.ok(k>1200,'sampled '+k);const c0=SS.s2SeatCount();
 const S0=L.S2_PARAMS,sides=S0.sides.map(s=>s.axis==='z'?{...s,span:34}:{...s,span:52});L.s2Configure({sides,corner:{...S0.corner,vomHalf:5}});
 try{const q=L.s2Corners()[1],C=L.cornerC(q);assert.equal(C.cx,34);const [dE,dN]=L.cornerDU(q,6.5),p=L.cornerXZ(q,.2,dE,dN),H=W.standAt(p.x,p.z,1);assert.equal(H.q.id,q.id);assert.equal(H.row,6);assert.ok(Math.abs(H.h-L.lowerRowTop(6))<1e-9,'a moved corner row');
  const k2=fieldSweep('changed');assert.ok(k2>1200);const c1=SS.s2SeatCount();assert.notEqual(c1.corner,c0.corner,'the corner seats follow');console.log('     corner seats '+c0.corner+' -> '+c1.corner+' with spans 52 / 34');}
 finally{L.s2Configure(null);}});

// the joined world (as stadium2-walk.cjs) and the walker with the stands installed
const WORLD=process.env.S2W_LOAD?JSON.parse(fs.readFileSync(process.env.S2W_LOAD,'utf8')):JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"require(process.argv[1]).loadIslandWorld(process.argv[2],{search:'?look=comic&lag_stadium2=1'}).then(e=>{const W=e.world,inA=o=>o.x>-440&&o.x<-110&&o.z>-200&&o.z<90;process.stdout.write(JSON.stringify({obs:e.obstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,...(o.pocket?{pocket:true}:{}),...(o.stepAccess?{stepAccess:true}:{})})),roofs:[...W.buildings,...W.walkSurfaces].filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,...(o.stepAccess?{stepAccess:true}:{})})),props:W.roofObstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,floor:o.floor,top:o.top})),canopies:W.canopies.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,overhead:true}))}));})",path.join(base,'scripts/island-world-load.cjs'),base],{maxBuffer:1<<28,encoding:'utf8',stdio:['ignore','pipe','ignore']}));
if(process.env.S2W_DUMP)fs.writeFileSync(process.env.S2W_DUMP,JSON.stringify(WORLD));
const RT=m('lib/town/rooftopTravel.ts');LAND.S2RT.walk=W.S2_STANDS_WALK;LAND.S2RT.seats=SS.S2_STANDS_SEATS;
const travel=RT.createRooftopTravel(WORLD.roofs,WORLD.obs,{x:P.centre.x,z:P.centre.z},WORLD.props,()=>0,[],WORLD.canopies);
ok('the joined world: the lower deck colliders start at row '+ST.colliderFrom+' (rows 0-1 are walked), the parapets open at the aisles',()=>{
 const own=PT.s2Colliders().filter(c=>c.id.startsWith('lower-'));assert.ok(own.every(c=>WORLD.obs.some(o=>Math.abs(o.x-c.x)<1e-6&&Math.abs(o.z-c.z)<1e-6)));
 for(const s of P.sides)for(const [a0,a1] of L.standAisles(s).lower){const p=wp(s,14.05,(a0+a1)/2);assert.ok(!WORLD.props.some(r=>S.insideObstacle(p.x,p.z,r,0)&&r.top>B+mid),'mid parapet open at '+s.id+' '+a0);}});

function climb(from,h0,legs,label,mode='walk'){const p={...from},v={x:0,z:0};travel.reset(p.x,p.z,B+h0);let maxH=-Infinity;
 for(const [i,l] of legs.entries()){let f=0,stuck=0,last={...p};
  for(;f<30*90;f++){const dx=l.to.x-p.x,dz=l.to.z-p.z,dist=Math.hypot(dx,dz);if(dist<.35)break;travel.update(1/30,p,v,{x:dx/dist,z:dz/dist,sprint:false},mode);maxH=Math.max(maxH,travel.state.height);
   assert.ok(!travel.state.falling&&!travel.state.impact&&!travel.state.recovery,label+' leg '+i+': fell at '+p.x.toFixed(2)+','+p.z.toFixed(2)+' h '+(travel.state.height-B).toFixed(2));
   if(f%30===29){stuck=Math.hypot(p.x-last.x,p.z-last.z)<.3?stuck+1:0;last={...p};if(stuck>=2)break;}}
  if(l.stop)return {p,h:travel.state.height-B,maxH:maxH-B};
  assert.ok(f<30*90&&stuck<2,label+' leg '+i+': stuck at '+p.x.toFixed(2)+','+p.z.toFixed(2)+' h '+(travel.state.height-B).toFixed(2)+' (to '+l.to.x.toFixed(1)+','+l.to.z.toFixed(1)+')');
  if(l.h!==undefined)assert.ok(Math.abs(travel.state.height-(B+l.h))<.06,label+' leg '+i+': floor '+(travel.state.height-B).toFixed(2)+' m, expected '+l.h);}
 return {p,h:travel.state.height-B,maxH:maxH-B};}
/** a ring (fixed u) all the way round as points 1.5 m apart: east (a up) -> se -> south (a down) -> sw -> west (a down) -> nw -> north (a up) -> ne */
function ring(u){const pts=[],S=id=>L.sideById(id),cs=id=>L.s2Corners().find(q=>q.id===id),add=p=>pts.push(p);
 const side=(s,a0,a1)=>{const n=Math.ceil(Math.abs(a1-a0)/1.5);for(let k=0;k<n;k++)add({...wp(s,u,a0+(a1-a0)*k/n),place:s.id,a:a0+(a1-a0)*k/n});};
 const corner=(q,t0,t1)=>{const [dE,dN]=L.cornerDU(q,u);for(let k=0;k<24;k++){const t=t0+(t1-t0)*k/24,p=L.cornerXZ(q,t,dE,dN);add({x:p.x,z:p.z,place:q.id,t});}};
 side(S('east'),-56,56);corner(cs('se'),0,1);side(S('south'),38,-38);corner(cs('sw'),1,0);side(S('west'),56,-56);corner(cs('nw'),0,1);side(S('north'),-38,38);corner(cs('ne'),1,0);return pts;}
function along(pts,from,to,h){const near=p=>{let b=0,d=Infinity;for(const [i,q] of pts.entries()){const dd=Math.hypot(q.x-p.x,q.z-p.z);if(dd<d){d=dd;b=i;}}return b;};let i=near(from);const j=near(to),N=pts.length,fw=(j-i+N)%N,st=fw<=N/2?1:-1,out=[];
 while(i!==j){i=(i+st+N)%N;out.push({to:{x:pts[i].x,z:pts[i].z},h});}return out;}
const midRing=ring(19.5),crossRing=ring(9.4);
const voms=[];for(const s of L.deckSides()){const F=L.deckFrame(s);for(const v of F.voms)voms.push({s,v,a:v.af-v.dir*1.5,F});}/* stadium-shape4: the vomitory climbs ALONG the mid concourse (foot af -> top at, landing at..ae onto the aisle) */
/** the full climb to the rooftop (legs) from a lower aisle at (s, a) to an upper aisle head (side frame or corner) */
function fullClimb(lowS,lowA,upper){const legs=[],start=wp(lowS,-2.5,lowA);legs.push({to:wp(lowS,-1,lowA),h:0},{to:wp(lowS,13.75,lowA)},{to:wp(lowS,15,lowA),h:mid},{to:wp(lowS,19.5,lowA),h:mid});
 const here=wp(lowS,19.5,lowA),foot0=upper.side?wp(upper.side,9.4,upper.a):cp(upper.q,9.4,0);let vm=voms[0],vd=Infinity;/* the vomitory nearest the target aisle on the cross ring (the skybox's chairs fill the east cross aisle over +-13) */
 for(const v of voms){const pa=along(crossRing,wp(v.s,9.4,(v.v.at+v.v.ae)/2),foot0,0).length;if(pa<vd){vd=pa;vm=v;}}
 const V=vm.v,ud=(V.d0+V.d1)/2-vm.s.inner,am=(V.at+V.ae)/2;legs.push(...along(midRing,here,wp(vm.s,19.5,vm.a),mid),{to:wp(vm.s,ud,vm.a),h:mid},{to:wp(vm.s,ud,V.af-V.dir*.2)},{to:wp(vm.s,ud,am),h:aisleH},{to:wp(vm.s,10,am),h:aisleH},{to:wp(vm.s,9.4,am),h:aisleH});
 const foot=upper.side?wp(upper.side,9.4,upper.a):cp(upper.q,9.4,0);legs.push(...along(crossRing,wp(vm.s,9.4,am),foot,aisleH),{to:foot,h:aisleH});
 const up=upper.side?[wp(upper.side,lead0-.65,upper.a),wp(upper.side,23.85,upper.a),wp(upper.side,25.5,upper.a)]:[cp(upper.q,lead0-.65,0),cp(upper.q,23.85,0),cp(upper.q,25.5,0)];
 legs.push({to:up[0],h:aisleH},{to:up[1]},{to:up[2],h:top});return {start,legs};}
const climbs=[];
for(const s of P.sides)ok('full climb '+s.id+': pitch side -> lower aisle -> mid concourse -> vomitory -> cross aisle -> upper aisle(s) -> ROOFTOP and back down, never falls / stuck',()=>{
 const la=ST.lower.aisles[s.id][0];for(const ua of ST.upper.aisles[s.id]){const {start,legs}=fullClimb(s,la,{side:s,a:ua});const r=climb(start,0,legs,s.id+' up '+ua);
  const back=[...legs].reverse().slice(1).concat([{to:start,h:0}]);climb(r.p,top,back,s.id+' down '+ua);climbs.push(s.id+':'+ua);}});
for(const q of L.s2Corners())ok('full climb corner '+q.id+': ... -> the corner aisle -> ROOFTOP and back down',()=>{
 const s=L.sideById(q.sx>0?'east':'west'),la=ST.lower.aisles[s.id][q.sz>0?ST.lower.aisles[s.id].length-1:0],{start,legs}=fullClimb(s,la,{q});const r=climb(start,0,legs,q.id+' up');
 climb(r.p,top,[...legs].reverse().slice(1).concat([{to:start,h:0}]),q.id+' down');climbs.push(q.id);});
ok('stadium-fix9 (owner A): rides take the stepped aisles (a bike climbs an upper aisle and a lower aisle from its foot, never a silent wall); walking a row end-to-end along it',()=>{
 const s=e,a=ST.upper.aisles.east[1];let r=climb(wp(s,9.4,a),aisleH,[{to:wp(s,15,a),stop:true}],'bike up','bike');assert.ok(r.maxH>aisleH+1,'bike climbed only to '+r.maxH);
 r=climb(wp(s,-3,ST.lower.aisles.east[1]),0,[{to:wp(s,6,ST.lower.aisles.east[1]),stop:true}],'bike lower','bike');assert.ok(r.maxH>1,'bike climbed only to '+r.maxH);
 // a walker on row 6 walks along from aisle 21 to aisle 39 at a constant floor (no bounce)
 const h6=L.lowerRowTop(6);r=climb(wp(s,-2,21),0,[{to:wp(s,-1,21),h:0},{to:wp(s,6.25,21),h:L.lowerRowTop(5)+ST.lower.half},{to:wp(s,6.25,23),h:h6},{to:wp(s,6.25,37),h:h6}],'row walk');
 // and cannot step up a row off an aisle
 r=climb(r.p,h6,[{to:wp(s,9,30),stop:true}],'off-aisle climb');assert.ok(r.maxH<h6+.05,'stepped off-aisle onto '+r.maxH);});

ok('stadium-fix10 (owner A): EVERY lower aisle (all sides), up from the pitch-side walk to row 12 and back down, on foot, bike and scooter; every upper aisle up from the cross aisle on bike and scooter (never a silent wall)',()=>{
 const lt=L.lowerRowTop(12)-.6;let n=0;
 for(const s of P.sides)for(const a of ST.lower.aisles[s.id])for(const mode of ['walk','bike','scooter']){const r=climb(wp(s,-3,a),0,[{to:wp(s,12.2,a),stop:true}],s.id+' lower '+a+' '+mode,mode);
  assert.ok(r.h>lt,s.id+' lower aisle '+a+' '+mode+' up: reached only '+r.h.toFixed(2)+' m');const d=climb(r.p,r.h,[{to:wp(s,-3,a),stop:true}],s.id+' lower '+a+' '+mode+' down',mode);
  assert.ok(d.h<.05,s.id+' lower aisle '+a+' '+mode+' down: stopped at '+d.h.toFixed(2)+' m');n++;}
 for(const s of P.sides)for(const a of ST.upper.aisles[s.id])for(const mode of ['bike','scooter']){const r=climb(wp(s,9.4,a),aisleH,[{to:wp(s,15,a),stop:true}],s.id+' upper '+a+' '+mode,mode);
  assert.ok(r.maxH>aisleH+1,s.id+' upper aisle '+a+' '+mode+': climbed only to '+r.maxH.toFixed(2));n++;}
 for(const q of L.s2Corners())for(const mode of ['bike','scooter']){const r=climb(cp(q,9.4,0),aisleH,[{to:cp(q,15,0),stop:true}],q.id+' corner aisle '+mode,mode);assert.ok(r.maxH>aisleH+1,q.id+' corner aisle '+mode+': climbed only to '+r.maxH.toFixed(2));
  const d=climb(r.p,r.h,[{to:cp(q,9.4,0),stop:true}],q.id+' corner aisle down '+mode,mode);assert.ok(d.h<aisleH+.05,q.id+' corner aisle '+mode+' down: stopped at '+d.h.toFixed(2));n++;}
 console.log('     aisle rides '+n);});

// 3. the flood (the walker's rules + the stands' step rule)
ok('flood: every seat row reached (no dead ends), no falls, the stands entered only on aisle steps, the rooftop only by a stair head',()=>{
 const grid=(list,cell=4)=>{const g=new Map();for(const o of list){for(let i=Math.floor((o.x-o.w/2-1)/cell);i<=Math.floor((o.x+o.w/2+1)/cell);i++)for(let k=Math.floor((o.z-o.d/2-1)/cell);k<=Math.floor((o.z+o.d/2+1)/cell);k++){const key=i+':'+k;if(!g.has(key))g.set(key,[]);g.get(key).push(o);}}return (x,z)=>g.get(Math.floor(x/cell)+':'+Math.floor(z/cell))??[];};
 const fp=o=>[o.x,o.z,o.w,o.d].join(':'),roofBy=new Map(WORLD.roofs.map(r=>[fp(r),r])),og=grid(WORLD.obs),pg=grid(WORLD.props),f=L.s2Footprint(),st=.3,R=.32;
 const blocked=(x,z,h,hb)=>{for(const q of pg(x,z))if((h>=q.floor-.2&&h<q.top||hb>=q.floor-.2&&hb<q.top)&&S.insideObstacle(x,z,q,R))return true;const elev=h>B+1;
  for(const o of og(x,z)){if(!S.insideObstacle(x,z,o,R))continue;const b=roofBy.get(fp(o));if(b?b.height>hb+.35:!elev)return true;}return false;};
 const kind=(x,z,h)=>{const H=W.standAt(x,z,h-B);return H&&H.in?H.kind:null;};
 const seen=new Set(),key=(x,z,h)=>Math.round(x/st)+':'+Math.round(z/st)+':'+Math.round(h*10),falls=[],badEntry=[],rimFrom=new Map(),q=[],rows=new Set();
 const push=(x,z,h)=>{const k=key(x,z,h);if(seen.has(k))return;seen.add(k);q.push([x,z,h]);};
 for(const g of L.s2Gates().filter(x=>x.passage))push(Math.round((g.x-g.outX*12)/st)*st,Math.round(g.z/st)*st,B);
 while(q.length){const [x,z,h]=q.pop(),k0=kind(x,z,h);for(const [dx,dz] of [[st,0],[-st,0],[0,st],[0,-st]]){const nx=x+dx,nz=z+dz;if(nx<f.minX+.7||nx>f.maxX-.7||!L.inS2Bowl(nx,nz,.7))continue;
  if(Math.abs(nx-P.centre.x)<e.inner-3&&Math.abs(nz-P.centre.z)<L.sideById('north').inner-3)continue;/* the pitch (its walk is the ground) */
  const nh=travel.surface(nx,nz,h),k1=kind(nx,nz,h);if((k0||k1)&&Math.abs(nh-h)>ST.step)continue;if(!(k0||k1)&&nh>h+.41)continue;if(blocked(nx,nz,h,Math.max(h,nh)))continue;
  if(h-nh>1){falls.push([nx,nz,h-B,nh-B]);continue;}
  if((k1==='row'||k1==='step')&&!(k0==='row'||k0==='step')&&k1!=='step')badEntry.push([nx,nz,h-B,nh-B,k0]);
  if(Math.abs(nh-B-top)<.05&&Math.abs(h-B-top)>.05){const H=W.standAt(x,z,h-B);rimFrom.set(key(nx,nz,nh),H&&H.in&&H.kind==='step'?'aisle':'other@'+(h-B).toFixed(2));}
  if(k1==='row'||k1==='step'){const H=W.standAt(nx,nz,h-B);rows.add(H.layer+(H.side?H.side.id:H.q.id)+':'+H.row);}
  push(nx,nz,nh);}}
 console.log('     flood '+seen.size+' cells; rows reached '+rows.size+'; rooftop entries: '+[...new Set(rimFrom.values())].join(', '));
 assert.equal(falls.length,0,'falls: '+JSON.stringify(falls.slice(0,4)));assert.equal(badEntry.length,0,'stands entered off an aisle: '+JSON.stringify(badEntry.slice(0,4)));
 const other=[...rimFrom.values()].filter(v=>v!=='aisle');/* the two rim stairs (E / W, sibling: canopy steps) are the only other way */
 assert.ok(other.every(v=>{const hh=+v.split('@')[1];return hh>L.upperRowTop(14)&&hh<top;}),'rooftop reached from: '+[...new Set(other)].join(','));
 // every seat's row (side / corner + deck + row) is reached
 const need=new Set();SS.s2EachSeat((x,z,_y,h,_c,kind,row)=>{if(kind==='rim')return;const H=W.standAt(x,z,h);need.add(H.layer+(H.side?H.side.id:H.q.id)+':'+H.row);});
 const miss=[...need].filter(r=>!rows.has(r));assert.equal(miss.length,0,'rows never reached: '+miss.slice(0,8).join(' '));});

// 4. the seat table
ok('seats: count, each on its own row (stand-up spot), facing the pitch within 60 deg; the rooftop benches on the rim',()=>{
 const c=SS.s2SeatCount();console.log('     seats '+JSON.stringify(c));assert.ok(c.lower>7000&&c.upper>6000&&c.corner>2500&&c.rim>=16*3*3-1);
 let bad=0,worst=0;SS.s2EachSeat((x,z,yaw,h,_c,kind)=>{const fx=Math.sin(yaw),fz=Math.cos(yaw),tx=P.centre.x-x,tz=P.centre.z-z,l=Math.hypot(tx,tz),ang=Math.acos(Math.max(-1,Math.min(1,(fx*tx+fz*tz)/l)))*180/Math.PI;worst=Math.max(worst,ang);
  if(ang>60)bad++;if(kind==='rim'){assert.ok(Math.abs(travel.surface(x,z,B+top)-B-top)<.01,'rim seat on the rim');return;}const H=W.standAt(x,z,h);if(!H||!H.in||(H.kind!=='row'&&H.kind!=='step')||Math.abs(H.h-h)>.4)bad++;});
 console.log('     worst facing '+worst.toFixed(1)+' deg');assert.equal(bad,0);});
ok('seat prompt: the nearest free seat only, never a carded / taken one, no flicker walking a row or standing between two seats (hysteresis)',()=>{
 const s=e,h=L.upperRowTop(8),seq=[];for(let a=-13;a<=13;a+=.05){const p=wp(s,uf+8.5,a),st=SS.s2NearestSeat(p.x,p.z,B+h,new Set(),2.1);seq.push(st?.id??null);}
 const blocks=[];for(const id of seq)if(blocks[blocks.length-1]!==id)blocks.push(id);assert.equal(new Set(blocks).size,blocks.length,'a seat offered twice (flicker)');
 const p=wp(s,uf+8.6,.3),ids=new Set();for(let i=0;i<40;i++){const q2=wp(s,uf+8.6,.3+(i%2?.06:-.06));ids.add(SS.s2NearestSeat(q2.x,q2.z,B+h,new Set(),2.1)?.id);}assert.equal(ids.size,1,'jitter between two seats');void p;
 const t=SS.s2NearestSeat(wp(s,uf+8.6,0).x,wp(s,uf+8.6,0).z,B+h,new Set(),2.1);assert.ok(t);const t2=SS.s2NearestSeat(t.x,t.z,B+h,new Set([t.id]),2.1);assert.ok(t2&&t2.id!==t.id,'a taken seat is skipped');
 // friends: a seated pose on any seat snaps back to it (stadiumSeatShare seatAt: reach .35, no hysteresis)
 let k=0;SS.s2EachSeat((x,z,_y,hh,carded)=>{if(carded||k++%97)return;const r=SS.s2NearestSeat(x,z,B+hh,undefined,.35);assert.ok(r&&Math.hypot(r.x-x,r.z-z)<1e-6,'seatAt '+x+','+z);});});

// 5. landing
ok('landing: s2SurfaceAt over 500 random stand points = the row under it; a landing asked there lands on a row middle the walker accepts',()=>{
 let rnd=7,okN=0;const R=()=>(rnd=(rnd*16807)%2147483647)/2147483647;for(let i=0;okN<500&&i<5000;i++){const s=P.sides[i%4],upper=R()<.5,u=upper?ab+.1+R()*12.8:R()*7.9,a=(R()*2-1)*(s.span-2),p=wp(s,u,a),H=W.standAt(p.x,p.z,Infinity);
  if(!H||H.kind!=='row')continue;const sa=W.s2SurfaceAt(p.x,p.z);assert.ok(sa&&Math.abs(sa.y-B-H.h)<1e-6&&sa.layer===(upper?'upper':'lower'),'surface at '+p.x+','+p.z);
  const r=W.s2StandsLandAt(p.x,p.z);if(!r)continue;assert.ok(travel.canLand(r.x,r.z,Infinity),'canLand '+r.x+','+r.z);const y=travel.surface(r.x,r.z,Infinity);assert.ok(Math.abs(y-B-H.h)<1e-6,'lands on the row');okN++;}
 assert.ok(okN>=500,'landed '+okN);});

// 6. budgets + rooftop zones
ok('budgets: stands pieces (steps/heads/chevrons <= 2,200, benches <= 500), +0 draws, the bowl caps; rooftop keep-outs + bench strip',()=>{
 const parts=SP.s2StandsParts(),tri=p=>p.pos.length/9,benchC=new Set(['#a67d55','#385a4e']),steps=parts.filter(p=>!benchC.has(p.c)).reduce((s,p)=>s+tri(p),0),benches=parts.filter(p=>benchC.has(p.c)).reduce((s,p)=>s+tri(p),0);
 const all=PT.s2Parts(),tot=all.parts.reduce((s,p)=>s+PT.partTris(p),0),cards=all.parts.filter(p=>p.kind==='card').length,groups=new Set(all.parts.map(p=>p.group));
 console.log('     stands steps '+steps+' tris, benches '+benches+' tris; bowl parts '+tot+' tris ('+cards+' cards); mesh groups '+[...groups].join(','));
 assert.ok(steps<=2200,'steps '+steps);assert.ok(tot<=24000,'the whole bowl '+tot+' > 24,000 tris (coordinator Dec 11: every piece in its own cap, the bowl <= 24,000; trim crowd cards first)');assert.ok(benches<=500,'benches '+benches);assert.ok(parts.every(p=>groups.has(p.group)));
 const Z=L.s2RooftopZones(),R=ST.rim;for(const s of P.sides){const z=Z.find(v=>v.id===s.id);for(const [a0,a1] of L.standAisles(s).upper)assert.ok(z.keepOut.some(k=>k.a0<=a0&&k.a1>=a1),'keep-out '+s.id+' '+a0);
  for(const c of R.groups[s.id]){const g0=c-(R.benches*R.benchW+(R.benches-1)*R.benchGap)/2,g1=-g0+2*c;assert.ok(!z.keepOut.some(k=>k.a1>g0&&k.a0<g1),'bench group '+s.id+' '+c+' in a keep-out');}
  const D=L.sideDepths(s),benchBack=D.outerStart+.35+R.off+R.depth;assert.ok(benchBack-(D.outerStart+.35)<=2.5,'within 2.5 m');assert.ok(z.walk.d1-benchBack>=4,'clear walk '+(z.walk.d1-benchBack));}
 for(const q of L.s2Corners())assert.ok(Z.find(v=>v.id===q.id).keepOut?.length,'corner keep-out');});

// ROUND3 R1 (Dec 12 2026; audit #1: the rooftop "is still a wide pale deck"; owner: "greenery and gardens", "space to sit and watch the
// game too"): the rooftop garden + watch terraces. Budget, keep-outs, the walk strip, the counts, no lane / planter left.
ok('round3-R1: rooftop dress <= 884 tris and the bowl <= 24,000; no lane lines / planters; lawns, hedges, 16 trees, 16 decks, 12 parasols, 2 boards',()=>{
 const tris=SP.s2RooftopTris(),all=PT.s2Parts(),tot=all.parts.reduce((s,p)=>s+PT.partTris(p),0),g=SP.s2RoofGarden();
 console.log('     rooftop dress '+tris+' tris; bowl '+tot+'; lawns '+g.lawns.length+', trees '+g.trees.length+', decks '+g.decks.length+', parasols '+g.parasols.length+', boards '+g.boards.length);
 assert.ok(tris<=884,'rooftop dress '+tris);assert.ok(tot<=24000,'bowl '+tot);
 assert.equal(SP.S2_ROOF_DRESS.lane,undefined,'the walking lane is gone');assert.equal(SP.S2_ROOF_DRESS.planter,undefined,'the planters are gone');assert.equal(SP.s2RoofPlanters,undefined);
 assert.ok(!SP.s2RooftopParts().some(p=>p.c==='#d9d0bc'),'no planter boxes (wall role) on the roof');
 assert.ok(g.lawns.length>=1&&g.lawns.length<=3,'lawns '+g.lawns.length);/* ROUND4-Q2 (owner Dec 13: "the grass on top of building needs to go all the way around"): one ring, broken only under the two screens */{const Rp=SP.s2RimPath();for(const s of P.sides)assert.ok(g.lawns.some(l=>l.pieces.some(p=>Rp.edges[p.e].side?.id===s.id)),'green on '+s.id);for(const q of L.s2Corners())assert.ok(g.lawns.some(l=>l.pieces.some(p=>Rp.edges[p.e].q?.id===q.id)),'green round corner '+q.id);}
 assert.equal(g.trees.length,16);assert.equal(g.decks.length,16);assert.equal(g.parasols.length,12);assert.equal(g.boards.map(b=>b.shape).sort().join(),'back4,triangle');});
ok('round3-R1: every lawn / hedge / tree clear of the keep-outs (+0.6), the strut discs and the roundels; trees off the lamp banks, behind the benches, under 3.5 m',()=>{
 const Z=L.s2RooftopZones(),g=SP.s2RoofGarden(),G=SP.S2_ROOF_DRESS.garden,RD=SP.S2_ROOF_DRESS.roundel,rnd=SP.s2RoofRoundels(),masts=L.s2RoofMasts(),Ln=SP.s2RoofLines();
 const loc=(s,x,z)=>{const o=L.s2World(s,0,0),ta=L.s2World(s,0,1),td=L.s2World(s,1,0);return {d:(x-o.x)*(td.x-o.x)+(z-o.z)*(td.z-o.z),a:(x-o.x)*(ta.x-o.x)+(z-o.z)*(ta.z-o.z)};};
 const feet=masts.flatMap(m=>m.feet);let pts=0;
 for(const l of g.lawns)for(const p of l.pieces){const E=Ln.R.edges[p.e];for(let i=0;i<=20;i++){const s=typeof p.s0==='number'&&typeof p.s1==='number'?p.s0+(p.s1-p.s0)*i/20:null;
   for(const [P0,P1] of [[Ln.A,Ln.C]])for(let k=0;k<=4;k++){const a=s===null?null:SP.rimAt(P0,p.e,s),c=s===null?null:SP.rimAt(P1,p.e,s);
    const a0=SP.rimAt(P0,p.e,p.s0),a1=SP.rimAt(P0,p.e,p.s1),c0=SP.rimAt(P1,p.e,p.s0),c1=SP.rimAt(P1,p.e,p.s1),f=i/20,A=a??{x:a0.x+(a1.x-a0.x)*f,z:a0.z+(a1.z-a0.z)*f},C=c??{x:c0.x+(c1.x-c0.x)*f,z:c0.z+(c1.z-c0.z)*f};
    const x=A.x+(C.x-A.x)*k/4,z=A.z+(C.z-A.z)*k/4;pts++;
    for(const r of rnd)assert.ok(Math.hypot(x-r.x,z-r.z)>=RD.r+RD.ring,'lawn '+l.id+' on roundel '+r.id);
    for(const f2 of feet)assert.ok(Math.hypot(x-f2.x,z-f2.z)>=L.S2_ROOF_MAST.keep,'lawn '+l.id+' over a strut foot');
    if(E.side){const zz=Z.find(v=>v.id===E.side.id),pp=loc(E.side,x,z);/* ROUND4-Q2: the stair heads open at the inner parapet (6.9 m inside): the lawn runs past their keep-outs */assert.ok(pp.d>=zz.walk.d1-1e-6,'lawn in the walk strip');}}}}
 console.log('     lawn sample points '+pts);
 for(const t of g.trees){const q=L.cornerOf(t.x,t.z);if(q)continue;const s=P.sides.find(v=>t.id.startsWith(v.id)),p=loc(s,t.x,t.z),z=Z.find(v=>v.id===s.id),D=L.sideDepths(s);
  for(const kk of z.keepOut)assert.ok(p.a+G.tree.c1.r<=kk.a0-G.keep+1e-6||p.a-G.tree.c1.r>=kk.a1+G.keep-1e-6,'tree '+t.id+' canopy in a keep-out');
  assert.ok(p.d>D.outerStart+8,'tree '+t.id+' behind the benches');
  for(const m of masts){const c=m.feet.reduce((a,f)=>({x:a.x+f.x/m.feet.length,z:a.z+f.z/m.feet.length}),{x:0,z:0}),pc=loc(s,c.x,c.z);if(Math.abs(pc.d-p.d)>20)continue;
   assert.ok(Math.abs(pc.a-p.a)>=L.S2_ROOF_MAST.w/2+G.tree.c1.r-1e-6,'tree '+t.id+' under bank '+m.id);}}
 assert.ok(G.tree.top<3.5,'trees under 3.5 m (the flight holds stand)');
 const roof=SP.s2RooftopParts(),ymax=Math.max(...roof.flatMap(p=>p.pos.filter((_,i)=>i%3===1)));assert.ok(ymax<=B+top+3.5,'nothing on the roof over 3.5 m: '+(ymax-B-top).toFixed(2));});
ok('round3-R1: the inner walk stays clear (hedges / trees outside the route; parasol poles + boards on their decks); garden rails never a landing floor',()=>{
 const rails=SP.s2RoofGardenRails(),Z=L.s2RooftopZones();for(const r of rails)assert.ok(Math.min(r.w,r.d)<.9,'rail '+r.id+' '+r.w.toFixed(2)+'x'+r.d.toFixed(2)+' would be a landing floor');
 const loc=(s,x,z)=>{const o=L.s2World(s,0,0),ta=L.s2World(s,0,1),td=L.s2World(s,1,0);return {d:(x-o.x)*(td.x-o.x)+(z-o.z)*(td.z-o.z),a:(x-o.x)*(ta.x-o.x)+(z-o.z)*(ta.z-o.z)};};let n=0;
 for(const r of rails){if(L.cornerOf(r.x,r.z))continue;const s=P.sides.find(v=>{const p=loc(v,r.x,r.z);return Math.abs(p.a)<=v.span+1&&p.d>L.sideDepths(v).outerStart-1&&p.d<v.wall+1;});assert.ok(s,r.id+' off the rim');
  const z=Z.find(v=>v.id===s.id),D=L.sideDepths(s),p=loc(s,r.x,r.z),pd=(s.axis==='x'?r.w:r.d)/2;n++;
  if(r.id==='roof-parasol'||r.id==='roof-board')assert.ok(p.d+pd<=D.outerStart+.35+SP.S2_ROOF_DRESS.garden.deck.dep,r.id+' off its deck');
  else assert.ok(p.d-pd>=z.walk.d1-1e-6,r.id+' in the walk strip on '+s.id+' at d '+p.d.toFixed(2));}
 assert.ok(n>30,'side rails '+n);});
// ROUND3 R1, owner Dec 12 ("fix the lines of the roof. they don't line up"): every line round the rim comes from ONE rim path (mitred offsets)
ok('round3-R1 rooftop lines: one rim path; every band line closes with 0 breaks (shared ends <= 2 cm at every join + facet), the route width constant +-5 cm, lawn pieces chain end to end, joints on one bay rule ending on the route edges',()=>{
 const Ln=SP.s2RoofLines(),R=Ln.R,n=R.edges.length,G=SP.S2_ROOF_DRESS.garden,d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const segDist=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz,f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l2));return Math.hypot(p.x-a.x-dx*f,p.z-a.z-dz*f);};
 const lineDist=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z;return Math.abs((p.x-a.x)*dz-(p.z-a.z)*dx)/Math.hypot(dx,dz);};
 const onPath=(p,L)=>Math.min(...L.map((a,i)=>segDist(p,a,L[(i+1)%n])));
 assert.equal(n,24,'24 edges: 4 corners x 5 facets + 4 straights');
 // the straights' path edges sit at their side's exact depths (the outline is the layout's)
 for(let e=0;e<n;e++){const s=R.edges[e].side;if(!s)continue;const D=L.sideDepths(s),o=L.s2World(s,0,0),td=L.s2World(s,1,0),dd=p=>(p.x-o.x)*(td.x-o.x)+(p.z-o.z)*(td.z-o.z);
  for(const [Lp,want] of [[R.inner,D.outerStart+.35],[R.wall,s.wall],[Ln.A,D.outerStart+.35+G.route],[Ln.B,s.wall-.3-G.out]])for(const v of [Lp[e],Lp[(e+1)%n]])assert.ok(Math.abs(dd(v)-want)<1e-6,s.id+' path depth '+dd(v)+' != '+want);}
 // each band line: every edge's end = the next edge's start (a closed polyline: 0 breaks), and each edge parallel to its base edge at the band's distance
 let breaks=0,wmin=Infinity,wmax=-Infinity;
 for(const [name,Lp,base,h] of [['I0',Ln.I0,R.inner,.02],['A route edge',Ln.A,R.inner,G.route],['B lawn edge',Ln.B,R.wall,.3+G.out],['C hedge back',Ln.C,R.wall,.45]]){
  for(let e=0;e<n;e++){const a=Lp[e],b=Lp[(e+1)%n],a0=base[e],b0=base[(e+1)%n];
   if(d(SP.rimAt(Lp,e,'v1'),SP.rimAt(Lp,(e+1)%n,'v0'))>.02)breaks++;
   for(const p of [a,b,{x:(a.x+b.x)/2,z:(a.z+b.z)/2}]){const w=lineDist(p,a0,b0);assert.ok(Math.abs(w-h)<=.05,name+' edge '+e+' is '+w.toFixed(3)+' m from its base (want '+h+')');if(name==='A route edge'){wmin=Math.min(wmin,w);wmax=Math.max(wmax,w);}}}}
 console.log('     route width '+wmin.toFixed(3)+' .. '+wmax.toFixed(3)+' m; breaks '+breaks);assert.equal(breaks,0);assert.ok(wmax-wmin<=.1&&Math.abs(wmin-G.route)<=.05,'route width');
 // lawns: consecutive pieces share their ends on A and B (<= 2 cm); a piece's ends lie on the A / B lines
 const g=SP.s2RoofGarden();let joins=0;
 for(const l of g.lawns){for(let k=0;k+1<l.pieces.length;k++){const p=l.pieces[k],q=l.pieces[k+1];for(const Lp of [Ln.A,Ln.B,Ln.C]){assert.ok(d(SP.rimAt(Lp,p.e,p.s1),SP.rimAt(Lp,q.e,q.s0))<=.02,'lawn '+l.id+' break at edge '+p.e);}joins++;}
  for(const p of l.pieces)for(const s of [p.s0,p.s1])for(const Lp of [Ln.A,Ln.B])assert.ok(onPath(SP.rimAt(Lp,p.e,s),Lp)<=.02,'lawn '+l.id+' off its line');}
 assert.ok(g.lawns.some(l=>new Set(l.pieces.map(p=>R.edges[p.e].side?'s':'c')).size===2),'a lawn carries on from a straight round a corner');
 // the drawn lawns: every lawn triangle vertex lies on A or B (within 2 cm)
 SP.s2RooftopParts();const lawnTris=[{pos:SP.s2RoofLawnPositions()}];/* ROUND4-Q7: the lawn is its own mesh on the island's grass material (no stripes): every one of its vertices lies on A or B */assert.ok(lawnTris[0].pos.length>0,'roof lawn triangles');assert.ok(!SP.s2RooftopParts().some(p=>p.c===SP.ROOF_LAWN_KEY),'the lawn is out of the paint batch');let off=0;/* round3-merge: the trees' lower cones + the tactics boards share the lawn green (R1): only the flush lawn plane (the mode height) counts */const yc=new Map();for(const p of lawnTris)for(let i=1;i<p.pos.length;i+=3){const k=p.pos[i].toFixed(3);yc.set(k,(yc.get(k)||0)+1);}const yL=+[...yc].sort((a,b)=>b[1]-a[1])[0][0];for(const p of lawnTris)for(let i=0;i<p.pos.length;i+=3){if(Math.abs(p.pos[i+1]-yL)>.005)continue;const v={x:p.pos[i],z:p.pos[i+2]};const dA=onPath(v,Ln.A),dB=onPath(v,Ln.B);if(Math.min(dA,dB)>.02)off++;}/* ROUND4-Q2: + the mown band's split line (round4-merge: the olive hedge edge starts 84 % from A to B) */
 assert.equal(off,0,'drawn lawn vertices off the A / B lines');
 // joints: every straight <-> corner join has one; each joint runs from I0 to A; equal bays per run (straight / corner) of 7.5 .. 12.5 m
 const J=SP.s2RoofJoints();for(let e=0;e<n;e++)if(R.edges[e].side)for(const v of ['v0','v1'])assert.ok(J.some(j=>j.e===e&&j.s===v),'joint at the join of edge '+e+' '+v);
 const runs=new Map();for(const j of J){const p=SP.rimAt(R.inner,j.e,j.s),key=R.edges[j.e].side?'s'+j.e:'c'+R.edges[j.e].q.id;if(!runs.has(key))runs.set(key,[]);runs.get(key).push(p);
  assert.ok(onPath(SP.rimAt(Ln.I0,j.e,j.s),Ln.I0)<=.02&&onPath(SP.rimAt(Ln.A,j.e,j.s),Ln.A)<=.02,'joint ends off the route lines');}
 for(const [k,ps] of runs){if(k[0]!=='s')continue;ps.sort((a,b)=>a.x-b.x||a.z-b.z);const gaps=ps.slice(1).map((p,i)=>d(p,ps[i]));const lo=Math.min(...gaps),hi=Math.max(...gaps);assert.ok(hi-lo<.02&&lo>=7.5&&hi<=12.5,'bays on '+k+': '+lo.toFixed(2)+'..'+hi.toFixed(2));}
 console.log('     joints '+J.length+'; lawn chains with joins '+joins);});
// 7. walk step cost on a row
ok('walk-step cost on a row, with / without the stands (us per step, 3000 steps)',()=>{
 const s=e,p0=wp(s,6.5,30),run=()=>{const p={...p0},v={x:0,z:0};travel.reset(p.x,p.z,B+L.lowerRowTop(6));const t=process.hrtime.bigint();for(let i=0;i<3000;i++){const dir=(i/300|0)%2?1:-1;travel.update(1/60,p,v,{x:0,z:dir,sprint:false},'walk');}return Number(process.hrtime.bigint()-t)/3000/1000;};
 /* the quickest of 6 (Dec 22 2026): one timing on a busy Mac came out red and green for the same code; the limit is the same */const best=()=>{let b=Infinity;for(let i=0;i<6;i++)b=Math.min(b,run());return b;};run();const on=best();const keep=LAND.S2RT.walk;LAND.S2RT.walk=null;run();const off=best();LAND.S2RT.walk=keep;console.log('     walk step '+off.toFixed(2)+' us (no stands) -> '+on.toFixed(2)+' us (on a row)');
 assert.ok(on<off+60,'walk step cost');});
// 8. the match atmosphere in the new bowl (owner: the crowd, the screen's score, the feed and the cheers): stadiumSit's want() measures the
//    distance to the switched centre with the switch ON too (it stayed Infinity: all of them dormant); sponsors / gate count / stadpre stay off
ok('atmosphere pin: want() sets dc with the switch on (before the switch-off-only block); the crowd / screen / feed / cheer radii cover the whole new bowl',()=>{
 const src=fs.readFileSync(path.join(base,'lib/town/stadiumSit.ts'),'utf8'),w=src.slice(src.indexOf('want(x:number'),src.indexOf('press(reduced'));
 assert.ok(/dc=Math\.hypot\(x-STADIUM\.x,z-STADIUM\.z\)/.test(w)&&w.indexOf('dc=Math.hypot')<w.indexOf('if(!STADIUM2)'),'dc set for both bowls');
 const far=Math.max(...[...SS.rimSeats().map(r=>Math.hypot(r.x-P.centre.x,r.z-P.centre.z)),...L.s2Corners().map(q=>{const [dE,dN]=L.cornerDU(q,L.cornerWallU(q)),p=L.cornerXZ(q,.5,dE,dN);return Math.hypot(p.x-P.centre.x,p.z-P.centre.z);})]);
 const CR=+/CROWD_RADIUS=(\d+)/.exec(fs.readFileSync(path.join(base,'lib/town/stadiumCrowd.ts'),'utf8'))[1],SR=+/SCREEN_RADIUS=(\d+)/.exec(src)[1];console.log('     farthest seat / rim corner '+far.toFixed(1)+' m; crowd radius '+CR+', screen '+SR);
 assert.ok(far<CR&&far<SR);});
console.log(n+' ok');
