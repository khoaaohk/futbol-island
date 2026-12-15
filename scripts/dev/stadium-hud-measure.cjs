// week-W6 (phone HUD in the MLS GO Stadium): measure every stadium HUD state on three phone sizes in ONE headless WebKit browser.
// node scripts/dev/stadium-hud-measure.cjs [base=http://127.0.0.1:10103] [sizes=390,375,430] [states=all] [outDir]
// For each size x state: the rectangles of the visible HUD pieces (absolute / fixed boxes inside .town-app), every overlap between two of
// them, whether a HUD box covers the player (projected chest point) or, when seated, the pitch centre, touch targets under 44 pt and
// truncated text. Writes <outDir>/hud-<size>.json + a small picture per state (sips -Z 600). Teleports only to set up; taps by touchscreen.
// Safe-area: headless WebKit has no notch, so the report also checks every box against a 47 pt top / 34 pt bottom inset (notch phones).
const path=require('path'),fs=require('fs'),cp=require('child_process');
const WT=path.resolve(__dirname,'../..');const L=require(path.join(WT,'scripts/dev/release/lib.cjs'));
const [base='http://127.0.0.1:10103',sizesArg='390,375,430',statesArg='all',outArg]=process.argv.slice(2);
const OUT=outArg||path.join(WT,'../_recovery-nov20/stadium/w6/before');fs.mkdirSync(OUT,{recursive:true});
const DEV={390:'iPhone 13',375:'iPhone SE',430:'iPhone 14 Pro Max'},TRUE={390:[390,844],375:[375,667],430:[430,932]};// true device size (home-screen / full-screen Safari): the HUD must fit the whole screen
const ev=(p,fn,x)=>p.evaluate(fn,x).catch(e=>({__err:String(e.message||e).slice(0,300)}));
const tpH=(p,x,z,h,yaw=0)=>ev(p,v=>{const F=window.__fi2;F.rideRef.current='walk';if(F.flight)F.flight.height=0;F.teleport(v[0],v[1],v[3]);const y=F.rooftop.surface(v[0],v[1],v[2]+.3);F.rooftop.reset(v[0],v[1],y);},[x,z,h,yaw]);
const find=(p,sel,re='.')=>ev(p,([sel,re])=>{const R=new RegExp(re,'i');const e=[...document.querySelectorAll(sel)].find(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&!b.hidden&&!b.closest('[hidden]')&&R.test((b.getAttribute('aria-label')||'')+' '+(b.textContent||''));});if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,t:(e.textContent||'').trim().slice(0,60)};},[sel,re]);
const tap=async(p,sel,re,n=8)=>{for(let i=0;i<n;i++){const r=await find(p,sel,re);if(r){await p.touchscreen.tap(r.x,r.y);return r.t;}await p.waitForTimeout(400);}return null;};
// walk a few metres with the floating stick (left zone drag), like ri3.cjs
async function nudge(p,ms=700,dy=-40){const vp=p.viewportSize(),ax=Math.round(vp.width*.28),ay=Math.round(vp.height*.72);await p.mouse.move(ax,ay);await p.mouse.down();await p.mouse.move(ax,ay+dy);await p.waitForTimeout(ms);await p.mouse.up();await p.waitForTimeout(300);}
// ---- the measurement, in the page
const MEASURE=()=>{const app=document.body,W=innerWidth,H=innerHeight;
 const name=e=>{const d=[...e.attributes].filter(a=>a.name.startsWith('data-')).map(a=>a.name.slice(5))[0];const c=(typeof e.className==='string'?e.className:'').split(/\s+/).filter(Boolean)[0]||'';return (c||d||e.tagName.toLowerCase())+(d&&c?'['+d+']':'')+(e.textContent?' "'+e.textContent.replace(/\s+/g,' ').trim().slice(0,32)+'"':'');};
 const vis=e=>{for(let q=e;q&&q!==document.body;q=q.parentElement){if(q.hidden)return false;const s=getComputedStyle(q);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.05)return false;}return true;};
 const boxes=[];const walk=(e)=>{for(const c of e.children){if(c.tagName==='CANVAS'||c.tagName==='SCRIPT'||c.tagName==='STYLE')continue;const s=getComputedStyle(c);const r=c.getBoundingClientRect();
   const pos=s.position==='absolute'||s.position==='fixed';
   if(pos&&r.width>2&&r.height>2&&vis(c)&&r.right>0&&r.bottom>0&&r.left<W&&r.top<H){const full=r.width>=W*.92&&r.height>=H*.85;
    if(!full||c.matches('dialog,[role=dialog]')){// a full-width bar row (touch-controls) is a container: measure its children instead
     if((r.width>=W*.85&&(s.pointerEvents==='none'))||c.matches('.touch-controls,[data-hud-stack]')){walk(c);continue;}
     boxes.push({el:c,n:name(c),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),btn:c.matches('button,a,[role=button]'),pe:s.pointerEvents!=='none',z:s.zIndex});continue;}}
   if(c.children.length&&!(pos&&r.width>=W*.92&&r.height>=H*.85&&!c.matches('.town-scene')))walk(c);else if(c.children.length)walk(c);}};
 walk(app);const seen=new Set(boxes.map(b=>b.el));
 // named HUD pieces (prompts live in containers the walk can skip)
 for(const c of document.querySelectorAll('button,[role=button],.store-enter-prompt,.npc-talk-prompt,[data-s2globe-go],.field-learn-card,.town-minimap,[data-stadium-sit],[data-train-board],[data-s2-globe-panel],[data-s2-shop],dialog[open],[data-job-wallet],.touch-actions button,.joystick')){if(seen.has(c)||!vis(c))continue;let inside=false;for(const b of boxes)if(b.el&&b.el.contains(c)&&b.el!==c)inside=true;const r=c.getBoundingClientRect();if(r.width<3||r.height<3)continue;if(inside&&!c.closest('.travel-actions'))continue;seen.add(c);boxes.push({el:c,n:name(c),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),btn:c.matches('button,a,[role=button]'),pe:getComputedStyle(c).pointerEvents!=='none'});}
 // drop the travel-actions container when its buttons are measured one by one
 for(let i=boxes.length-1;i>=0;i--){const b=boxes[i];if(b.el&&b.el.matches&&b.el.matches('.travel-actions')&&boxes.some(o=>o!==b&&o.el&&b.el.contains(o.el)))boxes.splice(i,1);}
 for(const b of boxes)delete b.el;
 // small targets + truncation (inside each box)
 const small=[],trunc=[];for(const b of [...app.querySelectorAll('button,a,[role=button]')]){if(!vis(b))continue;const r=b.getBoundingClientRect();if(r.width<2||r.bottom<0||r.top>H||r.right<0||r.left>W)continue;if(r.width<44||r.height<44)small.push({n:name(b),w:Math.round(r.width),h:Math.round(r.height)});}
 for(const t of [...app.querySelectorAll('button,span,strong,small,p,h1,h2,h3,b,em,dd,dt,li,label')]){if(!vis(t)||!t.textContent.trim())continue;const r=t.getBoundingClientRect();if(r.width<2||r.bottom<0||r.top>H)continue;const s=getComputedStyle(t);
   if((t.scrollWidth>t.clientWidth+1&&s.overflow!=='visible'&&s.display!=='inline')||s.textOverflow==='ellipsis'&&t.scrollWidth>t.clientWidth+1)trunc.push(name(t));if(r.right>W+1||r.left<-1)trunc.push('off-screen '+name(t));
   const fs=parseFloat(s.fontSize);if(fs<12&&t.closest('[data-s2-globe-panel],[data-s2-shop],[class*=ShopRoom],[class*=Globe],.store-enter-prompt,[data-stadium-sit],.field-learn-card'))trunc.push('font '+fs+'px '+name(t));}
 // the player (projected) + pitch centre
 const F=window.__fi2,c=F.camera,V=c.position.constructor;const proj=(x,y,z)=>{const v=new V(x,y,z).project(c);return v.z>-1&&v.z<1?{x:Math.round((v.x+1)*W/2),y:Math.round((1-v.y)*H/2)}:null;};
 const r=F.player.root.position;const seated=!!(F.stadiumSit&&(F.stadiumSit.seated||F.stadiumSit.seat));
 const pts={feet:proj(r.x,r.y+.1,r.z),chest:proj(r.x,r.y+1,r.z),head:proj(r.x,r.y+1.8,r.z),pitch:proj(-287.5,4.6,-53.5),view:{x:Math.round(W/2),y:Math.round(H*.45)}};// view = the seat camera's subject (it follows the ball)
 const mm=document.querySelector('.town-minimap');return {mm:mm?{hidden:mm.hidden,cls:mm.className,disp:getComputedStyle(mm).display,vis:getComputedStyle(mm).visibility}:null,W,H,seated,loc:[+F.location.x.toFixed(1),+F.location.z.toFixed(1),+r.y.toFixed(1)],playerVisible:F.player.root.visible,boxes,small:[...new Set(small.map(s=>s.n+' '+s.w+'x'+s.h))],trunc:[...new Set(trunc)],pts};};
function analyse(m,state){const o={overlaps:[],covers:[],safe:[]};const B=m.boxes;
 for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j];const ix=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),iy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
  if(ix>2&&iy>2){const ina=(b.x>=a.x&&b.y>=a.y&&b.x+b.w<=a.x+a.w&&b.y+b.h<=a.y+a.h)||(a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h);o.overlaps.push(`${a.n} x ${b.n} ${ix}x${iy}${ina?' (inside)':''}`);}}
 const pad=4,hit=(pt,b)=>pt&&pt.x>=b.x-pad&&pt.x<=b.x+b.w+pad&&pt.y>=b.y-pad&&pt.y<=b.y+b.h+pad;
 const watch=m.seated?['pitch','view']:(m.playerVisible?['feet','chest','head']:[]);
 for(const b of B)for(const k of watch)if(!/live-position-tip/.test(b.n)/* a label riding on a match player, teaching the position: not fixed HUD */&&hit(m.pts[k],b))o.covers.push(`${k} under ${b.n}`);
 for(const b of B){if(b.y<47&&b.pe)o.safe.push('top-inset '+b.n+' y'+b.y);if(b.y+b.h>m.H-34&&b.pe)o.safe.push('home-ind '+b.n+' bottom'+(b.y+b.h));}
 return o;}
const STATES=[
 // [id, setup]
 ['plaza-globe',async p=>{await tpH(p,-160.5,-90,4.2,Math.PI);await p.waitForTimeout(4500);await nudge(p,500,-30);await p.waitForTimeout(1800);}],
 ['globe-panel',async p=>{const t=await tap(p,'[data-s2globe-go]','.',4);await p.waitForTimeout(2500);return t;}],
 ['globe-scrolled',async p=>{const r=await ev(p,()=>{const sh=document.querySelector('[data-s2-globe-panel]>div');if(!sh)return null;sh.scrollTop=sh.scrollHeight;const c=[...sh.querySelectorAll('button')].find(b=>/close/i.test(b.textContent));const q=c&&c.getBoundingClientRect();return {scroll:sh.scrollHeight-sh.clientHeight,close:q?[Math.round(q.x),Math.round(q.y),Math.round(q.width),Math.round(q.height)]:null,closeOnScreen:!!q&&q.top>=0&&q.bottom<=innerHeight};});await p.waitForTimeout(400);return JSON.stringify(r);}],
 ['globe-closed',async p=>{const t=await tap(p,'[data-s2-globe-panel] button','close',3);await p.waitForTimeout(1200);return t;}],
 ['plaza-arrival',async p=>{await tpH(p,-197.6,-38.2,4.2,0);await p.waitForTimeout(4000);}],
 ['ring',async p=>{await tpH(p,-228.5,-73.5,4.2,Math.PI/2);await p.waitForTimeout(4000);}],
 ['stands-standing',async p=>{await tpH(p,-330.1,-87.3,5.7,0);await p.waitForTimeout(4000);}],
 ['seated',async p=>{const t=await tap(p,'[data-stadium-sit]','.',6);await p.waitForTimeout(3500);return t;}],
 ['seated-stand-up',async p=>{const t=await tap(p,'[data-stadium-sit]','stand',4);await p.waitForTimeout(2500);return t;}],
 ['upper-standing',async p=>{await tpH(p,-272.2,-124.6,22.4,0);await p.waitForTimeout(4000);}],
 ['upper-seated',async p=>{const t=await tap(p,'[data-stadium-sit]','.',6);await p.waitForTimeout(3500);return t;}],
 ['upper-stood',async p=>{const t=await tap(p,'[data-stadium-sit]','stand',4);await p.waitForTimeout(2000);return t;}],
 ['pitch-side',async p=>{await tpH(p,-250.5,-23.5,4.2,Math.PI/2);await p.waitForTimeout(4500);}],
 ['centre-spot',async p=>{await tpH(p,-287.5,-53.5,4.6,0);await p.waitForTimeout(4500);}],
 ['store-prompt',async p=>{await tpH(p,-203.5,-29.8,4.2,-Math.PI/2);await p.waitForTimeout(4000);await nudge(p,500,-30);await p.waitForTimeout(1500);}],
 ['shop-room',async p=>{const t=await tap(p,'.store-enter-prompt','^\\s*enter',4);await p.waitForTimeout(4500);return t;}],
 ['shop-exit',async p=>{const t=await tap(p,'button,.store-enter-prompt','^\\s*(exit|leave)',4);await p.waitForTimeout(3000);return t;}],
 ['west-platform',async p=>{await tpH(p,-400.9,-42,4.2,Math.PI/2);await p.waitForTimeout(4000);}],
];
L.run('w6-hud-measure',async()=>{const want=statesArg==='all'?null:new Set(statesArg.split(','));const b=await L.launch('webkit');const all={};
 for(const sz of sizesArg.split(',').map(Number)){const d={...L.pw().devices[DEV[sz]]};delete d.defaultBrowserType;d.viewport={width:TRUE[sz][0],height:TRUE[sz][1]};d.screen={width:TRUE[sz][0],height:TRUE[sz][1]};
  const ctx=await b.newContext(d);await ctx.addInitScript(L.MUTE);await ctx.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
  const p=await ctx.newPage();await L.openTitle(p,base,'time=day');const r=await L.play(p);if(!r.ok){all[sz]={err:'no play'};await ctx.close();continue;}await p.waitForTimeout(6000);if(process.env.INJECT)await p.addStyleTag({content:fs.readFileSync(process.env.INJECT,'utf8')});// AFTER on the live build: the new rules (plain copy of StadiumHud.module.css)
  const res={};for(const [id,fn] of STATES){if(want&&!want.has(id))continue;try{const act=await fn(p);const m=await ev(p,MEASURE);if(m.__err){res[id]={err:m.__err};continue;}
    res[id]={act:act===undefined?undefined:act,...m,...analyse(m,id)};const f=path.join(OUT,`${id}-${sz}.jpg`);await p.screenshot({path:f,type:'jpeg',quality:70,scale:'css'});cp.execFileSync('sips',['-Z','600',f],{stdio:'ignore'});
    console.log(sz,id,'boxes',m.boxes.length,'ov',res[id].overlaps.length,'cov',res[id].covers.length);}catch(e){res[id]={err:String(e.message||e).slice(0,200)};}
   fs.writeFileSync(path.join(OUT,`hud-${sz}.json`),JSON.stringify(res,null,1));}
  all[sz]=res;await ctx.close();}
 await b.close();return {line:'w6 measure done '+Object.keys(all).join(',')};});
