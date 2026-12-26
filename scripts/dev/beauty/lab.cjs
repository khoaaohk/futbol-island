// The island on a bare page, pictures in a sheet (dev only): node scripts/dev/beauty/lab.cjs OUT.jpg [modes=day,sunset,night] [views=a,b,...] [phone] [both] [w=640]
// views: names of VIEWS below, or ex/ey/ez/tx/ty/tz[/fov]. 'both' = switch off, then on, side by side. ROOT=<another worktree> bundles that tree instead.
const path=require('path'),fs=require('fs'),http=require('http');const {bundle}=require('../../surf/bundle.cjs'),L=require('../release/lib.cjs');
const root=path.resolve(__dirname,'../../..'),[,,OUT,MODES='day,sunset,night',VIEW='give,market',...rest]=process.argv,dir=path.join(path.dirname(path.resolve(OUT)),'lab');fs.mkdirSync(dir,{recursive:true});
const VIEWS={...(fs.existsSync(process.env.VIEWS||'')?JSON.parse(fs.readFileSync(process.env.VIEWS,'utf8')):{}),...require('./views.cjs')},SW='lag_walls',opt=(k,d)=>{const r=rest.find(x=>x.startsWith(k+'='));return r?r.slice(k.length+1):d;};
if(!rest.includes('keep'))bundle('scripts/dev/beauty/lab.ts',path.join(dir,'lab.js'),{format:'iife',platform:'browser',sourcemap:false,loader:{'.css':'empty','.module.css':'empty','.webp':'empty','.png':'empty','.svg':'empty'},external:['node:*','fs','path'],define:{'process.env.NODE_ENV':'"development"','process.env.NEXT_PUBLIC_LOOK_DEFAULT':'"comic"','process.env':'{}',global:'globalThis'}});
const PORT=+opt('port',10401),types={'.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(u==='/lab'){s.setHeader('content-type','text/html');return s.end('<!doctype html><meta charset="utf-8"><body style="margin:0;overflow:hidden;background:#000"><script src="/lab.js"></script>');}
 const f=u==='/lab.js'?path.join(dir,'lab.js'):path.join(root,'public',path.normalize(u));if(!f.startsWith(dir)&&!f.startsWith(path.join(root,'public'))||!fs.existsSync(f)||!fs.statSync(f).isFile()){s.statusCode=404;return s.end();}s.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(s);});
const cam=v=>{const c=VIEWS[v]||v.split('/').map(Number);if(c.length<6||c.some(n=>!Number.isFinite(n)))throw new Error('view '+v);return c;};
const vs0=v=>v!=='none';
L.run('beauty-lab',async()=>{await new Promise((r,x)=>{srv.on('error',x);srv.listen(PORT,'127.0.0.1',r);});const b=await L.launch('chrome'),log=[],info=[];
 try{const phone=rest.includes('phone'),vp=phone?{width:393,height:720}:{width:+opt('vw',1100),height:+opt('vh',700)},runs=rest.includes('both')?[0,1]:rest.includes('off')?[0]:[1],vs=VIEW==='none'?[]:VIEW.startsWith('all')?Object.keys(VIEWS).slice(...(VIEW.slice(4)||'0-99').split('-').map(Number)):VIEW.split(','),ms=MODES.split(',');
  for(const on of runs){const p=await b.newPage({viewport:vp,deviceScaleFactor:phone?2:1});p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,500)));if(process.env.DEBUG)p.on('console',m=>console.log(m.type(),m.text().slice(0,300)));
   await p.goto(`http://127.0.0.1:${PORT}/lab?look=comic&prebuilt=0${on?'':'&'+SW+'=0'}${opt('q','')}`);await p.waitForFunction(()=>window.labReady||window.labFail,null,{timeout:+opt('wait',70)*1000}).catch(e=>{throw new Error('the page never got ready: '+log.join(' | ').slice(0,900));});const fail=await p.evaluate(()=>window.labFail);if(fail)throw new Error(fail.slice(0,700));
   await p.waitForTimeout(1500);info.push('built '+Math.round(await p.evaluate(()=>window.lab.ms))+' ms');
   if(opt('dump','')&&on){fs.writeFileSync(opt('dump',''),JSON.stringify(await p.evaluate(()=>window.dump||[])));info.push('dump '+opt('dump',''));}
   if(opt('swatch','')){const l=opt('swatch','').split(',').map(x=>'#'+x);for(const m of ms){const o=await p.evaluate(([m,l])=>window.lab.swatch(m,l),[m,l]);info.push(m+(on?' on':' off'),...l.map((h,i)=>`${h} sun ${o[0][i]} shade ${o[1][i]}`));}}
   if(opt('tune','')&&on){const t=JSON.parse(fs.readFileSync(opt('tune',''),'utf8'));/* {looks:[{...}],want:{name:[r,g,b]},paints:{name:hex}} */for(const k of t.looks){info.push('LOOK '+JSON.stringify(k));if(t.want)info.push(...await p.evaluate(([w,k])=>window.lab.fit('day',w,k),[t.want,k]));
     if(t.paints)for(const m of ms){const n=Object.keys(t.paints),o=await p.evaluate(([m,l,k])=>window.lab.swatch(m,l,k),[m,Object.values(t.paints),k]);info.push(m,...n.map((h,i)=>`  ${h} sun ${o[0][i]} shade ${o[1][i]}`));}}}
   if(opt('near',''))await p.evaluate(v=>window.lab.near(v),+opt('near',''));
   for(const m of ms)for(const v of vs){const c=cam(v),r=await p.evaluate(([m,c])=>window.lab.look(m,c.slice(0,3),c.slice(3,6),c[6]||40),[m,c]);if(m===ms[0])info.push(`${on} ${v} calls ${r.calls} tris ${r.tris} programs ${r.progs}`);await p.screenshot({path:path.join(dir,`${m}-${vs.indexOf(v)}-${on}.png`)});if(opt('pick','')&&m===ms[0]&&v===vs[0])for(const q of opt('pick','').split(';')){const [x,y]=q.split(',').map(Number);info.push(`pick ${q}: `+await p.evaluate(([x,y])=>window.lab.pick(x,y),[x,y]));}}
   if(rest.includes('lod'))for(const m of ms){const [d,b]=await p.evaluate(m=>window.lab.lod(m),m);info.push(`${on} ${m} where the near parts come in: mean change ${d.toFixed(2)} of 255, ${b.toFixed(2)} % of the pixels by more than 24`);}
   if(rest.includes('time'))for(const v of vs){const c=cam(v);await p.evaluate(([m,c])=>window.lab.look(m,c.slice(0,3),c.slice(3,6),c[6]||40),[ms[0],c]);info.push(`${on} ${v} best picture ${(await p.evaluate(()=>window.lab.time(16))).toFixed(2)} ms`);}
   await p.close();}
  if(vs0(VIEW))require('child_process').execFileSync('python3',['-c',`
import sys
from PIL import Image
d,out,ms,n,ons,w,row=sys.argv[1],sys.argv[2],sys.argv[3].split(','),int(sys.argv[4]),sys.argv[5].split(','),int(sys.argv[6]),int(sys.argv[7])
cells=[Image.open(f'{d}/{m}-{c}-{o}.png').convert('RGB') for m in ms for c in range(n) for o in ons]
h=int(cells[0].height*w/cells[0].width);cols=row or n*len(ons);rows=-(-len(cells)//cols);o=Image.new('RGB',((w+4)*cols,(h+4)*rows))
for i,im in enumerate(cells):o.paste(im.resize((w,h),Image.LANCZOS),((i%cols)*(w+4),(i//cols)*(h+4)))
o.save(out,quality=90)`,dir,path.resolve(OUT),MODES,String(vs.length),runs.join(','),opt('w','640'),opt('cols','0')]);
 }finally{await b.close();srv.close();}
 return {ok:!log.length,line:[...info,...new Set(log)].join('\n')+'\n'+OUT};});
