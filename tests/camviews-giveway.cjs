#!/usr/bin/env node
// VIEW-FIX (Dec 31 2026): what stands between the lens and the player gives way (?shore=1). 1. rock beside a player who leaps off a cliff: the near plane moves in front of them, no faster than GIVE.in, never past the water at the foot of the picture,
// and away again; without a brink (the switch off) nothing of it runs. 2. S2_ARC_BOXES follow the stadium's rounded corners and leave the corner gates open. 3. a tree's real leaves (hang) between the lens and the player are not drawn.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');const base=path.resolve(__dirname,'..'),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
const O=load('lib/town/camViews/oneArm.ts'),dt=1/60;
const pose=(x,y,z)=>({x,y:y+3.12,z:z-6.5,lx:x,ly:y+3.12-3.6,lz:z+2.5,fov:66,far:900});
function leap(brink){const s=O.newOne(),top=(x,z)=>z<0||x>1&&z<14?20:-.4,ctx={ground:top,soil:top,floor:()=>0,...(brink?{brink:()=>true}:{})};let y=20,z=-6,v=0,last=0,max=0,step=0,bad=0;
 for(let i=0;i<420;i++){if(z<9)z+=8*dt;if(z>0&&y>-1.4){v-=20*dt;y=Math.max(-1.4,y+v*dt);}const P=pose(0,y,z);O.oneArm(P,s,ctx,0,y,z,0,Math.max(y,0),dt,0,0,i===0);const n=s.rk;step=Math.max(step,n-last);last=n;max=Math.max(max,n);
  if(n>0){const p=Math.atan2(P.ly-P.y,Math.hypot(P.lx-P.x,P.lz-P.z)),foot=(P.y-O.GIVE.sea)/Math.sin(Math.max(.2,Math.min(1.5,Math.PI*33/180-p)))*Math.cos(Math.PI*33/180);if(n>foot+O.GIVE.out*dt+.35)bad++;if(s.gap)bad++;}}
 return {max,step,bad,last};}
const a=leap(true);assert.ok(a.max>2,'the rock beside a leap gives way: '+a.max);assert.ok(a.step<=O.GIVE.in*dt+1e-6,'softly: '+a.step);assert.equal(a.bad,0,'the water stays whole');assert.equal(a.last,0,'and it is over');assert.equal(leap(false).max,0,'nothing without the cliffs');
const src=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8'),cut=(r)=>{const m=r.exec(src);assert.ok(m,String(r));return m[0];};
const code=cut(/export const S2=\{[^}]*\}/).replace('export ','')+';'+cut(/const S2_CR=46,S2_CI=[\d.]+;/)+cut(/export const S2_ARC=[\s\S]*?return o;\}\)\(\);/).replace(/export /g,'')+'return S2_ARC_BOXES;';
const B=new Function(ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText.replace(/export \{\};?/,''))();let far=0;
const hit=(x,z)=>B.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2);for(let d=1;d<90;d++){const c=Math.cos(d*Math.PI/180),s=Math.sin(d*Math.PI/180);for(const [i,j] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const P=r=>[-287.5+i*(36.5+r*c),-53.5+j*(56.5+r*s)];assert.equal(hit(...P(45)),d<36||d>=54,'the wall at '+d+' deg');if(hit(...P(47)))far++;}}
assert.equal(far,0,'no slice stands more than 1 m out of the wall');
assert.ok(src.includes('risen(S?[...S2_BOWL_BOXES,...S2_ARC_BOXES]:S2_BOWL_BOXES)'),'only with ?shore=1');assert.ok(src.includes("...(S&&a.kind==='tree'?{hang:"),'hang only with ?shore=1');
{const tree={x:0,z:-4.6,w:3,d:3,floor:2.8,top:6,hang:1.6},ctx=h=>({ground:()=>0,floor:()=>0,crowns:{query:()=>[h?tree:{...tree,hang:undefined}]}}),go=h=>{const s=O.newOne();for(let i=0;i<30;i++)O.oneArm(pose(0,0,0),s,ctx(h),0,0,0,0,0,dt,0,0,i===0);return s;};const x=go(true),y=go(false);assert.ok(x.near>1,'leaves before the player are not drawn: '+x.near);assert.equal(y.near,0);}
console.log('camviews giveway passed: near to '+a.max.toFixed(1)+' m, '+B.length+' slices');
