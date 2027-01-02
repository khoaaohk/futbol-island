// The sea cave with what one rides in it: node scripts/under/cave-rides-lab.cjs OUT.jpg PLAN.json [cell=390x844] [cols=3] [small=195x422]; PLAN = [[label, fn, args, hour?]...] with fn of `rides` in cave-rides-lab.ts; dev only
const path=require('path'),fs=require('fs');const {bundle}=require('../surf/bundle.cjs'),L=require('../dev/release/lib.cjs');
const [,,OUT,SHOTS,...rest]=process.argv,arg=(k,d)=>(rest.find(x=>x.startsWith(k+'='))||k+'='+d).slice(k.length+1),dir=path.join(path.dirname(path.resolve(OUT)),'lab-'+path.basename(OUT,'.jpg'));fs.mkdirSync(dir,{recursive:true});
bundle('scripts/under/cave-rides-lab.ts',path.join(dir,'cave.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env':'{}',global:'globalThis'}});fs.writeFileSync(path.join(dir,'cave.html'),'<!doctype html><body><script src="cave.js"></script>');
const cell=arg('cell','390x844').split('x').map(Number),cols=+arg('cols',3);
L.run('cave-rides-lab',async()=>{const b=await L.launch('chrome'),log=[],files=[],info=[];try{const p=await b.newPage({viewport:{width:cell[0],height:cell[1]},deviceScaleFactor:1});
 p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,600)));
 await p.goto('file://'+path.join(dir,'cave.html'));await p.waitForTimeout(700);
 if(arg('sea','')){const list=[];for(let i=-7;i<=-5;i++)for(let j=-5;j<=-3;j++){const f=['west/','cove/',''].map(d=>'public/under/'+d+i+'_'+j+'.bin').find(f=>fs.existsSync(f));if(f)list.push([i,j,fs.readFileSync(f).toString('base64')]);}info.push(JSON.stringify(await p.evaluate(l=>lab.sea(l),list)));}
 for(const [name,fn,args,hour] of JSON.parse(fs.readFileSync(SHOTS,'utf8'))){const n=await p.evaluate(([fn,args,hour])=>{if(hour)lab.hour(hour);return rides[fn](...args);},[fn,args,hour]);if(!name)continue;const f=path.join(dir,`c${files.length}.jpg`);await p.screenshot({path:f,type:'jpeg',quality:92});files.push([f,name]);info.push(name+' '+JSON.stringify(n));}
 info.push(JSON.stringify(await p.evaluate(()=>rides.tell())));}finally{await b.close();}
 if(files.length)require('child_process').execFileSync('python3',['-c',`
import sys,json
from PIL import Image,ImageDraw
fs,out,cols,w,h=json.loads(sys.argv[1]),sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
rows=(len(fs)+cols-1)//cols;o=Image.new('RGB',(cols*(w+4),rows*(h+4)))
for i,(f,n) in enumerate(fs):
  im=Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS);d=ImageDraw.Draw(im);d.text((6,4),n,fill=(255,255,255),stroke_width=1,stroke_fill=(0,0,0));o.paste(im,((i%cols)*(w+4),(i//cols)*(h+4)))
o.save(out,quality=88)`,JSON.stringify(files),OUT,String(cols),...arg('small','195x422').split('x')]);
 fs.rmSync(dir,{recursive:true,force:true});return {ok:!log.length,line:[...info,...log].join('\n')};});
