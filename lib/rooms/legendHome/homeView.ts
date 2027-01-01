import * as T from 'three';
import {createComicSky} from '@/lib/graphics/comicSky';
import type {Hour} from './homeArt';
import {SUN_LOCAL} from './homeSun';
/**
 * Nando's home: what one sees outside is the real island (homeWorld.ts). This file is only for the room on its own, without an island (the model test page): the island's sky over an even sea, so that the house can be looked at.
 */
const SKY:Record<Hour,string>={day:'#d6e2d0',sunset:'#ffc48a',night:'#28306a'},SEA:Record<Hour,string>={day:'#2fa9bd',sunset:'#5a93a8',night:'#123a6a'};
export function createHomeView(hour:Hour,clouds:T.Texture|null){
 const horizon=new T.Color(SKY[hour]),group=new T.Group(),sun=new T.Vector3(SUN_LOCAL.x,.6,SUN_LOCAL.z).normalize();group.name='home-view';
 const sky=createComicSky(horizon,sun,clouds);sky.mesh.matrixAutoUpdate=true;const g=new T.CircleGeometry(1900,48).rotateX(-Math.PI/2),m=new T.MeshBasicMaterial({color:SEA[hour],toneMapped:false}),sea=new T.Mesh(g,m);sea.position.y=-2.13;group.add(sky.mesh,sea);
 return {group,horizon,update(camera:T.Camera,dt:number,animate:boolean){sky.mesh.position.copy(camera.position);sky.update(camera,hour,dt,animate);},dispose(){sky.dispose();g.dispose();m.dispose();}};
}
export type HomeView=ReturnType<typeof createHomeView>;
