// The Matchday Ferry's deck reaches the nose and looks up everywhere (owner, Dec 31 2026: "the boat here has a gap too"): from straight above,
// every point inside the outline meets a face that looks up at the deck's height or higher.
// Run: node tests/ferry-deck-closed.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),res=Module._resolveFilename;
Module._resolveFilename=function(id,...r){return res.call(this,id.startsWith('@/')?path.join(base,id.slice(2)):id,...r);};
for(const x of ['.ts','.tsx'])Module._extensions[x]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const F=require(path.join(base,'lib/town/ferryModel.ts')),S=F.FERRY_SHAPE;
// the outline as it is drawn: straight from station to station at the nose (ferryModel.ts STATIONS), the curve itself behind it
const nose=[...Array(9)].map((_,i)=>S.noseZ+(S.bowFrom-S.noseZ)*(1-Math.pow(1-i/8,1.7)));
const half=z=>{for(let i=0;i<8;i++)if(z>=nose[i]&&z<nose[i+1]){const t=(z-nose[i])/(nose[i+1]-nose[i]);return F.ferryHalfBeam(nose[i])*(1-t)+F.ferryHalfBeam(nose[i+1])*t;}return F.ferryHalfBeam(z);};
for(const soft of [false,true]){
 const g=F.buildFerryGeometry(soft),geo=g.attributes?g:g.geometry??Object.values(g).find(v=>v&&v.attributes),p=geo.attributes.position,ix=geo.index,n=ix?ix.count:p.count,at=i=>{const k=ix?ix.getX(i):i;return [p.getX(k),p.getY(k),p.getZ(k)];};
 const up=[];for(let i=0;i<n;i+=3){const a=at(i),b=at(i+1),c=at(i+2),ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);if(ny>1e-9)up.push([a,b,c,ny]);}
 // the bulwark round the foredeck: seen from the sea on either side, every piece's outer face looks out (one panel at the nose was wound by chance: a notch down to the deck)
 {const miss=[];for(const s of [-1,1])for(const z of nose.flatMap((q,i)=>i<8?[.1,.5,.9].map(k=>q+(nose[i+1]-q)*k):[]))if(z<-8.45)for(const y of [.1,.25]){const Y=S.deckY+y;let see=false;
  for(let i=0;i<n;i+=3){const a=at(i),b=at(i+1),c=at(i+2),nx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]);if(s*nx<1e-9)continue;const u=((b[1]-Y)*(c[2]-z)-(b[2]-z)*(c[1]-Y))/nx,v=((c[1]-Y)*(a[2]-z)-(c[2]-z)*(a[1]-Y))/nx,w=1-u-v;if(u<-1e-6||v<-1e-6||w<-1e-6)continue;if(Math.abs(u*a[0]+v*b[0]+w*c[0]-s*half(z))<.07)see=true;}
  if(!see)miss.push([s,+z.toFixed(2),y]);}console.log(soft?'soft':'plain','bulwark missing',miss.length);if(miss.length)process.exitCode=1,console.log(miss.slice(0,6));}
 let asked=0;const open=[];
 for(let z=S.noseZ+.15;z<S.transomZ-.1;z+=.2)for(let x=-4.1;x<=4.1;x+=.2){if(Math.abs(x)>half(z)*.95)continue;asked++;let top=-9;
  for(const [a,b,c,ny] of up){const u=((b[2]-z)*(c[0]-x)-(b[0]-x)*(c[2]-z))/ny,v=((c[2]-z)*(a[0]-x)-(c[0]-x)*(a[2]-z))/ny,w=1-u-v;if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6)top=Math.max(top,u*a[1]+v*b[1]+w*c[1]);}
  if(top<S.deckY-.02)open.push([+x.toFixed(1),+z.toFixed(2)]);}
 console.log(soft?'soft':'plain','points',asked,'open',open.length,open.slice(0,4));assert.equal(open.length,0,'the deck is open at '+JSON.stringify(open.slice(0,6)));
}
assert.notEqual(process.exitCode,1,'a piece of the bulwark is missing');console.log('ok   the ferry deck and its bulwark are closed from nose to stern');
