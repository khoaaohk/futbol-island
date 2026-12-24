// The sea creatures close up: node scripts/surf/creature-lab.cjs OUT.jpg kind[,kind] shots [old] [w=480] [cell=480x360]; shots = name of a set below or JSON [[label,how,time,eye,to,fov,seconds before]...] ; dev only
const path=require('path'),fs=require('fs');const {bundle}=require('./bundle.cjs'),L=require('../dev/release/lib.cjs');
const [,,OUT,KINDS='whale-shark',SET='four',...rest]=process.argv,dir=path.join(path.dirname(OUT),'lab');fs.mkdirSync(dir,{recursive:true});
const big={four:k=>{const s=k==='manta'?.42:1;const e=(...v)=>v.map(x=>x*s);return [['side','dry','day',e(0,1,17),e(-.3,0,0),46,2],['front','dry','day',e(15,1.2,5),e(3,0,0),36,0],['above','dry','day',e(0,17,.1),e(-.3,0,0),46,0],['below','dry','day',e(4,-14,6),e(-.3,0,0),46,0],['quarter','swim','day',e(12,.3,8),e(1.5,0,0),44,1],['head','swim','day',e(9.5,.4,5),e(4.6,0,0),40,0]];},
 water:k=>{const s=k==='manta'?.5:1,e=(...v)=>v.map(x=>x*s);return [];},
 time:k=>{const s=k==='manta'?.45:1,o=[];for(const t of ['day','sunset','night'])o.push([t+' air','sea',t,[6*s,18*s,20*s],[0,-1,0],40,3],[t+' swim','swim',t,[10*s,.2,9*s],[1*s,0,0],44,0]);return o;},
 move:k=>{const s=k==='manta'?.42:1;return Array.from({length:8},(_,i)=>[(i*.6).toFixed(1)+' s','dry','day',[0,14*s,10*s],[-.3,0,0],46,i?.6:2]);}};
bundle('scripts/surf/creature-lab.ts',path.join(dir,'creature.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env':'{}',global:'globalThis'}});fs.writeFileSync(path.join(dir,'creature.html'),'<!doctype html><body style="margin:0;overflow:hidden"><script src="creature.js"></script>');
const cell=((rest.find(x=>/^cell=/.test(x))||'cell=480x360').slice(5)).split('x').map(Number),cols=+(rest.find(x=>/^cols=/.test(x))||'cols=3').slice(5);
L.run('creature-lab',async()=>{const b=await L.launch('chrome'),log=[],files=[];try{const p=await b.newPage({viewport:{width:cell[0],height:cell[1]},deviceScaleFactor:2});
 p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,600)));
 await p.goto('file://'+path.join(dir,'creature.html')+'?look=comic&sea_surf=1'+(rest.includes('old')?'&old=1':''));await p.waitForTimeout(1200);
 for(const k of KINDS.split(',')){await p.evaluate(k=>{window.lab.make(k);window.lab.step(.1);},k);const shots=SET[0]==='['?JSON.parse(SET):big[SET](k);
  for(const [name,how,time,eye,to,fov,sec,pre] of shots){const n=await p.evaluate(([how,time,eye,to,fov,sec,pre])=>{if(pre)(0,eval)(pre);if(sec)window.lab.step(sec);return window.lab.look(how,time,eye,to,fov);},[how,time,eye,to,fov,sec,pre]);const f=path.join(dir,`c${files.length}.png`);await p.screenshot({path:f});files.push([f,`${k} ${name}${rest.includes('old')?' (before)':''}`]);if(rest.includes('n'))log.push('!'+k+' '+name+' tris '+n);}}
 }finally{await b.close();}
 require('child_process').execFileSync('python3',['-c',`
import sys,json
from PIL import Image,ImageDraw
fs,out,cols,w,h=json.loads(sys.argv[1]),sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5])
rows=(len(fs)+cols-1)//cols;o=Image.new('RGB',(cols*(w+4),rows*(h+4)))
for i,(f,n) in enumerate(fs):
  im=Image.open(f).convert('RGB').resize((w,h),Image.LANCZOS);d=ImageDraw.Draw(im);d.text((6,4),n,fill=(255,255,255),stroke_width=1,stroke_fill=(0,0,0));o.paste(im,((i%cols)*(w+4),(i//cols)*(h+4)))
o.save(out,quality=88)`,JSON.stringify(files),OUT,String(cols),String(cell[0]),String(cell[1])]);
 const bad=log.filter(x=>x[0]!=='!');return {ok:!bad.length,line:log.join('\n')||OUT};});
