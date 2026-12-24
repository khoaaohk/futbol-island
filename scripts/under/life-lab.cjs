// The underwater animals close up: node scripts/under/life-lab.cjs OUT.jpg kind '[[label,eye,to,fov,seconds before,js before,world]...]' [make={"at":[0,-4,0],"floor":-7}] [cell=400x340] [cols=4] [n] [water=DIR: another lib/under to take the water from] ; dev only
const path=require('path'),fs=require('fs');const {bundle}=require('../surf/bundle.cjs'),L=require('../dev/release/lib.cjs');
const [,,OUT,KIND,SHOTS,...rest]=process.argv,arg=(k,d)=>(rest.find(x=>x.startsWith(k+'='))||k+'='+d).slice(k.length+1),dir=path.join(path.dirname(OUT),'lab-'+path.basename(OUT,'.jpg'));fs.mkdirSync(dir,{recursive:true});
bundle('scripts/under/life-lab.ts',path.join(dir,'life.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env':'{}',global:'globalThis'}});fs.writeFileSync(path.join(dir,'life.html'),'<!doctype html><body><script src="life.js"></script>');
const cell=arg('cell','400x340').split('x').map(Number),cols=+arg('cols',4);
L.run('life-lab',async()=>{const b=await L.launch('chrome'),log=[],files=[],info=[];try{const p=await b.newPage({viewport:{width:cell[0],height:cell[1]},deviceScaleFactor:2});
 p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,600)));
 await p.goto('file://'+path.join(dir,'life.html'));await p.waitForTimeout(700);info.push(JSON.stringify(await p.evaluate(([k,o])=>{const c=lab.make(k,o);lab.step(1);return c;},[KIND,JSON.parse(arg('make','{}'))])));
 for(const [name,eye,to,fov,sec,pre,world] of JSON.parse(SHOTS)){const n=await p.evaluate(([eye,to,fov,sec,pre,world])=>{if(pre)(0,eval)(pre);if(sec)lab.step(sec);return lab.look(eye,to,fov,world);},[eye,to,fov,sec,pre,world]);const f=path.join(dir,`c${files.length}.png`);await p.screenshot({path:f});files.push([f,name]);if(rest.includes('n'))info.push(name+' '+JSON.stringify(n));}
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
