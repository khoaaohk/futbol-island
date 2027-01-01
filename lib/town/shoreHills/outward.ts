// Round new land the shore map (2 m cells, metres to the shore) goes on beyond the patch that was baked: from the cells that came nearer to the shore the distance
// grows outwards, `rate` metres a metre, until today's own number is the smaller one. So the sea has no line where a patch ends (owner, Dec 30 2026: "something wrong with the ocean").
import {toHalf} from './half';
/** `near`: 1 where new land is what the cell measures to. `free`: cells that may be written. */
export function outward(coarse:Float32Array,tex:Uint16Array,near:Uint8Array,TX:number,TZ:number,free:(k:number)=>boolean,rate:(v:number)=>number){
 const D=2*Math.SQRT2;
 for(const s of [1,-1])for(let j=1;j<TZ;j++){const z=s>0?j:TZ-1-j;for(let i=1;i<TX-1;i++){const x=s>0?i:TX-1-i,k=z*TX+x,a=k-s,b=k-s*TX;if(!(near[a]||near[b]||near[b-1]||near[b+1])||!free(k))continue;
  const was=coarse[k]-.07;let v=was,c=0;if(near[a]){c=coarse[a];v=Math.min(v,c+2*rate(c));}if(near[b]){c=coarse[b];v=Math.min(v,c+2*rate(c));}if(near[b-1]){c=coarse[b-1];v=Math.min(v,c+D*rate(c));}if(near[b+1]){c=coarse[b+1];v=Math.min(v,c+D*rate(c));}
  if(v<was){coarse[k]=v;near[k]=1;tex[k*4]=toHalf(v);}}
  /* the map's own first and last column */for(const [e,n] of [[z*TX,z*TX+1],[z*TX+TX-1,z*TX+TX-2]])if(near[n]&&free(e)){const c=coarse[n]+2*rate(coarse[n]);if(c<coarse[e]-.07){coarse[e]=c;near[e]=1;tex[e*4]=toHalf(c);}}}}
