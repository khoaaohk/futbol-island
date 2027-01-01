// The lawn comes up to the pavements of Stadium Road and its links (?shore=1), as it does beside the town's streets (townDepth.ts lawnRise): a strip in the
// lawn's own geometry, no draw more, 7 mm under the paving at its edge, level for a good step, then down into the lawn. Places: scripts/shore-all/verge.cjs.
import {LINES} from './verge.data';
/** Metres out from the pavement (less than 0: under it) and how high over the lawn. */
const ROWS=[[-.05,.145],[1.3,.145],[2.3,.075],[3.3,-.012]] as const,BURIED=-.03;
export function roadVerge(ground:(x:number,z:number)=>number){const position:number[]=[],index:number[]=[],w=ROWS.length;
 for(const l of LINES.split('|')){const p=l.split(';').map(q=>q.split(',').map(v=>Number(v)/100)),base=position.length/3;
  for(const [x,z,nx,nz,k] of p)for(const [o,y] of ROWS){const u=x+nx*o,v=z+nz*o;position.push(u,(k>0?BURIED+(y-BURIED)*k:BURIED)+ground(u,v),v);}
  for(let i=0;i<p.length-1;i++){if(!p[i][4]&&!p[i+1][4])continue;for(let r=0;r<w-1;r++){const a=base+i*w+r,b=a+1,c=a+w,d=c+1,X=(q:number)=>position[q*3],Z=(q:number)=>position[q*3+2],up=(Z(b)-Z(a))*(X(c)-X(a))-(X(b)-X(a))*(Z(c)-Z(a))>0;if(up)index.push(a,b,c,b,d,c);else index.push(a,c,b,b,c,d);}}}
 return {position,index,triangles:index.length/3};}
