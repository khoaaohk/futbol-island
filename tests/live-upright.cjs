// A live match on an upright phone (Dec 29 2026, lib/town/liveJoinUp.ts): the goal we attack is at the top, the view never swings while we
// play, and I, the ball and (when Shoot is offered) the whole goal are in the picture. The real match engine, the page's own hands.
// node tests/live-upright.cjs
const assert=require('assert'),fs=require('fs'),path=require('path');const ROOT=path.join(__dirname,'..');process.env.WT=ROOT+'/';
const {run,load}=require('../scripts/easy-match-sim.cjs');
const U=load('lib/town/liveJoinUp.ts'),J=load('lib/town/liveJoinCamera.ts'),V=load('lib/town/venues.ts'),C=load('lib/town/liveControls.ts');
const R2D=180/Math.PI,FORMATS=['futsal','beach','7v7','9v9','11v11','stadium'];
const aim=i=>U.aimView(i,U.upright(i.w/i.h)),input=(fmt,team='gold',w=390,h=844)=>{const v=V.LIVE_VENUES.find(x=>x.id===fmt),yaw=V.liveWorldYaw(v,0,team==='gold'?-1:1);
 return aim(Object.assign(U.createUpInput(),{cx:v.x,cz:v.z,hw:v.width/2,hl:v.length/2,ground:v.elevation??0,ax:Math.sin(yaw),az:Math.cos(yaw),goalW:v.goalWidth,goalH:v.goalHeight,format:fmt,range:C.shotRangeU(fmt)/380*v.length,w,h,top:72,bottom:176}));};
const at=(i,r,s)=>[i.cx-i.az*r+i.ax*s,i.cz+i.ax*r+i.az*s];// across, along (toward the goal we attack)
const frame=()=>({ex:0,ey:0,ez:0,lx:0,ly:0,lz:0});
/** Pixels of a world point (and whether it is in front of the lens). */
function px(o,i,x,y,z){let fx=o.lx-o.ex,fy=o.ly-o.ey,fz=o.lz-o.ez;const l=Math.hypot(fx,fy,fz);fx/=l;fy/=l;fz/=l;const h=Math.hypot(fx,fz),rx=-fz/h,rz=fx/h,F=i.h/2/i.tanV;
 const dx=x-o.ex,dy=y-o.ey,dz=z-o.ez,d=dx*fx+dy*fy+dz*fz;return {x:i.w/2+(dx*rx+dz*rz)/d*F,y:i.h/2-(dx*-rz*fy+dy*h+dz*rx*fy)/d*F,d};}
const free=(p,i,e=.6)=>p.d>1&&p.x>=i.left-e&&p.x<=i.w-i.right+e&&p.y>=i.top-e&&p.y<=i.h-i.bottom+e;
const marks=[];let sd=5;const rnd=()=>{sd=(sd*1103515245+12345)%4294967296;return sd/4294967296;};

// ---- 1. up the screen is the way we attack, for both sides on every pitch, and it stays so ----
for(const fmt of FORMATS)for(const team of ['gold','blue']){const i=input(fmt,team),u=U.createUpView(),o=frame();let first=null;
 for(let k=0;k<400;k++){const t=k/30;[i.mx,i.mz]=at(i,Math.sin(t)*i.hw*.9,Math.cos(t*.7)*i.hl*.95);[i.bx,i.bz]=at(i,Math.cos(t*1.3)*i.hw*.8,Math.sin(t*.9)*i.hl*.9);i.by=i.ground+.2;u.step(i,1/30,false,o);
  const yaw=Math.atan2(o.lx-o.ex,o.lz-o.ez),pitch=Math.asin((o.ly-o.ey)/Math.hypot(o.lx-o.ex,o.ly-o.ey,o.lz-o.ez));first??=yaw;
  assert(Math.abs(Math.atan2(Math.sin(yaw-Math.atan2(i.ax,i.az)),Math.cos(yaw-Math.atan2(i.ax,i.az))))<1e-6,`${fmt} ${team}: straight up the pitch`);assert(Math.abs(pitch+U.UP.pitch)<1e-6,'one steepness');
  const me=px(o,i,i.mx,i.ground,i.mz),ahead=px(o,i,i.mx+i.ax*3,i.ground,i.mz+i.az*3);assert(ahead.y<me.y-10&&Math.abs(ahead.x-me.x)<30,'forward is up');}}

// ---- 2. at rest everything that has to be seen is in the free part: under the score, over the stick and the buttons ----
for(const fmt of FORMATS)for(const [w,h,bottom] of [[390,844,176],[375,667,172],[430,932,176],[360,640,172]]){const i=input(fmt,'gold',w,h);i.bottom=bottom;let goals=0,n=0;
 for(let k=0;k<260;k++){const u=U.createUpView(),o=frame();const mr=(rnd()*2-1)*(i.goalW/2+C.SHOT_SIDE_M)*.98,ms=i.hl-rnd()*i.range;const a=rnd()*6.283,b=rnd()*8;
  [i.mx,i.mz]=at(i,Math.max(-i.hw,Math.min(i.hw,mr)),ms);[i.bx,i.bz]=at(i,Math.max(-i.hw,Math.min(i.hw,mr+Math.cos(a)*b)),Math.min(i.hl,ms+Math.sin(a)*b));i.by=i.ground+.2;u.step(i,0,false,o);
  assert(free(px(o,i,i.mx,i.ground,i.mz),i)&&free(px(o,i,i.mx,i.ground+2.2,i.mz),i),`${fmt} ${w}: me, head to foot`);n++;
  let all=true;for(const side of [-1,1])for(const y of [0,i.goalH]){const [x,z]=at(i,side*i.goalW/2,i.hl);if(!free(px(o,i,x,i.ground+y,z),i))all=false;}if(all)goals++;}
 assert(goals/n>.97,`${fmt} ${w}x${h}: the whole goal in the free part when Shoot can come up (${goals}/${n})`);}

// ---- 2b. the mark lies inside the goal mouth (never on a post, the bar or the line), from every place Shoot can come up and on every screen, and it can be found ----
const T=require('three'),JL=load('lib/graphics/joinLook.ts');
for(const fmt of FORMATS)for(const team of ['gold','blue'])for(const [w,h] of [[390,844],[375,667],[844,390],[1440,900]]){const i=input(fmt,team,w,h),v=V.LIVE_VENUES.find(x=>x.id===fmt),spot=new Float32Array(3),mouth=new Float32Array(12),cam=new T.PerspectiveCamera(Math.atan(i.tanV)*2*R2D,w/h,.1,900);let small=1e9;
 for(let k=0;k<60;k++){const u=U.createUpView(),o=frame(),mr=(rnd()*2-1)*(i.goalW/2+C.SHOT_SIDE_M)*.98,ms=i.hl-2-rnd()*(i.range-2);[i.mx,i.mz]=at(i,Math.max(-i.hw,Math.min(i.hw,mr)),ms);[i.bx,i.bz]=[i.mx,i.mz];i.by=i.ground+.2;u.step(i,0,false,o);
  cam.position.set(o.ex,o.ey,o.ez);cam.lookAt(o.lx,o.ly,o.lz);cam.updateMatrixWorld();
  for(const side of [-1,1])for(const on of [false,true])for(const time of [.26,.8]){JL.markSpot(v,team==='gold',side,spot,mouth);const room=JL.markRoom(cam,spot,mouth),px=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse).z*-i.tanV/(h/2),low=8*px(...spot)/JL.MARK_R,r=JL.markSize(3,room,on,time,false,low)*JL.MARK_R,c=new T.Vector3().fromArray(spot),R=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),Y=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
   const q=[0,3,6,9].map(j=>{const p=new T.Vector3().fromArray(mouth,j).project(cam);return [p.x*w/2,p.y*h/2];});
   for(let a=0;a<12;a++){const p=c.clone().addScaledVector(R,Math.cos(a*Math.PI/6)*r).addScaledVector(Y,Math.sin(a*Math.PI/6)*r).project(cam),x=p.x*w/2,y=p.y*h/2;let sign=0;
    for(let e=0;e<4;e++){const [ax,ay]=q[e],[bx,by]=q[(e+1)%4],z=(bx-ax)*(y-ay)-(by-ay)*(x-ax);assert(z*(sign||z)>0||w>h&&r<=low*JL.MARK_R+1e-9,`${fmt} ${team} ${w}x${h}: the edge of the mark is inside the goal`);sign=Math.sign(z);}}
   const m=c.clone().project(cam),e=c.clone().addScaledVector(R,r).project(cam);small=Math.min(small,(e.x-m.x)*w);}}
 assert(small>15.9,`${fmt} ${team} ${w}x${h}: the mark is ${small.toFixed(0)} px across at least`);if(team==='gold')marks.push(`${fmt} ${w}: ${small.toFixed(0)}`);}

// ---- 2c. the pointer to a teammate who is off the picture: on the screen, off the thumbs, never on me or on my ball ----
for(const [w,h,bottom] of [[390,844,176],[375,667,172]]){const o={x:0,y:0,deg:0};let n=0;
 for(let mx=20;mx<=w-20;mx+=25)for(let my=80;my<=h-bottom;my+=25)for(let a=0;a<6.28;a+=.35)for(const r of [260,700,4000]){const tx=mx+Math.cos(a)*r,ty=my+Math.sin(a)*r;if(tx>-6&&tx<w+6&&ty>72&&ty<h-bottom)continue;n++;
  U.edgeSpot(o,w,h,h/2-100,h/2-bottom-86,h/2-bottom-20,tx/w*2-1,1-ty/h*2,mx/w*2-1,1-my/h*2,true);
  assert(o.x>=26&&o.x<=w-26&&o.y>=60&&o.y<=h-bottom-18,`on the screen, off the thumbs: ${o.x},${o.y} (me ${mx},${my}, he ${tx.toFixed(0)},${ty.toFixed(0)})`);
  assert(Math.hypot(o.x-mx,o.y-my)>=52,`not on me: ${o.x},${o.y} (me ${mx},${my}, he ${tx.toFixed(0)},${ty.toFixed(0)})`);}
 assert(n>500);}

// ---- 3. calm: a top speed, no jump when I become another player, and I stay in the picture ----
// 2d. The game has gone elsewhere: I am still near the goal we attack, the ball is 39 to 47 m away. It is in the picture, the goal need not be. A
// ball on its way to me brings the goal back (I can shoot at once).
for(const fmt of ['11v11','stadium','9v9'])for(const [w,h] of [[390,844],[375,667]]){let seen=0,n=0,goal=0,gn=0;for(let k=0;k<240;k++){const i=input(fmt,k&1?'gold':'blue',w,h),u=U.createUpView(),o=frame(),mr=(rnd()*2-1)*12,ms=i.hl-2-rnd()*(i.range-2),a=rnd()*6.283,d=39+rnd()*8,br=mr+Math.cos(a)*d,bs=ms-Math.abs(Math.sin(a))*d;
  if(Math.abs(br)>i.hw||Math.abs(br-mr)>21/* all that an upright picture is wide there at its farthest */||i.hl-bs<i.range+U.UP.soon)continue;[i.mx,i.mz]=at(i,mr,ms);[i.bx,i.bz]=at(i,br,bs);i.by=i.ground+.2;u.step(i,0,false,o);n++;seen+=free(px(o,i,i.bx,i.ground+.2,i.bz),i,12);
  i.nx=i.mx;i.nz=i.mz;for(let f=0;f<36;f++)u.step(i,1/30,false,o);gn++;goal+=[-1,1].every(s=>{const [x,z]=at(i,s*i.goalW/2,i.hl);return free(px(o,i,x,i.ground,z),i,2);});}
 assert(n>20&&seen===n,fmt+' '+w+': the ball is off the picture '+(n-seen)+' of '+n);assert(goal/gn>.85,fmt+' '+w+': the goal comes back '+goal+' of '+gn);}
for(const fmt of ['7v7','11v11']){const i=input(fmt),u=U.createUpView(),o=frame();let q=null,worst=0;let mr=0,ms=0;[i.bx,i.bz]=at(i,2,2);i.by=i.ground+.2;
 for(let k=0;k<900;k++){if(k%150===149){mr=(rnd()*2-1)*12;ms=(rnd()*2-1)*20;}else ms+=5/30*(k%300<150?1:-1);[i.mx,i.mz]=at(i,mr,ms);u.step(i,1/30,false,o);
  if(q)worst=Math.max(worst,Math.hypot(o.ex-q[0],o.ey-q[1],o.ez-q[2])*30/u.dist);q=[o.ex,o.ey,o.ez];
  if(k%150>45&&k%150<149)assert(free(px(o,i,i.mx,i.ground,i.mz),i,2),`${fmt}: I am in the picture ${k}`);}
 assert(worst<U.UP.top*1.4,`${fmt}: ${worst.toFixed(2)} of its distance a second`);}

// ---- 4. reduced motion: no glide, the picture is where it has to be at once ----
{const i=input('9v9'),u=U.createUpView(),o=frame(),z=frame();[i.mx,i.mz]=at(i,-10,-20);[i.bx,i.bz]=at(i,5,-10);u.step(i,1/30,true,o);[i.mx,i.mz]=at(i,12,20);[i.bx,i.bz]=at(i,3,26);u.step(i,1/30,true,o);u.step(i,1/30,true,o);
 const f=U.createUpView();f.step(i,0,true,z);assert(free(px(o,i,i.mx,i.ground,i.mz),i,2));}

// ---- 5. the stadium: near our own goal the sight passes over the end stand (its rows need 46 degrees to the goal line) ----
{const i=input('stadium'),u=U.createUpView(),o=frame();[i.mx,i.mz]=at(i,0,-i.hl+.5);[i.bx,i.bz]=at(i,3,-i.hl+6);i.by=i.ground+.2;for(let k=0;k<200;k++)u.step(i,1/30,false,o);
 const [gx,gz]=at(i,0,-i.hl),back=(o.ex-gx)*-i.ax+(o.ez-gz)*-i.az,up=o.ey-i.ground;assert(Math.atan2(up,back)*R2D>46,`over the stand: ${(Math.atan2(up,back)*R2D).toFixed(1)} degrees`);
 // the stand as it is built (metres behind the goal line -> its height): the ray to the goal line and to me stays above every step of it
 for(const [b,y] of [[7.5,.5],[14,4],[21.5,7],[27.5,7.5],[15.5,15.1],[31.5,25.2]])if(b<back)assert(up*b/back>y,`${b} m behind the line the sight is at ${(up*b/back).toFixed(1)} m, the stand at ${y}`);}

// ---- 6. the turn: from any lens to any lens the short way round, never over my head, ending exactly there ----
{const t=U.createUpTurn();for(const team of ['gold','blue'])for(const fmt of ['7v7','beach','stadium']){const i=input(fmt,team),u=U.createUpView(),to=frame(),o=frame();[i.mx,i.mz]=at(i,4,-6);[i.bx,i.bz]=at(i,2,2);u.step(i,0,false,to);
 const from={ex:i.mx+16,ey:i.ground+23,ez:i.mz+33};from.lx=from.ex-16;from.ly=from.ey-23;from.lz=from.ez-33;t.start(from,to,i.mx,i.ground+1,i.mz);let yaw=null,sum=0,top=0,fast=0;const y0=Math.atan2(-16,-33),y1=Math.atan2(i.ax,i.az),short=Math.abs(Math.atan2(Math.sin(y1-y0),Math.cos(y1-y0)));
 let n=0;while(t.on&&n++<200){t.step(1/60,to,i.mx,i.ground+1,i.mz,o);const y=Math.atan2(o.lx-o.ex,o.lz-o.ez);if(yaw!==null){const d=Math.abs(Math.atan2(Math.sin(y-yaw),Math.cos(y-yaw)));sum+=d;fast=Math.max(fast,d*60*R2D);}yaw=y;top=Math.max(top,o.ey-i.ground);}
 assert(n<=Math.ceil(U.UP.turn*60)+1,'at most a second and a half');assert(sum<short+.02,`${fmt} ${team}: the short way (${(sum*R2D).toFixed(0)} of ${(short*R2D).toFixed(0)})`);assert(top<Math.max(from.ey,to.ey)-i.ground+.5,'never over my head');assert(fast<200,`${fast.toFixed(0)} degrees a second`);
 assert(Math.hypot(o.ex-to.ex,o.ey-to.ey,o.ez-to.ez)<1e-6,'ends exactly there');}}

// ---- 7. the thumb: up is up the screen, and a push that is on when the view turns keeps its direction until it lets go ----
{const c=J.createJoinCamera(),delta=Math.PI;assert.strictEqual(c.control(1/60,0,1),0);c.grip(1);for(let k=0;k<60;k++)assert.strictEqual(c.control(1/60,delta,1),0,'the push goes on');c.control(1/60,delta,0);assert.strictEqual(c.control(1/60,delta,1),delta,'the next push: up is up the screen');
 const f=J.createJoinCamera();f.grip(0);assert.strictEqual(f.control(1/60,delta,1),delta,'a push that starts in the turn already goes where the finished picture shows it');}

// ---- 8. played: the real engine, the page's own hands, on every pitch ----
{const T20=Math.tan(20*Math.PI/180),t0=Date.now();for(const fmt of FORMATS)for(const sk of ['clumsy','decent']){let n=0,ball=0,me=0,shoot=0,goal=0,fast=0;const i=input(fmt);
 for(let s=1;s<=3;s++){let o=null,q=null;run(fmt,sk,['easy','up'],s,3,{screen:{w:390,h:844,tanV:T20,left:14,right:14,top:72,bottom:176},onView:l=>{o=l;},onTick(sim,id,v,t,inR){if(sim.restart||sim.goalHold>0){q=null;return;}n++;
  const W=(x,y)=>[V.liveWorldX(v,x,y),V.liveWorldZ(v,x,y)],p=sim.players[id],b=sim.ball,g=i.ground,inn=(x,y,z)=>{const k=px(o,i,x,y,z);return k.d>1&&k.x>=0&&k.x<=390&&k.y>=0&&k.y<=844;};
  const [mx,mz]=W(p.x,p.y),[bx,bz]=W(b.x,b.y);if(inn(mx,g,mz))me++;if(inn(bx,g+.2+b.height,bz))ball++;if(q)fast=Math.max(fast,Math.hypot(o.ex-q[0],o.ez-q[2])*30);q=[o.ex,o.ey,o.ez];
  if(inR&&(b.owner===id||!b.owner&&b.target===id)){shoot++;let all=true;for(const side of [-1,1])for(const y of [0,v.goalHeight]){const [x,z]=W(135+side*v.goalWidth/2/v.width*250,10);if(!inn(x,g+y,z))all=false;}if(all)goal++;}}});}
 const pc=(a,b)=>100*a/Math.max(1,b);const line=`${fmt} ${sk}: ball ${pc(ball,n).toFixed(1)} me ${pc(me,n).toFixed(1)} goal at Shoot ${pc(goal,shoot).toFixed(1)} (${(shoot/30).toFixed(0)} s) max ${fast.toFixed(0)} m/s`;console.log(line);
 assert(pc(ball,n)>=96,line);assert(pc(me,n)>=99,line);assert(pc(goal,shoot)>=94,line);assert(fast<62,line);}
 console.log('played in',((Date.now()-t0)/1000).toFixed(0),'s');}

// ---- 9. the page: one reused lens, only in an easy match on an upright screen; the old pictures stay for wide screens and ?match_easy=0 ----
{const rt=fs.readFileSync(path.join(ROOT,'lib/town/liveJoinRuntime.ts'),'utf8'),fn=rt.slice(rt.indexOf('function upView('),rt.indexOf('function fieldBall('));
 assert.match(fn,/const fv=play&&state\.phase==='joined'&&format\?/);assert.match(fn,/if\(!key&&!upKey&&!upTurn\.on\)return null;/,'nothing at all in every other view');
 assert(!/new T\.|\[\]|\{\}/.test(fn),'no allocation a frame');assert.match(rt,/narrow:\(upKey===1\|\|upKey===2\)&&camCtl\.angle==='broadcast'&&!games\.isPuppet\(f\)/,'friends: both phones pick the same receiver');
 for(const f of fs.readdirSync(path.join(ROOT,'lib/town')).filter(f=>f.endsWith('.ts')))if(f!=='liveJoinRuntime.ts'&&f!=='liveJoinUp.ts')assert(!/from '\.\/liveJoinUp'/.test(fs.readFileSync(path.join(ROOT,'lib/town',f),'utf8')),`${f}: the upright view loads with the match, not with the page`);}

// ---- 10. a wide screen: the island's own diagonal, the same picture for both sides, and the same promises ----
{const T20=Math.tan(20*Math.PI/180);for(const [w,h,near,left,right] of [[844,390,20,196,206],[1440,900,43.6,14,206]])for(const fmt of ['7v7','stadium'])for(const blue of [false,true]){let n=0,ball=0,me=0,shoot=0,goal=0,fast=0,yaw=null;
 for(let s=1;s<=2;s++){let o=null,q=null;run(fmt,'clumsy',['easy','up'],s,3,{blue,screen:{w,h,tanV:T20,left,right,top:66,bottom:14,near},onView:l=>{o=l;},onTick(sim,id,v,t,inR){if(sim.restart||sim.goalHold>0){q=null;return;}n++;
  const i={w,h,tanV:T20},flip=blue?-1:1,W=(x,y)=>[v.x+(V.liveWorldX(v,x,y)-v.x)*flip,v.z+(V.liveWorldZ(v,x,y)-v.z)*flip],p=sim.players[id],b=sim.ball,g=v.elevation??0,inn=(x,y,z)=>{const k=px(o,i,x,y,z);return k.d>1&&k.x>=0&&k.x<=w&&k.y>=0&&k.y<=h;};
  const y=Math.atan2(o.lx-o.ex,o.lz-o.ez);if(yaw!==null)assert(Math.abs(y-yaw)<1e-6,'never turns');yaw=y;
  const [mx,mz]=W(p.x,p.y),[bx,bz]=W(b.x,b.y);if(inn(mx,g,mz))me++;if(inn(bx,g+.2+b.height,bz))ball++;if(q)fast=Math.max(fast,Math.hypot(o.ex-q[0],o.ez-q[1])*30);q=[o.ex,o.ez];
  if(inR&&(b.owner===id||!b.owner&&b.target===id)){shoot++;let all=true;for(const side of [-1,1])for(const y of [0,v.goalHeight]){const [x,z]=W(135+side*v.goalWidth/2/v.width*250,10);if(!inn(x,g+y,z))all=false;}if(all)goal++;}}});}
 const v=V.LIVE_VENUES.find(x=>x.id===fmt),south=Math.cos(V.liveWorldYaw(v,0,-1))*(blue?-1:1)>.5,want=Math.atan2(16*(south?1:-1),33*(south?1:-1));assert(Math.abs(Math.atan2(Math.sin(yaw-want),Math.cos(yaw-want)))<1e-6,`${fmt} ${blue?'blue':'gold'}: the island's look, from the side the team attacks away from`);
 const pc=(a,b)=>100*a/Math.max(1,b),line=`${w}x${h} ${fmt} ${blue?'blue':'gold'}: ball ${pc(ball,n).toFixed(1)} me ${pc(me,n).toFixed(1)} goal at Shoot ${pc(goal,shoot).toFixed(1)} (${(shoot/30).toFixed(0)} s) max ${fast.toFixed(0)} m/s`;console.log(line);
 assert(pc(ball,n)>=95,line);assert(pc(me,n)>=99,line);assert(pc(goal,shoot)>=96,line);assert(fast<50,line);}}
console.log('live-upright ok');
