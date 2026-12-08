// rc-28 (Dec 8 2026, bundle trim): Town's door to lib/town/arrivePrep.ts (~2.3 KB gzip), whose every path is behind a DARK switch
// (lag_stadpre / lag_beachpre / lag_stationpre). Same names as arrivePrep, so Town's wiring reads the same; the module itself loads as its
// own chunk, started when this file is evaluated and only when one of the three switches is on. Until it is here (the first map trip is
// many seconds after that), a trip runs exactly as with the switches off.
import {lagOn} from '../lagSwitches';
type ArriveMod=typeof import('./arrivePrep');type Ports=Parameters<ArriveMod['arrivePorts']>[0];
let mod:ArriveMod|null=null,ports:Ports=null;
export const arriveSwitchOn=(q?:string)=>lagOn('stadpre',q)||lagOn('beachpre',q)||lagOn('stationpre',q);
if(typeof window!=='undefined'&&arriveSwitchOn())import('./arrivePrep').then(m=>{mod=m;m.arrivePorts(ports);},()=>{/* stays off */});
export const stadPreOn=()=>lagOn('stadpre');
export function arrivePorts(p:Ports){ports=p;if(mod)mod.arrivePorts(p);}
export function wrapTravel(to:string,dest:{x:number;z:number}|null,commit:()=>void):()=>void{return mod?mod.wrapTravel(to,dest,commit):commit;}
export function arriveTick(now:number){if(mod)mod.arriveTick(now);}
