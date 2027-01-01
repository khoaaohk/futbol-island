/** A BOULDER'S LIGHT (?shore=1; owner, Dec 31 2026: "fix the shading on these rocks"). Its faces are few and large, and a low sun only grazes those on top: lit from the faces' own directions, light and dark met in hard triangles. So the light
 *  comes mostly from the round form each boulder has as a whole (an egg in its box) and only a little from its faces: one soft turn from light to shade, on the right side. Corners that touch belong to one boulder. */
export function roundStone(pos:ArrayLike<number>,nor:{[i:number]:number},index:ArrayLike<number>,share=.72){
 const up=new Map<number,number>(),at=new Map<string,number>(),top=(i:number):number=>{let r=i;while(up.get(r)!==r)r=up.get(r)!;while(up.get(i)!==r){const n=up.get(i)!;up.set(i,r);i=n;}return r;},join=(a:number,b:number)=>{up.set(top(a),top(b));};
 for(let i=0;i<index.length;i++){const k=index[i];if(up.has(k))continue;up.set(k,k);const key=Math.round(pos[k*3]*500)+','+Math.round(pos[k*3+1]*500)+','+Math.round(pos[k*3+2]*500),o=at.get(key);if(o===undefined)at.set(key,k);else join(k,o);}
 for(let i=0;i<index.length;i+=3){join(index[i],index[i+1]);join(index[i],index[i+2]);}
 const box=new Map<number,number[]>();for(const k of up.keys()){const r=top(k);let b=box.get(r);if(!b)box.set(r,b=[1e9,1e9,1e9,-1e9,-1e9,-1e9]);for(let q=0;q<3;q++){b[q]=Math.min(b[q],pos[k*3+q]);b[q+3]=Math.max(b[q+3],pos[k*3+q]);}}
 for(const k of up.keys()){const b=box.get(top(k))!,n=[0,0,0];let l=0;for(let q=0;q<3;q++){const h=Math.max(.05,(b[q+3]-b[q])/2);n[q]=(pos[k*3+q]-(b[q]+b[q+3])/2)/(h*h);l+=n[q]*n[q];}l=Math.sqrt(l)||1;let m=0;for(let q=0;q<3;q++){n[q]=n[q]/l*share+nor[k*3+q]*(1-share);m+=n[q]*n[q];}m=Math.sqrt(m)||1;for(let q=0;q<3;q++)nor[k*3+q]=n[q]/m;}
 return box.size;}
