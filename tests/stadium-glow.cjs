#!/usr/bin/env node
// The stadium at night with ?shore=1 (lib/town/stadium2/faceNight.ts), on the bowl mount.ts really builds:
//  1. only marks change: the same meshes, places and colours as without the glow; without the new outside nothing is marked
//  2. it falls off upwards, the windows are the brightest, the gates brighter than the wall between them, the seams dark
//  3. near, middle and far form give the same light (the owner saw a jump with the distance)
//  4. one number: a match night is the same picture, brighter by it; the pools before the gates follow it
//  5. haze, floodlights and sea lights fit in the island's one draw and leave Nando's home its 24 places; nothing stands over the rooftop walk's lens; night only
//  6. the globe: half its light with the switch, its old text without
// usage: node tests/stadium-glow.cjs
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{make}=require('../scripts/stadface/load.cjs');
(async()=>{const r=await make('ball'),say=(...a)=>console.log('ok  ',...a),F=r.L('lib/town/stadium2/faceNight'),N=r.L('lib/graphics/nightLight'),L=r.L('lib/town/stadium2/layout'),P=L.s2Params(),B=P.baseY,outer=m=>m.meshes.find(x=>x.name==='stadium2-outer');
 // 1
 const plain=await make('ball',{dry:true});plain.L('lib/town/stadium2/faceGate').FACE.m={...plain.F,faceNight(){}};const p=plain.L('lib/town/stadium2/mount').mountStadium2({paintMaterial:new plain.T.MeshLambertMaterial(),platform:false,textures:[],materials:[],gateSign:null});
 assert.equal(p.meshes.length,r.meshes.length);r.meshes.forEach((m,i)=>{for(const k of ['position','normal','color'])assert(Buffer.from(m.geometry.attributes[k].array.buffer).equals(Buffer.from(p.meshes[i].geometry.attributes[k].array.buffer)),m.name+' '+k);});say('only the marks change: '+r.meshes.length+' meshes, places and colours the same');
 // 2
 const g=(c,x,h,z,ny=0,id='')=>F.faceGlow(c,x,h,z,ny,id)[0],mid=[-250,-157],gate=[-214,-146],S='#fbf8f1',D='#2c6f72';for(let h=10;h<26;h+=2)assert(g(S,...[mid[0],h,mid[1]])>=g(S,mid[0],h+2,mid[1]));assert(g(S,mid[0],10,mid[1])>3.5*g(S,mid[0],26.6,mid[1]));
 for(let h=0;h<8;h++)assert(g(D,mid[0],h,mid[1])>g(D,mid[0],h+1,mid[1]));assert(g(D,gate[0],2,gate[1])>1.4*g(D,mid[0],2,mid[1]),'stronger at the gates');
 for(const h of [14.3,22.3])for(let i=0;i<5;i++){const w=F.paneNight(h,i);assert(w[1]===2000&&w[0]>1.8*g(S,mid[0],h,mid[1])&&w[0]<=2.1);}say('falls off upwards, windows brightest, gates brighter');
 // 3: light x area of the skin and its windows, per form
 const m=outer(r),u=m.userData,pos=m.geometry.attributes.position.array,uv=m.geometry.attributes.uv.array,col=m.geometry.attributes.color.array,c=P.centre,sum=(a,b)=>{const t=[0,0,0];for(let v=a;v<b;v+=3){let w=0,h=0,lum=0;for(let e=v;e<v+3;e++){w+=Math.max(0,uv[e*2])/3;h+=(pos[e*3+1]-B)/3;lum+=col[e*3+1]/3;}const A=i=>[pos[i*3],pos[i*3+1],pos[i*3+2]],[q0,q1,q2]=[A(v),A(v+1),A(v+2)],e1=q1.map((x,i)=>x-q0[i]),e2=q2.map((x,i)=>x-q0[i]),n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],ar=Math.hypot(...n)/2;
   if(!(n[0]*(q0[0]-c.x)+n[2]*(q0[2]-c.z)>0)||Math.abs(n[1])>ar*1.2||h<9||h>27.4||L.inS2Bowl(q0[0],q0[2],-1.2))continue;t[w>.5?0:1]+=ar*w;t[2]+=ar*w;}return t;};
 const near=sum(u.s2From,u.s2All),mi=sum(u.s2Soft,u.s2Mid),far=sum(0,u.s2Near);for(const [n,f] of [['middle distance',mi],['far',far]])for(const k of [0,1,2])assert(Math.abs(f[k]/near[k]-1)<.14,`${n}: ${['windows','skin','all'][k]} ${near[k].toFixed(0)} -> ${f[k].toFixed(0)}`);say('the same light near, in the middle distance and far: '+[near,mi,far].map(t=>t.map(v=>v.toFixed(0)).join('/')).join('  '));
 // 4
 const MATCH=N.STADIUM_BRIGHT.match,one=F.faceGlow(S,mid[0],12,mid[1],0)[0],sky=F.roofGlows(),spill=N.doorLight([{x:-210,z:-50,ground:7,r:N.SQUARE_REACH,k:1}]);const q=await make('ball',{dry:true,window:{location:{search:'?shore=1&matchnight=1'},addEventListener(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null}}}),F2=q.L('lib/town/stadium2/faceNight'),N2=q.L('lib/graphics/nightLight');
 assert(Math.abs(F2.faceGlow(S,mid[0],12,mid[1],0)[0]/one-MATCH)<.05);assert(Math.abs(F2.roofGlows()[0].k/sky[0].k-MATCH)<1e-6);const more=N2.doorLight([{x:-210,z:-50,ground:7,r:N2.SQUARE_REACH,k:1}]);assert(more[1].k>spill[1].k&&more.every(s=>s.k<=.97));
 const near2=L.s2Gates();for(const q of near2)assert(N.DOOR_LIGHT.some(d=>Math.hypot(d.x-q.x,d.z-q.z)<6),'a pool before '+q.id);say('a match night is '+MATCH+' times the normal one; a pool before each of the '+near2.length+' gates');
 // 5
 const W=r.L('lib/town/shoreAll/lampWays');assert(sky.length<=W.SPARE-24,'places');assert.equal(sky.length,1+L.s2RoofMasts().length);assert(sky[0].from>=105&&sky[0].from>P.footprint.halfX);
 const e=W.glowMatrix(new r.T.Matrix4(),sky[0]).elements;assert(e[5]>14&&e[0]===sky[0].k&&e[2]===sky[0].from&&e[8]===sky[0].h&&e[10]===sky[0].w&&W.MARK<14);
 const me=new r.T.InstancedMesh(new r.T.PlaneGeometry(),new r.T.MeshBasicMaterial(),W.SPARE);me.boundingSphere=new r.T.Sphere(new r.T.Vector3(),5);W.spareWays(me,0);assert.equal(me.count,sky.length,'the bowl put them there itself');assert(me.boundingSphere.containsPoint(new r.T.Vector3(sky[0].x,sky[0].y,sky[0].z)));r.mount.dispose();assert.equal(me.count,0);say(`${sky.length} lights in the air, none on the sea, 0 draws, they go with the stadium`);
 // 6
 const t=fs.readFileSync(path.join(__dirname,'../lib/town/stadium2/globe/globe.ts'),'utf8');assert(/nightLightOn\(\)\?s\.replace/.test(t)&&(t.match(/1\.\+\.5\*uNight/g)||[]).length>=2&&t.includes('min(boost,1.5)'));say('the globe is calmer only with the switch');
 console.log('stadium-glow ok');})().catch(e=>{console.error(e);process.exit(1);});
