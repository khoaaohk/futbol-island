/** The text of a request body of at most `cap` bytes; null when there is more: the rest is never read (a body sent in pieces has no
 *  content-length, and `req.text()` would take in all of it before anybody can look at its size). */
export async function readCappedText(req:Request,cap:number):Promise<string|null>{
 if(!req.body)return '';
 const reader=req.body.getReader(),chunks:Uint8Array[]=[];let n=0;
 for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>cap){void reader.cancel().catch(()=>{});return null;}chunks.push(value);}
 return new TextDecoder().decode(Buffer.concat(chunks));
}
