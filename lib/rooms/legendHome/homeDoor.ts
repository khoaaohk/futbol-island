import type * as T from 'three';
import type {RoomPlugin} from '@/components/rooms/roomPlugins';
import type {RoomDef} from '../roomHost';
import type {HomeCtx} from './homeRoomModule';
import type {HomePort} from './homePort';
import {STILT_AT,STILT_BALCONY,STILT_DOOR} from '@/lib/town/stilt/door';
import {ONE,ONE_TERRACE} from '@/lib/town/stilt/onePlan';
/**
 * Nando's front door on the island (?shore=1): the plugin of the page's one RoomLayer, the Enter button, and the way back out. A few hundred
 * lines of nothing: it looks twice a second where the player is, and only near the house does it do more. The room itself (homeRoomModule.ts)
 * and its cards (components/home/HomeRoomUi.tsx) are chunks of their own, fetched by the RoomLayer within 35 m of the door.
 * The numbers are the house's own (lib/town/stilt/door.ts): read, never copied.
 */
export const HOME_ID='home',ENTER_R=2.1;
type Bridge={plugins:RoomPlugin[];request:(door:string|null)=>void};
const g=globalThis as {__fiHomePort?:HomePort;__fiS2Rooms?:Bridge;__fiHome?:{inside:boolean;way:'door'|'balcony'|null}};
export function homePlugin():RoomPlugin{return {id:HOME_ID,label:'Nando’s home',doors:{home:{x:STILT_DOOR.x,front:STILT_DOOR.exit.z}},
 def:(_door,renderer:T.WebGLRenderer):RoomDef<unknown>=>({key:`${HOME_ID}:home`,ctx:{renderer,start:'door'} satisfies HomeCtx,load:()=>import('./homeRoomModule').then(m=>m.homeRoomModule as never)}),
 loadUi:()=>import('../../../components/home/HomeRoomUi').then(m=>m.HomeRoomUi)};}
/** Set the player down where they came out: the front door's walkway, or the balcony. */
export function homeExit(way:'door'|'balcony'){const e=way==='balcony'?STILT_BALCONY.exit:STILT_DOOR.exit;g.__fiHomePort?.put(e.x,e.y,e.z,e.yaw);}
/** At the front door, or at the open side to the sunset: the whole side stands open there, and whoever walks up to it from the terrace wants in too (the island's house is solid, without this it is a wall one cannot see). On the floor of the deck (not in the water below, not on the roof), on foot. */
export const atDoor=(p:{x:number;y:number;z:number})=>{if(Math.abs(p.y-STILT_DOOR.y)>=1.1)return false;if(Math.hypot(p.x-STILT_DOOR.exit.x,p.z-(STILT_DOOR.z+STILT_DOOR.exit.z)/2)<ENTER_R)return true;
 const u=p.x-STILT_AT.x,v=p.z-STILT_AT.z;return u>-ONE.hd-1.25&&u<-ONE.hd+.2&&v>-ONE_TERRACE.west.x1-.2&&v<ONE.hw-.3;};
export function mountHomeDoor(){
 const bridge=g.__fiS2Rooms;if(!bridge)return()=>{};let timer=0,shown=false,dead=false;
 if(!bridge.plugins.some(p=>p.id===HOME_ID))bridge.plugins.push(homePlugin());
 const state=g.__fiHome={inside:false,way:null as 'door'|'balcony'|null};
 const b=document.createElement('button');b.type='button';b.className='store-enter-prompt';b.dataset.homeEnter='';b.textContent='Visit Nando';b.setAttribute('aria-label','Visit Nando’s home');b.hidden=true;b.style.cssText='left:50%;top:58%;transform:translate(-50%,-50%)';
 const enter=()=>{if(state.inside||dead)return;show(false);state.way=null;bridge.request('home');},show=(v:boolean)=>{if(v!==shown){shown=v;b.hidden=!v;}};
 b.onclick=enter;(document.querySelector('.town-app')??document.body).append(b);
 const key=(e:KeyboardEvent)=>{if(shown&&!e.repeat&&e.code==='KeyE'&&!(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)){e.preventDefault();enter();}};window.addEventListener('keydown',key);
 const look=()=>{if(dead)return;const p=g.__fiHomePort?.at();let next=1500;if(p){const d=Math.hypot(p.x-STILT_DOOR.x,p.z-STILT_DOOR.z);show(!state.inside&&!p.busy&&!document.hidden&&atDoor(p));next=d<12?150:d<60?500:1500;}timer=window.setTimeout(look,next);};look();
 try{if(new URLSearchParams(location.search).get('home')==='1'){const p=g.__fiHomePort;p?.put(STILT_DOOR.exit.x,STILT_DOOR.exit.y,STILT_DOOR.exit.z,STILT_DOOR.exit.yaw);enter();}}catch{/* no address */}
 return()=>{dead=true;clearTimeout(timer);window.removeEventListener('keydown',key);b.remove();const i=bridge.plugins.findIndex(p=>p.id===HOME_ID);if(i>=0)bridge.plugins.splice(i,1);delete g.__fiHome;};}
