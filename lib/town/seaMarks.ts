/**
 * What the small round map says out at sea and round the west cliffs (Dec 31 2026). Pure: a place and a radius in, a few marks out; components/SmallMapSea.tsx draws them.
 * Its own small file of the page: fetched the first time somebody is out there (IslandOverview.tsx).
 *
 * From the player, x east, z south, in units of which the circle is 95 round (at sea: metres). Three kinds, in the order in which they get their room:
 *  1. the nearest shore: its name, and when no land lies in the circle an arrow at the rim with the distance;
 *  2. what lies in the circle: dive places (a quiet disc), the names of the west coast. A thing is shown whole or not at all;
 *  3. at the rim, small: the way to the next dive places.
 * Nothing overlaps, nothing touches the rim or "You". At most two names stand there at once.
 */
import {BELOW,twoLines} from './mapSheet';
type P={x:number;z:number};
export type Coast={pts:readonly P[];/** not closed: a pier's middle line */open?:boolean;/** one name for the whole; without it the nearest of `anchors` within ANCHOR metres */name?:string};
export type Place={id:string;name:string;x:number;z:number;/** too small to steer for: no name for a shore far away */small?:boolean};
export type Dive=Place&{glyph:string};
export type SeaData={coasts:readonly Coast[];anchors:readonly Place[];places:readonly Place[];dives:readonly Dive[];/** where no anchor is near */home:string};
export type Box={x0:number;z0:number;x1:number;z1:number};
export type Name={lines:readonly string[];x:number;z:number;w:number;h:number};
export type SeaLayout={shore:(Name&{id:string;/** the arrow's direction, degrees from north, clockwise; null: that land is in the circle */turn:number|null;/** where the arrow stands */ax:number;az:number})|null;
 near:{id:string;x:number;z:number;glyph?:string;name:Name|null}[];rim:{id:string;x:number;z:number;turn:number;glyph:string}[]};

/** Metres on the small map at sea, 95 round (a phone shows .63 point a metre; ashore, where the circle is 65 round, all of it is so much smaller: the same on the screen): letters, a line of text, a dive place's disc, the same at the rim, "You", the free edge. */
export const SIZE={fs:15.5,line:16.5,disc:12.5,rim:8.5,you:9,edge:4} as const;
/** The circle of a layout, whatever it shows: 95 metres at sea; ashore 65, drawn as large. */
export const ROUND=95;
const ANCHOR=110,/** beyond this a dive place is not "near" */FAR=380,MAX_NEAR=3,MAX_RIM=2;
/** Metres of a line of text, a little generous (bold sans: capitals and m, w wide; i, l, ' narrow). */
export const wide=(t:string,fs:number=SIZE.fs)=>[...t].reduce((n,c)=>n+(/[MWmw]/.test(c)?.86:/[ilI'’.,tfrj ]/.test(c)?.34:/[A-Z]/.test(c)?.7:.58),0)*fs;
/** "80 m", "340 m", "1.2 km": steps wide enough that the number does not run. */
export const metres=(d:number)=>d>=995?(Math.round(d/100)/10)+' km':(d<300?Math.max(10,Math.round(d/10)*10):Math.round(d/50)*50)+' m';
export function nearestShore(D:SeaData,x:number,z:number,sight=0):{x:number;z:number;d:number;name:string}|null{
 let q=Infinity,bx=0,bz=0,who:Coast|null=null;
 for(const c of D.coasts){const p=c.pts,n=p.length;for(let i=c.open?1:0,j=c.open?0:n-1;i<n;j=i++){const a=p[j],b=p[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1))),ex=a.x+dx*t,ez=a.z+dz*t,e=(ex-x)**2+(ez-z)**2;if(e<q){q=e;bx=ex;bz=ez;who=c;}}}
 if(!who)return null;let name=who.name;if(!name){let m=ANCHOR;name=D.home;for(const a of D.anchors){if(a.small&&q>sight*sight)continue;const e=Math.hypot(a.x-bx,a.z-bz);if(e<m){m=e;name=a.name;}}}
 return {x:bx-x,z:bz-z,d:Math.sqrt(q),name};}
const boxOf=(n:Name):Box=>({x0:n.x-n.w/2,x1:n.x+n.w/2,z0:n.z-n.h/2,z1:n.z+n.h/2});
const disc=(x:number,z:number,r:number):Box=>({x0:x-r,x1:x+r,z0:z-r,z1:z+r});
const meet=(a:Box,b:Box,gap=2)=>a.x0<b.x1+gap&&b.x0<a.x1+gap&&a.z0<b.z1+gap&&b.z0<a.z1+gap;
/** All four corners inside the circle. */
const inside=(b:Box,r:number)=>Math.hypot(Math.max(Math.abs(b.x0),Math.abs(b.x1)),Math.max(Math.abs(b.z0),Math.abs(b.z1)))<=r;
const named=(lines:readonly string[],x=0,z=0):Name=>({lines,x,z,w:Math.max(...lines.map(l=>wide(l))),h:lines.length*SIZE.line});
const round=(v:number)=>Math.round(v*10)/10;
/** `at` whether somebody stands on land there: then only names. `last` = the layout before: a name keeps its side while that is free. */
export function seaLayout(D:SeaData,x:number,z:number,metresRound:number,land=false,last?:SeaLayout|null):SeaLayout{
 const r=ROUND,q95=r/metresRound,R=r-SIZE.edge,taken:Box[]=[disc(0,0,SIZE.you)],free=(b:Box)=>inside(b,R)&&!taken.some(t=>meet(t,b)),out:SeaLayout={shore:null,near:[],rim:[]};let names=0;const said=new Set<string>();
 const s=land?null:nearestShore(D,x,z,r-10);
 if(s&&s.d>0){const ux=s.x/(s.d||1),uz=s.z/(s.d||1),far=s.d>r-10,a=R-7,ax=round(ux*a),az=round(uz*a),n=named(far?[...twoLines(s.name,13),metres(s.d)]:twoLines(s.name,13));
  if(far)taken.push(disc(ax,az,8));
  /* inward from the arrow, or on that land a little behind its water line: slid along the line to it, then a little to either side, until it lies whole in the circle and clear of "You" and the arrow */
  const c=(k:number,side:number)=>{const e=far?a-10-Math.abs(ux)*n.w/2-Math.abs(uz)*n.h/2-k:Math.min(s.d+10+Math.abs(ux)*n.w/2+Math.abs(uz)*n.h/2,R)-k;return {...n,x:round(ux*e-uz*side),z:round(uz*e+ux*side)};};
  let hit:Name|null=null;for(let k=0;k<=80&&!hit;k+=4)for(const side of [0,10,-10,22,-22,36,-36,50,-50]){const m=c(k,side);if(free(boxOf(m))){hit=m;break;}}
  if(hit){taken.push(boxOf(hit));names++;said.add(s.name);}
  if(hit||far)out.shore={...(hit??named([''],0,0)),id:s.name,turn:far?Math.round(Math.atan2(ux,-uz)*90/Math.PI)*2:null,ax,az};}
 const here:(Place&{glyph?:string;d:number})[]=[...(land?[]:D.dives),...D.places].map(p=>({...p,x:round((p.x-x)*q95),z:round((p.z-z)*q95),d:Math.hypot(p.x-x,p.z-z)*q95})).filter(p=>p.d<R).sort((a,b)=>a.d-b.d);
 /* the discs first (a disc stands where it is), then the names round them */
 const shown:typeof here=[];for(const p of here)if(p.glyph&&shown.length<MAX_NEAR&&p.d+SIZE.disc<=R&&!taken.some((t,i)=>i>0&&meet(t,disc(p.x,p.z,SIZE.disc)))){taken.push(disc(p.x,p.z,SIZE.disc));shown.push(p);}
 for(const p of here){const isDisc=shown.includes(p);if(p.glyph&&!isDisc)continue;let name:Name|null=null;
  if(names<2&&!said.has(p.name)){const n=named(twoLines(p.name,11)),o=isDisc?SIZE.disc+3:0,v=o+n.h/2,q=o+n.w/2;
   const at:[number,number][]=isDisc?[[0,v],[0,-v],[q,0],[-q,0],[n.w*.3,v],[-n.w*.3,v],[n.w*.3,-v],[-n.w*.3,-v]]:[[0,0],[0,14],[0,-14],[16,0],[-16,0],[16,14],[-16,14],[16,-14],[-16,-14],[0,30],[0,-30],[34,0],[-34,0]];
   const was=last?.near.find(q=>q.id===p.id),w=was?.name;if(w)at.unshift([w.x-was.x,w.z-was.z]);
   for(const [dx,dz] of at){const m={...n,x:round(p.x+dx),z:round(p.z+dz)};if(free(boxOf(m))){name=m;taken.push(boxOf(m));names++;said.add(p.name);break;}}}
  if(isDisc||name)out.near.push({id:p.id,x:p.x,z:p.z,...(isDisc?{glyph:p.glyph}:{}),name});}
 if(!land)for(const p of D.dives.map(p=>({...p,d:Math.hypot(p.x-x,p.z-z)})).filter(p=>p.d>=R&&p.d<FAR).sort((a,b)=>a.d-b.d)){if(out.rim.length>=MAX_RIM)break;
  const k=(R-SIZE.rim-5)/p.d,px=round((p.x-x)*k),pz=round((p.z-z)*k),b=disc(px,pz,SIZE.rim+3);if(taken.some(t=>meet(t,b)))continue;taken.push(b);out.rim.push({id:p.id,x:px,z:pz,turn:Math.round(Math.atan2(p.x-x,z-p.z)*90/Math.PI)*2,glyph:p.glyph});}
 return out;}
/** Every box of a layout, for the test: what must neither overlap nor touch the rim. */
export const boxesOf=(l:SeaLayout):{of:string;box:Box}[]=>[...(l.shore&&l.shore.lines[0]?[{of:'shore',box:boxOf(l.shore)}]:[]),...(l.shore&&l.shore.turn!==null?[{of:'arrow',box:disc(l.shore.ax,l.shore.az,8)}]:[]),...l.near.flatMap(n=>[...(n.glyph?[{of:n.id,box:disc(n.x,n.z,SIZE.disc)}]:[]),...(n.name?[{of:n.id+' name',box:boxOf(n.name)}]:[])]),...l.rim.map(n=>({of:'rim '+n.id,box:disc(n.x,n.z,SIZE.rim)}))];

/** The west coast (?shore=1): names of dec30/WEST-HANDOFF.md, where they stand on it. Football words: the arch is a crossbar, the narrow water between cliff and islet a nutmeg. */
export const WEST_PLACES:readonly Place[]=[{id:'north-head',name:'North Head',x:-430,z:-229},{id:'crossbar',name:'Crossbar Arch',x:-462,z:-66},{id:'south-head',name:'South Head',x:-426,z:100},
 {id:'nutmeg',name:'Nutmeg Channel',x:-460,z:104,small:true},{id:'hidden-beach',name:'Hidden Beach',x:-437,z:-195,small:true},{id:'stacks',name:'Stacks',x:-474,z:-37,small:true},{id:'west-beach',name:'Golden Goal Beach',x:-422,z:10},
 {id:'nando',name:'Nando’s home',x:-211,z:-289}];
/** The sea cave (?cave=1): on the map once one has been in it. */
export const CAVE_PLACE:Place={id:'echo-cave',name:'Echo Cave',x:-437,z:-207,small:true};
/** Names for the main island's other shores: those of the big map (tests/small-map-sea-marks.cjs holds them to it). */
export const HOME_ANCHORS:readonly Place[]=[{id:'north-beach',name:'Kick-about Sands',x:-20,z:-226},{id:'north-beach-east',name:'Long Ball Beach',x:125,z:-226}];
/** The dive places of the big map, by its names and pictures. */
export const DIVES:readonly Dive[]=BELOW.map(m=>({id:m.id,name:m.name,get x(){return m.x;},get z(){return m.z;},glyph:m.glyph}));
