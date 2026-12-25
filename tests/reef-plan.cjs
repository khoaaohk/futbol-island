// ONE plan for the reef seen from above and the reef under water (lib/graphics/reefPlan.ts). Run: node tests/reef-plan.cjs
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),ts=require('typescript');const f=path.join(__dirname,'../lib/graphics/reefPlan.ts'),m={exports:{}};
new Function('exports','module',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:1,target:7}}).outputText)(m.exports,m);const {reefPlanAt:at,REEF_PLAN_GLSL:G}=m.exports;
// the shader's own text, run as JS at 4000 places, says the same as the function
const J=G.replace(/^vec4 w=/,'let w=').replace('float reef','let reef').replace(/vWaterXZ\.xyxy\*vec4/g,'mul(p,').replace(/vWaterXZ\.yxyx\*vec4/g,'mul(q,').replace(/w\.wzyx\*vec4/g,'mul([w[3],w[2],w[1],w[0]],').replace(/\(([-\d.,]+)\)/g,'[$1])').replace(/w=sin\(((?:mul\([^)]*\)\+?)+)\)/g,(_,a)=>'w=add('+a.replace(/\)\+/g,'),')+')').replace(/dot\(w\.xzw,vec3\[([^\]]*)\]\)\)/,'(w[0]*[$1][0]+w[2]*[$1][1]+w[3]*[$1][2])').replace(/w\.x/g,'w[0]').replace(/w\.y/g,'w[1]').replace(/abs\(/g,'Math.abs(');
const mul=(a,b)=>a.map((n,i)=>n*b[i]),add=(...a)=>[0,1,2,3].map(i=>Math.sin(a.reduce((s,k)=>s+k[i],0))),run=new Function('p','q','mul','add',J+'return reef;');let hit=0,n=0,plain=0;
for(let i=0;i<4000;i++){const x=(i*37.7)%1400-500,z=(i*91.3)%900-650,r=run([x,z,x,z],[z,x,z,x],mul,add);assert(Math.abs(r-at(x,z))<1e-9,J);n++;if(r>0)hit++;let bare=true;for(let k=0;k<8&&bare;k++)if(at(x+22*Math.cos(k*.785),z+22*Math.sin(k*.785))>0)bare=false;if(bare&&r<0)plain++;}
assert(hit/n>.15&&hit/n<.38,'share of reef '+hit/n);assert(plain/n>.25,'open sand, 20 m clear all round: '+plain/n);
// no pattern: moved by any step up to 300 m the plan never falls on itself
let worst=0;const P=[];for(let i=0;i<40;i++)for(let j=0;j<40;j++)P.push([i*9-180,j*9-560]);const base=P.map(q=>Math.max(0,at(...q))),e=base.reduce((s,a)=>s+a*a,0);
for(let dx=-300;dx<=300;dx+=20)for(let dz=-300;dz<=300;dz+=20){if(Math.hypot(dx,dz)<60)continue;let c=0,g=0;P.forEach((q,k)=>{const r=Math.max(0,at(q[0]+dx,q[1]+dz));c+=r*base[k];g+=r*r;});worst=Math.max(worst,c/Math.sqrt(e*g));}
assert(worst<.6,'repeats itself: '+worst.toFixed(2));console.log(`reef-plan: all ok (reef ${(hit/n*100).toFixed(0)} %, wide open sand ${(plain/n*100).toFixed(0)} %, likeness to itself at most ${worst.toFixed(2)})`);
