#!/usr/bin/env node
// round3-finish2 (Dec 13 2026): the big screens are never half drawn. The R4 occlusion rule (occlude.ts s2ScreenHides, mount.ts scrStep)
// may hide the north screen ONLY for a player standing on the rooftop / rim right by it with the camera on its other side (F-02), or a
// camera inside the frame; it hides the frame, the back logo, the picture and the score plane TOGETHER (never a floating MLS GO logo).
//   node tests/stadium2-screen-rule.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const m=f=>load(path.join(base,f)),OCC=m('lib/town/stadium2/occlude.ts'),L=m('lib/town/stadium2/layout.ts'),SL=m('lib/town/stadium2Land.ts');
const P=L.s2Params(),C=P.centre,B=P.baseY,SC=SL.s2Screen(B),ROOF=B+P.outer.top,rimY=ROOF-1.5;
/* the same box mount.ts builds (north screen: frame + legs) and its mirror for the south screen */
const box=sg=>({x:C.x,z:C.z+sg*SC.z,w:SC.w+2,d:1.2,y0:ROOF,y1:SC.y+SC.h/2+.6});const NB=box(-1),SB=box(1);
/* what mount.ts shows for one screen given the rule's answer: the four parts share ONE flag */
const parts=hidden=>({frame:!hidden,backLogo:!hidden,picture:!hidden,score:!hidden});
/* a follow camera 9 m behind and 4.5 m over a player at (px,py,pz) facing (fx,fz) */
const cam=(px,py,pz,fx,fz)=>{const n=Math.hypot(fx,fz)||1;return [px-9*fx/n,py+4.5,pz-9*fz/n];};
const outside=[];for(let k=0;k<12;k++){const a=k*Math.PI/6,r=k%3===0?150:k%3===1?110:230,h=k%3===0?60:k%3===1?2:B+.2;/* air / plaza / town + perimeter */
 const px=C.x+r*Math.cos(a),pz=C.z+r*Math.sin(a);outside.push([`out${k} r${r} y${h}`,px,h,pz,...cam(px,h,pz,C.x-px,C.z-pz)]);}
/* the north air right over the screen's back (the round-3 blocker view), a flier crossing the screen, the globe + train side */
outside.push(['north air over the back',C.x-25,ROOF+30,C.z-150,C.x-25,ROOF+34,C.z-160],['flier crossing the north screen (camera behind, north)',C.x,ROOF+12,C.z-70,C.x,ROOF+16.5,C.z-95],
 ['flier just past the screen at rim height + 6',C.x,ROOF+6,C.z-78,C.x,ROOF+10.5,C.z-92],['north plaza looking up',C.x,B+.2,C.z-140,C.x,B+4.7,C.z-149]);
const roof=[/* F-02: on the north rooftop behind the screen, camera over the bowl looking back at the player: hidden */['F-02 north rooftop, camera over the bowl',C.x-5,ROOF,C.z-90,C.x+12,ROOF+23,C.z-60,true],
 ['north rooftop, camera outside (north)',C.x-5,ROOF,C.z-92,C.x-5,ROOF+4.5,C.z-101,false],
 ['north rooftop far east end, camera over the bowl',C.x+60,ROOF,C.z-90,C.x+60,ROOF+4.5,C.z-81,false],
 ['camera inside the frame box (player on the rim under it)',C.x-5,ROOF-2.3,C.z-79,C.x-5,ROOF+4.7,C.z-83,true]];
ok('from 16 outside camera positions (air, plaza, town, perimeter, over the back, fliers) both screens are whole',()=>{
 for(const [n,px,py,pz,cx,cy,cz] of outside)for(const [b,id] of [[NB,'N'],[SB,'S']]){const h=OCC.s2ScreenHides(px,py,pz,cx,cy,cz,b,rimY),v=parts(h);
  assert.ok(v.frame&&v.backLogo&&v.picture&&v.score,`${id} screen hidden at ${n}`);}});
ok('4 rooftop positions: the rule acts only for F-02 / a camera inside the frame, and frame + back logo + planes always agree',()=>{
 for(const [n,px,py,pz,cx,cy,cz,want] of roof){const h=OCC.s2ScreenHides(px,py,pz,cx,cy,cz,NB,rimY);assert.equal(h,want,n);const v=parts(h);assert.ok(v.frame===v.backLogo&&v.frame===v.picture&&v.frame===v.score,n);}});
ok('a flying player (feet more than '+OCC.S2_SCREEN_RULE.stand+' m over the rim) never trips the rule, even straight through the frame line',()=>{
 for(let y=rimY+OCC.S2_SCREEN_RULE.stand+.1;y<rimY+40;y+=2)assert.equal(OCC.s2ScreenHides(C.x,y,C.z-90,C.x,y+4.5,C.z-60,NB,rimY),false,'y '+y.toFixed(1));});
ok('mount.ts hides the frame chunk, the picture + score twins AND the north back-logo quad in ONE branch, looked up on every switch',()=>{
 const s=fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8'),i=s.indexOf('const scrStep='),body=s.slice(i,s.indexOf('const occStep=',i));
 assert.ok(body.includes('s2ScreenHides('),'scrStep asks s2ScreenHides');assert.ok(/if\(on\)\{for\(const m of scrMeshes\(\)\)\{[^}]*m\.visible=false;\}[^;]*setDrawRange\(0,6\)/.test(body),'hide branch: meshes + logo quad');
 assert.ok(/setDrawRange\(0,Infinity\)/.test(body),'restore branch shows the logo quad again');
 const sm=s.slice(s.indexOf('const scrMeshes='),i);assert.ok(/scrList\.slice\(\)/.test(sm)&&/S2_SCREEN_N_NAMES\.includes/.test(sm)&&/S2_BACK_LOGOS/.test(sm),'twins + logo found on every call (not cached)');
 const pl=fs.readFileSync(path.join(base,'lib/town/stadium2/pitchLogo.ts'),'utf8');assert.ok(pl.includes("'stadium2-screen-back-logos'"),'logo mesh name');
 const PTS=m('lib/town/stadium2/parts.ts').s2ScreenBacks();assert.ok(PTS[0].z>C.z&&PTS[1].z<C.z,'quad 0 = south back, quad 1 = north back (drawRange 0..6 keeps the south)');});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('all ok');
