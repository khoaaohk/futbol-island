/**
 * The STADIUM SHUTTLE's vehicle (stage 2, Dec 12 2026; the owner's road design): a small double-ended electric shuttle bus, open-sided
 * (riders show), in the island's road-vehicle look (the street traffic's cream body, dark wheels, a roof on posts) with the MLS GO
 * greens (palette.ts S2C brand / brandDeep) as the skirt, the waist band and the roof fascia, "STADIUM SHUTTLE" along both fascias
 * and "SHUTTLE" over both windscreens (geometry letters in the stage-1 board font: no texture). ONE geometry in the island's shared
 * vertex-colour paint (the bowl's own material: +0 programs / materials / textures), drawn by two meshes (2 draws).
 * Local frame: +Z along the road (toward the south end), +X east, y 0 = the road; floor BUS_FLOOR. Lazy (shuttleRide.ts).
 */
import * as T from 'three';
import {BUS_LENGTH,BUS_HALF_W,BUS_SEAT_U,BUS_SEAT_V,BUS_FLOOR} from './shuttleSchedule';
import {GLYPHS,glyphRects} from './shuttleBuild';
import {S2C} from './palette';

const COL={body:S2C.cream,skirt:S2C.brandDeep,band:S2C.brand,glass:S2C.glass,roof:S2C.trim,post:S2C.inkSoft,seat:S2C.brandDeep,floor:'#8a8478',
 light:'#fff3c4',tail:'#d6453d',led:'#f4efe2',wheel:'#2c2a28',hub:'#9a9a96'} as const;
class Builder{p:number[]=[];n:number[]=[];c:number[]=[];private col=new T.Color();
 quad(a:number[],b:number[],cc:number[],d:number[],nx:number,ny:number,nz:number,hex:string){this.col.set(hex);const k=this.col;for(const v of [a,b,cc,a,cc,d]){this.p.push(v[0],v[1],v[2]);this.n.push(nx,ny,nz);this.c.push(k.r,k.g,k.b);}}
 box(x:number,y:number,z:number,hx:number,hy:number,hz:number,hex:string,bottom=false){const X0=x-hx,X1=x+hx,Y0=y-hy,Y1=y+hy,Z0=z-hz,Z1=z+hz;
  this.quad([X0,Y1,Z0],[X0,Y1,Z1],[X1,Y1,Z1],[X1,Y1,Z0],0,1,0,hex);this.quad([X0,Y0,Z1],[X1,Y0,Z1],[X1,Y1,Z1],[X0,Y1,Z1],0,0,1,hex);this.quad([X1,Y0,Z0],[X0,Y0,Z0],[X0,Y1,Z0],[X1,Y1,Z0],0,0,-1,hex);
  this.quad([X1,Y0,Z1],[X1,Y0,Z0],[X1,Y1,Z0],[X1,Y1,Z1],1,0,0,hex);this.quad([X0,Y0,Z0],[X0,Y0,Z1],[X0,Y1,Z1],[X0,Y1,Z0],-1,0,0,hex);if(bottom)this.quad([X0,Y0,Z0],[X1,Y0,Z0],[X1,Y0,Z1],[X0,Y0,Z1],0,-1,0,hex);}
 /** letters on a vertical plane: origin (x, y, z) = the text's centre, `rx, rz` = the reader's right, (nx, nz) = toward the reader */
 text(txt:string,px:number,x:number,y:number,z:number,rx:number,rz:number,nx:number,nz:number,hex:string){const W=txt.length*6-1;
  for(let i=0;i<txt.length;i++)for(const [c,r,w,h] of glyphRects(GLYPHS[txt[i]]??'')){const a0=(i*6+c-W/2)*px,a1=a0+w*px,y1=y+(3.5-r)*px,y0=y1-h*px;
   this.quad([x+rx*a0,y0,z+rz*a0],[x+rx*a1,y0,z+rz*a1],[x+rx*a1,y1,z+rz*a1],[x+rx*a0,y1,z+rz*a0],nx,0,nz,hex);}}
 get verts(){return this.p.length/3;}
 geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeBoundingSphere();return g;}}
export function buildBusGeometry(){const b=new Builder(),H=BUS_LENGTH/2,W=BUS_HALF_W,F=BUS_FLOOR,WAIST=.95,ROOF=2.45,CAB=.75;
 // chassis: skirt, floor, wheels (4) with hubs
 b.box(0,.24,0,W-.03,.13,H-.1,COL.skirt);b.box(0,F-.03,0,W-.05,.03,H-.12,COL.floor);
 for(const sx of [-1,1])for(const z of [-H+.95,H-.95]){b.box(sx*(W-.12),.27,z,.12,.27,.27,COL.wheel);b.box(sx*(W-.005),.27,z,.006,.1,.1,COL.hub);}
 // the cabs at both ends: lower panel, windscreen, header, lamps; the side panels of each cab
 for(const sz of [-1,1]){const z=sz*(H-CAB/2);
  b.box(0,(F+WAIST)/2,sz*(H-.04),W,(WAIST-F)/2,.04,COL.body);b.box(0,(WAIST+2.05)/2,sz*(H-.03),W-.06,(2.05-WAIST)/2,.025,COL.glass);
  for(const sx of [-1,1]){b.box(sx*(W-.04),(F+WAIST)/2,z,.04,(WAIST-F)/2,CAB/2,COL.body);b.box(sx*(W-.04),(WAIST+2.05)/2,z,.035,(2.05-WAIST)/2,CAB/2-.05,COL.glass);
   b.box(sx*(W-.04),(2.05+ROOF)/2,z,.04,(ROOF-2.05)/2,CAB/2,COL.body);b.box(sx*.72,.6,sz*(H+.005),.13,.06,.01,sz>0?COL.light:COL.light);}
  b.box(0,(2.05+ROOF)/2,sz*(H-.04),W,(ROOF-2.05)/2,.04,COL.skirt);b.text('SHUTTLE',.034,0,(2.05+ROOF)/2,sz*(H+.002),sz,0,0,sz,COL.led);
  b.box(0,WAIST-.05,sz*(H+.003),W,.05,.01,COL.band);}
 // open saloon: a low side rail on each side, posts, benches facing the aisle, the waist band
 const inner=H-CAB;for(const sx of [-1,1]){b.box(sx*(W-.04),(F+.75)/2,0,.04,(.75-F)/2,inner,COL.body);b.box(sx*(W+.003),.78,0,.01,.05,inner,COL.band);
  for(const z of [-inner+.05,0,inner-.05])b.box(sx*(W-.05),(.75+ROOF)/2,z,.04,(ROOF-.75)/2,.04,COL.post);
  b.box(sx*BUS_SEAT_V,F+.38,0,.22,.06,(BUS_SEAT_U[3]-BUS_SEAT_U[0])/2+.35,COL.seat);b.box(sx*(W-.12),F+.7,0,.04,.26,(BUS_SEAT_U[3]-BUS_SEAT_U[0])/2+.35,COL.seat);}
 // roof with its ceiling, the green fascia with "STADIUM SHUTTLE" on both sides
 b.box(0,ROOF+.05,0,W+.06,.05,H+.04,COL.roof,true);
 for(const sx of [-1,1]){b.box(sx*(W+.07),ROOF-.06,0,.02,.13,H-.1,COL.skirt);b.text('STADIUM SHUTTLE',.03,sx*(W+.092),ROOF-.06,0,0,sx>0?-1:1,sx,0,COL.led);}
 return {geometry:b.geometry(),triangles:b.verts/3};}
