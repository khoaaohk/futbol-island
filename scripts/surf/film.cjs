// Films the surf ride as strips, from a tiny standalone bundle on port 10353 (no Next build). Take the machine's slot first.
//   node scripts/surf/film.cjs OUTDIR scene[,scene] [w] [h] [scale]
const http=require('http'),fs=require('fs'),path=require('path');const {bundle}=require('./bundle.cjs');
const root=path.resolve(__dirname,'../..'),[out,names,W=390,H=760,scale=1]=process.argv.slice(2),tmp=path.join(require('os').tmpdir(),'surf-film-'+process.pid);
const SCENES={// p(S,k): the thumb; from(S): the first picture; every: frames (60 a second) between pictures; n pictures
 ring:{from:'S.phase==="paddle"&&S.eta<.9',every:1,n:1,p:'({x:0,y:0,hold:!S.letGo&&S.eta<2.6})'},
 inside:{from:'S.phase==="ride"&&S.tubeTime>2.2',every:1,n:1,p:'({x:0,y:0,hold:S.phase==="ride"?S.rideTime>2.6:!S.letGo&&S.eta<2.6&&S.eta>0})'},
 wait:{from:'S.time>1',every:50,n:10,p:'({x:0,y:0,hold:false})'},
 popup:{from:'S.phase==="paddle"&&S.eta<.7',every:7,n:20,p:'({x:0,y:0,hold:!S.letGo&&S.eta<2.6&&S.eta>0&&S.phase!=="ride"})'},
 turns:{from:'S.phase==="ride"&&S.rideTime>2',every:9,n:20,p:'({x:0,y:S.phase==="ride"?Math.sin(S.rideTime*2.9)*1:0,hold:!S.letGo&&S.eta<2.6&&S.eta>0&&S.phase!=="ride"})'},
 tunnel:{from:'S.phase==="ride"&&S.rideTime>2.6',every:22,n:20,p:'({x:0,y:0,hold:S.phase==="ride"?S.rideTime>2.6&&S.tubeTime<3.4&&!done():!S.letGo&&S.eta<2.6&&S.eta>0})'},
 eyes:{eyes:1,from:'S.phase==="ride"&&S.D<-.4',every:22,n:10,p:'({x:0,y:0,hold:S.phase==="ride"?S.rideTime>2.6&&S.tubeTime<3.4&&!done():!S.letGo&&S.eta<2.6&&S.eta>0})'},
 foam:{from:'S.phase==="ride"&&S.foamNear>.8||S.phase==="fall"',every:9,n:20,p:'({x:0,y:0,hold:S.phase==="ride"||!S.letGo&&S.eta<2.6&&S.eta>0})'},
 lip:{from:'S.phase==="ride"&&S.lipNear>.1||S.phase==="fall"',every:9,n:20,p:'({x:0,y:S.phase==="ride"?-1:0,hold:!S.letGo&&S.eta<2.6&&S.eta>0&&S.phase!=="ride"})'},
 over:{from:'S.phase==="kickout"',every:9,n:20,p:'({x:0,y:S.phase==="ride"?1:0,hold:!S.letGo&&S.eta<2.6&&S.eta>0&&S.phase!=="ride"})',before:'if(S.phase==="ride"&&S.rideTime>2){S.D=Math.max(S.D,1.3);}'},
};
(async()=>{fs.mkdirSync(tmp,{recursive:true});fs.mkdirSync(out,{recursive:true});
 bundle('scripts/surf/film-entry.tsx',path.join(tmp,'a.js'),{format:'iife',platform:'browser',jsx:'automatic',loader:{'.module.css':'local-css'},define:{'process.env.NODE_ENV':'"production"','process.env':'{}','global':'globalThis'}});
 const css=fs.readFileSync(path.join(root,'app/globals.css'),'utf8').split('\n').filter(l=>/^\s*--btn-/.test(l)).join('\n').replace(/\}\s*$/,'');
 fs.writeFileSync(path.join(tmp,'index.html'),`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{${css}}body{margin:0}</style><link rel=stylesheet href=a.css><div id=app></div><script src=a.js></script>`);
 const types={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png'};
 const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g,'');for(const d of [tmp,path.join(root,'public')]){const f=path.join(d,u==='/'?'index.html':u);if(fs.existsSync(f)&&fs.statSync(f).isFile()){r.setHeader('content-type',types[f.split('.').pop()]||'application/octet-stream');fs.createReadStream(f).pipe(r);return;}}r.statusCode=404;r.end();}).listen(10353);
 const {chromium}=require('playwright-core');const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=metal']});
 try{const ctx=await browser.newContext({viewport:{width:+W,height:+H},deviceScaleFactor:+scale,hasTouch:true,isMobile:+W<900});
  for(const name of names.split(',')){const s=SCENES[name],page=await ctx.newPage();page.on('pageerror',e=>console.log('PAGE',e.message));page.on('console',m=>{if(m.type()==='error'||/warn/.test(m.type()))console.log('LOG',m.text().slice(0,300));});
   await page.goto('http://localhost:10353/');await page.waitForFunction(()=>window.__surfRide,null,{timeout:20000});await page.waitForTimeout(300);
   const r=await page.evaluate(({s,W,H,near})=>{const R=window.__surfRide,S=R.state,c=R.world.renderer.domElement;R.world.stop();let tubed=false;const done=()=>tubed;const p=new Function('S','done','return '+s.p),from=new Function('S','return '+s.from),pre=new Function('S',s.before||'');if(s.eyes)R.toggleEyes();if(near)R.world.onFrame(()=>{const k=R.world.camera,d=S.spec.dir,q=near.split(',').map(Number);k.position.set(S.pos.x+q[0],S.pos.y+q[1],S.pos.z+q[2]*d);k.lookAt(S.pos.x,S.pos.y+.6,S.pos.z);k.fov=32;k.updateProjectionMatrix();});
     const cols=10,cw=150,ch=Math.round(cw*H/W),wide=W>H,C=wide?4:cols,w=wide?375:cw,h=Math.round(w*H/W),k=document.createElement('canvas');k.width=C*w;k.height=Math.ceil(s.n/C)*h;const g=k.getContext('2d');g.font='11px Arial';let i=0,shot=0,on=false,next=0;
     const draw=R.world.renderer.render.bind(R.world.renderer);let skip=true;R.world.renderer.render=(a,b)=>{if(!skip)draw(a,b);};
     for(;i<60*110&&shot<s.n;i++){if(S.tubeTime>3.3)tubed=true;pre(S);Object.assign(R.input,p(S,done));const take=on?i>=next:from(S);skip=!take;R.world.step(1/60);if(take){on=true;next=i+s.every;const x=shot%C*w,y=Math.floor(shot/C)*h;g.drawImage(c,x,y,w,h);g.fillStyle='#000a';g.fillRect(x,y,w,14);g.fillStyle='#fff';g.fillText(`${S.phase} ${S.pt.toFixed(2)} D${S.D.toFixed(1)} s${S.s.toFixed(2)}`,x+3,y+11);shot++;}}
     return{url:k.toDataURL('image/jpeg',.86),shot,time:S.time,stats:R.world.stats,line:R.view.line};},{s,W:+W,H:+H,near:process.env.NEAR||''});
   fs.writeFileSync(path.join(out,`${name}${+W>+H?'-wide':''}.jpg`),Buffer.from(r.url.split(',')[1],'base64'));console.log(name,r.shot,'pictures, last at',r.time.toFixed(1)+' s',JSON.stringify(r.stats));
   if(process.env.HUD){await page.evaluate(()=>{const R=window.__surfRide;R.world.step(1/60);});await page.screenshot({path:path.join(out,name+'-hud.png')});}
   await page.close();}
 }finally{await browser.close();server.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
