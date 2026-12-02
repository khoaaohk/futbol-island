// Minimal lossless PNG (RGBA8, filter 0/Paeth-free: filter type 1 "Sub" per row) encode + decode for tex-bake. Deterministic: fixed zlib level.
const zlib=require('node:zlib');
const CRC=(()=>{const t=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c;}return t;})();
const crc=b=>{let c=-1;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return (c^-1)>>>0;};
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type,'latin1'),data]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([len,td,c]);}
function encodePNG(w,h,rgba){const stride=w*4,raw=Buffer.alloc((stride+1)*h);
 for(let y=0;y<h;y++){const o=y*(stride+1),s=y*stride;raw[o]=1;for(let x=0;x<stride;x++)raw[o+1+x]=(rgba[s+x]-(x>=4?rgba[s+x-4]:0))&255;}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=6;ihdr[10]=0;ihdr[11]=0;ihdr[12]=0;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9,memLevel:9})),chunk('IEND',Buffer.alloc(0))]);}
function decodePNG(buf){let p=8,w=0,h=0,bd=0,ct=0;const idat=[];while(p<buf.length){const len=buf.readUInt32BE(p),type=buf.toString('latin1',p+4,p+8),d=buf.subarray(p+8,p+8+len);p+=12+len;
  if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);bd=d[8];ct=d[9];if(d[12])throw new Error('interlaced png');}else if(type==='IDAT')idat.push(d);else if(type==='IEND')break;}
 const ch={6:4,2:3,0:1,4:2}[ct];if(bd!==8||!ch)throw new Error('png: only 8-bit gray/rgb/rgba, got bd '+bd+' ct '+ct);
 const raw=zlib.inflateSync(Buffer.concat(idat)),stride=w*ch,out=Buffer.alloc(w*h*4),cur=Buffer.alloc(stride),prev=Buffer.alloc(stride);
 for(let y=0;y<h;y++){const f=raw[y*(stride+1)],r=raw.subarray(y*(stride+1)+1,(y+1)*(stride+1));
  for(let x=0;x<stride;x++){const a=x>=ch?cur[x-ch]:0,b=prev[x],c=x>=ch?prev[x-ch]:0;let v=r[x];
   if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;else if(f===4){const pp=a+b-c,pa=Math.abs(pp-a),pb=Math.abs(pp-b),pc=Math.abs(pp-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}cur[x]=v&255;}
  for(let x=0;x<w;x++){const o=(y*w+x)*4,s=x*ch;if(ch===4){out[o]=cur[s];out[o+1]=cur[s+1];out[o+2]=cur[s+2];out[o+3]=cur[s+3];}else if(ch===3){out[o]=cur[s];out[o+1]=cur[s+1];out[o+2]=cur[s+2];out[o+3]=255;}else if(ch===2){out[o]=out[o+1]=out[o+2]=cur[s];out[o+3]=cur[s+1];}else{out[o]=out[o+1]=out[o+2]=cur[s];out[o+3]=255;}}
  cur.copy(prev);}
 return {w,h,rgba:out};}
module.exports={encodePNG,decodePNG};
