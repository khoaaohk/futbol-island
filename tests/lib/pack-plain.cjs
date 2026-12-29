// A pack of today (header v3: an attribute stores each different value once, `q.r`) written back in the form of before (v2: one value per stored
// vertex), so that a decoder from before Dec 29 2026 can be the judge of what today's decoder makes of it. Whole numbers only: the values are copied
// from stream to stream with the Node codec, nothing is rounded a second time. Every other section stays where it is, the new ones go to the end.
const C=require('../../scripts/island-pack-codec.cjs');
module.exports=function plainPack(buf){
 const u8=new Uint8Array(buf.buffer,buf.byteOffset,buf.length),dv=new DataView(u8.buffer,u8.byteOffset,u8.length),jl=dv.getUint32(4,true),head=JSON.parse(Buffer.from(u8.subarray(8,8+jl)).toString('utf8')),start=8+jl;if(head.v!==3)return buf;
 const more=[];let off=u8.length-start,own=0;
 for(const c of head.chunks)for(const a of Object.values(c.a)){const r=a.q&&a.q.r;if(!r)continue;own++;
  const nc=a.q.k==='o'?2:a.s,n=a.l/a.s,items=Array.from({length:nc},()=>new Float64Array(r.u)),out=Array.from({length:nc},()=>new Float64Array(n));let next=0;
  C.unpackStreams(u8,start+a.o,nc,r.u,true,(k,i,v)=>{items[k][i]=v;});
  C.unpackStreams(u8,start+r.o,1,n,false,(_k,i,d)=>{for(let k=0;k<nc;k++)out[k][i]=d===0?items[k][next]:out[k][i-d];if(d===0)next++;});
  if(next!==r.u)throw new Error(c.key+': '+next+' items used, '+r.u+' stored');
  const {bytes,x}=C.packStreams(out,n),pad=(4-off%4)%4;if(pad){more.push(Buffer.alloc(pad));off+=pad;}a.o=off;a.q={...a.q,x};delete a.q.r;more.push(bytes);off+=bytes.length;}
 head.v=2;let json=Buffer.from(JSON.stringify(head),'utf8');if(json.length%4)json=Buffer.concat([json,Buffer.alloc(4-json.length%4,0x20)]);const pre=Buffer.alloc(8);pre.writeUInt32LE(dv.getUint32(0,true),0);pre.writeUInt32LE(json.length,4);
 plainPack.own=(plainPack.own||0)+own;return Buffer.concat([pre,json,Buffer.from(u8.subarray(start)),...more]);};
