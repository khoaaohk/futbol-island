/** The garden on the raised town (?shore=1, elevation.ts lateLift): what goes up with what (GREENHOUSE, Dec 31 2026). The flat lawn, ways, borders and beds go up corner by corner; the things below stand on ONE height,
 *  that of their foot, however the ground falls away beside them (the lawn's east edge slopes), and what stood on the lawn is drawn down to it. Without the raised town every lift is 0. No imports. */
export type Lift=(x:number,z:number)=>number;
/** x, z = the foot; half width, half depth of what belongs to it. */
const FEET:readonly (readonly [number,number,number,number])[]=[
 [186,-34,2.4,2.4],[230,-34,2.4,2.4],[230,4,2.4,2.4],// fruit trees with their fruit
 [231.4,-30.4,1,.5],[231.6,-28.6,2.4,1.75],[231.9,-23.4,1.2,1.8],[232.8,-20.6,.7,.7],[231,-26.6,.36,.36],[230.6,-25.9,.36,.36],// butt and can, shed, compost, bee hive, two crates
 [191,.9,2.4,1.9],[217,-22.5,1.1,1.1]];// pergola, bird bath
const foot=(x:number,z:number)=>FEET.find(f=>Math.abs(x-f[0])<=f[2]&&Math.abs(z-f[1])<=f[3]);
/** How far a thing of the garden at (x, z) stands higher than drawn. */
export function gardenLift(at:Lift,x:number,z:number){const f=foot(x,z);return f?at(f[0],f[1]):at(x,z);}
/** Up with a drawn garden, in place. y = the lawn it was drawn on. glass: the greenhouse's plots (glass.ts): from 100 each stands on its own foot, those before go up corner by corner. The flowers' places go with them. */
export function raisePen(g:{p:number[];units:readonly {a:number;b:number;k:number}[];blooms:number[][];bloomPlot:readonly number[]},at:Lift,y:number,glass:readonly (readonly [number,number])[]=[]){const p=g.p,own=(k:number,x:number,z:number)=>k>=100?glass[k-100]:k>=70?undefined:foot(x,z);
 for(const [i,b] of g.blooms.entries()){const f=own(g.bloomPlot[i],b[0],b[2]);b[1]+=f?at(f[0],f[1]):at(b[0],b[2]);}
 for(const u of g.units){let x=0,z=0;for(let j=u.a;j<u.b;j++){x+=p[j*3];z+=p[j*3+2];}const n=u.b-u.a,f=own(u.k,x/n,z/n),d=f?at(f[0],f[1]):0;
  for(let j=u.a;j<u.b;j++){const h=at(p[j*3],p[j*3+2]);p[j*3+1]+=f?p[j*3+1]<y+.2?Math.min(h,d):d:h;}}}
