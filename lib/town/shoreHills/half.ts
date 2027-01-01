const F=new Float32Array(1),I=new Uint32Array(F.buffer);
/** three's toHalfFloat for the plain numbers here (it cuts, it does not round). */
export const toHalf=(v:number)=>{F[0]=v;const b=I[0],s=(b>>>16)&0x8000,e=((b>>>23)&255)-112,m=b&0x7fffff;return e<=0?e<-10?s:s|((m|0x800000)>>>(14-e)):s|(e<<10)|(m>>>13);};
