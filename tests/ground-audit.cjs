// GROUND-FIX 5 (owner, Dec 22 2026: "audit and make sure all items on the island are accounted for"): the release check behind it.
// Every thing drawn between a walker's shin and head on the three islands is found from the built island itself (tests/lib/drawn-things.cjs) and
// held against the boxes that stop a walker. A thing that stands out of every box is a wall's trim (less than 42 cm), a plant, or it counts as
// "hard without a box"; ground-audit.rules.json says for every kind (the function that draws it) how many of those are meant to be, and why.
// Fails when a new kind appears without a rule, or a kind has more hard things without a box than its rule allows: give the thing a box where it
// is drawn (or in colliderFixes), or, if a player should walk through it, look at it and run with --write, then fill in the reason.
// Prints the coverage. --list <kind>: where its open things are. FI_NO_ADDS=1: without the boxes colliderFixes adds (fails).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const {groundWorld,base}=require('./lib/ground-world.cjs'),{recorder,things}=require('./lib/drawn-things.cjs');
const file=path.join(__dirname,'ground-audit.rules.json'),arg=process.argv.indexOf('--list'),only=arg>0?process.argv[arg+1]:null;
(async()=>{const t0=Date.now(),rec=recorder(base),W=await groundWorld(undefined,undefined,{before:()=>rec.before(),onStep:s=>rec.onStep(s)});rec.done(W.scene);
 if(process.env.FI_NO_ADDS){const same=(a,b)=>Math.abs(a.x-b.x)<.006&&Math.abs(a.z-b.z)<.006&&Math.abs(a.w-b.w)<.006&&Math.abs(a.d-b.d)<.006,A=W.L('lib/town/colliderFixes.ts').addedColliders(W.obstacles);for(let i=W.obstacles.length-1;i>=0;i--)if(A.some(b=>same(b,W.obstacles[i])))W.obstacles.splice(i,1);}
 const A=things(W,rec,base),sort=t=>t.prot<.42?'trim':t.plant?'plant':'hard',isle=t=>t.x<470?'main island':t.z>-60?'the hill':'Coral Cay',by=new Map([...A.kinds].map(k=>[k,{trim:0,plant:0,hard:0,at:[]}])),where={};
 for(const t of A.list){const s=sort(t),e=by.get(t.kind),i=where[isle(t)]=where[isle(t)]||{trim:0,plant:0,hard:0};e[s]++;i[s]++;if(s==='hard')e.at.push(t);}for(const e of by.values())e.at.sort((a,b)=>b.n-a.n);
 const place=t=>t.x+','+t.z+' ('+t.w+' x '+t.d+' m, '+t.top.toFixed(1)+' high)';
 if(only){for(const [k,e] of by)if(k.includes(only))console.log(k,'trim',e.trim,'plants',e.plant,'hard',e.hard,'\n  '+e.at.slice(0,+process.env.FULL||40).map(place).join('\n  '));process.exit(0);}
 const R=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
 if(process.argv.includes('--write')){const out={};for(const k of [...by.keys()].sort()){const n=by.get(k).hard;out[k]=n?[n,R[k]?.[1]||'']:[0];}fs.writeFileSync(file,'{\n'+Object.entries(out).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n');console.log('wrote',Object.keys(out).length,'kinds');}
 else{const fresh=[...by].filter(([k])=>!R[k]).map(([k,e])=>k+(e.at[0]?' at '+place(e.at[0]):' (covered)')),more=[...by].filter(([k,e])=>R[k]&&e.hard>R[k][0]).map(([k,e])=>k+': '+e.hard+' hard things without a box, '+R[k][0]+' accepted; the largest at '+e.at.slice(0,3).map(place).join(' | ')),mute=Object.entries(R).filter(([,v])=>v[0]&&!v[1]).map(([k])=>k);
  let bad=0;for(const [title,l] of [['kinds without a rule',fresh],['things that lost their box or never had one',more],['rules without a reason',mute]])if(l.length){bad++;console.log('FAIL '+l.length+' '+title+':\n  '+l.slice(0,12).join('\n  '));}process.exitCode=bad?1:0;}
 const open=A.list.length;console.log('coverage:',by.size,'kinds,',A.count,'things between shin and head;',A.count-open,'behind a box,',Object.entries(where).map(([i,w])=>i+': '+w.trim+' wall trims, '+w.plant+' plants, '+w.hard+' open on purpose').join('; '),'|',((Date.now()-t0)/1000).toFixed(0)+' s,',(process.memoryUsage().rss/1e6).toFixed(0)+' MB');console.log(process.exitCode?'GROUND_AUDIT_FAIL':'GROUND_AUDIT_PASS');process.exit(process.exitCode||0);})();
