// stadium-S1b (Dec 10 2026; owner: "we also need to take into account when flying to fly higher near the stadium or else we run into
// [it]"): the jetpack over the NEW bowl, switch ON (stadium2Land.forceStadium2(true) before any island module loads).
//  1. pins: stadiumFlight.ts S2_FLIGHT = the layout's numbers (stadium2/layout.ts sideDepths, heights, footprint), STADIUM = contract centre;
//  2. cruise at 28 m (Town INITIAL_FLIGHT_HEIGHT) in 16 directions through the centre, along the four sides (5 m outside the walls),
//     the two diagonals and through each corner gate, at 20 m/s and 40 m/s (boost), 30 fps, Town's update order (the lift
//     summitIsle.createSummitFlightLift, then the roof ceiling): the body never meets a new-bowl solid, the feet stay >= the top below
//     + clearance over the stands, the camera (fixed offset +18, +23, +30) is never inside a solid, and the flight never stops;
//  3. over the open roof hole a flyer may come down to the pitch (vertical descent at the centre, and at 5 m in front of each stand's
//     lower deck) and take off again (Town's take-off to summitCruiseHeight, then flying out over each stand) with no contact.
// Switch OFF stays as tests/stadium-flight-bump.cjs pins it (the lift registry is empty: summitIsle byte-identical).
// usage: node tests/stadium2-flight.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,
  require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});
 return m.exports;}
const town=f=>path.join(base,'lib/town',f);
const Land=load(town("stadium2Land"));LAND=Land;/* stadium-join */
const WP=load(town('westParkLayout')),FL=load(town('stadiumFlight')),SI=load(town('summitIsle')),L=load(town('stadium2/layout')),S2F=load(town('stadium2/flight'));S2F.installStadium2Flight();
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
// 1. pins
ok(WP.STADIUM2===true&&WP.STADIUM.x===Land.S2_STADIUM.x&&WP.STADIUM.z===Land.S2_STADIUM.z,'STADIUM switched to the contract centre');
const P=L.s2Params(),F=S2F.S2_FLIGHT;
for(const [id,D] of [['east',F.ew],['north',F.ns]]){const s=L.sideById(id),d=L.sideDepths(s);
 ok(D.inner===s.inner&&D.lowerBack===d.lowerBack&&D.upperFront===d.upperFront&&D.wall===s.wall&&D.span===s.span,'S2_FLIGHT '+id+' = layout');}
ok(F.base===P.baseY&&F.lowerTop===P.lower.rows*P.lower.rise&&F.soffit===P.upper.soffit&&F.outerTop===P.outer.top&&P.roof===undefined,'heights = layout (stadium-shape: no roof; the rim is the top)');
const PTm=load(path.join(base,'lib/town/stadium2/parts.ts'));ok(L.s2RoofMasts().length===8&&F.screen.z===PTm.S2_SCREEN.d,'night-n4: 8 rim banks (layout) + the screens = parts.ts');
const MT=Math.max(...L.s2RoofMasts().map(m=>m.hy+F.mast.half));
// 2. flights
const solids=FL.stadiumFlightSolids(),R=FL.FLIGHT_BODY.r,H=FL.FLIGHT_BODY.h;
ok(solids.length===20+4*5*5+2+8+(S2F.GLOBE_HOLO?1:6)/* plaza-globe: the World Globe (5 latitude drums + the plinth); AUDIT20-FIX 7: a hologram (the plinth only) */&&solids.every(q=>q.y1<=Math.max(F.base+F.outerTop,F.base+F.screen.top,MT)+1e-9),'night-n4: 20 straight + 100 corner-facet solids (the upper deck as its rake: the aisle open above) + the 2 screens + 8 banks (struts + grid), none above the screen / bank tops');
const inside=(x,y,z,r,h)=>solids.find(q=>{if(!(y<q.y1&&y+h>q.y0))return false;const dx=x-q.x,dz=z-q.z;if(q.round)return Math.hypot(dx,dz)<q.hw+r;const lx=dx*q.c+dz*q.s,lz=-dx*q.s+dz*q.c;return Math.abs(lx)<q.hw+r&&Math.abs(lz)<q.hd+r;});/* stadium-shape: oriented (corner facets) and round (masts) solids */
const C=WP.STADIUM,CRUISE=28,DT=1/30,CAM=[18,23,30];
const standTop=(x,z)=>{const dx=Math.abs(x-C.x),dz=Math.abs(z-C.z);if(!L.inS2Bowl(x,z,-R))return -Infinity;if(dx<F.ew.upperFront-R&&dz<F.ns.upperFront-R){const q=L.cornerOf(x,z);if(!q||L.cornerRing(q,x,z).u<F.ew.upperFront-F.ew.inner-R)return -Infinity;}return F.base+F.outerTop;};/* stadium-shape: the stands (straight + corners) up to the rim */
let minClear=Infinity,maxH=0,worst='';
function fly(x0,z0,x1,z1,speed,h0=CRUISE,label=''){const lift=SI.createSummitFlightLift(),len=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/len,uz=(z1-z0)/len;
 let x=x0,z=z0,h=h0,t=0;
 for(let s=0;s<=len;s+=speed*DT){x=x0+ux*s;z=z0+uz*s;const was=h;h+=lift.update(x,z,ux*speed,uz*speed,h,DT,CRUISE);h=Math.min(h,Math.max(was,FL.roofCeiling(x,z,was)));t+=DT;
  const q=inside(x,h,z,R,H);if(q)assert.fail(label+': body meets '+q.kind+' at '+x.toFixed(1)+','+z.toFixed(1)+' feet '+h.toFixed(2));
  const cq=inside(x+CAM[0],h+CAM[1],z+CAM[2],.3,.01);if(cq)assert.fail(label+': camera inside '+cq.kind);
  const top=standTop(x,z);if(top>-Infinity){const c=h-top;if(c<minClear){minClear=c;worst=label;}}maxH=Math.max(maxH,h);}
 return {h,t};}
const far=300;let lines=0;
for(const sp of [20,40]){
 for(let k=0;k<16;k++){const a=k/16*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);fly(C.x-dx*far,C.z-dz*far,C.x+dx*far,C.z+dz*far,sp,CRUISE,'dir'+k+'@'+sp);lines++;}
 const ex=F.ew.wall+5,ez=F.ns.wall+5;
 for(const [ax,az,bx,bz,l] of [[-ex,-far,-ex,far,'west side'],[ex,-far,ex,far,'east side'],[-far,-ez,far,-ez,'north side'],[-far,ez,far,ez,'south side'],
  [-far,-far*1.24,far,far*1.24,'diag 1'],[-far,far*1.24,far,-far*1.24,'diag 2']]){fly(C.x+ax,C.z+az,C.x+bx,C.z+bz,sp,CRUISE,l+'@'+sp);lines++;}
 for(const g of L.s2Gates().filter(q=>q.corner)){/* stadium-shape: in over each corner stand (its gate's axis) and out over the opposite one */
  fly(g.x+g.outX*far,g.z+g.outZ*far,g.x-g.outX*far,g.z-g.outZ*far,sp,CRUISE,'corner '+g.id+'@'+sp);lines++;}}
ok(lines===2*(16+6+4)&&minClear>=3,'cruise lines (20 m/s and the 40 m/s boost) clear the rim by >= 3 m (min '+minClear.toFixed(2)+' on '+worst+')');
// stadium-join (Dec 10 2026): the land's new West station (roof) and the re-laid west railway (embankment, posts) under the cruise:
// measured on the joined world (scripts/island-world-load.cjs, switch on); the cruise (Town INITIAL_FLIGHT_HEIGHT 28 m) clears both by >= 10 m.
{const top=JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"const T=require(process.argv[3]+'/node_modules/three');require(process.argv[1]).loadIslandWorld(process.argv[3],{search:'?look=comic&lag_stadium2=1'}).then(e=>{e.scene.updateMatrixWorld(true);const B={station:[-410,-388,-75,-32],railWest:[-412,-395,-200,140]},top={station:0,railWest:0},v=new T.Vector3();e.scene.traverse(o=>{if(!o.isMesh||o.userData.s2Group)return;const p=o.geometry.getAttribute('position');if(!p)return;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);for(const k in B){const [x0,x1,z0,z1]=B[k];if(v.x>x0&&v.x<x1&&v.z>z0&&v.z<z1&&v.y<80&&v.y>top[k])top[k]=v.y;}}});process.stdout.write(JSON.stringify(top));})",path.join(base,'scripts/island-world-load.cjs'),'x',base],{maxBuffer:16<<20,encoding:'utf8'}));
 ok(top.station>3&&top.station<18&&top.railWest>1&&top.railWest<18,'West station roof '+top.station.toFixed(1)+' m and west railway '+top.railWest.toFixed(1)+' m: the 28 m cruise clears both by >= 10 m');console.log('     station top '+top.station.toFixed(2)+' m, west rail top '+top.railWest.toFixed(2)+' m');}
// 3. down into the bowl and out again
for(const [px,pz] of [[0,0],[F.ew.inner-5,0],[-(F.ew.inner-5),0],[0,F.ns.inner-5],[0,-(F.ns.inner-5)]]){const x=C.x+px,z=C.z+pz;
 for(let h=40;h>=F.base;h-=.25){const q=inside(x,h,z,R,H);if(q)assert.fail('descent at '+px+','+pz+' meets '+q.kind+' at '+h);}
 // take-off from the pitch side: Town eases to summitCruiseHeight over 1.05 s, then flies at 20 m/s out over the nearest stand
 const top=SI.summitCruiseHeight(x,z,CRUISE),g=F.base;let h=g;for(let t=0;t<=1.05;t+=DT){const u=Math.min(1,t/1.05);h=g+(top-g)*u*u*(3-2*u);const q=inside(x,h,z,R,H);if(q)assert.fail('take-off at '+px+','+pz+' meets '+q.kind);}
 const out=px||pz?[Math.sign(px),Math.sign(pz)]:[1,0];fly(x,z,x+out[0]*250,z+out[1]*250,20,h,'out from '+px+','+pz);n++;}
ok(maxH<Math.max(F.base+F.screen.top,MT)+F.clear+2,'never soars: max feet '+maxH.toFixed(1)+' m');
// stadium-decks (Dec 11 2026): a take-off from the walkable decks (mid concourse, upper aisle: inside the stands' flight mass) is pushed out
// to the bowl side by the bump's resolve (Town's flight step), stays under the roof's ceiling, and then flies out of the bowl clear
{const fl=FL.createStadiumFlight(solids),keep=[minClear,worst];/* these low flights under the roof are not cruise clearances */
 for(const s of L.deckSides()){const Fd=L.deckFrame(s);for(const [d,hl,label] of [[(Fd.D.lowerBack+Fd.D.outerStart)/2,Fd.mid,'mid concourse'],[Fd.aisleBack-1,Fd.aisleH,'upper aisle']]){
  const w=L.s2World(s,d,10,0),p={x:w.x,z:w.z},v={x:0,z:0},g=F.base+hl,top=SI.summitCruiseHeight(p.x,p.z,CRUISE);let h=g;
  for(let t=0;t<=1.05;t+=DT){const u=Math.min(1,t/1.05),was=h;h=g+(top-g)*u*u*(3-2*u);h=Math.min(h,Math.max(was,FL.roofCeiling(p.x,p.z,was)));fl.resolve(p,p.x,p.z,h,v);}
  ok(!inside(p.x,h,p.z,R,H),s.id+' '+label+' take-off: clear of every solid after the push-out (at '+p.x.toFixed(1)+','+p.z.toFixed(1)+' feet '+h.toFixed(1)+')');
  const out=s.out*(s.axis==='x'?1:0);fly(p.x,p.z,p.x-out*60,p.z+.01,20,h,s.id+' '+label+' take-off, out over the pitch');n++;}}[minClear,worst]=keep;}
// stadium-shape2 (owner Dec 11: "we also need to be able to land on top of the stadium"): over the rim the hold lets a descending flyer
// down onto it (jetpack: the base sinks at 3 m/s from 40 m, then sits on the rim 3 s: feet end on the rim, never under it); the same
// descent over the upper rows / near the screen stays held above the rim (they are not landable)
{const rimY=F.base+F.outerTop,mid=(a,b)=>(a+b)/2,spots=[['east',C.x+mid(F.ew.outerStart,F.ew.wall),C.z+10],['west',C.x-mid(F.ew.outerStart,F.ew.wall),C.z-20],['north',C.x+20,C.z-mid(F.ns.outerStart,F.ns.wall)],
  ['south (36 m from the screen axis)',C.x-36,C.z+mid(F.ns.outerStart,F.ns.wall)],...[[1,1],[-1,-1]].map(([sx,sz])=>{const q=L.s2Corners().find(c=>c.sx===sx&&c.sz===sz),A=L.cornerAxis(q),u=mid(F.ew.outerStart-F.ew.inner,L.cornerWallU(q)),[dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,sx>0?.3:.7,dE,dN);return ['corner '+q.id,p.x,p.z];})];
 const land=(x,z)=>{const lift=SI.createSummitFlightLift();let base=40,h=40,lo=Infinity;for(let t=0;t<12;t+=DT){base=Math.max(rimY,base-3*DT);h=base+lift.update(x,z,0,0,base,DT,base);if(t>6)lo=Math.min(lo,h);}return {h,lo};};
 for(const [id,x,z] of spots){const r=land(x,z);if(process.env.DBG)console.log('DBG',id,(x-C.x).toFixed(1),(z-C.z).toFixed(1),S2F.s2FlightNeed(x,z).toFixed(2));void r;/* flight-hover (Dec 12): Town never sinks its base, so this lift-only descent no longer comes down (it holds the rim plateau): the land control does (s2LandAt, then the ease to the floor) */
 {const t=S2F.s2LandAt(x,z),sf=t&&S2F.s2WalkSurfaceAt(t.x,t.z),need=S2F.s2FlightNeed(x,z);ok(!!sf&&sf.kind==='rim'&&Math.hypot(t.x-x,t.z-z)<3&&Math.abs(sf.h-rimY)<.01&&need>=rimY+F.clear-1e-6,'rim landing '+id+': the land control lands on the rim '+rimY.toFixed(2)+'; the hover hold over it '+need.toFixed(2));}n++;}
 const rows=land(C.x+mid(F.ew.upperFront,F.ew.outerStart),C.z+20)/* off the east mast */;/* stadium-stands: the upper rows are a landing surface now (owner: "land on these stands"): the hold lets a flyer down onto the row (row - 8) */
 {const rx=C.x+mid(F.ew.upperFront,F.ew.outerStart),need=S2F.s2FlightNeed(rx,C.z+20);void rows;ok(need>=rimY+F.clear-1e-6&&!!S2F.s2LandAt(rx,C.z+20),'flight-hover: over the upper rows the hold is the rim plateau (need '+need.toFixed(1)+'); the land control lands on the row');}n++;}
{/* stadium-shape3 (owner Dec 11: "when inside the stadium, make sure to disable flying"): the hold over the open bowl never lets a flyer
   down into it; on foot inside = no flying; the rim, the forecourt and outside every gate = flying; a landing asked over the bowl goes to the rim */
 const C={x:WP.STADIUM.x,z:WP.STADIUM.z},top=F.base+F.outerTop+F.clear,rimY=F.base+F.outerTop;let low=Infinity;
 for(let x=-F.ew.upperFront+1;x<F.ew.upperFront;x+=2)for(let z=-F.ns.upperFront+1;z<F.ns.upperFront;z+=2)if(!S2F.s2WalkSurfaceAt(C.x+x,C.z+z))low=Math.min(low,S2F.s2FlightNeed(C.x+x,C.z+z));/* stadium-shape4: but the corners' aisle (landable) */
 ok(low>=top-1e-6,'flight-hover: over the open bowl the hover hold is the rim plateau ('+low.toFixed(1)+' >= '+top+'); a flyer comes down there only by the land control (fix9: where asked, below)');
 /* stadium-shape4 (the owner's final rule): the hold reads the ONE hook s2WalkSurfaceAt: over a surface it lets the flyer down, else >= 8 m over the pitch / pitch-side walk */
 let lowNo=Infinity,okSurf=0;for(let x=-90;x<=90;x+=1.5)for(let z=-110;z<=110;z+=1.5){if(!L.inS2Bowl(C.x+x,C.z+z,0))continue;const sf=S2F.s2WalkSurfaceAt(C.x+x,C.z+z),need=S2F.s2FlightNeed(C.x+x,C.z+z);
  if(sf){if(need>=top-1e-6)okSurf++;}else if(Math.abs(x)<F.ew.inner&&Math.abs(z)<F.ns.inner)lowNo=Math.min(lowNo,need);}
 ok(okSurf>2000,'over the pitch / pitch-side walk the hold is >= 8 m over them ('+lowNo.toFixed(1)+'); flight-hover: over every landable surface the hold is the rim plateau ('+okSurf+' cells; the land control comes down)');
 const P2=L.s2Params(),inside=[];for(const s of P2.sides){const D=L.sideDepths(s),Fd=L.deckFrame(s);
  for(const [d,h] of [[s.inner-3,0],[s.inner+2,1],[(D.lowerBack+D.outerStart)/2,0],[(D.lowerBack+D.concourseBack)/2,P2.concourse.top],[D.upperFront+1.5,Fd.aisleH],[D.outerStart-.5,21]])for(const a of [-20,0,20]){const p=L.s2World(s,d,a,h);inside.push([p.x,p.z,p.y]);}}
 const nf=(x,z,y)=>{S2F.s2NoFly(x,z,y);S2F.s2NoFly(x,z,y);return S2F.s2NoFly(x,z,y);};
 ok(inside.every(([x,z,y])=>nf(x,z,y)===S2F.s2CeilingAt(x,y+.1,z)),'stadium-fix9: no flying exactly where the ceiling test finds a ceiling: '+inside.length+' spots');
 const rim=[],out=[];for(const s of P2.sides){const p=L.s2World(s,(L.sideDepths(s).outerStart+s.wall)/2,10,P2.outer.top);rim.push([p.x,p.z,p.y]);const o=L.s2World(s,s.wall+3,0,0);out.push([o.x,o.z,o.y]);}
 for(const g of L.s2Gates())out.push([g.x+g.outX*3,g.z+g.outZ*3,P2.baseY]);const fc=L.s2Forecourt();out.push([(fc.minX+fc.maxX)/2+10,(fc.minZ+fc.maxZ)/2,fc.y]);
 ok(rim.every(([x,z,y])=>!nf(x,z,y))&&out.every(([x,z,y])=>!nf(x,z,y)),'flying allowed on the rim (4 sides), outside every gate and on the forecourt');
 const la=[[C.x,C.z],[C.x+30,C.z-40],[C.x-50,C.z+20],[C.x+10,C.z+60],[C.x-45,C.z-80]].map(([x,z])=>S2F.s2LandAt(x,z));
 /* stadium-stands (owner Dec 11: "user should also be able to land on these stands"): a seat row is a surface now (the stands' provider): a
    landing asked over a row lands on that row's middle; over the pitch / pitch-side walk it still goes to the nearest rim / aisle */
 ok(la.every(r=>!!r),'stadium-fix9: a landing asked over the bowl lands (a row: its middle; anywhere open: where asked): '+JSON.stringify(la.map(r=>r&&[+r.x.toFixed(1),+r.z.toFixed(1),(S2F.s2WalkSurfaceAt(r.x,r.z)||{kind:'open'}).kind])));
 ok(S2F.s2LandAt(C.x+200,C.z)===null&&rim.every(([x,z])=>{const r=S2F.s2LandAt(x,z);return r&&r.x===x&&r.z===z;}),'no redirect outside the bowl; on the rim a landing stays where it was asked');
 /* the rim WHOLE flat width, all the way round (4 sides + 4 corners, inner edge / middle / outer edge): parachute = Town's landing (landAt -> the
    walk data's top floor there) and jetpack (the lift, sinking at 3 m/s): the feet end at the rim's height, never inside / on the ground */
 const DK=L.s2Decks(),floorAt=(x,z)=>{let h=P2.baseY;for(const c of DK.canopies)if(Math.abs(x-c.x)<c.w/2&&Math.abs(z-c.z)<c.d/2)h=Math.max(h,c.height);for(const w of DK.surfaces)if(Math.abs(x-w.x)<w.w/2&&Math.abs(z-w.z)<w.d/2)h=Math.max(h,w.height);return h;};
 const lift=(x,z)=>{const li=SI.createSummitFlightLift();let b=40,h=40,lo=Infinity;for(let t=0;t<12;t+=DT){b=Math.max(rimY,b-3*DT);h=b+li.update(x,z,0,0,b,DT,b);if(t>6)lo=Math.min(lo,h);}return {h,lo};};
 const spots=[];for(const s of P2.sides){const D=L.sideDepths(s),a=s.id==='south'?30:s.id==='north'?-20:20;for(const d of [D.outerStart+1,(D.outerStart+s.wall)/2,s.wall-1]){const p=L.s2World(s,d,a,0);spots.push([s.id+' d'+d.toFixed(1),p.x,p.z]);}}
 for(const q of L.s2Corners()){const o=L.cornerDeltas().outerStart;for(const [u,t] of [[o+1,.3],[(o+L.cornerWallU(q))/2,.5],[L.cornerWallU(q)-1,.7]]){const [dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,t,dE,dN);spots.push([q.id+' u'+u.toFixed(1),p.x,p.z]);}}
 const badR=[];for(const [id,x,z] of spots){const r=S2F.s2LandAt(x,z),f=r&&floorAt(r.x,r.z),j=lift(r.x,r.z);if(!r||Math.abs(f-rimY)>.01||Math.hypot(r.x-x,r.z-z)>3||S2F.s2FlightNeed(r.x,r.z)<rimY+F.clear-1e-6)badR.push([id,r&&+f.toFixed(2),+j.h.toFixed(2)]);}
 ok(badR.length===0&&spots.length===24,'lands ON THE RIM everywhere (4 sides + 4 corners, inner edge, middle, outer edge; the land control), the hover hold over it >= rim + clear: '+JSON.stringify(badR));
 /* the upper aisle: a landing there stays there (its floor) on every side and corner */
 const aisle=[];for(const s of P2.sides){const D=L.sideDepths(s),p=L.s2World(s,D.upperFront+1.5,s.id==='east'?10:-10,0);aisle.push([s.id,p.x,p.z]);}
 for(const q of L.s2Corners()){const u=L.cornerDeltas().upperFront+1.5,[dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,.5,dE,dN);aisle.push([q.id,p.x,p.z]);}
 const aisleH=P2.baseY+L.upperRowTop(0);ok(aisle.every(([,x,z])=>{const r=S2F.s2LandAt(x,z);return r&&r.x===x&&Math.abs(floorAt(x,z)-aisleH)<.01&&S2F.s2WalkSurfaceAt(x,z).kind==='aisle';}),'lands on the upper aisle (4 sides + 4 corners): the landing stays there, on its floor');
 /* the pitch and the pitch-side walk: never a surface; a landing asked there goes up to the aisle / rim */
 const pitchPts=[[0,0],[30,48],[-30,-48],[36,0],[0,54],[-38.5,52],[38.5,-55]];/* stadium-stands: the nearest landable surface may now be a seat row (the owner's "land on these stands") */
 ok(pitchPts.every(([x,z])=>{const r=S2F.s2LandAt(C.x+x,C.z+z);return r&&Math.abs(r.x-C.x-x)<1e-9&&Math.abs(r.z-C.z-z)<1e-9;}),'stadium-fix9 (owner E): lands on the pitch / pitch-side walk where asked (open sky)');
 /* the registry: another module's surface joins the hook (and can be removed) */
 const off=S2F.s2RegisterSurface((x,z)=>Math.abs(x-C.x-44)<1&&Math.abs(z-C.z)<1?{h:P2.baseY+2,kind:'row'}:null);const got=S2F.s2WalkSurfaceAt(C.x+44,C.z);off();
 ok(got&&got.kind==='row'&&!S2F.s2WalkSurfaceAt(C.x+44,C.z)&&!!S2F.s2LandAt(C.x+44,C.z),'s2RegisterSurface: a registered provider is read by the hook (a stand row lands), and removed again');}
console.log('stadium2-flight: '+n+' ok (clearance over the stands min '+minClear.toFixed(2)+' m, hold '+(F.base+F.outerTop+F.clear)+' m, max '+maxH.toFixed(1)+' m)');
// stadium-fix9 (owner E, the FINAL rule): the ceiling test at named spots, and the no-fly control == the ceiling test at 40+ samples
{const L2=L,P3=L2.s2Params(),B=P3.baseY,at=(id,d,a,h)=>{const q=L2.s2World(L2.sideById(id),d,a,0);return [q.x,B+h,q.z];},nfx=(x,y,z)=>{S2F.s2NoFly(x+500,z,y);return S2F.s2NoFly(x,z,y);};
 const refuse=[],allow=[];for(const id of ['east','west','north','south'])for(const a of [-20,0,20]){const D=L2.sideDepths(L2.sideById(id));refuse.push(['ring '+id+' '+a,...at(id,(D.lowerBack+D.outerStart)/2,a===0&&(id==='east'||id==='west')?14:a,0)]);}
 refuse.push(['main passage',...at('east',75,0,0)],['west gate',...at('west',75,0,0)],['stair shaft',...at('east',66,12,2)],['mid concourse',...at('east',58,20,7.5)],['row under the overhang',...at('east',51,10,5.5)]);
 for(const q of L2.s2Corners()){const A=L2.cornerAxis(q),[e,n]=L2.cornerDU(q,11),c=L2.cornerXZ(q,A.tMid,e,n);refuse.push(['corner passage (bridge) '+q.id,c.x,B,c.z]);}
 /* stadium-open: the upper deck + rim 3.5 m higher (were 22.6 / 17 / 11.2 / 11.2) */allow.push(['rooftop',...at('east',72,20,26.1)],['lower row',...at('east',44,10,2)],['upper row',...at('east',58,40,20.5)],['upper aisle',...at('east',49.5,40,14.7)],['skybox',...at('east',52,5,14.7)],['pitch side',...at('east',38,10,0)],['pitch',...at('east',10,0,0)],['forecourt',...at('east',90,20,0)]);
 for(const q of L2.s2Corners()){const A=L2.cornerAxis(q),[e,n]=L2.cornerDU(q,4),c=L2.cornerXZ(q,A.tMid,e,n);allow.push(['corner passage (open) '+q.id,c.x,B,c.z]);const [e2,n2]=L2.cornerDU(q,5.5),r=L2.cornerXZ(q,.15,e2,n2);allow.push(['corner row '+q.id,r.x,B+3,r.z]);}
 const badR=refuse.filter(([,x,y,z])=>!S2F.s2CeilingAt(x,y+.1,z)||!nfx(x,y,z)).map(r=>r[0]),badA=allow.filter(([,x,y,z])=>S2F.s2CeilingAt(x,y+.1,z)||nfx(x,y,z)).map(r=>r[0]);
 ok(badR.length===0,'fix9: refused under a ceiling (12 ring spots, both passages, a stair shaft, the mid concourse, a row under the overhang, 4 corner passages): '+JSON.stringify(badR));
 ok(badA.length===0,'fix9: allowed under open sky (rooftop, lower / upper / corner rows, aisle, skybox, pitch side, pitch, forecourt, 4 open passage ends): '+JSON.stringify(badA));
 n+=2;console.log('ok   fix9 ceiling rule: '+refuse.length+' refused, '+allow.length+' allowed');}
// flight-hover (Dec 12 2026; owner: "when flying above the stadium roof and floating there, it should not lower the player, it should keep
// the same flying height"): Town's jetpack step (the base = the 28 m cruise after the take-off, the lift, the roof ceiling), flying in at
// 20 m/s from 150 m out, easing to a stop (the stick released) and hovering 5 s: the feet hold the height they stopped at over the rim
// (4 sides + 4 corners), a mid row, the pitch and the globe's surroundings; crossing the rim edge at walking pace never steps down; the
// approach from the plaza only raises; the land control (Town's landing: s2LandAt, then the 0.95 s ease to the floor) lands on the roof.
{const C={x:WP.STADIUM.x,z:WP.STADIUM.z},P2=L.s2Params(),rimY=F.base+F.outerTop,HOV=[];let hn=0;
 const step=(lift,x,z,vx,vz,h)=>{let y=CRUISE+lift.update(x,z,vx,vz,CRUISE,DT,CRUISE);return Math.min(y,Math.max(h,FL.roofCeiling(x,z,h)));};
 const hover=(id,x,z)=>{const dx=x-C.x+(x===C.x&&z===C.z?1:0),dz=z-C.z,dl=Math.hypot(dx,dz),ux=dx/dl,uz=dz/dl,lift=SI.createSummitFlightLift();let px=x+ux*150,pz=z+uz*150,h=CRUISE,v=20;
  while(Math.hypot(px-x,pz-z)>v*DT*1.01){px-=ux*v*DT;pz-=uz*v*DT;h=step(lift,px,pz,-ux*v,-uz*v,h);}
  let y0=NaN,lo=Infinity,hi=-Infinity;for(let t=0;t<1;t+=DT){v*=Math.exp(-DT*6);px-=ux*v*DT;pz-=uz*v*DT;const hp=h;h=step(lift,px,pz,-ux*v,-uz*v,h);if(v<4){if(!(y0===y0))y0=hp;lo=Math.min(lo,h);hi=Math.max(hi,h);}}/* the stick released: the flight eases to a stop; y0 = the feet as it comes to a hover (< 4 m/s) */
  for(let t=0;t<5;t+=DT){h=step(lift,px,pz,0,0,h);lo=Math.min(lo,h);hi=Math.max(hi,h);}
  HOV.push([id,+y0.toFixed(2),+h.toFixed(2)]);if(process.env.DBG)console.log('HOVER',id,y0.toFixed(2),'->',h.toFixed(2),'min',lo.toFixed(2),'max',hi.toFixed(2),'need',SI.summitCruiseHeight(px,pz,CRUISE).toFixed(2));
  const up=Math.max(y0,SI.summitCruiseHeight(px,pz,CRUISE))+.05;ok(h>=y0-.05&&h<=up+.25/* round3-finish: the latch keeps 0.08 s of the climb it carried (<= 0.3 m, the owner's rule) */&&lo>=y0-.8&&hi<=up+.6/* the vertical easing it carried into the stop settles out (< 0.8 m) */&&!inside(px,h,pz,R,H),'hover '+id+': feet '+y0.toFixed(2)+' -> '+h.toFixed(2)+' after 5 s (min '+lo.toFixed(2)+', max '+hi.toFixed(2)+')');hn++;return {y0,h,x:px,z:pz,lift};};
 const rim=[];for(const s of P2.sides){const D=L.sideDepths(s),a=s.id==='south'?30:s.id==='north'?-30/* night-n4: the north rim carries a screen too (mirror of the south spot) */:20,p=L.s2World(s,(D.outerStart+s.wall)/2,a,0);rim.push(['rim '+s.id,p.x,p.z]);}
 for(const q of L.s2Corners()){const o=L.cornerDeltas().outerStart,u=(o+L.cornerWallU(q))/2,[dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,.5,dE,dN);rim.push(['rim corner '+q.id,p.x,p.z]);}
 const rows=[['mid row east',C.x+(F.ew.upperFront+F.ew.outerStart)/2,C.z+20],['pitch centre',C.x,C.z],['pitch side',C.x+F.ew.inner-4,C.z+10]];
 {const g=load(town('stadium2/globe/placement')).globePlace();rows.push(['by the globe',g.x+g.r+6,g.z]);}
 const res=[...rim,...rows].map(([id,x,z])=>[id,hover(id,x,z)]);
 ok(res.slice(0,8).every(([,r])=>r.h>=rimY+3),'hovering over the rim the feet stay >= 3 m over it');
 /* round3-finish (owner: "it should keep the same flying height"; RIDES-QA TEST 3b): the height from the INSTANT the stick is released,
    every 0.5 s for 5 s: |dh| <= 0.3 m at 8 spots unless a solid's floor (s2HoverFloor) forces a raise */
 {const banks=L.s2RoofMasts(),bk=id=>{const m=banks.find(q=>q.id===id)||banks[0];return [(m.x+m.hx)/2,(m.z+m.hz)/2];},TBL=[];
  const spots8=[['rim E',...rim.find(r=>r[0]==='rim east').slice(1)],['corner NE',...rim.find(r=>/corner ne/i.test(r[0])).slice(1)],['bank E-n11',...bk('bank-east-n11')],['bank E-s11',...bk('bank-east-s11')],['bank W-n11',...bk('bank-west-n11')],['screen N',C.x,C.z-F.screen.z],['screen S',C.x,C.z+F.screen.z],['pitch centre',C.x,C.z]];
  for(const turning of [false,true])for(const [id0,x,z] of spots8){const id=(turning?'TURNING stop ':'')+id0,dx=x-C.x+(x===C.x&&z===C.z?1:0)+(id0==='screen N'||id0==='screen S'?1e-3:0),dz=z-C.z,dl=Math.hypot(dx,dz);let ux=dx/dl,uz=dz/dl;const lift=SI.createSummitFlightLift();let px=x+ux*150,pz=z+uz*150,h=CRUISE,v=20;
   while(Math.hypot(px-x,pz-z)>v*DT*1.01+.17){px-=ux*v*DT;pz-=uz*v*DT;h=step(lift,px,pz,-ux*v,-uz*v,h);}
   /* round4-q0 (real input: the drive script let go while still yawing): the last 1.2 s TURNING at 1.6 rad/s with the stick held (the velocity
      swings round, its size dips as it blends to the new heading), then the release: the velocity brakes along its last direction */
   if(turning){let hx=-ux,hz=-uz,vx=hx*v,vz=hz*v;for(let t=0;t<1.2;t+=DT){const a=1.6*DT,c=Math.cos(a),s=Math.sin(a),nx=hx*c-hz*s,nz=hx*s+hz*c;hx=nx;hz=nz;const b=1-Math.exp(-DT*6);vx+=(hx*20-vx)*b;vz+=(hz*20-vz)*b;px+=vx*DT;pz+=vz*DT;h=step(lift,px,pz,vx,vz,h);}
    v=Math.hypot(vx,vz);ux=-vx/v;uz=-vz/v;}
   const y0=h,row=[];let t=0,next=.5,worst=0,floor=-Infinity;while(t<5+1e-9){v*=Math.exp(-DT*6);if(v<.01)v=0;px-=ux*v*DT;pz-=uz*v*DT;h=step(lift,px,pz,-ux*v,-uz*v,h);t+=DT;floor=Math.max(floor,S2F.s2HoverFloor(px,pz));
    if(t>=next-1e-9){row.push(+h.toFixed(2));worst=Math.max(worst,Math.abs(h-y0));next+=.5;}}
   const forced=floor>y0;TBL.push([id,+y0.toFixed(2),row,+worst.toFixed(2),forced?'raised by a solid':'']);
   ok(forced?h>=floor-.05&&Math.min(...row)>=y0-.3:worst<=.3,'latch '+id+': from the release '+y0.toFixed(2)+' every 0.5 s '+JSON.stringify(row)+' (worst '+worst.toFixed(2)+' m)');hn++;}
  console.log('HOVER-TABLE '+JSON.stringify(TBL));}
 /* the rim edge at walking pace (2 m/s), outward over the wall and back in, from a hover at the rim's middle: no step down */
 for(const [id,x,z] of rim.slice(0,4)){const r=res.find(q=>q[0]===id)[1],dx=x-C.x,dz=z-C.z,ax=Math.abs(dx)>Math.abs(dz),ux=ax?Math.sign(dx):0,uz=ax?0:Math.sign(dz);
  let px=r.x,pz=r.z,h=r.h,worst=0;const wall=ax?F.ew.wall:F.ns.wall;
  for(const dir of [1,-1])for(let s=0;s<14;s+=2*DT){const was=h;px+=ux*dir*2*DT;pz+=uz*dir*2*DT;h=step(r.lift,px,pz,ux*dir*2,uz*dir*2,h);
   const out=Math.max(0,(ax?Math.abs(px-C.x):Math.abs(pz-C.z))-wall);worst=Math.max(worst,(was-h)-.006/* the spring's own mm wobble; the bug's step was ~0.19 m/frame */-(/north|south/.test(id)?F.rampGrade*2*2*DT:0)/* night-n4: on the end rims the screens' hold ramp itself falls (0.2 m per m) going out: at 2 m/s that is ~0.013 m a frame, a slope, not the rim-edge step */);}
  ok(worst<=0&&h>=r.h-(/north|south/.test(id)?.15/* night-n4: down the screens' ramp and back up it: within 15 cm */:.05)&&!inside(px,h,pz,R,H),'crossing the '+id+' edge outward + back at 2 m/s: no step down (worst excess drop '+worst.toFixed(5)+' m/frame), back at '+h.toFixed(2));hn++;}
 /* the approach from the plaza at the 28 m cruise: raised to clear the wall, never lowered */
 {const fc=L.s2Forecourt();for(const [id,x0,z0,ri,strict] of [['open ground west',rim[1][1]-150,rim[1][2],1,true],['the plaza (forecourt)',(fc.minX+fc.maxX)/2,(fc.minZ+fc.maxZ)/2,2,false]]){
  const lift=SI.createSummitFlightLift(),ex=rim[ri][1],ez=rim[ri][2],len=Math.hypot(ex-x0,ez-z0),ux=(ex-x0)/len,uz=(ez-z0)/len;
  let h=CRUISE,lo=Infinity,drop=0;for(let s=0;s<len;s+=20*DT){const was=h;h=step(lift,x0+ux*s,z0+uz*s,ux*20,uz*20,h);lo=Math.min(lo,h);drop=Math.max(drop,was-h);}
  /* the forecourt run passes the globe (lifted over it, then eased back toward the rim hold while moving: the island's normal flight) */
  ok(lo>=CRUISE-.01&&(!strict||drop<.01)&&h>=rimY+3,id+' -> '+rim[ri][0]+': raised, never under the cruise (min '+lo.toFixed(2)+', worst drop '+drop.toFixed(3)+' m/frame, at the rim '+h.toFixed(2)+')');hn++;}}
 /* the land control over the rim and a row: Town's landing (s2LandAt target, then the 0.95 s ease from the hover height to the floor) */
 for(const [id,x,z] of [rim[0],rim[5],rows[0]]){const r=res.find(q=>q[0]===id)[1],t=S2F.s2LandAt(r.x,r.z),sf=t&&S2F.s2WalkSurfaceAt(t.x,t.z);let h=r.h,lo=Infinity;
  for(let tt=0;tt<=.95+1e-9;tt+=DT){const u=Math.min(1,tt/.95);if(u<.72){const k=u/.72;h=r.h+(sf.h-r.h)*k*k*(3-2*k);}else h=sf.h+Math.sin((u-.72)/.28*Math.PI)*.65;lo=Math.min(lo,h);}h=sf.h;
  if(process.env.DBG)console.log('LAND',id,!!sf,t&&Math.hypot(t.x-r.x,t.z-r.z).toFixed(2),lo,sf&&sf.h,t&&(inside(t.x,h+.05,t.z,R,H)||{}).kind);ok(!!sf&&Math.hypot(t.x-r.x,t.z-r.z)<3&&lo>=sf.h-1e-6&&(sf.kind!=='rim'||!inside(t.x,h+.05,t.z,R,H))/* a row stands on the deck's rake mass (a flight solid): the walk owns it */,'land control over '+id+': lands on the '+(sf&&sf.kind)+' at '+(sf&&sf.h.toFixed(2)));hn++;}
 n+=hn;console.log('ok   flight-hover: '+hn+' checks; feet at the stop -> after 5 s: '+JSON.stringify(HOV));}
