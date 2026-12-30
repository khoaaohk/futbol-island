// Pack v4 against the chunks it was written from (Dec 29 2026, lane SLIM), both read by the page's own decoders: the bake (bake-island-stable.cjs) asks
// for every pack it writes and stops on a difference; tests/pack-v4.cjs uses it too. Places, triangles, remap, bounds, meta and every other list: the
// same bits. Picture coordinates: within 2^-14. Normals: within one step of the phone's 8 bits (2 degrees as floats). Colours: within .3 of 255.
const {loadTs,loadDecoder}=require('./pack-decoder.cjs');
let L=null,S=null;
const bits=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength),same=(a,b)=>bits(a).equals(bits(b)),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
const s8=v=>255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055);
/** v3 / v4: the two packs before gzip (Buffers). -> {wrong:[first differences], normals:[same, one step, more], deg, colour, uv}. */
function compareV4(v3,v4,id=''){
 if(!L){L=loadDecoder();S=loadTs('lib/town/islandPackSmall.ts',{'./islandPacks':L});}
 const out={wrong:[],normals:[0,0,0],deg:0,colour:0,uv:0};const bad=(k,s)=>{if(out.wrong.length<12)out.wrong.push(`${id} ${k}: ${s}`);};
 for(const phone of [true,false]){L.packWeld.on=phone;L.packWeld.v=phone?S.decodeSmall:undefined;const A=L.decodePack(ab(v3),id),B=L.decodePack(ab(v4),id);if(A.length!==B.length)bad('','chunks');
  A.forEach((a,k)=>{const b=B[k];if(!b)return;if(a.key!==b.key||a.count!==b.count)bad(a.key,'key / count');
   if(JSON.stringify([a.box,a.sphere,a.drawRange,a.groups,a.meta])!==JSON.stringify([b.box,b.sphere,b.drawRange,b.groups,b.meta]))bad(a.key,'bounds / draw / meta');
   if(!!a.w!==!!b.w||(a.w&&!same(a.w,b.w)))bad(a.key,'remap');if(!!a.index!==!!b.index||(a.index&&(a.index.type!==b.index.type||!same(a.index.array,b.index.array))))bad(a.key,'index');
   if(Object.keys(a.attributes).sort().join()!==Object.keys(b.attributes).sort().join()){bad(a.key,'attributes');return;}
   for(const q in a.attributes){const x=a.attributes[q],y=b.attributes[q],X=x.array,Y=y.array;
    if(x.type!==y.type||x.itemSize!==y.itemSize||x.normalized!==y.normalized||x.step!==y.step||X.length!==Y.length){bad(a.key,q+' form');continue;}if(same(X,Y))continue;
    if(q==='normal'&&x.type==='i8')for(let v=0;v<X.length;v+=4){const e=Math.max(Math.abs(X[v]-Y[v]),Math.abs(X[v+1]-Y[v+1]),Math.abs(X[v+2]-Y[v+2]));out.normals[Math.min(2,e)]++;if(e>1)bad(a.key,'normal off by '+e);}
    else if(q==='normal'&&x.type==='f32')for(let v=0;v<X.length;v+=3){const d=(X[v]*Y[v]+X[v+1]*Y[v+1]+X[v+2]*Y[v+2])/Math.hypot(Y[v],Y[v+1],Y[v+2])/Math.hypot(X[v],X[v+1],X[v+2]),g=Math.acos(Math.min(1,d))*180/Math.PI;if(g>out.deg)out.deg=g;if(!(g<=2))bad(a.key,'normal '+g+' deg');}
    else if(q==='color'&&(x.type==='f16'||x.type==='f32'))for(let v=0;v<X.length;v++){if(x.step&&v%4===3)continue;const f=x.type==='f16'?S.ofHalf(X[v]):X[v],g=y.type==='f16'?S.ofHalf(Y[v]):Y[v],e=Math.abs(s8(f)-s8(g));if(e>out.colour)out.colour=e;if(!(e<=.3))bad(a.key,'colour '+e);}
    else if(/^uv/.test(q)&&x.type==='f32')for(let v=0;v<X.length;v++){const e=Math.abs(X[v]-Y[v]);if(e>out.uv)out.uv=e;if(!(e<=2**-14))bad(a.key,q+' '+e);}
    else bad(a.key,q+' differs');}});}
 return out;
}
module.exports={compareV4};
