// What of a coconut palm's trunk is solid: for the west cliffs (plants.ts) and the stadium's bank (../shoreAll/bankGreen.ts).
import type {Coco} from './tropic';
/** A head and a hand's width. */const HEAD=1.85;
/** What of a trunk is solid (as covePalms.ts growPalm): round posts where nobody can walk under it, above that boxes in the air for a ball and a flyer. */
export function trunk(p:Coco,at:(s:number)=>[number,number,number],rad:(s:number)=>number,ground:(x:number,z:number)=>number){const posts:object[]=[],beams:object[]=[],n=Math.ceil(p.length/.25);let b:number[]|null=null;const air=()=>{if(b)beams.push({x:(b[0]+b[1])/2,z:(b[2]+b[3])/2,w:b[1]-b[0],d:b[3]-b[2],floor:b[4],top:b[5]});b=null;};
 for(let i=0;i<n;i++){const t=i/n,[x,h,z]=at(t),r=rad(t);if(h-r<ground(x,z)+HEAD){if(i%2===0)posts.push({x,z,w:2*r+.2,d:2*r+.2,cornerRadius:r+.1,trunk:true,over:h+r+.35});continue;}
  const q=[x-r,x+r,z-r,z+r,h-r,h+r],o:number[]|null=b;if(o){const u:number[]=q.map((v,k):number=>k%2?Math.max(v,o[k]):Math.min(v,o[k]));if(Math.max(u[1]-u[0],u[3]-u[2])<=.85){b=u;continue;}air();}b=q;}air();return {posts,beams};}
