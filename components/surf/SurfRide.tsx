'use client';
import {useEffect,useRef,useState} from 'react';
import {createRideHost,type RideHost} from '@/lib/surf/rideHost';
import type {BestRide} from '@/lib/surf/rideSim';
import {requestAnyOrientation} from '@/lib/orientationMode';
import SurfHud from './SurfHud';
/** The whole ride on one canvas: water (surfWorld), surfer, cameras and controls. */
export default function SurfRide({onDone,doneHref}:{/** Called once, with the best ride of this visit; return false to stay (the ride goes on and Done comes back). */onDone?:(best:BestRide)=>boolean|void;/** Where Done goes when there is no island to go back to (the lab page). */doneHref?:string}){
 const canvas=useRef<HTMLCanvasElement>(null),[ride,setRide]=useState<RideHost|null>(null),[ended,setEnded]=useState(false);
 useEffect(()=>{const node=canvas.current;if(!node)return;const q=new URLSearchParams(location.search),assist=q.get('assist'),slow=q.get('slow'),n=(k:string)=>q.get(k)===null?undefined:Number(q.get(k)),r=createRideHost(node,{assist:assist===null?1:Number(assist),seed:n('seed'),level:n('level'),world:/^(day|sunset|night)$/.test(q.get('sky')??'')?{sky:q.get('sky') as 'day'|'sunset'|'night'}:undefined});if(slow)r.setSlow(Number(slow)||1);(window as unknown as {__surfRide?:RideHost}).__surfRide=r;setRide(r);r.start();
  return()=>{setRide(null);r.dispose();delete (window as unknown as {__surfRide?:RideHost}).__surfRide;/* the canvas is gone for good: give the graphics memory back now, not at the next clean-up */setTimeout(()=>{if(!node.isConnected)r.world.renderer.forceContextLoss();},0);};},[]);
 useEffect(()=>requestAnyOrientation(),[]);
 const leave=onDone??(doneHref?()=>location.assign(doneHref):undefined);
 const done=leave&&(()=>{if(!ride||leave(ride.best())===false)return false;ride.end();setEnded(true);return true;});
 // The last picture stays when the window changes its size.
 useEffect(()=>{if(!ride||!ended)return;const again=()=>ride.world.step(0);again();addEventListener('resize',again);return()=>removeEventListener('resize',again);},[ride,ended]);
 return <><canvas ref={canvas} style={{position:'fixed',inset:0,width:'100%',height:'100%',display:'block',touchAction:'none'}}/>{ride&&!ended&&<SurfHud ride={ride} onDone={done}/>}</>;
}
