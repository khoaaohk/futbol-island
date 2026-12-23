#!/usr/bin/env node
// The new stadium's shadow outside (owner Dec 22 2026: a lone dark rectangle on the lawn, "I don't think this shadow is accurate"):
// lib/town/stadium2/castShade.ts is a thin sheet that exists only for the sun. Held against the REAL bowl's triangles:
//  1 cheap (under 200 triangles, one mesh), never on screen, on only while the shadow map is drawn
//  2 outside, the ground is in the shade exactly where the bowl hides the sun (all three times of day share one sun direction)
//  3 no line of light at the wall's foot; 4 no surface inside the bowl gets a shadow it should not have; 5 the big screen's shadow lies inside
// usage: node tests/stadium2-shade.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
const box={console,Math,performance,setTimeout,clearTimeout,URLSearchParams,Float32Array,Uint16Array,Uint32Array,Int32Array,Uint8Array,Int8Array,Int16Array,Array,Object,Map,Set,WeakMap,Promise,Error,JSON,Number,String,Symbol};
function load(file){for(const c of [file,file+'.ts',file+'.tsx',path.join(file,'index.ts')])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{...box,module:m,exports:m.exports,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
const T=require(require.resolve('three',{paths:[base]})),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const {s2CastShade}=load(path.join(base,'lib/town/stadium2/castShade.ts')),SO=load(path.join(base,'lib/graphics/shadowOnly.ts')),{SUN_OFFSET}=load(path.join(base,'lib/graphics/islandShadows.ts')),LY=load(path.join(base,'lib/town/stadium2/layout.ts')),M=load(path.join(base,'lib/town/stadium2/mount.ts'));
const P=LY.s2Params(),C=P.centre;
// ---- all rays run to the sun: triangles are binned on the plane across it
const S=new T.Vector3(...SUN_OFFSET).normalize(),R=new T.Vector3(0,1,0).cross(S).normalize(),U=S.clone().cross(R),CELL=2;
function blockers(list){const bins=new Map(),tris=[];const v=new T.Vector3();
 for(const F of list)for(let k=0;k+8<F.length;k+=9){const t=[];for(let j=0;j<3;j++){v.set(F[k+j*3],F[k+j*3+1],F[k+j*3+2]);t.push(v.dot(R),v.dot(U),v.dot(S));}
  const id=tris.push(t)-1,x0=Math.floor(Math.min(t[0],t[3],t[6])/CELL),x1=Math.floor(Math.max(t[0],t[3],t[6])/CELL),y0=Math.floor(Math.min(t[1],t[4],t[7])/CELL),y1=Math.floor(Math.max(t[1],t[4],t[7])/CELL);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const q=x*100003+y;(bins.get(q)||bins.set(q,[]).get(q)).push(id);}}
 return (x,y,z,eps=.03)=>{v.set(x,y,z);const a=v.dot(R),b=v.dot(U),s=v.dot(S);for(const id of bins.get(Math.floor(a/CELL)*100003+Math.floor(b/CELL))||[]){const t=tris[id],d=(t[4]-t[7])*(t[0]-t[6])+(t[6]-t[3])*(t[1]-t[7]);if(Math.abs(d)<1e-9)continue;
  const l1=((t[4]-t[7])*(a-t[6])+(t[6]-t[3])*(b-t[7]))/d,l2=((t[7]-t[1])*(a-t[6])+(t[0]-t[6])*(b-t[7]))/d;if(l1<0||l2<0||l1+l2>1)continue;if(l1*t[2]+l2*t[5]+(1-l1-l2)*t[8]>s+eps)return true;}return false;};}
const soup=g=>{const q=g.index?g.toNonIndexed():g;return q.getAttribute('position').array;};
const paint=new T.MeshStandardMaterial(),shade=s2CastShade(paint),sheet=soup(shade.geometry),bowl=M.mountStadium2({paintMaterial:new T.MeshStandardMaterial(),platform:false}),real=bowl.meshes.map(m=>soup(m.geometry));
const byShade=blockers([sheet]),byBowl=blockers(real);
/** distance outside the outer wall's outline (negative inside) */
const outline=[];for(const q of ['ne','se','sw','nw'].map(id=>LY.s2Corners().find(c=>c.id===id))){const [wE,wN]=LY.cornerWallD(q),n=P.corner.facets.length-1,ring=[];for(let k=0;k<=n;k++)ring.push(LY.cornerXZ(q,k/n,wE,wN));outline.push(...(q.id==='ne'||q.id==='sw'?ring.reverse():ring));}
const wallDist=(x,z)=>{let inside=false,d=1e9;for(let i=0,j=outline.length-1;i<outline.length;j=i++){const a=outline[i],b=outline[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;const vx=b.x-a.x,vz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*vx+(z-a.z)*vz)/(vx*vx+vz*vz)));d=Math.min(d,Math.hypot(x-a.x-vx*t,z-a.z-vz*t));}return inside?-d:d;};
let failed=0;const ok=(n,f)=>{try{const r=f();console.log('ok   '+n+(r?' — '+r:''));}catch(e){failed++;console.log('FAIL '+n+' — '+(e.message||e).split('\n')[0]);}};
ok('1 cheap, never on screen, on only in the shadow pass',()=>{
 const n=sheet.length/9;assert.ok(n>40&&n<200,n+' triangles');assert.equal(shade.visible,false);assert.equal(shade.castShadow,true);assert.ok(shade.material===paint&&paint.side===T.FrontSide&&paint.shadowSide===null,'the bowl\'s own front side paint: no new material, back faces into the shadow map');assert.ok(shade.userData.ownDraw&&shade.userData.skipRoofObstacle);
 const off=SO.addShadowOnly(shade);SO.shadowOnlyPass(true);assert.equal(shade.visible,true);SO.shadowOnlyPass(false);assert.equal(shade.visible,false);off();SO.shadowOnlyPass(true);assert.equal(shade.visible,false,'taken out again');
 const town=read('components/Town.tsx');assert.match(town,/shadowOnlyPass\(true\)[^;]*;try\{shadowRender\.call\([^}]*\}finally\{[^}]*shadowOnlyPass\(false\)/,'Town switches it on for the shadow map and always off again');
 assert.match(read('lib/town/stadium2/mount.ts'),/s2CastShade\(paint\);town\.add\(shade\);addShadowOnly\(shade\)/);assert.ok(bowl.meshes.every(m=>!m.castShadow),'the bowl itself still casts nothing');return n+' triangles';});
ok('2 the ground outside is in the shade exactly where the building hides the sun',()=>{
 let shaded=0,wrong=0,all=0;const bad=[];for(let x=C.x-P.sides[0].wall-60;x<C.x+150;x+=1.5)for(let z=C.z-150;z<C.z+150;z+=1.5){const d=wallDist(x,z);if(d<.6||d>60)continue;all++;const a=byShade(x,P.baseY+.02,z),b=byBowl(x,P.baseY+.02,z);if(b)shaded++;
  if(a!==b){/* at an edge the two may differ by a coping's width */let edge=false;for(const [i,j] of [[1.2,0],[-1.2,0],[0,1.2],[0,-1.2]])if(byBowl(x+i,P.baseY+.02,z+j)!==b)edge=true;if(!edge){wrong++;if(bad.length<6)bad.push([x.toFixed(0),z.toFixed(0),d.toFixed(1),a?'sheet':'bowl'].join(' '));}}}
 assert.ok(shaded>2500,'shaded points '+shaded);assert.ok(wrong<=shaded*.004,`${wrong} of ${all} points differ (shaded ${shaded}): ${bad.join(' | ')}`);return `${shaded} shaded of ${all} points, ${wrong} differ`;});
ok('3 no line of light at the foot of the shaded walls',()=>{let n=0;const bad=[];for(let i=0,j=outline.length-1;i<outline.length;j=i++){const a=outline[j],b=outline[i],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<.5)continue;let nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l;if(nx*((a.x+b.x)/2-C.x)+nz*((a.z+b.z)/2-C.z)<0){nx=-nx;nz=-nz;}
  const lee=-(nx*S.x+nz*S.z);if(lee<.02)continue;if(process.env.VERBOSE)console.log('     wall',a.x.toFixed(0),a.z.toFixed(0),'->',b.x.toFixed(0),b.z.toFixed(0),'lee',lee.toFixed(2),'its shade is',(27.2*lee/S.y).toFixed(1)+' m wide');for(let t=.5;t<l-.5;t+=.5)for(const d of [.02,.1,.25,.5]){const hit=t+d*((b.x-a.x)/l*S.x+(b.z-a.z)/l*S.z)/lee;if(hit<.4||hit>l-.4)continue;/* the sun passes this wall's end (or its last 40 cm: the building's edge) */n++;const x=a.x+(b.x-a.x)*t/l+nx*d,z=a.z+(b.z-a.z)*t/l+nz*d;if(!byShade(x,P.baseY,z))bad.push(x.toFixed(1)+','+z.toFixed(1)+' '+d);}}
 assert.ok(n>1200,'points '+n);assert.equal(bad.length,0,bad.length+' lit points at the foot: '+bad.slice(0,5).join(' | '));return n+' points';});
ok('4 nothing inside the bowl gets darker',()=>{let n=0;const bad=[];for(const F of real)for(let k=0;k+8<F.length;k+=9){const ax=F[k+3]-F[k],ay=F[k+4]-F[k+1],az=F[k+5]-F[k+2],bx=F[k+6]-F[k],by=F[k+7]-F[k+1],bz=F[k+8]-F[k+2],nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,l=Math.hypot(nx,ny,nz);if(l<.02)continue;const f=(nx*S.x+ny*S.y+nz*S.z)/l;if(f<.05)continue;/* turned away from the sun: unlit anyway */
  for(const [u,v] of [[1/3,1/3],[.1,.1],[.8,.1],[.1,.8]]){const x=F[k]+ax*u+bx*v+nx/l*.03,y=F[k+1]+ay*u+by*v+ny/l*.03,z=F[k+2]+az*u+bz*v+nz/l*.03;if(wallDist(x,z)>-.36)continue;n++;if(byShade(x,y,z)&&!byBowl(x,y,z))bad.push([x,y,z].map(v=>v.toFixed(1)).join(','));}}
 for(let x=-36;x<=36;x+=3)for(let z=-56;z<=56;z+=3){n++;if(byShade(C.x+x,P.baseY+.05,C.z+z))bad.push('pitch '+x+','+z);}
 assert.ok(n>5000,'points '+n);assert.equal(bad.length,0,bad.length+' points: '+bad.slice(0,5).join(' | '));return n+' lit points inside, none shaded';});
ok("5 the north screen's shadow lies inside the building's",()=>{const src=read('lib/town/stadiumWorld.ts');assert.match(src,/SCREEN_FRAME\.w,SCREEN_FRAME\.h,SCREEN_FRAME\.depth,'#1d2b33',S\.x,SCREEN\.y,zn/);
 const PK=load(path.join(base,'lib/town/westParkLayout.ts')),SC=PK.STADIUM_SCREEN||PK.SCREEN,FR=PK.SCREEN_FRAME;const w=FR?FR.w:28,h=FR?FR.h:16.19,cy=SC?SC.y:39.72,z0=C.z-(SC?SC.z:83);
 let n=0,out=0;for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){const x=C.x+w*(i/20-.5),y=cy+h*(j/20-.5),t=(y-P.baseY-.02)/S.y,gx=x-S.x*t,gz=z0-S.z*t;if(wallDist(gx,gz)<.3)continue;n++;if(!byShade(gx,P.baseY+.02,gz))out++;}
 assert.ok(n>20,'its shadow reaches the ground outside at '+n+' points');assert.equal(out,0,out+' of '+n+' points stick out');return n+' points';});
if(failed){console.log('stadium2-shade: '+failed+' FAILED');process.exit(1);}console.log('stadium2-shade: ok');
