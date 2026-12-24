// The ocean shader alone, pictures side by side: node scripts/surf/sea-lab.cjs OUT.jpg [modes=sunset,day,night] [cams=deck,low,...] [phone] [off] ; dev only
const path=require('path'),fs=require('fs'),os=require('os');const {bundle}=require('./bundle.cjs'),L=require('../dev/release/lib.cjs');
const [,,OUT,MODES='sunset,day,night',CAMS='deck,sun,out,beach',...rest]=process.argv,dir=path.join(path.dirname(OUT),'lab');fs.mkdirSync(dir,{recursive:true});
// eye, then what it looks at (world metres; the deck is at 80 / -430, the made-up beach at z = -300)
const CAM={deck:[[84,4.6,-421],[74,1,-446]],home:[[78,4.2,-440],[84,1,-420]],out:[[80,4.2,-428],[84,1.2,-460]],sun:[[88,4.4,-438],[66,1.6,-424]],down:[[70,7,-437],[60,-1,-446]],beach:[[60,3.4,-290],[66,0,-306]],along:[[60,2.2,-298],[30,0,-303]],ride:[[40,2.4,-350],[70,.8,-380]],air:[[90,46,-330],[78,0,-420]],high:[[80,95,-200],[80,0,-420]]};
bundle('scripts/surf/sea-lab.ts',path.join(dir,'lab.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env':'{}',global:'globalThis'}});fs.writeFileSync(path.join(dir,'index.html'),'<!doctype html><body style="margin:0;overflow:hidden"><script src="lab.js"></script>');
L.run('sea-lab',async()=>{const b=await L.launch('chrome'),log=[];try{const phone=rest.includes('phone'),p=await b.newPage({viewport:phone?{width:390,height:760}:{width:1190,height:660},deviceScaleFactor:phone?2:1});
 p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,400)));
 for(const on of rest.includes('both')?[0,1]:[rest.includes('off')?0:1]){await p.goto('file://'+path.join(dir,'index.html')+'?look=comic&grade=2'+(on?'&sea_surf=1':''));await p.waitForTimeout(1500);
  for(const m of MODES.split(','))for(const c of CAMS.split(',')){await p.evaluate(([m,c])=>window.lab.look(m,c[0],c[1]),[m,CAM[c]]);await p.screenshot({path:path.join(dir,`${m}-${c}-${on}.png`)});}}
 }finally{await b.close();}
 require('child_process').execFileSync('python3',['-c',`
import sys
from PIL import Image
d,out,ms,cs,ons,w=sys.argv[1],sys.argv[2],sys.argv[3].split(','),sys.argv[4].split(','),sys.argv[5].split(','),int(sys.argv[6])
r=[[Image.open(f'{d}/{m}-{c}-{o}.png').convert('RGB') for c in cs for o in ons] for m in ms]
h=int(r[0][0].height*w/r[0][0].width);o=Image.new('RGB',((w+4)*len(r[0]),(h+4)*len(ms)))
for j,row in enumerate(r):
  for i,im in enumerate(row):o.paste(im.resize((w,h),Image.LANCZOS),(i*(w+4),j*(h+4)))
o.save(out,quality=88)`,dir,OUT,MODES,CAMS,rest.includes('both')?'0,1':rest.includes('off')?'0':'1',(rest.find(x=>/^w=/.test(x))||'w=640').slice(2)]);
 return {ok:!log.length,line:log.join('\n')||OUT};});
