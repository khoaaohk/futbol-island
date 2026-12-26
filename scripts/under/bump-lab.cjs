// Film strips of bumps and wakes: node scripts/under/bump-lab.cjs OUT '[{"kind":"turtle","how":"swim","view":"behind"},...]' [cell=390x690] ; one picture a film, OUT-0.jpg ...; dev only
const path=require('path'),fs=require('fs');const {bundle}=require('../surf/bundle.cjs'),L=require('../dev/release/lib.cjs');
const [,,OUT,FILMS,...rest]=process.argv,arg=(k,d)=>(rest.find(x=>x.startsWith(k+'='))||k+'='+d).slice(k.length+1),dir=path.join(path.dirname(OUT),'lab-'+path.basename(OUT));fs.mkdirSync(dir,{recursive:true});
bundle('scripts/under/bump-lab.ts',path.join(dir,'lab.js'),{format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"','process.env':'{}',global:'globalThis'}});fs.writeFileSync(path.join(dir,'lab.html'),'<!doctype html><body><script src="lab.js"></script>');
const cell=arg('cell','390x690').split('x').map(Number);
L.run('bump-lab',async()=>{const b=await L.launch('chrome'),log=[],info=[];try{const p=await b.newPage({viewport:{width:cell[0],height:cell[1]},deviceScaleFactor:+arg('dpr',1)});
 p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,900));});p.on('pageerror',e=>log.push('PE '+String(e.stack||e).slice(0,600)));
 await p.goto('file://'+path.join(dir,'lab.html'));await p.waitForTimeout(600);let k=0;for(const f of JSON.parse(FILMS)){const r=await p.evaluate(f=>{try{return lab.film(f);}catch(e){return{info:{err:String(e.stack||e).slice(0,500)}};}},f);if(r.jpg)fs.writeFileSync(`${OUT}-${k}.jpg`,Buffer.from(r.jpg.split(',')[1],'base64'));info.push(k+++' '+JSON.stringify(r.info));}
 }finally{await b.close();}
 fs.rmSync(dir,{recursive:true,force:true});return {ok:!log.length,line:[...info,...new Set(log)].join('\n')};});
