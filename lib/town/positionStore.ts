export type IslandPosition={x:number;z:number};
/** `publish` (~150 ms, React subscribers) and, since heat pass 3, `frame` (every rendered island frame, no React): the local minimap
 * writes its layer transform from `frame` so it moves on the island's own 30 fps frames instead of running a CSS transition at display
 * rate. `frame` costs one Set check when nothing listens. */
/** RADAR-1 (owner Dec 19 2026): the minimap's view cone follows the camera that drew the frame. `frame` reads its heading (radians,
 * atan2(x, z) of the horizontal look direction; looking steeply down, the screen's up vector stands in) and its horizontal FOV
 * (2·atan(1/P[0]), so the aspect, the lens and any view offset are all in it) from the matrices the frame was rendered with. */
export type FrameCam={matrixWorld:{elements:ArrayLike<number>};projectionMatrix:{elements:ArrayLike<number>}};
export function camHeading(cam:FrameCam,out:{yaw:number;hfov:number}){const m=cam.matrixWorld.elements,fy=-m[9];let fx=-m[8],fz=-m[10];if(fy<0){fx+=m[4];fz+=m[6];}
 out.yaw=Math.atan2(fx,fz);out.hfov=2*Math.atan(1/cam.projectionMatrix.elements[0]);return out;}
export function createPositionStore(initial:IslandPosition){let position={...initial};const listeners=new Set<()=>void>(),frameListeners=new Set<(x:number,z:number,yaw?:number,hfov?:number)=>void>(),view={yaw:0,hfov:0};return {getSnapshot:()=>position,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},publish(next:IslandPosition){if(position.x===next.x&&position.z===next.z)return;position={...next};for(const listener of listeners)listener();},
 subscribeFrame:(listener:(x:number,z:number,yaw?:number,hfov?:number)=>void)=>{frameListeners.add(listener);return()=>{frameListeners.delete(listener);};},
 frame(x:number,z:number,cam?:FrameCam){if(!frameListeners.size)return;if(cam)camHeading(cam,view);for(const listener of frameListeners)cam?listener(x,z,view.yaw,view.hfov):listener(x,z);}};}
export type PositionStore=ReturnType<typeof createPositionStore>;
