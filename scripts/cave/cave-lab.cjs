// Pictures of the sea cave without a server: node scripts/cave/cave-lab.cjs OUT.jpg '[[label,eye,to,fov,me|null,seconds,zone,call]...]' [o={"cliff":true,"phone":false,"hour":"day"}] [cell=640x400] [cols=2] [land=DIR: another worktree whose cliff has the arch cut] ; dev only
const path=require('path'),fs=require('fs');const {bundle}=require('../surf/bundle.cjs'),L=require('../dev/release/lib.cjs'),W=path.resolve(__dirname,'../..');
const [,,OUT,SHOTS,...rest]=process.argv,arg=(k,d)=>(rest.find(x=>x.startsWith(k+'='))||k+'='+d).slice(k.length+1),dir=path.join(path.dirname(path.resolve(OUT)),'lab-'+path.basename(OUT,'.jpg'));fs.mkdirSync(dir,{recursive:true});
let entry='scripts/cave/cave-lab.ts';const land=arg('land','');if(land){entry='scripts/cave/.lab-'+process.pid+'.ts';fs.writeFileSync(path.join(W,entry),fs.readFileSync(path.join(W,'scripts/cave/cave-lab.ts'),'utf8').replace("'../../lib/town/shoreWest/look'",JSON.stringify(path.join(land,'lib/town/shoreWest/look'))).replace('setCave(PLAN);','setCave(PLAN);Object.assign((globalThis as unknown as {__fiCave:object}).__fiCave,{cut:cutCliff});')+'import {cutCliff} from '+JSON.stringify(path.join(land,'lib/cave/clipArch'))+';\n');}
try{bundle(entry,path.join(dir,'cave.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env':'{}',global:'globalThis'},loader:{'.webp':'dataurl','.png':'dataurl','.svg':'dataurl'}});}finally{if(land)fs.unlinkSync(path.join(W,entry));}
fs.writeFileSync(path.join(dir,'cave.html'),'<!doctype html><body><script src="cave.js"></script>');const cell=arg('cell','640x400').split('x').map(Number),cols=+arg('cols',2);
L.run('cave-lab',async()=>{const b=await L.launch('chrome'),log=[],files=[],info=[];try{const p=await b.newPage({viewport:{width:cell[0],height:cell[1]},deviceScaleFactor:1.5});p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,600)));
 await p.goto('file://'+path.join(dir,'cave.html')+'?look=comic&shore=1&cave=1&lag_stadium2=1');await p.waitForTimeout(500);await p.evaluate(o=>lab.ready(o),JSON.parse(arg('o','{}')));
 for(const s of JSON.parse(SHOTS)){const n=await p.evaluate(([,e,t,f,m,c,z,k])=>lab.look(e,t,f??55,m??null,c??0,z??'',k??-1),s);const f=path.join(dir,`c${files.length}.png`);await p.screenshot({path:f});files.push([f,s[0]]);info.push(s[0]+' '+JSON.stringify(n));}
 }catch(e){log.push(String(e).slice(0,600));}finally{await b.close();}
 if(files.length)require('child_process').execFileSync('python3',['-c',`
import sys,json
from PIL import Image,ImageDraw
fs,out,cols,w,h=json.loads(sys.argv[1]),sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
rows=(len(fs)+cols-1)//cols;o=Image.new('RGB',(cols*(w+4),rows*(h+4)))
for i,(f,n) in enumerate(fs):
  im=Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS);d=ImageDraw.Draw(im);d.text((6,4),n,fill=(255,255,255),stroke_width=1,stroke_fill=(0,0,0));o.paste(im,((i%cols)*(w+4),(i//cols)*(h+4)))
o.save(out,quality=88)`,JSON.stringify(files),OUT,String(cols),String(cell[0]),String(cell[1])]);
 fs.rmSync(dir,{recursive:true,force:true});return {ok:!log.length,line:[...info,...log].join('\n')};});
