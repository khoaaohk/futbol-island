// gzip for the island's files (Dec 29 2026, lane SLIM): the same bytes for the browser, fewer to download. Node's own deflate decides about a new code
// table by counting symbols, not by what comes; here the file is cut where its content changes (`cuts`: the lanes of a pack) and where a cut pays,
// every part is packed in the way that suits it (matches, or none), with the 32 KB before it as its dictionary, and the parts are joined to ONE
// ordinary gzip member (each ends on a byte: RFC 1951's empty stored block). Nothing changes for the page. Without `cuts` it finds them by halving.
const zlib=require('node:zlib');
const {Z_SYNC_FLUSH,Z_DEFAULT_STRATEGY,Z_FILTERED,Z_HUFFMAN_ONLY}=zlib.constants;
const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=b=>{let c=0xffffffff;for(let i=0;i<b.length;i++)c=crcTable[(c^b[i])&255]^(c>>>8);return (c^0xffffffff)>>>0;};
/** The bytes a..b as deflate blocks that end on a byte; the smallest of a few ways. */
function part(buf,a,b){let best=null;const dictionary=a?buf.subarray(Math.max(0,a-32768),a):undefined;
 for(const [memLevel,strategy] of [[8,Z_DEFAULT_STRATEGY],[9,Z_DEFAULT_STRATEGY],[9,Z_FILTERED],[9,Z_HUFFMAN_ONLY]]){const z=zlib.deflateRawSync(buf.subarray(a,b),{level:9,memLevel,strategy,finishFlush:Z_SYNC_FLUSH,...(dictionary?{dictionary}:{})});if(!best||z.length<best.length)best=z;}
 return best;}
/** a..b whole or in two halves (and so on), whichever is smaller. */
function split(buf,a,b,min){const whole=part(buf,a,b);if(b-a<min*2)return [whole];const m=a+((b-a)>>1),l=split(buf,a,m,min),r=split(buf,m,b,min),n=[...l,...r].reduce((s,p)=>s+p.length,0);return n<whole.length?[...l,...r]:[whole];}
/** `buf` -> a gzip file (deterministic; checked by unpacking it). `cuts`: places where the content changes. */
function gzipIsland(buf,{cuts=[],min=8192}={}){
 buf=Buffer.from(buf.buffer,buf.byteOffset,buf.length);const at=[...new Set([0,...cuts.filter(c=>c>0&&c<buf.length),buf.length])].sort((x,y)=>x-y),out=[Buffer.from([0x1f,0x8b,8,0,0,0,0,0,2,0x13])];
 for(let i=0;i+1<at.length;i++)out.push(...split(buf,at[i],at[i+1],min));
 const end=Buffer.alloc(10);end[0]=3;end.writeUInt32LE(crc32(buf),2);end.writeUInt32LE(buf.length>>>0,6);out.push(end);const file=Buffer.concat(out),plain=zlib.gzipSync(buf,{level:9});
 if(file.length>=plain.length)return plain;if(!zlib.gunzipSync(file).equals(buf))throw new Error('island gzip: not the same bytes back');return file;
}
module.exports={gzipIsland,GZIP_ISLAND:1/* in the bake's hash (bake-island.cjs): count up when the bytes this makes change */};
/** The part of a file's name that stands for its bytes as they are served. Pages keep a file by its name and check its packed length (lib/town/snapLoad.ts), so
 *  the same content packed another way has to be another file: a returning visitor still holds the old one. */
module.exports.nameOf=gz=>require('node:crypto').createHash('sha1').update(gz).digest('hex').slice(0,12);
