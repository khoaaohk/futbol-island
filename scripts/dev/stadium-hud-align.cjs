// week-W6: scripts/check-ui-alignment.cjs's own in-page measurement (measureInPage, taken from that file unchanged) run on the
// STADIUM HUD states the checker's game tour does not reach: the globe prompt + kiosk panel, the store prompt + the shop room UI,
// the Sit / Stand up pill, the match bar, the ring's ride button. Phone 390 x 844 (mobile, touch) + desktop 1280 x 800, Chrome as the
// checker. Same rule: offenders seen twice 400 ms apart; allowlist scripts/ui-align-allowlist.json.
// node scripts/dev/stadium-hud-align.cjs [base=http://127.0.0.1:10103] [vps=phone,desktop]   (INJECT=<css> adds a stylesheet first)
const path=require('path'),fs=require('fs');const WT=path.resolve(__dirname,'../..');const L=require(path.join(WT,'scripts/dev/release/lib.cjs'));
const [base='http://127.0.0.1:10103',vpsArg='phone,desktop']=process.argv.slice(2);
const SRC=fs.readFileSync(path.join(WT,'scripts/check-ui-alignment.cjs'),'utf8');
const fnSrc=SRC.slice(SRC.indexOf('function measureInPage()'),SRC.indexOf('async function measure('));
const measureInPage=new Function(fnSrc+';return measureInPage;')();
const allow=(()=>{try{return JSON.parse(fs.readFileSync(path.join(WT,'scripts/ui-align-allowlist.json'),'utf8'));}catch{return [];}})();
const VPS={phone:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1},desktop:{viewport:{width:1280,height:800},isMobile:false,hasTouch:false,deviceScaleFactor:1}};
const ev=(p,fn,x)=>p.evaluate(fn,x).catch(e=>({__err:String(e.message||e).slice(0,300)}));
const tpH=(p,x,z,h,yaw=0)=>ev(p,v=>{const F=window.__fi2;F.rideRef.current='walk';if(F.flight)F.flight.height=0;F.teleport(v[0],v[1],v[3]);const y=F.rooftop.surface(v[0],v[1],v[2]+.3);F.rooftop.reset(v[0],v[1],y);},[x,z,h,yaw]);
const click=(p,sel,re)=>ev(p,([sel,re])=>{const R=new RegExp(re,'i');const e=[...document.querySelectorAll(sel)].find(b=>b.getBoundingClientRect().width>0&&!b.hidden&&R.test((b.getAttribute('aria-label')||'')+' '+b.textContent));if(!e)return null;e.click();return (e.textContent||'').trim().slice(0,40);},[sel,re]);
const STATES=[
 ['plaza-globe',p=>tpH(p,-160.5,-90,4.2,Math.PI),4500],['globe-panel',p=>click(p,'[data-s2globe-go]','.'),2500],['globe-close',p=>click(p,'[data-s2-globe-panel] button','close'),1200],
 ['ring',p=>tpH(p,-228.5,-73.5,4.2,Math.PI/2),4000],['stands',p=>tpH(p,-330.1,-87.3,5.7,0),4000],['seated',p=>click(p,'[data-stadium-sit]','.'),3500],['stood',p=>click(p,'[data-stadium-sit]','stand'),2500],
 ['centre-spot',p=>tpH(p,-287.5,-53.5,4.6,0),4500],['store-prompt',p=>tpH(p,-204.4,-31.3,4.2,-Math.PI/2),4500],['shop-room',p=>click(p,'.store-enter-prompt','^\\s*enter'),5000],
];
L.run('w6-align',async()=>{const b=await L.launch('chrome');const found=new Map(),covered=[];let checked=0;
 for(const vn of vpsArg.split(',')){const ctx=await b.newContext(VPS[vn]);await ctx.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
  const p=await ctx.newPage();await L.openTitle(p,base,'time=day');if(!(await L.play(p)).ok)throw new Error('no play '+vn);await p.waitForTimeout(6000);
  if(process.env.INJECT)await p.addStyleTag({content:fs.readFileSync(process.env.INJECT,'utf8')});
  for(const [st,fn,wait] of STATES){const act=await fn(p);await p.waitForTimeout(wait);
   const a=await p.evaluate(measureInPage).catch(e=>({checked:0,out:[],err:e.message}));await p.waitForTimeout(400);const c=await p.evaluate(measureInPage).catch(()=>({checked:0,out:[]}));
   checked+=a.checked;covered.push(`${st}/${vn}(${a.checked}${act&&act.__err?' ERR':''})`);
   for(const o of a.out.filter(o=>c.out.some(q=>q.d===o.d&&Math.abs(q.dy-o.dy)<.6&&Math.abs(q.dx-o.dx)<.6))){const rule=allow.find(r=>new RegExp(r.match).test(o.d)&&(!r.where||new RegExp(r.where).test(st)));
    const k=o.d,w=`${st}/${vn}`;const prev=found.get(k);if(prev){if(!prev.where.includes(w))prev.where.push(w);}else found.set(k,{...o,where:[w],allowed:rule?rule.reason:''});}}
  await ctx.close();}
 await b.close();const rows=[...found.values()],fails=rows.filter(r=>!r.allowed);
 console.log(`checked ${checked} single-line controls in ${covered.length} states: ${covered.join(' ')}`);
 for(const r of fails)console.log(`FAIL ${r.dy} ${r.dx} ${r.d} (${r.where.join(', ')})`);for(const r of rows.filter(r=>r.allowed))console.log(`allow ${r.dy} ${r.dx} ${r.d} [${r.allowed}]`);
 return {ok:fails.length===0,line:`w6 align: ${fails.length} FAIL, ${rows.length-fails.length} allowed`};});
