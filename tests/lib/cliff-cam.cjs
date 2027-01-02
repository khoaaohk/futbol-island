// A player standing (or moving) at a place on the raised ground, seen by the real director: shared by tests/cliff-camera.cjs.
const ONE=1/30;
exports.cliffCam=C=>{const {K,W,WI,G,SC,WC,hits,T}=C,ground=(feet,x,z)=>{C.WI.level(feet+1);return G(x,z);};
const hill={top:(x,z)=>{const t=x>-344?NaN:W.rock(x,z);return t===t?t:G(x,z);},belly:(x,z)=>x>-344?NaN:W.belly(x,z)};
 /** as camViews/index.ts armCtx builds it, without the boxes */
 const make=(o={})=>{const s={x:0,y:0,z:0,swim:false},rt=(x,z)=>x>-344?NaN:W.rockTop(x,z,s.y),none={query:()=>[]};
  const arm={walls:none,roofs:none,obs:none,crowns:none,ground:(x,z)=>{let y=ground(s.y,x,z);const t=rt(x,z);if(t>y)y=t;return Math.max(y,s.swim?C.WD.WATER_LEVEL:-50);},soil:(x,z)=>ground(s.y,x,z),brink:(x,z,y)=>{const t=rt(x,z);return t===t?y>t+1.2:x<-344;},floor:()=>s.y,...(o.ctx?o.ctx(s):{})};
  const cam=new T.PerspectiveCamera(40,o.phone===false?1.6:390/844,1,500),d=K.createDirector(()=>arm,{fast:true,ctl:'a2',one:true,pull:true,hill:o.old||process.env.CLIFF_OLD?undefined:hill}),sum=SC.createSummitCameraPull(),off={x:0,z:0},ride=o.ride;let n=0;WC.walkCameraOffset(cam.aspect,off);
  const m={cam,d,s,arm,frame(x,y,z,face,dt=ONE,v=[0,0],stick=null){s.x=x;s.y=y;s.z=z;s.swim=!!o.swim;
   // Town.tsx: the follow camera (walk, swim, ride), Summit's own rule, then the director
   const c={x:x+(ride?16:off.x),y:23+y+(ride?1:0),z:z+(ride?33:off.z)},gy=o.swim?Math.max(y,C.WD.WATER_LEVEL):y,f=sum.update(x,z,gy,c.x,c.y,c.z,dt);if(f<1){c.x=x+(c.x-x)*f;c.y=y+(c.y-y)*f;c.z=z+(c.z-z)*f;}c.y+=sum.lift;
   d.pre(cam);if(!n)cam.position.set(c.x,c.y,c.z);else{const k=1-Math.exp(-dt*(ride?20:4));cam.position.x+=(c.x-cam.position.x)*k;cam.position.y+=(c.y-cam.position.y)*k;cam.position.z+=(c.z-cam.position.z)*k;}
   cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.stickInput(stick?stick[0]:0,stick?stick[1]:0);
   d.post(cam,{dt,px:x,py:y,pz:z,face,vx:0,vz:0,jv:Math.hypot(v[0],v[1]),bits:0,reduced:false,phone:o.phone!==false,lowFar:150,camFar:300,ride:!!ride,lift:0,alt:0,swimY:o.swim?C.WD.WATER_LEVEL+.45:undefined});d.end(cam);if(!n)d.setView(o.view,true);n++;cam.updateMatrixWorld();return m;},
   /** is the player seen: nothing of the drawn ground between the lens (or the plane up to which nothing is drawn) and the chest and the head */
   sees(){const c=cam.position,one=d.debug().one,clip=o.view==='behind'&&one?one[6]:0;let bad=0;for(const h of o.swim?[.95,1.55]:[1,1.55]){const dx=c.x-s.x,dy=c.y-s.y-h,dz=c.z-s.z,l=Math.hypot(dx,dz)||1,cut=clip>0?Math.min(1,clip/l):1-Math.min(.9,cam.near/Math.hypot(dx,dy,dz));if(hits(s.x,s.y+h,s.z,s.x+dx*cut,s.y+h+dy*cut,s.z+dz*cut)<9)bad++;}return !bad;},
   frameOf(h=1.1){const p=new T.Vector3(s.x,s.y+h,s.z).project(cam);return p;}};return m;};
 return {make,ground,hill};};
