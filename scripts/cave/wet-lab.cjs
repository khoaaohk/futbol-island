// Lane C's animals in the caverns: node scripts/cave/wet-lab.cjs OUT.jpg b=DIR '[[label,id,eye,to,fov,cavern,seconds,you|null,which home]...]' [make={"tier":0}] [cell=400x340] [cols=4] [n] ; dev only (eye, to, you: metres from the animal's home: toward the cavern's middle, aside, up)
const path=require('path'),fs=require('fs');const {bundle}=require('../surf/bundle.cjs'),L=require('../dev/release/lib.cjs');
const [,,OUT,B,SHOTS,...rest]=process.argv,arg=(k,d)=>(rest.find(x=>x.startsWith(k+'='))||k+'='+d).slice(k.length+1),dir=path.join(path.dirname(OUT),'lab-'+path.basename(OUT,'.jpg'));fs.mkdirSync(dir,{recursive:true});
const tmp=path.join(__dirname,'.wet-'+process.pid+'.ts');fs.writeFileSync(tmp,fs.readFileSync(path.join(__dirname,'wet-lab.ts'),'utf8').replaceAll('LANE_B',path.resolve(B.slice(2))));try{bundle(path.relative(process.cwd(),tmp),path.join(dir,'life.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env':'{}',global:'globalThis'}});}finally{fs.rmSync(tmp,{force:true});}fs.writeFileSync(path.join(dir,'life.html'),'<!doctype html><body><script src="life.js"></script>');
const cell=arg('cell','400x340').split('x').map(Number),cols=+arg('cols',4);
L.run('life-lab',async()=>{const b=await L.launch('chrome'),log=[],files=[],info=[];try{const p=await b.newPage({viewport:{width:cell[0],height:cell[1]},deviceScaleFactor:2});
 p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,600)));
 await p.goto('file://'+path.join(dir,'life.html'));await p.waitForTimeout(700);info.push(JSON.stringify(await p.evaluate(o=>lab.make(o),JSON.parse(arg('make','{}')))));
 for(const [name,...q] of JSON.parse(SHOTS)){const n=await p.evaluate(q=>lab.shot(...q),q);const f=path.join(dir,`c${files.length}.png`);await p.screenshot({path:f});files.push([f,name]);if(rest.includes('n'))info.push(name+' '+JSON.stringify(n));}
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
