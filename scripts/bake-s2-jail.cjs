// stadium-land-b (Dec 10 2026, bake safety; _recovery-nov20/stadium/LAND-B-DEC10.md): the switch-on bake (scripts/bake-island.cjs with
// FI_STADIUM2=1, run by `FI_BAKE_S2=1 npm run prebuild`) may NEVER delete, rename or change the DEFAULT bake. On Dec 10 its cleanup deleted
// the default bake's folder. This jail patches the process's fs before the bake writes anything: inside public/island it allows ONLY
//   - <look>s2-*/**            the switch-on bake's own folder(s)
//   - current-s2.json          its own pointer
//   - _tmp/**                  the bake's scratch folder
//   - p/<file> CREATE only     a new content-addressed pack (never an existing file, never a delete)
// Everything else inside public/island (current.json, <look>-*/**, existing p/ files, any delete or rename there) throws, so the bake
// fails BEFORE the default is touched (bake-island-build.cjs then drops current-s2.json: the switch-on page ignores the switch).
// Outside public/island nothing is restricted. tests/stadium2-bake-safety.cjs proves it.
const fs=require('node:fs'),path=require('node:path');
function allowFn(root,look){
 const R=path.resolve(root),s2=look+(process.env.FI_SHORE==='1'?'s2up-':'s2-')/* each bake its own folder */;
 return (p,{create=false}={})=>{const a=path.resolve(String(p));if(a!==R&&!a.startsWith(R+path.sep))return true;if(a===R)return false;
  const rel=path.relative(R,a).split(path.sep);
  if(rel[0].startsWith(s2))return true;
  if(rel.length===1&&rel[0]==='current-s2.json')return true;
  if(rel[0]==='_tmp')return true;
  if(rel[0]==='p'&&rel.length===1)return create;// mkdir of the store
  if(rel[0]==='p'&&rel.length===2)return create&&!fs.existsSync(a);
  return false;};
}
function install(root,look){
 const ok=allowFn(root,look);
 const deny=(op,p)=>{const e=new Error(`[bake-s2-jail] the switch-on bake tried to ${op} ${path.relative(path.resolve(root,'..'),path.resolve(String(p)))}: refused (it may only write its own folder, current-s2.json and NEW shared packs)`);e.code='S2_JAIL';throw e;};
 const wrap=(name,check)=>{const f=fs[name];if(typeof f!=='function')return;fs[name]=function(...a){check(...a);return f.apply(this,a);};};
 wrap('rmSync',p=>{if(!ok(p))deny('delete',p);});
 wrap('rmdirSync',p=>{if(!ok(p))deny('delete',p);});
 wrap('unlinkSync',p=>{if(!ok(p))deny('delete',p);});
 wrap('renameSync',(a,b)=>{if(!ok(a))deny('rename',a);if(!ok(b,{create:true}))deny('rename onto',b);});
 wrap('writeFileSync',p=>{if(typeof p!=='number'&&!ok(p,{create:true}))deny('write',p);});
 wrap('appendFileSync',p=>{if(typeof p!=='number'&&!ok(p,{create:true}))deny('write',p);});
 wrap('copyFileSync',(a,b)=>{if(!ok(b,{create:true}))deny('copy onto',b);});
 wrap('cpSync',(a,b)=>{if(!ok(b,{create:true}))deny('copy onto',b);});
 wrap('mkdirSync',p=>{if(!ok(p,{create:true})&&!fs.existsSync(p))deny('mkdir',p);});
 wrap('truncateSync',p=>{if(!ok(p))deny('truncate',p);});
 wrap('openSync',(p,flags)=>{if(typeof flags==='string'&&/[wa+]/.test(flags)&&!ok(p,{create:true}))deny('open for writing',p);});
 wrap('createWriteStream',p=>{if(!ok(p,{create:true}))deny('stream to',p);});
 if(fs.promises)for(const n of ['rm','unlink','rename','writeFile','appendFile','copyFile','cp','rmdir','truncate']){const f=fs.promises[n];if(typeof f!=='function')continue;
  fs.promises[n]=function(a,b,...r){if(!ok(a,{create:/write|append/.test(n)})&&!/copy|cp/.test(n))return Promise.reject(Object.assign(new Error('[bake-s2-jail] '+n+' '+a+' refused'),{code:'S2_JAIL'}));
   if(/copy|cp|rename/.test(n)&&!ok(b,{create:true}))return Promise.reject(Object.assign(new Error('[bake-s2-jail] '+n+' onto '+b+' refused'),{code:'S2_JAIL'}));return f.call(this,a,b,...r);};}
 return ok;
}
module.exports={install,allowFn};
