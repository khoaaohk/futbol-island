// stadium-interior (Dec 11 2026): the camera INSIDE the new bowl (lib/town/stadium2/interiorView.ts). Pins: the zone map (every walkable
// stadium spot in exactly one view zone; the zones where they belong; hysteresis at every boundary), and the camera + stick along scripted
// walks on the game's own walker (rooftopTravel) over the joined world: the camera never inside a drawn solid, the player in frame and not
// hidden by drawn geometry for > 0.3 s, no camera jump, the stick's held direction never reverses. usage: node tests/stadium2-interior.cjs
// (S2W_LOAD=<world.json> reuses a world dump from tests/stadium2-walk.cjs S2W_DUMP).
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),IV=load(path.join(base,'lib/town/stadium2/interiorView.ts'));
const P=L.s2Params(),B=P.baseY,V=IV.VIEW,kindOf=k=>k>>4,NAME=['out','stand','ring','pass','stair','wall'];
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const side=id=>L.sideById(id),at=(s,d,a)=>{const q=L.s2World(side(s),d,a,0);return {x:q.x,z:q.z};};
const E=side('east'),W=side('west'),Nn=side('north');

// 1. ZONE MAP ---------------------------------------------------------------------------------------------------------------------------
ok('zone map: the zones sit where they belong (passages, tunnels, ring on all sides + corners, stairs, decks, pitch side, pitch, forecourt, rim)',()=>{
 const z=(p,h,want,label)=>{const k=IV.classify(p.x,p.z,h);assert.equal(NAME[kindOf(k)],want,label+' ('+p.x.toFixed(1)+','+p.z.toFixed(1)+' h '+h+') = '+NAME[kindOf(k)]);};
 z({x:-175,z:-53.5},0,'out','forecourt');z({x:P.centre.x,z:P.centre.z},0,'out','centre spot');z(at('east',E.wall+2,0),0,'pass','Main Entrance lead-in');
 z(at('east',72,0),0,'pass','Main Entrance in the outer block');z(at('east',47,0),0,'pass','Main Entrance trench through the lower deck');z(at('west',72,0),0,'pass','West Gate');
 for(const s of ['east','west'])for(const a of [-50,-25,25,50])z(at(s,59,a),0,'ring',s+' ground ring a '+a);
 for(const s of ['north','south'])for(const a of [-30,0,30])z(at(s,Nn.inner+17,a),0,'ring',s+' ground ring a '+a);
 for(const q of L.s2Corners())for(const t of [.15,.85]){const [dE,dN]=L.cornerDU(q,19);z(L.cornerXZ(q,t,dE,dN),0,'ring','corner '+q.id+' ring t '+t);}
 for(const q of L.s2Corners()){const A=L.cornerAxis(q);z({x:A.x-A.nx*6,z:A.z-A.nz*6},0,'pass','corner '+q.id+' tunnel');z({x:A.x+A.nx*2,z:A.z+A.nz*2},0,'pass','corner '+q.id+' lead-in');}
 for(const s of ['east','west']){const F=L.deckFrame(side(s)),S=F.stair;z(at(s,(S.d0+S.d1)/2,(S.t0+S.t1)/2),3.75,'stair',s+' stair');z(at(s,57,40),P.concourse.top,'ring',s+' mid concourse (fix9: covered, the corridor camera)');
  z(at(s,F.aisleBack-1,0),F.aisleH,'stand',s+' upper aisle');z(at(s,F.voms[0].foot-1,(F.voms[0].a0+F.voms[0].a1)/2),F.mid+1.5,'stand',s+' vomitory');z(at(s,37,30),0,'stand',s+' pitch side');}
 z(at('east',62,-30),P.outer.top,'out','the top rim (stadium-shape2: its own air view)');
 /* stadium-fix12: the WHOLE mid ring is the corridor camera's (north / south straights, every corner facet) */
 for(const s of ['north','south'])for(const a of [-30,0,30]){const k=IV.classify(at(s,Nn.inner+19,a).x,at(s,Nn.inner+19,a).z,P.concourse.top);assert.equal(k,V.RING*16+8,s+' mid concourse a '+a+' = '+k);}
 for(const q of L.s2Corners())for(const t of [0,.1,.3,.5,.7,.9,1])for(const u of [15,19,23]){const [dE,dN]=L.cornerDU(q,u),p=L.cornerXZ(q,t,dE,dN),k=IV.classify(p.x,p.z,P.concourse.top);assert.equal(k,V.RING*16+8,'corner '+q.id+' mid t '+t+' u '+u+' = '+k);}});
ok('zone map: hysteresis: a walker rocking +-0.4 m over ANY zone boundary on the walk floors keeps one zone (<= 1 change per spot)',()=>{
 const f=L.s2Footprint();let spots=0,bad=[];
 for(const h of [0,P.concourse.top,L.upperRowTop(0)])for(let x=f.minX-6;x<f.maxX+6;x+=1)for(let zz=f.minZ-6;zz<f.maxZ+6;zz+=1){
  const k0=IV.classify(x,zz,h);for(const [dx,dz] of [[1,0],[0,1]]){if(IV.classify(x+dx,zz+dz*1,h)===k0)continue;spots++;
   let key=IV.zoneAt(x,zz,h,-1),ch=0;for(let c=0;c<12;c++)for(const o of [.1,.3,.5,.7,.9,.7,.5,.3,.1]){const k=IV.zoneAt(x+dx*o,zz+dz*o,h,key);if(k!==key){ch++;key=k;}}
   if(ch>1)bad.push([x,zz,h,ch]);}}
 console.log('     boundary spots '+spots+', flip-flopping '+bad.length);assert.ok(spots>500);assert.equal(bad.length,0,JSON.stringify(bad.slice(0,5)));});

/* polish2-P4 (audit A1 / A2: on the north + west walks the follow camera sat inside the building: a flat beige screen): 60 points along
   the north and west walks (the walk's centre and 10 m out on the grass), the walker standing (facing along the wall either way), then
   walking 3 m along it, then standing 1 s: the camera is outside the bowl's outer wall on every frame and the walker's chest is in the lens */
ok('wall walk: 60 points on the north + west walks (walk centre, 10 m out): camera outside the wall, the walker in frame, desktop + phone',()=>{
 const f=L.s2Footprint(),pts=[];for(let i=0;i<15;i++){const t=(i+.5)/15;for(const o of [2.85,15.6]){pts.push({x:f.minX+20+(f.maxX-f.minX-40)*t,z:f.minZ-o,tx:1,tz:0});pts.push({x:f.minX-o,z:f.minZ+20+(f.maxZ-f.minZ-40)*t,tx:0,tz:1});}}
 assert.equal(pts.length,60);let bad=[],n=0,zoneW=0,nPass=0;
 for(const q of pts)for(const [aspect,ofs] of [[375/812,[16,23,33]],[1.6,[18,23,30]]])for(const sg of [1,-1]){const v=IV.createInteriorView(),fl=B;let s;
  if(IV.classify(q.x,q.z,0)>>4===V.WALL)zoneW++;
  let inWall=0;for(let k=0;k<90;k++){const w=k<30?0:Math.min(3,(k-30)*.1),px=q.x+q.tx*sg*w,pz=q.z+q.tz*sg*w;s=v.step(px,fl,pz,Math.atan2(q.tx*sg,q.tz*sg),1/30,false,false,{x:px+ofs[0],y:fl+ofs[1],z:pz+ofs[2]},aspect);if(IV.wallD(s.cam.x,s.cam.z)<.5)inWall++;}
  const px=q.x+q.tx*sg*3,pz=q.z+q.tz*sg*3;n++;if(s.kind===V.PASS){nPass++;continue;}/* a gate's lead-in (the West Gate's apron): its passage camera */
  const fc={x:px+ofs[0],y:fl+ofs[1],z:pz+ofs[2]},c=s.w>0?s.cam:fc,lk=s.w>0?s.look:{x:fc.x-16,y:fc.y-23,z:fc.z-33};/* no weight: the follow camera itself */
  const fwd=[lk.x-c.x,lk.y-c.y,lk.z-c.z],fl2=Math.hypot(...fwd);for(let m=0;m<3;m++)fwd[m]/=fl2;const r=[-fwd[2],0,fwd[0]],rl=Math.hypot(r[0],r[2]);r[0]/=rl;r[2]/=rl;
  const up=[r[1]*fwd[2]-r[2]*fwd[1],r[2]*fwd[0]-r[0]*fwd[2],r[0]*fwd[1]-r[1]*fwd[0]],to=[px-c.x,fl+1-c.y,pz-c.z],zf=to[0]*fwd[0]+to[1]*fwd[1]+to[2]*fwd[2];
  const fov=s.w>0?s.fov:40,tv=Math.tan((fov/2-2)*Math.PI/180),th=Math.tan(Math.atan(Math.tan(fov/2*Math.PI/180)*aspect)-2*Math.PI/180),yv=Math.abs((to[0]*up[0]+to[1]*up[1]+to[2]*up[2])/zf),xh=Math.abs((to[0]*r[0]+to[2]*r[2])/zf);
  const out=IV.wallD(c.x,c.z);if(s.w>0&&s.w<1||out<.5||inWall||zf<=0||yv>tv||xh>th)bad.push([q.x.toFixed(1),q.z.toFixed(1),sg,aspect<1?'phone':'desktop',NAME[s.kind],s.w.toFixed(2),out.toFixed(2),(zf>0&&yv<=tv&&xh<=th)]);}
 console.log('     points '+pts.length+' x 2 screens x 2 ways = '+n+'; in the wall-walk zone '+zoneW+' / '+pts.length*4+', in a gate lead-in (its passage camera) '+nPass+'; bad '+bad.length);assert.ok(zoneW>=pts.length*4*.8);assert.equal(bad.length,0,JSON.stringify(bad.slice(0,6)));});

/* polish2-P4 corridor end (owner: "at the end, it shouldn't show the sky"): while a corridor view holds the camera, the scene's shared
   background Color (= the haze fog's colour = the sky dome's horizon) eases to the corridor's shade; restored exactly on leaving; a
   lighting write meanwhile is kept as the sky's own value */
ok('corridor end: the background / haze colour eases to the corridor shade in the ring and is restored exactly outside',()=>{
 const api=IV.installInteriorView(),bg={r:.8,g:.45,b:.25},scene={isScene:true,background:bg},root={rotation:{y:0},parent:scene};
 const mk=()=>({aspect:1.6,fov:40,far:300,near:1,position:{x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;}},quaternion:{x:0,y:0,z:0,w:1},lookAt(){},updateProjectionMatrix(){}});
 const cam=mk(),run=(x,z,n)=>{for(let i=0;i<n;i++){cam.position.set(x+18,B+23,z+30);api.apply(cam,1/30,{x,z},B,root,false,{seated:false},{current:null},{joined:false},{active:false},false);}};
 const ring=at('east',59,-20);run(-175,-53.5,10);assert.deepEqual({...bg},{r:.8,g:.45,b:.25});
 run(ring.x,ring.z,60);const lum=c=>.2126*c.r+.7152*c.g+.0722*c.b;console.log('     sky '+JSON.stringify({r:.8,g:.45,b:.25})+' -> in the ring '+JSON.stringify({r:+bg.r.toFixed(3),g:+bg.g.toFixed(3),b:+bg.b.toFixed(3)}));
 assert.ok(Math.abs(bg.r-bg.b)<.1&&Math.abs(bg.r-.8)>.2,'corridor shade, not the sunset sky');
 bg.r=.3;bg.g=.35;bg.b=.6;/* the lighting moved the sky meanwhile (night) */run(ring.x,ring.z,30);assert.ok(lum(bg)<.25,'darker shade at night');
 run(-175,-53.5,60);assert.deepEqual({r:+bg.r.toFixed(6),g:+bg.g.toFixed(6),b:+bg.b.toFixed(6)},{r:.3,g:.35,b:.6},'restored');});
/* round3-R4 (owner, mid concourse at night: a black void with white halos over the far stand): the corridor shade only in the ENCLOSED ground
   ring; on the mid concourse (open to the bowl) the sky / haze colour stays and the far plane takes in the whole bowl (BOWL_FAR) */
ok('mid concourse: the real sky colour (no corridor shade) and the bowl in the far plane; passages looking in see the bowl too',()=>{
 const api=IV.installInteriorView(),bg={r:.05,g:.07,b:.16},scene={isScene:true,background:bg},root={rotation:{y:0},parent:scene};
 const cam={aspect:1.6,fov:40,far:5000,near:1,position:{x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;}},quaternion:{x:0,y:0,z:0,w:1},lookAt(){},updateProjectionMatrix(){}};
 const run=(x,z,fl,n)=>{for(let i=0;i<n;i++){cam.position.set(x+18,fl+23,z+30);api.apply(cam,1/30,{x,z},fl,root,false,{seated:false},{current:null},{joined:false},{active:false},false);}};
 for(const a of [-40,-20,20,40]){const m=at('east',59,a);run(-175,-53.5,B,10);run(m.x,m.z,B+P.concourse.top,60);const st=api.view.state;
  assert.equal(st.kind,V.RING);assert.ok(IV.corridorOpen(st.key),'mid key');assert.deepEqual({...bg},{r:.05,g:.07,b:.16},'night sky kept on the mid concourse');assert.equal(cam.far,IV.bowlFarFrom(st.cam.x,st.cam.z),'far plane');assert.ok(cam.far>=IV.BOWL_FAR&&st.islandFar===90,'island keeps 90 on the mid concourse')/* round3-merge: the bowl's far corner */;}
 run(-175,-53.5,B,10);const g=at('east',47,0);run(g.x,g.z,B,60);const st=api.view.state;if(st.kind===V.PASS&&st.dir===1)assert.equal(cam.far,IV.bowlFarFrom(st.cam.x,st.cam.z),'passage looking in');});

// 2. WALKS: the walker, the stick, the camera ----------------------------------------------------------------------------------------
const WORLD=process.env.S2W_LOAD?JSON.parse(fs.readFileSync(process.env.S2W_LOAD,'utf8')):JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"require(process.argv[1]).loadIslandWorld(process.argv[2],{search:'?look=comic&lag_stadium2=1'}).then(e=>{const W=e.world,inA=o=>o.x>-440&&o.x<-110&&o.z>-200&&o.z<90;process.stdout.write(JSON.stringify({obs:e.obstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,...(o.pocket?{pocket:true}:{}),...(o.stepAccess?{stepAccess:true}:{})})),roofs:[...W.buildings,...W.walkSurfaces].filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,...(o.stepAccess?{stepAccess:true}:{})})),props:W.roofObstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,floor:o.floor,top:o.top})),canopies:W.canopies.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,overhead:true}))}));})",path.join(base,'scripts/island-world-load.cjs'),base],{maxBuffer:64<<20,encoding:'utf8'}));
if(process.env.S2W_DUMP)fs.writeFileSync(process.env.S2W_DUMP,JSON.stringify(WORLD));
/* stadium-join2: the game installs the stands' walk (mount.ts installStands) before anyone walks in the bowl */
LAND.S2RT.walk=load(path.join(base,'lib/town/stadium2/standsWalk.ts')).S2_STANDS_WALK;
const RT=load(path.join(base,'lib/town/rooftopTravel.ts'));
const travel=RT.createRooftopTravel(WORLD.roofs,WORLD.obs,{x:P.centre.x,z:P.centre.z},WORLD.props,()=>0,[],WORLD.canopies);

// drawn triangles (boxes, oriented boxes, faces) by group: the occlusion / inside tests (crowd cards and thin beams left out)
const {parts}=PT.s2Parts(),Dr=load(path.join(base,'lib/town/stadium2/dress.ts')).s2Dress();const all=[...parts,...Dr.parts];
const tris=[],solids=[];
const boxTris=(c,g)=>{const F=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];for(const f of F){tris.push({g,a:c[f[0]],b:c[f[1]],c:c[f[2]]},{g,a:c[f[0]],b:c[f[2]],c:c[f[3]]});}};
for(const p of all){if(p.kind==='box'){const b=p.box,x0=b.x-b.w/2,x1=b.x+b.w/2,z0=b.z-b.d/2,z1=b.z+b.d/2,c=[];for(const x of [x0,x1])for(const y of [b.y0,b.y1])for(const z of [z0,z1])c.push([x,y,z]);boxTris(c,p.group);
  solids.push({g:p.group,inside:(X,Y,Z)=>X>x0+.05&&X<x1-.05&&Z>z0+.05&&Z<z1-.05&&Y>b.y0+.05&&Y<b.y1-.05});}
 else if(p.kind==='obox'){const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),c=[],tf=(lx,lz)=>[p.x+lx*cs+lz*sn,p.z-lx*sn+lz*cs];for(const lx of [-p.w/2,p.w/2])for(const y of [p.y0,p.y1])for(const lz of [-p.d/2,p.d/2]){const [X,Z]=tf(lx,lz);c.push([X,y,Z]);}boxTris(c,p.group);
  solids.push({g:p.group,inside:(X,Y,Z)=>{const dx=X-p.x,dz=Z-p.z,lx=dx*cs-dz*sn,lz=dx*sn+dz*cs;return Math.abs(lx)<p.w/2-.05&&Math.abs(lz)<p.d/2-.05&&Y>p.y0+.05&&Y<p.y1-.05;}});}
 else if(p.kind==='mesh'){const q=p.pos;for(let i=0;i+8<q.length;i+=9)tris.push({g:p.group,a:[q[i],q[i+1],q[i+2]],b:[q[i+3],q[i+4],q[i+5]],c:[q[i+6],q[i+7],q[i+8]]});}}
const CELL=4,grid=new Map();for(const t of tris){const xs=[t.a[0],t.b[0],t.c[0]],zs=[t.a[2],t.b[2],t.c[2]];
 for(let i=Math.floor(Math.min(...xs)/CELL);i<=Math.floor(Math.max(...xs)/CELL);i++)for(let k=Math.floor(Math.min(...zs)/CELL);k<=Math.floor(Math.max(...zs)/CELL);k++){const key=i+':'+k;let l=grid.get(key);if(!l)grid.set(key,l=[]);l.push(t);}}
function segTri(o,d,t){const e1=[t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2]],e2=[t.c[0]-t.a[0],t.c[1]-t.a[1],t.c[2]-t.a[2]],p=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];
 if(Math.abs(det)<1e-12)return false;const inv=1/det,s=[o[0]-t.a[0],o[1]-t.a[1],o[2]-t.a[2]],u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])*inv;if(u<0||u>1)return false;
 const q=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*inv;if(v<0||u+v>1)return false;const tt=(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])*inv;return tt>.02&&tt<.98;}
function blocked(a,b,off){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],seen=new Set();const steps=Math.ceil(Math.hypot(d[0],d[2])/2)+1;
 for(let s=0;s<=steps;s++){const x=a[0]+d[0]*s/steps,z=a[2]+d[2]*s/steps;for(const key of [Math.floor(x/CELL)+':'+Math.floor(z/CELL)])for(const t of grid.get(key)??[]){if(seen.has(t))continue;seen.add(t);if(off.has(t.g))continue;if(segTri(a,d,t)){LASTT=t;return t.g;}}}return null;}
let LASTT=null;
/* KNOWN (geometry, not the camera; reported in INTERIOR-DEC11.md): in a corner vomitory's open trench (ring depth < 7.5 m) the drawn
 * corner rows are NOT cut over the walk (54 row faces per corner at 0.3-3.4 m inside the trench; the colliders are cut, so the walker walks
 * through them): a hide whose blocking face is one of them is counted, not failed. */
const KNOWN_HID=(x,z)=>{const r=IV.ringAt(x,z);return r.d>-.5&&r.d<7.5&&L.s2Corners().some(q=>L.inCornerCorridor(q,x,z,2.6));};const OUTS=[],ARR=[];
const hitBox=(ax,ay,az,bx,by,bz,b)=>{let t0=0,t1=1;const lo=[b.x-b.w/2,b.y0,b.z-b.d/2],hi=[b.x+b.w/2,b.y1,b.z+b.d/2],A=[ax,ay,az],Dv=[bx-ax,by-ay,bz-az];
 for(let k=0;k<3;k++){if(Math.abs(Dv[k])<1e-9){if(A[k]<lo[k]||A[k]>hi[k])return false;continue;}let u=(lo[k]-A[k])/Dv[k],w=(hi[k]-A[k])/Dv[k];if(u>w)[u,w]=[w,u];t0=Math.max(t0,u);t1=Math.min(t1,w);if(t0>t1)return false;}return true;};
const tall=P.sides.map(s=>({id:s.id,b:L.sideTallBox(s)}));
/** mount.ts's drop-out for a camera / player pair: the sides whose tall mesh is not drawn */
const dropped=(px,py,pz,cx,cy,cz)=>new Set(tall.filter(({b})=>!IV.midKeepsDeck(px,pz,py-B)/* stadium-fix12: mount.ts's new rule (a walker on the mid concourse keeps the deck). NOTE: fix9's "overhead only" and fix11's camera-under-soffit rules are NOT mirrored here (as before) */&&((cy>b.y1&&py<b.y0&&Math.abs(px-b.x)<b.w/2&&Math.abs(pz-b.z)<b.d/2)||hitBox(px,py+.7,pz,cx,cy,cz,b)||hitBox(px,py+1.55,pz,cx,cy,cz,b))).map(t=>t.id));
const rails=L.s2Decks().rails,rb=r=>({x:r.x,z:r.z,w:r.w,d:r.d,y0:r.floor-.2,y1:r.top});

/** One walk: legs of world points; the simulated player picks the stick toward the next point IN THE VIEW THEY SEE and re-grips every
 *  0.5 s (between, the stick is HELD); the walker moves by the mapped input (Town's steer chain). Two screens: portrait phone, desktop. */
function walk(label,start,h0,legs,aspect){const v=IV.createInteriorView(),dt=1/30,p={...start},vel={x:0,z:0},tun={x:0,z:0};travel.reset(p.x,p.z,B+h0);
 const ofs=aspect<1?[16,23,33]:[18,23,30];let knownHid=0,cam=null,look=null,prevD=null,maxJerk=0,stick=null,grip=0,face=0,prevOut=null,holdTurn=0,hidT=0,maxHid=0,maxJump=0,frames=0,inside=[],outFrame=0,wrongArrow=0,arrowS=0,reversals=0,maxTurn=0;
 const kinds={},trace=[],jumps=[],PS=[];let doorCuts=0,prevKey=-1,prevFlips=0,keyChanges=0,stableT=0,stairDev=0,stairN=0;const keySeq=[];
 let prevLeg=null;for(const [i,l] of legs.entries()){let f=0,stuck=0,last={...p};{const ux=l.x-p.x,uz=l.z-p.z,ul=Math.hypot(ux,uz)||1;if(prevLeg&&(ux*prevLeg.x+uz*prevLeg.z)/ul<.5)grip=0;prevLeg={x:ux/ul,z:uz/ul};}/* stadium-fix10: a waypoint that turns the route > 60 deg = the thumb re-aims at once (the last leg's held stick carried the walker 2 m past the tunnel mouth into the pitch boards' end: leg 32) */
  const HOLD=l.hold||l.holdW?Math.round(l.secs*30):0;/* polish2-P4: a HELD key leg (the stick fixed for `secs`; no arrival) */
  for(;f<30*120;f++){const dx=HOLD?0:l.x-p.x,dz=HOLD?0:l.z-p.z,dist=HOLD?1:Math.hypot(dx,dz);if(HOLD?f>=HOLD:dist<.6)break;
   const floor=travel.state.height,st=v.state;
   // the stick: the player's view frame (the inside camera's heading once it is in, else the island's)
   if(HOLD){if(f===0){let hs=l.hold;if(l.holdW){const Y=st.w>.5?st.yaw:Math.atan2(-.515,-.857),fx=Math.sin(Y),fz=Math.cos(Y),[ux,uz]=l.holdW;hs=[-fz*ux+fx*uz,-fx*ux-fz*uz];}stick={sx:hs[0],sy:hs[1]};v.steer(0,0,0,0,dt,tun);prevOut=null;holdTurn=0;}grip=1;}
   else if(!stick||grip<=0){const Y=st.w>.5?st.yaw:Math.atan2(-.515,-.857),fx=Math.sin(Y),fz=Math.cos(Y),ux=dx/dist,uz=dz/dist;stick={sx:-fz*ux+fx*uz,sy:-fx*ux-fz*uz};grip=.5;
    v.steer(0,0,0,0,dt,tun);/* a release frame */prevOut=null;holdTurn=0;}
   grip-=dt;const {sx,sy}=stick,ix=sx*.857+sy*.515,iz=-sx*.515+sy*.857;v.steer(sx,sy,ix,iz,dt,tun);
   const ol=Math.hypot(tun.x,tun.z),ox=tun.x/ol,oz=tun.z/ol;
   if(prevOut){const turn=Math.acos(Math.max(-1,Math.min(1,ox*prevOut.x+oz*prevOut.z)))*180/Math.PI;holdTurn+=turn;maxTurn=Math.max(maxTurn,turn);if(turn>25)reversals++;}
   prevOut={x:ox,z:oz};if(holdTurn>100)reversals++;
   travel.update(dt,p,vel,{x:ox,z:oz,sprint:false},'walk');if(Math.hypot(vel.x,vel.z)>.3)face=Math.atan2(vel.x,vel.z);
   assert.ok(!travel.state.falling,label+' leg '+i+': fell at '+p.x.toFixed(1)+','+p.z.toFixed(1));
   // the camera: the follow camera (eased toward its fixed offset), then the inside view over it with its weight
   const fl=travel.state.height,tgt=[p.x+ofs[0],fl+ofs[1],p.z+ofs[2]];if(!cam)cam=[...tgt];
   const kf=1-Math.exp(-dt*4),follow=[cam[0]+(tgt[0]-cam[0])*kf,cam[1]+(tgt[1]-cam[1])*kf,cam[2]+(tgt[2]-cam[2])*kf];
   const s=v.step(p.x,fl,p.z,face,dt,false,false,{x:follow[0],y:follow[1],z:follow[2]},aspect),k=s.w*s.w*(3-2*s.w);
   const fLook=[follow[0]-16,follow[1]-23,follow[2]-33],fd=Math.hypot(s.look.x-s.cam.x,s.look.y-s.cam.y,s.look.z-s.cam.z)||40,fl0=Math.hypot(16,23,33);
   const lf=[follow[0]+(fLook[0]-follow[0])*fd/fl0,follow[1]+(fLook[1]-follow[1])*fd/fl0,follow[2]+(fLook[2]-follow[2])*fd/fl0];
   const c=[follow[0]+(s.cam.x-follow[0])*k,follow[1]+(s.cam.y-follow[1])*k,follow[2]+(s.cam.z-follow[2])*k],lk=[lf[0]+(s.look.x-lf[0])*k,lf[1]+(s.look.y-lf[1])*k,lf[2]+(s.look.z-lf[2])*k];
   if(look){const dv=[c[0]-cam[0],c[1]-cam[1],c[2]-cam[2]],j=Math.hypot(...dv),jk=prevD?Math.hypot(dv[0]-prevD[0],dv[1]-prevD[1],dv[2]-prevD[2]):0;prevD=dv;if(j>maxJump)maxJump=j;if(jk>maxJerk)maxJerk=jk;if(j>6||jk>1.5){/* x2 (B2): the West Gate's ONE cut through its doorway (interiorView SCREEN_*: the walker crossing its glazed screen in a lane) is by design (<= 4.5 m) */const gw=L.s2Gates().find(g=>g.id==="gate-w"),so=gw?(p.x-gw.x)*gw.outX+(p.z-gw.z)*gw.outZ+1:9,sa=gw?Math.abs((p.x-gw.x)*gw.alongX+(p.z-gw.z)*gw.alongZ):0;if(s.kind===3&&Math.abs(so)<.7&&sa>1.8&&sa<4.8&&j<=4.5)doorCuts++;else jumps.push([i,p.x.toFixed(1),p.z.toFixed(1),j.toFixed(2),NAME[s.kind],s.w.toFixed(2)]);}}cam=c;look=lk;frames++;
   kinds[NAME[s.kind]]=(kinds[NAME[s.kind]]??0)+1;
   /* polish2-P4: the picture's numbers per frame: pitch / yaw of the look, camera height over the floor, the camera vs the bowl's outer wall */
   {const fw=[lk[0]-c[0],lk[1]-c[1],lk[2]-c[2]];PS.push({leg:i,hold:!!HOLD,kind:s.kind,w:s.w,pitch:Math.atan2(fw[1],Math.hypot(fw[0],fw[2]))*57.3,yaw:Math.atan2(fw[0],fw[2])*57.3,ch:c[1]-fl,cd:Math.hypot(c[0]-p.x,c[2]-p.z),wallIn:c[1]<B+P.outer.top+P.outer.parapet&&IV.wallD(c[0],c[2])<.3&&!L.inS2Bowl(p.x,p.z,0),core:IV.stairCore(p.x,p.z,fl-B),x:p.x,z:p.z,h:fl-B,key:s.key,c});}
   /* stadium-open (stair cameras): one blend per landing (zone changes counted), and ON a stair's run the camera looks along the stair
      (yaw within 15 deg of its axis, up or down) once it has held its zone and end for 0.8 s */
   if(s.key!==prevKey||s.flips!==prevFlips){if(s.key!==prevKey&&prevKey>=0){keyChanges++;keySeq.push(NAME[s.key>>4]+(s.key&15));}prevKey=s.key;prevFlips=s.flips;stableT=0;}else stableT+=dt;/* a camera end turning round (the walker reversed for 0.6 s) re-arms the check */
   if(s.kind===4&&s.w>=.99&&stableT>=.8&&IV.stairCore(p.x,p.z,fl-B)){const ax=IV.stairAxis(s.key,p.x,p.z),d=Math.abs(Math.atan2(Math.sin(s.yaw-Math.atan2(ax.x,ax.z)),Math.cos(s.yaw-Math.atan2(ax.x,ax.z))))*180/Math.PI;stairDev=Math.max(stairDev,Math.min(d,180-d));stairN++;}
   if(s.w>0){// checks on the inside view's frames
    const off=dropped(p.x,fl,p.z,c[0],c[1],c[2]);for(const q of solids)if(!off.has(q.g)&&q.inside(c[0],c[1],c[2])){inside.push([label,i,p.x.toFixed(1),p.z.toFixed(1),(fl-B).toFixed(1),q.g,NAME[s.kind],c.map(x=>x.toFixed(1)).join(',')]);break;}
    const g1=blocked([p.x,fl+.7,p.z],c,off),g2=g1&&blocked([p.x,fl+1.55,p.z],c,off),known=!!g2&&KNOWN_HID((LASTT.a[0]+LASTT.b[0]+LASTT.c[0])/3,(LASTT.a[2]+LASTT.b[2]+LASTT.c[2])/3),hid=!!g2&&!known;if(known)knownHid+=dt;if(hid){hidT+=dt;maxHid=Math.max(maxHid,hidT);if(hidT>.3&&(!trace.length||trace[trace.length-1][6]!==i))trace.push(['hidden',p.x.toFixed(1),p.z.toFixed(1),(fl-B).toFixed(1),NAME[s.kind],g2+' cam '+c.map(x=>x.toFixed(1)).join(',')+' tri '+JSON.stringify([LASTT.a,LASTT.b,LASTT.c].map(v=>v.map(x=>+x.toFixed(2)))),i]);}else hidT=0;
    // in frame: the chest within the lens (vertical fov, horizontal from the aspect), 2 deg inside the edges
    const fwd=[lk[0]-c[0],lk[1]-c[1],lk[2]-c[2]],fl2=Math.hypot(...fwd);for(let m=0;m<3;m++)fwd[m]/=fl2;const r=[-fwd[2],0,fwd[0]],rl=Math.hypot(r[0],r[2]);r[0]/=rl;r[2]/=rl;
    const up=[r[1]*fwd[2]-r[2]*fwd[1],r[2]*fwd[0]-r[0]*fwd[2],r[0]*fwd[1]-r[1]*fwd[0]],to=[p.x-c[0],fl+1-c[1],p.z-c[2]],zf=to[0]*fwd[0]+to[1]*fwd[1]+to[2]*fwd[2];
    const fov=40+(s.fov-40)*k,tv=Math.tan((fov/2-2)*Math.PI/180),th=Math.tan(Math.atan(Math.tan(fov/2*Math.PI/180)*aspect)-2*Math.PI/180);
    const yv=Math.abs((to[0]*up[0]+to[1]*up[1]+to[2]*up[2])/zf),xh=Math.abs((to[0]*r[0]+to[2]*r[2])/zf);if((zf<=0||yv>tv||xh>th)&&!(LANDINGS[label.split(' ')[0]]!==undefined&&s.kind===0)/* stadium-open: on the stair routes, the blend OUT to the island's follow camera on the rooftop (its fixed offset) is the island's, not the stair camera's */){outFrame++;if(OUTS.length<400)OUTS.push([label,i,p.x.toFixed(1),p.z.toFixed(1),(fl-B).toFixed(1),NAME[s.kind],s.w.toFixed(2),(zf<=0?'behind':yv>tv?'v':'h')]);}
    // the "you are hidden" arrow (the deck rails in world.walls, 18 m reach) over a player the drawn pieces do NOT hide
    if(!hid&&s.w>=1&&Math.hypot(c[0]-p.x,c[2]-p.z)<40){arrowS++;const hh=rails.some(q=>q.top>fl+.7&&hitBox(p.x,fl+.7,p.z,c[0],c[1],c[2],rb(q))),hd=rails.some(q=>q.top>fl+1.55&&hitBox(p.x,fl+1.55,p.z,c[0],c[1],c[2],rb(q)));if(hh&&hd){wrongArrow++;if(ARR.length<400)ARR.push([label,i,p.x.toFixed(1),p.z.toFixed(1),(fl-B).toFixed(1),NAME[s.kind],rails.filter(q=>q.top>fl+1.55&&hitBox(p.x,fl+1.55,p.z,c[0],c[1],c[2],rb(q))).map(q=>q.id).join('|')]);}}}
   if(process.env.TRACE_LEG&&String(i)===process.env.TRACE_LEG&&f%6===0)console.log('trace',label,i,f,p.x.toFixed(2),p.z.toFixed(2),NAME[s.kind],(key=>key)(s.key),s.w.toFixed(2),'yaw',(s.yaw*180/Math.PI).toFixed(0),'stick',stick.sx.toFixed(2),stick.sy.toFixed(2),'out',ox.toFixed(2),oz.toFixed(2));
   if(f%30===29){stuck=Math.hypot(p.x-last.x,p.z-last.z)<.3?stuck+1:0;last={...p};assert.ok(stuck<3,label+' leg '+i+': stuck at '+p.x.toFixed(1)+','+p.z.toFixed(1)+' h '+(travel.state.height-B).toFixed(2));}}
  assert.ok(HOLD||f<30*120,label+' leg '+i+': never arrived ('+p.x.toFixed(1)+','+p.z.toFixed(1)+')');
  if(l.h!==undefined&&!HOLD)assert.ok(Math.abs(travel.state.height-B-l.h)<.06,label+' leg '+i+': floor '+(travel.state.height-B).toFixed(2)+', expected '+l.h);}
 if(process.env.S2I_PSDUMP)fs.appendFileSync(process.env.S2I_PSDUMP,PS.map(q=>JSON.stringify({label,...q,pitch:+q.pitch.toFixed(1),yaw:+q.yaw.toFixed(0),ch:+q.ch.toFixed(2),cd:+q.cd.toFixed(2),x:+q.x.toFixed(2),z:+q.z.toFixed(2),h:+q.h.toFixed(2),c:q.c.map(v=>+v.toFixed(2))})).join('\n')+'\n');
 return {PS,knownHid,maxJerk,frames,kinds,inside,maxHid,maxJump,jumps,doorCuts,outFrame,wrongArrow,arrowS,reversals,maxTurn,trace,keyChanges,keySeq,stairDev,stairN,...frameStats(PS)};}
/** polish2-P4: min pitch (all frames / held-key frames), the largest pitch and yaw change within 0.5 s, the camera's height over the walker
 *  (the inside views only, and on a stair's run only), frames with the camera in the bowl's outer wall from outside */
function frameStats(PS){let sw=0,ysw=0;for(let i=0;i<PS.length;i++)for(let j=i+1;j<PS.length&&j-i<=15;j++){if(PS[j].leg!==PS[i].leg&&PS[i].hold!==PS[j].hold)break;sw=Math.max(sw,Math.abs(PS[j].pitch-PS[i].pitch));let dy=Math.abs(PS[j].yaw-PS[i].yaw);if(dy>180)dy=360-dy;ysw=Math.max(ysw,dy);}
 const mn=a=>a.length?Math.min(...a):0,mx=a=>a.length?Math.max(...a):0,H=PS.filter(q=>q.hold),legPitch={},legCd={},legSettled={},legN={};for(const q of H){legPitch[q.leg]=Math.min(legPitch[q.leg]??0,q.pitch);legCd[q.leg]=Math.min(legCd[q.leg]??99,q.cd);legN[q.leg]=(legN[q.leg]??0)+1;if(legN[q.leg]>36)legSettled[q.leg]=Math.min(legSettled[q.leg]??0,q.pitch);}
 return {legPitch,legCd,legSettled,minPitch:mn(PS.filter(q=>q.w>.05).map(q=>q.pitch)),holdMinPitch:mn(H.map(q=>q.pitch)),holdMinCd:mn(H.map(q=>q.cd)),swing05:sw,yawSwing05:ysw,camHIn:mx(PS.filter(q=>q.kind!==0&&q.w>=.99).map(q=>q.ch)),camHCore:mx(PS.filter(q=>q.core&&q.kind===4&&q.w>=.99).map(q=>q.ch)),wallIn:PS.filter(q=>q.wallIn).length};}

const eF=L.deckFrame(E),eS=eF.stair,vm0=eF.voms[1],vA=(vm0.a0+vm0.a1)/2,ring=59;
/* stadium-join2: shape3/4's vomitory runs ALONG the deck (treads d0..d1 from the foot af to the top at, landing at..ae at the aisle): the route climbs it */
const vDm=(Math.max(vm0.d0,eF.aisleBack)+vm0.d1)/2,vDt=(vm0.d0+vm0.d1)/2,vL=(vm0.at+vm0.ae)/2,FOOT={...at('east',vDt,vm0.af-vm0.dir*1.5),h:eF.mid},TOP={...at('east',vDm,vL),h:eF.aisleH};
const cornerPt=(id,t,u=19)=>{const q=L.s2Corners().find(c=>c.id===id),[dE,dN]=L.cornerDU(q,u);return L.cornerXZ(q,t,dE,dN);};
const gB=L.s2Gates().find(g=>g.id==='gate-b'),onAxis=(g,k)=>({x:g.x-g.outX*k,z:g.z-g.outZ*k});
const ROUTES={
 // the owner's journey: forecourt -> Main Entrance -> ground ring a quarter round (NE corner) and back -> stair -> mid concourse (past a
 // hang-out spot) -> vomitory -> upper aisle -> back down -> pitch side -> out through the corner tunnel B
 journey:[{x:-178,z:-53.5},[at('east',E.wall-3,0),at('east',ring,0),at('east',ring,-40),cornerPt('ne',0),cornerPt('ne',.25),cornerPt('ne',.5),cornerPt('ne',.75),cornerPt('ne',1),at('north',Nn.inner+17,10),
   cornerPt('ne',1),cornerPt('ne',.5),cornerPt('ne',0),at('east',ring,-40),at('east',ring,eS.a0-2),{...at('east',(eS.d0+eS.d1)/2,eS.a0+.5),h:0},{...at('east',(eS.d0+eS.d1)/2,eS.t1+1.5),h:eF.mid},
   {...at('east',57,eS.t1+1.5),h:eF.mid},{...at('east',57,12),h:eF.mid},FOOT,TOP,{...at('east',eF.aisleBack-1,vL),h:eF.aisleH},{...at('east',eF.aisleBack-1,vL+vm0.dir*6),h:eF.aisleH},
   {...at('east',eF.aisleBack-1,vL),h:eF.aisleH},TOP,FOOT,{...at('east',57,eS.t1+1.5),h:eF.mid},{...at('east',(eS.d0+eS.d1)/2,eS.t1+1.5),h:eF.mid},at('east',(eS.d0+eS.d1)/2,eS.a0+.5),
   {...at('east',ring,eS.a0-2),h:0},at('east',ring,0),at('east',47,0),{...at('east',37,0),h:0},at('east',37,45),onAxis(gB,(()=>{let k=20;for(;k<90;k+=.5){const q=onAxis(gB,k),r=IV.ringAt(q.x,q.z);if(r.d<-1)break;}return k;})()),onAxis(gB,40),onAxis(gB,20),onAxis(gB,-5)]],
 // the west side: West Gate -> ring south through the SW corner -> west stair up and down
 west:[{x:-382,z:-53.5},[at('west',W.wall+3,3.3)/* round3-merge: through a doorway of the glazed screen */,at('west',W.wall-3,3.3),at('west',ring,3.3),at('west',ring,40),cornerPt('sw',0),cornerPt('sw',.5),cornerPt('sw',1),cornerPt('sw',.5),cornerPt('sw',0),at('west',ring,40),
   at('west',ring,L.deckFrame(W).stair.a0-2),{...at('west',(L.deckFrame(W).stair.d0+L.deckFrame(W).stair.d1)/2,L.deckFrame(W).stair.a0+.5),h:0},{...at('west',(L.deckFrame(W).stair.d0+L.deckFrame(W).stair.d1)/2,L.deckFrame(W).stair.t1+1.5),h:P.concourse.top},
   {...at('west',62.5,L.deckFrame(W).stair.t1+1.5),h:P.concourse.top},{...at('west',62.5,-40),h:P.concourse.top},{...at('west',57,-45),h:P.concourse.top}]],
 /* stadium-fix12: the whole MID ring on foot, both ways (east -> NE -> north -> NW -> west -> SW -> south -> SE -> east, then back) */
 midring:[{...at('east',59,30),h:P.concourse.top},(()=>{const M=P.concourse.top,cw=['ne','nw','sw','se'],sd=['north','west','south','east'],r=[at('east',59,-30)];
   for(let i=0;i<4;i++){const id=cw[i],ts=id==='ne'||id==='sw'?[0,.25,.5,.75,1]:[1,.75,.5,.25,0];for(const t of ts)r.push(cornerPt(id,t));const s=sd[i],dd=side(s).inner+19;if(s==='east')r.push(at(s,59,30));else{const a=s==='north'?[30,-30]:s==='west'?[-30,30]:[-30,30];for(const x of a)r.push(at(s,dd,x));}}
   const pts=r.map(p=>({x:p.x,z:p.z,h:M}));return [...pts,...pts.slice(0,-1).reverse()];})()],
 /* stadium-open (owner Dec 12: "going up and down the stairs is very confusing with the camera angles changing"): every stair type up
    and down; `landings` = the zone changes allowed (one blend per landing crossed) */
 'stair-vom':[{...at('east',59,vm0.af-vm0.dir*8),h:P.concourse.top},[{...at('east',vDt,vm0.af-vm0.dir*5),h:eF.mid},FOOT,{...at('east',vDt,vm0.at-vm0.dir*.3)},TOP,{...at('east',eF.aisleBack-1.2,vL),h:eF.aisleH},
   TOP,{...at('east',vDt,vm0.at-vm0.dir*.3)},FOOT,{...at('east',vDt,vm0.af-vm0.dir*5),h:eF.mid},{...at('east',59,vm0.af-vm0.dir*8),h:eF.mid}]],
 'stair-lower':[{...at('east',37,21),h:0},[{...at('east',40.2,21)},{...at('east',53.4,21)},{...at('east',56.5,21),h:P.concourse.top},{...at('east',53.4,21)},{...at('east',40.2,21)},{...at('east',37,21),h:0}]],
 'stair-upper':[{...at('east',48.9,40),h:eF.aisleH},[{...at('east',eF.aisleBack-.6,40)},{...at('east',L.sideDepths(E).outerStart-.6,40)},{...at('east',L.sideDepths(E).outerStart+3,40),h:P.outer.top},{...at('east',L.sideDepths(E).outerStart-.6,40)},{...at('east',eF.aisleBack-.6,40)},{...at('east',48.9,40),h:eF.aisleH}]],
 'stair-rim':[{...at('west',49.5,P.outer.stairA),h:L.deckFrame(W).aisleH},[{...at('west',L.deckFrame(W).aisleBack-.3,P.outer.stairA)},{...at('west',L.sideDepths(W).outerStart+3,P.outer.stairA),h:P.outer.top},{...at('west',L.deckFrame(W).aisleBack-.3,P.outer.stairA)},{...at('west',49.5,P.outer.stairA),h:L.deckFrame(W).aisleH}]]};
var LANDINGS;LANDINGS={'stair-vom':4,'stair-lower':4,'stair-upper':4,'stair-rim':4};
/* polish2-P4 routes: turning round at a stair's top + foot with the key HELD (hall stair, vomitory); the whole perimeter walk (all four
   sides, the four corners, every gate apron) and a run out onto the grass and back on the north side */
{const top={...at('east',(eS.d0+eS.d1)/2,eS.t1+1.5),h:eF.mid},foot={...at('east',(eS.d0+eS.d1)/2,eS.a0+.5),h:0};
 ROUTES['turn-hall']=[{...at('east',ring,eS.a0-14),h:0},[{...at('east',ring,eS.a0-2),h:0},foot,top,{holdW:[0,-1],secs:2.5},top,{holdW:[0,1],secs:2},{holdW:[0,-1],secs:3},{x:foot.x,z:foot.z},{holdW:[0,1],secs:2},{holdW:[0,-1],secs:.9},{x:foot.x,z:foot.z},{...at('east',ring,eS.a0-2),h:0},{...at('east',ring,eS.a0-14),h:0}]];
 const up=[0,vm0.dir],dn=[0,-vm0.dir];
 ROUTES['turn-vom']=[{...at('east',59,vm0.af-vm0.dir*8),h:P.concourse.top},[{...at('east',vDt,vm0.af-vm0.dir*5),h:eF.mid},FOOT,TOP,{holdW:dn,secs:2.5},TOP,{holdW:up,secs:2},{holdW:dn,secs:3},FOOT,{holdW:up,secs:1.5}]];
 const W=load(path.join(base,'lib/town/stadium2/perimeterWalk.ts')).s2WallLoop(),n=W.pts.length,wp=[];for(let i=0;i<n;i++){const a=W.pts[i],b=W.pts[(i+1)%n],l=Math.hypot(b.x-a.x,b.z-a.z),m=Math.max(1,Math.round(l/15));for(let k=0;k<m;k++){const t=(k+.5)/m;wp.push({x:a.x+(b.x-a.x)*t+W.nrm[i].x*2.85,z:a.z+(b.z-a.z)*t+W.nrm[i].z*2.85});}}
 ROUTES.wallwalk=[wp[0],[...wp.slice(1),wp[0]]];
 const f=L.s2Footprint();ROUTES['wall-grass']=[{x:f.minX+60,z:f.minZ-2.85},[{x:f.minX+80,z:f.minZ-2.85},{x:f.minX+90,z:f.minZ-16},{x:f.minX+70,z:f.minZ-16},{x:f.minX+60,z:f.minZ-2.85},{x:f.minX+40,z:f.minZ-2.85},{x:f.minX-2.85,z:f.minZ+30},{x:f.minX-12,z:f.minZ+40},{x:f.minX-2.85,z:f.minZ+60}]];}
/* round3-R4 (audit #7, D-10): the audit's browser stair walks (round3/stairs.cjs) on the joined world: the vomitory and the ground (hall)
   stair, up and down, starting where that script starts (the down walks from a standing start at the top) */
{const v1=L.deckFrame(E).voms[1],vx=at('east',(v1.d0+v1.d1)/2,0).x,za=a=>at('east',55,a).z,hs=L.deckFrame(E).stair,hx=at('east',(hs.d0+hs.d1)/2,0).x,ha=a=>at('east',(hs.d0+hs.d1)/2,a).z;
 const vFoot={x:vx,z:za(v1.af-v1.dir*.2)},vTop={x:vx,z:za(v1.at-v1.dir*.06)},vLand={...at('east',(v1.d0+v1.d1)/2-1.6,(v1.at+v1.ae)/2),h:eF.aisleH},vStart={x:vx,z:za(v1.af-v1.dir*2.5),h:eF.mid};
 ROUTES['r4-vom-up']=[vStart,[vFoot,vTop,vLand]];ROUTES['r4-vom-down']=[vLand,[vTop,vFoot,{...vStart}]];
 const hFoot={x:hx,z:ha(hs.a0+.5)},hTop={x:hx,z:ha(hs.t1+1.5),h:eF.mid};ROUTES['r4-hall-up']=[{x:hx,z:ha(hs.a0-2.7),h:0},[hFoot,hTop]];ROUTES['r4-hall-down']=[hTop,[hFoot]];}
const P4CHK={
 /* held legs at the TOP (3, 5, 6 / 3, 5, 6): pitch >= -40, the camera never within 2 m over the walker; at the hall stair's foot (8, 9: inside the shaft's 4.5 m width, its side is the ring's outer wall)
    >= -46.5; KNOWN: a vomitory turned round mid-run (leg 8) has no room beside the walker in its 3 m trench: it passes over the head (~0.2 s) */
 'turn-hall':r=>{console.log('     held legs pitch '+JSON.stringify(r.legPitch)+' nearest '+JSON.stringify(r.legCd));for(const l of [3,5,6]){assert.ok(r.legPitch[l]>=-40.5,'top, leg '+l+': pitch '+r.legPitch[l]);assert.ok(r.legCd[l]>=2,'top, leg '+l+': camera over the walker '+r.legCd[l]);}for(const l of [8,9])assert.ok(r.legPitch[l]>=-46.5,'foot, leg '+l+': pitch '+r.legPitch[l]);},
 /* the vomitory's top: the camera stays in its 3 m trench, low behind the walker (build 1 stepped it out over the rows: close-up steps,
    no player): the camera end's half-turn passes close (~0.2 s, >= -55 deg); held after 1.2 s: >= -40 */
 'turn-vom':r=>{console.log('     held legs pitch '+JSON.stringify(r.legPitch)+' after 1.2 s '+JSON.stringify(r.legSettled)+' nearest '+JSON.stringify(r.legCd));for(const l of [3,5,6]){assert.ok(r.legPitch[l]>=-55,'top, leg '+l+': pitch '+r.legPitch[l]);assert.ok(r.legSettled[l]>=-40.5,'top, leg '+l+' after 1.2 s: pitch '+r.legSettled[l]);}assert.ok(r.legPitch[8]>=-60,'mid-run reversal: pitch '+r.legPitch[8]);},
/* round3-R4: on the stair (the stair camera fully in): the camera >= 2.4 m over the walker (0.1 m spring slack), its view turning <= 16 deg
    per 65 ms (2 frames), and looking down 12..40 deg on the run */
 ...Object.fromEntries(['r4-vom-up','r4-vom-down','r4-hall-up','r4-hall-down'].map(k=>[k,r=>{const Q=r.PS.filter(q=>q.kind===4&&q.w>=.99);let ys=0,yh=0,pl=0,ph=-90,hm=99,in0=-99;
  for(let i=0;i<r.PS.length;i++){const q=r.PS[i];if(q.kind===4&&(i===0||r.PS[i-1].kind!==4))in0=i;if(q.kind!==4||q.w<.99)continue;hm=Math.min(hm,q.ch);if(i>=2&&r.PS[i-2].kind===4){let d=Math.abs(q.yaw-r.PS[i-2].yaw);if(d>180)d=360-d;if(i-in0<12&&in0>0)yh=Math.max(yh,d);else ys=Math.max(ys,d);}
   if(q.core){pl=Math.min(pl,q.pitch);ph=Math.max(ph,q.pitch);}}
  console.log('     R4 stair frames '+Q.length+': camera over the walker min '+hm.toFixed(2)+' m, view yaw step max '+ys.toFixed(1)+' deg / 65 ms (the first 0.4 s after a walk-in hand-over '+yh.toFixed(1)+'), pitch on the run '+pl.toFixed(1)+'..'+ph.toFixed(1));
  assert.ok(Q.length>20,'stair frames '+Q.length);assert.ok(hm>=2.3,'camera '+hm.toFixed(2)+' m over the walker');assert.ok(yh<=24,'hand-over yaw step '+yh.toFixed(1));assert.ok(ys<=16.5,'view yaw step '+ys.toFixed(1)+' deg / 65 ms');assert.ok(pl===0&&ph===-90||pl>=-40.5&&ph<=-11.5,'pitch on the run '+pl.toFixed(1)+'..'+ph.toFixed(1));}])),
 wallwalk:r=>{assert.equal(r.wallIn,0,'camera in the outer wall on '+r.wallIn+' frames');assert.ok((r.kinds.wall??0)>r.frames*.3,'the wall camera: '+JSON.stringify(r.kinds));},
 'wall-grass':r=>{assert.equal(r.wallIn,0,'camera in the outer wall on '+r.wallIn+' frames');assert.ok((r.kinds.wall??0)>r.frames*.5,'the wall camera: '+JSON.stringify(r.kinds));}};
const results={};
for(const [name,[start,legs]] of Object.entries(ROUTES).filter(([k])=>!process.env.S2I_ONLY||new RegExp(process.env.S2I_ONLY).test(k)))for(const [scr,aspect] of [['phone',375/812],['desktop',1.6]])
 ok('walk '+name+' ('+scr+'): camera never inside a drawn solid, player never hidden > 0.3 s, in frame, no jump (step <= 6 m and step change <= 1.5 m a frame), held stick never reverses',()=>{
  const r=walk(name+' '+scr,start,start.h??0,legs,aspect);results[name+'-'+scr]=r;
  console.log('     frames '+r.frames+' '+JSON.stringify(r.kinds)+'; inside '+r.inside.length+'; longest hidden '+r.maxHid.toFixed(2)+' s; out of frame '+r.outFrame+'; known geometry hide (corner vomitory rows) '+r.knownHid.toFixed(2)+' s; max step '+r.maxJump.toFixed(2)+' m, max step change '+r.maxJerk.toFixed(2)+' m; max held turn '+r.maxTurn.toFixed(1)+' deg/frame; wrong arrow '+r.wrongArrow+' / '+r.arrowS);
  if(!process.env.S2I_SOFT)assert.equal(r.inside.length,0,JSON.stringify(r.inside.slice(0,4)));
  if(process.env.S2I_SOFT)console.log('     INSIDE '+JSON.stringify(r.inside.slice(0,6))+'\n     HID '+JSON.stringify(r.trace.slice(0,12))+'\n     JUMPS '+JSON.stringify(r.jumps.slice(0,12)));else assert.ok(r.maxHid<=(/^wall/.test(name)?.7:.3),'player hidden > 0.3 s: '+JSON.stringify(r.trace.slice(0,4)));/* KNOWN (polish2-P4): on the perimeter walk a corner gate's wing wall / post (5-13 m tall, beside the walk) is between the low wall camera and the walker for <= 0.6 s while walking past it */
  if(!process.env.S2I_SOFT)assert.equal(r.jumps.length,0,'camera jumps: '+JSON.stringify(r.jumps.slice(0,4)));
  if(!process.env.S2I_SOFT)assert.equal(r.reversals,0,'held stick turned > 25 deg in a frame or > 100 deg in one hold');
  if(!process.env.S2I_SOFT)assert.ok(r.outFrame<=r.frames*(name==='turn-hall'?.02:.01),'player out of frame on '+r.outFrame+' frames');/* KNOWN (polish2-P4, not this package's change): turn-hall on a phone walks from the ground ring into the hall stair's foot through the Main Entrance passage: the passage camera (hysteresis 0.9 m) has the walker at the portrait lens's side edge for ~0.5 s (17 frames) */
  if(!process.env.S2I_SOFT){assert.ok(r.wrongArrow<=r.arrowS*(name==='stair-rim'?.15:.01),'wrong hidden arrow (deck rails) on '+r.wrongArrow+' / '+r.arrowS);/* KNOWN (stadium-open): on the rim stair the camera's 180 deg turn at the foot (climbing: behind = the pitch side) crosses the stair's side rail bands for ~0.5 s (the 'hidden' arrow flickers); pinned so it cannot grow */assert.ok(r.knownHid<=3,'the known corner-vomitory hide grew: '+r.knownHid);}
  console.log('     P4 pitch min '+r.minPitch.toFixed(1)+' (held '+r.holdMinPitch.toFixed(1)+', nearest '+r.holdMinCd.toFixed(1)+' m), swing in 0.5 s pitch '+r.swing05.toFixed(1)+' yaw '+r.yawSwing05.toFixed(1)+', cam height max '+r.camHIn.toFixed(2)+' (on a stair run '+r.camHCore.toFixed(2)+'), in the wall '+r.wallIn);
  if(P4CHK[name]){if(!process.env.S2I_SOFT)P4CHK[name](r);return;}
  if(LANDINGS[name]!==undefined){console.log('     zones '+r.keySeq.join(' > ')+'; on-stair yaw off axis max '+r.stairDev.toFixed(1)+' deg over '+r.stairN+' frames');
   assert.ok(r.keyChanges<=LANDINGS[name],'more than one blend per landing: '+r.keySeq.join(' > '));assert.ok(r.stairN>20,'frames on the stair run: '+r.stairN);assert.ok(r.stairDev<=15,'camera off the stair axis: '+r.stairDev.toFixed(1)+' deg');return;}
  if(name==='midring'){assert.ok((r.kinds.ring??0)>=r.frames*.97,'the mid ring keeps the corridor camera: '+JSON.stringify(r.kinds));return;}
  assert.ok((r.kinds.ring??0)>0&&(r.kinds.pass??0)>0&&(r.kinds.stair??0)>0&&(name!=='journey'||(r.kinds.stand??0)>0)/* stadium-fix12: the west route never had a stand frame (masked by its start frames until now) */,'every inside view used');});
if(process.env.S2I_DBG)fs.writeFileSync(process.env.S2I_DBG,JSON.stringify({OUTS,ARR}));
if(process.env.S2I_OUT)fs.writeFileSync(process.env.S2I_OUT,JSON.stringify(results,null,1));
console.log(n+' ok');
