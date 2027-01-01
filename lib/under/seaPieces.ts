/** Which pieces of the sea hold water (written by scripts/bake-under.cjs list): a row per j, from GRID.j0, a sign per i, from GRID.i0. */
import {GRID} from './seaRegions';
export const SEA_ROWS=[
 '01111111111111111111111111110',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111000000111110111111111',
 '11111110000000011111111111111',
 '11111110000000011111111111111',
 '11111110000000011111011111111',
 '11111111111110011110001111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
 '11111111111111111111111111111',
] as const;
/** The piece itself where there is one, else the nearest that holds water: the sea is made ahead of the swim, often while its player still stands in a street (a 404 and no sea, Jan 1 2027). */
export const nearPiece=(i:number,j:number):{i:number;j:number}=>{let best={i,j},d=1e9;if(hasPiece(i,j))return best;SEA_ROWS.forEach((r,b)=>{for(let a=0;a<r.length;a++)if(r[a]==='1'){const q=(a+GRID.i0-i)**2+(b+GRID.j0-j)**2;if(q<d){d=q;best={i:a+GRID.i0,j:b+GRID.j0};}}});return best;};
export const hasPiece=(i:number,j:number)=>SEA_ROWS[j-GRID.j0]?.[i-GRID.i0]==='1';
