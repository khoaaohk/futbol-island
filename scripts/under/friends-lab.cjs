// Friends below, close up: node scripts/under/friends-lab.cjs OUT.jpg '[[label, js before, seconds, js after]...]' (or a file with it) [cell=390x844] [cols=4] [n = numbers too]
// js sees `lab` (friends-lab.ts); an empty label = no picture. Dev only, everything inside one page: a request that leaves it is reported as a fault.
const path=require('path'),fs=require('fs');const {bundle}=require('../surf/bundle.cjs'),L=require('../dev/release/lib.cjs');
const [,,OUT,SHOTS,...rest]=process.argv,arg=(k,d)=>(rest.find(x=>x.startsWith(k+'='))||k+'='+d).slice(k.length+1),dir=path.join(path.dirname(OUT),'lab-'+path.basename(OUT,'.jpg'));fs.mkdirSync(dir,{recursive:true});
bundle('scripts/under/friends-lab.ts',path.join(dir,'friends.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env.NEXT_PUBLIC_MULTIPLAYER':'"1"','process.env.NEXT_PUBLIC_MULTIPLAYER_URL':'"http://localhost:10460/"','process.env':'{}',global:'globalThis'}});
fs.writeFileSync(path.join(dir,'friends.html'),`<!doctype html><meta charset="utf-8"><body><script>{globalThis.FI_CHARACTER_STYLE='bean';const real=performance.now.bind(performance),wait=setTimeout.bind(window),T0=Date.now(),q=[];let id=0;const c=window.__clock={ms:0,tick(d){c.ms+=d;for(let i=0;i<q.length;i++)if(q[i].at<=c.ms){const x=q.splice(i,1)[0];i=-1;x.f();}},real,rest:()=>new Promise(r=>wait(r,15))};performance.now=()=>c.ms;Date.now=()=>Math.round(T0+c.ms);window.setTimeout=(f,d)=>{q.push({id:++id,at:c.ms+(d||0),f});return id;};window.clearTimeout=n=>{const i=q.findIndex(x=>x.id===n);if(i>=0)q.splice(i,1);};}</script><script src="friends.js"></script>`);
const cell=arg('cell','390x844').split('x').map(Number),cols=+arg('cols',4);
L.run('friends-lab',async()=>{const b=await L.launch('chrome'),log=[],files=[],info=[];try{const p=await b.newPage({viewport:{width:cell[0],height:cell[1]},deviceScaleFactor:2});
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/THREE|friend|palSkin/.test(m.text()))log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,600)));p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))log.push('ASKED FOR '+r.url().slice(0,90));});
 await p.goto('file://'+path.join(dir,'friends.html'));if(!await p.evaluate(()=>typeof lab==='object'))return{ok:false,line:['the lab did not load',...log].join('\n')};info.push('own page: '+await p.evaluate(()=>lab.start()));
 for(const [name,pre,sec,post] of JSON.parse(fs.existsSync(SHOTS)?fs.readFileSync(SHOTS,'utf8'):SHOTS)){const n=await p.evaluate(async([pre,sec,post])=>{const go=s=>(0,eval)('(async()=>{'+s+'})()');if(pre)await go(pre);if(sec)await lab.step(sec);if(post)await go(post);return lab.draw();},[pre,sec,post]);if(name){const f=path.join(dir,'c'+files.length+'.png');await p.screenshot({path:f});files.push([f,name]);}if(rest.includes('n'))info.push((name||'-')+' '+JSON.stringify(n));}
 }finally{await b.close();}
 if(files.length)require('child_process').execFileSync('python3',['-c',`
import sys,json
from PIL import Image,ImageDraw
fs,out,cols,w,h=json.loads(sys.argv[1]),sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
rows=(len(fs)+cols-1)//cols;o=Image.new('RGB',(cols*(w+4),rows*(h+4)))
for i,(f,n) in enumerate(fs):
  im=Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS);d=ImageDraw.Draw(im);d.text((6,4),n,fill=(255,255,255),stroke_width=1,stroke_fill=(0,0,0));o.paste(im,((i%cols)*(w+4),(i//cols)*(h+4)))
o.save(out,quality=88)`,JSON.stringify(files),OUT,String(cols),String(cell[0]),String(cell[1])]);
 fs.rmSync(dir,{recursive:true,force:true});return {ok:!log.length,line:[...info,...log].join('\n')};});
