// Nando's home (lib/rooms/legendHome): the walk, the ways between the floors, the texts and the shelves. Node only: node tests/legend-home.cjs
const assert=require('assert'),fs=require('fs'),path=require('path'),ts=require('typescript'),Module=require('module');
const root=path.join(__dirname,'..'),cache={};
function load(rel){const f=['.ts','.tsx'].map(e=>path.join(root,rel+e)).find(fs.existsSync);if(cache[f])return cache[f].exports;const m={exports:{}};cache[f]=m;const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:'commonjs',target:'es2022'}}).outputText;
 new Function('exports','module','require',js)(m.exports,m,r=>r.startsWith('@/')?load(r.slice(2)):r.startsWith('.')?load(path.join(path.dirname(rel),r)):require(r));return m.exports;}
const H=load('lib/rooms/legendHome/homeLayout'),S=load('lib/rooms/legendHome/homeStory'),C=load('lib/rooms/legendHome/homeCollection'),P=load('lib/konbini/konbiniPath');
for(const f of fs.readdirSync(path.join(root,'lib/rooms/legendHome')))if(f!=='homeStoryLater.ts'&&/from '\.\/homeStoryLater'/.test(fs.readFileSync(path.join(root,'lib/rooms/legendHome',f),'utf8')))throw new Error('the later story is imported by '+f);
let n=0;const bad=new Set();const ok=(v,m)=>{n++;if(!v)bad.add(m);};
/** Walk a route the way homeScene.ts does (2.9 m a second, 30 frames). */
function walk(w,to){const legs=H.route(w,to,P.findFloorPath);let t=0;while(legs.length&&t<60){const l=legs[0];if(l.by==='ladder'){w.level=l.level;w.x=l.x;w.z=l.z;w.stair=false;legs.shift();continue;}const dx=l.x-w.x,dz=l.z-w.z,d=Math.hypot(dx,dz);if(d<(legs.length>1?.16:.1)){legs.shift();continue;}const m=Math.min(d,2.9/30);H.step(w,dx/d*m,dz/d*m);t+=1/30;if(!w.stair)ok(!H.blocked(w.level,w.x,w.z,[],.24),`inside a wall at ${w.level} ${w.x.toFixed(2)} ${w.z.toFixed(2)}`);}return !legs.length;}
const start=k=>{const s=H.STARTS[k];return {x:s.x,z:s.z,level:s.level,stair:false};};
// every piece: a card, its text, a free stand, a way to it from every start
for(const p of S.PIECES){ok(H.SPOTS.some(s=>s.id===p.id),'spot '+p.id);ok(p.what&&p.says&&p.idea&&p.ideaTitle,'text '+p.id);ok(!/[—–]/.test(p.what+p.says+p.idea+p.name),'dash '+p.id);if(p.chapter)ok(S.CHAPTERS.some(c=>c.id===p.chapter),'chapter '+p.id);}
// the sun, the moon: the island's own bearing and height, turned into the room the way the island is turned for the view
{const U=load('lib/rooms/legendHome/homeSun'),K=load('lib/graphics/comicLook'),A=load('lib/rooms/legendHome/homeArt'),[x,,z]=K.islandSunOffset(),out=Math.atan2(z,-x)*180/Math.PI/* degrees south of west */;for(const h of ['day','sunset','night']){const v=U.sunVector(h),inside=Math.atan2(-v[0],-v[2])*180/Math.PI;ok(Math.abs(inside-out)<.01,'sun bearing '+h);ok(Math.abs(Math.asin(v[1])*180/Math.PI-U.sunHeight(h))<.01,'sun height '+h);}
 /* the tactics board: eleven each, no two on one spot, no red one on a pass of the triangle */const B=A.BOARD_BLUE,Q=A.BOARD_RED,all=[...B,...Q];ok(B.length===11&&Q.length===11,'eleven each');all.forEach((a,i)=>all.forEach((b,j)=>ok(i>=j||Math.hypot(a[0]-b[0],a[1]-b[1])>.085,'caps apart '+i+' '+j)));
 for(const [a,b] of [[B[0],B[1]],[B[0],B[2]],[B[1],B[2]]])for(const r of Q){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),t=((r[0]-a[0])*dx+(r[1]-a[1])*dy)/l;ok(t<-.04||t>l+.04||Math.abs((r[0]-a[0])*dy-(r[1]-a[1])*dx)/l>.05,'a free pass '+r);}}
ok(S.PIECES.length>=14&&H.SPOTS.length===S.PIECES.length,'counts');
for(const s of H.SPOTS){ok(!H.blocked(s.level,s.stand.x,s.stand.z),'stand '+s.id);for(const k of ['door','balcony','bed']){const w=start(k);ok(walk(w,{level:s.level,...s.stand}),`no way to ${s.id} from ${k}`);ok(w.level===s.level&&Math.hypot(w.x-s.stand.x,w.z-s.stand.z)<.3,'arrives '+s.id);const q=H.nearest(w,null);ok(q&&q.kind==='look'&&q.id===s.id,`at ${s.id} the button says ${H.nearKey(q)}`);}}
// texts of the talk
for(const c of S.CHAPTERS)for(const t of [c.title,c.ask,c.text,c.moreAsk,c.more])ok(t&&!/[—–]/.test(t),'chapter '+c.id);ok(S.CHAPTERS.length>=6&&S.CHAPTERS.length<=8,'chapters');
for(const w of ['grandchild','grandson','World Cup','FIFA','Dov','semi-final','storm','Just in case','another time','empty place'])ok(!JSON.stringify(S).includes(w),'word '+w);
// the stair 20 times by the stick, both ways
{const w=start('door');for(let i=0;i<20;i++){ok(walk(w,{level:1,x:-3,z:-1.6}),'up');ok(w.level===1&&!w.stair,'on the gallery');ok(walk(w,{level:0,x:0,z:0}),'down');ok(w.level===0&&!w.stair&&H.heightOf(w)===0,'on the floor');}}
// nobody falls: a random walk with the stick, three floors, 5 hours of steps
{let seed=9;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;for(const k of ['door','balcony','bed']){const w=start(k);let a=0,last=H.heightOf(w);for(let i=0;i<60000;i++){if(i%20===0)a=R()*6.283;H.step(w,Math.cos(a)*.097,Math.sin(a)*.097);const h=H.heightOf(w);ok(Math.abs(h-last)<.13,`a jump of ${(h-last).toFixed(2)} at ${w.x.toFixed(2)} ${w.z.toFixed(2)}`);last=h;ok(Math.abs(w.x)<=5.21&&Math.abs(w.z)<=4.21,'outside');if(!w.stair)ok(!H.blocked(w.level,w.x,w.z,[],.2),`stuck in furniture ${w.level} ${w.x.toFixed(2)} ${w.z.toFixed(2)}`);}}}
// the front door lets one out, the balcony button is there
{const w=start('door');w.x=-5.2;ok(H.frontExit(w,-1)&&!H.frontExit(w,1),'front door');ok(H.nearest({level:1,x:H.BALCONY.x,z:-4,stair:false},null).kind==='balcony','balcony');ok(H.nearest({level:1,...H.LADDER.at,stair:false},null).kind==='up','ladder');}
// Nando can stand and walk
for(const l of [0,1])ok(!H.blocked(l,H.NANDO_AT[l].x,H.NANDO_AT[l].z),'nando '+l);ok(walk({...start('door'),x:H.NANDO_AT[0].x,z:H.NANDO_AT[0].z},{level:1,x:H.NANDO_AT[1].x,z:H.NANDO_AT[1].z}),'nando up');
// the first picture: you and Nando stand free, apart, neither on the other's way in; the sea is the island's own swell; the far pictures are there
{const to=H.STARTS.door.to,n=H.NANDO_HELLO;ok(!H.blocked(0,to.x,to.z),'the place one walks to');ok(!H.blocked(0,n.x,n.z),'Nando greets from a free place');ok(Math.hypot(to.x-n.x,to.z-n.z)>2,'apart');for(let i=0;i<=40;i++){const s=H.STARTS.door,x=s.x+(to.x-s.x)*i/40,z=s.z+(to.z-s.z)*i/40;ok(Math.hypot(x-n.x,z-n.z)>.65,'walks past Nando');}
 }
// shelves: ids once, inside the house, no two in one place
{const ids=new Set(C.SLOTS.map(s=>s.id));ok(ids.size===C.SLOTS.length,'slot ids');for(const s of C.SLOTS){ok(Math.abs(s.at[0])<5.5&&Math.abs(s.at[2])<4.5,'slot inside '+s.id);if(s.kind!=='shirt')ok(s.at[1]+s.size[1]/2<H.roofY(Math.abs(s.at[0]))-.02,'slot under the roof '+s.id);}for(const a of C.SLOTS)for(const b of C.SLOTS)if(a.id<b.id)ok(Math.hypot(a.at[0]-b.at[0],a.at[1]-b.at[1],a.at[2]-b.at[2])>.06,'slots meet '+a.id+' '+b.id);
 const hooks=C.SLOTS.filter(s=>s.kind==='shirt').map(s=>s.n);assert.deepStrictEqual(hooks,[1,2,3,4,5,6,7,9,10,11]);}
{/* the island is drawn inside the room's own draw and leaves its night behind: the room takes its own light back after it */const t=require('fs').readFileSync(require('path').join(__dirname,'../lib/rooms/legendHome/homeScene.ts'),'utf8'),i=t.indexOf('world.under('),j=t.indexOf('airOf(scene)',i);ok(i>0&&j>i&&j-i<260,'the room has its own light again after the island');}
if(bad.size){console.log([...bad].slice(0,25).join('\n'));process.exitCode=1;}console.log(`legend-home: ${n} checks, ${bad.size} failed`);
