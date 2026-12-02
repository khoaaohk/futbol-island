// prog-bg measurement harness (Dec 1 2026; untracked-helper style like _fl2.cjs, same new-player title flow and throttling).
// Wraps the WebGL2 context: every compileShader / linkProgram / sync status getter (getProgramParameter LINK_STATUS, getShaderParameter,
// info logs, uniform / attribute lookups) and COMPLETION_STATUS_KHR polls, with timestamps and durations, per program (named from the
// shader's `#define SHADER_NAME` / SHADER_TYPE), mapped to three's program cacheKey through __THREE_DEVTOOLS__ (renderer.info.programs).
// Phases: title (before fi:play), play (fi:play -> fi:town:frame0-end), after (frame 0 + WALK s: walking, teleports to the stadium / train).
// usage: node tests/_prog.cjs <chrome|webkit> <url> <dwellS> <out.json>
//   env: FL_PROFILE=iphone|pixel|desk, FL_CPU (chrome, default 4 on phones), WALK=60 (s after controllable), TOD=night|day (time of day)
const pw=require('/Users/khoado/Desktop/Warp Claude Projects/futbol-island/.claude/worktrees/comicrail-wt/node_modules/playwright');
const fs=require('fs');
const [mode,url,dwellS='0',out='/tmp/prog/out.json']=process.argv.slice(2);
const prof=process.env.FL_PROFILE||'iphone',desk=prof==='desk',cpu=+(process.env.FL_CPU||(desk?1:4)),WALK=+(process.env.WALK??60),TOD=process.env.TOD||'';
const GLWRAP=`(()=>{if(window.__gl)return;const W=window.__gl={progs:[],calls:[],ext:{},exts:null,rend:[]};
 const dt=window.__THREE_DEVTOOLS__=new EventTarget();dt.addEventListener('observe',e=>{const d=e.detail;if(d&&d.isWebGLRenderer)W.rend.push(d);});
 const G=WebGL2RenderingContext.prototype,now=()=>performance.now(),pm=new WeakMap(),sp=new WeakMap(),src=new WeakMap();let id=0;W.pm=pm;
 const info=p=>{let i=pm.get(p);if(!i){i={id:++id,name:'',type:'',defs:'',link:0,linkDur:0,cs:0,first:0,firstDur:0,sync:0,syncN:0,ready:0,polls:0};pm.set(p,i);W.progs.push(i);}return i;};
 const call=(k,t,d,i)=>{W.calls.push([k,+t.toFixed(1),+d.toFixed(2),i?i.id:0]);};
 const sync=(i,t,d,k)=>{if(!i)return;if(!i.first){i.first=t;i.firstDur=d;i.firstK=k;}i.sync+=d;i.syncN++;call(k,t,d,i);};
 const wrap=(n,f)=>{const o=G[n];if(!o)return;G[n]=function(...a){return f.call(this,o,a);};};
 wrap('shaderSource',function(o,a){src.set(a[0],a[1]);return o.apply(this,a);});
 wrap('attachShader',function(o,a){const i=info(a[0]);sp.set(a[1],i);const s=src.get(a[1])||'';const n=/#define SHADER_NAME (.*)/.exec(s),ty=/#define SHADER_TYPE (.*)/.exec(s);
  if(n&&!i.name)i.name=n[1].trim();if(ty&&!i.type)i.type=ty[1].trim();if(/#define VERTEX|gl_Position/.test(s)){const d=[];for(const k of ['USE_INSTANCING','USE_SKINNING','USE_SHADOWMAP','USE_FOG','USE_MAP','USE_COLOR','USE_BATCHING','DEPTH_PACKING','USE_MORPHTARGETS'])if(s.includes('#define '+k))d.push(k.replace('USE_','').toLowerCase());i.defs=d.join(' ');}
  return o.apply(this,a);});
 wrap('compileShader',function(o,a){const t=now(),r=o.apply(this,a),d=now()-t;const i=sp.get(a[0]);call('cs',t,d,i);if(i)i.cs+=d;return r;});
 wrap('linkProgram',function(o,a){const i=info(a[0]),t=now(),r=o.apply(this,a),d=now()-t;i.link=t;i.linkDur=d;call('link',t,d,i);return r;});
 wrap('getProgramParameter',function(o,a){const i=pm.get(a[0]),t=now(),r=o.apply(this,a),d=now()-t;
  if(a[1]===0x91B1){if(i){i.polls++;if(r&&!i.ready)i.ready=now();}return r;}sync(i,t,d,'gpp');return r;});
 for(const n of ['getProgramInfoLog','getActiveUniform','getActiveAttrib','getUniformLocation','getAttribLocation','getUniformBlockIndex'])wrap(n,function(o,a){const i=pm.get(a[0]),t=now(),r=o.apply(this,a);sync(i,t,now()-t,n.slice(3,9));return r;});
 for(const n of ['getShaderParameter','getShaderInfoLog','getShaderSource'])wrap(n,function(o,a){const i=sp.get(a[0]),t=now(),r=o.apply(this,a);sync(i,t,now()-t,n.slice(3,9));return r;});
 wrap('getExtension',function(o,a){const r=o.apply(this,a);W.ext[a[0]]=!!r;return r;});
 wrap('getSupportedExtensions',function(o,a){const r=o.apply(this,a);W.exts=r;return r;});
})()`;
(async()=>{
 const b=mode==='webkit'?await pw.webkit.launch():await pw.chromium.launch({channel:'chrome',args:['--mute-audio']});
 const dev=desk?{viewport:{width:1440,height:900}}:{...pw.devices[prof==='pixel'?'Pixel 7':'iPhone 13']};delete dev.defaultBrowserType;
 const ctx=await b.newContext(dev);
 await ctx.addInitScript(([tod])=>{try{localStorage.setItem('fi-staff','1');if(tod)localStorage.setItem('fi2-time-of-day',tod);}catch{}},[TOD]);
 const p=await ctx.newPage();
 if(mode==='chrome'&&!desk){const c=await ctx.newCDPSession(p);if(cpu>1)await c.send('Emulation.setCPUThrottlingRate',{rate:cpu});await c.send('Network.enable');
  await c.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8});}
 const errors=[];p.on('pageerror',e=>errors.push(String(e).slice(0,200)));
 await p.addInitScript(GLWRAP);
 await p.goto(url,{waitUntil:'load',timeout:120000});
 const st=p.locator('[data-title-start]').first();await st.waitFor({timeout:30000});
 if(+dwellS>0)await p.waitForTimeout(+dwellS*1000);
 await st.click({timeout:8000}).catch(()=>{});
 let tap=0;
 for(let i=0;i<400&&!tap;i++){await p.waitForTimeout(250);
  const c=p.getByRole('button',{name:/Get my code|I saved it|I.ve saved|^Play$/i}).first();if(await c.count()){const name=(await c.textContent().catch(()=>''))||'';const isPlay=/play/i.test(name);await c.click({timeout:4000}).then(()=>{if(isPlay)tap=Date.now();}).catch(()=>{});}}
 for(let i=0;i<400;i++){await p.waitForTimeout(250);const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);if(bc&&/game:interactive/.test(bc))break;
  if(!(await p.locator('[data-job-wallet]').count())){const c=p.getByRole('button',{name:/^Play$/i}).first();if(await c.count())await c.click({timeout:2000}).catch(()=>{});}}
 // walk: hold keys in turns, teleport to the stadium (15 s) and the train station (30 s) when the dev hooks exist
 const keys=['ArrowUp','ArrowLeft','ArrowUp','ArrowRight'];const tw=Date.now();let k=0;const tele=[];
 while(Date.now()-tw<WALK*1000){const key=keys[k++%keys.length];await p.keyboard.down(key);await p.waitForTimeout(2500);await p.keyboard.up(key);
  const el=(Date.now()-tw)/1000;
  if(el>15&&!tele.includes('stadium')){tele.push('stadium');await p.evaluate(()=>{const f=window.__fi2;if(f&&f.teleport){f.teleport(-205,-30,0);return 1;}return 0;}).catch(()=>0);}
  if(el>30&&!tele.includes('station')){tele.push('station');await p.evaluate(()=>{const f=window.__fi2;if(f&&f.teleport&&f.trainRide){const s=f.trainRide.stationSpot(2,0);f.teleport(s.x,s.z,s.yaw);return 1;}return 0;}).catch(()=>0);}
  if(el>45&&!tele.includes('main')){tele.push('main');await p.evaluate(()=>{const f=window.__fi2;if(f&&f.teleport)f.teleport(80,-105,0);}).catch(()=>0);}}
 const R=await p.evaluate(()=>{const W=window.__gl;const mk=n=>{const m=performance.getEntriesByName('fi:'+n);return m.length?m[0].startTime:null;};
  const keys=[];W.rend.forEach((r,ri)=>{for(const pr of (r.info.programs||[])){const i=W.pm.get(pr.program);keys.push({r:ri,id:i?i.id:0,name:pr.name,key:pr.cacheKey,used:pr.usedTimes});}});
  const marks={};for(const n of ['play','town:frame0-end','game:interactive','warm:start','warm:compile-start','warm:compile-end','warm:ready','warm:taken','warm:prelink','town:mount','links:start'])marks[n]=mk(n);
  const all=performance.getEntriesByType('mark').filter(m=>/^fi:(links:|warm:|town:|pb:choose|play)/.test(m.name)).map(m=>[m.name.slice(3),Math.round(m.startTime)]);
  return {progs:W.progs,calls:W.calls,ext:W.ext,hasKHR:(W.exts||[]).includes('KHR_parallel_shader_compile'),keys,marks,all,rend:W.rend.length,tod:localStorage.getItem('fi2-time-of-day')};}).catch(e=>({err:String(e)}));
 const bc=await p.evaluate(()=>localStorage.getItem('fi2-load-beacon-v1')).catch(()=>null);
 await b.close();
 const r=bc?JSON.parse(bc):{t0:0,steps:[]};const pi=r.steps.findIndex(x=>x[0]==='play'),pl=r.steps[pi];const after=pi>=0?r.steps.slice(pi):[];
 const rel=re=>{const s=after.find(x=>re.test(x[0]));return s&&pl?+((s[1]-pl[1])/1000).toFixed(2):null;};
 const M=R.marks||{},play=M.play??Infinity,f0=M['town:frame0-end']??Infinity;
 const phase=t=>t<play?'title':t<=f0?'play':'after';
 const ph={title:{n:0,block:0,syncWorst:0},play:{n:0,block:0,syncWorst:0},after:{n:0,block:0,syncWorst:0,hitch16:0}};
 for(const g of R.progs||[]){if(!g.link)continue;const P=ph[phase(g.link)];P.n++;}
 for(const c of R.calls||[]){const P=ph[phase(c[1])];P.block+=c[2];}
 for(const g of R.progs||[]){if(!g.first)continue;const P=ph[phase(g.first)];if(g.firstDur>P.syncWorst)P.syncWorst=g.firstDur;if(P.hitch16!==undefined&&g.sync>=16)P.hitch16++;}
 for(const k of Object.keys(ph)){ph[k].block=Math.round(ph[k].block);ph[k].syncWorst=Math.round(ph[k].syncWorst);}
 const links=(R.all||[]).filter(x=>/^links:(start|end)/.test(x[0]));
 const res={mode,prof,cpu,url,dwell:+dwellS,tod:R.tod,frame0:rel(/^town:frame0-end/),ctl:rel(/^game:interactive/),hasKHR:R.hasKHR,khrUsed:!!(R.ext||{}).KHR_parallel_shader_compile,
  programs:(R.progs||[]).filter(g=>g.link).length,phases:ph,linkGate:(after.find(x=>/^links:end/.test(x[0]))||[null])[0],linkGateMarks:links,renderers:R.rend,errors:errors.slice(0,3),err:R.err};
 fs.mkdirSync(require('path').dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({...res,progs:R.progs,keys:R.keys,marks:R.marks,all:R.all,calls:(R.calls||[]).filter(c=>c[2]>=1),steps:r.steps}));
 console.log(JSON.stringify(res));
})().catch(e=>{console.error(e);process.exit(1);});
