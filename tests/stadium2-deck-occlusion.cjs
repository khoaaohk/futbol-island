// deck-occl (Dec 14 2026; owner on the release build, pitch level by the south-west corner during an exhibition: "the top is blocking
// the player"). The camera the game actually uses at pitch level inside the new bowl (the island's follow camera at its fixed offset, then
// lib/town/stadium2/interiorView.ts over it with its weight) and mount.ts's side drop-out (occlude.ts s2SideDrops): the segment camera ->
// the player's chest must not cross any DRAWN stadium solid (parts.ts + dress.ts triangles; the dropped sides left out) for
//  1. steady views (stand 3 s) every 2 m round the pitch-side apron (3 rings), the lower stand's front rows 1-3 (all four sides + the
//     corners, at constant ring depth), the touchlines / goal lines and the pitch's south + east bands, desktop + phone: 0 blocked;
//  2. walks round those loops and across every zone boundary from the pitch (walk 4 m/s + sprint 8 m/s): 0 blocked frames at pitch
//     level; the camera's step per frame (30 fps, the walker's own move taken out) on the new band hand-overs <= 4.2 m and never more than the existing
//     pitch -> apron hand-overs: 3.9-4.7 m) and <= 0.5 m while walking round the apron;
//  3. the zones: the pitch's north + west + middle keep the follow camera; the south / east bands are the stand camera's.
// usage: node tests/stadium2-deck-occlusion.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),IV=load(path.join(base,'lib/town/stadium2/interiorView.ts')),OC=load(path.join(base,'lib/town/stadium2/occlude.ts'));
const P=L.s2Params(),B=P.baseY,C=P.centre,V=IV.VIEW,NAME=['out','stand','ring','pass','stair','wall'];
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};

// drawn triangles (boxes, oriented boxes, meshes; crowd cards + thin beams left out), by group, on a 4 m grid
const {parts}=PT.s2Parts(),Dr=load(path.join(base,'lib/town/stadium2/dress.ts')).s2Dress(),tris=[];
const boxTris=(c,g,id)=>{for(const f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])tris.push({g,id,a:c[f[0]],b:c[f[1]],c:c[f[2]]},{g,id,a:c[f[0]],b:c[f[2]],c:c[f[3]]});};
for(const p of [...parts,...Dr.parts]){if(p.kind==='box'){const b=p.box,c=[];for(const x of [b.x-b.w/2,b.x+b.w/2])for(const y of [b.y0,b.y1])for(const z of [b.z-b.d/2,b.z+b.d/2])c.push([x,y,z]);boxTris(c,p.group,p.id);}
 else if(p.kind==='obox'){const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),c=[];for(const lx of [-p.w/2,p.w/2])for(const y of [p.y0,p.y1])for(const lz of [-p.d/2,p.d/2])c.push([p.x+lx*cs+lz*sn,y,p.z-lx*sn+lz*cs]);boxTris(c,p.group,p.id);}
 else if(p.kind==='mesh'){const q=p.pos;for(let i=0;i+8<q.length;i+=9)tris.push({g:p.group,id:p.id,a:[q[i],q[i+1],q[i+2]],b:[q[i+3],q[i+4],q[i+5]],c:[q[i+6],q[i+7],q[i+8]]});}}
const CELL=4,grid=new Map();for(const t of tris){const xs=[t.a[0],t.b[0],t.c[0]],zs=[t.a[2],t.b[2],t.c[2]];
 for(let i=Math.floor(Math.min(...xs)/CELL);i<=Math.floor(Math.max(...xs)/CELL);i++)for(let k=Math.floor(Math.min(...zs)/CELL);k<=Math.floor(Math.max(...zs)/CELL);k++){const key=i+':'+k;let l=grid.get(key);if(!l)grid.set(key,l=[]);l.push(t);}}
function segTri(o,d,t){const e1=[t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2]],e2=[t.c[0]-t.a[0],t.c[1]-t.a[1],t.c[2]-t.a[2]],p=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];
 if(Math.abs(det)<1e-12)return false;const inv=1/det,s=[o[0]-t.a[0],o[1]-t.a[1],o[2]-t.a[2]],u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])*inv;if(u<0||u>1)return false;
 const q=[s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]],v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])*inv;if(v<0||u+v>1)return false;const tt=(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])*inv;return tt>.02&&tt<.98;}
function blocked(a,b,off){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],seen=new Set(),steps=Math.ceil(Math.hypot(d[0],d[2])/2)+1;
 for(let s=0;s<=steps;s++){const key=Math.floor((a[0]+d[0]*s/steps)/CELL)+':'+Math.floor((a[2]+d[2]*s/steps)/CELL);for(const t of grid.get(key)??[]){if(seen.has(t))continue;seen.add(t);if(off.has(t.g))continue;if(segTri(a,d,t))return t.g+'/'+(t.id||'');}}return null;}
/** mount.ts update(): the sides whose tall mesh is not drawn for this player / camera pair */
const tall=P.sides.map(s=>({id:s.id,b:L.sideTallBox(s)}));
const dropped=(px,py,pz,cx,cy,cz)=>new Set(tall.filter(({b})=>OC.s2SideDrops(px,py,pz,cx,cy,cz,b,{nearBowl:true,camUnder:cy<B+P.upper.soffit-.02,midNow:IV.midKeepsDeck(px,pz,py-B),inWall:(x,z)=>L.inS2Bowl(x,z,0)})).map(t=>t.id));
/** the walk floor (world y) at a pitch-level / lower-row spot: the lower rows by ring depth */
const floorAt=(x,z)=>{const d=IV.ringAt(x,z).d;return d<0?B:B+P.lower.rise*(Math.min(P.lower.rows-1,Math.floor(d/P.lower.rowDepth))+1);};
/** a loop at constant ring depth d (apron: d < 0; row k's middle: d = k - .5), every `step` m: rays from the centre, bisected */
function ringLoop(d,step){const raw=[];for(let i=0;i<2880;i++){const a=i/2880*2*Math.PI,ux=Math.cos(a),uz=Math.sin(a);let lo=10,hi=120;for(let k=0;k<40;k++){const m=(lo+hi)/2;if(IV.ringAt(C.x+ux*m,C.z+uz*m).d<d)lo=m;else hi=m;}raw.push({x:C.x+ux*lo,z:C.z+uz*lo});}
 const out=[raw[0]];let acc=0;for(let i=1;i<raw.length;i++){acc+=Math.hypot(raw[i].x-raw[i-1].x,raw[i].z-raw[i-1].z);if(acc>=step){out.push(raw[i]);acc=0;}}return out;}
/** a rectangle round the pitch centre (local half sizes), every `step` m */
function rect(X,Z,step){const pts=[],seg=(x0,z0,x1,z1)=>{const k=Math.max(1,Math.round(Math.hypot(x1-x0,z1-z0)/step));for(let i=0;i<k;i++)pts.push({x:C.x+x0+(x1-x0)*i/k,z:C.z+z0+(z1-z0)*i/k});};seg(-X,-Z,X,-Z);seg(X,-Z,X,Z);seg(X,Z,-X,Z);seg(-X,Z,-X,-Z);return pts;}
const SCREENS=[['phone',375/812,[16,23,33]],['desktop',1.6,[18,23,30]]];
/** the game's camera chain for one walk (pts = the walker per frame at 30 fps): the follow camera eased to its offset, the inside view over
 *  it with its eased weight (Town: S2RT cam.apply). Per frame: blocked chest, the step (walker's move taken out), the zone. */
function chain(pts,aspect,ofs,each){const v=IV.createInteriorView(),dt=1/30;let cam=null,prev=null,face=0;
 for(let i=0;i<pts.length;i++){const p=pts[i],fl=floorAt(p.x,p.z);if(i>0&&Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z)>1e-4)face=Math.atan2(p.x-pts[i-1].x,p.z-pts[i-1].z);
  const tgt=[p.x+ofs[0],fl+ofs[1],p.z+ofs[2]];if(!cam)cam=[...tgt];const kf=1-Math.exp(-dt*4);cam=cam.map((c,k)=>c+(tgt[k]-c)*kf);
  const s=v.step(p.x,fl,p.z,face,dt,false,false,{x:cam[0],y:cam[1],z:cam[2]},aspect),k=s.w*s.w*(3-2*s.w),c=[cam[0]+(s.cam.x-cam[0])*k,cam[1]+(s.cam.y-cam[1])*k,cam[2]+(s.cam.z-cam[2])*k];
  const step=prev?Math.hypot(c[0]-prev[0]-(p.x-prev[3]),c[1]-prev[1],c[2]-prev[2]-(p.z-prev[4])):0;prev=[...c,p.x,p.z];
  each(i,p,fl,c,s,step);}}
const loc=(p,fl)=>[+(p.x-C.x).toFixed(1),+(p.z-C.z).toFixed(1),+(fl-B).toFixed(1)];
const hit=(p,fl,c)=>blocked([p.x,fl+1.2,p.z],c,dropped(p.x,fl,p.z,c[0],c[1],c[2]));

// the sample sets: pitch-side apron (3 rings: by the boards, the middle, at the stand's front), lower front rows 1-3, the pitch's edge
const SETS=[['apron by the boards',-6.5],['apron middle',-3.8],['apron at the stand',-.8],['row 1',.5],['row 2',1.5],['row 3',2.5]].map(([nm,d])=>[nm,ringLoop(d,2)]);
SETS.push(['touchlines + goal lines',rect(31.5,50,2)],['south band (pitch)',rect(26,42,2)],['inside the follow camera zone',rect(25,37,2)]);

ok('zones: the pitch middle, north + west keep the follow camera; its south + east bands and the apron are the stand camera',()=>{
 const z=(lx,lz,want)=>{const k=IV.classify(C.x+lx,C.z+lz,0);assert.equal(NAME[k>>4],want,lx+','+lz+' = '+NAME[k>>4]);};
 for(const [lx,lz] of [[0,0],[0,-50],[-32,0],[-32,-50],[25,-50],[25,37],[-32,37]])z(lx,lz,'out');
 for(const [lx,lz] of [[0,39],[0,50.5],[-32,45],[27,0],[32,-40],[30,45],[-36,53],[36,-53],[0,-54]])z(lx,lz,'stand');
 assert.equal(IV.FOLLOW_BAND,13);assert.equal(IV.FOLLOW_BAND_E,7);});

ok('steady views every 2 m (apron x3, front rows 1-3, touchlines + goal lines, the pitch bands; desktop + phone): 0 blocked',()=>{
 let total=0,pass=0;const bad=[];
 for(const [nm,pts] of SETS)for(const [scr,aspect,ofs] of SCREENS)for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length],ux=q.x-p.x,uz=q.z-p.z,ul=Math.hypot(ux,uz)||1;
  if((IV.classify(p.x,p.z,floorAt(p.x,p.z)-B)>>4)===V.PASS)continue;/* a gate's passage / corner vomitory: its own corridor camera (stadium2-interior) */
  /* walk 1.5 m in along the loop, then stand 3 s: the camera the rule settles on */
  const walk=[];for(let f=0;f<12;f++)walk.push({x:p.x-ux/ul*1.5*(1-f/11),z:p.z-uz/ul*1.5*(1-f/11)});for(let f=0;f<90;f++)walk.push(p);
  let last=null;chain(walk,aspect,ofs,(f,pp,fl,c,s)=>{if(f===walk.length-1)last={fl,c,kind:s.kind};});if(last.kind===V.PASS){pass++;continue;}/* settled in a passage by its hysteresis (the walk-in came out of the Main Entrance / West Gate trench): its corridor camera */total++;
  const g=hit(p,last.fl,last.c);if(g)bad.push([nm,scr,...loc(p,last.fl),g]);}
 console.log('     samples '+total+' (+'+pass+' held by a passage camera)'+', blocked '+bad.length+(bad.length?' '+JSON.stringify(bad.slice(0,8)):''));assert.ok(total>1500,'samples '+total);assert.equal(bad.length,0);});

ok('walks round every loop both ways (4 m/s) and across every boundary from the pitch (4 + 8 m/s): 0 blocked frames at pitch level; steps',()=>{
 const res=[];
 const run=(label,pts,band)=>{for(const [scr,aspect,ofs] of SCREENS){let blk=0,first=null,mx=0,mxAt=null,lowBlk=0;
   chain(pts,aspect,ofs,(i,p,fl,c,s,step)=>{if(i<45)return;if(step>mx){mx=step;mxAt=[...loc(p,fl),NAME[s.kind],+s.w.toFixed(2)];}
    const g=hit(p,fl,c);if(g){if(fl-B<.25){blk++;first=first||[...loc(p,fl),NAME[s.kind],g];}else lowBlk++;}});
   res.push({label,scr,blk,first,rowBlk:lowBlk,mx:+mx.toFixed(2),mxAt,band});}};
 const path=(a,b,spd)=>{const out=[];for(let i=0;i<45;i++)out.push({x:C.x+a[0],z:C.z+a[1]});const l=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.ceil(l/(spd/30));for(let i=0;i<=k;i++)out.push({x:C.x+a[0]+(b[0]-a[0])*i/k,z:C.z+a[1]+(b[1]-a[1])*i/k});for(let i=0;i<45;i++)out.push({x:C.x+b[0],z:C.z+b[1]});return out;};
 const dense=pts=>{const o=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],k=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/(4/30)));for(let j=0;j<k;j++)o.push({x:a.x+(b.x-a.x)*j/k,z:a.z+(b.z-a.z)*j/k});}return o;};
 for(const [nm,pts] of SETS.slice(0,3)){const d=dense(pts);run(nm+' cw',d,'apron');run(nm+' ccw',[...d].reverse(),'apron');}
 /* the new hand-overs (south band, east band; the owner's south-west corner) and the existing ones (west, north) for reference */
 const X=[[[0,0],[0,50.5],'S'],[[0,50.5],[0,0],'S'],[[-30,0],[-30,50],'S'],[[-31,20],[-35,52],'S'],[[0,0],[-35,52],'S'],[[0,0],[35,52],'S'],[[35,52],[0,0],'S'],
  [[0,0],[37,0],'E'],[[0,-20],[37,-20],'E'],[[0,30],[37,30],'E'],[[0,-45],[37,-45],'E'],[[37,0],[0,0],'E'],[[0,0],[-37,0],'old'],[[0,0],[0,-54],'old']];
 for(const spd of [4,8])for(const [a,b,band] of X)run(JSON.stringify([a,b])+' '+spd+' m/s',path(a,b,spd),band);
 for(const r of res)if(r.blk||r.mx>2.5)console.log('     '+r.label+' '+r.scr+': blocked '+r.blk+(r.first?' '+JSON.stringify(r.first):'')+', max step '+r.mx+' m '+JSON.stringify(r.mxAt));
 const pitch=res.filter(r=>r.band!=='old');console.log('     walks '+res.length+'; pitch-level blocked frames '+pitch.reduce((s,r)=>s+r.blk,0)+'; apron max step '+Math.max(...res.filter(r=>r.band==='apron').map(r=>r.mx)).toFixed(2)+' m; new hand-overs max step '+Math.max(...res.filter(r=>r.band==='S'||r.band==='E').map(r=>r.mx)).toFixed(2)+' m (existing west / north '+Math.max(...res.filter(r=>r.band==='old').map(r=>r.mx)).toFixed(2)+')');
 for(const r of pitch)assert.equal(r.blk,0,r.label+' '+r.scr+' blocked at pitch level '+JSON.stringify(r.first));
 for(const r of res.filter(r=>r.band==='apron'))assert.ok(r.mx<=.5,r.label+' '+r.scr+' step '+r.mx);
 const oldMx=Math.max(...res.filter(r=>r.band==='old').map(r=>r.mx));for(const r of res.filter(r=>r.band==='S'||r.band==='E'))assert.ok(r.mx<=Math.min(4.2,oldMx),r.label+' '+r.scr+' step '+r.mx+' '+JSON.stringify(r.mxAt));});
console.log(n+' checks passed');
